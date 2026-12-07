import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import Course from "@/models/Course";
import Enrollment from "@/models/Enrollment";
import { getCachedData } from "@/lib/cache";

const connectDB = async () => {
  if (mongoose.connection.readyState >= 1) return;
  const uri = process.env.MONGODB_URI || process.env.DATABASE_URL;
  if (!uri) throw new Error("Database URI එක .env ෆයිල් එකේ නැත!");
  await mongoose.connect(uri);
};

const isAdminToken = (token: any) => {
  return (
    typeof token?.role === "string" &&
    token.role.toLowerCase() === "admin" &&
    typeof token?.adminExpiresAt === "number" &&
    Date.now() < token.adminExpiresAt
  );
};

// 1. එක පාඨමාලාවක විස්තර පමණක් ලබා ගැනීම (GET)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json(
        { success: false, error: "පිවිසුම් අවසරය නොමැත (Unauthorized)" },
        { status: 401 }
      );
    }

    await connectDB();
    const resolvedParams = await params;
    const isAdmin = isAdminToken(token);

    // Admin නොවේ නම්, මෙම පාඨමාලාවට අනුමත (approved) වී ඇත්දැයි පරීක්ෂා කිරීම
    if (!isAdmin) {
      const corePhone = String(token.phone).replace(/\s+/g, "").slice(-9);
      const enrollment = await Enrollment.findOne({
        courseId: resolvedParams.id,
        userPhone: { $regex: `${corePhone}$` },
        status: "approved",
      })
        .select("_id")
        .lean();

      if (!enrollment) {
        return NextResponse.json(
          { success: false, error: "මෙම පාඨමාලාවට පිවිසීමට ඔබට අවසර නොමැත." },
          { status: 403 }
        );
      }
    }

    // ඩේටාබේස් එක වෙනුවට Cache එකෙන් ලබා ගැනීම
    const course = await getCachedData(
      `course_details_${resolvedParams.id}`,
      async () => {
        return await Course.findById(resolvedParams.id)
          .select("-image -thumbnail -coverImage")
          .lean();
      },
      60
    );

    if (!course) {
      return NextResponse.json({ success: false, error: "Course not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: course }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// 2. පාඨමාලාව Update කිරීම (PUT - Admin Only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!isAdminToken(token)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const resolvedParams = await params;
    const body = await request.json();

    const updatedCourse = await Course.findByIdAndUpdate(resolvedParams.id, body, {
      new: true,
      runValidators: true,
    });

    if (!updatedCourse) {
      return NextResponse.json({ success: false, error: "Course not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: updatedCourse }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

// 3. පාඨමාලාව සම්පූර්ණයෙන්ම Delete කිරීම (DELETE - Admin Only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> | { id: string } }
) {
  try {
    const token = await getToken({
      req: request,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!isAdminToken(token)) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    await connectDB();
    const resolvedParams = await params;
    const deletedCourse = await Course.findByIdAndDelete(resolvedParams.id);

    if (!deletedCourse) {
      return NextResponse.json({ success: false, error: "Course not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "Course deleted successfully" }, { status: 200 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}