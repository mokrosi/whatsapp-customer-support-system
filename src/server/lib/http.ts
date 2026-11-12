import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AuthService, SESSION_COOKIE } from "@/server/services/auth.service";
import type { SessionUser } from "@/types/api";
import type { Role } from "@/types/domain";
import { badRequest, forbidden, HttpError, unauthorized } from "./errors";

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: NextRequest, params: Record<string, string>) => Promise<unknown>;

/**
 * Wrap a controller action as a Next.js route handler: JSON in/out and
 * HttpError → status code mapping.
 */
export function action(fn: Handler) {
  return async (req: NextRequest, ctx: Ctx) => {
    try {
      const result = await fn(req, (await ctx?.params) ?? {});
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message, code: err.code, details: err.details }, { status: err.status });
      }
      if (err instanceof ZodError) {
        return NextResponse.json(
          { error: err.issues[0]?.message ?? "Invalid input", code: "validation", details: err.issues },
          { status: 400 },
        );
      }
      console.error("[api]", req.method, req.nextUrl.pathname, err);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return AuthService.sessionUser(token);
}

export async function requireUser(roles?: Role[]): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) throw unauthorized();
  if (roles && !roles.includes(user.role)) throw forbidden();
  return user;
}

export const MANAGERS: Role[] = ["admin", "supervisor"];

export async function parseBody<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw badRequest("Request body must be JSON");
  }
  return schema.parse(json);
}

export function intParam(value: string | undefined, name = "id") {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) throw badRequest(`Invalid ${name}`);
  return n;
}
