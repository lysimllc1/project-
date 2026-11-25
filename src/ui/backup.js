// Save protection for the 4.0 migration.
// - On the first start of each app version, every local save (slots, metadata, autosave) is copied into
//   IndexedDB before anything can overwrite it. IndexedDB is used so the copy does not eat into the ~5 MB
//   localStorage quota that autosave needs.
// - Players can back up on demand, download every save as one file, restore a backup, or import such a file.
import { APP_VERSION } from '../version.js';

export const SAVE_PREFIX = 'dispatchsim.v3.';
const MARKER = 'dispatchsim.backup.lastVersion';
const DB = 'dispatchsim-backups', STORE = 'backups', KEEP = 10;

export function collectLocalSaves() {
  const keys = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(SAVE_PREFIX)) keys[k] = localStorage.getItem(k); } } catch { }
  return keys;
}
const slotCount = keys => Object.keys(keys).filter(k => k.startsWith(SAVE_PREFIX + 'slot.')).length;
const bytes = keys => Object.values(keys).reduce((a, v) => a + (v ? v.length : 0), 0);

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB is not available'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error);
  });
}
async function tx(mode, fn) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const t = db.transaction(STORE, mode), st = t.objectStore(STORE); let out;
      Promise.resolve(fn(st)).then(v => { out = v; });
      t.oncomplete = () => resolve(out); t.onerror = () => reject(t.error); t.onabort = () => reject(t.error);
    });
  } finally { db.close(); }
}
const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export async function listBackups() {
  const all = await tx('readonly', st => req(st.getAll()));
  return (all || []).map(b => ({ id: b.id, createdAt: b.createdAt, appVersion: b.appVersion, reason: b.reason, slots: slotCount(b.keys), bytes: bytes(b.keys) })).sort((a, b) => b.createdAt - a.createdAt);
}

export async function backupNow(reason = 'manual') {
  const keys = collectLocalSaves();
  if (!slotCount(keys)) return { ok: true, skipped: true, msg: 'No saved games in this browser yet.' };
  const rec = { id: `${Date.now()}-${reason}`, createdAt: Date.now(), appVersion: APP_VERSION, reason, keys };
  await tx('readwrite', st => req(st.put(rec)));
  // keep the newest KEEP backups, but never delete the oldest one (the state before the first 4.0 start)
  const list = await listBackups();
  const extra = list.slice(KEEP - 1, -1);
  if (extra.length) await tx('readwrite', st => Promise.all(extra.map(b => req(st.delete(b.id)))));
  return { ok: true, id: rec.id, slots: slotCount(keys) };
}

// Called once at startup, before the first autosave can run.
export async function backupOnStartup() {
  let last = null; try { last = localStorage.getItem(MARKER); } catch { return { ok: false, msg: 'storage blocked' }; }
  if (last === APP_VERSION) return { ok: true, skipped: true };
  const r = await backupNow('before-' + APP_VERSION);
  try { localStorage.setItem(MARKER, APP_VERSION); } catch { }
  return r;
}

export async function restoreBackup(id) {
  const b = await tx('readonly', st => req(st.get(id)));
  if (!b) throw new Error('Backup not found');
  await backupNow('before-restore');
  for (const [k, v] of Object.entries(b.keys)) localStorage.setItem(k, v);
  return { ok: true, slots: slotCount(b.keys) };
}

export function allSavesFile() {
  const keys = collectLocalSaves();
  return { name: `dispatchsim-all-saves-${new Date().toISOString().slice(0, 10)}.json`, text: JSON.stringify({ format: 'dispatchsim-saves', formatVersion: 1, appVersion: APP_VERSION, exportedAt: new Date().toISOString(), keys }), slots: slotCount(keys) };
}
export async function importAllSaves(text) {
  const d = JSON.parse(text);
  if (d?.format !== 'dispatchsim-saves' || typeof d.keys !== 'object') throw new Error('This is not a DispatchSim saves file.');
  const entries = Object.entries(d.keys).filter(([k, v]) => k.startsWith(SAVE_PREFIX) && typeof v === 'string');
  await backupNow('before-import');
  for (const [k, v] of entries) localStorage.setItem(k, v);
  return { ok: true, slots: entries.filter(([k]) => k.startsWith(SAVE_PREFIX + 'slot.')).length };
}

// Offer a text file to the player. Works in normal browsers (local file, GitHub Pages); returns false if blocked.
export function downloadText(name, text) {
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000); return true;
  } catch { return false; }
}
