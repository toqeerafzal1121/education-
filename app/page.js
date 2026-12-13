"use client";

import { useState, useEffect, useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Home as HomeIcon,
  Compass,
  ClipboardCheck,
  Film,
  HeartHandshake,
  Bell,
  GraduationCap,
  ArrowRight,
  User,
  Moon,
  Sun,
  Sparkles,
  Flame,
  Download,
  PieChart,
  Star,
  Clock,
} from "lucide-react";
import AnalogyMotionStudio from "@/components/padh-ai/AnalogyMotionStudio";
import EvalWorkspace from "@/components/EvalWorkspace";
import ExamHub from "@/components/ExamHub";
import MotivationBuddy from "@/components/MotivationBuddy";
import SectionBackground from "@/components/SectionBackground";
import LanguageSearchSelect from "@/components/LanguageSearchSelect";
import StudentProfileView, {
  useStudentProfile,
} from "@/components/StudentProfile";
import StudioProgress, {
  CircularProgressRing,
} from "@/components/StudioProgress";
import { StudentAvatar } from "@/components/ProfileAvatarPicker";
import { EXAM_CATALOG } from "@/lib/examData";
import {
  formatStudyDuration,
  useStudioProgress,
} from "@/lib/studioProgress";

const NAV_ITEMS = [
  { id: "home", label: "Home", mobileLabel: "Home", icon: HomeIcon },
  { id: "hub", label: "Exam Hub", mobileLabel: "Exams", icon: Compass },
  { id: "evaluate", label: "Evaluate & Learn", mobileLabel: "Eval", icon: ClipboardCheck },
  { id: "studio", label: "Studio", mobileLabel: "Studio", icon: Film },
  { id: "progress", label: "Studio Progress", mobileLabel: "Progress", icon: PieChart },
  { id: "buddy", label: "Motivation & Buddy", mobileLabel: "Buddy", icon: HeartHandshake },
  { id: "profile", label: "My Profile", mobileLabel: "Profile", icon: User },
];

const STUDIO_STATS_KEY = "padhai_studio_stats_v1";
const DEFAULT_STUDIO_STATS = '{"xp":350,"streakDays":7}';

function subscribeStats(cb) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener("padhai-stats", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("padhai-stats", cb);
  };
}

function readStatsRaw() {
  if (typeof window === "undefined") return DEFAULT_STUDIO_STATS;
  return localStorage.getItem(STUDIO_STATS_KEY) || DEFAULT_STUDIO_STATS;
}

export default function Home() {
  const [section, setSection] = useState("home");
  const [darkMode, setDarkMode] = useState(false);
  const [showNotifs, setShowNotifs] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    const handleAppInstalled = () => {
      setInstallPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
    } catch {
      // ignore dismissed prompt errors
    } finally {
      setInstallPrompt(null);
    }
  };

  const { profile, updateProfile, resetProfile } = useStudentProfile();
  const studioProgress = useStudioProgress();
  const activeExam =
    EXAM_CATALOG.find((e) => e.id === profile.examId) || EXAM_CATALOG[0];

  const studioTopicEntries = Object.values(studioProgress.topics || {});
  const studioCompletedCount = studioTopicEntries.filter((t) => t.completed).length;
  const studioMasteryPct = studioTopicEntries.length
    ? Math.round((studioCompletedCount / studioTopicEntries.length) * 100)
    : 0;
  const studioImportantTopics = studioTopicEntries.filter((t) => t.important);
  const studioDailyGoalSec = Math.max(
    1800,
    Math.round(Number(profile.dailyHours || 2) * 3600)
  );
  const studioTimePct = Math.min(
    100,
    Math.round(
      (Number(studioProgress.totalStudySeconds || 0) / studioDailyGoalSec) * 100
    )
  );

  const rawStats = useSyncExternalStore(
    subscribeStats,
    readStatsRaw,
    () => DEFAULT_STUDIO_STATS
  );
  let studioStats = { xp: 350, streakDays: 7 };
  try {
    const parsedStats = JSON.parse(rawStats);
    studioStats = {
      xp: Number(parsedStats?.xp ?? 350),
      streakDays: Number(parsedStats?.streakDays ?? 7),
    };
  } catch {
    studioStats = { xp: 350, streakDays: 7 };
  }

  const handleAddXp = useCallback((delta) => {
    try {
      const currentRaw =
        typeof window !== "undefined"
          ? localStorage.getItem(STUDIO_STATS_KEY) || DEFAULT_STUDIO_STATS
          : DEFAULT_STUDIO_STATS;
      const current = JSON.parse(currentRaw);
      const next = {
        xp: Math.max(0, Number(current?.xp ?? 350) + Number(delta || 0)),
        streakDays: Number(current?.streakDays ?? 7),
      };
      if (typeof window !== "undefined") {
        localStorage.setItem(STUDIO_STATS_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("padhai-stats"));
      }
    } catch {
      // ignore storage quota errors
    }
  }, []);

  // Stop any active Studio speech synthesis when leaving the Studio tab
  useEffect(() => {
    if (section !== "studio") {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [section]);

  // Studio weak-topic handoff state
  const [studioTopicPrompt, setStudioTopicPrompt] = useState("");
  const [studioTopicSignal, setStudioTopicSignal] = useState(0);

  const handleOpenStudioWithTopic = (topicPrompt) => {
    if (topicPrompt) {
      setStudioTopicPrompt(String(topicPrompt));
      setStudioTopicSignal((s) => s + 1);
    }
    setSection("studio");
  };

  return (
    <div
      className={`relative z-0 min-h-dvh flex flex-col lg:flex-row transition-colors ${
        darkMode ? "dark bg-transparent text-stone-100" : "bg-transparent text-[#1F2933]"
      }`}
    >
      <SectionBackground section={section} />

      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:w-64 lg:shrink-0 border-r px-4 py-5 flex-col justify-between gap-6 transition-colors ${
          darkMode
            ? "border-white/10 bg-slate-900/78 backdrop-blur-xl"
            : "border-black/5 bg-white/78 backdrop-blur-xl"
        }`}
      >
        <div className="space-y-6">
          <div className="flex items-center gap-2.5 px-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2D5A4C] text-white shadow-xs">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">PadhAI</p>
              <p className="text-[11px] font-medium text-[#2D5A4C] dark:text-emerald-400">
                Padho smarter. Score better.
              </p>
            </div>
          </div>

          <nav className="flex flex-col gap-1.5">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  className={`flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
                    active
                      ? "bg-[#2D5A4C] text-white shadow-xs"
                      : darkMode
                      ? "text-stone-300 hover:bg-slate-800/80"
                      : "text-stone-600 hover:bg-[#E8F0EC] hover:text-[#2D5A4C]"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <p className="px-2 text-[11px] text-stone-400">
          Made with love by Team PadhAI
        </p>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Sticky Mobile-App & Desktop Header */}
        <header
          className={`sticky top-0 z-30 border-b px-3.5 pt-[calc(0.6rem+env(safe-area-inset-top))] pb-2.5 sm:px-8 lg:py-3 flex flex-wrap items-center justify-between gap-2.5 transition-colors backdrop-blur-xl ${
            darkMode
              ? "border-white/10 bg-slate-900/78"
              : "border-black/5 bg-white/78"
          }`}
        >
          {/* Mobile Brand Row + Context Controls */}
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setSection("home")}
              className="lg:hidden flex items-center gap-2 mr-1 cursor-pointer active:scale-95 transition"
              aria-label="PadhAI Home"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#2D5A4C] text-white shadow-xs">
                <GraduationCap className="h-4 w-4" />
              </span>
              <span className="text-sm font-bold tracking-tight">PadhAI</span>
            </button>

            <select
              value={profile.examId}
              onChange={(e) => updateProfile({ examId: e.target.value })}
              aria-label="Active exam switcher"
              className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-stone-800 dark:border-white/10 dark:bg-slate-800 dark:text-stone-100"
            >
              {EXAM_CATALOG.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  Exam: {ex.short_name}
                </option>
              ))}
            </select>

            <div className="w-32 sm:w-48">
              <LanguageSearchSelect
                value={profile.language}
                onChange={(val) => updateProfile({ language: val })}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 relative ml-auto">
            {installPrompt && (
              <button
                type="button"
                onClick={handleInstallApp}
                className="inline-flex items-center gap-1 rounded-xl bg-[#2D5A4C] px-2.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#23473C] active:scale-95 transition cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Install App</span>
              </button>
            )}

            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-stone-200 bg-[#FAF9F6] px-2 sm:px-2.5 py-1.5 text-[11px] sm:text-xs font-semibold text-stone-700 dark:border-white/10 dark:bg-slate-800 dark:text-stone-200">
              <span className="inline-flex items-center gap-1 text-[#2D5A4C] dark:text-emerald-400">
                <Sparkles className="h-3.5 w-3.5 text-[#C88A2B]" />
                {studioStats.xp} XP
              </span>
              <span className="hidden sm:inline text-stone-300 dark:text-stone-600">•</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                {studioStats.streakDays}d
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowNotifs((s) => !s)}
              aria-label="Notifications"
              className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-2 text-stone-700 hover:border-blue-400 dark:border-white/10 dark:bg-slate-800 dark:text-stone-200 cursor-pointer relative active:scale-95 transition"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-blue-600" />
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle dark mode"
              className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-2 text-stone-700 hover:border-blue-400 dark:border-white/10 dark:bg-slate-800 dark:text-stone-200 cursor-pointer active:scale-95 transition"
            >
              {darkMode ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSection("profile")}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 sm:px-2.5 py-1 text-xs font-semibold transition cursor-pointer active:scale-95 ${
                section === "profile"
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-blue-400 dark:border-white/10 dark:bg-slate-800 dark:text-stone-200"
              }`}
            >
              <StudentAvatar profile={profile} size="xs" />
              <span className="hidden sm:inline">My Profile</span>
            </button>

            <Link
              href="/login"
              className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 hover:bg-blue-100 dark:border-blue-400/20 dark:bg-blue-950/50 dark:text-blue-300"
            >
              Sign in
            </Link>

            {showNotifs && (
              <div className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-stone-200 bg-white/95 backdrop-blur-md p-4 shadow-xl text-stone-800 dark:border-white/10 dark:bg-slate-900/95 dark:text-stone-100 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  Notifications
                </p>
                <div className="text-xs space-y-2">
                  <p className="rounded-lg bg-blue-50 dark:bg-blue-950/50 p-2">
                    <strong>{activeExam.short_name}:</strong> Window{" "}
                    {activeExam.examWindow}
                  </p>
                  <p className="rounded-lg bg-stone-50 dark:bg-slate-800 p-2">
                    <strong>Study Streak:</strong> Chalo shuru karte hain!
                    Complete 1 practice set today.
                  </p>
                </div>
              </div>
            )}
          </div>
        </header>

        <main
          className={`flex-1 w-full mx-auto ${
            section === "studio"
              ? "max-w-[1600px] px-0 py-0 pb-24 lg:pb-4"
              : "max-w-5xl px-3.5 py-5 pb-24 sm:px-8 lg:py-8 lg:pb-8 space-y-6"
          }`}
        >
          {section === "home" && (
            <div className="space-y-6">
              <div className="flex items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => setSection("profile")}
                  className="cursor-pointer active:scale-95 transition"
                  title="Edit profile photo or emoji"
                >
                  <StudentAvatar profile={profile} size="lg" />
                </button>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                    Chalo shuru karte hain, {profile.name || "Student"}!
                  </h1>
                  <p className="text-sm text-stone-500 dark:text-stone-400 mt-1">
                    Active Exam: <strong>{activeExam.name}</strong> •{" "}
                    {profile.dailyHours} hrs/day • {profile.language}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5 rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 text-stone-900 dark:text-stone-100 p-5 sm:p-6 flex items-center gap-5">
                  <div className="relative h-20 w-20 shrink-0">
                    <svg className="h-20 w-20 -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-stone-200 dark:text-slate-700"
                        stroke="currentColor"
                        strokeWidth="3.5"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className="text-emerald-500"
                        stroke="currentColor"
                        strokeWidth="3.5"
                        strokeDasharray="68, 100"
                        strokeLinecap="round"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-base font-semibold">
                      68%
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      Readiness
                    </p>
                    <p className="text-base font-semibold mt-0.5">
                      {activeExam.short_name} Prep
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400 mt-1">
                      Evaluate a paper or watch a Studio explainer to level up.
                    </p>
                  </div>
                </div>

                <div className="md:col-span-7 rounded-2xl border border-blue-200/70 bg-blue-50/75 backdrop-blur-md shadow-sm dark:border-indigo-400/20 dark:bg-indigo-950/50 text-stone-900 dark:text-stone-100 p-5 sm:p-6 flex flex-col justify-between gap-4">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-indigo-300">
                      Today&apos;s Focus
                    </span>
                    <h2 className="text-lg font-semibold mt-1">
                      Evaluate Answer Sheet → Fix Weak Topics → Watch Studio
                    </h2>
                    <p className="text-sm text-stone-600 dark:text-stone-300 mt-1">
                      Try the instant Operating Systems demo paper or upload
                      your own handwritten answers.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSection("evaluate")}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 cursor-pointer active:scale-95 transition"
                    >
                      Open Evaluate &amp; Learn
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setSection("hub")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-white/90 px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 dark:border-white/10 dark:bg-slate-900/80 dark:text-blue-300 cursor-pointer active:scale-95 transition"
                    >
                      Browse Exam Hub
                    </button>
                  </div>
                </div>
              </div>

              {/* Live Circular Studio Progress Preview */}
              <div className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 flex flex-wrap items-center justify-between gap-5">
                <div className="flex flex-wrap items-center gap-5">
                  <CircularProgressRing
                    percent={studioMasteryPct}
                    size={76}
                    strokeWidth={7}
                    strokeColor="#2D5A4C"
                    valueText={`${studioMasteryPct}%`}
                    subText="Studio"
                  />
                  <CircularProgressRing
                    percent={Math.max(studioProgress.totalStudySeconds > 0 ? 8 : 0, studioTimePct)}
                    size={76}
                    strokeWidth={7}
                    strokeColor="#C88A2B"
                    valueText={formatStudyDuration(studioProgress.totalStudySeconds)}
                    subText="Studied"
                  />
                  <div className="space-y-1.5 min-w-0">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#2D5A4C] dark:text-emerald-400">
                      Live Studio Progress
                    </p>
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      {studioCompletedCount}/{studioTopicEntries.length} topics •{" "}
                      {studioImportantTopics.length} marked important
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {studioImportantTopics.slice(0, 2).map((t) => (
                        <span
                          key={t.key || t.id}
                          className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-400/20 dark:bg-amber-950/40 dark:text-amber-300"
                        >
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          {t.title}
                        </span>
                      ))}
                      <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-[#FAF9F6] px-2.5 py-0.5 text-[11px] font-medium text-stone-600 dark:border-white/10 dark:bg-slate-800 dark:text-stone-300">
                        <Clock className="h-3 w-3" />
                        {formatStudyDuration(studioProgress.totalStudySeconds)} total
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSection("progress")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D5A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer active:scale-95 transition"
                >
                  <PieChart className="h-3.5 w-3.5" />
                  View Full Progress
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Mobile-Friendly Quick Launch Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    id: "hub",
                    title: "Exam Hub",
                    subtitle: "Dates & syllabus",
                    icon: Compass,
                    tint: "text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50",
                  },
                  {
                    id: "evaluate",
                    title: "Evaluate Sheet",
                    subtitle: "AI paper grading",
                    icon: ClipboardCheck,
                    tint: "text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50",
                  },
                  {
                    id: "studio",
                    title: "Video Studio",
                    subtitle: "PDF to animation",
                    icon: Film,
                    tint: "text-[#2D5A4C] dark:text-emerald-400 bg-[#E8F0EC] dark:bg-emerald-950/50",
                  },
                  {
                    id: "buddy",
                    title: "Voice Buddy",
                    subtitle: "24/7 live mentor",
                    icon: HeartHandshake,
                    tint: "text-purple-700 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50",
                  },
                ].map(({ id, title, subtitle, icon: TileIcon, tint }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSection(id)}
                    className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm p-4 text-left transition hover:-translate-y-0.5 active:scale-95 dark:bg-slate-900/80 dark:border-white/10 cursor-pointer space-y-2.5"
                  >
                    <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ${tint}`}>
                      <TileIcon className="h-4.5 w-4.5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        {title}
                      </p>
                      <p className="text-[11px] text-stone-500 dark:text-stone-400">
                        {subtitle}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {section === "hub" && (
            <ExamHub
              selectedExamId={profile.examId}
              onSelectExam={(exam) => updateProfile({ examId: exam.id })}
              onGoToEvaluate={() => setSection("evaluate")}
              onOpenStudio={handleOpenStudioWithTopic}
              language={profile.language}
            />
          )}

          {section === "evaluate" && (
            <EvalWorkspace
              examId={profile.examId}
              studentName={profile.name || "Student"}
              language={profile.language}
              onOpenStudio={handleOpenStudioWithTopic}
              onAddXp={handleAddXp}
            />
          )}

          {section === "studio" && (
            <AnalogyMotionStudio
              embedded={true}
              learnerName={profile.name || "Student"}
              initialLanguage={profile.language}
              initialTopicPrompt={studioTopicPrompt}
              topicSignal={studioTopicSignal}
              xp={studioStats.xp}
              streakDays={studioStats.streakDays}
              onAddXp={handleAddXp}
            />
          )}

          {section === "progress" && (
            <StudioProgress
              profile={profile}
              onUpdateProfile={updateProfile}
              activeExam={activeExam}
              studioStats={studioStats}
              onOpenStudioTopic={handleOpenStudioWithTopic}
              onGoToStudio={() => setSection("studio")}
            />
          )}

          {section === "buddy" && (
            <MotivationBuddy
              activityContext={{
                studentName: profile.name || "Student",
                age: profile.age || "",
                gender: profile.gender || "",
                exam: activeExam.short_name,
                level: profile.level,
                dailyHours: profile.dailyHours,
                targetDate: profile.targetDate,
                recentAttempts:
                  typeof window !== "undefined"
                    ? JSON.parse(
                        localStorage.getItem("saralstudy_eval_attempts_v1") ||
                          "[]"
                      )
                        .slice(-3)
                        .map((a) => ({
                          subject: a.subject,
                          score: `${a.awarded}/${a.total}`,
                          percent: a.percent,
                        }))
                    : [],
                practiceCount:
                  typeof window !== "undefined"
                    ? JSON.parse(
                        localStorage.getItem("saralstudy_practice_history_v1") ||
                          "[]"
                      ).length
                    : 0,
              }}
            />
          )}

          {section === "profile" && (
            <StudentProfileView
              profile={profile}
              onUpdate={updateProfile}
              onReset={resetProfile}
            />
          )}
        </main>
      </div>

      {/* Mobile App Bottom Tab Navigation */}
      <nav
        aria-label="Mobile navigation"
        className={`lg:hidden fixed inset-x-0 bottom-0 z-40 border-t px-2 pt-1.5 pb-[calc(0.45rem+env(safe-area-inset-bottom))] backdrop-blur-xl transition-colors ${
          darkMode
            ? "border-white/10 bg-slate-900/92"
            : "border-black/8 bg-white/92 shadow-[0_-4px_24px_rgba(0,0,0,0.06)]"
        }`}
      >
        <div className="mx-auto grid max-w-md grid-cols-6 gap-1">
          {NAV_ITEMS.filter((item) => item.id !== "profile").map(
            ({ id, mobileLabel, icon: Icon }) => {
              const active = section === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSection(id)}
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-semibold transition active:scale-95 cursor-pointer ${
                    active
                      ? "bg-[#2D5A4C]/12 text-[#2D5A4C] dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "text-stone-500 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                  }`}
                >
                  <Icon className={`h-4.5 w-4.5 ${active ? "stroke-[2.25]" : ""}`} />
                  <span className="truncate max-w-full">{mobileLabel}</span>
                </button>
              );
            }
          )}
        </div>
      </nav>
    </div>
  );
}
