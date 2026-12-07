"use client";

import React, { useEffect, useState, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [isSessionVerified, setIsSessionVerified] = useState(false);
  const isLoggingOutRef = useRef(false);

  const isAdmin =
    status === "authenticated" && (session?.user as any)?.role === "admin";

  useEffect(() => {
    if (status === "loading") return;

    if (status === "unauthenticated") {
      router.replace("/#login");
      return;
    }

    if (!isAdmin) {
      router.replace("/dashboard");
      return;
    }

    const verifyAdminSession = async () => {
      if (isLoggingOutRef.current) return;
      try {
        const res = await fetch("/api/admin/check-session", { cache: "no-store" });
        const data = await res.json().catch(() => ({}));

        if (res.status === 401 || data.logout) {
          isLoggingOutRef.current = true;
          setIsSessionVerified(false);

          if (data.reason === "another_device") {
            alert("⚠️ වෙනත් උපාංගයකින් Admin ගිණුමට පිවිස ඇති බැවින් මෙම සැසිය ස්වයංක්‍රීයව අවලංගු කෙරේ.");
          } else {
            alert("⏳ ඔබගේ Admin සැසිය අවසන් වී ඇත. කරුණාකර නැවත ලොග් වන්න.");
          }

          signOut({ callbackUrl: "/#login" });
          return;
        }

        if (res.ok && data.valid) {
          setIsSessionVerified(true);
        }
      } catch (error) {
        console.error("Admin session check failed:", error);
      }
    };

    verifyAdminSession();
    const interval = setInterval(verifyAdminSession, 10000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") verifyAdminSession();
    };

    window.addEventListener("focus", verifyAdminSession);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", verifyAdminSession);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [status, isAdmin, router]);

  if (status === "loading" || !isAdmin || !isSessionVerified) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <p className="text-sm font-bold text-slate-500 animate-pulse">
          Admin පිවිසුම් අවසරය පරීක්ෂා කරමින් පවතී...
        </p>
      </div>
    );
  }

  return <>{children}</>;
}