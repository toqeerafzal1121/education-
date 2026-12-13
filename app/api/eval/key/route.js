import { NextResponse } from "next/server";
import { Type } from "@google/genai";
import {
  getGeminiClient,
  generateStructuredJson,
  filePayloadToInlinePart,
} from "@/lib/gemini";

const keySchema = {
  type: Type.OBJECT,
  properties: {
    keys: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          q_no: { type: Type.STRING },
          answer: { type: Type.STRING },
        },
        required: ["q_no", "answer"],
      },
    },
  },
  required: ["keys"],
};

export async function POST(request) {
  try {
    const ai = getGeminiClient();
    const body = await request.json();
    const { keyFile, keyText = "" } = body || {};

    if (!keyFile && !String(keyText).trim()) {
      return NextResponse.json(
        { error: "Please upload an Answer Key file or paste key text." },
        { status: 400 }
      );
    }

    const parts = [
      {
        text: `Extract the official answer key into a list of { q_no, answer } pairs.
Normalize question numbers to plain strings like "1", "2", "3".
Normalize MCQ options to "1", "2", "3", "4" (if A/B/C/D, convert A->1, B->2, C->3, D->4).`,
      },
    ];

    if (keyFile) {
      const inlinePart = filePayloadToInlinePart(keyFile);
      if (inlinePart) parts.push(inlinePart);
    }
    if (String(keyText).trim()) {
      parts.push({ text: `Pasted Answer Key:\n${String(keyText).trim()}` });
    }

    const parsed = await generateStructuredJson(ai, {
      parts,
      responseSchema: keySchema,
      temperature: 0.1,
      tries: 3,
    });

    const keyMap = {};
    for (const item of parsed?.keys || []) {
      const qNo = String(item.q_no || "").trim();
      const ans = String(item.answer || "").trim();
      if (qNo && ans) {
        keyMap[qNo] = ans;
      }
    }

    return NextResponse.json({
      keyMap,
      count: Object.keys(keyMap).length,
    });
  } catch (error) {
    console.error("Error in /api/eval/key:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to extract answer key." },
      { status: error?.statusCode || 500 }
    );
  }
}
