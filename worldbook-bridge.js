// worldbook-bridge.js — 星辉典籍 v2.0.0 标准世界书双灯投影 & 防自反馈读取引擎

import { getRequestHeadersSafe, getSTContext, getTavernHelper, withWorldbookLock } from './host.js';

export const BRIEF_ENTRY_NAME = '【星辉典籍】实时简报';
const GREEN_PREFIX = { char: '【星辉】档案·', priv: '【星辉】私密·', diary: '【星辉】回忆·' };
const SENSITIVE_NAME_WORDS = [
  '规则', '思维链', 'cot', 'MVU', 'mvu', '变量', '状态',
  'Status', 'Rule', 'rule', '检定', '叙事', '文风', 'InitVar', '格式',
];
export const MANAGED_BOOK_PREFIX = 'CG_Grimoire_';

/** 自身及常见兄弟插件自写条目标识：读取世界书时自动排除，杜绝自反馈污染循环 */
const PLUGIN_ENTRY_SIGNATURES = [
  { flag: 'grimoire', prefixes: ['【星辉典籍】', '【星辉】档案·', '【星辉】私密·', '【星辉】回忆·'], heads: ['[星辉典籍'] },
  { flag: 'yanhuo',   prefixes: ['【烟火】世界动向', '【烟火】组织·', '【烟火】地区·', '【烟火】事态·', '【烟火】往事·'], heads: ['[烟火 ·'] },
  { flag: 'bifang',   prefixes: ['【彼方】NPC幕后生活', '【彼方】NPC明细·', '【彼方】角色信息明细·'], heads: ['[彼方 ·'] },
  { flag: 'daoyan',   prefixes: ['【剧情导演】'], heads: ['[剧情导演 ·'] },
];

let _lastWbStatus = {
  status: 'idle',    // 'idle' | 'synced' | 'pending' | 'skipped' | 'stale' | 'error'
  bookName: '',
  greenCount: 0,
  message: '尚未执行世界书写入',
  at: 0,
};

export function getWorldbookRuntimeStatus() {
  return { ..._lastWbStatus };
}

function setWbStatus(patch) {
  _lastWbStatus = { ..._lastWbStatus, ...patch, at: Date.now() };
  return getWorldbookRuntimeStatus();
}

/** 按换行拆解排除词列表（保留词内空格、逗号、顿号，避免误伤） */
export function parseExcludeLines(raw) {
  if (Array.isArray(raw)) {
    return raw.map((x) => String(x || '').trim()).filter(Boolean);
  }
  return String(raw ?? '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

/** 读取世界书时判断是否应排除（自动排除插件自写条目 + 用户换行排除名单） */
export function shouldExcludeWorldbookEntry(entry, userExcludeRaw = []) {
  if (!entry || typeof entry !== 'object') return true;
  const name = String(entry.name || entry.title || '').trim();
  const comment = String(entry.comment || '').trim();
  const headTitle = name || comment;
  const content = String(entry.content || '').trim();

  for (const sig of PLUGIN_ENTRY_SIGNATURES) {
    if (entry.extra?.[sig.flag] === true) return true;
    if (sig.prefixes.some((p) => headTitle.startsWith(p) || comment.startsWith(p))) return true;
    if (sig.heads.some((h) => content.startsWith(h))) return true;
  }

  const excludes = parseExcludeLines(userExcludeRaw);
  if (excludes.length) {
    const lowName = name.toLowerCase();
    const lowComment = comment.toLowerCase();
    for (const kw of excludes) {
      const k = kw.toLowerCase();
      if (k && (lowName.includes(k) || lowComment.includes(k))) return true;
    }
  }
  return false;
}

/** 绿灯动态条目名脱敏：避免角色名含 MVU/规则/状态 等字样时被其他插件的排除表误杀 */
function safeGreenEntryName(role, label) {
  const prefix = GREEN_PREFIX[role] || '【星辉】档案·';
  const rawLabel = String(label || '').trim() || '角色';
  const hasSensitive = SENSITIVE_NAME_WORDS.some((w) => rawLabel.toLowerCase().includes(w.toLowerCase()));
  if (!hasSensitive) return `${prefix}${rawLabel}`;
  let clean = rawLabel;
  for (const w of SENSITIVE_NAME_WORDS) {
    clean = clean.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), '');
  }
  clean = clean.replace(/[\s\-_·]+/g, '').trim() || '条目';
  let h = 5381;
  for (let i = 0; i < rawLabel.length; i++) h = ((h << 5) + h) ^ rawLabel.charCodeAt(i);
  return `${prefix}${clean}-${(h >>> 0).toString(16).slice(0, 6)}`;
}

/** 单条目注释围栏分区更新（借鉴 ST-UniPhone：开关任意模块仅精准刷新对应分区） */
export function upsertCommentFence(baseText, sectionKey, bodyText) {
  const begin = `<!-- cg:${sectionKey}:begin -->`;
  const end = `<!-- cg:${sectionKey}:end -->`;
  const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`${escRe(begin)}[\\s\\S]*?${escRe(end)}\\n?`, 'g');
  const stripped = String(baseText || '').replace(re, '').trim();
  const cleanBody = String(bodyText || '').trim();
  if (!cleanBody) return stripped;
  const block = `${begin}\n${cleanBody}\n${end}`;
  return stripped ? `${stripped}\n\n${block}` : block;
}

function isOwnEntry(e) {
  const n = String(e?.name || e?.comment || '');
  return (
    e?.extra?.grimoire === true ||
    n === BRIEF_ENTRY_NAME ||
    Object.values(GREEN_PREFIX).some((p) => n.startsWith(p))
  );
}

function isGreenEntry(e) {
  const n = String(e?.name || e?.comment || '');
  return (
    e?.extra?.grimoireRole === 'char' ||
    e?.extra?.grimoireRole === 'priv' ||
    e?.extra?.grimoireRole === 'diary' ||
    Object.values(GREEN_PREFIX).some((p) => n.startsWith(p))
  );
}

function sanitizeBookSlug(name) {
  return String(name || 'default').trim().replace(/[^\w\u4e00-\u9fa5\-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'default';
}

function resolveManagedLinkedBookName(ctx) {
  const active = ctx?.characters?.[ctx?.characterId];
  const cardName = active?.name || ctx?.name2 || 'default';
  return `${MANAGED_BOOK_PREFIX}${sanitizeBookSlug(cardName)}`;
}

/** 构造绿灯按需档案条目（平时 0 Token，正文提到角色名/别名才由 ST 激活） */
export function buildGreenArchiveSpecs(characters, { includePrivate = false, formatCharDetail, formatPrivateDetail, excludeIds = [] } = {}) {
  const skip = new Set(excludeIds || []);
  const specs = [];
  for (const c of Array.isArray(characters) ? characters : []) {
    if (!c?.name || skip.has(c.id) || (c.archived === true && !c.isUser && c.id !== 'user')) continue;
    const aliases = String(c.aliases || '').split(/[、,，/｜|]+/).map((s) => s.trim()).filter((s) => s.length >= 2);
    const keys = Array.from(new Set([String(c.name).trim(), ...aliases])).filter(Boolean);
    if (!keys.length) continue;

    const detail = typeof formatCharDetail === 'function' ? String(formatCharDetail(c) || '').trim() : '';
    if (detail) {
      specs.push({
        role: 'char',
        key: String(c.id || c.name),
        label: String(c.name).trim(),
        keys,
        content: `[星辉典籍 · 绿灯档案（按需触发）]\n${detail}`,
      });
    }

    if (includePrivate && c.privateProfile && typeof formatPrivateDetail === 'function') {
      const pText = String(formatPrivateDetail(c) || '').trim();
      if (pText) {
        specs.push({
          role: 'priv',
          key: String(c.id || c.name),
          label: String(c.name).trim(),
          keys,
          content: `[星辉典籍 · 绿灯私密档案（按需触发）]\n${pText}`,
        });
      }
    }
  }
  return specs;
}

/** 构造绿灯「回忆日记」条目（仅当用户勾选入书且正文提到关键词时激活，平时 0 Token） */
export function buildGreenDiarySpecs(characters) {
  const specs = [];
  for (const c of Array.isArray(characters) ? characters : []) {
    if (!c?.name || !Array.isArray(c.diaries)) continue;
    const aliases = String(c.aliases || '').split(/[、,，/｜|]+/).map((s) => s.trim()).filter((s) => s.length >= 2);
    for (const d of c.diaries) {
      if (!d || d.wbRecall !== true || !String(d.content || '').trim()) continue;
      const extraKeys = String(d.wbKeywords || '').split(/[、,，/｜|；;]+/).map((s) => s.trim()).filter((s) => s.length >= 1);
      const titleClean = String(d.title || '').replace(/[《》「」【】""'']/g, '').trim();
      const keys = Array.from(new Set(
        extraKeys.length
          ? extraKeys
          : [titleClean.length >= 2 ? titleClean : '', String(c.name).trim(), ...aliases]
      )).filter(Boolean);
      if (!keys.length) continue;
      const dateStr = d.dateLabel || d.worldTime || d.createdAt || '';
      const label = `${String(c.name).trim()}-${(titleClean || '日记').slice(0, 14)}`;
      const body = [
        `[星辉典籍 · 角色回忆日记（绿灯按需触发）]`,
        `作者：${c.name}${dateStr ? ` ｜ 落款：${dateStr}` : ''} ｜ 标题：《${d.title || '无题'}》`,
        String(d.content || '').trim(),
      ].join('\n');
      specs.push({
        role: 'diary',
        key: `${c.id || c.name}::${d.id || label}`,
        label,
        keys,
        content: body,
      });
    }
  }
  return specs;
}

/**
 * 同步蓝灯常驻简报（注释围栏分区）+ 绿灯按需档案到目标世界书
 * targetMode: 'primary'（角色卡主世界书）| 'chat'（聊天世界书，群聊必选）| 'linked'（独立挂载世界书）
 */
export async function syncGrimoireWorldbook({
  enabled = true,
  targetMode = 'primary',
  sections = {},     // { state, rule, emotion }
  greenSpecs = [],
  positionType = 'after_character_definition',
  depth = 2,
  order = 120,
  guardFn = () => true,
} = {}) {
  const th = getTavernHelper();
  const ctx = getSTContext();
  if (!ctx) {
    return setWbStatus({ status: 'skipped', bookName: '', greenCount: 0, message: '预览模式不写入酒馆世界书' });
  }
  if (!th || typeof th.getWorldbook !== 'function') {
    return setWbStatus({
      status: 'skipped',
      bookName: '',
      greenCount: 0,
      message: '未检测到 TavernHelper 世界书接口（需安装酒馆助手 JS-Slash-Runner，否则请改用 makeLast / 原生扩展槽）',
    });
  }
  if (!guardFn()) {
    return setWbStatus({ status: 'stale', message: '聊天或分支已切换，已放弃旧投影写入' });
  }

  let bookName = null;
  try {
    if (targetMode === 'chat') {
      bookName = (typeof th.getOrCreateChatWorldbook === 'function'
        ? await Promise.resolve(th.getOrCreateChatWorldbook('current'))
        : null)
        || (typeof th.getChatWorldbookName === 'function' ? th.getChatWorldbookName('current') : null);
    } else if (targetMode === 'linked') {
      bookName = resolveManagedLinkedBookName(ctx);
      if (enabled && typeof th.createWorldbook === 'function') {
        const existingList = (typeof th.getWorldbookNames === 'function' ? th.getWorldbookNames() : null)
          || (Array.isArray(ctx?.worldNames) ? ctx.worldNames : []);
        if (!Array.isArray(existingList) || !existingList.includes(bookName)) {
          await Promise.resolve(th.createWorldbook(bookName, [])).catch(() => {});
        }
      }
      // 尽量挂载为当前角色卡的 additional linked worldbook（绝不覆盖原卡 primary 主世界书）
      if (enabled && typeof th.getCharWorldbookNames === 'function' && typeof th.rebindCharWorldbooks === 'function' && !ctx.groupId) {
        try {
          const cur = await Promise.resolve(th.getCharWorldbookNames('current'));
          if (cur && typeof cur === 'object') {
            const adds = Array.isArray(cur.additional) ? cur.additional.slice() : [];
            if (cur.primary !== bookName && !adds.includes(bookName)) {
              adds.push(bookName);
              await Promise.resolve(th.rebindCharWorldbooks('current', { ...cur, additional: adds }));
            }
          }
        } catch (_) {}
      }
    } else {
      const names = typeof th.getCharWorldbookNames === 'function'
        ? await Promise.resolve(th.getCharWorldbookNames('current')).catch(() => null)
        : null;
      bookName = names?.primary || null;
    }
  } catch (err) {
    return setWbStatus({ status: 'error', message: `解析目标世界书失败：${err?.message || err}` });
  }

  if (!bookName) {
    const isGroup = !!ctx?.groupId;
    return setWbStatus({
      status: 'pending',
      bookName: '',
      greenCount: 0,
      message: isGroup
        ? '群聊没有单一角色卡主世界书，请在下方将落点切换为「聊天世界书」'
        : '当前角色卡未绑定主世界书，可先绑定，或切换为「独立挂载书 / 聊天世界书」',
    });
  }

  try {
    return await withWorldbookLock(bookName, async () => {
      if (!guardFn()) {
        return setWbStatus({ status: 'stale', bookName, message: '聊天或分支已切换，已放弃旧投影写入' });
      }
      if (!enabled) {
        if (typeof th.deleteWorldbookEntries === 'function') {
          await Promise.resolve(th.deleteWorldbookEntries(bookName, isOwnEntry));
        }
        return setWbStatus({ status: 'synced', bookName, greenCount: 0, message: `已从「${bookName}」移除星辉典籍条目` });
      }

      const rawExisting = await Promise.resolve(th.getWorldbook(bookName)).catch(() => null);
      const existing = Array.isArray(rawExisting) ? rawExisting : [];
      const oldBrief = existing.find((e) => isOwnEntry(e) && !isGreenEntry(e));
      let briefContent = oldBrief?.content || '[星辉典籍 · 实时简报]';
      for (const [secKey, secVal] of Object.entries(sections || {})) {
        briefContent = upsertCommentFence(briefContent, secKey, secVal);
      }

      const safeGreens = Array.isArray(greenSpecs) ? greenSpecs : [];
      const oldGreens = existing.filter(isGreenEntry);
      const matchSpec = (entry, sp) => (
        entry?.extra?.grimoireRole === sp.role && String(entry?.extra?.grimoireKey || '') === String(sp.key)
      );

      const staleUids = new Set(
        oldGreens
          .filter((e) => !safeGreens.some((sp) => matchSpec(e, sp)))
          .map((e) => e.uid)
          .filter((u) => u !== undefined && u !== null)
      );
      if (staleUids.size && typeof th.deleteWorldbookEntries === 'function') {
        await Promise.resolve(th.deleteWorldbookEntries(bookName, (e) => isGreenEntry(e) && staleUids.has(e.uid)));
      }

      const antiRecursion = { prevent_incoming: true, prevent_outgoing: true, delay_until: null };
      const posObj = positionType === 'at_depth'
        ? { type: 'at_depth', role: 'system', depth: Math.max(0, Math.round(Number(depth) || 0)), order }
        : { type: positionType || 'after_character_definition', role: 'system', depth: 0, order };

      if ((oldBrief || oldGreens.length) && typeof th.updateWorldbookWith === 'function') {
        await Promise.resolve(th.updateWorldbookWith(bookName, (list) => (Array.isArray(list) ? list : []).map((e) => {
          if (isOwnEntry(e) && !isGreenEntry(e)) {
            return {
              ...e,
              name: BRIEF_ENTRY_NAME,
              content: briefContent,
              enabled: true,
              position: posObj,
              recursion: antiRecursion,
              extra: { ...(e.extra || {}), grimoire: true, grimoireRole: 'brief' },
            };
          }
          if (isGreenEntry(e)) {
            const sp = safeGreens.find((s) => matchSpec(e, s));
            if (!sp) return e;
            return {
              ...e,
              name: safeGreenEntryName(sp.role, sp.label),
              content: sp.content,
              enabled: true,
              strategy: {
                ...(e.strategy || {}),
                type: 'selective',
                keys: sp.keys,
                keys_secondary: { logic: 'not_any', keys: [] },
                scan_depth: 'same_as_global',
              },
              recursion: antiRecursion,
              extra: { ...(e.extra || {}), grimoire: true, grimoireRole: sp.role, grimoireKey: sp.key },
            };
          }
          return e;
        })));
      }

      const toCreate = [];
      if (!oldBrief) {
        toCreate.push({
          name: BRIEF_ENTRY_NAME,
          content: briefContent,
          enabled: true,
          probability: 100,
          strategy: { type: 'constant', keys: [], keys_secondary: { logic: 'not_any', keys: [] }, scan_depth: 'same_as_global' },
          position: posObj,
          recursion: antiRecursion,
          extra: { grimoire: true, grimoireRole: 'brief' },
        });
      }
      safeGreens.forEach((sp, i) => {
        if (!oldGreens.some((e) => matchSpec(e, sp))) {
          toCreate.push({
            name: safeGreenEntryName(sp.role, sp.label),
            content: sp.content,
            enabled: true,
            probability: 100,
            strategy: {
              type: 'selective',
              keys: sp.keys,
              keys_secondary: { logic: 'not_any', keys: [] },
              scan_depth: 'same_as_global',
            },
            position: { ...posObj, order: order + 1 + i },
            recursion: antiRecursion,
            extra: { grimoire: true, grimoireRole: sp.role, grimoireKey: sp.key },
          });
        }
      });
      if (toCreate.length && typeof th.createWorldbookEntries === 'function') {
        await Promise.resolve(th.createWorldbookEntries(bookName, toCreate));
      }

      return setWbStatus({
        status: 'synced',
        bookName,
        greenCount: safeGreens.length,
        message: `已同步到「${bookName}」（1 条蓝灯简报 + ${safeGreens.length} 条绿灯按需档案）`,
      });
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[ChronicleGrimoire] 世界书同步失败:', err);
    return setWbStatus({ status: 'error', bookName, message: `写入「${bookName}」失败：${msg}` });
  }
}

/** 借鉴 ST-UniPhone：一键复制当前角色卡副本（无损测试/挂载，绝不污染原卡） */
export async function duplicateCurrentCharacterCard() {
  const ctx = getSTContext();
  const active = ctx?.characters?.[ctx?.characterId];
  if (!active?.avatar) throw new Error('当前未选中单一角色卡（群聊不支持复制单卡）');
  const resp = await fetch('/api/characters/duplicate', {
    method: 'POST',
    headers: getRequestHeadersSafe(),
    body: JSON.stringify({ avatar_url: active.avatar }),
  });
  if (!resp.ok) {
    const t = await resp.text().catch(() => '');
    throw new Error(`复制角色卡失败 (${resp.status}) ${t.slice(0, 120)}`);
  }
  const result = await resp.json().catch(() => ({ ok: true }));
  try { await ctx.getCharacters?.(); } catch (_) {}
  return { ok: true, sourceName: active.name || '', result };
}

/** 清理已删除角色卡残留的独立 CG_Grimoire_* 孤儿世界书 */
export async function cleanupOrphanManagedWorldbooks() {
  const ctx = getSTContext();
  const th = getTavernHelper();
  const allBooks = (typeof th?.getWorldbookNames === 'function' ? th.getWorldbookNames() : null)
    || (Array.isArray(ctx?.worldNames) ? ctx.worldNames : []);
  if (!Array.isArray(allBooks) || !allBooks.length) {
    return { removed: [], scanned: 0 };
  }
  const activeNames = new Set(
    (Array.isArray(ctx?.characters) ? ctx.characters : [])
      .map((c) => `${MANAGED_BOOK_PREFIX}${sanitizeBookSlug(c?.name)}`)
  );
  const managed = allBooks.filter((b) => typeof b === 'string' && b.startsWith(MANAGED_BOOK_PREFIX));
  const orphans = managed.filter((b) => !activeNames.has(b));
  const removed = [];
  for (const name of orphans) {
    try {
      if (typeof th?.deleteWorldbook === 'function') {
        await Promise.resolve(th.deleteWorldbook(name));
        removed.push(name);
      } else {
        const r = await fetch('/api/worldinfo/delete', {
          method: 'POST',
          headers: getRequestHeadersSafe(),
          body: JSON.stringify({ name }),
        });
        if (r.ok) removed.push(name);
      }
    } catch (_) {}
  }
  return { removed, scanned: managed.length };
}
