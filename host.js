// host.js — 星辉典籍 v1.5.0 统一宿主抽象层、五维归属锁 & 跨 iframe 世界书串行锁

export const CG_VERSION = '2.1.0';
const WB_LOCK_KEY = '__tavernHelperWorldbookWriteLocks_v1__';

export function getHostWin() {
  try {
    if (window.top && window.top.document) return window.top;
  } catch (_) {}
  try {
    if (window.parent && window.parent.document) return window.parent;
  } catch (_) {}
  return window;
}

export function getHostDoc() {
  const w = getHostWin();
  return (w && w.document) ? w.document : document;
}

export function getHostWindows() {
  const wins = [window];
  try {
    if (window.parent && window.parent !== window) wins.push(window.parent);
  } catch (_) {}
  try {
    if (window.top && window.top !== window && !wins.includes(window.top)) wins.push(window.top);
  } catch (_) {}
  return wins;
}

export function getHostStorage() {
  for (const w of getHostWindows().slice().reverse()) {
    try {
      if (w && w.localStorage) return w.localStorage;
    } catch (_) {}
  }
  return null;
}

export function getSTContext() {
  for (const w of getHostWindows().slice().reverse()) {
    try {
      if (w.SillyTavern && typeof w.SillyTavern.getContext === 'function') {
        return w.SillyTavern.getContext();
      }
    } catch (_) {}
  }
  return null;
}

export function getTavernHelper() {
  for (const w of getHostWindows()) {
    try {
      if (w.TavernHelper && typeof w.TavernHelper === 'object') return w.TavernHelper;
    } catch (_) {}
  }
  return null;
}

export function getMvuApi() {
  for (const w of getHostWindows()) {
    try {
      if (w.Mvu && typeof w.Mvu.getMvuData === 'function') return w.Mvu;
    } catch (_) {}
  }
  return null;
}

function fnv1a32(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(36);
}

export function getCurrentChatIdSafe(ctx = getSTContext()) {
  if (!ctx) return 'preview';
  const card = String(ctx.characterId ?? ctx.name2 ?? 'none');
  try {
    if (typeof ctx.getCurrentChatId === 'function') {
      const id = ctx.getCurrentChatId();
      if (id) return `${card}::${id}`;
    }
  } catch (_) {}
  const cid = String(ctx.chatId || ctx.chatMetadata?.chat_id || '');
  if (cid) return `${card}::${cid}`;
  const m0 = Array.isArray(ctx.chat) ? ctx.chat[0] : null;
  const stamp = m0 ? String(m0.send_date || m0.sendDate || '') : '';
  const head = m0 ? String(m0.mes || '').replace(/\s+/g, ' ').slice(0, 24) : '';
  return `${card}::${stamp}#${head || 'empty'}`;
}

export function getLastAiAnchor(ctx = getSTContext()) {
  const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && !m.is_user && !m.is_system && typeof m.mes === 'string') {
      return {
        floor: i,
        swipeId: m.swipe_id ?? 0,
        msgSig: `${m.mes.length}:${fnv1a32(m.mes)}`,
      };
    }
  }
  return { floor: -1, swipeId: 0, msgSig: '' };
}

/** 五维归属锁：防止异步同步响应晚到后覆写新聊天/新分支/已编辑楼层/已重置记录 */
export function captureOwnershipToken(data, ctx = getSTContext()) {
  const anchor = getLastAiAnchor(ctx);
  return {
    chatId: getCurrentChatIdSafe(ctx),
    floor: anchor.floor,
    swipeId: anchor.swipeId,
    msgSig: anchor.msgSig,
    revision: Number(data?._revision || 0),
    generation: Number(data?._generation || 0),
  };
}

export function verifyOwnershipToken(token, currentData, ctx = getSTContext()) {
  if (!token) return { ok: true, reason: '' };
  const chatId = getCurrentChatIdSafe(ctx);
  if (chatId !== token.chatId) {
    return { ok: false, reason: '当前聊天已切换，旧同步结果已自动作废' };
  }
  const anchor = getLastAiAnchor(ctx);
  if (anchor.floor !== token.floor) {
    return { ok: false, reason: `楼层已变化（#${token.floor} → #${anchor.floor}），旧同步结果已作废` };
  }
  if (anchor.swipeId !== token.swipeId) {
    return { ok: false, reason: '消息分支（Swipe）已切换，旧同步结果已作废' };
  }
  if (anchor.msgSig !== token.msgSig) {
    return { ok: false, reason: '锚点楼层正文已被编辑，旧同步结果已作废' };
  }
  if (Number(currentData?._generation || 0) !== token.generation) {
    return { ok: false, reason: '记录册已被重置，旧同步结果已作废' };
  }
  if (Number(currentData?._revision || 0) !== token.revision) {
    return { ok: false, reason: '同步期间已有新的本地修改，为防覆盖已放弃本次旧结果' };
  }
  return { ok: true, reason: '' };
}

/** 统一剪贴板复制（优先父窗口 clipboard，失败自动降级 execCommand） */
export async function copyTextSafe(text) {
  const str = String(text ?? '');
  const hw = getHostWin();
  const clip = hw?.navigator?.clipboard || navigator?.clipboard;
  if (clip && typeof clip.writeText === 'function') {
    try {
      await clip.writeText(str);
      return true;
    } catch (_) {}
  }
  try {
    const doc = getHostDoc();
    const ta = doc.createElement('textarea');
    ta.value = str;
    ta.setAttribute('readonly', 'true');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;';
    doc.body.appendChild(ta);
    ta.select();
    const ok = !!doc.execCommand?.('copy');
    ta.remove();
    return ok;
  } catch (_) {
    return false;
  }
}

/** 通用悬浮收纳坞契约（v38+ __floatingDockNative.api，不探测私有 DOM） */
export function getFloatingDockEntry(keys = ['chronicle-grimoire', 'cg-floating-book']) {
  try {
    const hw = getHostWin();
    const api = hw?.__floatingDockNative?.api;
    if (!api || typeof api.entryFor !== 'function') return null;
    const list = Array.isArray(keys) ? keys : [keys];
    for (const k of list) {
      if (!k) continue;
      const entry = api.entryFor(k);
      if (entry) return entry;
    }
  } catch (_) {}
  return null;
}

export function prefersReducedMotion() {
  try {
    const w = getHostWin();
    return !!(w?.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch (_) {
    return false;
  }
}


export function getEjsTemplate() {
  for (const w of getHostWindows()) {
    try {
      if (w.EjsTemplate && typeof w.EjsTemplate === 'object') return w.EjsTemplate;
    } catch (_) {}
  }
  return null;
}

export function getRequestHeadersSafe() {
  const ctx = getSTContext();
  try {
    if (typeof ctx?.getRequestHeaders === 'function') return ctx.getRequestHeaders();
  } catch (_) {}
  const hw = getHostWin();
  try {
    if (typeof hw?.getRequestHeaders === 'function') return hw.getRequestHeaders();
  } catch (_) {}
  return { 'Content-Type': 'application/json' };
}

/** 跨 iframe 串行世界书写入锁（与烟火 / 彼方共用同一全局锁表，避免并发写互相覆盖） */
export async function withWorldbookLock(bookName, task) {
  const key = String(bookName ?? '').trim();
  if (!key) return task();
  let root = globalThis;
  try {
    const hw = getHostWin();
    if (hw) {
      void hw[WB_LOCK_KEY];
      root = hw;
    }
  } catch (_) {
    root = globalThis;
  }
  if (!root[WB_LOCK_KEY] || typeof root[WB_LOCK_KEY] !== 'object') {
    root[WB_LOCK_KEY] = Object.create(null);
  }
  const locks = root[WB_LOCK_KEY];
  const prev = locks[key] ?? Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  const chain = prev.then(() => current);
  locks[key] = chain;
  await prev;
  try {
    return await task();
  } finally {
    release();
    if (locks[key] === chain) delete locks[key];
  }
}
