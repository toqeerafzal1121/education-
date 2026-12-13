"use client";

import { useState, useMemo } from "react";
import {
  Film,
  BookOpen,
  Layers,
  CheckCircle2,
  CalendarDays,
  Award,
  Download,
  RotateCw,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import CinemaPlayer from "./CinemaPlayer";
import LanguageSearchSelect from "./LanguageSearchSelect";
import { INSTANT_DEMO_VIDEO, DEMO_TOPIC_LESSONS } from "@/lib/demoData";

function lessonToMarkdown(ls) {
  const lines = [
    `# ${ls.title}`,
    "",
    ls.simple_explanation,
    "",
    "## Key Points",
    ...(ls.key_points || []).map((p) => `- ${p}`),
  ];
  if (ls.definitions?.length) {
    lines.push(
      "",
      "## Definitions",
      ...ls.definitions.map((d) => `- **${d.term}**: ${d.definition}`)
    );
  }
  if (ls.formulas?.length) {
    lines.push(
      "",
      "## Formulas",
      ...ls.formulas.map((f) => `- **${f.name}**: \`${f.formula}\``)
    );
  }
  if (ls.worked_example?.problem) {
    lines.push(
      "",
      "## Worked Example",
      ls.worked_example.problem,
      ...(ls.worked_example.steps || []).map((s, idx) => `${idx + 1}. ${s}`),
      `**Answer:** ${ls.worked_example.answer}`
    );
  }
  if (ls.common_mistakes?.length) {
    lines.push(
      "",
      "## Mistakes to Avoid",
      ...(ls.common_mistakes || []).map((m) => `- ${m}`)
    );
  }
  if (ls.exam_tips?.length) {
    lines.push(
      "",
      "## Exam Tips",
      ...(ls.exam_tips || []).map((t) => `- ${t}`)
    );
  }
  return lines.join("\n");
}

export default function LearnHub({
  result,
  effectiveMarks,
  focusedTopic,
  practiceHistory,
  onRecordPractice,
}) {
  const weakTopics = useMemo(() => {
    const map = {};
    (result?.questions || []).forEach((q, idx) => {
      const gap = Math.max(
        Number(q.max_marks || 0) - Number(effectiveMarks[idx] ?? q.awarded),
        0
      );
      if (gap > 0) {
        map[q.topic] = (map[q.topic] || 0) + gap;
      }
    });
    return Object.entries(map)
      .map(([topic, lost]) => ({ topic, lost }))
      .sort((a, b) => b.lost - a.lost);
  }, [result, effectiveMarks]);

  const [selectedWeak, setSelectedWeak] = useState(
    focusedTopic || weakTopics[0]?.topic || ""
  );
  const [customTopic, setCustomTopic] = useState("");
  const [learnTab, setLearnTab] = useState("cinema");
  const [language, setLanguage] = useState("Hinglish");

  const [videosByTopic, setVideosByTopic] = useState({});
  const [cinemaPlaySignal, setCinemaPlaySignal] = useState(0);
  const [lessonsByTopic, setLessonsByTopic] = useState(DEMO_TOPIC_LESSONS);
  const [cardsByTopic, setCardsByTopic] = useState({});
  const [cardIndexByTopic, setCardIndexByTopic] = useState({});
  const [cardFlippedByTopic, setCardFlippedByTopic] = useState({});
  const [practiceByTopic, setPracticeByTopic] = useState({});
  const [mcqSelections, setMcqSelections] = useState({});
  const [shortAnswers, setShortAnswers] = useState({});
  const [practiceResults, setPracticeResults] = useState({});

  const [daysLeft, setDaysLeft] = useState(7);
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [studyPlan, setStudyPlan] = useState(null);
  const [checkedTasks, setCheckedTasks] = useState({});

  const [loadingKey, setLoadingKey] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const resolvedWeak =
    selectedWeak && weakTopics.some((w) => w.topic === selectedWeak)
      ? selectedWeak
      : weakTopics[0]?.topic || "";

  const activeTopic = customTopic.trim() || resolvedWeak;

  const topicMistakesText = useMemo(() => {
    if (!activeTopic) return "";
    const notes = [];
    (result?.questions || []).forEach((q) => {
      if (q.topic === activeTopic) {
        notes.push(
          ...(q.mistakes || []),
          ...(q.missing_points || []),
          ...(q.calculation_errors || [])
        );
      }
    });
    return notes.join("; ") || "no specific mistakes recorded";
  }, [result, activeTopic]);

  const handleGenerateCinema = async () => {
    if (!activeTopic) return;
    setErrorMsg("");
    setLoadingKey("cinema");
    try {
      const res = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textInput: `${result?.subject ? `${result.subject}: ` : ""}${activeTopic}`,
          language,
          mistakesContext: topicMistakesText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate cinema.");
      setVideosByTopic((prev) => ({
        ...prev,
        [`${activeTopic}|${language}`]: data,
      }));
      setCinemaPlaySignal((s) => s + 1);
    } catch (err) {
      setErrorMsg(err.message || "Could not generate Desi Cinema.");
    } finally {
      setLoadingKey("");
    }
  };

  const handleLoadDeadlockCinemaDemo = () => {
    const key = `${activeTopic || "Operating System Deadlock"}|${language}`;
    setVideosByTopic((prev) => ({ ...prev, [key]: INSTANT_DEMO_VIDEO }));
    setCinemaPlaySignal((s) => s + 1);
  };

  const handleGenerateLesson = async () => {
    if (!activeTopic) return;
    setErrorMsg("");
    setLoadingKey("lesson");
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "lesson",
          subject: result?.subject || "",
          topic: activeTopic,
          mistakes: topicMistakesText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate lesson.");
      setLessonsByTopic((prev) => ({ ...prev, [activeTopic]: data }));
    } catch (err) {
      setErrorMsg(err.message || "Could not create lesson.");
    } finally {
      setLoadingKey("");
    }
  };

  const handleDownloadLesson = (ls) => {
    const md = lessonToMarkdown(ls);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${activeTopic.slice(0, 30).replace(/\s+/g, "_")}_notes.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateFlashcards = async () => {
    if (!activeTopic) return;
    setErrorMsg("");
    setLoadingKey("flashcards");
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "flashcards",
          topic: activeTopic,
          mistakes: topicMistakesText,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Failed to generate flashcards.");
      setCardsByTopic((prev) => ({
        ...prev,
        [activeTopic]: data.cards || [],
      }));
      setCardIndexByTopic((prev) => ({ ...prev, [activeTopic]: 0 }));
      setCardFlippedByTopic((prev) => ({ ...prev, [activeTopic]: false }));
    } catch (err) {
      setErrorMsg(err.message || "Could not create flashcards.");
    } finally {
      setLoadingKey("");
    }
  };

  const handleGeneratePractice = async () => {
    if (!activeTopic) return;
    setErrorMsg("");
    setLoadingKey("practice");
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "practice",
          subject: result?.subject || "",
          topic: activeTopic,
          mistakes: topicMistakesText,
        }),
      });
      const data = await res.json();
      if (!res.ok)
        throw new Error(data.error || "Failed to generate practice questions.");
      const setNum = (practiceByTopic[activeTopic]?.setNum || 0) + 1;
      setPracticeByTopic((prev) => ({
        ...prev,
        [activeTopic]: { setNum, questions: data.questions || [] },
      }));
    } catch (err) {
      setErrorMsg(err.message || "Could not create practice questions.");
    } finally {
      setLoadingKey("");
    }
  };

  const handleCheckMcq = (rid, pq, selectedIdx) => {
    if (selectedIdx === undefined || selectedIdx === null) return;
    const ok = selectedIdx === pq.answer_index;
    const score = ok ? 1.0 : 0.0;
    const feedback = `${ok ? "Correct." : "Not quite."} ${pq.model_answer}`;
    setPracticeResults((prev) => ({ ...prev, [rid]: { score, feedback } }));
    onRecordPractice(activeTopic, score);
  };

  const handleCheckShort = async (rid, pq) => {
    const ans = (shortAnswers[rid] || "").trim();
    if (!ans) return;
    setErrorMsg("");
    setLoadingKey(`check-${rid}`);
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "check",
          question: pq.question,
          modelAnswer: pq.model_answer,
          maxMarks: pq.marks || 2,
          studentAnswer: ans,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not check answer.");
      let fb = data.feedback || "";
      if (data.missing?.length) {
        fb += `\nMissing: ${data.missing.join("; ")}`;
      }
      fb += `\nModel answer: ${pq.model_answer}`;
      const score = Number(data.score ?? 0);
      setPracticeResults((prev) => ({ ...prev, [rid]: { score, feedback: fb } }));
      onRecordPractice(activeTopic, score);
    } catch (err) {
      setErrorMsg(err.message || "Failed to check short answer.");
    } finally {
      setLoadingKey("");
    }
  };

  const handleBuildPlan = async () => {
    setErrorMsg("");
    setLoadingKey("plan");
    try {
      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "plan",
          days: Number(daysLeft),
          hours: Number(hoursPerDay),
          weakTopics,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not build study plan.");
      setStudyPlan(data.days || []);
    } catch (err) {
      setErrorMsg(err.message || "Failed to create study plan.");
    } finally {
      setLoadingKey("");
    }
  };

  const masteryByTopic = useMemo(() => {
    const grouped = {};
    (practiceHistory || []).forEach((item) => {
      if (!grouped[item.topic]) grouped[item.topic] = { sum: 0, count: 0 };
      grouped[item.topic].sum += Number(item.score || 0);
      grouped[item.topic].count += 1;
    });
    return Object.entries(grouped)
      .map(([topic, stats]) => {
        const pct = Math.round((stats.sum / stats.count) * 100);
        const status =
          pct >= 80 ? "Mastered" : pct >= 50 ? "Improving" : "Needs work";
        return { topic, pct, count: stats.count, status };
      })
      .sort((a, b) => a.pct - b.pct);
  }, [practiceHistory]);

  const untouchedWeak = weakTopics
    .map((w) => w.topic)
    .filter((t) => !masteryByTopic.some((m) => m.topic === t));

  const activeCinemaVideo = videosByTopic[`${activeTopic}|${language}`] || null;
  const activeLesson = lessonsByTopic[activeTopic] || null;
  const activeCards = cardsByTopic[activeTopic] || null;
  const currentCardIdx = activeCards?.length
    ? (cardIndexByTopic[activeTopic] || 0) % activeCards.length
    : 0;
  const isCardFlipped = !!cardFlippedByTopic[activeTopic];
  const activePractice = practiceByTopic[activeTopic] || null;

  const subTabs = [
    { id: "cinema", label: "Desi Cinema", icon: Film },
    { id: "lesson", label: "Lesson", icon: BookOpen },
    { id: "flashcards", label: "Flashcards", icon: Layers },
    { id: "practice", label: "Practice", icon: CheckCircle2 },
    { id: "plan", label: "Study Plan", icon: CalendarDays },
    { id: "mastery", label: "Mastery", icon: Award },
  ];

  return (
    <div className="space-y-6">
      {/* Topic Selector */}
      <div className="rounded-2xl bg-white/88 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 space-y-4">
        <div>
          <h3 className="text-base font-semibold text-stone-900 dark:text-stone-100">
            Learn Your Weak Topics in One Place
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
            Your exam mistakes decide what you study: Desi Cinema explainer,
            focused lesson, flashcards, practice, and mastery tracking.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              Weak Topics (Most Marks Lost First)
            </label>
            <select
              value={resolvedWeak}
              onChange={(e) => setSelectedWeak(e.target.value)}
              disabled={!weakTopics.length}
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-800 focus:border-indigo-500 focus:bg-white focus:outline-none"
            >
              {!weakTopics.length ? (
                <option value="">No weak topics found</option>
              ) : (
                weakTopics.map((w) => (
                  <option key={w.topic} value={w.topic}>
                    {w.topic} (-{w.lost} marks)
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              ...Or Type Any Topic to Study
            </label>
            <input
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder="e.g. Banker's Algorithm, Thermodynamics..."
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2">
        {subTabs.map(({ id, label, icon: Icon }) => {
          const active = learnTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setLearnTab(id)}
              className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition cursor-pointer ${
                active
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white border border-stone-200 text-stone-700 hover:border-indigo-300"
              }`}
            >
              <Icon className="h-4 w-4" />
              {label}
            </button>
          );
        })}
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* 1. Desi Cinema Explainer */}
      {learnTab === "cinema" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white/88 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-stone-900">
                Topic: {activeTopic || "Select or type a topic above"}
              </p>
              <p className="text-xs text-stone-500">
                Targets your specific mistakes with an everyday Indian analogy
                and spoken voiceover.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-48 sm:w-56">
                <LanguageSearchSelect
                  value={language}
                  onChange={setLanguage}
                  align="right"
                />
              </div>
              {activeTopic.toLowerCase().includes("deadlock") && (
                <button
                  type="button"
                  onClick={handleLoadDeadlockCinemaDemo}
                  className="rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-medium text-stone-700 hover:border-indigo-300 cursor-pointer"
                >
                  Load Deadlock Demo
                </button>
              )}
              <button
                type="button"
                disabled={!activeTopic || loadingKey === "cinema"}
                onClick={handleGenerateCinema}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles
                  className={`h-4 w-4 ${
                    loadingKey === "cinema" ? "animate-spin" : ""
                  }`}
                />
                {loadingKey === "cinema"
                  ? "Generating..."
                  : "Explain in Desi Cinema"}
              </button>
            </div>
          </div>

          <CinemaPlayer
            key={`${activeTopic}|${language}|${cinemaPlaySignal}`}
            videoData={activeCinemaVideo}
            emptyTitle="Weak-Topic Cinema Player"
            emptyHint="Click 'Explain in Desi Cinema' above to turn your weak topic and mistakes into a 5-scene narrated explainer."
          />
        </div>
      )}

      {/* 2. Lesson */}
      {learnTab === "lesson" && (
        <div className="rounded-2xl bg-white/88 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-semibold text-stone-900">
                Focused Lesson: {activeTopic || "—"}
              </h4>
              <p className="text-xs text-stone-500">
                Key points, definitions, worked example, and exam tips tailored
                to your mistakes.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {activeLesson && (
                <button
                  type="button"
                  onClick={() => handleDownloadLesson(activeLesson)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <Download className="h-4 w-4" />
                  Save Notes (.md)
                </button>
              )}
              <button
                type="button"
                disabled={!activeTopic || loadingKey === "lesson"}
                onClick={handleGenerateLesson}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {loadingKey === "lesson"
                  ? "Preparing..."
                  : "Teach Me This Topic"}
              </button>
            </div>
          </div>

          {activeLesson ? (
            <div className="space-y-5 pt-2 border-t border-stone-100">
              <div>
                <h5 className="text-lg font-semibold text-stone-900">
                  {activeLesson.title}
                </h5>
                <p className="mt-1.5 text-sm text-stone-700 leading-relaxed">
                  {activeLesson.simple_explanation}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                    Key Points
                  </p>
                  <ul className="space-y-1.5 text-sm text-stone-700 list-disc pl-4">
                    {(activeLesson.key_points || []).map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>

                {activeLesson.definitions?.length > 0 && (
                  <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-4 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                      Definitions
                    </p>
                    <ul className="space-y-1.5 text-sm text-stone-700">
                      {activeLesson.definitions.map((d, i) => (
                        <li key={i}>
                          <strong className="text-stone-900">{d.term}:</strong>{" "}
                          {d.definition}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {activeLesson.formulas?.length > 0 && (
                <div className="rounded-xl bg-indigo-50/50 border border-indigo-200 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                    Formulas
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {activeLesson.formulas.map((f, i) => (
                      <div
                        key={i}
                        className="rounded-lg bg-white border border-indigo-200 px-3 py-1.5 text-sm"
                      >
                        <span className="font-medium text-stone-800">
                          {f.name}:{" "}
                        </span>
                        <code className="font-mono text-indigo-700">
                          {f.formula}
                        </code>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeLesson.worked_example?.problem && (
                <div className="rounded-xl border border-stone-200 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Worked Example
                  </p>
                  <p className="text-sm font-medium text-stone-900">
                    {activeLesson.worked_example.problem}
                  </p>
                  <ol className="list-decimal pl-5 space-y-1 text-sm text-stone-700">
                    {(activeLesson.worked_example.steps || []).map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm font-medium text-emerald-800">
                    Answer: {activeLesson.worked_example.answer}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-amber-50/60 border border-amber-200 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
                    Mistakes to Avoid
                  </p>
                  <ul className="space-y-1 text-sm text-stone-700 list-disc pl-4">
                    {(activeLesson.common_mistakes || []).map((m, i) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-indigo-50/60 border border-indigo-200 p-4 space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-indigo-800">
                    Exam Tips
                  </p>
                  <ul className="space-y-1 text-sm text-stone-700 list-disc pl-4">
                    {(activeLesson.exam_tips || []).map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <p className="text-sm text-stone-500">
              Click <strong>Teach Me This Topic</strong> to generate a tailored
              exam lesson.
            </p>
          )}
        </div>
      )}

      {/* 3. Flashcards */}
      {learnTab === "flashcards" && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-semibold text-stone-900">
                Exam Flashcards: {activeTopic || "—"}
              </h4>
              <p className="text-xs text-stone-500">
                8 concise cards prioritizing the concepts where you lost marks.
              </p>
            </div>
            <button
              type="button"
              disabled={!activeTopic || loadingKey === "flashcards"}
              onClick={handleGenerateFlashcards}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {loadingKey === "flashcards"
                ? "Creating..."
                : "Make 8 Flashcards"}
            </button>
          </div>

          {activeCards?.length ? (
            <div className="space-y-4">
              <div
                onClick={() =>
                  setCardFlippedByTopic((prev) => ({
                    ...prev,
                    [activeTopic]: !prev[activeTopic],
                  }))
                }
                className="rounded-2xl border border-stone-200 bg-[#FAF9F6] p-8 min-h-[200px] flex flex-col items-center justify-center text-center cursor-pointer transition hover:border-indigo-300"
              >
                <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 mb-3">
                  Card {currentCardIdx + 1} of {activeCards.length} •{" "}
                  {isCardFlipped ? "Answer" : "Question (click to flip)"}
                </span>
                <p className="text-lg font-medium text-stone-900 max-w-xl">
                  {
                    activeCards[currentCardIdx][
                      isCardFlipped ? "back" : "front"
                    ]
                  }
                </p>
              </div>

              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCardIndexByTopic((prev) => ({
                      ...prev,
                      [activeTopic]:
                        (currentCardIdx - 1 + activeCards.length) %
                        activeCards.length,
                    }));
                    setCardFlippedByTopic((prev) => ({
                      ...prev,
                      [activeTopic]: false,
                    }));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCardFlippedByTopic((prev) => ({
                      ...prev,
                      [activeTopic]: !prev[activeTopic],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <RotateCw className="h-4 w-4" />
                  Flip
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCardIndexByTopic((prev) => ({
                      ...prev,
                      [activeTopic]: (currentCardIdx + 1) % activeCards.length,
                    }));
                    setCardFlippedByTopic((prev) => ({
                      ...prev,
                      [activeTopic]: false,
                    }));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-stone-500">
              Generate flashcards above to drill key definitions and formulas.
            </p>
          )}
        </div>
      )}

      {/* 4. Practice */}
      {learnTab === "practice" && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h4 className="text-base font-semibold text-stone-900">
                Targeted Practice: {activeTopic || "—"}
              </h4>
              <p className="text-xs text-stone-500">
                3 instant MCQs + 2 AI-graded short answers. Every score updates
                your Mastery tab.
              </p>
            </div>
            <button
              type="button"
              disabled={!activeTopic || loadingKey === "practice"}
              onClick={handleGeneratePractice}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {loadingKey === "practice"
                ? "Writing Questions..."
                : activePractice
                ? "New Set of Questions"
                : "Generate Practice Questions"}
            </button>
          </div>

          {activePractice?.questions?.length ? (
            <div className="space-y-4">
              {activePractice.questions.map((pq, idx) => {
                const rid = `${activeTopic}|${activePractice.setNum}|${idx}`;
                const resItem = practiceResults[rid];
                return (
                  <div
                    key={rid}
                    className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 space-y-3"
                  >
                    <p className="text-sm font-semibold text-stone-900">
                      Q{idx + 1}. {pq.question}{" "}
                      <span className="text-xs font-normal text-stone-500">
                        ({pq.marks || 1} mark)
                      </span>
                    </p>

                    {pq.type === "mcq" ? (
                      <div className="space-y-2">
                        {(pq.options || []).map((opt, optIdx) => (
                          <label
                            key={optIdx}
                            className="flex items-center gap-2.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm cursor-pointer hover:border-indigo-300"
                          >
                            <input
                              type="radio"
                              name={rid}
                              checked={mcqSelections[rid] === optIdx}
                              onChange={() =>
                                setMcqSelections((prev) => ({
                                  ...prev,
                                  [rid]: optIdx,
                                }))
                              }
                            />
                            <span>{opt}</span>
                          </label>
                        ))}
                        {!resItem && (
                          <button
                            type="button"
                            disabled={mcqSelections[rid] === undefined}
                            onClick={() =>
                              handleCheckMcq(rid, pq, mcqSelections[rid])
                            }
                            className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                          >
                            Check Answer
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={shortAnswers[rid] || ""}
                          onChange={(e) =>
                            setShortAnswers((prev) => ({
                              ...prev,
                              [rid]: e.target.value,
                            }))
                          }
                          placeholder="Write your short answer..."
                          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                        />
                        {!resItem && (
                          <button
                            type="button"
                            disabled={
                              !(shortAnswers[rid] || "").trim() ||
                              loadingKey === `check-${rid}`
                            }
                            onClick={() => handleCheckShort(rid, pq)}
                            className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                          >
                            {loadingKey === `check-${rid}`
                              ? "Checking..."
                              : "Check with AI"}
                          </button>
                        )}
                      </div>
                    )}

                    {resItem && (
                      <div
                        className={`rounded-lg border px-3.5 py-2.5 text-sm whitespace-pre-line ${
                          resItem.score >= 0.8
                            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                            : resItem.score >= 0.4
                            ? "border-amber-200 bg-amber-50 text-amber-900"
                            : "border-red-200 bg-red-50 text-red-900"
                        }`}
                      >
                        <strong>{Math.round(resItem.score * 100)}%</strong> —{" "}
                        {resItem.feedback}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-stone-500">
              Generate a 5-question practice set to test your understanding.
            </p>
          )}
        </div>
      )}

      {/* 5. Study Plan */}
      {learnTab === "plan" && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                Days Until Exam
              </label>
              <input
                type="number"
                min={1}
                max={60}
                value={daysLeft}
                onChange={(e) => setDaysLeft(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
                Study Hours / Day
              </label>
              <input
                type="number"
                min={0.5}
                max={12}
                step={0.5}
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(e.target.value)}
                className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-sm"
              />
            </div>
            <button
              type="button"
              disabled={loadingKey === "plan"}
              onClick={handleBuildPlan}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="h-4 w-4" />
              {loadingKey === "plan" ? "Planning..." : "Build Study Plan"}
            </button>
          </div>

          {studyPlan?.length ? (
            <div className="space-y-3">
              {studyPlan.map((d) => (
                <div
                  key={d.day}
                  className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-sm font-semibold text-stone-900">
                    <span>
                      Day {d.day} · {d.focus}
                    </span>
                    <span className="text-xs font-mono text-stone-500">
                      {d.minutes} min
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {(d.tasks || []).map((task, idx) => {
                      const key = `${d.day}-${idx}`;
                      return (
                        <label
                          key={key}
                          className="flex items-start gap-2.5 text-sm text-stone-700 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={!!checkedTasks[key]}
                            onChange={() =>
                              setCheckedTasks((prev) => ({
                                ...prev,
                                [key]: !prev[key],
                              }))
                            }
                          />
                          <span
                            className={
                              checkedTasks[key]
                                ? "line-through text-stone-400"
                                : ""
                            }
                          >
                            {task}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-500">
              Builds a day-by-day checklist prioritizing your highest-loss topics
              first.
            </p>
          )}
        </div>
      )}

      {/* 6. Mastery */}
      {learnTab === "mastery" && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 space-y-4">
          <div>
            <h4 className="text-base font-semibold text-stone-900">
              Topic Mastery Progress
            </h4>
            <p className="text-xs text-stone-500">
              Tracked across your Practice answers (Needs work &lt; 50%,
              Improving 50–79%, Mastered ≥ 80%).
            </p>
          </div>

          {masteryByTopic.length ? (
            <div className="space-y-3">
              {masteryByTopic.map((m) => (
                <div
                  key={m.topic}
                  className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-stone-900">
                      {m.topic}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        m.status === "Mastered"
                          ? "bg-emerald-100 text-emerald-800"
                          : m.status === "Improving"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-800"
                      }`}
                    >
                      {m.status} • {m.pct}% ({m.count} Qs)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        m.status === "Mastered"
                          ? "bg-emerald-500"
                          : m.status === "Improving"
                          ? "bg-amber-500"
                          : "bg-red-500"
                      }`}
                      style={{ width: `${m.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-stone-500">
              Answer practice questions in the Practice tab to prove mastery
              improvement here.
            </p>
          )}

          {untouchedWeak.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <strong>Weak topics not practised yet:</strong>{" "}
              {untouchedWeak.join(", ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
