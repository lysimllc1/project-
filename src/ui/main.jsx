import { App } from './App.jsx';
import { getS, setS } from './store.js';
import { serialize, deserialize } from '../engine/sim.js';
import { fire, examFinish } from '../engine/career.js';
import { emit } from './store.js';
import { backupOnStartup } from './backup.js';
import { APP_VERSION, BUILD } from '../version.js';
// Copy existing saves to IndexedDB before the first autosave of a new version can overwrite anything.
window.__dsBackup = backupOnStartup().catch(e => ({ ok: false, msg: String(e?.message || e) }));
try { document.documentElement.dataset.version = APP_VERSION + '+' + BUILD; } catch { }
// Keep the running career across live artifact updates (viewer hot-reload hook, absent outside claude.ai).
const start = data => {
  try { if (data && data.save && !getS()) setS(deserialize(data.save)); } catch (e) { console.warn('hot restore failed', e); }
  ReactDOM.createRoot(document.getElementById('root')).render(<App />);
};
try { window.claude?.hot?.snapshot?.(() => ({ save: getS() ? serialize(getS()) : null })); } catch { }
try { window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {}); } catch { start({}); }
// Developer hook for automated tests only (local file with ?debug).
if (/[?&]debug/.test(location.search)) window.__ds = { getS, fire: r => { fire(getS(), r); emit(); }, exam: () => { examFinish(getS()); emit(); } };
