'use client';

import { GoogleGenAI, Type } from '@google/genai';

export const LANGUAGES = [
  {
    id: 'Hinglish',
    label: 'Hinglish',
    subtitle: 'Hindi + English mix',
    hint: 'Articulate, polite, moderately formal Hinglish in Roman script like a warm, witty college professor (e.g., "Chaliye isse ek simple example se samajhte hain..."). Avoid heavy street slang.',
  },
  {
    id: 'Kanglish',
    label: 'Kanglish',
    subtitle: 'Kannada + English mix',
    hint: 'Natural, conversational everyday Bengaluru Kannada + English (Kanglish) like a friendly, witty mentor. Avoid stiff textbook Sanskritized Kannada.',
  },
  {
    id: 'Tanglish',
    label: 'Tanglish',
    subtitle: 'Tamil + English mix',
    hint: 'Articulate, polite, moderately formal Tanglish in Roman script like an engaging professor (e.g., "Paarunga, idhai oru simple example-oda purinjukalam..."). Avoid heavy slang.',
  },
  {
    id: 'Simple English',
    label: 'Simple English',
    subtitle: 'Clear everyday English',
    hint: 'Articulate, warm, witty Indian academic English like an inspiring university mentor.',
  },
];

export const DEPTH_LEVELS = [
  {
    id: 'beginner',
    emoji: '🌱',
    label: 'Beginner / Intuition',
    shortLabel: 'Beginner',
    sceneCount: 2,
    description: '2 scenes • Everyday analogies, zero jargon (~25s)',
  },
  {
    id: 'standard',
    emoji: '📘',
    label: 'Standard / Exam Ready',
    shortLabel: 'Standard',
    sceneCount: 4,
    description: '4 scenes • Analogy + formula + example + check-in',
  },
  {
    id: 'deep',
    emoji: '🔬',
    label: 'Deep Dive / Mastery',
    shortLabel: 'Deep Dive',
    sceneCount: 6,
    description: '6 scenes • First-principles derivations, edge cases & traps',
  },
];

export const EXPLAINER_MODES = DEPTH_LEVELS;

export const ANALOGY_THEMES = [
  { id: 'auto', label: 'Topic-Tailored Auto', emoji: '✨' },
  { id: 'airport_gate', label: 'Airport Boarding Gate', emoji: '🛫' },
  { id: 'desk_vs_library', label: 'Desk vs. Library Basement', emoji: '📚' },
  { id: 'dmart_trolley', label: 'DMart Jammed Trolley', emoji: '🛒' },
  { id: 'whatsapp_chain', label: 'WhatsApp Group Chain', emoji: '💬' },
];

export const ANIMATION_PRESETS = [
  'send_packet',
  'handshake_ping',
  'queue_flow',
  'split_burst',
  'transform_cycle',
];

export const VISUAL_TYPES = [
  'stickman_lecture',
  'two_stickmen_interaction',
  'diagram_sketch',
];

export const STICKMAN_EMOTIONS = ['explaining', 'confused', 'eureka'];

export const VISUAL_EFFECTS = [
  'slide_in',
  'flow_packet',
  'glow_pulse',
  'eureka_burst',
];

export const STICKMAN_POSES = [
  'pointing_top',
  'pointing_mid',
  'thinking',
  'eureka',
];

const LESSON_MODEL_CASCADE = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];

const TOPIC_MODEL_CASCADE = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-4-hydrogen',
];

export function createVideoId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `vid-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

const LESSON_CACHE_PREFIX = 'analogymotion_lesson_v5_';
const TOPIC_CACHE_PREFIX = 'analogymotion_topics_v2_';

const lessonMemoryCache = new Map();
const topicMemoryCache = new Map();
const inFlightPrefetches = new Map();

export function getDepthMeta(depthId) {
  return DEPTH_LEVELS.find((d) => d.id === depthId) || DEPTH_LEVELS[1];
}

/**
 * Converts raw LaTeX expressions into clean Unicode math symbols.
 */
export function cleanMathSymbols(text) {
  if (!text) return '';
  return String(text)
    .replace(/\$/g, '')
    .replace(/\\times/g, '×')
    .replace(/\\cdot/g, '·')
    .replace(/\\div/g, '÷')
    .replace(/\\pm/g, '±')
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\sqrt/g, '√')
    .replace(/\\Delta/g, 'Δ')
    .replace(/\\theta/g, 'θ')
    .replace(/\\alpha/g, 'α')
    .replace(/\\beta/g, 'β')
    .replace(/\\lambda/g, 'λ')
    .replace(/\\mu/g, 'μ')
    .replace(/\\pi/g, 'π')
    .replace(/\\sigma/g, 'σ')
    .replace(/\\omega/g, 'ω')
    .replace(/\\infty/g, '∞')
    .replace(/\\approx/g, '≈')
    .replace(/\\neq/g, '≠')
    .replace(/\\leq/g, '≤')
    .replace(/\\geq/g, '≥')
    .replace(/\\rightarrow|\\to/g, '→')
    .replace(/\\leftarrow/g, '←')
    .replace(/\\Rightarrow/g, '⇒')
    .replace(/\\sum/g, '∑')
    .replace(/\\int/g, '∫')
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, '($1) ÷ ($2)')
    .replace(/\^2\b/g, '²')
    .replace(/\^3\b/g, '³')
    .replace(/\^0\b/g, '⁰')
    .replace(/\^1\b/g, '¹')
    .replace(/\s+/g, ' ')
    .trim();
}

const beatItemSchema = {
  type: Type.OBJECT,
  properties: {
    spokenText: { type: Type.STRING },
    displayCaption: { type: Type.STRING },
    blockTitle: { type: Type.STRING },
    blockDetail: { type: Type.STRING },
  },
  required: ['spokenText', 'displayCaption', 'blockTitle', 'blockDetail'],
};

const sceneItemSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    analogyHook: { type: Type.STRING },
    diagramType: { type: Type.STRING },
    leftLabel: { type: Type.STRING },
    centerLabel: { type: Type.STRING },
    rightLabel: { type: Type.STRING },
    beats: {
      type: Type.ARRAY,
      items: beatItemSchema,
    },
    quizQuestion: { type: Type.STRING, nullable: true },
    quizOptionA: { type: Type.STRING, nullable: true },
    quizOptionB: { type: Type.STRING, nullable: true },
    quizCorrectIndex: { type: Type.INTEGER, nullable: true },
    quizRightReaction: { type: Type.STRING, nullable: true },
    quizWrongReaction: { type: Type.STRING, nullable: true },
  },
  required: [
    'title',
    'analogyHook',
    'diagramType',
    'leftLabel',
    'centerLabel',
    'rightLabel',
    'beats',
  ],
};

const completeLessonSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    concept: { type: Type.STRING },
    analogyTheme: { type: Type.STRING },
    problemOrBugIdentified: { type: Type.STRING },
    coreConceptAndFormula: { type: Type.STRING },
    stepByStepExecution: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    codeSnippet: { type: Type.STRING, nullable: true },
    finalAnswer: { type: Type.STRING },
    scenes: {
      type: Type.ARRAY,
      items: sceneItemSchema,
    },
  },
  required: [
    'title',
    'concept',
    'analogyTheme',
    'problemOrBugIdentified',
    'coreConceptAndFormula',
    'stepByStepExecution',
    'finalAnswer',
    'scenes',
  ],
};

const topicIndexerSchema = {
  type: Type.OBJECT,
  properties: {
    documentTitle: { type: Type.STRING },
    topics: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          topicNumber: { type: Type.INTEGER },
          title: { type: Type.STRING },
          pageRange: { type: Type.STRING },
          shortSummary: { type: Type.STRING },
        },
        required: ['topicNumber', 'title', 'pageRange', 'shortSummary'],
      },
    },
  },
  required: ['documentTitle', 'topics'],
};

const studyBuddyResponseSchema = {
  type: Type.OBJECT,
  properties: {
    transcribedQuestion: {
      type: Type.STRING,
      nullable: true,
    },
    explanation: { type: Type.STRING },
    steps: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    finalAnswer: { type: Type.STRING },
    videoTopicPrompt: { type: Type.STRING },
  },
  required: ['explanation', 'steps', 'finalAnswer', 'videoTopicPrompt'],
};

const quizFlashcardsSchema = {
  type: Type.OBJECT,
  properties: {
    flashcards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING },
          back: { type: Type.STRING },
        },
        required: ['front', 'back'],
      },
    },
    mcqs: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          optionA: { type: Type.STRING },
          optionB: { type: Type.STRING },
          optionC: { type: Type.STRING },
          optionD: { type: Type.STRING },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
        },
        required: [
          'question',
          'optionA',
          'optionB',
          'optionC',
          'optionD',
          'correctIndex',
          'explanation',
        ],
      },
    },
  },
  required: ['flashcards', 'mcqs'],
};

function normalizeBeat(rawBeat, idx, scene) {
  const defaultEffects = ['slide_in', 'flow_packet', 'eureka_burst'];
  const defaultPoses = ['pointing_top', 'pointing_mid', 'eureka'];

  const fallbackTitles = [
    scene.leftNodeLabel || 'Initial Setup',
    scene.movingItemLabel || 'Core Logic',
    scene.rightNodeLabel || 'Final Outcome',
  ];
  const fallbackSpoken = [
    `Chaliye pehle ${scene.leftNodeLabel || 'shuruat'} ko ek relatable example se samajhte hain.`,
    `Ab dekhiye kaise ${scene.movingItemLabel || 'yeh step'} core rule ke hisaab se aage badhta hai.`,
    `Aur is tarah humein ${scene.rightNodeLabel || 'final result'} bilkul clearly mil jaata hai.`,
  ];

  const displayCaption =
    cleanMathSymbols(rawBeat?.displayCaption || rawBeat?.spokenLine || '') ||
    fallbackSpoken[idx];
  const spokenText =
    cleanMathSymbols(rawBeat?.spokenText || '') || displayCaption;

  return {
    beatNumber: idx + 1,
    displayCaption,
    spokenText,
    spokenLine: displayCaption,
    blockTitle: cleanMathSymbols(rawBeat?.blockTitle || '') || fallbackTitles[idx],
    blockDetail:
      cleanMathSymbols(rawBeat?.blockDetail || '') || 'Step mapped clearly → Next stage',
    visualEffect: VISUAL_EFFECTS.includes(rawBeat?.visualEffect)
      ? rawBeat.visualEffect
      : defaultEffects[idx],
    stickmanPose: STICKMAN_POSES.includes(rawBeat?.stickmanPose)
      ? rawBeat.stickmanPose
      : defaultPoses[idx],
  };
}

function normalizeInteraction(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const question = cleanMathSymbols(raw.question || '');
  const options = Array.isArray(raw.options)
    ? raw.options.map((o) => cleanMathSymbols(o || '')).filter(Boolean)
    : [];
  if (!question || options.length < 2) return null;

  const correctIndex = Number(raw.correctIndex) === 0 ? 0 : 1;
  return {
    question,
    spokenQuestion: cleanMathSymbols(raw.spokenQuestion || '') || question,
    options: options.slice(0, 2),
    correctIndex,
    rightReaction:
      cleanMathSymbols(raw.rightReaction || '') ||
      'Bilkul sahi jawab! Aapne concept ko ekdum accurately samajh liya hai.',
    spokenRightReaction: cleanMathSymbols(raw.spokenRightReaction || '') || '',
    wrongReaction:
      cleanMathSymbols(raw.wrongReaction || '') ||
      'Koi baat nahi, achha try tha! Ek baar steps dekhiye — doosra option sahi hai.',
    spokenWrongReaction: cleanMathSymbols(raw.spokenWrongReaction || '') || '',
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isCascadeableError(err) {
  const status = err?.status || err?.code || err?.response?.status;
  const msg = String(err?.message || err || '').toLowerCase();
  if (status === 503 || status === 429 || status === 500 || status === 404) {
    return true;
  }
  return (
    msg.includes('503') ||
    msg.includes('429') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('unavailable') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('busy') ||
    msg.includes('not found') ||
    msg.includes('fetch') ||
    msg.includes('network')
  );
}

function resolveGeminiKey(apiKey) {
  const resolvedKey = (
    apiKey ||
    process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
    ''
  ).trim();
  if (!resolvedKey || resolvedKey === 'your_gemini_api_key_here') {
    return '';
  }
  return resolvedKey;
}

function buildMultimodalContents(promptText, pageImages = [], imagePayload = null) {
  const parts = [{ text: promptText }];

  if (imagePayload?.base64Data && imagePayload?.mimeType) {
    parts.push({
      inlineData: {
        mimeType: imagePayload.mimeType,
        data: imagePayload.base64Data,
      },
    });
  }

  if (Array.isArray(pageImages) && pageImages.length > 0) {
    for (const img of pageImages) {
      if (img?.base64Data && img?.mimeType) {
        parts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.base64Data,
          },
        });
      }
    }
  }

  return parts.length === 1 ? promptText : parts;
}

export async function callWithModelFallback(
  contents,
  schema,
  temperature = 0.5,
  apiKey,
  cascade = LESSON_MODEL_CASCADE
) {
  const resolvedKey = resolveGeminiKey(apiKey);
  if (!resolvedKey) {
    throw new Error(
      'Missing NEXT_PUBLIC_GEMINI_API_KEY in .env.local. Please add a valid Gemini API key and restart the server.'
    );
  }

  const ai = new GoogleGenAI({ apiKey: resolvedKey });
  let lastError = null;

  for (let i = 0; i < cascade.length; i++) {
    const modelName = cascade[i];
    try {
      return await ai.models.generateContent({
        model: modelName,
        contents,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
          temperature,
        },
      });
    } catch (err) {
      lastError = err;
      if (!isCascadeableError(err)) {
        throw err;
      }
      if (i < cascade.length - 1) {
        const jitter = 250 + Math.floor(Math.random() * 150);
        await sleep(jitter);
      }
    }
  }

  throw lastError || new Error('All configured Gemini models failed to respond.');
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

function readLocalJson(key) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeLocalJson(key, value, prefix) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    try {
      const keysToRemove = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(prefix)) keysToRemove.push(k);
      }
      keysToRemove.slice(0, 4).forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors safely
    }
  }
}

export function buildLessonCacheKey({
  inputText = '',
  pageImages = [],
  language = 'Hinglish',
  userPrompt = '',
  depthLevel = 'standard',
  analogyTheme = 'auto',
}) {
  const signature = `${inputText.slice(0, 8000)}|${pageImages.length}|${language}|${userPrompt}|${depthLevel}|${analogyTheme}`;
  return `${LESSON_CACHE_PREFIX}${hashString(signature)}`;
}

export function isLessonCached(opts) {
  const key = buildLessonCacheKey(opts);
  if (lessonMemoryCache.has(key)) return true;
  const disk = readLocalJson(key);
  if (disk && Array.isArray(disk.scenes)) {
    lessonMemoryCache.set(key, disk);
    return true;
  }
  return false;
}

function buildFallbackTopicsFromText(pdfText, outline = [], totalPages = 0) {
  const topics = [];

  if (Array.isArray(outline) && outline.length > 0) {
    const primaryOutline = outline.filter((e) => e.pageNum && e.level <= 1).slice(0, 24);
    const chosen = primaryOutline.length >= 4 ? primaryOutline : outline.filter((e) => e.pageNum).slice(0, 24);

    for (let i = 0; i < chosen.length; i++) {
      const curr = chosen[i];
      const next = chosen[i + 1];
      const startPage = curr.pageNum;
      const endPage =
        next?.pageNum && next.pageNum > startPage
          ? next.pageNum - 1
          : totalPages && i === chosen.length - 1
            ? Math.min(totalPages, startPage + 15)
            : startPage;
      const pageRange =
        endPage > startPage ? `Pages ${startPage}-${endPage}` : `Page ${startPage}`;

      topics.push({
        id: `topic-${topics.length + 1}`,
        topicNumber: topics.length + 1,
        title: cleanMathSymbols(curr.title),
        pageRange,
        shortSummary: `Bookmarked section covering ${cleanMathSymbols(curr.title)} (${pageRange}).`,
      });
    }
  }

  if (topics.length === 0) {
    const pageMatches = [
      ...String(pdfText || '').matchAll(
        /\[Page\s+(\d+)\]\n([\s\S]*?)(?=\[Page\s+\d+\]|$)/g
      ),
    ];

    if (pageMatches.length > 0) {
      for (const m of pageMatches) {
        const pageNum = m[1];
        const body = m[2].trim();
        const lines = body
          .split('\n')
          .map((l) => l.trim())
          .filter((l) => l.length > 4 && l.length < 75);

        const candidates = lines.slice(0, 2);
        if (candidates.length === 0 && body) {
          candidates.push(body.slice(0, 48));
        }

        for (const title of candidates) {
          topics.push({
            id: `topic-${topics.length + 1}`,
            topicNumber: topics.length + 1,
            title: cleanMathSymbols(title),
            pageRange: `Page ${pageNum}`,
            shortSummary: cleanMathSymbols(body.slice(0, 110)) + '...',
          });
          if (topics.length >= 16) break;
        }
        if (topics.length >= 16) break;
      }
    }
  }

  while (topics.length < 10) {
    const idx = topics.length + 1;
    topics.push({
      id: `topic-${idx}`,
      topicNumber: idx,
      title: `Core Concept Module ${idx}`,
      pageRange: `Section ${idx}`,
      shortSummary: `Key principles, definitions, and worked reasoning for module ${idx}.`,
    });
  }

  return {
    documentTitle: 'Course Syllabus',
    topics,
    isFallback: true,
  };
}

export async function extractPdfTopics(
  pdfText,
  { pageImages = [], outline = [], totalPages = 0, apiKey } = {}
) {
  const cleanText = String(pdfText || '').trim();
  if (
    !cleanText &&
    (!pageImages || pageImages.length === 0) &&
    (!outline || outline.length === 0)
  ) {
    return buildFallbackTopicsFromText('', outline, totalPages);
  }

  const outlineSignature = Array.isArray(outline)
    ? outline.slice(0, 25).map((o) => `${o.title}:${o.pageNum}`).join('|')
    : '';
  const cacheKey = `${TOPIC_CACHE_PREFIX}${hashString(
    `${cleanText.slice(0, 12000)}|${outlineSignature}|${totalPages}|${pageImages.length}`
  )}`;

  if (topicMemoryCache.has(cacheKey)) {
    return topicMemoryCache.get(cacheKey);
  }
  const diskCached = readLocalJson(cacheKey);
  if (diskCached && Array.isArray(diskCached.topics) && diskCached.topics.length > 0) {
    topicMemoryCache.set(cacheKey, diskCached);
    return diskCached;
  }

  const outlineBlock =
    Array.isArray(outline) && outline.length > 0
      ? `\nBOOKMARKS / NATIVE OUTLINE (${totalPages || 'multi'} pages total):\n${outline
          .slice(0, 70)
          .map((o) => `- ${o.title}${o.pageNum ? ` (Page ${o.pageNum})` : ''}`)
          .join('\n')}\n`
      : '';

  const promptText = `You are an expert curriculum designer indexing a textbook or study PDF${totalPages ? ` (${totalPages} pages)` : ''} into a complete Course Syllabus & Video Playlist.

INSTRUCTIONS:
- Scan the document outline/bookmarks, Table of Contents, and indexed pages carefully.
- Extract ALL distinct topics, chapters, sub-topics, laws, formulas, theorems, or worked numerical problems found in the PDF.
- If the PDF is multi-chapter or multi-page, identify 10, 15, or up to 24 distinct topics so the student has a complete topic-by-topic playlist.
- For each topic provide:
  - topicNumber: 1, 2, 3...
  - title: crisp 3-8 word topic title
  - pageRange: exact page(s), e.g., "Page 3" or "Pages 140-155"
  - shortSummary: 1 crisp sentence (8-16 words) describing what the topic teaches.
- Use clean Unicode math symbols (×, ÷, ², √, Δ, θ, →) — no raw LaTeX backslashes.
${outlineBlock}
DOCUMENT CONTENT INDEX:
"""
${cleanText.slice(0, 35000)}
"""`;

  try {
    const contents = buildMultimodalContents(promptText, pageImages);
    const response = await callWithModelFallback(
      contents,
      topicIndexerSchema,
      0.3,
      apiKey,
      TOPIC_MODEL_CASCADE
    );

    const parsed = JSON.parse(response.text || '{}');
    const normalizedTopics = (parsed.topics || []).map((t, idx) => ({
      id: `topic-${idx + 1}`,
      topicNumber: idx + 1,
      title: cleanMathSymbols(t.title || `Topic ${idx + 1}`),
      pageRange: cleanMathSymbols(t.pageRange || 'PDF'),
      shortSummary: cleanMathSymbols(
        t.shortSummary || 'Key intuition and worked breakdown.'
      ),
    }));

    if (normalizedTopics.length === 0) {
      throw new Error('No topics extracted');
    }

    const result = {
      documentTitle: cleanMathSymbols(parsed.documentTitle || 'Extracted Syllabus'),
      topics: normalizedTopics,
    };

    topicMemoryCache.set(cacheKey, result);
    writeLocalJson(cacheKey, result, TOPIC_CACHE_PREFIX);
    return result;
  } catch (err) {
    if (Array.isArray(outline) && outline.length > 0) {
      const outlineOnly = buildFallbackTopicsFromText(cleanText, outline, totalPages);
      topicMemoryCache.set(cacheKey, outlineOnly);
      return outlineOnly;
    }
    throw new Error(
      err?.message || 'Failed to index topics from this PDF via Gemini.'
    );
  }
}

function cleanCodeBlock(text) {
  if (!text) return '';
  return String(text).replace(/^\s*\n|\n\s*$/g, '').trimEnd();
}

function normalizeLessonPayload(parsed, languageLabel, depthLevel, expectedSceneCount) {
  const rawScenes = Array.isArray(parsed.scenes) ? parsed.scenes : [];
  const sceneCount = Math.max(rawScenes.length || 0, expectedSceneCount || 1);
  const normalizedScenes = [];

  for (let idx = 0; idx < sceneCount; idx++) {
    const scene = rawScenes[idx] || rawScenes[rawScenes.length - 1] || {};
    const leftLabel = cleanMathSymbols(scene.leftLabel || scene.leftNodeLabel || 'Input');
    const rightLabel = cleanMathSymbols(scene.rightLabel || scene.rightNodeLabel || 'Output');
    const centerLabel = cleanMathSymbols(scene.centerLabel || scene.movingItemLabel || 'Core Step');

    const rawBeatList = Array.isArray(scene.beats)
      ? scene.beats
      : scene.beat1 && scene.beat2 && scene.beat3
        ? [scene.beat1, scene.beat2, scene.beat3]
        : [];

    const beats = [0, 1, 2].map((bIdx) =>
      normalizeBeat(rawBeatList[bIdx], bIdx, {
        leftNodeLabel: leftLabel,
        rightNodeLabel: rightLabel,
        movingItemLabel: centerLabel,
      })
    );

    const flatQuiz =
      scene.quizQuestion && scene.quizOptionA && scene.quizOptionB
        ? normalizeInteraction({
            question: scene.quizQuestion,
            options: [scene.quizOptionA, scene.quizOptionB],
            correctIndex: scene.quizCorrectIndex,
            rightReaction: scene.quizRightReaction,
            wrongReaction: scene.quizWrongReaction,
          })
        : normalizeInteraction(scene.interaction);

    normalizedScenes.push({
      sceneNumber: idx + 1,
      title: cleanMathSymbols(scene.title || scene.caption || `Scene ${idx + 1}`),
      analogyHook: cleanMathSymbols(scene.analogyHook || ''),
      diagramType: cleanMathSymbols(scene.diagramType || 'pipeline'),
      visualType: 'stickman_lecture',
      stickmanEmotion: idx === sceneCount - 1 ? 'eureka' : 'explaining',
      caption: cleanMathSymbols(scene.title || scene.caption || '') || `Scene ${idx + 1} Summary`,
      animationPreset: ANIMATION_PRESETS[idx % ANIMATION_PRESETS.length],
      leftNodeLabel: leftLabel,
      rightNodeLabel: rightLabel,
      movingItemLabel: centerLabel,
      beat1: beats[0],
      beat2: beats[1],
      beat3: beats[2],
      beats,
      narration: beats.map((b) => b.spokenLine).join(' '),
      diagramSteps: beats.map((b) => b.blockTitle),
      interaction:
        sceneCount >= 3 && idx === sceneCount - 1 ? flatQuiz : null,
    });
  }

  const executionSteps = Array.isArray(parsed.stepByStepExecution)
    ? parsed.stepByStepExecution.map((s) => cleanMathSymbols(s)).filter(Boolean)
    : [];
  const problemOrBug = cleanMathSymbols(parsed.problemOrBugIdentified || '');
  const coreFormula = cleanMathSymbols(parsed.coreConceptAndFormula || '');
  const codeSnippet = cleanCodeBlock(parsed.codeSnippet || '');
  const finalAnswer = cleanMathSymbols(parsed.finalAnswer || '');

  return {
    videoId: createVideoId(),
    title: cleanMathSymbols(parsed.title || 'AnalogyMotion Explainer'),
    concept: cleanMathSymbols(parsed.concept || 'Concept Breakdown'),
    analogyTheme:
      cleanMathSymbols(parsed.analogyTheme || '') || 'Everyday Real-World Analogy',
    language: parsed.language || languageLabel,
    depthLevel,
    mode: depthLevel,
    writtenNotesSummary: finalAnswer || coreFormula,
    solverCard: {
      problemOrBugIdentified: problemOrBug,
      coreConceptAndFormula: coreFormula,
      stepByStepExecution: executionSteps,
      codeSnippet,
      finalAnswer,
    },
    writtenNotes: {
      summary: problemOrBug || coreFormula,
      keyConcepts: executionSteps,
      formulas: coreFormula ? [coreFormula] : [],
      workedSolution: finalAnswer,
    },
    scenes: normalizedScenes,
  };
}

function getDepthSceneInstruction(depthLevel, sceneCountOverride = null) {
  if (sceneCountOverride === 3) {
    return `SHORT QUESTION EXPLAINER — Produce EXACTLY 3 scenes in "scenes":
- Scene 1: Everyday witty analogy tailored specifically to the question's core concept (3 beats). Leave quiz fields null.
- Scene 2: Step-by-step code trace, math derivation, or physics substitution for this exact question (3 beats). Leave quiz fields null.
- Scene 3: Exact final answer + takeaway (3 beats) + populate quizQuestion, quizOptionA, quizOptionB, quizCorrectIndex (0 or 1), quizRightReaction, quizWrongReaction.`;
  }
  if (depthLevel === 'beginner') {
    return `DEPTH LEVEL: BEGINNER / INTUITION — Produce EXACTLY 2 scenes in "scenes":
- Scene 1: Ultra-simple, topic-tailored everyday analogy with warm humor (3 beats: Setup, Analogy mapping, Plain-English core idea). Leave quiz fields null.
- Scene 2: Real-life takeaway & simple rule (3 beats: Why it matters, Simple example, Eureka wrap-up). Leave quiz fields null.`;
  }
  if (depthLevel === 'deep') {
    return `DEPTH LEVEL: DEEP DIVE / COMPLETE MASTERY — Produce EXACTLY 6 scenes in "scenes":
- Scene 1: First-principles topic-tailored everyday analogy & core intuition (3 beats).
- Scene 2: Formal definitions, syntax rules, or system architecture (3 beats).
- Scene 3: Complete mathematical derivation or line-by-line code trace (3 beats).
- Scene 4: Worked complex numerical or edge-case execution example (3 beats).
- Scene 5: Boundary conditions, overflow/underflow or common exam traps (3 beats).
- Scene 6: Synthesis (3 beats) + populate quizQuestion, quizOptionA, quizOptionB, quizCorrectIndex (0 or 1), quizRightReaction, quizWrongReaction.`;
  }
  return `DEPTH LEVEL: STANDARD / EXAM READY — Produce EXACTLY 4 scenes in "scenes":
- Scene 1: Topic-tailored everyday analogy (3 beats: Setup, Mapping, Core rule). Leave quiz fields null.
- Scene 2: Given data, equations, or code structure across 3 beats. Leave quiz fields null.
- Scene 3: Step-by-step solving / debugging / execution trace ending with exact answer on beat 3. Leave quiz fields null.
- Scene 4: Practical takeaway + common exam pitfall (3 beats) + populate quizQuestion, quizOptionA, quizOptionB, quizCorrectIndex (0 or 1), quizRightReaction, quizWrongReaction.`;
}

/**
 * Single-call unified generator supporting 3 Depth Levels (2, 4, or 6 scenes) or custom sceneCount,
 * strict grounding to uploaded PDF text + userPrompt, and real API error surfacing.
 */
export async function generateCompleteLesson(
  pdfTextOrOptions,
  userPromptArg = '',
  languageArg = 'Hinglish',
  depthArg = 'standard',
  extraOptions = {}
) {
  const opts =
    pdfTextOrOptions && typeof pdfTextOrOptions === 'object'
      ? pdfTextOrOptions
      : {
          pdfText: pdfTextOrOptions,
          userPrompt: userPromptArg,
          language: languageArg,
          depthLevel:
            typeof depthArg === 'boolean'
              ? depthArg
                ? 'standard'
                : 'beginner'
              : depthArg,
          ...extraOptions,
        };

  const inputText = (
    opts.inputText ||
    opts.pdfText ||
    opts.topicPrompt ||
    ''
  ).trim();
  const pageImages = Array.isArray(opts.pageImages) ? opts.pageImages : [];
  const language = opts.language || 'Hinglish';
  const userPrompt = (opts.userPrompt || opts.customPrompt || '').trim();
  const depthLevel = opts.depthLevel || opts.mode || 'standard';
  const depthMeta = getDepthMeta(depthLevel);
  const targetSceneCount =
    Number.isInteger(opts.sceneCount) && opts.sceneCount > 0
      ? opts.sceneCount
      : depthMeta.sceneCount;
  const analogyTheme = opts.analogyTheme || 'auto';
  const previousAnalogies = Array.isArray(opts.previousAnalogies)
    ? opts.previousAnalogies.filter(Boolean)
    : [];
  const apiKey = opts.apiKey;
  const onStageChange = opts.onStageChange;

  if (!inputText && !userPrompt && pageImages.length === 0) {
    throw new Error(
      'Please upload a PDF or type a topic/question before generating a video.'
    );
  }

  const effectiveInputText = inputText || userPrompt;
  const cacheKey = `${buildLessonCacheKey({
    inputText: effectiveInputText,
    pageImages,
    language,
    userPrompt,
    depthLevel: `${depthMeta.id}_${targetSceneCount}`,
    analogyTheme,
  })}`;

  if (!opts.bypassCache) {
    if (lessonMemoryCache.has(cacheKey)) {
      onStageChange?.('Rendering Stage');
      return {
        ...lessonMemoryCache.get(cacheKey),
        videoId: createVideoId(),
        fromCache: true,
      };
    }

    const diskCached = readLocalJson(cacheKey);
    if (
      diskCached &&
      Array.isArray(diskCached.scenes) &&
      diskCached.scenes.length === targetSceneCount
    ) {
      lessonMemoryCache.set(cacheKey, diskCached);
      onStageChange?.('Rendering Stage');
      return {
        ...diskCached,
        videoId: createVideoId(),
        fromCache: true,
      };
    }
  }

  onStageChange?.('Crafting Analogy');

  const languageMeta = LANGUAGES.find((l) => l.id === language) || LANGUAGES[0];
  const avoidListText =
    previousAnalogies.length > 0
      ? `DO NOT repeat any of these recently used analogies: [${previousAnalogies.join(', ')}]. Pick a completely fresh metaphor!`
      : '';

  const analogyDirective =
    analogyTheme !== 'auto'
      ? `Use the "${analogyTheme}" analogy creatively in Scene 1.`
      : `ANALOGY RULE (CRITICAL):
- Do NOT default to 'chai' or 'tea stall' analogies.
- Pick the SINGLE most intuitive, witty, and humorous real-world analogy tailored specifically to THIS topic's mechanics:
  • Queues / Scheduling / Deadlocks → Airport boarding gates, single-lane toll plazas, or two friends trying to squeeze through a narrow hostel doorway at the exact same time.
  • Caching / Memory Hierarchy → Keeping your most-used exam cheat-sheet on your study desk vs. walking all the way to the college library basement.
  • Networking / Packets / Routing → Wedding invitation cards sent via different couriers, or Bengaluru/Mumbai traffic diversions with Google Maps.
  • Physics Forces / Momentum / Friction → Pushing a heavy trolley at DMart with a jammed wheel, or trying to stop suddenly on a freshly mopped floor.
  • Recursion / Loops / Functions → Russian nesting dolls, or forwarding a WhatsApp 'Good Morning' message down a family group chain.
  • Or invent an equally vivid, topic-specific everyday Indian college/city analogy!
${avoidListText}`;

  const focusDirective = userPrompt
    ? `USER PROMPT / SPECIFIC REQUEST: "${userPrompt}"`
    : 'Explain the primary concept or problem in the provided material clearly.';

  const promptText = `You are AnalogyMotion — an engaging, polite, mildly witty college professor creating a unified lesson (structured problem/code solver + ${targetSceneCount}-scene animated whiteboard video).

STRICT GROUNDING RULE (CRITICAL):
Explain ONLY the concepts/questions from the provided PDF text according to the user's specific prompt. Do NOT output generic placeholder topics.

FORMATTING & STRUCTURE RULES:
- Return exactly ${targetSceneCount} scenes in "scenes".
- Every scene MUST have "title", "analogyHook", "diagramType" (one of: "code_trace", "equation_flow", "stack_queue", "pipeline", "comparison"), "leftLabel", "centerLabel", "rightLabel", and an array "beats" with EXACTLY 3 beats.
- Each beat has:
  • displayCaption: 12-16 words in natural Roman script (Latin alphabet) for clean subtitles.
  • spokenText: ${
    languageMeta.id === 'Kanglish'
      ? 'CRITICAL FOR KANGLISH: Write conversational, everyday Bengaluru Kannada (ಕನ್ನಡ ಲಿಪಿ) mixed smoothly with English technical terms (e.g., "ನೋಡಿ, top equals MAX minus 1 ಆದ್ರೆ Stack Overflow ಆಗುತ್ತೆ."). Avoid stiff textbook Sanskritized Kannada.'
      : 'Natural spoken text matching displayCaption in Roman script.'
  }
  • blockTitle: crisp 2-4 word header.
  • blockDetail: exact code line, formula, or value (e.g., "if (top == MAX - 1) Overflow", "v² = 0² + 2 × 5 × 40").
- STRUCTURED SOLVER FIELDS (top-level):
  • problemOrBugIdentified: clear statement of the problem, equation, or bug (e.g., misplaced braces, top == MAX - 1 Stack Overflow check, or given values).
  • coreConceptAndFormula: key syntax rule, data-structure invariant, or physics/math formula.
  • stepByStepExecution: 3-6 crisp ordered execution/derivation steps.
  • codeSnippet: if C/Java/Python code is involved, provide clean corrected/annotated code with proper indentation and newlines; otherwise null.
  • finalAnswer: exact final output, complexity, or numerical answer.

TARGET MIXED LANGUAGE: ${languageMeta.label} (${languageMeta.subtitle})
TONE: ${languageMeta.hint}
Use clean Unicode math symbols (×, ÷, ², ³, √, Δ, θ, π, →) — NEVER raw LaTeX backslashes.

${getDepthSceneInstruction(depthMeta.id, targetSceneCount)}
${focusDirective}
${analogyDirective}

PROVIDED PDF / SOURCE TEXT:
"""
${effectiveInputText.slice(0, 35000)}
"""`;

  const contents = buildMultimodalContents(promptText, pageImages);
  const response = await callWithModelFallback(
    contents,
    completeLessonSchema,
    0.55,
    apiKey,
    LESSON_MODEL_CASCADE
  );

  const parsed = JSON.parse(response.text || '{}');
  const normalized = normalizeLessonPayload(
    parsed,
    languageMeta.label,
    depthMeta.id,
    targetSceneCount
  );
  onStageChange?.('Rendering Stage');
  lessonMemoryCache.set(cacheKey, normalized);
  writeLocalJson(cacheKey, normalized, LESSON_CACHE_PREFIX);
  return { ...normalized, videoId: createVideoId() };
}

export function prefetchLesson(options) {
  const key = buildLessonCacheKey(options);
  if (isLessonCached(options) || inFlightPrefetches.has(key)) {
    return inFlightPrefetches.get(key) || Promise.resolve();
  }

  const promise = generateCompleteLesson(options)
    .catch(() => null)
    .finally(() => {
      inFlightPrefetches.delete(key);
    });
  inFlightPrefetches.set(key, promise);
  return promise;
}

export async function generateStoryboard(options) {
  return generateCompleteLesson(options);
}

export async function generateExplainerBundle(options) {
  return generateCompleteLesson(options);
}

/**
 * Multimodal Padh AI solver: friendly, sharp, encouraging, and lightly humorous,
 * without overusing 'chai' references.
 */
export async function chatWithStudyBuddy({
  message,
  question,
  imagePayload = null,
  chatHistory = [],
  pdfContext = '',
  language = 'Hinglish',
  depthLevel = 'standard',
  mode,
  apiKey,
}) {
  const cleanQuestion = (message || question || '').trim();
  const hasImage = Boolean(imagePayload?.base64Data && imagePayload?.mimeType);

  if (!cleanQuestion && !hasImage) {
    throw new Error('Please type a question or attach a photo of a problem.');
  }

  const effectiveDepth = mode || depthLevel;
  const languageMeta = LANGUAGES.find((l) => l.id === language) || LANGUAGES[0];
  const recentHistory = chatHistory
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'Student' : 'Padh AI'}: ${m.text}`)
    .join('\n');

  const promptText = `You are Padh AI — a friendly, sharp, encouraging, and lightly humorous AI study companion helping a student understand concepts and solve problems.

LANGUAGE: ${languageMeta.label} (${languageMeta.hint})
DEPTH: ${effectiveDepth === 'deep' ? 'Thorough First-Principles Derivation' : effectiveDepth === 'beginner' ? 'Simple Intuitive Answer' : 'Clear Step-by-Step Solution'}

INSTRUCTIONS:
- Introduce yourself naturally as Padh AI if appropriate, keeping your tone warm, sharp, encouraging, and lightly witty — avoid overusing tea/chai clichés or heavy street slang.
- Use clean Unicode math symbols (×, ÷, ², ³, √, Δ, θ, π, →) — NEVER raw LaTeX backslashes.
- ${hasImage ? 'An image of a math equation, physics problem, circuit diagram, or code snippet is attached. First transcribe the exact problem clearly into "transcribedQuestion", then solve it step-by-step.' : 'Solve the student question clearly step-by-step.'}
- Put 3-5 crisp solving steps in "steps", the exact answer in "finalAnswer", and a self-contained "videoTopicPrompt" summarizing the question + solution for one-click video generation.

${pdfContext ? `UPLOADED PDF CONTEXT (indexed by page):\n"""\n${pdfContext.slice(0, 7000)}\n"""\n` : ''}
${recentHistory ? `RECENT CHAT:\n${recentHistory}\n` : ''}
STUDENT MESSAGE:
"""
${cleanQuestion || 'Please transcribe the question in the attached photo and solve it step-by-step.'}
"""`;

    const contents = buildMultimodalContents(promptText, [], imagePayload);
    const response = await callWithModelFallback(
      contents,
      studyBuddyResponseSchema,
      0.35,
      apiKey,
      LESSON_MODEL_CASCADE
    );

    const parsed = JSON.parse(response.text || '{}');
    return {
      transcribedQuestion: cleanMathSymbols(parsed.transcribedQuestion || ''),
      explanation: cleanMathSymbols(parsed.explanation || ''),
      steps: (parsed.steps || []).map((s) => cleanMathSymbols(s)),
      finalAnswer: cleanMathSymbols(parsed.finalAnswer || ''),
      videoTopicPrompt: cleanMathSymbols(
        parsed.videoTopicPrompt ||
          `Question: ${parsed.transcribedQuestion || cleanQuestion}\nAnswer: ${parsed.finalAnswer || ''}`
      ),
    };
}

export const solveDoubtWithGemini = chatWithStudyBuddy;

/**
 * Generates 3 interactive flip-flashcards and 3 exam MCQs directly from the active PDF topic.
 */
export async function generateTopicQuizAndFlashcards({
  topicTitle = '',
  pdfContext = '',
  pageImages = [],
  conceptSummary = '',
  language = 'Hinglish',
  apiKey,
}) {
  const source = (pdfContext || conceptSummary || topicTitle || '').trim();
  if (!source) {
    throw new Error('Load a PDF topic or generate a lesson first to create Quiz & Flashcards.');
  }

  const languageMeta = LANGUAGES.find((l) => l.id === language) || LANGUAGES[0];
  const promptText = `You are PadhAI Exam Prep generating targeted study material grounded STRICTLY in the provided topic and PDF excerpt.

TOPIC: "${topicTitle || 'Active Study Topic'}"
LANGUAGE: ${languageMeta.label} (${languageMeta.hint})

REQUIREMENTS:
- Generate EXACTLY 3 concise flip-flashcards in "flashcards" (front: crisp recall question/term, back: clear exam-ready answer/formula/syntax).
- Generate EXACTLY 3 exam-level multiple-choice questions in "mcqs" (each with question, optionA, optionB, optionC, optionD, correctIndex from 0 to 3, and a crisp 1-sentence explanation).
- Use clean Unicode math symbols (×, ÷, ², ³, √, Δ, θ, π, →) — no raw LaTeX backslashes.
- Stay strictly grounded in the provided PDF/topic content.

SOURCE CONTENT:
"""
${source.slice(0, 20000)}
"""`;

  const contents = buildMultimodalContents(promptText, pageImages);
  const response = await callWithModelFallback(
    contents,
    quizFlashcardsSchema,
    0.4,
    apiKey,
    LESSON_MODEL_CASCADE
  );

  const parsed = JSON.parse(response.text || '{}');
  const flashcards = (parsed.flashcards || []).slice(0, 3).map((fc) => ({
    front: cleanMathSymbols(fc.front || ''),
    back: cleanMathSymbols(fc.back || ''),
  }));
  const mcqs = (parsed.mcqs || []).slice(0, 3).map((q) => {
    const idx = Number(q.correctIndex);
    return {
      question: cleanMathSymbols(q.question || ''),
      options: [
        cleanMathSymbols(q.optionA || ''),
        cleanMathSymbols(q.optionB || ''),
        cleanMathSymbols(q.optionC || ''),
        cleanMathSymbols(q.optionD || ''),
      ],
      correctIndex: Number.isInteger(idx) && idx >= 0 && idx <= 3 ? idx : 0,
      explanation: cleanMathSymbols(q.explanation || ''),
    };
  });

  if (flashcards.length === 0 && mcqs.length === 0) {
    throw new Error('Could not generate flashcards or quiz questions for this topic.');
  }

  return { flashcards, mcqs };
}

export const SAMPLE_STORYBOARD = {
  videoId: 'sample-kinematics-v2',
  title: 'Kinematics Equation: v² = u² + 2as Explained via Mumbai Local',
  concept: 'Uniformly Accelerated Motion (v² = u² + 2as)',
  analogyTheme: 'Mumbai Local Acceleration',
  language: 'Hinglish',
  depthLevel: 'standard',
  mode: 'standard',
  writtenNotesSummary:
    'Given u = 0 m/s, a = 5 m/s², s = 40 m → v² = 0² + 2 × 5 × 40 = 400 → v = √400 = 20 m/s (72 km/h).',
  solverCard: {
    problemOrBugIdentified:
      'Find final velocity v when a train starts from rest (u = 0 m/s) with constant acceleration a = 5 m/s² over distance s = 40 m without time t given.',
    coreConceptAndFormula: 'Third Equation of Motion: v² = u² + 2 × a × s',
    stepByStepExecution: [
      'Identify knowns: u = 0 m/s, a = 5 m/s², s = 40 m.',
      'Select time-independent formula: v² = u² + 2 × a × s.',
      'Substitute values: v² = 0² + 2 × 5 × 40 = 400.',
      'Take square root: v = √400 = 20 m/s (72 km/h).',
    ],
    codeSnippet: '',
    finalAnswer: 'v = 20 m/s (72 km/h)',
  },
  writtenNotes: {
    summary:
      'Third equation of motion (v² = u² + 2as) links initial speed, acceleration, and distance directly without needing time t.',
    keyConcepts: [
      'Start from rest means initial velocity u = 0 m/s.',
      'Constant acceleration a steadily increases velocity over distance s.',
      'Final speed scales with √s (4× distance gives 2× speed).',
    ],
    formulas: ['v² = u² + 2 × a × s', 'v = √(0² + 2 × 5 × 40) = 20 m/s'],
    workedSolution: 'v = 20 m/s (72 km/h)',
  },
  scenes: [
    {
      sceneNumber: 1,
      visualType: 'two_stickmen_interaction',
      stickmanEmotion: 'confused',
      caption: 'Acceleration over distance builds final speed smoothly',
      animationPreset: 'queue_flow',
      leftNodeLabel: 'Station Start (u)',
      rightNodeLabel: 'Fast Speed (v)',
      movingItemLabel: 'Local Train',
      beats: [
        {
          beatNumber: 1,
          spokenLine:
            'Sochiye ek Mumbai local train Dadar station se bilkul zero speed par chalna shuru karti hai.',
          blockTitle: '1. Analogy Setup',
          blockDetail: 'Train starts from rest: u = 0 m/s',
          visualEffect: 'slide_in',
          stickmanPose: 'pointing_top',
        },
        {
          beatNumber: 2,
          spokenLine:
            'Jitni der motorman lagatar accelerator dabate hain, utni hi tezi se train ki speed badhti hai.',
          blockTitle: '2. Analogy Mapping',
          blockDetail: 'Throttle = a, Track length = s',
          visualEffect: 'flow_packet',
          stickmanPose: 'pointing_mid',
        },
        {
          beatNumber: 3,
          spokenLine:
            'Bina ghadi dekhe sirf distance se final speed nikalne ka smart rule hi v² formula hai.',
          blockTitle: '3. Core Rule',
          blockDetail: 'Time-free link: v² = u² + 2 × a × s',
          visualEffect: 'eureka_burst',
          stickmanPose: 'eureka',
        },
      ],
      narration:
        'Sochiye ek Mumbai local train Dadar station se bilkul zero speed par chalna shuru karti hai. Jitni der motorman lagatar accelerator dabate hain, utni hi tezi se train ki speed badhti hai. Bina ghadi dekhe sirf distance se final speed nikalne ka smart rule hi v² formula hai.',
      diagramSteps: ['1. Analogy Setup', '2. Analogy Mapping', '3. Core Rule'],
      interaction: null,
    },
    {
      sceneNumber: 2,
      visualType: 'stickman_lecture',
      stickmanEmotion: 'explaining',
      caption: 'Listing given values and selecting the time-independent equation',
      animationPreset: 'send_packet',
      leftNodeLabel: 'Given Values',
      rightNodeLabel: 'Target Formula',
      movingItemLabel: 'u, a, s → v',
      beats: [
        {
          beatNumber: 1,
          spokenLine:
            'Chaliye sabse pehle question mein diye gaye numbers ko neat aur clear tareeke se likhte hain.',
          blockTitle: 'Given Start & Accel',
          blockDetail: 'u = 0 m/s, a = 5 m/s²',
          visualEffect: 'slide_in',
          stickmanPose: 'pointing_top',
        },
        {
          beatNumber: 2,
          spokenLine:
            'Train 40 meters track cover karti hai, aur humein uski final velocity v pata karni hai.',
          blockTitle: 'Distance & Unknown',
          blockDetail: 's = 40 m, Find final speed v = ?',
          visualEffect: 'flow_packet',
          stickmanPose: 'pointing_mid',
        },
        {
          beatNumber: 3,
          spokenLine:
            'Kyunki time t nahi diya gaya hai, isliye third equation of motion sabse best choice hai.',
          blockTitle: 'Motion Equation',
          blockDetail: 'v² = u² + 2 × a × s',
          visualEffect: 'glow_pulse',
          stickmanPose: 'pointing_mid',
        },
      ],
      narration:
        'Chaliye sabse pehle question mein diye gaye numbers ko neat aur clear tareeke se likhte hain. Train 40 meters track cover karti hai, aur humein uski final velocity v pata karni hai. Kyunki time t nahi diya gaya hai, isliye third equation of motion sabse best choice hai.',
      diagramSteps: ['Given Start & Accel', 'Distance & Unknown', 'Motion Equation'],
      interaction: null,
    },
    {
      sceneNumber: 3,
      visualType: 'diagram_sketch',
      stickmanEmotion: 'explaining',
      caption: 'Substituting values step-by-step yields v = 20 m/s',
      animationPreset: 'transform_cycle',
      leftNodeLabel: 'Substitution',
      rightNodeLabel: 'Exact Answer',
      movingItemLabel: 'v = 20 m/s',
      beats: [
        {
          beatNumber: 1,
          spokenLine:
            'Step one mein formula ke andar u = 0, a = 5 aur s = 40 substitute karte hain.',
          blockTitle: 'Step 1: Substitute',
          blockDetail: 'v² = 0² + 2 × 5 × 40',
          visualEffect: 'slide_in',
          stickmanPose: 'pointing_top',
        },
        {
          beatNumber: 2,
          spokenLine:
            'Multiply karne par 2 × 5 × 40 banta hai 400, yaani v² ki value 400 aati hai.',
          blockTitle: 'Step 2: Simplify',
          blockDetail: 'v² = 0 + 10 × 40 = 400',
          visualEffect: 'flow_packet',
          stickmanPose: 'pointing_mid',
        },
        {
          beatNumber: 3,
          spokenLine:
            'Ab dono taraf square root lene par exact final speed milti hai v = 20 m/s!',
          blockTitle: 'Final Exact Answer',
          blockDetail: 'v = √400 = 20 m/s (72 km/h)',
          visualEffect: 'eureka_burst',
          stickmanPose: 'eureka',
        },
      ],
      narration:
        'Step one mein formula ke andar u = 0, a = 5 aur s = 40 substitute karte hain. Multiply karne par 2 × 5 × 40 banta hai 400, yaani v² ki value 400 aati hai. Ab dono taraf square root lene par exact final speed milti hai v = 20 m/s!',
      diagramSteps: ['Step 1: Substitute', 'Step 2: Simplify', 'Final Exact Answer'],
      interaction: null,
    },
    {
      sceneNumber: 4,
      visualType: 'stickman_lecture',
      stickmanEmotion: 'eureka',
      caption: 'Double the distance at constant acceleration increases speed by √2',
      animationPreset: 'handshake_ping',
      leftNodeLabel: 'Physics Insight',
      rightNodeLabel: 'Real World',
      movingItemLabel: 'v ∝ √s',
      beats: [
        {
          beatNumber: 1,
          spokenLine:
            'Real life mein yehi formula car braking distance aur metro safety design mein use hota hai.',
          blockTitle: 'Practical Takeaway',
          blockDetail: 'Used in braking & runway safety',
          visualEffect: 'slide_in',
          stickmanPose: 'pointing_top',
        },
        {
          beatNumber: 2,
          spokenLine:
            'Ek zaroori point yaad rakhiye: v aur s linear nahi balki v² ke proportional hote hain.',
          blockTitle: 'Key Pitfall Check',
          blockDetail: '2× speed needs 4× stopping distance',
          visualEffect: 'glow_pulse',
          stickmanPose: 'thinking',
        },
        {
          beatNumber: 3,
          spokenLine:
            'Isiliye double speed par rukne ke liye chaar guna zyada braking distance chahiye hota hai!',
          blockTitle: 'Mastery Unlocked',
          blockDetail: 'v² ∝ s (when u = 0, constant a)',
          visualEffect: 'eureka_burst',
          stickmanPose: 'eureka',
        },
      ],
      narration:
        'Real life mein yehi formula car braking distance aur metro safety design mein use hota hai. Ek zaroori point yaad rakhiye: v aur s linear nahi balki v² ke proportional hote hain. Isiliye double speed par rukne ke liye chaar guna zyada braking distance chahiye hota hai!',
      diagramSteps: ['Practical Takeaway', 'Key Pitfall Check', 'Mastery Unlocked'],
      interaction: {
        question:
          'Quick Check-In: Agar a = 5 m/s² par train 40 m ki jagah 160 m chale (4× distance), toh final speed kitni hogi?',
        options: [
          'Double hokar 40 m/s ho jayegi (kyunki √4 = 2)',
          'Four times hokar 80 m/s ho jayegi',
        ],
        correctIndex: 0,
        rightReaction:
          'Bilkul sahi jawab! Kyunki v = √(2 × a × s), 4× distance par speed √4 = 2× yaani 40 m/s hoti hai.',
        wrongReaction:
          'Achha try tha! Yaad rakhiye v² = 2 × a × s hai, isliye 4× distance par speed √4 = 2× yaani 40 m/s hoti hai.',
      },
    },
  ],
};
