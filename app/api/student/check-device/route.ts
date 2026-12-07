import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import connectToDatabase from "@/lib/mongodb";
import User from "@/models/User";

async function verifyStudentSession(req: NextRequest) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token) {
      return NextResponse.json({ valid: false, logout: true }, { status: 401 });
    }

    // Admin කෙනෙක් නම් AdminLayout එකෙන් චෙක් වෙන නිසා මෙතනින් skip කිරීම
    if (typeof token.role === "string" && token.role.toLowerCase() === "admin") {
      return NextResponse.json({ valid: true, logout: false });
    }

    const currentSessionId = token.sessionId as string | undefined;
    if (!currentSessionId) {
      return NextResponse.json({ valid: false, logout: true });
    }

    await connectToDatabase();

    let user: any = null;
    if (token.id && mongoose.Types.ObjectId.isValid(String(token.id))) {
      user = await User.findById(token.id).select("activeSessionId").lean();
    } else if (token.phone) {
      user = await User.findOne({ phone: token.phone }).select("activeSessionId").lean();
    }

    // User නැත්නම්, activeSessionId නැත්නම්, හෝ වෙනත් උපාංගයකින් ලොග් වී ID එක වෙනස් වී ඇත්නම්
    if (!user || !user.activeSessionId || user.activeSessionId !== currentSessionId) {
      return NextResponse.json({ valid: false, logout: true });
    }

    return NextResponse.json({ valid: true, logout: false });
  } catch (error) {
    console.error("Student check-device error:", error);
    return NextResponse.json({ valid: false, logout: false }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  return verifyStudentSession(req);
}

export async function POST(req: NextRequest) {
  return verifyStudentSession(req);
}