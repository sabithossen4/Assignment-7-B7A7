import { NextRequest, NextResponse } from "next/server";
import { roles, key, session, seal } from "@/lib/session";
import { z } from "zod";
type Context = { params: Promise<{ path: string[] }> };
const reject = (message: string, status = 400) =>
  NextResponse.json({ message }, { status });
async function handle(req: NextRequest, ctx: Context) {
  const { path } = await ctx.params;
  if (!path.every((v) => /^[A-Za-z0-9-]+$/.test(v)))
    return reject("Invalid route");
  let url = path.join("/");
  const method = req.method,
    write = method !== "GET";
  if (
    write &&
    ((req.headers.get("origin") &&
      new URL(req.headers.get("origin")!).host !== req.headers.get("host")) ||
      req.headers.get("x-campus") !== "1")
  )
    return reject("Invalid origin", 403);
  const login = url === "auth/login" || url === "demo",
    logout = url === "auth/logout",
    auth = login || logout || url === "auth/register";
  if (
    (auth && method !== "POST") ||
    (!auth && ["auth", "payments/webhook"].some((p) => url.startsWith(p)))
  )
    return reject("Unsupported request");
  const current = await session(req.cookies.get(key)?.value);
  if (!current && !auth) return reject("Please sign in again", 401);
  try {
    let body = write ? await req.text() : undefined;
    if (body && body.length > 64000) return reject("Request too large", 413);
    if (url === "demo") {
      const role = z.enum(roles).safeParse(JSON.parse(body || "{}").role);
      if (!role.success) return reject("Choose a demo role");
      const r = role.data;
      body = JSON.stringify({
        email: r === "admin" ? process.env.ADMIN_EMAIL : r + "@campus7.example",
        password: process.env[r.toUpperCase() + "_PASSWORD"],
      });
      url = "auth/login";
    }
    const response = await fetch(
      process.env.API_BASE + "/" + url + req.nextUrl.search,
      {
        method,
        body,
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          ...(current ? { Authorization: "Bearer " + current.token } : {}),
        },
        signal: AbortSignal.timeout(35000),
      },
    );
    const json = await response.json();
    const role = roles.find((r) => r.toUpperCase() === json.data?.role);
    if (login && response.ok && (!role || !json.data.accessToken))
      return reject("Invalid session", 502);
    const out = NextResponse.json(
      login && response.ok ? { data: { role } } : json,
      {
        status: response.status,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
    if (login && role && response.ok)
      out.cookies.set(key, await seal(role, json.data.accessToken), {
        httpOnly: true,
        secure: req.nextUrl.protocol === "https:",
        sameSite: "lax",
        path: "/",
        maxAge: 900,
      });
    if (logout || (response.status === 401 && !login)) out.cookies.delete(key);
    return out;
  } catch {
    return reject("Service unavailable. Please retry.", 503);
  }
}
export {
  handle as GET,
  handle as POST,
  handle as PATCH,
  handle as DELETE,
  handle as PUT,
};
