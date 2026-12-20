"use client";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { FiGlobe, FiSearch } from "react-icons/fi";
import Sheet from "./Sheet";

// Indian languages the Google Translate website widget supports.
// [code, English name, the language's own name, short label for the header]
export const LANGUAGES = [
  ["en", "English", "English", "EN"],
  ["hi", "Hindi", "हिन्दी", "HI"],
  ["bn", "Bengali", "বাংলা", "BN"],
  ["as", "Assamese", "অসমীয়া", "AS"],
  ["bho", "Bhojpuri", "भोजपुरी", "BHO"],
  ["doi", "Dogri", "डोगरी", "DOI"],
  ["gu", "Gujarati", "ગુજરાતી", "GU"],
  ["gom", "Konkani", "कोंकणी", "GOM"],
  ["kn", "Kannada", "ಕನ್ನಡ", "KN"],
  ["mai", "Maithili", "मैथिली", "MAI"],
  ["ml", "Malayalam", "മലയാളം", "ML"],
  ["mni-Mtei", "Manipuri", "মৈতৈলোন্", "MNI"],
  ["mr", "Marathi", "मराठी", "MR"],
  ["lus", "Mizo", "Mizo ṭawng", "LUS"],
  ["ne", "Nepali", "नेपाली", "NE"],
  ["or", "Odia", "ଓଡ଼ିଆ", "OR"],
  ["pa", "Punjabi", "ਪੰਜਾਬੀ", "PA"],
  ["sa", "Sanskrit", "संस्कृतम्", "SA"],
  ["sd", "Sindhi", "سنڌي", "SD"],
  ["ta", "Tamil", "தமிழ்", "TA"],
  ["te", "Telugu", "తెలుగు", "TE"],
  ["ur", "Urdu", "اردو", "UR"],
].map(([code, name, own, short]) => ({ code, name, own, short }));

const INCLUDED = LANGUAGES.map((l) => l.code).join(",");

let widgetPromise = null;
function loadWidget() {
  if (widgetPromise) return widgetPromise;
  widgetPromise = new Promise((resolve) => {
    if (window.google?.translate?.TranslateElement) return resolve();
    let root = document.getElementById("gef-google-translate-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "gef-google-translate-root";
      root.style.display = "none";
      document.body.appendChild(root);
    }
    window.googleTranslateElementInit = () => {
      // eslint-disable-next-line no-new
      new window.google.translate.TranslateElement(
        { pageLanguage: "en", includedLanguages: INCLUDED, autoDisplay: false },
        "gef-google-translate-root",
      );
      resolve();
    };
    const script = document.createElement("script");
    script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    script.async = true;
    document.body.appendChild(script);
  });
  return widgetPromise;
}

function readCookieLang() {
  const m = document.cookie.match(/(?:^|;\s*)googtrans=\/[^/]*\/([^;]+)/);
  return m ? decodeURIComponent(m[1]) : "en";
}

function clearCookieLang() {
  const host = window.location.hostname;
  const expire = "expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  document.cookie = `googtrans=; ${expire}`;
  document.cookie = `googtrans=; ${expire}; domain=${host}`;
  document.cookie = `googtrans=; ${expire}; domain=.${host.replace(/^www\./, "")}`;
}

// Google's hidden <select> appears before its language list is filled in, and the
// first change event is sometimes ignored. Wait for this language's option, pick it,
// and pick it once more if the page has not started translating.
function applyLanguage(code) {
  let tries = 0;
  const pick = (combo) => {
    combo.value = code;
    combo.dispatchEvent(new Event("change"));
  };
  const translated = () => /\btranslated-(ltr|rtl)\b/.test(document.documentElement.className);
  const attempt = () => {
    const combo = document.querySelector("select.goog-te-combo");
    const ready = combo && [...combo.options].some((o) => o.value === code);
    if (!ready) {
      if (tries++ < 60) setTimeout(attempt, 150);
      return;
    }
    pick(combo);
    setTimeout(() => {
      if (!translated()) pick(combo);
    }, 900);
  };
  attempt();
}

const LanguageContext = createContext(null);

// One Language sheet for the whole app; any Translate button opens it.
export function LanguageProvider({ children }) {
  const [lang, setLang] = useState("en");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const saved = readCookieLang();
    setLang(saved);
    // A translated page has to load the widget straight away to stay translated.
    if (saved !== "en") loadWidget();
  }, []);

  const choose = useCallback((code) => {
    setOpen(false);
    setQuery("");
    if (code === readCookieLang()) return;
    setLang(code);
    if (code === "en") {
      clearCookieLang();
      window.location.reload();
      return;
    }
    loadWidget().then(() => applyLanguage(code));
  }, []);

  const value = useMemo(
    () => ({ lang, current: LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0], openSheet: () => setOpen(true) }),
    [lang],
  );

  const q = query.trim().toLowerCase();
  const shown = q ? LANGUAGES.filter((l) => l.name.toLowerCase().includes(q) || l.own.toLowerCase().includes(q)) : LANGUAGES;

  return (
    <LanguageContext.Provider value={value}>
      {children}
      <Sheet open={open} onClose={() => setOpen(false)} title="Language" width={760}>
        <div className="g-input-wrap notranslate">
          <span className="g-input-wrap__lead">
            <FiSearch size={18} />
          </span>
          <input
            className="g-input g-input--lead"
            type="search"
            placeholder="Search languages"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search languages"
          />
        </div>
        <p className="g-small g-muted">Translates every page with Google Translate.</p>
        <div className="g-lang-list notranslate" role="radiogroup" aria-label="Language">
          {shown.map((l) => {
            const on = l.code === lang;
            return (
              <button
                key={l.code}
                type="button"
                role="radio"
                aria-checked={on}
                className={`g-lang ${on ? "is-on" : ""}`}
                onClick={() => choose(l.code)}
                lang={l.code}
              >
                <span className="g-lang__name">{l.name}</span>
                {l.own !== l.name ? <span className="g-lang__own">{l.own}</span> : null}
                <span className="g-radio" aria-hidden="true" />
              </button>
            );
          })}
          {shown.length === 0 ? <p className="g-empty">No language matches “{query}”.</p> : null}
        </div>
      </Sheet>
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

// Header button: a small "Translate" title with a globe and the language under it.
export default function TranslateButton() {
  const ctx = useLanguage();
  if (!ctx) return null;
  return (
    <button
      type="button"
      className="g-tool g-translate notranslate"
      onClick={ctx.openSheet}
      aria-label={`Translate. Current language: ${ctx.current.name}`}
    >
      <span className="g-translate__title">Translate</span>
      <span className="g-translate__lang">
        <FiGlobe size={12} strokeWidth={1.6} aria-hidden="true" />
        {ctx.current.short}
      </span>
    </button>
  );
}
