import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // සිසුන්ට සහ Home Page එකට පාඨමාලා බැලීමට (GET) ඉඩ දීම
  if (pathname.startsWith("/api/courses") && req.method === "GET") {
    return NextResponse.next();
  }

  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
  });

  // Admin role තිබෙන සහ session කාලය අවසන් නොවූ අලුත් Admin session පමණක් අවසර දීම
  const isValidAdmin =
    typeof token?.role === "string" &&
    token.role.toLowerCase() === "admin" &&
    typeof token?.adminExpiresAt === "number" &&
    Date.now() < token.adminExpiresAt;

  if (!isValidAdmin) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Unauthorized: Admin session expired or invalid" },
        { status: 401 }
      );
    }

    // සාමාන්‍ය ළමයෙක් නම් Dashboard එකටත්, Admin session අවලංගු වී හෝ ලොග් නොවී ඇත්නම් Login වෙතත් යොමු කිරීම
    const isStudent =
      token && String(token.role || "").toLowerCase() !== "admin";
    const redirectPath = isStudent ? "/dashboard" : "/#login";
    return NextResponse.redirect(new URL(redirectPath, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/admin/:path*",
    "/api/courses/:path*",
  ],
};