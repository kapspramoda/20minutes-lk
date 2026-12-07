"use client";

import { useEffect, useRef } from "react";
import { useSession, signOut } from "next-auth/react";
import { usePathname } from "next/navigation";

export default function StudentSessionGuard() {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const isLoggingOutRef = useRef(false);

  const role = (session?.user as any)?.role;
  const isStudent = status === "authenticated" && role !== "admin";

  useEffect(() => {
    if (!isStudent) return;

    const checkDevice = async () => {
      if (isLoggingOutRef.current) return;

      try {
        const res = await fetch("/api/student/check-device", {
          method: "GET",
          cache: "no-store",
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 401 || data.logout) {
          isLoggingOutRef.current = true;
          alert(
            "⚠️ ඔබගේ ගිණුම වෙනත් උපාංගයකින් ලොග් වී ඇත. ආරක්ෂාව තහවුරු කිරීම සඳහා මෙම උපාංගයෙන් ඔබව ඉවත් කෙරේ."
          );
          signOut({ callbackUrl: "/#login" });
        }
      } catch (error) {
        console.error("Device session check failed:", error);
      }
    };

    // පිටුවට පිවිසුණු වහාම සහ පිටු මාරු කරන සෑම විටම පරීක්ෂා කිරීම
    checkDevice();

    // තත්පර 10කට වරක් පසුබිමෙන් පරීක්ෂා කිරීම
    const interval = setInterval(checkDevice, 10000);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkDevice();
      }
    };

    window.addEventListener("focus", checkDevice);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", checkDevice);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isStudent, pathname]);

  return null;
}