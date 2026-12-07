// media-store.js — 星辉典籍 v2.2.1 统一 IndexedDB Blob 媒体库（解决 Base64 膨胀与配额溢出）

import { getHostWin } from './host.js';

const DB_NAME = 'chronicle_grimoire_media_v1';
const STORE_NAME = 'blobs';
export const MEDIA_SCHEME = 'cg-media://';

const objectUrlCache = new Map();
const pendingResolves = new Map();
let dbPromise = null;
let idbUnavailable = false;

function getIndexedDbApi() {
  try {
    const hw = getHostWin();
    if (hw?.indexedDB) return hw.indexedDB;
  } catch (_) {}
  try {
    if (typeof indexedDB !== 'undefined') return indexedDB;
  } catch (_) {}
  return null;
}

function openDb() {
  if (idbUnavailable) return Promise.reject(new Error('IndexedDB 不可用'));
  if (dbPromise) return dbPromise;
  const api = getIndexedDbApi();
  if (!api) {
    idbUnavailable = true;
    return Promise.reject(new Error('当前环境不支持 IndexedDB'));
  }
  dbPromise = new Promise((resolve, reject) => {
    try {
      const req = api.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        reject(req.error || new Error('IndexedDB 打开失败'));
      };
    } catch (err) {
      dbPromise = null;
      idbUnavailable = true;
      reject(err);
    }
  });
  return dbPromise;
}

export function isMediaRef(url) {
  return typeof url === 'string' && url.startsWith(MEDIA_SCHEME);
}

export function dataUrlToBlob(dataUrl) {
  const m = String(dataUrl || '').match(/^data:([^;,]+)?(;base64)?,(.*)$/i);
  if (!m) return null;
  const mime = m[1] || 'application/octet-stream';
  const isB64 = !!m[2];
  try {
    const raw = isB64 ? atob(m[3]) : decodeURIComponent(m[3]);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  } catch (_) {
    return null;
  }
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () => reject(reader.error || new Error('读取 Blob 失败'));
      reader.readAsDataURL(blob);
    } catch (err) {
      reject(err);
    }
  });
}

export async function saveMediaBlob(blob, prefix = 'img') {
  const id = `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put({ id, blob, size: blob.size || 0, type: blob.type || '', updatedAt: Date.now() });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB 写入失败'));
  });
  const ref = `${MEDIA_SCHEME}${id}`;
  try {
    const url = URL.createObjectURL(blob);
    objectUrlCache.set(ref, url);
  } catch (_) {}
  return ref;
}

/** 将 data:image/... 写入 IndexedDB 并返回 `cg-media://<id>`；失败时静默降级返回原 dataUrl */
export async function saveMediaFromDataUrl(dataUrl, prefix = 'img') {
  const s = String(dataUrl || '');
  if (!s.startsWith('data:image/')) return s;
  const blob = dataUrlToBlob(s);
  if (!blob) return s;
  try {
    return await saveMediaBlob(blob, prefix);
  } catch (err) {
    console.warn('[ChronicleGrimoire] IndexedDB 写入失败，已安全降级保留 Base64:', err);
    return s;
  }
}

export function getCachedMediaUrl(ref) {
  if (!ref) return '';
  if (!isMediaRef(ref)) return ref;
  return objectUrlCache.get(ref) || '';
}

export async function getMediaBlob(ref) {
  if (!isMediaRef(ref)) return null;
  try {
    const id = ref.slice(MEDIA_SCHEME.length);
    const db = await openDb();
    const rec = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    return rec?.blob || null;
  } catch (_) {
    return null;
  }
}

export async function resolveMediaUrl(ref) {
  if (!ref) return '';
  if (!isMediaRef(ref)) return ref;
  const cached = objectUrlCache.get(ref);
  if (cached) return cached;
  if (pendingResolves.has(ref)) return pendingResolves.get(ref);
  const p = (async () => {
    const blob = await getMediaBlob(ref);
    if (!blob) return '';
    try {
      const url = URL.createObjectURL(blob);
      objectUrlCache.set(ref, url);
      return url;
    } catch (_) {
      return '';
    } finally {
      pendingResolves.delete(ref);
    }
  })();
  pendingResolves.set(ref, p);
  return p;
}

/** 渲染 HTML 时生成安全 <img> 属性（支持普通 URL / dataUrl / cg-media:// 零闪烁缓存回填） */
export function buildMediaImgAttrs(url, alt = '', { extraClass = '', fallbackNextSibling = false } = {}) {
  const raw = String(url || '').trim();
  const escAttr = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  if (!raw) return '';
  const cls = extraClass ? ` class="${escAttr(extraClass)}"` : '';
  const onerr = fallbackNextSibling
    ? ` onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='block'"`
    : ` onerror="this.style.display='none'"`;
  if (isMediaRef(raw)) {
    const cached = getCachedMediaUrl(raw);
    if (cached) {
      return `<img${cls} src="${escAttr(cached)}" data-cg-media="${escAttr(raw)}" alt="${escAttr(alt)}"${onerr}/>`;
    }
    return `<img${cls} data-cg-media="${escAttr(raw)}" alt="${escAttr(alt)}" style="display:none"${onerr}/>`;
  }
  return `<img${cls} src="${escAttr(raw)}" alt="${escAttr(alt)}"${onerr}/>`;
}

/** 渲染后异步把所有带 data-cg-media 的 <img> / SVG <image> 回填为 Blob ObjectURL */
export function hydrateMediaElements(root) {
  if (!root?.querySelectorAll) return;
  const nodes = root.querySelectorAll('[data-cg-media]');
  nodes.forEach((el) => {
    const ref = el.getAttribute('data-cg-media');
    if (!isMediaRef(ref)) return;
    const apply = (url) => {
      if (!url || !el.isConnected) return;
      const tag = el.tagName.toLowerCase();
      if (tag === 'image') {
        el.setAttribute('href', url);
        el.style.display = '';
      } else {
        if (el.getAttribute('src') !== url) el.src = url;
        el.style.display = '';
        if (el.nextElementSibling?.classList?.contains('cg-avatar-monogram')) {
          el.nextElementSibling.style.display = 'none';
        }
      }
    };
    const cached = getCachedMediaUrl(ref);
    if (cached) apply(cached);
    else resolveMediaUrl(ref).then(apply);
  });
}

/** 自动把旧存档中较大的 data:image/ 头像迁入 IndexedDB，大幅缩减 chatMetadata / localStorage 体积 */
export async function migrateChatAvatarsToMediaStore(data) {
  if (!data || !Array.isArray(data.characters)) return 0;
  let migrated = 0;
  for (const ch of data.characters) {
    if (typeof ch?.avatar === 'string' && ch.avatar.startsWith('data:image/') && ch.avatar.length > 1024) {
      const ref = await saveMediaFromDataUrl(ch.avatar, 'av');
      if (isMediaRef(ref)) {
        ch.avatar = ref;
        migrated++;
      }
    }
  }
  return migrated;
}

/** 自动把设置中较大的 Base64 封皮迁入 IndexedDB */
export async function migrateCoverToMediaStore(settings) {
  if (!settings || typeof settings.customCoverUrl !== 'string') return false;
  if (!settings.customCoverUrl.startsWith('data:image/') || settings.customCoverUrl.length <= 1024) return false;
  const ref = await saveMediaFromDataUrl(settings.customCoverUrl, 'cov');
  if (isMediaRef(ref)) {
    settings.customCoverUrl = ref;
    return true;
  }
  return false;
}

/** 导出 JSON 备份时可选把 `cg-media://` 内联回 dataUrl，保证跨设备导入不丢头像 */
export async function inlineMediaRefsForExport(data) {
  let copy;
  try { copy = structuredClone(data); } catch (_) { copy = JSON.parse(JSON.stringify(data)); }
  if (!copy || !Array.isArray(copy.characters)) return copy;
  for (const ch of copy.characters) {
    if (isMediaRef(ch?.avatar)) {
      const blob = await getMediaBlob(ch.avatar);
      if (blob) {
        try { ch.avatar = await blobToDataUrl(blob); } catch (_) {}
      }
    }
  }
  return copy;
}

/** 统计 IndexedDB 媒体库占用（条数 + 估算字节） */
export async function getMediaStoreStats() {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        const totalBytes = list.reduce((sum, r) => sum + Number(r?.size || r?.blob?.size || 0), 0);
        resolve({ available: true, count: list.length, totalBytes });
      };
      req.onerror = () => reject(req.error);
    });
  } catch (_) {
    return { available: false, count: 0, totalBytes: 0 };
  }
}

/** 清理未被任何活跃引用集合使用的孤儿 Blob */
export async function pruneUnusedMedia(activeRefsSet) {
  try {
    const db = await openDb();
    const allKeys = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAllKeys();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    const keep = activeRefsSet instanceof Set ? activeRefsSet : new Set(activeRefsSet || []);
    const toDelete = allKeys.filter((id) => !keep.has(`${MEDIA_SCHEME}${id}`));
    if (!toDelete.length) return 0;
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const st = tx.objectStore(STORE_NAME);
      for (const id of toDelete) {
        st.delete(id);
        const ref = `${MEDIA_SCHEME}${id}`;
        const url = objectUrlCache.get(ref);
        if (url) {
          try { URL.revokeObjectURL(url); } catch (_) {}
          objectUrlCache.delete(ref);
        }
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    return toDelete.length;
  } catch (_) {
    return 0;
  }
}
