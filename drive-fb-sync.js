// drive-fb-sync.js — 獨立多人版同步模組（使用登入者自己的 Firebase 專案與 Firestore，完全不共用作者資料庫）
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
import {
  initializeFirestore,
  doc,
  collection,
  setDoc,
  getDoc,
  addDoc,
  updateDoc,
  deleteField,
  onSnapshot,
  query,
  orderBy,
  limit,
  where
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const LS_CFG = 'gy-custom-fb';

// ---------- 解析與儲存使用者自己的 Firebase Config ----------
export function parseFirebaseConfig(raw) {
  const s = String(raw || '').trim();
  if (!s) throw new Error('請先貼上 firebaseConfig 設定內容');
  const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
  const out = {};
  try {
    const j = JSON.parse(s);
    if (j && typeof j === 'object') {
      keys.forEach(k => { if (j[k]) out[k] = String(j[k]).trim(); });
    }
  } catch (e) {}
  if (!out.apiKey || !out.projectId) {
    keys.forEach(k => {
      const m = s.match(new RegExp(`["']?${k}["']?\\s*:\\s*["']([^"']+)["']`));
      if (m && m[1]) out[k] = m[1].trim();
    });
  }
  if (!out.apiKey || !out.authDomain || !out.projectId || !out.appId) {
    throw new Error('找不到完整的 apiKey / authDomain / projectId / appId，請從 Firebase 專案設定複製整段 firebaseConfig');
  }
  return out;
}

export function getCustomConfig() {
  try {
    const raw = localStorage.getItem(LS_CFG);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    return (obj && obj.apiKey && obj.projectId && obj.appId) ? obj : null;
  } catch (e) {
    return null;
  }
}

export function saveCustomConfig(cfg) {
  const clean = parseFirebaseConfig(typeof cfg === 'string' ? cfg : JSON.stringify(cfg));
  localStorage.setItem(LS_CFG, JSON.stringify(clean));
  return clean;
}

export function clearCustomConfig() {
  try { localStorage.removeItem(LS_CFG); } catch (e) {}
}

export function encodeConfigParam(cfg) {
  const json = JSON.stringify(cfg);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach(b => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeConfigParam(b64) {
  const pad = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
  const bin = atob(pad);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return parseFirebaseConfig(new TextDecoder().decode(bytes));
}

export function buildShareUrl(pageName, cfg = getCustomConfig()) {
  if (!cfg) return '';
  const u = new URL(pageName, location.href);
  u.searchParams.set('fb', encodeConfigParam(cfg));
  return u.toString();
}

// 支援透過網址 ?fb=... 全自動匯入家庭專屬 Firebase 設定
try {
  const url = new URL(location.href);
  const fbParam = url.searchParams.get('fb');
  if (fbParam) {
    const parsed = decodeConfigParam(fbParam);
    localStorage.setItem(LS_CFG, JSON.stringify(parsed));
    url.searchParams.delete('fb');
    history.replaceState(null, '', url.toString());
  }
} catch (e) {}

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

// ---------- 依使用者自訂 Firebase Config 初始化 ----------
export const FIREBASE_CONFIG = getCustomConfig();

if (!FIREBASE_CONFIG) {
  // 尚未設定自己的 Firebase：不連線任何預設資料庫，等待引導設定完成
  const noopUnsub = () => () => {};
  window.gyFB = {
    needsConfig: true,
    FIREBASE_CONFIG: null,
    parseFirebaseConfig,
    getCustomConfig,
    saveCustomConfig,
    clearCustomConfig,
    buildShareUrl,
    onUser(fn) { try { fn(null); } catch (e) {} return () => {}; },
    getUser() { return null; },
    async loginGoogle() { throw new Error('請先設定您自己的 Firebase 專案'); },
    async loginGoogleRedirect() { throw new Error('請先設定您自己的 Firebase 專案'); },
    async logoutGoogle() {},
    todayYmd,
    cleanDayForCloud,
    async saveDayCloud() { return false; },
    watchDayCloud: noopUnsub,
    async saveProofPhoto(dateStr, itemId, dataUrl) {
      const key = `${dateStr}_${itemId}`;
      await idbPutPhoto(key, dataUrl);
      return key;
    },
    async loadProofPhoto(dateStr, itemId) { return idbGetPhoto(`${dateStr}_${itemId}`); },
    async updateLiveStatus() { return false; },
    watchLiveStatus: noopUnsub,
    async saveMetaCloud() { return false; },
    async loadMetaCloud() { return null; },
    watchMetaCloud: noopUnsub,
    async sendCommand() { throw new Error('請先設定您自己的 Firebase 專案'); },
    async ackCommand() {},
    async clearCommandAudio() {},
    startWavRecorder,
    watchPendingCommands: noopUnsub,
    watchRecentCommands: noopUnsub,
    idbPutPhoto,
    idbGetPhoto
  };
  window.dispatchEvent(new Event('gyfb-needs-config'));
  window.dispatchEvent(new Event('gyfb-ready'));
} else {
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({ prompt: 'select_account' });

  function captureDriveToken(result) {
    try {
      const cred = GoogleAuthProvider.credentialFromResult(result);
      const token = cred && cred.accessToken;
      if (!token) return;
      if (window.gyDrive && window.gyDrive.setDriveToken) {
        window.gyDrive.setDriveToken(token, 3500);
      } else {
        const obj = JSON.stringify({ token, exp: Date.now() + 3500 * 1000 });
        try { sessionStorage.setItem('gy-gd-tok', obj); } catch (e) {}
        try { localStorage.setItem('gy-gd-tok', obj); } catch (e) {}
      }
    } catch (e) {}
  }

  setPersistence(auth, browserLocalPersistence).catch(() => {});
  getRedirectResult(auth).then((res) => {
    if (res) captureDriveToken(res);
  }).catch((err) => {
    if (err && err.code) {
      window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
    }
  });

  const dayDocRef = (dateStr) => doc(db, 'family', 'main', 'days', dateStr);
  const proofDocRef = (dateStr, itemId) => doc(db, 'family', 'main', 'proofs', `${dateStr}_${itemId}`);
  const statusDocRef = () => doc(db, 'family', 'main', 'live', 'status');
  const metaDocRef = () => doc(db, 'family', 'main', 'meta', 'sync');
  const commandsColRef = () => collection(db, 'family', 'main', 'commands');
  const commandDocRef = (cmdId) => doc(db, 'family', 'main', 'commands', cmdId);

  let currentUser = null;
  const authListeners = new Set();

  onAuthStateChanged(auth, (user) => {
    currentUser = user || null;
    authListeners.forEach(fn => {
      try { fn(currentUser); } catch (e) {}
    });
  });

  const onUser = (fn) => {
    authListeners.add(fn);
    try { fn(currentUser); } catch (e) {}
    return () => authListeners.delete(fn);
  };
  const getUser = () => currentUser;

  const loginGoogle = async () => {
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
    return res.user;
  };

  const loginGoogleRedirect = async () => {
    await signInWithRedirect(auth, provider);
    return null;
  };

  const logoutGoogle = async () => {
    try { window.gyDrive && window.gyDrive.clearDriveToken(); } catch (e) {}
    await signOut(auth);
  };

  const saveDayCloud = async (day, by = 'tablet') => {
    if (!currentUser || !day || !day.date) return false;
    const payload = cleanDayForCloud(day);
    payload.by = by;
    payload.upd = payload.upd || Date.now();
    await setDoc(dayDocRef(day.date), payload, { merge: true });
    return true;
  };

  const watchDayCloud = (dateStr, cb) => onSnapshot(dayDocRef(dateStr), (snap) => {
    cb(snap.exists() ? snap.data() : null);
  }, (err) => {
    console.warn('watchDayCloud error:', err);
    window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
  });

  const saveProofPhoto = async (dateStr, itemId, dataUrl) => {
    const key = `${dateStr}_${itemId}`;
    await idbPutPhoto(key, dataUrl);
    if (currentUser) {
      await setDoc(proofDocRef(dateStr, itemId), { date: dateStr, itemId, dataUrl, at: Date.now() });
    }
    return key;
  };

  const loadProofPhoto = async (dateStr, itemId) => {
    const key = `${dateStr}_${itemId}`;
    const local = await idbGetPhoto(key);
    if (local) return local;
    if (!currentUser) return null;
    try {
      const snap = await getDoc(proofDocRef(dateStr, itemId));
      if (snap.exists() && snap.data().dataUrl) {
        const url = snap.data().dataUrl;
        await idbPutPhoto(key, url);
        return url;
      }
    } catch (e) {}
    return null;
  };

  const updateLiveStatus = async (statusObj) => {
    if (!currentUser) return false;
    await setDoc(statusDocRef(), { ...statusObj, lastSeen: Date.now() }, { merge: true });
    return true;
  };

  const watchLiveStatus = (cb) => onSnapshot(statusDocRef(), (snap) => {
    cb(snap.exists() ? snap.data() : null);
  }, (err) => {
    console.warn('watchLiveStatus error:', err);
    window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
  });

  const saveMetaCloud = async (dataObj) => {
    if (!currentUser) return false;
    await setDoc(metaDocRef(), { ...dataObj, savedAt: Date.now() }, { merge: true });
    return true;
  };

  const loadMetaCloud = async () => {
    if (!currentUser) return null;
    const snap = await getDoc(metaDocRef());
    return snap.exists() ? snap.data() : null;
  };

  const watchMetaCloud = (cb) => onSnapshot(metaDocRef(), (snap) => {
    cb(snap.exists() ? snap.data() : null);
  }, (err) => {
    console.warn('watchMetaCloud error:', err);
    window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
  });

  const sendCommand = async (cmd) => {
    if (!currentUser) throw new Error('請先登入 Google 帳號');
    const docRef = await addDoc(commandsColRef(), { ...cmd, at: Date.now(), ack: false });
    return docRef.id;
  };

  const ackCommand = async (cmdId) => {
    if (!currentUser || !cmdId) return;
    await updateDoc(commandDocRef(cmdId), { ack: true, ackAt: Date.now() });
  };

  const clearCommandAudio = async (cmdId) => {
    if (!currentUser || !cmdId) return;
    await updateDoc(commandDocRef(cmdId), { audio: deleteField(), audioCleared: true, playedAt: Date.now() });
  };

  const watchPendingCommands = (cb) => {
    const q = query(commandsColRef(), where('ack', '==', false));
    return onSnapshot(q, (snap) => {
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      list.sort((a, b) => (a.at || 0) - (b.at || 0));
      cb(list);
    }, (err) => {
      console.warn('watchPendingCommands error:', err);
      window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
    });
  };

  const watchRecentCommands = (cb) => {
    const q = query(commandsColRef(), orderBy('at', 'desc'), limit(15));
    return onSnapshot(q, (snap) => {
      const list = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() }));
      cb(list);
    }, (err) => {
      console.warn('watchRecentCommands error:', err);
      window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
    });
  };

  window.gyFB = {
    needsConfig: false,
    FIREBASE_CONFIG,
    parseFirebaseConfig,
    getCustomConfig,
    saveCustomConfig,
    clearCustomConfig,
    buildShareUrl,
    onUser,
    getUser,
    loginGoogle,
    loginGoogleRedirect,
    logoutGoogle,
    todayYmd,
    cleanDayForCloud,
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
}
