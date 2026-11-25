// Localization system: t(key, vars) with English fallback, RTL support and coverage stats.
import { KEYS, CORE } from './core.js';
import { EXT } from './ext.js';

export const LANGS = [
  { id: 'en', name: 'English', native: 'English' }, { id: 'uk', name: 'Ukrainian', native: 'Українська' }, { id: 'es', name: 'Spanish', native: 'Español' },
  { id: 'ru', name: 'Russian', native: 'Русский' }, { id: 'pl', name: 'Polish', native: 'Polski' }, { id: 'de', name: 'German', native: 'Deutsch' },
  { id: 'fr', name: 'French', native: 'Français' }, { id: 'pt', name: 'Portuguese', native: 'Português' }, { id: 'hi', name: 'Hindi', native: 'हिन्दी' },
  { id: 'zh', name: 'Mandarin Chinese', native: '中文' }, { id: 'ar', name: 'Arabic', native: 'العربية', rtl: true }, { id: 'tr', name: 'Turkish', native: 'Türkçe' },
];
const DICT = {};
for (const l of LANGS) {
  const lines = (CORE[l.id] || '').split('\n'); const d = {};
  if (lines.length !== KEYS.length && CORE[l.id]) console.warn(`i18n: ${l.id} has ${lines.length} core lines, expected ${KEYS.length}`);
  KEYS.forEach((k, i) => { if (lines[i] && lines[i].trim()) d[k] = lines[i].trim(); });
  Object.assign(d, EXT[l.id] || {});
  DICT[l.id] = d;
}
let LANG = 'en';
export const setLang = l => { LANG = DICT[l] ? l : 'en'; if (typeof document !== 'undefined') { document.documentElement.lang = LANG; document.documentElement.dir = isRtl(LANG) ? 'rtl' : 'ltr'; } };
export const getLang = () => LANG;
export const isRtl = l => !!LANGS.find(x => x.id === l)?.rtl;
export function t(key, vars) {
  let s = DICT[LANG][key] ?? DICT.en[key] ?? key;
  if (vars) for (const k in vars) s = s.replace(new RegExp(`\\{${k}\\}`, 'g'), vars[k]);
  return s;
}
export const tl = (lang, key) => DICT[lang]?.[key] ?? DICT.en[key] ?? key;
export const has = (lang, key) => DICT[lang]?.[key] != null;
export function coverage(lang) { const all = Object.keys(DICT.en); const n = all.filter(k => DICT[lang][k] != null).length; return Math.round(n / all.length * 100); }
// Pick localized content from {en, uk, ...} objects with English fallback.
export const L = obj => obj ? (obj[LANG] ?? obj.en) : '';
export const Lhas = obj => !!obj && obj[LANG] != null;
