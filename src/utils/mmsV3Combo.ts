export type LocalOnnxEngineId = "mms-tts-khm" | "khmer-tts-v3";

export const MMS_V3_COMBO_ENGINE_ID = "mms-v3-combo" as const;
export const MMS_V3_COMBO_LABEL = "MMS-TTS ខ្មែរ + Khmer TTS v3";

const FEMALE_NAME_HINTS =
  /(?:តួស្រី|ក្មេងស្រី|ស្រី|ព្រះនាង|ម្ចាស់ក្សត្រី|រាជិនី|មហេសី|អ្នកម្នាង|ម្តាយ|ម៉ាក់|មីង|យាយ|បងស្រី|ប្អូនស្រី|កញ្ញា|ស្ត្រី|女|小姐|夫人|公主|娘娘|皇后|\bfemale\b|\bwoman\b|\bgirl\b|\bprincess\b|\bqueen\b|\bmother\b|\bsister\b)/i;

const MALE_NAME_HINTS =
  /(?:តួប្រុស|ក្មេងប្រុស|ប្រុស|មេទ័ព|រាជគ្រូ|ព្រះអង្គ|ព្រះមហាក្សត្រ|ស្តេច|រាជបុត្រ|ឪពុក|ប៉ា|ពូ|តា|បងប្រុស|ប្អូនប្រុស|លោក|បុរស|អង្គរក្ស|男|先生|将军|皇帝|皇上|太子|王爷|父亲|\bmale\b|\bman\b|\bboy\b|\bgeneral\b|\bking\b|\bprince\b|\bfather\b|\bbrother\b)/i;

/**
 * Selects the local Khmer ONNX voice model for the combined
 * `MMS-TTS ខ្មែរ + Khmer TTS v3` engine:
 * - Female speakers -> `khmer-tts-v3` (sengtha/khmer-tts-female-v2)
 * - Male speakers   -> `mms-tts-khm` (facebook/mms-tts-khm)
 */
export function resolveMmsV3TargetEngine(
  gender?: string | null,
  speakerName?: string | null
): LocalOnnxEngineId {
  const normGender = String(gender || "").trim().toLowerCase();
  if (
    normGender === "male" ||
    normGender === "m" ||
    normGender === "ប្រុស" ||
    normGender === "តួប្រុស"
  ) {
    return "mms-tts-khm";
  }
  if (
    normGender === "female" ||
    normGender === "f" ||
    normGender === "ស្រី" ||
    normGender === "តួស្រី"
  ) {
    return "khmer-tts-v3";
  }

  const name = String(speakerName || "").trim();
  if (name) {
    if (FEMALE_NAME_HINTS.test(name) && !MALE_NAME_HINTS.test(name)) {
      return "khmer-tts-v3";
    }
    if (MALE_NAME_HINTS.test(name) && !FEMALE_NAME_HINTS.test(name)) {
      return "mms-tts-khm";
    }
  }

  return "khmer-tts-v3";
}

export function isLocalOnnxDubEngine(engine?: string | null): boolean {
  return (
    engine === "mms-tts-khm" ||
    engine === "khmer-tts-v3" ||
    engine === MMS_V3_COMBO_ENGINE_ID
  );
}

export function formatMmsV3TargetLabel(target: LocalOnnxEngineId): string {
  return target === "mms-tts-khm"
    ? "MMS-TTS ខ្មែរ (ប្រុស)"
    : "Khmer TTS v3 (ស្រី)";
}
