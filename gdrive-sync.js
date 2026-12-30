// gdrive-sync.js — 零 Firebase 流量、省頻寬的 Google 雲端硬碟「點數」自動同步模組
// 設計原則：
// 1. 不輪詢（Zero Polling）：平常完全不消耗網路流量與 Firebase 額度
// 2. 事件驅動 + 防抖（5 秒）：只有點數（hw-pts）實際變動時，才把極小的 JSON（約 2~10KB）上傳到 Google Drive
// 3. 智慧雙向合併：登入或開啟時從雲端硬碟拉取一次並合併紀錄，絕不覆蓋任一裝置的新增點數
// 4. 雙軌授權：優先沿用 Firebase Google 登入附帶的 drive.file 權杖；若有設定 GIS Client ID，則支援背景靜默自動續期

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FOLDER_NAME = '作業監視器';
const FILE_NAME = 'points-sync.json';
const STATUS_FILE_NAME = 'tablet-status.json';
const LS_TOKEN = 'gy-gd-tok';
const LS_CID = 'gy-gd-cid';
const LS_DIRTY = 'gy-gd-dirty';
const LS_LAST_SIG = 'gy-gd-sig';
const LS_LAST_AT = 'gy-gd-at';

let folderIdCache = null;
let fileIdCache = null;
let statusFileIdCache = null;
let statusPushTimer = null;
let lastStatusSig = '';
let lastStatusPushAt = 0;
let debounceTimer = null;
let syncing = false;
let gisLoaded = false;
let gisTokenClient = null;
const listeners = new Set();

let state = {
  status: 'idle', // 'idle' | 'ok' | 'busy' | 'need_auth' | 'err'
  msg: '尚未連線雲端硬碟（點數僅存本機）',
  at: +(localStorage.getItem(LS_LAST_AT) || 0)
};

function emit(status, msg, updateAt = false) {
  const at = updateAt ? Date.now() : state.at;
  if (updateAt) {
    try { localStorage.setItem(LS_LAST_AT, String(at)); } catch (e) {}
  }
  state = { status, msg, at };
  listeners.forEach(fn => { try { fn(state); } catch (e) {} });
}

// ---------- Token 存取 ----------
function loadToken() {
  try {
    const raw = sessionStorage.getItem(LS_TOKEN) || localStorage.getItem(LS_TOKEN);
    if (!raw) return null;
    const obj = JSON.parse(raw);
    if (!obj || !obj.token) return null;
    if (obj.exp && Date.now() > obj.exp - 60000) return null; // 剩不到 1 分鐘視為過期
    return obj.token;
  } catch (e) {
    return null;
  }
}

export function setDriveToken(token, expiresInSec = 3500) {
  if (!token) return;
  const obj = { token, exp: Date.now() + expiresInSec * 1000 };
  try { sessionStorage.setItem(LS_TOKEN, JSON.stringify(obj)); } catch (e) {}
  try { localStorage.setItem(LS_TOKEN, JSON.stringify(obj)); } catch (e) {}
  folderIdCache = null;
  fileIdCache = null;
  statusFileIdCache = null;
  emit('ok', '雲端硬碟已就緒（省流量自動同步）');
  // 若有先前離線/過期累積的點數變動，立刻同步一次；否則啟動時拉取合併一次
  if (localStorage.getItem(LS_DIRTY) === '1') {
    syncNow({ silent: true }).catch(() => {});
  } else {
    pullAndMerge({ silent: true }).catch(() => {});
  }
}

export function clearDriveToken() {
  try { sessionStorage.removeItem(LS_TOKEN); } catch (e) {}
  try { localStorage.removeItem(LS_TOKEN); } catch (e) {}
  folderIdCache = null;
  fileIdCache = null;
  statusFileIdCache = null;
  emit('idle', '已登出雲端硬碟');
}

export function getClientId() {
  try { return localStorage.getItem(LS_CID) || ''; } catch (e) { return ''; }
}

export function setClientId(cid) {
  try {
    const v = String(cid || '').trim();
    if (v) localStorage.setItem(LS_CID, v);
    else localStorage.removeItem(LS_CID);
    gisTokenClient = null;
  } catch (e) {}
}

// ---------- 載入 Google Identity Services (可選，用於背景靜默續期) ----------
function ensureGisScript() {
  if (gisLoaded || (window.google && window.google.accounts && window.google.accounts.oauth2)) {
    gisLoaded = true;
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.defer = true;
    s.onload = () => { gisLoaded = true; resolve(); };
    s.onerror = () => reject(new Error('無法載入 Google 授權腳本'));
    document.head.appendChild(s);
  });
}

async function requestGisToken(promptMode = '') {
  const cid = getClientId();
  if (!cid) return null;
  await ensureGisScript();
  return new Promise((resolve, reject) => {
    try {
      gisTokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: cid,
        scope: DRIVE_SCOPE,
        callback: (resp) => {
          if (resp && resp.access_token) {
            setDriveToken(resp.access_token, +(resp.expires_in || 3500));
            resolve(resp.access_token);
          } else {
            reject(new Error((resp && resp.error) || '未取得雲端硬碟授權'));
          }
        },
        error_callback: (err) => reject(new Error((err && err.type) || '授權視窗被關閉'))
      });
      gisTokenClient.requestAccessToken({ prompt: promptMode });
    } catch (e) {
      reject(e);
    }
  });
}

async function getValidToken(interactive = false) {
  const existing = loadToken();
  if (existing) return existing;

  // 若有設定 GIS Client ID，先嘗試背景靜默續期（零打擾）
  if (getClientId()) {
    try {
      const t = await requestGisToken('');
      if (t) return t;
    } catch (e) {
      if (interactive) {
        return await requestGisToken('consent');
      }
    }
  }

  // 若為使用者主動點擊授權，透過 Firebase Google 登入重新取得 drive.file 權杖
  if (interactive && window.gyFB && window.gyFB.loginGoogle) {
    await window.gyFB.loginGoogle();
    const t = loadToken();
    if (t) return t;
  }

  return null;
}

// ---------- Google Drive REST API (v3) ----------
async function driveFetch(url, token, options = {}) {
  const headers = Object.assign({ Authorization: 'Bearer ' + token }, options.headers || {});
  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    // Token 失效
    try { sessionStorage.removeItem(LS_TOKEN); localStorage.removeItem(LS_TOKEN); } catch (e) {}
    const err = new Error('雲端硬碟登入已過期，請重新點一下連線');
    err.code = 'drive/unauth';
    throw err;
  }
  if (!res.ok) {
    let detail = '';
    try {
      const j = await res.json();
      detail = (j && j.error && j.error.message) || '';
    } catch (e) {}
    const err = new Error(detail || ('Drive HTTP ' + res.status));
    err.status = res.status;
    throw err;
  }
  return res;
}

async function ensureFolder(token) {
  if (folderIdCache) return folderIdCache;
  const q = encodeURIComponent(`name='${FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id)&pageSize=1`, token);
  const data = await res.json();
  if (data.files && data.files.length) {
    folderIdCache = data.files[0].id;
    return folderIdCache;
  }
  const createRes = await driveFetch('https://www.googleapis.com/drive/v3/files?fields=id', token, {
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

async function findFileInFolder(token, folderId, name, cacheKey) {
  if (cacheKey === 'pts' && fileIdCache) return fileIdCache;
  if (cacheKey === 'status' && statusFileIdCache) return statusFileIdCache;
  const q = encodeURIComponent(`name='${name}' and '${folderId}' in parents and trashed=false`);
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,modifiedTime)&pageSize=1`, token);
  const data = await res.json();
  if (data.files && data.files.length) {
    const id = data.files[0].id;
    if (cacheKey === 'pts') fileIdCache = id;
    if (cacheKey === 'status') statusFileIdCache = id;
    return id;
  }
  return null;
}

async function findPointsFile(token, folderId) {
  return findFileInFolder(token, folderId, FILE_NAME, 'pts');
}

async function downloadPointsFile(token, fileId) {
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`, token);
  return await res.json();
}

async function uploadJsonFile(token, folderId, existingFileId, fileName, payloadObj, cacheKey) {
  const content = JSON.stringify(payloadObj);
  if (existingFileId) {
    await driveFetch(`https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(existingFileId)}?uploadType=media`, token, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: content
    });
    return existingFileId;
  }
  const boundary = 'gy_json_boundary_' + Date.now();
  const meta = JSON.stringify({
    name: fileName,
    parents: [folderId],
    mimeType: 'application/json'
  });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${content}\r\n` +
    `--${boundary}--`;
  const res = await driveFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', token, {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body
  });
  const created = await res.json();
  if (cacheKey === 'pts') fileIdCache = created.id;
  if (cacheKey === 'status') statusFileIdCache = created.id;
  return created.id;
}

async function uploadPointsFile(token, folderId, existingFileId, payloadObj) {
  return uploadJsonFile(token, folderId, existingFileId, FILE_NAME, payloadObj, 'pts');
}

// ---------- 平板即時狀態同步（tablet-status.json，零 Firebase 流量） ----------
export async function pushTabletStatus(livePayload, dayObj, { force = false } = {}) {
  const token = await getValidToken(false);
  if (!token) return false;

  // 去除照片避免檔案過大
  let cleanDay = null;
  if (dayObj && typeof dayObj === 'object') {
    cleanDay = {
      date: dayObj.date,
      upd: dayObj.upd || Date.now(),
      items: Array.isArray(dayObj.items)
        ? dayObj.items.map(it => {
            const c = { ...it };
            if (c.proof && typeof c.proof === 'object') {
              c.hasProof = true;
              delete c.proof;
            }
            return c;
          })
        : []
    };
  }

  const sig = JSON.stringify({ live: livePayload, day: cleanDay });
  const now = Date.now();
  // 狀態沒變且距離上次更新不到 2 分鐘就不重複上傳，徹底省流量
  if (!force && sig === lastStatusSig && now - lastStatusPushAt < 120000) return false;

  lastStatusSig = sig;
  lastStatusPushAt = now;

  try {
    const folderId = await ensureFolder(token);
    const fileId = await findFileInFolder(token, folderId, STATUS_FILE_NAME, 'status');
    await uploadJsonFile(token, folderId, fileId, STATUS_FILE_NAME, {
      ver: 1,
      lastSeen: now,
      live: { ...livePayload, lastSeen: now },
      day: cleanDay
    }, 'status');
    return true;
  } catch (err) {
    if (err && err.code === 'drive/unauth') {
      emit('need_auth', formatError(err));
    }
    return false;
  }
}

export function scheduleTabletStatus(livePayload, dayObj, delayMs = 2000) {
  clearTimeout(statusPushTimer);
  statusPushTimer = setTimeout(() => {
    pushTabletStatus(livePayload, dayObj).catch(() => {});
  }, delayMs);
}

// 家長端從 Google 雲端硬碟讀取平板最新狀態（零 Firebase 額度）
export async function pullTabletStatus({ interactive = false } = {}) {
  const token = await getValidToken(interactive);
  if (!token) return null;
  const folderId = await ensureFolder(token);
  const fileId = await findFileInFolder(token, folderId, STATUS_FILE_NAME, 'status');
  if (!fileId) return null;
  return await downloadPointsFile(token, fileId);
}

// ---------- 點數資料智慧合併（絕不遺失任何一筆加分/兌換） ----------
function readLocalPts() {
  try {
    const raw = localStorage.getItem('hw-pts');
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function writeLocalPts(obj) {
  try {
    localStorage.setItem('hw-pts', JSON.stringify(obj));
    if (window.gyPts && window.gyPts.refresh) window.gyPts.refresh();
  } catch (e) {}
}

function logKey(r) {
  if (!r || typeof r !== 'object') return JSON.stringify(r);
  return r.key || `${r.at}|${r.p}|${r.why || ''}`;
}

function mergePts(local, remote) {
  if (!local) return remote;
  if (!remote) return local;
  if (window.gyPtsMig) { window.gyPtsMig(local); window.gyPtsMig(remote); }
  const map = new Map();
  (local.log || []).forEach(r => map.set(logKey(r), r));
  (remote.log || []).forEach(r => {
    const k = logKey(r);
    if (!map.has(k)) map.set(k, r);
  });
  const mergedLog = [...map.values()].sort((a, b) => (a.at || 0) - (b.at || 0));

  // 規則與獎勵以較新修改時間為準
  const lAt = local.localAt || local.remoteAt || 0;
  const rAt = remote.localAt || remote.remoteAt || 0;
  const newer = rAt > lAt ? remote : local;

  return {
    ...local,
    ...remote,
    log: mergedLog,
    rules: Object.assign({}, local.rules || {}, remote.rules || {}, newer.rules || {}),
    rewards: (newer.rewards && newer.rewards.length) ? newer.rewards : (local.rewards || remote.rewards || []),
    localAt: Math.max(lAt, rAt)
  };
}

function ptsSignature(obj) {
  if (!obj) return '';
  const log = obj.log || [];
  const last = log.length ? log[log.length - 1] : null;
  return `${log.length}|${last ? last.at + ':' + last.p : ''}|${obj.localAt || 0}|${(obj.rewards || []).length}`;
}

// ---------- 對外同步流程 ----------
function formatError(err) {
  const m = String((err && err.message) || err || '');
  if (/Drive API has not been used|is disabled/i.test(m)) {
    return '請先在 Google Cloud 啟用 Google Drive API';
  }
  if (/unauth|401|過期/i.test(m)) {
    return '雲端硬碟連線已逾時，點一下重新連線';
  }
  return '雲端硬碟同步失敗：' + m.slice(0, 60);
}

export async function pullAndMerge({ interactive = false, silent = false } = {}) {
  if (syncing) return false;
  const token = await getValidToken(interactive);
  if (!token) {
    if (!silent) emit('need_auth', '點一下「☁️ 雲端點數」授權 Google 雲端硬碟同步');
    return false;
  }
  syncing = true;
  emit('busy', '正在從雲端硬碟合併點數…');
  try {
    const folderId = await ensureFolder(token);
    const fileId = await findPointsFile(token, folderId);
    const local = readLocalPts();
    let changedLocal = false;
    let needUpload = false;

    if (fileId) {
      const remoteWrap = await downloadPointsFile(token, fileId);
      const remote = remoteWrap && remoteWrap.pts ? remoteWrap.pts : remoteWrap;
      const merged = mergePts(local, remote);
      const localSig = ptsSignature(local);
      const remoteSig = ptsSignature(remote);
      const mergedSig = ptsSignature(merged);

      if (merged && mergedSig !== localSig) {
        writeLocalPts(merged);
        changedLocal = true;
      }
      if (merged && mergedSig !== remoteSig) {
        needUpload = true;
      }
      if (needUpload) {
        await uploadPointsFile(token, folderId, fileId, {
          ver: 1,
          updatedAt: Date.now(),
          pts: merged
        });
      }
      try {
        localStorage.setItem(LS_LAST_SIG, mergedSig);
        localStorage.removeItem(LS_DIRTY);
      } catch (e) {}
    } else if (local && (local.log || []).length) {
      // 雲端還沒有檔案，直接把本機點數建立成第一份備份
      await uploadPointsFile(token, folderId, null, {
        ver: 1,
        updatedAt: Date.now(),
        pts: local
      });
      try {
        localStorage.setItem(LS_LAST_SIG, ptsSignature(local));
        localStorage.removeItem(LS_DIRTY);
      } catch (e) {}
    }

    emit('ok', '點數已同步到 Google 雲端硬碟（零流量消耗）', true);
    return changedLocal;
  } catch (err) {
    const isUnauth = err && err.code === 'drive/unauth';
    emit(isUnauth ? 'need_auth' : 'err', formatError(err));
    if (!silent) throw err;
    return false;
  } finally {
    syncing = false;
  }
}

export async function syncNow({ interactive = false, silent = false, force = false } = {}) {
  clearTimeout(debounceTimer);
  if (syncing) return false;

  const local = readLocalPts();
  if (!local) return false;

  const sig = ptsSignature(local);
  const lastSig = localStorage.getItem(LS_LAST_SIG) || '';
  if (!force && sig === lastSig && localStorage.getItem(LS_DIRTY) !== '1') {
    // 點數沒有任何變動 -> 0 次網路請求、0 流量消耗！
    if (loadToken()) emit('ok', '點數已是最新，無須傳輸');
    return true;
  }

  const token = await getValidToken(interactive);
  if (!token) {
    try { localStorage.setItem(LS_DIRTY, '1'); } catch (e) {}
    emit('need_auth', '有新點數待備份，點一下「☁️ 雲端點數」同步');
    return false;
  }

  syncing = true;
  emit('busy', '正在省流量備份點數到雲端硬碟…');
  try {
    const folderId = await ensureFolder(token);
    const fileId = await findPointsFile(token, folderId);

    // 先合併遠端（若雲端已有檔案），確保不會覆蓋家長端/其他裝置的加分
    let finalObj = local;
    if (fileId) {
      try {
        const remoteWrap = await downloadPointsFile(token, fileId);
        const remote = remoteWrap && remoteWrap.pts ? remoteWrap.pts : remoteWrap;
        finalObj = mergePts(local, remote);
        if (ptsSignature(finalObj) !== sig) {
          writeLocalPts(finalObj);
        }
      } catch (e) {}
    }

    await uploadPointsFile(token, folderId, fileId, {
      ver: 1,
      updatedAt: Date.now(),
      pts: finalObj
    });

    try {
      localStorage.setItem(LS_LAST_SIG, ptsSignature(finalObj));
      localStorage.removeItem(LS_DIRTY);
    } catch (e) {}

    emit('ok', '點數已自動備份到 Google 雲端硬碟', true);
    return true;
  } catch (err) {
    try { localStorage.setItem(LS_DIRTY, '1'); } catch (e) {}
    const isUnauth = err && err.code === 'drive/unauth';
    emit(isUnauth ? 'need_auth' : 'err', formatError(err));
    if (!silent) throw err;
    return false;
  } finally {
    syncing = false;
  }
}

// 只有點數真正變動時呼叫：5 秒防抖，批次成 1 次極小傳輸
export function notifyPointsChanged() {
  const local = readLocalPts();
  const sig = ptsSignature(local);
  if (sig === (localStorage.getItem(LS_LAST_SIG) || '')) return; // 沒變就不動

  try { localStorage.setItem(LS_DIRTY, '1'); } catch (e) {}
  clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    syncNow({ silent: true }).catch(() => {});
  }, 5000);
}

export async function connectDrive(clientIdInput) {
  if (clientIdInput && String(clientIdInput).trim()) {
    setClientId(clientIdInput);
  }
  const token = await getValidToken(true);
  if (!token) throw new Error('請先登入 Google 帳號以授權雲端硬碟');
  await pullAndMerge({ interactive: false, silent: false });
  return true;
}

export function onStatus(fn) {
  listeners.add(fn);
  try { fn(state); } catch (e) {}
  return () => listeners.delete(fn);
}

export function getStatus() {
  return state;
}

export function hasToken() {
  return !!loadToken();
}

// 若頁面重新整理時 sessionStorage 還有有效 token，自動更新狀態
if (loadToken()) {
  if (localStorage.getItem(LS_DIRTY) === '1') {
    emit('need_auth', '準備補傳待備份點數…');
    setTimeout(() => syncNow({ silent: true }).catch(() => {}), 2500);
  } else {
    emit('ok', '雲端硬碟已就緒（省流量自動同步）');
  }
}

// 家長遠端加減點數並直接寫入 Google 雲端硬碟（免 Firebase 額度）
export async function addRemotePoint(delta, why, dateStr, entry) {
  const token = await getValidToken(true);
  if (!token) throw new Error('請先連線 Google 雲端硬碟');
  const folderId = await ensureFolder(token);
  const fileId = await findPointsFile(token, folderId);
  let base = { log: [], rules: {}, rewards: [] };
  if (fileId) {
    try {
      const wrap = await downloadPointsFile(token, fileId);
      const remote = wrap && wrap.pts ? wrap.pts : wrap;
      if (remote && typeof remote === 'object') base = remote;
    } catch (e) {}
  }
  base.log = Array.isArray(base.log) ? base.log : [];
  base.log.push(entry || {
    at: Date.now(),
    d: dateStr || new Date().toISOString().slice(0, 10),
    p: Math.round(+delta || 0),
    why: '爸爸媽媽：' + why,
    key: null,
    kind: 'parent'
  });
  await uploadPointsFile(token, folderId, fileId, {
    ver: 1,
    updatedAt: Date.now(),
    pts: base
  });
  return base.log.reduce((a, r) => a + (+r.p || 0), 0);
}

window.gyDrive = {
  setDriveToken,
  clearDriveToken,
  getClientId,
  setClientId,
  connectDrive,
  syncNow,
  pullAndMerge,
  notifyPointsChanged,
  pushTabletStatus,
  scheduleTabletStatus,
  pullTabletStatus,
  addRemotePoint,
  onStatus,
  getStatus,
  hasToken
};
window.dispatchEvent(new Event('gydrive-ready'));
