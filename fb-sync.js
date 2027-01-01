// fb-sync.js — 作業監視器 Firebase 即時同步、離線照片儲存 (IndexedDB) 與家長指令通道
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signInWithEmailAndPassword,
  updatePassword,
  reauthenticateWithPopup,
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
const db = initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
const provider = new GoogleAuthProvider();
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

// 啟用登入持久保存與 Firestore 離線快取
setPersistence(auth, browserLocalPersistence).catch(() => {});
getRedirectResult(auth).then((res) => {
  if (res) captureDriveToken(res);
}).catch((err) => {
  if (err && err.code) {
    window.dispatchEvent(new CustomEvent('gyfb-error', { detail: err }));
  }
});

// ---------- IndexedDB 照片本機儲存（不再塞進 5MB 上限的 localStorage） ----------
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

// ---------- 路徑常數（對應 Firestore 安全規則 /family/main/{document=**}） ----------
const dayDocRef = (dateStr) => doc(db, 'family', 'main', 'days', dateStr);
const proofDocRef = (dateStr, itemId) => doc(db, 'family', 'main', 'proofs', `${dateStr}_${itemId}`);
const statusDocRef = () => doc(db, 'family', 'main', 'live', 'status');
const metaDocRef = () => doc(db, 'family', 'main', 'meta', 'sync');
const commandsColRef = () => collection(db, 'family', 'main', 'commands');
const commandDocRef = (cmdId) => doc(db, 'family', 'main', 'commands', cmdId);

// ---------- 工具函式 ----------
export function todayYmd() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function cleanDayForCloud(day) {
  const copy = JSON.parse(JSON.stringify(day));
  delete copy.book; // 不再上傳聯絡簿照片
  if (Array.isArray(copy.items)) {
    copy.items = copy.items.map(it => {
      const item = { ...it };
      if (item.proof && typeof item.proof === 'object') {
        item.hasProof = true;
        delete item.proof; // 照片單獨存於 proofs 集合，避免撐爆文件
      }
      return item;
    });
  }
  return copy;
}

// ---------- 驗證與狀態管理 ----------
let currentUser = null;
const authListeners = new Set();

onAuthStateChanged(auth, (user) => {
  currentUser = user || null;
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
  return res.user;
}

export async function loginGoogleRedirect() {
  await signInWithRedirect(auth, provider);
  return null;
}

// 平板密碼登入：Fully Kiosk 這類內嵌瀏覽器會被 Google 擋住登入頁，改用「同一個帳號＋平板密碼」登入，不需要開 Google 頁面
export async function loginPassword(email, pw) {
  const res = await signInWithEmailAndPassword(auth, String(email || '').trim(), pw);
  return res.user;
}
// 家長頁：替目前登入的帳號設定平板密碼（密碼只交給 Firebase，不存進我們的資料）
export async function setTabletPassword(pw) {
  if (!auth.currentUser) throw new Error('請先登入 Google 帳號');
  try { await updatePassword(auth.currentUser, pw); }
  catch (e) {
    if (e && e.code === 'auth/requires-recent-login') {
      await reauthenticateWithPopup(auth.currentUser, provider);
      await updatePassword(auth.currentUser, pw);
    } else throw e;
  }
  return auth.currentUser.email;
}

export async function logoutGoogle() {
  try { window.gyDrive && window.gyDrive.clearDriveToken(); } catch (e) {}
  await signOut(auth);
}

// ---------- 今日作業即時同步 ----------
export async function saveDayCloud(day, by = 'tablet') {
  if (!currentUser || !day || !day.date) return false;
  const payload = cleanDayForCloud(day);
  payload.by = by;
  payload.upd = payload.upd || Date.now();
  await setDoc(dayDocRef(day.date), payload, { merge: true });
  return true;
}

export function watchDayCloud(dateStr, cb) {
  return onSnapshot(dayDocRef(dateStr), (snap) => {
    if (snap.exists()) cb(snap.data());
    else cb(null);
  }, (err) => {
    console.warn('watchDayCloud error:', err); window.dispatchEvent(new CustomEvent('gyfb-error',{detail:err}));
  });
}

// ---------- 作業完成照片同步（本機 IndexedDB + 雲端 proofs） ----------
export async function saveProofPhoto(dateStr, itemId, dataUrl) {
  const key = `${dateStr}_${itemId}`;
  await idbPutPhoto(key, dataUrl);
  if (currentUser) {
    await setDoc(proofDocRef(dateStr, itemId), {
      date: dateStr,
      itemId,
      dataUrl,
      at: Date.now()
    });
  }
  return key;
}

export async function loadProofPhoto(dateStr, itemId, fresh) {
  const key = `${dateStr}_${itemId}`;
  const local = await idbGetPhoto(key);
  if (local && !fresh) return local;
  if (!currentUser) return local || null;
  try {
    const snap = await getDoc(proofDocRef(dateStr, itemId));
    if (snap.exists() && snap.data().dataUrl) {
      const url = snap.data().dataUrl;
      await idbPutPhoto(key, url);
      return url;
    }
  } catch (e) {}
  return local || null;
}

// ---------- 即時在線與進度狀態 ----------
export async function updateLiveStatus(statusObj) {
  if (!currentUser) return false;
  await setDoc(statusDocRef(), {
    ...statusObj,
    lastSeen: Date.now()
  }, { merge: true });
  return true;
}

export function watchLiveStatus(cb) {
  return onSnapshot(statusDocRef(), (snap) => {
    cb(snap.exists() ? snap.data() : null);
  }, (err) => (console.warn('watchLiveStatus error:', err), window.dispatchEvent(new CustomEvent('gyfb-error',{detail:err}))));
}

// ---------- 點數、喝水上廁所與歷史紀錄同步 ----------
export async function saveMetaCloud(dataObj) {
  if (!currentUser) return false;
  await setDoc(metaDocRef(), {
    ...dataObj,
    savedAt: Date.now()
  }, { merge: true });
  return true;
}

export async function loadMetaCloud() {
  if (!currentUser) return null;
  const snap = await getDoc(metaDocRef());
  return snap.exists() ? snap.data() : null;
}

export function watchMetaCloud(cb) {
  return onSnapshot(metaDocRef(), (snap) => {
    cb(snap.exists() ? snap.data() : null);
  }, (err) => (console.warn('watchMetaCloud error:', err), window.dispatchEvent(new CustomEvent('gyfb-error',{detail:err}))));
}

// ---------- 家長指令通道（即時語音 / 文字播報 / 派送任務網址） ----------
export async function sendCommand(cmd) {
  if (!currentUser) throw new Error('請先登入 Google 帳號');
  const docRef = await addDoc(commandsColRef(), {
    ...cmd,
    at: Date.now(),
    ack: false
  });
  return docRef.id;
}

export async function ackCommand(cmdId) {
  if (!currentUser || !cmdId) return;
  await updateDoc(commandDocRef(cmdId), {
    ack: true,
    ackAt: Date.now()
  });
}

// 家長取消派送：標記已取消（尚未送達的平板就不會再收到）
export async function cancelCommand(cmdId) {
  if (!currentUser || !cmdId) return;
  await updateDoc(commandDocRef(cmdId), {
    canceled: true,
    canceledAt: Date.now(),
    ack: true
  });
}

// 更新一則指令的欄位（例如家長回答題目後標記 answered）
export async function updateCommand(cmdId, fields) {
  if (!currentUser || !cmdId) return;
  await updateDoc(commandDocRef(cmdId), fields || {});
}

// 平板聽完語音後清除雲端音檔（僅保留紀錄與時間，釋放 Firestore 空間）
export async function clearCommandAudio(cmdId) {
  if (!currentUser || !cmdId) return;
  await updateDoc(commandDocRef(cmdId), {
    audio: deleteField(),
    audioCleared: true,
    playedAt: Date.now()
  });
}

// 問題照片簿：女兒問過的所有題目照片（不自動清除，家長手動刪）
export function watchKidQuestions(cb, onErr) {
  return onSnapshot(query(commandsColRef(), where('type', '==', 'kid_q')), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.at || 0) - (a.at || 0));
    cb(list);
  }, (err) => { console.warn('watchKidQuestions error:', err); if (onErr) onErr(err); });
}

// 某一類指令的全部紀錄（測驗：exam 派出的考卷、kid_exam 交回的成績）
export function watchType(type, cb, onErr) {
  return onSnapshot(query(commandsColRef(), where('type', '==', type)), (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    list.sort((a, b) => (b.at || 0) - (a.at || 0));
    cb(list);
  }, (err) => { console.warn('watchType error:', err); if (onErr) onErr(err); });
}

// 家長手動刪除問題照片（永久刪除；提問與回答的文字紀錄保留）
export async function deleteQuestionPhoto(cmdId, extra) {
  if (!currentUser) throw new Error('請先登入 Google 帳號');
  await updateDoc(commandDocRef(cmdId), {
    image: deleteField(),
    photoDeleted: true,
    photoDeletedAt: Date.now(),
    ...(extra || {})
  });
}

// 平板端監聽尚未確認的新指令
export function watchPendingCommands(cb) {
  const q = query(commandsColRef(), where('ack', '==', false));
  return onSnapshot(q, (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    list.sort((a, b) => (a.at || 0) - (b.at || 0));
    cb(list);
  }, (err) => (console.warn('watchPendingCommands error:', err), window.dispatchEvent(new CustomEvent('gyfb-error',{detail:err}))));
}

// 家長端檢視最近送出的 15 則指令狀態
export function watchRecentCommands(cb) {
  const q = query(commandsColRef(), orderBy('at', 'desc'), limit(15));
  return onSnapshot(q, (snap) => {
    const list = [];
    snap.forEach(d => list.push({ id: d.id, ...d.data() }));
    cb(list);
  }, (err) => (console.warn('watchRecentCommands error:', err), window.dispatchEvent(new CustomEvent('gyfb-error',{detail:err}))));
}


// ---------- 跨裝置通用語音錄音（12kHz 單聲道 WAV，Android / iPhone / 電腦 100% 相容） ----------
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

// 掛載到全域方便非 module 腳本（如 index.html / today.html）直接存取
window.gyFB = {
  watchType,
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
  cancelCommand,
  clearCommandAudio,
  updateCommand,
  watchKidQuestions,
  deleteQuestionPhoto,
  loginPassword,
  setTabletPassword,
  startWavRecorder,
  watchPendingCommands,
  watchRecentCommands,
  idbPutPhoto,
  idbGetPhoto
};
window.dispatchEvent(new Event('gyfb-ready'));
