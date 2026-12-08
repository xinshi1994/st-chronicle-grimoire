// json-rescue.js — 星辉典籍 v2.4.6 10 级容错 JSON 抢救解析链（含截断结构闭合与防内层子对象误判） & RFC 6902 JSONPatch 支持

const ENVELOPE_RE = /[A-Za-z_$][\w$.-]*\s*\{\s*["']?content["']?\s*:\s*/;
const META_LINE_RE = /^[ \t]*[A-Za-z][A-Za-z0-9_.-]{0,40}[ \t]*:[^\r\n{]*$/;
const THINK_KEYS = ['静默思考流程', '思考流程', '思考过程', '思维链', '推理过程', 'reasoning_content', 'thinking'];
const DANGEROUS_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function stripDangerousKeys(value, depth = 0) {
  if (depth > 14 || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  const clean = {};
  for (const [k, v] of Object.entries(value)) {
    if (DANGEROUS_PROTO_KEYS.has(k)) continue;
    clean[k] = stripDangerousKeys(v, depth + 1);
  }
  return clean;
}

/** 剥离上游响应元信息前缀（如 finishReason: STOP），守卫：后续必须紧跟 { 或 [ */
function stripMetaPrefix(text) {
  const idx = text.search(/\S/);
  if (idx < 0) return text;
  const lines = text.slice(idx).split(/\r?\n/);
  let i = 0;
  while (i < lines.length && META_LINE_RE.test(lines[i])) i++;
  if (i === 0) return text;
  const rest = lines.slice(i).join('\n').trimStart();
  return (rest.startsWith('{') || rest.startsWith('[')) ? rest : text;
}

/** 剥离上游中转注入的工具调用文本信封（如 emit_complete_response_xxx{content:{...}}） */
function unwrapToolEnvelope(text) {
  const s = stripMetaPrefix(text);
  let m = ENVELOPE_RE.exec(s);
  if (!m) return s;
  let rest = s.slice(m.index + m[0].length);
  while ((m = ENVELOPE_RE.exec(rest))) {
    rest = rest.slice(m.index + m[0].length);
  }
  rest = rest.trim();
  if (!rest.startsWith('"')) return rest;
  for (const cand of [rest, rest.replace(/\}\s*$/, '')]) {
    try {
      const parsed = JSON.parse(cand);
      if (typeof parsed === 'string') return parsed;
    } catch (_) {}
  }
  return rest;
}

/** 跳过紧跟在冒号后面的值位置 `{`，防止被截断的响应误切出内层残缺对象 */
function nextTopLevelOpenBrace(text, from) {
  let idx = text.indexOf('{', from);
  while (idx !== -1) {
    let j = idx - 1;
    while (j >= 0 && /\s/.test(text[j])) j--;
    if (j < 0 || text[j] !== ':') return idx;
    idx = text.indexOf('{', idx + 1);
  }
  return -1;
}

function sliceBalancedStrict(text) {
  const out = [];
  let start = text.indexOf('{');
  while (start !== -1) {
    let depth = 0;
    let inStr = false;
    let esc = false;
    let closed = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (inStr) {
        if (esc) esc = false;
        else if (ch === '\\') esc = true;
        else if (ch === '"') inStr = false;
      } else if (ch === '"') {
        inStr = true;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
        if (depth === 0) {
          out.push(text.slice(start, i + 1));
          start = text.indexOf('{', i + 1);
          closed = true;
          break;
        }
      }
    }
    if (!closed) start = nextTopLevelOpenBrace(text, start + 1);
  }
  return out;
}

/** 宽松兜底切分：当字符串内裸引号打翻 inStr 状态时，无视引号只数大括号 */
function sliceBalancedLoose(text) {
  const out = [];
  let start = text.indexOf('{');
  while (start !== -1) {
    let depth = 0;
    let closed = false;
    for (let i = start; i < text.length; i++) {
      const ch = text[i];
      if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          out.push(text.slice(start, i + 1));
          start = text.indexOf('{', i + 1);
          closed = true;
          break;
        }
      }
    }
    if (!closed) start = nextTopLevelOpenBrace(text, start + 1);
  }
  return out;
}

/** 剥离模型塞进 JSON 的非协议思考字段（重建后重置 lastIndex=0 防漏扫） */
function stripThinkingFields(text) {
  let s = String(text ?? '');
  for (const key of THINK_KEYS) {
    const re = new RegExp(`"${key}"\\s*:`, 'g');
    let m = re.exec(s);
    while (m) {
      const from = re.lastIndex;
      let end = -1;
      let atBrace = false;
      for (let i = from; i < s.length; i++) {
        if (s[i] === ',' && /^\s*\n\s*"/.test(s.slice(i + 1))) {
          end = i;
          break;
        }
      }
      if (end === -1) {
        const last = s.lastIndexOf('}');
        if (last > from) { end = last; atBrace = true; }
      }
      if (end === -1) break;
      s = s.slice(0, m.index) + s.slice(end + (atBrace ? 0 : 1)).replace(/^\s*/, '');
      re.lastIndex = 0;
      m = re.exec(s);
    }
  }
  return s;
}

/** 转义字符串值内的裸换行 / 制表符 / 控制字符 */
function escapeRawControlChars(text) {
  const s = String(text ?? '');
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) { out += ch; esc = false; continue; }
      if (ch === '\\') { out += ch; esc = true; continue; }
      if (ch === '"') { out += ch; inStr = false; continue; }
      const code = ch.charCodeAt(0);
      if (code === 10) out += '\\n';
      else if (code === 13) out += '\\r';
      else if (code === 9) out += '\\t';
      else if (code < 32) out += `\\u${code.toString(16).padStart(4, '0')}`;
      else out += ch;
      continue;
    }
    if (ch === '"') inStr = true;
    out += ch;
  }
  return out;
}

/** 查找字符串内容中的裸半角双引号（合法收尾 " 后只能紧跟 , : } ] 或结尾） */
function findBareQuoteInString(text) {
  let inStr = false;
  let esc = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (esc) { esc = false; continue; }
    if (ch === '\\') { esc = true; continue; }
    if (ch !== '"') continue;
    if (!inStr) { inStr = true; continue; }
    let j = i + 1;
    while (j < text.length && /\s/.test(text[j])) j++;
    const next = text[j];
    if (next !== undefined && next !== ',' && next !== ':' && next !== '}' && next !== ']') {
      return i;
    }
    inStr = false;
  }
  return -1;
}

function repairBareQuotes(text) {
  let cur = text;
  let changed = false;
  for (let n = 0; n < 200; n++) {
    const pos = findBareQuoteInString(cur);
    if (pos === -1) break;
    cur = `${cur.slice(0, pos)}\\"${cur.slice(pos + 1)}`;
    changed = true;
  }
  return changed ? cur : text;
}

function stripTrailingCommas(text) {
  return String(text ?? '').replace(/,\s*([}\]])/g, '$1');
}

function hasRootArraySignature(rawText) {
  return /["'](?:characters|discovered|updates)["']\s*:\s*\[/.test(String(rawText ?? ''));
}

function looksLikeGrimoirePayload(obj, { requireRootWhenSigned = false } = {}) {
  if (!obj || typeof obj !== 'object') return false;
  if (Array.isArray(obj)) return obj.length > 0 && typeof obj[0] === 'object';
  if (requireRootWhenSigned) {
    return ['characters', 'c', 'discovered', 'updates'].some((k) => Array.isArray(obj[k]));
  }
  return ['characters', 'c', 'discovered', 'updates', 'clothing', 'comments', 'content', 'outfit', 'comment', 'preferences', 'body', 'name', 'n', 'ok']
    .some((k) => Object.prototype.hasOwnProperty.call(obj, k));
}

export function diagnoseBraceBalance(raw) {
  const s = String(raw ?? '');
  const open = (s.match(/\{/g) || []).length;
  const close = (s.match(/\}/g) || []).length;
  const openArr = (s.match(/\[/g) || []).length;
  const closeArr = (s.match(/\]/g) || []).length;
  const quotes = (s.match(/"/g) || []).length;
  const truncated = open > close || openArr > closeArr;
  return {
    open,
    close,
    openArr,
    closeArr,
    quotes,
    truncated,
    summary: `'{' ${open} / '}' ${close} / '[' ${openArr} / ']' ${closeArr} / '"' ${quotes}${quotes % 2 ? '（奇数←字符串未闭合）' : ''}`,
  };
}

/**
 * 第 10 级：截断 JSON 结构自动闭合与检查点回退抢救器
 * 处理因宿主 Max Response Tokens 偏小导致输出在半句话、属性名、冒号、逗号或数组半途戛然而止的 JSON
 */
export function repairTruncatedJsonCandidates(rawSlice, { allowArray = false } = {}) {
  const text = String(rawSlice ?? '');
  if (!text) return [];

  // 优先定位包含顶层协议键的起始 `{`
  let start = -1;
  const rootMatch = text.match(/\{\s*["'](?:characters|c|discovered|updates|preferences|clothing|comments|content)["']\s*:/);
  if (rootMatch && typeof rootMatch.index === 'number') {
    start = rootMatch.index;
  } else {
    const fo = text.indexOf('{');
    const fa = allowArray ? text.indexOf('[') : -1;
    if (fo >= 0 && fa >= 0) start = Math.min(fo, fa);
    else start = fo >= 0 ? fo : fa;
  }
  if (start < 0) return [];

  const sub = escapeRawControlChars(stripThinkingFields(text.slice(start)));
  const stack = [];
  let inStr = false;
  let esc = false;
  let strStart = -1;
  let strIsKey = false;
  let lastSig = '';
  const checkpoints = [];

  for (let i = 0; i < sub.length; i++) {
    const ch = sub[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') {
        inStr = false;
        lastSig = '"';
      }
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') continue;
    if (ch === '"') {
      inStr = true;
      strStart = i;
      strIsKey = Boolean(stack.length > 0 && stack[stack.length - 1] === '{' && (lastSig === '{' || lastSig === ','));
      continue;
    }
    if (ch === '{' || ch === '[') {
      stack.push(ch);
      lastSig = ch;
      continue;
    }
    if (ch === '}' || ch === ']') {
      if (stack.length > 0) stack.pop();
      lastSig = ch;
      if (stack.length > 0) {
        checkpoints.push({ pos: i + 1, stack: stack.slice() });
      }
      continue;
    }
    if (ch === ',') {
      if (stack.length > 0) {
        checkpoints.push({ pos: i, stack: stack.slice() });
      }
      lastSig = ',';
      continue;
    }
    lastSig = ch;
  }

  if (stack.length === 0 && !inStr) return [];

  const closeStack = (stk) => {
    let res = '';
    for (let k = stk.length - 1; k >= 0; k--) {
      res += stk[k] === '{' ? '}' : ']';
    }
    return res;
  };

  const out = [];
  const pushCand = (str) => {
    if (!str) return;
    const cleaned = stripTrailingCommas(str);
    if (!out.includes(cleaned)) out.push(cleaned);
  };

  if (inStr) {
    if (!strIsKey) {
      let prefix = sub;
      let bs = 0;
      for (let k = prefix.length - 1; k >= 0 && prefix[k] === '\\'; k--) bs++;
      if (bs % 2 === 1) prefix = prefix.slice(0, -1);
      prefix = prefix.replace(/\\u[0-9a-fA-F]{0,3}$/, '').replace(/\\x[0-9a-fA-F]{0,1}$/, '');
      pushCand(`${prefix}…"${closeStack(stack)}`);
      pushCand(repairBareQuotes(`${prefix}…"${closeStack(stack)}`));
    } else {
      let prefix = sub.slice(0, strStart).replace(/\s+$/, '');
      if (prefix.endsWith(',')) prefix = prefix.slice(0, -1);
      pushCand(`${prefix}${closeStack(stack)}`);
    }
  } else {
    const prefix = sub.replace(/\s+$/, '');
    if (prefix.endsWith(',')) {
      pushCand(`${prefix.slice(0, -1)}${closeStack(stack)}`);
    } else if (prefix.endsWith(':')) {
      pushCand(`${prefix}null${closeStack(stack)}`);
    } else if (prefix.endsWith('{') || prefix.endsWith('[')) {
      pushCand(`${prefix}${closeStack(stack)}`);
    } else {
      const mTail = prefix.match(/([:,\[])\s*[^"{}\[\]:,]*$/);
      if (mTail && typeof mTail.index === 'number') {
        const sep = mTail[1];
        const cutPos = prefix.lastIndexOf(sep);
        const cut = prefix.slice(0, cutPos + 1);
        if (sep === ':') pushCand(`${cut}null${closeStack(stack)}`);
        else if (sep === ',') pushCand(`${cut.slice(0, -1)}${closeStack(stack)}`);
        else pushCand(`${cut}${closeStack(stack)}`);
      }
      pushCand(`${prefix}${closeStack(stack)}`);
    }
  }

  // 回退检查点兜底（从最近完整字段或完整角色对象往回试，最多取最近 18 个检查点）
  const recentCps = checkpoints.slice(-18);
  for (let idx = recentCps.length - 1; idx >= 0; idx--) {
    const cp = recentCps[idx];
    let pfx = sub.slice(0, cp.pos).replace(/\s+$/, '');
    if (pfx.endsWith(',')) pfx = pfx.slice(0, -1);
    pushCand(`${pfx}${closeStack(cp.stack)}`);
  }

  return out;
}

/**
 * 10 级 JSON 抢救解析（返回结构化结果，绝不因外层截断而误把内层 milestones 子对象当顶层返回）
 */
export function rescueParseJsonDetailed(rawText, { preferGrimoire = true, allowArray = true } = {}) {
  const original = String(rawText ?? '');
  if (!original.trim()) {
    return {
      ok: false,
      data: null,
      truncated: false,
      salvagedFromTruncation: false,
      diag: { open: 0, close: 0, quotes: 0, truncated: false, summary: '空输出' },
      error: 'AI 返回内容为空',
    };
  }

  let s = original
    .replace(/<(?:think|thinking|thought|cot|reasoning|cg_emo_think)\b[^>]*>[\s\S]*?<\/(?:think|thinking|thought|cot|reasoning|cg_emo_think)>/gi, '')
    .trim();

  // 兼容闭合与未闭合（被截断没有结尾 ```）的 Markdown 代码围栏
  const fence = s.match(/```(?:json|json5)?\s*([\s\S]*?)\s*```/i);
  if (fence && fence[1]) {
    s = fence[1].trim();
  } else {
    const openFence = s.match(/^[\s\S]*?```(?:json|json5)?\s*(\{[\s\S]*|\[[\s\S]*)$/i);
    if (openFence && openFence[1]) s = openFence[1].trim();
  }
  s = unwrapToolEnvelope(s);

  const diag = diagnoseBraceBalance(s);
  const rootSigned = preferGrimoire && hasRootArraySignature(s);

  if (allowArray && s.startsWith('[')) {
    const arrVariants = [
      stripTrailingCommas(s),
      stripTrailingCommas(escapeRawControlChars(s)),
      stripTrailingCommas(repairBareQuotes(escapeRawControlChars(s))),
    ];
    for (const av of arrVariants) {
      try {
        return { ok: true, data: stripDangerousKeys(JSON.parse(av)), truncated: false, salvagedFromTruncation: false, diag };
      } catch (_) {}
    }
  }

  // 若文本明明以顶层协议（如 {"characters":[ ）开头但发生了截断，绝不能跳进内部切出子对象，优先执行第 10 级截断闭合抢救！
  if (diag.truncated && rootSigned) {
    const repairedList = repairTruncatedJsonCandidates(s, { allowArray });
    for (const rc of repairedList) {
      for (const variant of [rc, repairBareQuotes(rc)]) {
        try {
          const parsed = stripDangerousKeys(JSON.parse(variant));
          if (looksLikeGrimoirePayload(parsed, { requireRootWhenSigned: true })) {
            return { ok: true, data: parsed, truncated: true, salvagedFromTruncation: true, diag };
          }
        } catch (_) {}
      }
    }
  }

  let candidates = sliceBalancedStrict(s);
  if (!candidates.length) candidates = sliceBalancedLoose(s);

  let firstParsed = null;
  let lastErr = null;

  for (const cand of candidates) {
    const noThink = stripThinkingFields(cand);
    const escRaw = escapeRawControlChars(cand);
    const escNoThink = noThink !== cand ? escapeRawControlChars(noThink) : escRaw;
    const variants = Array.from(new Set([
      cand,
      stripTrailingCommas(cand),
      stripTrailingCommas(escRaw),
      stripTrailingCommas(repairBareQuotes(cand)),
      stripTrailingCommas(repairBareQuotes(escRaw)),
      ...(noThink !== cand ? [stripTrailingCommas(noThink), stripTrailingCommas(escNoThink), stripTrailingCommas(repairBareQuotes(escNoThink))] : []),
    ]));
    for (const v of variants) {
      try {
        const parsed = stripDangerousKeys(JSON.parse(v));
        if (!preferGrimoire || looksLikeGrimoirePayload(parsed, { requireRootWhenSigned: rootSigned })) {
          return { ok: true, data: parsed, truncated: false, salvagedFromTruncation: false, diag };
        }
        if (firstParsed === null) firstParsed = parsed;
      } catch (err) {
        lastErr = err;
      }
    }
  }

  // 通用截断闭合抢救兜底（涵盖未带 characters 签名的单角色私密/服饰/日记 JSON 截断）
  if (diag.truncated || (s.includes('{') && (diag.quotes % 2 === 1))) {
    const repairedList = repairTruncatedJsonCandidates(s, { allowArray });
    for (const rc of repairedList) {
      for (const variant of [rc, repairBareQuotes(rc)]) {
        try {
          const parsed = stripDangerousKeys(JSON.parse(variant));
          if (!preferGrimoire || looksLikeGrimoirePayload(parsed, { requireRootWhenSigned: rootSigned })) {
            return { ok: true, data: parsed, truncated: true, salvagedFromTruncation: true, diag };
          }
          if (firstParsed === null && !rootSigned) firstParsed = parsed;
        } catch (err) {
          lastErr = err;
        }
      }
    }
  }

  // 严禁在外层发生截断或明确存在顶层 characters 签名时，把内层残片子对象（如 milestones 的 {time,stage,note}）冒充顶层成功返回！
  if (firstParsed !== null && !diag.truncated && !rootSigned) {
    return { ok: true, data: firstParsed, truncated: false, salvagedFromTruncation: false, diag };
  }

  if (!candidates.length || diag.truncated) {
    return {
      ok: false,
      data: null,
      truncated: diag.truncated,
      salvagedFromTruncation: false,
      diag,
      error: diag.truncated
        ? `JSON 输出在半途被截断（通常是宿主/接口的「最大回复长度 Max Tokens」过小，导致角色尚未输出完即戛然而止）。诊断：${diag.summary}`
        : `AI 没有返回完整 JSON 对象（仅输出了文字/推理内容，或括号不配平）。诊断：${diag.summary}`,
    };
  }

  return {
    ok: false,
    data: null,
    truncated: diag.truncated,
    salvagedFromTruncation: false,
    diag,
    error: `JSON 解析失败：${lastErr instanceof Error ? lastErr.message : String(lastErr)}。诊断：${diag.summary}`,
  };
}

export function safeParseJSON(rawText) {
  const res = rescueParseJsonDetailed(rawText, { preferGrimoire: true, allowArray: true });
  return res.ok ? res.data : null;
}


// =========================================================================
// RFC 6902 <UpdateVariable><JSONPatch> 解析与安全应用（兼容 ST-UniPhone / MVU）
// =========================================================================

function decodeJsonPointerSeg(seg) {
  return String(seg).replace(/~1/g, '/').replace(/~0/g, '~');
}

function cloneJsonSafe(val) {
  try { return structuredClone(val); } catch (_) {}
  try { return JSON.parse(JSON.stringify(val)); } catch (_) { return val; }
}

/** 从一段 <UpdateVariable> 内部文本中提取所有 <JSONPatch>[...]</JSONPatch> 操作 */
export function extractJsonPatchOps(rawBlock) {
  const s = String(rawBlock ?? '');
  if (!/<JSONPatch\b/i.test(s)) return [];
  const ops = [];
  const tagRe = /<JSONPatch\b[^>]*>([\s\S]*?)<\/JSONPatch>/gi;
  let m;
  while ((m = tagRe.exec(s)) !== null) {
    const inner = String(m[1] || '').trim();
    if (!inner) continue;
    const parsed = rescueParseJsonDetailed(inner, { preferGrimoire: false, allowArray: true });
    if (parsed.ok && Array.isArray(parsed.data)) {
      for (const op of parsed.data) {
        if (op && typeof op === 'object' && typeof op.op === 'string' && typeof op.path === 'string') {
          ops.push(op);
        }
      }
    }
  }
  return ops;
}

/** 安全应用 RFC 6902 操作数组（支持 add / replace / remove / move / copy，屏蔽原型污染键） */
export function applyJsonPatchSafe(root, ops) {
  const target = (root && typeof root === 'object' && !Array.isArray(root)) ? cloneJsonSafe(root) : {};
  let applied = 0;

  const getPointer = (obj, pointer) => {
    const raw = String(pointer || '').replace(/^\/+/, '');
    if (!raw) return { found: false, value: undefined };
    const segs = raw.split('/').map(decodeJsonPointerSeg);
    if (segs.some((k) => DANGEROUS_PROTO_KEYS.has(k))) return { found: false, value: undefined };
    let cur = obj;
    for (const k of segs) {
      if (cur == null || typeof cur !== 'object') return { found: false, value: undefined };
      cur = cur[k];
    }
    return { found: cur !== undefined, value: cur };
  };

  for (const op of Array.isArray(ops) ? ops : []) {
    const kind = String(op?.op || '').trim().toLowerCase();
    const rawPath = String(op?.path || '').replace(/^\/+/, '');
    if (!rawPath) continue;
    const segs = rawPath.split('/').map(decodeJsonPointerSeg);
    // 兼容以 /stat_data/ 开头的路径写法
    if (segs[0] === 'stat_data' && segs.length > 1) segs.shift();
    if (segs.some((k) => DANGEROUS_PROTO_KEYS.has(k) || k === '')) continue;

    let val = stripDangerousKeys(cloneJsonSafe(op.value));
    if (kind === 'copy' || kind === 'move') {
      const fromRes = getPointer(target, op.from);
      if (!fromRes.found) continue;
      val = stripDangerousKeys(cloneJsonSafe(fromRes.value));
      if (kind === 'move') {
        const rm = applyJsonPatchSafe(target, [{ op: 'remove', path: op.from }]);
        Object.keys(target).forEach((k) => { if (!(k in rm.root)) delete target[k]; });
        Object.assign(target, rm.root);
      }
    }

    let cur = target;
    let valid = true;
    for (let i = 0; i < segs.length - 1; i++) {
      const k = segs[i];
      if (cur[k] == null || typeof cur[k] !== 'object') {
        if (kind === 'add' || kind === 'replace' || kind === 'copy' || kind === 'move') {
          cur[k] = /^\d+$/.test(segs[i + 1]) ? [] : {};
        } else {
          valid = false;
          break;
        }
      }
      cur = cur[k];
    }
    if (!valid || !cur || typeof cur !== 'object') continue;
    const leaf = segs[segs.length - 1];

    if (kind === 'add' || kind === 'replace' || kind === 'copy' || kind === 'move') {
      if (Array.isArray(cur)) {
        if (leaf === '-') {
          cur.push(val);
          applied++;
        } else {
          const idx = Number(leaf);
          if (Number.isInteger(idx) && idx >= 0 && idx <= 500) {
            if (kind === 'add' && idx <= cur.length) cur.splice(idx, 0, val);
            else cur[idx] = val;
            applied++;
          }
        }
      } else {
        cur[leaf] = val;
        applied++;
      }
    } else if (kind === 'delta' || kind === 'inc' || kind === 'increment') {
      const deltaNum = Number(op.value);
      if (Number.isFinite(deltaNum) && !Array.isArray(cur) && Object.prototype.hasOwnProperty.call(cur, leaf)) {
        const prev = cur[leaf];
        if (typeof prev === 'number' && Number.isFinite(prev)) {
          cur[leaf] = Math.round((prev + deltaNum) * 10000) / 10000;
          applied++;
        } else if (typeof prev === 'string' && /^-?\d+(?:\.\d+)?$/.test(prev.trim())) {
          cur[leaf] = String(Math.round((Number(prev.trim()) + deltaNum) * 10000) / 10000);
          applied++;
        } else if (Array.isArray(prev) && typeof prev[0] === 'number' && Number.isFinite(prev[0])) {
          prev[0] = Math.round((prev[0] + deltaNum) * 10000) / 10000;
          applied++;
        }
      }
    } else if (kind === 'remove') {
      if (Array.isArray(cur)) {
        const idx = Number(leaf);
        if (Number.isInteger(idx) && idx >= 0 && idx < cur.length) {
          cur.splice(idx, 1);
          applied++;
        }
      } else if (Object.prototype.hasOwnProperty.call(cur, leaf)) {
        delete cur[leaf];
        applied++;
      }
    }
  }
  return { root: target, applied };
}
