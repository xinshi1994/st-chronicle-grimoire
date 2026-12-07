// archive-pool.js — 星辉典籍 v2.2.1 聊天级内容指纹归档池（快照日记去重，消除 9 倍存档膨胀）

function cloneSafe(v) {
  try { return structuredClone(v); } catch (_) {}
  try { return JSON.parse(JSON.stringify(v)); } catch (_) { return v; }
}

function canonicalStringify(val) {
  if (Array.isArray(val)) return `[${val.map(canonicalStringify).join(',')}]`;
  if (val && typeof val === 'object') {
    const keys = Object.keys(val).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalStringify(val[k])}`).join(',')}}`;
  }
  return JSON.stringify(val ?? null);
}

/** 64 位双哈希（FNV-1a + Murmur-mix），冲突率极低且遇冲突自动加 -2/-3 后缀 */
function dualHash64(str) {
  let h1 = 2166136261 >>> 0;
  let h2 = 2538058380 >>> 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = Math.imul(h2 ^ c, 1540483477) >>> 0;
    h2 = (h2 ^ (h2 >>> 15)) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export function ensureArchivePool(data) {
  if (!data || typeof data !== 'object') return {};
  if (!data._archivePool || typeof data._archivePool !== 'object' || Array.isArray(data._archivePool)) {
    data._archivePool = {};
  }
  return data._archivePool;
}

export function internPoolItems(pool, prefix, items) {
  const refs = [];
  const targetPool = (pool && typeof pool === 'object') ? pool : {};
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== 'object') continue;
    const sig = canonicalStringify(item);
    const base = `${prefix}_${dualHash64(sig)}`;
    let key = base;
    for (let n = 2; ; n++) {
      if (!(key in targetPool) || canonicalStringify(targetPool[key]) === sig) break;
      key = `${base}-${n}`;
    }
    if (!(key in targetPool)) targetPool[key] = cloneSafe(item);
    refs.push(key);
  }
  return refs;
}

export function resolvePoolItems(pool, refs) {
  if (!Array.isArray(refs)) return [];
  const src = (pool && typeof pool === 'object') ? pool : {};
  const out = [];
  for (const ref of refs) {
    if (typeof ref === 'string' && ref in src) out.push(cloneSafe(src[ref]));
  }
  return out;
}

/** 压缩角色数组进楼层快照：Base64 头像抽离、长日记与评论入归档池仅存引用 ID */
export function deflateCharsForSnapshot(characters, pool) {
  return (Array.isArray(characters) ? characters : []).map((ch) => {
    const copy = cloneSafe(ch);
    if (typeof copy.avatar === 'string' && copy.avatar.startsWith('data:image/')) {
      copy.avatar = '__CG_AVATAR_REF__';
    }
    if (Array.isArray(copy.diaries) && copy.diaries.length > 0 && pool) {
      copy._diaryRefs = internPoolItems(pool, 'd', copy.diaries);
      delete copy.diaries;
    }
    return copy;
  });
}

/** 从楼层快照还原角色数组（向后兼容旧版未入池的直存 diaries） */
export function inflateCharsFromSnapshot(slimChars, pool) {
  return (Array.isArray(slimChars) ? slimChars : []).map((ch) => {
    const copy = cloneSafe(ch);
    if (Array.isArray(copy._diaryRefs)) {
      copy.diaries = resolvePoolItems(pool, copy._diaryRefs);
      delete copy._diaryRefs;
    }
    return copy;
  });
}

/** 回收不再被任何现存快照引用的归档池条目 */
export function gcArchivePool(data) {
  if (!data || !data._archivePool || typeof data._archivePool !== 'object') return 0;
  const used = new Set();
  for (const snap of Array.isArray(data._snapshots) ? data._snapshots : []) {
    for (const ch of Array.isArray(snap?.characters) ? snap.characters : []) {
      if (Array.isArray(ch?._diaryRefs)) {
        for (const r of ch._diaryRefs) used.add(r);
      }
    }
  }
  let removed = 0;
  for (const key of Object.keys(data._archivePool)) {
    if (!used.has(key)) {
      delete data._archivePool[key];
      removed++;
    }
  }
  if (!Object.keys(data._archivePool).length) delete data._archivePool;
  return removed;
}

/** 统计归档池中去重存储的条目数 */
export function getArchivePoolStats(data) {
  const pool = data?._archivePool;
  if (!pool || typeof pool !== 'object') return { count: 0, approxBytes: 0 };
  const keys = Object.keys(pool);
  let approxBytes = 0;
  try { approxBytes = JSON.stringify(pool).length; } catch (_) {}
  return { count: keys.length, approxBytes };
}
