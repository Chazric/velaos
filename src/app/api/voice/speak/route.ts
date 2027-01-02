import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { getVoicePreset } from "@/lib/voices";
import { getLanguageMeta } from "@/lib/plans";

const apiKey = process.env.OPENAI_API_KEY || "";
const openai = apiKey && apiKey.startsWith("sk-") ? new OpenAI({ apiKey }) : null;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const text = String(body.text || "").trim().slice(0, 1200);
    const voiceId = String(body.voiceId || "executive");
    const language = String(body.language || "en");

    if (!text) {
      return NextResponse.json({ error: "text is required" }, { status: 400 });
    }

    if (!openai) {
      return new NextResponse(null, { status: 204 });
    }

    const preset = getVoicePreset(voiceId);
    const langMeta = getLanguageMeta(language);
    const instructions = `${preset.ttsInstructions} Speak naturally in ${langMeta.name} (${langMeta.speechLocale}).`;

    const response = await openai.audio.speech.create({
      model: "gpt-4o-mini-tts",
      voice: preset.openaiVoice,
      input: text,
      instructions,
      response_format: "mp3",
    });

    const buffer = Buffer.from(await response.arrayBuffer());
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}
