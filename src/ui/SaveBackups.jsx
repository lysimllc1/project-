// Settings card: version of this build and protection for saved games (see ui/backup.js).
import { Card, Btn, Confirm } from './components.jsx';
import { toast, emit } from './store.js';
import { APP_NAME, APP_VERSION, APP_CHANNEL, BASELINE, BUILD } from '../version.js';
import { listBackups, backupNow, restoreBackup, allSavesFile, importAllSaves, downloadText } from './backup.js';
const { useState, useEffect } = React;

export function SaveBackups() {
  const [list, setList] = useState(null); const [err, setErr] = useState(''); const [conf, setConf] = useState(null);
  const refresh = () => listBackups().then(setList, e => setErr(String(e.message || e)));
  useEffect(() => { refresh(); }, []);
  const kb = n => (n / 1024).toFixed(0) + ' KB';
  return <Card title="Version and save backups">
    <p className="ds-version" data-testid="app-version"><b>{APP_NAME}</b> · v{APP_VERSION} · {APP_CHANNEL} · build {BUILD}</p>
    <p className="sub">Stable release: {BASELINE}. This preview keeps your saves in this browser and copies them to a backup the first time each new version starts.</p>
    <div className="row gap wrap">
      <Btn onClick={async () => { try { const r = await backupNow('manual'); toast(r.skipped ? r.msg : `Backup created (${r.slots} saved games).`, 'good'); refresh(); } catch (e) { toast('Backup failed: ' + (e.message || e), 'warn'); } }}>Back up now</Btn>
      <Btn kind="ghost" onClick={() => { const f = allSavesFile(); if (!f.slots) return toast('No saved games in this browser yet.', 'warn'); toast(downloadText(f.name, f.text) ? `Downloading ${f.slots} saved games.` : 'Download is blocked here.', 'good'); }}>Download all saves</Btn>
      <label className="btn ghost">Import saves file<input type="file" accept=".json,application/json" hidden onChange={async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { const r = await importAllSaves(await f.text()); toast(`Imported ${r.slots} saved games. Your previous saves were backed up first.`, 'good'); refresh(); emit(); } catch (x) { toast(x.message || String(x), 'warn'); } }} /></label>
    </div>
    {err ? <p className="neg">Backups are unavailable in this browser: {err}. Use Download all saves.</p> : !list ? <p className="sub">Loading backups…</p> : !list.length ? <p className="sub">No backups yet.</p> :
      <ul className="ds-backups" data-testid="backup-list">{list.map(b => <li key={b.id} className="row between gap"><span>{new Date(b.createdAt).toLocaleString()} · v{b.appVersion} · {b.reason} · {b.slots} saves · {kb(b.bytes)}</span><Btn kind="ghost sm" onClick={() => setConf(b)}>Restore</Btn></li>)}</ul>}
    {conf && <Confirm title="Restore this backup?" body={`Saved games from ${new Date(conf.createdAt).toLocaleString()} will replace the ones in this browser. The current saves are backed up first.`} yes="Restore" onNo={() => setConf(null)} onYes={async () => { const b = conf; setConf(null); try { const r = await restoreBackup(b.id); toast(`Restored ${r.slots} saved games. Load one from the slots above.`, 'good'); refresh(); emit(); } catch (e) { toast(e.message || String(e), 'warn'); } }} />}
  </Card>;
}
