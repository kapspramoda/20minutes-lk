import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import connectToDatabase from "@/lib/mongodb";
import AdminSession from "@/models/AdminSession";

export async function GET(req: NextRequest) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || token.role !== "admin" || !token.sessionId) {
      return NextResponse.json({ valid: false, logout: true, reason: "unauthorized" }, { status: 401 });
    }

    await connectToDatabase();
    const activeSession: any = await AdminSession.findOne({ key: "active_admin" }).lean();

    // Database එකේ නැත්නම් හෝ වෙනත් උපාංගයකින් අලුතින් ලොග් වී ඇත්නම්
    if (!activeSession || activeSession.sessionId !== token.sessionId) {
      return NextResponse.json({ valid: false, logout: true, reason: "another_device" });
    }

    // Session කාල සීමාව අවසන් වී ඇත්නම්
    if (activeSession.expiresAt && new Date() > new Date(activeSession.expiresAt)) {
      return NextResponse.json({ valid: false, logout: true, reason: "expired" });
    }

    return NextResponse.json({ valid: true, logout: false });
  } catch (error) {
    console.error("Admin session check error:", error);
    return NextResponse.json({ valid: false, logout: false }, { status: 500 });
  }
}