import assert from "node:assert/strict";
import { describe, it } from "node:test";
import en from "../src/locales/en/common.json";
import ta from "../src/locales/ta/common.json";
import ml from "../src/locales/ml/common.json";
import te from "../src/locales/te/common.json";
import {
  LOCALE_META,
  SUPPORTED_LOCALES,
  flattenDictionaryKeys,
  resolveLocale,
  translate,
  type Locale,
} from "../src/lib/i18n";

const DICTS: Record<Locale, unknown> = { en, ta, ml, te };

function extractPlaceholders(str: string): string[] {
  const matches = str.match(/\{(\w+)\}/g) ?? [];
  return Array.from(new Set(matches)).sort();
}

function getValueAt(obj: unknown, key: string): string | null {
  let cur: unknown = obj;
  for (const part of key.split(".")) {
    if (!cur || typeof cur !== "object" || !(part in cur)) return null;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : null;
}

describe("Multilingual i18n dictionary integrity & fallback", () => {
  const enKeys = flattenDictionaryKeys(en);

  it("maintains 100% key parity across en, ta, ml, and te with non-empty values", () => {
    for (const locale of SUPPORTED_LOCALES) {
      const keys = flattenDictionaryKeys(DICTS[locale]);
      assert.deepEqual(keys, enKeys, `Locale "${locale}" keys do not match "en"`);
      for (const k of keys) {
        const val = getValueAt(DICTS[locale], k);
        assert.ok(val && val.trim().length > 0, `Empty translation for ${locale}:${k}`);
      }
    }
  });

  it("preserves exact interpolation placeholders across all 4 locales", () => {
    for (const k of enKeys) {
      const enVal = getValueAt(en, k)!;
      const expected = extractPlaceholders(enVal);
      for (const locale of ["ta", "ml", "te"] as const) {
        const val = getValueAt(DICTS[locale], k)!;
        const actual = extractPlaceholders(val);
        assert.deepEqual(actual, expected, `Placeholder mismatch at ${locale}:${k}`);
      }
    }
  });

  it("resolves cookies/tags safely and defaults to English on invalid values", () => {
    assert.equal(resolveLocale(undefined), "en");
    assert.equal(resolveLocale(""), "en");
    assert.equal(resolveLocale("fr"), "en");
    assert.equal(resolveLocale("ta-IN"), "ta");
    assert.equal(resolveLocale("ML"), "ml");
    assert.equal(resolveLocale("te-IN"), "te");
    assert.equal(resolveLocale("../etc"), "en");
  });

  it("interpolates variables, handles pluralization, and never emits raw keys or undefined", () => {
    assert.equal(translate("en", "explore.showingCount", { count: 1 }), "Showing 1 property");
    assert.equal(translate("en", "explore.showingCount", { count: 12 }), "Showing 12 properties");
    assert.equal(translate("ta", "explore.showingCount", { count: 12 }), "12 விடுதிகள் காட்டப்படுகின்றன");
    assert.equal(translate("ml", "explore.showingCount", { count: 12 }), "12 പ്രോപ്പർട്ടികൾ കാണിക്കുന്നു");
    assert.equal(translate("te", "explore.showingCount", { count: 12 }), "12 ప్రాపర్టీలు చూపిస్తున్నాము");
    assert.equal(translate("ta", "nonexistent.key"), "");
    assert.equal(LOCALE_META.ta.nativeName, "தமிழ்");
    assert.equal(LOCALE_META.ml.nativeName, "മലയാളം");
    assert.equal(LOCALE_META.te.nativeName, "తెలుగు");
    assert.equal(LOCALE_META.en.nativeName, "English");
  });
});
