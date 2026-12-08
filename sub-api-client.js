// sub-api-client.js — 星辉典籍 v2.4.6 副 API 双通路客户端、接受闸重试与完整取证日志

import { CG_VERSION, getHostStorage, getTavernHelper } from './host.js';
import { rescueParseJsonDetailed } from './json-rescue.js';

const DEBUG_LOG_PREFIX = 'cg_debug_log_v1:';
const DEBUG_LOG_INDEX = 'cg_debug_log_v1:__index__';
const MAX_CHAT_LOGS = 8;
const MAX_CONSOLE_LINES = 150;

let _directDegraded = false;
const _proxyOmitMaxTokensHosts = new Set();
let _latestDebugLog = null;
const _consoleLines = [];

export function isDirectDegraded() { return _directDegraded; }
export function resetDirectDegraded() { _directDegraded = false; _proxyOmitMaxTokensHosts.clear(); }

export function recordConsoleLine(level, text) {
  _consoleLines.push({
    time: Date.now(),
    level: level === 'error' ? 'error' : (level === 'warn' ? 'warn' : 'info'),
    text: String(text ?? ''),
  });
  if (_consoleLines.length > MAX_CONSOLE_LINES) {
    _consoleLines.splice(0, _consoleLines.length - MAX_CONSOLE_LINES);
  }
}

export function getConsoleLines() {
  return _consoleLines.slice().reverse();
}

export function clearConsoleLines() {
  _consoleLines.length = 0;
}

export const ARK_AGENT_PLAN_MODELS = [
  'doubao-seed-2.1-pro',
  'deepseek-v4.1-flash',
  'deepseek-v4-pro',
  'deepseek-v4-flash',
  'glm-5.3',
  'kimi-k3',
  'kimi-k2.7-code',
  'minimax-m3',
  'ark-code-latest',
];

export function isVolcengineArkUrl(rawUrl) {
  const s = String(rawUrl || '').trim().toLowerCase();
  return /volces\.com|volcengine\.com/.test(s);
}

const ARK_PLAN_MODEL_SET = new Set(ARK_AGENT_PLAN_MODELS.map((m) => m.toLowerCase()));

function isLikelyArkPlanModel(modelHint = '') {
  const m = String(modelHint || '').trim().toLowerCase();
  if (!m || m.startsWith('ep-')) return false;
  if (ARK_PLAN_MODEL_SET.has(m)) return true;
  // Agent Plan 模型名带小数点（如 doubao-seed-2.1-pro / deepseek-v4.1-flash / glm-5.3），而普通按量 Endpoint 模型通常为 ep-xxxx 或带6位日期后缀如 -260915
  if (!/-\d{6}$/.test(m) && /^(?:doubao-seed-\d+\.\d+|deepseek-v\d+|glm-\d+|kimi-k\d+|minimax-m\d+|ark-code-latest)/i.test(m)) {
    return true;
  }
  return false;
}

export function sanitizeApiKey(rawKey) {
  return String(rawKey ?? '')
    .trim()
    .replace(/^Bearer\s+/i, '')
    .replace(/[\u200b-\u200d\ufeff\r\n\t]+/g, '')
    .trim();
}

/** 规范化 Base URL：自动补 `/v1`；兼容火山方舟 `/api/plan/v3`、`/api/v3`；末尾带 `#` 时跳过补全 */
export function normalizeBaseUrl(raw, modelHint = '') {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.endsWith('#')) return s.slice(0, -1).trim().replace(/\/+$/, '');
  const trimmed = s
    .replace(/\/(?:chat\/completions|models|responses)\/?$/i, '')
    .replace(/\/+$/, '');
  if (!trimmed) return '';
  if (isVolcengineArkUrl(trimmed)) {
    if (/\/api\/(?:plan|coding)$/i.test(trimmed)) return `${trimmed}/v3`;
    const subPath = isLikelyArkPlanModel(modelHint) ? '/api/plan/v3' : '/api/v3';
    if (/^https?:\/\/[^/]+$/i.test(trimmed)) return `${trimmed}${subPath}`;
    if (/\/api$/i.test(trimmed)) return `${trimmed}${isLikelyArkPlanModel(modelHint) ? '/plan/v3' : '/v3'}`;
    return /\/v\d+(?:[a-z]+\d*)?(?:\/|$)/i.test(trimmed) ? trimmed : `${trimmed}/v3`;
  }
  return /\/v\d+(?:[a-z]+\d*)?(?:\/|$)/i.test(trimmed) ? trimmed : `${trimmed}/v1`;
}

export function redactUrl(url) {
  return String(url || '').trim().replace(/([?&](?:key|token|api_key|apiKey|apikey)=)[^&]*/gi, '$1***');
}

function isNetworkOrCorsError(err) {
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /Failed to fetch|NetworkError|Load failed|CORS|跨域|ERR_NETWORK|无法连接/i.test(text);
}

function detectArk404Hint(base, model, status, errMsg = '') {
  if (!isVolcengineArkUrl(base)) return '';
  if (status === 401) {
    if (/\/api\/v3$/i.test(base)) {
      return '\n（💡火山方舟 401 提示：当前请求发往了普通按量端点 /api/v3 ；若您使用的是「Agent Plan 套餐专属 Key」，它仅在套餐端点有效，请将 Base URL 填为 https://ark.cn-beijing.volces.com/api/plan/v3 ，并核对 API Key 未漏填或夹带空格）';
    }
    return '\n（💡火山方舟 401 提示：请检查副 API Key 是否已正确粘贴、未过期，且与当前端点类型〔套餐 /api/plan/v3 vs 普通按量 /api/v3〕匹配）';
  }
  if (status !== 404) return '';
  if (/does not support the agent plan feature/i.test(String(errMsg || ''))) {
    return `\n（💡模型「${model}」不在当前火山方舟 Agent Plan 支持目录中——旧版 Seed 2.0 / GLM 5.2 已下线，请改选 doubao-seed-2.1-pro、deepseek-v4.1-flash、glm-5.3、kimi-k3、minimax-m3 或到方舟控制台「订阅 → Agent Plan → 使用配置」核对当前套餐可用模型 ID）`;
  }
  if (/\/api\/v3$/i.test(base) && !/^ep-/i.test(String(model || '').trim())) {
    return '\n（💡火山方舟 404 提示：若您使用的是「方舟 Agent Plan 套餐」，请将 Base URL 填为 https://ark.cn-beijing.volces.com/api/plan/v3 并选 doubao-seed-2.1-pro；若为普通按量 API，模型栏需填推理接入点 ep-xxxx 或按量模型 ID 如 doubao-seed-2-1-pro-260915）';
  }
  if (/\/api\/plan\/v3$/i.test(base)) {
    return '\n（💡火山方舟 404 提示：请确认使用的是 Agent Plan 套餐专属 Key（非普通按量 Key），模型优先试 doubao-seed-2.1-pro / deepseek-v4.1-flash / glm-5.3 / kimi-k3；若为旧版 Coding Plan 套餐请将地址改为 /api/coding/v3）';
  }
  return '\n（💡火山方舟 404 提示：Agent Plan 地址为 https://ark.cn-beijing.volces.com/api/plan/v3 ，普通按量地址为 https://ark.cn-beijing.volces.com/api/v3 ）';
}

/** 识别 TauriTavern / 酒馆助手 generateRaw 在后端请求失败时不 reject、而是直接返回 `[API 错误] ...` 文本的情况 */
export function parseTavernProxyInlineError(text) {
  const s = String(text ?? '').trim();
  if (!s) return null;
  const isErrBanner = /^\[(?:API\s*错误|API\s*Error|Error|错误)\]/i.test(s)
    || /^(?:OpenAI|Custom|Claude|Google|MakerSuite)\s+endpoint\s+failed\s+with\s+status\s+\d{3}/i.test(s);
  if (!isErrBanner) return null;
  const clean = s.replace(/^\[(?:API\s*错误|API\s*Error|Error|错误)\]\s*/i, '').trim();
  const mStatus = clean.match(/\bstatus\s+(\d{3})\b/i) || clean.match(/\bHTTP\s+(\d{3})\b/i) || clean.match(/^(\d{3})\s*[:：]/);
  const status = mStatus ? Number(mStatus[1]) : undefined;
  return { status, message: clean.slice(0, 360) };
}

function detectPolicyHint(msg) {
  return /violat|prohibit|policy|sensitive words|unsupported content|content filter/i.test(String(msg || ''))
    ? '\n（疑似被接口/模型内容政策拦截，可尝试换用其他模型或调整提示词）'
    : '';
}

function parseHttpErrorBody(status, bodyText) {
  let detail = String(bodyText || '').slice(0, 320);
  try {
    const j = JSON.parse(bodyText);
    const m = j?.error?.message ?? j?.message;
    if (m) detail = String(m).slice(0, 320);
  } catch (_) {}
  return `${status}: ${detail || '未知错误'}${detectPolicyHint(detail)}`;
}

function isDualMaxTokensConflictError(msg = '') {
  return /max_tokens\s+and\s+max_completion_tokens\s+cannot\s+be\s+set\s+at\s+the\s+same\s+time|cannot\s+set\s+both\s+max_tokens\s+and\s+max_completion_tokens/i.test(String(msg || ''));
}

export function extractAllowedMaxTokensFromError(msg = '') {
  const s = String(msg || '');
  if (!/max_tokens|max_completion_tokens/i.test(s)) return null;
  if (isDualMaxTokensConflictError(s)) return null;
  const patterns = [
    /(?:<=|less than or equal to|at most|maximum(?: allowed)?(?: is| of)?|must not exceed|exceeds(?: the)? limit(?: of)?|should be no greater than|不能超过|不超过|最大为?)\s*[:：]?\s*(\d{3,6})/i,
    /\[\s*1\s*,\s*(\d{3,6})\s*\]/,
    /between\s+1\s+and\s+(\d{3,6})/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const n = Number(m[1]);
      if (Number.isFinite(n) && n >= 256 && n <= 131072) return n;
    }
  }
  return /range|exceed|limit|too large|invalid|greater|最大|超限/i.test(s) ? 16384 : null;
}

function isFatalClientError(status, msg = '') {
  if (extractAllowedMaxTokensFromError(msg) !== null) return false;
  if (typeof status === 'number' && status >= 400 && status < 500 && status !== 408 && status !== 429) {
    return true;
  }
  return /unsupported model|model.*not found|does not exist|invalid api key|incorrect api key|unauthorized|invalid_api_key|authentication/i.test(String(msg || ''));
}

function isSafetyFinishReason(fr) {
  return /content_filter|safety|prohibited|recitation|block|policy|nsfw/i.test(String(fr || ''));
}

function extractPartText(val) {
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) {
    return val
      .map((part) => (typeof part === 'string' ? part : (part?.text ?? part?.content ?? '')))
      .filter((s) => typeof s === 'string' && s.length > 0)
      .join('');
  }
  return '';
}

function extractMessageContent(choice) {
  const fromMsg = extractPartText(choice?.message?.content);
  if (fromMsg) return fromMsg;
  if (typeof choice?.text === 'string' && choice.text.length > 0) return choice.text;
  if (typeof choice?.message?.text === 'string' && choice.message.text.length > 0) return choice.message.text;
  if (typeof choice?.message?.content_text === 'string' && choice.message.content_text.length > 0) return choice.message.content_text;
  return '';
}

function extractReasoningText(obj) {
  if (!obj || typeof obj !== 'object') return '';
  return (
    extractPartText(obj.reasoning_content) ||
    extractPartText(obj.reasoning) ||
    extractPartText(obj.thinking) ||
    extractPartText(obj.thought) ||
    ''
  );
}

/** 若正文为空但思考链末尾包含完整的典籍 JSON，安全兜底抢救 */
function tryRescueJsonFromReasoning(reasoning, finishReason) {
  const text = String(reasoning || '').trim();
  if (text.length < 40 || isSafetyFinishReason(finishReason)) return '';
  const r = rescueParseJsonDetailed(text, { preferGrimoire: true, allowArray: false });
  if (!r.ok || !r.data || typeof r.data !== 'object') return '';
  const d = r.data;
  const looksLikePayload = Array.isArray(d.characters) || Array.isArray(d.discovered) || Array.isArray(d.updates) || (d.preferences && d.body);
  if (!looksLikePayload) return '';
  try {
    return JSON.stringify(d);
  } catch (_) {
    return '';
  }
}

function buildEmptyContentError({ model, reasoning, finishReason, isStream, choicesLen = 1 }) {
  const rLen = String(reasoning || '').length;
  const fr = finishReason ? String(finishReason) : 'unknown';
  let msg = '';
  if (isSafetyFinishReason(fr)) {
    msg = `响应被上游内容安全策略拦截（finish_reason=${fr}${rLen > 0 ? `，已生成思考链 ${rLen} 字` : ''}），建议切换「防外审」通道或暂关私密 NSFW 自动补全`;
  } else if (fr === 'length' && rLen > 0) {
    msg = `Max Tokens 被思考链占满（已收推理 ${rLen} 字，finish_reason=length），请调大 Max Tokens（建议 32000~65536）或换用 -low / 非思考模型`;
  } else if (rLen > 0) {
    msg = `响应中无有效正文：仅收到推理内容（${rLen} 字，finish_reason=${fr}），可能是中转站提前断流、外审静默拦截或 Max Tokens 偏小`;
  } else if (isStream) {
    msg = `流式响应正文为空（模型=${model}，finish_reason=${fr}），可能是上游静默拦截、断流或模型名异常`;
  } else {
    msg = `响应正文为空（choices=${choicesLen}，finish_reason=${fr}），请检查模型名或切换通道`;
  }
  const err = new Error(msg);
  err.finishReason = fr;
  if (rLen > 0) err.reasoning = String(reasoning);
  return err;
}

function parseNonStreamJsonPayload(json, model) {
  if (json?.error) {
    const m = typeof json.error === 'string' ? json.error : (json.error.message || JSON.stringify(json.error));
    const code = Number(json.error?.code);
    const e = new Error(`接口返回错误：${String(m).slice(0, 320)}${detectPolicyHint(m)}`);
    if (isFatalClientError(Number.isFinite(code) ? code : undefined, m)) e.fatal = true;
    throw e;
  }
  const choice = json?.choices?.[0];
  const content = extractMessageContent(choice);
  const fr = choice?.finish_reason ?? '';
  if (content) return content;
  const reasoning = extractReasoningText(choice?.message) || extractReasoningText(choice);
  const rescued = tryRescueJsonFromReasoning(reasoning, fr);
  if (rescued) {
    recordConsoleLine('warn', `[星辉典籍] 正文为空，已从思考链兜底抢救出合法 JSON（${reasoning.length} 字）`);
    return rescued;
  }
  throw buildEmptyContentError({
    model,
    reasoning,
    finishReason: fr,
    isStream: false,
    choicesLen: Array.isArray(json?.choices) ? json.choices.length : 0,
  });
}

async function callDirectFetch({ base, apiKey, model, messages, temperature, maxTokens, stream, timeoutMs, signal, _maxTokAdjusted = false }) {
  const effectiveMaxTokens = (!_maxTokAdjusted && isVolcengineArkUrl(base) && maxTokens > 32768) ? 32768 : maxTokens;
  if (signal?.aborted) {
    const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
  }
  const ctrl = new AbortController();
  let timedOutKind = ''; // '' | 'idle' | 'total'
  const idleMs = Math.max(15000, Number(timeoutMs) || 150000);
  // 非流式模式下中转站会等模型整段生成完毕才返回响应头，保底给足 150s 防 60s 误掐断（点取消按钮仍 0ms 瞬停）
  const hardTotalMs = stream ? Math.max(idleMs * 3, 420000) : Math.max(idleMs, 150000);

  let idleTimer = null;
  let totalTimer = null;
  const resetIdleTimer = () => {
    if (!stream) return;
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      timedOutKind = 'idle';
      try { ctrl.abort('idle_timeout'); } catch (_) {}
    }, idleMs);
  };
  totalTimer = setTimeout(() => {
    timedOutKind = 'total';
    try { ctrl.abort('timeout'); } catch (_) {}
  }, hardTotalMs);
  if (stream) resetIdleTimer();

  const onAbort = () => { try { ctrl.abort('user_cancel'); } catch (_) {} };
  signal?.addEventListener('abort', onAbort, { once: true });

  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  try {
    let resp;
    try {
      resp = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
          temperature,
          max_tokens: effectiveMaxTokens,
          stream: !!stream,
        }),
        signal: ctrl.signal,
      });
    } catch (err) {
      if (signal?.aborted) {
        const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
      }
      if (timedOutKind) {
        const waitedSec = Math.round((stream ? idleMs : hardTotalMs) / 1000);
        const te = new Error(`直连首包响应超时（>${waitedSec} 秒未收到响应头），可能是上游通道拥堵或非流式网关缓冲超时`);
        te.isTimeout = true;
        te.zeroByteTimeout = true;
        throw te;
      }
      throw new Error(`无法连接到接口地址（直连 · 可能不支持浏览器跨域 CORS）：${err?.message || err}`);
    }

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      const parsedMsg = parseHttpErrorBody(resp.status, txt);
      // 自动适配 max_tokens 上限（如火山方舟豆包部分模型上限 16384 / 32768）
      const allowedMax = (!_maxTokAdjusted && resp.status === 400) ? extractAllowedMaxTokensFromError(parsedMsg) : null;
      if (allowedMax && allowedMax < effectiveMaxTokens) {
        recordConsoleLine('warn', `[星辉典籍] 接口限制 max_tokens <= ${allowedMax}（当前 ${effectiveMaxTokens}），已自动降配并重试`);
        return callDirectFetch({
          base, apiKey, model, messages, temperature,
          maxTokens: allowedMax, stream, timeoutMs, signal, _maxTokAdjusted: true,
        });
      }
      const e = new Error(`接口返回错误 (${parsedMsg})${detectArk404Hint(base, model, resp.status, parsedMsg)}`);
      e.status = resp.status;
      if (isFatalClientError(resp.status, parsedMsg)) e.fatal = true;
      throw e;
    }

    const ct = String(resp.headers?.get?.('content-type') || '').toLowerCase();
    // 兼容部分中转站：即使请求了 stream: true，仍返回 HTTP 200 的普通 application/json 响应或错误体
    if (stream && ct.includes('application/json') && !ct.includes('text/event-stream')) {
      const json = await resp.json();
      return parseNonStreamJsonPayload(json, model);
    }

    if (stream) {
      if (!resp.body) throw new Error('接口不支持流式响应（body 为空），请关闭「流式输出」后重试');
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let rawCapture = '';
      let sawDataLine = false;
      let content = '';
      let reasoning = '';
      let finishReason = '';
      let streamError = null;

      const flushBlock = (blk) => {
        const lines = blk.split(/\r?\n/).filter((l) => l.startsWith('data:'));
        if (!lines.length) return;
        sawDataLine = true;
        const dataLine = lines.map((l) => l.slice(5).replace(/^ /, '')).join('\n').trim();
        if (!dataLine || dataLine === '[DONE]') return;
        try {
          const j = JSON.parse(dataLine);
          if (j?.error) {
            const em = typeof j.error === 'string' ? j.error : (j.error.message || JSON.stringify(j.error));
            const code = Number(j.error?.code);
            streamError = new Error(`流式返回错误：${String(em).slice(0, 320)}${detectPolicyHint(em)}`);
            if (isFatalClientError(Number.isFinite(code) ? code : undefined, em)) streamError.fatal = true;
            return;
          }
          const ch0 = j?.choices?.[0];
          if (!ch0) return;
          if (ch0.finish_reason) finishReason = String(ch0.finish_reason);
          const delta = ch0.delta || {};
          const dc = extractPartText(delta.content) || (typeof delta.text === 'string' ? delta.text : '');
          if (dc) content += dc;
          else if (!content && ch0.message) {
            const mc = extractMessageContent(ch0);
            if (mc) content += mc;
          }
          const dr = extractReasoningText(delta) || (!reasoning && ch0.message ? extractReasoningText(ch0.message) : '');
          if (dr) reasoning += dr;
        } catch (_) {}
      };

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          resetIdleTimer();
          const chunk = decoder.decode(value, { stream: true });
          if (rawCapture.length < 24000) rawCapture += chunk;
          buf += chunk;
          let sep = buf.search(/\r?\n\r?\n/);
          while (sep >= 0) {
            flushBlock(buf.slice(0, sep));
            if (streamError) break;
            buf = buf.slice(sep).replace(/^\r?\n\r?\n/, '');
            sep = buf.search(/\r?\n\r?\n/);
          }
          if (streamError) {
            try { await reader.cancel(); } catch (_) {}
            break;
          }
        }
        if (!streamError) {
          const tail = decoder.decode();
          if (tail && rawCapture.length < 24000) rawCapture += tail;
          buf += tail;
          if (buf.trim()) flushBlock(buf);
        }
      } catch (err) {
        if (signal?.aborted) {
          const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
        }
        if (timedOutKind === 'idle') {
          const e = new Error(`流式空闲超时（连续 >${Math.round(idleMs / 1000)} 秒未收到新数据；已收思考链 ${reasoning.length} 字 / 正文 ${content.length} 字）`);
          e.isTimeout = true;
          if (reasoning.length === 0 && content.length === 0) e.zeroByteTimeout = true;
          if (reasoning.length > 0) e.reasoning = reasoning;
          throw e;
        }
        if (timedOutKind === 'total') {
          const e = new Error(`流式总时长超时（>${Math.round(hardTotalMs / 1000)} 秒；已收思考链 ${reasoning.length} 字 / 正文 ${content.length} 字）`);
          e.isTimeout = true;
          if (reasoning.length > 0) e.reasoning = reasoning;
          throw e;
        }
        if (reasoning.length > 0 && err && typeof err === 'object') err.reasoning = reasoning;
        throw err;
      }

      if (streamError) {
        if (reasoning.length > 0) streamError.reasoning = reasoning;
        throw streamError;
      }

      // 兜底：部分中转站 Content-Type 写 text/plain 却返回整段普通 JSON
      if (!content && !sawDataLine && rawCapture.trim().startsWith('{')) {
        try {
          const fallbackJson = JSON.parse(rawCapture.trim());
          return parseNonStreamJsonPayload(fallbackJson, model);
        } catch (_) {}
      }

      if (!content) {
        const rescued = tryRescueJsonFromReasoning(reasoning, finishReason);
        if (rescued) {
          recordConsoleLine('warn', `[星辉典籍] 流式正文为空，已从思考链兜底抢救出合法 JSON（${reasoning.length} 字）`);
          return rescued;
        }
        throw buildEmptyContentError({ model, reasoning, finishReason, isStream: true });
      }
      return content;
    }

    const json = await resp.json();
    return parseNonStreamJsonPayload(json, model);
  } finally {
    if (idleTimer) clearTimeout(idleTimer);
    if (totalTimer) clearTimeout(totalTimer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function callViaTavernProxy({ base, apiKey, model, messages, temperature, maxTokens, stream, timeoutMs, signal, _maxTokAdjusted = false, _omitMaxTok = false }) {
  const shouldOmitMaxTok = _omitMaxTok || _proxyOmitMaxTokensHosts.has(base);
  const effectiveMaxTokens = (!_maxTokAdjusted && isVolcengineArkUrl(base) && maxTokens > 32768) ? 32768 : maxTokens;
  const th = getTavernHelper();
  if (!th || typeof th.generateRaw !== 'function') {
    throw new Error('当前环境未检测到酒馆助手 generateRaw 转发接口，无法走酒馆转发');
  }
  if (signal?.aborted) {
    const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
  }
  const genId = `cg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ordered = messages.map((m) => ({ role: m.role, content: m.content }));
  let userInput = '';
  const tail = ordered[ordered.length - 1];
  if (tail && tail.role === 'user') {
    userInput = tail.content;
    ordered.pop();
    ordered.push('user_input');
  }
  const stop = () => { try { th.stopGenerationById?.(genId); } catch (_) {} };
  let onAbortReject = null;
  const abortPromise = new Promise((_, reject) => {
    if (!signal) return;
    onAbortReject = () => {
      stop();
      const e = new Error('用户已中断本次同步'); e.isUserCancel = true; reject(e);
    };
    signal.addEventListener('abort', onAbortReject, { once: true });
  });
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      stop();
      reject(new Error(`酒馆转发超时（>${Math.round(timeoutMs / 1000)} 秒），已自动释放请求`));
    }, timeoutMs);
  });

  try {
    const out = await Promise.race([
      th.generateRaw({
        generation_id: genId,
        user_input: userInput,
        should_silence: true,
        should_stream: !!stream,
        max_chat_history: 0,
        custom_api: shouldOmitMaxTok
          ? { apiurl: base, key: apiKey, model, source: 'openai', temperature }
          : { apiurl: base, key: apiKey, model, source: 'openai', temperature, max_tokens: effectiveMaxTokens },
        ordered_prompts: ordered,
      }),
      abortPromise,
      timeoutPromise,
    ]);
    const text = typeof out === 'string' ? out : (out?.content || '');
    if (!text) {
      throw new Error(`酒馆转发返回正文为空（模型=${model}），思考模型可能耗尽了 Max Tokens，请调大后重试`);
    }
    const inlineErr = parseTavernProxyInlineError(text);
    if (inlineErr) {
      const pe = new Error(`酒馆转发接口返回错误${inlineErr.status ? ` (${inlineErr.status})` : ''}：${inlineErr.message}${detectPolicyHint(inlineErr.message)}${detectArk404Hint(base, model, inlineErr.status, inlineErr.message)}`);
      if (inlineErr.status) pe.status = inlineErr.status;
      if (isFatalClientError(inlineErr.status, inlineErr.message)) pe.fatal = true;
      throw pe;
    }
    return text;
  } catch (err) {
    if (err?.isUserCancel || signal?.aborted) {
      const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (!shouldOmitMaxTok && isDualMaxTokensConflictError(msg)) {
      _proxyOmitMaxTokensHosts.add(base);
      recordConsoleLine('info', '[星辉典籍] 检测到宿主酒馆转发已自带 max_completion_tokens，已自动移除重复的 max_tokens 参数并重试');
      return callViaTavernProxy({
        base, apiKey, model, messages, temperature,
        maxTokens: effectiveMaxTokens, stream, timeoutMs, signal, _maxTokAdjusted, _omitMaxTok: true,
      });
    }
    const allowedMax = (!_maxTokAdjusted && !shouldOmitMaxTok) ? extractAllowedMaxTokensFromError(msg) : null;
    if (allowedMax && allowedMax < effectiveMaxTokens) {
      recordConsoleLine('warn', `[星辉典籍] 酒馆转发接口限制 max_tokens <= ${allowedMax}（当前 ${effectiveMaxTokens}），已自动降配并重试`);
      return callViaTavernProxy({
        base, apiKey, model, messages, temperature,
        maxTokens: allowedMax, stream, timeoutMs, signal, _maxTokAdjusted: true,
      });
    }
    if (/酒馆转发|超时|正文为空/.test(msg)) throw err;
    const wrapped = new Error(`通过酒馆转发请求失败：${msg}${detectPolicyHint(msg)}${detectArk404Hint(base, model, err?.status, msg)}`);
    if (err?.status) wrapped.status = err.status;
    if (err?.fatal || isFatalClientError(err?.status, msg)) wrapped.fatal = true;
    throw wrapped;
  } finally {
    if (timer) clearTimeout(timer);
    if (signal && onAbortReject) signal.removeEventListener('abort', onAbortReject);
  }
}

/** 统一请求：直连优先 → CORS/网络异常自动降级酒馆转发 */
export async function requestChatCompletion(subApi, messages, opts = {}) {
  const model = String(subApi?.model || '').trim();
  const base = normalizeBaseUrl(subApi?.baseUrl, model);
  const apiKey = sanitizeApiKey(subApi?.apiKey);
  if (!base) throw new Error('请先在设置中心填写副 API Base URL');
  if (!model) throw new Error('请先在设置中心填写或选择模型名称');

  const preferDirect = subApi?.direct !== false;
  const stream = opts.stream !== undefined ? !!opts.stream : !!subApi?.stream;
  const rawTemp = opts.temperature !== undefined && opts.temperature !== null ? Number(opts.temperature) : Number(subApi?.temperature ?? 0.25);
  const temperature = Number.isFinite(rawTemp) ? Math.max(0, Math.min(2, rawTemp)) : 0.25;
  const rawMax = opts.maxTokens !== undefined && opts.maxTokens !== null ? Number(opts.maxTokens) : Number(subApi?.maxTokens ?? 16000);
  const maxTokens = Number.isFinite(rawMax) ? Math.max(16, Math.min(131072, Math.round(rawMax))) : 16000;
  const timeoutMs = opts.timeoutMs ?? (Math.max(15, Math.min(420, Math.round(Number(subApi?.timeoutSec) || 120))) * 1000);
  const signal = opts.signal || null;

  if (preferDirect && !_directDegraded) {
    try {
      const text = await callDirectFetch({ base, apiKey, model, messages, temperature, maxTokens, stream, timeoutMs, signal });
      return { text, transport: '直连' };
    } catch (err) {
      if (err?.isUserCancel || signal?.aborted || !isNetworkOrCorsError(err)) throw err;
      const th = getTavernHelper();
      if (!th || typeof th.generateRaw !== 'function') throw err;
      _directDegraded = true;
      recordConsoleLine('warn', `[星辉典籍] 直连不通，已自动降级为酒馆转发：${err.message}`);
      opts.onDegrade?.(err);
    }
  }

  const text = await callViaTavernProxy({
    base,
    apiKey,
    model,
    messages,
    temperature,
    maxTokens,
    stream,
    timeoutMs: Math.max(timeoutMs, 180000),
    signal,
  });
  return { text, transport: '酒馆转发' };
}

/** 拉取模型列表（支持自动补 `/v1`、`#` 跳过、酒馆转发兜底） */
export async function fetchSubApiModelsWithFallback(subApi, { onDegrade } = {}) {
  const base = normalizeBaseUrl(subApi?.baseUrl, subApi?.model);
  if (!base) throw new Error('请先填写 Base URL');
  const apiKey = sanitizeApiKey(subApi?.apiKey);
  const preferDirect = subApi?.direct !== false;
  const timeoutMs = Math.max(15, Math.min(60, Math.round(Number(subApi?.timeoutSec) || 30))) * 1000;

  if (preferDirect && !_directDegraded) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => { try { ctrl.abort('timeout'); } catch (_) {} }, timeoutMs);
    try {
      const headers = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const resp = await fetch(`${base}/models`, { headers, signal: ctrl.signal });
      if (!resp.ok) {
        if (isVolcengineArkUrl(base) && (resp.status === 404 || resp.status === 405)) {
          recordConsoleLine('info', '[星辉典籍] 火山方舟 Agent Plan 不支持 /models 接口，已回填内置常用模型列表（可手填任意 Model ID）');
          return [...ARK_AGENT_PLAN_MODELS];
        }
        throw new Error(`拉取模型失败 (${resp.status})`);
      }
      const json = await resp.json();
      const rawList = Array.isArray(json?.data) ? json.data : (Array.isArray(json) ? json : []);
      return rawList.map((x) => (typeof x === 'string' ? x : x?.id)).filter(Boolean).sort();
    } catch (err) {
      if (!isNetworkOrCorsError(err)) throw err;
      const th = getTavernHelper();
      if (!th || typeof th.getModelList !== 'function') {
        throw new Error(`拉取模型网络/跨域失败：请检查地址或 CORS（${err?.message || err}）`);
      }
      _directDegraded = true;
      onDegrade?.(err);
    } finally {
      clearTimeout(timer);
    }
  }

  const th = getTavernHelper();
  if (th && typeof th.getModelList === 'function') {
    try {
      const list = await th.getModelList({ apiurl: base, key: apiKey, source: 'openai' });
      const cleaned = (Array.isArray(list) ? list : []).map((x) => (typeof x === 'string' ? x : (x?.id || x?.name))).filter(Boolean).sort();
      if (cleaned.length) return cleaned;
    } catch (err) {
      if (!isVolcengineArkUrl(base)) throw err;
    }
    if (isVolcengineArkUrl(base)) {
      recordConsoleLine('info', '[星辉典籍] 火山方舟端点不支持拉取模型列表，已回填常用 Model ID（可手填控制台模型名或 ep- 接入点）');
      return [...ARK_AGENT_PLAN_MODELS];
    }
    return [];
  }
  if (isVolcengineArkUrl(base)) {
    return [...ARK_AGENT_PLAN_MODELS];
  }
  throw new Error('当前环境无法通过酒馆转发拉取模型，请开启「直连接口」或手动输入模型名');
}

/** 接受闸：原样重发同一份提示词（绝不回喂坏输出），每次尝试完整留档 */
export async function requestAndValidateJson({
  subApi,
  messages,
  maxTokens,
  temperature,
  maxRetries = 2,
  prefill = false,
  validate,
  signal = null,
  onProgress,
  onDegrade,
  onAttemptUpdate,
}) {
  const maxAttempts = Math.max(1, Math.min(6, Math.round(Number(maxRetries) || 0) + 1));
  const attempts = [];
  const startedAt = Date.now();
  let lastErr = null;
  let transport = '';

  const sleep = (ms) => new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const e = new Error('用户已中断本次同步'); e.isUserCancel = true; reject(e); return;
    }
    const onAb = () => {
      clearTimeout(t);
      const e = new Error('用户已中断本次同步'); e.isUserCancel = true; reject(e);
    };
    const t = setTimeout(() => {
      signal?.removeEventListener('abort', onAb);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAb, { once: true });
  });

  let forceStreamFallback = false;
  let zeroByteStreamTimeouts = 0;
  let curMaxTokens = maxTokens;
  let bestSalvaged = null;

  for (let i = 1; i <= maxAttempts; i++) {
    if (signal?.aborted) {
      const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
    }
    const reqMsgs = messages.map((m) => ({ role: m.role, content: m.content }));
    const usePrefill = !!prefill && reqMsgs.length > 0 && reqMsgs[reqMsgs.length - 1].role === 'user';
    if (usePrefill) reqMsgs.push({ role: 'assistant', content: '{\n' });
    const useStreamThisAttempt = forceStreamFallback ? true : undefined;

    let raw = '';
    try {
      onProgress?.(i === 1 ? '正在请求副 API…' : `正在${forceStreamFallback ? '切换流式' : '原样'}重试（${i}/${maxAttempts}）…`);
      const res = await requestChatCompletion(subApi, reqMsgs, { maxTokens: curMaxTokens, temperature, stream: useStreamThisAttempt, signal, onDegrade });
      raw = res.text;
      transport = res.transport;
      if (usePrefill && !String(raw).trim().startsWith('{')) raw = '{\n' + raw;
    } catch (err) {
      if (err?.isUserCancel || signal?.aborted) throw err;
      lastErr = err instanceof Error ? err : new Error(String(err));
      const reasoningDump = (err && typeof err.reasoning === 'string' && err.reasoning.length > 0)
        ? `[仅收到思考链 ${err.reasoning.length} 字，无正文 content · finish_reason=${err.finishReason || 'unknown'}]\n${err.reasoning}`
        : null;
      const wasUsingStream = forceStreamFallback || !!subApi?.stream;
      if (err?.isTimeout && !wasUsingStream) {
        forceStreamFallback = true;
        recordConsoleLine('info', '[星辉典籍] 非流式请求响应超时，下一次重试将自动启用 SSE 流式保活以破除网关缓冲超时');
      } else if (err?.zeroByteTimeout && wasUsingStream) {
        zeroByteStreamTimeouts += 1;
      }
      const isDeadUpstream = zeroByteStreamTimeouts >= 1 && i >= 2;
      const isFatal = !!err?.fatal || isFatalClientError(err?.status, lastErr.message) || isDeadUpstream;
      attempts.push({
        attempt: i,
        raw: reasoningDump,
        error: `接口调用失败${isFatal ? (isDeadUpstream ? '（上游持续无响应，已停止重复等待）' : '（不可恢复，已跳过重试）') : ''}：${lastErr.message}`,
      });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      recordConsoleLine('warn', `[星辉典籍] 第 ${i}/${maxAttempts} 次接口失败${isFatal ? '（停止重试）' : ''}：${lastErr.message}`);
      if (isFatal) break;
      if (i < maxAttempts) await sleep(1500 * i);
      continue;
    }

    const parsed = rescueParseJsonDetailed(raw, { preferGrimoire: true, allowArray: false });
    if (!parsed.ok) {
      lastErr = new Error(parsed.error);
      attempts.push({ attempt: i, raw, error: parsed.error });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      recordConsoleLine('warn', `[星辉典籍] 第 ${i}/${maxAttempts} 次 JSON 解析未过：${parsed.error}`);
      if (!parsed.truncated) break;
      if (i < maxAttempts) {
        curMaxTokens = Math.min(65536, Math.max(Number(curMaxTokens) || 16000, 24576));
        await sleep(600);
      }
      continue;
    }

    try {
      const value = validate ? validate(parsed.data) : parsed.data;
      if (parsed.salvagedFromTruncation) {
        const prevCount = Array.isArray(bestSalvaged?.data?.characters) ? bestSalvaged.data.characters.length : 0;
        const nextCount = Array.isArray(value?.characters) ? value.characters.length : 0;
        if (!bestSalvaged || nextCount > prevCount || (nextCount === prevCount && raw.length > bestSalvaged.raw.length)) {
          bestSalvaged = { data: value, raw, attempt: i };
        }
        if (i < maxAttempts) {
          attempts.push({ attempt: i, raw, error: `输出半途截断（已抢救暂存 ${nextCount} 位角色），正在调大额度重试完整输出` });
          onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
          recordConsoleLine('warn', `[星辉典籍] 第 ${i}/${maxAttempts} 次输出被截断（已暂存抢救 ${nextCount} 人），正在调大 Max Tokens 重试…`);
          curMaxTokens = Math.min(65536, Math.max((Number(curMaxTokens) || 16000) * 2, 24576));
          await sleep(600);
          continue;
        }
        attempts.push({ attempt: i, raw, error: null });
        onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
        return {
          data: bestSalvaged.data,
          raw: bestSalvaged.raw,
          attempts,
          transport,
          durationMs: Date.now() - startedAt,
          recovered: i > 1,
          salvagedFromTruncation: true,
        };
      }
      attempts.push({ attempt: i, raw, error: null });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      return {
        data: value,
        raw,
        attempts,
        transport,
        durationMs: Date.now() - startedAt,
        recovered: i > 1,
        salvagedFromTruncation: false,
      };
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      attempts.push({ attempt: i, raw, error: `结构校验失败：${lastErr.message}` });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      recordConsoleLine('warn', `[星辉典籍] 第 ${i}/${maxAttempts} 次校验未过：${lastErr.message}`);
      if (i < maxAttempts) await sleep(600);
    }
  }

  if (bestSalvaged) {
    recordConsoleLine('info', `[星辉典籍] 重试仍未获完整包，已采用截断抢救结果落盘`);
    return {
      data: bestSalvaged.data,
      raw: bestSalvaged.raw,
      attempts,
      transport,
      durationMs: Date.now() - startedAt,
      recovered: true,
      salvagedFromTruncation: true,
    };
  }

  const finalErr = lastErr || new Error('副 API 解析校验失败');
  finalErr.attempts = attempts;
  finalErr.transport = transport;
  finalErr.durationMs = Date.now() - startedAt;
  throw finalErr;
}

/** 真实对话探针测试（发送极短 JSON 探测，验证密钥、模型、CORS 与输出） */
export async function probeSubApiConnection(subApi, { onDegrade } = {}) {
  const t0 = Date.now();
  const lines = [];
  const model = String(subApi?.model || '').trim();
  const base = normalizeBaseUrl(subApi?.baseUrl, model);
  if (!base) return { ok: false, summary: '请先填写 Base URL', durationMs: 0, lines: [] };
  if (!model) return { ok: false, summary: '请先填写或选择模型名称', durationMs: 0, lines: [`规范化地址：${redactUrl(base)}`] };

  lines.push(`规范化地址：${redactUrl(base)}`);
  lines.push(`目标模型：${model} ｜ 首选方式：${subApi?.direct !== false ? '直连（不通自动转发）' : '酒馆转发'}`);
  try {
    const res = await requestChatCompletion(
      subApi,
      [
        { role: 'system', content: '你是一个连通性探针，只输出合法 JSON：{"ok":true}' },
        { role: 'user', content: 'ping' },
      ],
      { maxTokens: 1024, temperature: 0, stream: false, timeoutMs: 45000, onDegrade }
    );
    const ms = Date.now() - t0;
    const parsed = rescueParseJsonDetailed(res.text, { preferGrimoire: false });
    lines.push(`实际通路：${res.transport} ｜ 耗时：${(ms / 1000).toFixed(1)}s`);
    lines.push(`返回摘要：${res.text.replace(/\s+/g, ' ').slice(0, 140)}`);
    return {
      ok: true,
      summary: parsed.ok
        ? `✓ 连接可用（${res.transport} · ${(ms / 1000).toFixed(1)}s · JSON 正常）`
        : `✓ 接口已连通（${res.transport} · ${(ms / 1000).toFixed(1)}s · 返回非标准 JSON）`,
      durationMs: ms,
      lines,
    };
  } catch (err) {
    const ms = Date.now() - t0;
    const msg = err instanceof Error ? err.message : String(err);
    lines.push(`耗时：${(ms / 1000).toFixed(1)}s`);
    lines.push(`失败原因：${msg}`);
    return { ok: false, summary: `✕ 测试失败：${msg.slice(0, 100)}`, durationMs: ms, lines };
  }
}

// =========================================================================
// 完整取证诊断日志（新一轮彻底隔离，不与上一轮合并，消除假红灯）
// =========================================================================

export function startNewDebugLog(chatId, init = {}) {
  _latestDebugLog = {
    version: CG_VERSION,
    time: Date.now(),
    chatId: String(chatId || 'default'),
    mode: '',
    model: '',
    transport: '',
    floor: -1,
    durationMs: 0,
    status: '进行中',
    summary: '',
    added: 0,
    updated: 0,
    guardDetails: [],
    notes: [],
    request: '',
    response: '',
    error: '',
    attempts: [],
    ...init,
  };
  persistDebugLog(_latestDebugLog);
  return _latestDebugLog;
}

export function patchDebugLog(patch = {}) {
  if (!_latestDebugLog) return startNewDebugLog('default', patch);
  _latestDebugLog = { ..._latestDebugLog, ...patch };
  persistDebugLog(_latestDebugLog);
  return _latestDebugLog;
}

export function getLatestDebugLog(chatId) {
  const cid = chatId ? String(chatId) : '';
  if (_latestDebugLog && (!cid || _latestDebugLog.chatId === cid)) return _latestDebugLog;
  const ls = getHostStorage();
  if (!ls || !cid) return _latestDebugLog;
  try {
    const raw = ls.getItem(`${DEBUG_LOG_PREFIX}${cid}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        _latestDebugLog = parsed;
        return _latestDebugLog;
      }
    }
  } catch (_) {}
  return null;
}

export function clearDebugLog(chatId) {
  _latestDebugLog = null;
  const ls = getHostStorage();
  if (ls && chatId) {
    try { ls.removeItem(`${DEBUG_LOG_PREFIX}${chatId}`); } catch (_) {}
  }
}

function persistDebugLog(log) {
  const ls = getHostStorage();
  if (!ls || !log?.chatId) return;
  const key = `${DEBUG_LOG_PREFIX}${log.chatId}`;
  try {
    ls.setItem(key, JSON.stringify(log));
  } catch (_) {
    try {
      ls.setItem(key, JSON.stringify({
        ...log,
        request: String(log.request || '').slice(0, 12000),
        attempts: (log.attempts || []).slice(-2),
      }));
    } catch (__) {
      return;
    }
  }
  try {
    const prev = JSON.parse(ls.getItem(DEBUG_LOG_INDEX) || '[]');
    const idx = (Array.isArray(prev) ? prev : []).filter((x) => x !== log.chatId);
    idx.push(log.chatId);
    while (idx.length > MAX_CHAT_LOGS) {
      const oldest = idx.shift();
      if (oldest) ls.removeItem(`${DEBUG_LOG_PREFIX}${oldest}`);
    }
    ls.setItem(DEBUG_LOG_INDEX, JSON.stringify(idx));
  } catch (_) {}
}

export function formatSyncRecord(log) {
  if (!log) return '暂无同步记录';
  const ts = new Date(log.time || Date.now()).toLocaleString('zh-CN', { hour12: false });
  return [
    `[星辉典籍 v${log.version || CG_VERSION} 同步记录]`,
    `时间：${ts} ｜ 模式：${log.mode || '—'} ｜ 状态：${log.status || '—'}`,
    `模型：${log.model || '—'} ｜ 通路：${log.transport || '—'} ｜ 耗时：${((log.durationMs || 0) / 1000).toFixed(1)}s ｜ 楼层：#${log.floor ?? -1}`,
    `变动：新增 ${log.added || 0} / 更新 ${log.updated || 0}`,
    log.summary ? `摘要：${log.summary}` : '',
    log.notes?.length ? `备注：\n${log.notes.map((n) => `· ${n}`).join('\n')}` : '',
    log.guardDetails?.length ? `情感硬校验明细（${log.guardDetails.length} 条）：\n${log.guardDetails.map((g) => `· ${g}`).join('\n')}` : '',
    log.request ? `\n=== 发送内容 ===\n${log.request}` : '',
    log.response ? `\n=== 模型输出 ===\n${log.response}` : '',
  ].filter(Boolean).join('\n');
}

export function formatErrorReport(log, baseUrl = '') {
  if (!log) return '暂无同步记录可生成报错报告';
  const ts = new Date(log.time || Date.now()).toLocaleString('zh-CN', { hour12: false });
  const recentConsole = _consoleLines.slice(-20).map((l) => `[${new Date(l.time).toLocaleTimeString('zh-CN', { hour12: false })} ${l.level.toUpperCase()}] ${l.text}`).join('\n');
  return [
    `[星辉典籍 v${log.version || CG_VERSION} 脱敏诊断报告]`,
    `时间：${ts}`,
    `模式：${log.mode || '—'} ｜ 状态：${log.status || '—'} ｜ 锚点楼层：#${log.floor ?? -1}`,
    `模型：${log.model || '(未选)'} ｜ 通路：${log.transport || '—'} ｜ 耗时：${((log.durationMs || 0) / 1000).toFixed(1)}s`,
    (() => {
      const modeStr = String(log.mode || '');
      const tpStr = String(log.transport || '');
      if (tpStr === '酒馆主API' || modeStr.includes('主API')) {
        return '接口：酒馆当前主 API 连接（非副 API · 回复上限受酒馆主预设「最大回复长度」影响）';
      }
      if (modeStr.startsWith('MVU') || tpStr.includes('宿主变量')) {
        return '接口：本地宿主变量 / 协议块解析（无外部 API 请求）';
      }
      const rawRed = redactUrl(baseUrl);
      const normRed = redactUrl(normalizeBaseUrl(baseUrl, log.model || ''));
      if (!rawRed) return '接口：(未填)';
      return (normRed && normRed !== rawRed.replace(/\/+$/, '')) ? `接口：${rawRed}（实际请求根：${normRed}）` : `接口：${rawRed}`;
    })(),
    `变动：新增 ${log.added || 0} / 更新 ${log.updated || 0}`,
    log.notes?.length ? `备注：\n${log.notes.map((n) => `- ${n}`).join('\n')}` : '',
    log.guardDetails?.length ? `情感硬校验明细：\n${log.guardDetails.map((g) => `- ${g}`).join('\n')}` : '',
    log.error ? `报错：\n${log.error}` : '报错：（无）',
    log.attempts?.length
      ? `每次尝试完整原文（共 ${log.attempts.length} 次）：\n` +
        log.attempts.map((a) => `--- 第 ${a.attempt} 次（${a.error ? '失败：' + a.error : '通过'}） ---\n${a.raw ?? '（本次未拿到响应正文）'}`).join('\n\n')
      : (log.response ? `模型输出原文：\n${log.response}` : ''),
    recentConsole ? `最近控制台日志：\n${recentConsole}` : '',
  ].filter(Boolean).join('\n\n');
}
