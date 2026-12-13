import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  generateStructuredJson,
  getGeminiClient,
  getLanguageRule,
} from "@/lib/gemini";

const recommendSchema = {
  type: Type.OBJECT,
  properties: {
    examSummary: { type: Type.STRING },
    papers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          year: { type: Type.STRING },
          session: { type: Type.STRING },
          difficulty: { type: Type.STRING },
          whyRecommended: { type: Type.STRING },
          highWeightageTopics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "id",
          "title",
          "year",
          "session",
          "difficulty",
          "whyRecommended",
          "highWeightageTopics",
        ],
      },
    },
  },
  required: ["examSummary", "papers"],
};

const paperViewSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING },
    duration: { type: Type.STRING },
    maxMarks: { type: Type.STRING },
    instructions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          qNo: { type: Type.INTEGER },
          section: { type: Type.STRING },
          topic: { type: Type.STRING },
          marks: { type: Type.INTEGER },
          questionText: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          correctAnswer: { type: Type.STRING },
          solution: { type: Type.STRING },
        },
        required: [
          "qNo",
          "section",
          "topic",
          "marks",
          "questionText",
          "options",
          "correctAnswer",
          "solution",
        ],
      },
    },
  },
  required: [
    "title",
    "subtitle",
    "duration",
    "maxMarks",
    "instructions",
    "questions",
  ],
};

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      mode = "recommend",
      exam = {},
      paper = {},
      language = "English",
    } = body || {};

    if (!exam?.name && !exam?.short_name) {
      return NextResponse.json(
        { error: "Missing exam details." },
        { status: 400 }
      );
    }

    const ai = getGeminiClient();
    const langRule = getLanguageRule(language);
    const syllabusList = Array.isArray(exam.syllabus)
      ? exam.syllabus.join("; ")
      : "";

    if (mode === "view") {
      const prompt = `You are an expert Indian exam paper curator and question-setter (current year: 2026).
Generate a realistic, clean viewable question paper preview for:
- Exam: ${exam.name} (${exam.short_name})
- Conducting Body: ${exam.conducting_body || "Official Board"}
- Pattern & Marking: ${exam.pattern || "Standard exam pattern"}
- Duration: ${exam.duration || "3 Hours"}
- Syllabus: ${syllabusList}
- Selected Paper: ${paper.title || `${exam.short_name} 2026 Paper`} (${paper.year || "2026"}, ${paper.session || "Latest Session"})

Rules:
1. Create exactly 8 high-yield, authentic exam-level questions matching the real difficulty and topics of ${paper.title || exam.short_name}, especially covering: ${(paper.highWeightageTopics || []).join(", ") || syllabusList}.
2. For objective/MCQ exams (like JEE, NEET, GPAT, GATE, CAT, SSC, Banking, CLAT, CUET, NDA), provide 4 clear options ["A) ...", "B) ...", "C) ...", "D) ..."]. For purely descriptive/subjective papers (like UPSC Mains or University long-answer papers), pass an empty options array [] and provide clear descriptive model points in solution.
3. Give the exact correctAnswer and a crisp, step-by-step solution for each question.
4. Keep formatting clean with Unicode math symbols where helpful.
${langRule}`;

      const data = await generateStructuredJson(ai, {
        parts: [{ text: prompt }],
        responseSchema: paperViewSchema,
        temperature: 0.35,
      });

      return NextResponse.json({ paperView: data });
    }

    const prompt = `You are an AI Exam Strategy Advisor for Indian competitive and university exams (current year: 2026).
The student just selected this exam:
- Exam: ${exam.name} (${exam.short_name})
- Category: ${exam.category || ""}
- Conducting Body: ${exam.conducting_body || ""}
- Pattern: ${exam.pattern || ""}
- Duration: ${exam.duration || ""}
- Exam Window: ${exam.examWindow || ""}
- Syllabus: ${syllabusList}

Task:
Recommend the LATEST 3 most important recent question papers / sessions (from 2026, 2025, and/or 2024 as applicable to this exam's actual recent schedule) that the student should solve first.
Rules:
1. Return exactly 3 papers in "papers", ordered newest first (e.g. 2026 -> 2025 -> 2024 or latest shifts).
2. Each paper must have a specific realistic title (e.g. "${exam.short_name} 2026 Official / Memory-Based Paper" or actual recent session/shift naming for this exam), year, session, difficulty ("Moderate", "Moderate-Hard", or "Scoring"), a sharp 1-sentence "whyRecommended", and 2–3 "highWeightageTopics" from the exam's real syllabus.
3. Give a brief 1-sentence "examSummary" on latest paper trends for ${exam.short_name}.
${langRule}`;

    const data = await generateStructuredJson(ai, {
      parts: [{ text: prompt }],
      responseSchema: recommendSchema,
      temperature: 0.35,
    });

    return NextResponse.json({
      examSummary: data?.examSummary || "",
      papers: Array.isArray(data?.papers) ? data.papers.slice(0, 3) : [],
    });
  } catch (err) {
    const status = err?.statusCode || err?.status || 500;
    return NextResponse.json(
      {
        error:
          err?.message ||
          "Could not load AI recommended exam papers right now.",
      },
      { status }
    );
  }
}
