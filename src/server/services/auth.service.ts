import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { env } from "@/server/config/env";
import { UserModel } from "@/server/models/user.model";
import type { SessionUser } from "@/types/api";

export const SESSION_COOKIE = "wsd_session";
const SESSION_DAYS = 7;
const secret = new TextEncoder().encode(env.sessionSecret);

export const AuthService = {
  hashPassword(password: string) {
    return bcrypt.hash(password, 10);
  },

  async verifyCredentials(email: string, password: string) {
    const user = await UserModel.findByEmail(email);
    if (!user || !user.isActive) return null;
    const ok = await bcrypt.compare(password, user.passwordHash);
    return ok ? user : null;
  },

  async createToken(userId: number) {
    return new SignJWT({})
      .setProtectedHeader({ alg: "HS256" })
      .setSubject(String(userId))
      .setIssuedAt()
      .setExpirationTime(`${SESSION_DAYS}d`)
      .sign(secret);
  },

  async userIdFromToken(token: string | undefined | null) {
    if (!token) return null;
    try {
      const { payload } = await jwtVerify(token, secret);
      const id = Number(payload.sub);
      return Number.isFinite(id) ? id : null;
    } catch {
      return null;
    }
  },

  async sessionUser(token: string | undefined | null): Promise<SessionUser | null> {
    const id = await this.userIdFromToken(token);
    if (!id) return null;
    const user = await UserModel.findById(id);
    if (!user || !user.isActive) return null;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      maxChats: user.maxChats,
      departmentIds: await UserModel.departmentIds(user.id),
    };
  },

  cookieOptions() {
    return {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: env.isProd && process.env.COOKIE_SECURE !== "false",
      path: "/",
      maxAge: SESSION_DAYS * 86400,
    };
  },
};

/** Read a cookie value from a raw Cookie header (Socket.IO handshake). */
export function readCookie(header: string | undefined, name: string) {
  if (!header) return null;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}
