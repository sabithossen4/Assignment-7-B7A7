import "dotenv/config";
import { PrismaClient, Prisma, Role } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { createClient } from "redis";
import { createHash } from "node:crypto";
export { z, Role, Prisma };
export const env = z
  .object({
    DATABASE_URL: z.url(),
    JWT_SECRET: z.string().min(32),
    API_URL: z.url(),
    PORT: z.coerce.number().int().default(7078),
  })
  .parse(process.env);
export const db = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: env.DATABASE_URL,
    max: 4,
    connectionTimeoutMillis: 8000,
  }),
  omit: { user: { password: true, googleId: true, version: true } },
});
export type Tx = Omit<
  typeof db,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$extends"
>;
export type Actor = { id: string; role: Role; programId: string | null };
export const serial = <T>(fn: (tx: Tx) => Promise<T>) =>
  db.$transaction(fn, { isolationLevel: "Serializable", timeout: 15000 });
export const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const audit = (
  tx: Tx,
  actorId: string | null,
  action: string,
  resource: string,
) => tx.audit.create({ data: { actorId, action, resource } });
export class Problem extends Error {
  constructor(
    public status: number,
    text: string,
  ) {
    super(text);
  }
}
export function check(
  condition: unknown,
  status: number,
  text: string,
): asserts condition {
  if (!condition) throw new Problem(status, text);
}
export const id = z.uuid(),
  name = z.string().trim().min(2).max(120),
  date = z.iso.datetime({ offset: true }).transform((v) => new Date(v)),
  empty = z.strictObject({}),
  byId = z.strictObject({ id });
export const paging = {
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
export const slice = ({ page, limit }: { page: number; limit: number }) => ({
  skip: (page - 1) * limit,
  take: limit,
});
export const people = { id: true, name: true, email: true };
const url = process.env.REDIS_URL || process.env.KV_URL;
const redis = url
  ? createClient({
      url,
      disableOfflineQueue: true,
      socket: { connectTimeout: 1800, reconnectStrategy: false },
    }).on("error", () => {})
  : null;
let connecting: Promise<unknown> | undefined;
async function cache() {
  if (!redis) return null;
  if (!redis.isOpen && !connecting)
    connecting = redis.connect().finally(() => {
      connecting = undefined;
    });
  await connecting;
  return redis.isReady ? redis : null;
}
export async function ping() {
  try {
    return (await (await cache())?.ping()) === "PONG" ? "ready" : "disabled";
  } catch {
    return "unavailable";
  }
}
export async function catalog<T>(query: object, read: () => Promise<T>) {
  let key = "";
  try {
    const r = await cache();
    if (r) {
      key =
        "campus7:catalog:" +
        ((await r.get("campus7:revision")) || "0") +
        ":" +
        hash(JSON.stringify(query));
      const hit = await r.get(key);
      if (hit) return JSON.parse(hit) as T;
    }
  } catch {}
  const data = await read();
  if (key)
    await redis?.set(key, JSON.stringify(data), { EX: 60 }).catch(() => {});
  return data;
}
export async function invalidate() {
  try {
    await (await cache())?.incr("campus7:revision");
  } catch {}
}
export async function limit(ip: string, auth: boolean) {
  const key = hash(ip + String(auth)),
    window = 60000;
  let hits: number | undefined;
  try {
    const r = await cache();
    if (r) {
      const k = "campus7:rate:" + key + ":" + Math.floor(Date.now() / window);
      const reply = await r.multi().incr(k).expire(k, 65).exec();
      hits = Number(reply[0]);
    }
  } catch {}
  if (hits === undefined) {
    const rows = await db.$queryRaw<
      { hits: number }[]
    >`INSERT INTO "Throttle" ("key",hits,reset) VALUES (${key},1,now()+interval '1 minute') ON CONFLICT ("key") DO UPDATE SET hits=CASE WHEN "Throttle".reset<=now() THEN 1 ELSE "Throttle".hits+1 END,reset=CASE WHEN "Throttle".reset<=now() THEN EXCLUDED.reset ELSE "Throttle".reset END RETURNING hits`;
    hits = rows[0].hits;
    if (Math.random() < 0.01)
      await db.throttle.deleteMany({ where: { reset: { lt: new Date() } } });
  }
  check(
    hits <= (auth ? 30 : 240),
    429,
    "Too many requests. Retry in one minute.",
  );
}
