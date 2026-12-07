import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import mongoose from "mongoose";
import connectToDatabase from "@/lib/mongodb";
import Quiz from "@/models/Quiz";
import QuizResult from "@/models/QuizResult";

export async function POST(req: NextRequest) {
  try {
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const userPhone = String(token.phone).trim();
    const corePhone = userPhone.replace(/\s+/g, "").slice(-9);

    if (!body.quizId) {
      return NextResponse.json({ success: false, message: "Quiz ID නොමැත." }, { status: 400 });
    }

    await connectToDatabase();

    // කලින් මෙම විභාගයට පිළිතුරු යොමු කර ඇත්නම් නැවත සේව් වීම වැළැක්වීම
    const existingAttempt = await QuizResult.findOne({
      quizId: body.quizId,
      userPhone: { $regex: `${corePhone}$` },
    }).lean();

    if (existingAttempt) {
      return NextResponse.json(
        { success: false, message: "ඔබ දැනටමත් මෙම විභාගය සඳහා පිළිතුරු යොමු කර ඇත." },
        { status: 409 }
      );
    }

    // Server එකේදීම ලකුණු නිවැරදිව ගණනය කිරීම (DevTools හරහා ලකුණු වෙනස් කිරීම වැළැක්වීමට)
    const quiz: any = await Quiz.findById(body.quizId).lean();
    let verifiedScore = Number(body.score) || 0;
    let totalQuestions = Number(body.totalQuestions) || 0;

    if (quiz && Array.isArray(quiz.questions)) {
      totalQuestions = quiz.questions.length;
      if (Array.isArray(body.studentAnswers)) {
        verifiedScore = 0;
        quiz.questions.forEach((q: any, idx: number) => {
          if (body.studentAnswers[idx] === q.correctOptionIndex) {
            verifiedScore++;
          }
        });
      }
    }

    const resultPayload: any = {
      ...body,
      userPhone, // Token එකෙන් ගත් සත්‍ය දුරකථන අංකය
      quizId: body.quizId,
      quizTitle: quiz?.title || body.quizTitle,
      score: verifiedScore,
      totalQuestions,
    };

    if (token.id && mongoose.Types.ObjectId.isValid(String(token.id))) {
      resultPayload.userId = token.id;
    }

    await QuizResult.create(resultPayload);

    return NextResponse.json({ success: true, score: verifiedScore });
  } catch (error) {
    console.error("Quiz submit error:", error);
    return NextResponse.json({ success: false, message: "Server Error" }, { status: 500 });
  }
}