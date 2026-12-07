import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import QuizResult from "@/models/QuizResult";

export async function POST(req: NextRequest) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (mongoose.connection.readyState < 1) {
      await mongoose.connect(process.env.MONGODB_URI as string);
    }

    const { quizId } = await req.json();

    if (!quizId) {
      return NextResponse.json({ error: "Missing quizId" }, { status: 400 });
    }

    const corePhone = String(token.phone).replace(/\s+/g, "").slice(-9);

    // JWT Token එකේ අංකයෙන්ම මෙම සිසුවා කලින් විභාගය කරලද කියලා පරීක්ෂා කිරීම
    const existingResult: any = await QuizResult.findOne({
      quizId,
      userPhone: { $regex: `${corePhone}$` },
    }).lean();

    if (existingResult) {
      return NextResponse.json({ hasAttempted: true, score: existingResult.score });
    }

    return NextResponse.json({ hasAttempted: false });
  } catch (error) {
    console.error("Check attempt error:", error);
    return NextResponse.json({ error: "Server Error" }, { status: 500 });
  }
}