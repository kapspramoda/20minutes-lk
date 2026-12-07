import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // සිසුන්ට සහ Home Page එකට පාඨමාලා බැලීමට (GET) ඉඩ දීම
  if (pathname.startsWith("/api/courses") && req.method === "GET") {
    return NextResponse.next();
  }

  // NextAuth route.ts හි ඇති secret එකටම ගැළපෙන සේ token එක කියවීම
  const token = await getToken({
    req,
    secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
  });

  // .env හරහා Admin ලෙස ලොග් වූ අයට පමණක් role === "admin" හිමිවේ
  const isAdmin =
    typeof token?.role === "string" &&
    token.role.toLowerCase() === "admin";

  if (!isAdmin) {
    // API ඉල්ලීමක් නම් 401 Unauthorized ලෙස අවහිර කිරීම
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Unauthorized: Admin access required" },
        { status: 401 }
      );
    }

    // සාමාන්‍ය ළමයෙක් ලොග් වී ඇත්නම් Dashboard එකටත්, නැත්නම් Login වෙතත් යොමු කිරීම
    const redirectPath = token ? "/dashboard" : "/#login";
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