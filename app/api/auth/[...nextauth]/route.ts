import NextAuth from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import connectToDatabase from "@/lib/mongodb";
import User from "@/models/User";
import AdminSession from "@/models/AdminSession";

// Admin Session එක ස්වයංක්‍රීයව අවලංගු විය යුතු කාලය (විනාඩි වලින්)
const ADMIN_SESSION_MINUTES = 120; // පැය 2 (විනාඩි 30ක් ඕන නම් 30 දාන්න)

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        phone: { label: "Phone", type: "text" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        if (!credentials?.phone || !credentials?.password) {
          throw new Error("කරුණාකර දුරකථන අංකය සහ මුරපදය ලබා දෙන්න.");
        }

        const inputPhone = credentials.phone.trim();
        const inputPassword = credentials.password;

        // 1. Admin Login පරීක්ෂාව (.env හරහා)
        if (
          process.env.ADMIN_PHONE &&
          process.env.ADMIN_PASSWORD &&
          inputPhone === process.env.ADMIN_PHONE.trim() &&
          inputPassword === process.env.ADMIN_PASSWORD
        ) {
          await connectToDatabase();

          const adminSessionId =
            "admin-" + Date.now().toString() + "-" + Math.random().toString(36).substring(2);
          const adminExpiresAt = Date.now() + ADMIN_SESSION_MINUTES * 60 * 1000;

          // පැරණි Admin session සියල්ල අවලංගු වන සේ අලුත් sessionId එක DB එකේ සේව් කිරීම
          await AdminSession.findOneAndUpdate(
            { key: "active_admin" },
            {
              sessionId: adminSessionId,
              expiresAt: new Date(adminExpiresAt),
            },
            { upsert: true, new: true }
          );

          return {
            id: "admin-id",
            name: "Admin",
            phone: inputPhone,
            role: "admin",
            sessionId: adminSessionId,
            adminExpiresAt,
          };
        }

        // 2. සාමාන්‍ය සිසුන්ගේ Database පරීක්ෂාව
        await connectToDatabase();
        const user = await User.findOne({ phone: inputPhone });

        if (!user) {
          throw new Error("මෙම අංකයෙන් ගිණුමක් සොයාගත නොහැක. කරුණාකර ලියාපදිංචි වන්න.");
        }

        const isPasswordValid = await bcrypt.compare(inputPassword, user.password);

        if (!isPasswordValid) {
          throw new Error("ඔබ ඇතුළත් කළ මුරපදය වැරදියි.");
        }

        const newSessionId = Date.now().toString() + Math.random().toString(36).substring(2);
        await User.findByIdAndUpdate(user._id, { activeSessionId: newSessionId });

        return {
          id: user._id.toString(),
          name: user.name,
          phone: user.phone,
          role: "student",
          sessionId: newSessionId,
        };
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.phone = (user as any).phone;
        token.role = (user as any).role;
        token.sessionId = (user as any).sessionId;
        token.adminExpiresAt = (user as any).adminExpiresAt;
      }
      return token;
    },
    async session({ session, token }) {
      if (token && session.user) {
        (session.user as any).id = token.id;
        (session.user as any).phone = token.phone;
        (session.user as any).role = token.role;
        (session.user as any).sessionId = token.sessionId;
        (session.user as any).adminExpiresAt = token.adminExpiresAt;
      }
      return session;
    }
  },
  session: { strategy: "jwt" },
  pages: { signIn: "/" },
  secret: process.env.NEXTAUTH_SECRET || "20minuteslk_super_secret_key_2026",
});

export { handler as GET, handler as POST };