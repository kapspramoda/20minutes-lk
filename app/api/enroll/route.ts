import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import connectToDatabase from "@/lib/mongodb";
import Enrollment from "@/models/Enrollment";

export async function POST(req: NextRequest) {
  try {
    // JWT Token එකෙන් ලොග් වී සිටින සිසුවා තහවුරු කිරීම
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json(
        { success: false, message: "කරුණාකර පළමුව පද්ධතියට ලොග් වන්න." },
        { status: 401 }
      );
    }

    await connectToDatabase();
    const body = await req.json();
    const userPhone = String(token.phone).trim();

    if (!body.courseId || !body.slipImage) {
      return NextResponse.json({ success: false, message: "දත්ත සම්පූර්ණ නැත!" }, { status: 400 });
    }

    await Enrollment.create({
      userPhone, // Token එකෙන් ලබාගත් සත්‍ය අංකය
      courseId: body.courseId,
      courseTitle: body.courseTitle,
      amount: Number(body.amount) || 0,
      slipImage: body.slipImage,
      status: "pending",
    });

    return NextResponse.json({ success: true, message: "රිසිට් පත යොමු කරන ලදී!" }, { status: 201 });
  } catch (error: any) {
    console.error("Enroll error:", error);
    return NextResponse.json({ success: false, message: error.message || "දෝෂයක් මතු විය." }, { status: 500 });
  }
}