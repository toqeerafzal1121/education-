import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  getGeminiClient,
  generateStructuredJson,
  filePayloadToInlinePart,
  getLanguageRule,
} from "@/lib/gemini";

const ROMANIZED_MIX_LANGUAGES = new Set([
  "Hinglish",
  "Tanglish",
  "Kanglish",
  "Tenglish",
  "Manglish",
  "Benglish",
]);

const videoResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: {
      type: Type.STRING,
      description: "Short, clear topic name for the explainer video.",
    },
    scenes: {
      type: Type.ARRAY,
      minItems: 5,
      maxItems: 5,
      description: "Exactly 5 sequential animated scenes explaining the topic.",
      items: {
        type: Type.OBJECT,
        properties: {
          step: {
            type: Type.INTEGER,
            description: "Scene step number from 1 to 5.",
          },
          heading: {
            type: Type.STRING,
            description: "Short scene title (3-6 words).",
          },
          visual_emoji: {
            type: Type.STRING,
            description: "2 to 3 expressive emojis illustrating the scene.",
          },
          analogy_text: {
            type: Type.STRING,
            description:
              "Relatable everyday Indian analogy in the requested language (e.g., chai tapri, local trains, cricket, UPI, traffic).",
          },
          concept_text: {
            type: Type.STRING,
            description:
              "Crisp 1-sentence formal English technical takeaway for exams.",
          },
          voiceover: {
            type: Type.STRING,
            description:
              "Natural, conversational 2-sentence narration in the requested language written like a friendly senior explaining the concept.",
          },
        },
        required: [
          "step",
          "heading",
          "visual_emoji",
          "analogy_text",
          "concept_text",
          "voiceover",
        ],
      },
    },
  },
  required: ["title", "scenes"],
};

function buildPrompt(language, level, textInput, mistakesContext) {
  const englishRule = getLanguageRule(language);
  const languageGuidance = englishRule
    ? `${englishRule} The voiceover, analogy_text, and concept_text must all be plain English.`
    : ROMANIZED_MIX_LANGUAGES.has(language)
    ? `Write analogy_text and voiceover in natural ${language} (conversational native words written in the Roman/Latin alphabet mixed smoothly with English technical terms).`
    : `Write analogy_text and voiceover in natural, conversational ${language} (using its native script where appropriate, keeping key exam technical terms clear).`;

  const levelGuidance =
    level === "Simple"
      ? "Depth: Simple — assume zero prior background, use super-clear intuition and avoid jargon."
      : level === "Exam-focused"
      ? "Depth: Exam-focused — include crisp definitions, key terms, edge cases, and common exam traps."
      : "Depth: Normal — balance intuitive analogy with clear technical accuracy.";

  return [
    "You are a friendly college senior helping students master difficult textbook concepts for exams.",
    "Explain the core topic clearly by breaking it into exactly 5 sequential animated scenes.",
    languageGuidance,
    levelGuidance,
    "Requirements for each scene:",
    "- step: integer 1 to 5.",
    "- heading: short, memorable scene title.",
    "- visual_emoji: 2-3 expressive emojis illustrating the scene.",
    `- analogy_text: relatable everyday Indian or cultural analogy in ${language} (such as chai tapri, local trains, cricket, UPI, or traffic).`,
    "- concept_text: crisp 1-sentence formal English technical takeaway suitable for college exams.",
    `- voiceover: natural, conversational 2-sentence narration in ${language} written like a friendly senior explaining the concept.`,
    mistakesContext
      ? `\nAddress these specific student mistakes from their graded answer sheet:\n${mistakesContext}`
      : "",
    textInput ? `\nTopic / Textbook Content:\n${textInput}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function POST(request) {
  try {
    const ai = getGeminiClient();
    const body = await request.json();
    const {
      pdfBase64,
      textInput = "",
      language = "Hinglish",
      level = "Normal",
      mistakesContext = "",
    } = body || {};

    const trimmedText = typeof textInput === "string" ? textInput.trim() : "";

    if (!pdfBase64 && !trimmedText) {
      return NextResponse.json(
        { error: "Please upload a PDF or paste a topic/textbook paragraph." },
        { status: 400 }
      );
    }

    const selectedLanguage =
      typeof language === "string" && language.trim()
        ? language.trim().slice(0, 60)
        : "Hinglish";

    const parts = [];

    if (pdfBase64 && typeof pdfBase64 === "string") {
      const inlinePart = filePayloadToInlinePart({
        data: pdfBase64,
        mimeType: "application/pdf",
      });
      if (inlinePart) parts.push(inlinePart);
    }

    const selectedLevel = ["Simple", "Normal", "Exam-focused"].includes(level)
      ? level
      : "Normal";

    parts.push({
      text: buildPrompt(
        selectedLanguage,
        selectedLevel,
        trimmedText,
        mistakesContext
      ),
    });

    const parsed = await generateStructuredJson(ai, {
      parts,
      responseSchema: videoResponseSchema,
      temperature: 0.7,
    });

    const normalizedScenes = Array.isArray(parsed.scenes)
      ? parsed.scenes.slice(0, 5).map((scene, idx) => ({
          step: scene.step ?? idx + 1,
          heading: scene.heading ?? `Scene ${idx + 1}`,
          visual_emoji: scene.visual_emoji ?? "💡✨",
          analogy_text: scene.analogy_text ?? "",
          concept_text: scene.concept_text ?? "",
          voiceover: scene.voiceover ?? "",
        }))
      : [];

    return NextResponse.json({
      title: parsed.title || "Concept Explainer",
      language: selectedLanguage,
      scenes: normalizedScenes,
    });
  } catch (error) {
    console.error("Error in /api/video:", error);
    return NextResponse.json(
      {
        error:
          error?.message ||
          "Failed to generate explainer video. Check server logs for details.",
      },
      { status: error?.statusCode || 500 }
    );
  }
}
