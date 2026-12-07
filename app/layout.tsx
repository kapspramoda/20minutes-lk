"use client";

import { SessionProvider } from "next-auth/react";
import StudentSessionGuard from "@/components/StudentSessionGuard";
import "./globals.css";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="si" className="scroll-smooth">
      <body>
        <SessionProvider>
          <StudentSessionGuard />
          {children}
        </SessionProvider>
      </body>
    </html>
  );
}