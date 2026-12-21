import {
  detectDetailedLanguage,
  segmentSourceWords,
  type DetectedLanguageInfo,
} from "./khmerOrthography";

export type VoiceTypingLangCode =
  | "auto"
  | "km-KH"
  | "zh-CN"
  | "en-US"
  | "th-TH"
  | "vi-VN"
  | "ja-JP"
  | "ko-KR"
  | "fr-FR"
  | "id-ID";

export interface VoiceTypingLanguageOption {
  code: VoiceTypingLangCode;
  shortCode: string;
  labelKh: string;
  nativeLabel: string;
}

export const VOICE_TYPING_LANGUAGES: VoiceTypingLanguageOption[] = [
  { code: "auto", shortCode: "AUTO", labelKh: "ស្វ័យប្រវត្តិ (សម្គាល់ភាសា)", nativeLabel: "Auto Detect" },
  { code: "km-KH", shortCode: "KM", labelKh: "ខ្មែរ", nativeLabel: "ភាសាខ្មែរ" },
  { code: "zh-CN", shortCode: "ZH", labelKh: "ចិន (Mandarin)", nativeLabel: "中文" },
  { code: "en-US", shortCode: "EN", labelKh: "អង់គ្លេស", nativeLabel: "English" },
  { code: "th-TH", shortCode: "TH", labelKh: "ថៃ", nativeLabel: "ภาษาไทย" },
  { code: "vi-VN", shortCode: "VI", labelKh: "វៀតណាម", nativeLabel: "Tiếng Việt" },
  { code: "ja-JP", shortCode: "JA", labelKh: "ជប៉ុន", nativeLabel: "日本語" },
  { code: "ko-KR", shortCode: "KO", labelKh: "កូរ៉េ", nativeLabel: "한국어" },
  { code: "fr-FR", shortCode: "FR", labelKh: "បារាំង", nativeLabel: "Français" },
  { code: "id-ID", shortCode: "ID", labelKh: "ឥណ្ឌូនេស៊ី", nativeLabel: "Bahasa Indonesia" },
];

export const GOOGLE_DOCS_NEW_URL = "https://docs.google.com/document/u/0/create";

interface BrowserSpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface BrowserSpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: BrowserSpeechRecognitionAlternative;
}

interface BrowserSpeechRecognitionEvent {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent {
  error: string;
  message?: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type BrowserSpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): BrowserSpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: BrowserSpeechRecognitionCtor;
    webkitSpeechRecognition?: BrowserSpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isGoogleVoiceTypingSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export function resolveVoiceTypingBcp47(lang: VoiceTypingLangCode): string {
  if (lang !== "auto") return lang;
  if (typeof navigator !== "undefined" && navigator.language) {
    const nav = navigator.language.trim();
    if (nav) return nav;
  }
  return "en-US";
}

/**
 * Normalizes spoken punctuation voice commands (matching Google Docs Voice Typing style)
 * cleanly without dropping surrounding words.
 */
export function applyVoiceTypingPunctuation(raw: string): string {
  let out = String(raw || "").trim();
  if (!out) return "";
  out = out
    .replace(/\s*\b(?:question mark)\b\s*/gi, "? ")
    .replace(/\s*\b(?:exclamation point|exclamation mark)\b\s*/gi, "! ")
    .replace(/\s*\b(?:comma)\b\s*/gi, ", ")
    .replace(/\s*\b(?:period|full stop)\b\s*/gi, ". ")
    .replace(/\s*\b(?:new line)\b\s*/gi, "\n")
    .replace(/(?:^|\s*)សញ្ញាសួរ(?=\s|$)/g, "? ")
    .replace(/(?:^|\s*)សញ្ញាឧទាន(?=\s|$)/g, "! ")
    .replace(/(?:^|\s*)សញ្ញាក្បៀស(?=\s|$)/g, ", ")
    .replace(/(?:^|\s*)សញ្ញាខណ្ឌ(?=\s|$)/g, ". ")
    .replace(/(?:^|\s*)បន្ទាត់ថ្មី(?=\s|$)/g, "\n")
    .replace(/\s*(?:问号|問號)\s*/g, "？")
    .replace(/\s*(?:句号|句號)\s*/g, "。")
    .replace(/\s*(?:逗号|逗號)\s*/g, "，")
    .replace(/\s+([,?.!])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
  return out;
}

export interface VoiceTypingFinalSegment {
  id: string;
  text: string;
  confidence: number;
  detectedLang: DetectedLanguageInfo;
  segmentedWords: string[];
  durationSec: number;
  createdAt: number;
}

export type VoiceTypingStatus =
  | "idle"
  | "connecting"
  | "listening"
  | "reconnecting"
  | "stopped"
  | "unsupported";

export interface GoogleVoiceTypingOptions {
  language: VoiceTypingLangCode;
  autoPunctuation?: boolean;
  onStatus?: (status: VoiceTypingStatus, message?: string) => void;
  onInterim?: (text: string, detectedLang: DetectedLanguageInfo) => void;
  onFinalSegment?: (segment: VoiceTypingFinalSegment) => void;
  onLevelChange?: (rms: number) => void;
  onError?: (message: string, recommendWhisperFallback: boolean) => void;
}

export interface GoogleVoiceTypingSessionHandle {
  stop: () => void;
  setLanguage: (lang: VoiceTypingLangCode) => void;
}

export async function startGoogleVoiceTypingSession(
  options: GoogleVoiceTypingOptions
): Promise<GoogleVoiceTypingSessionHandle> {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onStatus?.(
      "unsupported",
      "កម្មវិធីរុករកនេះមិនគាំទ្រ Google Web Speech API ដោយផ្ទាល់ទេ — សូមប្រើ Whisper Keyless Mic ជំនួស"
    );
    options.onError?.(
      "Google Docs Voice Typing (Web Speech API) មិនគាំទ្រក្នុង Browser នេះទេ។ កំពុងណែនាំឱ្យប្រើ Whisper Keyless Mic ជំនួស!",
      true
    );
    return {
      stop: () => {},
      setLanguage: () => {},
    };
  }

  let active = true;
  let currentLang = options.language;
  let segmentCounter = 0;
  let utteranceStartedAt = performance.now();
  let mediaStream: MediaStream | null = null;
  let audioCtx: AudioContext | null = null;
  let rafId: number | null = null;
  let restartTimer: number | null = null;

  options.onStatus?.("connecting", "កំពុងភ្ជាប់ Google Docs Voice Typing (គ្មាន API Key)...");

  // Start optional WebAudio meter for crisp visual audio listening feedback
  if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (!active) {
        mediaStream.getTracks().forEach((t) => t.stop());
      } else {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(mediaStream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        const data = new Uint8Array(analyser.frequencyBinCount);
        const tickMeter = () => {
          if (!active) return;
          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i++) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.min(1, Math.sqrt(sumSq / data.length) * 3.2);
          options.onLevelChange?.(rms);
          rafId = window.requestAnimationFrame(tickMeter);
        };
        rafId = window.requestAnimationFrame(tickMeter);
      }
    } catch {
      // SpeechRecognition manages mic access natively if getUserMedia meter is skipped
    }
  }

  let recognition: BrowserSpeechRecognition | null = null;

  const spawnRecognition = () => {
    if (!active) return;
    const rec = new Ctor();
    recognition = rec;
    rec.lang = resolveVoiceTypingBcp47(currentLang);
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      if (!active) return;
      utteranceStartedAt = performance.now();
      options.onStatus?.(
        "listening",
        "កំពុងស្តាប់ផ្ទាល់តាម Google Docs Voice Typing · គ្មាន API Key"
      );
    };

    rec.onresult = (event) => {
      if (!active) return;
      let interimBuf = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        // Pick highest confidence alternative
        let bestAlt = res[0];
        for (let a = 1; a < res.length; a++) {
          if ((res[a]?.confidence || 0) > (bestAlt?.confidence || 0)) {
            bestAlt = res[a];
          }
        }
        const rawText = String(bestAlt?.transcript || "").trim();
        if (!rawText) continue;

        if (res.isFinal) {
          const text =
            options.autoPunctuation !== false
              ? applyVoiceTypingPunctuation(rawText)
              : rawText;
          if (!text) continue;
          const now = performance.now();
          const durationSec = Number(
            Math.max(0.8, Math.min(25, (now - utteranceStartedAt) / 1000)).toFixed(2)
          );
          utteranceStartedAt = now;
          const detectedLang = detectDetailedLanguage(text);
          const segmentedWords = segmentSourceWords(text);
          segmentCounter++;
          options.onFinalSegment?.({
            id: `gvt_${Date.now()}_${segmentCounter}`,
            text,
            confidence: Number((bestAlt?.confidence || 0.92).toFixed(2)),
            detectedLang,
            segmentedWords,
            durationSec,
            createdAt: Date.now(),
          });
        } else {
          interimBuf = interimBuf ? `${interimBuf} ${rawText}` : rawText;
        }
      }

      if (interimBuf) {
        options.onInterim?.(interimBuf, detectDetailedLanguage(interimBuf));
      } else {
        options.onInterim?.("", detectDetailedLanguage(""));
      }
    };

    rec.onerror = (ev) => {
      if (!active) return;
      const errCode = String(ev?.error || "unknown");
      if (errCode === "no-speech" || errCode === "aborted") {
        // Normal silence pause: onend will gracefully keep session connected
        return;
      }
      if (errCode === "not-allowed" || errCode === "service-not-allowed") {
        active = false;
        cleanupAudio();
        options.onStatus?.(
          "stopped",
          "សូមអនុញ្ញាតសិទ្ធិមីក្រូហ្វូន (Allow Microphone) ឬប្រើ Whisper Keyless"
        );
        options.onError?.(
          "Browser មិនអនុញ្ញាតមីក្រូហ្វូនសម្រាប់ Google Web Speech ទេ — សូមអនុញ្ញាត Mic ឬចុច «Whisper Keyless Mic»",
          true
        );
        return;
      }
      if (errCode === "network") {
        options.onError?.(
          "បណ្តាញ Google Web Speech រអាក់រអួល — លោកអ្នកអាចប្តូរទៅ «Whisper Keyless Mic» ដើម្បីស្តាប់ដោយមិនពឹង Cloud ប្រសិនបើត្រូវការ",
          true
        );
        return;
      }
      if (errCode === "audio-capture") {
        active = false;
        cleanupAudio();
        options.onStatus?.("stopped", "រកមិនឃើញមីក្រូហ្វូន");
        options.onError?.("រកមិនឃើញឧបករណ៍មីក្រូហ្វូន (Microphone) នៅលើម៉ាស៊ីននេះទេ", false);
      }
    };

    rec.onend = () => {
      if (!active) return;
      // Seamless Google Docs style continuous auto-reconnect
      options.onStatus?.("reconnecting", "កំពុងភ្ជាប់ស្តាប់បន្តដោយស្វ័យប្រវត្តិ...");
      if (restartTimer !== null) window.clearTimeout(restartTimer);
      restartTimer = window.setTimeout(() => {
        if (active) spawnRecognition();
      }, 180);
    };

    try {
      rec.start();
    } catch {
      // Ignore duplicate start race
    }
  };

  const cleanupAudio = () => {
    if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (restartTimer !== null) {
      window.clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
    if (audioCtx && audioCtx.state !== "closed") {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    options.onLevelChange?.(0);
  };

  spawnRecognition();

  return {
    stop: () => {
      active = false;
      if (recognition) {
        try {
          recognition.onend = null;
          recognition.stop();
        } catch {
          try {
            recognition.abort();
          } catch {
            // ignore
          }
        }
        recognition = null;
      }
      cleanupAudio();
      options.onStatus?.("stopped", "បានផ្អាកការស្តាប់សំឡេង");
    },
    setLanguage: (nextLang: VoiceTypingLangCode) => {
      currentLang = nextLang;
      if (active && recognition) {
        try {
          recognition.stop();
        } catch {
          // onend will restart immediately with currentLang
        }
      }
    },
  };
}
