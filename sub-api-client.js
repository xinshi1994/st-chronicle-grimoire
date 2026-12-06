// sub-api-client.js — 星辉典籍 v2.0.0 副 API 双通路客户端、接受闸重试与完整取证日志

import { CG_VERSION, getHostStorage, getTavernHelper } from './host.js';
import { rescueParseJsonDetailed } from './json-rescue.js';

const DEBUG_LOG_PREFIX = 'cg_debug_log_v1:';
const DEBUG_LOG_INDEX = 'cg_debug_log_v1:__index__';
const MAX_CHAT_LOGS = 8;
const MAX_CONSOLE_LINES = 150;

let _directDegraded = false;
let _latestDebugLog = null;
const _consoleLines = [];

export function isDirectDegraded() { return _directDegraded; }
export function resetDirectDegraded() { _directDegraded = false; }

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

/** 规范化 Base URL：自动补 `/v1`，末尾带 `#` 时跳过补全 */
export function normalizeBaseUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (s.endsWith('#')) return s.slice(0, -1).trim().replace(/\/+$/, '');
  const trimmed = s.replace(/\/chat\/completions\/?$/i, '').replace(/\/+$/, '');
  if (!trimmed) return '';
  return /\/v\d+(?:[a-z]+\d*)?(?:\/|$)/i.test(trimmed) ? trimmed : `${trimmed}/v1`;
}

export function redactUrl(url) {
  return String(url || '').trim().replace(/([?&](?:key|token|api_key|apiKey|apikey)=)[^&]*/gi, '$1***');
}

function isNetworkOrCorsError(err) {
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /Failed to fetch|NetworkError|Load failed|CORS|跨域|ERR_NETWORK|无法连接/i.test(text);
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

function extractMessageContent(choice) {
  const content = choice?.message?.content;
  if (typeof content === 'string' && content.length > 0) return content;
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => (typeof part === 'string' ? part : part?.text ?? part?.content ?? ''))
      .filter(Boolean)
      .join('');
    if (joined) return joined;
  }
  if (typeof choice?.text === 'string' && choice.text.length > 0) return choice.text;
  if (typeof choice?.message?.text === 'string' && choice.message.text.length > 0) return choice.message.text;
  if (typeof choice?.message?.content_text === 'string' && choice.message.content_text.length > 0) return choice.message.content_text;
  return '';
}

async function callDirectFetch({ base, apiKey, model, messages, temperature, maxTokens, stream, timeoutMs, signal }) {
  if (signal?.aborted) {
    const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
  }
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    try { ctrl.abort('timeout'); } catch (_) {}
  }, timeoutMs);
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
          max_tokens: maxTokens,
          stream: !!stream,
        }),
        signal: ctrl.signal,
      });
    } catch (err) {
      if (signal?.aborted) {
        const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
      }
      if (timedOut) {
        throw new Error(`直连请求超时（>${Math.round(timeoutMs / 1000)} 秒），可调大超时秒数或开启流式输出`);
      }
      throw new Error(`无法连接到接口地址（直连 · 可能不支持浏览器跨域 CORS）：${err?.message || err}`);
    }

    if (!resp.ok) {
      const txt = await resp.text().catch(() => '');
      throw new Error(`接口返回错误 (${parseHttpErrorBody(resp.status, txt)})`);
    }

    if (stream) {
      if (!resp.body) throw new Error('接口不支持流式响应（body 为空），请关闭「流式输出」后重试');
      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';
      let content = '';
      let reasoning = '';
      const flushBlock = (blk) => {
        const dataLine = blk
          .split(/\r?\n/)
          .filter((l) => l.startsWith('data:'))
          .map((l) => l.slice(5).replace(/^ /, ''))
          .join('\n')
          .trim();
        if (!dataLine || dataLine === '[DONE]') return;
        try {
          const j = JSON.parse(dataLine);
          const delta = j?.choices?.[0]?.delta || {};
          if (typeof delta.content === 'string') content += delta.content;
          if (typeof delta.reasoning_content === 'string') reasoning += delta.reasoning_content;
        } catch (_) {}
      };
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          let sep = buf.search(/\r?\n\r?\n/);
          while (sep >= 0) {
            flushBlock(buf.slice(0, sep));
            buf = buf.slice(sep).replace(/^\r?\n\r?\n/, '');
            sep = buf.search(/\r?\n\r?\n/);
          }
        }
        buf += decoder.decode();
        if (buf.trim()) flushBlock(buf);
      } catch (err) {
        if (signal?.aborted) {
          const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
        }
        if (timedOut) throw new Error(`流式读取超时（>${Math.round(timeoutMs / 1000)} 秒）`);
        throw err;
      }
      if (!content) {
        throw new Error(
          reasoning.length > 0
            ? `响应中没有有效正文：模型只返回了推理内容（${reasoning.length} 字），通常是「Max Tokens」被思考链占满，请调大 Max Tokens（建议 16000~60000）`
            : `流式响应正文为空（模型=${model}），请检查模型名或参数`
        );
      }
      return content;
    }

    const json = await resp.json();
    if (json?.error) {
      const m = typeof json.error === 'string' ? json.error : (json.error.message || JSON.stringify(json.error));
      throw new Error(`接口返回错误：${String(m).slice(0, 320)}${detectPolicyHint(m)}`);
    }
    const choice = json?.choices?.[0];
    const content = extractMessageContent(choice);
    if (!content) {
      const rLen = String(choice?.message?.reasoning_content || '').length;
      const fr = choice?.finish_reason ?? 'unknown';
      if (rLen > 0) {
        throw new Error(`响应中没有有效正文：模型只返回了推理内容（${rLen} 字，finish_reason=${fr}），请调大 Max Tokens（建议 16000~60000）`);
      }
      throw new Error(`响应正文为空（choices=${Array.isArray(json?.choices) ? json.choices.length : 0}, finish_reason=${fr}），请检查模型名`);
    }
    return content;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

async function callViaTavernProxy({ base, apiKey, model, messages, temperature, maxTokens, stream, timeoutMs, signal }) {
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
        custom_api: { apiurl: base, key: apiKey, model, source: 'openai', temperature, max_tokens: maxTokens },
        ordered_prompts: ordered,
      }),
      abortPromise,
      timeoutPromise,
    ]);
    const text = typeof out === 'string' ? out : (out?.content || '');
    if (!text) {
      throw new Error(`酒馆转发返回正文为空（模型=${model}），思考模型可能耗尽了 Max Tokens，请调大后重试`);
    }
    return text;
  } catch (err) {
    if (err?.isUserCancel || signal?.aborted) {
      const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
    }
    const msg = err instanceof Error ? err.message : String(err);
    if (/酒馆转发|超时|正文为空/.test(msg)) throw err;
    throw new Error(`通过酒馆转发请求失败：${msg}${detectPolicyHint(msg)}`);
  } finally {
    if (timer) clearTimeout(timer);
    if (signal && onAbortReject) signal.removeEventListener('abort', onAbortReject);
  }
}

/** 统一请求：直连优先 → CORS/网络异常自动降级酒馆转发 */
export async function requestChatCompletion(subApi, messages, opts = {}) {
  const base = normalizeBaseUrl(subApi?.baseUrl);
  const apiKey = String(subApi?.apiKey || '').trim();
  const model = String(subApi?.model || '').trim();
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
  const base = normalizeBaseUrl(subApi?.baseUrl);
  if (!base) throw new Error('请先填写 Base URL');
  const apiKey = String(subApi?.apiKey || '').trim();
  const preferDirect = subApi?.direct !== false;
  const timeoutMs = Math.max(15, Math.min(60, Math.round(Number(subApi?.timeoutSec) || 30))) * 1000;

  if (preferDirect && !_directDegraded) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => { try { ctrl.abort('timeout'); } catch (_) {} }, timeoutMs);
    try {
      const headers = {};
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
      const resp = await fetch(`${base}/models`, { headers, signal: ctrl.signal });
      if (!resp.ok) throw new Error(`拉取模型失败 (${resp.status})`);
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
    const list = await th.getModelList({ apiurl: base, key: apiKey, source: 'openai' });
    return (Array.isArray(list) ? list : []).map((x) => (typeof x === 'string' ? x : (x?.id || x?.name))).filter(Boolean).sort();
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

  for (let i = 1; i <= maxAttempts; i++) {
    if (signal?.aborted) {
      const e = new Error('用户已中断本次同步'); e.isUserCancel = true; throw e;
    }
    const reqMsgs = messages.map((m) => ({ role: m.role, content: m.content }));
    const usePrefill = !!prefill && reqMsgs.length > 0 && reqMsgs[reqMsgs.length - 1].role === 'user';
    if (usePrefill) reqMsgs.push({ role: 'assistant', content: '{\n' });

    let raw = '';
    try {
      onProgress?.(i === 1 ? '正在请求副 API…' : `正在原样重试（${i}/${maxAttempts}）…`);
      const res = await requestChatCompletion(subApi, reqMsgs, { maxTokens, temperature, signal, onDegrade });
      raw = res.text;
      transport = res.transport;
      if (usePrefill && !String(raw).trim().startsWith('{')) raw = '{\n' + raw;
    } catch (err) {
      if (err?.isUserCancel || signal?.aborted) throw err;
      lastErr = err instanceof Error ? err : new Error(String(err));
      attempts.push({ attempt: i, raw: null, error: `接口调用失败：${lastErr.message}` });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      recordConsoleLine('warn', `[星辉典籍] 第 ${i}/${maxAttempts} 次接口失败：${lastErr.message}`);
      if (i < maxAttempts) await sleep(2000 * i);
      continue;
    }

    const parsed = rescueParseJsonDetailed(raw, { preferGrimoire: true, allowArray: false });
    if (!parsed.ok) {
      lastErr = new Error(parsed.error);
      attempts.push({ attempt: i, raw, error: parsed.error });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      recordConsoleLine('warn', `[星辉典籍] 第 ${i}/${maxAttempts} 次 JSON 解析未过：${parsed.error}`);
      // 仅在接口截断时重试；纯散文非 JSON 直接判致命，避免白烧额度
      if (!parsed.truncated) break;
      if (i < maxAttempts) await sleep(600);
      continue;
    }

    try {
      const value = validate ? validate(parsed.data) : parsed.data;
      attempts.push({ attempt: i, raw, error: null });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      return {
        data: value,
        raw,
        attempts,
        transport,
        durationMs: Date.now() - startedAt,
        recovered: i > 1,
      };
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
      attempts.push({ attempt: i, raw, error: `结构校验失败：${lastErr.message}` });
      onAttemptUpdate?.(attempts.map((a) => ({ ...a })));
      recordConsoleLine('warn', `[星辉典籍] 第 ${i}/${maxAttempts} 次校验未过：${lastErr.message}`);
      if (i < maxAttempts) await sleep(600);
    }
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
  const base = normalizeBaseUrl(subApi?.baseUrl);
  const model = String(subApi?.model || '').trim();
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
      { maxTokens: 128, temperature: 0, stream: false, timeoutMs: 35000, onDegrade }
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
    `接口：${redactUrl(baseUrl) || '(未填)'}`,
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
