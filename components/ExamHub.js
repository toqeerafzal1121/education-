"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  Search,
  ExternalLink,
  Calendar,
  Clock,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  BookmarkCheck,
  Sparkles,
  FileText,
  Eye,
  RefreshCw,
  Loader2,
  X,
  Download,
  Film,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { EXAM_CATALOG, EXAM_CATEGORIES, EXAM_STATES } from "@/lib/examData";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function downloadPaperHtml(paperView, showSolutions) {
  if (!paperView || typeof window === "undefined") return;
  const qsHtml = (paperView.questions || [])
    .map((q) => {
      const opts = Array.isArray(q.options) && q.options.length > 0
        ? `<ul style="margin:6px 0 6px 18px;padding:0;">${q.options
            .map((o) => `<li style="margin:3px 0;">${escapeHtml(o)}</li>`)
            .join("")}</ul>`
        : "";
      const ans = showSolutions
        ? `<div style="margin-top:8px;padding:8px 10px;background:#eef6f2;border-left:3px solid #2D5A4C;border-radius:6px;">
             <div><strong>Answer:</strong> ${escapeHtml(q.correctAnswer)}</div>
             <div style="margin-top:4px;font-size:13px;">${escapeHtml(q.solution)}</div>
           </div>`
        : "";
      return `<div style="margin-bottom:16px;padding:12px;border:1px solid #e2e8f0;border-radius:10px;">
        <div style="font-size:12px;color:#475569;margin-bottom:4px;"><strong>Q${q.qNo}</strong> • ${escapeHtml(q.section)} • ${escapeHtml(q.topic)} (${q.marks} marks)</div>
        <div style="font-size:14px;font-weight:600;margin-bottom:4px;">${escapeHtml(q.questionText)}</div>
        ${opts}
        ${ans}
      </div>`;
    })
    .join("");

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(
    paperView.title
  )}</title></head><body style="font-family:system-ui,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;color:#0f172a;">
    <h1 style="margin:0 0 4px;">${escapeHtml(paperView.title)}</h1>
    <p style="margin:0 0 12px;color:#475569;">${escapeHtml(paperView.subtitle)} • Duration: ${escapeHtml(
    paperView.duration
  )} • Max Marks: ${escapeHtml(paperView.maxMarks)}</p>
    <div style="padding:10px 14px;background:#f8fafc;border-radius:8px;margin-bottom:18px;font-size:13px;">
      <strong>Instructions:</strong> ${(paperView.instructions || [])
        .map((i) => escapeHtml(i))
        .join(" | ")}
    </div>
    ${qsHtml}
  </body></html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${String(paperView.title || "exam-paper")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ExamHub({
  selectedExamId,
  onSelectExam,
  onGoToEvaluate,
  onOpenStudio,
  language = "English",
}) {
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedState, setSelectedState] = useState("All States");
  const [activeExamId, setActiveExamId] = useState(
    selectedExamId || EXAM_CATALOG[0].id
  );
  const [prevSelectedExamId, setPrevSelectedExamId] = useState(selectedExamId);
  if (selectedExamId !== prevSelectedExamId) {
    setPrevSelectedExamId(selectedExamId);
    if (selectedExamId) {
      setActiveExamId(selectedExamId);
    }
  }

  const [recommendationsByExam, setRecommendationsByExam] = useState({});
  const [paperErrorsByExam, setPaperErrorsByExam] = useState({});
  const [fetchNonce, setFetchNonce] = useState(0);

  const [activePaperModal, setActivePaperModal] = useState(null);
  const [paperViewsByKey, setPaperViewsByKey] = useState({});
  const [paperViewError, setPaperViewError] = useState("");
  const [isLoadingPaperView, setIsLoadingPaperView] = useState(false);
  const [showAnswers, setShowAnswers] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXAM_CATALOG.filter((exam) => {
      const matchesCategory =
        selectedCategory === "All" || exam.category === selectedCategory;
      const matchesState =
        selectedState === "All States" ||
        exam.states.includes(selectedState) ||
        (selectedState !== "All India" && exam.states.includes("All India"));
      const matchesQuery =
        !q ||
        exam.name.toLowerCase().includes(q) ||
        exam.short_name.toLowerCase().includes(q) ||
        exam.category.toLowerCase().includes(q) ||
        (exam.keywords || []).some((k) => k.toLowerCase().includes(q)) ||
        exam.syllabus.some((s) => s.toLowerCase().includes(q));
      return matchesCategory && matchesState && matchesQuery;
    });
  }, [query, selectedCategory, selectedState]);

  const activeExam =
    filtered.find((e) => e.id === activeExamId) || filtered[0] || null;

  const activeExamRec = activeExam ? recommendationsByExam[activeExam.id] : null;
  const activeExamErr = activeExam ? paperErrorsByExam[activeExam.id] : "";
  const isLoadingPapers = Boolean(activeExam && !activeExamRec && !activeExamErr);

  useEffect(() => {
    if (!activeExam || activeExamRec || activeExamErr) return undefined;
    const controller = new AbortController();

    fetch("/api/exam-papers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        mode: "recommend",
        exam: activeExam,
        language,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "Could not load recommended papers.");
        }
        setRecommendationsByExam((prev) => ({
          ...prev,
          [activeExam.id]: {
            examSummary: data.examSummary || "",
            papers: Array.isArray(data.papers) ? data.papers : [],
          },
        }));
      })
      .catch((err) => {
        if (err?.name === "AbortError") return;
        setPaperErrorsByExam((prev) => ({
          ...prev,
          [activeExam.id]:
            err?.message || "Failed to fetch AI paper recommendations.",
        }));
      });

    return () => controller.abort();
  }, [activeExam, activeExamRec, activeExamErr, language, fetchNonce]);

  const handleRefreshPapers = useCallback(() => {
    if (!activeExam) return;
    setRecommendationsByExam((prev) => {
      const next = { ...prev };
      delete next[activeExam.id];
      return next;
    });
    setPaperErrorsByExam((prev) => {
      const next = { ...prev };
      delete next[activeExam.id];
      return next;
    });
    setFetchNonce((n) => n + 1);
  }, [activeExam]);

  const handleViewPaper = async (paper) => {
    if (!activeExam || !paper) return;
    const viewKey = `${activeExam.id}:${paper.id || paper.title}`;
    setActivePaperModal({ exam: activeExam, paper, viewKey });
    setPaperViewError("");

    if (paperViewsByKey[viewKey]) {
      return;
    }

    setIsLoadingPaperView(true);
    try {
      const res = await fetch("/api/exam-papers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "view",
          exam: activeExam,
          paper,
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.paperView) {
        throw new Error(data?.error || "Could not open question paper view.");
      }
      setPaperViewsByKey((prev) => ({
        ...prev,
        [viewKey]: data.paperView,
      }));
    } catch (err) {
      setPaperViewError(
        err?.message || "Could not generate question paper preview."
      );
    } finally {
      setIsLoadingPaperView(false);
    }
  };

  const activePaperView = activePaperModal
    ? paperViewsByKey[activePaperModal.viewKey]
    : null;

  return (
    <div className="space-y-6">
      {/* Search, Category & State Filter */}
      <section className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Exam Hub ({EXAM_CATALOG.length} Indian Exams)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Search by exam, keyword (e.g. &ldquo;pharmacy&rdquo;,
              &ldquo;banking&rdquo;, &ldquo;iit&rdquo;, &ldquo;vtu&rdquo;),
              category, or state.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="h-4 w-4 text-stone-400 absolute left-3.5 top-3 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exam (GPAT, NEET, JEE, UPSC, SSC, CAT, VTU...)"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] pl-10 pr-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-slate-800/80 dark:text-stone-100 dark:focus:bg-slate-800"
            />
          </div>

          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm font-medium text-stone-800 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-white/10 dark:bg-slate-800/80 dark:text-stone-100"
          >
            {EXAM_STATES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {EXAM_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-indigo-600 text-white"
                    : "bg-[#FAF9F6] border border-stone-200 text-stone-600 hover:border-indigo-300"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* Exam List + Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 space-y-2.5 max-h-[620px] overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-6 text-sm text-stone-500 dark:text-stone-400 text-center">
              No matching exams found.
            </div>
          ) : (
            filtered.map((exam) => {
              const selected = activeExam?.id === exam.id;
              const isStudentExam = selectedExamId === exam.id;
              return (
                <button
                  key={exam.id}
                  type="button"
                  onClick={() => setActiveExamId(exam.id)}
                  className={`w-full text-left rounded-2xl border p-4 transition cursor-pointer backdrop-blur-md ${
                    selected
                      ? "border-indigo-500 bg-indigo-50/70 shadow-sm dark:bg-indigo-950/60 dark:border-indigo-400/60"
                      : "bg-white/88 border-black/5 shadow-sm hover:border-indigo-300 dark:bg-slate-900/85 dark:border-white/10 dark:hover:border-indigo-400/40"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                      {exam.category} • {exam.states.join(", ")}
                    </span>
                    {isStudentExam ? (
                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                        Active Exam
                      </span>
                    ) : (
                      <span className="text-[11px] font-mono text-stone-400">
                        Verified {exam.lastVerified}
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-stone-900 dark:text-stone-100 mt-1">
                    {exam.name}
                  </p>
                  <p className="text-xs text-stone-600 dark:text-stone-400 mt-1">{exam.pattern}</p>
                </button>
              );
            })
          )}
        </div>

        <div className="lg:col-span-7">
          {activeExam && (
            <div className="rounded-2xl bg-white/82 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/80 dark:border-white/10 p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 dark:border-white/10 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Last verified: {activeExam.lastVerified}
                    </span>
                    <span className="rounded-full bg-stone-100 dark:bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-stone-700 dark:text-stone-300">
                      {activeExam.conducting_body} • {activeExam.exam_mode}
                    </span>
                  </div>
                  <h3 className="text-xl font-semibold text-stone-900 dark:text-stone-100">
                    {activeExam.name}
                  </h3>
                </div>
                <a
                  href={activeExam.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-white/10 px-3 py-2 text-xs font-semibold text-stone-700 dark:text-stone-200 hover:border-indigo-300 hover:text-indigo-700"
                >
                  Official Site
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#FAF9F6] dark:bg-slate-800/75 border border-stone-200 dark:border-white/10 p-3.5 flex items-start gap-2.5">
                  <Calendar className="h-4 w-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase">
                      Exam Window
                    </p>
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                      {activeExam.examWindow}
                    </p>
                  </div>
                </div>
                <div className="rounded-xl bg-[#FAF9F6] dark:bg-slate-800/75 border border-stone-200 dark:border-white/10 p-3.5 flex items-start gap-2.5">
                  <Clock className="h-4 w-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-stone-500 dark:text-stone-400 uppercase">
                      Duration
                    </p>
                    <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                      {activeExam.duration}
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-indigo-50/60 dark:bg-indigo-950/45 border border-indigo-200 dark:border-indigo-400/20 p-4 space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                  Pattern &amp; Marking Scheme
                </p>
                <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                  {activeExam.pattern}
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Core Syllabus Highlights
                </p>
                <ul className="space-y-1.5">
                  {activeExam.syllabus.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-sm text-stone-700 dark:text-stone-300"
                    >
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* AI Recommended Latest 2-3 Question Papers */}
              <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/45 p-4 dark:border-indigo-400/20 dark:bg-indigo-950/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                        AI Recommended Latest Papers (Top 3)
                      </p>
                      {activeExamRec?.examSummary && (
                        <p className="text-[11px] text-stone-600 dark:text-stone-300">
                          {activeExamRec.examSummary}
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleRefreshPapers}
                    disabled={isLoadingPapers}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50 dark:border-white/10 dark:bg-slate-900 dark:text-indigo-300 cursor-pointer"
                  >
                    <RefreshCw className={`h-3 w-3 ${isLoadingPapers ? "animate-spin" : ""}`} />
                    Refresh
                  </button>
                </div>

                {isLoadingPapers ? (
                  <div className="flex items-center gap-2 py-4 text-xs font-medium text-indigo-800 dark:text-indigo-300">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      AI is finding the latest 2–3 papers for {activeExam.short_name}...
                    </span>
                  </div>
                ) : activeExamErr ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
                    <span>{activeExamErr}</span>
                    <button
                      type="button"
                      onClick={handleRefreshPapers}
                      className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {(activeExamRec?.papers || []).map((paper, idx) => (
                      <div
                        key={paper.id || idx}
                        className="rounded-xl border border-stone-200/90 bg-white/90 p-3.5 shadow-2xs dark:border-white/10 dark:bg-slate-900/85 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5 mb-1">
                              <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                {paper.year || "Latest"}
                              </span>
                              <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-700 dark:bg-slate-800 dark:text-stone-300">
                                {paper.session}
                              </span>
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                                {paper.difficulty}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-stone-900 dark:text-stone-100">
                              {paper.title}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleViewPaper(paper)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#2D5A4C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer active:scale-95 transition"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            <span>View Paper</span>
                          </button>
                        </div>

                        <p className="text-xs text-stone-600 dark:text-stone-300">
                          {paper.whyRecommended}
                        </p>

                        {Array.isArray(paper.highWeightageTopics) &&
                          paper.highWeightageTopics.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {paper.highWeightageTopics.map((topicTag) => (
                                <span
                                  key={topicTag}
                                  className="rounded-full border border-indigo-200/80 bg-indigo-50/70 px-2 py-0.5 text-[10px] font-medium text-indigo-800 dark:border-indigo-400/20 dark:bg-indigo-950/50 dark:text-indigo-300"
                                >
                                  {topicTag}
                                </span>
                              ))}
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onSelectExam?.(activeExam)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold border transition cursor-pointer ${
                    selectedExamId === activeExam.id
                      ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                      : "border-stone-200 bg-[#FAF9F6] text-stone-800 hover:border-indigo-300"
                  }`}
                >
                  <BookmarkCheck className="h-4 w-4" />
                  {selectedExamId === activeExam.id
                    ? "Selected as My Exam"
                    : "Select This Exam"}
                </button>

                <button
                  type="button"
                  onClick={onGoToEvaluate}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <ClipboardCheck className="h-4 w-4" />
                  Evaluate for {activeExam.short_name}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* View Question Paper Modal */}
      {activePaperModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-5">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-black/10 bg-white/95 shadow-2xl backdrop-blur-md dark:border-white/15 dark:bg-slate-900">
            {/* Modal Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[#FAF9F6] px-4 py-3 sm:px-6 dark:border-white/10 dark:bg-slate-800/80">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-[#2D5A4C] dark:text-emerald-400" />
                  <h3 className="truncate text-sm sm:text-base font-bold text-stone-900 dark:text-stone-100">
                    {activePaperView?.title || activePaperModal.paper.title}
                  </h3>
                </div>
                <p className="text-[11px] text-stone-500 dark:text-stone-400 mt-0.5">
                  {activePaperView?.subtitle ||
                    `${activePaperModal.exam.name} • ${activePaperModal.paper.session}`}
                  {activePaperView?.duration ? ` • ${activePaperView.duration}` : ""}
                  {activePaperView?.maxMarks ? ` • ${activePaperView.maxMarks}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activePaperView && (
                  <>
                    <button
                      type="button"
                      onClick={() => setShowAnswers((s) => !s)}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:border-[#2D5A4C] dark:border-white/10 dark:bg-slate-900 dark:text-stone-200 cursor-pointer"
                    >
                      {showAnswers ? (
                        <>
                          <ChevronUp className="h-3.5 w-3.5" />
                          <span>Hide Answers</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="h-3.5 w-3.5" />
                          <span>Show Answers</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => downloadPaperHtml(activePaperView, showAnswers)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#2D5A4C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Download Paper</span>
                    </button>
                  </>
                )}

                <a
                  href={activePaperModal.exam.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-400/20 dark:bg-indigo-950/60 dark:text-indigo-300"
                >
                  <span>Official Archive</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <button
                  type="button"
                  onClick={() => setActivePaperModal(null)}
                  aria-label="Close paper viewer"
                  className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200/70 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {isLoadingPaperView ? (
                <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                  <Loader2 className="h-7 w-7 animate-spin text-[#2D5A4C]" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                      Loading {activePaperModal.paper.title}...
                    </p>
                    <p className="text-xs text-stone-500 dark:text-stone-400">
                      Building complete exam-pattern questions and worked answer key.
                    </p>
                  </div>
                </div>
              ) : paperViewError ? (
                <div className="flex flex-col items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-200">
                  <p>{paperViewError}</p>
                  <button
                    type="button"
                    onClick={() => handleViewPaper(activePaperModal.paper)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Loading Paper
                  </button>
                </div>
              ) : activePaperView ? (
                <>
                  {Array.isArray(activePaperView.instructions) &&
                    activePaperView.instructions.length > 0 && (
                      <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs text-stone-700 dark:border-white/10 dark:bg-slate-800/70 dark:text-stone-300 space-y-1">
                        <p className="font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                          General Instructions
                        </p>
                        <ul className="list-disc pl-4 space-y-0.5">
                          {activePaperView.instructions.map((inst, i) => (
                            <li key={i}>{inst}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                  <div className="space-y-3.5">
                    {(activePaperView.questions || []).map((q, idx) => (
                      <div
                        key={q.qNo || idx}
                        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs dark:border-white/10 dark:bg-slate-800/60 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg bg-[#DCE6DC] px-2 py-0.5 font-mono text-xs font-bold text-[#1F3A2E]">
                              Q{q.qNo}
                            </span>
                            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600 dark:bg-slate-700 dark:text-stone-300">
                              {q.section}
                            </span>
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                              {q.topic}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono font-semibold text-stone-500 dark:text-stone-400">
                              {q.marks} {q.marks === 1 ? "mark" : "marks"}
                            </span>
                            {onOpenStudio && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActivePaperModal(null);
                                  onOpenStudio(
                                    `${activePaperModal.exam.short_name}: ${q.topic} — ${q.questionText}`
                                  );
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#2D5A4C]/10 px-2 py-1 text-[11px] font-semibold text-[#2D5A4C] hover:bg-[#2D5A4C]/20 dark:bg-emerald-950/60 dark:text-emerald-300 cursor-pointer"
                              >
                                <Film className="h-3 w-3" />
                                Explain in Studio
                              </button>
                            )}
                          </div>
                        </div>

                        <p className="text-sm font-semibold leading-relaxed text-stone-900 dark:text-stone-100">
                          {q.questionText}
                        </p>

                        {Array.isArray(q.options) && q.options.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                            {q.options.map((opt, oIdx) => (
                              <div
                                key={oIdx}
                                className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs font-medium text-stone-800 dark:border-white/10 dark:bg-slate-900/70 dark:text-stone-200"
                              >
                                {opt}
                              </div>
                            ))}
                          </div>
                        )}

                        {showAnswers && (
                          <div className="rounded-xl border border-[#C6D6C6] bg-[#DCE6DC]/45 p-3 text-xs space-y-1 dark:border-emerald-500/20 dark:bg-emerald-950/30">
                            <p className="font-bold text-[#1F3A2E] dark:text-emerald-300">
                              Answer: {q.correctAnswer}
                            </p>
                            <p className="leading-relaxed text-stone-700 dark:text-stone-300">
                              {q.solution}
                            </p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
