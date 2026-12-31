import {
  db,
  z,
  name,
  check,
  audit,
  hash,
  env,
  Role,
  serial,
  Problem,
} from "../core";
import { randomBytes } from "node:crypto";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";

export const credentials = z.strictObject({
  email: z.email().max(254).toLowerCase(),
  password: z
    .string()
    .min(10)
    .refine((s) => !bcrypt.truncates(s), "Maximum 72 bytes"),
});
export const register = credentials.extend({ name });
export async function createUser(
  input: z.infer<typeof register>,
  role: Role = "STUDENT",
  actor?: string,
) {
  const password = await bcrypt.hash(input.password, 12);
  return serial(async (tx) => {
    const user = await tx.user.create({ data: { ...input, password, role } });
    await audit(tx, actor || user.id, "CREATE_" + role, user.id);
    return user;
  });
}
const sessionFields = { id: true, role: true, version: true, active: true };
type Principal = { id: string; version: number; active: boolean; role: Role };
async function issue(user: Principal, old?: string) {
  check(user.active, 403, "Account suspended");
  const refreshToken = randomBytes(48).toString("hex");
  await serial(async (tx) => {
    if (old)
      check(
        (
          await tx.session.deleteMany({
            where: { id: old, userId: user.id, expires: { gt: new Date() } },
          })
        ).count,
        401,
        "Invalid refresh token",
      );
    await tx.session.deleteMany({
      where: { userId: user.id, expires: { lte: new Date() } },
    });
    await tx.session.create({
      data: {
        id: hash(refreshToken),
        userId: user.id,
        expires: new Date(Date.now() + 7 * 86400000),
      },
    });
  });
  return {
    role: user.role,
    accessToken: jwt.sign({ v: user.version }, env.JWT_SECRET, {
      subject: user.id,
      expiresIn: "15m",
      issuer: "campus7",
      algorithm: "HS256",
    }),
    refreshToken,
  };
}
export async function login(input: z.infer<typeof credentials>) {
  const u = await db.user.findUnique({
    where: { email: input.email },
    select: { ...sessionFields, password: true },
  });
  check(
    u?.password && (await bcrypt.compare(input.password, u.password)),
    401,
    "Invalid credentials",
  );
  return issue(u);
}
export async function authorize(header?: string) {
  let payload: jwt.JwtPayload | string;
  try {
    payload = jwt.verify(
      header?.match(/^Bearer (\S+)$/i)?.[1] || "",
      env.JWT_SECRET,
      { algorithms: ["HS256"], issuer: "campus7" },
    );
  } catch {
    throw new Problem(401, "Invalid or expired token");
  }
  check(
    typeof payload !== "string" && typeof payload.sub === "string",
    401,
    "Invalid token",
  );
  const u = await db.user.findUnique({
    where: { id: payload.sub },
    select: { ...sessionFields, programId: true },
  });
  check(u && u.version === payload.v, 401, "Session expired");
  check(u.active, 403, "Account suspended");
  return { id: u.id, role: u.role, programId: u.programId };
}
export async function refresh(token: string) {
  const key = hash(token),
    row = await db.session.findUnique({
      where: { id: key },
      include: { user: { select: sessionFields } },
    });
  check(row && row.expires > new Date(), 401, "Invalid refresh token");
  return issue(row.user, key);
}
export async function logout(userId: string) {
  await serial(async (tx) => {
    await tx.session.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: { version: { increment: 1 } },
    });
  });
  return { signedOut: true };
}
