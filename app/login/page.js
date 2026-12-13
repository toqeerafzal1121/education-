"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GraduationCap, Mail, Lock, ArrowRight, UserCheck } from "lucide-react";
import SectionBackground from "@/components/SectionBackground";
import { signInGuest } from "@/lib/db";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setStatusMsg("Please enter both email and password.");
      return;
    }
    setStatusMsg(
      "Supabase Auth keys are not configured yet—continuing in Guest Demo mode with localStorage persistence."
    );
    setTimeout(async () => {
      await signInGuest();
      router.push("/");
    }, 900);
  };

  const handleGuest = async () => {
    await signInGuest();
    router.push("/");
  };

  return (
    <main className="relative z-0 min-h-dvh bg-transparent flex items-center justify-center p-4 pb-8">
      <SectionBackground section="home" />
      <div className="w-full max-w-md rounded-2xl border border-black/5 bg-white/88 backdrop-blur-md p-6 sm:p-8 shadow-md space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-stone-900">PadhAI</h1>
            <p className="text-xs text-blue-600 font-medium">
              Padho smarter. Score better.
            </p>
          </div>
        </div>

        <div className="flex rounded-xl bg-[#FAF9F6] p-1 border border-stone-200">
          <button
            type="button"
            onClick={() => setMode("signin")}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
              mode === "signin" ? "bg-white shadow-xs text-stone-900" : "text-stone-500"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`flex-1 rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
              mode === "signup" ? "bg-white shadow-xs text-stone-900" : "text-stone-500"
            }`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Email
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@college.edu"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] pl-9 pr-3 py-2.5 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Password
            </label>
            <div className="relative">
              <Lock className="h-4 w-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] pl-9 pr-3 py-2.5 text-sm focus:border-blue-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {statusMsg && (
            <p className="text-xs text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2">
              {statusMsg}
            </p>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer"
          >
            {mode === "signin" ? "Sign In" : "Create Account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="relative flex items-center justify-center">
          <span className="border-t border-stone-200 w-full" />
          <span className="bg-white px-3 text-[11px] uppercase text-stone-400">
            or
          </span>
          <span className="border-t border-stone-200 w-full" />
        </div>

        <button
          type="button"
          onClick={handleGuest}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-stone-200 bg-[#FAF9F6] py-2.5 text-sm font-semibold text-stone-800 hover:border-blue-400 cursor-pointer"
        >
          <UserCheck className="h-4 w-4 text-blue-600" />
          Continue as Guest (Demo)
        </button>
      </div>
    </main>
  );
}
