import { NextResponse } from "next/server";
import {
  getGeminiClient,
  generateStructuredJson,
  filePayloadToInlinePart,
  getLanguageRule,
} from "@/lib/gemini";
import { gradeQuestionsDeterministically } from "@/lib/grading";
import {
  EVAL_MODEL_CANDIDATES,
  EVAL_SYSTEM_INSTRUCTIONS,
  SOLVE_PAPER_SYSTEM_INSTRUCTIONS,
  evalResponseSchema,
  normalizeEvaluatedQuestion,
} from "@/lib/evalShared";

export const maxDuration = 60;

export {
  EVAL_MODEL_CANDIDATES,
  EVAL_SYSTEM_INSTRUCTIONS,
  evalResponseSchema,
  normalizeEvaluatedQuestion,
};

function appendDocParts(parts, doc, label) {
  if (!doc) return;
  if (Array.isArray(doc.extraPages) && doc.extraPages.length > 0) {
    parts.push({ text: `${label} (${doc.extraPages.length} pages):` });
    for (const p of doc.extraPages) {
      const inline = filePayloadToInlinePart(p);
      if (inline) parts.push(inline);
    }
    return;
  }
  const inline = filePayloadToInlinePart(doc);
  if (inline) {
    parts.push({ text: `${label}:` });
    parts.push(inline);
  }
}

export async function POST(request) {
  try {
    const ai = getGeminiClient();
    const body = await request.json();
    const {
      questionPaper = null,
      markingScheme = null,
      answerSheets = [],
      answerKey = null,
      examId = "neet-ug",
      language = "English",
    } = body || {};

    const hasSheets = Array.isArray(answerSheets) && answerSheets.length > 0;
    const isPaperOnly = Boolean(questionPaper && !hasSheets);

    if (!hasSheets && !questionPaper) {
      return NextResponse.json(
        {
          error:
            "Please upload either Answer Sheet Pages (to grade) or a Question Paper (to generate model solutions & rubric).",
        },
        { status: 400 }
      );
    }

    const langRule = getLanguageRule(language);
    const baseSystem = isPaperOnly
      ? SOLVE_PAPER_SYSTEM_INSTRUCTIONS
      : EVAL_SYSTEM_INSTRUCTIONS;

    const parts = [
      {
        text: langRule ? `${baseSystem}\n${langRule}` : baseSystem,
      },
    ];

    appendDocParts(
      parts,
      questionPaper,
      isPaperOnly ? "QUESTION PAPER TO SOLVE" : "OPTIONAL QUESTION PAPER"
    );

    appendDocParts(
      parts,
      markingScheme,
      "OPTIONAL MODEL ANSWERS / MARKING SCHEME"
    );

    if (answerKey && Object.keys(answerKey).length > 0) {
      parts.push({
        text: `OFFICIAL ANSWER KEY MAP:\n${JSON.stringify(answerKey)}`,
      });
    }

    if (hasSheets) {
      parts.push({ text: "STUDENT ANSWER SHEET (pages in order):" });
      for (const sheet of answerSheets) {
        if (Array.isArray(sheet?.extraPages) && sheet.extraPages.length > 0) {
          for (const p of sheet.extraPages) {
            const sheetPart = filePayloadToInlinePart(p);
            if (sheetPart) parts.push(sheetPart);
          }
        } else {
          const sheetPart = filePayloadToInlinePart(sheet);
          if (sheetPart) parts.push(sheetPart);
        }
      }
    }

    const parsed = await generateStructuredJson(ai, {
      parts,
      responseSchema: evalResponseSchema,
      modelCandidates: EVAL_MODEL_CANDIDATES,
      temperature: 0.2,
      tries: 3,
    });

    const normalizedQuestions = (parsed.questions || []).map((q) =>
      normalizeEvaluatedQuestion(q, { isPaperOnly })
    );

    if (isPaperOnly) {
      const maxTotalScore = normalizedQuestions.reduce(
        (sum, q) => sum + Number(q.max_marks || 0),
        0
      );
      return NextResponse.json({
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
      });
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

    const totalScore = deterministic.total_awarded;
    const maxTotalScore = deterministic.total_available;
    const gradeSummary =
      parsed.gradeSummary ||
      `${totalScore}/${maxTotalScore} (${deterministic.percentage}%)`;

    return NextResponse.json({
      mode: "grade",
      subject: parsed.subject || "Exam Evaluation",
      totalScore,
      maxTotalScore,
      gradeSummary,
      overallFeedback: parsed.overallFeedback || "",
      presentationFeedback: parsed.presentationFeedback || "",
      total_marks: maxTotalScore,
      overall_feedback: parsed.overallFeedback || "",
      presentation_feedback: parsed.presentationFeedback || "",
      questions: finalQuestions,
    });
  } catch (error) {
    console.error("Error in /api/eval:", error);
    return NextResponse.json(
      { error: error?.message || "Answer sheet evaluation failed." },
      { status: error?.statusCode || 500 }
    );
  }
}
