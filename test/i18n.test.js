import { KEYS, CORE } from '../src/i18n/core.js';
import { LANGS, coverage } from '../src/i18n/index.js';
import { GLOSSARY } from '../src/data/glossary.js';
import { PHRASES } from '../src/data/academy.js';
for (const l of LANGS) { const n = CORE[l.id].split('\n').length; console.log(l.id, 'core', n, n === KEYS.length ? 'OK' : 'MISMATCH', 'coverage', coverage(l.id) + '%', 'glossary', Object.values(GLOSSARY).filter(g => g[l.id]).length + '/' + Object.keys(GLOSSARY).length, 'phrases', PHRASES.filter(p => p[l.id]).length + '/' + PHRASES.length); }
