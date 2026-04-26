// 50+ supported interview languages, grouped by region. Codes are BCP-47
// so they work for browser SpeechRecognition AND drive TTS auto-detection.

export type Language = { code: string; label: string; native: string };

export const LANGUAGE_GROUPS: { name: string; items: Language[] }[] = [
  {
    name: "English",
    items: [
      { code: "en-US", label: "English (US)", native: "English (US)" },
      { code: "en-GB", label: "English (UK)", native: "English (UK)" },
      { code: "en-IN", label: "English (India)", native: "English (India)" },
      { code: "en-AU", label: "English (Australia)", native: "English (Australia)" },
    ],
  },
  {
    name: "South Asian",
    items: [
      { code: "hi-IN", label: "Hindi", native: "हिन्दी" },
      { code: "bn-IN", label: "Bengali", native: "বাংলা" },
      { code: "ta-IN", label: "Tamil", native: "தமிழ்" },
      { code: "te-IN", label: "Telugu", native: "తెలుగు" },
      { code: "mr-IN", label: "Marathi", native: "मराठी" },
      { code: "gu-IN", label: "Gujarati", native: "ગુજરાતી" },
      { code: "kn-IN", label: "Kannada", native: "ಕನ್ನಡ" },
      { code: "ml-IN", label: "Malayalam", native: "മലയാളം" },
      { code: "pa-IN", label: "Punjabi", native: "ਪੰਜਾਬੀ" },
      { code: "ur-IN", label: "Urdu", native: "اردو" },
      { code: "or-IN", label: "Odia", native: "ଓଡ଼ିଆ" },
    ],
  },
  {
    name: "African",
    items: [
      { code: "sw-KE", label: "Swahili", native: "Kiswahili" },
      { code: "am-ET", label: "Amharic", native: "አማርኛ" },
      { code: "ha-NG", label: "Hausa", native: "Hausa" },
      { code: "yo-NG", label: "Yoruba", native: "Yorùbá" },
      { code: "ig-NG", label: "Igbo", native: "Igbo" },
      { code: "zu-ZA", label: "Zulu", native: "isiZulu" },
      { code: "af-ZA", label: "Afrikaans", native: "Afrikaans" },
    ],
  },
  {
    name: "European",
    items: [
      { code: "es-ES", label: "Spanish (Spain)", native: "Español (España)" },
      { code: "es-MX", label: "Spanish (Latin America)", native: "Español (LatAm)" },
      { code: "fr-FR", label: "French", native: "Français" },
      { code: "de-DE", label: "German", native: "Deutsch" },
      { code: "it-IT", label: "Italian", native: "Italiano" },
      { code: "pt-BR", label: "Portuguese (Brazil)", native: "Português (Brasil)" },
      { code: "pt-PT", label: "Portuguese (Portugal)", native: "Português (Portugal)" },
      { code: "nl-NL", label: "Dutch", native: "Nederlands" },
      { code: "pl-PL", label: "Polish", native: "Polski" },
      { code: "ru-RU", label: "Russian", native: "Русский" },
      { code: "uk-UA", label: "Ukrainian", native: "Українська" },
      { code: "tr-TR", label: "Turkish", native: "Türkçe" },
      { code: "el-GR", label: "Greek", native: "Ελληνικά" },
      { code: "ro-RO", label: "Romanian", native: "Română" },
      { code: "hu-HU", label: "Hungarian", native: "Magyar" },
      { code: "cs-CZ", label: "Czech", native: "Čeština" },
      { code: "sk-SK", label: "Slovak", native: "Slovenčina" },
      { code: "sv-SE", label: "Swedish", native: "Svenska" },
      { code: "no-NO", label: "Norwegian", native: "Norsk" },
      { code: "da-DK", label: "Danish", native: "Dansk" },
      { code: "fi-FI", label: "Finnish", native: "Suomi" },
      { code: "bg-BG", label: "Bulgarian", native: "Български" },
      { code: "hr-HR", label: "Croatian", native: "Hrvatski" },
      { code: "sr-RS", label: "Serbian", native: "Српски" },
    ],
  },
  {
    name: "Middle Eastern",
    items: [
      { code: "ar-SA", label: "Arabic (Standard)", native: "العربية" },
      { code: "ar-EG", label: "Arabic (Egypt)", native: "العربية (مصر)" },
      { code: "he-IL", label: "Hebrew", native: "עברית" },
      { code: "fa-IR", label: "Persian", native: "فارسی" },
    ],
  },
  {
    name: "East & Southeast Asian",
    items: [
      { code: "zh-CN", label: "Mandarin (Simplified)", native: "中文 (简体)" },
      { code: "zh-TW", label: "Mandarin (Traditional)", native: "中文 (繁體)" },
      { code: "ja-JP", label: "Japanese", native: "日本語" },
      { code: "ko-KR", label: "Korean", native: "한국어" },
      { code: "vi-VN", label: "Vietnamese", native: "Tiếng Việt" },
      { code: "th-TH", label: "Thai", native: "ไทย" },
      { code: "id-ID", label: "Indonesian", native: "Bahasa Indonesia" },
      { code: "ms-MY", label: "Malay", native: "Bahasa Melayu" },
      { code: "fil-PH", label: "Filipino", native: "Filipino" },
    ],
  },
];

export const ALL_LANGUAGES: Language[] = LANGUAGE_GROUPS.flatMap((g) => g.items);

export const TOTAL_LANGUAGE_COUNT = ALL_LANGUAGES.length;

export const findLanguage = (code: string): Language | undefined =>
  ALL_LANGUAGES.find((l) => l.code === code);
