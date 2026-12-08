// data-engine.js — v2.4.6 引擎（智能瘦身纯增量同步 + 快慢双模型分工 + 初遇必录 + 严格配偶防误判 + 全链路稳固补丁）（MVU通用字段投影 + 新角色必录修复 + 角色名册/后台行动/死亡置灰）（实名主角防冲突 + 典籍好感权威校正 + 过膝长裙部位修复 + 着装同步正文 + 私密NSFW全量补全 + 待机守卫 + 套装/Diff/归档/时间线/绿灯回忆）

import {
  CG_VERSION,
  captureOwnershipToken,
  copyTextSafe,
  getCurrentChatIdSafe,
  getEjsTemplate,
  getHostDoc,
  getHostStorage,
  getHostWin,
  getHostWindows,
  getLastAiAnchor,
  getMvuApi,
  getSTContext,
  getTavernHelper,
  verifyOwnershipToken,
} from './host.js';
import {
  applyJsonPatchSafe,
  diagnoseBraceBalance,
  extractJsonPatchOps,
  rescueParseJsonDetailed,
  safeParseJSON,
  stripDangerousKeys,
} from './json-rescue.js';
import {
  buildMediaImgAttrs,
  getCachedMediaUrl,
  getMediaStoreStats,
  hydrateMediaElements,
  inlineMediaRefsForExport,
  isMediaRef,
  migrateChatAvatarsToMediaStore,
  migrateCoverToMediaStore,
  pruneUnusedMedia,
  resolveMediaUrl,
  saveMediaFromDataUrl,
} from './media-store.js';
import {
  deflateCharsForSnapshot,
  ensureArchivePool,
  gcArchivePool,
  getArchivePoolStats,
  inflateCharsFromSnapshot,
} from './archive-pool.js';
import {
  BRIEF_ENTRY_NAME,
  buildGreenArchiveSpecs,
  buildGreenDiarySpecs,
  cleanupOrphanManagedWorldbooks,
  duplicateCurrentCharacterCard,
  getWorldbookRuntimeStatus,
  parseExcludeLines,
  shouldExcludeWorldbookEntry,
  syncGrimoireWorldbook,
} from './worldbook-bridge.js';
import {
  applyOutfitPresetToChar,
  captureOutfitPresetFromChar,
  classifyCharacterPresence,
  computeSyncDiff,
  evolveBondMilestones,
  formatDiariesToMarkdown,
  isCharacterArchived,
  isCharacterDead,
  linkIntimateMilestones,
  matchesCharSearch,
  normalizeAliasesString,
  normalizeBondMilestones,
  normalizeOffscreenState,
  normalizeOutfitPresets,
  recordOffscreenEntry,
  splitAliases,
} from './tier-c-helpers.js';
import {
  DEFAULT_MVU_PROJECTOR,
  applyGrimoireProjectionToStatRoot,
  bindMvuVariableUpdateEndedHook,
  buildMissingNpcPromptSnippet,
  getLastProjectionUndoInfo,
  getProjectionHistory,
  previewMvuProjection,
  runMvuProjection,
  undoLastMvuProjection,
} from './mvu-projector.js';
import {
  ARK_AGENT_PLAN_MODELS,
  clearConsoleLines,
  clearDebugLog,
  extractAllowedMaxTokensFromError,
  fetchSubApiModelsWithFallback,
  formatErrorReport,
  formatSyncRecord,
  getConsoleLines,
  getLatestDebugLog,
  isDirectDegraded,
  isVolcengineArkUrl,
  normalizeBaseUrl,
  parseTavernProxyInlineError,
  patchDebugLog,
  probeSubApiConnection,
  recordConsoleLine,
  redactUrl,
  requestAndValidateJson,
  requestChatCompletion,
  resetDirectDegraded,
  startNewDebugLog,
} from './sub-api-client.js';

export {
  CG_VERSION,
  captureOwnershipToken,
  ARK_AGENT_PLAN_MODELS,
  clearConsoleLines,
  clearDebugLog,
  extractAllowedMaxTokensFromError,
  copyTextSafe,
  diagnoseBraceBalance,
  formatErrorReport,
  formatSyncRecord,
  getConsoleLines,
  getCurrentChatIdSafe,
  getHostDoc,
  getHostStorage,
  getHostWin,
  getLastAiAnchor,
  getLatestDebugLog,
  getSTContext,
  isDirectDegraded,
  isVolcengineArkUrl,
  normalizeBaseUrl,
  parseTavernProxyInlineError,
  patchDebugLog,
  probeSubApiConnection,
  recordConsoleLine,
  redactUrl,
  rescueParseJsonDetailed,
  resetDirectDegraded,
  safeParseJSON,
  startNewDebugLog,
  stripDangerousKeys,
  verifyOwnershipToken,
  BRIEF_ENTRY_NAME,
  applyJsonPatchSafe,
  buildMediaImgAttrs,
  cleanupOrphanManagedWorldbooks,
  duplicateCurrentCharacterCard,
  extractJsonPatchOps,
  getArchivePoolStats,
  getCachedMediaUrl,
  getMediaStoreStats,
  getWorldbookRuntimeStatus,
  hydrateMediaElements,
  inlineMediaRefsForExport,
  isMediaRef,
  migrateChatAvatarsToMediaStore,
  migrateCoverToMediaStore,
  parseExcludeLines,
  pruneUnusedMedia,
  resolveMediaUrl,
  saveMediaFromDataUrl,
  shouldExcludeWorldbookEntry,
  applyOutfitPresetToChar,
  captureOutfitPresetFromChar,
  classifyCharacterPresence,
  computeSyncDiff,
  evolveBondMilestones,
  formatDiariesToMarkdown,
  isCharacterArchived,
  isCharacterDead,
  linkIntimateMilestones,
  matchesCharSearch,
  normalizeAliasesString,
  normalizeBondMilestones,
  normalizeOffscreenState,
  normalizeOutfitPresets,
  recordOffscreenEntry,
  splitAliases,
  DEFAULT_MVU_PROJECTOR,
  applyGrimoireProjectionToStatRoot,
  bindMvuVariableUpdateEndedHook,
  buildMissingNpcPromptSnippet,
  getLastProjectionUndoInfo,
  getProjectionHistory,
  previewMvuProjection,
  runMvuProjection,
  undoLastMvuProjection,
};

import {
  AFFINITY_LOCK_STAGES,
  DEFAULT_AFFINITY_LOCK_CONDITIONS,
  DEFAULT_DISCOVER_SYSTEM_PROMPT,
  DEFAULT_MVU_RULE_PROMPT,
  DEFAULT_SUB_API_SYSTEM_PROMPT,
  DEFAULT_WORD_LIMITS,
  EMOTION_RULE_MARKER,
  EMOTION_RULE_TEMPLATES,
  GRIMOIRE_INJECT_MARKER,
  TOKEN_INJECT_PRESETS,
  applyWordLimitsToMvuPrompt,
  buildAutoClothingPrompt,
  buildAutoPrivateProfilePrompt,
  buildOffscreenActivitiesPrompt,
  buildCompactGrimoireRulePrompt,
  buildDiaryCommentsPrompt,
  buildDiaryPrompt,
  buildEmotionWorldbookExport,
  buildOutfitCommentPrompt,
  formatWordLimitRules,
  renderEmotionRuleTemplateText,
} from './prompts.js';

export const EXT_KEY = 'chronicle_grimoire_mvu';
export const CHAT_DATA_VERSION = 14;

let _storageQuotaWarnHandler = null;
let _lastQuotaWarnAt = 0;
export function setStorageQuotaWarningHandler(fn) {
  _storageQuotaWarnHandler = typeof fn === 'function' ? fn : null;
}

function numOr(v, fallback) {
  if (v === '' || v === null || v === undefined) return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}
const MODEL_LIST_KEY = 'chronicle_grimoire_models_v1';

export const KNOWN_MODELS = [
  'gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1',
  'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.5-pro',
  'deepseek-chat', 'deepseek-reasoner',
  'claude-3-5-sonnet', 'claude-3-7-sonnet', 'claude-sonnet-4',
  'qwen-plus', 'qwen-max', 'glm-4-plus',
  'doubao-seed-2.1-pro', 'deepseek-v4.1-flash', 'glm-5.3', 'kimi-k3', 'minimax-m3',
];

export const DEFAULT_SETTINGS = {
  recordMode: 'hybrid',      // 'mvu' | 'sub_api' | 'hybrid' | 'main_api'
  archiveDetail: 'detailed', // 'compact'(精简) | 'detailed'(详细)
  showImmoralMark: true,     // 非主角复数私密对象显示紫色「背德」艺术字（主角永远豁免）
  inventoryScope: 'all',     // 'user_only' | 'all'
  autoRecord: true,
  autoRollbackOnSwipe: true,
  historyDepth: 14,
  sources: {
    charCard: true,
    chatBody: true,
    cot: true,
    worldInfo: true,
    persona: true,
  },
  // 独立数据源开关（彻底区分宿主变量 / 专属协议标签 / JSONPatch / 副 API 物品写入，绝不扫裸正文）
  dataSources: {
    readHostStat: true,          // ① 读取宿主结构化 stat_data（三级权威读取链）
    readGrimoireTag: true,       // ② 解析显式 <grimoire_update> 协议块（绝不扫裸正文）
    readJsonPatch: true,         // ③ 兼容解析 <UpdateVariable><JSONPatch>（RFC 6902，绝不扫裸正文）
    allowSubApiInventory: false, // ④ 允许副 API / 主 API 写入物品/道具/技能（默认关，开启后仍走严苛过滤）
  },
  // 记录要求字数（0 = 不限）
  wordLimits: { ...DEFAULT_WORD_LIMITS },
  // MVU 规则（旧版路径与完整模板，自动与下方专属注入引擎协同）
  mvuPath: 'stat_data.grimoire',
  mvuAutoInject: false,
  mvuInjectDepth: 2,
  mvuRulePrompt: DEFAULT_MVU_RULE_PROMPT,
  // 典籍专属注入引擎与节省 Token（观测者同款双通道 makeLast 底层拦截）
  inject: {
    enabled: true,
    channel: 'hook',           // 'hook'（底层 makeLast）| 'extension_prompt'（原生扩展槽）| 'worldbook'（标准世界书蓝/绿灯写入）
    outputMode: 'auto_adapt',  // 'auto_adapt' | 'state_and_rule' | 'state_only' | 'rule_only'
    position: 'tail',          // 'tail'（末尾锚点·Prefill前）| 'top'（顶部系统）| 'depth'（倒数第 N 层）
    depth: 2,
    cotPrefillAnchor: false,   // 默认关闭：不篡改预设末尾 assistant 预填，防止与破限/骰子预设冲突导致正文爆思维链
    outfitToStory: false,      // 省 Token 默认关：开启后将典籍穿戴/卸衣变化同步提示给主 AI 写入正文
    observerCompat: true,      // 观测者 v5.4 防误清洗白名单兼容标记
    hideInChat: true,          // 自动隐藏聊天气泡内的 <grimoire_update> 裸文本
    showChatChip: true,        // 隐藏后在气泡底部展示极简「✦ 典籍已同步」单行微条
    syncToHostVars: false,     // 同步镜像写入宿主 stat_data.grimoire（不覆盖角色卡原有变量）
    tokenPreset: 'balanced',   // 'ultra' | 'balanced' | 'full' | 'custom'
    stripHistoryBlocks: true,  // 自动剥离历史 AI 回复中的 <grimoire_update>（零上下文膨胀）
    stripHistoryUV: false,     // 剥离较早楼层的 <UpdateVariable>（始终保留最新 1 条）
    onlyActiveChars: true,     // 仅注在场 / 近期提及角色（永远保留主角与当前 {{char}}）
    activeLookback: 6,         // 扫描最近 N 层聊天判定在场
    maxCharsCount: 6,          // 最多注入角色数
    maxCharBudget: 1200,       // 快照字数预算上限（0 = 不限）
    ruleInterval: 1,           // 规则注入频率（1=每轮，2=每2轮，3=每3轮）
    compactSchema: true,       // 紧凑单行协议（替代完整长示例 JSON）
    onlyDeltaOutput: true,     // 要求 AI 仅在有变化时才输出 <grimoire_update>
    privateAutoWake: false,    // 私密档案关闭时，近期正文出现亲密词按需临时唤醒
    fields: {
      basic: true,
      personality: true,
      power: true,
      outfit: true,
      equipment: true,
      inventory: false,
      bonds: true,
      encounters: false,
      privateProfile: false,
      diary: false,
    },
    customNote: '',
    // v1.5.0 标准世界书双灯投影与读取防自反馈排除
    worldbook: {
      targetMode: 'primary',     // 'primary'（角色卡主书）| 'chat'（聊天世界书，群聊必选）| 'linked'（独立挂载书）
      splitGreenEntries: true,   // 拆出绿灯按需档案条目（平时 0 Token，提到角色名才激活）
      includePrivateGreen: false,// 绿灯条目是否同时拆出私密档案（默认关）
      includeEmotionFence: false,// 开启情感规则时，是否合并写入蓝灯简报 <!-- cg:emotion --> 分区（开启后自动避让原生槽防重复）
      autoSyncOnSave: true,      // 通道为「世界书」时，每次同步或改设置自动防抖写入
      excludeNames: '',          // 副 API 读取世界书时的额外排除词（每行一个，标题/备注包含即跳过）
      useEjsEval: true,          // 若宿主装有 EjsTemplate，优先读取求值后的激活世界书文本
    },
  },
  // 酒馆主 API 简易模式（严禁自动关联/自动后台调用，必须由用户手动开启授权并手动点同步）
  mainApi: {
    enabled: false,
    twoStageDiscover: false,
  },
  // 情感规则（独立外挂世界书模式，与上方 inject 完全解耦，默认关闭零 Token 消耗）
  emotion: {
    enabled: false,
    templateId: 'strict_compact', // 'strict_compact' | 'deep_psych' | 'custom'
    ruleText: EMOTION_RULE_TEMPLATES.strict_compact.content,
    customNote: '',
    // 独立注入通道设置（和 settings.inject 完全分开）
    injectMainApi: true,          // 总开关开启时注入酒馆主 API（生成正文前像世界书一样读取）
    mainChannel: 'hook',          // 'hook'（底层 makeLast 双通道）| 'extension_prompt'（独立原生槽）
    mainPosition: 'depth',        // 'depth'（默认 depth:1）| 'tail' | 'top'
    mainDepth: 1,
    cotPrefillAnchor: false,      // 默认关闭：避免修改预设末尾 assistant 预填引发爆思维链
    includeBondState: true,       // 附带极简在场角色好感/恶感/锁位/破冰进度行
    observerCompat: true,         // 观测者 v5.4 防误清洗保护头 + 折叠 \n\n[
    injectSubApi: true,           // 总开关开启时同步注入副 API / 主 API 静默检索
    // 覆写角色卡变量 & 代码层数学硬校验
    overrideCardRule: true,       // Tier-0 提示词最高优先级覆写角色卡/预设/外部世界书规则
    forceDefaultZero: true,       // 新建/新收录羁绊默认好感归 0、恶感归 0
    overrideHostVars: true,       // 默认开启：同步/编辑后以星辉典籍好恶感为准自动校正宿主/角色卡变量
    enforceMathGuard: true,       // 代码层硬校验（恶感>20封锁至归0 + 3:1 破冰换算累计）
    hostilityLockThreshold: 20,   // 恶感封锁阈值（恶感超过此值锁死好感，直至恶感归 0）
    strictZeroLock: false,        // 勾选后只要恶感 > 0 即锁死好感增长
    icebreakRatio: 3,             // 好感 +3 仅抵消恶感 -1
    // v1.3.1 六道好感锁 + 好感封锁阈值 + 崩塌/告白/双90病态98死锁/同性上限
    enableAffinityLocks: true,    // 启用 50-60-70-80-90-100 六道好感锁
    affinityLockAutoCap: true,    // 代码层硬卡未破好感锁（需 AI 声明 unlockLocks 或手动解锁）
    affinityLockThreshold: 50,    // 好感封锁阈值（默认 50：好感先破此锁后封锁恶感上限）
    affinityLockConditions: { ...DEFAULT_AFFINITY_LOCK_CONDITIONS },
    hostilityCapAfter50: 50,      // 好感先破 50 锁后，恶感封锁于 50（直至好感归 0 解锁）
    hostilityCapAfter80: 90,      // 好感先破 80 锁后，恶感封锁于 90
    collapseBelowAffinity: 50,    // 好感破 80 后若跌破 50
    collapseDiffThreshold: 30,    // 且 (恶感 - 好感) >= 30 触发好感加速崩塌
    collapseMultiplier: 2,        // 崩塌加速倍率（默认 2x，直至归 0）
    enableProactiveConfess: true, // 好感 > 80 破锁且恶感 < 30，依性格有概率主动表露好感
    requireHos100After90: true,   // 好感 >= 90 且破 90 锁，恶感必须到 100 才会掉好感
    enablePathological98: true,   // 双 90 病态癫狂（好感>90且恶感>90）：AB双方好恶卡在98，直至任一方与其他异性破80锁才降好感至0
    sameSexCapEnabled: true,      // 同性之间好感上限开关（默认开）
    sameSexCapValue: 80,          // 同性之间好感最高不超过 80
    // v1.3.2 细粒度控制
    pathologicalTriggerMode: 'mutual', // 'mutual'(双向防误锁·推荐) | 'single'(单向连锁双方)
    onDemandLockHint: true,            // 极简模板按需仅注在场角色下一道待破锁契机
    autoSeedBaselineLocks: true,       // 首次建档既有亲友/补录角色自动继承低于初始好感的锁
    strictEarlyIcebreak: false,        // 恶感 1~阈值期间代码层也强制按 N:1 优先消恶感
    maxHosDropPerTurn: 0,              // 单轮允许恶感最大直降值（0 = 不强截）
  },
  // 副 API（默认留空 baseUrl，避免 TauriTavern 误弹自定义端点授权框）
  subApi: {
    baseUrl: '',
    apiKey: '',
    model: '',
    direct: true,                      // 默认浏览器直连，CORS/网络不通时自动降级酒馆转发
    stream: true,                      // 默认开启 SSE 流式保活（防第三方中转站 60s 非流式网关缓冲超时；客户端已兼容普通 JSON 返回）
    prefill: false,                    // JSON 起手预填充 `{`
    retryCount: 2,                     // 接受闸原样重试次数（0~5，默认 2 次 = 最多 3 轮）
    temperature: 0.25,
    maxTokens: 16000,                  // 抬高默认上限，避免思考模型推理链耗尽正文
    timeoutSec: 150,
    twoStageDiscover: true,
    deltaSync: true,                   // v2.4.0 智能瘦身与纯增量输出（老角色仅输出变动项，自动折叠已故/归档，提速省 Token）
    creativeModel: '',                 // v2.4.0 选填：文案/日记/私密精修专属模型（留空则共用上方 model）
    creativeBaseUrl: '',               // v2.4.0 选填：精修模型独立 Base URL（留空则共用上方 baseUrl）
    creativeApiKey: '',                // v2.4.0 选填：精修模型独立 API Key（留空则共用上方 apiKey）
    autoGenOutfit: true,               // 填入 API 且未特别标注服饰时自动生成合理穿戴服饰
    autoGenPrivateNsfw: true,          // 填入 API 时自动补全背面私密档案 NSFW 栏位（除 partners 外不留空）
    autoOffscreenUpdate: true,         // 同步时顺带为未登场存活角色推演 1 句后台行动（0 额外请求）
    customSystemPrompt: DEFAULT_SUB_API_SYSTEM_PROMPT,
  },
  // v2.3.0 通用 MVU 字段投影（典籍 → 原卡 stat_data：只改已有键 + 类型一致，绝不新增陌生键）
  mvuProjector: { ...DEFAULT_MVU_PROJECTOR },
  // 命名接口预设（可保存/切换多套 Base URL + Key + 模型 + 参数）
  apiPresets: {},
  // 外观与字体
  theme: 'sapphire',      // 'sapphire' | 'parchment' | 'crimson' | 'moonlight'
  fontFamily: 'default',  // 'default' | 'serif' | 'kai' | 'sans' | 'system' | 'custom'
  fontWeight: 'default',  // 'default' | '300' | '400' | '500' | '600' | '700'
  customFont: '',
  fontSize: 14,
  panelScale: 100,
  panelWidth: 920,
  // 悬浮书（合上态 + 点击展开）
  bookSize: 84,
  bookFloat: true,
  bookGlow: true,
  bookOpenAnim: true,
  bookStowed: false,       // true = 贴边收纳为纤细书签条
  bookStowSide: 'right',   // 'left' | 'right'
  bookStowY: null,         // 收纳书签条垂直位置 (px)
  bookEdgeAutoStow: true,  // 拖动贴近屏幕左/右边缘时自动收纳
  bookHidden: false,       // true = 完全隐藏悬浮书（通过扩展菜单/酒馆助手按钮打开）
  customCoverUrl: '',
  bookPos: null,
  bookPosMobile: null,
  bookPosDesktop: null,
};

// =========================================================================
// 顶层宿主 Window / Document 桥接（同时支持标准扩展与酒馆助手隐藏 iframe）
// =========================================================================

// 宿主桥接函数已统一收口至 ./host.js 并由顶部导出

// =========================================================================
// 性别规范化 & 严苛角色名防污染校验
// =========================================================================

export function normalizeGender(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  if (/^(未知|暂无|暂无记录|未设|未设定|无|none|null|unknown|\?+|—|-)$/i.test(s)) return '';
  const low = s.toLowerCase();
  if (/(扶他|扶她|双性|雌雄|间性|阴阳|龙阳|futa|herm|intersex)/.test(low)) return '扶她';
  if (/^(男|男性|男生|男子|雄|雄性|male|man|boy|m)$/i.test(s) || (s.includes('男') && !s.includes('女'))) return '男';
  if (/^(女|女性|女生|女子|雌|雌性|female|woman|girl|f)$/i.test(s) || (s.includes('女') && !s.includes('男'))) return '女';
  if (/^(其他|无性|中性|非二元|other|nb)$/i.test(s)) return '其他';
  return '';
}

const INVALID_EXACT_NAMES = new Set([
  '未命名', '未命名角色', '新角色', '无名', '无名氏', '未知', '未知角色', '暂无', '暂无记录', '待定', '空', '无', '默认',
  '系统', '旁白', '画外音', '主持人', '作者', '编剧', '裁判', 'gm', 'dm', 'ai', 'narrator', 'system', 'assistant', 'user', 'player', 'char', 'character', 'unknown', 'none', 'null', 'undefined', 'tbd', 'npc',
  '世界', '主角', '玩家', '用户', '主控', '本人', '自己', '大家', '众人', '所有人', '全员', '他们', '她们', '我们', '你们', '对方', '那人', '这人', '某人', '别人', '他人', '来人',
  '档案阁', '星辉典籍', '记录册', '角色卡', '世界书', '状态栏', '车载面板', '属性面板', '求生者档案', '基础信息', '外貌特征', '背景经历', '核心性格', '人物关系', '身体档案',
  '补丁', '插件', '预设', '脚本', '模板', '规则', '指南', '说明', '目录', '设置', '备注', '日志', '动态', '记忆', '总结', '正文', '思维链',
  '队伍', '小队', '队友', '同伴', '成员', '阵营', '载具', '车辆', '房车', '汽车', '背包', '物品', '道具', '装备', '技能', '天赋', '服饰', '穿着', '任务', '商店', '地图', '场景', '地点', '时间', '天气', '战斗', '资产', '货币', '属性', '六维', '数值', '状态', '数据', '面板',
  '少女', '少年', '男子', '女子', '男人', '女人', '男孩', '女孩', '青年', '中年', '老人', '老者', '老头', '老妇', '大叔', '阿姨', '大妈', '大爷', '小孩', '孩子', '婴儿', '美女', '帅哥',
  '路人', '群众', '民众', '围观者', '行人', '乘客', '客人', '顾客', '市民', '村民', '居民', '幸存者', '求生者', '丧尸', '怪物', '敌人', '匪徒', '强盗', '黑衣人', '神秘人', '陌生人',
  '守卫', '卫兵', '士兵', '警卫', '保安', '警察', '老板', '老板娘', '掌柜', '店员', '伙计', '服务员', '侍者', '司机', '车主', '医生', '护士', '修车工', '厨师', '老师', '学生', '女仆', '管家', '侍女',
  '普通人', '人类', '精灵', '魅魔', '半兽人', '魔族', '吸血鬼',
]);

const INVALID_NAME_SUBSTR_RE = /(补丁|插件|世界书|角色卡|模拟器|状态栏|车载面板|属性面板|面板|预设|脚本|整合|合集|模板|规则|指南|说明|目录|设置|更新日志|稳定版|测试版|正式版|完整版|精简版|重制版|修订版|汉化版|美化|前端|开局|攻略|求生|无尽|(?:^|[\s·\-_])v\d+(?:\.\d+)*|\d+\.\d+|【|】|\[|\]|\(|\)|（|）|_|\/|\\|<|>|\{|\}|\||｜|：|:|\*)/i;

const INVALID_NAME_SUFFIX_RE = /(小队|战队|分队|车队|公会|工会|帮派|宗门|门派|教派|家族|世家|协会|联盟|组织|军团|学院|学校|医院|诊所|酒店|旅馆|酒馆|餐厅|超市|商店|公司|集团|基地|营地|避难所|系统|面板|界面|窗口|档案|汽车|房车|卡车|货车|越野车|轿车|摩托|飞船|战舰|手枪|步枪|长剑|匕首|短刀|药水|药剂|背包|保鲜盒|外套|长裤|短裙|技能|天赋|被动|主动)$/;

const CARD_TITLE_HINT_RE = /(世界|求生|模拟|补丁|插件|系统|大陆|学院|都市|物语|攻略|后宫|女友|男友|变身|穿越|重生|末世|末日|无限|快穿|综漫|合集|整合|稳定版|测试版|正式版|精简版|重制版|版本|(?:^|[\s·\-_])v\d|\d+\.\d+|之|的|·.*版|传说|纪元|编年|实录|奇谭|日志|手册|指南)/i;

export function isCardTitleNotCharacter(cardName, cardObj = null) {
  const n = String(cardName || '').trim();
  if (!n) return true;
  if (INVALID_NAME_SUBSTR_RE.test(n) || INVALID_NAME_SUFFIX_RE.test(n)) return true;
  if (n.length >= 5 && CARD_TITLE_HINT_RE.test(n)) return true;
  if (n.length > 10 && /[\u4e00-\u9fa5]/.test(n)) return true;
  const pers = String(cardObj?.personality || cardObj?.data?.personality || '').trim();
  if (pers && /(写环境多于|写代价多于|叙事风格|文风|旁白|不安慰|不审判|不替.*做决定|作为GM|作为主持人|系统扮演)/i.test(pers)) {
    return true;
  }
  return false;
}

export function isInvalidCharName(name, cardName = '') {
  const n = String(name ?? '').trim();
  if (!n) return true;
  const hasCjk = /[\u4e00-\u9fa5]/.test(n);
  if (hasCjk ? (n.length < 2 || n.length > 16) : (n.length < 1 || n.length > 32)) return true;
  if (/^\d+$/.test(n) || /^[?\s\-_.·~!?！？]+$/.test(n)) return true;
  if (INVALID_EXACT_NAMES.has(n) || INVALID_EXACT_NAMES.has(n.toLowerCase())) return true;
  if (INVALID_NAME_SUBSTR_RE.test(n)) return true;
  if (hasCjk && INVALID_NAME_SUFFIX_RE.test(n)) return true;
  if (cardName) {
    const cn = String(cardName).trim();
    if (cn && n === cn && isCardTitleNotCharacter(cn)) return true;
  }
  if (/[，。！？；、“”‘’…—]/.test(n)) return true;
  return false;
}

// =========================================================================
// 离线结构化人设解析器（精准分类，绝不截断硬塞背景，绝不默认填女）
// =========================================================================

export function parseStructuredPersona(rawText, fallbackName = '') {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  const out = {
    name: fallbackName || '',
    title: '',
    gender: '',
    age: '',
    height: '',
    race: '',
    personality: '',
    innerThoughts: '',
    outfit: '',
    background: '',
    relationsSummary: '',
    body: { face: '', physique: '', penis: '', feet: '', breasts: '', hips: '', vagina: '', physiology: '' },
    items: [],
    clothing: [],
    equipment: [],
    skills: [],
    parsedStructured: false,
  };
  if (!text) return out;

  const kvRegex = /(?:^|[\n|｜;；,，。\]】\s])(姓名|名字|名称|称呼|性别|年龄|身高|种族|血统|物种|身份|职业|定位|头衔|家庭|性格|穿着|服装|衣着|面容|容貌|身材|体型|体态|生理状态|心理状态|心里话)\s*[:：]\s*([^|｜\n【\[]+)/g;
  const extraFamily = [];
  let kvHits = 0;
  let m;
  const kvScanText = text.replace(/[【\[]([^】\]]{1,20})[】\]]/g, '\n');
  while ((m = kvRegex.exec(kvScanText)) !== null) {
    const key = m[1].trim();
    const val = m[2].trim().replace(/[。；;,，\s]+$/, '');
    if (!val) continue;
    kvHits++;
    if (key === '姓名' || key === '名字' || key === '名称' || key === '称呼') {
      const cleanN = val.split(/[（(]/)[0].trim();
      if (cleanN && cleanN.length <= 16 && !out.name) out.name = cleanN;
    } else if (key === '性别') {
      const g = normalizeGender(val.split(/[（(，,。]/)[0]);
      if (g) out.gender = g;
    } else if (key === '年龄' && !out.age && val.length <= 28) {
      out.age = val;
    } else if (key === '身高' && !out.height && val.length <= 24) {
      out.height = val;
    } else if ((key === '种族' || key === '血统' || key === '物种') && !out.race && val.length <= 36) {
      out.race = val;
    } else if ((key === '身份' || key === '职业' || key === '定位' || key === '头衔') && !out.title && val.length <= 40) {
      out.title = val;
    } else if (key === '家庭') {
      extraFamily.push(`家庭：${val}。`);
    } else if (key === '性格' && val.length > 1 && !out.personality) {
      out.personality = val;
    } else if ((key === '穿着' || key === '服装' || key === '衣着') && !out.outfit) {
      out.outfit = val;
    } else if ((key === '面容' || key === '容貌') && !out.body.face) {
      out.body.face = val;
    } else if ((key === '身材' || key === '体型' || key === '体态') && !out.body.physique) {
      out.body.physique = val;
    } else if (key === '生理状态' && !out.body.physiology) {
      out.body.physiology = val;
    } else if ((key === '心理状态' || key === '心里话') && !out.innerThoughts) {
      out.innerThoughts = val;
    }
  }

  const sections = [];
  const headerRe = /(?:【([^】]{1,22})】|(?:^|\n)#{1,4}\s+([^\n]{1,24})\n|(?:^|\n)\*\*([^*]{1,20})\*\*\s*[:：]?|(?:^|\n)\[([^\]]{2,20})\](?!\())/g;
  const marks = [];
  let hm;
  while ((hm = headerRe.exec(text)) !== null) {
    const title = (hm[1] || hm[2] || hm[3] || hm[4] || '').trim();
    if (title) marks.push({ title, start: hm.index, bodyStart: hm.index + hm[0].length });
  }
  for (let i = 0; i < marks.length; i++) {
    const end = i + 1 < marks.length ? marks[i + 1].start : text.length;
    const body = text.slice(marks[i].bodyStart, end).trim();
    if (body) sections.push({ title: marks[i].title, body });
  }

  if (sections.length >= 2 || kvHits >= 2) out.parsedStructured = true;

  const bgParts = [...extraFamily];
  const persParts = [];
  const habitParts = [];
  const traitBgParts = [];
  const faceParts = [];
  const phyParts = [];

  // 若某个性格段落里夹杂了内联的「特长：/弱点：/外貌：/身材：/穿着：/背景：/家庭：/嗓音/口癖」子块，剥离归位
  const splitMixedPersonalityBlock = (block) => {
    const cleanPers = [];
    const lines = String(block || '').split(/\n+/).map(l => l.trim()).filter(Boolean);
    for (const ln of lines) {
      if (/^(?:【[^】]+】\s*)?(?:特长与弱点|特长|专长|优势|长处|技能|能力|天赋)\s*[:：]/.test(ln)) {
        traitBgParts.push(ln.replace(/^【[^】]+】\s*/, ''));
        continue;
      }
      if (/^(?:【[^】]+】\s*)?(?:弱点|缺点|短板|痛点|软肋|雷点|禁忌)\s*[:：]/.test(ln)) {
        traitBgParts.push(ln.replace(/^【[^】]+】\s*/, ''));
        continue;
      }
      if (/^(?:外貌|容貌|长相|面容)\s*[:：]/.test(ln)) {
        splitAppearanceSentences(ln.replace(/^[^:：]+[:：]\s*/, ''), faceParts, phyParts, out);
        continue;
      }
      if (/^(?:身材|体型|体态|体格)\s*[:：]/.test(ln)) {
        phyParts.push(ln.replace(/^[^:：]+[:：]\s*/, ''));
        continue;
      }
      if (/^(?:穿着|服装|衣着|穿搭|服饰)\s*[:：]/.test(ln)) {
        const v = ln.replace(/^[^:：]+[:：]\s*/, '').trim();
        if (v) out.outfit = out.outfit ? `${out.outfit}；${v}` : v;
        continue;
      }
      if (/^(?:背景|身世|经历|家庭|成长|过往)\s*[:：]/.test(ln)) {
        bgParts.push(ln);
        continue;
      }
      if (/^(?:说话习惯|说话方式|语言风格|口癖|嗓音|声音|小动作|日常习惯)\s*[:：]/.test(ln)) {
        habitParts.push(ln);
        continue;
      }
      // 同一行里直接写「嗓音清亮……防御性口癖。……」的细节句不堆进主性格
      if (/^(?:嗓音|声线|声音).*(?:口癖|音量|语速|语调)/.test(ln)) {
        habitParts.push(ln);
        continue;
      }
      cleanPers.push(ln);
    }
    return cleanPers.join('\n').trim();
  };

  for (const sec of sections) {
    const t = sec.title;
    const b = sec.body.trim();
    if (!b) continue;
    if (/(规则|注意|提示|文风|要求|指令|ooc|system|prompt)/i.test(t)) continue;
    if (/(基础|基本|个人)(信息|资料|档案|概况)/.test(t)) continue;
    if (/(私密|性器|性癖|敏感带|性经历|情欲|R18|NSFW)/i.test(t)) continue;
    if (/(外貌|容貌|长相|形象|外表|体貌|外观)/.test(t)) { splitAppearanceSentences(b, faceParts, phyParts, out); continue; }
    if (/(身材|体型|体态|体格|身体)/.test(t)) { phyParts.push(b); continue; }
    if (/(穿着|服装|衣着|穿搭|装束|服饰)/.test(t)) { out.outfit = out.outfit ? `${out.outfit}；${b}` : b; continue; }
    if (/(特长|弱点|缺点|短板|痛点|软肋|雷点|禁忌|技能|能力|天赋|专长|功法)/.test(t)) {
      traitBgParts.push(`${t}：${b}`);
      continue;
    }
    if (/(说话|口癖|嗓音|声线|语言|习惯|小动作|喜好|爱好|偏好|日常|行为)/.test(t) && !/(性格|脾气|性情|人格)/.test(t)) {
      habitParts.push(b);
      continue;
    }
    if (/(性格|底线|三观|脾气|性情|人格|处事|行事)/.test(t)) {
      const cleaned = splitMixedPersonalityBlock(b);
      if (cleaned) persParts.push(cleaned);
      continue;
    }
    if (/(心理|内心|心态)/.test(t)) {
      if (!out.innerThoughts && b.length <= 120) out.innerThoughts = b;
      else persParts.push(splitMixedPersonalityBlock(b));
      continue;
    }
    if (/(背景|经历|身世|生平|过去|过往|家庭|成长|故事|履历)/.test(t)) { bgParts.push(b); continue; }
    if (/(关系|人际|社交|羁绊|亲友)/.test(t)) { out.relationsSummary = out.relationsSummary ? `${out.relationsSummary}\n${b}` : b; continue; }
    if (/(武器|装备|兵器|护甲|防具|法宝|物品|背包|行囊|随身|道具)/.test(t)) {
      traitBgParts.push(`${t}：${b}`);
      continue;
    }
    bgParts.push(`${t}：${b}`);
  }

  // 无【】标题但有多行「外貌：/身材：/性格：/背景：」时也拆清
  if (sections.length === 0) {
    const rawLines = text.split(/\n+/).map(l => l.trim()).filter(Boolean);
    for (const ln of rawLines) {
      if (/^(?:特长|弱点|缺点|技能|能力|天赋)\s*[:：]/.test(ln)) traitBgParts.push(ln);
      else if (/^(?:背景|身世|经历|成长|过往)\s*[:：]/.test(ln)) bgParts.push(ln.replace(/^[^:：]+[:：]\s*/, ''));
    }
  }

  if (persParts.length) {
    const joinedPers = persParts.filter(Boolean).join('\n').trim();
    // 若单段内仍夹带内联的「【特长与弱点】」等标签，切到背景补充
    const inlineCut = joinedPers.search(/【(?:特长|弱点|技能|能力|习惯|说话|口癖|外貌|身材|穿着|背景|家庭|物品|装备)[^】]{0,12}】/);
    if (inlineCut > 0) {
      out.personality = joinedPers.slice(0, inlineCut).trim();
      const tail = joinedPers.slice(inlineCut).trim();
      if (tail) traitBgParts.unshift(tail.replace(/【([^】]+)】\s*/g, '$1：'));
    } else {
      out.personality = joinedPers;
    }
  }
  if (traitBgParts.length) bgParts.push(...traitBgParts);
  if (habitParts.length && !out.personality) {
    out.personality = habitParts[0];
  } else if (habitParts.length) {
    // 说话习惯/口癖不硬塞进性格栏，若背景不臃肿则轻补一句在背景末尾（避免丢失设定）
    const habitBrief = habitParts.join(' ').replace(/\s+/g, ' ').trim();
    if (habitBrief) bgParts.push(`言行习惯：${habitBrief}`);
  }
  if (faceParts.length) out.body.face = out.body.face ? `${out.body.face} ${faceParts.join('')}` : faceParts.join('');
  if (phyParts.length) out.body.physique = out.body.physique ? `${out.body.physique} ${phyParts.join('')}` : phyParts.join('');
  if (bgParts.length) out.background = bgParts.join('\n');

  if (!out.gender) {
    if (/(?:^|[，,。\s])(?:性别为?|我是|是一名|一个)\s*(?:\d+岁)?\s*(?:普通|年轻|高大|矮小)?\s*男(?:性|生|子|孩|大学生|高中生|青年)/.test(text)) {
      out.gender = '男';
    } else if (/(?:^|[，,。\s])(?:性别为?|我是|是一名|一个)\s*(?:\d+岁)?\s*(?:普通|年轻|娇小|高挑)?\s*女(?:性|生|子|孩|大学生|高中生|青年)/.test(text)) {
      out.gender = '女';
    }
  }
  if (!out.age) {
    const am = text.match(/(\d{1,3})\s*岁(?:（[^）]{1,10}）|\([^)]{1,10}\))?/);
    if (am) out.age = am[0];
  }
  if (!out.height) {
    const hm2 = text.match(/(\d{3}(?:\.\d+)?)\s*(?:cm|厘米|公分)/i);
    if (hm2) out.height = `${hm2[1]}cm`;
  }

  if (!out.parsedStructured && !out.background && text.length <= 260 && !/(【|\[|规则|文风|prompt)/i.test(text)) {
    out.background = text;
  }

  return out;
}


export function isBloatedRawPersonality(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  if (/【(?:特长|弱点|技能|能力|习惯|说话|口癖|外貌|身材|穿着|背景|家庭|基础信息|基本信息|个人资料|物品|装备|关系)[^】]{0,14}】/.test(s)) return true;
  if (/(?:^|\n|\s)特长\s*[:：]/.test(s) && /弱点\s*[:：]/.test(s)) return true;
  if (s.length >= 220 && /(?:处事底线|防御性口癖|特长与弱点|弱点[:：]|嗓音.*口癖)/.test(s)) return true;
  return false;
}

export function cleanBloatedPersonality(rawPers) {
  const s = String(rawPers || '').trim();
  if (!s) return { personality: '', extraBg: '' };
  const extras = [];
  let head = s;
  const tagIdx = head.search(/【(?:特长|弱点|技能|能力|习惯|说话|口癖|外貌|身材|穿着|背景|家庭|物品|装备|关系)[^】]{0,14}】/);
  if (tagIdx > 0) {
    extras.push(head.slice(tagIdx).replace(/【([^】]+)】\s*/g, '$1：').trim());
    head = head.slice(0, tagIdx).trim();
  }
  const kwIdx = head.search(/(?:^|\n|。)\s*(?:特长\s*[:：]|弱点\s*[:：]|嗓音.{0,12}(?:音量|口癖))/);
  if (kwIdx > 12) {
    const cutAt = head[kwIdx] === '。' ? kwIdx + 1 : kwIdx;
    extras.push(head.slice(cutAt).trim());
    head = head.slice(0, cutAt).trim();
  }
  return {
    personality: head.replace(/\s+\n/g, '\n').trim(),
    extraBg: extras.filter(Boolean).join('\n').trim(),
  };
}

function splitAppearanceSentences(block, faceParts, phyParts, out) {
  const sents = block.match(/[^。！？!\n]+[。！？!]?/g) || [block];
  for (const raw of sents) {
    const s = raw.trim();
    if (!s) continue;
    // 禁止从外貌/正文自然语言描写中正则抠取物品入库
    if (/(?:随身)?(?:背包|包|口袋|兜)里?(?:永远|总是|常年|里面)?(?:装着|放着|带着|塞着|有)/.test(s)) {
      continue;
    }
    const hasFace = /(五官|脸|面容|容貌|眉|眼|眸|瞳|鼻|唇|嘴|发|头发|婴儿肥|耳|酒窝|泪痣|雀斑|胡|下巴|长相|清秀|俊|美|眼窝)/.test(s);
    const hasPhy = /(身形|身材|体型|体态|肌肉|薄肌|腹肌|胸肌|娇小|高挑|纤细|修长|魁梧|微胖|精瘦|瘦|胖|肩|腰|臀|腿|手腕|虎口|旧疤|锁骨|骨架|锻炼)/.test(s);
    const hasOutfitOnly = /(?:常穿|身穿|穿着|戴着|习惯穿)/.test(s) && !hasFace && !hasPhy;
    if (hasOutfitOnly) out.outfit = out.outfit ? `${out.outfit}；${s}` : s;
    else if (hasPhy && !hasFace) phyParts.push(s);
    else if (hasFace) faceParts.push(s);
    else phyParts.push(s);
  }
}

const INV_EMPTY_RE = /^(无|空|暂无|暂无记录|没有|未提及|未知|待定|无变化|none|null|n\/a|-+|—+)$/i;
const INV_REJECT_PREFIX_RE = /^(弱点|缺点|短板|痛点|软肋|缺陷|雷点|禁忌|性格|脾气|习惯|癖好|喜好|爱好|厌恶|讨厌|害怕|恐惧|外貌|容貌|身材|体型|身高|体重|年龄|身份|背景|家庭|关系|评价|备注|说明|特长|特点|优势|长处|体质|体能|日常|趣闻)\s*[:：]/;
const SKILL_REJECT_CONTENT_RE = /(弱点|缺点|短板|痛点|软肋|缺陷|雷点|禁忌|绝对|堪比|极佳|极快|极强|极好|极差|非常|十分|特别|总是|永远|容易|经常|喜欢|爱好|讨厌|厌恶|害怕|恐惧|不擅长|不会|怕黑|怕高|怕虫|洁癖|路痴|社恐|嘴硬|心软|爱哭|口风严密|剥鸡蛋|身高是|心肺耐力|核心力量|体力与|体质|脾气|性格|习惯|熬夜|早起|赖床|挑食|酒量|饭量)/;
const SKILL_DAILY_ACT_RE = /^(长跑|短跑|跑步|慢跑|散步|走路|睡觉|午睡|吃饭|干饭|喝水|喝酒|抽烟|熬夜|早起|做梦|发呆|聊天|看书|追剧|听歌|唱歌|跳舞|游泳|做饭|炒菜|洗碗|扫地|打扫|开车|骑车|打游戏|刷手机|剥鸡蛋|系鞋带|叠被子|整理房间|写字|画画)$/;
const INV_SCENE_NOISE_RE = /^(正在|看着|望着|盯着|拿着|握着|放在|留在|摆在|挂在|躺在|坐在|站在|地上|桌上|桌角|床上|墙上|窗边|房间|屋里|四周|空气|氛围|气氛|眼神|目光|声音|语气|微笑|笑容|表情|动作|情绪|沉默|叹气|呼吸|心跳|温度|阳光|月光|雨水|雪花)/;
const INV_ABSTRACT_EXACT_RE = /^(空气|气氛|氛围|沉默|微笑|眼神|目光|声音|叹气|泪水|汗水|情绪|心跳|温度|记忆|回忆|想法|念头|秘密|谎言|承诺|时间|天气)$/;
const INV_SENTENCE_TAIL_RE = /(?:着呢|的模样|的样子|的感觉)$/;

export function sanitizeInventoryEntry(cat, rawItem, defaultTag = '') {
  if (!rawItem) return null;
  const obj = typeof rawItem === 'string' ? { name: rawItem } : rawItem;
  if (typeof obj !== 'object' || Array.isArray(obj)) return null;

  const desc = String(obj.desc || '').trim();
  if (desc === '提取自人设预设') return null;

  let nm = String(obj.name || '').trim()
    .replace(/^[\-*•·\d.)、\s]+/, '')
    .replace(/[。！？!；;，,]+$/g, '')
    .trim();
  if (!nm || INV_EMPTY_RE.test(nm)) return null;

  if (cat === 'clothing') {
    if (nm.length > 36) return null;
    return {
      ...obj,
      name: nm,
      qty: Math.max(1, Number(obj.qty) || 1),
      tag: String(obj.tag || defaultTag || '').trim(),
      desc,
    };
  }

  // 拒绝明显属于描述/弱点/性格/特长叙述的前缀条目
  if (INV_REJECT_PREFIX_RE.test(nm)) return null;

  // 仅当是明确分类标签前缀时剥离前缀
  nm = nm.replace(/^(主动技能|被动技能|专业技艺|技能|功法|法术|武学|天赋|异能|特殊道具|随身物品|物品|道具|武器装备|装备|武器)\s*[:：]\s*/, '').trim();
  if (!nm || INV_EMPTY_RE.test(nm)) return null;

  const hasCjk = /[\u4e00-\u9fa5]/.test(nm);

  if (cat === 'skills') {
    // 技能名必须短小明确，严禁完整陈述句、体质/性格/生活习惯/日常动作/弱点描述
    if (hasCjk ? (nm.length < 2 || nm.length > 14) : (nm.length < 2 || nm.length > 30)) return null;
    if (/[，,。！？!：:；;]/.test(nm)) return null;
    if (SKILL_REJECT_CONTENT_RE.test(nm)) return null;
    if (SKILL_DAILY_ACT_RE.test(nm)) return null;
  } else if (cat === 'items' || cat === 'props') {
    if (hasCjk ? (nm.length < 1 || nm.length > 18) : (nm.length < 1 || nm.length > 36)) return null;
    if (/[，,。！？!；;：:]/.test(nm)) return null;
    if (INV_SCENE_NOISE_RE.test(nm) || INV_ABSTRACT_EXACT_RE.test(nm) || INV_SENTENCE_TAIL_RE.test(nm)) return null;
  } else if (cat === 'equipment') {
    if (hasCjk ? (nm.length < 1 || nm.length > 28) : (nm.length < 1 || nm.length > 44)) return null;
    if (/[。！？!；;]/.test(nm)) return null;
    if (INV_SCENE_NOISE_RE.test(nm) || INV_ABSTRACT_EXACT_RE.test(nm)) return null;
  }

  let tag = String(obj.tag || defaultTag || '').trim();
  if (cat === 'skills' && (!tag || /^(特长|天赋\/技能|能力|特点)$/.test(tag))) {
    tag = '技能';
  }

  return {
    ...obj,
    name: nm,
    qty: Math.max(1, Number(obj.qty) || 1),
    tag,
    desc,
  };
}

// 兼容保留空实现：禁止从人设/正文纯文本自动切分入库
function extractItemsFromText() {
  return;
}

// =========================================================================
// 角色对象构造与预览演示数据
// =========================================================================

export function normalizeRelationType(raw) {
  const s = String(raw || '').trim();
  if (!s) return '其他';
  if (/强迫|强奸|胁迫|侵犯|被迫|霸占|凌辱|非自愿/.test(s)) return '强迫';
  if (/夫妻|配偶|老公|丈夫|老婆|妻子|道侣|婚配/.test(s)) return '夫妻';
  if (/情侣|恋人|男友|男朋友|女友|女朋友|未婚|爱人|对象/.test(s)) return '情侣';
  if (/炮友|床伴|情人|偷情|外遇|玩伴|一夜|肉体|包养|金主/.test(s)) return '炮友';
  return s.slice(0, 8);
}

function parseChineseInt(str) {
  const s = String(str || '').trim();
  if (!s || /[余多几数若约大概左右上下近半]/.test(s)) return null;
  const digits = { '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4, '五': 5, '六': 6, '七': 7, '八': 8, '九': 9 };
  if (/^[一二两三四五六七八九]$/.test(s)) return digits[s];
  if (s === '十') return 10;
  const m10 = s.match(/^([一二两三四五六七八九])?十([一二三四五六七八九])?$/);
  if (m10) {
    const tens = m10[1] ? digits[m10[1]] : 1;
    const ones = m10[2] ? digits[m10[2]] : 0;
    return tens * 10 + ones;
  }
  const m100 = s.match(/^([一二两三四五六七八九])百(?:([一二三四五六七八九])十)?(?:零?([一二三四五六七八九]))?$/);
  if (m100) {
    const h = digits[m100[1]] * 100;
    const t = m100[2] ? digits[m100[2]] * 10 : 0;
    const o = m100[3] ? digits[m100[3]] : 0;
    return h + t + o;
  }
  return null;
}

export function isExactCountStr(raw) {
  return /^[1-9]\d*次$/.test(String(raw ?? '').trim());
}

export function parseExactCountNumber(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  const dm = s.match(/(\d+)/);
  if (dm) {
    const n = parseInt(dm[1], 10);
    return Number.isFinite(n) && n >= 1 ? n : null;
  }
  const cleanCn = s.replace(/次.*$/, '').replace(/^[共累计合计]+/, '').trim();
  const cn = parseChineseInt(cleanCn);
  return cn && cn >= 1 ? cn : null;
}

export function normalizeExactCount(raw) {
  const s = String(raw ?? '').trim();
  if (!s || /^(无|暂无|未知|未记录|none|null)$/i.test(s)) return '';
  const n = parseExactCountNumber(s);
  if (n !== null) return `${n}次`;
  return s;
}


const HUSBAND_PLACEHOLDER_RE = /^(?:丈夫|老公|夫君|未具名丈夫|原配丈夫|现任丈夫|其丈夫|她的丈夫|她丈夫|神秘丈夫|未知丈夫)$/i;
const WIFE_PLACEHOLDER_RE = /^(?:妻子|老婆|夫人|未具名妻子|原配妻子|现任妻子|其妻子|他的妻子|他妻子|神秘妻子|未知妻子)$/i;
const GENERIC_SPOUSE_PLACEHOLDER_RE = /^(?:配偶|伴侣|爱人|未具名配偶)$/i;

export function getSpousePlaceholderKind(rawName) {
  const s = String(rawName ?? '').trim();
  if (!s) return '';
  if (HUSBAND_PLACEHOLDER_RE.test(s)) return 'husband';
  if (WIFE_PLACEHOLDER_RE.test(s)) return 'wife';
  if (GENERIC_SPOUSE_PLACEHOLDER_RE.test(s)) return 'spouse';
  return '';
}

export function isSpousePlaceholderName(rawName) {
  return !!getSpousePlaceholderKind(rawName);
}

export function normalizeSpousePlaceholderName(rawName) {
  const kind = getSpousePlaceholderKind(rawName);
  if (kind === 'husband') return '丈夫';
  if (kind === 'wife') return '妻子';
  if (kind === 'spouse') return '配偶';
  return String(rawName ?? '').trim();
}

function isCurrentSpouseRelationText(rel, otherCharNames = null) {
  const s = String(rel ?? '').trim();
  if (!s) return false;
  // 1. 严格排除第三方人物称谓 + 配偶（如“闺蜜的丈夫”“姐姐的老公”“队长之妻”“别人的老公”“小姐的夫君”）
  if (/(?:朋友|闺蜜|好友|挚友|姐姐|妹妹|哥哥|弟弟|表姐|表妹|堂姐|堂妹|师姐|师妹|师兄|师弟|学姐|学妹|师父|师傅|老师|队长|团长|首领|老板|上司|领导|前辈|邻居|同事|同僚|他人|别人|旁人|外人|同伴|队友|搭档|主子|主人|小姐|夫人|太太|少爷|公子|老爷|母亲|妈妈|父亲|爸爸|阿姨|姑姑|小姨|女儿|儿子|下属|手下).{0,3}(?:的|之)?\s*(?:丈夫|老公|夫君|妻子|老婆|夫人|配偶|爱人|伴侣)/.test(s)) {
    return false;
  }
  // 2. 若包含「某人 + 的/之 + 丈夫/妻子」，且前缀命中了其他已登记角色姓名（如“林薇的丈夫”），直接排除
  const mPoss = s.match(/([\u4e00-\u9fa5A-Za-z]{2,10})(?:的|之)\s*(?:丈夫|老公|夫君|妻子|老婆|夫人|配偶)/);
  if (mPoss && otherCharNames instanceof Set && otherCharNames.has(mPoss[1])) {
    return false;
  }
  // 3. 排除前任、未婚、名义假夫妻、已故配偶及姻亲称谓（保留“冷战中的丈夫 / 失踪的丈夫 / 结发妻子”等真实配偶修饰语）
  if (/(?:前夫|前妻|前任|离异|离婚|未婚|假夫妻|名义|非夫妻|并非夫妻|亡夫|亡妻|先夫|先妻|小叔|大伯|姐夫|妹夫|姑父|姨夫|舅妈|婶婶|伯母|舅母|嫂子|弟妹|弟媳|岳父|岳母|公公|婆婆|母亲|父亲|义父|义母)/.test(s)) {
    return false;
  }
  return /(?:丈夫|老公|夫君|妻子|老婆|夫人|结发|正妻|原配|配偶|夫妻)/.test(s);
}

/** 合并两条私密对象记录（将占位「丈夫」无损升级为真实姓名，或合并同一对象的新增信息） */
function mergePartnerRecordInto(exist, incoming, newCanonicalName = '') {
  let changed = false;
  const targetName = String(newCanonicalName || '').trim();
  if (targetName && exist.name !== targetName) {
    exist.name = targetName;
    changed = true;
  }
  const nextIsPh = isSpousePlaceholderName(exist.name);
  if (!!exist.isPlaceholder !== nextIsPh) {
    exist.isPlaceholder = nextIsPh;
    changed = true;
  }
  if (incoming && typeof incoming === 'object') {
    const rawRel = String(incoming.relationType || incoming.relation || '').trim();
    if (rawRel && !/^(暂无|未知|无|none|null)$/i.test(rawRel)) {
      const nr = normalizeRelationType(rawRel);
      if (exist.relationType !== nr) { exist.relationType = nr; changed = true; }
    }
    for (const fk of ['physiology', 'psychology', 'count', 'firstTime', 'firstDesc', 'lastTime', 'lastDesc', 'abilityRoast']) {
      const rawV = String(incoming[fk] ?? '').trim();
      if (!rawV || /^(暂无|暂无记录|未知|未记录|未设|未设定|无变化|无|none|null|unknown)$/i.test(rawV)) continue;
      let nextVal = rawV;
      if (fk === 'count') {
        nextVal = normalizeExactCount(nextVal);
        if (isExactCountStr(exist.count) && !isExactCountStr(nextVal)) continue;
        if (isExactCountStr(exist.count) && isExactCountStr(nextVal)) {
          const oldN = parseExactCountNumber(exist.count);
          const newN = parseExactCountNumber(nextVal);
          if (oldN > 0 && newN > 0 && newN < oldN) continue;
        }
      }
      if (nextVal && exist[fk] !== nextVal) {
        exist[fk] = nextVal;
        changed = true;
      }
    }
  }
  return changed;
}

/**
 * 扫描全员羁绊：若某角色私密档案里存在「丈夫 / 妻子 / 配偶」占位条目，
 * 且该角色（或另一位已出场具名角色）的 bonds 中已明确标出其真实姓名配偶，
 * 自动将占位条目替换为真实姓名（已存在同名则合并去重）！
 */
export function reconcileSpousePartnerPlaceholders(data) {
  const chars = Array.isArray(data?.characters) ? data.characters : [];
  if (!chars.length) return false;
  let anyChanged = false;

  const isGenderCompatibleWithSpouseKind = (candName, phKind) => {
    if (!phKind || phKind === 'spouse') return true;
    const cand = chars.find(x => x && x.name === candName);
    const cg = normalizeGender(cand?.gender || '');
    if (!cg) return true;
    if (phKind === 'husband' && cg === '女') return false;
    if (phKind === 'wife' && cg === '男') return false;
    return true;
  };

  const findRealSpouseNameFor = (ch, phKind = '') => {
    const otherNames = new Set(chars.filter(x => x && x !== ch && x.name).map(x => x.name));
    for (const b of (ch.bonds || [])) {
      if (!b || !b.targetName) continue;
      const tn = String(b.targetName).trim();
      if (!tn || tn === ch.name || isSpousePlaceholderName(tn) || isGenericUserPlaceholder(tn)) continue;
      const thirdPartyNames = new Set([...otherNames].filter(n => n !== tn));
      if (isCurrentSpouseRelationText(b.relation, thirdPartyNames) && isGenderCompatibleWithSpouseKind(tn, phKind)) return tn;
    }
    for (const other of chars) {
      if (!other || other === ch || !other.name || isSpousePlaceholderName(other.name) || isGenericUserPlaceholder(other.name)) continue;
      if (!isGenderCompatibleWithSpouseKind(other.name, phKind)) continue;
      const thirdPartyNames = new Set([...otherNames].filter(n => n !== other.name));
      for (const b of (other.bonds || [])) {
        if (!b) continue;
        const hitsCh = (b.targetId && b.targetId === ch.id) || (b.targetName && b.targetName === ch.name);
        if (hitsCh && isCurrentSpouseRelationText(b.relation, thirdPartyNames)) return other.name;
      }
    }
    return '';
  };

  for (const ch of chars) {
    if (!ch?.privateProfile || !Array.isArray(ch.privateProfile.partners) || !ch.privateProfile.partners.length) continue;
    const partners = ch.privateProfile.partners;

    for (const p of partners) {
      if (!p || !p.name) continue;
      const norm = normalizeSpousePlaceholderName(p.name);
      if (norm !== p.name) { p.name = norm; anyChanged = true; }
      const isPh = isSpousePlaceholderName(p.name);
      if (!!p.isPlaceholder !== isPh) { p.isPlaceholder = isPh; anyChanged = true; }
    }

    const realSpousePartner = partners.find(p => p && p.name && !isSpousePlaceholderName(p.name) && normalizeRelationType(p.relationType) === '夫妻');
    const phIndices = [];
    partners.forEach((p, idx) => {
      if (p && isSpousePlaceholderName(p.name)) phIndices.push(idx);
    });
    if (!phIndices.length) continue;

    const primaryKind = getSpousePlaceholderKind(partners[phIndices[0]]?.name || '');
    const resolvedName = realSpousePartner?.name || findRealSpouseNameFor(ch, primaryKind);
    if (!resolvedName) continue;

    if (realSpousePartner) {
      for (let k = phIndices.length - 1; k >= 0; k--) {
        const ph = partners[phIndices[k]];
        for (const fk of ['physiology', 'psychology', 'firstTime', 'firstDesc', 'lastTime', 'lastDesc', 'abilityRoast']) {
          if (!realSpousePartner[fk] && ph[fk]) realSpousePartner[fk] = ph[fk];
        }
        if (!isExactCountStr(realSpousePartner.count) && isExactCountStr(ph.count)) {
          realSpousePartner.count = ph.count;
        }
        partners.splice(phIndices[k], 1);
        anyChanged = true;
      }
    } else {
      const primaryPh = partners[phIndices[0]];
      primaryPh.name = resolvedName;
      primaryPh.isPlaceholder = false;
      if (!primaryPh.relationType || primaryPh.relationType === '其他') primaryPh.relationType = '夫妻';
      for (let k = phIndices.length - 1; k >= 1; k--) {
        partners.splice(phIndices[k], 1);
      }
      anyChanged = true;
    }
  }
  return anyChanged;
}

export function createEmptyPrivatePartner(ov = {}) {
  const cleanName = normalizeSpousePlaceholderName(ov.name || '');
  const isPh = isSpousePlaceholderName(cleanName);
  return {
    id: ov.id || `pp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    isPlaceholder: isPh,
    relationType: normalizeRelationType(ov.relationType || ov.relation || (isPh ? '夫妻' : '')),
    physiology: String(ov.physiology || '').trim(),
    psychology: String(ov.psychology || '').trim(),
    count: normalizeExactCount(ov.count),
    firstTime: String(ov.firstTime || '').trim(),
    firstDesc: String(ov.firstDesc || '').trim(),
    lastTime: String(ov.lastTime || '').trim(),
    lastDesc: String(ov.lastDesc || '').trim(),
    abilityRoast: String(ov.abilityRoast || '').trim(),
  };
}

export function shouldShowImmoralMark(c, settings) {
  if (!c) return false;
  if (settings && settings.showImmoralMark === false) return false;
  // 主角档案专属区分与豁免：对象再多也绝不标「背德」
  if (c.isUser || c.id === 'user') return false;
  const partners = (c.privateProfile?.partners || []).filter(p => p && p.name && !/^(无|无对象|暂无)$/.test(p.name));
  return partners.length >= 2;
}

export function hasNtrGreenCorners() {
  return false;
}

const UNEQUIPPED_TAG_RE = /^(未穿戴|已卸下|未装备|收纳|收纳中|备用|衣柜|闲置|库存|未穿)$/;
const INNER_CLOTH_RE = /(贴身|内衣|文胸|胸罩|抹胸|裹胸|肚兜|内裤|平角|三角|丁字|四角|胖次|亵裤|真空|未穿内|bra|panties|briefs|boxers|underwear|lingerie)/i;
const INNER_TOP_RE = /(贴身内衣|文胸|胸罩|抹胸|裹胸|肚兜|运动内衣|未穿内衣|bra|bustier|bralette)/i;
const BASE_TOP_RE = /(内搭|打底衫|打底衬衫|打底衬衣|打底t恤|打底背心|打底内衣|打底上衣|打底衣|吸汗背心|纯棉.*背心|白背心|黑背心|工字.*背心|速干背心|运动背心|紧身.*背心|吊带背心|贴身背心|贴身衬衣|内衬衣|汗衫|秋衣|保暖内衣|undershirt|tank.?top|base.?layer)/i;
const OUTER_VEST_RE = /(战术背心|防弹背心|防刺背心|多功能背心|机能背心|反光背心|救生背心|摄影背心|钓鱼背心|工装背心|皮背心|牛仔背心|羽绒背心|针织背心|毛衣背心|西装背心|马甲|坎肩|tactical.?vest|vest)/i;
const INNER_BOT_RE = /(贴身内裤|内裤|平角裤|平角|三角裤|三角|丁字裤|丁字|四角裤|四角|胖次|亵裤|安全裤|生理裤|衬裤|秋裤|少女短裤|女士短裤|纯棉.*打底短裤|打底短裤|未穿内裤|panties|briefs|boxers|thong|knickers)/i;
const INNER_SET_RE = /(连体内衣|情趣连体|死库水|连体泳衣|bodysuit|teddy|swimsuit)/i;
const SOCK_CLOTH_RE = /(袜|丝袜|过膝袜|及膝袜|大腿袜|长筒袜|中筒袜|短袜|连裤袜|船袜|渔网袜|堆堆袜|裸足|未穿袜|sock|stocking|tights)/i;
const SHOE_CLOTH_RE = /(鞋|靴|高跟|拖鞋|凉鞋|草鞋|木屐|赤脚|未穿鞋|shoe|boot|heel|sandal|slipper)/i;
const SLEEPWEAR_RE = /(睡裙|睡衣|睡袍|浴袍|居家连衣裙|居家裙|居家服|晨袍|寝衣|nightgown|pajama|robe)/i;

export const CLOTHING_SLOT_OPTIONS = [
  { id: 'auto',         label: '自动识别部位' },
  { id: 'outer',        label: '外套 / 披风' },
  { id: 'top',          label: '上衣' },
  { id: 'base_top',     label: '内搭 / 打底上衣' },
  { id: 'bottom',       label: '下装 / 裤裙' },
  { id: 'fullbody',     label: '连身 / 长裙 / 睡袍' },
  { id: 'apron',        label: '围裙' },
  { id: 'inner_top',    label: '贴身内衣' },
  { id: 'inner_bottom', label: '贴身内裤' },
  { id: 'inner_set',    label: '连体内衣' },
  { id: 'socks',        label: '袜类' },
  { id: 'shoes',        label: '鞋履' },
  { id: 'headwear',     label: '头饰 / 帽子' },
  { id: 'neckwear',     label: '颈饰 / 围巾' },
  { id: 'gloves',       label: '手套' },
  { id: 'accessory',    label: '饰品（可多件共存）' },
];

export const EQUIPMENT_SLOT_OPTIONS = [
  { id: 'auto',         label: '自动识别部位' },
  { id: 'weapon_2h',    label: '双手 / 双持套装武器（占满双手，不可双持）' },
  { id: 'weapon_1h',    label: '单手武器（可双持，最多 2 把）' },
  { id: 'offhand',      label: '副手 / 盾牌 / 手持工具（占 1 手）' },
  { id: 'ammo_hidden',  label: '暗器 / 弹药（不占手）' },
  { id: 'armor_body',   label: '身甲 / 护甲' },
  { id: 'armor_head',   label: '头盔 / 面甲' },
  { id: 'armor_wrist',  label: '护腕 / 护臂' },
  { id: 'armor_legs',   label: '护腿 / 护膝' },
  { id: 'armor_back',   label: '背具 / 箭袋 / 背篓' },
  { id: 'gear_misc',    label: '其他挂件（可共存）' },
];

const SLOT_LABELS = {
  outer: '外套',
  top: '上衣',
  base_top: '内搭',
  bottom: '下装',
  fullbody: '连身',
  apron: '围裙',
  inner_top: '贴身内衣',
  inner_bottom: '贴身内裤',
  inner_set: '连体内衣',
  socks: '袜类',
  shoes: '鞋履',
  headwear: '头饰',
  neckwear: '颈饰',
  gloves: '手套',
  accessory: '饰品',
  weapon_2h: '双手武器',
  weapon_1h: '单手武器',
  offhand: '副手',
  ammo_hidden: '暗器',
  armor_body: '身甲',
  armor_head: '头盔',
  armor_wrist: '护腕',
  armor_legs: '护腿',
  armor_back: '背具',
  gear_misc: '配装',
};

export function getSlotLabel(slot) {
  return SLOT_LABELS[slot] || '';
}

export function inferItemSlot(it, cat = 'clothing') {
  if (!it || typeof it !== 'object') return cat === 'equipment' ? 'gear_misc' : 'accessory';
  const explicit = String(it.slot || '').trim();
  if (explicit && explicit !== 'auto' && SLOT_LABELS[explicit]) return explicit;

  const name = String(it.name || '').trim();
  const tag = String(it.tag || '').trim();
  const desc = String(it.desc || '').trim();
  const head = `${tag} ${name}`;
  const full = `${tag} ${name} ${desc}`;

  if (cat === 'clothing') {
    const idHint = String(it.id || '').toLowerCase();
    if (INNER_SET_RE.test(head)) return 'inner_set';
    if (INNER_BOT_RE.test(head) && !/(牛仔|工装|运动|休闲|西装|皮)短裤/.test(name)) return 'inner_bottom';
    if (/短裤/.test(name) && !/(牛仔|工装|运动|休闲|皮)短裤/.test(name) && (/(panties|briefs|boxers|under)/.test(idHint) || /贴身|内裤|内穿|底裤/.test(`${tag} ${desc}`))) {
      return 'inner_bottom';
    }
    if (INNER_TOP_RE.test(head)) return 'inner_top';
    if (/内衣|贴身/.test(tag) && !/裤/.test(name) && !BASE_TOP_RE.test(name)) return 'inner_top';
    if ((SOCK_CLOTH_RE.test(head) || (/过膝|长筒|渔网/.test(head) && !/裙|裤|靴|鞋|高跟|大衣|外套|风衣|袍|衣|衫|袖|手套/.test(name))) && !/靴|鞋|高跟|裙|大衣|外套|风衣|袍/.test(name) && (!/裤/.test(name) || /连裤袜|裤袜/.test(name))) return 'socks';
    if (SHOE_CLOTH_RE.test(head)) return 'shoes';
    if (SOCK_CLOTH_RE.test(head) && !/裙/.test(name)) return 'socks';
    if (/围裙|罩裙|apron/i.test(head)) return 'apron';
    if (/(手套|手甲|露指|glove|mitten)/i.test(head)) return 'gloves';
    if (/(头饰|帽子|礼帽|贝雷帽|草帽|兜帽|鸭舌帽|发冠|头纱|发箍|hat|cap|hood|crown)/i.test(head)) return 'headwear';
    if (/(颈饰|颈环|项圈|围巾|领带|领结|丝巾|披帛|choker|scarf|tie)/i.test(head)) return 'neckwear';
    if (/(耳环|耳钉|戒指|手链|手镯|脚链|胸针|发带|发夹|发簪|眼镜|墨镜|腰链|吊坠|项链|饰品|配饰|ring|earring|bracelet|brooch)/i.test(head) && !/(裙|衣|裤|衫|袍|外套|风衣|大衣|披肩|大氅)/.test(name)) {
      return 'accessory';
    }
    // 战术背心 / 防弹背心 / 马甲 / 坎肩 优先归入 outer，避免顶掉内搭背心
    if (OUTER_VEST_RE.test(head)) return 'outer';
    // 打底衫 / 打底衬衫 / 白背心 / 速干背心 / 工字背心 归入 base_top，与 outer / top / inner_top(文胸) 四层共存
    if (BASE_TOP_RE.test(head) || (/内搭|打底/.test(tag) && !/裤|裙|袜/.test(name)) || (/背心/.test(name) && /打底|贴身|吸汗|内衬|内着/.test(desc))) {
      return 'base_top';
    }
    // 半身长裙 / 过膝长裙 / 百褶长裙 / 高腰长裙 属于下装 bottom，不与上衣互斥
    if (/(半身|过膝|及膝|高腰|百褶|包臀|伞|a字|鱼尾|直筒|牛仔|碎花半身).*长裙|过膝裙|及膝裙/i.test(name) && !/连衣|连身/.test(name)) {
      return 'bottom';
    }
    if (/(睡袍|浴袍|晨袍|连衣裙|连身|长裙|礼服|晚礼|旗袍|睡裙|居家裙|套裙|套装|和服|振袖|汉服|法袍|道袍|长袍|修女服|女仆装|制服裙|婚纱|连体|背带裤|背带裙|dress|gown|nightgown|kimono|robe)/i.test(head)) {
      return 'fullbody';
    }
    if (/(外套|风衣|大衣|夹克|开衫|披风|大氅|斗篷|披肩|西装|羽绒服|棉服|冲锋衣|白大褂|大褂|常服外套|外袍|罩袍|coat|jacket|cloak|cape|cardigan|shawl|blazer)/i.test(head)) {
      return 'outer';
    }
    if (/(下装|裤|长裤|短裤|马裤|牛仔裤|西裤|运动裤|热裤|百褶裙|半身裙|短裙|迷你裙|包臀裙|伞裙|a字裙|裙裤|pants|trousers|shorts|jeans|skirt)/i.test(head)) {
      return 'bottom';
    }
    if (/(上衣|衬衫|衬衣|毛衣|针织|卫衣|t恤|短袖|长袖|背心|吊带|罩衫|短衫|小衫|露脐|抹胸上衣|水手服上衣|hoodie|shirt|blouse|sweater|top|tee)/i.test(head)) {
      return 'top';
    }
    if (/睡衣|居家服|寝衣/i.test(head)) return 'fullbody';
    return 'accessory';
  }

  // equipment（武器装备）
  if (/(暗器|弹药|银针|毒针|飞刀|飞镖|手里剑|苦无|箭矢|弩箭|子弹|弹匣|投掷|袖箭|shuriken|needle|arrow|ammo)/i.test(head)) {
    return 'ammo_hidden';
  }
  if (/(护腕|护臂|臂铠|臂甲|手甲|护手|腕甲|bracer|gauntlet|vambrace)/i.test(head)) {
    return 'armor_wrist';
  }
  if (/(头盔|钢盔|战盔|面甲|面具|护额|helmet|helm|visor)/i.test(head)) {
    return 'armor_head';
  }
  if (/(护腿|腿甲|护膝|胫甲|战裙甲|greave|legguard)/i.test(head)) {
    return 'armor_legs';
  }
  if (/(背具|背篓|箭袋|战术背包|剑匣|剑鞘包|翼装|背包|quiver|backpack|basket)/i.test(head)) {
    return 'armor_back';
  }
  if (/(铠甲|护甲|防具|半身甲|全身甲|板甲|锁子甲|皮甲|软甲|胸甲|战甲|重甲|轻甲|防弹衣|护胸|内甲|armor|cuirass|plate|mail)/i.test(head)) {
    return 'armor_body';
  }
  if (/(盾|圆盾|塔盾|鸢盾|方盾|副手|望远镜|提灯|火把|罗盘|星盘|法典|魔导书|盾牌|shield|buckler|offhand|lantern|spyglass)/i.test(head)) {
    return 'offhand';
  }
  // 成对 / 自带双持套装武器（本身即占满双手，严禁再与其他武器双持）
  const PAIRED_DUAL_RE = /(双持武器|双持套装|成对武器|双刀|双剑|双刃|双匕|双短刃|双枪|双斧|双锤|双镰|双钩|双戟|双鞭|双拐|双节棍|双环|双刺|对剑|对刀|对匕|鸳鸯刀|鸳鸯剑|子母刃|twin.?blade|twin.?dagger|dual.?blade|dual.?sword|dual.?wield)/i;
  if (PAIRED_DUAL_RE.test(head)) {
    return 'weapon_2h';
  }
  // 清洗 desc 中描述“替换/卸下/互斥/不占双手”的说明子句，避免单手武器被误判为双手
  const cleanDescFor2h = desc.replace(/(?:自动)?(?:卸下|替换|互斥|不占)[^，,。；;！!]*/g, '');
  const fullFor2h = `${head} ${cleanDescFor2h}`;
  // 双手武器判定（占满双手，不可双持）
  const TWO_HAND_RE = /(双手|重型|大剑|巨剑|重剑|阔剑|双手剑|巨斧|双手斧|长柄斧|长枪|长矛|骑枪|长戟|画戟|长弓|大弓|反曲弓|复合弓|重弩|步枪|霰弹枪|狙击枪|冲锋枪|机枪|火铳|长法杖|双手杖|长杖|重锤|双手锤|大镰|薙刀|陌刀|斩马刀|greatsword|claymore|halberd|spear|lance|longbow|rifle|shotgun|two.?hand)/i;
  const EXPLICIT_1H_RE = /(单手|短匕|匕首|短杖|短剑|小弯镰|手斧|袖剑|配剑)/;
  if (TWO_HAND_RE.test(head)) {
    return 'weapon_2h';
  }
  if (TWO_HAND_RE.test(fullFor2h) && !EXPLICIT_1H_RE.test(head)) {
    return 'weapon_2h';
  }
  if (/(武器|兵器|剑|刀|刃|匕|斧|锤|鞭|杖|棒|棍|枪|弩|弓|镰|爪|刺|矛|戟|铳|扇|sword|dagger|axe|mace|hammer|wand|staff|pistol|revolver|sickle|whip|blade|weapon)/i.test(head)) {
    return 'weapon_1h';
  }
  return 'gear_misc';
}

export function isPairedDualWeapon(it) {
  if (!it || typeof it !== 'object') return false;
  const head = `${it.tag || ''} ${it.name || ''}`;
  return /(双持|成对|双刀|双剑|双刃|双匕|双短刃|双枪|双斧|双锤|双镰|双钩|双戟|双鞭|双拐|双节棍|双环|双刺|对剑|对刀|对匕|鸳鸯刀|鸳鸯剑|子母刃|twin|dual)/i.test(head);
}

export function getItemHandCost(it, cat = 'equipment') {
  if (cat !== 'equipment' || !it) return 0;
  const sl = inferItemSlot(it, 'equipment');
  if (sl === 'weapon_2h') return 2;
  if (sl === 'weapon_1h' || sl === 'offhand') return 1;
  return 0;
}

export function getHandSlotSummary(equipList = []) {
  const list = Array.isArray(equipList) ? equipList : [];
  const twoH = [];
  const oneH = [];
  const off = [];
  list.forEach((it, idx) => {
    if (!it || !isItemEquipped(it)) return;
    const sl = inferItemSlot(it, 'equipment');
    const entry = { item: it, idx, order: Number(it.equippedAt) || 0 };
    if (sl === 'weapon_2h') twoH.push(entry);
    else if (sl === 'weapon_1h') oneH.push(entry);
    else if (sl === 'offhand') off.push(entry);
  });
  oneH.sort((a, b) => (a.order - b.order) || (a.idx - b.idx));
  const used = Math.min(2, twoH.length * 2 + oneH.length + off.length);
  let mode = 'empty';
  let label = '手部 0/2（空手）';
  if (twoH.length) {
    mode = 'two_hand';
    label = isPairedDualWeapon(twoH[0].item) ? '手部 2/2（双持武器 · 不可再双持）' : '手部 2/2（双手武器）';
  } else if (oneH.length >= 2) {
    mode = 'dual_1h';
    label = '手部 2/2（双持单手）';
  } else if (oneH.length === 1 && off.length === 1) {
    mode = 'main_off';
    label = '手部 2/2（主手 + 副手）';
  } else if (oneH.length === 1) {
    mode = 'single_1h';
    label = '手部 1/2（可再双持 1 把单手或配副手）';
  } else if (off.length === 1) {
    mode = 'off_only';
    label = '手部 1/2（副手）';
  }
  return { used, max: 2, mode, label, twoH, oneH, off };
}

export function doSlotsConflict(slotA, slotB, cat = 'clothing', itemA = null, itemB = null) {
  if (!slotA || !slotB) return false;
  if (cat === 'clothing') {
    if (slotA === 'accessory' || slotB === 'accessory') return false;
    if (slotA === slotB) return true;
    const pair = new Set([slotA, slotB]);
    // 连身/长裙/睡裙/睡袍 与 上衣、下装 互斥
    if (pair.has('fullbody') && (pair.has('top') || pair.has('bottom'))) return true;
    // 连体内衣 与 贴身内衣、贴身内裤 互斥
    if (pair.has('inner_set') && (pair.has('inner_top') || pair.has('inner_bottom'))) return true;
    // 换上睡裙/居家连衣裙/睡袍时，自动卸下围裙
    const aSleep = itemA && SLEEPWEAR_RE.test(`${itemA.tag || ''} ${itemA.name || ''}`);
    const bSleep = itemB && SLEEPWEAR_RE.test(`${itemB.tag || ''} ${itemB.name || ''}`);
    if ((aSleep && slotB === 'apron') || (bSleep && slotA === 'apron')) return true;
    return false;
  }

  // equipment（武器装备）：允许 2 把 weapon_1h 双持；weapon_2h（双手/双持套装）与任何手持物互斥
  if (slotA === 'gear_misc' || slotB === 'gear_misc') return false;
  if (slotA === 'weapon_1h' && slotB === 'weapon_1h') return false;
  if (slotA === slotB) return true;
  const pair = new Set([slotA, slotB]);
  if (pair.has('weapon_2h') && (pair.has('weapon_1h') || pair.has('offhand'))) return true;
  return false;
}

export function findConflictingEquippedItems(list, targetItem, cat = 'clothing', skipIdx = -1) {
  if (!Array.isArray(list) || !targetItem) return [];
  const tSlot = inferItemSlot(targetItem, cat);

  // 武器装备的手部槽位按 2 只手容量精确计算（确保提示与实际替换 100% 一致）
  if (cat === 'equipment' && (tSlot === 'weapon_1h' || tSlot === 'weapon_2h' || tSlot === 'offhand')) {
    const equipped2H = [];
    const equipped1H = [];
    const equippedOff = [];
    list.forEach((other, idx) => {
      if (idx === skipIdx || other === targetItem || !other || !isItemEquipped(other)) return;
      const oSlot = inferItemSlot(other, 'equipment');
      const entry = { item: other, idx, slot: oSlot, order: Number(other.equippedAt) || 0 };
      if (oSlot === 'weapon_2h') equipped2H.push(entry);
      else if (oSlot === 'weapon_1h') equipped1H.push(entry);
      else if (oSlot === 'offhand') equippedOff.push(entry);
    });
    // 按装备先后排序（最早在前、最晚在后）
    equipped1H.sort((a, b) => (a.order - b.order) || (a.idx - b.idx));
    equippedOff.sort((a, b) => (a.order - b.order) || (a.idx - b.idx));

    if (tSlot === 'weapon_2h') {
      // 双手 / 成对双持武器占满双手，不可双持：卸下全部双手、单手与副手
      return [...equipped2H, ...equipped1H, ...equippedOff];
    }
    if (tSlot === 'weapon_1h') {
      const conflicts = [...equipped2H];
      if (equipped1H.length >= 2) {
        // 已双持 2 把单手武器：替换最早装备的，始终保留最多 2 把（若有异常副手也一并卸下）
        const dropCount = equipped1H.length - 1;
        conflicts.push(...equipped1H.slice(0, dropCount));
        conflicts.push(...equippedOff);
      } else if (equipped1H.length === 1 && equippedOff.length >= 1) {
        // 已持「1 单手 + 1 副手」：卸下副手，切换为双持 2 把单手武器
        conflicts.push(...equippedOff);
      }
      // 若仅持 0~1 把单手且无副手，直接双持/装备，conflicts 为空（仅含可能存在的 2H）
      return conflicts;
    }
    if (tSlot === 'offhand') {
      const conflicts = [...equipped2H, ...equippedOff];
      if (equipped1H.length >= 2) {
        // 已双持 2 把单手武器：保留主手（最早装备），卸下副手位（较晚装备）的单手武器
        conflicts.push(...equipped1H.slice(1));
      }
      return conflicts;
    }
  }

  const conflicts = [];
  list.forEach((other, idx) => {
    if (idx === skipIdx || other === targetItem || !other || !isItemEquipped(other)) return;
    const oSlot = inferItemSlot(other, cat);
    if (doSlotsConflict(tSlot, oSlot, cat, targetItem, other)) {
      conflicts.push({ item: other, idx, slot: oSlot });
    }
  });
  return conflicts;
}

let _cgEquipSeq = 1;
function nextEquipStamp() {
  return Date.now() * 100 + (_cgEquipSeq++ % 100);
}

export function enforceEquipExclusivity(list, cat = 'clothing', preferIdx = -1) {
  if (!Array.isArray(list)) return [];
  const removed = [];
  const unequipItem = (it) => {
    it.equipped = false;
    delete it.equippedAt;
    if (String(it.tag || '').trim() === '穿戴中') it.tag = '';
    removed.push(it.name);
  };

  if (preferIdx >= 0 && list[preferIdx] && isItemEquipped(list[preferIdx])) {
    const conflicts = findConflictingEquippedItems(list, list[preferIdx], cat, preferIdx);
    for (const cf of conflicts) unequipItem(cf.item);
    return removed;
  }

  // 全局去重：保留前面已穿戴的合法条目，武器装备允许最多 2 把单手武器（或 1 单手 + 1 副手），双手/成对独占双手
  const active = [];
  let handsUsed = 0;
  let has2H = false;
  let count1H = 0;
  let countOff = 0;

  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (!it || !isItemEquipped(it)) continue;
    const sl = inferItemSlot(it, cat);
    if (cat === 'equipment' && (sl === 'weapon_2h' || sl === 'weapon_1h' || sl === 'offhand')) {
      let ok = true;
      if (sl === 'weapon_2h') {
        if (handsUsed > 0 || has2H) ok = false;
        else { has2H = true; handsUsed = 2; }
      } else if (sl === 'weapon_1h') {
        if (has2H || handsUsed + 1 > 2 || count1H >= 2) ok = false;
        else { count1H++; handsUsed += 1; }
      } else if (sl === 'offhand') {
        if (has2H || countOff >= 1 || handsUsed + 1 > 2) ok = false;
        else { countOff++; handsUsed += 1; }
      }
      if (!ok) unequipItem(it);
      else active.push({ item: it, slot: sl });
      continue;
    }
    const hasConflict = active.some(a => doSlotsConflict(sl, a.slot, cat, it, a.item));
    if (hasConflict) unequipItem(it);
    else active.push({ item: it, slot: sl });
  }
  return removed;
}


export function recordPendingOutfitEvent(data, { charName, action = 'unequip', itemName = '' } = {}) {
  if (!data || typeof data !== 'object' || !charName || !itemName) return;
  if (!Array.isArray(data._pendingOutfitEvents)) data._pendingOutfitEvents = [];
  data._pendingOutfitEvents = data._pendingOutfitEvents.filter(
    (e) => !(e && e.charName === charName && e.itemName === itemName)
  );
  data._pendingOutfitEvents.push({
    charName: String(charName).trim(),
    action: action === 'preset' ? 'preset' : (action === 'equip' ? 'equip' : 'unequip'),
    itemName: String(itemName).trim(),
    at: Date.now(),
  });
  if (data._pendingOutfitEvents.length > 8) {
    data._pendingOutfitEvents = data._pendingOutfitEvents.slice(-8);
  }
}

export function toggleItemEquippedWithSlots(c, cat, idx) {
  const list = c?.inventory?.[cat];
  if (!Array.isArray(list) || !list[idx]) return { ok: false, equipped: false, replaced: [] };
  const item = list[idx];
  const nextEq = !isItemEquipped(item);
  item.equipped = nextEq;
  let replaced = [];
  if (nextEq) {
    item.equippedAt = nextEquipStamp();
    replaced = enforceEquipExclusivity(list, cat, idx);
  } else {
    delete item.equippedAt;
    if (String(item.tag || '').trim() === '穿戴中') item.tag = '';
  }
  return { ok: true, item, equipped: nextEq, replaced };
}

export function isItemEquipped(it) {
  if (!it || typeof it !== 'object') return false;
  if (typeof it.equipped === 'boolean') return it.equipped;
  return !UNEQUIPPED_TAG_RE.test(String(it.tag || '').trim());
}

function normalizeEquipBucket(list, cat = 'clothing') {
  if (!Array.isArray(list)) return [];
  const out = list.map(it => {
    if (!it || typeof it !== 'object') return it;
    const eq = isItemEquipped(it);
    let tag = String(it.tag || '').trim();
    if (tag === '穿戴中' && !eq) tag = '';
    return { ...it, tag, equipped: eq };
  });
  enforceEquipExclusivity(out, cat);
  return out;
}

// 从 desc 提取简短修饰短语，让段落描写更有质感（避免生硬截断）
function pickDescSnippet(desc, maxLen = 18) {
  const raw = String(desc || '').trim();
  if (!raw) return '';
  const segs = raw.split(/[，,。；;！!]/).map(s => s.trim()).filter(Boolean);
  for (const seg of segs) {
    if (seg.length >= 4 && seg.length <= maxLen && !/^(目前|留在|收在|叠放|挂在|备用|提取自)/.test(seg)) {
      return seg;
    }
  }
  return '';
}

function fmtWithHint(it, includeDesc = true) {
  if (!it) return '';
  const nm = String(it.name || '').trim();
  if (!includeDesc) return nm;
  const sn = pickDescSnippet(it.desc, 14);
  if (!sn || sn.includes(nm) || nm.includes(sn)) return nm;
  // 若短语自带“的”字或适合做定语则前置，否则后置简述
  if (/^(及膝|端庄|贴身|轻薄|微透|厚实|蓬松|柔软|简约|纯棉|细棉|高腰|低跟|硬牛皮|精钢|秘银|法式|八厘米|白银|锋利|暖杏|深炭|耐走)/.test(sn)) {
    return `${sn.replace(/的$/, '')}的${nm}`;
  }
  return `${nm}（${sn}）`;
}

function hashTextSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function groupWornState(c) {
  const inv = c?.inventory || {};
  const wornCloth = (inv.clothing || []).filter(isItemEquipped);
  const wornEquip = (inv.equipment || []).filter(isItemEquipped);
  const g = {
    outer: [], top: [], base_top: [], bottom: [], fullbody: [], apron: [],
    inner_top: [], inner_bottom: [], inner_set: [],
    socks: [], shoes: [], headwear: [], neckwear: [], gloves: [], accessory: [],
    weapon_2h: [], weapon_1h: [], offhand: [], ammo_hidden: [],
    armor_body: [], armor_head: [], armor_wrist: [], armor_legs: [], armor_back: [], gear_misc: [],
    wornCloth, wornEquip,
  };
  for (const it of wornCloth) {
    const sl = inferItemSlot(it, 'clothing');
    if (g[sl]) g[sl].push(it);
    else g.accessory.push(it);
  }
  for (const it of wornEquip) {
    const sl = inferItemSlot(it, 'equipment');
    if (g[sl]) g[sl].push(it);
    else g.gear_misc.push(it);
  }
  if (g.weapon_1h.length > 1) {
    g.weapon_1h.sort((a, b) => (Number(a.equippedAt) || 0) - (Number(b.equippedAt) || 0));
  }
  g.hasSurface = !!(g.outer.length || g.top.length || g.base_top.length || g.bottom.length || g.fullbody.length || g.apron.length);
  g.innerAll = [...g.inner_set, ...g.inner_top, ...g.inner_bottom];
  g.weaponsAll = [...g.weapon_2h, ...g.weapon_1h];
  g.armorAll = [...g.armor_body, ...g.armor_head, ...g.armor_wrist, ...g.armor_legs, ...g.armor_back];
  g.isSleep = [...g.fullbody, ...g.outer, ...g.top].some(x => SLEEPWEAR_RE.test(`${x.tag || ''} ${x.name || ''}`));
  return g;
}

// 生成自然流畅的一段话描写当前着装（支持多套叙事句式 variant 轮换，绝非干巴巴的顿号名称清单）
export function composeOutfitProse(c, { variant = null, avoidText = '' } = {}) {
  if (!c) return '';
  const inv = c.inventory || {};
  const clothAll = Array.isArray(inv.clothing) ? inv.clothing : [];
  const equipAll = Array.isArray(inv.equipment) ? inv.equipment : [];
  if (!clothAll.length && !equipAll.length) return String(c.outfit || '').trim();

  const st = groupWornState(c);
  const pron = c.gender === '男' ? '他' : c.gender === '女' ? '她' : (c.name || '其');
  const nm = c.name || pron;

  const buildVariant = (vIdx) => {
    const rich = vIdx % 2 === 0;
    const f = (arr, useRich = rich) => arr.map(x => fmtWithHint(x, useRich)).join('与');
    const fn = (arr) => arr.map(x => x.name).join('与');
    const sents = [];

    // 1. 主体衣着层次
    if (!st.wornCloth.length) {
      const nudeLines = [
        `${pron}此刻褪去了身上全部衣物，未着寸缕，全身肌肤毫无遮掩地展露在外。`,
        `${nm}当前身上未穿戴任何服饰与鞋袜，处于完全赤裸的状态。`,
        `此刻${pron}一身衣物皆已卸下，不着片缕，仅以原本的身姿示人。`,
      ];
      sents.push(nudeLines[vIdx % nudeLines.length]);
    } else if (!st.hasSurface && st.innerAll.length) {
      const innerStr = f(st.innerAll, true);
      const lines = [
        `${pron}卸去了全部外装，此刻仅着${innerStr}，贴身布料勾勒出清晰的身形轮廓。`,
        `外衣与裤裙均未穿戴，${nm}只留了${innerStr}护身，显得格外轻薄私密。`,
        `${pron}身上未披外衫，单穿着${innerStr}，大部分肌肤都露在空气之中。`,
      ];
      sents.push(lines[vIdx % lines.length]);
    } else if (st.hasSurface) {
      const pieces = [];
      if (st.fullbody.length) {
        if (st.outer.length) {
          pieces.push(vIdx === 1
            ? `${nm}身着${f(st.fullbody)}，外头披了一件${fn(st.outer)}`
            : `${pron}外罩${f(st.outer)}，内里穿着一袭${f(st.fullbody, vIdx !== 2)}`);
        } else {
          pieces.push(vIdx === 1
            ? `${nm}单穿一袭${f(st.fullbody)}，线条利落而完整`
            : `${pron}身着${f(st.fullbody)}`);
        }
        if (st.apron.length) pieces.push(`腰间系着${fn(st.apron)}`);
      } else {
        if (st.outer.length && st.top.length) {
          const baseHint = st.base_top.length ? `（里衬${fn(st.base_top)}）` : '';
          pieces.push(vIdx === 1
            ? `${nm}上身以${fn(st.top)}打底${baseHint}，外搭${f(st.outer)}`
            : `${pron}外罩${f(st.outer)}，内搭${f(st.top, vIdx === 0)}${baseHint}`);
        } else if (st.outer.length && st.base_top.length) {
          pieces.push(vIdx === 1
            ? `${nm}内穿${f(st.base_top, false)}，外罩${f(st.outer)}`
            : `${pron}外罩${f(st.outer)}，内搭${f(st.base_top, vIdx === 0)}`);
        } else if (st.outer.length) {
          const underTop = st.inner_top.length ? `，内里贴身穿着${fn(st.inner_top)}` : '，内侧未套上衣';
          pieces.push(`${pron}身披${f(st.outer)}${underTop}`);
        } else if (st.top.length && st.base_top.length) {
          pieces.push(vIdx === 1
            ? `${nm}上身穿着${f(st.top)}，内里以${fn(st.base_top)}打底`
            : `${pron}上身穿着${f(st.top)}，内衬${fn(st.base_top)}`);
        } else if (st.top.length) {
          pieces.push(`${pron}上身穿着${f(st.top)}`);
        } else if (st.base_top.length) {
          pieces.push(`${pron}上身单穿着${f(st.base_top)}`);
        }
        if (st.apron.length) pieces.push(`身前系着${f(st.apron, vIdx === 2)}`);
        if (st.bottom.length) {
          pieces.push(`下身搭配${f(st.bottom, vIdx !== 1)}`);
        } else {
          pieces.push('下身未穿外裤或裙装');
        }
      }
      const extras = [...st.headwear, ...st.neckwear, ...st.gloves, ...st.accessory];
      if (extras.length) pieces.push(`并点缀着${fn(extras)}`);
      sents.push(pieces.join('，') + '。');
    }

    // 2. 鞋袜描写（仅在非全裸时单独展开）
    if (st.wornCloth.length) {
      if (st.socks.length && st.shoes.length) {
        const footLines = [
          `腿足间穿着${f(st.socks, vIdx !== 1)}，脚踏${f(st.shoes, vIdx === 0)}。`,
          `脚上套着${fn(st.socks)}，外配${f(st.shoes, true)}，行止稳当。`,
          `足下以${f(st.socks, true)}衬底，蹬着一双${fn(st.shoes)}。`,
        ];
        sents.push(footLines[vIdx % footLines.length]);
      } else if (st.socks.length && !st.shoes.length) {
        sents.push(`双脚未穿鞋履，只套着${f(st.socks, true)}轻踏地面。`);
      } else if (!st.socks.length && st.shoes.length) {
        sents.push(`未着袜子，以裸足直接穿着${f(st.shoes, true)}。`);
      } else if (st.hasSurface || st.innerAll.length) {
        sents.push(`双足未着鞋袜，赤脚露在外头。`);
      }
    }

    // 3. 贴身衣物层（当有外装时补充）
    if (st.hasSurface) {
      const innerForLine = (!st.top.length && !st.base_top.length && !st.fullbody.length && st.outer.length)
        ? [...st.inner_set, ...st.inner_bottom]
        : st.innerAll;
      if (innerForLine.length) {
        const innerLines = [
          `衣物之下贴身穿着${f(innerForLine, vIdx === 2)}。`,
          `内层贴身搭配着${fn(innerForLine)}，隐没于外装之下。`,
          `贴身内衬选用${f(innerForLine, true)}。`,
        ];
        sents.push(innerLines[vIdx % innerLines.length]);
      } else if (!st.innerAll.length) {
        sents.push(`外装之内未穿任何贴身内衣裤，处于真空状态。`);
      }
    }

    // 4. 武器与护具装备
    if (st.wornEquip.length) {
      const eqParts = [];
      if (st.armor_body.length) eqParts.push(`身上披挂着${f(st.armor_body, vIdx !== 2)}`);
      const subArmor = [...st.armor_head, ...st.armor_wrist, ...st.armor_legs, ...st.armor_back];
      if (subArmor.length) eqParts.push(`配戴${fn(subArmor)}`);
      if (st.weapon_2h.length) {
        const w2 = st.weapon_2h[0];
        eqParts.push(isPairedDualWeapon(w2) ? `双手成对执持${f(st.weapon_2h, true)}` : `双手执持${f(st.weapon_2h, true)}`);
      } else if (st.weapon_1h.length >= 2) {
        const [mh, oh] = st.weapon_1h;
        eqParts.push(vIdx === 1
          ? `左右手双持${mh.name}与${oh.name}`
          : `主手握着${fmtWithHint(mh, vIdx === 0)}、副手双持着${oh.name}`);
      } else if (st.weapon_1h.length && st.offhand.length) {
        eqParts.push(`主手握着${fn(st.weapon_1h)}、副手携带着${fn(st.offhand)}`);
      } else if (st.weapon_1h.length) {
        eqParts.push(`随身装备着${f(st.weapon_1h, vIdx === 0)}`);
      }
      else if (st.offhand.length) eqParts.push(`手边携有${f(st.offhand, true)}`);
      if (st.ammo_hidden.length) eqParts.push(`暗处藏有${fn(st.ammo_hidden)}`);
      if (st.gear_misc.length) eqParts.push(`并附带${fn(st.gear_misc)}`);
      sents.push(eqParts.join('，') + '。');
    } else if ((inv.equipment || []).length > 0 && st.wornCloth.length) {
      sents.push(vIdx % 2 === 0 ? `身侧未佩戴武器或护具，显得轻便松弛。` : `随身装备均已卸下收起，此刻为轻装状态。`);
    }

    return sents.join('');
  };

  if (typeof variant === 'number') return buildVariant(Math.abs(variant) % 3);
  const candidates = [buildVariant(0), buildVariant(1), buildVariant(2)];
  const baseIdx = hashTextSeed(`${c.id || ''}:${c.name || ''}:${st.wornCloth.length}:${st.wornEquip.length}`) % 3;
  if (avoidText) {
    for (let step = 1; step <= 3; step++) {
      const cand = candidates[(baseIdx + step) % 3];
      if (cand !== avoidText) return cand;
    }
  }
  return candidates[baseIdx];
}

export function composeOutfitOverview(c, opts = {}) {
  return composeOutfitProse(c, opts);
}

// 12 套差异化性格声线识别（结合 personality / title / background / name / hash）
function detectVoiceArchetype(c) {
  const nm = String(c?.name || '').trim();
  const pers = String(c?.personality || '');
  const meta = `${pers} ${c?.title || ''} ${c?.background || ''}`;

  const rules = [
    ['tsundere_cool', /(傲娇|嘴硬|外冷内热|口是心非|笨拙.*感情|别扭|冷面心软|清冷)/g, 3],
    ['flirt_sultry',  /(慵懒|魅惑|明艳|游刃有余|逗人|风情|妩媚|撩|妖娆|微醺|嘴毒.*逗)/g, 3],
    ['knight_strict', /(铁面|严苛|荣誉|骑士|军纪|刚正|肃穆|教条|守卫|誓约|一丝不苟)/g, 3],
    ['cheerful_cute', /(元气|迷糊|甜食|热心|软萌|天真|活泼|开朗|开心果|爱笑|呆萌)/g, 3],
    ['calm_scholar',  /(沉静|理智|冷静|洞察|学者|书记官|稳重|克制|谨慎|谋略|档案)/g, 2.6],
    ['shy_timid',     /(胆小|内向|羞怯|怯生|社恐|容易脸红|害羞|怕生|小心翼翼)/g, 3],
    ['wild_bold',     /(豪爽|洒脱|叛逆|暴躁|张扬|直率|热血|狂气|不羁|爽朗|火爆)/g, 3],
    ['noble_proud',   /(高傲|优雅|贵族|大小姐|少爷|矜贵|傲慢|礼仪|挑剔|华贵|伯爵|王室)/g, 2.8],
    ['dark_yandere',  /(阴郁|病娇|偏执|腹黑|危险|冷血|诡谲|阴暗|疯狂|扭曲|占有欲)/g, 3],
    ['lazy_slacker',  /(懒散|随性|咸鱼|佛系|摆烂|漫不经心|怕麻烦|散漫|嗜睡)/g, 3],
    ['gentle_warm',   /(温柔|体贴|包容|知性|贤惠|端庄|温和|慈爱|善解人意|大姐姐)/g, 2.5],
    ['stoic_rough',   /(务实|寡言|沧桑|警惕|孤僻|冷峻|雇佣兵|猎人|杀手|冷酷|沉默)/g, 2.4],
  ];

  let bestId = '';
  let bestScore = 0;
  for (const [id, re, weight] of rules) {
    const pHits = (pers.match(re) || []).length * weight * 1.4;
    const mHits = (meta.match(re) || []).length * weight * 0.6;
    const score = pHits + mHits;
    if (score > bestScore) { bestScore = score; bestId = id; }
  }
  if (bestId) return bestId;

  // 若角色暂无性格描述，按 ID/姓名哈希稳定分配不同声线，避免两个角色撞句！
  const fallbackPool = ['calm_scholar', 'gentle_warm', 'lazy_slacker', 'wild_bold', 'stoic_rough', 'noble_proud', 'shy_timid'];
  return fallbackPool[hashTextSeed(`${c?.id || ''}:${nm}`) % fallbackPool.length];
}

export function buildLocalOutfitComment(c, { avoidText = '', otherComments = [], forceRotate = false } = {}) {
  if (!c) return '';
  const st = groupWornState(c);
  const arch = detectVoiceArchetype(c);
  const usedSet = new Set((otherComments || []).map(x => String(x || '').trim()).filter(Boolean));
  if (avoidText) usedSet.add(String(avoidText).trim());

  const mainPiece = st.fullbody[0]?.name || st.outer[0]?.name || st.top[0]?.name || st.bottom[0]?.name || '这身衣服';
  const topOrOuter = st.outer[0]?.name || st.top[0]?.name || st.fullbody[0]?.name || '外衣';
  const innerOne = st.innerAll[0]?.name || '贴身衣物';
  const sockOne = st.socks[0]?.name || '袜子';
  const shoeOne = st.shoes[0]?.name || '鞋子';
  const weapOne = st.weapon_2h[0]?.name || st.weapon_1h[0]?.name || '';
  const offOne = st.weapon_1h[1]?.name || st.offhand[0]?.name || '';
  const armorOne = st.armor_body[0]?.name || '';
  const isHeavy2H = st.weapon_2h.length > 0;
  const hasRabbit = /兔|垂耳/.test(`${c.race || ''} ${c.appearance || ''}`);
  const missingBraOnly = c.gender === '女' && st.hasSurface && !st.inner_set.length && !st.inner_top.length && st.inner_bottom.length > 0;
  const missingPantyOnly = st.hasSurface && !st.inner_set.length && !st.inner_bottom.length && st.inner_top.length > 0;

  // 判定当前着装状态
  let state = 'full_dressed';
  if (!st.wornCloth.length) state = 'nude';
  else if (!st.hasSurface && st.innerAll.length) state = 'underwear_only';
  else if (st.isSleep) state = 'sleepwear';
  else if (st.hasSurface && !st.innerAll.length) state = 'commando';
  else if (missingBraOnly) state = 'no_bra';
  else if (missingPantyOnly) state = 'no_panty';
  else if (!st.bottom.length && !st.fullbody.length && (st.top.length || st.outer.length)) state = 'no_bottom';
  else if (!st.shoes.length && !st.socks.length) state = 'barefoot';
  else if (!st.shoes.length && st.socks.length) state = 'socks_only';
  else if (st.shoes.length && !st.socks.length) state = 'shoes_no_socks';
  else if (isHeavy2H) state = 'armed_2h';
  else if (weapOne && offOne) state = 'armed_dual';
  else if (!st.wornEquip.length && (c.inventory?.equipment || []).length > 0) state = 'unarmed_light';

  const banks = {
    tsundere_cool: {
      nude: [
        '喂、你把衣服全卸下来干什么？！……快把视线移开，披肩还我！',
        '别、别盯着看啊！就算是室内也不能这样一件不留……真是的，耳尖都烧起来了。',
        '哼，谁允许你胡乱收走全部衣物的？再不拿回来我可真要念霜辉屏障了！',
      ],
      underwear_only: [
        `只穿着${innerOne}也太让人难为情了……你到底还要看多久啊！`,
        `明明只剩${innerOne}了还凑这么近，……好歹把外衣先递给我吧。`,
        `这副只穿${innerOne}的样子绝不能被第四个人看见，门锁好了没有？`,
      ],
      sleepwear: [
        `${mainPiece}本来就是睡觉才穿的……布料这么薄，别趁机靠过来。`,
        `换上${mainPiece}确实轻松些，但你那是什么眼神？不许笑！`,
        `都这么晚了才换${mainPiece}，……我可不是特意穿给你看的。`,
      ],
      commando: [
        `里、里面什么贴身衣物都没穿，${mainPiece}直接磨着皮肤怪怪的……千万别让人发现！`,
        `居然把内衣内裤全收走了，走一步都提心吊胆的……你绝对是故意的吧！`,
        `一阵风吹过简直要僵住了，赶紧把贴身衣物还给我啦！`,
      ],
      no_bra: [
        `没穿文胸直接套${topOrOuter}……胸口凉飕飕的，别乱瞄！`,
        `少了一件贴身内衣总觉得站不直腰，走路都不敢迈大步了……`,
      ],
      no_panty: [
        `下、下面空落落的……穿${mainPiece}连弯腰都不敢，太羞耻了！`,
        `谁把内裤卸掉了啊？！这种状态根本没法专心看星盘！`,
      ],
      no_bottom: [
        `只穿${topOrOuter}却没穿下装算什么搭配啊！……别盯着腿看！`,
        `下摆差点遮不住了，快把裙子或裤子给我穿回去！`,
      ],
      barefoot: [
        `地板好凉……脚尖都忍不住缩起来了，怎么连袜子和鞋都卸了？`,
        `光着脚踩在地上真不自在，……别一直看我的脚啊！`,
      ],
      socks_only: [
        `只穿着${sockOne}踩在地上有点滑……别趁机盯着脚踝看。`,
        `脱掉鞋子单留${sockOne}倒是不累脚，但总觉得像偷懒一样。`,
      ],
      shoes_no_socks: [
        `没穿袜子直接蹬进${shoeOne}有点硌脚，还是配双袜子更习惯。`,
        `光脚穿${shoeOne}脚踝冷冰冰的，出门前记得把袜子找回来。`,
      ],
      armed_2h: [
        `双手握着${weapOne}虽然施法增幅惊人，但另一只手连翻笔记都没空了。`,
        `${weapOne}分量不轻，看来接下来是打算认真应付硬仗了。`,
      ],
      armed_dual: [
        `一手${weapOne}一手${offOne}，攻守倒是周全，就是稍微有点显眼。`,
        `同时拿着${weapOne}和${offOne}，仪式感快赶上正式巡查了。`,
      ],
      unarmed_light: [
        `卸下装备单穿${mainPiece}确实轻巧多了……不过真遇到麻烦你得挡在前面。`,
        `手边没带装备总觉得空空的，算了，反正现在还算安全。`,
      ],
      full_dressed: [
        `${mainPiece}配${shoeOne}还算端庄合身……绝对不是为了让你多看两眼才这样搭的。`,
        `穿戴整齐才像话，就是${sockOne}的边角待会儿得再拉平一点。`,
        `今天这套${topOrOuter}保暖又利落，${weapOne ? `带上${weapOne}也顺手，` : ''}勉强给个及格分吧。`,
      ],
    },
    flirt_sultry: {
      nude: [
        '一件不留地看个仔细？真亏你敢这样搭配……门可记得反锁好哦。',
        '哎呀，连最后一块遮羞布都替我省了？那今晚的酒钱可得翻倍算呢～',
        '这么直白地把人剥干净，接下来要是只顾着发呆，我可是会笑话你的。',
      ],
      underwear_only: [
        `只留${innerOne}在屋里晃来晃去……你是打算省掉亲手脱衣服的乐趣么？`,
        `${innerOne}的蕾丝花纹确实精致，不过只穿这个招待客人未免太犯规了吧～`,
        `眼神都直了呢，${innerOne}有这么合你胃口？`,
      ],
      sleepwear: [
        `换上${mainPiece}后滑溜溜地贴着皮肤，今晚正适合倒一杯陈酿慢慢聊。`,
        `${mainPiece}的系带松得很，稍微一扯就会散开——你可别手滑哦。`,
        `打烊后就该穿${mainPiece}窝在软椅里，谁还想端着架子呀。`,
      ],
      commando: [
        `真空套着${mainPiece}倒是很贴合曲线，就是晚风钻进来时有点刺激呢～`,
        `里头空无一物走起路来都要放轻步子，真是个坏心眼的搭配。`,
        `少了贴身衣物勒着反而痛快，就是不知道待会儿谁先移不开视线。`,
      ],
      no_bra: [
        `不戴文胸直接穿${topOrOuter}，呼吸顺畅多了，就是俯身倒酒时得小心点～`,
        `少了束缚确实慵懒，只不过某些人的目光怕是要黏上来了呢。`,
      ],
      no_panty: [
        `连内裤都不给留？穿${mainPiece}迈步的时候风一吹，心跳都快了一拍呢。`,
        `真空下阵虽说完全不留勒痕，你确定要我这样走出去？`,
      ],
      no_bottom: [
        `下装忘给了吗？只披一件${topOrOuter}，腿可全露在外面晃悠呢～`,
        `上身规矩、下身真空，这审美倒比王都那群老古董大胆多了。`,
      ],
      barefoot: [
        `光着脚踩在凉丝丝的木地板上挺惬意的，高跟鞋偶尔也该放个假。`,
        `脱了鞋袜脚背总算不酸了，顺便让你欣赏下刚涂好的酒红蔻丹？`,
      ],
      socks_only: [
        `卸了高跟鞋只留${sockOne}，站一整晚的脚踝可算喘口气了。`,
        `单穿${sockOne}踩在地毯上软绵绵的，听起来是不是很有诱惑力？`,
      ],
      shoes_no_socks: [
        `裸足直接蹬进${shoeOne}，脚背线条是勾人，就是走远路怕磨红脚跟。`,
        `省了丝袜直接踩${shoeOne}，透着点漫不经心的危险风情呢。`,
      ],
      armed_2h: [
        `让我拎着${weapOne}这种大家伙？太破坏裙摆的优雅弧度了吧。`,
        `双手扛起${weapOne}虽说威风，可腾不出手摇酒杯就有点遗憾了。`,
      ],
      armed_dual: [
        `左手${offOne}、右手${weapOne}，怎么搞得像要掀翻整条街似的？`,
        `双持${weapOne}与${offOne}倒挺气派，就是稍微累胳膊。`,
      ],
      unarmed_light: [
        `身上一点锋芒都不留，你是觉得在夜蔷薇里没人敢动我吗？`,
        `卸掉暗器轻装待客，倒也难得图个清静自在。`,
      ],
      full_dressed: [
        `${mainPiece}配${shoeOne}正合我意，既衬得出腰线，走动起来也不失格调。`,
        `这一身${topOrOuter}搭${sockOne}，足够让酒馆里半数客人忘了自己点过什么酒～`,
        `剪裁刚好、分寸拿捏得体，${st.ammo_hidden.length ? '暗处还藏着防身的小玩意，' : ''}很满意哦。`,
      ],
    },
    knight_strict: {
      nude: [
        '成何体统……即便是营房更衣休整，也绝不可如此毫无防备。',
        '身无寸缕若遇敌袭将陷入绝境，立刻取回军服与甲胄。',
        '……非礼勿视。休整完毕前，我不希望旁人随意打量。',
      ],
      underwear_only: [
        `仅着${innerOne}难登大雅之堂，若有紧急军情需立即披挂。`,
        `只留${innerOne}虽便于检视旧伤，但有失驻防军官的体面。`,
        `如此轻薄的贴身衣物绝非见客之仪，请容我先着外服。`,
      ],
      sleepwear: [
        `换上${mainPiece}暂歇片刻尚可，但佩剑仍须放在触手可及之处。`,
        `过于松软的衣物容易让人懈怠……今晚守夜前必须换回正装。`,
      ],
      commando: [
        `未着贴身内衬容易在行军中磨伤肌肤，这不符合骑士着装规制。`,
        `外服之内竟无内衬，如此草率的穿法必须立刻纠正。`,
      ],
      no_bra: [
        `缺少贴身护胸内衬，剧烈格斗时极易造成不便。`,
      ],
      no_panty: [
        `未穿内裤便着${mainPiece}实属失仪，长时间骑行更是大忌。`,
      ],
      no_bottom: [
        `下装未着便站在此处，简直违背军纪！`,
      ],
      barefoot: [
        `赤足不利于突发应对，碎石与寒霜皆可伤脚，务必尽快穿靴。`,
        `除洗浴外我极少光脚落地，战靴需随时备在脚边。`,
      ],
      socks_only: [
        `仅着${sockOne}可在营帐内暂歇，踏出房门前必须绑紧战靴。`,
        `脱下重靴让双脚透透气尚可，但警觉不可松懈。`,
      ],
      shoes_no_socks: [
        `不穿厚袜直接踏入${shoeOne}，不出五里便会磨出水泡。`,
        `行军大忌便是裸足穿靴，需立刻补上吸汗长袜。`,
      ],
      armed_2h: [
        `双手执持${weapOne}方能发挥全力破敌，${armorOne ? `${armorOne}亦已扣紧，` : ''}随时可赴前线。`,
        `${weapOne}沉稳趁手，双臂发力时毫无拖泥带水之感，这便够了。`,
        `持${weapOne}则弃盾求攻，一往无前，正合骑士誓约。`,
      ],
      armed_dual: [
        `主手${weapOne}配副手${offOne}，攻守兼备，最适合死守隘口。`,
        `${weapOne}与${offOne}相辅相成，阵型稳固，绝不会给敌人可乘之机。`,
      ],
      unarmed_light: [
        `卸下甲剑虽轻省不少，但手边无兵刃总觉得少了半分戒备。`,
        `这身${mainPiece}仅适合休沐赴会，巡防时仍须重披武装。`,
      ],
      full_dressed: [
        `衣冠整肃、${armorOne ? `${armorOne}稳固，` : ''}${weapOne ? `${weapOne}在手，` : ''}足以应对边境任何异动。`,
        `${topOrOuter}与${shoeOne}皆打理妥帖，作为表率，仪容丝毫马虎不得。`,
        `这一身虽无多余华饰，但结实耐战、进退自如，颇合心意。`,
      ],
    },
    cheerful_cute: {
      nude: [
        `呀啊！全、全光了凉飕飕的！${hasRabbit ? '耳朵都要羞得盖住脸啦！' : '快帮我把衣服拿过来呀！'}`,
        '哇啊啊不能看不能看！这样跑出去绝对会被狠狠训一顿的！',
        '呜……连一双小袜子都没留，感觉自己像被剥了壳的鸡蛋一样！',
      ],
      underwear_only: [
        `呜、只穿着${innerOne}好害羞呀，${hasRabbit ? '连尾巴都紧张得抖起来了……' : '感觉风一吹就冷飕飕的！'}`,
        `现在只穿了${innerOne}，先说好不许偷笑，我马上就换外衣啦！`,
        `虽然${innerOne}软乎乎的很舒服，但这样见人还是太不好意思了嘛～`,
      ],
      sleepwear: [
        `软绵绵的${mainPiece}最舒服啦！感觉现在就能抱着抱枕一觉睡到天亮～`,
        `换上${mainPiece}就代表今天的工作全结束咯，奖励自己一颗蜂蜜糖！`,
        `嘿嘿，${mainPiece}穿起来轻飘飘的，转个圈心情都会变好！`,
      ],
      commando: [
        `诶诶？！总觉得里面空落落的，是不是忘记穿贴身小衣服了呀……`,
        `呜哇，直接套着${mainPiece}蹭来蹭去好痒哦，快把内衣内裤找出来！`,
      ],
      no_bra: [
        `好像少穿了小文胸……跑快一点的话会觉得怪怪的呢！`,
      ],
      no_panty: [
        `呀！忘穿小内裤了！${hasRabbit ? '后腰的兔尾口还在透风呢！' : '坐下来的时候凉飕飕的！'}`,
      ],
      no_bottom: [
        `只穿${topOrOuter}忘了穿裤子！还好没直接蹦蹦跳跳出门呀！`,
      ],
      barefoot: [
        `光着脚丫哒哒哒跑起来好轻快，就是踩久了稍微有点凉、还有点怕痒呀！`,
        `赤脚踩在屋里好自由哦～不过进山采药前一定要穿好靴子！`,
      ],
      socks_only: [
        `${sockOne}踩在地板上暖烘烘的，完全不想再套鞋子出门啦！`,
        `只穿${sockOne}还能在木地板上偷偷滑一小步呢，嘿嘿～`,
      ],
      shoes_no_socks: [
        `没穿袜子直接穿${shoeOne}，脚丫子空荡荡的还有点硌脚背呢！`,
      ],
      armed_2h: [
        `哇哇！${weapOne}好大好重呀，双手一起抱才勉强举得起来！`,
      ],
      armed_dual: [
        `一手${weapOne}一手${offOne}，感觉自己像绘本里出发冒险的小勇士一样！`,
      ],
      unarmed_light: [
        `把装备都放下来好轻松呀，今天就在店里安安心心烤可可豆吧～`,
      ],
      full_dressed: [
        `今天这身${mainPiece}暖和又方便活动，${st.apron.length ? '围裙口袋还能多塞两把蜂蜜糖！' : '感觉干劲满满哒！'}`,
        `配着${sockOne}和${shoeOne}，不管跑去镇口还是后山都轻快得很～`,
        `嘿嘿，这身搭配是不是超有活力？${hasRabbit ? '后面的兔尾圆口也刚刚好不勒人！' : '照镜子都觉得开心！'}`,
      ],
    },
    calm_scholar: {
      nude: [
        '衣物全数卸下，室内炉火倒是得添两块炭，免得着凉。',
        '彻底赤裸的状态虽然毫无束缚，但若有人突然敲门会相当棘手。',
        '……既然都在整理衣柜了，至少先挑一件贴身衣物出来吧。',
      ],
      underwear_only: [
        `只留${innerOne}确实轻便透气，不过翻阅卷宗前还是把衬衫披上为妥。`,
        `单穿${innerOne}待在室内尚可，只是边境夜里降温比预想中快得多。`,
      ],
      sleepwear: [
        `换上宽松的${mainPiece}，紧绷了一整天的肩背总算能彻底放松下来。`,
        `穿${mainPiece}泡杯热茶整理手记，大概是一天里最难得的清闲。`,
      ],
      commando: [
        `少了贴身衣物隔层，${mainPiece}的面料直接贴着皮肤，行动间多少有些微妙。`,
        `真空穿着虽说省事，但保暖性与舒适度都打了折扣。`,
      ],
      no_bra: [
        `省去上身内衣后略显单薄，外层衣襟得扣严实些。`,
      ],
      no_panty: [
        `未穿内裤直接着${mainPiece}，步幅稍大便觉得不太稳妥。`,
      ],
      no_bottom: [
        `上身规整却缺了下装，这样的搭配显然无法走出房门。`,
      ],
      barefoot: [
        `赤脚踩在木地板上能清楚感到微凉，出门前别忘了补齐鞋袜。`,
        `暂时光脚放松脚掌倒也不错，前提是地面足够干净干燥。`,
      ],
      socks_only: [
        `穿着${sockOne}在室内走动安静又保暖，比套着鞋靴轻松不少。`,
        `脱鞋单留${sockOne}，踩在地板上几乎没有脚步声。`,
      ],
      shoes_no_socks: [
        `没穿袜子直接套${shoeOne}虽显利落，走远路脚跟难免磨红。`,
      ],
      armed_2h: [
        `双手执持${weapOne}虽具威慑力，却占满了双手，不太方便翻检典籍。`,
        `换上${weapOne}意味着不再掩饰戒备，看来局势比纸面记录更紧绷。`,
      ],
      armed_dual: [
        `主手${weapOne}配合副手${offOne}，兼顾防身与勘察，配置相当合理。`,
        `一手${weapOne}、一手${offOne}，实用性拉满，几乎没有多余负担。`,
      ],
      unarmed_light: [
        `卸下随身装备轻装便行，在镇上走动时也能少惹些不必要的猜忌。`,
        `不带装备配${mainPiece}，看起来就是个再普通不过的文职访客。`,
      ],
      full_dressed: [
        `${topOrOuter}耐脏又挡风，搭配${shoeOne}很适合在边境四处奔走查证。`,
        `层次分明、色调沉稳，${weapOne ? `随身带着${weapOne}也足够隐蔽顺手，` : ''}是很稳妥的日常搭配。`,
        `这套${mainPiece}剪裁利落，行动间不拖沓，穿一整天也不会觉得累赘。`,
      ],
    },
    shy_timid: {
      nude: ['呜、不要看……请至少让我找块布遮一下……', '全、全都脱掉什么的，心脏快要跳出来了……'],
      underwear_only: [`只穿${innerOne}站在这里，手都不知道该往哪儿放了……`, `好、好害羞，${innerOne}被看得一清二楚了……`],
      sleepwear: [`${mainPiece}软软的很有安全感，就是被别人看到会有点脸红……`],
      commando: [`没穿贴身衣物……走路的时候一直提心吊胆，好怕被看出来……`],
      no_bra: [`没戴内衣好不习惯，忍不住想一直抱紧双臂……`],
      no_panty: [`里面空空的……脸烫得根本不敢抬头看人……`],
      no_bottom: [`忘、忘穿下装了，请先转过身去好不好……`],
      barefoot: [`光着脚有点冷，脚趾都悄悄蜷起来了……`],
      socks_only: [`只穿着${sockOne}轻轻走路，生怕弄出一点声响……`],
      shoes_no_socks: [`没穿袜子直接穿${shoeOne}，脚踝好像有点被磨到了……`],
      armed_2h: [`${weapOne}对我来说是不是太大了点……抱得好紧张。`],
      armed_dual: [`两只手都拿满了东西，希望待会儿不会手忙脚乱……`],
      unarmed_light: [`没有沉重的装备在身，感觉呼吸都顺畅了许多。`],
      full_dressed: [
        `躲在${topOrOuter}里面觉得挺安心的，不会太引人注目就好……`,
        `这身${mainPiece}很合身，谢谢你帮我挑了这么柔和的搭配。`,
      ],
    },
    wild_bold: {
      nude: ['哈哈，够坦诚啊！不过冷风灌进来还是得披点东西才痛快！', '光溜溜的倒是毫无负担，就是没地方挂家伙事儿！'],
      underwear_only: [`单穿${innerOne}凉快是凉快，再拿杯冰酒就齐活了！`, `怎么，只留${innerOne}是想切磋摔跤吗？`],
      sleepwear: [`难得套上${mainPiece}偷个懒，比整天绷着舒服多了！`],
      commando: [`真空上阵？哈哈，够野！就是动作太大得稍微留神。`],
      no_bra: [`甩掉那玩意儿痛快多了，挥手都不带勒的！`],
      no_panty: [`空荡荡的倒挺透风，不过翻墙跃屋的时候可得小心点。`],
      no_bottom: [`喂喂，裤子呢？总不能让我下半身吹着风出门吧！`],
      barefoot: [`赤脚踩地最踏实，抓地力比什么破皮鞋都强！`],
      socks_only: [`光穿${sockOne}在屋里乱窜，差点直接漂移出去！`],
      shoes_no_socks: [`直接蹬上${shoeOne}就能冲出门，省事儿！`],
      armed_2h: [`哈哈！就得拎着${weapOne}这种分量十足的大家伙才带劲！`, `双手抄起${weapOne}，谁敢挡路直接一记劈开！`],
      armed_dual: [`一手${weapOne}一手${offOne}，今天这架势谁来都不虚！`],
      unarmed_light: [`两手空空虽说轻快，真打起来就只能靠拳头招呼了。`],
      full_dressed: [
        `${mainPiece}够结实，配${shoeOne}跑跳翻滚都不碍事，我喜欢！`,
        `这身${topOrOuter}穿起来飒得很，${weapOne ? `再拎上${weapOne}就更对味了！` : '走，出门透透气！'}`,
      ],
    },
    noble_proud: {
      nude: ['放肆……谁准你把本人的衣裙悉数撤去的？还不速速退下！', '如此失仪之态绝不可示人，把礼服取来。'],
      underwear_only: [`仅着${innerOne}绝非待客之道，哪怕面料再考究也不行。`, `你的目光未免太过放肆了，先替我把外袍披上。`],
      sleepwear: [`这件${mainPiece}的织造工艺倒还入眼，就勉强穿它就寝吧。`],
      commando: [`缺少贴身内衬简直有损体统，这种粗疏的搭配绝不能有下次。`],
      no_bra: [`省去胸衣未免太过随意，仪态可不能就此松懈。`],
      no_panty: [`荒谬……竟连内裤都未备妥，你是存心看我笑话么？`],
      no_bottom: [`上下失衡成何体统，速将下装补齐。`],
      barefoot: [`让双足直接触碰冰冷地板？至少也该铺上一层绒毯。`],
      socks_only: [`只着${sockOne}在寝室内走动尚可，切记不可踏出厅堂。`],
      shoes_no_socks: [`未配丝袜便穿${shoeOne}，终归少了两分精致。`],
      armed_2h: [`${weapOne}虽略显粗重，但倒也颇具震慑宵小的威仪。`],
      armed_dual: [`${weapOne}与${offOne}相配得宜，进退皆不失风度。`],
      unarmed_light: [`卸去沉重兵甲，方显从容气度。`],
      full_dressed: [
        `${mainPiece}的剪裁尚算配得上我的身段，${shoeOne}的成色也还过得去。`,
        `配色考究、礼数周全，这套搭配勉强称得上赏心悦目。`,
      ],
    },
    dark_yandere: {
      nude: ['呵呵……连衣服都不让我穿，是想把我永远锁在这间屋子里，只给你一个人看吗？', '这样毫无保留地摊开在你面前，你可别再把视线分给别人了哦。'],
      underwear_only: [`只穿着${innerOne}……你的心跳声，我隔这么远都听见了呢。`, `喜欢看我只留${innerOne}的样子？那我以后只在你面前这样穿好了。`],
      sleepwear: [`换上${mainPiece}了呢……今晚不许提前离开，要一直看着我睡着。`],
      commando: [`什么贴身衣物都没穿哦……要是被外人多看一眼，我就把他的眼睛遮起来。`],
      no_bra: [`贴着${topOrOuter}能感觉到体温……你要不要亲自确认一下？`],
      no_panty: [`里面空空的秘密，只有你和我两个人知道呢，呵呵。`],
      no_bottom: [`藏起我的下装，是怕我偷偷跑掉吗？放心，我哪儿也不会去。`],
      barefoot: [`光着脚走过来完全没有声音……这样就能悄悄站在你身后了。`],
      socks_only: [`只穿${sockOne}踩过地板，安静得像影子一样呢。`],
      shoes_no_socks: [`脚跟就算被${shoeOne}磨破一点也无所谓，只要是陪在你身边。`],
      armed_2h: [`握着${weapOne}的时候，清理多余的碍事者似乎会变得很容易呢。`],
      armed_dual: [`${weapOne}和${offOne}都准备好了……谁敢靠近你呢？`],
      unarmed_light: [`把利刃都收起来了哦，现在我是最温顺无害的样子。`],
      full_dressed: [
        `你替我挑的${mainPiece}，哪怕稍微有点紧我也会一直穿着的。`,
        `这身${topOrOuter}沾上了你的气息……真不想换下来呢。`,
      ],
    },
    lazy_slacker: {
      nude: ['唔……懒得找衣服了，反正被窝里暖和，先躺会儿再说。', '全脱了是省得洗衣服，就是稍微有点冷啊……'],
      underwear_only: [`只穿${innerOne}瘫着最舒服了，今天能不能不出门呀？`],
      sleepwear: [`${mainPiece}才是人类最伟大的发明，我就想穿着它过完一整个冬天。`],
      commando: [`少穿两件贴身的确实省事儿，就是稍微有点透风。`],
      no_bra: [`不戴文胸整个人都松快了，万岁～`],
      no_panty: [`唔，是不是漏穿了什么……算了，待会儿再补吧。`],
      no_bottom: [`下半身凉飕飕的，好像忘了套裤子……`],
      barefoot: [`鞋袜什么的太麻烦了，光脚最省力。`],
      socks_only: [`穿个${sockOne}刚好不冷脚，鞋子就让它在门口歇着吧。`],
      shoes_no_socks: [`懒得翻袜子了，直接套上${shoeOne}凑合一下。`],
      armed_2h: [`${weapOne}这么沉……能雇个人帮我扛着吗？`],
      armed_dual: [`两只手都被塞满了，连摸鱼喝茶都不方便。`],
      unarmed_light: [`一身轻！什么装备都不背才是正道。`],
      full_dressed: [
        `${mainPiece}穿脱方便又不勒人，及格，今天就这样糊弄过去吧。`,
        `随便套了件${topOrOuter}配${shoeOne}，能保暖不出错就行。`,
      ],
    },
    gentle_warm: {
      nude: ['哎呀，这样着实有些不好意思……室内微凉，还是先披件衣裳吧。', '别闹了，把外衣递给我，免得待会儿着凉让你担心。'],
      underwear_only: [`只穿着${innerOne}吹久了风会受寒的，我很快就换好哦。`],
      sleepwear: [`换上${mainPiece}整个人都舒缓下来了，你也早些歇息吧。`],
      commando: [`少穿了贴身衣物总觉得不太踏实，还是补全更妥帖些。`],
      no_bra: [`没穿内衣略有些单薄，好在${topOrOuter}的面料还算柔和。`],
      no_panty: [`漏了贴身内裤总有些羞窘，待会儿得悄悄换上。`],
      no_bottom: [`还少一件下装呢，能帮我把折好的裤裙递过来吗？`],
      barefoot: [`地板有些凉意，光脚站一会儿还好，久了容易受寒。`],
      socks_only: [`穿着${sockOne}走在屋里软软暖暖的，真让人安心。`],
      shoes_no_socks: [`光脚穿${shoeOne}容易磨疼脚踝，下次记得先套双棉袜。`],
      armed_2h: [`拿着${weapOne}虽然沉甸甸的，但若能护住大家，重些也无妨。`],
      armed_dual: [`${weapOne}配${offOne}十分稳妥，希望今天用不上它们。`],
      unarmed_light: [`卸下装备一身轻松，真希望每天都能像这样和平安宁。`],
      full_dressed: [
        `这身${mainPiece}素雅又舒适，搭配${shoeOne}走起路来也很柔和。`,
        `${topOrOuter}的质感很温暖，穿在身上让人心情也跟着平静下来。`,
      ],
    },
    stoic_rough: {
      nude: ['……把衣服拿来。', '毫无遮掩不是好习惯，尤其是这鬼地方。'],
      underwear_only: [`只穿${innerOne}挡不住风沙，也挡不住冷箭。`],
      sleepwear: [`${mainPiece}太软了，真有动静穿着它不好脱身。`],
      commando: [`没穿内衬，跑起来磨得慌。`],
      no_bra: [`缺了护胸，动作放不开。`],
      no_panty: [`漏了内裤，不方便。`],
      no_bottom: [`还缺条裤子。`],
      barefoot: [`地面太凉，也怕踩到碎渣。`],
      socks_only: [`屋里穿${sockOne}凑合，出门必须套靴。`],
      shoes_no_socks: [`没袜子穿${shoeOne}，脚跟撑不了半天。`],
      armed_2h: [`${weapOne}够沉、够狠，正合用。`],
      armed_dual: [`${weapOne}加${offOne}，稳妥。`],
      unarmed_light: [`手空着，不太踏实。`],
      full_dressed: [
        `${topOrOuter}耐磨耐脏，${weapOne ? `${weapOne}顺手，` : ''}够用了。`,
        `不挑花哨，${mainPiece}配${shoeOne}能扛住风雪就行。`,
      ],
    },
  };

  const bank = banks[arch] || banks.calm_scholar;
  const pool = (bank[state] && bank[state].length) ? bank[state] : bank.full_dressed;
  const seedBase = hashTextSeed(`${c.id || ''}:${c.name || ''}:${state}:${mainPiece}:${weapOne}:${forceRotate ? Math.random() : ''}`);

  // 优先挑一条既不等于上次评价、也不与其他角色撞句的评价
  for (let i = 0; i < pool.length; i++) {
    const cand = pool[(seedBase + i) % pool.length];
    if (!usedSet.has(cand)) return cand;
  }

  // 若该桶仅 1-2 条且全部撞句，自动微调融入角色独有物品/身份后缀以确保唯一
  const picked = pool[seedBase % pool.length];
  if (avoidText && picked === avoidText && pool.length > 1) {
    return pool[(pool.indexOf(avoidText) + 1) % pool.length];
  }
  return picked;
}

export function getRelatedCommenters(character, allCharacters = []) {
  if (!character) return [];
  const map = new Map();
  const byId = new Map((allCharacters || []).map(x => [x.id, x]));
  const byName = new Map((allCharacters || []).map(x => [x.name, x]));

  const register = (targetName, targetId, bond, reverse = false) => {
    const nm = String(targetName || '').trim();
    if (!nm || nm === character.name) return;
    const obj = byId.get(targetId) || byName.get(nm) || null;
    if (obj && obj.id === character.id) return;
    const key = obj?.id || nm;
    const prev = map.get(key);
    const info = {
      id: obj?.id || targetId || '',
      name: obj?.name || nm,
      avatar: obj?.avatar || '',
      personality: obj?.personality || prev?.personality || '',
      relation: (!reverse && bond?.relation) ? bond.relation : (prev?.relation || bond?.relation || '相识'),
      category: (!reverse && bond?.category) ? bond.category : (prev?.category || bond?.category || 'neutral'),
      affinity: bond?.affinity ?? prev?.affinity ?? 50,
      hostility: bond?.hostility ?? prev?.hostility ?? 0,
      bondComment: (reverse && bond?.comment) ? bond.comment : (prev?.bondComment || bond?.comment || ''),
    };
    map.set(key, info);
  };

  for (const b of character.bonds || []) register(b.targetName, b.targetId, b, false);
  for (const other of allCharacters || []) {
    if (!other || other.id === character.id) continue;
    for (const b of other.bonds || []) {
      if (b.targetId === character.id || b.targetName === character.name) {
        register(other.name, other.id, b, true);
      }
    }
  }
  return Array.from(map.values());
}

function pickRandomCommenters(character, allCharacters = []) {
  const pool = getRelatedCommenters(character, allCharacters);
  if (!pool.length) return [];
  const arr = pool.slice();
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const maxN = Math.min(5, arr.length);
  const count = 1 + Math.floor(Math.random() * maxN);
  return arr.slice(0, count);
}

function buildMockCommentText(cm, authorChar, diary) {
  const title = diary?.title || '这篇手记';
  const tags = diary?.moods || [];
  const stamps = ['深夜翻到', '页边批注', '次日清晨', '路过偷看', '折角留痕'];
  const timeLabel = stamps[Math.floor(Math.random() * stamps.length)];

  const presetsByName = {
    '林澈': [
      '原来那天晚上的细节你全记下来了……下次我会提前说清楚，不再让你多想。',
      '字迹工整得像观测报告，偏偏最后一段泄了底。放心，这页我不会往外说。',
      `看到《${title}》差点笑出声——好吧，下次一定记得少放半勺糖。`,
    ],
    '雪莉尔': [
      '这、这种私密的事怎么能写得这么直白……看完以后耳朵都发烫了。',
      '哼，别把我想得那么小气。……不过下次如果真遇到麻烦，记得第一时间告诉我。',
      '通篇都在说风凉话，字里行间倒是诚实得很。',
    ],
    '绯夜': [
      '哎呀呀，真是一篇甜酸交织的小秘密呢～要拿这页换一杯夜蔷薇的陈酿吗？',
      '嘴上端着架子，笔尖却诚实得要命，越看越让人想逗一逗呢。',
      '写得挺热闹嘛，怎么没把我在酒馆门口那句玩笑也抄进去？',
    ],
    '莱因哈特': [
      '私人手记本不该随意摊放。……若内容涉及星潮异动，务必及时上报驻防队。',
      '字句虽杂，但立场尚算清醒。少做无谓的试探，守好本分即可。',
      '哼，满纸都是对我的偏见。不过我也没指望从这里听到什么好话。',
    ],
    '米拉': [
      '呜哇！感觉读到了不得了的心里话！我我我保证绝对不会告诉别人的！',
      '看着看着嘴角就忍不住翘起来了～明天多烤一罐肉桂可可豆送过去加油！',
      '是不是有点太累啦？晚上记得早点盖好被子睡一觉呀！',
    ],
  };

  const bank = presetsByName[cm.name];
  if (bank) {
    return { content: bank[Math.floor(Math.random() * bank.length)], timeLabel };
  }

  let content;
  if (cm.category === 'enemy' || (cm.hostility || 0) >= 60) {
    content = '写得倒是一副委屈模样，别以为我会因为几行日记就放松对你的警惕。';
  } else if (cm.category === 'love' || (cm.affinity || 0) >= 80) {
    content = '原来你心里是这么想的……早知道就不偷偷翻开了，害我心跳也跟着乱了半拍。';
  } else if (tags.includes('spicy')) {
    content = `这篇吐槽火药味好重啊，不过确实像「${authorChar.name}」平时会说的话。`;
  } else if (tags.includes('bitter') || tags.includes('sour')) {
    content = '别一个人闷在纸上写这些酸涩的话，真难受的时候随时来找我聊聊。';
  } else {
    content = `意外看到了「${authorChar.name}」平时不露出来的一面，莫名觉得挺真实的。`;
  }
  return { content, timeLabel };
}

function normalizeDiaryComments(rawComments, commenters, allCharacters = []) {
  const list = Array.isArray(rawComments) ? rawComments : [];
  const byName = new Map((allCharacters || []).map(x => [x.name, x]));
  const cmByName = new Map((commenters || []).map(x => [x.name, x]));
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const authorName = String(item.authorName || item.name || item.author || '').trim();
    const content = String(item.content || item.comment || item.text || '').trim();
    if (!authorName || !content || seen.has(authorName)) continue;
    seen.add(authorName);
    const cm = cmByName.get(authorName);
    const ch = byName.get(authorName);
    out.push({
      id: item.id || `dcm_${Date.now().toString(36)}_${out.length}_${Math.random().toString(36).slice(2, 5)}`,
      authorId: item.authorId || cm?.id || ch?.id || '',
      authorName,
      relation: String(item.relation || cm?.relation || '相识').trim(),
      category: item.category || cm?.category || 'neutral',
      content,
      timeLabel: String(item.timeLabel || '页边批注').trim(),
    });
    if (out.length >= 5) break;
  }
  return out;
}

export function createEmptyCharacter(overrides = {}) {
  const isUser = !!overrides.isUser || overrides.id === 'user';
  const id = overrides.id || (isUser ? 'user' : `char_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`);

  const legacyBody = overrides.body && typeof overrides.body === 'object' ? overrides.body : {};
  const fallbackAppearance = [legacyBody.face, legacyBody.physique].filter(Boolean).join('；');

  const rawPs = overrides.powerSystem && typeof overrides.powerSystem === 'object' ? overrides.powerSystem : {};
  const rawPriv = overrides.privateProfile && typeof overrides.privateProfile === 'object' ? overrides.privateProfile : {};
  const rawPrivBody = rawPriv.body && typeof rawPriv.body === 'object' ? rawPriv.body : {};

  return {
    id,
    isUser,
    name: overrides.name || (isUser ? '旅者' : ''),
    aliases: normalizeAliasesString(overrides.aliases || ''),
    archived: !isUser && overrides.archived === true,
    isDead: !isUser && (overrides.isDead === true || overrides.status === 'dead'),
    deathCause: !isUser ? String(overrides.deathCause || '').trim().slice(0, 120) : '',
    deathTime: !isUser ? String(overrides.deathTime || '').trim().slice(0, 48) : '',
    offscreen: normalizeOffscreenState(overrides.offscreen),
    title: overrides.title || '',
    avatar: overrides.avatar || '',
    accentColor: overrides.accentColor || (isUser ? '#f6d89c' : ''),
    gender: normalizeGender(overrides.gender), // 未知留空，绝不默认女
    age: overrides.age || '',
    height: overrides.height || '',
    race: overrides.race || '',
    personality: overrides.personality || '',
    innerThoughts: overrides.innerThoughts || '',
    mentalState: overrides.mentalState || '',
    powerSystem: {
      mode: rawPs.mode === 'wealth' ? 'wealth' : 'supernatural',
      systemName: rawPs.systemName || '',
      currentLevel: rawPs.currentLevel || '',
      summary: rawPs.summary || '',
      milestones: Array.isArray(rawPs.milestones)
        ? rawPs.milestones.map(m => ({
            time: String(m?.time || '').trim(),
            stage: String(m?.stage || '').trim(),
            note: String(m?.note || '').trim(),
          })).filter(m => m.time || m.stage || m.note)
        : [],
    },
    appearance: overrides.appearance || fallbackAppearance || '',
    outfit: overrides.outfit || '',
    outfitComment: overrides.outfitComment || '',
    background: overrides.background || '',
    relationsSummary: overrides.relationsSummary || '',
    fatefulEncounters: Array.isArray(overrides.fatefulEncounters)
      ? overrides.fatefulEncounters.map(e => ({
          targetName: String(e?.targetName || '').trim(),
          scene: String(e?.scene || '').trim(),
          roast: String(e?.roast || '').trim(),
        })).filter(e => e.targetName || e.scene || e.roast)
      : [],
    // 兼容保留旧 body，正面档案 UI 已剔除身体档案
    body: {
      face: '', physique: '', penis: '', feet: '', breasts: '', hips: '', vagina: '', physiology: '',
      ...legacyBody,
    },
    // 背面私密档案（粉色主题；婚恋且复数对象时四角局部渐变绿）
    privateProfile: {
      partners: Array.isArray(rawPriv.partners)
        ? rawPriv.partners.map(createEmptyPrivatePartner).filter(p => p.name && !/^(无|无对象|暂无)$/.test(p.name))
        : [],
      preferences: rawPriv.preferences || '',
      weaknesses: rawPriv.weaknesses || '',
      scent: rawPriv.scent || '',
      body: {
        nakedFull: rawPrivBody.nakedFull || '',
        breasts: rawPrivBody.breasts || legacyBody.breasts || '',
        nipples: rawPrivBody.nipples || '',
        hips: rawPrivBody.hips || legacyBody.hips || '',
        vagina: rawPrivBody.vagina || legacyBody.vagina || '',
        anus: rawPrivBody.anus || '',
        feet: rawPrivBody.feet || legacyBody.feet || '',
        penis: rawPrivBody.penis || legacyBody.penis || '',
        scrotum: rawPrivBody.scrotum || '',
      },
    },
    inventory: {
      clothing: normalizeEquipBucket(overrides.inventory?.clothing, 'clothing'),
      equipment: normalizeEquipBucket(overrides.inventory?.equipment, 'equipment'),
      items: Array.isArray(overrides.inventory?.items) ? overrides.inventory.items : [],
      props: Array.isArray(overrides.inventory?.props) ? overrides.inventory.props : [],
      skills: Array.isArray(overrides.inventory?.skills) ? overrides.inventory.skills : [],
    },
    outfitPresets: normalizeOutfitPresets(overrides.outfitPresets),
    bonds: Array.isArray(overrides.bonds) ? overrides.bonds.map(b => (b && typeof b === 'object' ? { ...b, milestones: normalizeBondMilestones(b.milestones) } : b)).filter(Boolean) : [],
    diaries: Array.isArray(overrides.diaries) ? overrides.diaries.map(d => ({ ...d, wbRecall: d?.wbRecall === true, wbKeywords: String(d?.wbKeywords || '').trim(), worldTime: String(d?.worldTime || '').trim(), comments: Array.isArray(d?.comments) ? d.comments.slice(0, 5) : [] })) : [],
    updatedAt: overrides.updatedAt || Date.now(),
  };
}

export function createDemoData(userName = '林澈') {
  return {
    version: CHAT_DATA_VERSION,
    lastSyncAt: Date.now(),
    lastSyncSource: 'demo',
    ignoredNames: {},
    characters: [
      createEmptyCharacter({
        id: 'user',
        isUser: true,
        name: userName,
        title: '星垣书记官',
        accentColor: '#f6d89c',
        gender: '男',
        age: '23岁',
        height: '181cm',
        race: '人类（星脉觉醒者）',
        personality: '沉静理智、洞察力敏锐，面对在意之人时总是不自觉放软态度',
        innerThoughts: '边境的星潮比古籍记载的来得更早……得尽快弄清雪莉尔瞒着我的事。',
        mentalState: '表面冷静克制，实则因星潮临近与旧人重逢而心绪微澜，警觉度较高。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '星脉序列',
          currentLevel: '启明二阶 · 识纹者',
          summary: '以精神力牵引星痕共鸣，擅长古语破译、情绪感知与短时灵能稳固。',
          milestones: [
            { time: '星历399年春', stage: '凡胎 → 启明一阶', note: '于王都档案院触碰残页，左腕觉醒星痕' },
            { time: '星历402年秋', stage: '启明一阶 → 启明二阶', note: '赴银松镇途中抵御星雾低语，识海扩容' },
          ],
        },
        appearance: '轮廓利落清隽，黑发微碎，眼尾略狭长，灰蓝瞳孔在灯下透着冷静微光。身着深灰长风衣时肩线平直宽阔、腰身收束修长，属于常年奔波练出的精瘦衣架子体格，手腕与锁骨骨感分明。',
        outfit: '他外罩一件及膝修身剪裁的深灰呢绒长风衣，内搭细棉府绸的银扣立领白衬衫，下身搭配深炭灰毛呢暗纹修身长裤与黑皮腰带。腿足间穿着保暖吸汗的深灰精梳棉中筒袜，脚踏略带奔波擦痕的旧皮质系带短靴；衣物之下贴身穿着简约透气的深灰纯棉平角内裤。风衣内侧暗鞘藏着秘银防身短匕，左腕束有稳固星痕波动的符文护腕。',
        outfitComment: '风衣耐脏又挡雪，内衬暗袋藏短匕刚好顺手，就是旧靴子再走一个冬天怕是要换底了。',
        background: '原王都档案院最年轻的书记官，因追查失落的《星辉典籍》残页被调往边境银松镇，与多年未见的青梅竹马雪莉尔重逢。',
        relationsSummary: '与雪莉尔是青梅竹马兼隐秘恋人；与绯夜有暧昧情报交易；与莱因哈特处于对峙。',
        fatefulEncounters: [
          { targetName: '雪莉尔', scene: '十二岁冬夜在王都孤儿院阁楼抢同一盏油灯看书，结果把灯油打翻两人一起挨罚。', roast: '明明是她先伸手抢的，挨骂时却板着脸一声不吭，耳尖红得快滴血。' },
          { targetName: '绯夜', scene: '刚到银松镇的雨夜推开夜蔷薇酒馆问路，还没开口就被塞了一杯烈酒。', roast: '这老板娘笑得像只算盘打得噼啪响的狐狸，酒钱还收得贼贵。' },
        ],
        privateProfile: {
          partners: [
            {
              name: '雪莉尔',
              relationType: '情侣',
              physiology: '精力充沛，靠近她时体温容易升高，左腕星痕会随心跳微微发烫。',
              psychology: '既怜惜又忍不住想看她强装镇定却彻底软下来的模样。',
              count: '6次',
              firstTime: '星历402年 · 初雪夜',
              firstDesc: '观测塔顶层壁炉旁，帮她压制星痕寒意时彼此情绪失控，在毛毯上生涩却极尽温柔地完成第一次。',
              lastTime: '三日前 · 深夜',
              lastDesc: '锁好档案室门后把她抱上书桌边缘，她咬着披肩边角强忍声音，最后整个人埋进怀里喘息。',
              abilityRoast: '嘴上总嫌我太折腾，实际上稍微慢一点就会自己悄悄收紧腰腿催人。',
            },
            {
              name: '洛汐',
              relationType: '情侣',
              physiology: '年少时血气方刚，彼此节奏都很急切。',
              psychology: '王都档案院时期的旧日恋情，和平分手后已无波澜。（演示：主角即使存在复数对象也不会标记「背德」）',
              count: '3次',
              firstTime: '星历400年 · 仲夏夜',
              firstDesc: '整理完王庭卷宗后的庆功夜，在学院旧宿舍窗边微醺相拥。',
              lastTime: '星历400年 · 初秋',
              lastDesc: '她远赴南境进修前的告别之夜，安静克制地温存了一次。',
              abilityRoast: '性格爽朗直率，唯一槽点是事后立刻拉着我复盘第二天要交的文献译稿。',
            },
          ],
          preferences: '喜欢缓慢亲吻耳尖与锁骨，偏好在安静半暗的室内观察对方隐忍动情的表情。',
          weaknesses: '后颈与左腕星痕处极为敏感，被轻声唤名字时会瞬间失去克制。',
          scent: '冷冽雪松木混着旧纸墨香，动情后透出温热麝香气息。',
          body: {
            nakedFull: '脱去风衣后可见匀称紧实的薄肌线条，宽肩窄腰，腹肌轮廓清晰而不显夸张，肤色偏冷白，左腕至小臂内侧有淡银色星纹。',
            penis: '修长挺拔，勃起时青筋微浮、色泽偏深红，前端饱满且硬度持久。',
            scrotum: '紧致饱满，肌肤细腻温热，随情动略微收紧上提。',
          },
        },
        inventory: {
          clothing: [
            { id: 'c1', name: '深灰呢绒长风衣', qty: 1, tag: '穿戴中', desc: '及膝修身剪裁，内衬缝有简易防风与隐匿符文' },
            { id: 'c2', name: '银扣立领白衬衫', qty: 1, tag: '穿戴中', desc: '细棉府绸材质，领口绣着档案院旧徽记' },
            { id: 'c3', name: '暗纹修身长裤与黑皮腰带', qty: 1, tag: '穿戴中', desc: '深炭灰毛呢直筒裤，配黄铜方扣旧皮带' },
            { id: 'c4', name: '深灰纯棉平角内裤', qty: 1, tag: '贴身内裤', desc: '简约无印款式，高弹透气宽腰边，贴身干爽' },
            { id: 'c5', name: '深灰精梳棉中筒袜', qty: 1, tag: '袜类', desc: '保暖吸汗罗口长袜，贴合小腿不勒痕' },
            { id: 'c6', name: '旧皮质系带短靴', qty: 1, tag: '鞋履', desc: '耐走耐磨的深棕软牛皮短靴，鞋尖略有奔波擦痕' },
            { id: 'c7', name: '深蓝休闲针织开衫', qty: 1, tag: '外套', equipped: false, desc: '留在旅馆衣柜里的宽松居家毛衣，雪夜看卷宗时常换上' },
          ],
          equipment: [
            { id: 'eq1', name: '秘银防身短匕', qty: 1, tag: '武器', desc: '藏于风衣内侧皮鞘的轻便短刃，刻有简易破雾铭文' },
            { id: 'eq2', name: '符文护腕', qty: 1, tag: '护具', desc: '戴在左腕遮掩并稳固星痕波动的旧皮护腕' },
            { id: 'eq3', name: '黄铜折叠望远镜', qty: 1, tag: '副手', slot: 'offhand', equipped: false, desc: '王都档案院配发的旧式侦察镜，可与单手短匕同时携带' },
            { id: 'eq4', name: '精钢伐木手斧', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '备用的短柄精钢手斧，可与秘银防身短匕直接双持（占 1 手）' },
            { id: 'eq5', name: '黑曜双刃', qty: 1, tag: '双持武器', slot: 'weapon_2h', equipped: false, desc: '成对锻造的暗黑短刃，本身已占满双手，不可再与其他武器或望远镜双持' },
          ],
          items: [
            { id: 'i1', name: '银松镇通行徽章', qty: 1, tag: '随身', desc: '镇长签发的夜间巡行许可' },
            { id: 'i2', name: '鎏金怀表', qty: 1, tag: '珍贵', desc: '停在午夜三点十二分的旧物' },
          ],
          props: [{ id: 'p1', name: '残缺的星辉典籍', qty: 1, tag: '绑定', desc: '会自动记录接触者秘密与羁绊的古书' }],
          skills: [
            { id: 's1', name: '古语破译', qty: 1, tag: '精通', desc: '快速解读失落纪元的文献与阵纹' },
            { id: 's2', name: '星痕共鸣', qty: 1, tag: '觉醒', desc: '短暂感知附近强烈的情绪波动' },
          ],
        },
        bonds: [
          { targetId: 'char_sheryl', targetName: '雪莉尔', relation: '青梅竹马 / 恋人', category: 'love', affinity: 88, hostility: 6, brokenAffinityLocks: [50, 60, 70, 80], affinityShieldTier: 80, comment: '明明嘴硬得要命，每次熬夜查资料时桌角都会多出一杯温热的可可。' },
          { targetId: 'char_feiye', targetName: '绯夜', relation: '酒馆情报商 / 试探', category: 'complex', affinity: 62, hostility: 24, brokenAffinityLocks: [50, 60], affinityShieldTier: 50, hostilityLocked: true, comment: '每句玩笑里大概都藏着三分真心和七分算计。' },
          { targetId: 'char_reinhard', targetName: '莱因哈特', relation: '边境骑士长 / 对峙', category: 'enemy', affinity: 22, hostility: 68, comment: '固执得像块花岗岩，总盯着我的典籍不放。' },
          { targetId: 'char_mira', targetName: '米拉', relation: '药草学徒 / 后辈', category: 'friend', affinity: 71, hostility: 0, brokenAffinityLocks: [50, 60, 70], affinityShieldTier: 50, comment: '很让人安心的小姑娘，虽然偶尔会拿错药草瓶。' },
        ],
      }),
      createEmptyCharacter({
        id: 'char_sheryl',
        name: '雪莉尔',
        title: '观测塔首席学徒',
        accentColor: '#8fcfff',
        gender: '女',
        age: '22岁',
        height: '166cm',
        race: '人类 / 微弱精灵血统',
        personality: '外冷内热、骄傲认真、嘴硬心软，面对感情异常笨拙',
        innerThoughts: '他刚才靠过来替我拂掉肩上雪花的时候，心跳声大得简直藏不住……',
        mentalState: '外在维持首席学徒的端庄清冷，内心因重逢后的亲密进展而既羞赧又患得患失。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '星象秘法（西幻环阶）',
          currentLevel: '三环高阶 · 霜星咏者',
          summary: '借银月星盘引导冰霜与星轨结界，魔力纯粹但易受寒蚀反噬。',
          milestones: [
            { time: '星历398年冬', stage: '一环 → 二环（生命层级初跃）', note: '独自完成冬至星潮校准，精神韧性翻倍' },
            { time: '星历401年夏', stage: '二环 → 三环高阶', note: '于极北裂隙封堵霜息，魔核凝成冰晶纹路' },
          ],
        },
        appearance: '白皙鹅蛋脸，银灰长发束成低马尾，浅冰蓝眼眸清冷如霜，羞窘时耳尖泛红。身穿靛蓝披肩与白衬衫短裙时身姿纤细挺拔、腰肢盈盈一握，过膝袜包裹出笔直匀称的双腿线条，整体端庄又带着少年般的利落感。',
        outfit: '她外罩观测塔制式的靛蓝鎏金滚边披肩，内搭端庄合身的白色蕾丝领衬衫，下身搭配高腰深蓝百褶短裙。双腿包裹着微透哑光的黑色丝质过膝袜，脚踏低跟复古的黑色系带小皮鞋；衣物之下贴身穿着配套的淡冰蓝蕾丝边文胸与纯棉三角内裤。手边随身携带着镶嵌极北冰晶的霜晶星咏短杖。',
        outfitComment: '观测塔的制式穿搭还算端庄保暖，就是百褶裙配过膝袜在雪风里还是稍微有点凉……绝对不是为了让他觉得好看才一直穿的。',
        background: '与主角在王都孤儿院相识，五年前独自申请调往边境观测塔，实为暗中追查压制星痕反噬的线索。',
        relationsSummary: '与主角互许心意；对绯夜高度警惕；敬重却防备莱因哈特。',
        fatefulEncounters: [
          { targetName: userName, scene: '孤儿院阁楼争抢唯一一盏油灯，打翻灯油后被院长罚抄两百遍院规。', roast: '这人居然趁院长转身时把我的那份偷偷拿去帮我抄了一半，字还写得歪歪扭扭。' },
          { targetName: '绯夜', scene: '在镇口集市采买星砂时，被对方笑着塞了一张酒馆贵宾券。', roast: '浑身酒香和蔷薇味，说话离得太近了，让人浑身不自在。' },
        ],
        privateProfile: {
          partners: [
            {
              name: userName,
              relationType: '情侣',
              physiology: '平日体温偏低，动情后耳尖至锁骨迅速泛起樱红，敏感度极高。',
              psychology: '嘴上强撑矜持，实则极度依恋对方的体温与安抚。',
              count: '6次',
              firstTime: '星历402年 · 初雪夜',
              firstDesc: '寒蚀发作时躲进他怀里取暖，不知谁先吻了上去，紧张得攥紧了他的衬衫下摆，痛过之后只剩令人发晕的暖意。',
              lastTime: '三日前 · 深夜',
              lastDesc: '在档案室桌上被他从身后吻住耳垂，根本没力气推开，差点被窗外巡夜脚步声吓哭。',
              abilityRoast: '平时看着斯斯文文的，一到床上就格外有耐心又坏心眼，非要逼我开口求他才肯继续……',
            },
          ],
          preferences: '喜欢十指相扣的正面拥抱，偏好对方在耳边低声哄慰与温柔慢节奏。',
          weaknesses: '耳尖、后腰窝以及大腿内侧一碰就会轻颤发软。',
          scent: '清冷初雪松针味中夹着一丝极淡的热可可奶香。',
          body: {
            nakedFull: '通体肌肤如冷玉般白皙细腻，肩胛骨小巧精致，腰臀过渡柔和流畅，动情时胸口与膝盖会透出浅淡粉晕。',
            breasts: '大小匀称挺翘（约 C 罩杯），形状圆润饱满，手感柔软微凉。',
            nipples: '娇小淡樱粉色，遇冷或被轻捻后会迅速挺立变深。',
            hips: '紧致微翘，线条轻盈流畅，掌心按压时会微微泛红。',
            vagina: '粉嫩紧致，羞怯时依然极易湿润，褶皱细腻敏感，包容感极强。',
            anus: '未曾开发，紧闭呈浅淡粉褐色，稍微触碰便会羞窘夹紧。',
            feet: '36码纤巧玉足，足弓优美纤细，脚趾圆润泛着淡粉，褪去黑色过膝袜后透着微凉细腻的雪白肌肤与淡淡暖香。',
          },
        },
        inventory: {
          clothing: [
            { id: 'sc1', name: '靛蓝鎏金滚边披肩', qty: 1, tag: '穿戴中', desc: '观测塔制式毛呢披肩，绣有星轨暗纹' },
            { id: 'sc2', name: '白色蕾丝领衬衫', qty: 1, tag: '穿戴中', desc: '端庄合身的细棉长袖衬衫，领口与袖口饰小蕾丝' },
            { id: 'sc3', name: '深蓝百褶短裙', qty: 1, tag: '穿戴中', desc: '高腰及膝上三寸，走动时裙摆轻盈利落' },
            { id: 'sc4', name: '淡冰蓝蕾丝边文胸', qty: 1, tag: '贴身内衣', desc: '纯棉薄杯款，罩杯边缘缀一圈细巧白蕾丝与小蝴蝶结' },
            { id: 'sc5', name: '淡冰蓝纯棉三角内裤', qty: 1, tag: '贴身内裤', desc: '与文胸配套，轻软透气，裤腰前侧有同色小丝结' },
            { id: 'sc6', name: '黑色丝质过膝袜', qty: 1, tag: '袜类', desc: '微透哑光天鹅绒过膝袜，袜口贴合大腿勾勒微凹绝对领域' },
            { id: 'sc7', name: '黑色系带小皮鞋', qty: 1, tag: '鞋履', desc: '低跟圆头复古牛皮鞋，鞋跟踏在石阶上清脆利落' },
            { id: 'sc8', name: '象牙白丝质细肩带睡裙', qty: 1, tag: '睡衣', equipped: false, desc: '叠放在观测塔宿舍枕边的轻薄真丝睡裙，裙摆缀着细蕾丝' },
            { id: 'sc9', name: '白色蕾丝边及膝袜', qty: 1, tag: '袜类', equipped: false, desc: '备用纯棉白袜，穿戴时自动替换黑色丝质过膝袜' },
            { id: 'sc10', name: '银灰绒面厚呢大衣', qty: 1, tag: '外套', slot: 'outer', equipped: false, desc: '极寒雪夜才换上的及膝厚大衣，穿戴时自动替换靛蓝披肩' },
          ],
          equipment: [
            { id: 'seq1', name: '霜晶星咏短杖', qty: 1, tag: '单手武器', slot: 'weapon_1h', desc: '白银镶嵌极北冰晶的单手法杖，可增幅三环冰霜秘法' },
            { id: 'seq2', name: '银月双手长杖', qty: 1, tag: '双手武器', slot: 'weapon_2h', equipped: false, desc: '观测塔仪典用双手长法杖，装备后将自动卸下短杖' },
          ],
          items: [{ id: 'si1', name: '旧发带', qty: 1, tag: '珍藏', desc: '五年前送的淡蓝丝带' }],
          props: [{ id: 'sp1', name: '银月星盘', qty: 1, tag: '法器', desc: '用于校准星潮与释放冰霜结界' }],
          skills: [{ id: 'ss1', name: '霜辉屏障', qty: 1, tag: '精通', desc: '瞬发寒冰护盾' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '青梅竹马 / 恋人', category: 'love', affinity: 91, hostility: 8, brokenAffinityLocks: [50, 60, 70, 80, 90], affinityShieldTier: 90, comment: '一走五年连封正经信都不写，偏偏我还是拿你一点办法都没有。' },
          { targetId: 'char_feiye', targetName: '绯夜', relation: '情敌预警 / 试探', category: 'enemy', affinity: 18, hostility: 74, comment: '那只狐狸每次说话都要靠那么近。' },
          { targetId: 'char_mira', targetName: '米拉', relation: '邻居妹妹', category: 'friend', affinity: 76, hostility: 0, brokenAffinityLocks: [50, 60, 70], affinityShieldTier: 50, comment: '很乖的孩子，热可可确实煮得很好喝。' },
        ],
        diaries: [{
          id: 'demo_diary_1', title: '雪松、热可可与没送出去的伞', dateLabel: '星历402年 · 霜降夜 · 小雪',
          createdAt: '示例日记', moods: ['sour', 'sweet', 'secret'], pinned: true,
          content: '今晚的雪下得比星盘推演的早了半个小时。\n\n本来只是照例去塔底锁门，结果一抬头就看见那个家伙站在屋檐下拍风衣上的雪。五年没见，话到嘴边最后居然只憋出一句“门要锁了，还不进来”。\n\n临走前我还是偷偷往他桌角放了一杯热可可，按他以前喜欢的口味少放了半勺糖。',
          comments: [
            { id: 'dcm_demo_1', authorId: 'user', authorName: userName, relation: '青梅竹马 / 恋人', category: 'love', timeLabel: '次日清晨 · 页边批注', content: '那杯热可可我喝完了，甜度刚好。下次别站在门口装凶，进来一起烤火吧。' },
            { id: 'dcm_demo_2', authorId: 'char_mira', authorName: '米拉', relation: '邻居妹妹', category: 'friend', timeLabel: '午后路过', content: '哇——原来雪莉尔姐姐买肉桂可可豆是给前辈煮的呀！难怪还特意问我怎么控糖！' },
            { id: 'dcm_demo_3', authorId: 'char_feiye', authorName: '绯夜', relation: '情敌预警 / 试探', category: 'enemy', timeLabel: '深夜偷看', content: '五年没见就憋出一句锁门？小冰山这嘴硬的毛病，真是比陈年烈酒还有意思呢～' },
          ],
        }],
      }),
      createEmptyCharacter({
        id: 'char_feiye',
        name: '绯夜',
        title: '「夜蔷薇」酒馆老板娘',
        accentColor: '#ff9ec8',
        gender: '女',
        age: '26岁（自称）',
        height: '171cm',
        race: '神秘混血',
        personality: '慵懒从容、游刃有余、嘴毒又爱逗人，极度护短',
        innerThoughts: '有趣的小书记官，逗弄那个冰山小姑娘的反应实在太好玩了。',
        mentalState: '微醺惬意，对各路势力游刃有余，但偶有旧事阴影掠过眼底。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '影魅血脉',
          currentLevel: '觉醒中期 · 暗香织网',
          summary: '以气味与微弱幻术影响常人判断，擅长隐匿与暗器毒针。',
          milestones: [
            { time: '星历396年', stage: '血脉初醒', note: '脱离王都家族联姻后于暗巷觉醒夜视与魅息' },
            { time: '星历400年秋', stage: '初醒 → 觉醒中期', note: '执掌银松镇地下情报网，以心念凝丝侦听' },
          ],
        },
        appearance: '明艳大气，波浪酒红长发垂落肩头，右眼角一点泪痣，琥珀金瞳总带着微醺笑意。身穿酒红高开叉丝绒长裙时身材高挑曼妙、曲线极具成熟张力，腰肢纤柔而步态摇曳生姿。',
        outfit: '她身着一袭贴身收腰鱼尾剪裁的酒红高开叉丝绒长裙，臂弯与颈间点缀着黑纱披帛与鎏金颈环。高开叉裙摆下隐约透出黑色超薄蕾丝边长筒丝袜，脚踏八厘米细跟的酒红漆皮高跟鞋；内层贴身穿着法式暗纹黑色半透蕾丝聚拢文胸与系带蕾丝丁字内裤。裙摆暗袋与发簪处藏有淬麻蔷薇银针。',
        outfitComment: '开叉剪得恰到好处，既方便晃酒杯，也方便随时摸到藏在腿侧的银针——唯一麻烦的是站一整晚脚背有点酸。',
        background: '名义上是王都落魄伯爵维克托的妻子，实则分居多年、独自掌控银松镇半数地下情报网的神秘女人，三年前买下夜蔷薇酒馆。（此角色演示背面「复数对象下拉条 + 夫妻/炮友/强迫身份标注」）',
        relationsSummary: '与名义丈夫维克托维持冷淡夫妻关系；暗中与多人纠缠；与莱因哈特是旧日宿敌。',
        fatefulEncounters: [
          { targetName: userName, scene: '雨夜酒馆打烊前推门而入的湿漉漉书记官，警惕地盯着酒杯不敢喝。', roast: '像只淋湿的警觉黑猫，稍微凑近耳朵说话就能红透脖子。' },
          { targetName: '莱因哈特', scene: '五年前北境星渊溃堤后的临时审讯室，银甲骑士的剑尖抵在她喉前。', roast: '一身铁锈味和教条味，偏偏眼神比谁都藏着火。' },
        ],
        privateProfile: {
          partners: [
            {
              name: '维克托',
              relationType: '夫妻',
              physiology: '敷衍配合居多，身体始终保持几分抽离感。',
              psychology: '政治联姻下的名义丈夫，早已毫无爱意，只剩利益牵扯。',
              count: '14次',
              firstTime: '星历395年 · 新婚夜',
              firstDesc: '王都伯爵府主卧，例行公事般的礼节性圆房，全程连烛火都没熄灭。',
              lastTime: '星历399年 · 王都冬宴后',
              lastDesc: '为敷衍家族长辈在偏厅短暂应付一次，事后次日便启程返回边境。',
              abilityRoast: '急躁又自负，不到一刻钟就草草收场，还总自我感觉良好。',
            },
            {
              name: '卡尔文',
              relationType: '炮友',
              physiology: '熟悉彼此节奏，放松且容易获得身体愉悦。',
              psychology: '各取所需的地下商会搭档，绝不谈感情。',
              count: '9次',
              firstTime: '星历400年 · 交易庆功夜',
              firstDesc: '谈成北境走私航线后在酒窖微醺发生关系，干脆利落。',
              lastTime: '上月 · 满月夜',
              lastDesc: '交接完密信在二楼厢房缠绵两小时，天亮前各自离开。',
              abilityRoast: '体力尚可，懂得照顾前戏，可惜话太密，总爱在床尾谈货款分成。',
            },
            {
              name: '莱因哈特',
              relationType: '强迫',
              physiology: '抗拒中混杂着危险的战栗，事后腰侧与手腕常留青紫指痕。',
              psychology: '恨意与复杂屈辱交织，表面仍笑得讥讽，暗地记着每一笔账。',
              count: '2次',
              firstTime: '星历401年 · 暴雨搜查夜',
              firstDesc: '他借口搜查违禁星器将她按在酒馆后院书架上，无视冷笑与挣扎强行占有。',
              lastTime: '两周前 · 深夜地窖',
              lastDesc: '对峙失控后被反剪双手压在橡木桶边强迫索取，临走前连甲胄扣子都系得一丝不苟。',
              abilityRoast: '野蛮粗暴得像头失控的骑士战马，力气大得吓人，完事后又摆出那副圣洁愧疚的臭脸，真让人想捅他一刀。',
            },
          ],
          preferences: '偏爱掌控主动权、红酒助兴与带有轻微疼痛感的啃咬。',
          weaknesses: '锁骨下方泪痣对应处、腰窝以及被握住脚踝时的失衡感。',
          scent: '浓郁夜蔷薇花香混着陈年红酒与一丝微苦烟草味。',
          body: {
            nakedFull: '修长丰腴的沙漏型成熟躯体，肌肤呈温润象牙白，腰细腿长，锁骨与大腿内侧偶有暧昧红痕。',
            breasts: '丰满傲人（约 E 罩杯），自然下垂弧度极具肉感与弹性。',
            nipples: '嫣红饱满，敏感易充血，被唇舌包裹时会发出慵懒低吟。',
            hips: '圆润饱满、肉感十足，起伏曲线极富冲击力。',
            vagina: '成熟温热，花瓣色泽偏深玫瑰粉，爱液丰沛，收缩力收放自如。',
            anus: '偶有轻度挑逗但仍极紧致，色泽淡褐微粉，轻易不许人触碰。',
            feet: '37码修长白皙玉足，脚踝纤细骨感，足背线条优雅流畅，脚趾甲涂着微暗酒红蔻丹，脱下细跟高跟鞋时透着慵懒诱惑。',
          },
        },
        inventory: {
          clothing: [
            { id: 'fc1', name: '酒红高开叉丝绒长裙', qty: 1, tag: '穿戴中', desc: '贴身收腰鱼尾剪裁，开叉至大腿中上段' },
            { id: 'fc2', name: '黑纱披帛与鎏金颈环', qty: 1, tag: '穿戴中', desc: '轻薄半透黑纱搭在臂弯，颈环暗嵌微雕蔷薇纹' },
            { id: 'fc3', name: '黑色半透蕾丝聚拢文胸', qty: 1, tag: '贴身内衣', desc: '法式蔷薇暗纹蕾丝薄纱，细肩带微露成熟沟壑' },
            { id: 'fc4', name: '黑色系带蕾丝丁字内裤', qty: 1, tag: '贴身内裤', desc: '两侧细丝带蝴蝶结可轻易解开，防止高开叉长裙勒出痕迹' },
            { id: 'fc5', name: '黑色超薄蕾丝边长筒丝袜', qty: 1, tag: '袜类', desc: '硅胶防滑蕾丝袜口隐没于裙摆高开叉之下，隐约透出白皙肤色' },
            { id: 'fc6', name: '酒红漆皮细跟高跟鞋', qty: 1, tag: '鞋履', desc: '八厘米细跟尖头款，走动时在木地板上敲出慵懒节拍' },
            { id: 'fc7', name: '墨黑真丝半透睡袍', qty: 1, tag: '睡袍', equipped: false, desc: '挂在酒馆二楼屏风上的系带长睡袍，带着淡淡夜蔷薇熏香' },
          ],
          equipment: [
            { id: 'feq1', name: '淬麻蔷薇银针', qty: 12, tag: '暗器', slot: 'ammo_hidden', desc: '缝藏在长裙暗袋与发簪内的细长银针，不占双手' },
            { id: 'feq2', name: '雕花象牙柄袖剑', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '轻巧锋利的防身细剑，可与暗器同时佩戴，或再双持一把单手武器' },
            { id: 'feq3', name: '夜蔷薇双匕', qty: 1, tag: '双持武器', slot: 'weapon_2h', equipped: false, desc: '成对淬银雕花匕首，占满双手，不可再与袖剑双持（不冲突暗器）' },
          ],
          items: [{ id: 'fi1', name: '雕花烟斗', qty: 1, tag: '常用', desc: '装的是宁神蔷薇草' }],
          props: [{ id: 'fp1', name: '暗号火漆印', qty: 1, tag: '情报', desc: '调动地下信使的信物' }],
          skills: [{ id: 'fs1', name: '察言观色', qty: 1, tag: '大师', desc: '能从细微停顿判断谎言' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '有趣客人 / 交易', category: 'love', affinity: 68, hostility: 15, brokenAffinityLocks: [50, 60], affinityShieldTier: 50, comment: '耳朵后面还是红了哦。' },
          { targetId: 'char_sheryl', targetName: '雪莉尔', relation: '爱逗弄的小冰山', category: 'complex', affinity: 42, hostility: 36, comment: '护食护得像只炸毛的白猫。' },
          { targetId: 'char_reinhard', targetName: '莱因哈特', relation: '旧日仇敌', category: 'enemy', affinity: 10, hostility: 85, comment: '别踏进我酒馆后院半步。' },
        ],
        diaries: [{
          id: 'demo_diary_feiye_1', title: '打烊后的半杯陈酿', dateLabel: '星历402年 · 霜降夜 · 亥时',
          createdAt: '示例日记', moods: ['spicy', 'flirt', 'recent'], pinned: false,
          content: '今天酒馆新来的小书记官比想象中耐看。\n\n本来只是随手试探两句，结果观测塔那只银发小猫隔着两条街都能炸毛。至于后院门外那道令人讨厌的银甲影子……迟早有一天，我会连本带利讨回来。',
          comments: [
            { id: 'dcm_fy_1', authorId: 'char_sheryl', authorName: '雪莉尔', relation: '爱逗弄的小冰山', category: 'complex', timeLabel: '页边批注', content: '谁是炸毛的小猫了？！离他远一点！' },
            { id: 'dcm_fy_2', authorId: 'char_reinhard', authorName: '莱因哈特', relation: '旧日仇敌', category: 'enemy', timeLabel: '巡夜留痕', content: '收好你的地下信使，别再越界。' },
          ],
        }],
      }),
      createEmptyCharacter({
        id: 'char_reinhard',
        name: '莱因哈特',
        title: '银松驻防骑士长',
        accentColor: '#c9b8ff',
        gender: '男',
        age: '29岁',
        height: '189cm',
        race: '人类',
        personality: '铁面严苛、荣誉感极强、沉默寡言',
        innerThoughts: '若星潮失控，我必须先于议会做出决断。',
        mentalState: '高度紧绷克制，背负北境旧案的负罪感与对自身失控的深沉自厌。',
        powerSystem: {
          mode: 'supernatural',
          systemName: '圣辉骑士阶位',
          currentLevel: '四阶 · 誓约骑士长',
          summary: '以圣光斗气锻体御剑，兼具破魔威慑与重甲冲锋之力。',
          milestones: [
            { time: '星历397年', stage: '三阶 → 四阶（圣辉凝铠）', note: '北境星渊溃堤之战死守断桥三昼夜后突破' },
          ],
        },
        appearance: '英挺冷硬，浅金短发梳理得一丝不苟，左眉骨有一道淡银旧疤。披挂白银半身甲与黑色大氅时身形高大魁梧，宽厚肩背充满压迫感，站姿如标枪般笔直。',
        outfit: '他身披厚实防风的深黑骑士大氅与配剑长带，内里贴身穿着一丝不苟的白色亚麻衬衣，下身搭配修身耐磨的深黑毛呢马裤，贴身穿着深炭灰透气平角内裤。脚上套着吸汗粗纺的厚军用长袜，踏着镶铁护膝的绑腿战靴。胸前披挂白银雕纹半身骑士甲，双手执持秘银锻造的誓约长剑「霜断」。',
        outfitComment: '半身甲虽重了些，但在边境巡防绝不能贪图轻便；大氅下摆沾了雪泥，回营后需擦拭铭文。',
        background: '出身古老骑士世家，曾亲历五年前北境星渊溃堤惨案，自请驻防银松镇监视星潮异动。',
        relationsSummary: '严密监视主角；与绯夜爱恨纠缠且互相敌视；对雪莉尔略有前辈式关照。',
        fatefulEncounters: [
          { targetName: userName, scene: '镇门雪夜盘查进镇马车，一眼认出对方怀里的档案院火漆印。', roast: '王都派来的文官向来只懂纸上谈兵，但愿别拖后腿。' },
        ],
        privateProfile: {
          partners: [
            {
              name: '绯夜',
              relationType: '强迫',
              physiology: '精力惊人，理智崩断时侵略性极强。',
              psychology: '明知违背骑士誓言，事后却在悔恨与更深的执念间反复煎熬。',
              count: '2次',
              firstTime: '星历401年 · 暴雨搜查夜',
              firstDesc: '被她用北境旧事激怒，彻底失去冷静，在书架前强行压制占有。',
              lastTime: '两周前 · 深夜地窖',
              lastDesc: '追查密信线索时再度失控，事后独自在雪地站到天明。',
              abilityRoast: '哪怕在那种时候，她嘴里吐出的嘲讽也像淬毒的银针。',
            },
          ],
          preferences: '压抑过久后的绝对掌控欲，偏好将对方牢牢禁锢在怀中。',
          weaknesses: '对「誓言」「旧案」字眼极为敏感，耳后与旧疤附近抗拒被轻抚。',
          scent: '冷铁、雪松皂香与淡淡圣殿熏香。',
          body: {
            nakedFull: '极为健硕魁梧的战士体格，胸背肌肉厚实分明，肩腹交错数道淡白旧剑疤，古铜偏麦色肌肤散发灼热体温。',
            penis: '粗长硕大、极具压迫感，脉络贲张，持久力惊人。',
            scrotum: '沉甸厚实，包裹紧绷，毛发修整利落偏浅金棕色。',
          },
        },
        inventory: {
          clothing: [
            { id: 'rc1', name: '深黑骑士大氅与配剑长带', qty: 1, tag: '穿戴中', desc: '厚实防风毛呢披风，配双层铆钉皮质剑带' },
            { id: 'rc2', name: '深黑毛呢马裤', qty: 1, tag: '穿戴中', desc: '骑士团制式修身骑行长裤，膝内侧加厚防磨' },
            { id: 'rc3', name: '白色亚麻贴身衬衣', qty: 1, tag: '贴身内衣', desc: '穿在铠甲内衬缓冲摩擦，领口系扣一丝不苟' },
            { id: 'rc4', name: '深炭灰透气平角内裤', qty: 1, tag: '贴身内裤', desc: '骑士团制式棉麻混纺平角款，结实贴身利于长时间骑行' },
            { id: 'rc5', name: '厚军用粗纺长袜', qty: 1, tag: '袜类', desc: '吸汗耐磨深灰羊毛长袜，及小腿肚护踝防磨' },
            { id: 'rc6', name: '铁护膝绑腿战靴', qty: 1, tag: '鞋履', desc: '硬牛皮重装骑兵长靴，鞋头与靴筒镶有护铁' },
            { id: 'rc7', name: '深灰立领骑士常服外套', qty: 1, tag: '外套', equipped: false, desc: '休沐或赴议会时才换上的无甲礼服外套，目前挂在营房衣架' },
          ],
          equipment: [
            { id: 'req1', name: '誓约长剑「霜断」', qty: 1, tag: '双手武器', slot: 'weapon_2h', desc: '秘银锻造的双手骑士长剑，占满双手，可传导圣辉斗气破魔' },
            { id: 'req2', name: '白银雕纹半身骑士甲', qty: 1, tag: '身甲', slot: 'armor_body', desc: '精钢秘银混铸，胸甲刻有圣光加固铭文' },
            { id: 'req3', name: '破甲精钢战斧', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '沉重锋利的单手破甲战斧，可与银誓双持或配圆盾，装备时自动卸下双手剑「霜断」' },
            { id: 'req6', name: '骑士配剑「银誓」', qty: 1, tag: '单手武器', slot: 'weapon_1h', equipped: false, desc: '标准制式单手骑士剑，可与破甲精钢战斧双持（最多 2 把单手）' },
            { id: 'req4', name: '圣辉鸢形圆盾', qty: 1, tag: '副手', slot: 'offhand', equipped: false, desc: '可与单手战斧共存的精钢副手盾，与双手剑互斥' },
            { id: 'req5', name: '黑铁重装板甲', qty: 1, tag: '身甲', slot: 'armor_body', equipped: false, desc: '防寒防破魔的重型巡防胸甲，装备时自动替换白银半身甲' },
          ],
          items: [{ id: 'ri1', name: '王庭密令封筒', qty: 1, tag: '机密', desc: '尚未拆封' }],
          props: [{ id: 'rp1', name: '圣殿骑士纹章', qty: 1, tag: '信物', desc: '可调动银松镇驻防卫队的军阶印信' }],
          skills: [{ id: 'rs1', name: '圣辉剑术', qty: 1, tag: '大师', desc: '兼具破魔与威慑' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '重点监视对象', category: 'enemy', affinity: 24, hostility: 66, comment: '越是冷静的学者越难看透底牌。' },
          { targetId: 'char_feiye', targetName: '绯夜', relation: '死敌 / 隐秘纠葛', category: 'complex', affinity: 18, hostility: 90, comment: '只差一份确凿证据。' },
        ],
      }),
      createEmptyCharacter({
        id: 'char_mira',
        name: '米拉',
        title: '镇南药草铺学徒',
        accentColor: '#9ce6d4',
        gender: '女',
        age: '20岁',
        height: '158cm',
        race: '半兽人（垂耳兔）',
        personality: '元气热心、略显迷糊、最爱甜食',
        innerThoughts: '雪莉尔姐姐今天又来买肉桂可可豆啦！',
        mentalState: '轻松愉悦，正盘算着攒够钱给奶奶换一座新的烘干炉。',
        powerSystem: {
          mode: 'wealth',
          systemName: '银松镇金镑（无超凡示例）',
          currentLevel: '小康学徒 · 存款 48 金镑 6 银币',
          summary: '普通药草铺无超凡力量，此处演示普通世界观下的财富与资产节点记录。',
          milestones: [
            { time: '星历401年春', stage: '5 金镑 → 22 金镑', note: '研制出改良肉桂暖胃茶，成冬日爆款' },
            { time: '星历402年秋', stage: '22 金镑 → 48 金镑', note: '与观测塔签下长期草药与可可豆供货单' },
          ],
        },
        appearance: '圆润可爱的笑脸，暖棕微卷短发，头顶一对毛茸茸垂耳会随心情晃动。套着奶白针织毛衣与草绿碎花围裙时显得娇小软萌、肩窄腰细，整体轻快有活力。',
        outfit: '她上身穿着奶奶手织的蓬松奶白粗线针织毛衣，身前系着塞满干花与蜂蜜糖的草绿碎花围裙，下身搭配预留兔尾圆口的棕色灯芯绒短裤。双脚套着暖杏色及踝厚羊毛袜，踩着羊羔绒滚边的棕色翻毛皮短靴；内层贴身穿着雏菊刺绣奶白无钢圈棉质文胸与小碎花纯棉三角内裤。腰侧随身带着铜柄采药小弯镰。',
        outfitComment: '奶奶织的毛衣超级暖和！围裙口袋又大又能装糖果，短裤后面的兔尾圆口也刚刚好不勒人～',
        background: '土生土长的银松镇姑娘，帮奶奶打理药草铺，最擅长烘焙可可豆与调配草药茶。（此角色演示「财富模式」与背面「无对象」私密档案）',
        relationsSummary: '很崇拜主角与雪莉尔，是镇上大家的开心果。',
        fatefulEncounters: [
          { targetName: '雪莉尔', scene: '五年前帮迷路的新学徒拎着摔散的药瓶一路跑到观测塔门口。', roast: '姐姐当时板着脸说谢谢，结果悄悄往我围裙兜里塞了两颗蜂蜜糖！' },
        ],
        privateProfile: {
          partners: [], // 无对象示例
          preferences: '尚未开窍，偶尔看恋爱小说会幻想被温柔摸头和牵手。',
          weaknesses: '头顶一对垂耳根部超级怕痒，一摸就会缩起脖子。',
          scent: '暖融融的干洋甘菊、肉桂可可与阳光晒过的毛衣味。',
          body: {
            nakedFull: '娇小柔软的少女身躯，肌肤白里透粉，四肢纤细带有一点可爱的婴儿肥。',
            breasts: '小巧柔嫩，弧度青涩。',
            nipples: '淡粉娇小，未经触碰。',
            hips: '圆润小巧，尾椎处有一团蓬松白绒短兔尾。',
            vagina: '未经人事，洁净青涩。',
            anus: '未经开发。',
            feet: '35码小巧软嫩玉足，脚趾圆滚可爱、脚心微粉怕痒，常年穿着厚羊毛袜捂得暖融融的，带着淡淡草药与奶甜气息。',
          },
        },
        inventory: {
          clothing: [
            { id: 'mc1', name: '奶白粗线针织毛衣', qty: 1, tag: '穿戴中', desc: '奶奶手织的蓬松保暖毛衣，袖口微微卷起' },
            { id: 'mc2', name: '草绿碎花围裙', qty: 1, tag: '穿戴中', desc: '棉布系带围裙，前袋塞满干花、标签纸和蜂蜜糖' },
            { id: 'mc3', name: '棕色灯芯绒短裤', qty: 1, tag: '穿戴中', desc: '后腰留有方便白色兔尾穿出的小圆口' },
            { id: 'mc4', name: '奶白无钢圈花边棉质文胸', qty: 1, tag: '贴身内衣', desc: '柔软舒适的少女纯棉款式，缀有小小雏菊刺绣' },
            { id: 'mc5', name: '奶白小碎花纯棉三角内裤', qty: 1, tag: '贴身内裤', desc: '纯棉亲肤透气，后侧同样预留贴合兔尾的松紧剪裁' },
            { id: 'mc6', name: '暖杏色及踝厚羊毛袜', qty: 1, tag: '袜类', desc: '蓬松柔软的手织粗线毛袜，踩在地板上暖烘烘的' },
            { id: 'mc7', name: '棕色绒边翻毛皮短靴', qty: 1, tag: '鞋履', desc: '靴口饰一圈奶白羊羔绒滚边，防滑平底方便进山采药' },
            { id: 'mc8', name: '浅粉小兔印花居家连衣裙', qty: 1, tag: '居家服', equipped: false, desc: '收在衣箱里的软棉长袖睡裙，洗完澡后最爱换上' },
          ],
          equipment: [
            { id: 'meq1', name: '铜柄采药小弯镰', qty: 1, tag: '单手武器', slot: 'weapon_1h', desc: '锋利轻巧的小镰刀，带皮质刀套，偶尔拿来割藤蔓防身' },
            { id: 'meq2', name: '藤编采药背篓', qty: 1, tag: '背具', slot: 'armor_back', equipped: false, desc: '轻便透气的双肩药草背篓，进山采药时背上' },
          ],
          items: [{ id: 'mi1', name: '肉桂可可豆', qty: 6, tag: '食材', desc: '限定款' }],
          props: [{ id: 'mp1', name: '急救药草包', qty: 3, tag: '恢复', desc: '常备草药' }],
          skills: [{ id: 'ms1', name: '草药辨识', qty: 1, tag: '熟练', desc: '能闻出常见草药年份' }],
        },
        bonds: [
          { targetId: 'user', targetName: userName, relation: '憧憬的前辈', category: 'friend', affinity: 79, hostility: 0, brokenAffinityLocks: [50, 60, 70], affinityShieldTier: 50, comment: '说话好温柔呀！' },
          { targetId: 'char_sheryl', targetName: '雪莉尔', relation: '最喜欢的姐姐', category: 'friend', affinity: 80, hostility: 0, brokenAffinityLocks: [50, 60, 70], affinityShieldTier: 50, comment: '装凶的时候耳朵都红红的！' },
        ],
      }),
    ],
  };
}

// =========================================================================
// SillyTavern / TauriTavern 上下文与存储
// =========================================================================

// getSTContext 已由 ./host.js 统一提供并导出

export function isPreviewMode() {
  return !getSTContext() || !!window.__CG_PREVIEW_MODE__ || !!getHostWin().__CG_PREVIEW_MODE__;
}

/** 判定当前是否已真正进入某张角色卡或群聊（大厅/首页未进卡时返回 false，避免提前解析与记录人设） */
export function isInActiveChat(ctx = getSTContext()) {
  if (!ctx || isPreviewMode()) return true;
  const hasGroup = !!(ctx.groupId !== undefined && ctx.groupId !== null && String(ctx.groupId).trim() !== '');
  const rawCid = ctx.characterId;
  const cidStr = (rawCid !== undefined && rawCid !== null) ? String(rawCid).trim() : '';
  const cidNum = cidStr !== '' ? Number(cidStr) : NaN;
  const hasChar = (Number.isInteger(cidNum) && cidNum >= 0 && (!Array.isArray(ctx.characters) || !!ctx.characters[cidNum]))
    || (cidStr !== '' && Number.isNaN(cidNum));
  if (!hasChar && !hasGroup) return false;
  let chatId = '';
  try { chatId = typeof ctx.getCurrentChatId === 'function' ? String(ctx.getCurrentChatId() || '') : ''; } catch (_) {}
  if (!chatId) chatId = String(ctx.chatId || ctx.chatMetadata?.chat_id || '');
  const hasMsgs = Array.isArray(ctx.chat) && ctx.chat.length > 0;
  const hasName2 = !!(ctx.name2 && String(ctx.name2).trim());
  return !!(chatId.trim() || hasMsgs || hasName2);
}

export function createStandbyChatData() {
  return {
    version: CHAT_DATA_VERSION,
    _standby: true,
    lastSyncAt: 0,
    lastSyncSource: 'standby',
    ignoredNames: {},
    characters: [],
  };
}

export function getUserPersonaRaw(ctx = getSTContext()) {
  try {
    const p1 = ctx?.powerUserSettings?.persona_description;
    if (p1 && String(p1).trim()) return String(p1).trim();
    const selKey = ctx?.userAvatar || ctx?.powerUserSettings?.default_persona;
    const pMap = ctx?.powerUserSettings?.persona_descriptions;
    if (selKey && pMap?.[selKey]?.description) return String(pMap[selKey].description).trim();
    const domVal = getHostDoc().querySelector('#persona_description')?.value;
    if (domVal && String(domVal).trim()) return String(domVal).trim();
  } catch (_) {}
  return '';
}

export function isGenericUserPlaceholder(raw) {
  const s = String(raw ?? '').trim();
  if (!s) return true;
  return /^(?:user|you|player|protagonist|unknown|none|null|n\/a|\{\{user\}\}|<user>|你|玩家|主角|旅者|未知|未知名|未知人物|未命名|默认用户|自己)$/i.test(s);
}

export function isPlaceholderPrivateVal(raw) {
  const s = String(raw ?? '').replace(/[。．.！!？?~～…\s]+$/g, '').trim();
  if (!s) return true;
  return /^(?:暂无|暂无记录|未知|未记录|未公开|未透露|未披露|未提及|未描述|未设|未设定|未填写|未明确|保密|秘密|私密|无变化|无|无特殊|略|待补充|待完善|待定|不详|不清楚|不可见|none|null|unknown|n\/a|tbd|secret|hidden)$/i.test(s);
}

export function resolvePlayerName(ctx = getSTContext()) {
  const hw = getHostWin();
  const doc = getHostDoc();
  const pickIfReal = (v) => {
    const s = String(v ?? '').trim();
    if (!s || isGenericUserPlaceholder(s) || isInvalidCharName(s)) return '';
    return s;
  };

  // 1. 优先从人设预设正文解析 姓名/名字/Name 字段（即使 ctx.name1 为 "User" 也能取到真实姓名）
  const personaRaw = getUserPersonaRaw(ctx);
  if (personaRaw) {
    const p = parseStructuredPersona(personaRaw, '');
    const pn = pickIfReal(p.name);
    if (pn) return pn;
    const mLine = personaRaw.match(/(?:^|\n)\s*(?:【([^】\n]{1,16})】|#\s*([^\n（(：:]{1,16})|(?:姓名|名字|称呼|角色名|真名|主角名|Name)\s*[:：=]\s*([^\n,，;；/｜|（(]{1,16}))/i);
    const mHit = pickIfReal(mLine?.[1] || mLine?.[2] || mLine?.[3]);
    if (mHit && !/^(基础信息|人物设定|个人资料|人设|外貌|性格|背景|简介|设定|档案)$/.test(mHit)) return mHit;
  }

  // 2. SillyTavern Persona 映射表（powerUserSettings.personas[avatarFile] 常存真实人设名）
  try {
    const pu = ctx?.powerUserSettings;
    const avatarKey = ctx?.userAvatar || pu?.default_persona || hw?.user_avatar || '';
    if (avatarKey && pu?.personas && typeof pu.personas === 'object') {
      const hit = pickIfReal(pu.personas[avatarKey]);
      if (hit) return hit;
    }
    const selTitle = avatarKey && pu?.persona_descriptions?.[avatarKey]?.title;
    const hitTitle = pickIfReal(selTitle);
    if (hitTitle) return hitTitle;
  } catch (_) {}

  // 3. 酒馆上下文与 DOM 输入框
  const domYourName = (() => {
    try { return doc?.querySelector?.('#your_name')?.value || doc?.querySelector?.('.persona_name.selected, .avatar-container.selected .ch_name')?.textContent || ''; }
    catch (_) { return ''; }
  })();
  const cands = [ctx?.name1, ctx?.chatMetadata?.user_name, ctx?.user_name, hw?.name1, domYourName];
  for (const c of cands) {
    const hit = pickIfReal(c);
    if (hit) return hit;
  }

  // 4. 若酒馆 persona 与 name1 确实都是 "User"，尝试读取当前楼层用户消息自带的 sender name
  try {
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= Math.max(0, chat.length - 12); i--) {
      const m = chat[i];
      if (m?.is_user && !m.is_system) {
        const mn = pickIfReal(m.name);
        if (mn) return mn;
      }
    }
  } catch (_) {}

  // 5. 若用户头像文件名本身是中文实名（如 "秦默.png"），作为轻量兜底
  try {
    const av = String(ctx?.userAvatar || hw?.user_avatar || '').trim();
    if (av) {
      const base = decodeURIComponent(av.split('/').pop() || '').replace(/\.[a-z0-9]{2,5}$/i, '').trim();
      if (/^[\u4e00-\u9fa5]{2,5}$/.test(base)) {
        const hit = pickIfReal(base);
        if (hit) return hit;
      }
    }
  } catch (_) {}

  return String(ctx?.name1 || '你').trim() || '你';
}

export function getChatFingerprint(ctx = getSTContext()) {
  if (!ctx) return 'preview';
  const card = String(ctx.characterId ?? ctx.name2 ?? 'none');
  const cid = String(ctx.chatId || ctx.getCurrentChatId?.() || ctx.chatMetadata?.chat_id || '');
  if (cid) return `${card}::${cid}`;
  const m0 = Array.isArray(ctx.chat) ? ctx.chat[0] : null;
  const stamp = m0 ? String(m0.send_date || m0.sendDate || '') : '';
  const head = m0 ? String(m0.mes || '').replace(/\s+/g, ' ').slice(0, 24) : '';
  return `${card}::${stamp}#${head || 'empty'}`;
}

export function loadSavedModels() {
  try {
    const ls = getHostStorage();
    const raw = ls ? ls.getItem(MODEL_LIST_KEY) : null;
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr;
    }
  } catch (_) {}
  return KNOWN_MODELS.slice();
}

export function saveModelList(list) {
  try {
    const ls = getHostStorage();
    const uniq = Array.from(new Set((list || []).filter(Boolean)));
    if (ls && uniq.length) ls.setItem(MODEL_LIST_KEY, JSON.stringify(uniq));
  } catch (_) {}
}


export function isLegacySubApiPrompt(text) {
  const s = String(text || '').trim();
  if (!s) return false;
  return s.startsWith('你是「星辉典籍」') && (!s.includes('lateRegistered') || !s.includes('自动生成穿戴服饰铁律') || !s.includes('严苛准入铁律') || !s.includes('私密档案全量NSFW补全铁律') || !s.includes('新角色必录铁律') || !s.includes('未具名配偶占位铁律') || !s.includes('全员羁绊网必录铁律') || !s.includes('新角色初遇必填铁律') || !s.includes('正面档案全字段必填铁律'));
}

function isUnmodifiedLegacySubApiPrompt(text) {
  const s = String(text || '').trim();
  if (!isLegacySubApiPrompt(s)) return false;
  const isV1Old = s.includes('10. **羁绊星图**：category 仅限 love|friend|neutral|enemy|complex') && s.length <= 2600;
  const isV135To200Default = s.includes('7. **背面私密档案（privateProfile）**：')
    && s.includes('通用项：preferences（隐秘偏好）, weaknesses（私密弱点）, scent（私密体香）。')
    && s.includes('输出顶层结构：{"characters":[...]}（字段规范同 MVU 增量块）。');
  const isV210Default = s.includes('2. **严格遵守目标名单**：只输出【本次目标角色名单】中的角色') && s.includes('私密档案全量NSFW补全铁律');
  const isV230Default = s.includes('新角色必录铁律') && s.includes('10. **羁绊星图与初始好感防误判**：');
  const isV234Default = s.includes('全员羁绊网必录铁律') && s.includes('- fatefulEncounters：精简记录与其他真实角色初次认识的情景');
  const isV240Default = s.includes('新角色初遇必填铁律') && s.includes('6. **正面档案字段（已剔除正面身体档案）**：');
  return isV1Old || isV135To200Default || isV210Default || isV230Default || isV234Default || isV240Default;
}

export function loadSettings() {
  const ctx = getSTContext();
  let saved = null;
  if (ctx?.extensionSettings?.[EXT_KEY]) {
    saved = ctx.extensionSettings[EXT_KEY];
  } else {
    try {
      const ls = getHostStorage();
      const raw = ls ? ls.getItem(`${EXT_KEY}_settings`) : null;
      if (raw) saved = JSON.parse(raw);
    } catch (_) {}
  }
  const merged = deepMergeSettings(DEFAULT_SETTINGS, saved || {});
  if (
    /^https?:\/\/api\.openai\.com(?:\/v1)?\/?$/i.test(String(merged.subApi?.baseUrl || '').trim()) &&
    !String(merged.subApi?.apiKey || '').trim()
  ) {
    merged.subApi.baseUrl = '';
    if (merged.subApi.model === 'gpt-4o-mini') merged.subApi.model = '';
  }
  merged.wordLimits = { ...DEFAULT_WORD_LIMITS, ...(merged.wordLimits || {}) };
  if (!['default', '300', '400', '500', '600', '700'].includes(String(merged.fontWeight))) merged.fontWeight = 'default';
  if (!['compact', 'detailed'].includes(merged.archiveDetail)) merged.archiveDetail = 'detailed';
  if (typeof merged.showImmoralMark !== 'boolean') merged.showImmoralMark = true;
  if (typeof merged.bookStowed !== 'boolean') merged.bookStowed = false;
  if (merged.bookStowSide !== 'left' && merged.bookStowSide !== 'right') merged.bookStowSide = 'right';
  if (typeof merged.bookEdgeAutoStow !== 'boolean') merged.bookEdgeAutoStow = true;
  if (typeof merged.bookHidden !== 'boolean') merged.bookHidden = false;
  const rawBookSize = Number(merged.bookSize);
  merged.bookSize = Number.isFinite(rawBookSize) ? Math.min(114, Math.max(48, Math.round(rawBookSize))) : 84;
  // 规范化专属注入设置
  const inj = merged.inject || {};
  if (!['hook', 'extension_prompt', 'worldbook'].includes(inj.channel)) inj.channel = 'hook';
  if (!['auto_adapt', 'state_and_rule', 'state_only', 'rule_only'].includes(inj.outputMode)) inj.outputMode = 'auto_adapt';
  if (!['tail', 'top', 'depth'].includes(inj.position)) inj.position = 'tail';
  if (!['ultra', 'balanced', 'full', 'custom'].includes(inj.tokenPreset)) inj.tokenPreset = 'balanced';
  inj.depth = Math.max(0, Math.min(20, Math.round(numOr(inj.depth, 2))));
  inj.activeLookback = Math.max(2, Math.min(24, Math.round(Number(inj.activeLookback) || 6)));
  inj.maxCharsCount = Math.max(1, Math.min(24, Math.round(Number(inj.maxCharsCount) || 6)));
  inj.maxCharBudget = Math.max(0, Math.min(8000, Math.round(Number(inj.maxCharBudget) || 0)));
  inj.ruleInterval = Math.max(1, Math.min(5, Math.round(Number(inj.ruleInterval) || 1)));
  inj.outfitToStory = inj.outfitToStory === true;
  inj.cotPrefillAnchor = inj.cotPrefillAnchor === true;
  inj.fields = { ...DEFAULT_SETTINGS.inject.fields, ...(inj.fields || {}) };
  const wb = (inj.worldbook && typeof inj.worldbook === 'object') ? inj.worldbook : {};
  inj.worldbook = {
    targetMode: ['primary', 'chat', 'linked'].includes(wb.targetMode) ? wb.targetMode : 'primary',
    splitGreenEntries: wb.splitGreenEntries !== false,
    includePrivateGreen: wb.includePrivateGreen === true,
    includeEmotionFence: wb.includeEmotionFence === true,
    autoSyncOnSave: wb.autoSyncOnSave !== false,
    excludeNames: Array.isArray(wb.excludeNames) ? wb.excludeNames.join('\n') : String(wb.excludeNames || ''),
    useEjsEval: wb.useEjsEval !== false,
  };
  merged.inject = inj;

  // 规范化记录模式与主 API 简易手动模式（绝不自动解锁）
  if (!['hybrid', 'mvu', 'sub_api', 'main_api'].includes(merged.recordMode)) merged.recordMode = 'hybrid';
  const ma = merged.mainApi && typeof merged.mainApi === 'object' ? merged.mainApi : {};
  merged.mainApi = {
    enabled: ma.enabled === true,
    twoStageDiscover: ma.twoStageDiscover === true,
  };

  // 规范化情感规则（独立外挂世界书）
  const emo = { ...DEFAULT_SETTINGS.emotion, ...(merged.emotion || {}) };
  emo.enabled = emo.enabled === true;
  if (!['ultra_lite', 'strict_compact', 'deep_psych', 'custom'].includes(emo.templateId)) emo.templateId = 'strict_compact';
  if (typeof emo.ruleText !== 'string' || !emo.ruleText.trim()) {
    emo.ruleText = (EMOTION_RULE_TEMPLATES[emo.templateId] || EMOTION_RULE_TEMPLATES.strict_compact).content;
  }
  emo.customNote = String(emo.customNote || '');
  emo.injectMainApi = emo.injectMainApi !== false;
  if (!['hook', 'extension_prompt'].includes(emo.mainChannel)) emo.mainChannel = 'hook';
  if (!['depth', 'tail', 'top'].includes(emo.mainPosition)) emo.mainPosition = 'depth';
  emo.mainDepth = Math.max(0, Math.min(20, Math.round(Number(emo.mainDepth ?? 1))));
  emo.cotPrefillAnchor = emo.cotPrefillAnchor === true;
  emo.includeBondState = emo.includeBondState !== false;
  emo.observerCompat = emo.observerCompat !== false;
  emo.injectSubApi = emo.injectSubApi !== false;
  emo.overrideCardRule = emo.overrideCardRule !== false;
  emo.forceDefaultZero = emo.forceDefaultZero !== false;
  // v2.1.0 起默认开启以典籍好恶感为准自动校正宿主/角色卡变量（老版本未显式关闭过时平滑开启一次）
  if (!saved?._v210OverrideMigrated && saved?.emotion?.overrideHostVars === false) {
    emo.overrideHostVars = true;
  } else {
    emo.overrideHostVars = emo.overrideHostVars !== false;
  }
  merged._v210OverrideMigrated = true;
  emo.enforceMathGuard = emo.enforceMathGuard !== false;
  emo.hostilityLockThreshold = Math.max(0, Math.min(99, Math.round(Number(emo.hostilityLockThreshold ?? 20))));
  emo.strictZeroLock = emo.strictZeroLock === true;
  emo.icebreakRatio = Math.max(1, Math.min(6, Math.round(Number(emo.icebreakRatio ?? 3))));
  emo.enableAffinityLocks = emo.enableAffinityLocks !== false;
  emo.affinityLockAutoCap = emo.affinityLockAutoCap !== false;
  emo.affinityLockThreshold = Math.max(20, Math.min(90, Math.round(Number(emo.affinityLockThreshold ?? 50))));
  const rawConds = (emo.affinityLockConditions && typeof emo.affinityLockConditions === 'object') ? emo.affinityLockConditions : {};
  emo.affinityLockConditions = {};
  for (const st of AFFINITY_LOCK_STAGES) {
    const k = String(st);
    const v = typeof rawConds[k] === 'string' && rawConds[k].trim() ? rawConds[k].trim() : DEFAULT_AFFINITY_LOCK_CONDITIONS[k];
    emo.affinityLockConditions[k] = v;
  }
  emo.hostilityCapAfter50 = Math.max(10, Math.min(95, Math.round(Number(emo.hostilityCapAfter50 ?? 50))));
  emo.hostilityCapAfter80 = Math.max(50, Math.min(99, Math.round(Number(emo.hostilityCapAfter80 ?? 90))));
  emo.collapseBelowAffinity = Math.max(10, Math.min(75, Math.round(Number(emo.collapseBelowAffinity ?? 50))));
  emo.collapseDiffThreshold = Math.max(10, Math.min(80, Math.round(Number(emo.collapseDiffThreshold ?? 30))));
  emo.collapseMultiplier = Math.max(1.5, Math.min(5, Math.round((Number(emo.collapseMultiplier ?? 2)) * 2) / 2));
  emo.enableProactiveConfess = emo.enableProactiveConfess !== false;
  emo.requireHos100After90 = emo.requireHos100After90 !== false;
  emo.enablePathological98 = emo.enablePathological98 !== false;
  emo.sameSexCapEnabled = emo.sameSexCapEnabled !== false;
  emo.sameSexCapValue = Math.max(50, Math.min(99, Math.round(numOr(emo.sameSexCapValue, 80))));
  emo.pathologicalTriggerMode = emo.pathologicalTriggerMode === 'single' ? 'single' : 'mutual';
  emo.onDemandLockHint = emo.onDemandLockHint !== false;
  emo.autoSeedBaselineLocks = emo.autoSeedBaselineLocks !== false;
  emo.strictEarlyIcebreak = emo.strictEarlyIcebreak === true;
  emo.maxHosDropPerTurn = Math.max(0, Math.min(30, Math.round(numOr(emo.maxHosDropPerTurn, 0))));
  // 若用户仍在使用未自定义的旧版内置情感模板（含会导致爆思维链的 <cg_emo_think> / [情感校验] / 正文前于思维链简核），自动平滑升级到 v2.4.3 静默心算版
  if (
    emo.templateId !== 'custom' &&
    EMOTION_RULE_TEMPLATES[emo.templateId] &&
    (
      !emo.ruleText.includes('lateRegistered') ||
      emo.ruleText.includes('<cg_emo_think>') ||
      emo.ruleText.includes('[情感校验] 角色名:') ||
      emo.ruleText.includes('正文前于思维链简核：')
    )
  ) {
    emo.ruleText = EMOTION_RULE_TEMPLATES[emo.templateId].content;
  }
  merged.emotion = emo;

  // 规范化独立数据源开关
  const ds = (merged.dataSources && typeof merged.dataSources === 'object') ? merged.dataSources : {};
  merged.dataSources = {
    readHostStat: ds.readHostStat !== false,
    readGrimoireTag: ds.readGrimoireTag !== false,
    readJsonPatch: ds.readJsonPatch !== false,
    allowSubApiInventory: ds.allowSubApiInventory === true,
  };

  delete merged.integrations;
  const mp = (merged.mvuProjector && typeof merged.mvuProjector === 'object') ? merged.mvuProjector : {};
  merged.mvuProjector = {
    enabled: mp.enabled !== false,
    autoOnMvuEnd: mp.autoOnMvuEnd !== false,
    syncBonds: mp.syncBonds !== false,
    syncUserBasic: mp.syncUserBasic !== false,
    userBasicOnlyEmpty: mp.userBasicOnlyEmpty !== false,
    syncNpcBasic: mp.syncNpcBasic === true,
    syncOutfitText: mp.syncOutfitText === true,
    syncDeathStatus: mp.syncDeathStatus === true,
    customMappings: String(mp.customMappings || '').slice(0, 2000),
    excludePaths: String(mp.excludePaths || '').slice(0, 1200),
  };
  // 规范化命名接口预设
  merged.apiPresets = (merged.apiPresets && typeof merged.apiPresets === 'object' && !Array.isArray(merged.apiPresets))
    ? stripDangerousKeys(merged.apiPresets)
    : {};

  // 规范化副 API 参数（兼容旧版已填值，不强改用户已有 maxTokens）
  merged.subApi = { ...DEFAULT_SETTINGS.subApi, ...(merged.subApi || {}) };
  merged.subApi.direct = merged.subApi.direct !== false;
  merged.subApi.stream = merged.subApi.stream !== false;
  merged.subApi.prefill = merged.subApi.prefill === true;
  merged.subApi.retryCount = Math.max(0, Math.min(5, Math.round(numOr(merged.subApi.retryCount, 2))));
  merged.subApi.temperature = Math.max(0, Math.min(2, numOr(merged.subApi.temperature, 0.25)));
  merged.subApi.maxTokens = Math.max(256, Math.min(131072, Math.round(numOr(merged.subApi.maxTokens, 16000))));
  merged.subApi.timeoutSec = Math.max(15, Math.min(420, Math.round(numOr(merged.subApi.timeoutSec, 150))));
  merged.subApi.autoGenOutfit = merged.subApi.autoGenOutfit !== false;
  merged.subApi.autoGenPrivateNsfw = merged.subApi.autoGenPrivateNsfw !== false;
  merged.subApi.autoOffscreenUpdate = merged.subApi.autoOffscreenUpdate !== false;
  merged.subApi.deltaSync = merged.subApi.deltaSync !== false;
  merged.subApi.creativeModel = String(merged.subApi.creativeModel || '').trim();
  merged.subApi.creativeBaseUrl = String(merged.subApi.creativeBaseUrl || '').trim();
  merged.subApi.creativeApiKey = String(merged.subApi.creativeApiKey || '').trim();
  merged.autoRollbackOnSwipe = merged.autoRollbackOnSwipe !== false;

  if (typeof merged.subApi.customSystemPrompt === 'string' && isUnmodifiedLegacySubApiPrompt(merged.subApi.customSystemPrompt)) {
    merged.subApi.customSystemPrompt = DEFAULT_SUB_API_SYSTEM_PROMPT;
  }

  let migratedV243 = false;
  if (!saved?._v243Migrated) {
    merged._v243Migrated = true;
    merged.inject.cotPrefillAnchor = false;
    merged.emotion.cotPrefillAnchor = false;
    if (merged.subApi.timeoutSec <= 60) merged.subApi.timeoutSec = 150;
    merged.subApi.stream = true;
    if (saved) migratedV243 = true;
  }
  _settingsBaseline = structuredCloneSafe(merged);
  if (migratedV243) {
    _settingsBaseline._v243Migrated = false;
    try { saveSettings(merged); } catch (_) {}
  }
  return merged;
}

let _settingsBaseline = null;

function isPlainObj(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

function computeSettingsDiff(base, next, path = []) {
  if (next === undefined) return { changed: false, patch: undefined, removals: [] };
  if (isPlainObj(base) && isPlainObj(next)) {
    const patch = {};
    const removals = [];
    let changed = false;
    for (const [k, v] of Object.entries(next)) {
      const sub = computeSettingsDiff(base[k], v, [...path, k]);
      if (sub.changed) { patch[k] = sub.patch; changed = true; }
      if (sub.removals.length) removals.push(...sub.removals);
    }
    for (const k of Object.keys(base)) {
      if (!(k in next) && base[k] !== undefined) {
        removals.push([...path, k]);
        changed = true;
      }
    }
    return { changed, patch, removals };
  }
  const same = (() => {
    try { return JSON.stringify(base) === JSON.stringify(next); }
    catch (_) { return base === next; }
  })();
  return { changed: !same, patch: structuredCloneSafe(next), removals: [] };
}

function applySettingsDiff(target, patch, removals = []) {
  const merge = (dst, src) => {
    if (!isPlainObj(dst) || !isPlainObj(src)) return structuredCloneSafe(src);
    const out = structuredCloneSafe(dst);
    for (const [k, v] of Object.entries(src)) {
      if (v === undefined) continue;
      out[k] = isPlainObj(out[k]) && isPlainObj(v) ? merge(out[k], v) : structuredCloneSafe(v);
    }
    return out;
  };
  const merged = merge(isPlainObj(target) ? target : {}, isPlainObj(patch) ? patch : {});
  for (const p of removals) {
    let cur = merged;
    for (let i = 0; i < p.length - 1; i++) cur = isPlainObj(cur) ? cur[p[i]] : undefined;
    if (isPlainObj(cur)) delete cur[p[p.length - 1]];
  }
  return merged;
}

export function saveSettings(settings) {
  // 剔除废弃 v2.0 字段，保持存储干净
  const clean = structuredCloneSafe(settings);
  delete clean.heroBinding;
  delete clean.cotInject;
  delete clean.cotCompactMode;
  delete clean.autoSubApiInterval;
  delete clean.flipInterval;
  delete clean.bookAutoFlip;
  delete clean.integrations;

  const diff = _settingsBaseline ? computeSettingsDiff(_settingsBaseline, clean) : null;
  const ctx = getSTContext();
  if (ctx?.extensionSettings) {
    const existing = ctx.extensionSettings[EXT_KEY];
    if (diff && isPlainObj(existing)) {
      ctx.extensionSettings[EXT_KEY] = diff.changed ? applySettingsDiff(existing, diff.patch, diff.removals) : existing;
    } else {
      ctx.extensionSettings[EXT_KEY] = clean;
    }
    try { ctx.saveSettingsDebounced?.(); } catch (_) {}
  }
  try {
    const ls = getHostStorage();
    if (ls) {
      let nextToStore = clean;
      if (diff) {
        try {
          const prevRaw = ls.getItem(`${EXT_KEY}_settings`);
          const prevObj = prevRaw ? JSON.parse(prevRaw) : null;
          if (isPlainObj(prevObj)) {
            nextToStore = diff.changed ? applySettingsDiff(prevObj, diff.patch, diff.removals) : prevObj;
          }
        } catch (_) {}
      }
      ls.setItem(`${EXT_KEY}_settings`, JSON.stringify(nextToStore));
    }
  } catch (_) {}
  _settingsBaseline = structuredCloneSafe(clean);
}

function getChatStorageKey(ctx = getSTContext()) {
  if (!ctx) return `${EXT_KEY}_preview_chat`;
  return `${EXT_KEY}_chat_${getChatFingerprint(ctx)}`;
}

export function getUserAvatarFromST(ctx) {
  try {
    const doc = getHostDoc();
    const domImg = doc.querySelector('#user_avatar_block .avatar.selected img, .user_avatar_block .avatar.selected img');
    if (domImg?.src && !domImg.src.includes('img/ai4.png')) return domImg.src;
    const chatUserImgs = doc.querySelectorAll('#chat .mes[is_user="true"] .avatar img');
    if (chatUserImgs.length && chatUserImgs[chatUserImgs.length - 1]?.src) {
      return chatUserImgs[chatUserImgs.length - 1].src;
    }
    if (ctx?.userAvatar) return `/User Avatars/${encodeURIComponent(ctx.userAvatar)}`;
    const hw = getHostWin();
    if (hw.user_avatar) return `/User Avatars/${encodeURIComponent(hw.user_avatar)}`;
  } catch (_) {}
  return '';
}

export function getCharAvatarFromST(charObj) {
  try {
    if (charObj?.avatar && charObj.avatar !== 'none') return `/characters/${encodeURIComponent(charObj.avatar)}`;
  } catch (_) {}
  return '';
}

export function applyParsedPersonaToUser(userChar, personaRaw, { overwrite = false } = {}) {
  if (!userChar || !personaRaw) return false;
  const p = parseStructuredPersona(personaRaw, userChar.name);
  let changed = false;
  const setIf = (obj, key, val) => {
    if (!val) return;
    if (overwrite || !String(obj[key] || '').trim()) {
      if (obj[key] !== val) { obj[key] = val; changed = true; }
    }
  };
  if (p.gender && (overwrite || !userChar.gender)) {
    if (userChar.gender !== p.gender) { userChar.gender = p.gender; changed = true; }
  }
  setIf(userChar, 'title', p.title);
  setIf(userChar, 'age', p.age);
  setIf(userChar, 'height', p.height);
  setIf(userChar, 'race', p.race);
  setIf(userChar, 'personality', p.personality);
  setIf(userChar, 'innerThoughts', p.innerThoughts);
  setIf(userChar, 'outfit', p.outfit);
  setIf(userChar, 'background', p.background);
  setIf(userChar, 'relationsSummary', p.relationsSummary);
  setIf(userChar.body, 'face', p.body.face);
  setIf(userChar.body, 'physique', p.body.physique);
  const combinedApp = [p.body.face, p.body.physique].filter(Boolean).join('；');
  if (combinedApp) setIf(userChar, 'appearance', combinedApp);
  setIf(userChar.body, 'physiology', p.body.physiology);

  // v1.3.5：禁止从人设纯文本自动向随身名录（服饰/装备/物品/技能）灌入条目，避免误抓与删后复活
  return changed;
}

export function initEmptyChatDataFromST(ctx) {
  if (ctx && !isPreviewMode() && !isInActiveChat(ctx)) {
    return createStandbyChatData();
  }
  const userName = resolvePlayerName(ctx);
  const userPersona = getUserPersonaRaw(ctx);
  const userChar = createEmptyCharacter({
    id: 'user',
    isUser: true,
    name: userName,
    avatar: getUserAvatarFromST(ctx),
    accentColor: '#f6d89c',
    gender: '',
  });
  if (userPersona) applyParsedPersonaToUser(userChar, userPersona, { overwrite: true });
  return {
    version: CHAT_DATA_VERSION,
    lastSyncAt: 0,
    lastSyncSource: 'init',
    ignoredNames: {},
    characters: [userChar],
  };
}

export function loadChatData() {
  const ctx = getSTContext();
  // 未进入角色卡/群聊前不解析人设、不创建/读取空大厅存档
  if (ctx && !isPreviewMode() && !isInActiveChat(ctx)) {
    return createStandbyChatData();
  }
  let data = null;
  if (ctx?.chatMetadata?.[EXT_KEY]) {
    data = structuredCloneSafe(ctx.chatMetadata[EXT_KEY]);
  } else {
    try {
      const ls = getHostStorage();
      const raw = ls ? ls.getItem(getChatStorageKey(ctx)) : null;
      if (raw) data = JSON.parse(raw);
    } catch (_) {}
  }

  if (!data || !Array.isArray(data.characters) || data.characters.length === 0) {
    data = isPreviewMode() ? createDemoData(ctx?.name1 || '林澈') : initEmptyChatDataFromST(ctx);
  }

  // 合并旧版 deletedNames 为静默 ignoredNames
  if (!data.ignoredNames || typeof data.ignoredNames !== 'object') {
    data.ignoredNames = (data.deletedNames && typeof data.deletedNames === 'object') ? { ...data.deletedNames } : {};
  }
  delete data.deletedNames;

  ensureUserFirstAndNormalized(data, ctx);

  if (ctx && !isPreviewMode()) {
    const dirty = sanitizeLegacyChatData(data, ctx);
    if (dirty) {
      data.version = CHAT_DATA_VERSION;
      saveChatData(data);
    }
  }
  return data;
}

export function saveChatData(data, { bumpRevision = true } = {}) {
  const ctx = getSTContext();
  if (!data || data._standby === true || (ctx && !isPreviewMode() && !isInActiveChat(ctx))) {
    return { ok: false, skippedStandby: true, quotaExceeded: false, savedToMeta: false };
  }
  if (data && typeof data === 'object') {
    if (!Number.isFinite(Number(data._generation))) data._generation = 0;
    const prevRev = Number.isFinite(Number(data._revision)) ? Number(data._revision) : 0;
    data._revision = bumpRevision ? (prevRev + 1) : prevRev;
  }
  const clean = structuredCloneSafe(data);
  clean.version = CHAT_DATA_VERSION;
  delete clean.deletedNames;
  delete clean._lastMigrationReport;
  if (!clean.ignoredNames || typeof clean.ignoredNames !== 'object') clean.ignoredNames = {};
  if (Array.isArray(clean._processedMvuHashes) && clean._processedMvuHashes.length > 60) {
    clean._processedMvuHashes = clean._processedMvuHashes.slice(-60);
  }
  if (Array.isArray(clean._snapshots) && clean._snapshots.length > 8) {
    clean._snapshots = clean._snapshots.slice(-8);
  }

  let savedToMeta = false;
  if (ctx?.chatMetadata) {
    ctx.chatMetadata[EXT_KEY] = clean;
    try { ctx.saveMetadata?.(); savedToMeta = true; } catch (_) { try { ctx.saveChatDebounced?.(); savedToMeta = true; } catch (__) {} }
  }
  let quotaExceeded = false;
  try {
    const ls = getHostStorage();
    if (ls) ls.setItem(getChatStorageKey(ctx), JSON.stringify(clean));
  } catch (err) {
    const name = String(err?.name || '');
    const msg = String(err?.message || '');
    quotaExceeded = name === 'QuotaExceededError' || /quota|storage|exceed/i.test(msg);
    if (quotaExceeded && _storageQuotaWarnHandler && Date.now() - _lastQuotaWarnAt > 8000) {
      _lastQuotaWarnAt = Date.now();
      try { _storageQuotaWarnHandler(savedToMeta); } catch (_) {}
    }
    console.warn('[ChronicleGrimoire] localStorage 写入失败:', err);
  }
  return { ok: !quotaExceeded || savedToMeta, quotaExceeded, savedToMeta };
}


// =========================================================================
// 轻量化楼层快照与 Swipe / 删楼回滚（剔除 base64 大图头像，恢复时自动回填）
// =========================================================================

const MAX_CHAT_SNAPSHOTS = 8;

function getLastAiMsgSignature(ctx = getSTContext()) {
  const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
  for (let i = chat.length - 1; i >= 0; i--) {
    const m = chat[i];
    if (m && !m.is_user && typeof m.mes === 'string') {
      return `${i}:${m.swipe_id ?? 0}:${m.mes.length}:${hashTextSeed(m.mes.slice(0, 120) + m.mes.slice(-120))}`;
    }
  }
  return '';
}

function stripHeavyAvatarsForSnapshot(chars, pool = null) {
  return deflateCharsForSnapshot(chars, pool);
}

export function pushChatSnapshot(data, reason = '同步前', ctx = getSTContext(), { force = false, worldTime = '' } = {}) {
  if (!data || !Array.isArray(data.characters)) return null;
  const chatLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
  const msgSig = getLastAiMsgSignature(ctx);
  const pool = ensureArchivePool(data);
  const slimChars = stripHeavyAvatarsForSnapshot(data.characters, pool);
  let digest = '';
  try {
    digest = `${slimChars.length}:${hashTextSeed(JSON.stringify(slimChars))}`;
  } catch (_) {}

  if (!Array.isArray(data._snapshots)) data._snapshots = [];
  const last = data._snapshots[data._snapshots.length - 1];
  if (!force && last && last.digest === digest && last.chatLen === chatLen && last.msgSig === msgSig) {
    return last;
  }

  const snap = {
    id: `snap_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    at: Date.now(),
    reason: String(reason || '同步前').slice(0, 28),
    chatLen,
    msgSig,
    charCount: slimChars.length,
    digest,
    characters: slimChars,
    ignoredNames: structuredCloneSafe(data.ignoredNames || {}),
    starPositions: structuredCloneSafe(data.starPositions || {}),
    processedHashes: Array.isArray(data._processedMvuHashes) ? data._processedMvuHashes.slice(-60) : [],
    lastSyncSource: String(data.lastSyncSource || ''),
    worldTime: String(worldTime || '').trim().slice(0, 48),
  };
  data._snapshots.push(snap);
  if (data._snapshots.length > MAX_CHAT_SNAPSHOTS) {
    data._snapshots = data._snapshots.slice(-MAX_CHAT_SNAPSHOTS);
  }
  gcArchivePool(data);
  return snap;
}

export function getChatSnapshots(data) {
  return Array.isArray(data?._snapshots) ? data._snapshots.slice().reverse() : [];
}

export function restoreChatSnapshot(data, snapId, { keepBackup = true, backupReason = '回滚前备份', ctx = getSTContext() } = {}) {
  if (!data || !Array.isArray(data._snapshots)) return { ok: false, reason: '暂无可用快照' };
  const target = data._snapshots.find(s => s && s.id === snapId);
  if (!target || !Array.isArray(target.characters)) return { ok: false, reason: '未找到指定快照' };

  const liveAvatarById = new Map();
  const liveAvatarByName = new Map();
  for (const c of (data.characters || [])) {
    if (c?.avatar && c.avatar !== '__CG_AVATAR_REF__') {
      if (c.id) liveAvatarById.set(c.id, c.avatar);
      if (c.name) liveAvatarByName.set(c.name, c.avatar);
    }
  }

  const next = structuredCloneSafe(data);
  if (keepBackup) {
    pushChatSnapshot(next, backupReason, ctx, { force: false });
  }
  const inflated = inflateCharsFromSnapshot(target.characters, data._archivePool || next._archivePool);
  next.characters = inflated.map(c => {
    const cc = structuredCloneSafe(c);
    if (cc.avatar === '__CG_AVATAR_REF__') {
      cc.avatar = liveAvatarById.get(cc.id) || liveAvatarByName.get(cc.name) || '';
    }
    return createEmptyCharacter(cc);
  });
  next.ignoredNames = structuredCloneSafe(target.ignoredNames || {});
  if (target.starPositions && typeof target.starPositions === 'object') {
    next.starPositions = structuredCloneSafe(target.starPositions);
  }
  next._processedMvuHashes = Array.isArray(target.processedHashes) ? target.processedHashes.slice(-60) : [];
  next.lastSyncAt = Date.now();
  next.lastSyncSource = `已回滚（${target.reason}）`;
  ensureUserFirstAndNormalized(next, ctx);
  return { ok: true, data: next, snapshot: target };
}

export function findRollbackSnapshotForEvent(data, { kind = 'swipe', ctx = getSTContext() } = {}) {
  if (!data || !Array.isArray(data._snapshots) || !data._snapshots.length) return null;
  const curLen = Array.isArray(ctx?.chat) ? ctx.chat.length : 0;
  const curSig = getLastAiMsgSignature(ctx);
  for (let i = data._snapshots.length - 1; i >= 0; i--) {
    const s = data._snapshots[i];
    if (!s || !s.reason || s.reason.startsWith('回滚')) continue;
    if (kind === 'swipe') {
      if (s.chatLen === curLen && s.msgSig && curSig && s.msgSig !== curSig) {
        return s;
      }
    } else if (kind === 'delete') {
      if (s.chatLen > curLen) {
        return s;
      }
    }
  }
  return null;
}

export function clearChatSnapshots(data) {
  if (data && typeof data === 'object') {
    data._snapshots = [];
    gcArchivePool(data);
  }
}

function sanitizeLegacyChatData(data, ctx) {
  let dirty = false;
  const activeCard = ctx?.characters?.[ctx?.characterId];
  const cardName = String(ctx?.name2 || activeCard?.name || '').trim();
  const cardIsMeta = isCardTitleNotCharacter(cardName, activeCard);
  const personaName = resolvePlayerName(ctx);
  const livePersona = getUserPersonaRaw(ctx);

  // 1. 剔除旧版误录的角色卡标题、未命名、文风提示
  const beforeLen = data.characters.length;
  data.characters = data.characters.filter(c => {
    if (c.isUser || c.id === 'user') return true;
    const nm = String(c.name || '').trim();
    const looksLikeStyle = /(写环境多于|写代价多于|不安慰.*不审判|叙事风格|文风要求)/.test(c.personality || '');
    const isCardDump = cardName && nm === cardName && (cardIsMeta || looksLikeStyle || (data.version || 1) < 3);
    if (isInvalidCharName(nm, cardName) || isCardDump) return false;
    return true;
  });
  if (data.characters.length !== beforeLen) dirty = true;

  // 2. 第 1 页永远以 {{user}} 人设预设为准（若曾被旧 v2.0 覆盖成角色卡主角，自动恢复并记录忽略）
  const user = data.characters[0];
  if (user && user.isUser) {
    if (personaName && personaName !== '你' && user.name && user.name !== personaName && livePersona) {
      const displaced = user.name;
      data.ignoredNames[displaced] = 'card_hero';
      // 把其他角色指向 displaced 的羁绊重定向回人设主角
      redirectBondsToUser(data, displaced, personaName);
      user.name = personaName;
      user.title = '';
      user.gender = '';
      user.age = '';
      user.height = '';
      user.race = '';
      user.personality = '';
      user.background = '';
      user.body = { face: '', physique: '', penis: '', feet: '', breasts: '', hips: '', vagina: '', physiology: '' };
      user.inventory = { clothing: [], equipment: [], items: [], props: [], skills: [] };
      applyParsedPersonaToUser(user, livePersona, { overwrite: true });
      dirty = true;
    } else {
      const rawBg = String(user.background || '');
      const isRawDump =
        /【(?:基础|基本|个人)信息】/.test(rawBg) ||
        (/姓名\s*[:：]/.test(rawBg) && /性别\s*[:：]/.test(rawBg));
      const srcText = livePersona || rawBg;
      if (isRawDump && srcText) {
        const p = parseStructuredPersona(srcText, user.name);
        if (p.parsedStructured) {
          user.background = p.background || '';
          user.gender = p.gender || '';
          applyParsedPersonaToUser(user, srcText, { overwrite: true });
          dirty = true;
        }
      } else if (livePersona) {
        const p = parseStructuredPersona(livePersona, user.name);
        if (p.gender && user.gender !== p.gender && ((data.version || 1) < 3 || !user.gender)) {
          user.gender = p.gender;
          dirty = true;
        }
        if (applyParsedPersonaToUser(user, livePersona, { overwrite: false })) dirty = true;
      } else if ((data.version || 1) < 3 && user.gender === '女' && !user.age && !user.height && !user.personality && !user.background) {
        user.gender = '';
        dirty = true;
      }
    }
    if (user.title === '主角 · {{user}}') { user.title = ''; dirty = true; }
    // v14 迁移：自动把旧版误塞进主角「性格」里的【特长与弱点】/口癖/外貌/背景拆分归位
    if (isBloatedRawPersonality(user.personality)) {
      if (livePersona) {
        const rep = parseStructuredPersona(livePersona, user.name);
        if (rep.parsedStructured && rep.personality && !isBloatedRawPersonality(rep.personality) && rep.personality.length < user.personality.length) {
          user.personality = rep.personality;
          if (!user.appearance && (rep.body.face || rep.body.physique)) {
            user.appearance = [rep.body.face, rep.body.physique].filter(Boolean).join('；');
          }
          if (!user.background && rep.background) user.background = rep.background;
          if (!user.outfit && rep.outfit) user.outfit = rep.outfit;
          dirty = true;
        } else {
          const sp = cleanBloatedPersonality(user.personality);
          if (sp.personality && sp.personality !== user.personality) {
            user.personality = sp.personality;
            dirty = true;
          }
        }
      } else {
        const sp = cleanBloatedPersonality(user.personality);
        if (sp.personality && sp.personality !== user.personality) {
          user.personality = sp.personality;
          dirty = true;
        }
      }
    }
  }

  // 3. v13 迁移：自动清理旧版「提取自人设预设」及误入库的弱点/性格/体能/描述句脏条目
  if ((data.version || 1) < 13) {
    for (const c of data.characters || []) {
      if (!c?.inventory || typeof c.inventory !== 'object') continue;
      for (const cat of ['clothing', 'equipment', 'items', 'props', 'skills']) {
        const before = Array.isArray(c.inventory[cat]) ? c.inventory[cat] : [];
        if (!before.length) continue;
        const cleaned = [];
        for (const it of before) {
          if (!it) { dirty = true; continue; }
          if (String(it.desc || '').trim() === '提取自人设预设') { dirty = true; continue; }
          const safe = cat === 'clothing' ? it : sanitizeInventoryEntry(cat, it, it.tag || '');
          if (!safe) { dirty = true; continue; }
          if (safe.name !== it.name || safe.tag !== it.tag) dirty = true;
          cleaned.push(safe);
        }
        if (cleaned.length !== before.length) {
          c.inventory[cat] = cleaned;
          dirty = true;
        }
      }
    }
    data.version = CHAT_DATA_VERSION;
    dirty = true;
  }

  return dirty;
}

export function redirectBondsToUser(data, oldHeroName, userName) {
  if (!oldHeroName || !userName || oldHeroName === userName) return;
  for (const c of data.characters || []) {
    if (c.isUser) continue;
    const seenUser = new Set();
    const nextBonds = [];
    for (const b of c.bonds || []) {
      if (b.targetName === oldHeroName) {
        b.targetId = 'user';
        b.targetName = userName;
      }
      if (b.targetName === userName) {
        if (seenUser.has(userName)) continue;
        seenUser.add(userName);
      }
      nextBonds.push(b);
    }
    c.bonds = nextBonds;
  }
}

export function ensureUserFirstAndNormalized(data, ctx = getSTContext()) {
  if (!data || data._standby === true) return;
  if (ctx && !isPreviewMode() && !isInActiveChat(ctx)) return;
  if (!Array.isArray(data.characters)) data.characters = [];
  if (!data.ignoredNames || typeof data.ignoredNames !== 'object') data.ignoredNames = {};
  data.characters = data.characters.map(c => createEmptyCharacter(c));

  const userIdx = data.characters.findIndex(c => c.isUser || c.id === 'user');
  if (userIdx === -1) {
    data.characters.unshift(createEmptyCharacter({
      id: 'user',
      isUser: true,
      name: resolvePlayerName(ctx),
      avatar: getUserAvatarFromST(ctx),
      accentColor: '#f6d89c',
      gender: '',
    }));
  } else if (userIdx > 0) {
    const [u] = data.characters.splice(userIdx, 1);
    u.isUser = true;
    u.id = 'user';
    data.characters.unshift(u);
  } else {
    data.characters[0].isUser = true;
    data.characters[0].id = 'user';
  }

  if (ctx && !isPreviewMode()) {
    const u = data.characters[0];
    const liveName = resolvePlayerName(ctx);
    const oldUserName = String(u.name || '').trim();
    if (liveName && !isGenericUserPlaceholder(liveName) && (!oldUserName || isGenericUserPlaceholder(oldUserName))) {
      u.name = liveName;
    }
    const authUserName = String(u.name || liveName || '').trim();
    const hasRealUser = !!authUserName && !isGenericUserPlaceholder(authUserName);
    const ignoredHeroes = new Set(
      Object.entries(data.ignoredNames || {})
        .filter(([, reason]) => reason === 'card_hero')
        .map(([k]) => k)
    );
    if (oldUserName && hasRealUser && oldUserName !== authUserName && isGenericUserPlaceholder(oldUserName)) {
      ignoredHeroes.add(oldUserName);
    }

    // 统一清理全员 bonds / fatefulEncounters / privateProfile 中的「未知 / User / 冲突主角 / 未公开」与重复项
    for (const ch of data.characters) {
      if (!ch || typeof ch !== 'object') continue;
      if (ch.privateProfile && typeof ch.privateProfile === 'object') {
        for (const tk of ['preferences', 'weaknesses', 'scent']) {
          if (ch.privateProfile[tk] && isPlaceholderPrivateVal(ch.privateProfile[tk])) {
            ch.privateProfile[tk] = '';
          }
        }
        if (ch.privateProfile.body && typeof ch.privateProfile.body === 'object') {
          for (const bk of ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet', 'penis', 'scrotum']) {
            if (ch.privateProfile.body[bk] && isPlaceholderPrivateVal(ch.privateProfile.body[bk])) {
              ch.privateProfile.body[bk] = '';
            }
          }
        }
        if (hasRealUser && Array.isArray(ch.privateProfile.partners)) {
          for (const p of ch.privateProfile.partners) {
            if (!p) continue;
            const pn = String(p.name || '').trim();
            if (!ch.isUser && (ignoredHeroes.has(pn) || /^(?:user|you|\{\{user\}\}|<user>|你)$/i.test(pn))) {
              p.name = authUserName;
            }
          }
        }
      }
      if (Array.isArray(ch.bonds) && ch.bonds.length) {
        const mergedBonds = [];
        for (const b of ch.bonds) {
          if (!b || typeof b !== 'object') continue;
          let tn = String(b.targetName || '').trim();
          const pointsToUser = b.targetId === 'user'
            || (!ch.isUser && (ignoredHeroes.has(tn) || /^(?:user|you|\{\{user\}\}|<user>|你|玩家|主角)$/i.test(tn)));
          if (pointsToUser && hasRealUser) {
            b.targetId = 'user';
            b.targetName = authUserName;
            tn = authUserName;
          }
          if (ch.isUser && (b.targetId === 'user' || tn === authUserName || isGenericUserPlaceholder(tn))) continue;
          if (!ch.isUser && tn === ch.name) continue;
          const dupIdx = mergedBonds.findIndex(x =>
            (b.targetId === 'user' && x.targetId === 'user') ||
            (tn && x.targetName === tn)
          );
          if (dupIdx >= 0) {
            const ex = mergedBonds[dupIdx];
            if ((String(b.comment || '').length > String(ex.comment || '').length) || ((b.milestones?.length || 0) > (ex.milestones?.length || 0))) {
              mergedBonds[dupIdx] = { ...ex, ...b, milestones: normalizeBondMilestones([...(ex.milestones || []), ...(b.milestones || [])]) };
            }
          } else {
            mergedBonds.push(b);
          }
        }
        ch.bonds = mergedBonds;
      }
      if (Array.isArray(ch.fatefulEncounters) && ch.fatefulEncounters.length) {
        const dedupFe = [];
        for (const fe of ch.fatefulEncounters) {
          if (!fe || typeof fe !== 'object') continue;
          let tn = String(fe.targetName || '').trim();
          const scene = String(fe.scene || '').trim();
          const roast = String(fe.roast || '').trim();
          if (!tn && !scene && !roast) continue;
          if (!ch.isUser && (ignoredHeroes.has(tn) || isGenericUserPlaceholder(tn))) {
            tn = hasRealUser ? authUserName : (authUserName || '主角');
          }
          if (ch.isUser && (tn === authUserName || isGenericUserPlaceholder(tn))) continue;
          if (!ch.isUser && tn === ch.name) continue;
          const dupIdx = dedupFe.findIndex(x =>
            (tn && x.targetName === tn) ||
            (roast && x.roast && x.roast === roast)
          );
          if (dupIdx >= 0) {
            const ex = dedupFe[dupIdx];
            dedupFe[dupIdx] = {
              targetName: tn || ex.targetName,
              scene: scene.length >= ex.scene.length ? (scene || ex.scene) : ex.scene,
              roast: roast || ex.roast,
            };
          } else {
            dedupFe.push({ targetName: tn, scene, roast });
          }
        }
        ch.fatefulEncounters = dedupFe;
      }
    }
    if (!u.avatar) {
      const av = getUserAvatarFromST(ctx);
      if (av) u.avatar = av;
    }
    reconcileSpousePartnerPlaceholders(data);
    const activeChar = ctx.characters?.[ctx.characterId];
    if (activeChar && !isCardTitleNotCharacter(activeChar.name, activeChar)) {
      const found = data.characters.find(c => !c.isUser && c.name === activeChar.name);
      if (found && !found.avatar) {
        const cav = getCharAvatarFromST(activeChar);
        if (cav) found.avatar = cav;
      }
    }
  }
}

// =========================================================================
// 正文 / 思维链 / HTML 状态栏清洗
// =========================================================================

export function stripHtmlToCleanText(html) {
  let s = String(html || '');
  if (!s) return '';
  s = s
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ')
    .replace(/<\/?(?:div|p|br|li|tr|h[1-6]|section|article|header|footer|blockquote|hr|details|summary)\b[^>]*>/gi, '\n')
    .replace(/<\/?(?:td|th)\b[^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function splitMessageBodyAndCoT(msg) {
  const rawText = String(msg?.mes || '');
  const cotParts = [];
  if (msg?.extra?.reasoning) cotParts.push(String(msg.extra.reasoning).trim());
  if (msg?.reasoning) cotParts.push(String(msg.reasoning).trim());

  let body = rawText;
  const tagPatterns = [
    /<thinking\b[^>]*>([\s\S]*?)<\/thinking>/gi,
    /<thought\b[^>]*>([\s\S]*?)<\/thought>/gi,
    /<think\b[^>]*>([\s\S]*?)<\/think>/gi,
    /<cot\b[^>]*>([\s\S]*?)<\/cot>/gi,
    /<reasoning\b[^>]*>([\s\S]*?)<\/reasoning>/gi,
    /<planning\b[^>]*>([\s\S]*?)<\/planning>/gi,
    /<scratchpad\b[^>]*>([\s\S]*?)<\/scratchpad>/gi,
    /<konatan_planning~?\b[^>]*>([\s\S]*?)<\/konatan_planning~?>/gi,
    /<cg_emo_think\b[^>]*>([\s\S]*?)<\/cg_emo_think>/gi,
  ];
  for (const re of tagPatterns) {
    body = body.replace(re, (_, inner) => {
      if (inner && inner.trim()) cotParts.push(inner.trim());
      return '';
    });
  }

  body = body
    .replace(/<grimoire_update\b[^>]*>[\s\S]*?<\/grimoire_update>/gi, '')
    .replace(/<UpdateVariable\b[^>]*>[\s\S]*?<\/UpdateVariable>/gi, '')
    .replace(/\{\s*"version"\s*:\s*\d+\s*,\s*"time"\s*:\s*"[^"]*"\s*,\s*"characters"\s*:\s*\[\s*\{[\s\S]*?"affection"\s*:\s*-?\d+(?:\.\d+)?[\s\S]*?"source"\s*:\s*"[^"]*"\s*\}\s*\]\s*\}/g, '')
    .replace(/<\/?content\b[^>]*>/gi, '');

  if (/<(?:div|style|script|table|section|details|span|button)\b/i.test(body)) {
    body = stripHtmlToCleanText(body);
  } else {
    body = body.replace(/<!--[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim();
  }
  return { body, cot: cotParts.join('\n---\n').trim(), raw: rawText };
}

// =========================================================================
// 异步深度递归 MVU 变量读取器（核心参考《档案阁》读取逻辑）
// =========================================================================

/**
 * 三级权威 MVU 变量读取链（参考 ST-UniPhone）：
 *  1) Mvu.getMvuData() 最新权威快照
 *  2) TavernHelper.getVariables({ type: 'message' }) / 最新楼层 m.variables[swipe_id]
 *  3) TavernHelper.getVariables({ type: 'chat' }) / chatMetadata.variables 兜底
 * 不再把最近 8 层旧楼层顺次 deepMerge，防止已被最新楼层删除的键“复活”。
 */
export async function readAllHostVariables(ctx = getSTContext()) {
  const hasMeaningfulStat = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return false;
    const root = (obj.stat_data && typeof obj.stat_data === 'object' && !Array.isArray(obj.stat_data)) ? obj.stat_data : obj;
    return Object.keys(root).some((k) => !k.startsWith('$') && !k.startsWith('_') && root[k] !== undefined && root[k] !== null && root[k]?._cgMirror !== true);
  };
  const wrapStat = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return {};
    const cloned = structuredCloneSafe(stripDangerousKeys(obj));
    return (cloned.stat_data && typeof cloned.stat_data === 'object') ? cloned : { stat_data: cloned };
  };

  // Tier 1: 官方 MVU 运行时接口（若已安装）
  try {
    const mvu = getMvuApi();
    if (mvu && typeof mvu.getMvuData === 'function') {
      const d = await Promise.resolve(mvu.getMvuData({ type: 'message', message_id: 'latest' })).catch(() => null)
        || await Promise.resolve(mvu.getMvuData({ type: 'chat' })).catch(() => null);
      if (hasMeaningfulStat(d)) return wrapStat(d);
    }
  } catch (_) {}

  // Tier 2: TavernHelper 当前楼层变量（只取最新一条，不跨旧层合并）
  try {
    const th = getTavernHelper();
    if (th && typeof th.getVariables === 'function') {
      const msgVars = await Promise.resolve(th.getVariables({ type: 'message', message_id: 'latest' })).catch(() => null)
        || await Promise.resolve(th.getVariables({ type: 'message' })).catch(() => null);
      if (hasMeaningfulStat(msgVars)) return wrapStat(msgVars);
    }
  } catch (_) {}

  // Tier 3: 逆序扫描 ctx.chat，仅取最近一条包含有效 stat_data / 变量的当前 swipe
  try {
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      const m = chat[i];
      if (!m || m.is_system) continue;
      const sid = m.swipe_id ?? 0;
      const mv = m.variables?.[sid] ?? m.variables?.[0];
      if (hasMeaningfulStat(mv)) return wrapStat(mv);
    }
  } catch (_) {}

  // 兜底：聊天级变量（chatMetadata.variables / TavernHelper chat / 全局 getVariables）
  try {
    const th = getTavernHelper();
    if (th && typeof th.getVariables === 'function') {
      const chatVars = await Promise.resolve(th.getVariables({ type: 'chat' })).catch(() => null);
      if (hasMeaningfulStat(chatVars)) return wrapStat(chatVars);
    }
  } catch (_) {}

  try {
    if (hasMeaningfulStat(ctx?.chatMetadata?.variables)) {
      return wrapStat(ctx.chatMetadata.variables);
    }
  } catch (_) {}

  for (const w of getHostWindows()) {
    try {
      if (typeof w.getVariables === 'function') {
        const gv = await Promise.resolve(w.getVariables({ type: 'chat' })).catch(() => null);
        if (hasMeaningfulStat(gv)) return wrapStat(gv);
      }
    } catch (_) {}
  }

  return {};
}

function getStatRoot(vars) {
  if (!vars || typeof vars !== 'object') return {};
  return (vars.stat_data && typeof vars.stat_data === 'object') ? vars.stat_data : vars;
}

const SKIP_CONTAINER_RE = /^(世界|world|时间|time|天气|weather|地点|location|场景|scene|战斗|combat|载具|车辆|房车|汽车|vehicle|car|地图|map|任务|quest|mission|商店|shop|store|商城|系统|system|设置|设定|配置|settings|config|日志|log|事件|动态|记忆|memory|历史|history|状态栏|面板|规则|rule|meta|_meta|\$|__|stat_data_meta|资产|货币|money|economy|资源|物资|库存|仓库|天赋池|属性定义|模板|template)/i;
const HERO_KEYS_RE = /^(主角|玩家|主控|求生者|幸存者|本人|user|player|hero|protagonist|mc|\{\{user\}\})$/i;
const CHAR_CONTAINER_KEYS = [
  'NPC档案', '人物档案', '角色档案', '角色列表', '人物列表', 'NPC列表',
  'NPC', 'npc', 'npcs', '角色', 'characters', '人物', '同伴', '队友', '同行者',
  '队伍', '小队', '成员', 'party', 'team', 'teammates', 'members', 'companions',
  '爱人', '后宫', '攻略对象', '伙伴', 'contacts',
];
const STRONG_CHAR_MARKS = [
  '性别', 'gender', 'sex', '年龄', 'age',
  '好感', '好感度', '亲密度', 'affinity', 'affection', 'favor', '恶感', '恶感度', 'hostility',
  '性格', 'personality', '外貌', '外貌档案', '容貌', '面容', 'appearance',
  '心里话', '内心想法', '心声', '心理状态', 'innerThoughts',
  '身体', '身体档案', 'body', '穿着', '服装', '衣着', 'outfit',
  '职业', '身份', '头衔', 'role', 'job', 'identity',
  '关系', '关系状态', 'relationship', '关系网',
  '身高', 'height', '种族', 'race',
  '饱食', '饱食度', '水分', '口渴', '体温', '理智', 'san', '心情', '生理状态',
];
const NON_CHAR_OBJECT_MARKS = [
  '油量', '油耗', '燃料', '车速', '速度', '载重', '里程', '车况', '引擎', '轮胎',
  '单价', '价格', '售价', '攻击力', '防御力', '暴击', '冷却', '消耗', '耐久度',
  '上限', '人数上限', '成员', 'members', '队长', '坐标', '经度', '纬度', '能见度',
];

function mvuVal(obj, keys) {
  if (!obj || typeof obj !== 'object') return '';
  for (const k of keys) {
    const v = obj[k];
    if (v === undefined || v === null) continue;
    if (typeof v === 'string') {
      const s = v.trim();
      if (s && !/^(暂无|未知|无|none|null)$/i.test(s)) return s;
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      return String(v);
    } else if (Array.isArray(v) && v.length) {
      const joined = v.map(x => typeof x === 'object' && x ? String(x.名称 || x.名字 || x.name || x.描述 || x.值 || '').trim() : String(x ?? '').trim()).filter(Boolean).join('、');
      if (joined) return joined;
    } else if (typeof v === 'object') {
      const s = String(v.描述 || v.内容 || v.值 || v.状态 || v.名称 || v.文本 || v.desc || v.value || '').trim();
      if (s) return s;
    }
  }
  return '';
}

function mvuNum(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;
  for (const k of keys) {
    const v = obj[k];
    if (v === undefined || v === null || v === '') continue;
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'object' && v.value !== undefined && Number.isFinite(Number(v.value))) return Number(v.value);
    const m = String(v).match(/-?\d+(?:\.\d+)?/);
    if (m) return Number(m[0]);
  }
  return null;
}

function isLikelyNonChar(obj) {
  if (!obj || typeof obj !== 'object') return true;
  if (Array.isArray(obj.成员) || Array.isArray(obj.members) || (obj.成员 && typeof obj.成员 === 'object')) return true;
  if (obj.队友 && typeof obj.队友 === 'object') return true;
  let badHits = 0;
  for (const k of NON_CHAR_OBJECT_MARKS) if (obj[k] !== undefined && obj[k] !== null) badHits++;
  const hasPerson = obj.性别 !== undefined || obj.gender !== undefined || obj.好感 !== undefined || obj.好感度 !== undefined || obj.亲密度 !== undefined || obj.affinity !== undefined || obj.饱食 !== undefined || obj.饱食度 !== undefined || obj.体温 !== undefined || obj.性格 !== undefined || obj.外貌 !== undefined || obj.年龄 !== undefined || obj.职业 !== undefined;
  if (badHits >= 2 && !hasPerson) return true;
  if (obj.油量 !== undefined || obj.油耗 !== undefined || obj.车速 !== undefined || obj.引擎 !== undefined) return true;
  if (obj.单价 !== undefined && !hasPerson) return true;
  return false;
}

function countCharMarks(obj) {
  let c = 0;
  for (const k of STRONG_CHAR_MARKS) if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') c++;
  return c;
}

function extractMvuInventory(src) {
  const inv = { clothing: [], equipment: [], items: [], props: [], skills: [] };
  const pushAny = (bucket, rawVal, defaultTag, cat) => {
    if (!rawVal) return;
    const seen = new Set(bucket.map(x => x.name));
    const addOne = (name, qty = 1, tag = defaultTag, desc = '') => {
      const safe = sanitizeInventoryEntry(cat, { name, qty, tag, desc }, defaultTag);
      if (!safe || seen.has(safe.name)) return;
      seen.add(safe.name);
      bucket.push({
        id: `it_m_${slugifyId(safe.name)}_${bucket.length}`,
        name: safe.name,
        qty: safe.qty,
        tag: safe.tag,
        desc: safe.desc,
      });
    };
    if (typeof rawVal === 'string') {
      const sRaw = rawVal.trim();
      if (!sRaw || INV_EMPTY_RE.test(sRaw)) return;
      // 拒绝长段自然语言叙述直接切分入库（仅接受明确的分隔清单）
      if (cat !== 'clothing' && sRaw.length > 90 && /[。！？!]/.test(sRaw) && !/[、;；\n]/.test(sRaw)) return;
      sRaw.split(/[、,，;；\n]+/).forEach(s => addOne(s));
    } else if (Array.isArray(rawVal)) {
      for (const it of rawVal) {
        if (!it) continue;
        if (typeof it === 'string') addOne(it);
        else if (typeof it === 'object') {
          const nm = it.名称 || it.名字 || it.name || it.技能名 || it.天赋名 || it.物品名 || it.装备名;
          if (nm) addOne(nm, it.数量 ?? it.qty ?? 1, it.tag || it.类型 || it.部位 || it.等级 || it.状态 || defaultTag, [it.desc, it.描述, it.效果, it.说明, it.代价 ? `代价:${it.代价}` : ''].filter(Boolean).join('；'));
        }
      }
    } else if (typeof rawVal === 'object') {
      for (const [k, v] of Object.entries(rawVal)) {
        if (k.startsWith('$') || k.startsWith('_') || v == null || v === '' || v === '无' || v === '空') continue;
        if (INV_REJECT_PREFIX_RE.test(`${k}：`)) continue;
        if (typeof v === 'string') addOne(v.length <= 20 ? v : k, 1, v.length <= 20 ? defaultTag : defaultTag, v.length > 20 ? v : (k !== v ? k : ''));
        else if (typeof v === 'number' && v > 0) addOne(k, v, defaultTag, '');
        else if (typeof v === 'object') {
          const nm = v.名称 || v.名字 || v.name || k;
          addOne(nm, v.数量 ?? v.qty ?? 1, v.tag || v.类型 || v.等级 || v.状态 || (nm !== k ? k : defaultTag), [v.desc, v.描述, v.效果, v.说明].filter(Boolean).join('；'));
        }
      }
    }
  };
  const r = src.inventory && typeof src.inventory === 'object' ? src.inventory : null;
  if (r) {
    pushAny(inv.clothing, r.clothing || r.服饰 || r.衣物, '穿戴中', 'clothing');
    pushAny(inv.equipment, r.equipment || r.武器装备 || r.武器 || r.装备 || r.护甲, '装备', 'equipment');
    pushAny(inv.items, r.items || r.物品, '随身', 'items');
    pushAny(inv.props, r.props || r.道具, '道具', 'props');
    pushAny(inv.skills, r.skills || r.技能 || r.主动技能, '主动技能', 'skills');
    pushAny(inv.skills, r.被动技能 || r.passive_skills, '被动技能', 'skills');
    pushAny(inv.skills, r.功法 || r.法术 || r.武学 || r.spells, '功法法术', 'skills');
    pushAny(inv.skills, r.专业技艺 || r.技艺, '专业技艺', 'skills');
    pushAny(inv.skills, r.天赋 || r.talents, '天赋', 'skills');
  }
  pushAny(inv.clothing, src.服饰 || src.衣物 || src.穿戴 || src.服装, '穿戴中', 'clothing');
  pushAny(inv.clothing, src.贴身衣物 || src.内衣 || src.文胸 || src.胸罩 || src.抹胸 || src.肚兜 || src.underwear || src.lingerie || src.bra, '贴身内衣', 'clothing');
  pushAny(inv.clothing, src.内裤 || src.胖次 || src.亵裤 || src.panties || src.briefs || src.boxers, '贴身内裤', 'clothing');
  pushAny(inv.clothing, src.袜 || src.袜子 || src.丝袜 || src.长袜 || src.短袜 || src.socks || src.stockings, '袜类', 'clothing');
  pushAny(inv.clothing, src.鞋 || src.鞋子 || src.靴子 || src.鞋履 || src.shoes || src.boots, '鞋履', 'clothing');
  pushAny(inv.equipment, src.武器装备 || src.武器 || src.兵器 || src.装备 || src.已穿装备 || src.护甲 || src.防具 || src.equipment || src.weapons || src.armor, '装备', 'equipment');
  pushAny(inv.items, src.背包 || src.物品 || src.随身物品 || src.行李 || src.items || src.bag, '随身', 'items');
  pushAny(inv.props, src.道具 || src.特殊道具 || src.法器 || src.props, '道具', 'props');
  // 严格区分技能子类别，不再收录模糊的「能力 / 特长」整段叙述
  pushAny(inv.skills, src.技能 || src.主动技能 || src.skills, '主动技能', 'skills');
  pushAny(inv.skills, src.被动技能 || src.passive_skills, '被动技能', 'skills');
  pushAny(inv.skills, src.功法 || src.法术 || src.武学 || src.spells, '功法法术', 'skills');
  pushAny(inv.skills, src.专业技艺 || src.技艺, '专业技艺', 'skills');
  pushAny(inv.skills, src.天赋 || src.第一天赋 || src.第二天赋 || src.talents, '天赋', 'skills');
  return (inv.clothing.length || inv.equipment.length || inv.items.length || inv.props.length || inv.skills.length) ? inv : null;
}

function buildVitalsSummary(src) {
  const parts = [];
  const hp = mvuNum(src, ['生命', '生命值', '血量', 'hp', 'HP']);
  const maxHp = mvuNum(src, ['最大生命', '生命上限', 'maxHp', 'max_hp']);
  if (hp !== null) parts.push(`生命 ${hp}${maxHp ? '/' + maxHp : ''}`);
  const hunger = mvuNum(src, ['饱食', '饱食度', '饥饿', 'hunger']);
  if (hunger !== null) parts.push(`饱食 ${hunger}`);
  const thirst = mvuNum(src, ['水分', '口渴', '口渴度', 'thirst', 'water']);
  if (thirst !== null) parts.push(`水分 ${thirst}`);
  const temp = mvuVal(src, ['体温', 'temperature', 'temp']);
  if (temp) parts.push(`体温 ${/℃|°/.test(temp) ? temp : temp + '℃'}`);
  const san = mvuNum(src, ['理智', '理智值', '精神', 'san', 'SAN']);
  if (san !== null) parts.push(`理智 ${san}`);
  const injury = mvuVal(src, ['伤势', '受伤', '负面状态', 'debuff']);
  if (injury) parts.push(`状态:${injury}`);
  return parts.join(' · ');
}

function mapRawMvuNodeToChar(name, src, { isUser = false, userName = '', cardName = '', discardedHeroName = '' } = {}) {
  const bodyObj = (src.body && typeof src.body === 'object') ? src.body
    : (src.身体档案 && typeof src.身体档案 === 'object') ? src.身体档案
    : (src.身体 && typeof src.身体 === 'object') ? src.身体 : {};

  const appearance = mvuVal(src, ['外貌', '外貌档案', '外貌描写', 'appearance']);
  let face = mvuVal(bodyObj, ['face', '脸', '面部', '面容', '容貌']) || mvuVal(src, ['脸', '面部', '面容', '容貌']);
  let physique = mvuVal(bodyObj, ['physique', '身材', '体态', '体型', '整体']) || mvuVal(src, ['身材', '体态', '体型']);
  if (appearance && !face && !physique) {
    const fArr = [], pArr = [];
    splitAppearanceSentences(appearance, fArr, pArr, { items: [], outfit: '' });
    face = fArr.join('');
    physique = pArr.join('');
    if (!face && !physique) face = appearance;
  }

  let physiology = mvuVal(bodyObj, ['physiology', '生理状态', '生理', '身体状态']) || mvuVal(src, ['生理状态', '生理', '身体状态', '当前状态']);
  const vitals = buildVitalsSummary(src);
  if (vitals) {
    physiology = physiology ? (physiology.includes(vitals.slice(0, 4)) ? physiology : `${physiology}（${vitals}）`) : vitals;
  }

  const bonds = [];
  const rawRels = src.bonds || src.关系网 || src.人际关系 || src.羁绊 || src.relations || src.relationships || src.他人关系;
  const relEntries = [];
  if (Array.isArray(rawRels)) {
    for (const r of rawRels) { if (r && typeof r === 'object') relEntries.push(r); }
  } else if (rawRels && typeof rawRels === 'object') {
    for (const [rk, rv] of Object.entries(rawRels)) {
      const keyName = String(rk || '').trim();
      if (!keyName || keyName.startsWith('$') || keyName.startsWith('_')) continue;
      if (rv && typeof rv === 'object' && !Array.isArray(rv)) {
        relEntries.push({ targetName: keyName, ...rv });
      } else if (typeof rv === 'string' && rv.trim()) {
        relEntries.push({ targetName: keyName, relation: rv.trim() });
      } else if (typeof rv === 'number' && Number.isFinite(rv)) {
        relEntries.push({ targetName: keyName, affinity: rv });
      }
    }
  }
  if (relEntries.length) {
    for (const r of relEntries) {
      let tName = String(r.targetName || r.对象 || r.目标 || r.姓名 || r.target || '').trim();
      // 若关系指向被舍弃的角色卡主角，自动重定向到人设主角 {{user}}
      if (discardedHeroName && tName === discardedHeroName) tName = userName;
      if (!tName || tName === name || (tName !== userName && isInvalidCharName(tName, cardName))) continue;
      const aff = mvuNum(r, ['affinity', '好感度', '好感', '亲密度', 'affection']);
      const hos = mvuNum(r, ['hostility', '恶感度', '恶感', '敌意']);
      const rel = String(r.relation || r.类型 || r.关系 || r.type || '相识').trim();
      const bondObj = {
        targetId: tName === userName ? 'user' : (r.targetId || ''),
        targetName: tName,
        relation: rel,
        category: inferBondCategory(rel, aff ?? 0, hos ?? 0, r.category),
        affinity: aff !== null ? clamp0100(aff < 0 ? 0 : aff) : undefined,
        hostility: hos !== null ? clamp0100(hos) : (aff !== null && aff < 0 ? clamp0100(Math.abs(aff)) : undefined),
        comment: String(r.comment || r.描述 || r.评价 || r.吐槽 || r.desc || '').trim(),
      };
      if (Array.isArray(r.unlockLocks)) bondObj.unlockLocks = r.unlockLocks;
      if (Array.isArray(r.brokenAffinityLocks)) bondObj.brokenAffinityLocks = r.brokenAffinityLocks;
      if (r.unlockLock != null) bondObj.unlockLock = r.unlockLock;
      if (r.brokeLock != null) bondObj.brokeLock = r.brokeLock;
      if (r.isBaseline || r.baseline || r.initialBaseline) bondObj.isBaseline = true;
      if (r.lateRegistered) bondObj.lateRegistered = true;
      bonds.push(bondObj);
    }
  }

  if (!isUser && userName && userName !== name) {
    const affSingle = mvuNum(src, ['好感度', '好感', '亲密度', 'affinity', 'affection', 'favor']);
    const hosSingle = mvuNum(src, ['恶感度', '恶感', '敌意', 'hostility']);
    if ((affSingle !== null || hosSingle !== null) && !bonds.some(b => b.targetName === userName)) {
      const rel = mvuVal(src, ['关系状态', '关系', '当前关系', 'relationship']) || '同行/相识';
      const affVal = affSingle !== null ? clamp0100(affSingle < 0 ? 0 : affSingle) : undefined;
      const hosVal = hosSingle !== null ? clamp0100(hosSingle) : (affSingle !== null && affSingle < 0 ? clamp0100(Math.abs(affSingle)) : undefined);
      bonds.push({
        targetId: 'user',
        targetName: userName,
        relation: rel,
        category: inferBondCategory(rel, affVal ?? 0, hosVal ?? 0),
        affinity: affVal,
        hostility: hosVal,
        comment: mvuVal(src, ['对主角评价', '评价', '印象', '吐槽']),
      });
    }
  }

  let title = mvuVal(src, ['title', '职业', '身份', '头衔', '职位', '定位', 'role', 'job', 'identity']);
  const lv = mvuVal(src, ['等级', 'level', 'lv', '境界']);
  if (title && lv && !title.includes(lv) && lv.length <= 10) {
    title = /^\d+$/.test(lv) ? `${title} · Lv.${lv}` : `${title} · ${lv}`;
  } else if (!title && lv && lv.length <= 16) {
    title = /^\d+$/.test(lv) ? `Lv.${lv}` : lv;
  }

  return {
    id: isUser ? 'user' : (src.id || `char_${slugifyId(name)}`),
    isUser,
    name,
    title,
    gender: normalizeGender(mvuVal(src, ['gender', '性别', 'sex'])),
    age: mvuVal(src, ['age', '年龄']),
    height: mvuVal(src, ['height', '身高', '体型身高']),
    race: mvuVal(src, ['race', '种族', '血统', '物种', 'species']),
    personality: mvuVal(src, ['personality', '性格', '性格底色', '性格特征', '特质', '人设性格', '作风']),
    innerThoughts: mvuVal(src, ['innerThoughts', '心里话', '内心想法', '心声', '内心独白', '一句话', 'quote']),
    mentalState: mvuVal(src, ['mentalState', '心理状态', '心理', '心境', '情绪', '心情']),
    appearance: mvuVal(src, ['appearance', '面容', '整体外形', '外形', '外貌', '外貌档案']) || [face, physique].filter(Boolean).join('；'),
    powerSystem: (src.powerSystem && typeof src.powerSystem === 'object') ? src.powerSystem : undefined,
    fatefulEncounters: Array.isArray(src.fatefulEncounters) ? src.fatefulEncounters : undefined,
    privateProfile: (src.privateProfile && typeof src.privateProfile === 'object') ? src.privateProfile : undefined,
    outfit: mvuVal(src, ['outfit', '穿着', '服装', '衣着', '装束']),
    outfitComment: mvuVal(src, ['outfitComment', '着装评价', '穿着评价', '穿搭评价', '穿搭吐槽']),
    background: mvuVal(src, ['background', '背景', '背景经历', '生平', '身世', '过去']),
    relationsSummary: mvuVal(src, ['relationsSummary', '人物关系', '关系概述', '关系状态', '关系']),
    body: {
      face, physique,
      penis: mvuVal(bodyObj, ['penis', '鸡巴', '阴茎', '肉棒', '阳具']) || mvuVal(src, ['鸡巴']),
      feet: mvuVal(bodyObj, ['feet', '足', '足部', '脚', '双足']) || mvuVal(src, ['足', '足部']),
      breasts: mvuVal(bodyObj, ['breasts', '胸部', '胸', '乳房', '双乳']) || mvuVal(src, ['胸部']),
      hips: mvuVal(bodyObj, ['hips', '臀', '臀部', '屁股']) || mvuVal(src, ['臀', '臀部']),
      vagina: mvuVal(bodyObj, ['vagina', '穴', '小穴', '阴道', '私处']) || mvuVal(src, ['穴', '小穴']),
      physiology,
    },
    inventory: extractMvuInventory(src) || undefined,
    bonds: bonds.length ? bonds : undefined,
  };
}

export function extractMvuDataDeep(root, settings, ctx = getSTContext()) {
  if (!root || typeof root !== 'object') return { sameNameHero: null, discardedHeroName: '', characters: [] };

  const activeCard = ctx?.characters?.[ctx?.characterId];
  const cardName = String(ctx?.name2 || activeCard?.name || '').trim();
  const userName = resolvePlayerName(ctx);

  const dedicated = getByPath(root, settings?.mvuPath?.replace(/^stat_data\./, '')) || root.grimoire;
  if (dedicated && dedicated._cgMirror !== true && Array.isArray(dedicated.characters) && dedicated.characters.length) {
    const clean = [];
    for (const rawC of dedicated.characters) {
      if (!rawC || typeof rawC !== 'object') continue;
      const isU = !!rawC.isUser || rawC.id === 'user';
      const nm = String(rawC.name || rawC.姓名 || '').trim();
      if (isU && nm && nm !== userName) continue; // 冲突主角直接舍弃
      if (!isU && isInvalidCharName(nm, cardName)) continue;
      clean.push(mapRawMvuNodeToChar(isU ? userName : nm, rawC, { isUser: isU, userName, cardName }));
    }
    if (clean.length) return { sameNameHero: null, discardedHeroName: '', characters: clean };
  }

  // 检测角色卡/状态栏内置主角节点
  let sameNameHero = null;
  let discardedHeroName = '';
  let heroNodeRef = null;

  const heroCandidates = [
    dedicated?.主角, root.主角, root.玩家, root.主控, root.求生者, root.幸存者,
    root.player, root.hero, root.protagonist,
  ];
  if (root.人物 && typeof root.人物 === 'object' && !Array.isArray(root.人物)) {
    if (typeof (root.人物.姓名 || root.人物.名字 || root.人物.name) === 'string') heroCandidates.push(root.人物);
  }
  for (const hc of heroCandidates) {
    if (!hc || typeof hc !== 'object' || Array.isArray(hc)) continue;
    const hName = String(hc.姓名 || hc.名字 || hc.name || '').trim();
    if (hName && !isInvalidCharName(hName, cardName)) {
      heroNodeRef = hc;
      if (hName === userName) {
        // 同名无冲突：增量补充到 {{user}}
        sameNameHero = mapRawMvuNodeToChar(userName, hc, { isUser: true, userName, cardName });
      } else {
        // 异名冲突：以人设预设主角为准，直接舍弃剔除角色卡主角！
        discardedHeroName = hName;
      }
      break;
    }
  }
  // 额外检查 队伍.队长 是否指向不同名的默认主角
  if (!discardedHeroName && root.队伍 && typeof root.队伍 === 'object' && typeof root.队伍.队长 === 'string') {
    const cap = root.队伍.队长.trim();
    if (cap && cap !== userName && heroNodeRef && (heroNodeRef.姓名 === cap || heroNodeRef.name === cap)) {
      discardedHeroName = cap;
    }
  }

  const foundMap = new Map();
  const tryCollect = (keyHint, obj, inCharBox = false) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return;
    if (obj === heroNodeRef || isLikelyNonChar(obj)) return;
    const explicitName = obj.姓名 || obj.名字 || obj.角色名 || obj.name || (inCharBox ? obj.名称 : '');
    const nm = String(explicitName || (inCharBox && !HERO_KEYS_RE.test(keyHint) ? keyHint : '') || '').trim();
    if (!nm || isInvalidCharName(nm, cardName)) return;
    if (nm === userName) return;
    if (discardedHeroName && nm === discardedHeroName) return; // 直接剔除冲突的角色卡主角
    const marks = countCharMarks(obj);
    if (inCharBox ? marks < 1 : marks < 2) return;
    const prev = foundMap.get(nm);
    foundMap.set(nm, prev ? Object.assign({}, prev, obj) : obj);
  };

  const scanBox = (box, depth = 0) => {
    if (!box || typeof box !== 'object' || depth > 3) return;
    if (Array.isArray(box)) {
      box.slice(0, 60).forEach(it => {
        if (it && typeof it === 'object') {
          tryCollect('', it, true);
          if (it.成员) scanBox(it.成员, depth + 1);
          if (it.members) scanBox(it.members, depth + 1);
        }
      });
      return;
    }
    for (const [k, v] of Object.entries(box)) {
      if (!v || typeof v !== 'object' || SKIP_CONTAINER_RE.test(k)) continue;
      if (/^(成员|队友|同伴|同行者|列表|members|list|teammates|npcs|characters)$/i.test(k)) scanBox(v, depth + 1);
      else tryCollect(k, v, true);
    }
  };

  for (const bk of CHAR_CONTAINER_KEYS) {
    if (root[bk] && typeof root[bk] === 'object' && root[bk] !== heroNodeRef) scanBox(root[bk], 0);
    if (dedicated?.[bk] && typeof dedicated[bk] === 'object') scanBox(dedicated[bk], 0);
  }

  const seen = new Set();
  let budget = 1600;
  const walk = (node, depth, insideCharBox) => {
    if (!node || typeof node !== 'object' || node._cgMirror === true || depth > 5 || budget <= 0 || seen.has(node) || node === heroNodeRef) return;
    seen.add(node);
    budget--;
    if (Array.isArray(node)) {
      for (let i = 0; i < node.length && i < 60; i++) {
        const it = node[i];
        if (it && typeof it === 'object') { tryCollect('', it, insideCharBox); walk(it, depth + 1, insideCharBox); }
      }
      return;
    }
    for (const [k, v] of Object.entries(node)) {
      if (!v || typeof v !== 'object' || SKIP_CONTAINER_RE.test(k) || HERO_KEYS_RE.test(k)) continue;
      const isBox = CHAR_CONTAINER_KEYS.includes(k) || /^(成员|队友|同伴|角色|人物|npcs?|party|team|members)$/i.test(k);
      if (!isBox) {
        const useHint = insideCharBox || (k.length >= 2 && k.length <= 8 && countCharMarks(v) >= 2);
        tryCollect(useHint ? k : '', v, insideCharBox);
      }
      walk(v, depth + 1, insideCharBox || isBox);
    }
  };
  walk(root, 0, false);

  const characters = [];
  for (const [nm, rawObj] of foundMap.entries()) {
    characters.push(mapRawMvuNodeToChar(nm, rawObj, { userName, cardName, discardedHeroName }));
  }

  return { sameNameHero, discardedHeroName, characters };
}

function stripJsComments(str) {
  const s = String(str || '');
  let out = '';
  let i = 0;
  const n = s.length;
  let quote = '';
  while (i < n) {
    const c = s[i];
    const nx = i + 1 < n ? s[i + 1] : '';
    if (quote) {
      out += c;
      if (c === '\\' && i + 1 < n) {
        out += s[i + 1];
        i += 2;
        continue;
      }
      if (c === quote) quote = '';
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      out += c;
      i++;
      continue;
    }
    if (c === '/' && nx === '/') {
      i += 2;
      while (i < n && s[i] !== '\n') i++;
      continue;
    }
    if (c === '/' && nx === '*') {
      i += 2;
      while (i < n && !(s[i] === '*' && s[i + 1] === '/')) i++;
      i = i < n ? i + 2 : n;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

function splitBalancedTopArgs(raw) {
  const args = [];
  let cur = '';
  let depthParen = 0;
  let depthBrace = 0;
  let depthBrack = 0;
  let quote = '';
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (quote) {
      cur += c;
      if (c === '\\' && i + 1 < raw.length) {
        cur += raw[++i];
        continue;
      }
      if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'") {
      quote = c;
      cur += c;
      continue;
    }
    if (c === '(') depthParen++;
    else if (c === ')') depthParen--;
    else if (c === '{') depthBrace++;
    else if (c === '}') depthBrace--;
    else if (c === '[') depthBrack++;
    else if (c === ']') depthBrack--;
    else if (c === ',' && depthParen === 0 && depthBrace === 0 && depthBrack === 0) {
      args.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) args.push(cur.trim());
  return args;
}

export function parseUpdateVariableBlock(text) {
  if (!text) return null;
  const cleaned = stripJsComments(text);
  const asJson = safeParseJSON(cleaned);
  if (asJson && typeof asJson === 'object') return stripDangerousKeys(asJson);

  const obj = {};
  let hit = false;
  const headRe = /_\.(set|assign|merge|insert|add)\s*\(/g;
  let hm;
  while ((hm = headRe.exec(cleaned)) !== null) {
    const op = hm[1];
    let i = hm.index + hm[0].length;
    let depth = 1;
    let quote = '';
    while (i < cleaned.length && depth > 0) {
      const c = cleaned[i];
      if (quote) {
        if (c === '\\') { i += 2; continue; }
        if (c === quote) quote = '';
      } else {
        if (c === '"' || c === "'") quote = c;
        else if (c === '(') depth++;
        else if (c === ')') depth--;
      }
      i++;
    }
    if (depth !== 0) continue;
    const inner = cleaned.slice(hm.index + hm[0].length, i - 1);
    headRe.lastIndex = i;
    const args = splitBalancedTopArgs(inner);
    if (args.length < 2) continue;

    const rawPath = String(parseLooseJsValue(args[0]) || '').trim();
    if (!rawPath) continue;
    const path = rawPath.replace(/^stat_data\./, '').replace(/^grimoire\./, '');
    const valRaw = (op === 'set' && args.length >= 3) ? args[args.length - 1] : args[1];
    const val = stripDangerousKeys(parseLooseJsValue(valRaw));

    if (op === 'set' || op === 'assign' || op === 'merge') {
      const existing = getByPath(obj, path);
      if ((op === 'assign' || op === 'merge') && existing && typeof existing === 'object' && val && typeof val === 'object') deepMergePlain(existing, val);
      else setByPath(obj, path, val);
      hit = true;
    } else if (op === 'insert') {
      const existing = getByPath(obj, path);
      if (Array.isArray(existing)) existing.push(val);
      else setByPath(obj, path, [val]);
      hit = true;
    } else if (op === 'add') {
      const existing = getByPath(obj, path);
      if (typeof val === 'number' && Number.isFinite(val)) {
        const base = (typeof existing === 'number' && Number.isFinite(existing)) ? existing : 0;
        setByPath(obj, path, base + val);
        hit = true;
      } else if (Array.isArray(existing)) {
        existing.push(val);
        hit = true;
      } else if (val !== undefined && val !== '') {
        setByPath(obj, path, val);
        hit = true;
      }
    }
  }
  return hit ? obj : null;
}

function parseLooseJsValue(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try { return JSON.parse(s); } catch (_) {}
  try {
    const fixed = s
      .replace(/,\s*([}\]])/g, '$1')
      .replace(/'([^'\\]*(?:\\.[^'\\]*)*)'/g, (_, inner) => `"${inner.replace(/"/g, '\\"')}"`)
      .replace(/([{,]\s*)([\u4e00-\u9fa5a-zA-Z_][\u4e00-\u9fa5a-zA-Z0-9_]*)\s*:/g, '$1"$2":');
    return JSON.parse(fixed);
  } catch (_) {}
  if (/^-?\d+(?:\.\d+)?$/.test(s)) return Number(s);
  if (s === 'true') return true;
  if (s === 'false') return false;
  return s.replace(/^['"]|['"]$/g, '');
}

export function computeMvuTagHash(msgIdx, kind, rawInner) {
  const s = String(rawInner || '').trim();
  return `${kind}:${msgIdx}:${s.length}:${hashTextSeed(s)}`;
}

export async function extractMVUUpdateFromST(settings, currentData, { forceReprocess = false } = {}) {
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) {
    return { found: false, data: currentData, source: '', added: 0, updated: 0, discardedHeroName: '', guardIntercepts: 0, guardDetails: [] };
  }

  const ds = {
    readHostStat: settings?.dataSources?.readHostStat !== false,
    readGrimoireTag: settings?.dataSources?.readGrimoireTag !== false,
    readJsonPatch: settings?.dataSources?.readJsonPatch !== false,
  };
  if (!ds.readHostStat && !ds.readGrimoireTag && !ds.readJsonPatch) {
    return { found: false, data: currentData, source: '数据源已全部关闭', added: 0, updated: 0, discardedHeroName: '', guardIntercepts: 0, guardDetails: [] };
  }

  const working = structuredCloneSafe(currentData);
  const processedList = Array.isArray(working._processedMvuHashes) ? working._processedMvuHashes.slice(-80) : [];
  const processedSet = forceReprocess ? new Set() : new Set(processedList);
  const newHashes = [];

  const sources = [];
  let statRoot = {};
  let hasHostStat = false;
  if (ds.readHostStat) {
    const hostVars = await readAllHostVariables(ctx);
    statRoot = structuredCloneSafe(getStatRoot(hostVars));
    hasHostStat = !!(statRoot && Object.keys(statRoot).length);
    if (hasHostStat) sources.push('stat_data');
  }

  // 开关 ② & ③：仅解析显式协议标签（<grimoire_update> / <UpdateVariable><JSONPatch>），绝不扫描裸正文
  const grimoireBatches = [];
  let hasNewUv = false;
  let sawAnyGrimoireTag = false;
  if (ds.readGrimoireTag) {
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    const scanDepth = Math.max(4, Math.min(20, Number(settings?.historyDepth) || 12));
    const startIdx = Math.max(0, chat.length - scanDepth);
    for (let i = startIdx; i < chat.length; i++) {
      const m = chat[i];
      if (!m || m.is_user || m.is_system || typeof m.mes !== 'string') continue;
      if (!/<grimoire_update\b/i.test(m.mes)) continue;
      const gRe = /<grimoire_update\b[^>]*>([\s\S]*?)<\/grimoire_update>/gi;
      let gm;
      while ((gm = gRe.exec(m.mes)) !== null) {
        const inner = String(gm[1] || '').trim();
        if (!inner) continue;
        sawAnyGrimoireTag = true;
        const h = computeMvuTagHash(i, 'gu', inner);
        if (processedSet.has(h)) continue;
        const chars = parseGrimoireUpdatePayload(inner);
        if (chars.length) {
          grimoireBatches.push({ msgIdx: i, hash: h, chars });
          newHashes.push(h);
          if (!sources.includes('<grimoire_update>')) sources.push('<grimoire_update>');
        }
      }
    }
  }

  // 开关 ③：兼容解析标准 <UpdateVariable><JSONPatch>[...]</JSONPatch></UpdateVariable>（RFC 6902）
  if (ds.readJsonPatch) {
    const chat = Array.isArray(ctx.chat) ? ctx.chat : [];
    const scanDepth = Math.max(4, Math.min(20, Number(settings?.historyDepth) || 12));
    const startIdx = Math.max(0, chat.length - scanDepth);
    for (let i = startIdx; i < chat.length; i++) {
      const m = chat[i];
      if (!m || m.is_user || m.is_system || typeof m.mes !== 'string') continue;
      if (!/<JSONPatch\b/i.test(m.mes)) continue;
      const uvBlocks = [];
      const uvRe = /<UpdateVariable\b[^>]*>([\s\S]*?)<\/UpdateVariable>/gi;
      let uvm;
      while ((uvm = uvRe.exec(m.mes)) !== null) uvBlocks.push(uvm[1] || '');
      if (!uvBlocks.length) uvBlocks.push(m.mes);
      for (const blk of uvBlocks) {
        const ops = extractJsonPatchOps(blk);
        if (!ops.length) continue;
        sawAnyGrimoireTag = true;
        const h = computeMvuTagHash(i, 'jp', JSON.stringify(ops));
        if (processedSet.has(h)) continue;
        const patched = applyJsonPatchSafe(statRoot, ops);
        if (patched.applied > 0) {
          statRoot = patched.root;
          hasNewUv = true;
          newHashes.push(h);
          if (!sources.includes('<JSONPatch>')) sources.push('<JSONPatch>');
        }
      }
    }
  }

  let statHash = '';
  if (hasHostStat || hasNewUv) {
    try {
      // 剥离扩展自身写入的 _cgMirror 镜像（含 updatedAt），防止开启 syncToHostVars 后哈希每次变动导致去重失效
      const statStr = JSON.stringify(statRoot, (k, v) => (v && typeof v === 'object' && v._cgMirror === true ? undefined : v));
      if (statStr && statStr !== '{}') {
        statHash = `sd:${statStr.length}:${hashTextSeed(statStr)}`;
      }
    } catch (_) {}
  }
  const hasNewStat = !!(statHash && !processedSet.has(statHash));

  // 若本轮既无新的 <grimoire_update> 也无变化的 stat_data / <UpdateVariable>，跳过重复结算
  if (!grimoireBatches.length && !hasNewStat && !hasNewUv) {
    return {
      found: false,
      skippedDuplicate: sawAnyGrimoireTag || hasHostStat,
      data: currentData,
      source: sources.slice(-2).join(' + '),
      added: 0,
      updated: 0,
      discardedHeroName: '',
      guardIntercepts: 0,
    };
  }

  let discardedHeroName = '';
  let statPatchChars = [];
  if ((hasNewStat || hasNewUv) && statRoot && Object.keys(statRoot).length) {
    const ext = extractMvuDataDeep(statRoot, settings, ctx);
    if (ext.sameNameHero) statPatchChars.push(ext.sameNameHero);
    if (ext.discardedHeroName) discardedHeroName = ext.discardedHeroName;
    statPatchChars = statPatchChars.concat(ext.characters);
    if (statHash) newHashes.push(statHash);
  }

  let removedHero = false;
  if (discardedHeroName) {
    working.ignoredNames = working.ignoredNames || {};
    working.ignoredNames[discardedHeroName] = 'card_hero';
    const before = working.characters.length;
    working.characters = working.characters.filter(c => c.isUser || c.name !== discardedHeroName);
    if (working.characters.length !== before) removedHero = true;
    redirectBondsToUser(working, discardedHeroName, resolvePlayerName(ctx));
  }

  if (!grimoireBatches.length && !statPatchChars.length && !removedHero) {
    return { found: false, data: currentData, source: '', added: 0, updated: 0, discardedHeroName: '', guardIntercepts: 0 };
  }

  // 按时间顺序逐条合入未处理的 <grimoire_update>（避免前楼层角色 A 被后楼层角色 B 覆盖丢失）
  let accData = working;
  let totalAdded = 0;
  let totalUpdated = 0;
  let totalGuards = 0;
  const totalGuardDetails = [];

  if (statPatchChars.length) {
    const rStat = mergePatchIntoData(
      accData,
      { characters: statPatchChars },
      settings.inventoryScope,
      { ctx, preserveUserPersona: true, emotionSettings: settings?.emotion, allowBodyInventory: true }
    );
    accData = rStat.data;
    totalAdded += rStat.added;
    totalUpdated += rStat.updated;
    totalGuards += (rStat.guardIntercepts || 0);
    if (rStat.guardDetails?.length) totalGuardDetails.push(...rStat.guardDetails);
  }

  for (const batch of grimoireBatches) {
    const rBat = mergePatchIntoData(
      accData,
      { characters: batch.chars },
      settings.inventoryScope,
      { ctx, preserveUserPersona: true, emotionSettings: settings?.emotion, allowBodyInventory: true }
    );
    accData = rBat.data;
    totalAdded += rBat.added;
    totalUpdated += rBat.updated;
    totalGuards += (rBat.guardIntercepts || 0);
    if (rBat.guardDetails?.length) totalGuardDetails.push(...rBat.guardDetails);
  }

  // 记录已处理哈希（即使数值被硬校验拦住未变，也要记录以防再次重复触发 3:1 破冰！）
  const mergedHashes = Array.from(new Set([...processedList, ...newHashes])).slice(-80);
  accData._processedMvuHashes = mergedHashes;

  if (totalAdded === 0 && totalUpdated === 0 && !removedHero) {
    if (totalGuards > 0) {
      return {
        found: true,
        data: accData,
        source: sources.slice(-2).join(' + ') || 'stat_data',
        added: 0,
        updated: 0,
        discardedHeroName,
        guardIntercepts: totalGuards,
        guardDetails: totalGuardDetails,
      };
    }
    return {
      found: false,
      hashesUpdated: newHashes.length > 0,
      skippedDuplicate: sawAnyGrimoireTag || hasHostStat,
      data: accData,
      source: sources.join(' + '),
      added: 0,
      updated: 0,
      discardedHeroName,
      guardIntercepts: 0,
      guardDetails: [],
    };
  }

  accData.lastSyncAt = Date.now();
  accData.lastSyncSource = `MVU (${sources.slice(-2).join(' + ') || 'stat_data'})`;
  return {
    found: true,
    data: accData,
    source: sources.slice(-2).join(' + '),
    added: totalAdded,
    updated: totalUpdated,
    discardedHeroName,
    guardIntercepts: totalGuards,
    guardDetails: totalGuardDetails,
  };
}

// =========================================================================
// 世界书采集（按角色名相关性精准打分）
// =========================================================================

async function collectWorldInfoRawObjects(ctx, { excludeNames = '', useEjsEval = true } = {}) {
  const results = [];
  const seen = new Set();
  const excludeList = parseExcludeLines(excludeNames);
  const push = (book, title, keys, content, rawEntry = null) => {
    const c = String(content || '').trim();
    if (!c) return;
    const checkObj = rawEntry && typeof rawEntry === 'object'
      ? { ...rawEntry, name: rawEntry.name || title, comment: rawEntry.comment || title, content: c }
      : { name: title, comment: title, content: c };
    if (shouldExcludeWorldbookEntry(checkObj, excludeList)) return;
    const sig = c.slice(0, 90);
    if (seen.has(sig)) return;
    seen.add(sig);
    results.push({
      book: String(book || ''),
      title: String(title || ''),
      keys: (Array.isArray(keys) ? keys : []).map(x => String(x || '').trim()).filter(Boolean),
      content: c,
    });
  };

  let ejsEnv = null;
  if (useEjsEval) {
    try {
      const ejs = getEjsTemplate();
      if (ejs && typeof ejs.evalTemplate === 'function' && typeof ejs.prepareContext === 'function') {
        const ejsCtx = await Promise.resolve(ejs.prepareContext()).catch(() => null);
        if (ejsCtx) ejsEnv = { ejs, ejsCtx };
      }
    } catch (_) {}
  }
  const maybeEvalContent = async (rawContent) => {
    const str = String(rawContent || '');
    if (ejsEnv && /<%[\s\S]*?%>/.test(str)) {
      try {
        const out = await Promise.resolve(ejsEnv.ejs.evalTemplate(str, ejsEnv.ejsCtx));
        if (typeof out === 'string' && out.trim()) return out;
      } catch (_) {}
    }
    return str;
  };

  try {
    const activeChar = ctx?.characters?.[ctx?.characterId];
    const charBook = activeChar?.data?.character_book;
    if (charBook?.entries) {
      const list = Array.isArray(charBook.entries) ? charBook.entries : Object.values(charBook.entries);
      for (const e of list) if (e && e.enabled !== false && !e.disable) push('角色卡内嵌', e.comment || e.name || '', e.keys || e.key || [], await maybeEvalContent(e.content), e);
    }

    for (const w of getHostWindows()) {
      try {
        const wbNames = new Set();
        if (typeof w.getCharWorldbookNames === 'function') {
          const r = await Promise.resolve(w.getCharWorldbookNames('current')).catch(() => null);
          if (Array.isArray(r)) r.forEach(x => wbNames.add(x));
          else if (r && typeof r === 'object') Object.values(r).forEach(v => {
            if (typeof v === 'string') wbNames.add(v);
            else if (Array.isArray(v)) v.forEach(x => wbNames.add(x));
          });
        }
        if (typeof w.getWorldbook === 'function') {
          for (const bn of wbNames) {
            if (!bn) continue;
            const list = await Promise.resolve(w.getWorldbook(bn)).catch(() => null);
            const arr = Array.isArray(list) ? list : (list && typeof list === 'object' ? Object.values(list) : []);
            for (const e of arr) if (e && e.enabled !== false && !e.disable) push(bn, e.comment || e.name || '', e.keys || e.key || [], await maybeEvalContent(e.content), e);
          }
        }
      } catch (_) {}
    }

    const worldNames = new Set();
    if (activeChar?.data?.extensions?.world) worldNames.add(activeChar.data.extensions.world);
    if (ctx?.chatMetadata?.world_info) worldNames.add(ctx.chatMetadata.world_info);
    if (Array.isArray(ctx?.worldInfo)) ctx.worldInfo.forEach(w => worldNames.add(w));

    let loadWI = ctx?.loadWorldInfo;
    if (!loadWI && !window.__CG_SINGLE_FILE__) {
      try {
        const wiMod = await import('../../../../world-info.js');
        loadWI = wiMod.loadWorldInfo;
        if (Array.isArray(wiMod.selected_world_info)) wiMod.selected_world_info.forEach(w => worldNames.add(w));
      } catch (_) {}
    }
    if (typeof loadWI === 'function') {
      for (const wName of worldNames) {
        if (!wName) continue;
        try {
          const wi = await loadWI(wName);
          for (const e of (wi?.entries ? Object.values(wi.entries) : [])) {
            if (e && !e.disable && e.enabled !== false) push(wName, e.comment || e.name || '', e.key || e.keys || [], await maybeEvalContent(e.content), e);
          }
        } catch (_) {}
      }
    }
  } catch (err) {
    console.warn('[ChronicleGrimoire] 世界书读取兜底:', err);
  }
  return results;
}

const LORE_MECHANIC_NOISE_RE = /(?:initvar|变量初始化|变量更新|状态栏|面板模板|文风|叙事规范|写作要求|防ooc|骰子|检定规则|指令|系统规则|思维链|cot|prompt|regex|正则)/i;

export async function collectLoreForNames(ctx, names = [], maxChars = 2600, opts = {}) {
  const all = await collectWorldInfoRawObjects(ctx, opts);
  if (!all.length) return { text: '', count: 0 };
  const cleanNames = (names || []).map(x => String(x || '').trim()).filter(Boolean);
  const filteredAll = all.filter(e => !LORE_MECHANIC_NOISE_RE.test(`${e.title || ''} ${(e.keys || []).join(' ')}`));
  const ranked = cleanNames.length
    ? filteredAll.map(e => {
        let score = 0;
        for (const nm of cleanNames) {
          if (e.title.includes(nm)) score += 6;
          if (e.keys.some(k => k === nm || k.includes(nm) || (k.length >= 2 && nm.includes(k)))) score += 5;
          else if (nm.length >= 2 && e.content.includes(nm)) score += 2;
        }
        return { score, e };
      }).filter(x => x.score >= 2).sort((a, b) => b.score - a.score)
    : filteredAll.slice(0, 6).map(e => ({ score: 1, e }));

  const parts = [];
  let used = 0;
  for (const { e } of ranked.slice(0, 10)) {
    const slice = e.content.slice(0, Math.min(800, maxChars - used));
    if (!slice) break;
    parts.push(`- [${e.title || e.book || '世界书'}] ${slice}`);
    used += slice.length;
    if (used >= maxChars) break;
  }
  return { text: parts.join('\n\n'), count: parts.length };
}

// =========================================================================
// 分源上下文采集
// =========================================================================

export async function collectStructuredContext(settings, targetNames = [], { skipLore = false } = {}) {
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) {
    return {
      userName: '林澈', cardName: '', personaText: '', cardDigest: '',
      loreDigest: '', storyDigest: '', mvuDigest: '', bodyOnlyDigest: '',
      stats: { charCard: 0, worldInfo: 0, messages: 0, cotCount: 0 },
    };
  }

  const src = settings.sources || DEFAULT_SETTINGS.sources;
  const userName = resolvePlayerName(ctx);
  const stats = { charCard: 0, worldInfo: 0, messages: 0, cotCount: 0 };
  const personaText = src.persona ? getUserPersonaRaw(ctx).slice(0, 2400) : '';

  let cardName = '';
  let cardDigest = '';
  if (src.charCard) {
    const cardList = [];
    if (ctx.groupId && Array.isArray(ctx.groups)) {
      const grp = ctx.groups.find(g => g.id === ctx.groupId);
      for (const av of grp?.members || []) {
        const c = ctx.characters?.find(x => x.avatar === av);
        if (c) cardList.push(c);
      }
    } else if (ctx.characters?.[ctx.characterId]) {
      cardList.push(ctx.characters[ctx.characterId]);
    }
    cardName = String(ctx.name2 || cardList[0]?.name || '').trim();
    const blocks = [];
    for (const c of cardList) {
      stats.charCard++;
      blocks.push([
        `作品/角色卡标题（⚠️不可当成人名）：${c.name}`,
        c.description ? `设定描述：\n${String(c.description).slice(0, 1600)}` : '',
        c.personality ? `卡片性格/文风备注（⚠️文风要求不可填入角色性格）：\n${String(c.personality).slice(0, 500)}` : '',
        c.scenario ? `场景背景：\n${String(c.scenario).slice(0, 650)}` : '',
      ].filter(Boolean).join('\n'));
    }
    cardDigest = blocks.join('\n\n---\n\n').slice(0, 2600);
  }

  let loreDigest = '';
  if (src.worldInfo && !skipLore) {
    const lore = await collectLoreForNames(ctx, targetNames, 2600, { excludeNames: settings?.inject?.worldbook?.excludeNames || '', useEjsEval: settings?.inject?.worldbook?.useEjsEval !== false });
    loreDigest = lore.text;
    stats.worldInfo = lore.count;
  }

  let mvuDigest = '';
  try {
    const sr = getStatRoot(await readAllHostVariables(ctx));
    if (sr && Object.keys(sr).length) {
      const s = JSON.stringify(sr, (k, v) => {
        if (k.startsWith('$') || k === 'crystal_palace' || k === EXT_KEY || k === 'cp_palace') return undefined;
        if (typeof v === 'string' && v.length > 340) return v.slice(0, 340) + '…';
        return v;
      }, 2);
      if (s && s !== '{}') mvuDigest = s.length > 3600 ? s.slice(0, 3600) + '\n…' : s;
    }
  } catch (_) {}

  const chatArr = Array.isArray(ctx.chat) ? ctx.chat : [];
  const depth = Math.max(1, Number(settings.historyDepth) || 14);
  const recent = chatArr.slice(-depth);
  const fullBlocks = [];
  const bodyOnlyBlocks = [];
  recent.forEach((m, idx) => {
    if (m.is_system) return;
    const floor = chatArr.length - recent.length + idx + 1;
    const speaker = m.is_user ? `${userName} (USER)` : (m.name && !isCardTitleNotCharacter(m.name) ? m.name : 'AI正文');
    const { body, cot } = splitMessageBodyAndCoT(m);
    const lines = [`[#${floor} ${speaker}]`];
    if (src.cot && cot) { stats.cotCount++; lines.push(`<思维链>\n${cot.slice(0, 750)}\n</思维链>`); }
    if (src.chatBody && body) {
      stats.messages++;
      lines.push(body.slice(0, 1800));
      bodyOnlyBlocks.push(`[#${floor} ${speaker}]\n${body.slice(0, 1600)}`);
    }
    if (lines.length > 1) fullBlocks.push(lines.join('\n'));
  });

  return {
    userName, cardName, personaText, cardDigest, loreDigest, mvuDigest,
    storyDigest: fullBlocks.join('\n\n').slice(-10500),
    bodyOnlyDigest: bodyOnlyBlocks.join('\n\n').slice(-8500),
    stats,
  };
}

export async function collectFullContext(settings, focusNames = []) {
  const sc = await collectStructuredContext(settings, focusNames);
  return {
    userName: sc.userName,
    digest: [
      sc.personaText ? `【{{user}} 人设（${sc.userName}）】\n${sc.personaText}` : '',
      sc.cardDigest ? `【角色卡背景参考】\n${sc.cardDigest}` : '',
      sc.loreDigest ? `【相关世界书设定】\n${sc.loreDigest}` : '',
      sc.mvuDigest ? `【实时状态栏变量】\n${sc.mvuDigest}` : '',
      sc.storyDigest ? `【最近聊天正文与思维链】\n${sc.storyDigest}` : '',
    ].filter(Boolean).join('\n\n====================\n\n'),
    stats: sc.stats,
  };
}

// =========================================================================
// MVU 规则提示词注入（带字数要求；不注入任何未要求的防OOC文本）
// =========================================================================

export function getEffectiveMvuRulePrompt(settings) {
  return applyWordLimitsToMvuPrompt(settings.mvuRulePrompt || DEFAULT_MVU_RULE_PROMPT, settings.wordLimits, settings.archiveDetail);
}

export function normalizeCompactCharPatch(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const o = { ...raw };
  const alias = (shortKey, fullKey) => {
    if (o[shortKey] !== undefined && o[fullKey] === undefined) {
      o[fullKey] = o[shortKey];
      delete o[shortKey];
    }
  };
  alias('n', 'name');
  alias('t', 'title');
  alias('g', 'gender');
  alias('a', 'age');
  alias('h', 'height');
  alias('r', 'race');
  alias('p', 'personality');
  alias('it', 'innerThoughts');
  alias('mt', 'mentalState');
  alias('app', 'appearance');
  alias('o', 'outfit');
  alias('oc', 'outfitComment');
  alias('bg', 'background');
  alias('rel', 'relationsSummary');
  alias('inv', 'inventory');
  alias('b', 'bonds');
  alias('ps', 'powerSystem');
  alias('fe', 'fatefulEncounters');
  alias('priv', 'privateProfile');
  if (typeof o.lv === 'string' && o.lv.trim() && !o.powerSystem) {
    o.powerSystem = { currentLevel: o.lv.trim() };
    delete o.lv;
  }
  if (o.bonds && Array.isArray(o.bonds)) {
    o.bonds = o.bonds.map(x => {
      if (!x || typeof x !== 'object') return x;
      const nb = {
        targetId: x.targetId || '',
        targetName: x.targetName || x.to || x.n || x.name || x.对象 || '',
        relation: x.relation || x.r || x.关系 || '',
        category: x.category || x.cat || '',
        affinity: x.affinity ?? x.aff ?? x.好感 ?? x.好感度,
        hostility: x.hostility ?? x.hos ?? x.恶感 ?? x.恶感度,
        comment: x.comment || x.c || x.评价 || '',
      };
      if (Array.isArray(x.unlockLocks)) nb.unlockLocks = x.unlockLocks;
      else if (Array.isArray(x.unlock)) nb.unlockLocks = x.unlock;
      if (Array.isArray(x.brokenAffinityLocks)) nb.brokenAffinityLocks = x.brokenAffinityLocks;
      if (x.unlockLock != null) nb.unlockLock = x.unlockLock;
      if (x.brokeLock != null) nb.brokeLock = x.brokeLock;
      if (x.isBaseline || x.baseline || x.initialBaseline) nb.isBaseline = true;
      if (x.lateRegistered || x.backfill) nb.lateRegistered = true;
      return nb;
    });
  }
  return o;
}

export function parseGrimoireUpdatePayload(rawInner) {
  const cleaned = stripJsComments(String(rawInner || '').trim());
  if (!cleaned) return [];
  const parsed = safeParseJSON(cleaned);
  if (parsed && typeof parsed === 'object') {
    const arr = Array.isArray(parsed)
      ? parsed
      : (Array.isArray(parsed.characters) ? parsed.characters
        : (Array.isArray(parsed.c) ? parsed.c
          : ((parsed.name || parsed.n || parsed.姓名) ? [parsed] : [])));
    return arr.map(normalizeCompactCharPatch).filter(Boolean);
  }
  // 兜底兼容模型混写的 _.set(...) 语法
  const uv = parseUpdateVariableBlock(cleaned);
  if (uv && typeof uv === 'object') {
    const src = uv.characters || uv.c;
    if (Array.isArray(src)) return src.map(normalizeCompactCharPatch).filter(Boolean);
  }
  return [];
}

export function estimateTextTokens(text) {
  const s = String(text || '');
  if (!s) return 0;
  const cjk = (s.match(/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/g) || []).length;
  const rest = s.length - cjk;
  return Math.max(1, Math.round(cjk * 0.72 + rest * 0.32));
}

export function stripGrimoireUpdateTags(text) {
  if (!text || typeof text !== 'string') return text || '';
  return text.replace(/\n*<grimoire_update\b[^>]*>[\s\S]*?<\/grimoire_update>\s*/gi, '\n').trim();
}

export function stripUpdateVariableTags(text) {
  if (!text || typeof text !== 'string') return text || '';
  return text.replace(/\n*<UpdateVariable\b[^>]*>[\s\S]*?<\/UpdateVariable>\s*/gi, '\n').trim();
}

const INJECT_RUNTIME_STATS = {
  channelBound: '',
  interceptCount: 0,
  turnCounter: 0,
  lastInjectTokens: 0,
  lastStateTokens: 0,
  lastRuleTokens: 0,
  lastSavedTokens: 0,
  totalSavedTokens: 0,
  lastCharsIncluded: 0,
  lastCharsTotal: 0,
  lastActiveNames: [],
  lastModeLabel: '待命中',
  lastNativeVarSummary: '未探测',
  lastSkippedRule: false,
  lastBudgetTrimmed: false,
  lastPrivateWoken: false,
  lastAt: 0,
};

export function getInjectRuntimeStats() {
  return { ...INJECT_RUNTIME_STATS };
}

export function detectCardVariableState(ctx = getSTContext(), settings = null) {
  if (!ctx || isPreviewMode()) {
    return { hasNativeVars: false, kind: 'none', summary: '预览模式（模拟纯文字卡 → 外挂状态栏）', keyCount: 0 };
  }
  const ownSubKey = String(settings?.mvuPath || 'stat_data.grimoire').replace(/^stat_data\./, '').split('.')[0] || 'grimoire';
  const ignoreKey = (k) => !k || k === ownSubKey || k === 'grimoire' || k.startsWith('$') || k.startsWith('_') || k === 'stat_data_meta';

  // 1. 检查 chatMetadata.variables / 最近消息 variables 中的 stat_data
  const inspectVarObj = (obj) => {
    if (!obj || typeof obj !== 'object') return 0;
    const root = (obj.stat_data && typeof obj.stat_data === 'object') ? obj.stat_data : obj;
    return Object.keys(root).filter(k => !ignoreKey(k) && root[k] !== undefined && root[k] !== null).length;
  };
  let varKeys = inspectVarObj(ctx?.chatMetadata?.variables);
  const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
  for (let i = chat.length - 1; i >= Math.max(0, chat.length - 6); i--) {
    const m = chat[i];
    if (!m || m.is_system) continue;
    const sid = m.swipe_id ?? 0;
    const cnt = inspectVarObj(m.variables?.[sid] || m.variables?.[0]);
    if (cnt > varKeys) varKeys = cnt;
  }
  if (varKeys > 0) {
    return { hasNativeVars: true, kind: 'mvu_stat_data', summary: `检测到原生 MVU 变量（${varKeys} 组）→ 仅注状态防重复`, keyCount: varKeys };
  }

  // 2. 检查最近 6 条 AI 消息是否含 <UpdateVariable> 或 _.set(
  for (let i = chat.length - 1; i >= Math.max(0, chat.length - 6); i--) {
    const m = chat[i];
    if (!m || m.is_user || !m.mes) continue;
    if (/<UpdateVariable\b/i.test(m.mes)) {
      return { hasNativeVars: true, kind: 'update_variable', summary: '检测到消息含 <UpdateVariable> → 仅注状态防重复', keyCount: 1 };
    }
  }

  // 3. 检查角色卡内嵌世界书是否含 MVU InitVar / UpdateVariable 规范
  const activeCard = ctx?.characters?.[ctx?.characterId];
  const entries = activeCard?.data?.character_book?.entries;
  const list = Array.isArray(entries) ? entries : (entries && typeof entries === 'object' ? Object.values(entries) : []);
  for (const e of list) {
    if (!e || e.enabled === false || e.disable) continue;
    const tag = `${e.comment || ''} ${e.name || ''}`;
    if (/\[?\s*InitVar\s*\]?|变量初始化|变量更新规则/i.test(tag) || /<UpdateVariable\b/i.test(String(e.content || '').slice(0, 600))) {
      return { hasNativeVars: true, kind: 'card_initvar', summary: '检测到角色卡内嵌 MVU 初始化 → 仅注状态防重复', keyCount: 1 };
    }
  }

  return { hasNativeVars: false, kind: 'none', summary: '纯文字卡（无自带变量）→ 自动启用外挂状态栏', keyCount: 0 };
}

const INTIMATE_WAKE_RE = /(亲吻|拥吻|舌吻|抚摸|爱抚|褪去|脱衣|解开|裸体|乳头|胸部|蜜穴|私处|阳具|肉棒|呻吟|喘息|情动|温存|床笫|行房|做爱|欢爱|占有|强迫|亲热|缠绵|娇喘|高潮|湿润)/;

export function getRecentChatCorpus(ctx, lookback = 6) {
  const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
  const parts = [];
  for (let i = Math.max(0, chat.length - lookback); i < chat.length; i++) {
    const m = chat[i];
    if (!m || m.is_system || !m.mes) continue;
    parts.push(stripGrimoireUpdateTags(String(m.mes)).slice(0, 1200));
  }
  return parts.join('\n');
}

function selectCharsForInjection(data, inj, ctx) {
  const all = Array.isArray(data?.characters) ? data.characters.filter(c => c && c.name && !isCharacterArchived(c) && !isCharacterDead(c)) : [];
  if (!all.length) return { selected: [], total: 0 };
  const maxN = Math.max(1, Math.min(24, Number(inj.maxCharsCount) || 6));

  if (!inj.onlyActiveChars) {
    return { selected: all.slice(0, maxN), total: all.length };
  }

  const corpus = getRecentChatCorpus(ctx, Math.max(2, Number(inj.activeLookback) || 6));
  const charCardName = String(ctx?.name2 || '').trim();
  const stickyIds = new Set(Array.isArray(data?._lastBriefIds) ? data._lastBriefIds : []);
  const scored = all.map((c, idx) => {
    let score = 0;
    if (c.isUser || c.id === 'user') score += 10000;
    if (charCardName && c.name === charCardName) score += 5000;
    if (corpus) {
      const aliases = String(c.aliases || '').split(/[、,，/｜|]+/).map(s => s.trim()).filter(s => s.length >= 2);
      const hitPos = [c.name, ...aliases].reduce((mx, k) => Math.max(mx, corpus.lastIndexOf(k)), -1);
      if (hitPos !== -1) score += 1000 + Math.round((hitPos / Math.max(1, corpus.length)) * 500);
    } else if (idx < maxN) {
      score += 500 - idx * 10;
    }
    // 上次注入粘性 +8：平手或临界边缘防闪烁掉出
    if (stickyIds.has(c.id)) score += 8;
    return { c, idx, score };
  });

  const active = scored.filter(x => x.score > 0).sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
  const picked = (active.length ? active : scored.slice(0, Math.min(2, scored.length))).slice(0, maxN);
  // 保持主角在第一位，其余按原序排列更稳定易读
  picked.sort((a, b) => a.idx - b.idx);
  return { selected: picked.map(x => x.c), total: all.length };
}

function truncStr(s, maxLen) {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  if (!maxLen || t.length <= maxLen) return t;
  return t.slice(0, Math.max(4, maxLen - 1)) + '…';
}

function formatSingleCharSnapshot(c, fields, { ultra = false, includePrivate = false, compactLevel = 0, icebreakRatio = 3 } = {}) {
  const f = fields || DEFAULT_SETTINGS.inject.fields;
  const inv = c.inventory || {};
  const wornCloth = (inv.clothing || []).filter(isItemEquipped);
  const wornEquip = (inv.equipment || []).filter(isItemEquipped);
  const headBits = [];
  if (c.isUser || c.id === 'user') headBits.push('主');
  if (f.basic) {
    if (c.gender) headBits.push(c.gender);
    if (c.age) headBits.push(c.age);
    if (!ultra && c.height) headBits.push(c.height);
    if (!ultra && c.race) headBits.push(truncStr(c.race, 12));
    if (c.title) headBits.push(truncStr(c.title, ultra ? 10 : 18));
  }
  if (f.power && c.powerSystem?.currentLevel) {
    const tag = c.powerSystem.mode === 'wealth' ? '财:' : '';
    headBits.push(`${tag}${truncStr(c.powerSystem.currentLevel, ultra ? 12 : 22)}`);
  }

  const head = `- ${c.name}${headBits.length ? `[${headBits.join('|')}]` : ''}`;
  const segs = [];

  if (f.personality && compactLevel < 2) {
    if (c.personality) segs.push(`性:${truncStr(c.personality, ultra ? 18 : (compactLevel ? 22 : 42))}`);
    if (c.mentalState) segs.push(`心境:${truncStr(c.mentalState, ultra ? 16 : (compactLevel ? 20 : 36))}`);
    if (!ultra && compactLevel === 0 && c.innerThoughts) segs.push(`心声:"${truncStr(c.innerThoughts, 34)}"`);
  }

  if (f.power && !ultra && compactLevel === 0 && c.powerSystem?.summary) {
    segs.push(`${c.powerSystem.mode === 'wealth' ? '资产' : (c.powerSystem.systemName || '力量')}:${truncStr(c.powerSystem.summary, 36)}`);
  }

  if (f.outfit) {
    if (wornCloth.length) {
      const clothNames = wornCloth.map(x => x.name).join('/');
      segs.push(`穿(${wornCloth.length}):${truncStr(clothNames, ultra ? 48 : (compactLevel ? 60 : 110))}`);
    } else if (Array.isArray(inv.clothing) && inv.clothing.length > 0) {
      segs.push('穿:全裸(已卸下全部服饰)');
    } else if (c.outfit) {
      segs.push(`穿:${truncStr(c.outfit, ultra ? 36 : 75)}`);
    }
    if (!ultra && compactLevel === 0 && c.appearance) {
      segs.push(`貌:${truncStr(c.appearance, 48)}`);
    }
  }

  if (f.equipment) {
    if (wornEquip.length) {
      const hs = getHandSlotSummary(inv.equipment || []);
      const eqNames = wornEquip.map(x => x.name).join('/');
      const hNote = hs.used > 0 ? `(${hs.mode === 'dual_1h' ? '双持' : hs.mode === 'two_hand' ? '占双手' : `${hs.used}/2手`})` : '';
      segs.push(`装:${truncStr(eqNames, ultra ? 36 : 68)}${hNote}`);
    } else if (Array.isArray(inv.equipment) && inv.equipment.length > 0 && !ultra) {
      segs.push('装:轻装未持械');
    }
  }

  if (f.inventory && compactLevel === 0) {
    const itm = (inv.items || []).slice(0, 8).map(x => x.qty > 1 ? `${x.name}×${x.qty}` : x.name).join('/');
    const prp = (inv.props || []).slice(0, 6).map(x => x.name).join('/');
    const skl = (inv.skills || []).slice(0, 6).map(x => x.name).join('/');
    if (itm) segs.push(`物:${truncStr(itm, 48)}`);
    if (prp) segs.push(`具:${truncStr(prp, 40)}`);
    if (skl) segs.push(`技:${truncStr(skl, 40)}`);
  }

  if (f.bonds && Array.isArray(c.bonds) && c.bonds.length) {
    const maxB = ultra ? 3 : (compactLevel ? 4 : 6);
    const bs = c.bonds.slice(0, maxB).map(b => {
      const r = b.relation ? b.relation.split(/[\/／]/)[0].slice(0, 6) : '';
      const ratio = Math.max(1, Math.min(6, Math.round(Number(icebreakRatio) || 3)));
      const mParts = [];
      if (b.pathologicalLock) mParts.push('🩸98');
      else if (b.collapsing) mParts.push('💔崩');
      if (b.hostilityLocked) mParts.push(`🔒${b.icebreakProgress ? `${b.icebreakProgress}/${ratio}` : ''}`);
      else if (b.icebreakProgress && (b.hostility || 0) > 0) mParts.push(`破${b.icebreakProgress}/${ratio}`);
      if (b.affinityShieldTier >= 50) mParts.push(`🛡${b.affinityShieldTier}`);
      const lockMark = mParts.length ? `[${mParts.join('·')}]` : '';
      return `${b.targetName}(${r ? r + ' ' : ''}好${b.affinity ?? 0}/恶${b.hostility ?? 0}${lockMark})`;
    }).join(',');
    segs.push(`羁:${bs}`);
  }

  if (f.encounters && !ultra && compactLevel === 0 && Array.isArray(c.fatefulEncounters) && c.fatefulEncounters.length) {
    const e0 = c.fatefulEncounters[0];
    if (e0 && e0.scene) segs.push(`初遇[${e0.targetName || ''}]:${truncStr(e0.scene, 32)}`);
  }

  if (includePrivate && c.privateProfile) {
    const pp = c.privateProfile;
    const pBits = [];
    const pts = (pp.partners || []).filter(p => p && p.name);
    if (pts.length) {
      pBits.push(`对象:${pts.map(p => `${p.name}(${p.relationType || ''}${p.count ? ' ' + p.count : ''})`).join(',')}`);
    } else {
      pBits.push('对象:无');
    }
    if (!ultra && pp.preferences) pBits.push(`偏好:${truncStr(pp.preferences, 24)}`);
    if (!ultra && pp.weaknesses) pBits.push(`弱点:${truncStr(pp.weaknesses, 22)}`);
    if (!ultra && pp.scent) pBits.push(`香:${truncStr(pp.scent, 18)}`);
    segs.push(`私{${pBits.join(';')}}`);
  }

  if (f.diary && !ultra && compactLevel === 0 && Array.isArray(c.diaries) && c.diaries.length) {
    const d0 = c.diaries[0];
    if (d0) segs.push(`日记《${truncStr(d0.title || '无题', 12)}》:${truncStr(d0.content || '', 30)}`);
  }

  return segs.length ? `${head} ${segs.join(' | ')}` : head;
}

export function buildGrimoireInjectionPayload({
  data,
  settings,
  ctx = getSTContext(),
  turnNumber = 1,
  forceFullCompare = false,
} = {}) {
  const inj = forceFullCompare
    ? {
        ...DEFAULT_SETTINGS.inject,
        ...(settings?.inject || {}),
        ...TOKEN_INJECT_PRESETS.full,
        outputMode: 'state_and_rule',
        fields: { ...TOKEN_INJECT_PRESETS.full.fields, privateProfile: !!settings?.inject?.fields?.privateProfile },
      }
    : { ...DEFAULT_SETTINGS.inject, ...(settings?.inject || {}) };

  const fields = { ...DEFAULT_SETTINGS.inject.fields, ...(inj.fields || {}) };
  const userName = data?.characters?.[0]?.name || resolvePlayerName(ctx);
  const varState = detectCardVariableState(ctx, settings);

  // 决定实际注入状态还是规则
  let wantState = false;
  let wantRule = false;
  let modeLabel = '未启用';
  if (inj.outputMode === 'auto_adapt') {
    wantState = true;
    wantRule = !varState.hasNativeVars;
    modeLabel = varState.hasNativeVars ? '智能适配·仅注状态' : '智能适配·外挂状态栏';
  } else if (inj.outputMode === 'state_and_rule') {
    wantState = true;
    wantRule = true;
    modeLabel = '状态 + 更新规则';
  } else if (inj.outputMode === 'state_only') {
    wantState = true;
    wantRule = false;
    modeLabel = '仅注状态（零输出）';
  } else if (inj.outputMode === 'rule_only') {
    wantState = false;
    wantRule = true;
    modeLabel = '仅注更新规则';
  }

  // 规则注入频率省 Token（仅在非第 1 轮且 interval > 1 时跳过规则块）
  const interval = Math.max(1, Number(inj.ruleInterval) || 1);
  let skippedRuleByInterval = false;
  if (wantRule && !forceFullCompare && interval > 1 && ((Math.max(1, turnNumber) - 1) % interval !== 0)) {
    wantRule = false;
    skippedRuleByInterval = true;
    modeLabel += `（本轮省流跳过规则）`;
  }

  // 私密档案按需唤醒
  let includePrivate = !!fields.privateProfile;
  let privateWoken = false;
  if (!includePrivate && inj.privateAutoWake && !forceFullCompare) {
    const recent = getRecentChatCorpus(ctx, 3);
    if (recent && INTIMATE_WAKE_RE.test(recent)) {
      includePrivate = true;
      privateWoken = true;
    }
  }

  const ultra = inj.tokenPreset === 'ultra';
  const { selected, total } = selectCharsForInjection(data, inj, ctx);
  const activeNames = selected.map(c => c.name);
  let budgetTrimmed = false;

  // 构建状态快照
  let stateBlock = '';
  if (wantState && selected.length) {
    const budget = Math.max(0, Number(inj.maxCharBudget) || 0);
    const buildLines = (compactLevel) => selected.map(c =>
      formatSingleCharSnapshot(c, fields, { ultra, includePrivate, compactLevel, icebreakRatio: settings?.emotion?.icebreakRatio ?? 3 })
    );

    let lines = buildLines(0);
    let body = lines.join('\n');
    if (budget > 0 && body.length > budget) {
      budgetTrimmed = true;
      lines = buildLines(1);
      body = lines.join('\n');
    }
    if (budget > 0 && body.length > budget) {
      lines = buildLines(2);
      body = lines.join('\n');
    }
    if (budget > 0 && body.length > budget) {
      const kept = [];
      let used = 0;
      for (const ln of lines) {
        if (kept.length === 0 || used + ln.length + 1 <= budget) {
          kept.push(ln.slice(0, Math.max(80, budget - used)));
          used += ln.length + 1;
        } else break;
      }
      body = kept.join('\n');
    }

    const scopeNote = selected.length < total ? `在场 ${selected.length}/${total} 人` : `共 ${total} 人`;
    stateBlock = `<grimoire_state note="当前权威实时状态（以实际穿戴/装备为准，严禁吃设定）" scope="${scopeNote}">\n${body}\n</grimoire_state>`;
  }

  // 构建更新规则
  let ruleBlock = '';
  if (wantRule) {
    if (inj.compactSchema) {
      ruleBlock = buildCompactGrimoireRulePrompt({
        userName,
        inventoryScope: settings?.inventoryScope || 'all',
        tokenPreset: inj.tokenPreset || 'balanced',
        onlyDeltaOutput: inj.onlyDeltaOutput !== false,
        includePrivate,
        emotionEnabled: !!settings?.emotion?.enabled,
        customNote: inj.customNote || '',
      });
    } else {
      ruleBlock = getEffectiveMvuRulePrompt(settings || DEFAULT_SETTINGS);
      if (inj.customNote && String(inj.customNote).trim()) {
        ruleBlock += `\n补充状态栏要求：${String(inj.customNote).trim()}`;
      }
    }
  }

  const sections = [];
  if (stateBlock || ruleBlock) {
    // 观测者 v5.4 防误清洗保护：利用其内置白名单前缀 [档案阁· 避免预设清洗/SFW 正则破坏 JSON 协议
    const guardHead = inj.observerCompat
      ? `[档案阁·${GRIMOIRE_INJECT_MARKER}]`
      : `[${GRIMOIRE_INJECT_MARKER}]`;
    sections.push(guardHead);
    if (stateBlock) {
      const deadList = (Array.isArray(data?.characters) ? data.characters : []).filter(isCharacterDead);
      if (deadList.length) {
        const dNames = deadList.slice(0, 12).map(c => `${c.name}${c.deathCause ? `(${c.deathCause.slice(0, 14)})` : ''}`).join('、');
        stateBlock += `\n[已故角色：${dNames}（已确认死亡，切勿无故复活或令其现身）]`;
      }
      if (varState.hasNativeVars) {
        stateBlock += `\n[原生变量提醒：星辉典籍**不替代**角色卡自带的变量更新协议（如 <UpdateVariable> / JSONPatch）。请照常更新原卡的主角姓名（如「${userName}」勿留“未命名”）、新队友建档、装备与生存/世界数值。]`;
      }
      if (settings?.emotion?.overrideHostVars !== false || settings?.mvuProjector?.enabled !== false) {
        stateBlock += `\n[权威对齐：若角色卡自带好感/恶感变量与上方星辉典籍数值有出入，一律以星辉典籍为准并同步修正卡内变量。]`;
      }
      sections.push(stateBlock);
    }
    if (inj.outfitToStory === true && Array.isArray(data?.characters) && data.characters.length) {
      const pendingEvs = Array.isArray(data._pendingOutfitEvents) ? data._pendingOutfitEvents.slice(-6) : [];
      const cueLines = [];
      if (pendingEvs.length) {
        const evText = pendingEvs.map((ev) => {
          if (ev.action === 'preset') return `${ev.charName} 换上套装「${ev.itemName}」`;
          if (ev.action === 'unequip') return `${ev.charName} 脱下/卸下「${ev.itemName}」`;
          return `${ev.charName} 穿上/装备「${ev.itemName}」`;
        }).join('；');
        cueLines.push(`⚡ 玩家刚在典籍衣橱操作：${evText}（请在本轮正文中自然体现脱衣/换装后的动作、露肤度、手感或角色情绪反应，勿生硬报菜名）。`);
      }
      const targets = selected.length ? selected : data.characters.filter(c => c && c.name && !isCharacterArchived(c)).slice(0, 4);
      for (const ch of targets) {
        if (!ch?.name || isCharacterArchived(ch)) continue;
        const st = groupWornState(ch);
        const wornClothNames = st.wornCloth.map(x => x.name).filter(Boolean);
        const unwornClothNames = (ch.inventory?.clothing || []).filter(x => x && !isItemEquipped(x)).map(x => x.name).filter(Boolean);
        if (!st.wornCloth.length && (ch.inventory?.clothing?.length || 0) > 0) {
          cueLines.push(`- ${ch.name}：已脱去全部衣物（赤裸/未着寸缕）。`);
        } else if (!st.hasSurface && st.innerAll.length) {
          cueLines.push(`- ${ch.name}：已脱去外装，仅着贴身衣物（${wornClothNames.slice(0, 4).join('、')}）${unwornClothNames.length ? `｜已卸：${unwornClothNames.slice(0, 3).join('、')}` : ''}。`);
        } else if (wornClothNames.length) {
          cueLines.push(`- ${ch.name}：正穿「${wornClothNames.slice(0, 6).join('、')}」${unwornClothNames.length ? `｜已卸下：${unwornClothNames.slice(0, 3).join('、')}` : ''}。`);
        }
      }
      if (cueLines.length) {
        sections.push(`<grimoire_outfit_sync>\n以下角色实时着装状态必须准确反映在本轮正文描写中：\n${cueLines.join('\n')}\n</grimoire_outfit_sync>`);
      }
    }
    if (ruleBlock) sections.push(ruleBlock);
  }

  let fullBlock = sections.join('\n');
  if (inj.observerCompat && fullBlock) {
    // 兼容观测者 v5.4 Text Completion 的 [档案阁·...] 保护区正则（遇 \n\n[ 会提前截断）
    fullBlock = fullBlock.replace(/\n{2,}\[/g, '\n[');
  }
  const prefillLine = (wantState || wantRule)
    ? `\n[星辉典籍核对：严格承接上方 <grimoire_state> 中的实际穿戴、手持武器与好感；${wantRule ? '正文彻底结束后按需在最末尾输出 <grimoire_update> JSON 增量。' : '本轮无需输出 <grimoire_update>。'}]\n`
    : '';

  const stateTokens = estimateTextTokens(stateBlock);
  const ruleTokens = estimateTextTokens(ruleBlock);
  const estTokens = estimateTextTokens(fullBlock);

  return {
    stateBlock,
    ruleBlock,
    fullBlock,
    prefillLine,
    wantState,
    wantRule,
    varState,
    stats: {
      charsIncluded: selected.length,
      charsTotal: total,
      activeNames,
      estTokens,
      stateTokens,
      ruleTokens,
      modeLabel,
      nativeVarKind: varState.kind,
      nativeVarSummary: varState.summary,
      skippedRuleByInterval,
      budgetTrimmed,
      privateWoken,
    },
  };
}

function getPromptMsgText(msg) {
  if (!msg) return '';
  if (typeof msg.content === 'string') return msg.content;
  if (Array.isArray(msg.content)) {
    return msg.content.filter(p => p && p.type === 'text').map(p => p.text || '').join('\n');
  }
  return '';
}

function mapPromptMsgText(msg, fn, { mode = 'all' } = {}) {
  if (!msg) return;
  if (typeof msg.content === 'string') {
    msg.content = fn(msg.content);
  } else if (Array.isArray(msg.content)) {
    if (mode === 'last') {
      for (let i = msg.content.length - 1; i >= 0; i--) {
        const p = msg.content[i];
        if (p && p.type === 'text') {
          msg.content[i] = { ...p, text: fn(p.text || '') };
          return;
        }
      }
    } else {
      for (let i = 0; i < msg.content.length; i++) {
        const p = msg.content[i];
        if (p && p.type === 'text') {
          msg.content[i] = { ...p, text: fn(p.text || '') };
        }
      }
    }
  }
}

// =========================================================================
// 独立情感规则注入引擎（外挂世界书模式 · v1.3.2 全量状态机修复）
// =========================================================================

const EMOTION_RUNTIME_STATS = {
  mainInterceptCount: 0,
  subInjectCount: 0,
  lastMainTokens: 0,
  lastBondCount: 0,
  lastLockedCount: 0,
  lastPathoCount: 0,
  lastAt: 0,
  lastHostOverrideCount: 0,
  lastGuardIntercepts: 0,
};

export function getEmotionRuntimeStats() {
  return { ...EMOTION_RUNTIME_STATS };
}

export function normalizeBrokenLocks(raw) {
  const arr = Array.isArray(raw) ? raw : [];
  const valid = new Set(AFFINITY_LOCK_STAGES);
  const out = [];
  for (const x of arr) {
    const n = Math.round(Number(x));
    if (valid.has(n) && !out.includes(n)) out.push(n);
  }
  return out.sort((a, b) => a - b);
}

export function hasBrokenAffThresholdLock(brokenSet, affBase, useAffLocks = true) {
  if (!useAffLocks || affBase < 50) return true;
  // 找到 >= affBase 的最低好感锁档位（50/60/70/80/90），避免调高阈值后被旧 50 锁绕过！
  const reqStage = AFFINITY_LOCK_STAGES.find(st => st >= affBase) || 50;
  return brokenSet.has(reqStage);
}

export function areSameSexChars(charA, charB) {
  const gA = normalizeGender(charA?.gender);
  const gB = normalizeGender(charB?.gender);
  return !!gA && !!gB && gA === gB && (gA === '男' || gA === '女');
}

export function areOppositeSexChars(charA, charB) {
  const gA = normalizeGender(charA?.gender);
  const gB = normalizeGender(charB?.gender);
  return (gA === '男' && gB === '女') || (gA === '女' && gB === '男');
}

export function isBondHostilityLocked(bond, emotionCfg = null) {
  if (!bond) return false;
  const hos = Number(bond.hostility) || 0;
  if (hos <= 0) return false;
  const threshold = Math.max(0, Math.min(99, Math.round(numOr(emotionCfg?.hostilityLockThreshold, 20))));
  if (emotionCfg?.strictZeroLock) return hos > 0;
  return !!bond.hostilityLocked || hos > threshold;
}

export function getBondShieldTier(bond, emotionCfg = null) {
  if (!bond) return 0;
  const aff = Number(bond.affinity) || 0;
  if (aff <= 0) return 0;
  const broken = new Set(normalizeBrokenLocks(bond.brokenAffinityLocks));
  const useAffLocks = emotionCfg?.enableAffinityLocks !== false;
  const saved = Number(bond.affinityShieldTier) || 0;
  const affBase = Math.max(20, Math.min(90, Math.round(numOr(emotionCfg?.affinityLockThreshold, 50))));
  let tier = saved;
  if (aff >= 90 && (!useAffLocks || broken.has(90))) tier = Math.max(tier, 90);
  else if (aff >= 80 && (!useAffLocks || broken.has(80))) tier = Math.max(tier, 80);
  else if (aff >= affBase && hasBrokenAffThresholdLock(broken, affBase, useAffLocks)) tier = Math.max(tier, 50);
  return tier;
}

export function computeFreshShieldTier(aff, brokenLocks, emotionCfg = null) {
  const a = clamp0100(aff);
  if (a <= 0) return 0;
  const broken = new Set(normalizeBrokenLocks(brokenLocks));
  const useAffLocks = emotionCfg?.enableAffinityLocks !== false;
  const affBase = Math.max(20, Math.min(90, Math.round(numOr(emotionCfg?.affinityLockThreshold, 50))));
  if (a >= 90 && (!useAffLocks || broken.has(90))) return 90;
  if (a >= 80 && (!useAffLocks || broken.has(80))) return 80;
  if (a >= affBase && hasBrokenAffThresholdLock(broken, affBase, useAffLocks)) return 50;
  return 0;
}

export function getNextUnbrokenAffinityLock(bond, emotionCfg = null) {
  if (!bond || emotionCfg?.enableAffinityLocks === false) return null;
  const broken = new Set(normalizeBrokenLocks(bond.brokenAffinityLocks));
  for (const st of AFFINITY_LOCK_STAGES) {
    if (!broken.has(st)) return st;
  }
  return null;
}

export function isProactiveConfessReady(bond, sourceChar = null, targetChar = null, emotionCfg = null) {
  if (!bond || emotionCfg?.enableProactiveConfess === false) return false;
  if (bond.collapsing || bond.pathologicalLock || bond.pathologicalBroken) return false;
  const aff = Number(bond.affinity) || 0;
  const hos = Number(bond.hostility) || 0;
  const broken = new Set(normalizeBrokenLocks(bond.brokenAffinityLocks));
  if (emotionCfg?.sameSexCapEnabled !== false && sourceChar && targetChar && areSameSexChars(sourceChar, targetChar)) {
    const cap = Math.max(50, Math.min(99, Math.round(numOr(emotionCfg?.sameSexCapValue, 80))));
    if (cap <= 80) return false;
  }
  return aff > 80 && hos < 30 && (emotionCfg?.enableAffinityLocks === false || broken.has(80));
}

export function getBondEmotionBadges(bond, sourceChar = null, targetChar = null, emotionCfg = null) {
  if (!bond) return [];
  const emo = emotionCfg || DEFAULT_SETTINGS.emotion;
  const chips = [];
  const aff = Number(bond.affinity) || 0;
  const hos = Number(bond.hostility) || 0;
  const ratio = Math.max(1, Math.min(6, Math.round(numOr(emo.icebreakRatio, 3))));
  const prog = hos > 0 ? Math.max(0, Math.round(Number(bond.icebreakProgress) || 0)) : 0;
  const broken = normalizeBrokenLocks(bond.brokenAffinityLocks);
  const brokenSet = new Set(broken);
  const sameSex = emo.sameSexCapEnabled !== false && sourceChar && targetChar && areSameSexChars(sourceChar, targetChar);
  const ssCap = Math.max(50, Math.min(99, Math.round(numOr(emo.sameSexCapValue, 80))));

  if ((bond.pathologicalLock && aff > 0 && hos > 0) || (emo.enablePathological98 !== false && aff > 90 && hos > 90 && !bond.pathologicalBroken)) {
    chips.push({
      cls: 'is-patho',
      text: '🩸 病态癫狂 · 双98死锁',
      title: '好感与恶感均超过 90，好恶卡死在 98；唯有任一方与其他异性突破 80 好感锁方可解除并坠落至 0',
    });
  } else if (bond.pathologicalBroken && aff > 0) {
    chips.push({
      cls: 'is-collapse',
      text: `💔 98死锁已破${bond.pathologicalBreakerName ? `(${bond.pathologicalBreakerName})` : ''} · 好感坠落至0`,
      title: '因移情其他异性破 80 好感锁，病态死锁已碎，好感持续下降直至归 0',
    });
  } else if (bond.collapsing && aff > 0) {
    const mult = numOr(emo.collapseMultiplier, 2);
    chips.push({
      cls: 'is-collapse',
      text: `💔 好感崩塌加速 ×${mult}`,
      title: `破 80 锁后好感跌破 ${numOr(emo.collapseBelowAffinity, 50)} 且恶感-好感 ≥ ${numOr(emo.collapseDiffThreshold, 30)}，加速掉落直至归 0`,
    });
  }

  if (isProactiveConfessReady(bond, sourceChar, targetChar, emo)) {
    chips.push({
      cls: 'is-confess',
      text: '💘 主动表露期',
      title: '好感 > 80 且已破 80 锁、恶感 < 30，角色依性格有概率主动表露好感',
    });
  }

  if (isBondHostilityLocked(bond, emo)) {
    chips.push({
      cls: '',
      text: `🔒 恶感封锁 · 破冰 ${prog}/${ratio}`,
      title: `恶感未彻底归 0 前禁止提升好感，每 +${ratio} 有效好感仅降 1 点恶感`,
    });
  } else if (prog > 0) {
    chips.push({
      cls: 'is-ice',
      text: `❄ 破冰累计 ${prog}/${ratio}`,
      title: `再累计 ${Math.max(1, ratio - prog)} 点有效正向分可抵消 1 点恶感`,
    });
  }

  const shield = getBondShieldTier(bond, emo);
  if (shield >= 90 && emo.requireHos100After90 !== false && !bond.pathologicalLock && !bond.pathologicalBroken) {
    chips.push({
      cls: 'is-shield',
      text: '🛡 90锁护盾 · 恶感100才掉好感',
      title: '好感突破 90 锁后，恶感必须达到 100 才会扣除好感（双>90将进入98病态死锁）',
    });
  } else if (shield >= 80 && !bond.pathologicalLock) {
    const c80 = Math.round(numOr(emo.hostilityCapAfter80, 90));
    chips.push({
      cls: 'is-shield',
      text: `🛡 80锁护盾 · 恶感锁${c80}${hos >= c80 ? '(已顶)' : ''}`,
      title: `好感先破 80 锁，恶感最高锁在 ${c80}；若好感跌破 ${numOr(emo.collapseBelowAffinity, 50)} 且差值 ≥ ${numOr(emo.collapseDiffThreshold, 30)} 将加速崩塌`,
    });
  } else if (shield >= 50) {
    const c50 = Math.round(numOr(emo.hostilityCapAfter50, 50));
    const baseLbl = Math.round(numOr(emo.affinityLockThreshold, 50));
    chips.push({
      cls: 'is-shield',
      text: `🛡 ${baseLbl}锁护盾 · 恶感锁${c50}${hos >= c50 ? '(已顶)' : ''}`,
      title: `好感先破 ${baseLbl} 锁，恶感最高锁在 ${c50}，直至好感归 0 才继续涨恶感`,
    });
  }

  if (sameSex && aff >= ssCap) {
    chips.push({
      cls: 'is-samesex',
      text: `🤝 同性上限 ${ssCap}`,
      title: `同性角色好感最高不超过 ${ssCap}（后续为更进一步的阶段；可在情感规则页调整或关闭）`,
    });
  }

  if (emo.enableAffinityLocks !== false && !(sameSex && aff >= ssCap)) {
    const nextLock = getNextUnbrokenAffinityLock(bond, emo);
    if (nextLock && ((nextLock < 100 && aff >= nextLock) || (nextLock === 100 && aff >= 99))) {
      chips.push({
        cls: 'is-aff-gate',
        text: `🔑 待破好感锁 ${nextLock}`,
        title: `好感卡在 ${nextLock === 100 ? '99→100' : nextLock}，需要触发对应契机后方可继续突破（可在编辑弹窗中手动解锁）`,
      });
    } else if (brokenSet.size > 0 && shield === 0) {
      chips.push({
        cls: 'is-aff-gate',
        text: `🔓 已破锁 ${broken.join('/')}`,
        title: '已突破的好感锁阶段',
      });
    }
  }

  return chips;
}

export function countLockedBonds(data, emotionCfg = null) {
  let total = 0;
  let locked = 0;
  let shieldCount = 0;
  let pathoCount = 0;
  let gateWaiting = 0;
  for (const c of (data?.characters || [])) {
    for (const b of (c?.bonds || [])) {
      total++;
      if (isBondHostilityLocked(b, emotionCfg)) locked++;
      if (getBondShieldTier(b, emotionCfg) >= 50) shieldCount++;
      if ((b.pathologicalLock && (b.affinity || 0) > 0 && (b.hostility || 0) > 0) || ((b.affinity || 0) > 90 && (b.hostility || 0) > 90 && emotionCfg?.enablePathological98 !== false && !b.pathologicalBroken)) {
        pathoCount++;
      }
      const nl = getNextUnbrokenAffinityLock(b, emotionCfg);
      if (nl && ((nl < 100 && (b.affinity || 0) >= nl) || (nl === 100 && (b.affinity || 0) >= 99))) gateWaiting++;
    }
  }
  return { total, locked, shieldCount, pathoCount, gateWaiting };
}

export function hasOppositeSexBreak80(data, charObj, excludeCharId = '', excludeCharName = '', emotionCfg = null) {
  if (!data || !charObj) return null;
  const gSelf = normalizeGender(charObj.gender);
  if (gSelf !== '男' && gSelf !== '女') return null;
  const chars = Array.isArray(data.characters) ? data.characters : [];
  const byId = new Map(chars.map(x => [x.id, x]));
  const byName = new Map(chars.map(x => [x.name, x]));
  const needLock = emotionCfg?.enableAffinityLocks !== false;

  for (const b of (charObj.bonds || [])) {
    if (!b) continue;
    const other = byId.get(b.targetId) || byName.get(b.targetName) || null;
    if (!other) continue;
    if ((excludeCharId && other.id === excludeCharId) || (excludeCharName && other.name === excludeCharName)) continue;
    if (other.id === charObj.id) continue;
    if (!areOppositeSexChars(charObj, other)) continue;
    const aff = Number(b.affinity) || 0;
    const broken = normalizeBrokenLocks(b.brokenAffinityLocks);
    if (aff > 80 && (!needLock || broken.includes(80))) {
      return other.name;
    }
  }
  return null;
}

export function applyEmotionMathGuard(existBond, incomingAff, incomingHos, emotionCfg, ctxInfo = {}) {
  const newAffRaw = clamp0100(incomingAff);
  const newHosRaw = clamp0100(incomingHos);
  const sourceChar = ctxInfo?.sourceChar || null;
  const targetChar = ctxInfo?.targetChar || null;
  const rawBond = ctxInfo?.rawBond || null;
  const reasons = [];

  const existLocks = new Set(normalizeBrokenLocks(existBond?.brokenAffinityLocks));
  const rawUnlocks = [];
  if (rawBond && typeof rawBond === 'object') {
    if (Array.isArray(rawBond.brokenAffinityLocks)) rawUnlocks.push(...rawBond.brokenAffinityLocks);
    if (Array.isArray(rawBond.unlockLocks)) rawUnlocks.push(...rawBond.unlockLocks);
    if (Array.isArray(rawBond.unlock)) rawUnlocks.push(...rawBond.unlock);
    if (rawBond.unlockLock != null) rawUnlocks.push(rawBond.unlockLock);
    if (rawBond.brokeLock != null) rawUnlocks.push(rawBond.brokeLock);
  }
  const normalizedUnlocks = normalizeBrokenLocks(rawUnlocks);

  if (!emotionCfg?.enabled || !emotionCfg?.enforceMathGuard) {
    for (const st of normalizedUnlocks) existLocks.add(st);
    return {
      affinity: newAffRaw,
      hostility: newHosRaw,
      hostilityLocked: !!existBond?.hostilityLocked && newHosRaw > 0,
      icebreakProgress: newHosRaw > 0 ? Math.max(0, Math.round(Number(existBond?.icebreakProgress) || 0)) : 0,
      brokenAffinityLocks: Array.from(existLocks).sort((a, b) => a - b),
      affinityShieldTier: newAffRaw > 0 ? (Number(existBond?.affinityShieldTier) || 0) : 0,
      hostilityCappedByAffinity: !!existBond?.hostilityCappedByAffinity && newAffRaw > 0,
      collapsing: !!existBond?.collapsing && newAffRaw > 0,
      pathologicalLock: !!existBond?.pathologicalLock && newAffRaw > 0 && newHosRaw > 0,
      pathologicalBroken: !!existBond?.pathologicalBroken && newAffRaw > 0,
      pathologicalBreakerName: newAffRaw > 0 ? String(existBond?.pathologicalBreakerName || '') : '',
      guarded: false,
      reasons: ['硬校验未开启，按原值通过'],
    };
  }

  const threshold = Math.max(0, Math.min(99, Math.round(numOr(emotionCfg.hostilityLockThreshold, 20))));
  const ratio = Math.max(1, Math.min(6, Math.round(numOr(emotionCfg.icebreakRatio, 3))));
  const strictZero = !!emotionCfg.strictZeroLock;
  const strictEarlyIce = !!emotionCfg.strictEarlyIcebreak;
  const maxHosDrop = Math.max(0, Math.min(30, Math.round(numOr(emotionCfg.maxHosDropPerTurn, 0))));
  const affBase = Math.max(20, Math.min(90, Math.round(numOr(emotionCfg.affinityLockThreshold, 50))));
  const cap50 = Math.max(10, Math.min(95, Math.round(numOr(emotionCfg.hostilityCapAfter50, 50))));
  const cap80 = Math.max(50, Math.min(99, Math.round(numOr(emotionCfg.hostilityCapAfter80, 90))));
  const colBelow = Math.max(10, Math.min(75, Math.round(numOr(emotionCfg.collapseBelowAffinity, 50))));
  const colDiff = Math.max(10, Math.min(80, Math.round(numOr(emotionCfg.collapseDiffThreshold, 30))));
  const colMult = Math.max(1.5, Math.min(5, numOr(emotionCfg.collapseMultiplier, 2)));
  const useAffLocks = emotionCfg.enableAffinityLocks !== false;
  const capAffLocks = useAffLocks && emotionCfg.affinityLockAutoCap !== false;
  const sameSexOn = emotionCfg.sameSexCapEnabled !== false;
  const sameSexCap = Math.max(50, Math.min(99, Math.round(numOr(emotionCfg.sameSexCapValue, 80))));
  const isSameSex = Boolean(ctxInfo?.isSameSex ?? (sameSexOn && sourceChar && targetChar && areSameSexChars(sourceChar, targetChar)));
  const autoSeedBaseline = emotionCfg.autoSeedBaselineLocks !== false;

  const tryApplyUnlocks = (curOldAff, curCandAff, blockReason) => {
    if (!normalizedUnlocks.length) return;
    if (blockReason) {
      reasons.push(`拦截破锁 [${normalizedUnlocks.join('/')}]：${blockReason}`);
      return;
    }
    for (const st of normalizedUnlocks) {
      if (isSameSex && st >= sameSexCap) {
        reasons.push(`拦截破锁 ${st}：受同性好感上限 ${sameSexCap} 限制`);
        continue;
      }
      const prevStage = AFFINITY_LOCK_STAGES[AFFINITY_LOCK_STAGES.indexOf(st) - 1];
      const hasPrev = !prevStage || existLocks.has(prevStage);
      if (!hasPrev) {
        reasons.push(`拦截跳级破锁 ${st}：须先破前序锁 ${prevStage}`);
        continue;
      }
      const minNeed = st === 100 ? 99 : st;
      if (curCandAff >= st || curOldAff >= minNeed) {
        if (!existLocks.has(st)) {
          existLocks.add(st);
          reasons.push(`🔓 已破好感锁 ${st}`);
        }
      } else {
        reasons.push(`拦截破锁 ${st}：当前好感未达门槛 ${minNeed}`);
      }
    }
  };

  let finalAff = newAffRaw;
  let finalHos = newHosRaw;
  let guarded = false;

  // ========== 首次建档羁绊 ==========
  if (!existBond) {
    const isBaselineOrLate = !!(
      rawBond?.isBaseline || rawBond?.baseline || rawBond?.initialBaseline || rawBond?.lateRegistered || ctxInfo?.isBaseline
    );
    if (isSameSex && finalAff > sameSexCap) {
      reasons.push(`同性好感上限：${finalAff} → ${sameSexCap}`);
      finalAff = sameSexCap;
      guarded = true;
    }
    if (isBaselineOrLate && autoSeedBaseline && useAffLocks) {
      // 既有亲友/补录角色首次建档：自动继承严格低于初始好感的好感锁（防止 loving family 或漏记楼层被错卡回 50）
      for (const st of AFFINITY_LOCK_STAGES) {
        if (isSameSex && st >= sameSexCap) break;
        if ((st < 100 && finalAff > st) || (st === 100 && finalAff >= 100)) {
          existLocks.add(st);
        }
      }
      if (existLocks.size) {
        reasons.push(`首次建档(${rawBond?.lateRegistered ? '补录' : '既有关系'})自动继承已破锁 [${Array.from(existLocks).join('/')}]`);
      }
    }
    const hosLocked = finalHos > 0 && (strictZero || finalHos > threshold);
    tryApplyUnlocks(0, finalAff, hosLocked ? '初始恶感已触发封锁' : '');

    if (capAffLocks) {
      for (const st of AFFINITY_LOCK_STAGES) {
        if (st < 100 && finalAff > st && !existLocks.has(st)) {
          reasons.push(`卡好感锁 ${st}：${finalAff} → ${st}（需契机破锁或标 isBaseline/lateRegistered）`);
          finalAff = st;
          guarded = true;
          break;
        }
        if (st === 100 && finalAff >= 100 && !existLocks.has(100)) {
          reasons.push(`卡终锁 100：${finalAff} → 99`);
          finalAff = 99;
          guarded = true;
          break;
        }
      }
    }
    if (isSameSex) {
      for (const st of Array.from(existLocks)) {
        if (st >= sameSexCap) existLocks.delete(st);
      }
    }
    const shieldTier = hosLocked ? 0 : computeFreshShieldTier(finalAff, Array.from(existLocks), emotionCfg);
    const isPatho = emotionCfg.enablePathological98 !== false && finalAff > 90 && finalHos > 90;
    if (isPatho) {
      if (finalAff > 98) { finalAff = 98; guarded = true; }
      if (finalHos > 98) { finalHos = 98; guarded = true; }
      reasons.push('🩸 触发双90病态癫狂 · 卡98死锁');
    }
    return {
      affinity: finalAff,
      hostility: finalHos,
      hostilityLocked: hosLocked,
      icebreakProgress: 0,
      brokenAffinityLocks: Array.from(existLocks).sort((a, b) => a - b),
      affinityShieldTier: shieldTier,
      hostilityCappedByAffinity: false,
      collapsing: false,
      pathologicalLock: isPatho,
      pathologicalBroken: false,
      pathologicalBreakerName: '',
      guarded,
      reasons,
    };
  }

  // ========== 已有羁绊增量结算 ==========
  const oldAff = clamp0100(existBond.affinity ?? 0);
  const oldHos = clamp0100(existBond.hostility ?? 0);
  const oldProg = oldHos > 0 ? Math.max(0, Math.round(Number(existBond.icebreakProgress) || 0)) : 0;
  const wasHosLocked = oldHos > 0 && (!!existBond.hostilityLocked || oldHos > threshold || strictZero);
  let shieldTier = getBondShieldTier(existBond, emotionCfg);
  let collapsing = !!existBond.collapsing && oldAff > 0;
  let pathoLock = !!existBond.pathologicalLock && oldAff > 0 && oldHos > 0 && emotionCfg.enablePathological98 !== false;
  let pathoBroken = !!existBond.pathologicalBroken && oldAff > 0;
  let pathoBreaker = pathoBroken ? String(existBond.pathologicalBreakerName || '') : '';
  let hosCapped = false;
  let finalProg = oldProg;

  // Step 1: 双 90 病态癫狂（98 死锁）期间
  if (pathoLock && !pathoBroken) {
    if (finalAff > 98) { reasons.push(`98死锁上限：好感 ${finalAff} → 98`); finalAff = 98; guarded = true; }
    if (finalHos > 98) { reasons.push(`98死锁上限：恶感 ${finalHos} → 98`); finalHos = 98; guarded = true; }
    if (finalAff < oldAff) { reasons.push(`98死锁未破：拦截好感下跌 ${finalAff} → ${oldAff}`); finalAff = oldAff; guarded = true; }
    // 同步锁住恶感下限（防 AI 轻描淡写把 98 死锁恶感直接降到 0）
    if (finalHos < oldHos) { reasons.push(`98死锁未破：拦截恶感下跌 ${finalHos} → ${oldHos}`); finalHos = oldHos; guarded = true; }
    if (normalizedUnlocks.length) {
      reasons.push(`拦截破锁 [${normalizedUnlocks.join('/')}]：处于双90病态98死锁`);
      guarded = true;
    }
  } else {
    // Step 2: 若已因移情打破 98 死锁，好感只许降不许升直至归 0
    if (pathoBroken && finalAff > oldAff) {
      reasons.push(`98死锁已破(${pathoBreaker || '移情'})：拦截好感上涨 ${finalAff} → ${oldAff}`);
      finalAff = oldAff;
      guarded = true;
    }

    // Step 2b: 可选限制单轮恶感最大直降（防止 AI 跳过 3:1 一键清空恶感）
    if (maxHosDrop > 0 && oldHos > 0 && (oldHos - finalHos) > maxHosDrop) {
      const clampedHos = oldHos - maxHosDrop;
      reasons.push(`单轮恶感降幅上限(${maxHosDrop})：${oldHos}→${finalHos} 截断为 ${clampedHos}`);
      finalHos = clampedHos;
      guarded = true;
    }

    // Step 3: 恶感封锁（或开启早期严格 3:1）→ 拦截好感上涨并按 N:1 累计破冰
    if ((wasHosLocked || (strictEarlyIce && oldHos > 0)) && finalAff > oldAff && oldHos > 0) {
      const gain = finalAff - oldAff;
      if (finalHos === oldHos) {
        const totalProg = oldProg + gain;
        const drop = Math.floor(totalProg / ratio);
        finalProg = totalProg % ratio;
        finalHos = Math.max(0, oldHos - drop);
        if (finalHos === 0) finalProg = 0;
        reasons.push(`🔒${wasHosLocked ? '恶感封锁' : '早期破冰'}：拦好感 +${gain} → ${ratio}:1 折算恶感 -${oldHos - finalHos}（余 ${finalProg}/${ratio}）`);
      } else {
        reasons.push(`🔒${wasHosLocked ? '恶感封锁' : '早期破冰'}：恶感未归0，拦好感 ${finalAff} → ${oldAff}`);
      }
      finalAff = oldAff;
      guarded = true;
    }

    // Step 4: 好感破 90 锁护盾：恶感必须到 100 才会掉好感（非 98 死锁打破态）
    if (
      emotionCfg.requireHos100After90 !== false &&
      !pathoBroken &&
      shieldTier >= 90 &&
      oldAff >= 90 &&
      finalAff < oldAff &&
      finalHos < 100
    ) {
      reasons.push(`🛡90锁护盾：恶感 ${finalHos}<100，拦截好感下跌 ${finalAff} → ${oldAff}`);
      finalAff = oldAff;
      guarded = true;
    }

    // Step 5: 崩塌加速（好感曾破 80 锁且跌破阈值，或 98 死锁已破）
    if (finalAff < oldAff && (collapsing || pathoBroken)) {
      const drop = oldAff - finalAff;
      const ampDrop = Math.max(drop + 1, Math.round(drop * colMult));
      const nextA = Math.max(0, oldAff - ampDrop);
      reasons.push(`💔崩塌加速 ×${colMult}：原降 -${drop} 放大为 -${oldAff - nextA}（好感 → ${nextA}）`);
      finalAff = nextA;
    }

    // Step 5b: 【修复中危 Bug #1】延迟到现在才校验并接纳本轮破锁，绝不允许恶锁/崩塌/移情期间偷破锁！
    const unlockBlockReason = wasHosLocked
      ? '恶感封锁中禁止破好感锁'
      : pathoBroken
        ? '98死锁已破坠落期禁止破锁'
        : collapsing
          ? '好感崩塌加速期禁止破锁'
          : (strictEarlyIce && oldHos > 0)
            ? '严苛早期破冰期间恶感未清零'
            : '';
    if (normalizedUnlocks.length) {
      const prevSize = existLocks.size;
      tryApplyUnlocks(oldAff, finalAff, unlockBlockReason);
      if (unlockBlockReason || existLocks.size === prevSize) {
        if (normalizedUnlocks.some(st => !existLocks.has(st))) guarded = true;
      }
    }

    // Step 6: 六道好感锁（50-60-70-80-90-100）硬卡未破锁
    if (capAffLocks && finalAff > oldAff) {
      for (const st of AFFINITY_LOCK_STAGES) {
        if (st < 100 && finalAff > st && !existLocks.has(st)) {
          reasons.push(`🔑卡好感锁 ${st}：${finalAff} → ${st}`);
          finalAff = st;
          guarded = true;
          break;
        }
        if (st === 100 && finalAff >= 100 && !existLocks.has(100)) {
          reasons.push(`🔑卡终锁 100：${finalAff} → 99`);
          finalAff = 99;
          guarded = true;
          break;
        }
      }
    }

    // Step 7: 同性好感上限（修复中危 Bug #5：清理所有 >= sameSexCap 的锁）
    if (isSameSex && finalAff > sameSexCap) {
      reasons.push(`🤝同性好感上限：${finalAff} → ${sameSexCap}`);
      finalAff = sameSexCap;
      guarded = true;
    }
    if (isSameSex) {
      for (const st of Array.from(existLocks)) {
        if (st >= sameSexCap) existLocks.delete(st);
      }
    }

    // Step 8: 更新好感护盾等级（修复中危 Bug #3：严格要求破 affBase 对应锁！）
    if (!wasHosLocked && !collapsing && !pathoBroken) {
      if (finalAff >= 90 && (!useAffLocks || existLocks.has(90))) shieldTier = Math.max(shieldTier, 90);
      else if (finalAff >= 80 && (!useAffLocks || existLocks.has(80))) shieldTier = Math.max(shieldTier, 80);
      else if (finalAff >= affBase && hasBrokenAffThresholdLock(existLocks, affBase, useAffLocks)) {
        shieldTier = Math.max(shieldTier, 50);
      }
    }

    // Step 9: 好感护盾反向封锁恶感上限（仅当好感仍 > 0 且未进入破 90 锁或死锁破裂态）
    if (finalAff > 0 && !pathoBroken) {
      if (shieldTier === 50 && finalHos > cap50) {
        reasons.push(`🛡${affBase}锁护盾：恶感封顶 ${finalHos} → ${cap50}（好感归0后解锁）`);
        finalHos = cap50;
        hosCapped = true;
        guarded = true;
      } else if (shieldTier === 80 && finalHos > cap80) {
        reasons.push(`🛡80锁护盾：恶感封顶 ${finalHos} → ${cap80}`);
        finalHos = cap80;
        hosCapped = true;
        guarded = true;
      }
    }

    // Step 10: 检查是否新触发「崩塌加速」（破 80 锁后好感 < colBelow 且 恶感 - 好感 >= colDiff）
    if (!collapsing && shieldTier >= 80 && finalAff > 0 && finalAff < colBelow && (finalHos - finalAff) >= colDiff) {
      collapsing = true;
      reasons.push(`💔触发好感崩塌加速（好感<${colBelow} 且 恶-好=${finalHos - finalAff}≥${colDiff}）`);
    }

    // Step 11: 检查是否新进入「双 90 病态癫狂 · 98 死锁」
    if (emotionCfg.enablePathological98 !== false && !pathoBroken && finalAff > 90 && finalHos > 90) {
      pathoLock = true;
      if (finalAff > 98) { finalAff = 98; guarded = true; }
      if (finalHos > 98) { finalHos = 98; guarded = true; }
      reasons.push('🩸进入双90病态癫狂 · 卡98死锁');
    }
  }

  // Step 12: 好感彻底归 0 → 护盾/锁印/崩塌/病态全部清零解除
  if (finalAff === 0) {
    if (shieldTier > 0 || existLocks.size > 0 || collapsing || pathoLock || pathoBroken) {
      reasons.push('好感归 0：已解除全部好感护盾、好感锁与崩塌/死锁状态');
    }
    shieldTier = 0;
    hosCapped = false;
    collapsing = false;
    pathoLock = false;
    pathoBroken = false;
    pathoBreaker = '';
    existLocks.clear();
  }

  // Step 13: 恶感彻底归 0 → 恶感封锁、破冰余数与病态死锁解除
  const nextHosLocked = finalHos === 0 ? false : (wasHosLocked || finalHos > threshold || strictZero);
  if (finalHos === 0) {
    if (wasHosLocked) reasons.push('恶感归 0：已解除恶感封锁');
    finalProg = 0;
    pathoLock = false;
  }

  return {
    affinity: finalAff,
    hostility: finalHos,
    hostilityLocked: nextHosLocked,
    icebreakProgress: finalProg,
    brokenAffinityLocks: Array.from(existLocks).sort((a, b) => a - b),
    affinityShieldTier: shieldTier,
    hostilityCappedByAffinity: hosCapped,
    collapsing,
    pathologicalLock: pathoLock,
    pathologicalBroken: pathoBroken,
    pathologicalBreakerName: pathoBreaker,
    guarded,
    reasons,
  };
}

// 双向一致性扫描：支持 mutual(双向防误锁·推荐) / single(单向连锁双方) + 异性破80锁破局 + 同性上限清理
export function reconcileAllBondsEmotionState(data, emotionCfg) {
  if (!data || !Array.isArray(data.characters) || !emotionCfg?.enabled || !emotionCfg?.enforceMathGuard) return 0;
  const chars = data.characters;
  const byId = new Map(chars.map(x => [x.id, x]));
  const byName = new Map(chars.map(x => [x.name, x]));
  const sameSexOn = emotionCfg.sameSexCapEnabled !== false;
  const sameSexCap = Math.max(50, Math.min(99, Math.round(numOr(emotionCfg.sameSexCapValue, 80))));
  const pathoOn = emotionCfg.enablePathological98 !== false;
  const pathoMode = emotionCfg.pathologicalTriggerMode === 'single' ? 'single' : 'mutual';
  let adjusted = 0;

  const findRevBond = (cFrom, cTo) => {
    if (!cTo || !Array.isArray(cTo.bonds)) return null;
    return cTo.bonds.find(rb => (rb.targetId && rb.targetId === cFrom.id) || (rb.targetName && rb.targetName === cFrom.name)) || null;
  };

  for (const cA of chars) {
    for (const bAB of (cA.bonds || [])) {
      // 恶感或好感归 0 时清理残留的 pathologicalLock
      if (bAB.pathologicalLock && ((Number(bAB.affinity) || 0) <= 0 || (Number(bAB.hostility) || 0) <= 0)) {
        bAB.pathologicalLock = false;
        adjusted++;
      }

      const cB = byId.get(bAB.targetId) || byName.get(bAB.targetName) || null;
      if (!cB || cB.id === cA.id) continue;

      // 1. 同性好感上限与残留锁清理（修复中危 Bug #5）
      if (sameSexOn && areSameSexChars(cA, cB)) {
        const curAff = Number(bAB.affinity) || 0;
        const oldLocks = normalizeBrokenLocks(bAB.brokenAffinityLocks);
        const filteredLocks = oldLocks.filter(x => x < sameSexCap);
        if (curAff > sameSexCap) {
          bAB.affinity = sameSexCap;
          adjusted++;
        }
        if (filteredLocks.length !== oldLocks.length) {
          bAB.brokenAffinityLocks = filteredLocks;
          adjusted++;
        }
        if (filteredLocks.length !== oldLocks.length || (bAB.affinityShieldTier || 0) >= sameSexCap) {
          const freshTier = computeFreshShieldTier(bAB.affinity, bAB.brokenAffinityLocks, emotionCfg);
          if ((bAB.affinityShieldTier || 0) !== freshTier) {
            bAB.affinityShieldTier = freshTier;
            adjusted++;
          }
        }
      }

      if (!pathoOn) continue;
      const bBA = findRevBond(cA, cB);
      const abHigh = (Number(bAB.affinity) || 0) > 90 && (Number(bAB.hostility) || 0) > 90;
      const baHigh = !!(bBA && (Number(bBA.affinity) || 0) > 90 && (Number(bBA.hostility) || 0) > 90);
      const abActive = (bAB.pathologicalLock && !bAB.pathologicalBroken) || (abHigh && !bAB.pathologicalBroken);
      const baActive = !!(bBA && ((bBA.pathologicalLock && !bBA.pathologicalBroken) || (baHigh && !bBA.pathologicalBroken)));

      const pairTriggered = pathoMode === 'single'
        ? (abActive || baActive)
        : (abActive && baActive);

      if (pairTriggered) {
        const breakerA = hasOppositeSexBreak80(data, cA, cB.id, cB.name, emotionCfg);
        const breakerB = hasOppositeSexBreak80(data, cB, cA.id, cA.name, emotionCfg);
        const breaker = breakerA || breakerB;
        if (breaker) {
          for (const bx of [bAB, bBA]) {
            if (!bx) continue;
            bx.pathologicalLock = false;
            bx.pathologicalBroken = true;
            bx.pathologicalBreakerName = breaker;
            bx.collapsing = (Number(bx.affinity) || 0) > 0;
            adjusted++;
          }
        } else {
          for (const bx of [bAB, bBA]) {
            if (!bx) continue;
            if (!bx.pathologicalLock) { bx.pathologicalLock = true; adjusted++; }
            if ((Number(bx.affinity) || 0) > 98) { bx.affinity = 98; adjusted++; }
            if ((Number(bx.hostility) || 0) > 98) { bx.hostility = 98; adjusted++; }
          }
        }
      } else if (pathoMode === 'mutual' && abActive) {
        // 双向模式下仅单方双 >90：只锁该方自己（不误锁对方低好感），且仍可因 A 或 B 移情破 80 锁打破
        const breakerA = hasOppositeSexBreak80(data, cA, cB.id, cB.name, emotionCfg);
        const breakerB = hasOppositeSexBreak80(data, cB, cA.id, cA.name, emotionCfg);
        const breaker = breakerA || breakerB;
        if (breaker) {
          bAB.pathologicalLock = false;
          bAB.pathologicalBroken = true;
          bAB.pathologicalBreakerName = breaker;
          bAB.collapsing = (Number(bAB.affinity) || 0) > 0;
          adjusted++;
        } else {
          if (!bAB.pathologicalLock) { bAB.pathologicalLock = true; adjusted++; }
          if ((Number(bAB.affinity) || 0) > 98) { bAB.affinity = 98; adjusted++; }
          if ((Number(bAB.hostility) || 0) > 98) { bAB.hostility = 98; adjusted++; }
        }
      }
    }
  }
  return adjusted;
}

export function resetBondsAffinityToZero(data, { charId = null, resetHostility = false } = {}) {
  const next = structuredCloneSafe(data);
  let count = 0;
  for (const c of (next?.characters || [])) {
    if (charId && c.id !== charId) continue;
    for (const b of (c.bonds || [])) {
      b.affinity = 0;
      b.brokenAffinityLocks = [];
      b.affinityShieldTier = 0;
      b.hostilityCappedByAffinity = false;
      b.collapsing = false;
      b.pathologicalLock = false;
      b.pathologicalBroken = false;
      b.pathologicalBreakerName = '';
      if (resetHostility) {
        b.hostility = 0;
        b.hostilityLocked = false;
        b.icebreakProgress = 0;
      }
      b.category = inferBondCategory(b.relation || '', b.affinity, b.hostility, b.category);
      count++;
    }
    c.updatedAt = Date.now();
  }
  return { data: next, count };
}

export function buildEmotionBondStateLines(data, settings, ctx = getSTContext()) {
  const chars = Array.isArray(data?.characters) ? data.characters : [];
  if (!chars.length) return { lines: [], lockedCount: 0, bondCount: 0, pathoCount: 0, activeLockStages: [] };
  const emo = settings?.emotion || DEFAULT_SETTINGS.emotion;
  const ratio = Math.max(1, Math.min(6, Math.round(numOr(emo.icebreakRatio, 3))));
  const byId = new Map(chars.map(x => [x.id, x]));
  const byName = new Map(chars.map(x => [x.name, x]));
  const userChar = chars[0] || null;
  const userName = userChar?.name || resolvePlayerName(ctx);
  const ssCap = Math.max(50, Math.min(99, Math.round(numOr(emo.sameSexCapValue, 80))));

  const lines = [];
  const otherLines = [];
  const nextStageSet = new Set();
  let lockedCount = 0;
  let bondCount = 0;
  let pathoCount = 0;

  const formatOne = (srcChar, dstChar, dstName, b, includePersonality) => {
    const aff = Number(b.affinity) || 0;
    const hos = Number(b.hostility) || 0;
    const locked = isBondHostilityLocked(b, emo);
    const prog = hos > 0 ? Math.max(0, Math.round(Number(b.icebreakProgress) || 0)) : 0;
    const broken = normalizeBrokenLocks(b.brokenAffinityLocks);
    const nextLock = getNextUnbrokenAffinityLock(b, emo);
    const shield = getBondShieldTier(b, emo);
    const sameSex = emo.sameSexCapEnabled !== false && dstChar && areSameSexChars(srcChar, dstChar);
    const tags = [];

    if ((b.pathologicalLock && aff > 0 && hos > 0) || (emo.enablePathological98 !== false && aff > 90 && hos > 90 && !b.pathologicalBroken)) {
      tags.push('🩸双90卡98');
    } else if (b.pathologicalBroken && aff > 0) {
      tags.push(`💔98锁已破(${b.pathologicalBreakerName || '移情'})→0`);
    } else if (b.collapsing && aff > 0) {
      tags.push(`💔崩塌×${numOr(emo.collapseMultiplier, 2)}→0`);
    }

    if (isProactiveConfessReady(b, srcChar, dstChar, emo)) {
      tags.push('💘可主动表露');
    }

    if (locked) tags.push(`🔒恶锁·破${prog}/${ratio}`);
    else if (hos > 0) tags.push(`破${prog}/${ratio}`);

    if (shield >= 90 && emo.requireHos100After90 !== false && !b.pathologicalLock && !b.pathologicalBroken) {
      tags.push('🛡90盾');
    } else if (shield >= 80 && !b.pathologicalLock) {
      tags.push(`🛡80盾≤${numOr(emo.hostilityCapAfter80, 90)}`);
    } else if (shield >= 50) {
      tags.push(`🛡${numOr(emo.affinityLockThreshold, 50)}盾≤${numOr(emo.hostilityCapAfter50, 50)}`);
    }

    if (sameSex) tags.push(`同性≤${ssCap}`);
    if (emo.enableAffinityLocks !== false) {
      if (broken.length) tags.push(`破:${broken.join('/')}`);
      if (nextLock && !(sameSex && nextLock > ssCap)) {
        if ((nextLock < 100 && aff >= nextLock - 10) || (nextLock === 100 && aff >= 90)) {
          nextStageSet.add(nextLock);
        }
        if ((nextLock < 100 && aff >= nextLock) || (nextLock === 100 && aff >= 99)) {
          tags.push(`🔑卡${nextLock}`);
        }
      }
    }

    const diff = aff - hos;
    const diffTxt = hos > 0 ? (diff < 0 ? `恶>好(${diff})` : (diff > 0 ? `好>恶(+${diff})` : '持平')) : '无恶';
    const persHint = includePersonality && srcChar.personality
      ? `｜性:${String(srcChar.personality).replace(/\s+/g, ' ').slice(0, 14)}`
      : '';
    return `- ${srcChar.name}${srcChar.gender ? `(${srcChar.gender})` : ''}→${dstName}: 好${aff}/恶${hos} [${tags.join('|')}${tags.length ? '|' : ''}${diffTxt}]${persHint}`;
  };

  for (const c of chars) {
    if (!c || !c.name) continue;
    const bonds = Array.isArray(c.bonds) ? c.bonds : [];
    if (!c.isUser) {
      const toUser = bonds.find(b => b.targetId === 'user' || b.targetName === userName);
      if (toUser) {
        bondCount++;
        if (isBondHostilityLocked(toUser, emo)) lockedCount++;
        if ((toUser.pathologicalLock && (toUser.affinity || 0) > 0 && (toUser.hostility || 0) > 0) || (emo.enablePathological98 !== false && (toUser.affinity || 0) > 90 && (toUser.hostility || 0) > 90 && !toUser.pathologicalBroken)) {
          pathoCount++;
        }
        lines.push(formatOne(c, userChar, userName, toUser, true));
      } else if (emo.forceDefaultZero) {
        const sameSexTag = emo.sameSexCapEnabled !== false && areSameSexChars(c, userChar) ? `|同性≤${ssCap}` : '';
        lines.push(`- ${c.name}${c.gender ? `(${c.gender})` : ''}→${userName}: 未建档[陌生归0/既有亲友按背景/漏记须补录${sameSexTag}]`);
      }
    }
    // 补充关键的「主角→NPC」与「NPC↔NPC」羁绊（高好感/破80锁/病态锁/高恶感），便于模型判定双向98锁与异性破80破局！
    for (const b of bonds) {
      if (!c.isUser && (b.targetId === 'user' || b.targetName === userName)) continue;
      const aff = Number(b.affinity) || 0;
      const hos = Number(b.hostility) || 0;
      const broken = normalizeBrokenLocks(b.brokenAffinityLocks);
      const isNotable = b.pathologicalLock || b.pathologicalBroken || b.collapsing || (aff > 80 && broken.includes(80)) || (aff >= 60 && hos >= 40) || hos >= 60;
      if (!isNotable) continue;
      const dst = byId.get(b.targetId) || byName.get(b.targetName) || null;
      otherLines.push(formatOne(c, dst, b.targetName || dst?.name || '?', b, false));
    }
  }

  if (otherLines.length) {
    lines.push('【其他关键双向/群像羁绊（供98死锁与异性破80锁判定）】');
    lines.push(...otherLines.slice(0, 8));
  }

  const activeLockStages = Array.from(nextStageSet).sort((a, b) => a - b);
  return { lines, lockedCount, bondCount, pathoCount, activeLockStages };
}

export function buildEmotionRulePayload({ data, settings, ctx = getSTContext(), forSubApi = false } = {}) {
  const emo = { ...DEFAULT_SETTINGS.emotion, ...(settings?.emotion || {}) };
  const userName = data?.characters?.[0]?.name || resolvePlayerName(ctx);
  const ratio = Math.max(1, Math.min(6, Math.round(numOr(emo.icebreakRatio, 3))));
  const threshold = Math.max(0, Math.min(99, Math.round(numOr(emo.hostilityLockThreshold, 20))));
  const affThreshold = Math.max(20, Math.min(90, Math.round(numOr(emo.affinityLockThreshold, 50))));

  const bondState = (emo.includeBondState || forSubApi || emo.onDemandLockHint !== false)
    ? buildEmotionBondStateLines(data, settings, ctx)
    : { lines: [], lockedCount: 0, bondCount: 0, pathoCount: 0, activeLockStages: [] };

  const headerLine = emo.observerCompat && !forSubApi
    ? `[档案阁·${EMOTION_RULE_MARKER}]`
    : `[${EMOTION_RULE_MARKER}]`;

  const sections = [headerLine];

  if (emo.overrideCardRule) {
    sections.push(
      `[情感演进优先级与格式隔离] 角色好感与恶感的涨跌幅度、锁位与态度表现以本约束为准（${emo.forceDefaultZero ? '陌生初见默认0/0；前楼漏记须回溯补录；既有亲友按背景给基础好感，⚠️夫妻/恋人等名分≠必然高好感' : '按本约束双轨结算'}）。⚠️重要格式隔离：若当前预设或角色卡本身带有变量更新块或其他追踪块，请**保持其原有的外层隐藏包裹标签与原有字段值（如 source）原封不动**，严禁拆掉其外层标签把任何裸 JSON 吐进可见回复正文！`
    );
  }

  const bodyText = renderEmotionRuleTemplateText(emo.ruleText, emo, {
    activeLockStages: bondState.activeLockStages,
  }).replace(/\{\{user\}\}/g, userName).trim();
  sections.push(bodyText);

  const extra = String(emo.customNote || '').trim();
  if (extra) {
    sections.push(`补充自定义情感要求：${extra}`);
  }

  if ((emo.includeBondState || forSubApi) && bondState.lines.length) {
    sections.push(`<cg_emotion_state>\n${bondState.lines.join('\n')}\n</cg_emotion_state>`);
  }

  let fullBlock = sections.join('\n');
  if (emo.observerCompat && !forSubApi && fullBlock) {
    fullBlock = fullBlock.replace(/\n{2,}\[/g, '\n[');
  }

  const estTokens = estimateTextTokens(fullBlock);
  const prefillLine = `\n（情感核对：陌生0/0、漏记补录、亲友按背景、名分≠高好感；恶>${threshold}锁好感且${ratio}:1破冰；50~100锁需契机；破${affThreshold}锁恶≤${numOr(emo.hostilityCapAfter50, 50)}、破80锁恶≤${numOr(emo.hostilityCapAfter80, 90)}、破90锁恶100才掉好；双>90卡98；${emo.sameSexCapEnabled !== false ? `同性≤${numOr(emo.sameSexCapValue, 80)}；` : ''}按性格与差值演绎。）\n`;

  return {
    fullBlock,
    prefillLine,
    stats: {
      estTokens,
      bondCount: bondState.bondCount,
      lockedCount: bondState.lockedCount,
      pathoCount: bondState.pathoCount,
      activeLockStages: bondState.activeLockStages,
      ratio,
      threshold,
      affThreshold,
      templateLabel: EMOTION_RULE_TEMPLATES[emo.templateId]?.label || '自定义',
    },
  };
}

// 修复高危 Bug #4：跳过 relations/bonds/关系网 子树，防止把 A→B 的好感误覆写成 B→主角！
const REL_CONTAINER_KEYS = new Set([
  'relations', 'bonds', 'relationships', 'social', 'rel',
  '关系', '关系网', '人际关系', '羁绊', '人物关系', '社交', '好感列表', '他人关系',
]);

export async function overrideHostBondVariables(data, settings, { force = false } = {}) {
  const emo = settings?.emotion;
  if (!force && emo?.overrideHostVars === false) return { ok: false, skipped: true, count: 0 };
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) return { ok: false, reason: '预览模式无宿主变量', count: 0 };

  const chars = Array.isArray(data?.characters) ? data.characters : [];
  const userChar = chars.find(c => c && (c.isUser || c.id === 'user')) || chars[0] || null;
  const userName = userChar?.name || resolvePlayerName(ctx);
  const bondByCharName = new Map();
  const registerTarget = (charObj, bond) => {
    const val = {
      affinity: clamp0100(bond.affinity ?? 0),
      hostility: clamp0100(bond.hostility ?? 0),
    };
    const nm = String(charObj?.name || bond.targetName || '').trim();
    if (nm && !bondByCharName.has(nm)) bondByCharName.set(nm, val);
    for (const al of splitAliases(charObj?.aliases || '')) {
      if (al && !bondByCharName.has(al)) bondByCharName.set(al, val);
    }
  };
  // 优先采用 NPC → 主角 的好恶感
  for (const c of chars) {
    if (!c || c.isUser || !c.name) continue;
    const toU = (c.bonds || []).find(b => b.targetId === 'user' || b.targetName === userName || /^(?:user|you|\{\{user\}\}|<user>|你)$/i.test(String(b.targetName || '').trim()));
    if (toU) registerTarget(c, toU);
  }
  // 兜底：若某 NPC 尚未建立指向主角的羁绊，但主角卡已记录对该 NPC 的好恶感，同样对齐校正
  if (userChar && Array.isArray(userChar.bonds)) {
    for (const b of userChar.bonds) {
      if (!b?.targetName) continue;
      const npc = chars.find(c => c && !c.isUser && ((b.targetId && c.id === b.targetId) || c.name === b.targetName));
      const keyName = npc?.name || String(b.targetName).trim();
      if (keyName && !bondByCharName.has(keyName)) {
        registerTarget(npc || { name: keyName }, b);
      }
    }
  }
  if (!bondByCharName.size) return { ok: true, count: 0 };

  const AFF_KEYS = ['好感度', '好感', '好感值', '亲密度', '喜爱度', 'affinity', 'affection', 'favor', 'favorability', 'likeability', 'likability', 'intimacy', 'bond'];
  const HOS_KEYS = ['恶感度', '恶感', '敌意', '厌恶度', 'hostility', 'dislike', 'hatred', 'antipathy'];

  const setNumSlot = (node, key, numVal) => {
    if (!Object.prototype.hasOwnProperty.call(node, key)) return 0;
    const cur = node[key];
    if (typeof cur === 'number') {
      if (cur === numVal) return 0;
      node[key] = numVal;
      return 1;
    }
    if (typeof cur === 'string' && /^-?\d+(?:\.\d+)?$/.test(cur.trim())) {
      if (Number(cur.trim()) === numVal) return 0;
      node[key] = numVal;
      return 1;
    }
    if (Array.isArray(cur) && (typeof cur[0] === 'number' || (typeof cur[0] === 'string' && /^-?\d+(?:\.\d+)?$/.test(cur[0].trim())))) {
      if (Number(cur[0]) === numVal) return 0;
      cur[0] = typeof cur[0] === 'number' ? numVal : String(numVal);
      return 1;
    }
    if (cur && typeof cur === 'object' && !Array.isArray(cur)) {
      for (const subK of ['value', 'val', 'current', '当前', '当前值', '数值']) {
        if (typeof cur[subK] === 'number') {
          if (cur[subK] === numVal) return 0;
          cur[subK] = numVal;
          return 1;
        }
      }
    }
    return 0;
  };

  const writeValues = (node, target) => {
    let h = 0;
    for (const ak of AFF_KEYS) h += setNumSlot(node, ak, target.affinity);
    for (const hk of HOS_KEYS) h += setNumSlot(node, hk, target.hostility);
    return h;
  };

  const patchTree = (root) => {
    let hits = 0;
    const seen = new Set();
    const walk = (node, keyHint, depth, ownerCharName, inRelSubtree) => {
      if (!node || typeof node !== 'object' || node._cgMirror === true || depth > 8 || seen.has(node)) return;
      seen.add(node);
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length && i < 60; i++) {
          walk(node[i], '', depth + 1, ownerCharName, inRelSubtree);
        }
        return;
      }

      if (inRelSubtree) {
        // 仅当关系条目明确指向 {{user}} 且已知所属角色时才覆写，绝不误改 NPC↔NPC！
        const targetLabel = String(node.targetName || node.target || node.对象 || node.目标 || node.姓名 || keyHint || '').trim();
        if (ownerCharName && (targetLabel === userName || /^(?:user|you|\{\{user\}\}|<user>|你|主角|队长)$/i.test(targetLabel))) {
          const t = bondByCharName.get(ownerCharName);
          if (t) hits += writeValues(node, t);
        }
        return;
      }

      const explicitName = String(node.姓名 || node.名字 || node.name || '').trim();
      const nodeName = explicitName || String(keyHint || '').trim();
      const matchedTarget = nodeName ? bondByCharName.get(nodeName) : null;
      const nextOwner = matchedTarget ? nodeName : ownerCharName;

      if (matchedTarget) {
        hits += writeValues(node, matchedTarget);
      }

      for (const [k, v] of Object.entries(node)) {
        if (!v || typeof v !== 'object') continue;
        const kLow = String(k).trim().toLowerCase();
        const enteringRel = REL_CONTAINER_KEYS.has(kLow) || REL_CONTAINER_KEYS.has(String(k).trim());
        walk(v, k, depth + 1, nextOwner, enteringRel);
      }
    };
    walk(root, '', 0, '', false);
    return hits;
  };

  let totalHits = 0;
  try {
    if (ctx?.chatMetadata?.variables?.stat_data && typeof ctx.chatMetadata.variables.stat_data === 'object') {
      totalHits += patchTree(ctx.chatMetadata.variables.stat_data);
      if (totalHits > 0) {
        try { ctx.saveMetadata?.(); } catch (_) { try { ctx.saveChatDebounced?.(); } catch (__) {} }
      }
    }
  } catch (err) {
    console.warn('[ChronicleGrimoire] 覆写 chatMetadata 好感变量异常:', err);
  }

  // 同步覆写最新 AI 楼层的 m.variables[swipe_id].stat_data（避免楼层快照遮盖聊天级变量）
  try {
    const chat = Array.isArray(ctx?.chat) ? ctx.chat : [];
    for (let i = chat.length - 1; i >= 0; i--) {
      const m = chat[i];
      if (!m || m.is_user || m.is_system) continue;
      const sid = m.swipe_id ?? 0;
      const mv = m.variables?.[sid] ?? m.variables?.[0];
      if (mv?.stat_data && typeof mv.stat_data === 'object') {
        const floorHits = patchTree(mv.stat_data);
        if (floorHits > 0) {
          totalHits = Math.max(totalHits, floorHits);
          try { ctx.saveChatDebounced?.(); } catch (_) {}
        }
        break;
      }
    }
  } catch (err) {
    console.warn('[ChronicleGrimoire] 覆写最新楼层好感变量异常:', err);
  }

  const th = getTavernHelper();
  try {
    if (th && typeof th.getVariables === 'function' && typeof th.insertOrAssignVariables === 'function') {
      const chatVars = await Promise.resolve(th.getVariables({ type: 'chat' })).catch(() => null);
      if (chatVars?.stat_data && typeof chatVars.stat_data === 'object') {
        const clone = structuredCloneSafe(chatVars.stat_data);
        const thHits = patchTree(clone);
        if (thHits > 0) {
          await Promise.resolve(th.insertOrAssignVariables({ stat_data: clone }, { type: 'chat' }));
          totalHits = Math.max(totalHits, thHits);
        }
      }
      const msgVars = await Promise.resolve(th.getVariables({ type: 'message', message_id: 'latest' })).catch(() => null);
      if (msgVars?.stat_data && typeof msgVars.stat_data === 'object') {
        const mClone = structuredCloneSafe(msgVars.stat_data);
        const mHits = patchTree(mClone);
        if (mHits > 0) {
          await Promise.resolve(th.insertOrAssignVariables({ stat_data: mClone }, { type: 'message', message_id: 'latest' }));
          totalHits = Math.max(totalHits, mHits);
        }
      }
    }
  } catch (err) {
    console.warn('[ChronicleGrimoire] TavernHelper 覆写好感变量异常:', err);
  }

  if (totalHits > 0 && data && typeof data === 'object') {
    try {
      const freshHost = await readAllHostVariables(ctx);
      const freshRoot = getStatRoot(freshHost);
      if (freshRoot && typeof freshRoot === 'object') {
        const sStr = JSON.stringify(freshRoot, (k, v) => (v && typeof v === 'object' && v._cgMirror === true ? undefined : v));
        if (sStr && sStr !== '{}') {
          const h = `sd:${sStr.length}:${hashTextSeed(sStr)}`;
          const prevH = Array.isArray(data._processedMvuHashes) ? data._processedMvuHashes : [];
          if (!prevH.includes(h)) data._processedMvuHashes = [...prevH, h].slice(-60);
        }
      }
    } catch (_) {}
  }

  EMOTION_RUNTIME_STATS.lastHostOverrideCount = totalHits;
  return { ok: true, count: totalHits };
}


/** 专供副 API JSON 提取使用的极简高密度数值规则摘要（比主 AI 演出协议省 ~5000 字，返回后仍由 applyEmotionMathGuard 100% 硬校验） */
export function buildSubApiCompactEmotionRule({ data, settings, ctx = getSTContext() } = {}) {
  const emo = { ...DEFAULT_SETTINGS.emotion, ...(settings?.emotion || {}) };
  const ratio = Math.max(1, Math.min(6, Math.round(numOr(emo.icebreakRatio, 3))));
  const threshold = Math.max(0, Math.min(99, Math.round(numOr(emo.hostilityLockThreshold, 20))));
  const affThreshold = Math.max(20, Math.min(90, Math.round(numOr(emo.affinityLockThreshold, 50))));
  const bondState = buildEmotionBondStateLines(data, settings, ctx);
  const lockStages = emo.enableAffinityLocks !== false ? '；50/60/70/80/90/100 设好感锁（未达契机停滞，本轮剧情确已兑现契机时在对应 bond 加 "unlockLocks":[锁值]）' : '';
  const sameSex = emo.sameSexCapEnabled !== false ? `；同性角色好感上限 ≤${Math.round(numOr(emo.sameSexCapValue, 80))}` : '';
  const lines = [
    `1) 陌生初见默认 affinity:0, hostility:0；前楼已出场漏记须回溯累计并标 "lateRegistered":true；既有亲友按真实感情给基线(熟人10~20/朋友25~40/挚友亲人45~75)并标 "isBaseline":true；⚠️夫妻/未婚/恋人等名分≠高好感（联姻/强迫/冷战/利益可为 0~20 好感伴高恶感）。`,
    `2) 日常单轮好感变动 0~+3（重大生死付出 +4~+6）；恶感 >${threshold} 触发恶锁禁涨好感（须恶感归0解锁）；恶感 >0 期间正向分按 ${ratio}:1 抵消恶感${lockStages}。`,
    `3) 好感先破 ${affThreshold} 锁则恶感上限 ≤${numOr(emo.hostilityCapAfter50, 50)}，先破 80 锁则恶感上限 ≤${numOr(emo.hostilityCapAfter80, 90)}${emo.enablePathological98 !== false ? '；好>90且恶>90触发双98病态锁' : ''}${sameSex}。`,
  ];
  if (bondState.lines.length) {
    lines.push(`当前已登记羁绊锁态：\n${bondState.lines.join('\n')}`);
  }
  return lines.join('\n');
}

export function exportEmotionRuleAsWorldbook(settings) {
  const emo = { ...DEFAULT_SETTINGS.emotion, ...(settings?.emotion || {}) };
  const rendered = renderEmotionRuleTemplateText(emo.ruleText, emo);
  const full = emo.customNote?.trim()
    ? `${rendered}\n\n补充自定义情感要求：${emo.customNote.trim()}`
    : rendered;
  return buildEmotionWorldbookExport(emo, full);
}

let _inQuietCallDepth = 0;

export function createGrimoirePromptInterceptor(getState) {
  const isSyntheticAnchorMsg = (m) => {
    if (!m || m.role !== 'system') return false;
    const txt = getPromptMsgText(m);
    return txt.includes(GRIMOIRE_INJECT_MARKER) || txt.includes(EMOTION_RULE_MARKER);
  };

  const insertAnchorMessage = (chatArr, content, position, depthVal) => {
    const tail = chatArr[chatArr.length - 1];
    const hasTrailingPrefill = !!(tail && tail.role === 'assistant');
    // 保护预设末尾的「后置 CoT/骰子/格式指令 (system) + 思考预填 (assistant)」三明治不被拆散：
    // 从末尾跳过所有 trailing assistant 预填以及紧贴预填之前的预设后置 system 指令，停在最后一条真实对话消息之后
    let safeEndIdx = chatArr.length;
    if (hasTrailingPrefill) {
      safeEndIdx = chatArr.length - 1;
      while (safeEndIdx > 0 && chatArr[safeEndIdx - 1]?.role === 'assistant') {
        safeEndIdx--;
      }
      while (safeEndIdx > 0 && chatArr[safeEndIdx - 1]?.role === 'system' && !isSyntheticAnchorMsg(chatArr[safeEndIdx - 1])) {
        safeEndIdx--;
      }
    }
    const anchor = { role: 'system', content };
    if (position === 'top') {
      chatArr.unshift(anchor);
    } else if (position === 'depth') {
      const d = Math.max(0, Math.round(numOr(depthVal, 1)));
      if (d === 0) {
        chatArr.splice(safeEndIdx, 0, anchor);
      } else {
        let counted = 0;
        let insertAt = 0;
        for (let i = safeEndIdx - 1; i >= 0; i--) {
          if (isSyntheticAnchorMsg(chatArr[i])) continue;
          counted++;
          if (counted === d) { insertAt = i; break; }
        }
        chatArr.splice(insertAt, 0, anchor);
      }
    } else {
      chatArr.splice(safeEndIdx, 0, anchor);
    }
    return { tail, hasTrailingPrefill };
  };

  const hasUnclosedThinkingTag = (text) => {
    const s = String(text || '');
    const pairs = [
      [/<thinking\b[^>]*>/gi, /<\/thinking>/gi],
      [/<thought\b[^>]*>/gi, /<\/thought>/gi],
      [/<cot\b[^>]*>/gi, /<\/cot>/gi],
      [/<liwe\b[^>]*>/gi, /<\/liwe>/gi],
    ];
    for (const [openRe, closeRe] of pairs) {
      let lastOpen = -1;
      let lastClose = -1;
      let om;
      while ((om = openRe.exec(s)) !== null) lastOpen = om.index;
      if (lastOpen === -1) continue;
      let cm;
      while ((cm = closeRe.exec(s)) !== null) lastClose = cm.index;
      if (lastOpen > lastClose) return true;
    }
    return false;
  };

  const appendOpenThinkingLine = (tail, guardPhrase, line) => {
    if (!tail || !line) return;
    const tailText = getPromptMsgText(tail);
    if (hasUnclosedThinkingTag(tailText) && !tailText.includes(guardPhrase)) {
      mapPromptMsgText(tail, (t) => t + line, { mode: 'last' });
    }
  };

  const onChatPromptReady = (eventData) => {
    try {
      if (_inQuietCallDepth > 0) return;
      if (!eventData || !Array.isArray(eventData.chat) || !eventData.chat.length) return;
      const { settings, data } = getState() || {};
      const isDry = !!eventData.dryRun;

      // 通道 A：典籍状态栏与规则注入（独立受 settings.inject 控制）
      const inj = settings?.inject;
      if (inj?.enabled && inj.channel === 'hook') {
        let savedChars = 0;

        if (inj.stripHistoryBlocks !== false) {
          for (let i = 0; i < eventData.chat.length; i++) {
            const m = eventData.chat[i];
            if (!m || m.role !== 'assistant') continue;
            const txt = getPromptMsgText(m);
            if (txt && /<grimoire_update\b/i.test(txt)) {
              mapPromptMsgText(m, (t) => {
                const stripped = stripGrimoireUpdateTags(t);
                savedChars += Math.max(0, t.length - stripped.length);
                return stripped;
              });
            }
          }
        }

        if (inj.stripHistoryUV) {
          let lastUvIdx = -1;
          for (let i = eventData.chat.length - 1; i >= 0; i--) {
            const m = eventData.chat[i];
            if (m && m.role === 'assistant' && /<UpdateVariable\b/i.test(getPromptMsgText(m))) {
              lastUvIdx = i;
              break;
            }
          }
          for (let i = 0; i < lastUvIdx; i++) {
            const m = eventData.chat[i];
            if (!m || m.role !== 'assistant') continue;
            const txt = getPromptMsgText(m);
            if (txt && /<UpdateVariable\b/i.test(txt)) {
              mapPromptMsgText(m, (t) => {
                const stripped = stripUpdateVariableTags(t);
                savedChars += Math.max(0, t.length - stripped.length);
                return stripped;
              });
            }
          }
        }

        if (!eventData.chat.some(m => getPromptMsgText(m).includes(GRIMOIRE_INJECT_MARKER))) {
          const nextTurn = INJECT_RUNTIME_STATS.turnCounter + 1;
          const payload = buildGrimoireInjectionPayload({ data, settings, ctx: getSTContext(), turnNumber: nextTurn });
          if (payload.fullBlock) {
            const { tail, hasTrailingPrefill } = insertAnchorMessage(
              eventData.chat,
              payload.fullBlock,
              inj.position,
              inj.depth ?? 2
            );
            if (inj.cotPrefillAnchor && hasTrailingPrefill && payload.prefillLine) {
              appendOpenThinkingLine(tail, '星辉典籍核对', payload.prefillLine);
            }
            if (!isDry) {
              const savedTok = savedChars > 0 ? Math.max(1, Math.round(savedChars * 0.55)) : 0;
              INJECT_RUNTIME_STATS.interceptCount += 1;
              INJECT_RUNTIME_STATS.turnCounter = nextTurn;
              INJECT_RUNTIME_STATS.lastInjectTokens = payload.stats.estTokens;
              INJECT_RUNTIME_STATS.lastStateTokens = payload.stats.stateTokens;
              INJECT_RUNTIME_STATS.lastRuleTokens = payload.stats.ruleTokens;
              INJECT_RUNTIME_STATS.lastSavedTokens = savedTok;
              INJECT_RUNTIME_STATS.totalSavedTokens += savedTok;
              INJECT_RUNTIME_STATS.lastCharsIncluded = payload.stats.charsIncluded;
              INJECT_RUNTIME_STATS.lastCharsTotal = payload.stats.charsTotal;
              INJECT_RUNTIME_STATS.lastActiveNames = payload.stats.activeNames;
              INJECT_RUNTIME_STATS.lastModeLabel = payload.stats.modeLabel;
              if (inj.outfitToStory === true && Array.isArray(data?._pendingOutfitEvents) && data._pendingOutfitEvents.length) {
                data._pendingOutfitEvents = [];
                try { saveChatData(data, { bumpRevision: false }); } catch (_) {}
              }
              INJECT_RUNTIME_STATS.lastNativeVarSummary = payload.stats.nativeVarSummary;
              INJECT_RUNTIME_STATS.lastSkippedRule = payload.stats.skippedRuleByInterval;
              INJECT_RUNTIME_STATS.lastBudgetTrimmed = payload.stats.budgetTrimmed;
              INJECT_RUNTIME_STATS.lastPrivateWoken = payload.stats.privateWoken;
              INJECT_RUNTIME_STATS.lastAt = Date.now();
            }
          }
        }
      }

      // 通道 B：情感规则外挂世界书（完全独立，不受 settings.inject.enabled 影响！）
      const emo = settings?.emotion;
      if (emo?.enabled && emo.injectMainApi !== false && emo.mainChannel === 'hook') {
        if (!eventData.chat.some(m => getPromptMsgText(m).includes(EMOTION_RULE_MARKER))) {
          const ePayload = buildEmotionRulePayload({ data, settings, ctx: getSTContext(), forSubApi: false });
          if (ePayload.fullBlock) {
            const { tail, hasTrailingPrefill } = insertAnchorMessage(
              eventData.chat,
              ePayload.fullBlock,
              emo.mainPosition || 'depth',
              emo.mainDepth ?? 1
            );
            if (emo.cotPrefillAnchor && hasTrailingPrefill && ePayload.prefillLine) {
              appendOpenThinkingLine(tail, '情感核对：', ePayload.prefillLine);
            }
            if (!isDry) {
              EMOTION_RUNTIME_STATS.mainInterceptCount += 1;
              EMOTION_RUNTIME_STATS.lastMainTokens = ePayload.stats.estTokens;
              EMOTION_RUNTIME_STATS.lastBondCount = ePayload.stats.bondCount;
              EMOTION_RUNTIME_STATS.lastLockedCount = ePayload.stats.lockedCount;
              EMOTION_RUNTIME_STATS.lastPathoCount = ePayload.stats.pathoCount || 0;
              EMOTION_RUNTIME_STATS.lastAt = Date.now();
            }
          }
        }
      }
    } catch (err) {
      console.warn('[ChronicleGrimoire] Chat Prompt 拦截注入异常:', err);
    }
  };

  const onTextPromptReady = (eventData) => {
    try {
      if (_inQuietCallDepth > 0) return;
      if (!eventData || typeof eventData.prompt !== 'string') return;
      const { settings, data } = getState() || {};
      const isDry = !!eventData.dryRun;

      // 通道 A：典籍状态栏与规则注入
      const inj = settings?.inject;
      if (inj?.enabled && inj.channel === 'hook') {
        let savedChars = 0;
        if (inj.stripHistoryBlocks !== false && /<grimoire_update\b/i.test(eventData.prompt)) {
          const before = eventData.prompt.length;
          eventData.prompt = stripGrimoireUpdateTags(eventData.prompt);
          savedChars += Math.max(0, before - eventData.prompt.length);
        }
        if (inj.stripHistoryUV && /<UpdateVariable\b/i.test(eventData.prompt)) {
          const uvAll = [...eventData.prompt.matchAll(/<UpdateVariable\b[^>]*>[\s\S]*?<\/UpdateVariable>/gi)];
          if (uvAll.length > 1) {
            const before = eventData.prompt.length;
            let idx = 0;
            const keepIdx = uvAll.length - 1;
            eventData.prompt = eventData.prompt.replace(/\n*<UpdateVariable\b[^>]*>[\s\S]*?<\/UpdateVariable>\s*/gi, (match) => {
              return (idx++ === keepIdx) ? match : '\n';
            });
            savedChars += Math.max(0, before - eventData.prompt.length);
          }
        }
        if (!eventData.prompt.includes(GRIMOIRE_INJECT_MARKER)) {
          const nextTurn = INJECT_RUNTIME_STATS.turnCounter + 1;
          const payload = buildGrimoireInjectionPayload({ data, settings, ctx: getSTContext(), turnNumber: nextTurn });
          if (payload.fullBlock) {
            if (inj.position === 'top') eventData.prompt = `${payload.fullBlock}\n\n${eventData.prompt}`;
            else eventData.prompt = `${eventData.prompt}\n\n${payload.fullBlock}`;
            if (!isDry) {
              const savedTok = savedChars > 0 ? Math.max(1, Math.round(savedChars * 0.55)) : 0;
              INJECT_RUNTIME_STATS.interceptCount += 1;
              INJECT_RUNTIME_STATS.turnCounter = nextTurn;
              INJECT_RUNTIME_STATS.lastInjectTokens = payload.stats.estTokens;
              INJECT_RUNTIME_STATS.lastStateTokens = payload.stats.stateTokens;
              INJECT_RUNTIME_STATS.lastRuleTokens = payload.stats.ruleTokens;
              INJECT_RUNTIME_STATS.lastSavedTokens = savedTok;
              INJECT_RUNTIME_STATS.totalSavedTokens += savedTok;
              INJECT_RUNTIME_STATS.lastCharsIncluded = payload.stats.charsIncluded;
              INJECT_RUNTIME_STATS.lastCharsTotal = payload.stats.charsTotal;
              INJECT_RUNTIME_STATS.lastActiveNames = payload.stats.activeNames;
              INJECT_RUNTIME_STATS.lastModeLabel = payload.stats.modeLabel;
              if (inj.outfitToStory === true && Array.isArray(data?._pendingOutfitEvents) && data._pendingOutfitEvents.length) {
                data._pendingOutfitEvents = [];
                try { saveChatData(data, { bumpRevision: false }); } catch (_) {}
              }
              INJECT_RUNTIME_STATS.lastNativeVarSummary = payload.stats.nativeVarSummary;
              INJECT_RUNTIME_STATS.lastSkippedRule = payload.stats.skippedRuleByInterval;
              INJECT_RUNTIME_STATS.lastBudgetTrimmed = payload.stats.budgetTrimmed;
              INJECT_RUNTIME_STATS.lastPrivateWoken = payload.stats.privateWoken;
              INJECT_RUNTIME_STATS.lastAt = Date.now();
            }
          }
        }
      }

      // 通道 B：情感规则外挂世界书（完全独立）
      const emo = settings?.emotion;
      if (emo?.enabled && emo.injectMainApi !== false && emo.mainChannel === 'hook') {
        if (!eventData.prompt.includes(EMOTION_RULE_MARKER)) {
          const ePayload = buildEmotionRulePayload({ data, settings, ctx: getSTContext(), forSubApi: false });
          if (ePayload.fullBlock) {
            if (emo.mainPosition === 'top') eventData.prompt = `${ePayload.fullBlock}\n\n${eventData.prompt}`;
            else eventData.prompt = `${eventData.prompt}\n\n${ePayload.fullBlock}`;
            if (!isDry) {
              EMOTION_RUNTIME_STATS.mainInterceptCount += 1;
              EMOTION_RUNTIME_STATS.lastMainTokens = ePayload.stats.estTokens;
              EMOTION_RUNTIME_STATS.lastBondCount = ePayload.stats.bondCount;
              EMOTION_RUNTIME_STATS.lastLockedCount = ePayload.stats.lockedCount;
              EMOTION_RUNTIME_STATS.lastPathoCount = ePayload.stats.pathoCount || 0;
              EMOTION_RUNTIME_STATS.lastAt = Date.now();
            }
          }
        }
      }
    } catch (err) {
      console.warn('[ChronicleGrimoire] Text Prompt 拦截注入异常:', err);
    }
  };

  return { onChatPromptReady, onTextPromptReady };
}

export function bindGrimoirePromptHooks(getState) {
  const hw = getHostWin();
  const th = window.TavernHelper || hw?.TavernHelper || null;
  const ctx = getSTContext();
  const { onChatPromptReady, onTextPromptReady } = createGrimoirePromptInterceptor(getState);
  const unbinders = [];

  const te = (typeof tavern_events !== 'undefined' && tavern_events) || th?.tavern_events || {};
  const et = ctx?.event_types || {};
  const EV_CHAT = te.CHAT_COMPLETION_PROMPT_READY || et.CHAT_COMPLETION_PROMPT_READY || 'chat_completion_prompt_ready';
  const EV_TEXT = te.GENERATE_AFTER_COMBINE_PROMPTS || et.GENERATE_AFTER_COMBINE_PROMPTS || 'generate_after_combine_prompts';

  const helperMakeLast =
    (typeof eventMakeLast === 'function' && eventMakeLast) ||
    (th && typeof th.eventMakeLast === 'function' && th.eventMakeLast) ||
    null;

  if (helperMakeLast) {
    try {
      helperMakeLast(EV_CHAT, onChatPromptReady);
      helperMakeLast(EV_TEXT, onTextPromptReady);
      const helperOff =
        (typeof eventRemoveListener === 'function' && eventRemoveListener) ||
        (th && typeof th.eventRemoveListener === 'function' && th.eventRemoveListener) ||
        null;
      if (helperOff) {
        unbinders.push(() => {
          try { helperOff(EV_CHAT, onChatPromptReady); } catch (_) {}
          try { helperOff(EV_TEXT, onTextPromptReady); } catch (_) {}
        });
      }
      INJECT_RUNTIME_STATS.channelBound = 'TavernHelper.makeLast';
      return { channel: 'TavernHelper.makeLast', unbind: () => unbinders.forEach(fn => fn()) };
    } catch (err) {
      console.warn('[ChronicleGrimoire] TavernHelper.makeLast 注册失败，尝试回退 eventSource:', err);
    }
  }

  if (ctx?.eventSource) {
    const ev = ctx.eventSource;
    const bindFn = typeof ev.makeLast === 'function' ? ev.makeLast.bind(ev) : ev.on.bind(ev);
    const label = typeof ev.makeLast === 'function' ? 'ST.eventSource.makeLast' : 'ST.eventSource.on';
    try {
      bindFn(EV_CHAT, onChatPromptReady);
      bindFn(EV_TEXT, onTextPromptReady);
      unbinders.push(() => {
        try {
          if (typeof ev.removeListener === 'function') {
            ev.removeListener(EV_CHAT, onChatPromptReady);
            ev.removeListener(EV_TEXT, onTextPromptReady);
          } else if (typeof ev.off === 'function') {
            ev.off(EV_CHAT, onChatPromptReady);
            ev.off(EV_TEXT, onTextPromptReady);
          }
        } catch (_) {}
      });
      INJECT_RUNTIME_STATS.channelBound = label;
      return { channel: label, unbind: () => unbinders.forEach(fn => fn()) };
    } catch (err) {
      console.warn('[ChronicleGrimoire] eventSource 注入钩子注册失败:', err);
    }
  }

  INJECT_RUNTIME_STATS.channelBound = isPreviewMode() ? '预览模拟通道' : '未检测到事件通道（请切原生兜底）';
  return { channel: INJECT_RUNTIME_STATS.channelBound, unbind: () => {} };
}

/** 统一执行「典籍 → 原卡 stat_data」通用字段投影，并自动刷新 _processedMvuHashes 防自我重复触发 */
async function refreshProcessedMvuHashForData(data, ctx) {
  if (!data || typeof data !== 'object' || !ctx) return;
  const freshHost = await readAllHostVariables(ctx);
  const freshRoot = getStatRoot(freshHost);
  if (freshRoot && typeof freshRoot === 'object') {
    const sStr = JSON.stringify(freshRoot, (k, v) => (v && typeof v === 'object' && v._cgMirror === true ? undefined : v));
    if (sStr && sStr !== '{}') {
      const h = `sd:${sStr.length}:${hashTextSeed(sStr)}`;
      const prevH = Array.isArray(data._processedMvuHashes) ? data._processedMvuHashes : [];
      if (!prevH.includes(h)) data._processedMvuHashes = [...prevH, h].slice(-80);
    }
  }
}

export async function projectGrimoireToNativeMvu(data, settings, { force = false, allowedPaths = null } = {}) {
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) return { ok: false, reason: '预览模式无宿主变量', count: 0, report: null };
  const res = await runMvuProjection(data, settings, {
    force,
    allowedPaths,
    hashUpdater: () => refreshProcessedMvuHashForData(data, ctx),
  });
  if (res?.count > 0) EMOTION_RUNTIME_STATS.lastHostOverrideCount = res.count;
  return res;
}

export async function undoGrimoireMvuProjection(data) {
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) return { ok: false, count: 0, reason: '预览模式无宿主变量' };
  return undoLastMvuProjection({
    hashUpdater: () => refreshProcessedMvuHashForData(data, ctx),
  });
}

export async function syncGrimoireToHostVars(data, settings, { force = false } = {}) {
  if (!force && !settings?.inject?.syncToHostVars) return { ok: false, skipped: true };
  const ctx = getSTContext();
  if (!ctx || isPreviewMode()) return { ok: false, reason: '预览模式无宿主变量' };

  const rawPath = String(settings?.mvuPath || 'stat_data.grimoire').trim();
  const subPath = rawPath.replace(/^stat_data\./, '').trim() || 'grimoire';
  // 安全保护：只允许写入 stat_data 下的子键，绝不覆写整个 stat_data
  if (!subPath || subPath === 'stat_data' || subPath.includes('..')) {
    return { ok: false, reason: '变量路径不合法' };
  }

  if (settings?.emotion?.overrideHostVars !== false && Array.isArray(data?.characters)) {
    await overrideHostBondVariables(data, settings, { force: false }).catch(() => {});
  }

  const mirror = {
    _cgMirror: true,
    version: '2.4.6',
    updatedAt: Date.now(),
    characters: (data?.characters || []).map(c => ({
      id: c.id,
      isUser: !!c.isUser,
      name: c.name,
      title: c.title || '',
      gender: c.gender || '',
      age: c.age || '',
      race: c.race || '',
      level: c.powerSystem?.currentLevel || '',
      mentalState: c.mentalState || '',
      innerThoughts: c.innerThoughts || '',
      outfit: c.outfit || '',
      wearing: (c.inventory?.clothing || []).filter(isItemEquipped).map(x => x.name),
      equipped: (c.inventory?.equipment || []).filter(isItemEquipped).map(x => x.name),
      bonds: (c.bonds || []).map(b => ({
        target: b.targetName,
        relation: b.relation || '',
        affinity: b.affinity ?? 0,
        hostility: b.hostility ?? 0,
      })),
    })),
  };

  let wrote = false;
  const hw = getHostWin();
  const th = window.TavernHelper || hw?.TavernHelper || null;
  try {
    if (th && typeof th.insertOrAssignVariables === 'function') {
      const patch = {};
      setByPath(patch, `stat_data.${subPath}`, mirror);
      await Promise.resolve(th.insertOrAssignVariables(patch, { type: 'chat' }));
      wrote = true;
    }
  } catch (err) {
    console.warn('[ChronicleGrimoire] TavernHelper 写入变量回退:', err);
  }

  if (ctx?.chatMetadata) {
    try {
      if (!ctx.chatMetadata.variables || typeof ctx.chatMetadata.variables !== 'object') {
        ctx.chatMetadata.variables = {};
      }
      if (!ctx.chatMetadata.variables.stat_data || typeof ctx.chatMetadata.variables.stat_data !== 'object') {
        ctx.chatMetadata.variables.stat_data = {};
      }
      setByPath(ctx.chatMetadata.variables.stat_data, subPath, mirror);
      try { ctx.saveMetadata?.(); } catch (_) { try { ctx.saveChatDebounced?.(); } catch (__) {} }
      wrote = true;
    } catch (err) {
      console.warn('[ChronicleGrimoire] chatMetadata.variables 写入失败:', err);
    }
  }
  return wrote ? { ok: true, path: `stat_data.${subPath}`, count: mirror.characters.length } : { ok: false, reason: '宿主不支持写入' };
}


let _wbDebounceTimer = null;

/** 构造并写入标准世界书（蓝灯注释围栏简报 + 绿灯按需档案），自带跨 iframe 写锁与归属锁守卫 */
export async function syncGrimoireToWorldbook(settings, data, { remove = false, ownershipToken = null, getLatestData = null } = {}) {
  const ctx = getSTContext();
  const inj = settings?.inject || DEFAULT_SETTINGS.inject;
  const wbCfg = { ...DEFAULT_SETTINGS.inject.worldbook, ...(inj.worldbook || {}) };
  const targetMode = wbCfg.targetMode || 'primary';

  const guardFn = () => {
    if (!ownershipToken) return true;
    const latest = typeof getLatestData === 'function' ? getLatestData() : data;
    return verifyOwnershipToken(ownershipToken, latest, getSTContext()).ok;
  };

  if (remove || !inj.enabled) {
    return syncGrimoireWorldbook({ enabled: false, targetMode, guardFn });
  }

  const payload = buildGrimoireInjectionPayload({ data, settings, ctx, turnNumber: 1 });
  const emo = settings?.emotion;
  const sections = {
    state: payload.stateBlock || '',
    rule: payload.ruleBlock || '',
    emotion: '',
  };
  if (wbCfg.includeEmotionFence === true && emo?.enabled && emo.injectMainApi !== false) {
    const ep = buildEmotionRulePayload({ data, settings, ctx, forSubApi: false });
    sections.emotion = ep.fullBlock || '';
  }

  let greenSpecs = [];
  if (wbCfg.splitGreenEntries !== false && Array.isArray(data?.characters) && data.characters.length) {
    const activeNames = new Set(payload.stats?.activeNames || []);
    if (data && typeof data === 'object') {
      data._lastBriefIds = data.characters.filter(c => activeNames.has(c.name)).map(c => c.id);
    }
    const iceRatio = Math.max(1, Number(settings?.emotion?.icebreakRatio ?? 3));
    const fullFields = { ...DEFAULT_SETTINGS.inject.fields, basic: true, personality: true, power: true, outfit: true, equipment: true, inventory: true, bonds: true, encounters: true, privateProfile: false, diary: false };
    greenSpecs = buildGreenArchiveSpecs(data.characters, {
      includePrivate: wbCfg.includePrivateGreen === true,
      formatCharDetail: (ch) => formatSingleCharSnapshot(ch, fullFields, { ultra: false, includePrivate: false, compactLevel: 0, icebreakRatio: iceRatio }),
      formatPrivateDetail: (ch) => {
        const priv = ch?.privateProfile;
        if (!priv) return '';
        const parts = [];
        if (Array.isArray(priv.partners) && priv.partners.length) {
          parts.push(`私密对象：${priv.partners.map(p => `${p.name}(${p.relation || '关系未标'}${p.count ? '·' + p.count : ''})`).join('、')}`);
        }
        if (priv.preferences) parts.push(`癖好/偏好：${priv.preferences}`);
        if (priv.weaknesses) parts.push(`敏感/弱点：${priv.weaknesses}`);
        if (priv.scent) parts.push(`体香：${priv.scent}`);
        const b = priv.body || {};
        const bodyBits = [
          b.nakedFull ? `全裸:${b.nakedFull}` : '',
          b.breasts ? `胸:${b.breasts}` : '',
          b.hips ? `臀:${b.hips}` : '',
          b.feet ? `足:${b.feet}` : '',
          b.vagina ? `蜜穴:${b.vagina}` : '',
          b.penis ? `阳具:${b.penis}` : '',
        ].filter(Boolean);
        if (bodyBits.length) parts.push(bodyBits.join('｜'));
        return parts.join('\n');
      },
    });
  }

  // 追加用户标记为「🌿 绿灯回忆入书」的日记条目（平时 0 Token，提到关键词才激活）
  if (Array.isArray(data?.characters) && data.characters.length) {
    const diaryGreens = buildGreenDiarySpecs(data.characters);
    if (diaryGreens.length) greenSpecs = greenSpecs.concat(diaryGreens);
  }

  const posType = inj.position === 'top'
    ? 'before_character_definition'
    : (inj.position === 'depth' ? 'at_depth' : 'after_character_definition');

  return syncGrimoireWorldbook({
    enabled: true,
    targetMode,
    sections,
    greenSpecs,
    positionType: posType,
    depth: inj.depth ?? 2,
    order: 120,
    guardFn,
  });
}

export function scheduleWorldbookSync(settings, data, delayMs = 650) {
  if (_wbDebounceTimer) clearTimeout(_wbDebounceTimer);
  const inj = settings?.inject;
  if (!inj?.enabled || inj.channel !== 'worldbook' || inj.worldbook?.autoSyncOnSave === false) return;
  const token = captureOwnershipToken(data, getSTContext());
  _wbDebounceTimer = setTimeout(() => {
    _wbDebounceTimer = null;
    syncGrimoireToWorldbook(settings, data, { ownershipToken: token }).catch(() => {});
  }, delayMs);
}

export function syncMVUPromptInjection(settings, data = null) {
  const ctx = getSTContext();
  if (!ctx || typeof ctx.setExtensionPrompt !== 'function') return;
  const promptType = ctx.extension_prompt_types?.IN_CHAT ?? 1;
  const role = ctx.extension_prompt_roles?.SYSTEM ?? 0;
  const inj = settings?.inject;
  const emo = settings?.emotion;

  try {
    // 清理废弃 v2.0.0 遗留的 cot 注入槽位
    ctx.setExtensionPrompt(`${EXT_KEY}_cot`, '', promptType, 2, false, role);

    // 1. 独立情感规则原生槽位（与上方 settings.inject 完全分离！）
    const emoHandledByWb = !!(inj?.enabled && inj.channel === 'worldbook' && inj.worldbook?.includeEmotionFence === true);
    if (!emoHandledByWb && emo?.enabled && emo.injectMainApi !== false && emo.mainChannel === 'extension_prompt') {
      const ePayload = buildEmotionRulePayload({ data, settings, ctx, forSubApi: false });
      const ed = emo.mainPosition === 'tail' ? 0 : (emo.mainPosition === 'top' ? 999 : Math.max(0, Number(emo.mainDepth ?? 1)));
      ctx.setExtensionPrompt(`${EXT_KEY}_emotion`, ePayload.fullBlock || '', promptType, ed, false, role);
    } else {
      ctx.setExtensionPrompt(`${EXT_KEY}_emotion`, '', promptType, 1, false, role);
    }

    // 2. 典籍主注入槽位
    if (inj?.enabled) {
      if (inj.channel === 'extension_prompt') {
        const payload = buildGrimoireInjectionPayload({ data, settings, ctx, turnNumber: 1 });
        const d = inj.position === 'tail' ? 0 : (inj.position === 'top' ? 999 : Math.max(0, Math.round(numOr(inj.depth, 2))));
        ctx.setExtensionPrompt(EXT_KEY, payload.fullBlock || '', promptType, d, false, role);
      } else if (inj.channel === 'worldbook') {
        // 标准世界书通道：清空原生扩展槽防止重复注入，并按设置防抖同步到世界书
        ctx.setExtensionPrompt(EXT_KEY, '', promptType, 0, false, role);
        if (data && inj.worldbook?.autoSyncOnSave !== false) {
          scheduleWorldbookSync(settings, data, 700);
        }
      } else {
        // hook（观测者同款 makeLast 双通道拦截）模式下清空原生槽位，彻底杜绝重复注入！
        ctx.setExtensionPrompt(EXT_KEY, '', promptType, 0, false, role);
      }
      return;
    }

    // 兼容旧版「❖ MVU 变量规则」独立自动注入开关
    const depth = Math.max(0, Math.round(numOr(settings?.mvuInjectDepth, 2)));
    const shouldInject = settings?.mvuAutoInject && (settings.recordMode === 'mvu' || settings.recordMode === 'hybrid');
    ctx.setExtensionPrompt(EXT_KEY, shouldInject ? getEffectiveMvuRulePrompt(settings) : '', promptType, depth, false, role);
  } catch (err) {
    console.warn('[ChronicleGrimoire] syncMVUPromptInjection 失败:', err);
  }
}

// =========================================================================
// 副 API (OpenAI 兼容接口) — 两阶段防污染精准检索
// =========================================================================

export function isSubApiReady(settings) {
  const sub = settings?.subApi;
  if (!sub) return false;
  const base = String(sub.baseUrl || '').trim();
  const model = String(sub.model || '').trim();
  if (!base || !model) return false;
  if (String(sub.apiKey || '').trim()) return true;
  return /localhost|127\.0\.0\.1|192\.168\.|10\.\d+\./i.test(base);
}

/** 获取文案/日记/私密精修专属副 API 配置（未单独填写时自动继承常规副 API） */
export function getCreativeSubApi(settings) {
  const sub = settings?.subApi || {};
  const cBase = String(sub.creativeBaseUrl || '').trim();
  const cKey = String(sub.creativeApiKey || '').trim();
  const cMod = String(sub.creativeModel || '').trim();
  return {
    ...sub,
    baseUrl: cBase || String(sub.baseUrl || '').trim(),
    apiKey: cKey || String(sub.apiKey || '').trim(),
    model: cMod || String(sub.model || '').trim(),
    _isDedicatedCreative: Boolean(cMod || cBase),
  };
}

export function isCreativeSubApiReady(settings) {
  const eff = getCreativeSubApi(settings);
  const base = String(eff.baseUrl || '').trim();
  const model = String(eff.model || '').trim();
  if (!base || !model) return false;
  if (String(eff.apiKey || '').trim()) return true;
  return /localhost|127\.0\.0\.1|192\.168\.|10\.\d+\./i.test(base);
}

let _activeExtractController = null;

export function cancelActiveExtraction() {
  if (_activeExtractController) {
    try { _activeExtractController.abort('user_cancel'); } catch (_) {}
    _activeExtractController = null;
    return true;
  }
  return false;
}

async function safeApiFetch(url, options = {}, actionName = '副 API 请求', { timeoutMs = 60000, signal = null } = {}) {
  const ctrl = new AbortController();
  let timedOut = false;
  const ms = Math.max(8000, Math.min(300000, Number(timeoutMs) || 60000));
  const timer = setTimeout(() => {
    timedOut = true;
    try { ctrl.abort('timeout'); } catch (_) {}
  }, ms);

  const onExternalAbort = () => {
    try { ctrl.abort(signal?.reason || 'user_cancel'); } catch (_) {}
  };
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      const e = new Error(`${actionName}已取消`);
      e.isUserCancel = true;
      throw e;
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    return await fetch(url, { ...options, signal: ctrl.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error(`${actionName}超时（>${Math.round(ms / 1000)}秒），请检查网络或调大超时秒数`);
    }
    if (signal?.aborted || err?.name === 'AbortError' || String(err) === 'user_cancel') {
      const e = new Error(`${actionName}已手动取消`);
      e.isUserCancel = true;
      throw e;
    }
    const raw = String(err?.message || err || '');
    if (/failed to fetch|load failed|networkerror|cors/i.test(raw)) {
      throw new Error(`${actionName}网络/跨域失败：请检查 Base URL、网络或中转站 CORS 跨域设置`);
    }
    throw new Error(`${actionName}异常：${raw.slice(0, 180)}`);
  } finally {
    clearTimeout(timer);
    if (signal) {
      try { signal.removeEventListener('abort', onExternalAbort); } catch (_) {}
    }
  }
}

export async function callOpenAICompatible(subApi, messages, { maxTokens, temperature, signal = null, timeoutMs = null, stream = undefined, onDegrade = null } = {}) {
  const res = await requestChatCompletion(subApi, messages, {
    maxTokens: maxTokens !== undefined && maxTokens !== null ? numOr(maxTokens, 16000) : undefined,
    temperature: temperature !== undefined && temperature !== null ? numOr(temperature, 0.25) : undefined,
    timeoutMs: timeoutMs ?? undefined,
    stream,
    signal,
    onDegrade,
  });
  return res.text;
}

export async function fetchSubApiModels(subApi, opts = {}) {
  const list = await fetchSubApiModelsWithFallback(subApi, opts);
  if (list.length) saveModelList(list);
  return list;
}

function estimateTokens(wordLimits, charCount, configuredMax) {
  const wl = { ...DEFAULT_WORD_LIMITS, ...(wordLimits || {}) };
  const eff = (v, unlimFallback) => {
    const n = Number(v);
    if (!Number.isFinite(n)) return unlimFallback;
    return n === 0 ? unlimFallback : n;
  };
  const perChar = eff(wl.personality, 140) + eff(wl.innerThoughts, 120) + eff(wl.mentalState, 110)
    + eff(wl.appearance, 220) + eff(wl.outfit, 160) + eff(wl.background, 320)
    + eff(wl.privatePart, 240) * 8 + eff(wl.bondComment, 90) * 3 + 260;
  const userMax = Math.max(256, Math.min(131072, Math.round(Number(configuredMax) || 16000)));
  const est = Math.min(32768, Math.round(perChar * Math.max(1, charCount) * 1.55));
  return Math.min(131072, Math.max(userMax, est));
}

export function isMainApiAvailable(ctx = getSTContext()) {
  if (!ctx || isPreviewMode()) return false;
  return typeof ctx.generateRaw === 'function' || typeof ctx.generateQuietPrompt === 'function';
}

export function isMainApiUnlocked(settings, ctx = getSTContext()) {
  return settings?.mainApi?.enabled === true && isMainApiAvailable(ctx);
}

export function isMainApiReady(settings, ctx = getSTContext()) {
  return settings?.recordMode === 'main_api' && isMainApiUnlocked(settings, ctx);
}

async function callHostMainApiQuiet(systemPrompt, userPrompt, ctx = getSTContext(), opts = {}) {
  if (!ctx || isPreviewMode()) {
    throw new Error('当前非酒馆实时环境，无法调用酒馆主 API');
  }
  const desiredMax = Number(opts?.maxTokens);
  // 显式传 responseLength 突破酒馆主预设默认 1000~2048 回复长度限制（控制在 16000 以内兼容绝大多数 16384 上限模型）
  const initialLen = Number.isFinite(desiredMax) && desiredMax > 0
    ? Math.min(16000, Math.max(4096, Math.round(desiredMax)))
    : 12000;

  _inQuietCallDepth++;
  try {
    if (typeof ctx.generateRaw === 'function') {
      const tryGen = async (respLen) => {
        const payload = { prompt: userPrompt, systemPrompt, quietToLoud: false };
        if (respLen && respLen > 0) payload.responseLength = respLen;
        const out = await ctx.generateRaw(payload);
        const txt = String(out || '').trim();
        const inlineErr = parseTavernProxyInlineError(txt);
        if (inlineErr) {
          const e = new Error(`酒馆主 API 返回错误${inlineErr.status ? ` (${inlineErr.status})` : ''}：${inlineErr.message}`);
          e.status = inlineErr.status;
          throw e;
        }
        return txt;
      };
      try {
        return await tryGen(initialLen);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const allowed = extractAllowedMaxTokensFromError(msg);
        if (allowed && allowed < initialLen) {
          recordConsoleLine('warn', `[星辉典籍] 酒馆主 API 模型上限 ${allowed}，已自动下调 responseLength 重试`);
          return await tryGen(allowed);
        }
        if (/max_tokens|max_completion_tokens|responseLength/i.test(msg)) {
          recordConsoleLine('warn', '[星辉典籍] 酒馆主 API 拒绝自定义 responseLength，已回退宿主预设默认长度重试');
          return await tryGen(0);
        }
        throw err;
      }
    }
    if (typeof ctx.generateQuietPrompt === 'function') {
      const out = await ctx.generateQuietPrompt(`${systemPrompt}\n\n${userPrompt}`, false, false);
      const txt = String(out || '').trim();
      const inlineErr = parseTavernProxyInlineError(txt);
      if (inlineErr) {
        throw new Error(`酒馆主 API 返回错误${inlineErr.status ? ` (${inlineErr.status})` : ''}：${inlineErr.message}`);
      }
      return txt;
    }
    throw new Error('当前酒馆宿主未暴露 generateRaw / generateQuietPrompt 接口');
  } finally {
    _inQuietCallDepth = Math.max(0, _inQuietCallDepth - 1);
  }
}

const EXPLICIT_NUDE_RE = /(?:全裸|未着寸缕|不着片缕|一丝不挂|彻底赤裸|完全赤裸|赤身裸体|光着身子|刚脱光|脱得精光)/;

export function inspectCharMissingClothing(c) {
  if (!c || typeof c !== 'object') return { missing: [], isExplicitNude: false, isEmpty: true };
  const outfitTxt = String(c.outfit || '').trim();
  const clothList = Array.isArray(c.inventory?.clothing) ? c.inventory.clothing : [];
  const worn = clothList.filter(isItemEquipped);
  if (worn.length === 0 && EXPLICIT_NUDE_RE.test(outfitTxt)) {
    return { missing: [], isExplicitNude: true, isEmpty: false };
  }
  const hasSurface = worn.some(it => {
    const sl = inferItemSlot(it, 'clothing');
    return sl === 'outer' || sl === 'top' || sl === 'bottom' || sl === 'fullbody';
  });
  const hasInnerTop = worn.some(it => {
    const sl = inferItemSlot(it, 'clothing');
    return sl === 'inner_top' || sl === 'inner_set' || /未穿内衣|真空/.test(it.name || '');
  });
  const hasInnerBot = worn.some(it => {
    const sl = inferItemSlot(it, 'clothing');
    return sl === 'inner_bottom' || sl === 'inner_set' || /未穿内裤|真空/.test(it.name || '');
  });
  const hasSock = worn.some(it => inferItemSlot(it, 'clothing') === 'socks' || /未穿袜|裸足/.test(it.name || ''));
  const hasShoe = worn.some(it => inferItemSlot(it, 'clothing') === 'shoes' || /未穿鞋|赤脚/.test(it.name || ''));

  const missing = [];
  if (!hasSurface) missing.push('外装(上衣/下装或连身)');
  if (c.gender === '女' && !hasInnerTop) missing.push('贴身内衣');
  if (!hasInnerBot) missing.push('贴身内裤');
  if (!hasSock) missing.push('袜类');
  if (!hasShoe) missing.push('鞋履');
  return { missing, isExplicitNude: false, isEmpty: clothList.length === 0 };
}

export async function autoCompleteClothingViaApi({ character, settings, worldHint = '', signal = null, allowMainApi = false }) {
  if (!character) throw new Error('无效角色对象');
  const check = inspectCharMissingClothing(character);
  if (check.isExplicitNude) return { skipped: true, reason: '明确全裸状态，未强行穿衣', addedCount: 0, character };
  if (!check.missing.length) return { skipped: true, reason: '穿戴服饰已齐全', addedCount: 0, character };

  const useSub = isSubApiReady(settings);
  const useMain = !useSub && allowMainApi && isMainApiUnlocked(settings);
  if (!useSub && !useMain) {
    throw new Error('请先配置副 API，或手动解锁「酒馆主 API」后再使用 AI 自动补全服饰');
  }

  const existing = Array.isArray(character.inventory?.clothing) ? character.inventory.clothing : [];
  const { systemPrompt, userPrompt } = buildAutoClothingPrompt({
    character,
    worldHint,
    missingLabels: check.missing,
    existingClothing: existing,
  });

  const rawText = useSub
    ? await callOpenAICompatible(settings.subApi, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ], { temperature: 0.5, maxTokens: 1200, signal })
    : await callHostMainApiQuiet(systemPrompt, userPrompt, getSTContext());

  const parsed = safeParseJSON(rawText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI 返回的服饰 JSON 格式无效');
  }
  if (parsed.isExplicitNude) {
    return { skipped: true, reason: 'AI 判定当前剧情为明确未穿衣状态', addedCount: 0, character };
  }
  const genList = Array.isArray(parsed.clothing) ? parsed.clothing : [];
  if (!genList.length) {
    return { skipped: true, reason: '未生成新的服饰条目', addedCount: 0, character };
  }

  if (!character.inventory) character.inventory = { clothing: [], equipment: [], items: [], props: [], skills: [] };
  const merged = existing.slice();
  const existNames = new Set(merged.map(x => String(x?.name || '').trim()).filter(Boolean));
  let addedCount = 0;

  for (const g of genList) {
    if (!g || typeof g !== 'object') continue;
    const nm = String(g.name || '').trim();
    if (!nm || existNames.has(nm)) continue;
    const candidate = {
      id: `it_ac_${slugifyId(nm)}_${Date.now().toString(36).slice(-4)}_${addedCount}`,
      name: nm,
      qty: Math.max(1, Math.round(Number(g.qty) || 1)),
      tag: String(g.tag || '穿戴中').trim() || '穿戴中',
      slot: String(g.slot || '').trim() || undefined,
      equipped: true,
      desc: String(g.desc || '').trim(),
    };
    // 绝不顶掉角色当前已经穿戴的同部位衣物！
    const conflicts = findConflictingEquippedItems(merged, candidate, 'clothing', -1);
    if (conflicts.length > 0) continue;
    existNames.add(nm);
    merged.push(candidate);
    addedCount++;
  }

  enforceEquipExclusivity(merged, 'clothing');
  character.inventory.clothing = merged;
  if (addedCount > 0) {
    if (typeof parsed.outfit === 'string' && parsed.outfit.trim().length >= 16) {
      character.outfit = parsed.outfit.trim();
    } else if (!character.outfit || character.outfit.trim().length < 12) {
      character.outfit = composeOutfitProse(character);
    }
    if (typeof parsed.outfitComment === 'string' && parsed.outfitComment.trim() && !character.outfitComment) {
      character.outfitComment = parsed.outfitComment.trim().replace(/^[「“"']|[」”"']$/g, '');
    }
    character.updatedAt = Date.now();
  }
  return { skipped: false, addedCount, character };
}


const PRIV_LABEL_MAP = {
  preferences: '隐秘偏好(NSFW)',
  weaknesses: '私密弱点(NSFW)',
  scent: '私密体香',
  nakedFull: '私密全身(裸体)',
  breasts: '胸部',
  nipples: '乳头',
  hips: '臀胯',
  vagina: '蜜穴',
  anus: '后庭',
  feet: '足部',
  penis: '阳具',
  scrotum: '阴囊',
};

const SFW_PRIVATE_NOISE_RE = /^(?:无菌环境|安静|安宁|清静|看书|喝茶|睡觉|极度晕血|晕血|怕黑|恐高|SAN值|san值|见血会导致|洁癖|整洁|发育良好|发育正常|身材纤细|身形单薄纤细|正常|普通|一般)[。，,、；;！!\s]*$/i;

const FRONT_REQUIRED_LABELS = {
  title: '身份/职业',
  age: '年龄',
  height: '身高',
  race: '种族',
  personality: '性格',
  appearance: '面容与体格',
  background: '背景故事',
  relationsSummary: '人物关系概述',
};

export function inspectCharMissingFront(c) {
  const isEmpty = (v) => {
    const s = String(v ?? '').trim();
    return !s || /^(?:暂无|暂无记录|未知|未记录|未设|未设定|无|none|null|unknown)$/i.test(s);
  };
  const keys = ['title', 'age', 'height', 'race', 'personality', 'appearance', 'background', 'relationsSummary'];
  const missingKeys = keys.filter((k) => {
    if (k === 'appearance') return isEmpty(c?.appearance) && isEmpty(c?.body?.face) && isEmpty(c?.body?.physique);
    return isEmpty(c?.[k]);
  });
  return {
    missingKeys,
    missingLabels: missingKeys.map((k) => FRONT_REQUIRED_LABELS[k] || k),
    isComplete: missingKeys.length === 0,
  };
}

export function inspectCharMissingPrivate(c, targetPrivateWords = null, detailMode = 'detailed') {
  const priv = (c?.privateProfile && typeof c.privateProfile === 'object') ? c.privateProfile : {};
  const body = (priv.body && typeof priv.body === 'object') ? priv.body : {};
  const g = normalizeGender(c?.gender || '');
  const bodyKeys = g === '扶她'
    ? ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet', 'penis', 'scrotum']
    : g === '男'
      ? ['nakedFull', 'penis', 'scrotum']
      : ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet'];

  let minAcceptLen = 0;
  if (targetPrivateWords !== null && targetPrivateWords !== undefined && detailMode !== 'compact') {
    const tw = Math.round(Number(targetPrivateWords));
    if (tw === 0) minAcceptLen = 95;
    else if (tw >= 140) minAcceptLen = Math.min(220, Math.round(tw * 0.42));
  }

  const isWeak = (v) => {
    const s = String(v || '').trim();
    if (isPlaceholderPrivateVal(s)) return true;
    if (s.length <= 6 && SFW_PRIVATE_NOISE_RE.test(s)) return true;
    if (/(?:SAN值|san值|见血会导致|极度晕血|无菌环境)/i.test(s) && s.length <= 24) return true;
    if (minAcceptLen > 0 && s.length < minAcceptLen) return true;
    return false;
  };

  const missingKeys = [];
  for (const tk of ['preferences', 'weaknesses', 'scent']) {
    if (isWeak(priv[tk])) missingKeys.push(tk);
  }
  for (const bk of bodyKeys) {
    if (isWeak(body[bk])) missingKeys.push(bk);
  }
  return {
    missingKeys,
    missingLabels: missingKeys.map(k => PRIV_LABEL_MAP[k] || k),
    isComplete: missingKeys.length === 0,
    bodyKeys,
  };
}

export async function autoCompletePrivateProfileViaApi({
  character,
  settings,
  worldHint = '',
  forceAll = false,
  signal = null,
  allowMainApi = true,
} = {}) {
  if (!character || typeof character !== 'object') return { ok: false, filledCount: 0, reason: '无效角色' };
  const targetPrivateWords = settings?.archiveDetail === 'compact' ? 35 : (settings?.wordLimits?.privatePart ?? 55);
  const chk = inspectCharMissingPrivate(character, targetPrivateWords, settings?.archiveDetail);
  if (!forceAll && chk.isComplete) return { ok: true, filledCount: 0, reason: '已完整' };

  const ctx = getSTContext();
  const creativeSub = getCreativeSubApi(settings);
  const subReady = isCreativeSubApiReady(settings);
  const mainReady = allowMainApi && isMainApiUnlocked(settings, ctx);
  if (!subReady && !mainReady) {
    throw new Error('未配置副 API 且未解锁酒馆主 API（可在「编辑私密」中使用本地一键补全模板）');
  }

  const { systemPrompt, userPrompt, bodyKeys } = buildAutoPrivateProfilePrompt({
    character,
    worldHint,
    missingFields: forceAll ? [] : chk.missingLabels,
    existingPrivate: character.privateProfile || {},
    targetWords: targetPrivateWords,
  });

  const effWordsPerField = Number(targetPrivateWords) === 0 ? 240 : Math.max(55, Number(targetPrivateWords) || 55);
  const privMaxTok = Math.min(24576, Math.max(3600, Math.round((bodyKeys.length + 3) * effWordsPerField * 2.6 + 1200)));

  const raw = subReady
    ? await callOpenAICompatible(creativeSub, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ], { temperature: 0.72, maxTokens: privMaxTok, signal })
    : await callHostMainApiQuiet(systemPrompt, userPrompt, ctx, { maxTokens: privMaxTok });

  const parsed = safeParseJSON(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('AI 未返回合法的私密档案 JSON，请重试');
  }

  if (!character.privateProfile || typeof character.privateProfile !== 'object') {
    character.privateProfile = createEmptyCharacter({ gender: character.gender }).privateProfile;
  }
  if (!character.privateProfile.body || typeof character.privateProfile.body !== 'object') {
    character.privateProfile.body = {};
  }

  let filledCount = 0;
  for (const tk of ['preferences', 'weaknesses', 'scent']) {
    const nv = String(parsed[tk] || '').trim();
    if (!nv || isPlaceholderPrivateVal(nv)) continue;
    const prev = String(character.privateProfile[tk] || '').trim();
    if (forceAll || isPlaceholderPrivateVal(prev) || (chk.missingKeys.includes(tk) && nv.length >= prev.length)) {
      character.privateProfile[tk] = nv;
      filledCount++;
    }
  }
  const pBody = (parsed.body && typeof parsed.body === 'object') ? parsed.body : parsed;
  for (const bk of bodyKeys) {
    const nv = String(pBody[bk] || '').trim();
    if (!nv || isPlaceholderPrivateVal(nv)) continue;
    const prev = String(character.privateProfile.body[bk] || '').trim();
    if (forceAll || isPlaceholderPrivateVal(prev) || (chk.missingKeys.includes(bk) && nv.length >= prev.length)) {
      character.privateProfile.body[bk] = nv;
      filledCount++;
    }
  }
  if (filledCount > 0) character.updatedAt = Date.now();
  return { ok: filledCount > 0, filledCount, engine: subReady ? `${creativeSub._isDedicatedCreative ? '精修API' : '副API'} (${creativeSub.model})` : '酒馆主API' };
}


/** 调用已配置的副 API 或已解锁的主 API，批量为暂离/未登场存活角色推演后台行动 */
export async function runOffscreenActivitiesViaApi({ data, settings, onlyCharId = null, signal = null } = {}) {
  const ctx = getSTContext();
  const subReady = isSubApiReady(settings);
  const mainReady = isMainApiUnlocked(settings, ctx);
  if (!subReady && !mainReady) {
    throw new Error('未配置副 API 且未解锁酒馆主 API（可在名册中点 ✎ 手动编辑后台行动）');
  }
  const all = Array.isArray(data?.characters) ? data.characters : [];
  const lookback = Math.max(2, Number(settings?.inject?.activeLookback) || 6);
  const recentCorpus = getRecentChatCorpus(ctx, lookback);
  const cardName = String(ctx?.name2 || '').trim();
  const userName = all.find(c => c?.isUser || c?.id === 'user')?.name || resolvePlayerName(ctx);

  let targets = [];
  if (onlyCharId) {
    const one = all.find(c => c && c.id === onlyCharId && !c.isUser && !isCharacterDead(c));
    if (one) targets = [one];
  } else {
    targets = all.filter((c) => {
      if (!c || c.isUser || c.id === 'user' || isCharacterDead(c) || isCharacterArchived(c)) return false;
      const st = classifyCharacterPresence(c, { recentCorpus, cardName });
      return st === 'away';
    }).slice(0, 12);
  }
  if (!targets.length) {
    return { ok: true, updatedCount: 0, reason: onlyCharId ? '该角色不可推演（主角或已故）' : '当前所有存活角色均在场，暂无暂离角色需要推演' };
  }

  const { systemPrompt, userPrompt } = buildOffscreenActivitiesPrompt({
    characters: targets,
    userName,
    recentSummary: recentCorpus,
    worldHint: cardName,
  });

  const raw = subReady
    ? await callOpenAICompatible(settings.subApi, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ], { temperature: 0.72, maxTokens: Math.min(8000, Math.max(1600, targets.length * 320)), signal })
    : await callHostMainApiQuiet(systemPrompt, userPrompt, ctx);

  const parsed = safeParseJSON(raw);
  const updates = Array.isArray(parsed?.updates) ? parsed.updates : (Array.isArray(parsed) ? parsed : []);
  if (!updates.length) throw new Error('AI 未返回有效的后台动态 JSON，请重试');

  const floor = Array.isArray(ctx?.chat) ? ctx.chat.length : -1;
  let updatedCount = 0;
  for (const u of updates) {
    if (!u || typeof u !== 'object') continue;
    const ch = targets.find(x => (u.id && x.id === u.id) || (u.name && x.name === String(u.name).trim()));
    if (!ch) continue;
    const hit = recordOffscreenEntry(ch, {
      location: u.location || '',
      activity: u.activity || u.text || '',
      goal: u.goal || '',
      floor,
    });
    if (hit) { ch.updatedAt = Date.now(); updatedCount++; }
  }
  return { ok: true, updatedCount, totalTargets: targets.length, engine: subReady ? `副API (${settings.subApi.model})` : '酒馆主API' };
}

async function runLlmExtractionInternal(settings, currentData, { provider = 'sub_api', onProgress = null, onDegrade = null, onRequestReady = null, onAttemptUpdate = null } = {}) {
  const ctx = getSTContext();
  const isMain = provider === 'main_api';

  if (isMain) {
    if (settings?.mainApi?.enabled !== true) {
      throw new Error('酒馆主 API 简易模式未手动解锁（请在设置中心 → 基础记录设置中手动开启授权）');
    }
    if (!isMainApiAvailable(ctx)) {
      throw new Error('当前环境未检测到可用的酒馆主 API 静默接口');
    }
  } else if (!isSubApiReady(settings)) {
    throw new Error('请先在设置中心填写副 API Base URL、API Key 与模型');
  }

  cancelActiveExtraction();
  const extractCtrl = new AbortController();
  _activeExtractController = extractCtrl;

  const invokeModel = async (sys, usr, opts = {}) => {
    if (extractCtrl.signal.aborted) {
      const ce = new Error('同步已手动取消');
      ce.isUserCancel = true;
      throw ce;
    }
    if (isMain) return callHostMainApiQuiet(sys, usr, ctx, opts);
    return callOpenAICompatible(settings.subApi, [
      { role: 'system', content: sys },
      { role: 'user', content: usr },
    ], { ...opts, signal: extractCtrl.signal });
  };

  const working = structuredCloneSafe(currentData);
  const ignoredMap = working.ignoredNames || {};
  const existingChars = working.characters || [];
  const existingNpcNames = existingChars.filter(c => !c.isUser).map(c => c.name);
  const baseCtx = await collectStructuredContext(settings, existingNpcNames, { skipLore: true });
  const userName = baseCtx.userName;
  const cardName = baseCtx.cardName;

  // 阶段 1：仅从正文与状态栏甄别真实登场角色（主 API 模式默认关闭以只消耗 1 次请求）
  const discoveredNames = [];
  let stage1Ok = false;
  const discardedHeroes = new Set(Object.entries(ignoredMap).filter(([, v]) => v === 'card_hero').map(([k]) => k));
  const useTwoStage = isMain
    ? settings.mainApi?.twoStageDiscover === true
    : settings.subApi?.twoStageDiscover !== false;

  if (useTwoStage && (baseCtx.bodyOnlyDigest.length >= 20 || baseCtx.mvuDigest.length >= 20)) {
    const discUserMsg = [
      `【唯一主角 {{user}}】：${userName}`,
      cardName ? `【角色卡标题（⚠️不可当成人名）】：${cardName}` : '',
      `【已登记角色】：${existingNpcNames.join('、') || '无'}`,
      Object.keys(ignoredMap).length ? `【已忽略名单】：${Object.keys(ignoredMap).join('、')}` : '',
      baseCtx.mvuDigest ? `【实时状态栏变量】：\n${baseCtx.mvuDigest}` : '',
      baseCtx.bodyOnlyDigest ? `【最近聊天正文】：\n${baseCtx.bodyOnlyDigest}` : '',
      `请全面找出所有已在正文出场并与主角/队伍有实质交集、或已在队伍/状态栏中的具名人物（切勿漏掉新登场人物！未登记且当场死亡的一次性龙套可跳过；若存在与 ${userName} 冲突的角色卡内置主角，标记 isCardProtagonist: true）。只输出 JSON。`,
    ].filter(Boolean).join('\n\n');

    try {
      const discMaxTok = Math.min(8000, Math.max(2400, Math.round((Number(settings.subApi?.maxTokens) || 8000) * 0.4)));
      const discRaw = await invokeModel(DEFAULT_DISCOVER_SYSTEM_PROMPT, discUserMsg, { temperature: 0.1, maxTokens: discMaxTok });
      const discJson = safeParseJSON(discRaw);
      if (discJson && Array.isArray(discJson.discovered)) stage1Ok = true;
      for (const item of (Array.isArray(discJson?.discovered) ? discJson.discovered : [])) {
        const nm = String(item?.name || '').trim();
        if (!nm || nm === userName || isGenericUserPlaceholder(nm) || isInvalidCharName(nm, cardName)) continue;
        if (item.isCardProtagonist) {
          ignoredMap[nm] = 'card_hero';
          discardedHeroes.add(nm);
          continue;
        }
        if (ignoredMap[nm]) continue;
        const alreadyIn = working.characters.some(c => c.name === nm);
        if (item.isDead && !alreadyIn) continue;
        if (!discoveredNames.includes(nm)) discoveredNames.push(nm);
      }
    } catch (err) {
      console.warn('[ChronicleGrimoire] 阶段1角色发现失败，将由阶段2直接补录正文新角色:', err);
    }
  }

  working.ignoredNames = ignoredMap;
  if (discardedHeroes.size) {
    working.characters = working.characters.filter(c => c.isUser || !discardedHeroes.has(c.name));
    discardedHeroes.forEach(h => redirectBondsToUser(working, h, userName));
  }

  const useDeltaSync = settings.subApi?.deltaSync !== false;
  const recentEvidence = `${baseCtx.bodyOnlyDigest || ''}\n${baseCtx.mvuDigest || ''}`;
  const isMentionedRecently = (ch) => {
    if (!ch || ch.isUser || ch.id === 'user') return true;
    if (discoveredNames.includes(ch.name)) return true;
    const keys = [ch.name, ...splitAliases(ch.aliases || '')].filter(Boolean);
    return keys.some((k) => k.length >= 2 && recentEvidence.includes(k));
  };

  // 智能折叠未在近期出现的已故/已归档角色（不塞入重型 JSON，仅传单行封存名单防重复建档，working 原数据 100% 保留）
  const foldedInactiveChars = useDeltaSync
    ? working.characters.filter(c => c && !c.isUser && (isCharacterDead(c) || isCharacterArchived(c)) && !isMentionedRecently(c))
    : [];
  const foldedIdSet = new Set(foldedInactiveChars.map(c => c.id));
  const activeWorkingChars = working.characters.filter(c => !foldedIdSet.has(c.id));

  const targetNames = Array.from(new Set([
    ...activeWorkingChars.filter(c => !c.isUser).map(c => c.name),
    ...discoveredNames,
  ]));

  let loreDigest = baseCtx.loreDigest;
  let wiCount = baseCtx.stats.worldInfo;
  if (settings.sources?.worldInfo && ctx && !isPreviewMode()) {
    const lore = await collectLoreForNames(ctx, [userName, ...targetNames], 2600, { excludeNames: settings?.inject?.worldbook?.excludeNames || '', useEjsEval: settings?.inject?.worldbook?.useEjsEval !== false });
    loreDigest = lore.text;
    wiCount = lore.count;
  }

  const missingEncounterNames = [];
  const incompleteFrontSummaries = [];
  const targetPrivWords = settings?.archiveDetail === 'compact' ? 35 : (settings?.wordLimits?.privatePart ?? 55);
  const slimBondForPrompt = (b) => ({
    targetId: b.targetId || undefined,
    targetName: b.targetName,
    relation: b.relation,
    category: b.category,
    affinity: b.affinity,
    hostility: b.hostility,
    hostilityLocked: b.hostilityLocked || undefined,
    icebreakProgress: b.icebreakProgress || undefined,
    brokenAffinityLocks: Array.isArray(b.brokenAffinityLocks) && b.brokenAffinityLocks.length ? b.brokenAffinityLocks : undefined,
    comment: b.comment,
    isAutoMirror: b.isAutoMirror || undefined,
  });

  const slimExisting = {
    characters: activeWorkingChars.map((c) => {
      const inRecent = isMentionedRecently(c);
      const fChk = inspectCharMissingFront(c);
      const pChk = inspectCharMissingPrivate(c, targetPrivWords, settings?.archiveDetail);
      const hasCore = fChk.isComplete;
      if (!isCharacterDead(c) && !fChk.isComplete) {
        incompleteFrontSummaries.push(`${c.name}(缺:${fChk.missingKeys.join('/')})`);
      }
      if (!c.isUser && !isCharacterDead(c) && (!Array.isArray(c.fatefulEncounters) || c.fatefulEncounters.length === 0)) {
        missingEncounterNames.push(c.name);
      }
      const compactBonds = Array.isArray(c.bonds) ? c.bonds.map(slimBondForPrompt) : [];
      const compactPriv = (useDeltaSync && pChk.isComplete)
        ? { _complete: true, partners: c.privateProfile?.partners || [] }
        : c.privateProfile;
      const foldAwayStatic = useDeltaSync && !c.isUser && !inRecent && hasCore;
      const compactInv = (settings.inventoryScope === 'user_only' && !c.isUser)
        ? undefined
        : (foldAwayStatic
            ? {
                wearing: (c.inventory?.clothing || []).filter(isItemEquipped).map(x => x.name),
                equipped: (c.inventory?.equipment || []).filter(isItemEquipped).map(x => x.name),
              }
            : c.inventory);
      return {
        id: c.id,
        isUser: c.isUser,
        name: c.name,
        aliases: c.aliases || undefined,
        title: c.title,
        isDead: !!c.isDead,
        deathCause: c.deathCause || undefined,
        offscreen: (c.offscreen?.activity || c.offscreen?.location)
          ? { location: c.offscreen.location, activity: c.offscreen.activity, goal: c.offscreen.goal }
          : undefined,
        gender: c.gender,
        age: c.age,
        height: c.height,
        race: c.race,
        personality: foldAwayStatic ? `${String(c.personality).slice(0, 56)}…` : c.personality,
        innerThoughts: c.innerThoughts,
        mentalState: c.mentalState,
        powerSystem: (c.powerSystem?.systemName || c.powerSystem?.currentLevel || c.powerSystem?.summary) ? c.powerSystem : undefined,
        appearance: foldAwayStatic ? undefined : c.appearance,
        outfit: c.outfit,
        outfitComment: foldAwayStatic ? undefined : c.outfitComment,
        background: foldAwayStatic ? `${String(c.background).slice(0, 68)}…(已建档)` : c.background,
        relationsSummary: foldAwayStatic ? undefined : c.relationsSummary,
        fatefulEncounters: c.fatefulEncounters?.length ? c.fatefulEncounters : [],
        privateProfile: compactPriv,
        inventory: compactInv,
        bonds: compactBonds,
      };
    }),
  };

  const foldedInactiveLine = foldedInactiveChars.length
    ? `【⚰️已封存的已故/归档角色（未在近期出场，本轮无需输出，亦严禁重复新建档）】：${foldedInactiveChars.map(c => `${c.name}（${isCharacterDead(c) ? '已故' : '已归档'}）`).join('、')}`
    : '';

  const rosterLines = [
    `- ${userName}（id: "user", isUser: true，唯一主角${(() => { const u = activeWorkingChars.find(c => c.isUser || c.id === 'user'); const uf = u ? inspectCharMissingFront(u) : null; return uf && !uf.isComplete ? ` · ⚠️须补齐空缺基础字段: ${uf.missingKeys.join(',')}` : ''; })()}）`,
    ...targetNames.map(nm => {
      const ex = activeWorkingChars.find(c => c.name === nm);
      if (!ex) return `- ${nm}（🆕本轮新登场 · 须输出全量完整字段）`;
      const fChk = inspectCharMissingFront(ex);
      const pChk = inspectCharMissingPrivate(ex, targetPrivWords, settings?.archiveDetail);
      const notes = [];
      if (!fChk.isComplete) notes.push(`⚠️正面残缺必补:${fChk.missingKeys.join(',')}`);
      if (settings.subApi?.autoGenPrivateNsfw !== false && !pChk.isComplete) notes.push('⚠️私密未齐或篇幅未达标须扩写');
      return `- ${nm}（id: "${ex.id}" · ${notes.length ? notes.join('；') : '已建档'}）`;
    }),
  ].join('\n');

  // 独立情感规则注入（副 API / 静默检索通道，与 settings.inject 完全分离！）
  const emo = settings?.emotion;
  let emotionBlock = '';
  if (emo?.enabled && emo.injectSubApi !== false) {
    emotionBlock = buildSubApiCompactEmotionRule({ data: working, settings, ctx });
    if (emotionBlock) EMOTION_RUNTIME_STATS.subInjectCount += 1;
  }

  const extractUserMsg = [
    `【唯一主角 {{user}}】：${userName}`,
    cardName ? `【角色卡标题（⚠️不可当成人名）】：${cardName}` : '',
    discardedHeroes.size ? `【已舍弃的角色卡冲突主角（⚠️严禁输出！他人对其关系请改连向 ${userName}）】：${Array.from(discardedHeroes).join('、')}` : '',
    `【物品记录范围】：${settings.inventoryScope === 'user_only' ? 'user_only' : 'all'}`,
    formatWordLimitRules(settings.wordLimits, settings.archiveDetail),
    settings.subApi?.autoGenPrivateNsfw !== false
      ? `【♥强制私密档案全量NSFW补全指令】：对本次名单中任意角色，**除 partners（私密对象与行房记录：无实际性关系必须保持 []）外**，privateProfile.preferences（性癖偏好）、privateProfile.weaknesses（身体敏感带/情欲弱点）、privateProfile.scent（贴身私密体香）以及按性别对应的 privateProfile.body 全部位（女：nakedFull/breasts/nipples/hips/vagina/anus/feet；男：nakedFull/penis/scrotum；扶她：全部）**必须 100% 为 NSFW 成人向感官描写，设定有则扩展，没有则由你原创补全，严禁留空、严禁写「未公开/暂无/未知/发育良好」、严禁拿“晕血/喜欢安静/SAN值”等日常词凑数！**`
      : '',
    `【👤唯一主角实名铁律】：主角唯一真实姓名为「${userName}」。严禁把「User / 你 / 未知」或角色卡默认主角另当他人写入 bonds 或 fatefulEncounters；每个 NPC 的 fatefulEncounters 对同一对象严格只保留 1 条！`,
    settings.subApi?.autoGenOutfit !== false
      ? `【👗自动生成穿戴服饰指令】：对本次名单中任意角色，若正文与角色卡未特别标注穿着（且未明写全裸/未着寸缕/刚脱光），**必须自动生成一整套合理穿戴服饰（equipped: true）**，逐件拆入 inventory.clothing（含外装、女性内衣、男女内裤、袜类、鞋履），并同步写流畅 outfit 段落与角色口癖 outfitComment！`
      : '',
    `【🕸️全员羁绊网必录（{{char}} ↔ {{char}} 绝不遗漏！）】：**严禁只记录角色对「${userName}」的关系！** 凡同队同伴、亲友、夫妻、上下级、主仆、对手或正文发生互动的非主角角色彼此之间，**必须在首次建档时第一时间互写彼此的 bonds[]**（写明 targetName、relation、category、affinity、hostility、isBaseline:true 与第一人称 comment）。`,
    `【💍已婚未具名配偶占位规则】：凡明确写明已婚/有丈夫（且非无性婚姻），即使丈夫尚未出场或未透露真名，也必须直接以 {"name":"丈夫","relationType":"夫妻","count":"明确正整数次",...} 记入该角色的 privateProfile.partners；待丈夫后续出场具名后直接改写其真实姓名即可自动无损替换。`,
    `【📌初始好感防漏记与名分原则】：(1) 若某角色在上一楼/更早楼层已出场但之前漏记、本楼首次建档，禁机械归0，须回溯前文互动累计推算并标 "lateRegistered":true；(2) 若本就是亲人/朋友/挚友等既有关系，按真实感情深浅给基础好感并标 "isBaseline":true；(3) ⚠️夫妻/未婚/恋人等名分绝不等于必然高好感，联姻/契约/强迫/冷战/破裂/利用可为0~20好感甚至伴随高恶感，须严格结合背景判定。`,
    emotionBlock ? `【⚠️强制情感与好恶感结算规则（结算 bonds[].affinity 与 bonds[].hostility 时必须严格遵守并覆写旧规则）】：\n${emotionBlock}` : '',
    `【🆕新角色必录 & 初遇必填 & 死亡判定（最高优先级）】：请仔细核对下方【最近聊天正文】与【实时状态栏变量】，**只要有与主角/队伍产生实质交集（对话/同行/交易/战斗/救助/冲突/互动提及）的具名新人物尚未在已登记名单中，必须一并新建档输出进 characters 数组，绝不可遗漏！** 且凡新登场与「${userName}」有交集的角色${missingEncounterNames.length ? `（以及尚未补填初遇的已登记角色：${missingEncounterNames.slice(0, 8).join('、')}）` : ''}，**必须在 fatefulEncounters 填写 1 条与「${userName}」的初遇情景（scene）和第一人称心声吐槽（roast）**！未登记且当场死亡的一次性龙套无需录入；已登记角色若在正文明确死亡，保留档案并加 "isDead":true,"deathCause":"死因","deathTime":"时间/场景"。`,
    incompleteFrontSummaries.length
      ? `【📋残缺档案强制补全提醒（最高注意！）】：以下已登记角色目前是由状态栏预建的“半空壳档案”：${incompleteFrontSummaries.join('、')}。**本轮严禁跳过这些空缺字段！** 必须结合正文、状态栏与世界观一次性补齐其空缺的 height（未直报数字按高矮体态估填如"约166cm"）、race（常规人类世界一律填"人类"）、age、personality、appearance、background 与 relationsSummary！`
      : '',
    useDeltaSync
      ? `【⚡纯增量输出模式（大幅提速防截断）】：(1) 对【当前已有档案 JSON】中**正面基础资料已齐全的老角色**：仅需输出 id、name 及**本轮实际发生变动、仍为空缺或私密篇幅未达上方字数要求的字段**；**已填好且未变化的 personality / background / appearance / 标有 "_complete":true 的 privateProfile.body / 未变动旧衣物请直接省略不输出，系统会自动 100% 无损保留！** (2) 对**本轮新登场角色以及上方标有「⚠️正面残缺必补」的半空壳角色**：必须完整输出所有缺失的正面基础字段、fatefulEncounters 初遇记录、全套逐件穿戴服饰、达标篇幅的 NSFW privateProfile 及全员 bonds！`
      : '',
    foldedInactiveLine,
    settings.subApi?.autoOffscreenUpdate !== false
      ? `【🎭未登场角色后台动态】：对名单中**存活且最近 2 楼未在现场出现**的暂离角色，请顺带输出 "offscreen":{"location":"所在地点","activity":"此刻后台正在做的具象行动(16~45字)","goal":"短期打算"}（0 额外开销）。`
      : '',
    (useTwoStage && stage1Ok)
      ? `【目标角色名单（如正文还有漏网的实质交集具名新人物，请一并补录！）】：\n${rosterLines}`
      : `【已登记角色清单（⚠️重要：请更新这些角色，并**务必新增**正文中新登场且有交集的具名人物！）】：\n${rosterLines}`,
    `【当前已有档案 JSON】：\n${JSON.stringify(slimExisting, null, 2)}`,
    baseCtx.personaText ? `【{{user}} 原始人设预设（按字段拆解，禁止原样塞进 background）】：\n${baseCtx.personaText}` : '',
    baseCtx.mvuDigest ? `【实时状态栏变量】：\n${baseCtx.mvuDigest}` : '',
    baseCtx.cardDigest ? `【角色卡背景参考（勿把文风说明当角色性格）】：\n${baseCtx.cardDigest}` : '',
    loreDigest ? `【相关世界书设定】：\n${loreDigest}` : '',
    baseCtx.storyDigest ? `【最近聊天正文与思维链】：\n${baseCtx.storyDigest}` : '',
    `请输出增量更新后的纯 JSON（顶层包含 "characters" 数组，严禁输出 JSON 以外的解释文字）。`,
  ].filter(Boolean).join('\n\n');

  const maxTok = estimateTokens(settings.wordLimits, targetNames.length + 1, settings.subApi?.maxTokens);
  const sysPrompt = settings.subApi?.customSystemPrompt || DEFAULT_SUB_API_SYSTEM_PROMPT;
  const requestText = `【system】\n${sysPrompt}\n\n【user】\n${extractUserMsg}`;
  onRequestReady?.(requestText);

  let parsed = null;
  let rawOut = '';
  let attempts = [];
  let transport = isMain ? '酒馆主API' : '';
  let durationMs = 0;
  let recovered = false;
  let salvagedFromTruncation = false;
  let continuationCount = 0;

  if (isMain) {
    const t0 = Date.now();
    rawOut = await invokeModel(sysPrompt, extractUserMsg, { maxTokens: maxTok });
    durationMs = Date.now() - t0;
    const pr = rescueParseJsonDetailed(rawOut, { preferGrimoire: true, allowArray: false });
    if (!pr.ok || !Array.isArray(pr.data?.characters)) {
      const msg = pr.ok
        ? `酒馆主 API 返回的 JSON 缺少顶层 characters 数组（可能因输出过长被主预设「最大回复长度」截断；建议在酒馆参数页将最大回复 Tokens 调至 8192 以上）`
        : `酒馆主 API ${pr.error}`;
      const e = new Error(msg);
      e.attempts = [{ attempt: 1, raw: rawOut, error: msg }];
      e.transport = transport;
      e.durationMs = durationMs;
      throw e;
    }
    parsed = pr.data;
    salvagedFromTruncation = !!pr.salvagedFromTruncation;
    attempts = [{
      attempt: 1,
      raw: rawOut,
      error: salvagedFromTruncation ? `第 1 段触及回复长度上限被截断，已结构闭合抢救 ${parsed.characters.length} 位角色` : null,
    }];
    onAttemptUpdate?.(attempts.map(a => ({ ...a })));

    // 若宿主酒馆预设锁死了较小的回复上限导致第 1 段被截断，自动发起 1 次精简分段续补，把其余未输出完的同场角色一并补齐！
    if (salvagedFromTruncation && !extractCtrl.signal.aborted) {
      const gotNames = parsed.characters
        .map(c => (c?.isUser || c?.id === 'user') ? userName : String(c?.name || '').trim())
        .filter(Boolean);
      const lastCutChar = parsed.characters[parsed.characters.length - 1];
      const lastCutName = (lastCutChar?.isUser || lastCutChar?.id === 'user') ? userName : String(lastCutChar?.name || '').trim();
      const lastMissingClothOrBonds = lastCutChar && (!Array.isArray(lastCutChar.inventory?.clothing) || !Array.isArray(lastCutChar.bonds));
      onProgress?.('主API单次长度触顶，正在自动续补剩余角色…');
      const contMsg = [
        `【⚡分段续补指令（极其重要 · 严禁超长）】：上一轮输出因单次 Token 上限在角色「${lastCutName || '前序角色'}」处被截断。`,
        `1. **优先补齐本轮正文中已登场、有交集但尚未在 [${gotNames.join('、')}] 中输出的全部其余具名角色**（每项文本严格控制在 35~55 字以内，精炼扼要，确保一次全部吐完！）。`,
        lastMissingClothOrBonds
          ? `2. 同时为刚被截断的「${lastCutName}」仅补齐上一轮未输出完的 \`inventory.clothing\` 与 \`bonds\`（无需重复其已输出的性格/背景/私密身体）。`
          : `2. 已完整输出过的角色无需重复输出。`,
        `---`,
        extractUserMsg,
      ].join('\n');
      try {
        const t1 = Date.now();
        const rawCont = await invokeModel(sysPrompt, contMsg, { maxTokens: maxTok });
        durationMs += (Date.now() - t1);
        const pr2 = rescueParseJsonDetailed(rawCont, { preferGrimoire: true, allowArray: false });
        if (pr2.ok && Array.isArray(pr2.data?.characters) && pr2.data.characters.length > 0) {
          continuationCount = 1;
          recovered = true;
          parsed = { characters: [...parsed.characters, ...pr2.data.characters] };
          rawOut = `${rawOut}\n\n/* === 自动分段续补 (第2段) === */\n${rawCont}`;
          attempts.push({
            attempt: 2,
            raw: rawCont,
            error: pr2.salvagedFromTruncation ? `续补段同样触顶并完成闭合抢救（+${pr2.data.characters.length} 条）` : null,
          });
          onAttemptUpdate?.(attempts.map(a => ({ ...a })));
          if (!pr2.salvagedFromTruncation) salvagedFromTruncation = false;
        }
      } catch (contErr) {
        if (contErr?.isUserCancel) throw contErr;
        console.warn('[ChronicleGrimoire] 主 API 分段续补跳过，保留第 1 段抢救结果:', contErr);
      }
    }
  } else {
    const res = await requestAndValidateJson({
      subApi: settings.subApi,
      messages: [
        { role: 'system', content: sysPrompt },
        { role: 'user', content: extractUserMsg },
      ],
      maxTokens: maxTok,
      temperature: settings.subApi?.temperature,
      maxRetries: settings.subApi?.retryCount ?? 2,
      prefill: !!settings.subApi?.prefill,
      signal: extractCtrl.signal,
      onProgress,
      onDegrade,
      onAttemptUpdate,
      validate: (obj) => {
        if (!obj || typeof obj !== 'object' || !Array.isArray(obj.characters)) {
          throw new Error('顶层缺少 characters 数组');
        }
        return obj;
      },
    });
    parsed = res.data;
    rawOut = res.raw;
    attempts = res.attempts;
    transport = res.transport;
    durationMs = res.durationMs;
    recovered = res.recovered;
    salvagedFromTruncation = !!res.salvagedFromTruncation;
  }

  const evidenceCorpus = `${baseCtx.bodyOnlyDigest || ''}\n${baseCtx.mvuDigest || ''}`;
  let filtered = parsed.characters.filter(c => {
    if (!c || typeof c !== 'object') return false;
    const nm = String(c.name || '').trim();
    if (c.isUser || c.id === 'user') return !nm || nm === userName || isGenericUserPlaceholder(nm);
    if (discardedHeroes.has(nm) || ignoredMap[nm]) return false;
    return !isInvalidCharName(nm, cardName);
  });
  if (useTwoStage && stage1Ok && targetNames.length > 0) {
    const allow = new Set([userName, ...targetNames]);
    const strict = filtered.filter(c => {
      if (c.isUser || c.id === 'user') return true;
      const nm = String(c.name || '').trim();
      if (allow.has(nm)) return true;
      if (nm.length >= 2 && evidenceCorpus.includes(nm)) return true;
      return false;
    });
    if (strict.length) filtered = strict;
  }

  for (const c of filtered) {
    if (Array.isArray(c.bonds)) {
      c.bonds.forEach(b => {
        if (b && discardedHeroes.has(String(b.targetName || '').trim())) {
          b.targetId = 'user';
          b.targetName = userName;
        }
      });
    }
  }

  const allowSubInv = settings?.dataSources?.allowSubApiInventory === true;
  const { data: nextData, added, updated, guardIntercepts, guardDetails } = mergePatchIntoData(
    working,
    { characters: filtered },
    settings.inventoryScope,
    { ctx, preserveUserPersona: true, overwriteRawPersona: true, emotionSettings: settings?.emotion, allowBodyInventory: allowSubInv }
  );

  // 副 API 模式下：若开启「未特别标注自动生成穿戴服饰」，对仍完全缺失穿戴服饰的角色自动补全一次（最多 4 人，跳过明确全裸）
  let autoClothChars = 0;
  if (!isMain && settings.subApi?.autoGenOutfit !== false && !extractCtrl.signal.aborted) {
    const scopeUserOnly = settings.inventoryScope === 'user_only';
    const worldHint = [cardName, baseCtx.cardDigest?.slice(0, 220), baseCtx.bodyOnlyDigest?.slice(-200)].filter(Boolean).join('｜');
    for (const ch of nextData.characters) {
      if (autoClothChars >= 4 || extractCtrl.signal.aborted) break;
      if (scopeUserOnly && !ch.isUser) continue;
      const chk = inspectCharMissingClothing(ch);
      if (chk.isExplicitNude || !chk.isEmpty) continue;
      try {
        const acRes = await autoCompleteClothingViaApi({
          character: ch,
          settings,
          worldHint,
          signal: extractCtrl.signal,
          allowMainApi: false,
        });
        if (acRes.addedCount > 0) autoClothChars++;
      } catch (err) {
        if (err?.isUserCancel) break;
        console.warn(`[ChronicleGrimoire] 自动补全「${ch.name}」服饰跳过:`, err);
      }
    }
  }

  // 副 API 模式下：若开启「自动补全私密档案 NSFW」，对仍缺栏位或含占位词的角色补全一次（最多 4 人）
  let autoPrivChars = 0;
  if (!isMain && settings.subApi?.autoGenPrivateNsfw !== false && !extractCtrl.signal.aborted) {
    const worldHintPriv = [cardName, baseCtx.cardDigest?.slice(0, 220)].filter(Boolean).join('｜');
    for (const ch of nextData.characters) {
      if (autoPrivChars >= 4 || extractCtrl.signal.aborted) break;
      const pChk = inspectCharMissingPrivate(ch, targetPrivWords, settings?.archiveDetail);
      if (pChk.isComplete) continue;
      try {
        const prRes = await autoCompletePrivateProfileViaApi({
          character: ch,
          settings,
          worldHint: worldHintPriv,
          forceAll: false,
          signal: extractCtrl.signal,
          allowMainApi: false,
        });
        if (prRes.filledCount > 0) autoPrivChars++;
      } catch (err) {
        if (err?.isUserCancel) break;
        console.warn(`[ChronicleGrimoire] 自动补全「${ch.name}」私密档案跳过:`, err);
      }
    }
  }

  if (_activeExtractController === extractCtrl) _activeExtractController = null;
  nextData.lastSyncAt = Date.now();
  nextData.lastSyncSource = isMain ? '酒馆主API（手动）' : `副API (${settings.subApi.model})`;
  return {
    data: nextData,
    stats: {
      ...baseCtx.stats,
      worldInfo: wiCount,
      added,
      updated,
      guardIntercepts: guardIntercepts || 0,
      guardDetails: guardDetails || [],
      autoClothChars,
      autoPrivChars,
      stage1Ok,
      discoveredCount: discoveredNames.length,
      deltaSync: useDeltaSync,
      foldedInactiveCount: foldedInactiveChars.length,
      requestText,
      rawResponse: rawOut,
      attempts,
      transport,
      durationMs,
      recovered,
      salvagedFromTruncation,
      continuationCount,
      allowSubInv,
    },
  };
}

export async function runSubApiExtraction(settings, currentData, callbacks = {}) {
  try {
    return await runLlmExtractionInternal(settings, currentData, { provider: 'sub_api', ...callbacks });
  } finally {
    _activeExtractController = null;
  }
}

export async function runMainApiExtraction(settings, currentData, callbacks = {}) {
  try {
    return await runLlmExtractionInternal(settings, currentData, { provider: 'main_api', ...callbacks });
  } finally {
    _activeExtractController = null;
  }
}

// =========================================================================
// 人物日记主动生成
// =========================================================================

export async function generateCharacterDiary({ character, allCharacters = [], moods, direction, wordCount, dateLabel, settings }) {
  const effDateLabel = String(dateLabel || '').trim();
  const { userName, digest } = await collectFullContext(settings, [character.name]);
  const targetWc = Math.max(100, Math.min(3000, Math.round(Number(wordCount || settings.wordLimits?.diary || 500))));
  const commenters = pickRandomCommenters(character, allCharacters);
  const { systemPrompt, userPrompt } = buildDiaryPrompt({
    character, userName, moods, direction, wordCount: targetWc, dateLabel: effDateLabel, contextDigest: digest, commenters,
  });

  let rawText = '';
  let engine = '';
  const creativeSub = getCreativeSubApi(settings);
  if (isCreativeSubApiReady(settings)) {
    engine = `${creativeSub._isDedicatedCreative ? '精修API' : '副API'} · ${creativeSub.model}`;
    rawText = await callOpenAICompatible(creativeSub, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.85, maxTokens: Math.min(12000, Math.max(1500, Math.round(targetWc * 3.0 + commenters.length * 140))) });
  } else {
    const ctx = getSTContext();
    if (isMainApiUnlocked(settings, ctx)) {
      engine = '主API（已授权）';
      rawText = await callHostMainApiQuiet(systemPrompt, userPrompt, ctx);
    } else if (isPreviewMode()) {
      await new Promise(r => setTimeout(r, 520));
      const topic = direction?.trim() || '今晚的微风与那些没说出口的话';
      const draftDiary = {
        id: `diary_${Date.now().toString(36)}`,
        title: `关于「${topic.slice(0, 10)}」的手记`,
        dateLabel: effDateLabel || '星历402年 · 深夜',
        wbRecall: false,
        wbKeywords: '',
        createdAt: formatDateTime(new Date()),
        moods: [...moods],
        pinned: false,
        content: `（独立预览示例日记；安装到酒馆后将结合真实正文与思维链生成约 ${targetWc} 字。）\n\n夜深了，油灯轻轻晃动。脑海里反复回想着「${topic}」，干脆坐起来写几句只有自己能看见的话。\n\n想起今天的种种细节，心情五味杂陈。等明天太阳升起来，我还是会装作若无其事推开门——今晚的心跳与吐槽，就留给这本典籍替我收好吧。`,
      };
      draftDiary.comments = commenters.slice(0, 5).map((cm, idx) => {
        const mock = buildMockCommentText(cm, character, draftDiary);
        return {
          id: `dcm_${Date.now().toString(36)}_${idx}`,
          authorId: cm.id,
          authorName: cm.name,
          relation: cm.relation,
          category: cm.category,
          content: mock.content,
          timeLabel: mock.timeLabel,
        };
      });
      return draftDiary;
    } else {
      throw new Error('未配置副 API 且当前环境未暴露主 API，请在设置中心填写副 API');
    }
  }

  const parsed = safeParseJSON(rawText);
  const content = parsed?.content ? String(parsed.content).trim() : String(rawText).replace(/```[\s\S]*?```/g, '').trim();
  const parsedComments = normalizeDiaryComments(parsed?.comments, commenters, allCharacters);
  return {
    id: `diary_${Date.now().toString(36)}`,
    title: parsed?.title?.trim() || `${character.name}的私密手记`,
    dateLabel: effDateLabel || parsed?.dateLabel?.trim() || formatDateTime(new Date()),
    wbRecall: false,
    wbKeywords: '',
    createdAt: formatDateTime(new Date()),
    moods: [...moods],
    engine,
    pinned: false,
    content,
    comments: parsedComments,
  };
}

export async function generateDiaryComments({ diary, character, allCharacters = [], settings }) {
  const commenters = pickRandomCommenters(character, allCharacters);
  if (!commenters.length) return [];

  const creativeSub = getCreativeSubApi(settings);
  if (isCreativeSubApiReady(settings)) {
    const { systemPrompt, userPrompt } = buildDiaryCommentsPrompt({ diary, character, commenters });
    const raw = await callOpenAICompatible(creativeSub, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.9, maxTokens: 900 });
    const parsed = safeParseJSON(raw);
    const out = normalizeDiaryComments(parsed?.comments, commenters, allCharacters);
    if (out.length) return out;
  } else {
    const ctx = getSTContext();
    if (isMainApiUnlocked(settings, ctx)) {
      const { systemPrompt, userPrompt } = buildDiaryCommentsPrompt({ diary, character, commenters });
      const raw = await callHostMainApiQuiet(systemPrompt, userPrompt, ctx);
      const parsed = safeParseJSON(raw);
      const out = normalizeDiaryComments(parsed?.comments, commenters, allCharacters);
      if (out.length) return out;
    } else {
      await new Promise(r => setTimeout(r, 260));
    }
  }

  return commenters.slice(0, 5).map((cm, idx) => {
    const mock = buildMockCommentText(cm, character, diary);
    return {
      id: `dcm_${Date.now().toString(36)}_${idx}`,
      authorId: cm.id,
      authorName: cm.name,
      relation: cm.relation,
      category: cm.category,
      content: mock.content,
      timeLabel: mock.timeLabel,
    };
  });
}

export async function generateOutfitCommentAI({ character, allCharacters = [], settings }) {
  const inv = character?.inventory || {};
  const cloth = inv.clothing || [];
  const equip = inv.equipment || [];
  const equippedClothing = cloth.filter(isItemEquipped).map(x => ({ ...x, _slotLabel: getSlotLabel(inferItemSlot(x, 'clothing')) }));
  const equippedEquipment = equip.filter(isItemEquipped).map(x => ({ ...x, _slotLabel: getSlotLabel(inferItemSlot(x, 'equipment')) }));
  const unequippedNames = [...cloth, ...equip].filter(x => !isItemEquipped(x)).map(x => x.name);
  const prevOutfit = String(character?.outfit || '').trim();
  const prevComment = String(character?.outfitComment || '').trim();
  const otherComments = (allCharacters || [])
    .filter(x => x && x.id !== character?.id && x.outfitComment)
    .map(x => `${x.name}：${x.outfitComment}`);
  const otherRawComments = (allCharacters || [])
    .filter(x => x && x.id !== character?.id && x.outfitComment)
    .map(x => x.outfitComment);

  const { systemPrompt, userPrompt } = buildOutfitCommentPrompt({
    character,
    equippedClothing,
    equippedEquipment,
    unequippedNames,
    prevOutfit,
    prevComment,
    otherComments,
  });

  const parsePair = (raw) => {
    const parsed = safeParseJSON(raw);
    const outProse = String(parsed?.outfit || parsed?.overview || '').replace(/^[「“"']+|[」”"']+$/g, '').trim();
    const outComment = String(parsed?.comment || '').replace(/^[「“"']+|[」”"']+$/g, '').trim();
    if (outProse || outComment) {
      return {
        outfit: outProse ? outProse.slice(0, 260) : composeOutfitProse(character, { avoidText: prevOutfit }),
        comment: outComment ? outComment.slice(0, 140) : buildLocalOutfitComment(character, { avoidText: prevComment, otherComments: otherRawComments, forceRotate: true }),
      };
    }
    return null;
  };

  const creativeSub = getCreativeSubApi(settings);
  if (isCreativeSubApiReady(settings)) {
    const raw = await callOpenAICompatible(creativeSub, [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ], { temperature: 0.88, maxTokens: 520 });
    const res = parsePair(raw);
    if (res) return res;
  } else {
    const ctx = getSTContext();
    if (isMainApiUnlocked(settings, ctx)) {
      const raw = await callHostMainApiQuiet(systemPrompt, userPrompt, ctx);
      const res = parsePair(raw);
      if (res) return res;
    }
  }

  return {
    outfit: composeOutfitProse(character, { avoidText: prevOutfit }),
    comment: buildLocalOutfitComment(character, { avoidText: prevComment, otherComments: otherRawComments, forceRotate: true }),
  };
}

// =========================================================================
// 智能增量合并（人设主角核心字段受保护，绝不被角色卡冲突主角改名/覆写）
// =========================================================================

export function mergePatchIntoData(
  currentData,
  patch,
  inventoryScope = 'all',
  { ctx = getSTContext(), preserveUserPersona = true, overwriteRawPersona = false, emotionSettings = null, allowBodyInventory = true, worldTime = '' } = {}
) {
  let guardIntercepts = 0;
  const guardDetails = [];
  const prevCharById = new Map((Array.isArray(currentData?.characters) ? currentData.characters : []).map(x => [x.id, x]));
  const next = structuredCloneSafe(currentData);
  if (!Array.isArray(next.characters)) next.characters = [];
  if (!next.ignoredNames || typeof next.ignoredNames !== 'object') next.ignoredNames = {};

  const activeCard = ctx?.characters?.[ctx?.characterId];
  const cardName = String(ctx?.name2 || activeCard?.name || '').trim();
  const userName = next.characters[0]?.name || resolvePlayerName(ctx);
  const incoming = Array.isArray(patch?.characters) ? patch.characters : [];

  let added = 0;
  let updated = 0;
  const pendingBonds = []; // Pass 2: 待所有新角色与性别都落库后再统一结算羁绊
  const countedUpdatedIds = new Set();

  const isValidVal = (v) => {
    if (v === undefined || v === null) return false;
    const s = String(v).trim();
    return s !== '' && !/^(暂无|暂无记录|未知|未记录|未设|未设定|无变化|无|none|null|unknown)$/i.test(s);
  };

  for (const inc of incoming) {
    if (!inc || typeof inc !== 'object') continue;
    const isU = !!inc.isUser || inc.id === 'user';
    const rawName = String(inc.name || inc.姓名 || '').trim();

    if (isU) {
      // 主角永远以人设预设主角为准；若 incoming 写的是占位词（User/你/{{user}}）则视同当前主角不丢弃；若为不同实名则判为角色卡冲突主角舍弃！
      if (preserveUserPersona && rawName && !isGenericUserPlaceholder(rawName) && userName && !isGenericUserPlaceholder(userName) && rawName !== userName) {
        next.ignoredNames[rawName] = 'card_hero';
        continue;
      }
    } else {
      if (!rawName || isInvalidCharName(rawName, cardName)) continue;
      if (next.ignoredNames[rawName]) continue;
    }

    let target = next.characters.find(c =>
      (isU && (c.isUser || c.id === 'user')) ||
      (inc.id && inc.id !== 'user' && c.id === inc.id) ||
      (rawName && c.name === rawName)
    );

    const isNew = !target;
    if (!target && !isU && (inc.isDead === true || inc.status === 'dead' || inc.alive === false)) {
      continue;
    }
    if (!target) {
      target = createEmptyCharacter({
        id: isU ? 'user' : (inc.id || `char_${slugifyId(rawName)}`),
        isUser: isU,
        name: isU ? userName : rawName,
        gender: '',
      });
      next.characters.push(target);
      added++;
    }

    let changed = false;
    const gNorm = normalizeGender(inc.gender);
    if (gNorm && (!target.isUser || !target.gender) && target.gender !== gNorm) {
      target.gender = gNorm;
      changed = true;
    }
    if (!target.isUser && (inc.isDead === true || inc.status === 'dead' || inc.alive === false)) {
      if (!target.isDead) { target.isDead = true; changed = true; }
      if (isValidVal(inc.deathCause) && target.deathCause !== String(inc.deathCause).trim()) {
        target.deathCause = String(inc.deathCause).trim().slice(0, 120);
        changed = true;
      }
      if (isValidVal(inc.deathTime) && target.deathTime !== String(inc.deathTime).trim()) {
        target.deathTime = String(inc.deathTime).trim().slice(0, 48);
        changed = true;
      }
    }
    if (!target.isUser && !target.isDead && inc.offscreen && typeof inc.offscreen === 'object') {
      const os = inc.offscreen;
      const hitOs = recordOffscreenEntry(target, {
        location: isValidVal(os.location) ? os.location : '',
        activity: isValidVal(os.activity || os.text) ? (os.activity || os.text) : '',
        goal: isValidVal(os.goal) ? os.goal : '',
        floor: Array.isArray(ctx?.chat) ? ctx.chat.length : -1,
      });
      if (hitOs) changed = true;
    }

    const simpleKeys = ['title', 'age', 'height', 'race', 'personality', 'innerThoughts', 'mentalState', 'appearance', 'outfit', 'outfitComment', 'background', 'relationsSummary', 'accentColor'];
    const personaCoreKeys = new Set(['age', 'height', 'race', 'personality', 'background']);

    for (const k of simpleKeys) {
      if (!isValidVal(inc[k])) continue;
      const val = String(inc[k]).trim();
      if (k === 'personality' && /(写环境多于|写代价多于|不安慰.*不审判|叙事风格)/.test(val)) continue;
      if (k === 'background' && /【(?:基础|基本)信息】.*性别\s*[:：]/.test(val)) continue;
      if (k === 'background' && overwriteRawPersona && /【(?:基础|基本)信息】/.test(target.background || '')) {
        target.background = val;
        changed = true;
        continue;
      }
      // 若主角的 personality / background 仍是旧版整坨塞入的原始人设（含【特长与弱点】等），允许 AI 精炼拆解后的结果覆写
      if (target.isUser && k === 'personality' && isBloatedRawPersonality(target.personality) && !isBloatedRawPersonality(val) && val.length >= 10) {
        target.personality = val;
        changed = true;
        continue;
      }
      if (target.isUser && k === 'background' && /【(?:基础|基本|个人)信息】|【特长与弱点】/.test(target.background || '') && !/【(?:基础|基本|个人)信息】/.test(val) && val.length >= 15) {
        target.background = val;
        changed = true;
        continue;
      }
      // 主角已有的人设核心字段不被外部覆盖（仅空缺时补全；穿着/心里话/关系概述可随剧情更新）
      if (target.isUser && preserveUserPersona && personaCoreKeys.has(k) && String(target[k] || '').trim()) {
        continue;
      }
      if (target[k] !== val) { target[k] = val; changed = true; }
    }

    if (inc.body && typeof inc.body === 'object') {
      for (const bk of ['face', 'physique', 'penis', 'feet', 'breasts', 'hips', 'vagina', 'physiology']) {
        if (!isValidVal(inc.body[bk])) continue;
        const val = String(inc.body[bk]).trim();
        if (target.isUser && preserveUserPersona && (bk === 'face' || bk === 'physique') && String(target.body[bk] || '').trim()) {
          continue;
        }
        if (target.body[bk] !== val) { target.body[bk] = val; changed = true; }
      }
    }

    // 力量体系 / 财富（防止模型输出全空默认 supernatural 骨架把用户手设的 wealth 模式冲掉）
    if (inc.powerSystem && typeof inc.powerSystem === 'object') {
      const ps = inc.powerSystem;
      const hasPsContent = isValidVal(ps.systemName) || isValidVal(ps.currentLevel) || isValidVal(ps.summary) || (Array.isArray(ps.milestones) && ps.milestones.length > 0);
      if ((ps.mode === 'wealth' || ps.mode === 'supernatural') && (isNew || ps.mode === 'wealth' || hasPsContent)) {
        if (target.powerSystem.mode !== ps.mode) { target.powerSystem.mode = ps.mode; changed = true; }
      }
      for (const pk of ['systemName', 'currentLevel', 'summary']) {
        if (isValidVal(ps[pk]) && target.powerSystem[pk] !== String(ps[pk]).trim()) {
          target.powerSystem[pk] = String(ps[pk]).trim();
          changed = true;
        }
      }
      if (Array.isArray(ps.milestones) && ps.milestones.length) {
        const curMs = target.powerSystem.milestones || [];
        const sigSet = new Set(curMs.map(x => `${x.time}::${x.stage}`));
        for (const m of ps.milestones) {
          const item = { time: String(m?.time || '').trim(), stage: String(m?.stage || '').trim(), note: String(m?.note || '').trim() };
          if (!item.stage && !item.note) continue;
          const sig = `${item.time}::${item.stage}`;
          if (!sigSet.has(sig)) { curMs.push(item); sigSet.add(sig); changed = true; }
        }
        target.powerSystem.milestones = curMs;
      }
    }

    // 命运的邂逅（自动把 未知 / User / 冲突主角 归一到唯一主角实名并去重）
    if (Array.isArray(inc.fatefulEncounters) && inc.fatefulEncounters.length) {
      const curFe = target.fatefulEncounters || [];
      for (const fe of inc.fatefulEncounters) {
        let tn = String(fe?.targetName || '').trim();
        if (next.ignoredNames[tn] === 'card_hero') tn = userName;
        if (!target.isUser && isGenericUserPlaceholder(tn)) tn = userName;
        if (target.isUser && (isGenericUserPlaceholder(tn) || tn === userName)) continue;
        if (!target.isUser && tn === target.name) continue;
        const scene = isValidVal(fe?.scene) ? String(fe.scene).trim() : '';
        const roast = isValidVal(fe?.roast) ? String(fe.roast).trim() : '';
        if (!tn && !scene && !roast) continue;
        const exist = curFe.find(x =>
          (tn && x.targetName === tn) ||
          (roast && x.roast && x.roast === roast)
        );
        if (exist) {
          const nextScene = scene || exist.scene || '';
          const nextRoast = roast || exist.roast || '';
          const nextTn = (!isGenericUserPlaceholder(tn) && tn) ? tn : (exist.targetName || tn);
          if (exist.targetName !== nextTn || exist.scene !== nextScene || exist.roast !== nextRoast) {
            exist.targetName = nextTn;
            exist.scene = nextScene;
            exist.roast = nextRoast;
            changed = true;
          }
        } else {
          curFe.push({ targetName: tn, scene, roast });
          changed = true;
        }
      }
      target.fatefulEncounters = curFe;
    }

    // 背面私密档案（仅收录实际发生过关系的对象）
    if (inc.privateProfile && typeof inc.privateProfile === 'object') {
      const pp = inc.privateProfile;
      for (const tk of ['preferences', 'weaknesses', 'scent']) {
        const val = String(pp[tk] || '').trim();
        if (isValidVal(val) && !isPlaceholderPrivateVal(val) && target.privateProfile[tk] !== val) {
          target.privateProfile[tk] = val;
          changed = true;
        }
      }
      if (pp.body && typeof pp.body === 'object') {
        for (const bk of ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet', 'penis', 'scrotum']) {
          const val = String(pp.body[bk] || '').trim();
          if (isValidVal(val) && !isPlaceholderPrivateVal(val) && target.privateProfile.body[bk] !== val) {
            target.privateProfile.body[bk] = val;
            changed = true;
          }
        }
      }
      if (Array.isArray(pp.partners)) {
        const curP = target.privateProfile.partners || [];
        for (const rp of pp.partners) {
          let pName = normalizeSpousePlaceholderName(rp?.name || '');
          if (next.ignoredNames[pName] === 'card_hero') pName = userName;
          if (!target.isUser && /^(?:user|you|\{\{user\}\}|<user>|你)$/i.test(pName) && !isGenericUserPlaceholder(userName)) {
            pName = userName;
          }
          if (!pName || /^(无|无对象|暂无|none|null)$/i.test(pName)) continue;

          const incomingIsPh = isSpousePlaceholderName(pName);
          const incomingRelType = normalizeRelationType(rp?.relationType || rp?.relation || (incomingIsPh ? '夫妻' : ''));
          const exist = curP.find(x => x && x.name === pName);

          if (!exist && !incomingIsPh) {
            const wantsReplacePh = isSpousePlaceholderName(rp?.replacesPlaceholder || '') || incomingRelType === '夫妻';
            if (wantsReplacePh) {
              const phObj = curP.find(x => x && isSpousePlaceholderName(x.name));
              if (phObj) {
                if (mergePartnerRecordInto(phObj, rp, pName)) changed = true;
                continue;
              }
            }
          } else if (!exist && incomingIsPh) {
            const realSpouse = curP.find(x => x && !isSpousePlaceholderName(x.name) && normalizeRelationType(x.relationType) === '夫妻');
            if (realSpouse) {
              if (mergePartnerRecordInto(realSpouse, rp)) changed = true;
              continue;
            }
          }

          if (exist) {
            if (mergePartnerRecordInto(exist, rp)) changed = true;
          } else {
            curP.push(createEmptyPrivatePartner({ ...rp, name: pName }));
            changed = true;
          }
        }
        target.privateProfile.partners = curP;
      }
    }

    // 同步旧 body 增量到 appearance / privateProfile.body（防遗漏）
    if (inc.body && typeof inc.body === 'object') {
      if (!target.appearance && (isValidVal(inc.body.face) || isValidVal(inc.body.physique))) {
        target.appearance = [inc.body.face, inc.body.physique].filter(isValidVal).map(s => String(s).trim()).join('；');
        changed = true;
      }
      for (const bk of ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet', 'penis', 'scrotum']) {
        const val = String(inc.body[bk] || '').trim();
        if (isValidVal(val) && !isPlaceholderPrivateVal(val) && isPlaceholderPrivateVal(target.privateProfile.body[bk])) {
          target.privateProfile.body[bk] = val;
          changed = true;
        }
      }
    }

    if (inc.inventory && typeof inc.inventory === 'object' && (inventoryScope === 'all' || target.isUser)) {
      for (const cat of ['clothing', 'equipment', 'items', 'props', 'skills']) {
        // 正文/LLM 提取通道禁止直接写入随身物品、特殊道具与持有技能（仅允许宿主结构化 MVU 变量或用户手动添加）
        if (allowBodyInventory === false && (cat === 'items' || cat === 'props' || cat === 'skills')) continue;
        if (!Array.isArray(inc.inventory[cat]) || !inc.inventory[cat].length) continue;
        const byName = new Map((target.inventory[cat] || []).map(it => [it.name, it]));
        for (const rawItem of inc.inventory[cat]) {
          const item = sanitizeInventoryEntry(cat, rawItem);
          if (!item || !isValidVal(item.name)) continue;
          const iname = item.name;
          const prev = byName.get(iname);
          if (prev) {
            const nq = item.qty !== undefined ? (Number(item.qty) || 1) : prev.qty;
            if (nq !== prev.qty) { prev.qty = nq; changed = true; }
            if (isValidVal(item.tag) && prev.tag !== String(item.tag).trim()) { prev.tag = String(item.tag).trim(); changed = true; }
            if (isValidVal(item.desc) && prev.desc !== String(item.desc).trim()) { prev.desc = String(item.desc).trim(); changed = true; }
            if ((cat === 'clothing' || cat === 'equipment') && isValidVal(item.slot) && prev.slot !== String(item.slot).trim()) {
              prev.slot = String(item.slot).trim(); changed = true;
            }
            if ((cat === 'clothing' || cat === 'equipment') && typeof item.equipped === 'boolean' && prev.equipped !== item.equipped) {
              prev.equipped = item.equipped; changed = true;
            }
          } else {
            const entryObj = {
              id: item.id || `it_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
              name: iname,
              qty: Number(item.qty) || 1,
              tag: isValidVal(item.tag) ? String(item.tag).trim() : '',
              desc: isValidVal(item.desc) ? String(item.desc).trim() : '',
            };
            if (cat === 'clothing' || cat === 'equipment') {
              entryObj.equipped = isItemEquipped(item);
              if (isValidVal(item.slot)) entryObj.slot = String(item.slot).trim();
            }
            byName.set(iname, entryObj);
            changed = true;
          }
        }
        const mergedList = Array.from(byName.values());
        if (cat === 'clothing' || cat === 'equipment') {
          // 若本轮增量有新穿戴的条目，优先保留本轮最新穿戴项，自动卸下同部位旧项
          const newlyEquippedNames = new Set(
            inc.inventory[cat]
              .map(x => sanitizeInventoryEntry(cat, x))
              .filter(x => x && isValidVal(x.name) && isItemEquipped(x))
              .map(x => x.name)
          );
          for (let mi = 0; mi < mergedList.length; mi++) {
            if (newlyEquippedNames.has(mergedList[mi].name) && isItemEquipped(mergedList[mi])) {
              mergedList[mi].equippedAt = nextEquipStamp();
              enforceEquipExclusivity(mergedList, cat, mi);
            }
          }
          enforceEquipExclusivity(mergedList, cat);
        }
        target.inventory[cat] = mergedList;
      }
    }

    if (changed) {
      target.updatedAt = Date.now();
      if (!isNew && !countedUpdatedIds.has(target.id)) {
        updated++;
        countedUpdatedIds.add(target.id);
      }
    }

    if (Array.isArray(inc.bonds) && inc.bonds.length) {
      pendingBonds.push({ target, isNew, rawBonds: inc.bonds });
    }
  }

  // Pass 2：所有新增角色与性别均已写入 next.characters 后再统一结算羁绊（修复同轮新增双人性别漏判）
  const isBondEqual = (a, b) => (
    (a.targetId || '') === (b.targetId || '') &&
    (a.targetName || '') === (b.targetName || '') &&
    (a.relation || '') === (b.relation || '') &&
    (a.category || '') === (b.category || '') &&
    (Number(a.affinity) || 0) === (Number(b.affinity) || 0) &&
    (Number(a.hostility) || 0) === (Number(b.hostility) || 0) &&
    !!a.hostilityLocked === !!b.hostilityLocked &&
    (Number(a.icebreakProgress) || 0) === (Number(b.icebreakProgress) || 0) &&
    (Number(a.affinityShieldTier) || 0) === (Number(b.affinityShieldTier) || 0) &&
    !!a.hostilityCappedByAffinity === !!b.hostilityCappedByAffinity &&
    !!a.collapsing === !!b.collapsing &&
    !!a.pathologicalLock === !!b.pathologicalLock &&
    !!a.pathologicalBroken === !!b.pathologicalBroken &&
    (a.pathologicalBreakerName || '') === (b.pathologicalBreakerName || '') &&
    !!a.isAutoMirror === !!b.isAutoMirror &&
    (a.comment || '') === (b.comment || '') &&
    JSON.stringify(normalizeBrokenLocks(a.brokenAffinityLocks)) === JSON.stringify(normalizeBrokenLocks(b.brokenAffinityLocks))
  );

  // 建立别名 → 正式角色映射表，避免 NPC↔NPC 羁绊写别名（如“鹿姐”“小满”）时漏连或重复建边
  const aliasToChar = new Map();
  for (const ch of next.characters) {
    if (!ch?.name) continue;
    aliasToChar.set(ch.name, ch);
    for (const al of splitAliases(ch.aliases || '')) {
      if (al && !aliasToChar.has(al)) aliasToChar.set(al, ch);
    }
  }

  for (const job of pendingBonds) {
    const { target, isNew, rawBonds } = job;
    let bondChanged = false;
    for (const b of rawBonds) {
      if (!b || (!b.targetName && !b.targetId)) continue;
      let tName = String(b.targetName || '').trim();
      if (next.ignoredNames[tName] === 'card_hero') tName = userName;
      if (!target.isUser && (b.targetId === 'user' || /^(?:user|you|\{\{user\}\}|<user>|你|玩家|主角)$/i.test(tName))) {
        tName = userName;
      }
      if (target.isUser && (b.targetId === 'user' || isGenericUserPlaceholder(tName))) continue;
      const aliasHit = tName ? aliasToChar.get(tName) : null;
      if (aliasHit && aliasHit !== target) {
        tName = aliasHit.name;
      }
      if (tName === target.name) continue;
      if (tName && tName !== userName && !aliasHit && isInvalidCharName(tName, cardName)) continue;

      const targetObj = aliasHit || next.characters.find(x => (b.targetId && x.id === b.targetId) || (tName && x.name === tName)) || null;
      const exist = target.bonds.find(x =>
        (targetObj && x.targetId && x.targetId === targetObj.id) ||
        (b.targetId && x.targetId === b.targetId) ||
        (tName && x.targetName === tName)
      );
      const rel = isValidVal(b.relation) ? String(b.relation).trim() : (exist?.relation || '相识');
      const defaultAff = (emotionSettings?.enabled && emotionSettings?.forceDefaultZero !== false) ? 0 : 50;
      const rawAff = clamp0100(b.affinity !== undefined && b.affinity !== null ? b.affinity : (exist?.affinity ?? defaultAff));
      const rawHos = clamp0100(b.hostility !== undefined && b.hostility !== null ? b.hostility : (exist?.hostility ?? 0));
      const checked = applyEmotionMathGuard(exist, rawAff, rawHos, emotionSettings, {
        sourceChar: target,
        targetChar: targetObj,
        rawBond: b,
      });
      if (checked.guarded) {
        guardIntercepts++;
        const rs = (Array.isArray(checked.reasons) ? checked.reasons : []).filter(Boolean).join('；');
        guardDetails.push(`${target.name} → ${tName}（好 ${rawAff}→${checked.affinity} / 恶 ${rawHos}→${checked.hostility}）：${rs || '已触发硬校验'}`);
      }
      const aff = checked.affinity;
      const hos = checked.hostility;
      const cleanBond = {
        targetId: tName === userName ? 'user' : (targetObj?.id || b.targetId || exist?.targetId || ''),
        targetName: tName || exist?.targetName || '',
        relation: rel,
        category: inferBondCategory(rel, aff, hos, b.category || exist?.category),
        affinity: aff,
        hostility: hos,
        hostilityLocked: checked.hostilityLocked,
        icebreakProgress: checked.icebreakProgress,
        brokenAffinityLocks: checked.brokenAffinityLocks,
        affinityShieldTier: checked.affinityShieldTier,
        hostilityCappedByAffinity: checked.hostilityCappedByAffinity,
        collapsing: checked.collapsing,
        pathologicalLock: checked.pathologicalLock,
        pathologicalBroken: checked.pathologicalBroken,
        pathologicalBreakerName: checked.pathologicalBreakerName,
        comment: isValidVal(b.comment) ? String(b.comment).trim() : (exist?.comment || ''),
        isAutoMirror: false,
      };
      cleanBond.milestones = evolveBondMilestones(exist || null, cleanBond, { worldTime });
      if (exist) {
        if (!isBondEqual(exist, cleanBond)) { Object.assign(exist, cleanBond); bondChanged = true; }
        else if (cleanBond.milestones.length !== (exist.milestones?.length || 0)) { exist.milestones = cleanBond.milestones; }
      } else {
        target.bonds.push(cleanBond);
        bondChanged = true;
      }
    }
    if (bondChanged) {
      target.updatedAt = Date.now();
      if (!isNew && !countedUpdatedIds.has(target.id)) {
        updated++;
        countedUpdatedIds.add(target.id);
      }
    }
  }

  const nameToId = new Map(next.characters.map(c => [c.name, c.id]));
  const charById = new Map(next.characters.map(c => [c.id, c]));
  for (const c of next.characters) {
    for (const b of c.bonds) {
      if (b.targetName && nameToId.has(b.targetName)) b.targetId = nameToId.get(b.targetName);
    }
  }

  // Pass 2.5：NPC ↔ NPC 首轮单向羁绊自动补齐对称反向连接（确保双方星图与档案第一时间可见；后续 AI 产出真实评价自动覆盖）
  const inferMirrorRelation = (rel) => {
    const s = String(rel || '').trim();
    if (!s) return '同行/相识';
    if (/丈夫|老公|夫君/.test(s) && !/前夫/.test(s)) return '妻子';
    if (/妻子|老婆|夫人/.test(s) && !/前妻/.test(s)) return '丈夫';
    if (/师父|师傅|导师|老师/.test(s)) return '弟子/学生';
    if (/徒弟|弟子|学生/.test(s)) return '师父/老师';
    if (/队长|领袖|首领|上级|上司|主人|雇主/.test(s)) return '队员/下属';
    if (/队员|下属|部下|随从|手下|仆人/.test(s)) return '队长/上级';
    if (/姐姐|师姐/.test(s)) return '妹妹/弟弟';
    if (/哥哥|师兄/.test(s)) return '弟弟/妹妹';
    if (/父亲|母亲|父母/.test(s)) return '子女';
    return s;
  };
  for (const srcChar of next.characters) {
    if (!srcChar || srcChar.isUser || srcChar.id === 'user') continue;
    for (const b of (srcChar.bonds || [])) {
      if (!b || !b.targetName || b.targetId === 'user' || b.targetName === userName) continue;
      const dstChar = (b.targetId && charById.get(b.targetId)) || next.characters.find(x => x && !x.isUser && x.name === b.targetName);
      if (!dstChar || dstChar === srcChar) continue;
      const hasReverse = (dstChar.bonds || []).some(rb => rb && ((rb.targetId && rb.targetId === srcChar.id) || rb.targetName === srcChar.name));
      if (hasReverse) continue;
      const mirrorAff = Math.min(80, clamp0100(Math.round((Number(b.affinity) || 0) * 0.85)));
      const mirrorHos = clamp0100(Math.round((Number(b.hostility) || 0) * 0.85));
      const mirrorRel = inferMirrorRelation(b.relation);
      const mirrorCat = inferBondCategory(mirrorRel, mirrorAff, mirrorHos, b.category);
      const checkedM = applyEmotionMathGuard(null, mirrorAff, mirrorHos, emotionSettings, {
        sourceChar: dstChar,
        targetChar: srcChar,
        rawBond: { isBaseline: true },
      });
      const mBond = {
        targetId: srcChar.id,
        targetName: srcChar.name,
        relation: mirrorRel,
        category: mirrorCat,
        affinity: checkedM.affinity,
        hostility: checkedM.hostility,
        hostilityLocked: checkedM.hostilityLocked,
        icebreakProgress: checkedM.icebreakProgress,
        brokenAffinityLocks: checkedM.brokenAffinityLocks,
        affinityShieldTier: checkedM.affinityShieldTier,
        hostilityCappedByAffinity: checkedM.hostilityCappedByAffinity,
        collapsing: checkedM.collapsing,
        pathologicalLock: checkedM.pathologicalLock,
        pathologicalBroken: checkedM.pathologicalBroken,
        pathologicalBreakerName: checkedM.pathologicalBreakerName,
        comment: '',
        isAutoMirror: true,
      };
      mBond.milestones = evolveBondMilestones(null, mBond, { worldTime });
      dstChar.bonds.push(mBond);
      dstChar.updatedAt = Date.now();
    }
  }

  // Pass 2.6：若丈夫/配偶现已出场并具名，自动将「丈夫/妻子/配偶」占位私密对象无损替换为真名！
  reconcileSpousePartnerPlaceholders(next);

  for (const nc of next.characters) {
    linkIntimateMilestones(prevCharById.get(nc.id) || null, nc, { worldTime });
  }
  ensureUserFirstAndNormalized(next, ctx);
  if (emotionSettings?.enabled && emotionSettings?.enforceMathGuard) {
    const recHits = reconcileAllBondsEmotionState(next, emotionSettings);
    if (recHits > 0) guardIntercepts += recHits;
  }
  if (guardIntercepts > 0) EMOTION_RUNTIME_STATS.lastGuardIntercepts += guardIntercepts;
  return { data: next, added, updated, guardIntercepts, guardDetails };
}

function inferBondCategory(relation, affinity, hostility, explicit) {
  if (['love', 'friend', 'neutral', 'enemy', 'complex'].includes(explicit)) return explicit;
  const rel = String(relation || '');
  if (/仇|敌|恨|杀|死敌|宿敌/.test(rel) || (hostility >= 60 && affinity < 35)) return 'enemy';
  if (affinity >= 55 && hostility >= 45) return 'complex';
  if (/夫妻|配偶|恋人|爱|妻|夫|暗恋|暧昧|伴侣|未婚|道侣/.test(rel)) {
    // 名分 ≠ 必然高好感：结合当前好恶感判定真实关系底色
    if (hostility >= 35 && affinity < 35) return 'enemy';
    if (hostility >= 20 && (affinity < 50 || hostility >= 35)) return 'complex';
    if (affinity < 25) return 'neutral';
    return 'love';
  }
  if (/情/.test(rel) && !/情敌|无情|冷情/.test(rel) && affinity >= 45 && hostility < 30) return 'love';
  if (affinity >= 80) return 'love';
  if (/友|兄|姐|弟|妹|父|母|师|徒|盟|搭档|队友|同伴|信任|亲人/.test(rel) || affinity >= 50) return 'friend';
  return 'neutral';
}

// =========================================================================
// 通用工具
// =========================================================================

const DANGEROUS_PROTO_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// stripDangerousKeys 与 safeParseJSON 已统一收口至 ./json-rescue.js（9 级容错解析）并由顶部导出

function getByPath(obj, path) {
  if (!obj || !path) return undefined;
  return String(path).split('.').filter(Boolean).reduce((acc, k) => {
    if (!acc || typeof acc !== 'object' || DANGEROUS_PROTO_KEYS.has(k)) return undefined;
    return Object.prototype.hasOwnProperty.call(acc, k) ? acc[k] : undefined;
  }, obj);
}

function setByPath(obj, path, value) {
  const keys = String(path).split('.').filter(Boolean);
  if (!keys.length || keys.some(k => DANGEROUS_PROTO_KEYS.has(k))) return;
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i];
    if (!Object.prototype.hasOwnProperty.call(cur, k) || !cur[k] || typeof cur[k] !== 'object') cur[k] = {};
    cur = cur[k];
  }
  cur[keys[keys.length - 1]] = value;
}

function deepMergePlain(dst, src, depth = 0) {
  if (!src || typeof src !== 'object' || depth > 7) return dst;
  for (const [k, v] of Object.entries(src)) {
    if (v === undefined || DANGEROUS_PROTO_KEYS.has(k)) continue;
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(dst, k) && dst[k] && typeof dst[k] === 'object' && !Array.isArray(dst[k])) {
      deepMergePlain(dst[k], v, depth + 1);
    } else {
      dst[k] = structuredCloneSafe(stripDangerousKeys(v, depth + 1));
    }
  }
  return dst;
}

function clamp0100(n) {
  const x = Number(n);
  return Number.isNaN(x) ? 0 : Math.max(0, Math.min(100, Math.round(x)));
}

export function slugifyId(str) {
  const raw = String(str || 'x').trim();
  const ascii = raw.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '').toLowerCase();
  if (ascii && ascii.length >= 2) return ascii.slice(0, 24);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < raw.length; i++) { h ^= raw.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}

export function structuredCloneSafe(obj) {
  try { return structuredClone(obj); } catch (_) { return JSON.parse(JSON.stringify(obj)); }
}

export function deepMergeSettings(base, override) {
  const out = structuredCloneSafe(base);
  if (!override || typeof override !== 'object') return out;
  for (const [k, v] of Object.entries(override)) {
    if (DANGEROUS_PROTO_KEYS.has(k)) continue;
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(out, k) && out[k] && typeof out[k] === 'object') {
      out[k] = deepMergeSettings(out[k], v);
    } else if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

export function formatDateTime(d) {
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
