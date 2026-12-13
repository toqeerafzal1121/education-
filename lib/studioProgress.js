"use client";

import { useSyncExternalStore } from "react";

export const STUDIO_PROGRESS_KEY = "padhai_studio_progress_v1";
const STUDIO_PROGRESS_EVENT = "padhai-studio-progress";

export const DEFAULT_STUDIO_PROGRESS_JSON = JSON.stringify({
  totalStudySeconds: 0,
  videosGenerated: 0,
  videosCompleted: 0,
  flashcardsReviewed: 0,
  mcqsSolved: 0,
  mcqsCorrect: 0,
  activePdfName: "",
  activePdfPages: 0,
  activeDocumentTitle: "Sample Physics & CS Foundations",
  pdfsStudied: [],
  topics: {},
  recentActivity: [],
  updatedAt: "",
});

const EMPTY_PROGRESS = {
  totalStudySeconds: 0,
  videosGenerated: 0,
  videosCompleted: 0,
  flashcardsReviewed: 0,
  mcqsSolved: 0,
  mcqsCorrect: 0,
  activePdfName: "",
  activePdfPages: 0,
  activeDocumentTitle: "Sample Physics & CS Foundations",
  pdfsStudied: [],
  topics: {},
  recentActivity: [],
  updatedAt: "",
};

function subscribeStudioProgress(cb) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", cb);
  window.addEventListener(STUDIO_PROGRESS_EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(STUDIO_PROGRESS_EVENT, cb);
  };
}

function readRawStudioProgress() {
  if (typeof window === "undefined") return DEFAULT_STUDIO_PROGRESS_JSON;
  return localStorage.getItem(STUDIO_PROGRESS_KEY) || DEFAULT_STUDIO_PROGRESS_JSON;
}

export function normalizeTopicKey(topicId, title = "") {
  const raw = String(topicId || title || "topic")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return raw || "studio-topic";
}

export function readStudioProgress() {
  try {
    const parsed = JSON.parse(readRawStudioProgress());
    return {
      ...EMPTY_PROGRESS,
      ...parsed,
      pdfsStudied: Array.isArray(parsed?.pdfsStudied) ? parsed.pdfsStudied : [],
      topics:
        parsed?.topics && typeof parsed.topics === "object" ? parsed.topics : {},
      recentActivity: Array.isArray(parsed?.recentActivity)
        ? parsed.recentActivity
        : [],
    };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

function writeStudioProgress(next) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      STUDIO_PROGRESS_KEY,
      JSON.stringify({
        ...next,
        updatedAt: new Date().toISOString(),
      })
    );
    window.dispatchEvent(new Event(STUDIO_PROGRESS_EVENT));
  } catch {
    // ignore storage quota issues
  }
}

function pushActivity(list, item) {
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    ...item,
  };
  return [entry, ...(Array.isArray(list) ? list : [])].slice(0, 18);
}

export function useStudioProgress() {
  const raw = useSyncExternalStore(
    subscribeStudioProgress,
    readRawStudioProgress,
    () => DEFAULT_STUDIO_PROGRESS_JSON
  );

  try {
    const parsed = JSON.parse(raw);
    return {
      ...EMPTY_PROGRESS,
      ...parsed,
      pdfsStudied: Array.isArray(parsed?.pdfsStudied) ? parsed.pdfsStudied : [],
      topics:
        parsed?.topics && typeof parsed.topics === "object" ? parsed.topics : {},
      recentActivity: Array.isArray(parsed?.recentActivity)
        ? parsed.recentActivity
        : [],
    };
  } catch {
    return { ...EMPTY_PROGRESS };
  }
}

export function syncStudioSyllabus({
  documentTitle = "",
  pdfName = "",
  totalPages = 0,
  topics = [],
}) {
  const prev = readStudioProgress();
  const nextTopics = { ...prev.topics };

  for (const t of topics || []) {
    const key = normalizeTopicKey(t.id, t.title);
    const existing = nextTopics[key] || {};
    nextTopics[key] = {
      id: t.id || key,
      key,
      title: t.title || existing.title || "Untitled Topic",
      documentTitle:
        documentTitle || existing.documentTitle || prev.activeDocumentTitle,
      pageRange: t.pageRange || existing.pageRange || "",
      shortSummary: t.shortSummary || existing.shortSummary || "",
      analogyTheme: existing.analogyTheme || "",
      language: existing.language || "",
      depthLevel: existing.depthLevel || "",
      completed: Boolean(existing.completed),
      important: Boolean(existing.important),
      timeSpentSec: Number(existing.timeSpentSec || 0),
      views: Number(existing.views || 0),
      lastStudiedAt: existing.lastStudiedAt || "",
    };
  }

  const nextPdfs =
    pdfName && !prev.pdfsStudied.includes(pdfName)
      ? [pdfName, ...prev.pdfsStudied].slice(0, 12)
      : prev.pdfsStudied;

  writeStudioProgress({
    ...prev,
    activeDocumentTitle: documentTitle || prev.activeDocumentTitle,
    activePdfName: pdfName !== undefined ? pdfName : prev.activePdfName,
    activePdfPages:
      typeof totalPages === "number" && totalPages > 0
        ? totalPages
        : pdfName === ""
        ? 0
        : prev.activePdfPages,
    pdfsStudied: nextPdfs,
    topics: nextTopics,
  });
}

export function recordStudioLessonStart({
  topicId,
  title,
  documentTitle = "",
  pageRange = "",
  shortSummary = "",
  analogyTheme = "",
  language = "",
  depthLevel = "",
  isGenerated = false,
}) {
  if (!title && !topicId) return;
  const prev = readStudioProgress();
  const key = normalizeTopicKey(topicId, title);
  const existing = prev.topics[key] || {};

  const updatedTopic = {
    id: topicId || existing.id || key,
    key,
    title: title || existing.title || "Custom Studio Topic",
    documentTitle:
      documentTitle || existing.documentTitle || prev.activeDocumentTitle,
    pageRange: pageRange || existing.pageRange || "Custom Prompt",
    shortSummary: shortSummary || existing.shortSummary || "",
    analogyTheme: analogyTheme || existing.analogyTheme || "",
    language: language || existing.language || "",
    depthLevel: depthLevel || existing.depthLevel || "",
    completed: Boolean(existing.completed),
    important: Boolean(existing.important),
    timeSpentSec: Number(existing.timeSpentSec || 0),
    views: Number(existing.views || 0) + 1,
    lastStudiedAt: new Date().toISOString(),
  };

  writeStudioProgress({
    ...prev,
    videosGenerated: prev.videosGenerated + (isGenerated ? 1 : 0),
    topics: {
      ...prev.topics,
      [key]: updatedTopic,
    },
    recentActivity: pushActivity(prev.recentActivity, {
      type: "lesson",
      label: updatedTopic.title,
      detail: analogyTheme
        ? `Analogy: ${analogyTheme}`
        : `Opened in ${language || "Studio"}`,
    }),
  });
}

export function recordStudioStudySeconds({
  deltaSeconds = 5,
  topicId,
  topicTitle,
  documentTitle = "",
  pageRange = "",
  shortSummary = "",
}) {
  const delta = Math.max(0, Math.round(Number(deltaSeconds || 0)));
  if (!delta) return;

  const prev = readStudioProgress();
  const nextTopics = { ...prev.topics };

  if (topicTitle || topicId) {
    const key = normalizeTopicKey(topicId, topicTitle);
    const existing = nextTopics[key] || {};
    nextTopics[key] = {
      id: topicId || existing.id || key,
      key,
      title: topicTitle || existing.title || "Studio Session",
      documentTitle:
        documentTitle || existing.documentTitle || prev.activeDocumentTitle,
      pageRange: pageRange || existing.pageRange || "",
      shortSummary: shortSummary || existing.shortSummary || "",
      analogyTheme: existing.analogyTheme || "",
      language: existing.language || "",
      depthLevel: existing.depthLevel || "",
      completed: Boolean(existing.completed),
      important: Boolean(existing.important),
      timeSpentSec: Number(existing.timeSpentSec || 0) + delta,
      views: Number(existing.views || 0),
      lastStudiedAt: new Date().toISOString(),
    };
  }

  writeStudioProgress({
    ...prev,
    totalStudySeconds: Number(prev.totalStudySeconds || 0) + delta,
    topics: nextTopics,
  });
}

export function recordStudioVideoComplete({
  topicId,
  title,
  documentTitle = "",
  pageRange = "",
  shortSummary = "",
  analogyTheme = "",
  language = "",
  depthLevel = "",
}) {
  const prev = readStudioProgress();
  const key = normalizeTopicKey(topicId, title);
  const existing = prev.topics[key] || {};

  const updatedTopic = {
    id: topicId || existing.id || key,
    key,
    title: title || existing.title || "Completed Video",
    documentTitle:
      documentTitle || existing.documentTitle || prev.activeDocumentTitle,
    pageRange: pageRange || existing.pageRange || "",
    shortSummary: shortSummary || existing.shortSummary || "",
    analogyTheme: analogyTheme || existing.analogyTheme || "",
    language: language || existing.language || "",
    depthLevel: depthLevel || existing.depthLevel || "",
    completed: true,
    important: Boolean(existing.important),
    timeSpentSec: Number(existing.timeSpentSec || 0),
    views: Math.max(1, Number(existing.views || 0)),
    lastStudiedAt: new Date().toISOString(),
  };

  writeStudioProgress({
    ...prev,
    videosCompleted: Number(prev.videosCompleted || 0) + 1,
    topics: {
      ...prev.topics,
      [key]: updatedTopic,
    },
    recentActivity: pushActivity(prev.recentActivity, {
      type: "completed",
      label: updatedTopic.title,
      detail: "Finished video explainer (+25 XP)",
    }),
  });
}

export function recordStudioQuizProgress({
  solvedDelta = 0,
  correctDelta = 0,
  flashcardDelta = 0,
  topicTitle = "",
}) {
  const prev = readStudioProgress();
  writeStudioProgress({
    ...prev,
    mcqsSolved: Number(prev.mcqsSolved || 0) + Number(solvedDelta || 0),
    mcqsCorrect: Number(prev.mcqsCorrect || 0) + Number(correctDelta || 0),
    flashcardsReviewed:
      Number(prev.flashcardsReviewed || 0) + Number(flashcardDelta || 0),
    recentActivity:
      solvedDelta > 0
        ? pushActivity(prev.recentActivity, {
            type: "quiz",
            label: topicTitle || "Studio Quiz",
            detail: correctDelta > 0 ? "Answered MCQ correctly (+15 XP)" : "Attempted MCQ",
          })
        : prev.recentActivity,
  });
}

export function toggleStudioTopicImportant({
  topicId,
  title,
  documentTitle = "",
  pageRange = "",
  shortSummary = "",
}) {
  const prev = readStudioProgress();
  const key = normalizeTopicKey(topicId, title);
  const existing = prev.topics[key] || {};
  const nextImportant = !existing.important;

  const updatedTopic = {
    id: topicId || existing.id || key,
    key,
    title: title || existing.title || "Studio Topic",
    documentTitle:
      documentTitle || existing.documentTitle || prev.activeDocumentTitle,
    pageRange: pageRange || existing.pageRange || "",
    shortSummary: shortSummary || existing.shortSummary || "",
    analogyTheme: existing.analogyTheme || "",
    language: existing.language || "",
    depthLevel: existing.depthLevel || "",
    completed: Boolean(existing.completed),
    important: nextImportant,
    timeSpentSec: Number(existing.timeSpentSec || 0),
    views: Number(existing.views || 0),
    lastStudiedAt: existing.lastStudiedAt || "",
  };

  writeStudioProgress({
    ...prev,
    topics: {
      ...prev.topics,
      [key]: updatedTopic,
    },
    recentActivity: pushActivity(prev.recentActivity, {
      type: "important",
      label: updatedTopic.title,
      detail: nextImportant ? "Marked as Important" : "Removed Important mark",
    }),
  });
}

export function formatStudyDuration(totalSeconds = 0) {
  const secs = Math.max(0, Math.round(Number(totalSeconds || 0)));
  if (secs < 60) return `${secs}s`;
  const hrs = Math.floor(secs / 3600);
  const mins = Math.floor((secs % 3600) / 60);
  const remSecs = secs % 60;
  if (hrs > 0) {
    return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  }
  return remSecs > 0 && mins < 10 ? `${mins}m ${remSecs}s` : `${mins}m`;
}
