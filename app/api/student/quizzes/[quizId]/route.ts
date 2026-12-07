import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import connectToDatabase from "@/lib/mongodb";
import Quiz from "@/models/Quiz";
import Enrollment from "@/models/Enrollment";
import { getCachedData } from "@/lib/cache";

type Context = { params: Promise<{ quizId: string }> | { quizId: string } };

export async function GET(req: NextRequest, context: Context) {
  try {
    // JWT Token පරීක්ෂාව
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const resolvedParams = await context.params;
    await connectToDatabase();

    const quiz: any = await getCachedData(
      `quiz_details_${resolvedParams.quizId}`,
      async () => {
        return await Quiz.findById(resolvedParams.quizId).lean();
      },
      10
    );

    if (!quiz) {
      return NextResponse.json({ success: false, message: "Quiz not found" }, { status: 404 });
    }

    const isAdmin = typeof token.role === "string" && token.role.toLowerCase() === "admin";

    if (!isAdmin) {
      // සඟවා ඇති (Hidden) විභාග සිසුන්ට නොපෙන්වීම
      if (quiz.isVisible === false) {
        return NextResponse.json({ success: false, message: "මෙම ප්‍රශ්න පත්‍රය දැනට විවෘත නැත." }, { status: 403 });
      }

      // සිසුවා මෙම විභාගය අදාළ පාඨමාලාවට අනුමත වී ඇත්දැයි පරීක්ෂා කිරීම
      const quizCourseIds: string[] = quiz.courseIds?.length
        ? quiz.courseIds.map((id: any) => id.toString())
        : quiz.courseId
        ? [quiz.courseId.toString()]
        : [];

      if (quizCourseIds.length > 0) {
        const corePhone = String(token.phone).replace(/\s+/g, "").slice(-9);
        const hasAccess = await Enrollment.findOne({
          userPhone: { $regex: `${corePhone}$` },
          courseId: { $in: quizCourseIds },
          status: "approved",
        })
          .select("_id")
          .lean();

        if (!hasAccess) {
          return NextResponse.json(
            { success: false, message: "මෙම ප්‍රශ්න පත්‍රයට පිවිසීමට අදාළ පාඨමාලාවට ලියාපදිංචි වී තිබිය යුතුය." },
            { status: 403 }
          );
        }
      }
    }

    // Database එකේ කාලය සේව් වී ඇති නම කුමක් වුවත් 'duration' ලෙස ලබා දීම
    const examTime = quiz.duration || quiz.timeLimit || quiz.time || null;

    return NextResponse.json({
      success: true,
      data: {
        ...quiz,
        duration: examTime,
      },
    });
  } catch (error) {
    console.error("Quiz fetch error:", error);
    return NextResponse.json({ success: false, message: "Server Error" }, { status: 500 });
  }
}