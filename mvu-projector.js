// mvu-projector.js — 星辉典籍 v2.4.6 通用 MVU 字段投影引擎（典籍 → 原卡 stat_data）
// 铁律：只覆写原卡 stat_data 中「已经存在且数据类型一致」的键，绝不凭空新增陌生键，绝不触碰原卡独有机制数值（HP/SAN/六维/经验/载具等）。

import { getHostWin, getHostWindows, getMvuApi, getSTContext, getTavernHelper } from './host.js';
import { isCharacterDead, splitAliases } from './tier-c-helpers.js';

export const DEFAULT_MVU_PROJECTOR = {
  enabled: true,
  autoOnMvuEnd: true,        // 监听 Mvu.events.VARIABLE_UPDATE_ENDED 自动对齐共有字段
  syncBonds: true,           // 同步好感 / 恶感 / 关系 / 评价（支持嵌套角色节点 + 扁平好感表）
  syncUserBasic: true,       // 同步主角基础资料（含 队伍.队长 空值补填）
  userBasicOnlyEmpty: true,  // true = 仅原卡为空/未命名/User 时补填；false = 始终以典籍为准
  syncNpcBasic: false,       // 同步队友/NPC 基础资料（默认关）
  syncOutfitText: false,     // 同步纯文本着装字段（复杂多槽装备对象自动跳过）
  syncDeathStatus: false,    // 可选：同步已故角色的存活/状态布尔或文本键（默认关，防误改游戏机制）
  customMappings: '',        // 进阶：每行一条 `源 -> 目标路径`，如 `user.name -> 队伍.队长` 或 `npc.affinity -> 羁绊.{name}.好感`
  excludePaths: '',          // 进阶：每行一个排除路径前缀/关键词，命中则绝不覆写
};

const USER_CONTAINER_KEYS = new Set([
  '人物', '主角', '玩家', '自己', '主控', '本人', '角色', '基础信息', '基本信息', '个人资料', '个人信息',
  'user', 'player', 'protagonist', 'hero', 'mc', 'self', 'profile', 'character',
]);

const SQUAD_CONTAINER_KEYS = new Set([
  '队伍', '小队', '车队', '团队', '队', 'team', 'squad', 'party', 'guild', 'group',
]);

const LEADER_FIELD_KEYS = ['队长', '领队', '团长', '车长', '首领', '主控', 'leader', 'captain'];

const SKIP_SUBTREE_KEYS = new Set([
  '世界', 'world', '载具', 'vehicle', 'car', 'rv', '车', '车辆', '天气', 'weather', '时间', 'time',
  '地图', 'map', '任务', 'quest', 'quests', '日志', 'log', 'logs',
  '系统', 'system', '商店', 'shop', '市场', 'market', '背包', 'inventory', '仓库', 'storage',
  'grimoire', 'chronicle_grimoire_mvu', 'stat_data_meta',
]);

const TEAM_CONTAINER_KEYS = new Set([
  '队友', '同伴', '成员', '队伍成员', 'npc', 'npcs', 'characters', 'companions', 'members', 'allies', '角色列表', '人物列表', '羁绊角色', '攻略对象',
]);

const REL_CONTAINER_KEYS = new Set([
  'relations', 'bonds', 'relationships', 'social', 'rel',
  '关系', '关系网', '人际关系', '羁绊', '人物关系', '社交', '好感列表', '他人关系',
]);

const FLAT_AFF_MAP_KEYS = new Set([
  '好感度', '好感', '好感表', '好感值', '亲密度', '喜爱度', '信任度', 'affinity', 'affection', 'favor', 'favorability', 'intimacy',
]);
const FLAT_HOS_MAP_KEYS = new Set([
  '恶感度', '恶感', '恶感表', '敌意', '厌恶度', 'hostility', 'dislike', 'hatred',
]);

const AFF_KEYS = ['好感度', '好感', '好感值', '亲密度', '喜爱度', '信任度', 'affinity', 'affection', 'favor', 'favorability', 'likeability', 'likability', 'intimacy'];
const HOS_KEYS = ['恶感度', '恶感', '敌意', '厌恶度', '仇恨度', 'hostility', 'dislike', 'hatred', 'antipathy'];
const REL_LABEL_KEYS = ['关系', '关系称呼', '定位', '态度', 'relation', 'relationship'];
const REL_COMMENT_KEYS = ['评价', '印象', '看法', '心理评价', '备注', 'comment', 'impression'];

const BASIC_FIELD_MAP = [
  { src: 'name',        label: '姓名', keys: ['姓名', '名字', '角色名', '称呼', '名称', 'name'] },
  { src: 'gender',      label: '性别', keys: ['性别', 'gender', 'sex'] },
  { src: 'age',         label: '年龄', keys: ['年龄', 'age'] },
  { src: 'height',      label: '身高', keys: ['身高', 'height'] },
  { src: 'race',        label: '种族', keys: ['种族', '血统', '物种', 'race', 'species'] },
  { src: 'title',       label: '身份', keys: ['职业', '身份', '头衔', '定位', '称号', 'title', 'job', 'class', 'occupation'] },
  { src: 'personality', label: '性格', keys: ['性格', '性情', 'personality'] },
  { src: 'appearance',  label: '外貌', keys: ['外貌', '容貌', '外形', '长相', 'appearance'] },
  { src: 'background',  label: '背景', keys: ['背景', '身世', '简介', '生平', 'background', 'bio'] },
  { src: 'mentalState', label: '心理', keys: ['心理状态', '心情', '情绪', '心态', 'mentalState', 'mood'] },
  { src: 'innerThoughts', label: '心声', keys: ['心里话', '内心', '内心独白', 'innerThoughts', 'thoughts'] },
];

const OUTFIT_TEXT_KEYS = ['着装', '穿着', '服装', '衣着', '穿搭', '装束', 'outfit', 'clothing_desc', 'attire'];

const EMPTY_PLACEHOLDER_RE = /^(?:未命名|未登记|未设定|未设|未填写|未记录|未知|暂无|暂无记录|无|空|user|you|unnamed|unknown|none|null|n\/a|tbd|—+|-+|\?+|？+|你|主角|玩家|旅者|默认)$/i;

// 撤销快照与最近投影历史（会话内轻量缓存，不膨胀存档）
const MAX_HISTORY = 6;
let _lastUndoSnapshot = null; // { at, source, channels, entries: [{ path, oldRaw, newRaw }] }
const _projectionHistory = [];

export function getLastProjectionUndoInfo() {
  if (!_lastUndoSnapshot || !_lastUndoSnapshot.entries?.length) return null;
  return {
    at: _lastUndoSnapshot.at,
    count: _lastUndoSnapshot.entries.length,
    channels: _lastUndoSnapshot.channels || [],
    sample: _lastUndoSnapshot.entries.slice(0, 3).map((e) => `${e.path}: ${formatPreviewVal(e.newRaw)} → ${formatPreviewVal(e.oldRaw)}`),
  };
}

export function getProjectionHistory() {
  return _projectionHistory.slice().reverse();
}

function isPlaceholderText(v) {
  const s = String(v ?? '').trim();
  if (!s) return true;
  return EMPTY_PLACEHOLDER_RE.test(s);
}

function clamp0100(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, Math.round(v)));
}

function cloneSafe(obj) {
  try { return structuredClone(obj); } catch (_) {}
  try { return JSON.parse(JSON.stringify(obj)); } catch (_) { return obj; }
}

function formatPreviewVal(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  const s = typeof v === 'string' ? v : String(v);
  return s.length > 28 ? `${s.slice(0, 27)}…` : s;
}

function parseExcludeRules(raw) {
  return String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('//'));
}

function isPathExcluded(path, excludeRules) {
  if (!path || !excludeRules?.length) return false;
  const pLow = path.toLowerCase();
  return excludeRules.some((r) => {
    const rLow = r.toLowerCase();
    return path === r || path.startsWith(`${r}.`) || path.startsWith(`${r}[`) || pLow.includes(rLow);
  });
}

function parseCustomMappings(raw) {
  const out = [];
  for (const line of String(raw || '').split(/\r?\n/)) {
    const s = line.trim();
    if (!s || s.startsWith('#') || s.startsWith('//')) continue;
    const m = s.match(/^([a-zA-Z0-9_.]+)\s*(?:->|=>|→|=)\s*(.+)$/);
    if (!m) continue;
    const src = m[1].trim();
    const dst = m[2].trim().replace(/^stat_data\./, '').replace(/^\//, '').replace(/\//g, '.');
    if (src && dst && !dst.includes('..')) out.push({ src, dst });
  }
  return out.slice(0, 40);
}

/** 路径分段解析：支持 `人物.姓名`、`队友[0].好感`、`队友.老周.好感[0]` */
function parsePathSegments(pathStr) {
  const segs = [];
  const re = /([^.[\]]+)|\[(\d+)\]/g;
  let m;
  while ((m = re.exec(String(pathStr || ''))) !== null) {
    if (m[1] !== undefined) segs.push(m[1]);
    else if (m[2] !== undefined) segs.push(Number(m[2]));
  }
  return segs;
}

function resolveParentByPath(root, pathStr) {
  const segs = parsePathSegments(pathStr);
  if (!segs.length) return null;
  let cur = root;
  for (let i = 0; i < segs.length - 1; i++) {
    const k = segs[i];
    if (!cur || typeof cur !== 'object') return null;
    if (typeof k === 'number') {
      if (!Array.isArray(cur) || k < 0 || k >= cur.length) return null;
      cur = cur[k];
    } else {
      if (!Object.prototype.hasOwnProperty.call(cur, k)) return null;
      cur = cur[k];
    }
  }
  if (!cur || typeof cur !== 'object') return null;
  const leaf = segs[segs.length - 1];
  if (typeof leaf === 'number') {
    if (!Array.isArray(cur) || leaf < 0 || leaf >= cur.length) return null;
  } else if (!Object.prototype.hasOwnProperty.call(cur, leaf)) {
    return null;
  }
  return { parent: cur, key: leaf };
}

function isLikelyTeamNameKey(key) {
  return /(小队|队伍|载具|车|船|组织|势力|帮派|世界|地点|场景|编号|id|标题|任务|武器|装备)/i.test(String(key || ''));
}

function looksLikeUserNode(node, keyHint, userName, depth) {
  if (!node || typeof node !== 'object' || Array.isArray(node) || node._cgMirror === true) return false;
  const k = String(keyHint || '').trim();
  const kLow = k.toLowerCase();
  if (SKIP_SUBTREE_KEYS.has(k) || SKIP_SUBTREE_KEYS.has(kLow)) return false;
  if (TEAM_CONTAINER_KEYS.has(k) || TEAM_CONTAINER_KEYS.has(kLow)) return false;
  if (SQUAD_CONTAINER_KEYS.has(k) || SQUAD_CONTAINER_KEYS.has(kLow)) return false;

  const explicitName = String(node.姓名 ?? node.名字 ?? node.角色名 ?? node.name ?? '').trim();
  const hasPersonHints = ['生命', 'HP', 'hp', 'SAN', 'san', '性别', '年龄', '身高', '职业', '身份', '等级', 'Lv', '经验', '饱食', '水分', '体温', '力量', '敏捷', '六维', '性格', '外貌', '着装', 'gender', 'age', 'level']
    .some((hk) => Object.prototype.hasOwnProperty.call(node, hk));

  if (USER_CONTAINER_KEYS.has(k) || USER_CONTAINER_KEYS.has(kLow)) {
    if (hasPersonHints || Object.prototype.hasOwnProperty.call(node, '姓名') || Object.prototype.hasOwnProperty.call(node, '名字') || Object.prototype.hasOwnProperty.call(node, 'name')) {
      return true;
    }
  }
  if (depth === 1 && explicitName && (explicitName === userName || isPlaceholderText(explicitName)) && hasPersonHints) {
    return true;
  }
  return false;
}

/**
 * 纯函数：在 stat_data 克隆体上模拟或执行投影，返回完整诊断 report
 * @param {object} opts.allowedPaths 可选 Set<string>：仅写入用户勾选的路径
 */
export function applyGrimoireProjectionToStatRoot(statRoot, data, projectorCfg = DEFAULT_MVU_PROJECTOR, { userNameFallback = '', allowedPaths = null } = {}) {
  const cfg = { ...DEFAULT_MVU_PROJECTOR, ...(projectorCfg || {}) };
  const excludeRules = parseExcludeRules(cfg.excludePaths);
  const customRules = parseCustomMappings(cfg.customMappings);
  const touchedPaths = new Set();

  const report = {
    changes: [],      // { path, from, to, oldRaw, newRaw, group }
    skipped: [],      // { path, reason }
    unchanged: [],    // { path, value }
    matchedNpcs: [],
    unmatchedNpcs: [],
    matchedUserPaths: [],
    matchedFlatMaps: [],
  };
  if (!statRoot || typeof statRoot !== 'object' || Array.isArray(statRoot)) return report;

  const canWritePath = (path) => {
    if (touchedPaths.has(path)) return false;
    if (isPathExcluded(path, excludeRules)) {
      report.skipped.push({ path, reason: '命中自定义排除路径（已跳过）' });
      return false;
    }
    if (allowedPaths instanceof Set && !allowedPaths.has(path)) {
      report.skipped.push({ path, reason: '本次未勾选（已跳过）' });
      return false;
    }
    return true;
  };

  const assignNumberStrict = (node, key, numVal, path, group = 'bond') => {
    if (!Object.prototype.hasOwnProperty.call(node, key)) return 'missing';
    const cur = node[key];
    if (typeof cur === 'number' && Number.isFinite(cur)) {
      if (cur === numVal) { report.unchanged.push({ path, value: cur }); touchedPaths.add(path); return 'same'; }
      if (!canWritePath(path)) return 'skipped';
      node[key] = numVal;
      touchedPaths.add(path);
      report.changes.push({ path, from: cur, to: numVal, oldRaw: cur, newRaw: numVal, group });
      return 'changed';
    }
    if (typeof cur === 'string' && /^-?\d+(?:\.\d+)?$/.test(cur.trim())) {
      if (Number(cur.trim()) === numVal) { report.unchanged.push({ path, value: cur }); touchedPaths.add(path); return 'same'; }
      if (!canWritePath(path)) return 'skipped';
      const ns = String(numVal);
      node[key] = ns;
      touchedPaths.add(path);
      report.changes.push({ path, from: cur, to: ns, oldRaw: cur, newRaw: ns, group });
      return 'changed';
    }
    if (Array.isArray(cur) && cur.length >= 1) {
      const p0 = `${path}[0]`;
      const c0 = cur[0];
      if (typeof c0 === 'number' && Number.isFinite(c0)) {
        if (c0 === numVal) { report.unchanged.push({ path: p0, value: c0 }); touchedPaths.add(p0); return 'same'; }
        if (!canWritePath(p0)) return 'skipped';
        cur[0] = numVal;
        touchedPaths.add(p0);
        report.changes.push({ path: p0, from: c0, to: numVal, oldRaw: c0, newRaw: numVal, group });
        return 'changed';
      }
      if (typeof c0 === 'string' && /^-?\d+(?:\.\d+)?$/.test(c0.trim())) {
        if (Number(c0.trim()) === numVal) { report.unchanged.push({ path: p0, value: c0 }); touchedPaths.add(p0); return 'same'; }
        if (!canWritePath(p0)) return 'skipped';
        const ns = String(numVal);
        cur[0] = ns;
        touchedPaths.add(p0);
        report.changes.push({ path: p0, from: c0, to: ns, oldRaw: c0, newRaw: ns, group });
        return 'changed';
      }
    }
    if (cur && typeof cur === 'object' && !Array.isArray(cur)) {
      for (const sk of ['value', 'val', 'current', '当前', '当前值', '数值']) {
        if (typeof cur[sk] === 'number' && Number.isFinite(cur[sk])) {
          const ps = `${path}.${sk}`;
          if (cur[sk] === numVal) { report.unchanged.push({ path: ps, value: cur[sk] }); touchedPaths.add(ps); return 'same'; }
          if (!canWritePath(ps)) return 'skipped';
          const prev = cur[sk];
          cur[sk] = numVal;
          touchedPaths.add(ps);
          report.changes.push({ path: ps, from: prev, to: numVal, oldRaw: prev, newRaw: numVal, group });
          return 'changed';
        }
      }
    }
    report.skipped.push({ path, reason: '类型非数值（已保护跳过）' });
    return 'type_mismatch';
  };

  const assignStringStrict = (node, key, strVal, path, { onlyIfEmpty = false, allowNumAge = false, group = 'basic' } = {}) => {
    if (!Object.prototype.hasOwnProperty.call(node, key)) return 'missing';
    const nextStr = String(strVal ?? '').trim();
    if (!nextStr || isPlaceholderText(nextStr)) return 'empty_src';
    const cur = node[key];

    if (allowNumAge && typeof cur === 'number' && Number.isFinite(cur)) {
      const m = nextStr.match(/\d{1,3}/);
      if (!m) return 'type_mismatch';
      const nextNum = Number(m[0]);
      if (onlyIfEmpty && cur > 0) {
        report.skipped.push({ path, reason: `原卡已有值 ${cur}（仅补空跳过）` });
        return 'kept';
      }
      if (cur === nextNum) { report.unchanged.push({ path, value: cur }); touchedPaths.add(path); return 'same'; }
      if (!canWritePath(path)) return 'skipped';
      node[key] = nextNum;
      touchedPaths.add(path);
      report.changes.push({ path, from: cur, to: nextNum, oldRaw: cur, newRaw: nextNum, group });
      return 'changed';
    }

    if (typeof cur === 'string') {
      const trimmed = cur.trim();
      if (onlyIfEmpty && !isPlaceholderText(trimmed)) {
        report.skipped.push({ path, reason: `原卡已有「${formatPreviewVal(trimmed)}」（仅补空跳过）` });
        return 'kept';
      }
      if (trimmed === nextStr) { report.unchanged.push({ path, value: formatPreviewVal(trimmed) }); touchedPaths.add(path); return 'same'; }
      if (!canWritePath(path)) return 'skipped';
      node[key] = nextStr;
      touchedPaths.add(path);
      report.changes.push({ path, from: formatPreviewVal(trimmed || '""'), to: formatPreviewVal(nextStr), oldRaw: cur, newRaw: nextStr, group });
      return 'changed';
    }
    if (Array.isArray(cur) && typeof cur[0] === 'string') {
      const p0 = `${path}[0]`;
      const trimmed = cur[0].trim();
      if (onlyIfEmpty && !isPlaceholderText(trimmed)) {
        report.skipped.push({ path: p0, reason: `原卡已有「${formatPreviewVal(trimmed)}」（仅补空跳过）` });
        return 'kept';
      }
      if (trimmed === nextStr) { report.unchanged.push({ path: p0, value: formatPreviewVal(trimmed) }); touchedPaths.add(p0); return 'same'; }
      if (!canWritePath(p0)) return 'skipped';
      const prev0 = cur[0];
      cur[0] = nextStr;
      touchedPaths.add(p0);
      report.changes.push({ path: p0, from: formatPreviewVal(trimmed || '""'), to: formatPreviewVal(nextStr), oldRaw: prev0, newRaw: nextStr, group });
      return 'changed';
    }
    if (cur === null) {
      if (!canWritePath(path)) return 'skipped';
      node[key] = nextStr;
      touchedPaths.add(path);
      report.changes.push({ path, from: 'null', to: formatPreviewVal(nextStr), oldRaw: null, newRaw: nextStr, group });
      return 'changed';
    }
    report.skipped.push({ path, reason: '非纯文本结构（已保护跳过）' });
    return 'type_mismatch';
  };

  const assignBoolStrict = (node, key, boolVal, path, group = 'death') => {
    if (!Object.prototype.hasOwnProperty.call(node, key)) return 'missing';
    const cur = node[key];
    if (typeof cur !== 'boolean') return 'type_mismatch';
    if (cur === boolVal) { report.unchanged.push({ path, value: String(cur) }); touchedPaths.add(path); return 'same'; }
    if (!canWritePath(path)) return 'skipped';
    node[key] = boolVal;
    touchedPaths.add(path);
    report.changes.push({ path, from: String(cur), to: String(boolVal), oldRaw: cur, newRaw: boolVal, group });
    return 'changed';
  };

  const chars = Array.isArray(data?.characters) ? data.characters : [];
  const userChar = chars.find((c) => c && (c.isUser || c.id === 'user')) || chars[0] || null;
  const userName = String(userChar?.name || userNameFallback || '').trim();
  const npcs = chars.filter((c) => c && !c.isUser && c.id !== 'user' && c.name);

  // 建立 NPC 名字/别名 → { charObj, bond } 索引
  const npcLookup = new Map();
  const canonicalNpcFound = new Set();
  for (const c of npcs) {
    let bond = (c.bonds || []).find((b) =>
      b && (b.targetId === 'user' || (userName && b.targetName === userName) || /^(?:user|you|\{\{user\}\}|<user>|你|主角|队长)$/i.test(String(b.targetName || '').trim()))
    ) || null;
    if (!bond && userChar && Array.isArray(userChar.bonds)) {
      bond = userChar.bonds.find((b) => b && ((b.targetId && b.targetId === c.id) || b.targetName === c.name)) || null;
    }
    const entry = { charObj: c, bond };
    npcLookup.set(String(c.name).trim(), entry);
    for (const al of splitAliases(c.aliases || '')) {
      if (al && !npcLookup.has(al)) npcLookup.set(al, entry);
    }
  }

  // 0. 优先执行用户自定义映射规则（依然严格遵守“目标键必须已存在且类型一致”）
  const readSourceField = (charObj, bond, field) => {
    if (!charObj) return undefined;
    if (field === 'affinity') return bond ? clamp0100(bond.affinity ?? 0) : undefined;
    if (field === 'hostility') return bond ? clamp0100(bond.hostility ?? 0) : undefined;
    if (field === 'relation') return bond?.relation || undefined;
    if (field === 'comment') return bond?.comment || undefined;
    if (field === 'level') return charObj.powerSystem?.currentLevel || undefined;
    if (field === 'isDead') return isCharacterDead(charObj);
    if (field === 'alive') return !isCharacterDead(charObj);
    return charObj[field];
  };
  for (const rule of customRules) {
    const parts = rule.src.split('.');
    const scope = parts[0];
    const field = parts.slice(1).join('.');
    if (scope === 'user' && userChar && field) {
      const val = readSourceField(userChar, null, field);
      if (val === undefined || val === '') continue;
      const loc = resolveParentByPath(statRoot, rule.dst);
      if (!loc) { report.skipped.push({ path: rule.dst, reason: `自定义映射目标不存在（${rule.src}）` }); continue; }
      if (typeof val === 'number') assignNumberStrict(loc.parent, loc.key, val, rule.dst, 'custom');
      else if (typeof val === 'boolean') assignBoolStrict(loc.parent, loc.key, val, rule.dst, 'custom');
      else assignStringStrict(loc.parent, loc.key, val, rule.dst, { onlyIfEmpty: false, allowNumAge: field === 'age', group: 'custom' });
    } else if (scope === 'npc' && field && rule.dst.includes('{name}')) {
      for (const c of npcs) {
        const entry = npcLookup.get(c.name);
        const val = readSourceField(c, entry?.bond, field);
        if (val === undefined || val === '') continue;
        const resolved = rule.dst.replace(/\{name\}/g, c.name);
        const loc = resolveParentByPath(statRoot, resolved);
        if (!loc) continue;
        canonicalNpcFound.add(c.name);
        if (!report.matchedNpcs.includes(c.name)) report.matchedNpcs.push(c.name);
        if (typeof val === 'number') assignNumberStrict(loc.parent, loc.key, val, resolved, 'custom');
        else if (typeof val === 'boolean') assignBoolStrict(loc.parent, loc.key, val, resolved, 'custom');
        else assignStringStrict(loc.parent, loc.key, val, resolved, { onlyIfEmpty: false, allowNumAge: field === 'age', group: 'custom' });
      }
    }
  }

  const projectBasicFields = (node, charObj, basePath, { onlyIfEmpty, isUser }) => {
    for (const fm of BASIC_FIELD_MAP) {
      const val = charObj?.[fm.src];
      if (!val || isPlaceholderText(val)) continue;
      if (fm.src === 'name' && !isUser) continue;
      for (const k of fm.keys) {
        if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
        if (fm.src === 'name' && isLikelyTeamNameKey(k)) continue;
        const p = basePath ? `${basePath}.${k}` : k;
        assignStringStrict(node, k, val, p, { onlyIfEmpty, allowNumAge: fm.src === 'age', group: isUser ? 'user' : 'npc' });
        break;
      }
    }
  };

  const projectOutfitField = (node, charObj, basePath) => {
    const val = String(charObj?.outfit || '').trim();
    if (!val) return;
    for (const k of OUTFIT_TEXT_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
      const p = basePath ? `${basePath}.${k}` : k;
      assignStringStrict(node, k, val, p, { onlyIfEmpty: false, group: 'outfit' });
      break;
    }
  };

  const projectDeathField = (node, charObj, basePath) => {
    if (!cfg.syncDeathStatus || !isCharacterDead(charObj)) return;
    for (const ak of ['存活', '生存', 'alive', 'isAlive']) {
      if (Object.prototype.hasOwnProperty.call(node, ak) && typeof node[ak] === 'boolean') {
        assignBoolStrict(node, ak, false, `${basePath}.${ak}`, 'death');
      }
    }
    for (const dk of ['死亡', '已死亡', '已故', 'dead', 'isDead']) {
      if (Object.prototype.hasOwnProperty.call(node, dk) && typeof node[dk] === 'boolean') {
        assignBoolStrict(node, dk, true, `${basePath}.${dk}`, 'death');
      }
    }
    for (const sk of ['状态', '生存状态', 'status']) {
      if (Object.prototype.hasOwnProperty.call(node, sk) && typeof node[sk] === 'string') {
        const cur = node[sk].trim();
        if (/^(?:存活|生存|正常|健康|在队|在场|alive|active|ok)$/i.test(cur)) {
          assignStringStrict(node, sk, '已故', `${basePath}.${sk}`, { onlyIfEmpty: false, group: 'death' });
        }
      }
    }
  };

  const projectBondValues = (node, bond, basePath, npcName) => {
    if (!bond) return;
    const aff = clamp0100(bond.affinity ?? 0);
    const hos = clamp0100(bond.hostility ?? 0);
    let foundAff = false;
    let foundHos = false;
    for (const ak of AFF_KEYS) {
      if (Object.prototype.hasOwnProperty.call(node, ak)) {
        assignNumberStrict(node, ak, aff, `${basePath}.${ak}`, 'bond');
        foundAff = true;
      }
    }
    for (const hk of HOS_KEYS) {
      if (Object.prototype.hasOwnProperty.call(node, hk)) {
        assignNumberStrict(node, hk, hos, `${basePath}.${hk}`, 'bond');
        foundHos = true;
      }
    }
    if (foundAff && !foundHos) {
      report.skipped.push({ path: `${basePath}.恶感`, reason: `原卡「${npcName}」无恶感键（已跳过）` });
    }
    if (bond.relation) {
      for (const rk of REL_LABEL_KEYS) {
        if (Object.prototype.hasOwnProperty.call(node, rk) && typeof node[rk] === 'string') {
          assignStringStrict(node, rk, bond.relation, `${basePath}.${rk}`, { onlyIfEmpty: true, group: 'bond' });
          break;
        }
      }
    }
    if (bond.comment) {
      for (const ck of REL_COMMENT_KEYS) {
        if (Object.prototype.hasOwnProperty.call(node, ck) && typeof node[ck] === 'string') {
          assignStringStrict(node, ck, bond.comment, `${basePath}.${ck}`, { onlyIfEmpty: true, group: 'bond' });
          break;
        }
      }
    }
  };

  const seen = new Set();
  const walk = (node, keyHint, pathStr, depth, ownerNpcEntry, inRelSubtree, inTeamSubtree) => {
    if (!node || typeof node !== 'object' || node._cgMirror === true || depth > 8 || seen.has(node)) return;
    seen.add(node);

    if (Array.isArray(node)) {
      for (let i = 0; i < node.length && i < 60; i++) {
        walk(node[i], '', `${pathStr}[${i}]`, depth + 1, ownerNpcEntry, inRelSubtree, inTeamSubtree);
      }
      return;
    }

    const kTrim = String(keyHint || '').trim();
    const kLow = kTrim.toLowerCase();
    if (depth > 0 && (SKIP_SUBTREE_KEYS.has(kTrim) || SKIP_SUBTREE_KEYS.has(kLow))) return;

    // 扁平好感 / 恶感映射表（例如 stat_data.好感度 = { "老周": 30, "阿苗": 30 }）
    if (depth > 0 && cfg.syncBonds && (FLAT_AFF_MAP_KEYS.has(kTrim) || FLAT_AFF_MAP_KEYS.has(kLow) || FLAT_HOS_MAP_KEYS.has(kTrim) || FLAT_HOS_MAP_KEYS.has(kLow))) {
      const isHosMap = FLAT_HOS_MAP_KEYS.has(kTrim) || FLAT_HOS_MAP_KEYS.has(kLow);
      let hitFlat = false;
      for (const [nk, nv] of Object.entries(node)) {
        const matched = npcLookup.get(String(nk).trim());
        if (!matched?.bond) continue;
        if (typeof nv === 'number' || (typeof nv === 'string' && /^-?\d+(?:\.\d+)?$/.test(nv.trim())) || (Array.isArray(nv) && typeof nv[0] === 'number')) {
          const val = isHosMap ? clamp0100(matched.bond.hostility ?? 0) : clamp0100(matched.bond.affinity ?? 0);
          assignNumberStrict(node, nk, val, `${pathStr}.${nk}`, 'bond');
          canonicalNpcFound.add(matched.charObj.name);
          if (!report.matchedNpcs.includes(matched.charObj.name)) report.matchedNpcs.push(matched.charObj.name);
          hitFlat = true;
        }
      }
      if (hitFlat) {
        if (!report.matchedFlatMaps.includes(pathStr)) report.matchedFlatMaps.push(pathStr);
        return;
      }
    }

    // 关系子树内：仅改明确指向主角的条目，绝不误改 NPC↔NPC
    if (inRelSubtree) {
      if (cfg.syncBonds && ownerNpcEntry?.bond) {
        const targetLabel = String(node.targetName ?? node.target ?? node.对象 ?? node.目标 ?? node.姓名 ?? keyHint ?? '').trim();
        if (targetLabel && (targetLabel === userName || /^(?:user|you|\{\{user\}\}|<user>|你|主角|队长)$/i.test(targetLabel))) {
          projectBondValues(node, ownerNpcEntry.bond, pathStr, ownerNpcEntry.charObj.name);
        }
      }
      return;
    }

    // 队伍 / 小队节点：仅当「队长/leader」为空或未命名时安全补填主角实名，绝不碰小队名与编号
    if (depth > 0 && userChar && cfg.syncUserBasic && userName && !isPlaceholderText(userName) && (SQUAD_CONTAINER_KEYS.has(kTrim) || SQUAD_CONTAINER_KEYS.has(kLow))) {
      for (const lk of LEADER_FIELD_KEYS) {
        if (Object.prototype.hasOwnProperty.call(node, lk)) {
          assignStringStrict(node, lk, userName, `${pathStr}.${lk}`, { onlyIfEmpty: true, group: 'user' });
        }
      }
    }

    // 1. 尝试识别主角节点
    if (userChar && !inTeamSubtree && looksLikeUserNode(node, keyHint, userName, depth)) {
      const pLabel = pathStr || '(根)';
      if (!report.matchedUserPaths.includes(pLabel)) report.matchedUserPaths.push(pLabel);
      if (cfg.syncUserBasic) {
        projectBasicFields(node, userChar, pathStr, { onlyIfEmpty: cfg.userBasicOnlyEmpty !== false, isUser: true });
      }
      if (cfg.syncOutfitText) {
        projectOutfitField(node, userChar, pathStr);
      }
    }

    // 2. 尝试匹配 NPC / 队友节点
    const explicitName = String(node.姓名 ?? node.名字 ?? node.角色名 ?? node.name ?? '').trim();
    const nodeName = explicitName || kTrim;
    const matchedNpc = (depth > 0 && nodeName) ? (npcLookup.get(nodeName) || null) : null;
    const nextOwner = matchedNpc || ownerNpcEntry;

    if (matchedNpc) {
      const cname = matchedNpc.charObj.name;
      canonicalNpcFound.add(cname);
      if (!report.matchedNpcs.includes(cname)) report.matchedNpcs.push(cname);
      if (cfg.syncBonds && matchedNpc.bond) {
        projectBondValues(node, matchedNpc.bond, pathStr, cname);
      }
      if (cfg.syncNpcBasic) {
        projectBasicFields(node, matchedNpc.charObj, pathStr, { onlyIfEmpty: true, isUser: false });
      }
      if (cfg.syncOutfitText) {
        projectOutfitField(node, matchedNpc.charObj, pathStr);
      }
      projectDeathField(node, matchedNpc.charObj, pathStr);
    }

    // 3. 递归子节点
    for (const [k, v] of Object.entries(node)) {
      if (!v || typeof v !== 'object' || k.startsWith('$') || k.startsWith('_')) continue;
      const ck = String(k).trim();
      const ckLow = ck.toLowerCase();
      if (SKIP_SUBTREE_KEYS.has(ck) || SKIP_SUBTREE_KEYS.has(ckLow)) continue;
      const childPath = pathStr ? `${pathStr}.${ck}` : ck;
      const enteringRel = REL_CONTAINER_KEYS.has(ckLow) || REL_CONTAINER_KEYS.has(ck);
      const nextInTeam = inTeamSubtree || TEAM_CONTAINER_KEYS.has(ck) || TEAM_CONTAINER_KEYS.has(ckLow);
      walk(v, ck, childPath, depth + 1, nextOwner, enteringRel, nextInTeam);
    }
  };

  if (userChar && cfg.syncUserBasic && (Object.prototype.hasOwnProperty.call(statRoot, '姓名') || Object.prototype.hasOwnProperty.call(statRoot, '名字'))) {
    report.matchedUserPaths.push('(顶层)');
    projectBasicFields(statRoot, userChar, '', { onlyIfEmpty: cfg.userBasicOnlyEmpty !== false, isUser: true });
  }

  walk(statRoot, '', '', 0, null, false, false);

  for (const c of npcs) {
    if (!canonicalNpcFound.has(c.name)) {
      report.unmatchedNpcs.push(c.name);
      report.skipped.push({ path: `队友/${c.name}`, reason: '原卡尚未建档此角色（已保护跳过，不硬塞结构）' });
    }
  }
  return report;
}

/** 生成一段可直接发给主 AI 的极简 OOC 补档提示，引导其按原卡原生模板建档缺失队友 */
export function buildMissingNpcPromptSnippet(data, unmatchedNames = []) {
  const names = Array.isArray(unmatchedNames) ? unmatchedNames.filter(Boolean) : [];
  if (!names.length) return '';
  const chars = Array.isArray(data?.characters) ? data.characters : [];
  const userName = chars.find((c) => c?.isUser || c?.id === 'user')?.name || '';
  const lines = names.slice(0, 12).map((nm) => {
    const c = chars.find((x) => x && x.name === nm);
    if (!c) return `- ${nm}`;
    const toU = (c.bonds || []).find((b) => b && (b.targetId === 'user' || (userName && b.targetName === userName)));
    const bits = [c.title, c.gender, c.age, toU ? `好感${toU.affinity ?? 0}` : ''].filter(Boolean);
    return `- ${c.name}${bits.length ? `（${bits.join(' / ')}）` : ''}`;
  });
  return `[OOC：请在本轮末尾的原生变量更新块（<UpdateVariable>）中，按本卡标准队友模板补齐以下已登场但尚未建档的角色，勿跳过：\n${lines.join('\n')}\n同时若主角姓名仍为「未命名」，请更新为「${userName || '主角实名'}」。]`;
}

/** 读取当前权威 MvuData 或 stat_data 供预览 */
async function readTargetStatSnapshot(ctx) {
  try {
    const mvu = getMvuApi();
    if (mvu && typeof mvu.getMvuData === 'function') {
      const mMsg = await Promise.resolve(mvu.getMvuData({ type: 'message', message_id: 'latest' })).catch(() => null);
      if (mMsg?.stat_data && typeof mMsg.stat_data === 'object') {
        return { source: 'Mvu(最新楼层)', statRoot: cloneSafe(mMsg.stat_data), mvuObj: cloneSafe(mMsg), scope: 'message' };
      }
      const mChat = await Promise.resolve(mvu.getMvuData({ type: 'chat' })).catch(() => null);
      if (mChat?.stat_data && typeof mChat.stat_data === 'object') {
        return { source: 'Mvu(聊天级)', statRoot: cloneSafe(mChat.stat_data), mvuObj: cloneSafe(mChat), scope: 'chat' };
      }
    }
  } catch (_) {}

  try {
    const th = getTavernHelper();
    if (th && typeof th.getVariables === 'function') {
      const mv = await Promise.resolve(th.getVariables({ type: 'message', message_id: 'latest' })).catch(() => null);
      if (mv?.stat_data && typeof mv.stat_data === 'object') {
        return { source: 'TavernHelper(最新楼层)', statRoot: cloneSafe(mv.stat_data), scope: 'message' };
      }
      const cv = await Promise.resolve(th.getVariables({ type: 'chat' })).catch(() => null);
      if (cv?.stat_data && typeof cv.stat_data === 'object') {
        return { source: 'TavernHelper(聊天级)', statRoot: cloneSafe(cv.stat_data), scope: 'chat' };
      }
    }
  } catch (_) {}

  const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (!m || m.is_system) continue;
    const sid = m.swipe_id ?? 0;
    const mv = m.variables?.[sid] ?? m.variables?.[0];
    if (mv?.stat_data && typeof mv.stat_data === 'object') {
      return { source: `楼层 #${i}`, statRoot: cloneSafe(mv.stat_data), scope: 'floor' };
    }
  }

  if (ctx?.chatMetadata?.variables?.stat_data && typeof ctx.chatMetadata.variables.stat_data === 'object') {
    return { source: 'chatMetadata', statRoot: cloneSafe(ctx.chatMetadata.variables.stat_data), scope: 'meta' };
  }
  return null;
}

/** Dry-run 预览：绝不修改宿主变量，返回完整命中与跳过报告 */
export async function previewMvuProjection(data, settings) {
  const ctx = getSTContext();
  if (!ctx) return { ok: false, reason: '预览模式无宿主 MVU 变量', source: '', report: null };
  const snap = await readTargetStatSnapshot(ctx);
  if (!snap) return { ok: false, reason: '当前聊天未检测到原卡 stat_data 变量', source: '', report: null };
  const cfg = { ...DEFAULT_MVU_PROJECTOR, ...(settings?.mvuProjector || {}) };
  const report = applyGrimoireProjectionToStatRoot(snap.statRoot, data, cfg, { userNameFallback: ctx.name1 || '' });
  return { ok: true, source: snap.source, topKeys: Object.keys(snap.statRoot).slice(0, 18), report };
}

let _projectingInFlight = false;

/** 对多通道执行同一套 stat_data 变换函数 */
async function mutateAllHostStatRoots(ctx, mutatorFn) {
  const channelsUsed = [];
  let maxHits = 0;
  let primaryReport = null;

  const mvu = getMvuApi();
  if (mvu && typeof mvu.getMvuData === 'function' && typeof mvu.replaceMvuData === 'function') {
    for (const opt of [{ type: 'message', message_id: 'latest' }, { type: 'chat' }]) {
      try {
        const cur = await Promise.resolve(mvu.getMvuData(opt)).catch(() => null);
        if (!cur?.stat_data || typeof cur.stat_data !== 'object') continue;
        const clone = cloneSafe(cur);
        const rep = mutatorFn(clone.stat_data);
        if (!primaryReport && rep) primaryReport = rep;
        const n = rep?.changes?.length ?? rep?.restored ?? 0;
        if (n > 0) {
          await Promise.resolve(mvu.replaceMvuData(clone, opt));
          maxHits = Math.max(maxHits, n);
          channelsUsed.push(`Mvu(${opt.type})`);
        }
      } catch (err) {
        console.warn('[ChronicleGrimoire] Mvu.replaceMvuData 跳过:', err);
      }
    }
  }

  const th = getTavernHelper();
  if (th && typeof th.getVariables === 'function' && typeof th.insertOrAssignVariables === 'function') {
    for (const opt of [{ type: 'message', message_id: 'latest' }, { type: 'chat' }]) {
      try {
        const vars = await Promise.resolve(th.getVariables(opt)).catch(() => null);
        if (!vars?.stat_data || typeof vars.stat_data !== 'object') continue;
        const clone = cloneSafe(vars.stat_data);
        const rep = mutatorFn(clone);
        if (!primaryReport && rep) primaryReport = rep;
        const n = rep?.changes?.length ?? rep?.restored ?? 0;
        if (n > 0) {
          await Promise.resolve(th.insertOrAssignVariables({ stat_data: clone }, opt));
          maxHits = Math.max(maxHits, n);
          channelsUsed.push(`TH(${opt.type})`);
        }
      } catch (_) {}
    }
  }

  try {
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      const m = chat[i];
      if (!m || m.is_user || m.is_system) continue;
      const sid = m.swipe_id ?? 0;
      const mv = m.variables?.[sid] ?? m.variables?.[0];
      if (mv?.stat_data && typeof mv.stat_data === 'object') {
        const rep = mutatorFn(mv.stat_data);
        if (!primaryReport && rep) primaryReport = rep;
        const n = rep?.changes?.length ?? rep?.restored ?? 0;
        if (n > 0) {
          maxHits = Math.max(maxHits, n);
          channelsUsed.push(`楼层#${i}`);
          try { ctx.saveChatDebounced?.(); } catch (_) {}
        }
        break;
      }
    }
  } catch (_) {}

  try {
    if (ctx.chatMetadata?.variables?.stat_data && typeof ctx.chatMetadata.variables.stat_data === 'object') {
      const rep = mutatorFn(ctx.chatMetadata.variables.stat_data);
      if (!primaryReport && rep) primaryReport = rep;
      const n = rep?.changes?.length ?? rep?.restored ?? 0;
      if (n > 0) {
        maxHits = Math.max(maxHits, n);
        channelsUsed.push('chatMetadata');
        try { ctx.saveMetadata?.(); } catch (_) { try { ctx.saveChatDebounced?.(); } catch (__) {} }
      }
    }
  } catch (_) {}

  return { maxHits, channelsUsed, primaryReport };
}

/**
 * 正式执行投影：典籍 → 原卡 stat_data（支持 allowedPaths 逐条勾选写入 & 自动留存撤销快照）
 */
export async function runMvuProjection(data, settings, { force = false, allowedPaths = null, hashUpdater = null } = {}) {
  const cfg = { ...DEFAULT_MVU_PROJECTOR, ...(settings?.mvuProjector || {}) };
  if (!force && !cfg.enabled) return { ok: false, skipped: true, count: 0, report: null };
  const ctx = getSTContext();
  if (!ctx) return { ok: false, reason: '预览模式无宿主变量', count: 0, report: null };
  if (_projectingInFlight) return { ok: false, skipped: true, count: 0, report: null };

  _projectingInFlight = true;
  try {
    let undoEntries = null;
    const { maxHits, channelsUsed, primaryReport } = await mutateAllHostStatRoots(ctx, (root) => {
      const rep = applyGrimoireProjectionToStatRoot(root, data, cfg, { userNameFallback: ctx.name1 || '', allowedPaths });
      if (!undoEntries && rep.changes.length > 0) {
        undoEntries = rep.changes.map((c) => ({ path: c.path, oldRaw: cloneSafe(c.oldRaw), newRaw: cloneSafe(c.newRaw) }));
      }
      return rep;
    });

    if (maxHits > 0 && undoEntries?.length) {
      _lastUndoSnapshot = { at: Date.now(), channels: channelsUsed.slice(), entries: undoEntries };
      _projectionHistory.push({
        at: Date.now(),
        count: undoEntries.length,
        channels: channelsUsed.slice(),
        summary: undoEntries.slice(0, 4).map((e) => `${e.path}=${formatPreviewVal(e.newRaw)}`).join('；'),
      });
      if (_projectionHistory.length > MAX_HISTORY) _projectionHistory.splice(0, _projectionHistory.length - MAX_HISTORY);
    }

    if (maxHits > 0 && typeof hashUpdater === 'function') {
      try { await hashUpdater(); } catch (_) {}
    }

    return {
      ok: true,
      count: maxHits,
      channels: channelsUsed,
      report: primaryReport || { changes: [], skipped: [], unchanged: [], matchedNpcs: [], unmatchedNpcs: [], matchedUserPaths: [], matchedFlatMaps: [] },
    };
  } finally {
    _projectingInFlight = false;
  }
}

/** 一键撤销最近一次 MVU 投影改动 */
export async function undoLastMvuProjection({ hashUpdater = null } = {}) {
  if (!_lastUndoSnapshot || !_lastUndoSnapshot.entries?.length) {
    return { ok: false, count: 0, reason: '当前会话暂无可撤销的投影记录' };
  }
  const ctx = getSTContext();
  if (!ctx) return { ok: false, count: 0, reason: '预览模式无宿主变量' };
  if (_projectingInFlight) return { ok: false, count: 0, reason: '正在同步中，请稍候' };

  const entries = _lastUndoSnapshot.entries;
  _projectingInFlight = true;
  try {
    const { maxHits, channelsUsed } = await mutateAllHostStatRoots(ctx, (root) => {
      let restored = 0;
      for (const e of entries) {
        const loc = resolveParentByPath(root, e.path);
        if (!loc) continue;
        loc.parent[loc.key] = cloneSafe(e.oldRaw);
        restored++;
      }
      return { restored };
    });
    if (maxHits > 0) {
      _lastUndoSnapshot = null;
      if (typeof hashUpdater === 'function') {
        try { await hashUpdater(); } catch (_) {}
      }
    }
    return { ok: maxHits > 0, count: maxHits, channels: channelsUsed };
  } finally {
    _projectingInFlight = false;
  }
}

/** 挂载 Mvu.events.VARIABLE_UPDATE_ENDED 监听：原卡每轮变量更新结束瞬间自动对齐共有字段 */
export function bindMvuVariableUpdateEndedHook(getState) {
  const cleanups = [];
  const evtName = 'mag_variable_update_ended';

  const handler = (variables) => {
    try {
      if (_projectingInFlight) return;
      const st = getState?.();
      if (!st?.data || st.data._standby || !st.settings) return;
      const cfg = { ...DEFAULT_MVU_PROJECTOR, ...(st.settings.mvuProjector || {}) };
      if (!cfg.enabled || !cfg.autoOnMvuEnd) return;
      if (variables?.stat_data && typeof variables.stat_data === 'object') {
        const rep = applyGrimoireProjectionToStatRoot(variables.stat_data, st.data, cfg, { userNameFallback: getSTContext()?.name1 || '' });
        if (rep.changes.length > 0) {
          _lastUndoSnapshot = {
            at: Date.now(),
            channels: ['MvuEvent'],
            entries: rep.changes.map((c) => ({ path: c.path, oldRaw: cloneSafe(c.oldRaw), newRaw: cloneSafe(c.newRaw) })),
          };
          _projectionHistory.push({
            at: Date.now(),
            count: rep.changes.length,
            channels: ['MvuEvent'],
            summary: rep.changes.slice(0, 4).map((e) => `${e.path}=${e.to}`).join('；'),
          });
          if (_projectionHistory.length > MAX_HISTORY) _projectionHistory.splice(0, _projectionHistory.length - MAX_HISTORY);
          st.onProjected?.(rep);
        }
      }
    } catch (err) {
      console.warn('[ChronicleGrimoire] VARIABLE_UPDATE_ENDED 对齐异常:', err);
    }
  };

  for (const w of getHostWindows()) {
    try {
      const mvuEvt = w.Mvu?.events?.VARIABLE_UPDATE_ENDED || evtName;
      if (typeof w.eventOn === 'function') {
        const ret = w.eventOn(mvuEvt, handler);
        if (typeof ret?.stop === 'function') cleanups.push(() => ret.stop());
        else if (typeof w.eventRemoveListener === 'function') cleanups.push(() => w.eventRemoveListener(mvuEvt, handler));
        break;
      }
      const th = w.TavernHelper;
      if (th && typeof th.eventOn === 'function') {
        const ret = th.eventOn(mvuEvt, handler);
        if (typeof ret?.stop === 'function') cleanups.push(() => ret.stop());
        break;
      }
    } catch (_) {}
  }

  try {
    const ev = getSTContext()?.eventSource || getHostWin()?.eventSource;
    if (ev && typeof ev.on === 'function' && cleanups.length === 0) {
      ev.on(evtName, handler);
      cleanups.push(() => {
        try {
          if (typeof ev.removeListener === 'function') ev.removeListener(evtName, handler);
          else if (typeof ev.off === 'function') ev.off(evtName, handler);
        } catch (_) {}
      });
    }
  } catch (_) {}

  return () => {
    for (const fn of cleanups) { try { fn(); } catch (_) {} }
  };
}
