import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  getGeminiClient,
  generateStructuredJson,
  getLanguageRule,
} from "@/lib/gemini";

const lessonSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    simple_explanation: { type: Type.STRING },
    key_points: { type: Type.ARRAY, items: { type: Type.STRING } },
    definitions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          definition: { type: Type.STRING },
        },
        required: ["term", "definition"],
      },
    },
    formulas: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          formula: { type: Type.STRING },
        },
        required: ["name", "formula"],
      },
    },
    worked_example: {
      type: Type.OBJECT,
      properties: {
        problem: { type: Type.STRING },
        steps: { type: Type.ARRAY, items: { type: Type.STRING } },
        answer: { type: Type.STRING },
      },
      required: ["problem", "steps", "answer"],
    },
    common_mistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
    exam_tips: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    "title",
    "simple_explanation",
    "key_points",
    "definitions",
    "formulas",
    "worked_example",
    "common_mistakes",
    "exam_tips",
  ],
};

const flashcardsSchema = {
  type: Type.OBJECT,
  properties: {
    cards: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          front: { type: Type.STRING },
          back: { type: Type.STRING },
        },
        required: ["front", "back"],
      },
    },
  },
  required: ["cards"],
};

const practiceSchema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          type: { type: Type.STRING, enum: ["mcq", "short"] },
          question: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          answer_index: { type: Type.INTEGER },
          model_answer: { type: Type.STRING },
          marks: { type: Type.INTEGER },
        },
        required: [
          "type",
          "question",
          "options",
          "answer_index",
          "model_answer",
          "marks",
        ],
      },
    },
  },
  required: ["questions"],
};

const checkSchema = {
  type: Type.OBJECT,
  properties: {
    score: { type: Type.NUMBER },
    feedback: { type: Type.STRING },
    missing: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["score", "feedback", "missing"],
};

const planSchema = {
  type: Type.OBJECT,
  properties: {
    days: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          day: { type: Type.INTEGER },
          focus: { type: Type.STRING },
          tasks: { type: Type.ARRAY, items: { type: Type.STRING } },
          minutes: { type: Type.INTEGER },
        },
        required: ["day", "focus", "tasks", "minutes"],
      },
    },
  },
  required: ["days"],
};

export async function POST(request) {
  try {
    const ai = getGeminiClient();
    const body = await request.json();
    const { type, language = "English" } = body || {};
    const langRule = getLanguageRule(language);

    if (type === "lesson") {
      const { subject = "", topic = "", mistakes = "" } = body;
      const prompt = `You are an excellent teacher. Teach ONE topic to a student who just lost marks on it.
Use simple language, short sentences, and concrete examples. Address the student's specific mistakes.
${langRule}
Leave 'formulas' empty if the topic has none.
Subject: ${subject}
Topic: ${topic}
Student's mistakes on this topic: ${mistakes || "no specific mistakes recorded"}`;

      const data = await generateStructuredJson(ai, {
        parts: [{ text: prompt }],
        responseSchema: lessonSchema,
        temperature: 0.5,
      });
      return NextResponse.json(data);
    }

    if (type === "flashcards") {
      const { topic = "", mistakes = "" } = body;
      const prompt = `Create 8 exam-focused flashcards for the topic. Fronts are short questions or terms,
backs are concise answers (max 2 sentences). Cover the student's mistakes first.
Topic: ${topic}
Student's mistakes: ${mistakes || "none recorded"}`;

      const data = await generateStructuredJson(ai, {
        parts: [{ text: prompt }],
        responseSchema: flashcardsSchema,
        temperature: 0.5,
      });
      return NextResponse.json(data);
    }

    if (type === "practice") {
      const { subject = "", topic = "", mistakes = "" } = body;
      const prompt = `Create exactly 5 practice questions on the topic for exam preparation:
3 multiple-choice (type "mcq", 4 options) and 2 short-answer (type "short").
Target the student's mistakes. Increase difficulty gradually.
For short questions use an empty options list and answer_index 0. 'model_answer' must be a clear explanation (for mcq) or the ideal answer (for short).
Subject: ${subject}
Topic: ${topic}
Student's mistakes: ${mistakes || "none recorded"}`;

      const data = await generateStructuredJson(ai, {
        parts: [{ text: prompt }],
        responseSchema: practiceSchema,
        temperature: 0.5,
      });
      return NextResponse.json(data);
    }

    if (type === "check") {
      const { question = "", modelAnswer = "", maxMarks = 2, studentAnswer = "" } =
        body;
      const prompt = `You grade one short answer from a student. Compare it with the model answer.
Be fair: accept correct answers phrased differently. Give partial credit.
Return score between 0 and 1.
Question: ${question}
Model answer: ${modelAnswer}
Max marks: ${maxMarks}
Student answer: ${studentAnswer}`;

      const data = await generateStructuredJson(ai, {
        parts: [{ text: prompt }],
        responseSchema: checkSchema,
        temperature: 0.2,
      });
      return NextResponse.json(data);
    }

    if (type === "plan") {
      const { days = 7, hours = 2, weakTopics = [] } = body;
      const info =
        Array.isArray(weakTopics) && weakTopics.length > 0
          ? weakTopics
              .map((t) => `- ${t.topic}: lost ${t.lost} marks`)
              .join("\n")
          : "No weak topics. Plan a balanced general revision.";

      const prompt = `You are a study coach. Build a realistic day-by-day study plan using the given number of days and hours per day.
Put the topics with the most lost marks first, mix learning with practice, and leave the last day for a full revision.
Days: ${days}
Hours per day: ${hours}
Topics:
${info}`;

      const data = await generateStructuredJson(ai, {
        parts: [{ text: prompt }],
        responseSchema: planSchema,
        temperature: 0.5,
      });
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: "Invalid learn request type." }, { status: 400 });
  } catch (error) {
    console.error("Error in /api/learn:", error);
    return NextResponse.json(
      { error: error?.message || "Learning hub generation failed." },
      { status: error?.statusCode || 500 }
    );
  }
}
