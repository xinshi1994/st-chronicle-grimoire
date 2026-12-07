// tier-c-helpers.js — 星辉典籍 v2.1.1（C 档玩法引擎）
// 包含：衣橱套装预设 / 本轮变动 Diff 追踪 / 角色别名与在场归档分类 / 羁绊演变时间线 / 日记 Markdown 导出 / 《烟火》只读时钟联动

import { getHostWindows, getSTContext, getTavernHelper } from './host.js';

const MAX_OUTFIT_PRESETS = 12;
const MAX_BOND_MILESTONES = 24;
const INV_CATS = ['clothing', 'equipment', 'items', 'props', 'skills'];

// =========================================================================
// 1. 角色别名与在场 / 暂离 / 归档分类
// =========================================================================

export function splitAliases(raw) {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((s) => String(s || '').trim()).filter((s) => s.length >= 1)));
  }
  return Array.from(
    new Set(
      String(raw ?? '')
        .split(/[、,，/｜|；;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 1)
    )
  );
}

export function normalizeAliasesString(raw) {
  return splitAliases(raw).join('、');
}

export function isCharacterArchived(c) {
  return !!(c && c.archived === true && !c.isUser && c.id !== 'user');
}

/** 判定单个角色状态：'archived' | 'active' | 'away' */
export function classifyCharacterPresence(c, { recentCorpus = '', cardName = '' } = {}) {
  if (!c) return 'away';
  if (isCharacterArchived(c)) return 'archived';
  if (c.isUser || c.id === 'user') return 'active';
  const nm = String(c.name || '').trim();
  if (cardName && nm && nm === cardName) return 'active';
  if (recentCorpus) {
    const keys = [nm, ...splitAliases(c.aliases).filter((k) => k.length >= 2)].filter(Boolean);
    if (keys.some((k) => recentCorpus.includes(k))) return 'active';
  }
  return 'away';
}

export function matchesCharSearch(c, query) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return true;
  if (!c) return false;
  const hay = [
    c.name,
    c.aliases,
    c.title,
    c.race,
    c.powerSystem?.currentLevel,
  ].filter(Boolean).join(' ').toLowerCase();
  return hay.includes(q);
}

// =========================================================================
// 2. 衣橱「套装预设」一键换装
// =========================================================================

export function normalizeOutfitPresets(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const p of raw) {
    if (!p || typeof p !== 'object') continue;
    const name = String(p.name || '').trim().slice(0, 24);
    if (!name) continue;
    const normList = (arr) => (Array.isArray(arr) ? arr : [])
      .map((x) => {
        if (typeof x === 'string') return { id: '', name: x.trim() };
        if (x && typeof x === 'object') return { id: String(x.id || '').trim(), name: String(x.name || '').trim() };
        return null;
      })
      .filter((x) => x && (x.id || x.name));
    out.push({
      id: String(p.id || `op_${Date.now().toString(36)}_${out.length}`),
      name,
      createdAt: Number(p.createdAt) || Date.now(),
      clothing: normList(p.clothing),
      equipment: normList(p.equipment),
      summary: String(p.summary || '').trim().slice(0, 80),
    });
    if (out.length >= MAX_OUTFIT_PRESETS) break;
  }
  return out;
}

export function captureOutfitPresetFromChar(charObj, presetName, isItemEquippedFn) {
  const name = String(presetName || '').trim().slice(0, 24);
  if (!name) return null;
  const inv = charObj?.inventory || {};
  const isEq = typeof isItemEquippedFn === 'function' ? isItemEquippedFn : ((it) => !!it?.equipped);
  const wornCloth = (Array.isArray(inv.clothing) ? inv.clothing : []).filter(isEq);
  const wornEquip = (Array.isArray(inv.equipment) ? inv.equipment : []).filter(isEq);
  const allNames = [...wornCloth, ...wornEquip].map((it) => it.name).filter(Boolean);
  const summary = allNames.length
    ? `${allNames.slice(0, 4).join('、')}${allNames.length > 4 ? ` 等${allNames.length}件` : ''}`
    : '无穿戴（全卸）';
  return {
    id: `op_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name,
    createdAt: Date.now(),
    clothing: wornCloth.map((it) => ({ id: String(it.id || ''), name: String(it.name || '') })),
    equipment: wornEquip.map((it) => ({ id: String(it.id || ''), name: String(it.name || '') })),
    summary,
  };
}

export function applyOutfitPresetToChar(charObj, preset, enforceEquipExclusivityFn) {
  if (!charObj || !preset) return { wornCloth: 0, wornEquip: 0, missing: [] };
  if (!charObj.inventory || typeof charObj.inventory !== 'object') {
    charObj.inventory = { clothing: [], equipment: [], items: [], props: [], skills: [] };
  }
  const missing = [];
  const applyBucket = (cat, targetRefs) => {
    const list = Array.isArray(charObj.inventory[cat]) ? charObj.inventory[cat] : [];
    const matchedIndices = new Set();
    for (const ref of (Array.isArray(targetRefs) ? targetRefs : [])) {
      let idx = -1;
      if (ref.id) idx = list.findIndex((it, i) => !matchedIndices.has(i) && it && it.id === ref.id);
      if (idx === -1 && ref.name) idx = list.findIndex((it, i) => !matchedIndices.has(i) && it && String(it.name || '').trim() === ref.name);
      if (idx >= 0) matchedIndices.add(idx);
      else if (ref.name) missing.push(ref.name);
    }
    const stampBase = Date.now() * 100;
    let seq = 0;
    list.forEach((it, i) => {
      if (!it || typeof it !== 'object') return;
      const shouldWear = matchedIndices.has(i);
      it.equipped = shouldWear;
      if (shouldWear) {
        it.equippedAt = stampBase + (++seq);
      } else if (it.tag === '穿戴中') {
        it.tag = '';
      }
    });
    if (typeof enforceEquipExclusivityFn === 'function' && matchedIndices.size > 0) {
      enforceEquipExclusivityFn(list, cat, -1);
    }
    return list.filter((it) => it && it.equipped === true).length;
  };

  const wornCloth = applyBucket('clothing', preset.clothing);
  const wornEquip = applyBucket('equipment', preset.equipment);
  return { wornCloth, wornEquip, missing };
}

// =========================================================================
// 3. 羁绊「演变时间线」里程碑（milestones）
// =========================================================================

export function normalizeBondMilestones(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => m && typeof m === 'object' && String(m.text || '').trim())
    .map((m) => ({
      at: Number(m.at) || Date.now(),
      worldTime: String(m.worldTime || '').trim().slice(0, 40),
      type: String(m.type || 'note').trim(),
      text: String(m.text || '').trim().slice(0, 96),
    }))
    .slice(-MAX_BOND_MILESTONES);
}

function appendMilestone(list, { type, text, worldTime = '', now = Date.now() }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) return;
  const last = list[list.length - 1];
  if (last && last.text === cleanText && Math.abs(now - (last.at || 0)) < 4000) return;
  list.push({ at: now, worldTime: String(worldTime || '').trim().slice(0, 40), type: type || 'note', text: cleanText });
  if (list.length > MAX_BOND_MILESTONES) {
    list.splice(0, list.length - MAX_BOND_MILESTONES);
  }
}

/** 对比旧/新羁绊，仅在关键节点自动记录轻量里程碑 */
export function evolveBondMilestones(prevBond, nextBond, { worldTime = '', now = Date.now() } = {}) {
  const list = normalizeBondMilestones(prevBond?.milestones ?? nextBond?.milestones);
  if (!prevBond) {
    appendMilestone(list, {
      type: 'init',
      text: `初见建档 · ${nextBond.relation || '相识'}（好${nextBond.affinity ?? 0} / 恶${nextBond.hostility ?? 0}）`,
      worldTime,
      now,
    });
    if (nextBond.hostilityLocked) {
      appendMilestone(list, { type: 'hos_lock', text: `初始即处恶感封锁（恶${nextBond.hostility ?? 0}）`, worldTime, now });
    }
    if (nextBond.pathologicalLock) {
      appendMilestone(list, { type: 'patho_lock', text: '初始即处双90病态98死锁', worldTime, now });
    }
    return list;
  }

  const prevHos = Number(prevBond.hostility ?? 0);
  const nextHos = Number(nextBond.hostility ?? 0);
  const prevAff = Number(prevBond.affinity ?? 0);
  const nextAff = Number(nextBond.affinity ?? 0);

  if (!prevBond.hostilityLocked && nextBond.hostilityLocked) {
    appendMilestone(list, { type: 'hos_lock', text: `触发恶感封锁（恶 ${prevHos}→${nextHos}）`, worldTime, now });
  }
  if (prevHos > 0 && nextHos === 0) {
    appendMilestone(list, {
      type: 'icebreak',
      text: prevBond.hostilityLocked ? `恶感清零 · 解除恶锁破冰（好${nextAff}）` : `恶感清零破冰（原恶${prevHos}）`,
      worldTime,
      now,
    });
  }

  const oldLocks = new Set(Array.isArray(prevBond.brokenAffinityLocks) ? prevBond.brokenAffinityLocks.map(Number) : []);
  const newLocks = (Array.isArray(nextBond.brokenAffinityLocks) ? nextBond.brokenAffinityLocks : [])
    .map(Number)
    .filter((lv) => Number.isFinite(lv) && !oldLocks.has(lv))
    .sort((a, b) => a - b);
  for (const lv of newLocks) {
    appendMilestone(list, { type: 'aff_lock_break', text: `🔓 突破 ${lv} 好感锁（好 ${prevAff}→${nextAff}）`, worldTime, now });
  }

  if (!prevBond.collapsing && nextBond.collapsing) {
    appendMilestone(list, { type: 'collapse', text: `💔 触发情感崩塌加速（好${nextAff} / 恶${nextHos}）`, worldTime, now });
  }
  if (!prevBond.pathologicalLock && nextBond.pathologicalLock) {
    appendMilestone(list, { type: 'patho_lock', text: `🩸 触发双90病态98死锁（好${nextAff} / 恶${nextHos}）`, worldTime, now });
  }
  if (!prevBond.pathologicalBroken && nextBond.pathologicalBroken) {
    const who = nextBond.pathologicalBreakerName ? `（破局：${nextBond.pathologicalBreakerName}）` : '';
    appendMilestone(list, { type: 'patho_break', text: `✨ 破除病态98死锁${who}`, worldTime, now });
  }
  if (prevBond.relation && nextBond.relation && prevBond.relation !== nextBond.relation && (Math.abs(nextAff - prevAff) >= 10 || newLocks.length > 0)) {
    appendMilestone(list, { type: 'relation', text: `关系演变：${prevBond.relation} → ${nextBond.relation}`, worldTime, now });
  }

  return list;
}

/** 联动私密档案：当新增亲密对象时，向对应羁绊追加「首次亲密」里程碑 */
export function linkIntimateMilestones(prevChar, nextChar, { worldTime = '', now = Date.now() } = {}) {
  const prevNames = new Set(
    (Array.isArray(prevChar?.privateProfile?.partners) ? prevChar.privateProfile.partners : [])
      .map((p) => String(p?.name || '').trim())
      .filter(Boolean)
  );
  const nextPartners = Array.isArray(nextChar?.privateProfile?.partners) ? nextChar.privateProfile.partners : [];
  if (!nextPartners.length || !Array.isArray(nextChar?.bonds)) return;

  for (const p of nextPartners) {
    const pName = String(p?.name || '').trim();
    if (!pName || /^(无|无对象|暂无)$/.test(pName) || prevNames.has(pName)) continue;
    const bond = nextChar.bonds.find((b) => String(b?.targetName || '').trim() === pName);
    if (!bond) continue;
    const list = normalizeBondMilestones(bond.milestones);
    if (!list.some((m) => m.type === 'first_intimate')) {
      const cnt = p.count ? `（${p.count}）` : '';
      appendMilestone(list, { type: 'first_intimate', text: `♥ 首次亲密关系记录${cnt}`, worldTime, now });
      bond.milestones = list;
    }
  }
}

// =========================================================================
// 4. 本轮变动「新 / 变」Diff 追踪（参考《烟火》diffStore）
// =========================================================================

function itemDiffKey(it) {
  if (!it || typeof it !== 'object') return '';
  return String(it.id || it.name || '').trim();
}

function itemSig(it) {
  return `${it?.name || ''}|${it?.qty ?? 1}|${it?.equipped ? 1 : 0}|${it?.tag || ''}|${it?.desc || ''}|${it?.slot || ''}`;
}

export function computeSyncDiff(prevData, nextData) {
  const prevChars = Array.isArray(prevData?.characters) ? prevData.characters : [];
  const nextChars = Array.isArray(nextData?.characters) ? nextData.characters : [];
  const prevById = new Map(prevChars.map((c) => [c.id, c]));
  const prevByName = new Map(prevChars.map((c) => [c.name, c]));

  const charsDiff = {};
  let totalChanges = 0;
  const WATCH_FIELDS = ['title', 'personality', 'innerThoughts', 'mentalState', 'appearance', 'outfit', 'background', 'relationsSummary', 'aliases'];

  for (const nc of nextChars) {
    if (!nc?.id) continue;
    const pc = prevById.get(nc.id) || prevByName.get(nc.name) || null;
    if (!pc) {
      const addedItems = {};
      for (const cat of INV_CATS) {
        const keys = (nc.inventory?.[cat] || []).map(itemDiffKey).filter(Boolean);
        if (keys.length) addedItems[cat] = keys;
      }
      const bonds = {};
      for (const b of (nc.bonds || [])) {
        const bk = String(b.targetName || b.targetId || '').trim();
        if (bk) bonds[bk] = { isNew: true, affDelta: 0, hosDelta: 0, brokenLocks: [] };
      }
      charsDiff[nc.id] = { isNew: true, changed: true, addedItems, changedItems: {}, bonds };
      totalChanges++;
      continue;
    }

    let changed = false;
    for (const fk of WATCH_FIELDS) {
      if (String(pc[fk] || '').trim() !== String(nc[fk] || '').trim()) {
        changed = true;
        break;
      }
    }
    if (!changed && String(pc.powerSystem?.currentLevel || '') !== String(nc.powerSystem?.currentLevel || '')) {
      changed = true;
    }
    if (!changed && (pc.privateProfile?.partners?.length || 0) !== (nc.privateProfile?.partners?.length || 0)) {
      changed = true;
    }

    const addedItems = {};
    const changedItems = {};
    for (const cat of INV_CATS) {
      const pList = Array.isArray(pc.inventory?.[cat]) ? pc.inventory[cat] : [];
      const nList = Array.isArray(nc.inventory?.[cat]) ? nc.inventory[cat] : [];
      const pMap = new Map();
      pList.forEach((it) => {
        if (it?.id) pMap.set(`id:${it.id}`, it);
        if (it?.name) pMap.set(`nm:${String(it.name).trim()}`, it);
      });
      const adds = [];
      const mods = [];
      for (const it of nList) {
        const k = itemDiffKey(it);
        if (!k) continue;
        const oldIt = (it.id && pMap.get(`id:${it.id}`)) || (it.name && pMap.get(`nm:${String(it.name).trim()}`)) || null;
        if (!oldIt) { adds.push(k); changed = true; }
        else if (itemSig(oldIt) !== itemSig(it)) { mods.push(k); changed = true; }
      }
      if (adds.length) addedItems[cat] = adds;
      if (mods.length) changedItems[cat] = mods;
    }

    const bonds = {};
    const pBonds = Array.isArray(pc.bonds) ? pc.bonds : [];
    const nBonds = Array.isArray(nc.bonds) ? nc.bonds : [];
    for (const nb of nBonds) {
      const bk = String(nb.targetName || nb.targetId || '').trim();
      if (!bk) continue;
      const pb = pBonds.find((x) => (nb.targetId && x.targetId === nb.targetId) || (nb.targetName && x.targetName === nb.targetName));
      if (!pb) {
        bonds[bk] = { isNew: true, affDelta: 0, hosDelta: 0, brokenLocks: [] };
        changed = true;
      } else {
        const affDelta = Math.round(Number(nb.affinity ?? 0) - Number(pb.affinity ?? 0));
        const hosDelta = Math.round(Number(nb.hostility ?? 0) - Number(pb.hostility ?? 0));
        const oldL = new Set((pb.brokenAffinityLocks || []).map(Number));
        const brokenLocks = (nb.brokenAffinityLocks || []).map(Number).filter((lv) => Number.isFinite(lv) && !oldL.has(lv)).sort((a, b) => a - b);
        const relChanged = String(pb.relation || '') !== String(nb.relation || '');
        if (affDelta !== 0 || hosDelta !== 0 || brokenLocks.length > 0 || relChanged) {
          bonds[bk] = { isNew: false, affDelta, hosDelta, brokenLocks, relChanged };
          changed = true;
        }
      }
    }

    if (changed) {
      charsDiff[nc.id] = { isNew: false, changed: true, addedItems, changedItems, bonds };
      totalChanges++;
    }
  }

  return totalChanges > 0 ? { generatedAt: Date.now(), totalChanges, chars: charsDiff } : null;
}

// =========================================================================
// 5. 日记一键导出 Markdown 手账
// =========================================================================

export function formatDiariesToMarkdown(characters, { onlyCharId = null, moodPresets = [], chatTitle = '' } = {}) {
  const list = (Array.isArray(characters) ? characters : [])
    .filter((c) => c && (!onlyCharId || c.id === onlyCharId))
    .filter((c) => Array.isArray(c.diaries) && c.diaries.length > 0);

  const moodLabel = (id) => moodPresets.find((m) => m.id === id)?.label || id;
  const nowStr = new Date().toLocaleString('zh-CN', { hour12: false });
  const totalEntries = list.reduce((s, c) => s + c.diaries.length, 0);

  const lines = [
    `# 星辉典籍 · 人物私密日记手账${onlyCharId && list[0] ? `（${list[0].name}）` : ''}`,
    '',
    `> 导出时间：${nowStr}${chatTitle ? ` ｜ 来源：${chatTitle}` : ''} ｜ 收录 ${list.length} 位角色 · 共 ${totalEntries} 篇日记`,
    '',
    '---',
    '',
  ];

  for (const ch of list) {
    lines.push(`## ${ch.isUser ? '✦ ' : ''}${ch.name}${ch.title ? ` · ${ch.title}` : ''}`);
    if (ch.aliases) lines.push(`*别名：${ch.aliases}*`);
    lines.push('');
    const sorted = [...ch.diaries].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    for (const d of sorted) {
      const badges = [];
      if (d.pinned) badges.push('置顶');
      if (d.wbRecall) badges.push(`绿灯回忆${d.wbKeywords ? `(${d.wbKeywords})` : ''}`);
      const moods = (Array.isArray(d.moods) ? d.moods : []).map(moodLabel).filter(Boolean);
      lines.push(`### ${d.pinned ? '📌 ' : ''}《${d.title || '无题手记'}》`);
      lines.push(`- **落款**：${d.dateLabel || d.createdAt || '未记录'}${d.worldTime && d.worldTime !== d.dateLabel ? `（世界时间：${d.worldTime}）` : ''}`);
      if (moods.length) lines.push(`- **心情**：${moods.join(' · ')}`);
      if (badges.length) lines.push(`- **标记**：${badges.join(' · ')}`);
      lines.push('');
      lines.push(String(d.content || '').trim());
      lines.push('');
      const comments = Array.isArray(d.comments) ? d.comments : [];
      if (comments.length) {
        lines.push('**亲友页边批注：**');
        for (const cm of comments) {
          const meta = [cm.authorName || '未知', cm.relation, cm.timeLabel].filter(Boolean).join(' · ');
          lines.push(`> **${meta}**：${String(cm.content || '').replace(/\r?\n/g, ' ')}`);
        }
        lines.push('');
      }
      lines.push('---');
      lines.push('');
    }
  }
  return lines.join('\n').trim() + '\n';
}

// =========================================================================
// 6. 跨插件只读联动（默认关闭）：读取《烟火》当前世界时间与主角所在
// =========================================================================

function extractClockFromYanhuoObj(yh, floor = -1) {
  if (!yh || typeof yh !== 'object') return null;
  const world = (yh.世界 && typeof yh.世界 === 'object') ? yh.世界 : null;
  const time = String(world?.时间 || yh.时间 || yh.worldTime || '').trim();
  const location = String(world?.主角所在 || yh.主角所在 || world?.当前地点 || '').trim();
  const atmosphere = String(world?.氛围 || yh.氛围 || '').trim();
  if (!time && !location) return null;
  return { time, location, atmosphere, floor, source: '烟火' };
}

/** 严格只读：绝不修改或写入《烟火》任何变量 */
export function readYanhuoWorldClockSync(ctx = getSTContext()) {
  if (!ctx) return null;
  try {
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      const m = chat[i];
      if (!m || m.is_system) continue;
      const sid = m.swipe_id ?? 0;
      const mv = m.variables?.[sid] ?? m.variables?.[0];
      const hit = extractClockFromYanhuoObj(mv?.['烟火'] || mv?.stat_data?.['烟火'], i);
      if (hit) return hit;
    }
  } catch (_) {}

  try {
    const cv = ctx.chatMetadata?.variables;
    const hit = extractClockFromYanhuoObj(cv?.['烟火'] || cv?.stat_data?.['烟火'], -1);
    if (hit) return hit;
  } catch (_) {}

  return null;
}

export async function readYanhuoWorldClock(ctx = getSTContext()) {
  const fast = readYanhuoWorldClockSync(ctx);
  if (fast) return fast;
  try {
    const th = getTavernHelper();
    if (th && typeof th.getVariables === 'function') {
      const mv = await Promise.resolve(th.getVariables({ type: 'message', message_id: 'latest' })).catch(() => null);
      const h1 = extractClockFromYanhuoObj(mv?.['烟火'] || mv?.stat_data?.['烟火'], -1);
      if (h1) return h1;
      const cv = await Promise.resolve(th.getVariables({ type: 'chat' })).catch(() => null);
      const h2 = extractClockFromYanhuoObj(cv?.['烟火'] || cv?.stat_data?.['烟火'], -1);
      if (h2) return h2;
    }
  } catch (_) {}
  for (const w of getHostWindows()) {
    try {
      if (typeof w.getVariables === 'function') {
        const gv = await Promise.resolve(w.getVariables({ type: 'chat' })).catch(() => null);
        const h3 = extractClockFromYanhuoObj(gv?.['烟火'] || gv?.stat_data?.['烟火'], -1);
        if (h3) return h3;
      }
    } catch (_) {}
  }
  return null;
}
