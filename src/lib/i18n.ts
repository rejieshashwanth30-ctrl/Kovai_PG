import en from "@/locales/en/common.json";
import ta from "@/locales/ta/common.json";
import ml from "@/locales/ml/common.json";
import te from "@/locales/te/common.json";

export const SUPPORTED_LOCALES = ["en", "ta", "ml", "te"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE_NAME = "kovai_pg_lang";

export interface LocaleMeta {
  code: Locale;
  /** Always written in the language's own script inside the selector */
  nativeName: string;
  /** Ultra-compact label shown beside the mobile logo so 320px headers never clip */
  mobileLabel: string;
  htmlLang: string;
  ogLocale: string;
}

export const LOCALE_META: Record<Locale, LocaleMeta> = {
  en: {
    code: "en",
    nativeName: "English",
    mobileLabel: "EN",
    htmlLang: "en",
    ogLocale: "en_IN",
  },
  ta: {
    code: "ta",
    nativeName: "தமிழ்",
    mobileLabel: "தமிழ்",
    htmlLang: "ta",
    ogLocale: "ta_IN",
  },
  ml: {
    code: "ml",
    nativeName: "മലയാളം",
    mobileLabel: "ML",
    htmlLang: "ml",
    ogLocale: "ml_IN",
  },
  te: {
    code: "te",
    nativeName: "తెలుగు",
    mobileLabel: "TE",
    htmlLang: "te",
    ogLocale: "te_IN",
  },
};

export type Dictionary = typeof en;

const DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  ta: ta as Dictionary,
  ml: ml as Dictionary,
  te: te as Dictionary,
};

export function isSupportedLocale(value: string | null | undefined): value is Locale {
  if (!value) return false;
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Safely parses a cookie/raw locale string, falling back strictly to English.
 * Never throws or accepts untrusted values.
 */
export function resolveLocale(raw: string | null | undefined): Locale {
  if (!raw) return DEFAULT_LOCALE;
  const cleaned = raw.trim().toLowerCase().split("-")[0];
  return isSupportedLocale(cleaned) ? cleaned : DEFAULT_LOCALE;
}

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale] ?? DICTIONARIES.en;
}

function lookupPath(obj: unknown, key: string): string | null {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (!current || typeof current !== "object" || !(part in current)) {
      return null;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return typeof current === "string" ? current : null;
}

export type TranslationVars = Record<string, string | number | null | undefined>;

/**
 * Translates a dot-notation key with:
 * - Automatic English fallback (never renders undefined, blank, or raw key)
 * - Optional singular/plural resolution when `vars.count` is passed (`key_one` / `key_other`)
 * - `{placeholder}` interpolation
 */
export function translate(
  locale: Locale,
  key: string,
  vars?: TranslationVars
): string {
  const targetDict = DICTIONARIES[locale] ?? DICTIONARIES.en;
  const fallbackDict = DICTIONARIES.en;

  const resolveKey = (k: string): string | null => {
    const val = lookupPath(targetDict, k);
    if (val !== null) return val;
    const fb = lookupPath(fallbackDict, k);
    if (fb !== null) {
      if (process.env.NODE_ENV === "development" && locale !== "en") {
        console.warn(`[i18n] Missing "${k}" for locale "${locale}" — falling back to "en".`);
      }
      return fb;
    }
    return null;
  };

  let template: string | null = null;
  if (vars && typeof vars.count === "number") {
    const pluralSuffix = vars.count === 1 ? "_one" : "_other";
    template = resolveKey(`${key}${pluralSuffix}`);
  }
  if (template === null) {
    template = resolveKey(key);
  }
  if (template === null) {
    return "";
  }

  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    const val = vars[name];
    return val === null || val === undefined ? "" : String(val);
  });
}

/**
 * Collects every leaf dot-path key in a locale dictionary (used by tests).
 */
export function flattenDictionaryKeys(obj: unknown, prefix = ""): string[] {
  if (!obj || typeof obj !== "object") return [];
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") {
      keys.push(next);
    } else if (v && typeof v === "object") {
      keys.push(...flattenDictionaryKeys(v, next));
    }
  }
  return keys.sort();
}
