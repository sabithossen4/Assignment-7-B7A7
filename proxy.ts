import { NextRequest, NextResponse } from "next/server";
import { session, key } from "./lib/session";
export async function proxy(req: NextRequest) {
  const current = await session(req.cookies.get(key)?.value);
  if (!current) return NextResponse.redirect(new URL("/login", req.url));
  const scope = req.nextUrl.pathname.split("/")[1];
  if ((scope === "payment" ? "student" : scope) !== current.role)
    return NextResponse.redirect(new URL("/" + current.role, req.url));
  return NextResponse.next();
}
export const config = {
  matcher: [
    "/admin/:path*",
    "/student/:path*",
    "/instructor/:path*",
    "/payment/:path*",
  ],
};
