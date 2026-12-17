import { dict, type Key } from '../data/i18n'

export type Lang = 'en' | 'de'

/** The current page language. */
export function lang(): Lang {
  return document.documentElement.lang === 'de' ? 'de' : 'en'
}

/** Switches between English and German, remembers the choice and tells the other scripts. */
export function toggleLang() {
  const next: Lang = lang() === 'en' ? 'de' : 'en'
  document.documentElement.lang = next
  try {
    localStorage.setItem('lang', next)
  } catch {}
  window.dispatchEvent(new CustomEvent('lang:change'))
}

/**
 * Builds an element with the text in both languages. CSS shows only the one of the current language,
 * so switching doesn't need to rebuild the page.
 */
export function bi(key: Key) {
  const wrap = document.createElement('span')
  for (const l of ['en', 'de'] as const) {
    const s = document.createElement('span')
    s.dataset.l = l
    s.textContent = dict[l][key]
    wrap.append(s)
  }
  return wrap
}
