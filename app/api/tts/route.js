import { NextResponse } from "next/server";

const VOICE_MODES = {
  normal: {
    voiceId: process.env.ELEVENLABS_VOICE_NORMAL || "21m00Tcm4TlvDq8ikWAM",
    stability: 0.5,
    similarity_boost: 0.75,
  },
  study: {
    voiceId: process.env.ELEVENLABS_VOICE_STUDY || "ErXwobaYiN019PkySvjV",
    stability: 0.7,
    similarity_boost: 0.8,
  },
  buddy: {
    voiceId: process.env.ELEVENLABS_VOICE_BUDDY || "EXAVITQu4vr4xnSDxMaL",
    stability: 0.35,
    similarity_boost: 0.8,
  },
};

export async function POST(request) {
  try {
    const apiKey = process.env.ELEVENLABS_API_KEY;
    if (!apiKey || apiKey === "your_elevenlabs_key_here") {
      return NextResponse.json(
        { fallback: true, reason: "ELEVENLABS_API_KEY not configured" },
        { status: 200 }
      );
    }

    const body = await request.json();
    const { text = "", voiceMode = "buddy", voiceId } = body || {};
    const trimmed = String(text || "").trim();

    if (!trimmed) {
      return NextResponse.json({ error: "Text is required." }, { status: 400 });
    }

    const modeConfig = VOICE_MODES[voiceMode] || VOICE_MODES.normal;
    const targetVoiceId = voiceId || modeConfig.voiceId;

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${targetVoiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: trimmed,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: modeConfig.stability,
            similarity_boost: modeConfig.similarity_boost,
          },
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json(
        { fallback: true, reason: `ElevenLabs returned ${res.status}` },
        { status: 200 }
      );
    }

    const audioBuffer = await res.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Error in /api/tts:", error);
    return NextResponse.json(
      { fallback: true, reason: error?.message || "TTS error" },
      { status: 200 }
    );
  }
}
