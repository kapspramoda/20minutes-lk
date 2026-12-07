import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import connectToDatabase from "@/lib/mongodb";
import Quiz from "@/models/Quiz";
import QuizResult from "@/models/QuizResult";
import Enrollment from "@/models/Enrollment";
import User from "@/models/User";

const getCorePhone = (p: string | undefined | null) => {
  if (!p) return "";
  return p.toString().replace(/\s+/g, "").slice(-9);
};

export async function GET(req: NextRequest) {
  try {
    // 🔴 URL query එක වෙනුවට JWT Token එකෙන්ම සිසුවා හඳුනාගැනීම
    const token = await getToken({
      req,
      secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
    });

    if (!token || !token.phone) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 }
      );
    }

    await connectToDatabase();

    const myCorePhone = getCorePhone(String(token.phone));
    if (!myCorePhone) {
      return NextResponse.json({ success: true, data: [] });
    }

    // 1. මෙම සිසුවා මුහුණ දුන් සියලුම විභාග ප්‍රතිඵල ගෙන ඒම
    const myResults: any[] = await QuizResult.find({
      userPhone: { $regex: `${myCorePhone}$` }
    })
      .sort({ createdAt: -1 })
      .lean();

    if (myResults.length === 0) {
      return NextResponse.json({ success: true, data: [] });
    }

    // 2. මෙම සිසුවා අනුමත වී සිටින පාඨමාලා ගෙන ඒම
    const myEnrollments: any[] = await Enrollment.find({
      userPhone: { $regex: `${myCorePhone}$` },
      status: "approved"
    })
      .select("-slipImage")
      .lean();

    // 3. සිසුවා කළ විභාග වල විස්තර ගෙන ඒම
    const quizIds = Array.from(new Set(myResults.map(r => r.quizId?.toString()).filter(Boolean)));
    const quizzes: any[] = await Quiz.find({ _id: { $in: quizIds } }).lean();
    const quizMap = new Map(quizzes.map(q => [q._id.toString(), q]));

    // 4. එම විභාග වලට මුහුණ දුන් සියලුම සිසුන්ගේ ප්‍රතිඵල ගෙන ඒම
    const allResultsForQuizzes: any[] = await QuizResult.find({
      quizId: { $in: quizIds }
    }).lean();

    // 5. සිසුන්ගේ නම් ලබා ගැනීමට User ලැයිස්තුව ගෙන ඒම
    const allUsers: any[] = await User.find({}, { name: 1, phone: 1 }).lean();
    const userNameByCorePhone = new Map<string, string>();
    const userNameById = new Map<string, string>();

    allUsers.forEach(u => {
      if (u.phone) userNameByCorePhone.set(getCorePhone(u.phone), u.name || "සිසුවා");
      if (u._id) userNameById.set(u._id.toString(), u.name || "සිසුවා");
    });

    const coursePhonesCache = new Map<string, Set<string>>();

    const getCourseCorePhones = async (courseId: string, courseTitle: string) => {
      const cacheKey = courseId || courseTitle;
      if (coursePhonesCache.has(cacheKey)) {
        return coursePhonesCache.get(cacheKey)!;
      }

      const enrolled: any[] = await Enrollment.find(
        {
          status: "approved",
          $or: [
            ...(courseId ? [{ courseId }] : []),
            ...(courseTitle ? [{ courseTitle }] : [])
          ]
        },
        { userPhone: 1 }
      ).lean();

      const phoneSet = new Set(enrolled.map(e => getCorePhone(e.userPhone)).filter(Boolean));
      coursePhonesCache.set(cacheKey, phoneSet);
      return phoneSet;
    };

    const calcPercentage = (score: number, totalQuestions?: number) => {
      if (totalQuestions && totalQuestions > 0 && score <= totalQuestions) {
        return Number(((score / totalQuestions) * 100).toFixed(1));
      }
      return Number(Number(score || 0).toFixed(1));
    };

    const leaderboardCards: any[] = [];
    const seenQuizCourse = new Set<string>();

    for (const myRes of myResults) {
      const qId = myRes.quizId?.toString();
      if (!qId) continue;

      const quiz = quizMap.get(qId);
      const quizCourseIds: string[] = quiz?.courseIds?.length
        ? quiz.courseIds.map((id: any) => id.toString())
        : quiz?.courseId
        ? [quiz.courseId.toString()]
        : [];

      const matchedEnrollments = myEnrollments.filter(e =>
        quizCourseIds.includes(e.courseId?.toString())
      );

      const targets =
        matchedEnrollments.length > 0
          ? matchedEnrollments.map(e => ({
              courseId: e.courseId?.toString() || "",
              courseTitle: e.courseTitle || "පාඨමාලාව"
            }))
          : [{ courseId: "", courseTitle: "පොදු විභාගය" }];

      const quizAllResults = allResultsForQuizzes.filter(
        r => r.quizId?.toString() === qId
      );

      for (const target of targets) {
        const dedupeKey = `${qId}_${target.courseId || "ALL"}`;
        if (seenQuizCourse.has(dedupeKey)) continue;
        seenQuizCourse.add(dedupeKey);

        let courseFilteredResults = [...quizAllResults];

        if (target.courseId || target.courseTitle !== "පොදු විභාගය") {
          const validPhones = await getCourseCorePhones(target.courseId, target.courseTitle);
          courseFilteredResults = courseFilteredResults.filter(r =>
            validPhones.has(getCorePhone(r.userPhone))
          );
        }

        const bestByStudent = new Map<string, any>();
        courseFilteredResults.forEach(r => {
          const cp = getCorePhone(r.userPhone);
          if (!cp) return;
          const pct = calcPercentage(r.score, r.totalQuestions);
          const existing = bestByStudent.get(cp);
          if (!existing || pct > existing._pct) {
            bestByStudent.set(cp, { ...r, _corePhone: cp, _pct: pct });
          }
        });

        const rankedList = Array.from(bestByStudent.values());

        rankedList.sort((a, b) => {
          if (b._pct !== a._pct) return b._pct - a._pct;
          if ((a.timeTaken || Number.MAX_SAFE_INTEGER) !== (b.timeTaken || Number.MAX_SAFE_INTEGER)) {
            return (a.timeTaken || Number.MAX_SAFE_INTEGER) - (b.timeTaken || Number.MAX_SAFE_INTEGER);
          }
          return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
        });

        const myIndex = rankedList.findIndex(r => r._corePhone === myCorePhone);
        const myRank = myIndex !== -1 ? myIndex + 1 : null;

        const topThree = rankedList.slice(0, 3).map((r, idx) => {
          const studentName =
            (r.userId && userNameById.get(r.userId.toString())) ||
            userNameByCorePhone.get(r._corePhone) ||
            "සිසුවා";

          return {
            rank: idx + 1,
            name: studentName,
            score: r.score,
            totalQuestions: r.totalQuestions || quiz?.questions?.length || 0,
            percentage: r._pct,
            isMe: r._corePhone === myCorePhone
          };
        });

        const myTotalQ = myRes.totalQuestions || quiz?.questions?.length || 0;

        leaderboardCards.push({
          _id: `${myRes._id}_${target.courseId || "ALL"}`,
          quizId: qId,
          quizTitle: myRes.quizTitle || quiz?.title || "MCQ විභාගය",
          courseId: target.courseId,
          courseTitle: target.courseTitle,
          score: myRes.score,
          totalQuestions: myTotalQ,
          percentage: calcPercentage(myRes.score, myTotalQ),
          myRank,
          totalParticipants: rankedList.length,
          topThree,
          createdAt: myRes.createdAt
        });
      }
    }

    return NextResponse.json({ success: true, data: leaderboardCards });
  } catch (error) {
    console.error("Student leaderboard API error:", error);
    return NextResponse.json({ success: false, message: "Server Error" }, { status: 500 });
  }
}