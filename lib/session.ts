import { EncryptJWT, jwtDecrypt } from "jose";
export const roles = ["admin", "student", "instructor"] as const;
export type Role = (typeof roles)[number];
export const key = "campus_session";
async function secret() {
  const value = process.env.SESSION_SECRET;
  if (!value || value.length < 32) throw Error("Session configuration missing");
  return new Uint8Array(
    await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
  );
}
export async function seal(role: Role, token: string) {
  return new EncryptJWT({ role, token })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setIssuedAt()
    .setExpirationTime("15m")
    .encrypt(await secret());
}
export async function session(value?: string) {
  if (value)
    try {
      const { payload } = await jwtDecrypt(value, await secret());
      const role = roles.find((r) => payload.role === r);
      if (role && typeof payload.token === "string")
        return { role, token: payload.token };
    } catch {}
  return null;
}
