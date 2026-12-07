"use client";

import React, { useState, useEffect, useRef } from "react";
import { signOut, useSession } from "next-auth/react";
import imageCompression from "browser-image-compression";
import Link from "next/link";

export default function DashboardPage() {
  const { data: session, status } = useSession();

  // --- States ---
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [quizResults, setQuizResults] = useState<any[]>([]);
  const [myCourses, setMyCourses] = useState<any[]>([]);
  const [pendingCourses, setPendingCourses] = useState<any[]>([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [availableCourses, setAvailableCourses] = useState<any[]>([]);
  const [isLoadingAvailable, setIsLoadingAvailable] = useState(true);

  // --- Modal States ---
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedCourse, setSelectedCourse] = useState<any>(null);
  const [slipFile, setSlipFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // --- Slider Refs ---
  const myCourseRef = useRef<HTMLDivElement>(null);
  const pendingRef = useRef<HTMLDivElement>(null);
  const availableRef = useRef<HTMLDivElement>(null);
  const [myCourseIndex, setMyCourseIndex] = useState(0);
  const [pendingIndex, setPendingIndex] = useState(0);
  const [availableIndex, setAvailableIndex] = useState(0);

  useEffect(() => {
    if (document.documentElement.classList.contains("dark")) setIsDarkMode(true);
  }, []);

  const toggleTheme = () => {
    setIsDarkMode(!isDarkMode);
    if (!isDarkMode) document.documentElement.classList.add("dark");
    else document.documentElement.classList.remove("dark");
  };

  // JWT Token හරහා Leaderboard (පාඨමාලාව, ස්ථානය සහ Top 3) ප්‍රතිඵල ගෙන ඒම
  useEffect(() => {
    const fetchQuizResults = async () => {
      try {
        const res = await fetch("/api/student/quizzes/leaderboard", { cache: "no-store" });
        const data = await res.json();
        if (res.ok && data.success) {
          setQuizResults(data.data || []);
        }
      } catch (error) {
        console.error(error);
      }
    };
    if (status === "authenticated") fetchQuizResults();
  }, [status]);

  // JWT Token හරහා සිසුවාගේ පාඨමාලා ගෙන ඒම
  useEffect(() => {
    const fetchMyCourses = async () => {
      try {
        const res = await fetch("/api/student/courses", { cache: "no-store" });
        const data = await res.json();
        if (res.ok) {
          setMyCourses(data.approvedCourses || []);
          setPendingCourses(data.pendingCourses || []);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoadingCourses(false);
      }
    };
    if (status === "authenticated") fetchMyCourses();
    else if (status === "unauthenticated") setIsLoadingCourses(false);
  }, [status]);

  useEffect(() => {
    const fetchAvailableCourses = async () => {
      try {
        const res = await fetch("/api/courses", { cache: "no-store" });
        const data = await res.json();
        if (res.ok) setAvailableCourses(data.data.filter((c: any) => c.isVisible === true) || []);
      } catch (error) {
        console.error(error);
      } finally {
        setIsLoadingAvailable(false);
      }
    };
    fetchAvailableCourses();
  }, []);

  const handleScroll = (ref: React.RefObject<HTMLDivElement | null>, setIndex: (idx: number) => void, totalItems: number) => {
    if (!ref.current) return;
    const { scrollLeft, scrollWidth } = ref.current;
    const itemWidth = scrollWidth / totalItems;
    setIndex(Math.round(scrollLeft / itemWidth));
  };

  const handleEnrollClick = (course: any) => {
    setSelectedCourse(course);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedCourse(null);
    setSlipFile(null);
  };

  const handleSubmitSlip = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!slipFile) {
      alert("කරුණාකර Bank Slip එක ඇතුළත් කරන්න.");
      return;
    }

    if (status !== "authenticated") return alert("කරුණාකර නැවත ලොග් වන්න.");

    setIsSubmitting(true);
    try {
      let fileToUpload: File | Blob = slipFile;

      if (slipFile.type.startsWith("image/")) {
        fileToUpload = await imageCompression(slipFile, {
          maxSizeMB: 0.15,
          maxWidthOrHeight: 800,
          useWebWorker: true
        });
      }

      const reader = new FileReader();
      reader.readAsDataURL(fileToUpload);
      reader.onload = async () => {
        const numericPrice = Number(selectedCourse.price?.replace(/[^0-9]/g, '')) || 0;

        const res = await fetch("/api/enroll", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            courseId: selectedCourse._id,
            courseTitle: selectedCourse.title,
            amount: numericPrice,
            slipImage: reader.result,
          }),
        });

        const data = await res.json();
        if (res.ok) {
          alert("ඔබේ රිසිට් පත සාර්ථකව යොමු කරන ලදී!");
          window.location.reload();
        } else {
          alert(data.message || "දෝෂයක් මතු විය.");
        }
        setIsSubmitting(false);
      };
    } catch (error) {
      alert("තාක්ෂණික දෝෂයකි.");
      setIsSubmitting(false);
    }
  };

  const themeBg = isDarkMode ? "bg-slate-900 text-slate-100" : "bg-slate-50 text-slate-800";
  const headerBg = isDarkMode ? "bg-slate-900/80 border-slate-800" : "bg-white/80 border-slate-200";
  const logoTextColor = isDarkMode ? "text-white" : "text-slate-900";
  const sectionTitleColor = isDarkMode ? "text-white" : "text-slate-900";
  const cardBg = isDarkMode ? "bg-slate-800 border-slate-700" : "bg-white border-slate-100";
  const cardTitle = isDarkMode ? "text-white" : "text-slate-800";
  const inputBg = isDarkMode ? "bg-slate-700 border-slate-600 text-white placeholder-slate-400" : "bg-slate-50 border-slate-200 text-slate-900";
  const modalOverlayBg = isDarkMode ? "bg-slate-950/80" : "bg-slate-900/60";
  const modalBodyBg = isDarkMode ? "bg-slate-800 border-slate-700" : "bg-white border-transparent";
  const modalBoxBg = isDarkMode ? "bg-slate-700/50 border-slate-600" : "bg-slate-50 border-slate-200";
  const textPrimary = isDarkMode ? "text-white" : "text-slate-900";
  const textSecondary = isDarkMode ? "text-slate-400" : "text-slate-500";

  return (
    <div className={`modern-font flex min-h-screen flex-col transition-colors duration-300 ${themeBg}`}>

      {/* --- Header --- */}
      <header className={`sticky top-0 z-50 w-full border-b backdrop-blur-md transition-all duration-300 ${headerBg}`}>
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-6 md:py-4">
          <div className="flex items-center gap-2 md:gap-3">
            <img src="/logo.png" alt="20minutes.lk Logo" className="h-7 w-auto sm:h-8 md:h-10 rounded-xl shadow-sm opacity-95" />
            <span className={`logo-font text-lg md:text-2xl font-semibold truncate ${logoTextColor}`}>20minutes.lk</span>
          </div>

          <div className="flex items-center space-x-3 md:space-x-5 flex-shrink-0">
            <button
              onClick={toggleTheme}
              className={`rounded-full p-2 transition-colors focus:outline-none ${isDarkMode ? 'bg-slate-800 text-yellow-400 hover:bg-slate-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {isDarkMode ? (
                <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20"><path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" /></svg>
              ) : (
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
              )}
            </button>

            <div className="hidden md:block font-medium text-sm">
              ආයුබෝවන්, <span className="text-blue-500 font-bold">{session?.user?.name || "ශිෂ්‍යයා"}</span>
            </div>

            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="rounded-full bg-red-500/10 border border-red-500/50 px-4 py-1.5 text-xs md:text-sm font-semibold text-red-500 transition hover:bg-red-500 hover:text-white"
            >
              ඉවත් වන්න
            </button>
          </div>
        </div>
      </header>

      <main className="flex-grow mx-auto w-full max-w-7xl p-4 md:p-6 mt-4">

        {isLoadingCourses ? (
          <div className="flex justify-center items-center h-40">
            <p className="text-lg font-bold text-slate-400 animate-pulse">ඔබගේ දත්ත ගෙනෙමින් පවතී...</p>
          </div>
        ) : (
          <>
            {/* 1. මගේ පාඨමාලා + IQ පුහුණු මෙවලම් (සල්ලි ගෙවූ ළමයින්ට පමණි) */}
            {myCourses.length > 0 && (
              <>
                <section className="mb-8 md:mb-10">
                  <Link
                    href="/dashboard/iq-tools"
                    className="group flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-blue-600 p-5 md:p-6 text-white shadow-md hover:shadow-xl hover:-translate-y-0.5 transition-all"
                  >
                    <div className="flex items-center gap-4 text-center sm:text-left">
                      <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-white/20 text-3xl backdrop-blur-sm group-hover:scale-110 transition-transform">
                        🧩
                      </div>
                      <div>
                        <h3 className="text-lg md:text-xl font-extrabold">IQ 3D පුහුණු මෙවලම් (IQ Practice Tools)</h3>
                        <p className="text-xs md:text-sm text-indigo-100 font-medium mt-1">
                          දාදු කැට, දිගහැරුම් පෙට්ටි සහ 3D ඝනක ප්‍රායෝගිකව අත්හදා බලා පුහුණු වන්න.
                        </p>
                      </div>
                    </div>
                    <span className="flex-shrink-0 rounded-full bg-white px-6 py-2.5 text-xs md:text-sm font-extrabold text-indigo-700 shadow-sm group-hover:bg-indigo-50 transition-colors">
                      පිවිසෙන්න &rarr;
                    </span>
                  </Link>
                </section>

                <section className="mb-12 md:mb-16">
                  <h2 className={`mb-6 text-xl md:text-2xl font-bold border-l-4 border-emerald-500 pl-3 ${sectionTitleColor}`}>මගේ පාඨමාලා (My Courses)</h2>

                  <div
                    ref={myCourseRef}
                    onScroll={() => handleScroll(myCourseRef as any, setMyCourseIndex, myCourses.length)}
                    className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 md:flex-wrap md:justify-start md:gap-8 md:overflow-visible [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']"
                  >
                    {myCourses.map((course) => {
                      const fullCourse = availableCourses.find(c => c._id === course.courseId);
                      return (
                        <div key={course._id} className={`flex-none w-[75%] sm:w-[45%] md:w-[30%] snap-center overflow-hidden rounded-2xl shadow-sm transition hover:shadow-md border flex flex-col ${cardBg}`}>
                          {fullCourse?.coverImage ? (
                            <img src={fullCourse.coverImage} className="w-full h-32 md:h-40 object-cover" alt="Cover" />
                          ) : (
                            <div className="bg-emerald-500/10 h-32 md:h-40 flex items-center justify-center">
                              <svg className="w-10 h-10 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                            </div>
                          )}
                          <div className="p-5 flex flex-col flex-grow justify-between">
                            <h3 className={`mb-4 text-sm md:text-base font-bold line-clamp-2 ${cardTitle}`}>{course.courseTitle}</h3>
                            <Link
                              href={`/course/${course.courseId}`}
                              className="w-full text-center rounded-full bg-emerald-500 py-2.5 text-xs md:text-sm font-bold text-white hover:bg-emerald-600 transition shadow-sm mt-auto block"
                            >
                              පාඨමාලාවට පිවිසෙන්න
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </>
            )}

            {/* 2. අනුමැතිය පවතින */}
            {pendingCourses.length > 0 && (
              <section className="mb-12 md:mb-16">
                <h2 className={`mb-6 text-xl md:text-2xl font-bold border-l-4 border-amber-500 pl-3 ${sectionTitleColor}`}>අනුමැතිය පවතින (Pending Approvals)</h2>

                <div
                  ref={pendingRef}
                  onScroll={() => handleScroll(pendingRef as any, setPendingIndex, pendingCourses.length)}
                  className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 md:flex-wrap md:justify-start md:gap-8 md:overflow-visible [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']"
                >
                  {pendingCourses.map((course) => {
                    const fullCourse = availableCourses.find(c => c._id === course.courseId);
                    return (
                      <div key={course._id} className={`flex-none w-[75%] sm:w-[45%] md:w-[30%] snap-center overflow-hidden rounded-2xl shadow-sm border relative opacity-80 flex flex-col ${cardBg}`}>
                        <div className="absolute top-3 right-3 bg-amber-500/90 text-white shadow-sm text-xs font-bold px-2.5 py-1 rounded-full z-10">Pending</div>
                        {fullCourse?.coverImage ? (
                          <img src={fullCourse.coverImage} className="w-full h-32 md:h-40 object-cover grayscale opacity-70" alt="Cover" />
                        ) : (
                          <div className="bg-slate-500/10 h-32 md:h-40 flex items-center justify-center">
                            <svg className={`w-10 h-10 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                          </div>
                        )}
                        <div className="p-5 flex flex-col flex-grow justify-between">
                          <h3 className={`mb-2 text-sm md:text-base font-bold line-clamp-2 ${cardTitle}`}>{course.courseTitle}</h3>
                          <p className={`text-xs mb-4 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Admin විසින් රිසිට් පත පරීක්ෂා කරමින් පවතී.</p>
                          <button disabled className={`w-full rounded-full py-2.5 text-xs md:text-sm font-bold cursor-not-allowed mt-auto ${isDarkMode ? 'bg-slate-700 text-slate-500' : 'bg-slate-100 text-slate-400'}`}>
                            අනුමත වනතුරු රැඳෙන්න
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ළමයාට කිසිම පාඨමාලාවක් නැත්නම් */}
            {myCourses.length === 0 && pendingCourses.length === 0 && (
              <div className={`mb-12 p-8 text-center rounded-2xl border ${isDarkMode ? 'border-slate-700 bg-slate-800/50' : 'border-slate-200 bg-slate-50'}`}>
                <h3 className={`text-lg font-bold mb-2 ${textPrimary}`}>ඔබ තවමත් කිසිදු පාඨමාලාවකට ඇතුළත් වී නොමැත! 📚</h3>
                <p className={`text-sm ${textSecondary}`}>පහතින් ඇති පාඨමාලා වලින් ඔබට අවශ්‍ය පාඨමාලාව තෝරාගෙන ඇතුළත් වන්න.</p>
              </div>
            )}
          </>
        )}

        {/* 🏆 MCQ විභාග ප්‍රතිඵල සහ පාඨමාලා අනුව ස්ථාන (Rankings & Top 3) */}
        {quizResults.length > 0 && (
          <section className="mb-12 md:mb-16">
            <h2 className={`mb-6 text-xl md:text-2xl font-bold border-l-4 border-purple-500 pl-3 ${sectionTitleColor}`}>
              මුහුණ දුන් MCQ විභාග ප්‍රතිඵල සහ ස්ථාන (Quiz Results & Ranks)
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {quizResults.map((result) => {
                const percentage =
                  result.percentage !== undefined
                    ? result.percentage
                    : result.totalQuestions > 0
                    ? Number(((result.score / result.totalQuestions) * 100).toFixed(1))
                    : 0;

                const rankMedal =
                  result.myRank === 1
                    ? "🥇"
                    : result.myRank === 2
                    ? "🥈"
                    : result.myRank === 3
                    ? "🥉"
                    : "🏅";

                return (
                  <div
                    key={result._id}
                    className={`rounded-2xl border p-5 md:p-6 shadow-sm flex flex-col justify-between transition-all hover:shadow-md ${cardBg}`}
                  >
                    {/* පාඨමාලාවේ නම, විභාගයේ නම සහ දිනය */}
                    <div className="mb-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 border border-blue-500/20 px-3 py-1 text-xs font-bold text-blue-600 dark:text-blue-400">
                          📚 {result.courseTitle || "පාඨමාලාව"}
                        </span>
                        <span className={`text-xs font-medium ${textSecondary}`}>
                          {result.createdAt ? new Date(result.createdAt).toLocaleDateString('si-LK') : ""}
                        </span>
                      </div>
                      <h3 className={`text-base md:text-lg font-extrabold leading-snug ${textPrimary}`}>
                        {result.quizTitle}
                      </h3>
                    </div>

                    {/* සිසුවාගේ තමන්ගේ ලකුණු සහ ස්ථානය */}
                    <div className={`grid grid-cols-2 gap-3 p-4 rounded-xl border mb-5 ${isDarkMode ? 'bg-slate-900/60 border-slate-700' : 'bg-purple-50/60 border-purple-100'}`}>
                      <div>
                        <p className={`text-xs font-bold mb-1 ${textSecondary}`}>ඔබේ ස්ථානය (My Rank)</p>
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-xl md:text-2xl font-black text-purple-600 dark:text-purple-400">
                            {result.myRank ? `${rankMedal} ${result.myRank} වන ස්ථානය` : "N/A"}
                          </span>
                        </div>
                        {result.totalParticipants > 0 && (
                          <p className={`text-[11px] font-semibold mt-0.5 ${textSecondary}`}>
                            සිසුන් {result.totalParticipants} දෙනෙකු අතරින්
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className={`text-xs font-bold mb-1 ${textSecondary}`}>ඔබේ ලකුණු (My Score)</p>
                        <p className="text-xl md:text-2xl font-black text-blue-600 dark:text-blue-400">
                          {result.totalQuestions > 0 ? `${result.score} / ${result.totalQuestions}` : `${percentage}%`}
                        </p>
                        <span className={`inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${percentage >= 50 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300'}`}>
                          {percentage}%
                        </span>
                      </div>
                    </div>

                    {/* පළමු ස්ථාන 3 (Top 3 Leaderboard) */}
                    {result.topThree && result.topThree.length > 0 && (
                      <div>
                        <p className={`text-xs font-extrabold uppercase tracking-wider mb-2.5 ${textSecondary}`}>
                          🏆 පාඨමාලාවේ පළමු ස්ථාන 3 (Top 3)
                        </p>
                        <div className="space-y-2">
                          {result.topThree.map((top: any) => {
                            const medal = top.rank === 1 ? "🥇" : top.rank === 2 ? "🥈" : "🥉";
                            const rowHighlight = top.isMe
                              ? isDarkMode
                                ? "bg-blue-900/40 border-blue-500/60"
                                : "bg-blue-50 border-blue-300"
                              : isDarkMode
                              ? "bg-slate-700/40 border-slate-700"
                              : "bg-slate-50 border-slate-200/80";

                            return (
                              <div
                                key={top.rank}
                                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs md:text-sm ${rowHighlight}`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="text-base md:text-lg flex-shrink-0">{medal}</span>
                                  <span className={`font-bold truncate ${textPrimary}`}>
                                    {top.name}
                                  </span>
                                  {top.isMe && (
                                    <span className="flex-shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                      ඔබ
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                                  {top.totalQuestions > 0 && (
                                    <span className={`text-xs font-semibold ${textSecondary}`}>
                                      ({top.score}/{top.totalQuestions})
                                    </span>
                                  )}
                                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                                    {top.percentage}%
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. ලබාගත හැකි අලුත් පාඨමාලා */}
        <section>
          <h2 className={`mb-6 text-xl md:text-2xl font-bold border-l-4 border-blue-500 pl-3 ${sectionTitleColor}`}>අලුත් පාඨමාලා (Available Courses)</h2>

          {isLoadingAvailable ? (
            <div className="text-center py-10 font-bold text-slate-400 animate-pulse">
              අලුත් පාඨමාලා ලබාගනිමින් පවතී...
            </div>
          ) : availableCourses.length === 0 ? (
            <div className={`p-8 text-center rounded-2xl border ${cardBg}`}>
              <p className={textSecondary}>දැනට අලුත් පාඨමාලා කිසිවක් නොමැත.</p>
            </div>
          ) : (
            <div
              ref={availableRef}
              onScroll={() => handleScroll(availableRef as any, setAvailableIndex, availableCourses.length)}
              className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 md:flex-wrap md:justify-start md:gap-8 md:overflow-visible [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']"
            >
              {availableCourses.map((course) => (
                <div key={course._id} className={`flex-none w-[75%] sm:w-[45%] md:w-[30%] snap-center flex flex-col overflow-hidden rounded-2xl shadow-sm transition hover:shadow-md border hover:-translate-y-1 duration-300 ${cardBg}`}>
                  {course.coverImage ? (
                    <img src={course.coverImage} className="w-full h-40 md:h-48 object-cover" alt="Cover" />
                  ) : (
                    <div className="bg-blue-500/10 h-40 md:h-48 flex items-center justify-center">
                      <svg className="w-10 h-10 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
                    </div>
                  )}
                  <div className="p-5 flex flex-col flex-grow justify-between">
                    <div>
                      <h3 className={`mb-2 text-sm md:text-base font-bold line-clamp-2 ${cardTitle}`}>{course.title}</h3>
                      <p className="text-sm font-extrabold text-blue-500 mb-4">{course.price || "මාසික ගාස්තුව අදාළ වේ"}</p>
                    </div>
                    <button
                      onClick={() => handleEnrollClick(course)}
                      className="w-full rounded-full bg-blue-600 py-2.5 text-xs md:text-sm font-bold text-white hover:bg-blue-700 transition shadow-sm mt-auto"
                    >
                      ඇතුළත් වන්න (Enroll)
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* --- Footer --- */}
      <footer className={`px-4 py-10 transition-colors duration-300 md:px-6 md:py-16 mt-12 ${isDarkMode ? 'bg-black text-slate-400 border-t border-slate-900' : 'bg-slate-900 text-slate-300'}`}>
        <div className="mx-auto grid max-w-7xl gap-10 md:grid-cols-3 md:gap-12">
          <div>
            <div className="flex items-center gap-3 mb-4 md:mb-6">
              <img src="/logo.png" alt="20minutes.lk Logo" className="h-8 w-auto md:h-10 opacity-90 rounded-xl" />
              <h3 className="logo-font text-xl font-extrabold text-white md:text-2xl tracking-tight">20minutes.lk</h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              තරග විභාග ජයගැනීමට අවශ්‍ය නිවැරදිම මඟපෙන්වීම ලබාදෙන ශ්‍රී ලංකාවේ ප්‍රමුඛතම මාර්ගගත වේදිකාව.
            </p>
          </div>

          <div>
            <h4 className="mb-4 text-base font-bold text-white md:mb-6 md:text-lg">අපව සම්බන්ධ කරගන්න</h4>
            <ul className="space-y-4 text-sm text-slate-400">
              <li className="flex items-start"><span className="mr-3 text-lg mt-0.5">📍</span><span>Sewana Mawatha, Gagabada Road,<br/>Suwarapola, Piliyandala</span></li>
              <li className="flex items-center"><span className="mr-3 text-lg">💬</span><span>071 968 9513 (WhatsApp)</span></li>
            </ul>
          </div>
        </div>
      </footer>

      {/* Payment Modal */}
      {isModalOpen && selectedCourse && (
        <div className={`fixed inset-0 z-[60] flex items-center justify-center p-4 backdrop-blur-sm ${modalOverlayBg}`}>
          <div className={`w-full max-w-lg rounded-3xl p-6 md:p-8 shadow-2xl animate-in fade-in zoom-in border ${modalBodyBg}`}>
            <div className={`mb-5 flex items-center justify-between border-b pb-4 ${isDarkMode ? 'border-slate-700' : 'border-slate-100'}`}>
              <h3 className={`text-lg md:text-xl font-extrabold ${sectionTitleColor}`}>පාඨමාලාවට ඇතුළත් වීම</h3>
              <button onClick={handleCloseModal} className={`rounded-full p-1.5 transition-colors ${isDarkMode ? 'bg-slate-700 text-slate-400 hover:text-red-400' : 'bg-slate-100 text-slate-400 hover:text-red-500'}`}>
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>

            <div className={`mb-6 rounded-2xl p-4 border ${isDarkMode ? 'bg-blue-900/20 border-blue-800/30' : 'bg-blue-50/50 border-blue-100/50'}`}>
              <p className={`font-bold text-sm ${cardTitle}`}>{selectedCourse.title}</p>
              <p className="mt-2 font-extrabold text-blue-500 text-lg">ගෙවිය යුතු මුදල: {selectedCourse.price || "මාසික ගාස්තුව අදාළ වේ"}</p>
            </div>

            <div className="mb-6 max-h-40 overflow-y-auto pr-2">
              <h4 className={`mb-2 text-sm font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>පහත බැංකු ගිණුමකට මුදල් තැන්පත් කරන්න:</h4>

              {selectedCourse.bankAccounts?.length > 0 ? (
                selectedCourse.bankAccounts.map((bank: any, idx: number) => (
                  <div key={idx} className={`mb-3 rounded-xl p-3 text-sm border space-y-1 ${modalBoxBg} ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                    <p><strong className="font-bold">බැංකුව:</strong> {bank.bankName} - {bank.branch}</p>
                    <p><strong className="font-bold">ගිණුම් අංකය:</strong> <span className="font-bold text-blue-500 text-base ml-1">{bank.accNumber}</span></p>
                    <p><strong className="font-bold">නම:</strong> {bank.accName}</p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-red-500 font-bold bg-red-50 p-3 rounded-lg">මෙම පාඨමාලාවට ගිණුම් විස්තර ඇතුළත් කර නොමැත.</p>
              )}
            </div>

            <form onSubmit={handleSubmitSlip}>
              <div className="mb-6">
                <label className={`mb-2 block text-sm font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-600'}`}>බැංකු රිසිට් පත (Bank Slip) උඩුගත කරන්න</label>
                <input
                  type="file"
                  required
                  accept="image/*,application/pdf"
                  onChange={(e) => setSlipFile(e.target.files ? e.target.files[0] : null)}
                  className={`block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:px-4 file:py-2 file:text-xs file:font-bold transition-all ${inputBg} ${isDarkMode ? 'file:bg-blue-900/40 file:text-blue-400 hover:file:bg-blue-800/50' : 'file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100'}`}
                />
              </div>

              <div className="flex justify-end space-x-3 mt-8">
                <button type="button" onClick={handleCloseModal} className={`rounded-full px-5 py-2.5 text-sm font-bold ${isDarkMode ? 'bg-slate-700 text-slate-300 hover:bg-slate-600' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>අවලංගු කරන්න</button>
                <button type="submit" disabled={isSubmitting} className="rounded-full bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md disabled:opacity-70 hover:bg-blue-700">{isSubmitting ? "යොමු කරමින් පවතී..." : "Slip එක යොමු කරන්න"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}