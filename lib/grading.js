export const EXAM_SCHEMES = {
  "neet-ug": {
    name: "NEET UG",
    correct: 4,
    wrong: -1,
    unattempted: 0,
    totalQuestions: 180,
    totalMarks: 720,
  },
  "jee-main": {
    name: "JEE Main",
    correct: 4,
    wrong: -1,
    unattempted: 0,
    totalQuestions: 75,
    totalMarks: 300,
  },
  gpat: {
    name: "GPAT",
    correct: 4,
    wrong: -1,
    unattempted: 0,
    totalQuestions: 125,
    totalMarks: 500,
  },
  gate: {
    name: "GATE",
    correct: 1,
    wrong: -0.33,
    unattempted: 0,
    totalQuestions: 65,
    totalMarks: 100,
  },
  cat: {
    name: "CAT",
    correct: 3,
    wrong: -1,
    unattempted: 0,
    totalQuestions: 66,
    totalMarks: 198,
  },
  clat: {
    name: "CLAT",
    correct: 1,
    wrong: -0.25,
    unattempted: 0,
    totalQuestions: 120,
    totalMarks: 120,
  },
};

export function getExamScheme(examId) {
  return (
    EXAM_SCHEMES[examId] || {
      name: "Standard Exam",
      correct: 4,
      wrong: -1,
      unattempted: 0,
      totalQuestions: 0,
      totalMarks: 0,
    }
  );
}

export function normalizeOption(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim().toUpperCase();
  if (!s || s === "NULL" || s === "BLANK" || s === "NONE") return null;
  const map = { A: "1", B: "2", C: "3", D: "4" };
  return map[s] || s;
}

export function gradeQuestionsDeterministically(questions, answerKeyMap, examId) {
  const scheme = getExamScheme(examId);
  let totalAwarded = 0;
  let totalAvailable = 0;

  const graded = (questions || []).map((q) => {
    const qNo = String(q.q_no ?? "").trim();
    const keyAnswer = answerKeyMap ? normalizeOption(answerKeyMap[qNo]) : null;
    const studentOpt = normalizeOption(q.student_option ?? q.evidence_option);

    if (keyAnswer) {
      const maxMarks = scheme.correct;
      let awarded = scheme.unattempted;
      let verdict = "unattempted";

      if (studentOpt === null) {
        awarded = scheme.unattempted;
        verdict = "unattempted";
      } else if (studentOpt === keyAnswer) {
        awarded = scheme.correct;
        verdict = "correct";
      } else {
        awarded = scheme.wrong;
        verdict = "incorrect";
      }

      totalAwarded += awarded;
      totalAvailable += maxMarks;

      return {
        ...q,
        max_marks: maxMarks,
        awarded,
        verdict,
        correct_answer: `Option ${keyAnswer}`,
        student_answer_text: studentOpt ? `Option ${studentOpt}` : "Unattempted",
      };
    }

    const maxMarks = Number(q.max_marks || scheme.correct || 4);
    const awarded = Math.min(maxMarks, Math.max(0, Number(q.awarded || 0)));
    totalAwarded += awarded;
    totalAvailable += maxMarks;

    return {
      ...q,
      max_marks: maxMarks,
      awarded,
    };
  });

  const percentage =
    totalAvailable > 0
      ? Math.round((totalAwarded / totalAvailable) * 1000) / 10
      : 0;

  return {
    questions: graded,
    total_awarded: totalAwarded,
    total_available: totalAvailable,
    percentage,
    scheme,
  };
}
