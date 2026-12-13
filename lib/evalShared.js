import { Type } from "@google/genai";

export const EVAL_MODEL_CANDIDATES = [
  "gemini-3.8-flash",
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
];

// Clean, flat schema without minItems/maxItems or nested enum bloat (prevents 400 INVALID_ARGUMENT)
export const evalResponseSchema = {
  type: Type.OBJECT,
  properties: {
    subject: { type: Type.STRING },
    totalScore: { type: Type.NUMBER },
    maxTotalScore: { type: Type.NUMBER },
    gradeSummary: { type: Type.STRING },
    overallFeedback: { type: Type.STRING },
    presentationFeedback: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          questionNumber: { type: Type.STRING },
          questionSummary: { type: Type.STRING },
          studentAnswerExtracted: { type: Type.STRING },
          marksAwarded: { type: Type.NUMBER },
          maxMarks: { type: Type.NUMBER },
          status: { type: Type.STRING },
          mistakeType: { type: Type.STRING },
          effortToFix: { type: Type.STRING },
          stepByStepMarking: { type: Type.STRING },
          errorPinpoint: { type: Type.STRING },
          idealModelAnswer: { type: Type.STRING },
          weakConceptTag: { type: Type.STRING },
          confidence: { type: Type.INTEGER },
          studentOption: { type: Type.STRING },
        },
        required: [
          "questionNumber",
          "questionSummary",
          "studentAnswerExtracted",
          "marksAwarded",
          "maxMarks",
          "status",
          "mistakeType",
          "effortToFix",
          "stepByStepMarking",
          "errorPinpoint",
          "idealModelAnswer",
          "weakConceptTag",
          "confidence",
        ],
      },
    },
  },
  required: [
    "subject",
    "totalScore",
    "maxTotalScore",
    "gradeSummary",
    "overallFeedback",
    "presentationFeedback",
    "questions",
  ],
};

export const EVAL_SYSTEM_INSTRUCTIONS = `You are a fair, strict board and university examiner grading student answer sheets (handwritten photos, scanned PDFs, math equations, diagrams, code, or theory).

GRADING & OCR RULES:
1. If a Question Paper or Marking Scheme is provided, match exact question numbers and marks from it. If none is provided, infer the questions and mark weightage directly from the student's uploaded answer sheet.
2. STEP-WISE PARTIAL MARKING (NEVER binary 0/full unless MCQ):
   - Math / Physics numericals: award step marks cleanly (e.g., correct formula = +1, correct substitution/diagram = +1, calculation/unit slip = -0.5).
   - Code (C/Python/Java): credit valid algorithm structure even if there is a minor syntax/boundary bug.
   - Theory: credit each accurate key point or labeled diagram.
3. TRANSCRIPTION & PINPOINT:
   - "studentAnswerExtracted": Clearly transcribe what the student actually wrote (never invent unreadable text; mark illegible words as [illegible] and lower confidence).
   - "errorPinpoint": Pinpoint the exact line, step, formula, or missing keyword where marks were lost (or "No errors — full marks earned." if Correct).
   - "stepByStepMarking": Crisp breakdown showing marks awarded/deducted at each step (e.g. "Formula (+1) + Substitution (+1) - Unit slip (-0.5) = 1.5/2").
   - "idealModelAnswer": Clean, exam-ready full-mark answer with properly formatted Unicode math symbols (², √, ∫, θ, →) or indented code.
4. FORMATTING CONSTRAINTS:
   - "status" MUST be exactly one of: "Correct", "Partial", "Incorrect".
   - "mistakeType" MUST be one of: "conceptual", "calculation", "incomplete", "presentation", "none".
   - "effortToFix" MUST be one of: "easy", "medium", "hard", "none".
   - "weakConceptTag": Concise 2-5 word topic name (e.g. "Quadratic Discriminant Sign", "Stack Overflow Condition", "Gauss Law Flux").
   - "confidence": Integer 0-100.
   - "studentOption": If MCQ, "A", "B", "C", or "D" (or "" if not MCQ).`;

export const SOLVE_PAPER_SYSTEM_INSTRUCTIONS = `You are an expert board/university examiner creating an official Step-by-Step Model Solution & Marking Rubric for an uploaded Question Paper (the student has not uploaded an answer sheet yet).

TASK:
1. Read EVERY question (including sub-parts like 1a, 1b, OR choices) in the uploaded Question Paper accurately.
2. For each question, output an entry in "questions":
   - "questionNumber": exact question number from the paper (e.g. "1", "2a", "3").
   - "questionSummary": clear statement of the question from the paper.
   - "maxMarks": exact marks assigned to that question on the paper (or sensible exam weightage if unprinted).
   - "marksAwarded": equal to maxMarks (since this is the reference model solution).
   - "status": "Model Solution".
   - "mistakeType": "none".
   - "effortToFix": "easy".
   - "studentAnswerExtracted": "Question-Paper-Only Mode — Model Solution & Marking Rubric generated (no student answer sheet uploaded)."
   - "stepByStepMarking": exact exam marking rubric breakdown (e.g. "Definition / Base condition (+1) + C implementation (+3) + Time complexity (+1) = 5 marks").
   - "errorPinpoint": common exam pitfall students lose marks on for this question (e.g. "Watch out for off-by-one overflow check top == MAX - 1").
   - "idealModelAnswer": complete, crisp, exam-ready full-mark answer (with clean C/Java/Python code blocks or formatted Unicode equations).
   - "weakConceptTag": concise 2-5 word concept tag for this question.
   - "confidence": 95.
3. Summarize the paper difficulty, mark distribution, and exam strategy in "overallFeedback", "gradeSummary" (e.g. "Model Solutions & Rubric Ready"), and "presentationFeedback".`;

function normalizeStatus(rawStatus, awarded, maxMarks, isPaperOnly = false) {
  const s = String(rawStatus || "").trim().toLowerCase();
  if (isPaperOnly || s === "model solution" || s === "model_solution") {
    return "Model Solution";
  }
  if (s === "correct" || (maxMarks > 0 && awarded >= maxMarks - 0.01)) {
    return "Correct";
  }
  if (s === "partial" || (awarded > 0 && awarded < maxMarks)) {
    return "Partial";
  }
  return "Incorrect";
}

export function normalizeEvaluatedQuestion(raw, { isPaperOnly = false } = {}) {
  const maxMarks = Math.max(0.5, Number(raw?.maxMarks ?? raw?.max_marks ?? 4));
  const rawAwarded = isPaperOnly
    ? maxMarks
    : Number(raw?.marksAwarded ?? raw?.awarded ?? 0);
  const marksAwarded = Math.min(maxMarks, Math.max(0, rawAwarded));
  const status = normalizeStatus(
    raw?.status || raw?.verdict,
    marksAwarded,
    maxMarks,
    isPaperOnly
  );
  const verdict =
    status === "Model Solution" || status === "Correct"
      ? "correct"
      : status === "Partial"
      ? "partial"
      : "incorrect";

  const allowedMistakes = [
    "conceptual",
    "calculation",
    "incomplete",
    "presentation",
    "none",
  ];
  const rawMistake = String(raw?.mistakeType || raw?.mistake_type || "none")
    .trim()
    .toLowerCase();
  const mistakeType = isPaperOnly
    ? "none"
    : allowedMistakes.includes(rawMistake)
    ? rawMistake
    : status === "Correct"
    ? "none"
    : "conceptual";

  const allowedEffort = ["easy", "medium", "hard", "none"];
  const rawEffort = String(raw?.effortToFix || raw?.effort_to_fix || "medium")
    .trim()
    .toLowerCase();
  const effortToFix = allowedEffort.includes(rawEffort)
    ? rawEffort
    : status === "Correct" || isPaperOnly
    ? "none"
    : "medium";

  const qNo = String(raw?.questionNumber ?? raw?.q_no ?? "1").trim();
  const topic = String(
    raw?.weakConceptTag || raw?.topic || "General Concept"
  ).trim();
  const questionText = String(
    raw?.questionSummary || raw?.question_text || `Question ${qNo}`
  ).trim();
  const studentAnswerExtracted = String(
    raw?.studentAnswerExtracted || raw?.student_answer_text || ""
  ).trim();
  const stepByStepMarking = String(
    raw?.stepByStepMarking || raw?.explanation || ""
  ).trim();
  const errorPinpoint = String(raw?.errorPinpoint || "").trim();
  const idealModelAnswer = String(
    raw?.idealModelAnswer || raw?.correct_answer || ""
  ).trim();

  const hasError =
    !isPaperOnly &&
    status !== "Correct" &&
    errorPinpoint &&
    !/^none/i.test(errorPinpoint);

  return {
    questionNumber: qNo,
    questionSummary: questionText,
    studentAnswerExtracted,
    marksAwarded,
    maxMarks,
    status,
    stepByStepMarking,
    errorPinpoint:
      errorPinpoint ||
      (status === "Correct" ? "No errors — full marks earned." : ""),
    idealModelAnswer,
    weakConceptTag: topic,
    confidence: Math.min(
      100,
      Math.max(0, Math.round(Number(raw?.confidence ?? 88)))
    ),
    studentOption: String(raw?.studentOption || raw?.student_option || "").trim(),

    q_no: qNo,
    question_text: questionText,
    topic,
    max_marks: maxMarks,
    awarded: marksAwarded,
    verdict,
    mistake_type: mistakeType,
    effort_to_fix: effortToFix,
    evidence: studentAnswerExtracted || stepByStepMarking,
    mistakes: hasError ? [errorPinpoint] : [],
    missing_points:
      hasError && (mistakeType === "incomplete" || mistakeType === "presentation")
        ? [errorPinpoint]
        : [],
    calculation_errors:
      hasError && mistakeType === "calculation" ? [errorPinpoint] : [],
    explanation: stepByStepMarking,
    student_answer_text: studentAnswerExtracted,
    correct_answer: idealModelAnswer,
    student_option: String(raw?.studentOption || raw?.student_option || "").trim(),
    marking_points: [],
    errors: hasError
      ? [
          {
            type:
              mistakeType === "calculation"
                ? "calculation"
                : mistakeType === "incomplete"
                ? "incomplete"
                : "concept",
            what_went_wrong: errorPinpoint,
            correct_step: idealModelAnswer,
            how_to_fix: [stepByStepMarking].filter(Boolean),
            marks_lost: Math.max(
              0,
              Math.round((maxMarks - marksAwarded) * 10) / 10
            ),
          },
        ]
      : [],
  };
}
