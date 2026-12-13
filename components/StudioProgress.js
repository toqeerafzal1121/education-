"use client";

import { useMemo, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  FileText,
  Film,
  Flame,
  Layers,
  Sparkles,
  Star,
  Target,
  Zap,
} from "lucide-react";
import ProfileAvatarPicker, { StudentAvatar } from "./ProfileAvatarPicker";
import {
  formatStudyDuration,
  toggleStudioTopicImportant,
  useStudioProgress,
} from "@/lib/studioProgress";

export function CircularProgressRing({
  percent = 0,
  size = 112,
  strokeWidth = 9,
  trackClass = "text-stone-200 dark:text-slate-700",
  strokeColor = "#2D5A4C",
  valueText = "0%",
  subText = "",
}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg className="-rotate-90" width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={trackClass}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-2">
        <span className="text-base font-bold leading-tight text-stone-900 dark:text-stone-100">
          {valueText}
        </span>
        {subText && (
          <span className="text-[10px] font-medium text-stone-500 dark:text-stone-400 leading-tight mt-0.5">
            {subText}
          </span>
        )}
      </div>
    </div>
  );
}

export default function StudioProgress({
  profile,
  onUpdateProfile,
  activeExam,
  studioStats,
  onOpenStudioTopic,
  onGoToStudio,
}) {
  const progress = useStudioProgress();
  const [filterTab, setFilterTab] = useState("all");
  const [showAvatarEditor, setShowAvatarEditor] = useState(false);

  const topicList = useMemo(() => {
    const entries = Object.values(progress.topics || {});
    return entries.sort((a, b) => {
      if (Boolean(a.important) !== Boolean(b.important)) {
        return a.important ? -1 : 1;
      }
      if (Number(b.timeSpentSec || 0) !== Number(a.timeSpentSec || 0)) {
        return Number(b.timeSpentSec || 0) - Number(a.timeSpentSec || 0);
      }
      return String(a.title || "").localeCompare(String(b.title || ""));
    });
  }, [progress.topics]);

  const completedTopics = useMemo(
    () => topicList.filter((t) => t.completed),
    [topicList]
  );
  const importantTopics = useMemo(
    () => topicList.filter((t) => t.important),
    [topicList]
  );
  const studiedTopics = useMemo(
    () => topicList.filter((t) => t.completed || Number(t.timeSpentSec || 0) > 0 || Number(t.views || 0) > 0),
    [topicList]
  );

  const totalTopicCount = Math.max(1, topicList.length);
  const masteryPct = topicList.length
    ? Math.round((completedTopics.length / totalTopicCount) * 100)
    : 0;

  const dailyGoalSec = Math.max(1800, Math.round(Number(profile?.dailyHours || 2) * 3600));
  const timeGoalPct = Math.min(
    100,
    Math.round((Number(progress.totalStudySeconds || 0) / dailyGoalSec) * 100)
  );

  const importantDoneCount = importantTopics.filter((t) => t.completed).length;
  const importantPct = importantTopics.length
    ? Math.round((importantDoneCount / importantTopics.length) * 100)
    : 0;

  const quizAccuracyPct = progress.mcqsSolved
    ? Math.round((progress.mcqsCorrect / progress.mcqsSolved) * 100)
    : 0;

  const filteredTopics = useMemo(() => {
    if (filterTab === "important") return importantTopics;
    if (filterTab === "completed") return completedTopics;
    if (filterTab === "studied") return studiedTopics;
    return topicList;
  }, [filterTab, importantTopics, completedTopics, studiedTopics, topicList]);

  return (
    <div className="space-y-6">
      {/* Top Learner + Avatar Hero Card */}
      <section className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => setShowAvatarEditor((s) => !s)}
              className="group relative cursor-pointer"
              title="Customize avatar photo or emoji"
            >
              <StudentAvatar profile={profile} size="lg" />
              <span className="absolute -bottom-1 -right-1 rounded-full bg-[#2D5A4C] px-1.5 py-0.5 text-[9px] font-bold text-white shadow-xs">
                Edit
              </span>
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-bold text-stone-900 dark:text-stone-100 truncate">
                  {profile?.name || "Student"}&apos;s Studio Progress
                </h2>
                <span className="rounded-full bg-[#DCE6DC] px-2.5 py-0.5 text-[11px] font-semibold text-[#1F3A2E] dark:bg-emerald-950/70 dark:text-emerald-300">
                  {activeExam?.short_name || "Exam Prep"}
                </span>
              </div>
              <p className="text-xs text-stone-500 dark:text-stone-400 mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 font-semibold text-[#2D5A4C] dark:text-emerald-400">
                  <Sparkles className="h-3.5 w-3.5 text-[#C88A2B]" />
                  {studioStats?.xp ?? 350} XP
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                  <Flame className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                  {studioStats?.streakDays ?? 7}d Streak
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  {progress.activePdfName
                    ? `${progress.activePdfName} (${progress.activePdfPages}p)`
                    : progress.activeDocumentTitle}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAvatarEditor((s) => !s)}
              className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-[#2D5A4C] dark:border-white/10 dark:bg-slate-800 dark:text-stone-200 cursor-pointer"
            >
              {showAvatarEditor ? "Hide Avatar Picker" : "Photo / Emoji Avatar"}
            </button>
            <button
              type="button"
              onClick={onGoToStudio}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D5A4C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer active:scale-95 transition"
            >
              <Film className="h-3.5 w-3.5" />
              Open Studio
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {showAvatarEditor && (
          <ProfileAvatarPicker
            profile={profile}
            onUpdate={onUpdateProfile}
            compact={true}
          />
        )}
      </section>

      {/* 4 Circular Progress Gauges */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 flex flex-col items-center text-center gap-3">
          <CircularProgressRing
            percent={masteryPct}
            strokeColor="#2D5A4C"
            valueText={`${masteryPct}%`}
            subText={`${completedTopics.length}/${topicList.length || 0} done`}
          />
          <div>
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Topic Mastery
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Completed explainers in Studio
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 flex flex-col items-center text-center gap-3">
          <CircularProgressRing
            percent={Math.max(progress.totalStudySeconds > 0 ? 6 : 0, timeGoalPct)}
            strokeColor="#C88A2B"
            valueText={formatStudyDuration(progress.totalStudySeconds)}
            subText={`${timeGoalPct}% of ${profile?.dailyHours || 2}h`}
          />
          <div>
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Time Studied
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Active Studio focus duration
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 flex flex-col items-center text-center gap-3">
          <CircularProgressRing
            percent={importantTopics.length ? Math.max(12, importantPct) : 0}
            strokeColor="#D97706"
            valueText={`${importantTopics.length}`}
            subText={`${importantDoneCount} mastered`}
          />
          <div>
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
              Important Marked
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Starred high-priority topics
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 flex flex-col items-center text-center gap-3">
          <CircularProgressRing
            percent={quizAccuracyPct}
            strokeColor="#4F46E5"
            valueText={progress.mcqsSolved ? `${quizAccuracyPct}%` : `${progress.videosGenerated}`}
            subText={
              progress.mcqsSolved
                ? `${progress.mcqsCorrect}/${progress.mcqsSolved} MCQs`
                : `${progress.flashcardsReviewed} cards`
            }
          />
          <div>
            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
              {progress.mcqsSolved ? "Quiz Accuracy" : "Videos & Recall"}
            </p>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              {progress.videosCompleted} watched • {progress.flashcardsReviewed} flipped
            </p>
          </div>
        </div>
      </section>

      {/* Important / Starred Studio Topics */}
      <section className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 fill-amber-500 text-amber-500" />
            <div>
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                Important Topics &amp; Study Time
              </h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Mark key Studio topics with a star so they stay pinned here with their study time.
              </p>
            </div>
          </div>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            {importantTopics.length} Marked
          </span>
        </div>

        {importantTopics.length === 0 ? (
          <div className="rounded-xl border border-dashed border-amber-300/80 bg-amber-50/55 p-4 text-xs text-stone-700 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-stone-300 space-y-2.5">
            <p>
              No topics marked as important yet. Tap any ⭐ below (or in Studio&apos;s Course Syllabus) to highlight priority topics like formulas, weak chapters, or exam numericals.
            </p>
            {topicList.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {topicList.slice(0, 3).map((t) => (
                  <button
                    key={t.key || t.id}
                    type="button"
                    onClick={() =>
                      toggleStudioTopicImportant({
                        topicId: t.id,
                        title: t.title,
                        documentTitle: t.documentTitle,
                        pageRange: t.pageRange,
                        shortSummary: t.shortSummary,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-50 dark:bg-slate-900 dark:text-amber-300 cursor-pointer"
                  >
                    <Star className="h-3 w-3" />
                    Mark &ldquo;{t.title}&rdquo;
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {importantTopics.map((topic) => {
              const topicPct = topic.completed
                ? 100
                : topic.timeSpentSec > 0 || topic.views > 0
                ? 45
                : 0;
              return (
                <div
                  key={topic.key || topic.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-amber-200/90 bg-amber-50/55 p-4 dark:border-amber-400/20 dark:bg-amber-950/20"
                >
                  <CircularProgressRing
                    percent={topicPct}
                    size={62}
                    strokeWidth={6}
                    strokeColor={topic.completed ? "#2D5A4C" : "#D97706"}
                    valueText={`${topicPct}%`}
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-stone-900 dark:text-stone-100 truncate">
                        {topic.title}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          toggleStudioTopicImportant({
                            topicId: topic.id,
                            title: topic.title,
                            documentTitle: topic.documentTitle,
                            pageRange: topic.pageRange,
                            shortSummary: topic.shortSummary,
                          })
                        }
                        title="Remove important mark"
                        className="shrink-0 text-amber-500 hover:text-amber-700 cursor-pointer"
                      >
                        <Star className="h-4 w-4 fill-amber-500" />
                      </button>
                    </div>
                    <p className="text-[11px] text-stone-600 dark:text-stone-400 line-clamp-1">
                      {topic.analogyTheme
                        ? `Analogy: ${topic.analogyTheme}`
                        : topic.shortSummary || topic.documentTitle}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-stone-700 dark:bg-slate-800 dark:text-stone-200">
                        <Clock className="h-3 w-3 text-amber-600" />
                        Studied: {formatStudyDuration(topic.timeSpentSec)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenStudioTopic?.(topic.title)}
                        className="text-xs font-semibold text-[#2D5A4C] hover:underline dark:text-emerald-400 cursor-pointer"
                      >
                        Study in Studio →
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Full Studio Topics Breakdown + Telemetry Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4.5 w-4.5 text-[#2D5A4C] dark:text-emerald-400" />
              <h3 className="text-base font-bold text-stone-900 dark:text-stone-100">
                All Studio Topics ({topicList.length})
              </h3>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all", label: `All (${topicList.length})` },
                { id: "important", label: `Important (${importantTopics.length})` },
                { id: "completed", label: `Completed (${completedTopics.length})` },
                { id: "studied", label: `Studied (${studiedTopics.length})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setFilterTab(pill.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                    filterTab === pill.id
                      ? "bg-[#2D5A4C] text-white"
                      : "border border-stone-200 bg-[#FAF9F6] text-stone-600 hover:border-[#2D5A4C] dark:border-white/10 dark:bg-slate-800 dark:text-stone-300"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>
          </div>

          {filteredTopics.length === 0 ? (
            <div className="rounded-xl border border-stone-200 bg-[#FAF9F6]/70 p-6 text-center text-xs text-stone-500 dark:border-white/10 dark:bg-slate-800/60 dark:text-stone-400">
              No topics in this filter yet. Open Studio to upload a PDF or watch an explainer!
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[430px] overflow-y-auto pr-1">
              {filteredTopics.map((topic) => {
                const topicPct = topic.completed
                  ? 100
                  : topic.timeSpentSec > 0 || topic.views > 0
                  ? 45
                  : 0;
                return (
                  <div
                    key={topic.key || topic.id}
                    className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-[#FAF9F6]/80 p-3 dark:border-white/10 dark:bg-slate-800/60"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <CircularProgressRing
                        percent={topicPct}
                        size={46}
                        strokeWidth={5}
                        strokeColor={topic.completed ? "#2D5A4C" : "#C88A2B"}
                        valueText={topic.completed ? "✓" : `${topicPct}%`}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-stone-900 dark:text-stone-100 truncate">
                            {topic.title}
                          </p>
                          {topic.pageRange && (
                            <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-medium text-stone-500 border border-stone-200 dark:bg-slate-900 dark:border-white/10 dark:text-stone-400">
                              {topic.pageRange}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-stone-500 dark:text-stone-400 truncate">
                          {topic.documentTitle}
                          {topic.analogyTheme ? ` • ${topic.analogyTheme}` : ""}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-mono font-semibold text-stone-700 border border-stone-200 dark:bg-slate-900 dark:border-white/10 dark:text-stone-200">
                        <Clock className="h-3 w-3 text-[#2D5A4C] dark:text-emerald-400" />
                        {formatStudyDuration(topic.timeSpentSec)}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          toggleStudioTopicImportant({
                            topicId: topic.id,
                            title: topic.title,
                            documentTitle: topic.documentTitle,
                            pageRange: topic.pageRange,
                            shortSummary: topic.shortSummary,
                          })
                        }
                        title={topic.important ? "Unmark important" : "Mark important"}
                        className={`rounded-lg border p-1.5 transition cursor-pointer ${
                          topic.important
                            ? "border-amber-300 bg-amber-100 text-amber-600 dark:bg-amber-950/60"
                            : "border-stone-200 bg-white text-stone-400 hover:text-amber-500 dark:border-white/10 dark:bg-slate-900"
                        }`}
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            topic.important ? "fill-amber-500 text-amber-500" : ""
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenStudioTopic?.(topic.title)}
                        className="rounded-lg bg-[#2D5A4C] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer"
                      >
                        Study
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Studio Stats & Activity Log */}
        <aside className="lg:col-span-4 space-y-5">
          <section className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <Target className="h-4.5 w-4.5 text-[#C88A2B]" />
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Studio Activity Summary
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3 dark:border-white/10 dark:bg-slate-800/70">
                <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1">
                  <Film className="h-3.5 w-3.5 text-[#2D5A4C]" /> Videos
                </span>
                <p className="text-base font-bold text-stone-900 dark:text-stone-100 mt-1">
                  {progress.videosCompleted} / {progress.videosGenerated || progress.videosCompleted}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3 dark:border-white/10 dark:bg-slate-800/70">
                <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1">
                  <Layers className="h-3.5 w-3.5 text-amber-600" /> Flashcards
                </span>
                <p className="text-base font-bold text-stone-900 dark:text-stone-100 mt-1">
                  {progress.flashcardsReviewed}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3 dark:border-white/10 dark:bg-slate-800/70">
                <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5 text-indigo-600" /> MCQs Solved
                </span>
                <p className="text-base font-bold text-stone-900 dark:text-stone-100 mt-1">
                  {progress.mcqsCorrect} / {progress.mcqsSolved}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3 dark:border-white/10 dark:bg-slate-800/70">
                <span className="text-stone-500 dark:text-stone-400 flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5 text-blue-600" /> PDFs Loaded
                </span>
                <p className="text-base font-bold text-stone-900 dark:text-stone-100 mt-1">
                  {progress.pdfsStudied.length}
                </p>
              </div>
            </div>

            {progress.pdfsStudied.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Uploaded PDFs
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {progress.pdfsStudied.map((name) => (
                    <span
                      key={name}
                      className="rounded-full border border-stone-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-stone-700 dark:border-white/10 dark:bg-slate-800 dark:text-stone-200"
                    >
                      {name}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4.5 w-4.5 text-[#2D5A4C] dark:text-emerald-400" />
              <h3 className="text-sm font-bold text-stone-900 dark:text-stone-100">
                Recent Studio Feed
              </h3>
            </div>

            {(progress.recentActivity || []).length === 0 ? (
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Start watching or quizzing in Studio to see live activity here.
              </p>
            ) : (
              <ul className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                {progress.recentActivity.slice(0, 8).map((act) => (
                  <li
                    key={act.id}
                    className="rounded-xl border border-stone-200 bg-[#FAF9F6]/80 px-3 py-2 text-xs dark:border-white/10 dark:bg-slate-800/60"
                  >
                    <p className="font-semibold text-stone-900 dark:text-stone-100 truncate">
                      {act.label}
                    </p>
                    <p className="text-[11px] text-stone-500 dark:text-stone-400">
                      {act.detail}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
