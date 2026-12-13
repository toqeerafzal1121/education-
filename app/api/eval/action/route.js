import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  getGeminiClient,
  generatePlainText,
  generateStructuredJson,
  filePayloadToInlinePart,
  getLanguageRule,
} from "@/lib/gemini";
import {
  EVAL_MODEL_CANDIDATES,
  EVAL_SYSTEM_INSTRUCTIONS,
  evalResponseSchema,
  normalizeEvaluatedQuestion,
} from "@/lib/evalShared";

export const maxDuration = 60;

const TUTOR_SYSTEM = `You are a patient, honest tutor helping a student understand one graded exam question.
You are given the evaluation of that question as JSON. Answer the student's follow-up in simple language.
If the student disputes the marks, reconsider honestly: admit it if the evaluation looks wrong,
but do not give in just to please them. If you cannot decide without re-reading the answer sheet,
tell them to press 'Re-evaluate Question'. Keep replies short and concrete.`;

const IDEAL_SYSTEM = `You are an examiner writing a model answer. Given a question and its evaluation,
write the ideal FULL-MARK answer a student could reproduce in an exam. Match the length to the marks
(about one key point per mark) with clean formatted math equations or code. Then add a line 'Marking points:' listing the points that earn marks.`;

const drillSchema = {
  type: Type.OBJECT,
  properties: {
    topic: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          questionText: { type: Type.STRING },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          correctIndex: { type: Type.INTEGER },
          explanation: { type: Type.STRING },
        },
        required: ["questionText", "options", "correctIndex", "explanation"],
      },
    },
  },
  required: ["topic", "questions"],
};

export async function POST(request) {
  try {
    const ai = getGeminiClient();
    const body = await request.json();
    const {
      action,
      question,
      subject = "",
      chatHistory = [],
      files = {},
      language = "English",
    } = body || {};
    const langRule = getLanguageRule(language);

    if (!question) {
      return NextResponse.json(
        { error: "Missing question context." },
        { status: 400 }
      );
    }

    if (action === "ideal") {
      const reply = await generatePlainText(ai, {
        parts: [
          { text: langRule ? `${IDEAL_SYSTEM}\n${langRule}` : IDEAL_SYSTEM },
          { text: `Question Evaluation JSON:\n${JSON.stringify(question)}` },
        ],
        modelCandidates: EVAL_MODEL_CANDIDATES,
        temperature: 0.4,
      });
      return NextResponse.json({ answer: reply });
    }

    if (action === "tutor") {
      const transcript = (chatHistory || [])
        .map((m) => `${m.role === "user" ? "Student" : "Tutor"}: ${m.content}`)
        .join("\n");

      const reply = await generatePlainText(ai, {
        parts: [
          { text: langRule ? `${TUTOR_SYSTEM}\n${langRule}` : TUTOR_SYSTEM },
          { text: `Question Evaluation JSON:\n${JSON.stringify(question)}` },
          { text: `Conversation so far:\n${transcript}` },
        ],
        modelCandidates: EVAL_MODEL_CANDIDATES,
        temperature: 0.4,
      });
      return NextResponse.json({ reply });
    }

    if (action === "drill") {
      const weakTag =
        question.weakConceptTag || question.topic || "Weak Concept";
      const pinpoint =
        question.errorPinpoint ||
        (question.mistakes || []).join("; ") ||
        question.explanation ||
        "";
      const qSummary =
        question.questionSummary || question.question_text || "";

      const prompt = `You are a supportive Indian exam coach.
Create exactly 3 targeted practice MCQs on this weak concept so the student overcomes their exact mistake:
- Subject: ${subject || "Exam Prep"}
- Weak Concept Tag: ${weakTag}
- Exact Mistake / Pinpoint: ${pinpoint}
- Original Question Context: ${qSummary}

Rules:
1. Return exactly 3 progressive MCQs (from foundational to exam-level).
2. Each question must have 4 options and a 0-based "correctIndex" (0, 1, 2, or 3).
3. Each "explanation" should clearly connect back to avoiding the exact error ("${pinpoint}").
${langRule}`;

      const parsed = await generateStructuredJson(ai, {
        parts: [{ text: prompt }],
        responseSchema: drillSchema,
        modelCandidates: EVAL_MODEL_CANDIDATES,
        temperature: 0.35,
      });

      return NextResponse.json({
        topic: parsed?.topic || weakTag,
        questions: Array.isArray(parsed?.questions)
          ? parsed.questions.slice(0, 3)
          : [],
      });
    }

    if (action === "reevaluate") {
      const { questionPaper, markingScheme, answerSheets = [] } = files || {};
      if (!answerSheets.length) {
        return NextResponse.json(
          {
            error:
              "Original uploaded answer sheets are needed to re-evaluate from scratch.",
          },
          { status: 400 }
        );
      }

      const parts = [
        {
          text: langRule
            ? `${EVAL_SYSTEM_INSTRUCTIONS}\n${langRule}`
            : EVAL_SYSTEM_INSTRUCTIONS,
        },
      ];
      if (questionPaper) {
        const qpPart = filePayloadToInlinePart(questionPaper);
        if (qpPart) {
          parts.push({ text: "OPTIONAL QUESTION PAPER:" }, qpPart);
        }
      }
      if (markingScheme) {
        const schemePart = filePayloadToInlinePart(markingScheme);
        if (schemePart) {
          parts.push({ text: "OPTIONAL MODEL ANSWERS / MARKING SCHEME:" }, schemePart);
        }
      }
      parts.push({ text: "STUDENT ANSWER SHEET:" });
      for (const sheet of answerSheets) {
        const sheetPart = filePayloadToInlinePart(sheet);
        if (sheetPart) parts.push(sheetPart);
      }
      parts.push({
        text: `Grade ONLY question ${question.questionNumber || question.q_no} (${
          question.weakConceptTag || question.topic
        }). Re-examine the handwriting, equations, diagrams, or code carefully and return the exact JSON schema with one item in 'questions'.`,
      });

      const parsed = await generateStructuredJson(ai, {
        parts,
        responseSchema: evalResponseSchema,
        modelCandidates: EVAL_MODEL_CANDIDATES,
        temperature: 0.2,
      });

      const rawQuestion = parsed?.questions?.[0];
      if (!rawQuestion) {
        throw new Error("Re-evaluation returned no question entry.");
      }

      return NextResponse.json({
        question: normalizeEvaluatedQuestion(rawQuestion),
      });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (error) {
    console.error("Error in /api/eval/action:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process action." },
      { status: error?.statusCode || 500 }
    );
  }
}
