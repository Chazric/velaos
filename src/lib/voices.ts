import { getLanguageMeta } from "./plans";

export type VoicePresetId =
  | "executive"
  | "sexy_woman"
  | "sexy_man"
  | "southern_sc_woman"
  | "southern_sc_man"
  | "military";

export interface VoicePreset {
  id: VoicePresetId;
  label: string;
  shortLabel: string;
  description: string;
  openaiVoice: "alloy" | "ash" | "coral" | "echo" | "onyx" | "shimmer";
  ttsInstructions: string;
  promptStyle: string;
  twilioVoice: string;
  browserGender: "female" | "male";
  browserRate: number;
  browserPitch: number;
  browserVoiceHints: string[];
  sampleLine: string;
}

export const VOICE_STORAGE_KEY = "velaos_voice_preset";

export const VOICE_PRESETS: VoicePreset[] = [
  {
    id: "executive",
    label: "Executive Neutral (Default)",
    shortLabel: "Executive",
    description: "Warm, clear, executive-ready corporate concierge voice.",
    openaiVoice: "alloy",
    ttsInstructions: "Speak in a warm, polished, confident executive concierge tone.",
    promptStyle: "warm, concise, executive-ready",
    twilioVoice: "Polly.Joanna-Neural",
    browserGender: "female",
    browserRate: 1.0,
    browserPitch: 1.0,
    browserVoiceHints: ["Samantha", "Google US English", "Aria", "Jenny"],
    sampleLine: "Welcome to VelaOS. Your operations, invoices, and field teams are synchronized and ready.",
  },
  {
    id: "sexy_woman",
    label: "Sexy Woman",
    shortLabel: "Sexy Woman",
    description: "Smooth, warm, sultry, alluring feminine voice.",
    openaiVoice: "shimmer",
    ttsInstructions:
      "Speak in a smooth, warm, sultry, alluring feminine voice with a relaxed, velvety cadence and gentle confidence.",
    promptStyle: "smooth, charming, warm, confident, and alluring while staying professional and helpful",
    twilioVoice: "Polly.Danielle-Neural",
    browserGender: "female",
    browserRate: 0.91,
    browserPitch: 0.93,
    browserVoiceHints: ["Samantha", "Victoria", "Ava", "Aria", "Zira", "Google UK English Female"],
    sampleLine: "Hello darling, welcome to VelaOS. Everything on your schedule and invoices is taken care of.",
  },
  {
    id: "sexy_man",
    label: "Sexy Man",
    shortLabel: "Sexy Man",
    description: "Deep, smooth, charismatic, velvety masculine voice.",
    openaiVoice: "onyx",
    ttsInstructions:
      "Speak in a deep, smooth, charismatic, velvety masculine voice with a calm, confident, alluring baritone delivery.",
    promptStyle: "deep, smooth, charismatic, reassuring, and confident while staying professional and helpful",
    twilioVoice: "Polly.Matthew-Neural",
    browserGender: "male",
    browserRate: 0.91,
    browserPitch: 0.80,
    browserVoiceHints: ["Daniel", "Alex", "Aaron", "Guy", "David", "Google UK English Male"],
    sampleLine: "Good to hear from you. This is VelaOS—your operations are running smoothly and your account is all set.",
  },
  {
    id: "southern_sc_woman",
    label: "Southern South Carolina (Woman)",
    shortLabel: "Southern SC (Woman)",
    description: "Warm, charming Charleston / Lowcountry South Carolina feminine Southern drawl.",
    openaiVoice: "coral",
    ttsInstructions:
      "Speak with a warm, charming, authentic South Carolina Lowcountry Charleston Southern feminine accent, hospitable and unhurried with a soft Southern drawl.",
    promptStyle:
      "warm, hospitable, charming South Carolina Lowcountry Southern tone (natural, polite, gracious, never cartoonish)",
    twilioVoice: "Polly.Salli-Neural",
    browserGender: "female",
    browserRate: 0.90,
    browserPitch: 1.04,
    browserVoiceHints: ["Samantha", "Jenny", "Aria", "Google US English", "Zira"],
    sampleLine: "Well hey there, welcome to VelaOS. We're mighty glad to help get your schedule and invoices squared away.",
  },
  {
    id: "southern_sc_man",
    label: "Southern South Carolina (Man)",
    shortLabel: "Southern SC (Man)",
    description: "Warm, easygoing Lowcountry South Carolina masculine Southern drawl.",
    openaiVoice: "ash",
    ttsInstructions:
      "Speak with a warm, easygoing, authentic South Carolina Lowcountry Southern masculine accent, friendly, steady, and hospitable with a natural Southern drawl.",
    promptStyle:
      "warm, friendly, steady South Carolina Lowcountry Southern gentleman tone (hospitable, clear, never cartoonish)",
    twilioVoice: "Polly.Gregory-Neural",
    browserGender: "male",
    browserRate: 0.89,
    browserPitch: 0.87,
    browserVoiceHints: ["Alex", "Aaron", "Guy", "David", "Daniel", "Google US English"],
    sampleLine: "Howdy, appreciate you callin' in to VelaOS. Let's get your crew schedule and invoice taken care of right quick.",
  },
  {
    id: "military",
    label: "Military Command",
    shortLabel: "Military",
    description: "Crisp, disciplined, authoritative military command briefing voice.",
    openaiVoice: "echo",
    ttsInstructions:
      "Speak in a crisp, disciplined, authoritative military command briefing voice—clear, direct, tactical, and decisive.",
    promptStyle:
      "crisp, disciplined, direct military command briefing style (clear status, decisive, mission-focused)",
    twilioVoice: "Polly.Stephen-Neural",
    browserGender: "male",
    browserRate: 1.06,
    browserPitch: 0.84,
    browserVoiceHints: ["Daniel", "David", "Guy", "Alex", "Aaron", "Google UK English Male"],
    sampleLine: "VelaOS Command online. All field units are accounted for and mission status is green. State your request.",
  },
];

export function getVoicePreset(id?: string | null): VoicePreset {
  return VOICE_PRESETS.find((v) => v.id === id) || VOICE_PRESETS[0];
}

export function getSavedVoicePresetId(): VoicePresetId {
  if (typeof window === "undefined") return "executive";
  try {
    const saved = window.localStorage.getItem(VOICE_STORAGE_KEY);
    return getVoicePreset(saved).id;
  } catch {
    return "executive";
  }
}

export function saveVoicePresetId(id: VoicePresetId): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(VOICE_STORAGE_KEY, id);
  } catch {
    // Ignore storage restrictions
  }
}

let activeAudio: HTMLAudioElement | null = null;

function pickBrowserVoice(
  voices: SpeechSynthesisVoice[],
  langLocale: string,
  preset: VoicePreset
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const langPrefix = langLocale.toLowerCase().split("-")[0];
  const localeMatches = voices.filter(
    (v) =>
      v.lang.toLowerCase() === langLocale.toLowerCase() ||
      v.lang.toLowerCase().startsWith(langPrefix)
  );
  const pool = localeMatches.length > 0 ? localeMatches : voices;

  for (const hint of preset.browserVoiceHints) {
    const hit = pool.find((v) => v.name.toLowerCase().includes(hint.toLowerCase()));
    if (hit) return hit;
  }

  const femaleKeywords = ["female", "woman", "samantha", "victoria", "karen", "moira", "tessa", "aria", "jenny", "zira", "salli", "joanna", "amélie", "amelie", "monica", "paulina", "anna", "ting"];
  const maleKeywords = ["male", "man", "daniel", "alex", "aaron", "david", "guy", "matthew", "thomas", "jorge", "markus", "maged", "li-mu"];
  const genderKeywords = preset.browserGender === "female" ? femaleKeywords : maleKeywords;
  const genderHit = pool.find((v) =>
    genderKeywords.some((kw) => v.name.toLowerCase().includes(kw))
  );
  return genderHit || pool[0];
}

export async function playVelaVoice(params: {
  text: string;
  langCode?: string;
  voiceId?: VoicePresetId;
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  if (typeof window === "undefined" || !params.text.trim()) return;
  const preset = getVoicePreset(params.voiceId ?? getSavedVoicePresetId());
  const langMeta = getLanguageMeta(params.langCode || "en");

  // Stop any currently playing audio or speech synthesis
  if (activeAudio) {
    activeAudio.pause();
    activeAudio = null;
  }
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  // 1. Try OpenAI expressive TTS endpoint first (returns audio/mpeg when OPENAI_API_KEY is configured)
  try {
    const res = await fetch("/api/voice/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: params.text,
        voiceId: preset.id,
        language: params.langCode || "en",
      }),
    });

    if (res.ok && res.status === 200 && res.headers.get("content-type")?.includes("audio/")) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      activeAudio = audio;
      audio.onplay = () => params.onStart?.();
      audio.onended = () => {
        URL.revokeObjectURL(url);
        if (activeAudio === audio) activeAudio = null;
        params.onEnd?.();
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        if (activeAudio === audio) activeAudio = null;
        params.onEnd?.();
      };
      await audio.play();
      return;
    }
  } catch {
    // Fall back cleanly to browser Web Speech API
  }

  // 2. Tuned Browser SpeechSynthesis fallback
  if (!("speechSynthesis" in window)) {
    params.onEnd?.();
    return;
  }

  try {
    const utter = new SpeechSynthesisUtterance(params.text);
    utter.lang = langMeta.speechLocale;
    utter.rate = preset.browserRate;
    utter.pitch = preset.browserPitch;

    const voices = window.speechSynthesis.getVoices();
    const chosen = pickBrowserVoice(voices, langMeta.speechLocale, preset);
    if (chosen) utter.voice = chosen;

    utter.onstart = () => params.onStart?.();
    utter.onend = () => params.onEnd?.();
    utter.onerror = () => params.onEnd?.();
    window.speechSynthesis.speak(utter);
  } catch {
    params.onEnd?.();
  }
}
