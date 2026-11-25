# One-time Phase 0 port: applies the 3.4.1 hand edits (made inside the shipped bundle) to the source tree.
# Each replacement must match exactly once, otherwise the script stops.
import json, re, sys, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
NEW = sys.argv[1]  # esbuild-formatted 3.4.1 script, used only to copy long Ukrainian strings exactly
nl = open(NEW, encoding='utf-8').read().split('\n')
dec = lambda s: json.loads('"' + s + '"')

def patch(rel, pairs):
    p = os.path.join(ROOT, rel); s = open(p, encoding='utf-8').read()
    for old, new in pairs:
        n = s.count(old)
        if n != 1: sys.exit(f'{rel}: expected 1 match, found {n}: {old[:90]!r}')
        s = s.replace(old, new)
    open(p, 'w', encoding='utf-8').write(s); print('patched', rel, len(pairs))

# A. postMsg: unread counter tolerant of missing field, lastActivity (real clock) for thread sorting
patch('src/engine/core.js', [
 ("th.unread++;\n  th.last = S.t;", "th.unread = (th.unread || 0) + 1;\n  th.last = S.t; th.lastActivity = Date.now();"),
])
# B. driver brain: questions about rest/feelings answer with status; only imperative sentences start a rest
q_uk = 'як ти|чи потрібно|чи треба|відпочинок\\?'
patch('src/engine/agents.js', [
 ("  if (RX.rest.test(q)) { const r = api.startRest(d);",
  "  if ((RX.rest.test(q) || RX.feel.test(q)) && (/\\?|\\b(do you|are you|how|can you|would you|need rest)\\b/i.test(q) || /" + q_uk + "/i.test(q))) {\n"
  "    const l = hosLeft(d.hos, S.t), n = Math.max(0, Math.min(l.drive, l.window, l.cycle, l.breakIn)).toFixed(1);\n"
  "    return (d.stats.fatigue >= 75 || !canDrive(d.hos, S.t) ? 'I need a break before driving further.' : 'I am feeling fine.') + ' Available driving before the next limit: ' + n + ' hours.';\n"
  "  }\n"
  "  if (RX.rest.test(q) && /^(?:please\\s+)?(?:take|start|go|stop|park|shut|get|rest|sleep)\\b/i.test(q)) { const r = api.startRest(d);"),
])
# C. queued reply is dropped if the game was replaced meanwhile
patch('src/ui/store.js', [
 ("    th.typing = false;\n    postMsg(S, th.id, 'them', text, { ai, scripted: !ai });",
  "    th.typing = false;\n    if (p.S === S) postMsg(S, th.id, 'them', text, { ai, scripted: !ai });"),
])
# D. go('messages') without a thread opens the list, not the last thread
patch('src/ui/components.jsx', [
 ("act(S => { S.ui.tab = tab; Object.assign(S.ui, extra);",
  "act(S => { S.ui.tab = tab; if (tab === 'messages' && !Object.prototype.hasOwnProperty.call(extra, 'openThread')) S.ui.openThread = null; Object.assign(S.ui, extra);"),
])
# E. Dashboard: compact Leaflet map inside an error boundary
patch('src/ui/pages/Dashboard.jsx', [
 ("import { Tutorial } from './Academy.jsx';", "import { Tutorial } from './Academy.jsx';\nimport { DSRealMap } from '../v341/atlas.js';\nimport { DSBoundary } from '../v341/boundary.js';"),
 ('  return <div className="page dash">', '  return <div className="page dash"><DSBoundary><DSRealMap compact /></DSBoundary>'),
])
# F. Load Board mentor
patch('src/ui/pages/LoadBoard.jsx', [
 ("import { PHRASES } from '../../data/academy.js';", "import { PHRASES } from '../../data/academy.js';\nimport { DSMentor } from '../v341/mentor.js';"),
 ('    <div className="lb-main">', '    <div className="lb-main"><DSMentor rows={rows} tr={tr} open={open} />'),
])
# G. Offline map: hot zones layer and zone guide
patch('src/ui/pages/MapView.jsx', [
 ("const STATIC = (() => ({", "export const STATIC = (() => ({"),
 ("import { hav } from '../../engine/util.js';", "import { hav } from '../../engine/util.js';\nimport { DSHotMap, DSZoneGuide } from '../v341/atlas.js';"),
 ("const [tab, setTab] = useState('truck');", "const [tab, setTab] = useState('truck'); const [hot, setHot] = useState(false); const [zone, setZone] = useState('WI');"),
 ("{h.n.split(' ')[0]}</text>)}", "{h.n.split(' ')[0]}</text>)}\n        {hot && <DSHotMap onPick={setZone} zoom={zoom} />}"),
 ('    <aside className="map-side">', '    <aside className="map-side">{hot && <DSZoneGuide selected={zone} onPick={setZone} />}'),
])
s = open(os.path.join(ROOT, 'src/ui/pages/MapView.jsx'), encoding='utf-8').read()
m = re.search(r"t\('reset'\)\}?</Btn>", s)
if not m: sys.exit('MapView reset button not found')
patch('src/ui/pages/MapView.jsx', [(m.group(0), m.group(0) + "<button onClick={() => setHot(v => !v)} className={hot ? 'on' : ''}>Hot zones</button>")])

# H. Messages + Chat
uk_note = dec(re.search(r'getLang\(\) === "uk" \? "(\\u0410\\u0432\\u0442[^"]*)" : "Auto-translation', '\n'.join(nl)).group(1))
patch('src/ui/pages/Messages.jsx', [
 ("import { GLOSSARY } from '../../data/glossary.js';", "import { GLOSSARY } from '../../data/glossary.js';\nimport { DSLocalized, dsTranslate } from '../v341/localize.js';\nimport { dsPortraits } from '../v341/portraits.js';\nimport { dsRole, DSStage } from '../v341/stage.js';"),
 (".sort((a, b) => (b.last || 0) - (a.last || 0))", ".sort((a, b) => (b.lastActivity || 0) - (a.lastActivity || 0) || (b.last || 0) - (a.last || 0))"),
 ("className={cx('th', th.id === S.ui.openThread && 'on')}", "className={cx('th', th.id === S.ui.openThread && 'on', th.unread > 0 && 'ds-unread')}"),
 ("<span className=\"av\">{th.name.split(' ').map(x => x[0]).slice(0, 2).join('')}<i", "<span className=\"av ds-av\"><img src={dsPortraits[dsRole(th)]} alt=\"\" /><i"),
 ("last ? (last.from === 'me' ? 'You: ' : '') + last.text : th.sub", "last ? last.from === 'me' ? 'You: ' + last.text : <DSLocalized text={last.text} /> : th.sub"),
 ('<span className="badge">{th.unread}</span>', '<span className="badge ds-unread-count">{th.unread}</span>'),
 ("  useEffect(() => { if (th.unread) act(() => { th.unread = 0; }); }, [th.msgs.length]);\n", ""),
])
s = open(os.path.join(ROOT, 'src/ui/pages/Messages.jsx'), encoding='utf-8').read()
a = s.index('  const translate = async m => {\n'); b = s.index('  };\n', a) + 5
old_tr = s[a:b]
patch('src/ui/pages/Messages.jsx', [
 (old_tr, "  const translate = async m => {\n    const value = await dsTranslate(m.text, getLang());\n    setTr(x => ({ ...x, [m.id]: value }));\n  };\n"),
 ("<i className={'pdot inline ' + dot(pr.st)} />{pr.label} · {th.sub}", "<i className={'pdot inline ' + dot(pr.st)} /><DSLocalized text={pr.label} /> · {th.sub}"),
 ("    </header>\n    <div className=\"ai-note sub\">{AI.mode === 'claude' ? '✦ ' + t('aiOn') : '⚙ ' + t('scripted')}</div>",
  "    </header>\n    <DSStage key={th.id} th={th} onDictate={v => setText(x => (x ? x + ' ' : '') + v)} />\n    <div className=\"ai-note sub\">{AI.mode === 'claude' ? '✦ ' + t('aiOn') : '⚙ ' + t('scripted')}</div>\n"
  "    {getLang() !== 'en' && <div className=\"sub\" style={{ padding: '4px 12px' }}>{getLang() === 'uk' ? " + json.dumps(uk_note, ensure_ascii=False) + " : 'Auto-translation: local dictionary + Google Translate (internet required). Both sides are translated; unknown phrases are sent to the translation service.'}</div>}"),
 ('        <div className="bub-t">{m.text}</div>\n        {tr[m.id] && <div className="bub-tr">{tr[m.id]}</div>}\n', '        <div className="bub-t"><DSLocalized text={m.text} dual /></div>\n'),
 ('title="Phrased by Claude; facts from the simulation"', 'title="AI phrasing; facts from the simulation"'),
 ("{m.from === 'them' && getLang() !== 'en' && <button className=\"lnk\" onClick={() => translate(m)}>{t('translate')}</button>}{m.from === 'them' && getLang() === 'en' && S.cfg.bilingual && <button className=\"lnk\" onClick={() => translate(m)}>{t('translate')}</button>}", ""),
])
# I. Coach
patch('src/ui/pages/Career.jsx', [
 ("if (!a) a = answerOffline(S, v); act(s => s.coachLog.push({ from: 'coach', text: a, ai }));", "if (!a) a = answerOffline(S, v); if (getS() === S) act(s => s.coachLog.push({ from: 'coach', text: a, ai }));"),
 ("'✦ Answers by Claude (via claude.ai) using your simulation state.'", "'✦ AI answers using your simulation state.'"),
 ("Not AI. Enable Claude in Settings for open-ended answers.", "Not AI. Connect your AI server in Settings for open-ended answers."),
])
# J. Wizard + Settings
L = nl[3624]
desc = re.findall(r'(\w+): getLang\(\) === "uk" \? "((?:[^"\\]|\\.)*)" : "((?:[^"\\]|\\.)*)"', L)
if len(desc) != 6: sys.exit('desc parse')
desc_js = '{ ' + ', '.join(f"{k}: getLang() === 'uk' ? {json.dumps(dec(u), ensure_ascii=False)} : {json.dumps(dec(e))}" for k, u, e in desc) + ' }'
mgr = re.search(r'getLang\(\) === "uk" \? (\{ direct: [^}]*\})\[c\.mgr\.style\]', nl[3625]).group(1)
mgr_js = '{ ' + ', '.join(f"{k}: {json.dumps(dec(v), ensure_ascii=False)}" for k, v in re.findall(r'(\w+): "((?:[^"\\]|\\.)*)"', mgr)) + ' }'
s = open(os.path.join(ROOT, 'src/ui/pages/System.jsx'), encoding='utf-8').read()
a = s.index('  const desc = {'); b = s.index('};', a) + 2
patch('src/ui/pages/System.jsx', [
 (s[a:b], '  const desc = ' + desc_js + ';'),
 ('<Field label="Your name">', "<Field label={getLang() === 'uk' ? 'Твоє ім’я' : 'Your name'}>"),
 ("{c.name} · {c.mgr.style} manager</option>", "{c.name} · {getLang() === 'uk' ? " + mgr_js + "[c.mgr.style] || c.mgr.style : c.mgr.style}{getLang() === 'uk' ? ' менеджер' : ' manager'}</option>"),
 ("import { ReportView, Interview } from './Career.jsx';", "import { ReportView, Interview } from './Career.jsx';\nimport { V2AISettings } from '../v341/aisettings.js';"),
 ("<h1>{t('nav.settings')}</h1>", "<h1>{t('nav.settings')}</h1><V2AISettings />"),
 ("onChange={() => set('ai', 'claude')} /> {t('claude')} {", "onChange={() => set('ai', 'claude')} /> {getLang() === 'uk' ? 'AI через сервер' : 'AI via server'} {"),
])
# K. App
patch('src/ui/App.jsx', [
 ("import { Events, EventModal, Wizard, EndScreen, Settings } from './pages/System.jsx';",
  "import { Events, EventModal, Wizard, EndScreen, Settings } from './pages/System.jsx';\nimport { DSRealMap } from './v341/atlas.js';\nimport { DSBoundary } from './v341/boundary.js';\nimport { DSLocalized } from './v341/localize.js';"),
 ("drivers: Drivers, map: MapView,", "drivers: Drivers, map: DSRealMap, offlineMap: MapView,"),
 ('<Page onNew={() => setWiz(true)} />', '<DSBoundary key={S.ui.tab}><Page onNew={() => setWiz(true)} /></DSBoundary>'),
 ('<span className="grow">{n.text}<span', '<span className="grow"><DSLocalized text={n.text} /><span'),
])
