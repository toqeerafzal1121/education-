import { NextResponse } from "next/server";

export async function POST(request) {
  try {
    const body = await request.json();
    const { webhookUrl, secret, payload } = body || {};

    if (!webhookUrl || typeof webhookUrl !== "string") {
      return NextResponse.json(
        { error: "Please provide an n8n webhook URL." },
        { status: 400 }
      );
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(webhookUrl);
      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Invalid protocol");
      }
    } catch {
      return NextResponse.json(
        { error: "Webhook URL must be a valid http(s) URL." },
        { status: 400 }
      );
    }

    const headers = { "Content-Type": "application/json" };
    if (secret) {
      headers["X-API-Key"] = secret;
    }

    const res = await fetch(parsedUrl.toString(), {
      method: "POST",
      headers,
      body: JSON.stringify(payload || {}),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `n8n webhook returned ${res.status}: ${errText || "Error"}` },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true, status: res.status });
  } catch (error) {
    return NextResponse.json(
      { error: error?.message || "Failed to send event to n8n." },
      { status: 500 }
    );
  }
}
