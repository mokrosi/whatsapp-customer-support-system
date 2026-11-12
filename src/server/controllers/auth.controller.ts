import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { env } from "@/server/config/env";
import { forbidden, HttpError } from "@/server/lib/errors";
import { intParam, parseBody, requireUser } from "@/server/lib/http";
import { UserModel } from "@/server/models/user.model";
import { AuthService, SESSION_COOKIE } from "@/server/services/auth.service";
import { Realtime } from "@/server/services/realtime.service";
import { DistributionService } from "@/server/services/distribution.service";

const LoginSchema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});

async function startSession(userId: number) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, await AuthService.createToken(userId), AuthService.cookieOptions());
  return res;
}

export const AuthController = {
  async login(req: NextRequest) {
    const { email, password } = await parseBody(req, LoginSchema);
    const user = await AuthService.verifyCredentials(email, password);
    if (!user) throw new HttpError(401, "Email or password is incorrect", "invalid_credentials");
    if (user.status === "offline") {
      await UserModel.setStatus(user.id, "available");
      await DistributionService.drainQueue(user.id);
    }
    return startSession(user.id);
  },

  async logout() {
    const user = await requireUser().catch(() => null);
    if (user) {
      await UserModel.setStatus(user.id, "offline");
      await Realtime.staff();
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SESSION_COOKIE, "", { ...AuthService.cookieOptions(), maxAge: 0 });
    return res;
  },

  async me() {
    return requireUser();
  },

  /** Prototype-only: switch to another staff profile without re-entering a password. */
  async switchProfile(_req: NextRequest, params: Record<string, string>) {
    if (!env.profileSwitcher) throw forbidden("Profile switching is disabled");
    await requireUser();
    const target = await UserModel.findById(intParam(params.id));
    if (!target || !target.isActive) throw forbidden("Profile not available");
    return startSession(target.id);
  },
};
