import { createContext, useContext, useState, type ReactNode } from 'react';
import { phrases } from './scriptCopy';
const languages = ['English', 'Hindi', 'Hinglish'] as const;
export type Language = (typeof languages)[number];
const key = 'creatorpilot.scriptLanguage';
function read(): Language {
  try {
    return languages.find((l) => l === localStorage.getItem(key)) ?? 'English';
  } catch {
    return 'English';
  }
}
const Context = createContext<{ language: Language; select: (language: Language) => void }>({
  language: 'English',
  select: () => {},
});
export function ScriptLanguages({ children }: { children: ReactNode }) {
  const [language, set] = useState(read);
  function select(next: Language) {
    set(next);
    try {
      localStorage.setItem(key, next);
    } catch {
      /* Keep the preference in memory. */
    }
  }
  return <Context.Provider value={{ language, select }}>{children}</Context.Provider>;
}
export function useCopy() {
  const { language } = useContext(Context);
  const lang = language === 'English' ? 'en' : language === 'Hindi' ? 'hi' : 'hi-Latn';
  function t(english: string) {
    if (language === 'English') return english;
    return phrases[english]?.[language === 'Hindi' ? 0 : 1] ?? english;
  }
  return { language, lang, t };
}
export function LanguagePicker({ disabled = false }: { disabled?: boolean }) {
  const { language, select } = useContext(Context);
  const { lang, t } = useCopy();
  return (
    <label className="xp-language" lang={lang}>
      <svg
        viewBox="0 0 24 24"
        width="18"
        height="18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <ellipse cx="12" cy="12" rx="4" ry="9" />
        <path d="M3 12h18" />
      </svg>
      <select
        aria-label={t('Script interface language')}
        value={language}
        disabled={disabled}
        onChange={(e) => select(e.target.value as Language)}
      >
        <option value="English" lang="en">
          English
        </option>
        <option value="Hindi" lang="hi">
          हिन्दी
        </option>
        <option value="Hinglish" lang="hi-Latn">
          Hinglish
        </option>
      </select>
    </label>
  );
}
