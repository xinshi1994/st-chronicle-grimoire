// mvu-projector.js — 星辉典籍 v2.3.1 通用 MVU 字段投影引擎（典籍 → 原卡 stat_data）
// 铁律：只覆写原卡 stat_data 中「已经存在且数据类型一致」的键，绝不凭空新增陌生键，绝不触碰原卡独有机制数值（HP/SAN/六维/经验/载具等）。

import { getHostWin, getHostWindows, getMvuApi, getSTContext, getTavernHelper } from './host.js';
import { splitAliases } from './tier-c-helpers.js';

export const DEFAULT_MVU_PROJECTOR = {
  enabled: true,
  autoOnMvuEnd: true,        // 监听 Mvu.events.VARIABLE_UPDATE_ENDED 自动对齐共有字段
  syncBonds: true,           // 同步好感 / 恶感 / 关系 / 评价（有就写，无此键跳过）
  syncUserBasic: true,       // 同步主角基础资料（姓名/性别/年龄/身高/种族/身份/性格/外貌）
  userBasicOnlyEmpty: true,  // true = 仅原卡为空/未命名/User 时补填；false = 始终以典籍为准
  syncNpcBasic: false,       // 同步队友/NPC 基础资料（默认关）
  syncOutfitText: false,     // 同步纯文本着装字段（复杂多槽装备对象自动跳过）
};

const USER_CONTAINER_KEYS = new Set([
  '人物', '主角', '玩家', '自己', '主控', '本人', '角色', '基础信息', '基本信息', '个人资料', '个人信息',
  'user', 'player', 'protagonist', 'hero', 'mc', 'self', 'profile', 'character',
]);

const SKIP_SUBTREE_KEYS = new Set([
  '世界', 'world', '载具', 'vehicle', 'car', 'rv', '车', '车辆', '天气', 'weather', '时间', 'time',
  '小队', 'team', 'squad', '地图', 'map', '任务', 'quest', 'quests', '日志', 'log', 'logs',
  '系统', 'system', '商店', 'shop', '市场', 'market', '背包', 'inventory', '仓库', 'storage',
  'grimoire', 'chronicle_grimoire_mvu', 'stat_data_meta',
]);

const TEAM_CONTAINER_KEYS = new Set([
  '队友', '同伴', '成员', '队伍成员', 'npc', 'npcs', 'characters', 'companions', 'party', 'members', 'allies', '角色列表', '人物列表', '羁绊角色', '攻略对象',
]);

const REL_CONTAINER_KEYS = new Set([
  'relations', 'bonds', 'relationships', 'social', 'rel',
  '关系', '关系网', '人际关系', '羁绊', '人物关系', '社交', '好感列表', '他人关系',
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
];

const OUTFIT_TEXT_KEYS = ['着装', '穿着', '服装', '衣着', '穿搭', '装束', 'outfit', 'clothing_desc', 'attire'];

const EMPTY_PLACEHOLDER_RE = /^(?:未命名|未登记|未设定|未设|未填写|未记录|未知|暂无|暂无记录|无|空|user|you|unnamed|unknown|none|null|n\/a|tbd|—+|-+|\?+|？+|你|主角|玩家|旅者|默认)$/i;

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
  const s = typeof v === 'string' ? v : String(v);
  return s.length > 28 ? `${s.slice(0, 27)}…` : s;
}

/** 严格按原键数据类型写入数值（数字 / 纯数字串 / [数字, 说明] / { value|current|当前 }），绝不改结构 */
function assignNumberStrict(node, key, numVal, path, report) {
  if (!Object.prototype.hasOwnProperty.call(node, key)) return 'missing';
  const cur = node[key];
  if (typeof cur === 'number' && Number.isFinite(cur)) {
    if (cur === numVal) { report.unchanged.push({ path, value: cur }); return 'same'; }
    node[key] = numVal;
    report.changes.push({ path, from: cur, to: numVal });
    return 'changed';
  }
  if (typeof cur === 'string' && /^-?\d+(?:\.\d+)?$/.test(cur.trim())) {
    if (Number(cur.trim()) === numVal) { report.unchanged.push({ path, value: cur }); return 'same'; }
    node[key] = String(numVal);
    report.changes.push({ path, from: cur, to: String(numVal) });
    return 'changed';
  }
  if (Array.isArray(cur) && cur.length >= 1) {
    const c0 = cur[0];
    if (typeof c0 === 'number' && Number.isFinite(c0)) {
      if (c0 === numVal) { report.unchanged.push({ path: `${path}[0]`, value: c0 }); return 'same'; }
      cur[0] = numVal;
      report.changes.push({ path: `${path}[0]`, from: c0, to: numVal });
      return 'changed';
    }
    if (typeof c0 === 'string' && /^-?\d+(?:\.\d+)?$/.test(c0.trim())) {
      if (Number(c0.trim()) === numVal) { report.unchanged.push({ path: `${path}[0]`, value: c0 }); return 'same'; }
      cur[0] = String(numVal);
      report.changes.push({ path: `${path}[0]`, from: c0, to: String(numVal) });
      return 'changed';
    }
  }
  if (cur && typeof cur === 'object' && !Array.isArray(cur)) {
    for (const sk of ['value', 'val', 'current', '当前', '当前值', '数值']) {
      if (typeof cur[sk] === 'number' && Number.isFinite(cur[sk])) {
        if (cur[sk] === numVal) { report.unchanged.push({ path: `${path}.${sk}`, value: cur[sk] }); return 'same'; }
        cur[sk] = numVal;
        report.changes.push({ path: `${path}.${sk}`, from: cur[sk], to: numVal });
        return 'changed';
      }
    }
  }
  report.skipped.push({ path, reason: '类型非数值（已保护跳过）' });
  return 'type_mismatch';
}

/** 严格按原键数据类型写入文本（字符串 / [字符串, 说明]），绝不覆盖对象/数组/数字 */
function assignStringStrict(node, key, strVal, path, report, { onlyIfEmpty = false, allowNumAge = false } = {}) {
  if (!Object.prototype.hasOwnProperty.call(node, key)) return 'missing';
  const nextStr = String(strVal ?? '').trim();
  if (!nextStr || isPlaceholderText(nextStr)) return 'empty_src';
  const cur = node[key];

  // 年龄特例：如果原卡 age 是数字 0/null，允许提取纯数字写入
  if (allowNumAge && typeof cur === 'number' && Number.isFinite(cur)) {
    const m = nextStr.match(/\d{1,3}/);
    if (!m) return 'type_mismatch';
    const nextNum = Number(m[0]);
    if (onlyIfEmpty && cur > 0) {
      report.skipped.push({ path, reason: `原卡已有值 ${cur}（仅补空模式跳过）` });
      return 'kept';
    }
    if (cur === nextNum) { report.unchanged.push({ path, value: cur }); return 'same'; }
    node[key] = nextNum;
    report.changes.push({ path, from: cur, to: nextNum });
    return 'changed';
  }

  if (typeof cur === 'string') {
    const trimmed = cur.trim();
    if (onlyIfEmpty && !isPlaceholderText(trimmed)) {
      report.skipped.push({ path, reason: `原卡已有「${formatPreviewVal(trimmed)}」（仅补空跳过）` });
      return 'kept';
    }
    if (trimmed === nextStr) { report.unchanged.push({ path, value: formatPreviewVal(trimmed) }); return 'same'; }
    node[key] = nextStr;
    report.changes.push({ path, from: formatPreviewVal(trimmed || '""'), to: formatPreviewVal(nextStr) });
    return 'changed';
  }
  if (Array.isArray(cur) && typeof cur[0] === 'string') {
    const trimmed = cur[0].trim();
    if (onlyIfEmpty && !isPlaceholderText(trimmed)) {
      report.skipped.push({ path: `${path}[0]`, reason: `原卡已有「${formatPreviewVal(trimmed)}」（仅补空跳过）` });
      return 'kept';
    }
    if (trimmed === nextStr) { report.unchanged.push({ path: `${path}[0]`, value: formatPreviewVal(trimmed) }); return 'same'; }
    cur[0] = nextStr;
    report.changes.push({ path: `${path}[0]`, from: formatPreviewVal(trimmed || '""'), to: formatPreviewVal(nextStr) });
    return 'changed';
  }
  if (cur === null) {
    node[key] = nextStr;
    report.changes.push({ path, from: 'null', to: formatPreviewVal(nextStr) });
    return 'changed';
  }
  report.skipped.push({ path, reason: '非纯文本结构（已保护跳过）' });
  return 'type_mismatch';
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

  const explicitName = String(node.姓名 ?? node.名字 ?? node.角色名 ?? node.name ?? '').trim();
  const hasPersonHints = ['生命', 'HP', 'hp', 'SAN', 'san', '性别', '年龄', '身高', '职业', '身份', '等级', 'Lv', '经验', '饱食', '水分', '体温', '力量', '敏捷', '六维', '性格', '外貌', '着装', 'gender', 'age', 'level']
    .some((hk) => Object.prototype.hasOwnProperty.call(node, hk));

  if (USER_CONTAINER_KEYS.has(k) || USER_CONTAINER_KEYS.has(kLow)) {
    // 排除把全部 NPC 挂在 "角色": { "老周": {...}, "阿苗": {...} } 下的容器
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
 */
export function applyGrimoireProjectionToStatRoot(statRoot, data, projectorCfg = DEFAULT_MVU_PROJECTOR, { userNameFallback = '' } = {}) {
  const cfg = { ...DEFAULT_MVU_PROJECTOR, ...(projectorCfg || {}) };
  const report = {
    changes: [],
    skipped: [],
    unchanged: [],
    matchedNpcs: [],
    unmatchedNpcs: [],
    matchedUserPaths: [],
  };
  if (!statRoot || typeof statRoot !== 'object' || Array.isArray(statRoot)) return report;

  const chars = Array.isArray(data?.characters) ? data.characters : [];
  const userChar = chars.find((c) => c && (c.isUser || c.id === 'user')) || chars[0] || null;
  const userName = String(userChar?.name || userNameFallback || '').trim();
  const npcs = chars.filter((c) => c && !c.isUser && c.id !== 'user' && c.name);

  // 建立 NPC 名字/别名 → { charObj, bondToUser } 索引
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

  const projectBasicFields = (node, charObj, basePath, { onlyIfEmpty, isUser }) => {
    for (const fm of BASIC_FIELD_MAP) {
      const val = charObj?.[fm.src];
      if (!val || isPlaceholderText(val)) continue;
      if (fm.src === 'name' && !isUser) continue; // NPC 名字作为定位键，不主动改写
      let hitAny = false;
      for (const k of fm.keys) {
        if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
        if (fm.src === 'name' && isLikelyTeamNameKey(k)) continue;
        const p = basePath ? `${basePath}.${k}` : k;
        assignStringStrict(node, k, val, p, report, { onlyIfEmpty, allowNumAge: fm.src === 'age' });
        hitAny = true;
        break;
      }
      void hitAny;
    }
  };

  const projectOutfitField = (node, charObj, basePath) => {
    const val = String(charObj?.outfit || '').trim();
    if (!val) return;
    for (const k of OUTFIT_TEXT_KEYS) {
      if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
      const p = basePath ? `${basePath}.${k}` : k;
      assignStringStrict(node, k, val, p, report, { onlyIfEmpty: false });
      break;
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
        assignNumberStrict(node, ak, aff, `${basePath}.${ak}`, report);
        foundAff = true;
      }
    }
    for (const hk of HOS_KEYS) {
      if (Object.prototype.hasOwnProperty.call(node, hk)) {
        assignNumberStrict(node, hk, hos, `${basePath}.${hk}`, report);
        foundHos = true;
      }
    }
    if (foundAff && !foundHos) {
      report.skipped.push({ path: `${basePath}.恶感`, reason: `原卡「${npcName}」无恶感键（已跳过）` });
    }
    if (bond.relation) {
      for (const rk of REL_LABEL_KEYS) {
        if (Object.prototype.hasOwnProperty.call(node, rk) && typeof node[rk] === 'string') {
          assignStringStrict(node, rk, bond.relation, `${basePath}.${rk}`, report, { onlyIfEmpty: true });
          break;
        }
      }
    }
    if (bond.comment) {
      for (const ck of REL_COMMENT_KEYS) {
        if (Object.prototype.hasOwnProperty.call(node, ck) && typeof node[ck] === 'string') {
          assignStringStrict(node, ck, bond.comment, `${basePath}.${ck}`, report, { onlyIfEmpty: true });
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
      // 某些卡把 姓名/性别 放在 人物.基本信息 内，继续往下走 1~2 层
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

  // 若顶层直接平铺主角 姓名/名字（无 人物 子对象）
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
  return { ok: true, source: snap.source, topKeys: Object.keys(snap.statRoot).slice(0, 16), report };
}

let _projectingInFlight = false;

/**
 * 正式执行投影：典籍 → 原卡 stat_data（优先走 Mvu.replaceMvuData，同步兜底 TavernHelper / chatMetadata / 最新 AI 楼层）
 */
export async function runMvuProjection(data, settings, { force = false, hashUpdater = null } = {}) {
  const cfg = { ...DEFAULT_MVU_PROJECTOR, ...(settings?.mvuProjector || {}) };
  if (!force && !cfg.enabled) return { ok: false, skipped: true, count: 0, report: null };
  const ctx = getSTContext();
  if (!ctx) return { ok: false, reason: '预览模式无宿主变量', count: 0, report: null };
  if (_projectingInFlight) return { ok: false, skipped: true, count: 0, report: null };

  _projectingInFlight = true;
  let primaryReport = null;
  let totalCount = 0;
  const channelsUsed = [];

  try {
    // 通道 1：官方 Mvu.replaceMvuData（可正确联动 MVU 框架楼层刷新）
    const mvu = getMvuApi();
    if (mvu && typeof mvu.getMvuData === 'function' && typeof mvu.replaceMvuData === 'function') {
      for (const opt of [{ type: 'message', message_id: 'latest' }, { type: 'chat' }]) {
        try {
          const cur = await Promise.resolve(mvu.getMvuData(opt)).catch(() => null);
          if (!cur?.stat_data || typeof cur.stat_data !== 'object') continue;
          const clone = cloneSafe(cur);
          const rep = applyGrimoireProjectionToStatRoot(clone.stat_data, data, cfg, { userNameFallback: ctx.name1 || '' });
          if (!primaryReport) primaryReport = rep;
          if (rep.changes.length > 0) {
            await Promise.resolve(mvu.replaceMvuData(clone, opt));
            totalCount = Math.max(totalCount, rep.changes.length);
            channelsUsed.push(`Mvu(${opt.type})`);
          }
        } catch (err) {
          console.warn('[ChronicleGrimoire] Mvu.replaceMvuData 跳过:', err);
        }
      }
    }

    // 通道 2：TavernHelper.insertOrAssignVariables（最新楼层 + 聊天级）
    const th = getTavernHelper();
    if (th && typeof th.getVariables === 'function' && typeof th.insertOrAssignVariables === 'function') {
      for (const opt of [{ type: 'message', message_id: 'latest' }, { type: 'chat' }]) {
        try {
          const vars = await Promise.resolve(th.getVariables(opt)).catch(() => null);
          if (!vars?.stat_data || typeof vars.stat_data !== 'object') continue;
          const clone = cloneSafe(vars.stat_data);
          const rep = applyGrimoireProjectionToStatRoot(clone, data, cfg, { userNameFallback: ctx.name1 || '' });
          if (!primaryReport) primaryReport = rep;
          if (rep.changes.length > 0) {
            await Promise.resolve(th.insertOrAssignVariables({ stat_data: clone }, opt));
            totalCount = Math.max(totalCount, rep.changes.length);
            channelsUsed.push(`TH(${opt.type})`);
          }
        } catch (_) {}
      }
    }

    // 通道 3：最新 AI 楼层 m.variables[swipe_id].stat_data & chatMetadata.variables.stat_data
    try {
      const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
      for (let i = chat.length - 1; i >= 0; i--) {
        const m = chat[i];
        if (!m || m.is_user || m.is_system) continue;
        const sid = m.swipe_id ?? 0;
        const mv = m.variables?.[sid] ?? m.variables?.[0];
        if (mv?.stat_data && typeof mv.stat_data === 'object') {
          const rep = applyGrimoireProjectionToStatRoot(mv.stat_data, data, cfg, { userNameFallback: ctx.name1 || '' });
          if (!primaryReport) primaryReport = rep;
          if (rep.changes.length > 0) {
            totalCount = Math.max(totalCount, rep.changes.length);
            channelsUsed.push(`楼层#${i}`);
            try { ctx.saveChatDebounced?.(); } catch (_) {}
          }
          break;
        }
      }
    } catch (_) {}

    try {
      if (ctx.chatMetadata?.variables?.stat_data && typeof ctx.chatMetadata.variables.stat_data === 'object') {
        const rep = applyGrimoireProjectionToStatRoot(ctx.chatMetadata.variables.stat_data, data, cfg, { userNameFallback: ctx.name1 || '' });
        if (!primaryReport) primaryReport = rep;
        if (rep.changes.length > 0) {
          totalCount = Math.max(totalCount, rep.changes.length);
          channelsUsed.push('chatMetadata');
          try { ctx.saveMetadata?.(); } catch (_) { try { ctx.saveChatDebounced?.(); } catch (__) {} }
        }
      }
    } catch (_) {}

    if (totalCount > 0 && typeof hashUpdater === 'function') {
      try { await hashUpdater(); } catch (_) {}
    }

    return {
      ok: true,
      count: totalCount,
      channels: channelsUsed,
      report: primaryReport || { changes: [], skipped: [], unchanged: [], matchedNpcs: [], unmatchedNpcs: [], matchedUserPaths: [] },
    };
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

  // 兜底：SillyTavern eventSource
  try {
    const ev = getSTContext()?.eventSource || getHostWin()?.eventSource;
    if (ev && typeof ev.on === 'function' && cleanups.length === 0) {
      ev.on(evtName, handler);
      cleanups.push(() => {
        try { if (typeof ev.removeListener === 'function') ev.removeListener(evtName, handler); else if (typeof ev.off === 'function') ev.off(evtName, handler); } catch (_) {}
      });
    }
  } catch (_) {}

  return () => {
    for (const fn of cleanups) { try { fn(); } catch (_) {} }
  };
}
