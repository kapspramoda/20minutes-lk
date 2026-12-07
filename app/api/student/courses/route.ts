import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import connectToDatabase from "@/lib/mongodb";
import Enrollment from "@/models/Enrollment";
import { getCachedData } from "@/lib/cache";

export async function GET(req: NextRequest) {
  try {
    // JWT Token එකෙන්ම ලොග් වී සිටින සිසුවා හඳුනාගැනීම
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json({ message: "පිවිසුම් අවසරය නොමැත (Unauthorized)." }, { status: 401 });
    }

    const phone = String(token.phone).trim();
    const corePhone = phone.replace(/\s+/g, "").slice(-9);

    await connectToDatabase();

    // ඩේටාබේස් එක වෙනුවට Cache එකෙන් ලබා ගැනීම (තත්පර 60)
    const userCourses = await getCachedData(
      `student_enrollments_${corePhone}`,
      async () => {
        return await Enrollment.find({
          userPhone: { $regex: `${corePhone}$` },
        })
          .select("-slipImage")
          .sort({ createdAt: -1 })
          .lean();
      },
      60
    );

    const approvedCourses = userCourses.filter((course: any) => course.status === "approved");
    const pendingCourses = userCourses.filter((course: any) => course.status === "pending");

    return NextResponse.json({ approvedCourses, pendingCourses }, { status: 200 });
  } catch (error) {
    console.error("Error fetching student courses:", error);
    return NextResponse.json({ message: "දත්ත ලබාගැනීමේදී දෝෂයක් මතු විය." }, { status: 500 });
  }
}