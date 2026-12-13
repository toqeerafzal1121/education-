"use client";

import { useState, useMemo, useRef, useSyncExternalStore } from "react";
import {
  FileUp,
  Sparkles,
  Play,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  FileText,
  Download,
  BarChart3,
  Zap,
  GraduationCap,
  History,
  Film,
  Send,
  Trash2,
  Webhook,
  X,
  Save,
  Eye,
  ZoomIn,
  ZoomOut,
  RotateCw,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { GoogleGenAI } from "@google/genai";
import LearnHub from "./LearnHub";
import CinemaPlayer from "./CinemaPlayer";
import {
  prepareUploadedDocument,
  buildEvaluationHtmlReport,
} from "@/lib/fileUtils";
import { gradeQuestionsDeterministically } from "@/lib/grading";
import {
  EVAL_MODEL_CANDIDATES,
  EVAL_SYSTEM_INSTRUCTIONS,
  SOLVE_PAPER_SYSTEM_INSTRUCTIONS,
  evalResponseSchema,
  normalizeEvaluatedQuestion,
} from "@/lib/evalShared";
import { INSTANT_DEMO_EVALUATION } from "@/lib/demoData";

function clientDocToInlineParts(doc, label) {
  if (!doc) return [];
  const list =
    Array.isArray(doc.extraPages) && doc.extraPages.length > 0 ? doc.extraPages : [doc];
  const out = [{ text: `${label}:` }];
  for (const item of list) {
    if (typeof item?.data !== "string") continue;
    out.push({
      inlineData: {
        data: item.data.replace(/^data:[^;]+;base64,/, ""),
        mimeType: item.mimeType || "image/jpeg",
      },
    });
  }
  return out;
}

async function runClientSideEvaluation({
  questionPaper,
  markingScheme,
  answerSheets,
  answerKey,
  examId,
  language,
}) {
  const apiKey = (process.env.NEXT_PUBLIC_GEMINI_API_KEY || "").trim();
  if (!apiKey || apiKey === "your_key_here") {
    throw new Error(
      "Missing NEXT_PUBLIC_GEMINI_API_KEY for direct Gemini evaluation."
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const hasSheets = Array.isArray(answerSheets) && answerSheets.length > 0;
  const isPaperOnly = Boolean(questionPaper && !hasSheets);
  const langRule =
    language === "English"
      ? "\nRespond in clear, standard English only."
      : "";
  const basePrompt = isPaperOnly
    ? SOLVE_PAPER_SYSTEM_INSTRUCTIONS
    : EVAL_SYSTEM_INSTRUCTIONS;

  const parts = [{ text: `${basePrompt}${langRule}` }];
  if (questionPaper) {
    parts.push(
      ...clientDocToInlineParts(
        questionPaper,
        isPaperOnly ? "QUESTION PAPER TO SOLVE" : "OPTIONAL QUESTION PAPER"
      )
    );
  }
  if (markingScheme) {
    parts.push(
      ...clientDocToInlineParts(
        markingScheme,
        "OPTIONAL MODEL ANSWERS / MARKING SCHEME"
      )
    );
  }
  if (answerKey && Object.keys(answerKey).length > 0) {
    parts.push({
      text: `OFFICIAL ANSWER KEY MAP:\n${JSON.stringify(answerKey)}`,
    });
  }
  if (hasSheets) {
    parts.push({ text: "STUDENT ANSWER SHEET (pages in order):" });
    for (const sheet of answerSheets) {
      const list =
        Array.isArray(sheet?.extraPages) && sheet.extraPages.length > 0
          ? sheet.extraPages
          : [sheet];
      for (const item of list) {
        if (typeof item?.data !== "string") continue;
        parts.push({
          inlineData: {
            data: item.data.replace(/^data:[^;]+;base64,/, ""),
            mimeType: item.mimeType || "image/jpeg",
          },
        });
      }
    }
  }

  let parsed = null;
  let lastError = null;
  for (const model of EVAL_MODEL_CANDIDATES) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          responseMimeType: "application/json",
          responseSchema: evalResponseSchema,
          temperature: 0.2,
        },
      });
      const cleanJson = String(response?.text || "")
        .replace(/^```(?:json)?/im, "")
        .replace(/```$/im, "")
        .trim();
      if (!cleanJson) {
        throw new Error("Empty response from Gemini.");
      }
      parsed = JSON.parse(cleanJson);
      break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!parsed) {
    throw lastError || new Error("Direct browser evaluation failed.");
  }

  const normalizedQuestions = (parsed.questions || []).map((q) =>
    normalizeEvaluatedQuestion(q, { isPaperOnly })
  );

  if (isPaperOnly) {
    const maxTotalScore = normalizedQuestions.reduce(
      (sum, q) => sum + Number(q.max_marks || 0),
      0
    );
    return {
      mode: "solve_paper",
      subject: parsed.subject || questionPaper?.name || "Question Paper Solutions",
      totalScore: maxTotalScore,
      maxTotalScore,
      gradeSummary:
        parsed.gradeSummary ||
        `Model Solutions & Rubric (${normalizedQuestions.length} Questions • ${maxTotalScore} Marks)`,
      overallFeedback: parsed.overallFeedback || "",
      presentationFeedback: parsed.presentationFeedback || "",
      total_marks: maxTotalScore,
      overall_feedback: parsed.overallFeedback || "",
      presentation_feedback: parsed.presentationFeedback || "",
      questions: normalizedQuestions,
    };
  }

  const deterministic = gradeQuestionsDeterministically(
    normalizedQuestions,
    answerKey,
    examId
  );
  const finalQuestions = deterministic.questions.map((q) => ({
    ...q,
    marksAwarded: Number(q.awarded ?? q.marksAwarded ?? 0),
    maxMarks: Number(q.max_marks ?? q.maxMarks ?? 0),
    status:
      Number(q.awarded ?? 0) >= Number(q.max_marks ?? 0) - 0.01
        ? "Correct"
        : Number(q.awarded ?? 0) > 0
        ? "Partial"
        : "Incorrect",
  }));

  return {
    mode: "grade",
    subject: parsed.subject || "Exam Evaluation",
    totalScore: deterministic.total_awarded,
    maxTotalScore: deterministic.total_available,
    gradeSummary:
      parsed.gradeSummary ||
      `${deterministic.total_awarded}/${deterministic.total_available} (${deterministic.percentage}%)`,
    overallFeedback: parsed.overallFeedback || "",
    presentationFeedback: parsed.presentationFeedback || "",
    total_marks: deterministic.total_available,
    overall_feedback: parsed.overallFeedback || "",
    presentation_feedback: parsed.presentationFeedback || "",
    questions: finalQuestions,
  };
}

const STORAGE_ATTEMPTS_KEY = "saralstudy_eval_attempts_v1";
const STORAGE_PRACTICE_KEY = "saralstudy_practice_history_v1";
const EMPTY_ARRAY = [];

function subscribeStorage(callback) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener("saralstudy-storage", callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener("saralstudy-storage", callback);
  };
}

function readStorageJson(key) {
  if (typeof window === "undefined") return "[]";
  return localStorage.getItem(key) || "[]";
}

function parseJsonArray(raw) {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : EMPTY_ARRAY;
  } catch {
    return EMPTY_ARRAY;
  }
}

const MISTAKE_TIPS = {
  conceptual:
    "You are losing most marks on concepts. Watch the Desi Cinema explainer and review theory before practising more papers.",
  calculation:
    "Most marks go on calculation slips. Slow down, re-check each step, and write units clearly.",
  incomplete:
    "You know the topic but leave out key points. Practise answering with one crisp point per mark.",
  presentation:
    "Marks are lost on presentation. Use clear headings, labeled diagrams, units, and exam keywords.",
};

const EFFORT_ORDER = { easy: 0, medium: 1, hard: 2, none: 3 };

export default function EvalWorkspace({
  examId = "neet-ug",
  studentName = "Student",
  language = "English",
  onOpenStudio,
  onAddXp,
}) {
  const [questionPaper, setQuestionPaper] = useState(null);
  const [markingScheme, setMarkingScheme] = useState(null);
  const [answerSheets, setAnswerSheets] = useState([]);
  const [answerKeyMap, setAnswerKeyMap] = useState(null);
  const [isExtractingKey, setIsExtractingKey] = useState(false);
  const keyFileRef = useRef(null);

  const [evalResult, setEvalResult] = useState(null);
  const [editedMarks, setEditedMarks] = useState({});
  const [idealAnswers, setIdealAnswers] = useState({});
  const [tutorChats, setTutorChats] = useState({});
  const [tutorInputs, setTutorInputs] = useState({});
  const [expandedQ, setExpandedQ] = useState({});

  const [activeTab, setActiveTab] = useState("questions");
  const [focusedTopic, setFocusedTopic] = useState("");
  const [targetPct, setTargetPct] = useState(85);
  const [historySubject, setHistorySubject] = useState("");

  const rawAttempts = useSyncExternalStore(
    subscribeStorage,
    () => readStorageJson(STORAGE_ATTEMPTS_KEY),
    () => "[]"
  );
  const rawPractice = useSyncExternalStore(
    subscribeStorage,
    () => readStorageJson(STORAGE_PRACTICE_KEY),
    () => "[]"
  );

  const attempts = useMemo(() => parseJsonArray(rawAttempts), [rawAttempts]);
  const practiceHistory = useMemo(
    () => parseJsonArray(rawPractice),
    [rawPractice]
  );

  const [showN8n, setShowN8n] = useState(false);
  const [n8nUrl, setN8nUrl] = useState("");
  const [n8nSecret, setN8nSecret] = useState("");
  const [n8nStatus, setN8nStatus] = useState("");

  const [isEvaluating, setIsEvaluating] = useState(false);
  const [busyQuestionKey, setBusyQuestionKey] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Section 5 upgrades: split-screen, viewer, annotations, inline video modal, mini-drill
  const [selectedQIdx, setSelectedQIdx] = useState(0);
  const [showAnnotations, setShowAnnotations] = useState(true);
  const [viewerState, setViewerState] = useState(null); // { title, pages, index, zoom, rotate }
  const [cachedVideos, setCachedVideos] = useState({});
  const [activeVideoModal, setActiveVideoModal] = useState(null);
  const [isVideoLoading, setIsVideoLoading] = useState(false);

  const [miniDrills, setMiniDrills] = useState({});
  const [drillOpenMap, setDrillOpenMap] = useState({});
  const [drillAnswers, setDrillAnswers] = useState({});
  const [awardedDrillKeys, setAwardedDrillKeys] = useState({});

  const qpRef = useRef(null);
  const schemeRef = useRef(null);
  const sheetsRef = useRef(null);

  const persistAttempts = (next) => {
    try {
      localStorage.setItem(STORAGE_ATTEMPTS_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("saralstudy-storage"));
    } catch {
      // Ignore quota issues
    }
  };

  const handleRecordPractice = (topic, score) => {
    const entry = {
      ts: new Date().toISOString().slice(0, 16),
      topic,
      score: Number(score),
    };
    const next = [...practiceHistory, entry];
    try {
      localStorage.setItem(STORAGE_PRACTICE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event("saralstudy-storage"));
    } catch {
      // Ignore quota issues
    }
  };

  const handleSingleFile = async (e, setter) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    try {
      const prepared = await prepareUploadedDocument(file);
      setter(prepared);
    } catch (err) {
      setErrorMsg(err.message || "Could not process file.");
    }
  };

  const handleMultipleSheets = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setErrorMsg("");
    try {
      const prepared = await Promise.all(files.map(prepareUploadedDocument));
      setAnswerSheets(prepared.filter(Boolean));
    } catch (err) {
      setErrorMsg(err.message || "Could not process answer sheets.");
    }
  };

  const handleExtractKey = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg("");
    setIsExtractingKey(true);
    try {
      const prepared = await prepareUploadedDocument(file);
      const res = await fetch("/api/eval/key", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyFile: prepared }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Key extraction failed.");
      setAnswerKeyMap(data.keyMap || {});
    } catch (err) {
      setErrorMsg(err.message || "Could not extract answer key.");
    } finally {
      setIsExtractingKey(false);
    }
  };

  const handleEvaluate = async () => {
    const hasSheets = answerSheets.length > 0;
    const hasQuestionPaper = Boolean(questionPaper);

    if (!hasSheets && !hasQuestionPaper) {
      setErrorMsg(
        "Please upload either Answer Sheet Pages (to grade) or a Question Paper (to generate model solutions & rubric)."
      );
      return;
    }

    setErrorMsg("");
    setIsEvaluating(true);
    try {
      let data = null;
      let shouldFallbackToBrowser = false;

      try {
        const res = await fetch("/api/eval", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            questionPaper,
            markingScheme,
            answerSheets,
            answerKey: answerKeyMap,
            examId,
            language,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          const msg = String(json?.error || "").toLowerCase();
          if (
            res.status >= 500 ||
            msg.includes("fetch failed") ||
            msg.includes("network") ||
            msg.includes("econn") ||
            msg.includes("timeout")
          ) {
            shouldFallbackToBrowser = true;
          } else {
            throw new Error(json?.error || "Evaluation failed.");
          }
        } else {
          data = json;
        }
      } catch (fetchErr) {
        const msg = String(fetchErr?.message || "").toLowerCase();
        if (
          msg.includes("fetch") ||
          msg.includes("network") ||
          msg.includes("abort") ||
          fetchErr?.name === "TypeError"
        ) {
          shouldFallbackToBrowser = true;
        } else {
          throw fetchErr;
        }
      }

      if (shouldFallbackToBrowser) {
        data = await runClientSideEvaluation({
          questionPaper,
          markingScheme,
          answerSheets,
          answerKey: answerKeyMap,
          examId,
          language,
        });
      }

      setEvalResult(data);
      setEditedMarks({});
      setIdealAnswers({});
      setTutorChats({});
      setMiniDrills({});
      setDrillOpenMap({});
      setDrillAnswers({});
      setAwardedDrillKeys({});
      setExpandedQ({ 0: true });
      setActiveTab("questions");
      const maxT = Number(data.maxTotalScore ?? data.total_marks ?? 0);
      const earned = (data.questions || []).reduce(
        (acc, q) => acc + Number(q.marksAwarded ?? q.awarded ?? 0),
        0
      );
      const p = maxT ? Math.round((earned / maxT) * 100) : 0;
      setTargetPct(Math.min(p + 15, 100));
    } catch (err) {
      setErrorMsg(err.message || "Evaluation failed.");
    } finally {
      setIsEvaluating(false);
    }
  };

  const handleOpenMiniDrill = async (idx, q) => {
    setDrillOpenMap((prev) => ({ ...prev, [idx]: !prev[idx] }));
    if (miniDrills[idx]?.questions?.length) return;

    setBusyQuestionKey(`drill-${idx}`);
    setErrorMsg("");
    try {
      const res = await fetch("/api/eval/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "drill",
          question: q,
          subject: evalResult?.subject || "",
          language,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate 3 practice questions.");
      setMiniDrills((prev) => ({
        ...prev,
        [idx]: {
          topic: data.topic || q.weakConceptTag || q.topic,
          questions: Array.isArray(data.questions) ? data.questions : [],
        },
      }));
      setDrillOpenMap((prev) => ({ ...prev, [idx]: true }));
    } catch (err) {
      setErrorMsg(err?.message || "Failed to load mini-drill.");
    } finally {
      setBusyQuestionKey("");
    }
  };

  const handleAnswerDrill = (qCardIdx, drillIdx, optIdx, correctIdx) => {
    const ansKey = `${qCardIdx}-${drillIdx}`;
    setDrillAnswers((prev) => ({ ...prev, [ansKey]: optIdx }));
    if (optIdx === correctIdx && !awardedDrillKeys[ansKey]) {
      setAwardedDrillKeys((prev) => ({ ...prev, [ansKey]: true }));
      onAddXp?.(15);
    }
  };

  const handleTryDemoEval = () => {
    setErrorMsg("");
    setEvalResult(INSTANT_DEMO_EVALUATION);
    setEditedMarks({});
    setIdealAnswers({});
    setTutorChats({});
    setExpandedQ({ 0: true, 2: true });
    setActiveTab("questions");
    setTargetPct(85);
  };

  const effectiveMarks = useMemo(() => {
    if (!evalResult?.questions) return [];
    return evalResult.questions.map((q, idx) =>
      editedMarks[idx] !== undefined
        ? Number(editedMarks[idx])
        : Number(q.awarded || 0)
    );
  }, [evalResult, editedMarks]);

  const totalScore = useMemo(
    () => effectiveMarks.reduce((sum, m) => sum + m, 0),
    [effectiveMarks]
  );

  const maxTotal = Number(evalResult?.total_marks || 0);
  const percentage = maxTotal
    ? Math.round((totalScore / maxTotal) * 1000) / 10
    : 0;

  const avgConfidence = useMemo(() => {
    const qs = evalResult?.questions || [];
    if (!qs.length) return 0;
    return Math.round(
      qs.reduce((sum, q) => sum + Number(q.confidence || 0), 0) / qs.length
    );
  }, [evalResult]);

  const handleWatchExplanation = async (q, errObj) => {
    const cacheKey = `${q.q_no}-${errObj?.type || "topic"}`;
    if (cachedVideos[cacheKey]) {
      setActiveVideoModal(cachedVideos[cacheKey]);
      return;
    }
    setActiveVideoModal({ title: q.topic, loading: true });
    setIsVideoLoading(true);
    try {
      const res = await fetch("/api/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          textInput: `${evalResult?.subject || ""}: ${q.topic} — Question: ${
            q.question_text
          }. Correct answer: ${q.correct_answer}`,
          language: "Hinglish",
          level: "Exam-focused",
          mistakesContext: errObj
            ? `${errObj.what_went_wrong} Correct step: ${errObj.correct_step}`
            : (q.mistakes || []).join("; "),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate video.");
      setCachedVideos((prev) => ({ ...prev, [cacheKey]: data }));
      setActiveVideoModal(data);
    } catch (err) {
      setErrorMsg(err.message || "Could not generate explanation video.");
      setActiveVideoModal(null);
    } finally {
      setIsVideoLoading(false);
    }
  };

  const handleGenerateAllIdealAnswers = async () => {
    const qs = evalResult?.questions || [];
    if (!qs.length) return;
    setBusyQuestionKey("ideal-all");
    setErrorMsg("");
    try {
      await Promise.all(
        qs.map(async (q, idx) => {
          if (idealAnswers[idx]) return;
          const res = await fetch("/api/eval/action", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "ideal", question: q }),
          });
          const data = await res.json();
          if (res.ok && data.answer) {
            setIdealAnswers((prev) => ({ ...prev, [idx]: data.answer }));
          }
        })
      );
    } catch (err) {
      setErrorMsg(err.message || "Could not generate all model answers.");
    } finally {
      setBusyQuestionKey("");
    }
  };

  const handleIdealAnswer = async (idx, q) => {
    setBusyQuestionKey(`ideal-${idx}`);
    setErrorMsg("");
    try {
      const res = await fetch("/api/eval/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ideal", question: q }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate answer.");
      setIdealAnswers((prev) => ({ ...prev, [idx]: data.answer }));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyQuestionKey("");
    }
  };

  const handleReevaluate = async (idx, q) => {
    if (!answerSheets.length) {
      setErrorMsg(
        "Re-evaluating from scratch requires uploaded answer sheet files (try editing marks directly on the Instant Demo)."
      );
      return;
    }
    setBusyQuestionKey(`re-${idx}`);
    setErrorMsg("");
    try {
      const res = await fetch("/api/eval/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reevaluate",
          question: q,
          language,
          files: { questionPaper, markingScheme, answerSheets },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Re-evaluation failed.");
      setEvalResult((prev) => {
        if (!prev) return prev;
        const nextQuestions = [...prev.questions];
        nextQuestions[idx] = data.question;
        return { ...prev, questions: nextQuestions };
      });
      setEditedMarks((prev) => {
        const copy = { ...prev };
        delete copy[idx];
        return copy;
      });
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyQuestionKey("");
    }
  };

  const handleAskTutor = async (idx, q) => {
    const msg = (tutorInputs[idx] || "").trim();
    if (!msg) return;
    const history = [...(tutorChats[idx] || []), { role: "user", content: msg }];
    setTutorChats((prev) => ({ ...prev, [idx]: history }));
    setTutorInputs((prev) => ({ ...prev, [idx]: "" }));
    setBusyQuestionKey(`tutor-${idx}`);
    setErrorMsg("");
    try {
      const res = await fetch("/api/eval/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "tutor",
          question: q,
          chatHistory: history,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Tutor reply failed.");
      setTutorChats((prev) => ({
        ...prev,
        [idx]: [...history, { role: "assistant", content: data.reply }],
      }));
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setBusyQuestionKey("");
    }
  };

  const handleDownloadReport = () => {
    if (!evalResult) return;
    const htmlStr = buildEvaluationHtmlReport(
      evalResult,
      effectiveMarks,
      totalScore
    );
    const blob = new Blob([htmlStr], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "evaluation_report.html";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveAttempt = () => {
    if (!evalResult) return;
    const storedQuestions = (evalResult.questions || []).map((q, idx) => ({
      ...q,
      awarded: effectiveMarks[idx],
    }));
    const entry = {
      id: Date.now(),
      ts: new Date().toISOString().slice(0, 16).replace("T", " "),
      subject: evalResult.subject || "General",
      awarded: totalScore,
      total: maxTotal,
      percent: percentage,
      questions: storedQuestions,
    };
    const next = [...attempts, entry];
    persistAttempts(next);
    setHistorySubject(entry.subject);
  };

  const handleSendN8n = async () => {
    if (!evalResult || !n8nUrl.trim()) return;
    setN8nStatus("Sending...");
    try {
      const res = await fetch("/api/n8n", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          webhookUrl: n8nUrl.trim(),
          secret: n8nSecret.trim(),
          payload: {
            event: "evaluation_finished",
            subject: evalResult.subject,
            awarded: totalScore,
            total: maxTotal,
            percent: percentage,
            avgConfidence,
            lowConfidenceQuestions: (evalResult.questions || [])
              .filter((q) => q.confidence < 60)
              .map((q) => q.q_no),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Webhook error.");
      setN8nStatus("Sent to n8n webhook!");
    } catch (err) {
      setN8nStatus(err.message || "Failed to send.");
    }
  };

  // Insights & Quick Wins computations
  const insightsData = useMemo(() => {
    if (!evalResult?.questions) return null;
    const byType = {};
    const byTopic = {};
    let totalLost = 0;

    evalResult.questions.forEach((q, idx) => {
      const lost = Math.max(
        Number(q.max_marks || 0) - Number(effectiveMarks[idx] ?? 0),
        0
      );
      if (lost > 0) {
        totalLost += lost;
        byType[q.mistake_type] = (byType[q.mistake_type] || 0) + lost;
        byTopic[q.topic] = (byTopic[q.topic] || 0) + lost;
      }
    });

    const typeRows = Object.entries(byType).sort((a, b) => b[1] - a[1]);
    const topicRows = Object.entries(byTopic).sort((a, b) => b[1] - a[1]);
    const topType = typeRows[0]?.[0] || "";

    return { totalLost, typeRows, topicRows, topType };
  }, [evalResult, effectiveMarks]);

  const quickWins = useMemo(() => {
    if (!evalResult?.questions) return null;
    const rows = evalResult.questions
      .map((q, idx) => {
        const gain = Math.max(
          Number(q.max_marks || 0) - Number(effectiveMarks[idx] ?? 0),
          0
        );
        const fix =
          q.missing_points?.[0] || q.mistakes?.[0] || "Review the answer";
        return {
          q_no: q.q_no,
          topic: q.topic,
          gain,
          effort: q.effort_to_fix || "medium",
          fix,
        };
      })
      .filter((r) => r.gain > 0)
      .sort((a, b) => {
        const diff =
          (EFFORT_ORDER[a.effort] ?? 3) - (EFFORT_ORDER[b.effort] ?? 3);
        return diff !== 0 ? diff : b.gain - a.gain;
      });

    const easyGain = rows
      .filter((r) => r.effort === "easy")
      .reduce((s, r) => s + r.gain, 0);
    const easyMedGain = rows
      .filter((r) => r.effort === "easy" || r.effort === "medium")
      .reduce((s, r) => s + r.gain, 0);

    const neededMarks = Math.max((targetPct / 100) * maxTotal - totalScore, 0);
    const plan = [];
    let accumulated = 0;
    for (const r of rows) {
      if (accumulated >= neededMarks) break;
      plan.push(r);
      accumulated += r.gain;
    }

    return { rows, easyGain, easyMedGain, neededMarks, plan, accumulated };
  }, [evalResult, effectiveMarks, targetPct, maxTotal, totalScore]);

  // History computations
  const subjectsList = useMemo(
    () => Array.from(new Set(attempts.map((a) => a.subject))).sort(),
    [attempts]
  );

  const activeHistorySubject =
    historySubject && subjectsList.includes(historySubject)
      ? historySubject
      : subjectsList[0] || "";

  const subjectAttempts = useMemo(
    () => attempts.filter((a) => a.subject === activeHistorySubject),
    [attempts, activeHistorySubject]
  );

  const repeatedWeakTopics = useMemo(() => {
    const counts = {};
    subjectAttempts.forEach((a) => {
      (a.questions || []).forEach((q) => {
        if (q.verdict === "partial" || q.verdict === "incorrect") {
          counts[q.topic] = (counts[q.topic] || 0) + 1;
        }
      });
    });
    return Object.entries(counts)
      .filter(([, count]) => count >= 2)
      .sort((a, b) => b[1] - a[1]);
  }, [subjectAttempts]);

  const tabs = [
    { id: "questions", label: "Questions", icon: FileText },
    { id: "insights", label: "Insights", icon: BarChart3 },
    { id: "wins", label: "Quick Wins & Target", icon: Zap },
    { id: "learn", label: "Learn Hub", icon: GraduationCap },
    { id: "history", label: "History & Progress", icon: History },
  ];

  return (
    <div className="space-y-7">
      {/* Upload & Evaluate Card */}
      <section className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-stone-900 dark:text-stone-100">
              Upload Answer Sheets &amp; Paper (Optional)
            </h2>
            <p className="text-xs text-stone-500 dark:text-stone-400 mt-0.5">
              Supports multi-page PDFs &amp; JPG/PNG/WEBP photos. AI transcribes handwriting, grades step-wise partial marks, and pinpoints exact mistakes.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTryDemoEval}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-[#FAF9F6] px-4 py-2 text-sm font-medium text-stone-800 hover:border-indigo-300 hover:text-indigo-700 dark:border-white/10 dark:bg-slate-800 dark:text-stone-100 cursor-pointer"
          >
            <Play className="h-4 w-4 text-indigo-600 fill-indigo-600" />
            Try Instant Demo Paper
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Question Paper */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              1. Question Paper (Optional)
            </span>
            <input
              ref={qpRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => handleSingleFile(e, setQuestionPaper)}
              className="hidden"
            />
            {!questionPaper ? (
              <button
                type="button"
                onClick={() => qpRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] px-4 py-4 text-sm font-medium text-stone-700 hover:border-indigo-400 hover:bg-indigo-50/40 cursor-pointer"
              >
                <FileUp className="h-4 w-4 text-indigo-600" />
                Upload Question Paper
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-3 text-sm">
                <span className="truncate font-medium text-stone-800">
                  {questionPaper.name}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setViewerState({
                        title: "Question Paper",
                        pages: [questionPaper],
                        index: 0,
                        zoom: 1,
                        rotate: 0,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-indigo-200 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuestionPaper(null)}
                    className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 2. Marking Scheme */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              2. Marking Scheme (Optional)
            </span>
            <input
              ref={schemeRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={(e) => handleSingleFile(e, setMarkingScheme)}
              className="hidden"
            />
            {!markingScheme ? (
              <button
                type="button"
                onClick={() => schemeRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] px-4 py-4 text-sm font-medium text-stone-700 hover:border-indigo-400 hover:bg-indigo-50/40 cursor-pointer"
              >
                <FileUp className="h-4 w-4 text-stone-500" />
                Upload Scheme
              </button>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-3 text-sm">
                <span className="truncate font-medium text-stone-800">
                  {markingScheme.name}
                </span>
                <button
                  type="button"
                  onClick={() => setMarkingScheme(null)}
                  className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>

          {/* 3. Handwritten Answer Sheets */}
          <div className="space-y-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-stone-500">
              3. Answer Sheet Pages (Multi)
            </span>
            <input
              ref={sheetsRef}
              type="file"
              multiple
              accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={handleMultipleSheets}
              className="hidden"
            />
            {!answerSheets.length ? (
              <button
                type="button"
                onClick={() => sheetsRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] px-4 py-4 text-sm font-medium text-stone-700 hover:border-indigo-400 hover:bg-indigo-50/40 cursor-pointer"
              >
                <FileUp className="h-4 w-4 text-indigo-600" />
                Upload Answer Pages
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-3 text-sm">
                <span className="truncate font-medium text-stone-800">
                  {answerSheets.length} page
                  {answerSheets.length > 1 ? "s" : ""} selected
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setViewerState({
                        title: "Student Answer Sheets",
                        pages: answerSheets,
                        index: 0,
                        zoom: 1,
                        rotate: 0,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-indigo-200 px-2 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                  >
                    <Eye className="h-3 w-3" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnswerSheets([])}
                    className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {questionPaper && answerSheets.length === 0 && !errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50/75 px-4 py-3 text-xs sm:text-sm text-indigo-900 dark:border-indigo-400/20 dark:bg-indigo-950/40 dark:text-indigo-200">
            <Sparkles className="h-4 w-4 mt-0.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
            <span>
              <strong>Question-Paper-Only Mode Ready:</strong> Click{" "}
              <strong>Generate Model Solutions &amp; Rubric</strong> to generate step-by-step full-mark solutions for every question in{" "}
              <em>{questionPaper.name}</em>, or upload your handwritten Answer Sheet Pages in Slot 3 to grade your attempt.
            </span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={keyFileRef}
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/jpg,image/webp,.pdf,.png,.jpg,.jpeg,.webp"
              onChange={handleExtractKey}
              className="hidden"
            />
            <button
              type="button"
              disabled={isExtractingKey}
              onClick={() => keyFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-stone-700 hover:border-blue-400 cursor-pointer"
            >
              <FileUp className="h-3.5 w-3.5 text-blue-600" />
              {isExtractingKey
                ? "Extracting Key..."
                : answerKeyMap
                ? `Answer Key Loaded (${Object.keys(answerKeyMap).length} Qs)`
                : "Upload Answer Key (Deterministic MCQ)"}
            </button>

            <button
              type="button"
              onClick={() => setShowN8n((s) => !s)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 hover:text-indigo-700 cursor-pointer"
            >
              <Webhook className="h-3.5 w-3.5" />
              {showN8n ? "Hide n8n" : "n8n Webhook"}
            </button>
          </div>

          <button
            type="button"
            disabled={isEvaluating}
            onClick={handleEvaluate}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
          >
            <Sparkles
              className={`h-4 w-4 ${isEvaluating ? "animate-spin" : ""}`}
            />
            {isEvaluating
              ? questionPaper && answerSheets.length === 0
                ? "Generating Model Solutions & Rubric..."
                : "Reading Handwriting & Grading..."
              : questionPaper && answerSheets.length === 0
              ? "Generate Model Solutions & Rubric"
              : "Evaluate My Answers"}
          </button>
        </div>

        {showN8n && (
          <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="space-y-1 sm:col-span-2">
              <label className="block text-xs font-medium text-stone-600">
                n8n Production Webhook URL
              </label>
              <input
                type="url"
                value={n8nUrl}
                onChange={(e) => setN8nUrl(e.target.value)}
                placeholder="https://your-n8n-host/webhook/evalai"
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-medium text-stone-600">
                X-API-Key Secret (Optional)
              </label>
              <input
                type="password"
                value={n8nSecret}
                onChange={(e) => setN8nSecret(e.target.value)}
                placeholder="Optional header key"
                className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm"
              />
            </div>
          </div>
        )}
      </section>

      {/* Evaluation Results Area */}
      {evalResult && (
        <div className="space-y-6">
          {/* Metrics & Overall Feedback */}
          <section className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    {evalResult.subject} • Estimated Marks
                  </span>
                  {evalResult.gradeSummary && (
                    <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {evalResult.gradeSummary}
                    </span>
                  )}
                </div>
                <h3 className="text-xl font-semibold text-stone-900 dark:text-stone-100">
                  Evaluation Summary
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {onOpenStudio && insightsData?.topicRows?.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const topTopic = insightsData.topicRows[0][0];
                      const subjectPrefix = evalResult?.subject
                        ? `${evalResult.subject}: `
                        : "";
                      onOpenStudio(`${subjectPrefix}${topTopic}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D5A4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer"
                  >
                    <Film className="h-3.5 w-3.5" />
                    Fix Weak Topics
                  </button>
                )}
                {n8nUrl.trim() && (
                  <button
                    type="button"
                    onClick={handleSendN8n}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 cursor-pointer"
                  >
                    <Webhook className="h-3.5 w-3.5 text-indigo-600" />
                    Send to n8n
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveAttempt}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:border-indigo-300 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5 text-indigo-600" />
                  Save Attempt
                </button>
                <button
                  type="button"
                  onClick={handleDownloadReport}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-stone-800 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Report
                </button>
              </div>
            </div>

            {n8nStatus && (
              <p className="text-xs font-medium text-indigo-700">{n8nStatus}</p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4">
                <p className="text-xs font-medium text-stone-500">
                  Estimated Score
                </p>
                <p className="text-2xl font-semibold text-stone-900 mt-1">
                  {totalScore} / {maxTotal}
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4">
                <p className="text-xs font-medium text-stone-500">Percentage</p>
                <p className="text-2xl font-semibold text-indigo-600 mt-1">
                  {percentage}%
                </p>
              </div>
              <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4">
                <p className="text-xs font-medium text-stone-500">
                  Avg. AI Confidence
                </p>
                <p className="text-2xl font-semibold text-stone-900 mt-1">
                  {avgConfidence}%
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 px-4 py-3 text-sm text-stone-800">
              {evalResult.overall_feedback}
            </div>
          </section>

          {/* 5 EvalAI Tabs */}
          <div className="flex flex-wrap gap-2">
            {tabs.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition cursor-pointer ${
                    active
                      ? "bg-stone-900 text-white shadow-xs"
                      : "bg-white border border-stone-200 text-stone-700 hover:border-indigo-300"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: Questions */}
          {activeTab === "questions" && (
            <div className="space-y-4">
              {/* Color-coded Question Navigator */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  {(evalResult.questions || []).map((q, idx) => {
                    const mark = effectiveMarks[idx] ?? q.awarded;
                    const ratio = q.max_marks ? mark / q.max_marks : 0;
                    const colorCls =
                      ratio >= 0.99
                        ? "bg-emerald-100 text-emerald-800 border-emerald-300"
                        : ratio > 0.35
                        ? "bg-amber-100 text-amber-800 border-amber-300"
                        : "bg-red-100 text-red-800 border-red-300";
                    return (
                      <button
                        key={q.q_no}
                        type="button"
                        onClick={() => {
                          setSelectedQIdx(idx);
                          setExpandedQ({ [idx]: true });
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-mono font-semibold transition cursor-pointer ${colorCls} ${
                          selectedQIdx === idx ? "ring-2 ring-blue-600" : ""
                        }`}
                      >
                        Q{q.q_no} ({mark}/{q.max_marks})
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyQuestionKey === "ideal-all"}
                    onClick={handleGenerateAllIdealAnswers}
                    className="rounded-lg bg-[#2D5A4C] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 cursor-pointer"
                  >
                    {busyQuestionKey === "ideal-all"
                      ? "Generating All Answers..."
                      : "Show Answers for All Questions"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAnnotations((s) => !s)}
                    className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-blue-300 cursor-pointer"
                  >
                    {showAnnotations ? "Hide Error Pins" : "Show Error Pins"}
                  </button>
                </div>
              </div>

              <p className="text-xs text-stone-500">
                Marks are AI estimates. Edit any mark below to override—totals,
                Insights, Quick Wins, and Learn topics update live.
              </p>

              {(evalResult.questions || []).map((q, idx) => {
                const isOpen = !!expandedQ[idx];
                const currentMark = effectiveMarks[idx] ?? q.awarded;
                const lowConf = Number(q.confidence || 0) < 60;

                return (
                  <div
                    key={`${q.q_no}-${idx}`}
                    className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedQ((prev) => ({
                          ...prev,
                          [idx]: !prev[idx],
                        }))
                      }
                      className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-stone-50/70 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                            q.status === "Model Solution"
                              ? "bg-blue-100 text-blue-800"
                              : q.verdict === "correct" || q.status === "Correct"
                              ? "bg-emerald-100 text-emerald-800"
                              : q.verdict === "partial" || q.status === "Partial"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {q.status || q.verdict}
                        </span>
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          Q{q.q_no} · {q.weakConceptTag || q.topic}
                        </span>
                        {lowConf && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                            <AlertTriangle className="h-3 w-3" />
                            Low confidence
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-sm font-mono">
                        <span className="font-semibold text-stone-900 dark:text-stone-100">
                          {currentMark} / {q.max_marks}
                        </span>
                        <span className="text-xs text-stone-500 dark:text-stone-400">
                          {q.confidence}% conf
                        </span>
                      </div>
                    </button>

                    {isOpen && (
                      <div className="border-t border-stone-100 dark:border-white/10 p-5 space-y-4">
                        <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                          <strong>Question:</strong> {q.questionSummary || q.question_text}
                        </p>

                        <div className="flex flex-wrap items-center gap-4">
                          <label className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                            Marks (Editable):
                            <input
                              type="number"
                              min={0}
                              max={Number(q.max_marks)}
                              step={0.5}
                              value={currentMark}
                              onChange={(e) =>
                                setEditedMarks((prev) => ({
                                  ...prev,
                                  [idx]: Math.min(
                                    Number(q.max_marks),
                                    Math.max(0, Number(e.target.value || 0))
                                  ),
                                }))
                              }
                              className="w-24 rounded-lg border border-stone-300 bg-[#FAF9F6] px-2.5 py-1.5 text-sm font-mono text-stone-900 dark:border-white/15 dark:bg-slate-800 dark:text-stone-100"
                            />
                          </label>

                          {(currentMark < Number(q.max_marks) ||
                            q.status === "Partial" ||
                            q.status === "Incorrect" ||
                            q.status === "Model Solution") && (
                            <div className="flex flex-wrap items-center gap-2">
                              {onOpenStudio && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const weakTag = q.weakConceptTag || q.topic;
                                    const pinpoint = q.errorPinpoint || q.explanation || "";
                                    onOpenStudio(
                                      `${evalResult?.subject ? `${evalResult.subject}: ` : ""}${weakTag}${
                                        pinpoint ? ` — Fix mistake: ${pinpoint}` : ""
                                      }`
                                    );
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#2D5A4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#23473C] cursor-pointer active:scale-95 transition"
                                >
                                  <Film className="h-3.5 w-3.5" />
                                  🎬 Watch Explainer on This Mistake
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busyQuestionKey === `drill-${idx}`}
                                onClick={() => handleOpenMiniDrill(idx, q)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 disabled:opacity-55 dark:border-indigo-400/20 dark:bg-indigo-950/50 dark:text-indigo-300 cursor-pointer active:scale-95 transition"
                              >
                                <Zap className="h-3.5 w-3.5" />
                                {busyQuestionKey === `drill-${idx}`
                                  ? "Generating 3 Questions..."
                                  : "⚡ Practice 3 Similar Questions"}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setFocusedTopic(q.weakConceptTag || q.topic);
                                  setActiveTab("learn");
                                }}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-indigo-300 dark:border-white/10 dark:bg-slate-800 dark:text-stone-200 cursor-pointer"
                              >
                                <GraduationCap className="h-3.5 w-3.5" />
                                Open in Learn Hub
                              </button>
                            </div>
                          )}
                        </div>

                        {lowConf && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2">
                            <AlertTriangle className="h-4 w-4 shrink-0" />
                            <span>
                              Low confidence ({q.confidence}%). Check this
                              answer manually or press Re-evaluate.
                            </span>
                          </div>
                        )}

                        {q.errorPinpoint &&
                          (currentMark < Number(q.max_marks) ||
                            q.status === "Partial" ||
                            q.status === "Incorrect") && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50/75 p-3.5 text-xs sm:text-sm text-rose-950 dark:border-rose-500/30 dark:bg-rose-950/35 dark:text-rose-100">
                              <strong className="uppercase text-[11px] tracking-wider text-rose-800 dark:text-rose-300 block mb-0.5">
                                Exact Error Pinpoint
                              </strong>
                              <span>{q.errorPinpoint}</span>
                            </div>
                          )}

                        <div className="rounded-xl bg-[#FAF9F6] dark:bg-slate-800/70 border border-stone-200 dark:border-white/10 p-3.5 text-sm text-stone-700 dark:text-stone-200">
                          <strong className="text-stone-900 dark:text-stone-100 block text-xs uppercase tracking-wider mb-1">
                            Step-by-Step Marking Rubric
                          </strong>
                          <span className="whitespace-pre-line">
                            {q.stepByStepMarking || q.explanation}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <div className="rounded-xl border border-stone-200 dark:border-white/10 bg-[#FAF9F6] dark:bg-slate-800/70 p-3.5 text-sm text-stone-800 dark:text-stone-200 space-y-1">
                            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                              What You Wrote (OCR Transcription)
                            </p>
                            <p className="whitespace-pre-wrap">
                              {q.studentAnswerExtracted ||
                                q.student_answer_text ||
                                q.evidence ||
                                "No answer text captured."}
                            </p>
                          </div>
                          <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/20 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-sm text-emerald-950 dark:text-emerald-100 space-y-1">
                            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                              Exam-Ready Ideal Model Answer
                            </p>
                            <p className="whitespace-pre-wrap font-mono text-xs sm:text-sm leading-relaxed">
                              {q.idealModelAnswer || q.correct_answer}
                            </p>
                          </div>
                        </div>

                        {/* Inline 3-Question Mini-Drill */}
                        {drillOpenMap[idx] && (
                          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/55 p-4 space-y-3 dark:border-indigo-400/20 dark:bg-indigo-950/35">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                                <Zap className="h-3.5 w-3.5" />
                                Mini-Drill: {miniDrills[idx]?.topic || q.weakConceptTag || q.topic} (+15 XP each)
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setDrillOpenMap((prev) => ({
                                    ...prev,
                                    [idx]: false,
                                  }))
                                }
                                className="rounded-lg p-1 text-stone-500 hover:bg-white/80 cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            {busyQuestionKey === `drill-${idx}` &&
                            !miniDrills[idx]?.questions?.length ? (
                              <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300 py-2">
                                Generating 3 targeted practice questions on this weak concept...
                              </p>
                            ) : (
                              <div className="space-y-3">
                                {(miniDrills[idx]?.questions || []).map(
                                  (dq, dIdx) => {
                                    const ansKey = `${idx}-${dIdx}`;
                                    const chosenOpt = drillAnswers[ansKey];
                                    const isAnswered = chosenOpt !== undefined;
                                    return (
                                      <div
                                        key={dIdx}
                                        className="rounded-xl border border-stone-200 bg-white/95 p-3.5 space-y-2 dark:border-white/10 dark:bg-slate-900/90"
                                      >
                                        <p className="text-xs sm:text-sm font-semibold text-stone-900 dark:text-stone-100">
                                          {dIdx + 1}. {dq.questionText}
                                        </p>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                                          {(dq.options || []).map((optText, oIdx) => {
                                            const isChosen = chosenOpt === oIdx;
                                            const isCorrect =
                                              oIdx === dq.correctIndex;
                                            let cls =
                                              "border-stone-200 bg-[#FAF9F6] text-stone-800 hover:border-indigo-400 dark:border-white/10 dark:bg-slate-800 dark:text-stone-200";
                                            if (isAnswered) {
                                              if (isCorrect) {
                                                cls =
                                                  "border-emerald-400 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200";
                                              } else if (isChosen) {
                                                cls =
                                                  "border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200";
                                              } else {
                                                cls =
                                                  "border-stone-200 bg-stone-50 text-stone-400 dark:border-white/5 dark:bg-slate-900";
                                              }
                                            }
                                            return (
                                              <button
                                                key={oIdx}
                                                type="button"
                                                disabled={isAnswered}
                                                onClick={() =>
                                                  handleAnswerDrill(
                                                    idx,
                                                    dIdx,
                                                    oIdx,
                                                    dq.correctIndex
                                                  )
                                                }
                                                className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition cursor-pointer ${cls}`}
                                              >
                                                {optText}
                                              </button>
                                            );
                                          })}
                                        </div>
                                        {isAnswered && dq.explanation && (
                                          <p className="text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-lg px-2.5 py-1.5">
                                            {chosenOpt === dq.correctIndex
                                              ? "Correct (+15 XP)! "
                                              : "Review: "}
                                            {dq.explanation}
                                          </p>
                                        )}
                                      </div>
                                    );
                                  }
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Marking Scheme Breakdown Table */}
                        {q.marking_points?.length > 0 && (
                          <div className="rounded-xl border border-stone-200 overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase">
                                <tr>
                                  <th className="py-2 px-3">Marking Point</th>
                                  <th className="py-2 px-3">Avail</th>
                                  <th className="py-2 px-3">Awarded</th>
                                  <th className="py-2 px-3">Status</th>
                                  <th className="py-2 px-3">Reason</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-stone-100">
                                {q.marking_points.map((mp, mIdx) => (
                                  <tr key={mIdx}>
                                    <td className="py-2 px-3 font-medium text-stone-900">
                                      {mp.point}
                                    </td>
                                    <td className="py-2 px-3 font-mono">
                                      {mp.available}
                                    </td>
                                    <td className="py-2 px-3 font-mono font-semibold">
                                      {mp.awarded}
                                    </td>
                                    <td className="py-2 px-3 capitalize">
                                      <span
                                        className={`rounded-full px-2 py-0.5 font-semibold ${
                                          mp.status === "correct"
                                            ? "bg-emerald-100 text-emerald-800"
                                            : mp.status === "partial"
                                            ? "bg-amber-100 text-amber-800"
                                            : "bg-red-100 text-red-800"
                                        }`}
                                      >
                                        {mp.status}
                                      </span>
                                    </td>
                                    <td className="py-2 px-3 text-stone-600">
                                      {mp.reason}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Structured Error Pins & Watch Explanation */}
                        {showAnnotations && q.errors?.length > 0 && (
                          <div className="space-y-2.5">
                            {q.errors.map((errObj, eIdx) => (
                              <div
                                key={eIdx}
                                className="rounded-xl border border-red-200 bg-red-50/50 p-4 space-y-2"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-red-800">
                                    {errObj.type} error • -{errObj.marks_lost}{" "}
                                    marks
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleWatchExplanation(q, errObj)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer"
                                  >
                                    <Film className="h-3.5 w-3.5" />
                                    Watch Explanation
                                  </button>
                                </div>
                                <p className="text-xs text-stone-800">
                                  <strong>What went wrong:</strong>{" "}
                                  {errObj.what_went_wrong}
                                </p>
                                <p className="text-xs text-emerald-800">
                                  <strong>Correct step:</strong>{" "}
                                  {errObj.correct_step}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Action Buttons */}
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busyQuestionKey === `ideal-${idx}`}
                            onClick={() => handleIdealAnswer(idx, q)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:border-indigo-300 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />
                            {busyQuestionKey === `ideal-${idx}`
                              ? "Writing Model Answer..."
                              : "Show Full-Mark Answer"}
                          </button>
                          <button
                            type="button"
                            disabled={busyQuestionKey === `re-${idx}`}
                            onClick={() => handleReevaluate(idx, q)}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:border-indigo-300 cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5 text-indigo-600" />
                            {busyQuestionKey === `re-${idx}`
                              ? "Re-evaluating..."
                              : "Re-evaluate Question"}
                          </button>
                        </div>

                        {idealAnswers[idx] && (
                          <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 text-sm text-stone-800 whitespace-pre-line">
                            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-700 mb-1.5">
                              Full-Mark Model Answer
                            </p>
                            {idealAnswers[idx]}
                          </div>
                        )}

                        {/* Ask AI Tutor */}
                        <div className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-4 space-y-3">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-stone-600">
                            <MessageSquare className="h-3.5 w-3.5 text-indigo-600" />
                            <span>
                              Ask Tutor About Q{q.q_no} (e.g., &ldquo;Why did I
                              lose marks?&rdquo;)
                            </span>
                          </div>

                          {(tutorChats[idx] || []).map((msg, mIdx) => (
                            <div
                              key={mIdx}
                              className={`rounded-lg px-3 py-2 text-sm ${
                                msg.role === "user"
                                  ? "bg-indigo-600 text-white ml-8"
                                  : "bg-white border border-stone-200 text-stone-800 mr-8"
                              }`}
                            >
                              {msg.content}
                            </div>
                          ))}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleAskTutor(idx, q);
                            }}
                            className="flex gap-2"
                          >
                            <input
                              type="text"
                              value={tutorInputs[idx] || ""}
                              onChange={(e) =>
                                setTutorInputs((prev) => ({
                                  ...prev,
                                  [idx]: e.target.value,
                                }))
                              }
                              placeholder="Ask why marks were deducted or challenge a step..."
                              className="flex-1 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                            />
                            <button
                              type="submit"
                              disabled={busyQuestionKey === `tutor-${idx}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Ask
                            </button>
                          </form>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: Insights */}
          {activeTab === "insights" && insightsData && (
            <div className="space-y-5">
              {insightsData.totalLost === 0 ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-sm font-medium text-emerald-900">
                  Full marks! Nothing to improve on this paper.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 space-y-3">
                      <h4 className="text-sm font-semibold text-stone-900">
                        Marks Lost by Mistake Type
                      </h4>
                      <div className="space-y-2.5">
                        {insightsData.typeRows.map(([type, lost]) => (
                          <div key={type} className="space-y-1">
                            <div className="flex justify-between text-xs font-medium capitalize text-stone-700">
                              <span>{type}</span>
                              <span>-{lost} marks</span>
                            </div>
                            <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-indigo-600"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    (lost / insightsData.totalLost) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 space-y-3">
                      <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        Marks Lost by Topic
                      </h4>
                      <div className="space-y-2.5">
                        {insightsData.topicRows.map(([topic, lost]) => (
                          <div key={topic} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs font-medium text-stone-700">
                              <span>{topic}</span>
                              <div className="flex items-center gap-2">
                                <span>-{lost} marks</span>
                                {onOpenStudio && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenStudio(
                                        `${evalResult?.subject ? `${evalResult.subject}: ` : ""}${topic}`
                                      )
                                    }
                                    className="rounded-md bg-[#DCE6DC] px-2 py-0.5 text-[11px] font-semibold text-[#1F3A2E] hover:bg-[#CEDBCE] cursor-pointer"
                                  >
                                    Fix in Studio →
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="h-2.5 rounded-full bg-stone-100 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-amber-500"
                                style={{
                                  width: `${Math.min(
                                    100,
                                    (lost / insightsData.totalLost) * 100
                                  )}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {insightsData.topType && (
                    <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 text-sm text-indigo-950">
                      <strong>Top Improvement Insight:</strong>{" "}
                      {MISTAKE_TIPS[insightsData.topType] ||
                        `Biggest loss category: ${insightsData.topType}.`}
                    </div>
                  )}
                </>
              )}

              <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 space-y-1.5">
                <h4 className="text-sm font-semibold text-stone-900">
                  Presentation &amp; Handwriting Feedback
                </h4>
                <p className="text-sm text-stone-700">
                  {evalResult.presentation_feedback ||
                    "No presentation feedback recorded."}
                </p>
              </div>
            </div>
          )}

          {/* TAB 3: Quick Wins & Target Planner */}
          {activeTab === "wins" && quickWins && (
            <div className="space-y-5">
              {!quickWins.rows.length ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-sm font-medium text-emerald-900">
                  You already have full marks!
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5">
                      <p className="text-xs font-medium text-stone-500">
                        If You Fix Easy Ones
                      </p>
                      <p className="text-2xl font-semibold text-stone-900 dark:text-stone-100 mt-1">
                        {totalScore + quickWins.easyGain} / {maxTotal}{" "}
                        <span className="text-sm font-medium text-emerald-600">
                          (+{quickWins.easyGain})
                        </span>
                      </p>
                    </div>
                    <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5">
                      <p className="text-xs font-medium text-stone-500">
                        If You Fix Easy + Medium
                      </p>
                      <p className="text-2xl font-semibold text-stone-900 mt-1">
                        {totalScore + quickWins.easyMedGain} / {maxTotal}{" "}
                        <span className="text-sm font-medium text-indigo-600">
                          (+{quickWins.easyMedGain})
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 space-y-3 overflow-x-auto">
                    <h4 className="text-sm font-semibold text-stone-900">
                      Quick Wins (Easiest Marks First)
                    </h4>
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-stone-200 text-xs uppercase text-stone-500">
                        <tr>
                          <th className="py-2 pr-3">Q</th>
                          <th className="py-2 pr-3">Topic</th>
                          <th className="py-2 pr-3">Gain</th>
                          <th className="py-2 pr-3">Effort</th>
                          <th className="py-2">What to Fix</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {quickWins.rows.map((r) => (
                          <tr key={r.q_no}>
                            <td className="py-2.5 pr-3 font-mono font-semibold">
                              Q{r.q_no}
                            </td>
                            <td className="py-2.5 pr-3 font-medium">
                              {r.topic}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-emerald-700">
                              +{r.gain}
                            </td>
                            <td className="py-2.5 pr-3 capitalize">
                              <span
                                className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                                  r.effort === "easy"
                                    ? "bg-emerald-100 text-emerald-800"
                                    : r.effort === "medium"
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-red-100 text-red-800"
                                }`}
                              >
                                {r.effort}
                              </span>
                            </td>
                            <td className="py-2.5 text-stone-600">{r.fix}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                        Target Percentage Planner
                      </h4>
                      <span className="font-mono text-sm font-semibold text-indigo-600">
                        Target: {targetPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={Math.min(100, Math.floor(percentage))}
                      max={100}
                      value={targetPct}
                      onChange={(e) => setTargetPct(Number(e.target.value))}
                      className="w-full accent-indigo-600"
                    />
                    {quickWins.neededMarks <= 0 ? (
                      <p className="text-sm text-emerald-700 font-medium">
                        You are already at or above {targetPct}%!
                      </p>
                    ) : (
                      <div className="space-y-2 text-sm">
                        <p className="text-stone-700">
                          You need{" "}
                          <strong>
                            {quickWins.neededMarks.toFixed(1)} more marks
                          </strong>
                          . Focus on these first:
                        </p>
                        {quickWins.accumulated < quickWins.neededMarks && (
                          <p className="text-xs text-amber-700">
                            Even fixing all listed gaps reaches{" "}
                            {Math.round(
                              ((totalScore + quickWins.accumulated) /
                                maxTotal) *
                                100
                            )}
                            %.
                          </p>
                        )}
                        <ul className="space-y-1.5 list-disc pl-5 text-stone-700">
                          {quickWins.plan.map((p) => (
                            <li key={p.q_no}>
                              <strong>Q{p.q_no}</strong> ({p.topic}): +{p.gain}{" "}
                              marks, {p.effort} effort — {p.fix}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: Learn Hub (includes Desi Cinema!) */}
          {activeTab === "learn" && (
            <LearnHub
              key={focusedTopic || "default-learn"}
              result={evalResult}
              effectiveMarks={effectiveMarks}
              focusedTopic={focusedTopic}
              practiceHistory={practiceHistory}
              onRecordPractice={handleRecordPractice}
            />
          )}

          {/* TAB 5: History & Progress */}
          {activeTab === "history" && (
            <div className="rounded-2xl bg-white/90 backdrop-blur-md border border-black/5 shadow-sm dark:bg-slate-900/85 dark:border-white/10 p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="text-base font-semibold text-stone-900">
                    Attempt History &amp; Score Improvement
                  </h4>
                  <p className="text-xs text-stone-500">
                    Stored locally in your browser for privacy. Save this
                    attempt and compare future attempts.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        typeof window !== "undefined" &&
                        "speechSynthesis" in window
                      ) {
                        window.speechSynthesis.cancel();
                        const msg = `Hey ${studentName}! You are progressing well with ${percentage}% on ${
                          evalResult?.subject || "this paper"
                        }. Keep pushing higher!`;
                        window.speechSynthesis.speak(
                          new SpeechSynthesisUtterance(msg)
                        );
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs font-semibold text-stone-700 hover:border-blue-400 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-blue-600" />
                    Play Progress Sound
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAttempt}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Current Attempt
                  </button>
                  {(attempts.length > 0 || practiceHistory.length > 0) && (
                    <button
                      type="button"
                      onClick={() => {
                        persistAttempts([]);
                        localStorage.removeItem(STORAGE_PRACTICE_KEY);
                        window.dispatchEvent(new Event("saralstudy-storage"));
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 px-3 py-2 text-xs font-medium text-stone-600 hover:text-red-700 hover:border-red-200 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Clear Data
                    </button>
                  )}
                </div>
              </div>

              {!attempts.length ? (
                <p className="text-sm text-stone-500">
                  No saved attempts yet. Click <strong>Save Current Attempt</strong>{" "}
                  above, then evaluate another paper to track improvement.
                </p>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <select
                      value={activeHistorySubject}
                      onChange={(e) => setHistorySubject(e.target.value)}
                      className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-sm font-medium"
                    >
                      {subjectsList.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    {subjectAttempts.length >= 2 && (
                      <div className="text-sm font-semibold">
                        Latest: {subjectAttempts.at(-1).percent}%{" "}
                        <span
                          className={
                            subjectAttempts.at(-1).percent -
                              subjectAttempts.at(-2).percent >=
                            0
                              ? "text-emerald-600"
                              : "text-red-600"
                          }
                        >
                          (
                          {subjectAttempts.at(-1).percent -
                            subjectAttempts.at(-2).percent >=
                          0
                            ? "+"
                            : ""}
                          {(
                            subjectAttempts.at(-1).percent -
                            subjectAttempts.at(-2).percent
                          ).toFixed(1)}
                          % vs previous)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Progress Bars Over Attempts */}
                  <div className="space-y-2">
                    {subjectAttempts.map((a, idx) => (
                      <div key={a.id} className="space-y-1">
                        <div className="flex justify-between text-xs text-stone-600">
                          <span>
                            Attempt #{idx + 1} ({a.ts})
                          </span>
                          <span className="font-mono font-semibold text-stone-900">
                            {a.awarded}/{a.total} ({a.percent}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-stone-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-indigo-600"
                            style={{ width: `${a.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {repeatedWeakTopics.length > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      <strong>Topics where you repeatedly lose marks:</strong>{" "}
                      {repeatedWeakTopics
                        .map(([topic, n]) => `${topic} (${n}x)`)
                        .join(", ")}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* In-App Document Viewer Modal (Zoom, Rotate, Page Navigation) */}
      {viewerState && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-sm text-stone-900">
                  {viewerState.title}
                </span>
                <span className="text-xs text-stone-500">
                  Page {viewerState.index + 1} / {viewerState.pages.length}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setViewerState((v) => ({
                      ...v,
                      zoom: Math.max(0.5, v.zoom - 0.2),
                    }))
                  }
                  className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-100 cursor-pointer"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setViewerState((v) => ({
                      ...v,
                      zoom: Math.min(2.5, v.zoom + 0.2),
                    }))
                  }
                  className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-100 cursor-pointer"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setViewerState((v) => ({
                      ...v,
                      rotate: (v.rotate + 90) % 360,
                    }))
                  }
                  className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-100 cursor-pointer"
                  aria-label="Rotate"
                >
                  <RotateCw className="h-4 w-4" />
                </button>
                {viewerState.pages.length > 1 && (
                  <>
                    <button
                      type="button"
                      disabled={viewerState.index === 0}
                      onClick={() =>
                        setViewerState((v) => ({ ...v, index: v.index - 1 }))
                      }
                      className="rounded-lg border border-stone-200 p-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={
                        viewerState.index >= viewerState.pages.length - 1
                      }
                      onClick={() =>
                        setViewerState((v) => ({ ...v, index: v.index + 1 }))
                      }
                      className="rounded-lg border border-stone-200 p-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setViewerState(null)}
                  className="rounded-lg border border-stone-200 p-1.5 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-stone-100 p-4 flex items-center justify-center">
              {viewerState.pages[viewerState.index]?.mimeType ===
              "application/pdf" ? (
                <iframe
                  src={viewerState.pages[viewerState.index].data}
                  title={viewerState.title}
                  className="w-full h-[70vh] rounded-lg border border-stone-200 bg-white"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={viewerState.pages[viewerState.index]?.data}
                  alt={viewerState.title}
                  style={{
                    transform: `scale(${viewerState.zoom}) rotate(${viewerState.rotate}deg)`,
                  }}
                  className="max-h-[70vh] object-contain transition-transform"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* Inline Studio Video Modal (No Page Change) */}
      {activeVideoModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-stone-950 rounded-2xl max-w-4xl w-full p-4 sm:p-6 space-y-4 border border-stone-800 shadow-2xl">
            <div className="flex items-center justify-between text-white">
              <span className="text-sm font-semibold">
                Rectify Mistake: {activeVideoModal.title}
              </span>
              <button
                type="button"
                onClick={() => setActiveVideoModal(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-800 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {isVideoLoading || activeVideoModal.loading ? (
              <div className="py-20 text-center text-sm text-stone-300">
                Generating targeted explanation video...
              </div>
            ) : (
              <CinemaPlayer videoData={activeVideoModal} />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
