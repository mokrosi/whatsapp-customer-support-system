import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "wsd_session";

/** Cheap gate: bounce visitors without a session cookie to /login. Real checks happen server-side. */
export function proxy(req: NextRequest) {
  if (!req.cookies.get(SESSION_COOKIE)) {
    const url = new URL("/login", req.url);
    if (req.nextUrl.pathname !== "/") url.searchParams.set("next", req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|login|socket.io|_next/static|_next/image|favicon.ico|icon.png|apple-icon.png).*)"],
};
