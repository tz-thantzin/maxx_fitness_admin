import { Children, createContext, useCallback, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { en } from './en'
import { my } from './my'

export type Language = 'en' | 'my'
export type MessageKey = keyof typeof en
type Translate = (key: MessageKey, values?: Record<string, string | number>) => string
const preferenceKey = 'maxx-language'
const dictionaries = { en, my }
const LocaleContext = createContext<{
  language: Language
  setLanguage: (language: Language) => void
  t: Translate
  translateText: (message: ReactNode) => ReactNode
} | null>(null)

function initialLanguage(): Language {
  try {
    const preference = localStorage.getItem(preferenceKey)
    if (preference === 'en' || preference === 'my') return preference
  } catch { /* Storage can be unavailable in private browsing. */ }
  const preferred = navigator.languages.find((locale) => /^(en|my)(-|$)/i.test(locale))
  return preferred?.startsWith('my') ? 'my' : 'en'
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(initialLanguage)
  useEffect(() => {
    document.documentElement.lang = language
    try { localStorage.setItem(preferenceKey, language) } catch { /* Keep the current session preference. */ }
  }, [language])
  const t = useCallback<Translate>((key, values = {}) =>
    dictionaries[language][key].replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match)), [language])
  const translateText = (content: ReactNode) => Children.map(content, (value) =>
    typeof value === 'string' && Object.hasOwn(en, value) ? t(value as MessageKey) : value)
  return <LocaleContext.Provider value={{ language, setLanguage, t, translateText }}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  const locale = useContext(LocaleContext)
  if (!locale) throw new Error('Locale provider is missing.')
  return locale
}

export function LanguageSelect() {
  const { language, setLanguage, t } = useLocale()
  return <div className="locale-select">
    <select aria-label={t('Language')} value={language} onChange={(event) => setLanguage(event.target.value === 'my' ? 'my' : 'en')}>
      <option value="en" lang="en">English</option>
      <option value="my" lang="my">မြန်မာ</option>
    </select>
  </div>
}
