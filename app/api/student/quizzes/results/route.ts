import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import QuizResult from "@/models/QuizResult";
import { getCachedData } from "@/lib/cache";

export async function GET(req: NextRequest) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    if (mongoose.connection.readyState < 1) {
      await mongoose.connect(process.env.MONGODB_URI as string);
    }

    const corePhone = String(token.phone).replace(/\s+/g, "").slice(-9);

    // ඩේටාබේස් එක වෙනුවට Cache එකෙන් ලබා ගැනීම (තත්පර 60)
    const results = await getCachedData(
      `quiz_results_${corePhone}`,
      async () => {
        return await QuizResult.find({
          userPhone: { $regex: `${corePhone}$` },
        })
          .sort({ createdAt: -1 })
          .lean();
      },
      60
    );

    return NextResponse.json({ success: true, data: results });
  } catch (error) {
    console.error("Quiz results error:", error);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}