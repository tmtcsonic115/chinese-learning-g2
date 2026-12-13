// drive-fb-sync.js — 獨立 Google 帳號多人版同步模組（資料完全存在登入者自己的 Google 雲端硬碟「作業監視器」資料夾）
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';

export const FIREBASE_CONFIG = {
  apiKey: "AIzaSyB84m8GGRlBHVO4O88DX9X953DZY61LwFs",
  authDomain: "hinese-learning-g2-new.firebaseapp.com",
  projectId: "hinese-learning-g2-new",
  storageBucket: "hinese-learning-g2-new.firebasestorage.app",
  messagingSenderId: "637074808222",
  appId: "1:637074808222:web:919abe95414aaf66ea8a8f"
};

const app = initializeApp(FIREBASE_CONFIG);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.setCustomParameters({ prompt: 'select_account' });

const LS_TOKEN = 'gy-gd-tok';
const FOLDER_NAME = '作業監視器';
let folderIdCache = null;
const fileIdCache = new Map();
const lastJsonCache = new Map();
const writeQueues = new Map();
let tokenExpiredWarned = false;

function saveDriveToken(token, expiresInSec = 3500) {
  if (!token) return;
  tokenExpiredWarned = false;
  const obj = JSON.stringify({ token, exp: Date.now() + expiresInSec * 1000 });
  try { sessionStorage.setItem(LS_TOKEN, obj); } catch (e) {}
  try { localStorage.setItem(LS_TOKEN, obj); } catch (e) {}
  if (window.gyDrive && window.gyDrive.setDriveToken) {
    try { window.gyDrive.setDriveToken(token, expiresInSec); } catch (e) {}
  }
}

function getDriveToken() {
  try {
    const raw = sessionStorage.getItem(LS_TOKEN) || localStorage.getItem(LS_TOKEN);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || !obj.token) return null;
    if (obj.exp && Date.now() > obj.exp - 60000) return null;
    return obj.token;
  } catch (e) {
    return null;
  }
}

function captureDriveToken(result) {
  try {
    const cred = GoogleAuthProvider.credentialFromResult(result);
    const token = cred && cred.accessToken;
    if (token) saveDriveToken(token, 3500);
  } catch (e) {}
}

setPersistence(auth, browserLocalPersistence).catch(() => {});
getRedirectResult(auth).then((res) => {
  if (res) {
    captureDriveToken(res);
    schedulePoll(300);
  }
}).catch((err) => {
  if (err && err.code) {
    window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
  }
});

// ---------- IndexedDB 照片本機儲存 ----------
const IDB_NAME = 'hw-proofs-db';
const IDB_STORE = 'proofs';
let idbPromise = null;

function openPhotoDB() {
  if (idbPromise) return idbPromise;
  idbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return idbPromise;
}

export async function idbPutPhoto(key, dataUrl) {
  try {
    const d = await openPhotoDB();
    await new Promise((res, rej) => {
      const tx = d.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(dataUrl, key);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    return true;
  } catch (e) {
    return false;
  }
}

export async function idbGetPhoto(key) {
  try {
    const d = await openPhotoDB();
    return await new Promise((res, rej) => {
      const tx = d.transaction(IDB_STORE, 'readonly');
      const r = tx.objectStore(IDB_STORE).get(key);
      r.onsuccess = () => res(r.result || null);
      r.onerror = () => rej(r.error);
    });
  } catch (e) {
    return null;
  }
}

// ---------- 工具函式 ----------
export function todayYmd() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function cleanDayForCloud(day) {
  const copy = JSON.parse(JSON.stringify(day));
  delete copy.book;
  if (Array.isArray(copy.items)) {
    copy.items = copy.items.map(it => {
      const item = { ...it };
      if (item.proof && typeof item.proof === 'object') {
        item.hasProof = true;
        delete item.proof;
      }
      return item;
    });
  }
  return copy;
}

// ---------- Google Drive REST helpers ----------
function notifyTokenExpired() {
  if (tokenExpiredWarned) return;
  tokenExpiredWarned = true;
  window.dispatchEvent(new CustomEvent('gyfb-error', {
    detail: {
      code: 'auth/drive-expired',
      message: 'Google 雲端硬碟授權已逾時（約 1 小時），請點「重新登入 Google」繼續同步'
    }
  }));
}

async function driveReq(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.headers || {})
    }
  });
  if (res.status === 401) {
    try { sessionStorage.removeItem(LS_TOKEN); localStorage.removeItem(LS_TOKEN); } catch (e) {}
    notifyTokenExpired();
    const err = new Error('Google Drive 授權已過期');
    err.code = 'auth/drive-expired';
    throw err;
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`Drive API ${res.status}: ${txt.slice(0, 140)}`);
  }
  return res;
}

async function ensureFolder(token) {
  if (folderIdCache) return folderIdCache;
  const q = encodeURIComponent(`name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const res = await driveReq(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`, token);
  const data = await res.json();
  if (data.files && data.files.length) {
    folderIdCache = data.files[0].id;
    return folderIdCache;
  }
  const createRes = await driveReq('https://www.googleapis.com/drive/v3/files?fields=id', token, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: FOLDER_NAME,
      mimeType: 'application/vnd.google-apps.folder'
    })
  });
  const created = await createRes.json();
  folderIdCache = created.id;
  return folderIdCache;
}

async function findFileId(token, folderId, fileName) {
  if (fileIdCache.has(fileName)) return fileIdCache.get(fileName);
  const q = encodeURIComponent(`name='${fileName}' and '${folderId}' in parents and trashed=false`);
  const res = await driveReq(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&pageSize=5`, token);
  const data = await res.json();
  const id = data.files && data.files.length ? data.files[0].id : null;
  if (id) fileIdCache.set(fileName, id);
  return id;
}

async function readDriveJson(fileName) {
  const token = getDriveToken();
  if (!token) {
    if (currentUser) notifyTokenExpired();
    return null;
  }
  const folderId = await ensureFolder(token);
  const id = await findFileId(token, folderId, fileName);
  if (!id) return null;
  try {
    const res = await driveReq(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`, token);
    return await res.json();
  } catch (e) {
    if (String(e.message).includes('404')) fileIdCache.delete(fileName);
    throw e;
  }
}

function enqueueWrite(fileName, task) {
  const prev = writeQueues.get(fileName) || Promise.resolve();
  const next = prev.then(task, task);
  writeQueues.set(fileName, next.catch(() => {}));
  return next;
}

async function writeDriveJson(fileName, payloadObj) {
  return enqueueWrite(fileName, async () => {
    const token = getDriveToken();
    if (!token) {
      if (currentUser) notifyTokenExpired();
      return false;
    }
    const folderId = await ensureFolder(token);
    const existingId = await findFileId(token, folderId, fileName);
    const meta = existingId ? { name: fileName } : { name: fileName, parents: [folderId], mimeType: 'application/json' };
    const boundary = '---gyfb-' + Math.random().toString(36).slice(2);
    const jsonStr = JSON.stringify(payloadObj);
    const body =
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${jsonStr}\r\n` +
      `--${boundary}--`;
    const url = existingId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart&fields=id`
      : 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
    const res = await driveReq(url, token, {
      method: existingId ? 'PATCH' : 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body
    });
    const out = await res.json();
    if (out && out.id) fileIdCache.set(fileName, out.id);
    lastJsonCache.set(fileName, jsonStr);
    return true;
  });
}

// ---------- 驗證與狀態管理 ----------
let currentUser = null;
const authListeners = new Set();

onAuthStateChanged(auth, (user) => {
  currentUser = user || null;
  if (!currentUser) {
    folderIdCache = null;
    fileIdCache.clear();
    lastJsonCache.clear();
  } else {
    schedulePoll(400);
  }
  authListeners.forEach(fn => {
    try { fn(currentUser); } catch (e) {}
  });
});

export function onUser(fn) {
  authListeners.add(fn);
  try { fn(currentUser); } catch (e) {}
  return () => authListeners.delete(fn);
}

export function getUser() {
  return currentUser;
}

export async function loginGoogle() {
  const popupPromise = signInWithPopup(auth, provider);
  const timeoutPromise = new Promise((_, rej) => {
    setTimeout(() => {
      const e = new Error('Google 登入視窗逾時未回應，請再點一次或改用電腦／Chrome 瀏覽器');
      e.code = 'auth/timeout';
      rej(e);
    }, 25000);
  });
  const res = await Promise.race([popupPromise, timeoutPromise]);
  captureDriveToken(res);
  schedulePoll(200);
  return res.user;
}

export async function loginGoogleRedirect() {
  await signInWithRedirect(auth, provider);
  return null;
}

export async function logoutGoogle() {
  try { sessionStorage.removeItem(LS_TOKEN); localStorage.removeItem(LS_TOKEN); } catch (e) {}
  try { window.gyDrive && window.gyDrive.clearDriveToken(); } catch (e) {}
  folderIdCache = null;
  fileIdCache.clear();
  lastJsonCache.clear();
  await signOut(auth);
}

// ---------- 輪詢與本地監聽器 ----------
const dayWatchers = new Map(); // dateStr -> Set<cb>
const liveWatchers = new Set();
const metaWatchers = new Set();
const pendingCmdWatchers = new Set();
const recentCmdWatchers = new Set();
let pollTimer = null;
let polling = false;

function hasAnyWatcher() {
  return dayWatchers.size > 0 || liveWatchers.size > 0 || metaWatchers.size > 0 || pendingCmdWatchers.size > 0 || recentCmdWatchers.size > 0;
}

function notifyIfChanged(fileName, data, cbs) {
  const sig = JSON.stringify(data ?? null);
  if (lastJsonCache.get(fileName) === sig) return;
  lastJsonCache.set(fileName, sig);
  cbs.forEach(cb => { try { cb(data ?? null); } catch (e) {} });
}

function notifyCommands(list) {
  const arr = Array.isArray(list) ? list : [];
  const sig = JSON.stringify(arr);
  if (lastJsonCache.get('monitor-commands.json') === sig) return;
  lastJsonCache.set('monitor-commands.json', sig);
  const pending = arr.filter(c => !c.ack).sort((a, b) => (a.at || 0) - (b.at || 0));
  const recent = [...arr].sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 15);
  pendingCmdWatchers.forEach(cb => { try { cb(pending); } catch (e) {} });
  recentCmdWatchers.forEach(cb => { try { cb(recent); } catch (e) {} });
}

async function runPoll() {
  if (polling || !currentUser || !getDriveToken() || !hasAnyWatcher()) return;
  if (document.visibilityState === 'hidden') return;
  polling = true;
  try {
    for (const [dateStr, cbs] of dayWatchers.entries()) {
      if (!cbs.size) continue;
      const fn = `monitor-day-${dateStr}.json`;
      const data = await readDriveJson(fn).catch(() => undefined);
      if (data !== undefined) notifyIfChanged(fn, data, cbs);
    }
    if (liveWatchers.size) {
      const data = await readDriveJson('monitor-live.json').catch(() => undefined);
      if (data !== undefined) notifyIfChanged('monitor-live.json', data, liveWatchers);
    }
    if (metaWatchers.size) {
      const data = await readDriveJson('monitor-meta.json').catch(() => undefined);
      if (data !== undefined) notifyIfChanged('monitor-meta.json', data, metaWatchers);
    }
    if (pendingCmdWatchers.size || recentCmdWatchers.size) {
      const data = await readDriveJson('monitor-commands.json').catch(() => undefined);
      if (data !== undefined) notifyCommands(data);
    }
  } finally {
    polling = false;
  }
}

function schedulePoll(ms = 8000) {
  clearTimeout(pollTimer);
  if (!hasAnyWatcher()) return;
  pollTimer = setTimeout(async () => {
    await runPoll();
    schedulePoll(8000);
  }, ms);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && hasAnyWatcher()) schedulePoll(300);
});

// ---------- 今日作業即時同步 ----------
export async function saveDayCloud(day, by = 'tablet') {
  if (!currentUser || !day || !day.date) return false;
  const payload = cleanDayForCloud(day);
  payload.by = by;
  payload.upd = payload.upd || Date.now();
  const fn = `monitor-day-${day.date}.json`;
  const ok = await writeDriveJson(fn, payload);
  const cbs = dayWatchers.get(day.date);
  if (cbs && cbs.size) cbs.forEach(cb => { try { cb(payload); } catch (e) {} });
  return ok;
}

export function watchDayCloud(dateStr, cb) {
  if (!dayWatchers.has(dateStr)) dayWatchers.set(dateStr, new Set());
  dayWatchers.get(dateStr).add(cb);
  schedulePoll(200);
  return () => {
    const s = dayWatchers.get(dateStr);
    if (s) {
      s.delete(cb);
      if (!s.size) dayWatchers.delete(dateStr);
    }
  };
}

// ---------- 作業完成照片同步 ----------
export async function saveProofPhoto(dateStr, itemId, dataUrl) {
  const key = `${dateStr}_${itemId}`;
  await idbPutPhoto(key, dataUrl);
  if (currentUser && getDriveToken()) {
    await writeDriveJson(`monitor-proof-${key}.json`, { date: dateStr, itemId, dataUrl, at: Date.now() }).catch(() => {});
  }
  return key;
}

export async function loadProofPhoto(dateStr, itemId) {
  const key = `${dateStr}_${itemId}`;
  const local = await idbGetPhoto(key);
  if (local) return local;
  if (!currentUser || !getDriveToken()) return null;
  try {
    const data = await readDriveJson(`monitor-proof-${key}.json`);
    if (data && data.dataUrl) {
      await idbPutPhoto(key, data.dataUrl);
      return data.dataUrl;
    }
  } catch (e) {}
  return null;
}

// ---------- 即時在線與進度狀態 ----------
export async function updateLiveStatus(statusObj) {
  if (!currentUser) return false;
  const payload = { ...statusObj, lastSeen: Date.now() };
  return writeDriveJson('monitor-live.json', payload);
}

export function watchLiveStatus(cb) {
  liveWatchers.add(cb);
  schedulePoll(200);
  return () => liveWatchers.delete(cb);
}

// ---------- 點數、喝水上廁所與歷史紀錄同步 ----------
export async function saveMetaCloud(dataObj) {
  if (!currentUser) return false;
  const prev = await readDriveJson('monitor-meta.json').catch(() => null);
  const merged = { ...(prev || {}), ...dataObj, savedAt: Date.now() };
  const ok = await writeDriveJson('monitor-meta.json', merged);
  if (metaWatchers.size) metaWatchers.forEach(cb => { try { cb(merged); } catch (e) {} });
  return ok;
}

export async function loadMetaCloud() {
  if (!currentUser) return null;
  return readDriveJson('monitor-meta.json');
}

export function watchMetaCloud(cb) {
  metaWatchers.add(cb);
  schedulePoll(200);
  return () => metaWatchers.delete(cb);
}

// ---------- 家長指令通道 ----------
export async function sendCommand(cmd) {
  if (!currentUser) throw new Error('請先登入 Google 帳號');
  if (!getDriveToken()) throw new Error('Google 雲端硬碟授權已過期，請重新登入');
  const list = (await readDriveJson('monitor-commands.json').catch(() => [])) || [];
  const id = 'cmd_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
  const entry = { id, ...cmd, at: Date.now(), ack: false };
  const next = [entry, ...(Array.isArray(list) ? list : [])].slice(0, 25);
  await writeDriveJson('monitor-commands.json', next);
  notifyCommands(next);
  return id;
}

export async function ackCommand(cmdId) {
  if (!currentUser || !cmdId) return;
  const list = (await readDriveJson('monitor-commands.json').catch(() => [])) || [];
  if (!Array.isArray(list)) return;
  const next = list.map(c => c.id === cmdId ? { ...c, ack: true, ackAt: Date.now() } : c);
  await writeDriveJson('monitor-commands.json', next);
  notifyCommands(next);
}

export async function clearCommandAudio(cmdId) {
  if (!currentUser || !cmdId) return;
  const list = (await readDriveJson('monitor-commands.json').catch(() => [])) || [];
  if (!Array.isArray(list)) return;
  const next = list.map(c => {
    if (c.id !== cmdId) return c;
    const copy = { ...c, audioCleared: true, playedAt: Date.now() };
    delete copy.audio;
    return copy;
  });
  await writeDriveJson('monitor-commands.json', next);
  notifyCommands(next);
}

export function watchPendingCommands(cb) {
  pendingCmdWatchers.add(cb);
  schedulePoll(200);
  return () => pendingCmdWatchers.delete(cb);
}

export function watchRecentCommands(cb) {
  recentCmdWatchers.add(cb);
  schedulePoll(200);
  return () => recentCmdWatchers.delete(cb);
}

// ---------- 跨裝置通用語音錄音（12kHz 單聲道 WAV） ----------
function encodeWav12k(floatChunks, inRate) {
  let totalLen = 0;
  for (const c of floatChunks) totalLen += c.length;
  const merged = new Float32Array(totalLen);
  let off = 0;
  for (const c of floatChunks) { merged.set(c, off); off += c.length; }
  const outRate = 12000;
  const ratio = inRate / outRate;
  const outLen = Math.max(1, Math.floor(totalLen / ratio));
  const buf = new ArrayBuffer(44 + outLen * 2);
  const view = new DataView(buf);
  const wrStr = (p, s) => { for (let i = 0; i < s.length; i++) view.setUint8(p + i, s.charCodeAt(i)); };
  wrStr(0, 'RIFF');
  view.setUint32(4, 36 + outLen * 2, true);
  wrStr(8, 'WAVE');
  wrStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, outRate, true);
  view.setUint32(28, outRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  wrStr(36, 'data');
  view.setUint32(40, outLen * 2, true);
  let pos = 44;
  for (let i = 0; i < outLen; i++) {
    const idx = i * ratio;
    const i0 = Math.floor(idx), i1 = Math.min(totalLen - 1, i0 + 1);
    const frac = idx - i0;
    const sample = merged[i0] + (merged[i1] - merged[i0]) * frac;
    const s = Math.max(-1, Math.min(1, sample));
    view.setInt16(pos, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    pos += 2;
  }
  return new Blob([buf], { type: 'audio/wav' });
}

export async function startWavRecorder() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('這個瀏覽器不支援錄音，請改用 Chrome 或 Safari');
  }
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
  });
  const AC = window.AudioContext || window.webkitAudioContext;
  const ctx = new AC();
  if (ctx.state === 'suspended') await ctx.resume();
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const chunks = [];
  proc.onaudioprocess = (e) => {
    chunks.push(new Float32Array(e.inputBuffer.getChannelData(0)));
  };
  const gain = ctx.createGain();
  gain.gain.value = 0;
  src.connect(proc);
  proc.connect(gain);
  gain.connect(ctx.destination);
  const startAt = Date.now();
  let stopped = false;
  return {
    stop() {
      if (stopped) return null;
      stopped = true;
      try { proc.disconnect(); src.disconnect(); gain.disconnect(); } catch (e) {}
      try { stream.getTracks().forEach(t => t.stop()); } catch (e) {}
      const inRate = ctx.sampleRate || 48000;
      try { ctx.close(); } catch (e) {}
      const blob = encodeWav12k(chunks, inRate);
      const duration = Math.max(1, Math.round((Date.now() - startAt) / 1000));
      return { blob, mime: 'audio/wav', duration };
    }
  };
}

window.gyFB = {
  FIREBASE_CONFIG,
  onUser,
  getUser,
  loginGoogle,
  loginGoogleRedirect,
  logoutGoogle,
  todayYmd,
  saveDayCloud,
  watchDayCloud,
  saveProofPhoto,
  loadProofPhoto,
  updateLiveStatus,
  watchLiveStatus,
  saveMetaCloud,
  loadMetaCloud,
  watchMetaCloud,
  sendCommand,
  ackCommand,
  clearCommandAudio,
  startWavRecorder,
  watchPendingCommands,
  watchRecentCommands,
  idbPutPhoto,
  idbGetPhoto
};
window.dispatchEvent(new Event('gyfb-ready'));
