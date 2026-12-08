// index.js — 星辉典籍 · MVU 通用记录册 v2.4.6（A+B+C：套装预设 + 新/变Diff徽标 + 在场/归档分组与别名 + 羁绊时间线 + 日记绿灯回忆/MD导出）

import {
  AFFINITY_LOCK_STAGES,
  DEFAULT_AFFINITY_LOCK_CONDITIONS,
  DEFAULT_MVU_RULE_PROMPT,
  DEFAULT_SUB_API_SYSTEM_PROMPT,
  DEFAULT_WORD_LIMITS,
  DIARY_MOOD_PRESETS,
  EMOTION_RULE_TEMPLATES,
  EMOTION_RULE_TIERS,
  TOKEN_INJECT_PRESETS,
  WORD_LIMIT_PRESETS,
} from './prompts.js';
import { mountFloatingBook } from './book-widget.js';
import { BondStarMap } from './star-map.js';
import {
  DEFAULT_SETTINGS,
  EXT_KEY,
  ARK_AGENT_PLAN_MODELS,
  KNOWN_MODELS,
  getCreativeSubApi,
  isCreativeSubApiReady,
  isSpousePlaceholderName,
  isVolcengineArkUrl,
  reconcileSpousePartnerPlaceholders,
  createEmptyCharacter,
  CLOTHING_SLOT_OPTIONS,
  EQUIPMENT_SLOT_OPTIONS,
  bindGrimoirePromptHooks,
  buildEmotionRulePayload,
  buildGrimoireInjectionPayload,
  buildLocalOutfitComment,
  applyEmotionMathGuard,
  areSameSexChars,
  autoCompleteClothingViaApi,
  autoCompletePrivateProfileViaApi,
  inspectCharMissingPrivate,
  isPlaceholderPrivateVal,
  recordPendingOutfitEvent,
  cancelActiveExtraction,
  clearChatSnapshots,
  computeFreshShieldTier,
  countLockedBonds,
  exportEmotionRuleAsWorldbook,
  findRollbackSnapshotForEvent,
  getBondEmotionBadges,
  getChatSnapshots,
  getEmotionRuntimeStats,
  getInjectRuntimeStats,
  isLegacySubApiPrompt,
  isMainApiAvailable,
  isMainApiReady,
  isMainApiUnlocked,
  normalizeBrokenLocks,
  overrideHostBondVariables,
  pushChatSnapshot,
  reconcileAllBondsEmotionState,
  resetBondsAffinityToZero,
  restoreChatSnapshot,
  runMainApiExtraction,
  setStorageQuotaWarningHandler,
  stripDangerousKeys,
  structuredCloneSafe,
  parseGrimoireUpdatePayload,
  composeOutfitOverview,
  composeOutfitProse,
  createEmptyPrivatePartner,
  enforceEquipExclusivity,
  findConflictingEquippedItems,
  generateDiaryComments,
  generateOutfitCommentAI,
  getHandSlotSummary,
  getRelatedCommenters,
  getSlotLabel,
  inferItemSlot,
  isExactCountStr,
  isItemEquipped,
  isPairedDualWeapon,
  toggleItemEquippedWithSlots,
  normalizeExactCount,
  normalizeRelationType,
  parseExactCountNumber,
  shouldShowImmoralMark,
  ensureUserFirstAndNormalized,
  extractMVUUpdateFromST,
  fetchSubApiModels,
  formatDateTime,
  generateCharacterDiary,
  getEffectiveMvuRulePrompt,
  getHostDoc,
  getHostWin,
  getSTContext,
  initEmptyChatDataFromST,
  isInActiveChat,
  isPreviewMode,
  isSubApiReady,
  loadChatData,
  loadSavedModels,
  loadSettings,
  normalizeGender,
  runSubApiExtraction,
  saveChatData,
  saveSettings,
  syncGrimoireToHostVars,
  syncMVUPromptInjection,
  CG_VERSION,
  captureOwnershipToken,
  clearConsoleLines,
  clearDebugLog,
  computeMvuTagHash,
  copyTextSafe,
  formatErrorReport,
  formatSyncRecord,
  getConsoleLines,
  getCurrentChatIdSafe,
  getHostStorage,
  getLastAiAnchor,
  getLatestDebugLog,
  isDirectDegraded,
  patchDebugLog,
  probeSubApiConnection,
  recordConsoleLine,
  resetDirectDegraded,
  startNewDebugLog,
  verifyOwnershipToken,
  buildMediaImgAttrs,
  cleanupOrphanManagedWorldbooks,
  duplicateCurrentCharacterCard,
  getArchivePoolStats,
  getMediaStoreStats,
  getWorldbookRuntimeStatus,
  hydrateMediaElements,
  inlineMediaRefsForExport,
  isMediaRef,
  migrateChatAvatarsToMediaStore,
  migrateCoverToMediaStore,
  pruneUnusedMedia,
  saveMediaFromDataUrl,
  syncGrimoireToWorldbook,
  applyOutfitPresetToChar,
  captureOutfitPresetFromChar,
  classifyCharacterPresence,
  computeSyncDiff,
  evolveBondMilestones,
  formatDiariesToMarkdown,
  getRecentChatCorpus,
  isCharacterArchived,
  isCharacterDead,
  normalizeOffscreenState,
  recordOffscreenEntry,
  DEFAULT_MVU_PROJECTOR,
  bindMvuVariableUpdateEndedHook,
  buildMissingNpcPromptSnippet,
  getLastProjectionUndoInfo,
  getProjectionHistory,
  previewMvuProjection,
  projectGrimoireToNativeMvu,
  undoGrimoireMvuProjection,
  runOffscreenActivitiesViaApi,
  linkIntimateMilestones,
  matchesCharSearch,
  normalizeAliasesString,
  normalizeBondMilestones,
  normalizeOutfitPresets,
} from './data-engine.js';

const FONT_MAP = {
  default: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", "PingFang SC", "Microsoft YaHei", Georgia, serif',
  serif:   '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif',
  kai:     '"LXGW WenKai", "Kaiti SC", "STKaiti", "KaiTi", "FangSong", serif',
  sans:    '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
  system:  'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
};

const FONT_NAMES = {
  default: '默认',
  serif: '宋体',
  kai: '楷体',
  sans: '黑体',
  system: '系统',
  custom: '自定义',
};

const THEME_NAMES = {
  sapphire: '星辉典籍',
  parchment: '羊皮古卷',
  crimson: '绯夜秘录',
  moonlight: '月影琉璃',
};

const FONT_WEIGHT_OPTIONS = [
  { id: 'default', label: '默认',    css: '' },
  { id: '300',     label: '极细 300', css: '300' },
  { id: '400',     label: '常规 400', css: '400' },
  { id: '500',     label: '适中 500', css: '500' },
  { id: '600',     label: '半粗 600', css: '600' },
  { id: '700',     label: '粗体 700', css: '700' },
];

const WORD_LIMIT_FIELDS = [
  { key: 'personality',   label: '性格特征',       min: 0,   max: 300,  step: 10 },
  { key: 'innerThoughts', label: '此刻心里话',     min: 0,   max: 300,  step: 10 },
  { key: 'mentalState',   label: '心理状态',       min: 0,   max: 300,  step: 10 },
  { key: 'appearance',    label: '面容与穿着体格', min: 0,   max: 400,  step: 10 },
  { key: 'outfit',        label: '穿着服饰',       min: 0,   max: 300,  step: 10 },
  { key: 'background',    label: '背景故事',       min: 0,   max: 1000, step: 20 },
  { key: 'privatePart',   label: '私密档案（每栏）', min: 0, max: 500,  step: 10 },
  { key: 'bondComment',   label: '羁绊评价',       min: 0,   max: 300,  step: 10 },
  { key: 'diary',         label: '人物日记默认',   min: 100, max: 3000, step: 50, noZero: true },
];

const TABS = [
  { id: 'archive',   label: '角色档案', icon: '◈' },
  { id: 'roster',    label: '角色名册', icon: '☰' },
  { id: 'inventory', label: '物品记录', icon: '❖' },
  { id: 'starmap',   label: '羁绊星图', icon: '✦' },
  { id: 'diary',     label: '人物日记', icon: '✒' },
  { id: 'emotion',   label: '情感规则', icon: '♡' },
  { id: 'logs',      label: '日志诊断', icon: '📜' },
  { id: 'settings',  label: '设置中心', icon: '⚙' },
];

const INV_CATEGORIES = [
  { id: 'clothing',  label: '穿着服饰' },
  { id: 'equipment', label: '武器装备' },
  { id: 'items',     label: '随身物品' },
  { id: 'props',     label: '特殊道具' },
  { id: 'skills',    label: '持有技能' },
];

const REL_LABELS = {
  love: '爱慕/亲密',
  friend: '友好/信任',
  neutral: '中立/熟识',
  enemy: '敌对/恶感',
  complex: '复杂/爱恨',
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function updateRangeFill(el) {
  if (!el) return;
  const min = Number(el.min) || 0;
  const max = Number(el.max) || 100;
  const val = Number(el.value);
  const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
  el.style.setProperty('--pct', `${pct.toFixed(1)}%`);
}

function syncAllRangeFills(root) {
  root?.querySelectorAll?.('input.cg-range').forEach(updateRangeFill);
}

function resetMiniBtnHtml(attrs, isDirty = false, title = '恢复默认') {
  return `<button type="button" class="cg-reset-mini${isDirty ? ' is-dirty' : ''}" ${attrs} title="${esc(title)}" aria-label="${esc(title)}">↺</button>`;
}

function setResetDirty(root, selector, isDirty) {
  const btn = root?.querySelector?.(selector);
  if (btn) btn.classList.toggle('is-dirty', !!isDirty);
}

// 水平滚动标签栏自动居中（避免重绘后跳回最左，且绝不触发外层页面纵向滚动）
function centerActiveInScrollBar(bar, activeSel = '.is-active', { prevScrollLeft = null, smooth = true } = {}) {
  if (!bar) return;
  if (typeof prevScrollLeft === 'number' && Number.isFinite(prevScrollLeft) && prevScrollLeft >= 0) {
    bar.scrollLeft = prevScrollLeft;
  }
  const active = bar.querySelector(activeSel);
  if (!active) return;
  const run = () => {
    if (!bar.isConnected || !active.isConnected) return;
    if (bar.clientWidth <= 0) return;
    const maxScroll = Math.max(0, bar.scrollWidth - bar.clientWidth);
    if (maxScroll <= 1) {
      bar.scrollLeft = 0;
      return;
    }
    const bRect = bar.getBoundingClientRect();
    const aRect = active.getBoundingClientRect();
    if (bRect.width <= 0 || aRect.width <= 0) return;
    const delta = (aRect.left + aRect.width * 0.5) - (bRect.left + bRect.width * 0.5);
    const targetLeft = Math.max(0, Math.min(maxScroll, bar.scrollLeft + delta));
    if (Math.abs(targetLeft - bar.scrollLeft) < 1) return;
    if (smooth && typeof bar.scrollTo === 'function') {
      try {
        bar.scrollTo({ left: targetLeft, behavior: 'smooth' });
        return;
      } catch (_) {}
    }
    bar.scrollLeft = targetLeft;
  };
  const win = bar.ownerDocument?.defaultView || window;
  if (typeof win.requestAnimationFrame === 'function') {
    win.requestAnimationFrame(run);
  } else {
    run();
  }
}


const PIXEL_NEW_PATH_D = 'M0,0h1v5h-1zM1,1h1v1h-1zM2,2h1v1h-1zM3,0h1v5h-1zM5,0h4v1h-4zM5,1h1v3h-1zM6,2h2v1h-2zM5,4h4v1h-4zM10,0h1v5h-1zM11,3h1v1h-1zM12,2h1v1h-1zM13,3h1v1h-1zM14,0h1v5h-1z';
function renderPixelNewBadge(title = '本轮有更新', extraCls = '') {
  const cls = extraCls ? `cg-px-new ${extraCls}` : 'cg-px-new';
  return `<span class="${cls}" role="img" aria-label="NEW" title="${esc(title)}"><svg class="cg-px-new-svg" viewBox="0 0 16 6" shape-rendering="crispEdges" aria-hidden="true"><path class="cg-px-new-sh" transform="translate(1,1)" d="${PIXEL_NEW_PATH_D}"/><path class="cg-px-new-fg" d="${PIXEL_NEW_PATH_D}"/></svg></span>`;
}

function showToast(msg, isError = false, duration = 2400) {
  const doc = getHostDoc();
  let host = doc.getElementById('cg-toast-host');
  if (!host) {
    host = doc.createElement('div');
    host.id = 'cg-toast-host';
    host.className = 'cg-toast-host';
    doc.body.appendChild(host);
  }
  // 同步当前典籍自定义字体，避免被 SillyTavern 主题字体篡改
  const ov = doc.getElementById('cg-overlay');
  const curFont = ov?.style?.getPropertyValue('--cg-font');
  if (curFont) host.style.setProperty('--cg-font', curFont);
  // 最多同时显示 2 条提示，避免堆满顶部
  while (host.children.length >= 2) {
    host.firstElementChild?.remove();
  }
  const full = String(msg ?? '').replace(/\s+/g, ' ').trim();
  const maxChars = isError ? 72 : 52;
  const display = full.length > maxChars ? `${full.slice(0, maxChars - 1)}…` : full;
  const el = doc.createElement('div');
  el.className = `cg-toast${isError ? ' is-error' : ''}`;
  el.textContent = display;
  if (full.length > maxChars) el.title = full;
  let removed = false;
  const dismiss = () => {
    if (removed) return;
    removed = true;
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'opacity 0.2s, transform 0.2s';
    setTimeout(() => el.remove(), 210);
  };
  el.addEventListener('click', dismiss, { once: true });
  host.appendChild(el);
  setTimeout(dismiss, duration);
}

// v1.4.0：已全面移除原生 window.confirm()，改用 ChronicleGrimoireApp._confirmAction 内联弹窗

class ChronicleGrimoireApp {
  constructor() {
    setStorageQuotaWarningHandler((savedToMeta) => {
      showToast(
        savedToMeta
          ? '⚠ 浏览器本地缓存空间已满（已备份到酒馆聊天元数据），建议压缩或清理大图头像/封面'
          : '⚠ 本地存储空间已满，部分改动可能无法持久化！建议清理大图头像/封面或导出备份',
        true,
        5200
      );
    });
    this.settings = loadSettings();
    this.data = loadChatData();
    this._emoDebounceTimer = null;
    this._dirtyChatMesIds = new Set();
    this._forceFullChatScan = false;
    this._smoothCenterNextTab = false;
    this.savedModels = loadSavedModels();

    this.isOpen = false;
    this.activeTab = 'archive';
    this.archiveIndex = 0;
    this.inventoryIndex = 0;
    this.inventoryFilter = 'clothing';
    // 堆叠卡片未点击时上下浮动，点击后停止
    this.deckIdleFloat = { archive: true, inventory: true };
    // 精简模式下临时展开某张卡的 id 集合
    this.expandedCompactIds = new Set();
    this.archiveFlipped = false;
    this.privatePartnerMap = {};

    this.starSelectedId = this.data.characters[0]?.id || null;
    this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
    this.diaryMoods = ['secret', 'recent'];
    this.diaryDirection = '';
    this.diaryWordCount = Number(this.settings.wordLimits?.diary) || 500;
    this.diaryDateLabel = '';
    this.isDiaryGenerating = false;
    this.generatingCommentDiaryId = null;
    this.isOutfitCommentLoading = false;
    this.isClosing = false;
    this._closeTimer = null;
    this._overlayHideTimer = null;
    this._closeFailsafeTimer = null;
    this.isSyncing = false;
    this.syncProgressText = '';
    this.subProbeResult = null;
    this.selectedApiPreset = '';
    this.logCollapsed = { request: true, response: true, attempts: true, error: false };
    this.foldStates = {};
    this.tabScrollMemory = {};
    this._consoleRestore = null;
    this.mediaStats = null;
    this.archiveFilter = 'active_all'; // 'active_all'（不含归档）| 'active'（在场）| 'away'（暂离）| 'archived'（归档）| 'all'（全部含归档）
    this.archiveSearch = '';
    this.rosterFilter = 'all';
    this.rosterSearch = '';
    this.isOffscreenLoading = false;
    this.starHideInactive = false;
    this._pendingAutoSyncReason = null;
    this._queuedSyncTimer = null;
    this._mvuHookUnbind = null;
    this.lastSyncDiff = null;
    this.isAnimatingDeck = false;

    this.starMap = null;
    this.floatingBook = null;
    this.overlay = null;
    this.subModal = null;
    this._autoTimer = null;
    this._hostWatchTimer = null;
    this._stEventsBound = false;
    this._destroyed = false;
    this._boundStHandlers = [];
    this._promptHookHandle = null;
    this._chatHideObserver = null;
    this._chatHideTimer = null;
    this._stHydrated = !!getSTContext();
    this._keyHandler = null;
    this._docClickHandler = null;
  }

  _installConsoleCapture() {
    if (this._consoleRestore) return;
    const orig = { info: console.info, warn: console.warn, error: console.error };
    const fmtArgs = (args) => args.map((a) => {
      if (typeof a === 'string') return a;
      if (a instanceof Error) return a.message;
      try { return JSON.stringify(a); } catch (_) { return String(a); }
    }).join(' ');
    const wrap = (level) => (...args) => {
      try {
        const text = fmtArgs(args);
        if (text.includes('[ChronicleGrimoire]') || text.includes('[星辉典籍]')) {
          recordConsoleLine(level, text);
        }
      } catch (_) {}
      return orig[level].apply(console, args);
    };
    console.info = wrap('info');
    console.warn = wrap('warn');
    console.error = wrap('error');
    this._consoleRestore = () => {
      console.info = orig.info;
      console.warn = orig.warn;
      console.error = orig.error;
      this._consoleRestore = null;
    };
    recordConsoleLine('info', `[星辉典籍] 已加载 v${CG_VERSION}`);
  }

  init() {
    this._installConsoleCapture();
    const doc = getHostDoc();
    doc.getElementById('cg-floating-book')?.remove();
    doc.getElementById('cg-overlay')?.remove();

    this._mountFloatingBook();
    this._mountOverlay();
    this._applyThemeAndTypography();
    this._mountSTExtensionDrawer();
    this._bindSTEvents();
    this._bindPromptHooks();
    this._bindMvuProjectorHook();
    this._bindGlobalKeys();
    this._startChatUpdateHider();
    syncMVUPromptInjection(this.settings, this.data);
    this._runBackgroundMediaMigration();

    if (!window.__CG_PREVIEW_MODE__) {
      this._scheduleSTHostWatch();
    }
  }

  destroy() {
    this._flushPendingEmotionSave();
    this._destroyed = true;
    try { this._consoleRestore?.(); } catch (_) {}
    clearTimeout(this._autoTimer);
    clearTimeout(this._queuedSyncTimer);
    this._pendingAutoSyncReason = null;
    try {
      const ctx = getSTContext();
      const ev = ctx?.eventSource;
      if (ev && Array.isArray(this._boundStHandlers)) {
        for (const [evtName, fn] of this._boundStHandlers) {
          if (typeof ev.removeListener === 'function') ev.removeListener(evtName, fn);
          else if (typeof ev.off === 'function') ev.off(evtName, fn);
        }
      }
      this._boundStHandlers = [];
    } catch (_) {}
    clearTimeout(this._closeTimer);
    clearTimeout(this._overlayHideTimer);
    clearTimeout(this._closeFailsafeTimer);
    clearTimeout(this._chatHideTimer);
    clearInterval(this._hostWatchTimer);
    if (this._promptHookHandle?.unbind) {
      try { this._promptHookHandle.unbind(); } catch (_) {}
      this._promptHookHandle = null;
    }
    if (typeof this._mvuHookUnbind === 'function') {
      try { this._mvuHookUnbind(); } catch (_) {}
      this._mvuHookUnbind = null;
    }
    if (this._chatHideObserver) {
      try { this._chatHideObserver.disconnect(); } catch (_) {}
      this._chatHideObserver = null;
    }
    try { getHostDoc().querySelectorAll('.cg-chat-sync-chip').forEach(el => el.remove()); } catch (_) {}
    this._destroyStarMap();
    this._closeSubModal();
    this.floatingBook?.destroy();
    this.overlay?.remove();
    const doc = getHostDoc();
    doc.getElementById('cg-st-drawer')?.remove();
    doc.getElementById('cg-ext-menu-item')?.remove();
    doc.getElementById('cg-book-flip-stage')?.remove();
    doc.querySelectorAll('.cg-submodal-backdrop').forEach(el => el.remove());
    if (this._keyHandler) doc.removeEventListener('keydown', this._keyHandler);
    if (this._docClickHandler) doc.removeEventListener('click', this._docClickHandler);
  }

  _scheduleSTHostWatch() {
    let attempts = 0;
    this._hostWatchTimer = setInterval(() => {
      attempts++;
      const doc = getHostDoc();
      const hasCtx = !!getSTContext();
      if (hasCtx && (!this._stHydrated || !this._stEventsBound)) this._hydrateFromST();
      if (!doc.getElementById('cg-st-drawer') || (doc.getElementById('extensionsMenu') && !doc.getElementById('cg-ext-menu-item'))) this._mountSTExtensionDrawer();
      if ((this._stHydrated && this._stEventsBound && doc.getElementById('cg-st-drawer') && (!doc.getElementById('extensionsMenu') || doc.getElementById('cg-ext-menu-item'))) || attempts >= 18) {
        clearInterval(this._hostWatchTimer);
        this._hostWatchTimer = null;
      }
    }, 400);
  }

  _hydrateFromST() {
    const ctx = getSTContext();
    if (!ctx) return;
    this._stHydrated = true;
    this.settings = loadSettings();
    this.data = loadChatData();
    this.diaryWordCount = Number(this.settings.wordLimits?.diary) || 500;
    this.archiveIndex = 0;
    this.inventoryIndex = 0;
    this.starSelectedId = this.data.characters[0]?.id || null;
    this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
    this._applyThemeAndTypography();
    this._mountSTExtensionDrawer();
    this._bindSTEvents();
    this._bindPromptHooks();
    this._startChatUpdateHider();
    syncMVUPromptInjection(this.settings, this.data);
    this._runBackgroundMediaMigration();
    if (this.isOpen) this.render();
  }

  async _runBackgroundMediaMigration() {
    try {
      const targetData = this.data;
      const chatIdBefore = getCurrentChatIdSafe();
      const coverMoved = await migrateCoverToMediaStore(this.settings);
      if (coverMoved) {
        saveSettings(this.settings);
        this.floatingBook?.update(this.settings);
      }
      const avMoved = await migrateChatAvatarsToMediaStore(targetData);
      if (avMoved > 0 && this.data === targetData && getCurrentChatIdSafe() === chatIdBefore) {
        saveChatData(this.data, { bumpRevision: false });
        if (this.isOpen && this.overlay) hydrateMediaElements(this.overlay);
        recordConsoleLine('info', `[星辉典籍] 已自动将 ${avMoved} 张旧 Base64 头像迁入 IndexedDB 媒体库`);
      }
      this.mediaStats = await getMediaStoreStats();
    } catch (_) {}
  }

  _collectActiveMediaRefs() {
    const refs = new Set();
    if (isMediaRef(this.settings?.customCoverUrl)) refs.add(this.settings.customCoverUrl);
    for (const c of (this.data?.characters || [])) {
      if (isMediaRef(c?.avatar)) refs.add(c.avatar);
    }
    for (const sn of (this.data?._snapshots || [])) {
      for (const c of (sn?.characters || [])) {
        if (isMediaRef(c?.avatar)) refs.add(c.avatar);
      }
    }
    // 兼顾本机 localStorage 中其他聊天存档引用的 cg-media://，防止误删别的聊天头像
    try {
      const ls = getHostStorage();
      if (ls) {
        const prefix = `${EXT_KEY}_chat_`;
        for (let i = 0; i < ls.length; i++) {
          const k = ls.key(i);
          if (!k || !k.startsWith(prefix)) continue;
          const raw = ls.getItem(k) || '';
          const matches = raw.match(/cg-media:\/\/[A-Za-z0-9_-]+/g);
          if (matches) matches.forEach((m) => refs.add(m));
        }
      }
    } catch (_) {}
    return refs;
  }

  _mountFloatingBook() {
    const doc = getHostDoc();
    const win = getHostWin();
    this.floatingBook = mountFloatingBook({
      container: doc.body,
      settings: this.settings,
      onOpen: (meta) => {
        if (meta?.external && this.isOpen) this.close({ skipBookAnim: true });
        else this.open();
      },
      onPositionChange: (pos) => {
        if (win.innerWidth <= 720) this.settings.bookPosMobile = pos;
        else this.settings.bookPosDesktop = pos;
        this.settings.bookPos = null;
        saveSettings(this.settings);
      },
      onStowChange: ({ stowed, side, stowY, source }) => {
        this.settings.bookStowed = !!stowed;
        if (stowed) this.settings.bookHidden = false;
        if (side === 'left' || side === 'right') this.settings.bookStowSide = side;
        if (typeof stowY === 'number' && Number.isFinite(stowY)) this.settings.bookStowY = stowY;
        saveSettings(this.settings);
        this.floatingBook?.update(this.settings);
        this._updateHeaderMeta();
        this._syncSTDrawerLabels();
        if (source === 'widget') {
          showToast('已贴边收纳（轻点直接呼出，向内拖出恢复）', false, 2200);
        } else if (source === 'pullout') {
          showToast('已恢复悬浮书', false, 1500);
        }
      },
    });
  }

  _mountOverlay() {
    const doc = getHostDoc();
    const ov = doc.createElement('div');
    ov.id = 'cg-overlay';
    ov.className = 'cg-overlay';
    ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = `
      <div class="cg-book-shell" role="dialog" aria-modal="true" aria-label="星辉典籍记录册">
        <nav class="cg-tabs-bar" id="cg-tabs-bar"></nav>
        <div class="cg-book-body">
          <header class="cg-book-header">
            <div class="cg-brand">
              <span class="cg-brand-title">✦ 星辉典籍</span>
              <span class="cg-brand-meta" id="cg-brand-meta"></span>
            </div>
            <div class="cg-header-actions">
              <button class="cg-btn cg-btn-primary" id="cg-btn-sync" title="同步记录">
                <span>↻</span> <span id="cg-sync-label">同步记录</span>
              </button>
              <button class="cg-btn" id="cg-btn-stow" title="贴边收纳悬浮书并关闭窗口">
                <span id="cg-stow-icon">⇥</span> <span id="cg-stow-label">收纳</span>
              </button>
              <button class="cg-btn cg-btn-icon" id="cg-btn-close" title="合上典籍 (ESC)">✕</button>
            </div>
          </header>
          <div class="cg-content" id="cg-content"></div>
        </div>
      </div>
    `;
    doc.body.appendChild(ov);
    this.overlay = ov;

    ov.addEventListener('click', (e) => { if (e.target === ov) this.close(); });
    // 阻断 touchmove / wheel 冒泡至酒馆底层 document，防止宿主移动端的全局防滚脚本锁死设置中心滑动（passive:true 保证原生丝滑滚动）
    ov.addEventListener('touchmove', (e) => { e.stopPropagation(); }, { passive: true });
    ov.addEventListener('wheel', (e) => { e.stopPropagation(); }, { passive: true });
    ov.querySelector('#cg-btn-close').addEventListener('click', () => this.close());
    ov.querySelector('#cg-btn-stow').addEventListener('click', () => this.toggleStowFromHeader());
    ov.querySelector('#cg-btn-sync').addEventListener('click', () => {
      if (this.isSyncing) {
        if (cancelActiveExtraction()) showToast('正在取消同步请求…');
        else showToast('当前同步任务不支持中断，请稍候…');
        return;
      }
      this.triggerSync('manual');
    });
  }

  _mountSTExtensionDrawer() {
    const doc = getHostDoc();

    // 1. 原生扩展菜单（输入框旁魔法棒 #extensionsMenu，兼容各类第三方酒馆收纳插件）
    const extMenu = doc.getElementById('extensionsMenu');
    if (extMenu && !doc.getElementById('cg-ext-menu-item')) {
      const item = doc.createElement('div');
      item.id = 'cg-ext-menu-item';
      item.className = 'list-group-item flex-container flexGap5 interactable';
      item.setAttribute('role', 'button');
      item.setAttribute('tabindex', '0');
      item.title = '打开星辉典籍记录册';
      item.innerHTML = `<i class="fa-solid fa-book-open fa-fw"></i><span>星辉典籍</span>`;
      item.addEventListener('click', () => this.open());
      extMenu.appendChild(item);
    }

    // 2. 扩展设置抽屉 (#extensions_settings)
    const host = doc.getElementById('extensions_settings');
    if (!host || doc.getElementById('cg-st-drawer')) return;
    const wrap = doc.createElement('div');
    wrap.id = 'cg-st-drawer';
    wrap.className = 'inline-drawer';
    wrap.innerHTML = `
      <div class="inline-drawer-toggle inline-drawer-header">
        <b>星辉典籍 · MVU通用记录册 v2.4.6</b>
        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
      </div>
      <div class="inline-drawer-content" style="padding:8px 4px;display:flex;flex-wrap:wrap;gap:8px;">
        <button class="menu_button" id="cg-st-open">打开记录册</button>
        <button class="menu_button" id="cg-st-sync">立即同步</button>
        <button class="menu_button" id="cg-st-stow">${this.settings.bookStowed ? '放出悬浮书' : '贴边收纳'}</button>
        <button class="menu_button" id="cg-st-hide">${this.settings.bookHidden ? '显示悬浮书' : '隐藏悬浮书'}</button>
        <button class="menu_button" id="cg-st-reset-pos">重置位置</button>
      </div>
    `;
    host.appendChild(wrap);
    wrap.querySelector('#cg-st-open')?.addEventListener('click', () => this.open());
    wrap.querySelector('#cg-st-sync')?.addEventListener('click', () => this.triggerSync('manual'));
    wrap.querySelector('#cg-st-stow')?.addEventListener('click', () => {
      this.setBookDisplayMode(this.settings.bookStowed ? 'float' : 'stowed');
    });
    wrap.querySelector('#cg-st-hide')?.addEventListener('click', () => {
      this.setBookDisplayMode(this.settings.bookHidden ? 'float' : 'hidden');
    });
    wrap.querySelector('#cg-st-reset-pos')?.addEventListener('click', () => {
      this.settings.bookPos = null;
      this.settings.bookPosMobile = null;
      this.settings.bookPosDesktop = null;
      this.settings.bookStowY = null;
      this.settings.bookStowed = false;
      this.settings.bookHidden = false;
      saveSettings(this.settings);
      this.floatingBook?.update(this.settings);
      this._updateHeaderMeta();
      this._syncSTDrawerLabels();
      showToast('已重置悬浮书位置并恢复显示');
    });
  }

  _syncSTDrawerLabels() {
    const doc = getHostDoc();
    const sb = doc.getElementById('cg-st-stow');
    if (sb) sb.textContent = this.settings.bookStowed ? '放出悬浮书' : '贴边收纳';
    const hb = doc.getElementById('cg-st-hide');
    if (hb) hb.textContent = this.settings.bookHidden ? '显示悬浮书' : '隐藏悬浮书';
  }

  setBookDisplayMode(mode, { closeIfStow = false, silent = false } = {}) {
    if (mode === 'stowed') {
      this.settings.bookStowed = true;
      this.settings.bookHidden = false;
    } else if (mode === 'hidden') {
      this.settings.bookStowed = false;
      this.settings.bookHidden = true;
    } else {
      this.settings.bookStowed = false;
      this.settings.bookHidden = false;
    }
    saveSettings(this.settings);
    this.floatingBook?.update(this.settings);
    this._updateHeaderMeta();
    this._syncSTDrawerLabels();
    if (!silent) {
      if (mode === 'stowed') showToast('已贴边收纳为书签条（点击可打开，向内拖出恢复）', false, 2200);
      else if (mode === 'hidden') showToast('已隐藏悬浮书（可从魔法棒扩展菜单或脚本按钮打开）', false, 2600);
      else showToast('已恢复完整悬浮书', false, 1500);
    }
    if (closeIfStow && this.isOpen) this.close({ skipBookAnim: true });
  }

  toggleStowFromHeader() {
    if (this.floatingBook?.isExternallyCollected?.()) {
      showToast('已由外部悬浮收纳盒收纳（可在收纳盒管理中释放）', false, 2200);
      this.close({ skipBookAnim: true });
      return;
    }
    if (this.settings.bookStowed || this.settings.bookHidden) {
      this.setBookDisplayMode('float');
      if (this.activeTab === 'settings') this.render({ preserveScroll: true });
    } else {
      this.setBookDisplayMode('stowed', { closeIfStow: true });
    }
  }

  _bindMvuProjectorHook() {
    if (typeof this._mvuHookUnbind === 'function') return;
    this._mvuHookUnbind = bindMvuVariableUpdateEndedHook(() => ({
      data: this.data,
      settings: this.settings,
      onProjected: (rep) => {
        if (rep?.changes?.length) {
          recordConsoleLine('info', `[星辉典籍] MVU 结算后自动对齐原卡 ${rep.changes.length} 项：${rep.changes.slice(0, 4).map(c => `${c.path}=${c.to}`).join('；')}`);
        }
      },
    }));
  }

  _bindSTEvents() {
    if (this._stEventsBound) return;
    const ctx = getSTContext();
    if (!ctx?.eventSource || !ctx?.event_types) return;
    this._stEventsBound = true;
    const ev = ctx.eventSource;
    const et = ctx.event_types;

    const reloadForChat = () => {
      clearTimeout(this._queuedSyncTimer);
      this._pendingAutoSyncReason = null;
      this.data = loadChatData();
      this.archiveIndex = 0;
      this.inventoryIndex = 0;
      this.expandedCompactIds.clear();
      this.lastSyncDiff = null;
      this.archiveSearch = '';
      this.rosterSearch = '';
      this.starSelectedId = this.data.characters[0]?.id || null;
      this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
      if (this.isOpen) this.render();
      this._runBackgroundMediaMigration();
    };

    const scheduleAutoSync = () => {
      if (!this.settings.autoRecord || !isInActiveChat(getSTContext())) return;
      clearTimeout(this._autoTimer);
      this._autoTimer = setTimeout(() => this.triggerSync('auto'), 950);
    };

    const reg = (evtName, fn) => {
      if (!evtName) return;
      const wrapped = (...args) => { if (!this._destroyed) return fn(...args); };
      ev.on(evtName, wrapped);
      this._boundStHandlers.push([evtName, wrapped]);
    };
    reg(et.APP_READY, () => { this._mountSTExtensionDrawer(); reloadForChat(); this._scheduleChatTagHide(260); });
    reg(et.CHAT_CHANGED, () => { reloadForChat(); this._scheduleChatTagHide(240); syncMVUPromptInjection(this.settings, this.data); });
    const tryAutoRollback = (kind) => {
      if (this.settings.autoRollbackOnSwipe === false) return false;
      const curCtx = getSTContext();
      const snap = findRollbackSnapshotForEvent(this.data, { kind, ctx: curCtx });
      if (!snap) return false;
      const res = restoreChatSnapshot(this.data, snap.id, { keepBackup: false, ctx: curCtx });
      if (!res.ok || !res.data) return false;
      this.data = res.data;
      saveChatData(this.data);
      syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
      syncMVUPromptInjection(this.settings, this.data);
      if (this.isOpen) this.render({ preserveScroll: true });
      const msg = kind === 'delete'
        ? `↺ 检测到删楼，已回溯至「${snap.reason}」快照`
        : `↺ 检测到重摇，已自动回溯上一楼快照`;
      showToast(msg, false, 2400);
      return true;
    };
    reg(et.CHARACTER_MESSAGE_RENDERED, (mesId) => {
      if (mesId != null) this._dirtyChatMesIds.add(String(mesId));
      this._scheduleChatTagHide(160);
      scheduleAutoSync();
    });
    reg(et.MESSAGE_SWIPED, (mesId) => {
      if (mesId != null) this._dirtyChatMesIds.add(String(mesId));
      tryAutoRollback('swipe');
      this._scheduleChatTagHide(160);
      scheduleAutoSync();
    });
    if (et.MESSAGE_DELETED) {
      reg(et.MESSAGE_DELETED, () => {
        tryAutoRollback('delete');
        this._scheduleChatTagHide(200, true);
      });
    }
    reg(et.MESSAGE_EDITED, (mesId) => {
      if (mesId != null) this._dirtyChatMesIds.add(String(mesId));
      this._scheduleChatTagHide(160);
      if (this.settings.recordMode === 'mvu' || this.settings.recordMode === 'hybrid') this.triggerSync('mvu_silent');
    });
  }

  _bindPromptHooks() {
    if (this._promptHookHandle && this._promptHookHandle.channel && !this._promptHookHandle.channel.includes('未检测')) {
      return;
    }
    if (this._promptHookHandle?.unbind) {
      try { this._promptHookHandle.unbind(); } catch (_) {}
    }
    this._promptHookHandle = bindGrimoirePromptHooks(() => ({
      settings: this.settings,
      data: this.data,
    }));
  }

  _scheduleChatTagHide(delay = 180, forceFull = false) {
    if (this._destroyed) return;
    if (forceFull) this._forceFullChatScan = true;
    clearTimeout(this._chatHideTimer);
    this._chatHideTimer = setTimeout(() => {
      this._chatHideTimer = null;
      const full = this._forceFullChatScan || this._dirtyChatMesIds.size === 0;
      const dirtyIds = full ? null : new Set(this._dirtyChatMesIds);
      this._dirtyChatMesIds.clear();
      this._forceFullChatScan = false;
      this._syncChatGrimoireTags(dirtyIds, full);
    }, delay);
  }

  _startChatUpdateHider() {
    const doc = getHostDoc();
    const win = getHostWin();
    const chatEl = doc.getElementById('chat');
    if (!chatEl || typeof win.MutationObserver !== 'function') return;
    if (this._chatHideObserver) return;
    this._chatHideObserver = new win.MutationObserver((mutations) => {
      if (!this.settings?.inject?.hideInChat) return;
      let hit = false;
      let needFull = false;
      for (const m of mutations) {
        const t = m.target;
        if (t && t.nodeType === 1 && t.closest && t.closest('.cg-chat-sync-chip')) continue;
        const mesEl = t && t.nodeType === 1
          ? t.closest?.('.mes[mesid]')
          : t?.parentElement?.closest?.('.mes[mesid]');
        if (mesEl) {
          const mid = mesEl.getAttribute('mesid');
          if (mid != null) this._dirtyChatMesIds.add(mid);
          hit = true;
        } else {
          for (const added of (m.addedNodes || [])) {
            if (added && added.nodeType === 1) {
              if (added.matches?.('.mes[mesid]')) {
                this._dirtyChatMesIds.add(added.getAttribute('mesid'));
                hit = true;
              } else if (added.querySelector?.('.mes[mesid]')) {
                needFull = true;
                hit = true;
              }
            }
          }
        }
      }
      if (hit) this._scheduleChatTagHide(200, needFull);
    });
    this._chatHideObserver.observe(chatEl, { childList: true, subtree: true });
    this._scheduleChatTagHide(300, true);
  }

  _syncChatGrimoireTags(dirtyIds = null, forceFull = false) {
    try {
      const doc = getHostDoc();
      const chatEl = doc.getElementById('chat');
      const ctx = getSTContext();
      if (!chatEl || !ctx || !Array.isArray(ctx.chat)) return;

      const hideEnabled = this.settings?.inject?.hideInChat !== false;
      const chipEnabled = hideEnabled && this.settings?.inject?.showChatChip !== false;
      const mesNodes = (dirtyIds && dirtyIds.size > 0 && !forceFull)
        ? Array.from(dirtyIds).map(id => chatEl.querySelector(`.mes[mesid="${(typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(id) : String(id).replace(/["\\]/g, '')}"]`)).filter(Boolean)
        : chatEl.querySelectorAll('.mes[mesid]');

      for (const mesEl of mesNodes) {
        const mid = parseInt(mesEl.getAttribute('mesid'), 10);
        if (!Number.isFinite(mid)) continue;
        const msg = ctx.chat[mid];
        const mesTextEl = mesEl.querySelector('.mes_text');
        if (!mesTextEl) continue;

        const rawMes = (msg && !msg.is_user && typeof msg.mes === 'string') ? msg.mes : '';
        const procVer = `${this.settings?.dataSources?.readGrimoireTag !== false ? 1 : 0}:${(this.data?._processedMvuHashes || []).length}:${(this.data?._processedMvuHashes || []).at(-1) || ''}`;
        const cacheSig = `${hideEnabled ? 1 : 0}:${chipEnabled ? 1 : 0}:${procVer}:${rawMes.length}:${rawMes.slice(-48)}:${mesTextEl.childElementCount}`;
        if (!forceFull && mesEl.dataset.cgGuSig === cacheSig) continue;
        mesEl.dataset.cgGuSig = cacheSig;

        const existingChip = mesEl.querySelector('.cg-chat-sync-chip');
        const hasGuTag = !!(msg && !msg.is_user && typeof msg.mes === 'string' && /<grimoire_update\b/i.test(msg.mes));
        const hasEmoLeak = !!(msg && !msg.is_user && typeof msg.mes === 'string' && (
          /<cg_emo_think\b/i.test(msg.mes) ||
          /CG_EMOTION_RULE/i.test(msg.mes) ||
          (/\{\s*"version"\s*:\s*\d+\s*,\s*"time"\s*:/.test(msg.mes) && /"affection"\s*:/.test(msg.mes))
        ));

        if (!hideEnabled || !msg || msg.is_user || typeof msg.mes !== 'string' || (!hasGuTag && !hasEmoLeak)) {
          if (existingChip) existingChip.remove();
          if (!hideEnabled) {
            mesTextEl.querySelectorAll('.cg-raw-gu-hid').forEach(n => { n.style.display = ''; n.classList.remove('cg-raw-gu-hid'); });
          }
          continue;
        }

        // 1. 隐藏保留的自定义标签 <grimoire_update> / <cg_emo_think>
        mesTextEl.querySelectorAll('grimoire_update, cg_emo_think').forEach(node => {
          node.style.display = 'none';
          node.classList.add('cg-raw-gu-hid');
        });

        // 2. 隐藏被剥离标签后裸露在正文下方的 JSON 块（含 <grimoire_update> 裸块及泄露的 {"version":1,...,"affection":...} 追踪 JSON）
        const leakedTrackerExactRe = /^\{\s*"version"\s*:\s*\d+\s*,\s*"time"\s*:[\s\S]*?"affection"\s*:[\s\S]*\}$/;
        const leakedTrackerStartRe = /\{\s*"version"\s*:\s*\d+\s*,\s*"time"\s*:\s*"[^"]*"\s*,\s*"characters"\s*:\s*\[/;
        const blocks = mesTextEl.querySelectorAll('p, div, pre, code, blockquote');
        for (const el of blocks) {
          if (el.closest('.cg-chat-sync-chip') || el.querySelector('.cg-chat-sync-chip')) continue;
          if (el.style.display === 'none') continue;
          if ((el.tagName === 'DIV' || el.tagName === 'BLOCKQUOTE') && el.querySelector('p, div, pre, table, details')) continue;
          const txt = (el.textContent || '').trim();
          if (!txt) continue;
          const looksLikeTag = hasGuTag && /^<\/?grimoire_update\b/i.test(txt);
          const looksLikeGuJson = hasGuTag && /^\{\s*"(?:characters|c)"\s*:\s*\[[\s\S]*\]\s*\}$/.test(txt);
          const looksLikeEmoJson = hasEmoLeak && (leakedTrackerExactRe.test(txt) || (/^\{\s*"version"\s*:/.test(txt) && /CG_EMOTION_RULE/i.test(txt)));
          if (looksLikeTag || looksLikeGuJson || looksLikeEmoJson) {
            el.style.display = 'none';
            el.classList.add('cg-raw-gu-hid');
            continue;
          }
          const splitRe = (hasGuTag && /<grimoire_update\b/i.test(txt))
            ? /<grimoire_update\b/i
            : ((hasEmoLeak && leakedTrackerStartRe.test(txt) && /"affection"\s*:/.test(txt)) ? leakedTrackerStartRe : null);
          if ((el.tagName === 'P' || el.tagName === 'DIV') && splitRe) {
            const kids = Array.from(el.childNodes);
            let hiding = false;
            for (const kn of kids) {
              if (!hiding && kn.nodeType === 3 && splitRe.test(kn.nodeValue || '')) {
                const pos = kn.nodeValue.search(splitRe);
                const tailStr = kn.nodeValue.slice(pos);
                kn.nodeValue = kn.nodeValue.slice(0, pos).replace(/\s+$/, '');
                const sp = doc.createElement('span');
                sp.className = 'cg-raw-gu-hid';
                sp.style.display = 'none';
                sp.textContent = tailStr;
                el.insertBefore(sp, kn.nextSibling);
                hiding = true;
              } else if (hiding) {
                if (kn.nodeType === 1) { kn.style.display = 'none'; kn.classList.add('cg-raw-gu-hid'); }
                else if (kn.nodeType === 3 && (kn.nodeValue || '').trim()) {
                  const sp = doc.createElement('span');
                  sp.className = 'cg-raw-gu-hid';
                  sp.style.display = 'none';
                  sp.textContent = kn.nodeValue;
                  el.replaceChild(sp, kn);
                }
              }
            }
          }
        }

        if (!hasGuTag) {
          if (existingChip) existingChip.remove();
          continue;
        }

        if (!chipEnabled) {
          if (existingChip) existingChip.remove();
          continue;
        }

        const gRe = /<grimoire_update\b[^>]*>([\s\S]*?)<\/grimoire_update>/gi;
        const processedSet = new Set(Array.isArray(this.data?._processedMvuHashes) ? this.data._processedMvuHashes : []);
        let gm, parsedChars = [];
        const blockHashes = [];
        while ((gm = gRe.exec(msg.mes)) !== null) {
          const inner = String(gm[1] || '').trim();
          if (!inner) continue;
          blockHashes.push(computeMvuTagHash(mid, 'gu', inner));
          const arr = parseGrimoireUpdatePayload(inner);
          if (arr.length) parsedChars = arr;
        }
        const tagReadOn = this.settings?.dataSources?.readGrimoireTag !== false;
        const isProcessed = blockHashes.length > 0 && blockHashes.every((h) => processedSet.has(h));
        const chipState = isProcessed ? 'done' : (tagReadOn ? 'pending' : 'disabled');
        const sig = `${mid}:${chipState}:${parsedChars.map(x => x.name || '').join(',')}`;
        if (existingChip && existingChip.dataset.sig === sig) continue;
        if (existingChip) existingChip.remove();

        const chip = doc.createElement('button');
        chip.type = 'button';
        chip.className = `cg-chat-sync-chip${isProcessed ? '' : ' is-pending'}`;
        chip.dataset.sig = sig;
        const namesNote = parsedChars.length
          ? `${parsedChars.slice(0, 3).map(x => x.name || '角色').join('、')}${parsedChars.length > 3 ? ` 等${parsedChars.length}人` : ''}`
          : '状态增量';
        if (isProcessed) {
          chip.innerHTML = `<span>✦ 星辉典籍已收录</span><span style="opacity:.78;">（${esc(namesNote)}）</span><span style="opacity:.65;">· 点击翻阅</span>`;
          chip.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.open('archive');
          });
        } else if (!tagReadOn) {
          chip.innerHTML = `<span>○ 检测到典籍标签</span><span style="opacity:.72;">（标签解析已关）</span><span style="opacity:.65;">· 点击设置</span>`;
          chip.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.open('settings');
          });
        } else {
          chip.innerHTML = `<span>○ 待同步典籍增量</span><span style="opacity:.78;">（${esc(namesNote)}）</span><span style="opacity:.65;">· 点击同步</span>`;
          chip.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.triggerSync('manual');
          });
        }
        mesTextEl.appendChild(chip);
      }
    } catch (_) {}
  }

  _openInjectPreviewModal() {
    const cur = buildGrimoireInjectionPayload({ data: this.data, settings: this.settings, ctx: getSTContext(), turnNumber: 1 });
    const fullRef = buildGrimoireInjectionPayload({ data: this.data, settings: this.settings, ctx: getSTContext(), turnNumber: 1, forceFullCompare: true });
    const savedPct = fullRef.stats.estTokens > 0
      ? Math.max(0, Math.round((1 - cur.stats.estTokens / fullRef.stats.estTokens) * 100))
      : 0;
    const rt = getInjectRuntimeStats();
    const inj = this.settings.inject || DEFAULT_SETTINGS.inject;
    const fullText = cur.fullBlock || '（当前配置下不会注入任何内容）';
    const prefillHtml = (inj.cotPrefillAnchor && cur.prefillLine)
      ? `<div style="margin-top:10px;font-size:0.78em;color:var(--cg-text-muted);margin-bottom:4px;">思考预填（Prefill）轻校准片段（仅当预设含未闭合 &lt;thinking&gt; 时追加）：</div><pre class="cg-inj-preview-pre" style="max-height:90px;">${esc(cur.prefillLine.trim())}</pre>`
      : '';

    this._openSubModal({
      title: '👁 实际注入内容预览 & Token 估算',
      saveLabel: '复制注入文本',
      bodyHtml: `
        <div class="cg-inj-diag" style="margin-top:0;">
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">总预估 Token</div><div class="cg-inj-stat-val">~${cur.stats.estTokens}</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">状态 / 规则</div><div class="cg-inj-stat-val">${cur.stats.stateTokens} / ${cur.stats.ruleTokens}</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">相比完整版节省</div><div class="cg-inj-stat-val is-save">${savedPct}%（↓${Math.max(0, fullRef.stats.estTokens - cur.stats.estTokens)}）</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">注入角色数</div><div class="cg-inj-stat-val is-ok">${cur.stats.charsIncluded} / ${cur.stats.charsTotal}</div></div>
        </div>
        <div class="cg-hint-line" style="margin:0 0 8px;">
          模式：<b>${esc(cur.stats.modeLabel)}</b> ｜ 通道：<b>${esc(inj.channel === 'hook' ? (rt.channelBound || 'makeLast 底层拦截') : '原生 setExtensionPrompt')}</b> ｜ 探测：${esc(cur.stats.nativeVarSummary)}
          ${cur.stats.budgetTrimmed ? ' ｜ <span style="color:#ffd58a;">已触发字数预算自动精简</span>' : ''}
          ${cur.stats.privateWoken ? ' ｜ <span style="color:#ff9ec9;">已按亲密剧情自动唤醒私密档案</span>' : ''}
        </div>
        <pre class="cg-inj-preview-pre">${esc(fullText)}</pre>
        ${prefillHtml}
      `,
      onSave: () => {
        copyTextSafe(fullText).then((ok) => {
          showToast(ok ? '已复制实际注入文本' : '复制失败，请手动选中复制', !ok);
        });
        return false;
      },
    });
  }

  _bindGlobalKeys() {
    const doc = getHostDoc();
    this._keyHandler = (e) => {
      if (!this.isOpen || this.subModal) return;
      const tag = doc.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') this.close();
      else if (e.key === 'ArrowRight') {
        if (this.activeTab === 'archive') this.stepDeck('archive', 1);
        else if (this.activeTab === 'inventory') this.stepDeck('inventory', 1);
      } else if (e.key === 'ArrowLeft') {
        if (this.activeTab === 'archive') this.stepDeck('archive', -1);
        else if (this.activeTab === 'inventory') this.stepDeck('inventory', -1);
      }
    };
    doc.addEventListener('keydown', this._keyHandler);

    this._docClickHandler = (e) => {
      const openMenu = this.overlay?.querySelector('.cg-combo-menu.is-open');
      if (openMenu && !e.target.closest?.('.cg-combo')) openMenu.classList.remove('is-open');
    };
    doc.addEventListener('click', this._docClickHandler);
  }

  _applyThemeAndTypography() {
    const s = this.settings;
    if (this.overlay) {
      this.overlay.classList.remove('cg-theme-sapphire', 'cg-theme-parchment', 'cg-theme-crimson', 'cg-theme-moonlight');
      this.overlay.classList.add(`cg-theme-${s.theme || 'sapphire'}`);

      const fk = s.fontFamily || 'default';
      const font = fk === 'custom' && s.customFont?.trim() ? s.customFont.trim() : (FONT_MAP[fk] || FONT_MAP.default);
      this.overlay.style.setProperty('--cg-font', font);
      this.overlay.style.setProperty('--cg-font-size', `${Number(s.fontSize) || 14}px`);

      const fw = String(s.fontWeight || 'default');
      if (fw === 'default' || !/^[3-7]00$/.test(fw)) {
        this.overlay.classList.remove('has-custom-weight');
        this.overlay.style.removeProperty('--cg-font-weight');
        this.overlay.style.removeProperty('--cg-font-weight-bold');
      } else {
        const n = Number(fw);
        this.overlay.classList.add('has-custom-weight');
        this.overlay.style.setProperty('--cg-font-weight', String(n));
        this.overlay.style.setProperty('--cg-font-weight-bold', String(Math.min(800, n + (n <= 400 ? 200 : 100))));
      }

      this.overlay.style.setProperty('--cg-panel-scale', String((Number(s.panelScale) || 100) / 100));
      this.overlay.style.setProperty('--cg-panel-width', `${Number(s.panelWidth) || 920}px`);
      const doc = getHostDoc();
      const th = doc.getElementById('cg-toast-host');
      if (th) th.style.setProperty('--cg-font', font);
      if (this.subModal) {
        this.subModal.style.setProperty('--cg-font', font);
        this.subModal.style.setProperty('--cg-font-size', `${Number(s.fontSize) || 14}px`);
      }
    }
    this.floatingBook?.update(s);
  }

  open(tabId) {
    clearTimeout(this._closeTimer);
    clearTimeout(this._overlayHideTimer);
    clearTimeout(this._closeFailsafeTimer);
    this.isClosing = false;
    this.floatingBook?.stopAnim?.();
    if (tabId) this.activeTab = tabId;
    const _inChat = isInActiveChat(getSTContext());
    if (_inChat && this.data?._standby) {
      this.data = loadChatData();
      this.archiveIndex = 0;
      this.inventoryIndex = 0;
      this.starSelectedId = this.data.characters[0]?.id || null;
      this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
    } else if (!_inChat && !isPreviewMode()) {
      this.data = loadChatData();
    } else {
      ensureUserFirstAndNormalized(this.data);
    }
    this.deckIdleFloat.archive = true;
    this.deckIdleFloat.inventory = true;
    this.isOpen = true;

    const ov = this.overlay;
    if (ov) {
      ov.classList.remove('is-closing', 'is-open');
      ov.classList.add('is-entering');
      ov.removeAttribute('aria-hidden');
      void ov.offsetWidth;
      ov.classList.remove('is-entering');
      ov.classList.add('is-open');
    }
    this.floatingBook?.setStatus('idle');
    this.floatingBook?.setHiddenForModal(true);
    this.render();
    getHostWin().requestAnimationFrame?.(() => {
      if (!this.overlay || !this.isOpen) return;
      centerActiveInScrollBar(this.overlay.querySelector('#cg-tabs-bar'), '.cg-tab-btn.is-active', { smooth: false });
      centerActiveInScrollBar(this.overlay.querySelector('.cg-char-strip'), '.cg-char-pill.is-active', { smooth: false });
      centerActiveInScrollBar(this.overlay.querySelector('.cg-cat-pills'), '.cg-cat-pill.is-active', { smooth: false });
    });
  }

  close({ skipBookAnim = false } = {}) {
    this._flushPendingEmotionSave();
    const doc = getHostDoc();
    // 无论当前状态如何，先清理可能残留的二级弹窗、下拉菜单与内部焦点
    this._closeSubModal();
    doc.querySelectorAll('.cg-submodal-backdrop').forEach(el => el.remove());
    this.overlay?.querySelectorAll('.cg-combo-menu.is-open').forEach(el => el.classList.remove('is-open'));
    try {
      if (doc.activeElement && this.overlay?.contains(doc.activeElement)) {
        doc.activeElement.blur();
      }
    } catch (_) {}

    const forceFinalize = () => {
      clearTimeout(this._closeTimer);
      clearTimeout(this._overlayHideTimer);
      clearTimeout(this._closeFailsafeTimer);
      this.isClosing = false;
      this.isOpen = false;
      this.overlay?.classList.remove('is-open', 'is-closing', 'is-entering');
      this.overlay?.setAttribute('aria-hidden', 'true');
      doc.getElementById('cg-book-flip-stage')?.remove();
      this.floatingBook?.setHiddenForModal(false);
    };

    if (!this.isOpen) {
      // 防御性清理：若意外残留遮罩类直接清除，绝不锁死酒馆页面
      if (this.overlay?.classList.contains('is-open') || this.overlay?.classList.contains('is-entering')) {
        forceFinalize();
      }
      return;
    }

    this.isOpen = false;
    this._destroyStarMap();
    clearTimeout(this._closeTimer);
    clearTimeout(this._overlayHideTimer);
    clearTimeout(this._closeFailsafeTimer);

    const extCollected = !!this.floatingBook?.isExternallyCollected?.();
    const playBookAnim = !skipBookAnim && !extCollected && this.settings.bookOpenAnim !== false && !this.settings.bookStowed && !this.settings.bookHidden;
    if (this.settings.bookOpenAnim === false) {
      forceFinalize();
      return;
    }

    this.isClosing = true;
    this.overlay?.classList.remove('is-open', 'is-entering');
    this.overlay?.classList.add('is-closing');
    this.overlay?.setAttribute('aria-hidden', 'true');

    // 关键：260ms 折叠过渡一结束立刻把 .cg-overlay 退回 display:none，释放全屏层与 GPU
    this._overlayHideTimer = setTimeout(() => {
      this.overlay?.classList.remove('is-closing');
      if (!playBookAnim) {
        this.isClosing = false;
        this.floatingBook?.setHiddenForModal(false);
      }
    }, 260);

    if (playBookAnim) {
      this._closeTimer = setTimeout(() => {
        this.floatingBook?.triggerCloseShut?.(() => {
          this.isClosing = false;
          clearTimeout(this._closeFailsafeTimer);
        });
      }, 115);
    }

    // 硬兜底 watchdog：即使移动端 WebView 暂停了 rAF，1.05s 后必释放所有状态与舞台
    this._closeFailsafeTimer = setTimeout(() => {
      if (!this.isOpen) forceFinalize();
    }, 1050);
  }

  _destroyStarMap() {
    if (this.starMap) { this.starMap.destroy(); this.starMap = null; }
  }

  _flushPendingEmotionSave() {
    if (this._emoDebounceTimer) {
      clearTimeout(this._emoDebounceTimer);
      this._emoDebounceTimer = null;
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
    }
  }

  setTab(tabId) {
    const bar = this.overlay?.querySelector('#cg-tabs-bar');
    if (this.activeTab === tabId) {
      if (bar) centerActiveInScrollBar(bar, '.cg-tab-btn.is-active', { smooth: true });
      return;
    }
    this._captureFoldAndScrollState(true);
    this._flushPendingEmotionSave();
    this._destroyStarMap();
    this.activeTab = tabId;
    if (tabId === 'archive' || tabId === 'inventory') {
      this.deckIdleFloat[tabId] = true;
    }
    this._smoothCenterNextTab = true;
    this.render({ restoreTabScroll: true });
  }

  _stopDeckFloat(type) {
    if (!this.deckIdleFloat[type]) return;
    this.deckIdleFloat[type] = false;
    const stage = this.overlay?.querySelector('#cg-deck-stage');
    stage?.classList.remove('is-idle-float');
  }

  _updateHeaderMeta() {
    const meta = this.overlay?.querySelector('#cg-brand-meta');
    if (meta) {
      const mLbl = this.settings.recordMode === 'mvu' ? 'MVU' : this.settings.recordMode === 'sub_api' ? '副API' : this.settings.recordMode === 'main_api' ? (this.settings.mainApi?.enabled ? '主API(手动)' : '主API(未解锁)') : '混合';
      const dLbl = this.settings.archiveDetail === 'compact' ? '精简' : '详细';
      const eLbl = this.settings.emotion?.enabled ? ' · ♡情感开' : '';
      meta.textContent = `${mLbl} · ${dLbl} · ${this.data.characters.length} 位角色${eLbl}`;
    }
    const syncBtn = this.overlay?.querySelector('#cg-btn-sync');
    const syncLbl = this.overlay?.querySelector('#cg-sync-label');
    if (syncBtn && syncLbl) {
      syncBtn.disabled = false;
      syncBtn.classList.toggle('cg-btn-cancel-sync', !!this.isSyncing);
      syncBtn.title = this.isSyncing ? '点击取消当前同步请求' : '同步记录';
      const iconSp = syncBtn.querySelector('span:first-child');
      if (iconSp) iconSp.textContent = this.isSyncing ? '✕' : '↻';
      syncLbl.textContent = this.isSyncing ? (this.syncProgressText || '取消同步') : '同步记录';
    }
    const stowBtn = this.overlay?.querySelector('#cg-btn-stow');
    const stowIcon = this.overlay?.querySelector('#cg-stow-icon');
    const stowLbl = this.overlay?.querySelector('#cg-stow-label');
    if (stowBtn && stowIcon && stowLbl) {
      const extCollected = !!this.floatingBook?.isExternallyCollected?.();
      const tucked = !!(this.settings.bookStowed || this.settings.bookHidden);
      if (extCollected) {
        stowIcon.textContent = '✓';
        stowLbl.textContent = '已收纳';
        stowBtn.title = '已由「观测者」等悬浮收纳盒收纳，点击关闭窗口';
      } else {
        stowIcon.textContent = tucked ? '⇤' : '⇥';
        stowLbl.textContent = tucked ? '放出' : '收纳';
        stowBtn.title = tucked ? '取消收纳，恢复完整悬浮书显示' : '将悬浮书贴边收纳并关闭窗口';
      }
    }
  }

  _drainPendingAutoSync() {
    if (this._destroyed || this.isSyncing || !this._pendingAutoSyncReason) return;
    const nextReason = this._pendingAutoSyncReason;
    this._pendingAutoSyncReason = null;
    clearTimeout(this._queuedSyncTimer);
    this._queuedSyncTimer = setTimeout(() => {
      if (!this._destroyed && !this.isSyncing && isInActiveChat(getSTContext())) {
        this.triggerSync(nextReason);
      }
    }, 650);
  }

  async triggerSync(reason = 'manual', { forceMode = null } = {}) {
    if (this.isSyncing) {
      if (reason === 'auto' || reason === 'mvu_silent') {
        if (this._pendingAutoSyncReason !== 'auto') {
          this._pendingAutoSyncReason = reason;
        }
        recordConsoleLine('info', `[星辉典籍] 当前同步进行中，已将新楼层（${reason}）加入待补同步队列`);
      } else if (reason === 'manual') {
        showToast('同步正在进行中，可点击顶部按钮取消当前请求');
      }
      return;
    }
    this._pendingAutoSyncReason = null;
    clearTimeout(this._queuedSyncTimer);
    const mode = forceMode || this.settings.recordMode;
    const startCtx = getSTContext();
    if (!isPreviewMode() && !isInActiveChat(startCtx)) {
      if (reason === 'manual') showToast('请先进入一张角色卡或群聊后再同步');
      return;
    }
    if (this.data?._standby) {
      this.data = loadChatData();
    }
    const startChatId = getCurrentChatIdSafe(startCtx);
    const startAnchor = getLastAiAnchor(startCtx);
    let mvuHit = false;
    let mvuSkippedDup = false;
    let degradedNotified = false;
    const notifyDegrade = () => {
      if (degradedNotified) return;
      degradedNotified = true;
      showToast('直连不通（多半不支持浏览器跨域 CORS），本次已自动改走酒馆转发', false, 4200);
    };

    // 简易模式：酒馆主 API（绝对禁止自动关联或后台自动触发，必须用户手动解锁并手动点同步！）
    if (mode === 'main_api') {
      if (reason !== 'manual') return;
      if (this.settings.mainApi?.enabled !== true) {
        showToast('酒馆主 API 模式尚未手动解锁，请到「设置中心 → 基础记录设置」手动开启授权', true, 3600);
        return;
      }
      if (isPreviewMode()) {
        showToast('当前为独立预览模式；安装到酒馆后点击同步将调用当前主 API');
        return;
      }
      if (!isMainApiAvailable()) {
        showToast('未检测到酒馆主 API 静默接口（generateRaw / generateQuietPrompt）', true, 3400);
        return;
      }
      const token = captureOwnershipToken(this.data, startCtx);
      startNewDebugLog(startChatId, {
        mode: '酒馆主API（手动）',
        model: '酒馆当前主模型',
        transport: '酒馆主API',
        floor: startAnchor.floor,
        status: '请求中',
      });
      this.isSyncing = true;
      this.syncProgressText = '主API请求中…';
      this.floatingBook?.setStatus('syncing');
      this._updateHeaderMeta();
      try {
        const chatLen = Array.isArray(startCtx?.chat) ? startCtx.chat.length : 0;
        const { data, stats } = await runMainApiExtraction(this.settings, this.data, {
          onProgress: (txt) => {
            this.syncProgressText = txt;
            this._updateHeaderMeta();
          },
          onRequestReady: (reqText) => patchDebugLog({ request: reqText }),
          onAttemptUpdate: (atts) => patchDebugLog({ attempts: atts }),
        });
        const check = verifyOwnershipToken(token, this.data, getSTContext());
        if (!check.ok) {
          patchDebugLog({ status: '已作废', error: '', notes: [check.reason], response: stats.rawResponse || '', attempts: stats.attempts || [], durationMs: stats.durationMs || 0 });
          this.floatingBook?.setStatus('idle');
          showToast(check.reason, false, 3000);
          return;
        }
        const prevBeforeMain = this.data;
        if (stats.added > 0 || stats.updated > 0) {
          pushChatSnapshot(this.data, `主API同步前(第${chatLen}层)`, startCtx);
          data._snapshots = this.data._snapshots;
          if (this.data._archivePool) data._archivePool = this.data._archivePool;
        }
        data._revision = this.data._revision || 0;
        data._generation = this.data._generation || 0;
        this.lastSyncDiff = computeSyncDiff(prevBeforeMain, data);
        this.data = data;
        await syncGrimoireToHostVars(this.data, this.settings);
        const ovRes = await projectGrimoireToNativeMvu(this.data, this.settings).catch(() => overrideHostBondVariables(this.data, this.settings));
        saveChatData(this.data);
        syncMVUPromptInjection(this.settings, this.data);
        this._scheduleChatTagHide(60, true);
        const gNote = stats.guardIntercepts ? ` · 拦截好感 ${stats.guardIntercepts} 次` : '';
        const ovNote = ovRes?.count ? ` · 覆写变量 ${ovRes.count} 项` : '';
        const contNote = stats.continuationCount ? ' · 分段续补' : (stats.salvagedFromTruncation ? ' · 截断抢救' : '');
        const mainNotes = [
          `物品/道具/技能写入：${stats.allowSubInv ? '已开启（经严苛过滤）' : '已关闭（仅服饰与档案）'}`,
        ];
        if (stats.continuationCount) {
          mainNotes.unshift('检测到酒馆主预设单次回复长度触顶，已自动闭合第 1 段并发起第 2 段续补落盘（可在酒馆参数页调大「最大回复长度」实现单次直出）');
        } else if (stats.salvagedFromTruncation) {
          mainNotes.unshift('检测到输出在末尾被截断，已通过第 10 级结构闭合抢救落盘（可再点一次同步增量补齐剩余角色，或调大酒馆主预设「最大回复长度」）');
        }
        patchDebugLog({
          status: stats.continuationCount ? '成功（分段续补）' : (stats.salvagedFromTruncation ? '成功（截断抢救）' : '成功'),
          error: '',
          added: stats.added,
          updated: stats.updated,
          durationMs: stats.durationMs || 0,
          guardDetails: stats.guardDetails || [],
          response: stats.rawResponse || '',
          attempts: stats.attempts || [],
          summary: `新增 ${stats.added} / 更新 ${stats.updated}${contNote}${gNote}${ovNote}`,
          notes: mainNotes,
        });
        this._refreshAfterSyncIfOpen();
        showToast(`主 API 同步完成：新增 ${stats.added} / 更新 ${stats.updated}${contNote}${gNote}${ovNote}`);
      } catch (err) {
        if (err?.isUserCancel) {
          patchDebugLog({ status: '已取消', error: '', notes: ['用户手动中断了本次同步（不是失败）'] });
          this.floatingBook?.setStatus('idle');
          showToast('已取消同步');
        } else {
          console.error('[ChronicleGrimoire] 主 API 同步失败:', err);
          patchDebugLog({
            status: '失败',
            error: err instanceof Error ? (err.stack || err.message) : String(err),
            attempts: err?.attempts || [],
            durationMs: err?.durationMs || 0,
          });
          this.floatingBook?.setStatus('error');
          showToast(err.message || '酒馆主 API 检索失败', true, 3800);
        }
      } finally {
        this.isSyncing = false;
        this.syncProgressText = '';
        this._updateHeaderMeta();
        this._drainPendingAutoSync();
      }
      return;
    }

    if (mode === 'mvu' || mode === 'hybrid' || reason === 'mvu_silent') {
      try {
        const mvuToken = captureOwnershipToken(this.data, startCtx);
        const res = await extractMVUUpdateFromST(this.settings, this.data);
        if (res.found) {
          const check = verifyOwnershipToken(mvuToken, this.data, getSTContext());
          if (!check.ok) {
            recordConsoleLine('warn', `[星辉典籍] MVU 同步结果作废：${check.reason}`);
            return;
          }
          mvuHit = true;
          const prevBeforeMvu = this.data;
          if (res.added > 0 || res.updated > 0 || res.discardedHeroName) {
            const curCtx = getSTContext();
            const chatLen = Array.isArray(curCtx?.chat) ? curCtx.chat.length : 0;
            pushChatSnapshot(this.data, `MVU同步前(第${chatLen}层)`, curCtx);
            res.data._snapshots = this.data._snapshots;
            if (this.data._archivePool) res.data._archivePool = this.data._archivePool;
          }
          res.data._revision = this.data._revision || 0;
          res.data._generation = this.data._generation || 0;
          this.lastSyncDiff = computeSyncDiff(prevBeforeMvu, res.data);
          this.data = res.data;
          await syncGrimoireToHostVars(this.data, this.settings);
          const ovRes = await projectGrimoireToNativeMvu(this.data, this.settings).catch(() => overrideHostBondVariables(this.data, this.settings));
          saveChatData(this.data);
          syncMVUPromptInjection(this.settings, this.data);
          this._scheduleChatTagHide(60, true);
          startNewDebugLog(startChatId, {
            mode: `MVU（${res.source || 'stat_data'}）`,
            model: '本地结构化解析',
            transport: '宿主变量/协议块',
            floor: startAnchor.floor,
            status: '成功',
            added: res.added,
            updated: res.updated,
            guardDetails: res.guardDetails || [],
            summary: `新增 ${res.added} / 更新 ${res.updated}${res.discardedHeroName ? `（已舍弃冲突主角「${res.discardedHeroName}」）` : ''}`,
            notes: [
              `数据源：stat_data=${this.settings?.dataSources?.readHostStat !== false ? '开' : '关'} · <grimoire_update>=${this.settings?.dataSources?.readGrimoireTag !== false ? '开' : '关'}`,
              ...(ovRes?.count ? [`反向覆写宿主变量 ${ovRes.count} 项`] : []),
            ],
          });
          this._refreshAfterSyncIfOpen();
          if (reason === 'manual') {
            const note = res.discardedHeroName ? `（已舍弃冲突主角「${res.discardedHeroName}」）` : '';
            const gNote = res.guardIntercepts ? ` · 拦截好感 ${res.guardIntercepts} 次` : '';
            const ovNote = ovRes?.count ? ` · 覆写变量 ${ovRes.count} 项` : '';
            showToast(`MVU 同步完成：新增 ${res.added} / 更新 ${res.updated}${note}${gNote}${ovNote}`);
          }
          if (mode === 'mvu' || reason === 'mvu_silent') return;
        } else {
          if (res.hashesUpdated && res.data) {
            const check = verifyOwnershipToken(mvuToken, this.data, getSTContext());
            if (check.ok) {
              res.data._revision = this.data._revision || 0;
              res.data._generation = this.data._generation || 0;
              this.data = res.data;
              saveChatData(this.data, { bumpRevision: false });
              this._scheduleChatTagHide(60, true);
            }
          }
          if (res.skippedDuplicate) mvuSkippedDup = true;
          if (mode === 'mvu') {
            if (reason === 'manual') {
              const allOff = this.settings?.dataSources?.readHostStat === false && this.settings?.dataSources?.readGrimoireTag === false && this.settings?.dataSources?.readJsonPatch === false;
              showToast(allOff ? '数据源开关均已关闭，请在设置中心开启 stat_data 或 <grimoire_update>' : (mvuSkippedDup ? '当前楼层 MVU 已同步过（已防重复结算）' : '未检测到新的 MVU 角色变量或 <grimoire_update> 标签'));
            }
            return;
          }
        }
      } catch (err) {
        console.warn('[ChronicleGrimoire] MVU 同步异常:', err);
      }
    }

    if (reason === 'mvu_silent') return;

    const subReady = isSubApiReady(this.settings);
    if (reason === 'auto' && (!subReady || (mode === 'hybrid' && mvuSkippedDup))) return;

    if (mode === 'sub_api' || (mode === 'hybrid' && (subReady || (reason === 'manual' && !mvuHit)))) {
      if (isPreviewMode() && !subReady) {
        if (reason === 'manual') showToast('当前为独立预览模式；安装到酒馆或配置副 API 后可实时同步');
        return;
      }
      if (!subReady) {
        if (reason === 'manual' && !mvuHit) {
          if (mvuSkippedDup) showToast('当前楼层 MVU 已同步过（已防重复结算）');
          else showToast('未检测到 MVU 变量；请配置副 API，或手动切换到「酒馆主 API（简易）」并解锁', true, 3600);
        }
        return;
      }

      const subCtx = getSTContext();
      const token = captureOwnershipToken(this.data, subCtx);
      const subChatId = getCurrentChatIdSafe(subCtx);
      const subAnchor = getLastAiAnchor(subCtx);
      startNewDebugLog(subChatId, {
        mode: forceMode === 'sub_api' ? '副API（手动立即检索）' : (reason === 'auto' ? '副API（自动）' : '副API（手动）'),
        model: this.settings.subApi?.model || '(未选)',
        transport: this.settings.subApi?.direct === false || isDirectDegraded() ? '酒馆转发' : '直连',
        floor: subAnchor.floor,
        status: '请求中',
      });

      this.isSyncing = true;
      this.syncProgressText = '副API检索中…';
      this.floatingBook?.setStatus('syncing');
      this._updateHeaderMeta();
      try {
        const chatLen = Array.isArray(subCtx?.chat) ? subCtx.chat.length : 0;
        const { data, stats } = await runSubApiExtraction(this.settings, this.data, {
          onProgress: (txt) => {
            this.syncProgressText = txt.includes('重试') ? txt.replace('正在原样', '') : '取消同步';
            this._updateHeaderMeta();
          },
          onDegrade: notifyDegrade,
          onRequestReady: (reqText) => patchDebugLog({ request: reqText }),
          onAttemptUpdate: (atts) => patchDebugLog({ attempts: atts }),
        });
        const check = verifyOwnershipToken(token, this.data, getSTContext());
        if (!check.ok) {
          patchDebugLog({
            status: '已作废',
            error: '',
            transport: stats.transport || '',
            durationMs: stats.durationMs || 0,
            response: stats.rawResponse || '',
            attempts: stats.attempts || [],
            notes: [check.reason],
          });
          this.floatingBook?.setStatus('idle');
          if (reason === 'manual') showToast(check.reason, false, 3000);
          return;
        }
        const prevBeforeSub = this.data;
        if (stats.added > 0 || stats.updated > 0 || stats.autoClothChars > 0 || stats.autoPrivChars > 0) {
          pushChatSnapshot(this.data, `副API同步前(第${chatLen}层)`, subCtx);
          data._snapshots = this.data._snapshots;
          if (this.data._archivePool) data._archivePool = this.data._archivePool;
        }
        data._revision = this.data._revision || 0;
        data._generation = this.data._generation || 0;
        this.lastSyncDiff = computeSyncDiff(prevBeforeSub, data);
        this.data = data;
        await syncGrimoireToHostVars(this.data, this.settings);
        const ovRes = await projectGrimoireToNativeMvu(this.data, this.settings).catch(() => overrideHostBondVariables(this.data, this.settings));
        saveChatData(this.data);
        syncMVUPromptInjection(this.settings, this.data);
        this._scheduleChatTagHide(60, true);
        const gNote = stats.guardIntercepts ? ` · 拦截好感 ${stats.guardIntercepts} 次` : '';
        const ovNote = ovRes?.count ? ` · 覆写变量 ${ovRes.count} 项` : '';
        const acNote = (stats.autoClothChars ? ` · 补全服饰 ${stats.autoClothChars} 人` : '') + (stats.autoPrivChars ? ` · 补全私密 ${stats.autoPrivChars} 人` : '');
        const notes = [
          `上下文：正文 ${stats.messages} 条 · 思维链 ${stats.cotCount} 条 · 世界书 ${stats.worldInfo} 条`,
          `物品/道具/技能写入：${stats.allowSubInv ? '已开启（经严苛过滤）' : '已关闭（仅服饰与档案）'} ｜ 增量瘦身：${stats.deltaSync ? `已开启${stats.foldedInactiveCount ? `（折叠封存 ${stats.foldedInactiveCount} 人）` : ''}` : '全量'}`,
        ];
        if (stats.salvagedFromTruncation) notes.unshift('输出在末尾触及接口长度上限，已通过第 10 级结构闭合抢救落盘（可调大副 API Max Tokens 或再点一次同步增量补齐）');
        else if (stats.recovered) notes.unshift(`前序尝试未通过校验，原样重试后成功（共 ${stats.attempts?.length || 1} 次，本轮已正常落盘，非失败）`);
        if (ovRes?.count) notes.push(`反向覆写宿主变量 ${ovRes.count} 项`);
        if (stats.autoClothChars) notes.push(`自动补全穿戴服饰 ${stats.autoClothChars} 人`);
        // 重试恢复成功清空 error，杜绝假红灯
        patchDebugLog({
          status: stats.recovered ? '成功（重试恢复）' : '成功',
          error: '',
          transport: stats.transport || '',
          durationMs: stats.durationMs || 0,
          added: stats.added,
          updated: stats.updated,
          guardDetails: stats.guardDetails || [],
          notes,
          response: stats.rawResponse || '',
          attempts: stats.attempts || [],
          summary: `新增 ${stats.added} / 更新 ${stats.updated}${acNote}${gNote}${ovNote}`,
        });
        this._refreshAfterSyncIfOpen();
        showToast(`同步完成：新增 ${stats.added} / 更新 ${stats.updated}${acNote}${gNote}${ovNote}`);
      } catch (err) {
        if (err?.isUserCancel) {
          patchDebugLog({ status: '已取消', error: '', notes: ['用户手动中断了本次同步（不是失败）'] });
          this.floatingBook?.setStatus('idle');
          if (reason === 'manual') showToast('已取消同步');
        } else {
          console.error('[ChronicleGrimoire] 同步失败:', err);
          const msg = err instanceof Error ? err.message : String(err);
          patchDebugLog({
            status: '失败',
            error: err instanceof Error ? (err.stack || err.message) : msg,
            transport: err?.transport || '',
            durationMs: err?.durationMs || 0,
            attempts: err?.attempts || [],
          });
          this.floatingBook?.setStatus('error');
          if (reason === 'manual') showToast(msg || '副 API 检索失败（详见「日志诊断」页）', true, 4200);
        }
      } finally {
        this.isSyncing = false;
        this.syncProgressText = '';
        this._updateHeaderMeta();
        this._drainPendingAutoSync();
      }
    }
  }

  _shouldProtectEditingView() {
    if (!this.isOpen || !this.overlay) return false;
    if (this.activeTab === 'settings' || this.activeTab === 'emotion') return true;
    const ae = getHostDoc()?.activeElement;
    if (ae && this.overlay.contains(ae) && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable)) {
      return true;
    }
    return false;
  }

  _refreshAfterSyncIfOpen() {
    if (!this.isOpen) {
      this.floatingBook?.setStatus('updated');
      return;
    }
    if (this._shouldProtectEditingView()) {
      this._renderTabs({ smooth: false });
      this._updateHeaderMeta();
      return;
    }
    this.render({ preserveScroll: true });
  }

  _isFoldOpen(foldId, defaultOpen = false) {
    if (Object.prototype.hasOwnProperty.call(this.foldStates, foldId)) {
      return !!this.foldStates[foldId];
    }
    return !!defaultOpen;
  }

  _foldAttr(foldId, defaultOpen = false) {
    return `data-fold-id="${foldId}"${this._isFoldOpen(foldId, defaultOpen) ? ' open' : ''}`;
  }

  _captureFoldAndScrollState(saveTabScroll = true) {
    if (!this.overlay) return;
    this.overlay.querySelectorAll('details[data-fold-id]').forEach((el) => {
      const fid = el.dataset.foldId;
      if (fid) this.foldStates[fid] = !!el.open;
    });
    if (saveTabScroll && this.activeTab) {
      const sc = this.overlay.querySelector('.cg-card-scroll, .cg-scroll-pane, .cg-starmap-pane');
      if (sc) this.tabScrollMemory[this.activeTab] = sc.scrollTop;
    }
  }

  _bindFoldMemory(container) {
    if (!container) return;
    container.querySelectorAll('details[data-fold-id]').forEach((el) => {
      const fid = el.dataset.foldId;
      if (!fid) return;
      this.foldStates[fid] = !!el.open;
      el.addEventListener('toggle', () => {
        this.foldStates[fid] = !!el.open;
        const sc = this.overlay?.querySelector('.cg-scroll-pane, .cg-card-scroll, .cg-starmap-pane');
        if (sc) {
          void sc.offsetHeight;
          getHostWin().requestAnimationFrame?.(() => { if (sc.isConnected) void sc.scrollHeight; });
        }
      });
    });
  }

  render(opts = {}) {
    if (!this.overlay) return;
    this._captureFoldAndScrollState(false);

    const content = this.overlay.querySelector('#cg-content');
    const scroller = this.overlay.querySelector('.cg-card-scroll, .cg-scroll-pane, .cg-starmap-pane');
    const liveTop = scroller ? scroller.scrollTop : 0;
    const rememberedTop = Number(this.tabScrollMemory[this.activeTab]) || 0;
    const wantRestoreTab = !!opts.restoreTabScroll && (this.activeTab === 'settings' || this.activeTab === 'emotion' || this.activeTab === 'logs' || this.activeTab === 'roster');
    const prevTop = opts.preserveScroll ? (scroller ? liveTop : rememberedTop) : (wantRestoreTab ? rememberedTop : 0);
    const prevStripLeft = this.overlay.querySelector('.cg-char-strip')?.scrollLeft ?? null;
    const prevCatLeft = this.overlay.querySelector('.cg-cat-pills')?.scrollLeft ?? null;

    let focusSnap = null;
    if (opts.preserveScroll && content) {
      const ae = getHostDoc()?.activeElement;
      if (ae && content.contains(ae) && ae.id && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT')) {
        let selStart = null, selEnd = null;
        try { selStart = ae.selectionStart; selEnd = ae.selectionEnd; } catch (_) {}
        focusSnap = { id: ae.id, selStart, selEnd };
      }
    }

    ensureUserFirstAndNormalized(this.data);
    const smoothTab = !!this._smoothCenterNextTab;
    this._smoothCenterNextTab = false;
    this._renderTabs({ smooth: smoothTab });
    this._updateHeaderMeta();

    this._destroyStarMap();

    switch (this.activeTab) {
      case 'archive':   this._renderArchiveTab(content); break;
      case 'roster':    this._renderRosterTab(content); break;
      case 'inventory': this._renderInventoryTab(content); break;
      case 'starmap':   this._renderStarMapTab(content); break;
      case 'diary':     this._renderDiaryTab(content); break;
      case 'emotion':   this._renderEmotionTab(content); break;
      case 'logs':      this._renderLogsTab(content); break;
      case 'settings':  this._renderSettingsTab(content); break;
      default:          this._renderArchiveTab(content);
    }

    this._bindFoldMemory(content);
    syncAllRangeFills(content);
    hydrateMediaElements(content);

    const nextStrip = content.querySelector('.cg-char-strip');
    if (nextStrip) {
      centerActiveInScrollBar(nextStrip, '.cg-char-pill.is-active', {
        prevScrollLeft: opts.preserveScroll ? prevStripLeft : null,
        smooth: false,
      });
    }
    const nextCatBar = content.querySelector('.cg-cat-pills');
    if (nextCatBar) {
      centerActiveInScrollBar(nextCatBar, '.cg-cat-pill.is-active', {
        prevScrollLeft: opts.preserveScroll ? prevCatLeft : null,
        smooth: false,
      });
    }

    const nextScroller = this.overlay.querySelector('.cg-card-scroll, .cg-scroll-pane, .cg-starmap-pane');
    if (nextScroller) {
      const tabAtBind = this.activeTab;
      nextScroller.addEventListener('scroll', () => {
        if (this.activeTab === tabAtBind) this.tabScrollMemory[tabAtBind] = nextScroller.scrollTop;
      }, { passive: true });
      if ((opts.preserveScroll || wantRestoreTab) && prevTop > 0) {
        nextScroller.scrollTop = prevTop;
        getHostWin().requestAnimationFrame?.(() => {
          if (nextScroller.isConnected) nextScroller.scrollTop = prevTop;
        });
      }
    }

    if (focusSnap?.id && content) {
      const safeEsc = (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') ? CSS.escape(focusSnap.id) : focusSnap.id;
      const nextFocusEl = content.querySelector(`#${safeEsc}`);
      if (nextFocusEl) {
        try { nextFocusEl.focus({ preventScroll: true }); } catch (_) { try { nextFocusEl.focus(); } catch (__) {} }
        if (typeof focusSnap.selStart === 'number' && typeof focusSnap.selEnd === 'number') {
          try { nextFocusEl.setSelectionRange(focusSnap.selStart, focusSnap.selEnd); } catch (_) {}
        }
      }
    }
  }

  _renderTabs({ smooth = false } = {}) {
    const bar = this.overlay?.querySelector('#cg-tabs-bar');
    if (!bar) return;
    const prevLeft = bar.scrollLeft;
    bar.innerHTML = TABS.map(t => `
      <button class="cg-tab-btn${t.id === this.activeTab ? ' is-active' : ''}" data-tab="${t.id}">
        <span>${t.icon}</span><span>${t.label}</span>${t.id === 'emotion' && this.settings.emotion?.enabled ? '<span class="cg-tab-dot" title="外挂情感世界书已开启"></span>' : ''}${t.id === 'logs' && getLatestDebugLog(getCurrentChatIdSafe())?.error ? '<span class="cg-tab-dot is-err" title="最近一次同步有报错，点击查看"></span>' : ''}
      </button>
    `).join('');
    bar.querySelectorAll('.cg-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setTab(btn.dataset.tab));
    });
    centerActiveInScrollBar(bar, '.cg-tab-btn.is-active', { prevScrollLeft: prevLeft, smooth });
  }

  // =========================================================================
  // TAB 1: 角色档案（高色差堆叠纸卡 · 未点浮动/点击停止 · 抽出屏幕切页 · 精简/详细）
  // =========================================================================
  _getPresenceContext() {
    const ctx = getSTContext();
    const lookback = Math.max(2, Number(this.settings?.inject?.activeLookback) || 6);
    const recentCorpus = getRecentChatCorpus(ctx, lookback);
    const cardName = String(ctx?.name2 || '').trim();
    return { recentCorpus, cardName };
  }

  _getArchiveChars() {
    const all = Array.isArray(this.data?.characters) ? this.data.characters : [];
    const pCtx = this._getPresenceContext();
    const mode = this.archiveFilter || 'active_all';
    const q = this.archiveSearch || '';
    return all.filter((c) => {
      if (!matchesCharSearch(c, q)) return false;
      const st = classifyCharacterPresence(c, pCtx);
      if (mode === 'active') return st === 'active';
      if (mode === 'away') return st === 'away';
      if (mode === 'archived') return st === 'archived';
      if (mode === 'dead') return st === 'dead';
      if (mode === 'all') return true;
      return st !== 'archived' && st !== 'dead'; // 'active_all' 默认隐藏归档与已故角色
    });
  }

  _getRosterCounts() {
    const all = Array.isArray(this.data?.characters) ? this.data.characters : [];
    const pCtx = this._getPresenceContext();
    let active = 0, away = 0, archived = 0, dead = 0;
    for (const c of all) {
      const st = classifyCharacterPresence(c, pCtx);
      if (st === 'dead') dead++;
      else if (st === 'archived') archived++;
      else if (st === 'active') active++;
      else away++;
    }
    return { total: all.length, nonArchived: active + away, active, away, archived, dead };
  }

  _isStandbyState() {
    return !isPreviewMode() && (this.data?._standby === true || !isInActiveChat(getSTContext()));
  }

  _renderStandbyPane(container, tabLabel = '记录册') {
    container.innerHTML = `
      <div class="cg-standby-pane">
        <div class="cg-standby-card">
          <div class="cg-standby-icon">✦</div>
          <div class="cg-standby-title">星辉典籍 · 待机中</div>
          <div class="cg-standby-desc">
            当前尚未进入任何角色卡或群聊，为避免提前混入或错拆人设预设，<b>${esc(tabLabel)}</b>暂不进行记录。<br/>
            打开任意角色卡后，典籍会自动初始化并按「性格 / 外貌身材 / 着装 / 背景」分类整理。
          </div>
          <div class="cg-standby-hint">您仍可前往「设置中心」或「情感规则」预先调整配置。</div>
        </div>
      </div>
    `;
  }

  _renderArchiveTab(container) {
    if (this._isStandbyState()) { this._renderStandbyPane(container, '角色档案'); return; }
    const counts = this._getRosterCounts();
    const chars = this._getArchiveChars();
    if (this.archiveIndex >= chars.length) this.archiveIndex = 0;
    const isIdle = this.deckIdleFloat.archive;
    const diffCount = this.lastSyncDiff?.totalChanges || 0;
    const showFilterBar = counts.total >= 2 || counts.archived > 0 || !!this.archiveSearch || diffCount > 0;

    container.innerHTML = `
      ${showFilterBar ? `
        <div class="cg-roster-bar">
          <div class="cg-roster-filters">
            <button type="button" class="cg-filter-chip${this.archiveFilter === 'active_all' ? ' is-active' : ''}" data-af="active_all">常规 (${counts.nonArchived})</button>
            <button type="button" class="cg-filter-chip${this.archiveFilter === 'active' ? ' is-active' : ''}" data-af="active">在场 (${counts.active})</button>
            <button type="button" class="cg-filter-chip${this.archiveFilter === 'away' ? ' is-active' : ''}" data-af="away">暂离 (${counts.away})</button>
            ${counts.archived > 0 ? `<button type="button" class="cg-filter-chip${this.archiveFilter === 'archived' ? ' is-active' : ''}" data-af="archived">归档 (${counts.archived})</button>` : ''}
            ${counts.dead > 0 ? `<button type="button" class="cg-filter-chip is-dead-chip${this.archiveFilter === 'dead' ? ' is-active' : ''}" data-af="dead">⚰ 已故 (${counts.dead})</button>` : ''}
            ${(counts.archived > 0 || counts.dead > 0) ? `<button type="button" class="cg-filter-chip${this.archiveFilter === 'all' ? ' is-active' : ''}" data-af="all">全部 (${counts.total})</button>` : ''}
          </div>
          <div class="cg-roster-right">
            ${diffCount > 0 ? `<button type="button" class="cg-diff-clear-btn" id="cg-clear-diff" title="清除本轮同步的「新/变」变动徽标">✦ 本轮 ${diffCount} 人变动 · 标为已阅</button>` : ''}
            <input type="search" class="cg-roster-search" id="cg-archive-search" value="${esc(this.archiveSearch)}" placeholder="搜姓名 / 别名 / 身份…"/>
          </div>
        </div>
      ` : ''}
      <div class="cg-char-strip" id="cg-archive-strip">
        ${chars.map((c, i) => this._renderCharPill(c, i === this.archiveIndex, i)).join('')}
        <div class="cg-strip-right">
          <button class="cg-btn cg-btn-sm" id="cg-add-char">＋ 新建角色</button>
        </div>
      </div>
      ${chars.length ? `
        <div class="cg-deck-wrapper">
          <button class="cg-deck-nav cg-deck-prev" id="cg-deck-prev" ${chars.length <= 1 ? 'disabled' : ''} title="上一张 (←)">‹</button>
          <div class="cg-deck-stage${isIdle ? ' is-idle-float' : ''}" id="cg-deck-stage">
            ${chars.length >= 4 ? '<div class="cg-stack-ghost cg-stack-ghost-3"></div>' : ''}
            ${chars.length >= 3 ? '<div class="cg-stack-ghost cg-stack-ghost-2"></div>' : ''}
            ${chars.length >= 2 ? '<div class="cg-stack-ghost cg-stack-ghost-1"></div>' : ''}
            <article class="cg-deck-card" id="cg-active-card"></article>
          </div>
          <button class="cg-deck-nav cg-deck-next" id="cg-deck-next" ${chars.length <= 1 ? 'disabled' : ''} title="下一张 (→)">›</button>
          <div class="cg-deck-footer">
            <span id="cg-deck-counter">第 ${this.archiveIndex + 1} / ${chars.length} 张</span>
            <span>·</span>
            <span>${this.archiveFilter === 'archived' ? '已归档角色不占主卡组与注入名额' : '首张固定为主角 {{user}} · 左右滑动抽出切页'}</span>
          </div>
        </div>
      ` : `
        <div class="cg-empty-state" style="padding:46px 16px;">
          当前筛选条件下没有匹配的角色。<br/>
          <button type="button" class="cg-btn cg-btn-sm" id="cg-reset-archive-filter" style="margin-top:10px;">↺ 显示全部常规角色</button>
        </div>
      `}
    `;

    container.querySelectorAll('[data-af]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.archiveFilter = btn.dataset.af;
        this.archiveIndex = 0;
        this.archiveFlipped = false;
        this._renderArchiveTab(container);
      });
    });
    const searchEl = container.querySelector('#cg-archive-search');
    if (searchEl) {
      searchEl.addEventListener('input', (e) => {
        const pos = e.target.selectionStart ?? e.target.value.length;
        this.archiveSearch = e.target.value;
        this.archiveIndex = 0;
        this.archiveFlipped = false;
        this._renderArchiveTab(container);
        const reInp = container.querySelector('#cg-archive-search');
        if (reInp) { reInp.focus(); try { reInp.setSelectionRange(pos, pos); } catch (_) {} }
      });
    }
    container.querySelector('#cg-clear-diff')?.addEventListener('click', () => {
      this.lastSyncDiff = null;
      this.render({ preserveScroll: true });
      showToast('已清除本轮变动徽标', false, 1500);
    });
    container.querySelector('#cg-reset-archive-filter')?.addEventListener('click', () => {
      this.archiveFilter = 'active_all';
      this.archiveSearch = '';
      this.archiveIndex = 0;
      this._renderArchiveTab(container);
    });
    container.querySelector('#cg-add-char')?.addEventListener('click', () => this._openCharacterEditor(null));

    const stage = container.querySelector('#cg-deck-stage');
    if (stage && chars[this.archiveIndex]) {
      this._fillArchiveCard(stage.querySelector('#cg-active-card'), chars[this.archiveIndex], this.archiveIndex);
      stage.addEventListener('pointerdown', () => this._stopDeckFloat('archive'));
      container.querySelectorAll('#cg-archive-strip .cg-char-pill').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.idx);
          if (idx !== this.archiveIndex) {
            this.jumpDeck('archive', idx, idx > this.archiveIndex ? 1 : -1);
          } else {
            centerActiveInScrollBar(container.querySelector('#cg-archive-strip'), '.cg-char-pill.is-active', { smooth: true });
          }
        });
      });
      container.querySelector('#cg-deck-prev')?.addEventListener('click', () => this.stepDeck('archive', -1));
      container.querySelector('#cg-deck-next')?.addEventListener('click', () => this.stepDeck('archive', 1));
      this._bindDeckSwipe(stage, 'archive');
    }
    hydrateMediaElements(container);
  }

  _fillArchiveCard(cardEl, c, index) {
    const total = this._getArchiveChars().length || this.data.characters.length;
    const g = normalizeGender(c.gender);
    const isCompactSetting = this.settings.archiveDetail === 'compact';
    const isTempExpanded = this.expandedCompactIds.has(c.id);
    const isCompact = isCompactSetting && !isTempExpanded;
    const monogram = (c.name || '?').trim().slice(0, 1);
    const valOrEmpty = (v) => v && String(v).trim() ? esc(v) : '<span class="cg-empty-text">暂无记录</span>';
    const subtitle = c.title ? esc(c.title) : (c.isUser ? '主角 · {{user}}' : '登场角色');

    cardEl.classList.add('is-flippable');
    cardEl.classList.toggle('is-flipped', !!this.archiveFlipped);
    cardEl.classList.toggle('is-char-dead', isCharacterDead(c));

    // ---------- 1. 正面：心理状态 / 力量体系或财富 / 面容、身世与关系 / 命运的邂逅 ----------
    const bondsChips = c.bonds?.length ? `
      <div class="cg-rel-chips-wrap" style="margin-top:${c.relationsSummary ? '7px' : '2px'};">
        ${c.bonds.map(b => `
          <span class="cg-rel-tag cg-rel-${esc(b.category || 'neutral')}" style="cursor:pointer" data-jump-star="${esc(c.id)}">
            ${esc(b.targetName)} · ${esc(b.relation)}（好感${b.affinity}/恶感${b.hostility}）
          </span>
        `).join('')}
      </div>
    ` : '';

    const ps = c.powerSystem || { mode: 'supernatural', systemName: '', currentLevel: '', summary: '', milestones: [] };
    const isWealth = ps.mode === 'wealth';
    const psTitle = isWealth
      ? `◈ 财富与资产${ps.systemName ? `（${esc(ps.systemName)}）` : ''}`
      : `◈ 力量体系${ps.systemName ? `（${esc(ps.systemName)}）` : ''}`;
    const psLevelLabel = isWealth ? '当前资产 / 阶层' : '当前境界 / 层级';
    const hasPsContent = !!(ps.systemName || ps.currentLevel || ps.summary || ps.milestones?.length);

    const powerHtml = (!isCompact || hasPsContent) ? `
      <div class="cg-section-title">${psTitle}</div>
      <div class="cg-info-block">
        <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px;margin-bottom:4px;">
          <span class="cg-info-block-head" style="margin:0;">${psLevelLabel}</span>
          ${ps.currentLevel ? `<span class="cg-power-level-pill">${esc(ps.currentLevel)}</span>` : '<span class="cg-empty-text" style="font-size:0.85em;">暂无记录</span>'}
        </div>
        ${ps.summary ? `<div style="margin-top:2px;">${esc(ps.summary)}</div>` : (!isCompact && !ps.milestones?.length ? '<div class="cg-empty-text">暂无体系说明</div>' : '')}
        ${ps.milestones?.length ? `
          <div class="cg-milestone-list">
            ${ps.milestones.map(m => `
              <div class="cg-milestone-item">
                ${m.time ? `<span class="cg-milestone-time">[${esc(m.time)}]</span>` : ''}
                <strong class="cg-milestone-stage">${esc(m.stage || '关键节点')}</strong>
                ${m.note ? ` — <span class="cg-milestone-note">${esc(m.note)}</span>` : ''}
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    ` : '';

    const encounters = c.fatefulEncounters || [];
    const encounterHtml = (!isCompact || encounters.length) ? `
      <div class="cg-section-title">✧ 命运的邂逅</div>
      ${encounters.length ? `
        <div class="cg-encounter-list">
          ${encounters.map(fe => `
            <div class="cg-encounter-card">
              <div class="cg-info-block-head">与「${esc(fe.targetName || '未知')}」初遇</div>
              <div>${valOrEmpty(fe.scene)}</div>
              ${fe.roast ? `<div class="cg-encounter-roast">吐槽：「${esc(fe.roast)}」</div>` : ''}
            </div>
          `).join('')}
        </div>
      ` : '<div class="cg-info-block"><span class="cg-empty-text">暂无初遇记录</span></div>'}
    ` : '';

    const appearanceText = c.appearance || [c.body?.face, c.body?.physique].filter(Boolean).join('；');

    const frontMainHtml = `
      <div class="cg-thought-box">
        <div class="cg-thought-label">✦ 此刻心里话</div>
        <div>「${valOrEmpty(c.innerThoughts)}」</div>
      </div>

      <div class="cg-mental-box">
        <strong>心理状态</strong>${valOrEmpty(c.mentalState)}
      </div>

      ${powerHtml}

      <div class="cg-section-title">◈ 面容、身世与关系</div>
      <div class="cg-info-stack">
        <div class="cg-info-block">
          <div class="cg-info-block-head">面容与穿着体格（整体外形）</div>
          <div>${valOrEmpty(appearanceText)}</div>
        </div>
        ${(!isCompact || c.outfit) ? `
          <div class="cg-info-block">
            <div class="cg-info-block-head">当前着装</div>
            <div>${valOrEmpty(c.outfit)}</div>
            ${c.outfitComment ? `<div class="cg-encounter-roast">评价：「${esc(c.outfitComment)}」</div>` : ''}
          </div>
        ` : ''}
        ${!isCompact ? `
          <div class="cg-info-block">
            <div class="cg-info-block-head">背景故事</div>
            <div style="white-space:pre-wrap;">${valOrEmpty(c.background)}</div>
          </div>
        ` : (c.background ? `
          <div class="cg-info-block">
            <div class="cg-info-block-head">背景故事</div>
            <div style="white-space:pre-wrap;">${esc(c.background.length > 88 ? c.background.slice(0, 88) + '…' : c.background)}</div>
          </div>
        ` : '')}
        <div class="cg-info-block">
          <div class="cg-info-block-head">人物关系</div>
          <div>${valOrEmpty(c.relationsSummary)}</div>
          ${bondsChips}
        </div>
      </div>

      ${encounterHtml}

      ${isCompactSetting ? `
        <div style="display:flex;justify-content:center;margin-top:12px;">
          <button type="button" class="cg-card-btn" data-action="toggle-compact-card">
            ${isTempExpanded ? '收起为精简视图 ▴' : '展开完整档案 ▾'}
          </button>
        </div>
      ` : ''}
    `;

    // ---------- 2. 背面：粉色私密档案 + 婚恋复数对象四角局部渐变绿 ----------
    const priv = c.privateProfile || { partners: [], preferences: '', weaknesses: '', scent: '', body: {} };
    const partners = (priv.partners || []).filter(p => p && p.name && !/^(无|无对象|暂无)$/.test(p.name));
    let pIdx = Number(this.privatePartnerMap[c.id] || 0);
    if (pIdx >= partners.length) pIdx = 0;
    this.privatePartnerMap[c.id] = pIdx;
    const curPartner = partners[pIdx] || null;

    const relBadgeCls = (rt) => ['夫妻', '情侣', '炮友', '强迫'].includes(rt) ? `cg-priv-rel-${rt}` : 'cg-priv-rel-other';
    const isUserPriv = !!(c.isUser || c.id === 'user');
    const showImmoral = shouldShowImmoralMark(c, this.settings);
    const curCountClean = curPartner ? normalizeExactCount(curPartner.count) : '';
    const curCountExact = curPartner ? isExactCountStr(curCountClean) : true;

    const partnerAreaHtml = !curPartner ? `
      <div class="cg-priv-partner-bar">
        <div>
          <span style="font-size:0.78em;color:var(--cg-priv-muted);margin-right:6px;">私密对象</span>
          <strong style="color:var(--cg-priv-title);">无对象</strong>
          <span style="font-size:0.72em;color:var(--cg-priv-muted);margin-left:6px;">（仅记录实际发生过关系的对象）</span>
        </div>
        <button type="button" class="cg-btn cg-btn-sm" data-action="edit-char-priv" style="border-color:var(--cg-priv-border-strong);color:var(--cg-priv-title);">＋ 登记对象</button>
      </div>
    ` : `
      <div class="cg-priv-partner-bar">
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
          <span style="font-size:0.78em;color:var(--cg-priv-muted);">私密对象</span>
          ${partners.length > 1 ? `
            <select class="cg-priv-partner-select" data-action="switch-partner" title="选择查看不同私密对象">
              ${partners.map((p, i) => `
                <option value="${i}" ${i === pIdx ? 'selected' : ''}>${esc(p.name)}（${esc(p.relationType || '其他')}）</option>
              `).join('')}
            </select>
          ` : `<strong style="font-size:1.02em;color:var(--cg-priv-title);">${esc(curPartner.name)}</strong>`}
          <span class="cg-priv-rel-badge ${relBadgeCls(curPartner.relationType)}">${esc(curPartner.relationType || '其他')}</span>
          ${isSpousePlaceholderName(curPartner.name) ? '<span class="cg-badge" style="color:var(--cg-priv-muted);border-color:var(--cg-priv-border-strong);background:var(--cg-priv-sub);font-size:0.7em;" title="角色已婚但丈夫/配偶尚未在正文登场具名；出场后将自动替换为真实姓名">待具名 · 出场自动替换</span>' : ''}
          ${partners.length > 1 ? `<span style="font-size:0.72em;color:var(--cg-priv-muted);">共 ${partners.length} 位对象</span>` : ''}
        </div>
        <div style="display:flex;align-items:center;flex-wrap:wrap;gap:6px;">
          <span class="cg-badge" style="color:var(--cg-priv-title);border-color:var(--cg-priv-border-strong);background:var(--cg-priv-sub);">行房次数：${esc(curCountClean || '未填')}</span>
          ${!curCountExact ? '<button type="button" class="cg-count-vague-btn" data-action="edit-char-priv" title="点击填写明确整数次数">请填精确次数</button>' : ''}
        </div>
      </div>

      <div class="cg-priv-grid">
        <div class="cg-priv-box">
          <div class="cg-priv-box-label">生理状态</div>
          <div>${valOrEmpty(curPartner.physiology)}</div>
        </div>
        <div class="cg-priv-box">
          <div class="cg-priv-box-label">心理状态</div>
          <div>${valOrEmpty(curPartner.psychology)}</div>
        </div>
        <div class="cg-priv-box is-wide">
          <div class="cg-priv-box-label">第一次 · ${curPartner.firstTime ? esc(curPartner.firstTime) : '时间未记'}</div>
          <div>${valOrEmpty(curPartner.firstDesc)}</div>
        </div>
        <div class="cg-priv-box is-wide">
          <div class="cg-priv-box-label">最近一次 · ${curPartner.lastTime ? esc(curPartner.lastTime) : '时间未记'}</div>
          <div>${valOrEmpty(curPartner.lastDesc)}</div>
        </div>
        <div class="cg-priv-box is-wide cg-priv-roast">
          <div class="cg-priv-box-label" style="font-style:normal;">对「${esc(curPartner.name)}」房事能力的吐槽</div>
          <div>「${valOrEmpty(curPartner.abilityRoast)}」</div>
        </div>
      </div>
    `;

    let privBodyFields;
    if (g === '男') {
      privBodyFields = [
        { key: 'nakedFull', label: '私密全身（裸体描述）', wide: true },
        { key: 'penis',     label: '阳具' },
        { key: 'scrotum',   label: '阴囊' },
      ];
    } else if (g === '女') {
      privBodyFields = [
        { key: 'nakedFull', label: '私密全身（裸体描述）', wide: true },
        { key: 'breasts',   label: '胸部' },
        { key: 'nipples',   label: '乳头' },
        { key: 'hips',      label: '臀部' },
        { key: 'vagina',    label: '蜜穴' },
        { key: 'anus',      label: '后庭' },
        { key: 'feet',      label: '足' },
      ];
    } else if (g === '扶她' || g === '其他') {
      privBodyFields = [
        { key: 'nakedFull', label: '私密全身（裸体描述）', wide: true },
        { key: 'breasts',   label: '胸部' },
        { key: 'nipples',   label: '乳头' },
        { key: 'hips',      label: '臀部' },
        { key: 'vagina',    label: '蜜穴' },
        { key: 'anus',      label: '后庭' },
        { key: 'feet',      label: '足' },
        { key: 'penis',     label: '阳具' },
        { key: 'scrotum',   label: '阴囊' },
      ];
    } else {
      privBodyFields = [
        { key: 'nakedFull', label: '私密全身（裸体描述 · 请先设置性别以显示对应部位）', wide: true },
      ];
    }

    cardEl.innerHTML = `
      <div class="cg-flip-inner">
        <!-- 正面：角色档案 -->
        <section class="cg-card-face cg-card-front">
          <div class="cg-card-scroll">
            <div class="cg-hero-row">
              <div class="cg-avatar-frame" data-action="upload-avatar" title="点击更换头像">
                ${c.avatar ? buildMediaImgAttrs(c.avatar, c.name, { fallbackNextSibling: true }) : ''}
                <span class="cg-avatar-monogram" style="${c.avatar && !isMediaRef(c.avatar) ? 'display:none' : ''}">${esc(monogram)}</span>
                ${c.isUser ? '<span class="cg-user-ribbon">USER</span>' : ''}
                <div class="cg-avatar-overlay">点击更换<br/>角色头像</div>
              </div>

              <div class="cg-hero-info">
                <div class="cg-hero-top">
                  <div>
                    <h2 class="cg-char-name${isCharacterDead(c) ? ' is-dead-name' : ''}">${esc(c.name)}${isCharacterDead(c) ? '<span class="cg-badge-dead">⚰ 已故</span>' : ''}${isCharacterArchived(c) ? '<span class="cg-badge-archived">已归档</span>' : ''}</h2>
                    <div class="cg-char-title">${subtitle}</div>
                    ${c.aliases ? `<div class="cg-char-alias-line">别名：${esc(c.aliases)}</div>` : ''}
                    ${isCharacterDead(c) && (c.deathCause || c.deathTime) ? `<div class="cg-char-dead-line">⚰ ${esc([c.deathTime, c.deathCause].filter(Boolean).join(' · '))}</div>` : ''}
                    ${!isCharacterDead(c) && !c.isUser && (c.offscreen?.activity || c.offscreen?.location) ? `<div class="cg-char-os-line" title="未登场后台动态">🎭 ${c.offscreen.location ? `[${esc(c.offscreen.location)}] ` : ''}${esc(c.offscreen.activity || c.offscreen.goal)}</div>` : ''}
                  </div>
                  <div class="cg-card-toolbar">
                    <span class="cg-card-index-badge">NO.${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
                    <button class="cg-card-btn" data-action="edit-char">✎ 编辑</button>
                    ${!c.isUser ? `<button class="cg-card-btn" data-action="toggle-archive" title="${isCharacterArchived(c) ? '恢复到常规卡组并参与注入' : '归档退场/已故角色（保留回忆，不占主卡组与注入 Token）'}">${isCharacterArchived(c) ? '↩ 还原' : '📦 归档'}</button>` : ''}
                    ${!c.isUser ? '<button class="cg-card-btn cg-card-btn-danger" data-action="del-char" title="删除此角色">🗑</button>' : ''}
                  </div>
                </div>

                <div class="cg-meta-grid">
                  <div class="cg-meta-chip">
                    <div class="cg-meta-label">性别</div>
                    <div class="cg-meta-val">${g ? esc(g) : '<span class="cg-empty-text">未设</span>'}</div>
                  </div>
                  <div class="cg-meta-chip">
                    <div class="cg-meta-label">年龄</div>
                    <div class="cg-meta-val">${valOrEmpty(c.age)}</div>
                  </div>
                  <div class="cg-meta-chip">
                    <div class="cg-meta-label">身高</div>
                    <div class="cg-meta-val">${valOrEmpty(c.height)}</div>
                  </div>
                  <div class="cg-meta-chip">
                    <div class="cg-meta-label">种族</div>
                    <div class="cg-meta-val">${valOrEmpty(c.race)}</div>
                  </div>
                </div>

                <div class="cg-personality-line">
                  <strong>性格</strong>${valOrEmpty(c.personality)}
                </div>
              </div>
            </div>

            ${frontMainHtml}
          </div>

          <button type="button" class="cg-flip-fab is-to-private" data-action="flip-card" title="翻转查看私密档案">
            <span>↻</span><span>私密档案</span>
          </button>
        </section>

        <!-- 背面：粉色私密档案（主角带暖金标识且永不标背德；非主角复数对象可显示紫色艺术字「背德」） -->
        <section class="cg-card-face cg-card-back cg-private-face${isUserPriv ? ' is-user-private' : ''}">
          <div class="cg-card-scroll">
            <div class="cg-priv-head">
              <div>
                <h2 class="cg-priv-title" style="flex-wrap:wrap;">
                  <span>♥ ${esc(c.name)} · 私密档案</span>
                  ${isUserPriv ? '<span class="cg-priv-user-badge" title="主角专属档案（对象再多也不标记背德）">✦ 主角档案</span>' : ''}
                </h2>
                <div class="cg-priv-sub">${esc(g || '未设性别')} · ${isUserPriv ? '主角专属记录 · 复数对象不标「背德」' : '仅记录实际发生过关系的亲密经历 · 次数精确记录'}</div>
              </div>
              <div class="cg-priv-head-right">
                ${showImmoral ? '<span class="cg-immoral-seal" title="存在复数私密对象（可在设置中心开关）"><span class="cg-immoral-star">✦</span><span class="cg-immoral-arttext">背德</span><span class="cg-immoral-star">✦</span></span>' : ''}
                ${(() => {
                  const pChk = inspectCharMissingPrivate(c);
                  const lbl = pChk.isComplete ? '↻ 扩写私密' : `✦ AI补全私密(${pChk.missingKeys.length})`;
                  return `<button class="cg-btn cg-btn-sm" data-action="ai-autofill-priv" title="调用已配置的 API 按角色设定扩写/补全隐秘特质与私密身体（NSFW，不改动私密对象）" style="border-color:var(--cg-priv-border-strong);color:var(--cg-priv-title);background:var(--cg-priv-sub);">${lbl}</button>`;
                })()}
                <button class="cg-btn cg-btn-sm" data-action="edit-char-priv" style="border-color:var(--cg-priv-border-strong);color:var(--cg-priv-title);background:var(--cg-priv-sub);">✎ 编辑私密</button>
              </div>
            </div>

            <div class="cg-priv-sec-title">♥ 私密对象与行房记录</div>
            ${partnerAreaHtml}

            <div class="cg-priv-sec-title">✧ 隐秘特质</div>
            <div class="cg-priv-grid">
              <div class="cg-priv-box">
                <div class="cg-priv-box-label">隐秘偏好</div>
                <div>${valOrEmpty(priv.preferences)}</div>
              </div>
              <div class="cg-priv-box">
                <div class="cg-priv-box-label">私密弱点</div>
                <div>${valOrEmpty(priv.weaknesses)}</div>
              </div>
              <div class="cg-priv-box is-wide">
                <div class="cg-priv-box-label">私密体香</div>
                <div>${valOrEmpty(priv.scent)}</div>
              </div>
            </div>

            <div class="cg-priv-sec-title">❀ 私密身体（${esc(g || '未设')}）</div>
            <div class="cg-priv-grid">
              ${privBodyFields.map(f => `
                <div class="cg-priv-box${f.wide ? ' is-wide' : ''}">
                  <div class="cg-priv-box-label">${f.label}</div>
                  <div>${valOrEmpty(priv.body?.[f.key])}</div>
                </div>
              `).join('')}
            </div>
          </div>

          <button type="button" class="cg-flip-fab is-to-front" data-action="flip-card" title="翻回正面角色档案">
            <span>↺</span><span>返回正面</span>
          </button>
        </section>
      </div>
    `;

    cardEl.querySelectorAll('[data-action="flip-card"]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this._stopDeckFloat('archive');
        this.archiveFlipped = !this.archiveFlipped;
        cardEl.classList.toggle('is-flipped', this.archiveFlipped);
      });
    });

    cardEl.querySelector('[data-action="switch-partner"]')?.addEventListener('change', (e) => {
      this.privatePartnerMap[c.id] = Number(e.target.value) || 0;
      const backScroll = cardEl.querySelector('.cg-card-back .cg-card-scroll');
      const prevTop = backScroll ? backScroll.scrollTop : 0;
      this._fillArchiveCard(cardEl, c, index);
      const nextScroll = cardEl.querySelector('.cg-card-back .cg-card-scroll');
      if (nextScroll) nextScroll.scrollTop = prevTop;
    });

    cardEl.querySelector('[data-action="toggle-compact-card"]')?.addEventListener('click', () => {
      if (this.expandedCompactIds.has(c.id)) this.expandedCompactIds.delete(c.id);
      else this.expandedCompactIds.add(c.id);
      this._fillArchiveCard(cardEl, c, index);
    });

    cardEl.querySelector('[data-action="upload-avatar"]')?.addEventListener('click', () => {
      const charId = c.id;
      const charName = c.name;
      this._pickImageFile(async (dataUrl) => {
        const stored = await saveMediaFromDataUrl(dataUrl, 'av');
        const live = this.data.characters.find(x => x.id === charId);
        if (!live) { showToast(`角色「${charName}」已被移除`, true); return; }
        live.avatar = stored;
        saveChatData(this.data);
        this.mediaStats = await getMediaStoreStats().catch(() => this.mediaStats);
        this.render({ preserveScroll: true });
        showToast(`已更新「${live.name}」的头像${isMediaRef(stored) ? '（已存入媒体库）' : ''}`);
      });
    });

    cardEl.querySelector('[data-action="edit-char"]')?.addEventListener('click', () => this._openCharacterEditor(c, 'front'));
    cardEl.querySelector('[data-action="toggle-archive"]')?.addEventListener('click', () => {
      const live = this.data.characters.find(x => x.id === c.id);
      if (!live || live.isUser) return;
      live.archived = !live.archived;
      live.updatedAt = Date.now();
      saveChatData(this.data);
      syncMVUPromptInjection(this.settings, this.data);
      const nextList = this._getArchiveChars();
      if (this.archiveIndex >= nextList.length) this.archiveIndex = Math.max(0, nextList.length - 1);
      this.archiveFlipped = false;
      this.render({ preserveScroll: true });
      showToast(live.archived ? `已将「${live.name}」移入归档（可在顶部「归档」查看）` : `已将「${live.name}」还原至常规卡组`);
    });
    cardEl.querySelectorAll('[data-action="edit-char-priv"]').forEach(b => {
      b.addEventListener('click', () => this._openCharacterEditor(c, 'private'));
    });
    cardEl.querySelector('[data-action="ai-autofill-priv"]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      if (btn.disabled) return;
      const charId = c.id;
      const origTxt = btn.textContent;
      const pChk = inspectCharMissingPrivate(c);
      btn.disabled = true;
      btn.textContent = '⏳ 补全中…';
      try {
        const ctx = getSTContext();
        const worldHint = String(ctx?.name2 || '').trim();
        const live = this.data.characters.find(x => x.id === charId);
        if (!live) return;
        const r = await autoCompletePrivateProfileViaApi({
          character: live,
          settings: this.settings,
          worldHint,
          forceAll: pChk.isComplete,
          allowMainApi: true,
        });
        saveChatData(this.data);
        syncMVUPromptInjection(this.settings, this.data);
        if (cardEl.isConnected) this._fillArchiveCard(cardEl, live, index);
        else this.render({ preserveScroll: true });
        showToast(r.filledCount ? `♥ 已补全「${live.name}」${r.filledCount} 项 NSFW 私密档案（${r.engine}）` : '私密档案已完整');
      } catch (err) {
        showToast(err?.message || 'AI 补全私密档案失败', true, 3600);
        if (btn.isConnected) { btn.disabled = false; btn.textContent = origTxt; }
      }
    });

    cardEl.querySelector('[data-action="del-char"]')?.addEventListener('click', () => {
      const targetId = c.id;
      const targetName = c.name;
      this._confirmAction({
        title: `删除角色「${targetName}」？`,
        message: '删除前会自动留存一份快照，随时可在「设置中心 → 数据导入与导出」中回滚恢复。关联羁绊也会同步清理。',
        confirmLabel: '确认删除',
        danger: true,
        onConfirm: () => {
          pushChatSnapshot(this.data, `删除「${targetName}」前`);
          if (!this.data.ignoredNames || typeof this.data.ignoredNames !== 'object') this.data.ignoredNames = {};
          if (targetName) this.data.ignoredNames[targetName] = 'deleted';
          this.data.characters = this.data.characters.filter(x => x.id !== targetId);
          for (const other of this.data.characters) {
            if (Array.isArray(other.bonds)) {
              other.bonds = other.bonds.filter(b => b.targetId !== targetId && (!targetName || b.targetName !== targetName));
            }
          }
          if (this.data.starPositions && typeof this.data.starPositions === 'object') {
            delete this.data.starPositions[targetId];
          }
          if (this.starSelectedId === targetId) this.starSelectedId = this.data.characters[0]?.id || null;
          if (this.diaryCharId === targetId) this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
          const nextArchLen = this._getArchiveChars().length;
          const nextInvLen = this._getInventoryChars().length;
          if (this.archiveIndex >= nextArchLen) this.archiveIndex = Math.max(0, nextArchLen - 1);
          if (this.inventoryIndex >= nextInvLen) this.inventoryIndex = Math.max(0, nextInvLen - 1);
          this.archiveFlipped = false;
          saveChatData(this.data);
          syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
          syncMVUPromptInjection(this.settings, this.data);
          this.render();
          showToast(`已删除「${targetName}」并清理关联羁绊`);
        },
      });
    });

    hydrateMediaElements(cardEl);
    cardEl.querySelectorAll('[data-jump-star]').forEach(tag => {
      tag.addEventListener('click', () => {
        this.starSelectedId = tag.dataset.jumpStar;
        this.setTab('starmap');
      });
    });
  }

  // =========================================================================
  // TAB 2: 物品记录（同款高色差堆叠纸卡 · 未点浮动/点击停止 · 抽出屏幕切页）
  // =========================================================================

  // =========================================================================
  // TAB 1.5: ☰ 角色名册（精致分组卡片 · 仪表统计 · 迷你好恶感条 · 幕后情报笺 · 死亡置灰 · v2.3.3）
  // =========================================================================
  _renderRosterTab(container) {
    if (this._isStandbyState()) { this._renderStandbyPane(container, '角色名册'); return; }
    const all = Array.isArray(this.data?.characters) ? this.data.characters : [];
    const pCtx = this._getPresenceContext();
    const counts = this._getRosterCounts();
    const q = this.rosterSearch || '';
    const f = this.rosterFilter || 'all';

    // 若当前选中的分组已清空（如最后一位已故角色复活），平滑回落到 all
    if ((f === 'archived' && counts.archived === 0) || (f === 'dead' && counts.dead === 0)) {
      this.rosterFilter = 'all';
    }
    const activeFilter = this.rosterFilter || 'all';

    const list = all.filter((c) => {
      if (!c) return false;
      if (!matchesCharSearch(c, q)) return false;
      const st = classifyCharacterPresence(c, pCtx);
      if (activeFilter === 'active') return st === 'active';
      if (activeFilter === 'away') return st === 'away';
      if (activeFilter === 'archived') return st === 'archived';
      if (activeFilter === 'dead') return st === 'dead';
      return true;
    });

    const userChar = all.find(c => c?.isUser || c?.id === 'user') || null;
    const userName = userChar?.name || '';
    const hasApi = isSubApiReady(this.settings) || isMainApiUnlocked(this.settings);

    const renderCard = ({ c, st }) => {
      const isU = !!(c.isUser || c.id === 'user');
      const dead = st === 'dead';
      const arch = st === 'archived';
      const away = st === 'away';
      const roleKey = isU ? 'user' : st;
      const mono = (c.name || '?').slice(0, 1);
      const os = normalizeOffscreenState(c.offscreen);
      const cd = this.lastSyncDiff?.chars?.[c.id];
      const diffTag = cd ? renderPixelNewBadge(cd.isNew ? '本轮新登场' : '本轮有更新', `is-roster${cd.isNew ? ' is-added' : ''}`) : '';

      // 优先显示 NPC -> 主角 好恶感；若无则回退 主角 -> NPC
      let bondToU = null;
      let bondDirHint = '';
      if (!isU) {
        bondToU = (c.bonds || []).find(b => b && (b.targetId === 'user' || (userName && b.targetName === userName))) || null;
        if (!bondToU && userChar && Array.isArray(userChar.bonds)) {
          bondToU = userChar.bonds.find(b => b && ((b.targetId && b.targetId === c.id) || b.targetName === c.name)) || null;
          if (bondToU) bondDirHint = '单向';
        }
      }

      const statusLabel = isU
        ? '✦ 主角'
        : dead
          ? '⚰ 已故'
          : arch
            ? '📦 归档'
            : away
              ? '○ 暂离'
              : '● 在场';

      const metaBits = [
        c.title || (isU ? '唯一主角' : ''),
        c.gender,
        c.age,
        c.race && c.race !== '人类' ? c.race : '',
        c.powerSystem?.currentLevel,
      ].filter(Boolean);

      const aff = bondToU ? Math.min(100, Math.max(0, Math.round(Number(bondToU.affinity) || 0))) : 0;
      const hos = bondToU ? Math.min(100, Math.max(0, Math.round(Number(bondToU.hostility) || 0))) : 0;
      const bondStripHtml = (!isU && bondToU) ? `
        <div class="cg-rcard-bond" data-rjmp-star="${esc(c.id)}" title="点击前往羁绊星图查看详情">
          <div class="cg-rcard-bond-top">
            <span class="cg-rcard-rel">${esc(bondToU.relation || '相识')}${bondDirHint ? ` <em>(${bondDirHint})</em>` : ''}</span>
            <span class="cg-rcard-nums">
              <span class="is-aff">♥ ${aff}</span>
              ${hos > 0 ? `<span class="is-hos">⚡ ${hos}</span>` : ''}
            </span>
          </div>
          <div class="cg-rcard-bars">
            <div class="cg-rcard-bar-track"><div class="cg-rcard-bar-aff" style="width:${aff}%"></div></div>
            ${hos > 0 ? `<div class="cg-rcard-bar-track is-hos-track"><div class="cg-rcard-bar-hos" style="width:${hos}%"></div></div>` : ''}
          </div>
        </div>
      ` : '';

      const bodyHtml = dead
        ? `
          <div class="cg-rcard-memorial">
            <div class="cg-rcard-mem-row">
              <span class="cg-rcard-mem-icon">✝</span>
              <div class="cg-rcard-mem-txt">
                ${c.deathTime ? `<div class="cg-rcard-mem-time">${esc(c.deathTime)}</div>` : ''}
                <div>${c.deathCause ? esc(c.deathCause) : '已确认殒命 · 档案与日记永久封存'}</div>
              </div>
            </div>
          </div>
        `
        : (away || arch)
          ? `
            <div class="cg-rcard-slip">
              <div class="cg-rcard-slip-head">
                <span class="cg-rcard-loc-tag">📍 ${esc(os.location || '去向未明')}</span>
                ${os.updatedAt ? `<span class="cg-rcard-slip-time">${esc(formatDateTime(new Date(os.updatedAt)).slice(5))}</span>` : '<span class="cg-rcard-slip-time">幕后</span>'}
              </div>
              <div class="cg-rcard-slip-act">
                ${os.activity ? `「${esc(os.activity)}」` : '<span class="cg-empty-text">暂无后台行动记录，点下方 ↻ 推演或 ✎ 手填</span>'}
              </div>
              ${os.goal ? `<div class="cg-rcard-slip-goal"><span>🎯</span><span>${esc(os.goal)}</span></div>` : ''}
              ${os.history.length > 1 ? `
                <details class="cg-roster-os-hist">
                  <summary>📜 后台轨迹（${os.history.length} 条）</summary>
                  <div class="cg-bond-tl-list">
                    ${os.history.slice().reverse().map(h => `
                      <div class="cg-bond-tl-row">
                        <span class="cg-bond-tl-time">${h.floor > 0 ? `#${h.floor}` : esc(formatDateTime(new Date(h.at)).slice(5))}${h.location ? ` · ${esc(h.location)}` : ''}</span>
                        <span>${esc(h.text)}</span>
                      </div>
                    `).join('')}
                  </div>
                </details>
              ` : ''}
            </div>
          `
          : `
            <div class="cg-rcard-quote">
              ${c.innerThoughts
                ? `<span class="cg-rcard-qmark">“</span>${esc(String(c.innerThoughts).slice(0, 74))}${String(c.innerThoughts).length > 74 ? '…' : ''}<span class="cg-rcard-qmark">”</span>`
                : (c.mentalState
                    ? esc(String(c.mentalState).slice(0, 82))
                    : (c.personality ? esc(String(c.personality).slice(0, 72)) : '<span class="cg-empty-text">当前在场 · 暂无心声</span>'))}
            </div>
            ${!isU && (os.location || os.activity) ? `<div class="cg-rcard-last-os">上次幕后：${os.location ? `[${esc(os.location)}] ` : ''}${esc(os.activity)}</div>` : ''}
          `;

      const clothWorn = (c.inventory?.clothing || []).filter(isItemEquipped).length;
      const diaryCount = (c.diaries || []).length;

      return `
        <article class="cg-rcard is-role-${roleKey}" data-rcid="${esc(c.id)}">
          <div class="cg-rcard-rail" aria-hidden="true"></div>
          <div class="cg-rcard-inner">
            <div class="cg-rcard-head" data-rjmp-archive="${esc(c.id)}" title="点击打开完整纸卡档案">
              <div class="cg-rcard-av-wrap">
                <div class="cg-bond-who-avatar cg-rcard-av${dead ? ' is-dead-av' : ''}">
                  ${c.avatar ? buildMediaImgAttrs(c.avatar, c.name) : esc(mono)}
                </div>
                <span class="cg-rcard-dot is-${roleKey}" title="${statusLabel}"></span>
              </div>
              <div class="cg-rcard-title-col">
                <div class="cg-rcard-name-row">
                  <span class="cg-rcard-name${dead ? ' is-dead-name' : ''}">${esc(c.name)}</span>
                  ${diffTag}
                  <span class="cg-roster-badge is-${isU ? 'user' : (dead ? 'dead' : (arch ? 'arch' : (away ? 'away' : 'live')))}">${statusLabel}</span>
                </div>
                <div class="cg-rcard-meta">${metaBits.length ? metaBits.map(esc).join(' · ') : '未设身份'}</div>
                ${c.aliases ? `<div class="cg-rcard-alias">又称：${esc(c.aliases)}</div>` : ''}
              </div>
            </div>

            ${bondStripHtml}
            ${bodyHtml}

            <div class="cg-rcard-foot">
              <div class="cg-rcard-foot-left">
                <button type="button" class="cg-rbtn" data-rjmp-archive="${esc(c.id)}" title="打开角色档案">◈ 档案</button>
                <button type="button" class="cg-rbtn" data-rjmp-inv="${esc(c.id)}" title="查看穿着与物品（已穿 ${clothWorn} 件）">❖ 名录</button>
                <button type="button" class="cg-rbtn" data-rjmp-star="${esc(c.id)}" title="在羁绊星图中聚焦">✦ 星图</button>
                ${diaryCount > 0 ? `<button type="button" class="cg-rbtn" data-rjmp-diary="${esc(c.id)}" title="查看 ${diaryCount} 篇人物日记">✒ ${diaryCount}</button>` : ''}
              </div>
              <div class="cg-rcard-foot-right">
                ${!isU && !dead ? `<button type="button" class="cg-rbtn is-accent" data-redit-os="${esc(c.id)}" title="编辑位置 / 后台行动 / 目标">✎ 动态</button>` : ''}
                ${!isU && !dead && hasApi ? `<button type="button" class="cg-rbtn is-icon" data-rsim-one="${esc(c.id)}" ${this.isOffscreenLoading ? 'disabled' : ''} title="AI 单独推演此角色的后台行动">↻</button>` : ''}
                ${!isU ? `<button type="button" class="cg-rbtn ${dead ? 'is-revive' : 'is-dead-btn'}" data-rtog-dead="${esc(c.id)}" title="${dead ? '取消死亡状态，恢复存活' : '标记角色已死亡（名字置灰保留回忆）'}">${dead ? '↩ 复活' : '⚰'}</button>` : ''}
              </div>
            </div>
          </div>
        </article>
      `;
    };

    const items = list.map((c) => ({ c, st: classifyCharacterPresence(c, pCtx) }));
    const groupDefs = [
      { key: 'user',     label: '唯一主角',       icon: '✦', cls: 'is-user',     match: (x) => !!(x.c.isUser || x.c.id === 'user') },
      { key: 'active',   label: '当前在场',       icon: '●', cls: 'is-live',     match: (x) => !(x.c.isUser || x.c.id === 'user') && x.st === 'active' },
      { key: 'away',     label: '暂离 · 幕后动态', icon: '○', cls: 'is-away',     match: (x) => !(x.c.isUser || x.c.id === 'user') && x.st === 'away' },
      { key: 'archived', label: '已归档角色',     icon: '📦', cls: 'is-arch',    match: (x) => !(x.c.isUser || x.c.id === 'user') && x.st === 'archived' },
      { key: 'dead',     label: '逝者名录',       icon: '⚰', cls: 'is-dead',     match: (x) => !(x.c.isUser || x.c.id === 'user') && x.st === 'dead' },
    ];

    let contentHtml = '';
    if (!items.length) {
      contentHtml = '<div class="cg-empty-state" style="padding:40px 12px;">当前筛选条件下暂无符合的角色。</div>';
    } else if (activeFilter === 'all') {
      const blocks = [];
      for (const gd of groupDefs) {
        const sub = items.filter(gd.match);
        if (!sub.length) continue;
        blocks.push(`
          <section class="cg-roster-section">
            <div class="cg-roster-sec-head ${gd.cls}">
              <span class="cg-roster-sec-title"><i>${gd.icon}</i>${gd.label}</span>
              <span class="cg-roster-sec-line"></span>
              <span class="cg-roster-sec-cnt">${sub.length}</span>
            </div>
            <div class="cg-roster-grid${gd.key === 'user' ? ' is-single' : ''}">
              ${sub.map(renderCard).join('')}
            </div>
          </section>
        `);
      }
      contentHtml = blocks.join('');
    } else {
      contentHtml = `<div class="cg-roster-grid">${items.map(renderCard).join('')}</div>`;
    }

    container.innerHTML = `
      <div class="cg-roster-hero">
        <div class="cg-roster-stats" role="tablist" aria-label="角色状态筛选">
          <button type="button" class="cg-rstat is-all${activeFilter === 'all' ? ' is-active' : ''}" data-rf="all">
            <span class="cg-rstat-num">${counts.total}</span>
            <span class="cg-rstat-lbl">全部登记</span>
          </button>
          <button type="button" class="cg-rstat is-live${activeFilter === 'active' ? ' is-active' : ''}" data-rf="active">
            <span class="cg-rstat-num">${counts.active}</span>
            <span class="cg-rstat-lbl">● 在场</span>
          </button>
          <button type="button" class="cg-rstat is-away${activeFilter === 'away' ? ' is-active' : ''}" data-rf="away">
            <span class="cg-rstat-num">${counts.away}</span>
            <span class="cg-rstat-lbl">○ 暂离幕后</span>
          </button>
          ${counts.archived > 0 ? `
            <button type="button" class="cg-rstat is-arch${activeFilter === 'archived' ? ' is-active' : ''}" data-rf="archived">
              <span class="cg-rstat-num">${counts.archived}</span>
              <span class="cg-rstat-lbl">📦 归档</span>
            </button>
          ` : ''}
          ${counts.dead > 0 ? `
            <button type="button" class="cg-rstat is-dead${activeFilter === 'dead' ? ' is-active' : ''}" data-rf="dead">
              <span class="cg-rstat-num">${counts.dead}</span>
              <span class="cg-rstat-lbl">⚰ 已故</span>
            </button>
          ` : ''}
        </div>
        <div class="cg-roster-ctrl-bar">
          <input type="search" class="cg-roster-search cg-roster-search-wide" id="cg-roster-search" value="${esc(this.rosterSearch)}" placeholder="搜姓名 / 别名 / 身份 / 境界…"/>
          <div class="cg-roster-ctrl-btns">
            <button type="button" class="cg-btn cg-btn-primary cg-btn-sm" id="cg-sim-all-os" ${this.isOffscreenLoading || counts.away === 0 ? 'disabled' : ''} title="为所有存活的暂离/未登场角色批量推演后台行动">
              ${this.isOffscreenLoading ? '⏳ 推演中…' : `✦ 推演幕后 (${counts.away})`}
            </button>
            <button type="button" class="cg-btn cg-btn-sm" id="cg-roster-add-char">＋ 新建</button>
          </div>
        </div>
      </div>
      <div class="cg-scroll-pane cg-roster-scroll">
        ${contentHtml}
      </div>
    `;

    container.querySelectorAll('[data-rf]').forEach(btn => {
      btn.addEventListener('click', () => {
        this.rosterFilter = btn.dataset.rf;
        this._renderRosterTab(container);
      });
    });
    const sInp = container.querySelector('#cg-roster-search');
    if (sInp) {
      sInp.addEventListener('input', (e) => {
        const pos = e.target.selectionStart ?? e.target.value.length;
        this.rosterSearch = e.target.value;
        this._renderRosterTab(container);
        const reInp = container.querySelector('#cg-roster-search');
        if (reInp) { reInp.focus(); try { reInp.setSelectionRange(pos, pos); } catch (_) {} }
      });
    }
    container.querySelector('#cg-roster-add-char')?.addEventListener('click', () => this._openCharacterEditor(null));
    container.querySelector('#cg-sim-all-os')?.addEventListener('click', async () => {
      if (this.isOffscreenLoading) return;
      this.isOffscreenLoading = true;
      this._renderRosterTab(container);
      try {
        const r = await runOffscreenActivitiesViaApi({ data: this.data, settings: this.settings });
        if (r.updatedCount > 0) {
          saveChatData(this.data);
          showToast(`🎭 已更新 ${r.updatedCount} 位暂离角色的后台行动`);
        } else {
          showToast(r.reason || '暂无可更新的暂离角色');
        }
      } catch (err) {
        showToast(err?.message || '推演后台动态失败', true, 3200);
      } finally {
        this.isOffscreenLoading = false;
        if (this.activeTab === 'roster') this._renderRosterTab(container);
      }
    });
    container.querySelectorAll('[data-rsim-one]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (this.isOffscreenLoading) return;
        const cid = btn.dataset.rsimOne;
        this.isOffscreenLoading = true;
        this._renderRosterTab(container);
        try {
          const r = await runOffscreenActivitiesViaApi({ data: this.data, settings: this.settings, onlyCharId: cid });
          if (r.updatedCount > 0) {
            saveChatData(this.data);
            const ch = this.data.characters.find(x => x.id === cid);
            showToast(`🎭 已更新「${ch?.name || '角色'}」的后台行动`);
          } else {
            showToast(r.reason || '未产生新动态');
          }
        } catch (err) {
          showToast(err?.message || '推演失败', true, 3000);
        } finally {
          this.isOffscreenLoading = false;
          if (this.activeTab === 'roster') this._renderRosterTab(container);
        }
      });
    });
    container.querySelectorAll('[data-rjmp-archive]').forEach(el => {
      el.addEventListener('click', () => {
        const cid = el.dataset.rjmpArchive;
        const ch = this.data.characters.find(x => x.id === cid);
        if (!ch) return;
        this.archiveSearch = '';
        this.archiveFilter = isCharacterDead(ch) ? 'dead' : (isCharacterArchived(ch) ? 'archived' : 'active_all');
        const listNow = this._getArchiveChars();
        const idx = listNow.findIndex(x => x.id === cid);
        this.archiveIndex = idx >= 0 ? idx : 0;
        this.archiveFlipped = false;
        this.setTab('archive');
      });
    });
    container.querySelectorAll('[data-rjmp-inv]').forEach(el => {
      el.addEventListener('click', () => {
        const cid = el.dataset.rjmpInv;
        const invList = this._getInventoryChars();
        const idx = invList.findIndex(x => x.id === cid);
        if (idx >= 0) {
          this.inventoryIndex = idx;
          this.setTab('inventory');
        } else {
          showToast('该角色当前已归档/已故或仅记录主角物品');
        }
      });
    });
    container.querySelectorAll('[data-rjmp-star]').forEach(el => {
      el.addEventListener('click', () => {
        this.starSelectedId = el.dataset.rjmpStar;
        this.setTab('starmap');
      });
    });
    container.querySelectorAll('[data-rjmp-diary]').forEach(el => {
      el.addEventListener('click', () => {
        this.diaryCharId = el.dataset.rjmpDiary;
        this.setTab('diary');
      });
    });
    container.querySelectorAll('[data-redit-os]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ch = this.data.characters.find(x => x.id === btn.dataset.reditOs);
        if (ch) this._openOffscreenEditor(ch, () => this._renderRosterTab(container));
      });
    });
    container.querySelectorAll('[data-rtog-dead]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cid = btn.dataset.rtogDead;
        const ch = this.data.characters.find(x => x.id === cid);
        if (!ch || ch.isUser) return;
        if (isCharacterDead(ch)) {
          this._confirmAction({
            title: `将「${ch.name}」恢复为存活？`,
            message: '恢复后名字将取消置灰，重新参与常规筛选与注入。',
            confirmLabel: '确认恢复',
            onConfirm: () => {
              const live = this.data.characters.find(x => x.id === cid);
              if (!live) return;
              live.isDead = false;
              live.updatedAt = Date.now();
              saveChatData(this.data);
              syncMVUPromptInjection(this.settings, this.data);
              this._renderRosterTab(container);
              showToast(`已恢复「${live.name}」为存活状态`);
            },
          });
        } else {
          this._openSubModal({
            title: `⚰ 标记「${ch.name}」已死亡`,
            saveLabel: '确认标记已故',
            bodyHtml: `
              <div class="cg-form-grid">
                <div class="cg-field is-full">
                  <div class="cg-hint-line" style="margin:0;">标记后角色名字与头像将<b>置灰</b>，档案、羁绊时间线与日记完整保留，不占活跃注入名额并会提醒主 AI 勿无故复活。</div>
                </div>
                <div class="cg-field is-full">
                  <label>死亡时间 / 场景（选填）</label>
                  <input class="cg-input" name="d_time" value="${esc(ch.deathTime || '')}" placeholder="如：第5天 养护站突围战"/>
                </div>
                <div class="cg-field is-full">
                  <label>死因简述（选填）</label>
                  <input class="cg-input" name="d_cause" value="${esc(ch.deathCause || '')}" placeholder="如：为掩护队友撤离力竭牺牲"/>
                </div>
              </div>
            `,
            onSave: (modal) => {
              const live = this.data.characters.find(x => x.id === cid);
              if (!live) return;
              live.isDead = true;
              live.deathTime = (modal.querySelector('[name="d_time"]')?.value || '').trim().slice(0, 48);
              live.deathCause = (modal.querySelector('[name="d_cause"]')?.value || '').trim().slice(0, 120);
              live.updatedAt = Date.now();
              saveChatData(this.data);
              syncMVUPromptInjection(this.settings, this.data);
              this._renderRosterTab(container);
              showToast(`⚰ 已将「${live.name}」标记为已故`);
            },
          });
        }
      });
    });
    hydrateMediaElements(container);
  }

  _openOffscreenEditor(charObj, onDone) {
    const cid = charObj.id;
    const os = normalizeOffscreenState(charObj.offscreen);
    this._openSubModal({
      title: `🎭 编辑「${charObj.name}」的后台行动`,
      saveLabel: '保存动态',
      bodyHtml: `
        <div class="cg-form-grid">
          <div class="cg-field is-full">
            <label>📍 当前所在位置</label>
            <input class="cg-input" name="os_loc" value="${esc(os.location)}" maxlength="48" placeholder="如：废弃加油站 / 城北酒馆 / 房车驾驶室"/>
          </div>
          <div class="cg-field is-full">
            <label>🎭 正在进行的后台行动</label>
            <textarea class="cg-textarea" name="os_act" rows="3" maxlength="180" placeholder="角色未在场时此刻正在做什么…">${esc(os.activity)}</textarea>
          </div>
          <div class="cg-field is-full">
            <label>🎯 短期打算 / 去向</label>
            <input class="cg-input" name="os_goal" value="${esc(os.goal)}" maxlength="120" placeholder="如：凑齐零件后天黑前赶往安全区"/>
          </div>
        </div>
      `,
      onSave: (modal) => {
        const live = this.data.characters.find(x => x.id === cid);
        if (!live) return;
        const loc = (modal.querySelector('[name="os_loc"]')?.value || '').trim();
        const act = (modal.querySelector('[name="os_act"]')?.value || '').trim();
        const goal = (modal.querySelector('[name="os_goal"]')?.value || '').trim();
        const cur = normalizeOffscreenState(live.offscreen);
        if (act) {
          recordOffscreenEntry(live, { location: loc, activity: act, goal, floor: Array.isArray(getSTContext()?.chat) ? getSTContext().chat.length : -1 });
        } else {
          cur.location = loc.slice(0, 48);
          cur.activity = '';
          cur.goal = goal.slice(0, 120);
          cur.updatedAt = Date.now();
          live.offscreen = cur;
        }
        live.updatedAt = Date.now();
        saveChatData(this.data);
        onDone?.();
        showToast(`已更新「${live.name}」的后台动态`);
      },
    });
  }

  async _openMvuProjectionModal() {
    const pv = await previewMvuProjection(this.data, this.settings);
    if (!pv.ok || !pv.report) {
      showToast(pv.reason || '未检测到原卡 stat_data 变量', true, 2800);
      return;
    }
    const r = pv.report;
    const undoInfo = getLastProjectionUndoInfo();
    const histList = getProjectionHistory();
    const groupLabels = { user: '主角', bond: '好恶', npc: '队友', outfit: '着装', death: '死亡', custom: '自定义', basic: '基础' };

    const chHtml = r.changes.length
      ? r.changes.map((c, i) => `
          <label class="cg-proj-row is-chg is-pickable">
            <span class="cg-proj-left">
              <input type="checkbox" class="cg-proj-chk" data-proj-path="${esc(c.path)}" data-proj-idx="${i}" checked/>
              <span class="cg-proj-grp is-g-${esc(c.group || 'basic')}">${esc(groupLabels[c.group] || '字段')}</span>
              <code>${esc(c.path)}</code>
            </span>
            <span class="cg-proj-diff">${esc(String(c.from))} → <b>${esc(String(c.to))}</b></span>
          </label>
        `).join('')
      : '<div class="cg-hint-line" style="margin:4px 0;">✅ 所有已匹配字段均已与星辉典籍一致，暂无待改项。</div>';

    const skHtml = r.skipped.length
      ? r.skipped.slice(0, 28).map(s => `<div class="cg-proj-row is-skip"><code>${esc(s.path)}</code><span>${esc(s.reason)}</span></div>`).join('')
        + (r.skipped.length > 28 ? `<div class="cg-hint-line">… 其余 ${r.skipped.length - 28} 项略</div>` : '')
      : '<div class="cg-hint-line" style="margin:4px 0;">（无跳过项）</div>';

    const flatNote = r.matchedFlatMaps?.length ? ` ｜ 扁平表：${esc(r.matchedFlatMaps.join('、'))}` : '';
    const bd = this._openSubModal({
      title: '🔍 典籍 → 原卡 MVU 投影预览与诊断',
      saveLabel: r.changes.length ? `⇄ 写入已选 (${r.changes.length})` : '重新对齐写入',
      bodyHtml: `
        <div class="cg-hint-line" style="margin:0 0 8px;">
          铁律：<b>只改原卡 stat_data 中已存在且类型一致的键</b>；支持扁平好感表、<code>队伍.队长</code> 空值补填、逐条勾选与一键撤销。
        </div>
        <div class="cg-inj-diag" style="margin:0 0 8px;">
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">读取来源</div><div class="cg-inj-stat-val">${esc(pv.source)}</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">待更新键</div><div class="cg-inj-stat-val is-save">${r.changes.length} 项</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">已一致</div><div class="cg-inj-stat-val is-ok">${r.unchanged.length} 项</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">安全跳过</div><div class="cg-inj-stat-val">${r.skipped.length} 项</div></div>
        </div>
        <div class="cg-log-meta" style="margin-bottom:8px;">
          顶层键：${esc((pv.topKeys || []).join('、') || '无')} ｜ 主角命中：${esc(r.matchedUserPaths.join('、') || '未命中')} ｜ 队友命中：${esc(r.matchedNpcs.join('、') || '无')}${flatNote}
        </div>
        <div class="cg-proj-actions-bar">
          ${undoInfo ? `<button type="button" class="cg-btn cg-btn-sm" id="cg-proj-undo-btn" title="${esc(undoInfo.sample.join('；'))}">↩ 撤销上次投影 (${undoInfo.count} 项)</button>` : ''}
          ${r.unmatchedNpcs.length ? `<button type="button" class="cg-btn cg-btn-sm" id="cg-proj-copy-missing" title="复制极简 OOC 补档指令发给主 AI，按原卡模板安全建档缺失队友">📋 复制补档提示 (${r.unmatchedNpcs.length} 人)</button>` : ''}
        </div>
        <div class="cg-inj-subbox">
          <div class="cg-inj-subttl">
            <span>✦ 待更新字段（可逐条勾选 · ${r.changes.length}）</span>
            ${r.changes.length > 1 ? '<button type="button" class="cg-btn cg-btn-sm" id="cg-proj-toggle-all">全不选</button>' : ''}
          </div>
          <div class="cg-proj-list">${chHtml}</div>
        </div>
        <details class="cg-details" style="margin-top:8px;">
          <summary>⏭ 已安全跳过的字段 / 未建档角色（${r.skipped.length}）</summary>
          <div class="cg-proj-list" style="margin-top:6px;">${skHtml}</div>
        </details>
        ${histList.length ? `
          <details class="cg-details" style="margin-top:6px;">
            <summary>🕘 本次会话投影记录（${histList.length} 次）</summary>
            <div class="cg-proj-list" style="margin-top:6px;">
              ${histList.map(h => `<div class="cg-proj-row is-skip"><code>${esc(formatDateTime(new Date(h.at)).slice(11))} · ${h.count}项</code><span>${esc(h.summary)}</span></div>`).join('')}
            </div>
          </details>
        ` : ''}
      `,
      onSave: (modal) => {
        const chks = Array.from(modal.querySelectorAll('.cg-proj-chk'));
        let allowedPaths = null;
        if (chks.length > 0) {
          allowedPaths = new Set(chks.filter(x => x.checked).map(x => x.dataset.projPath).filter(Boolean));
          if (allowedPaths.size === 0) {
            showToast('请至少勾选 1 个待更新字段');
            return false;
          }
        }
        projectGrimoireToNativeMvu(this.data, this.settings, { force: true, allowedPaths })
          .then((res) => {
            if (res.count > 0) {
              saveChatData(this.data, { bumpRevision: false });
              showToast(`✓ 已投影更新原卡 ${res.count} 项（可随时撤销）`, false, 2600);
              if (this.activeTab === 'settings') this.render({ preserveScroll: true });
            } else {
              showToast('原卡变量已与典籍一致，无需改动');
            }
          })
          .catch((err) => showToast(err?.message || '投影写入失败', true, 3000));
        return true;
      },
    });

    if (bd) {
      const saveBtn = bd.querySelector('[data-save]');
      const togAllBtn = bd.querySelector('#cg-proj-toggle-all');
      const syncPickCount = () => {
        const chks = Array.from(bd.querySelectorAll('.cg-proj-chk'));
        if (!chks.length) return;
        const checked = chks.filter(x => x.checked).length;
        if (saveBtn) saveBtn.textContent = `⇄ 写入已选 (${checked})`;
        if (togAllBtn) togAllBtn.textContent = checked === chks.length ? '全不选' : '全选';
      };
      bd.querySelectorAll('.cg-proj-chk').forEach(el => el.addEventListener('change', syncPickCount));
      togAllBtn?.addEventListener('click', () => {
        const chks = Array.from(bd.querySelectorAll('.cg-proj-chk'));
        const allOn = chks.every(x => x.checked);
        chks.forEach(x => { x.checked = !allOn; });
        syncPickCount();
      });
      bd.querySelector('#cg-proj-undo-btn')?.addEventListener('click', async () => {
        const ur = await undoGrimoireMvuProjection(this.data);
        if (ur.ok) {
          saveChatData(this.data, { bumpRevision: false });
          showToast(`↩ 已撤销上次投影（恢复 ${ur.count} 项）`);
          this._closeSubModal();
          this._openMvuProjectionModal();
        } else {
          showToast(ur.reason || '撤销失败', true);
        }
      });
      bd.querySelector('#cg-proj-copy-missing')?.addEventListener('click', async () => {
        const snippet = buildMissingNpcPromptSnippet(this.data, r.unmatchedNpcs);
        if (!snippet) return;
        const ok = await copyTextSafe(snippet);
        showToast(ok ? `📋 已复制 ${r.unmatchedNpcs.length} 位队友的补档 OOC 提示` : '复制失败，请手动查看跳过名单', !ok, 2600);
      });
    }
  }

  _getInventoryChars() {
    if (this.settings.inventoryScope === 'user_only') return this.data.characters.slice(0, 1);
    const live = this.data.characters.filter(c => !isCharacterArchived(c) && !isCharacterDead(c));
    return live.length ? live : this.data.characters;
  }

  _renderInventoryTab(container) {
    if (this._isStandbyState()) { this._renderStandbyPane(container, '物品记录'); return; }
    const chars = this._getInventoryChars();
    if (this.inventoryIndex >= chars.length) this.inventoryIndex = 0;
    const isUserOnly = this.settings.inventoryScope === 'user_only';
    const isIdle = this.deckIdleFloat.inventory;

    container.innerHTML = `
      <div class="cg-char-strip" id="cg-inv-strip">
        ${chars.map((c, i) => this._renderCharPill(c, i === this.inventoryIndex, i)).join('')}
        <div class="cg-strip-right">
          <div class="cg-scope-switch">
            <button class="cg-scope-btn${isUserOnly ? ' is-active' : ''}" data-scope="user_only">仅 {{user}}</button>
            <button class="cg-scope-btn${!isUserOnly ? ' is-active' : ''}" data-scope="all">全角色</button>
          </div>
        </div>
      </div>
      <div class="cg-deck-wrapper">
        <button class="cg-deck-nav cg-deck-prev" id="cg-deck-prev" ${chars.length <= 1 ? 'disabled' : ''}>‹</button>
        <div class="cg-deck-stage${isIdle ? ' is-idle-float' : ''}" id="cg-deck-stage">
          ${chars.length >= 4 ? '<div class="cg-stack-ghost cg-stack-ghost-3"></div>' : ''}
          ${chars.length >= 3 ? '<div class="cg-stack-ghost cg-stack-ghost-2"></div>' : ''}
          ${chars.length >= 2 ? '<div class="cg-stack-ghost cg-stack-ghost-1"></div>' : ''}
          <article class="cg-deck-card" id="cg-active-card"></article>
        </div>
        <button class="cg-deck-nav cg-deck-next" id="cg-deck-next" ${chars.length <= 1 ? 'disabled' : ''}>›</button>
        <div class="cg-deck-footer">
          <span id="cg-deck-counter">第 ${this.inventoryIndex + 1} / ${chars.length} 张</span>
          <span>·</span>
          <span>${isUserOnly ? '仅记录主角名录' : '服饰 / 装备 / 物品 / 道具 / 技能'}</span>
        </div>
      </div>
    `;

    const stage = container.querySelector('#cg-deck-stage');
    this._fillInventoryCard(stage.querySelector('#cg-active-card'), chars[this.inventoryIndex], this.inventoryIndex);
    stage.addEventListener('pointerdown', () => this._stopDeckFloat('inventory'));

    container.querySelectorAll('#cg-inv-strip .cg-char-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        if (idx !== this.inventoryIndex) this.jumpDeck('inventory', idx, idx > this.inventoryIndex ? 1 : -1);
        else centerActiveInScrollBar(container.querySelector('#cg-inv-strip'), '.cg-char-pill.is-active', { smooth: true });
      });
    });

    container.querySelectorAll('.cg-scope-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.scope === this.settings.inventoryScope) return;
        this.settings.inventoryScope = btn.dataset.scope;
        this.inventoryIndex = 0;
        saveSettings(this.settings);
        this.render();
      });
    });

    container.querySelector('#cg-deck-prev')?.addEventListener('click', () => this.stepDeck('inventory', -1));
    container.querySelector('#cg-deck-next')?.addEventListener('click', () => this.stepDeck('inventory', 1));
    this._bindDeckSwipe(stage, 'inventory');
  }

  _getOtherOutfitComments(c) {
    return (this.data?.characters || [])
      .filter(x => x && x.id !== c?.id && x.outfitComment)
      .map(x => x.outfitComment);
  }

  _syncOutfitFromInventory(c, { refreshComment = true, forceRotate = false } = {}) {
    const inv = c.inventory || {};
    if ((inv.clothing?.length || 0) > 0 || (inv.equipment?.length || 0) > 0) {
      c.outfit = composeOutfitProse(c, { avoidText: forceRotate ? c.outfit : '' });
    }
    if (refreshComment) {
      c.outfitComment = buildLocalOutfitComment(c, {
        avoidText: forceRotate ? c.outfitComment : '',
        otherComments: this._getOtherOutfitComments(c),
        forceRotate,
      });
    }
  }

  _fillInventoryCard(cardEl, c, index, opts = {}) {
    const prevCatLeft = typeof opts.prevCatLeft === 'number' ? opts.prevCatLeft : (cardEl?.querySelector('.cg-cat-pills')?.scrollLeft ?? null);
    const inv = c.inventory || { clothing: [], equipment: [], items: [], props: [], skills: [] };
    if (!Array.isArray(inv.equipment)) inv.equipment = [];
    const validCats = ['clothing', 'equipment', 'items', 'props', 'skills'];
    if (!validCats.includes(this.inventoryFilter)) this.inventoryFilter = 'clothing';
    const activeCat = this.inventoryFilter;
    const isEquipCat = activeCat === 'clothing' || activeCat === 'equipment';
    const catNames = { clothing: '服饰', equipment: '装备', items: '物品', props: '道具', skills: '技能' };
    const filtered = (inv[activeCat] || []).map((it, rawIdx) => ({ ...it, _cat: activeCat, _idx: rawIdx }));
    const monogram = (c.name || '?').slice(0, 1);

    const clothAll = inv.clothing || [];
    const equipAll = inv.equipment || [];
    const wornCloth = clothAll.filter(isItemEquipped);
    const wornEquip = equipAll.filter(isItemEquipped);

    if (!c.outfit && (clothAll.length || equipAll.length)) {
      c.outfit = composeOutfitProse(c);
    }
    const displayOutfit = c.outfit || composeOutfitProse(c);
    const displayComment = c.outfitComment || (displayOutfit ? buildLocalOutfitComment(c, { otherComments: this._getOtherOutfitComments(c) }) : '');

    const INNER_RE = /(内衣|文胸|胸罩|抹胸|裹胸|肚兜|内裤|平角|三角|丁字|四角|胖次|亵裤|真空|未穿内|bra|panties|briefs|boxers|underwear|lingerie)/i;
    const SOCK_RE = /(袜|丝袜|过膝|长筒|短袜|连裤袜|船袜|渔网|裸足|未穿袜|光脚|sock|stocking|tights)/i;
    const SHOE_RE = /(鞋|靴|高跟|拖鞋|凉鞋|草鞋|木屐|赤脚|未穿鞋|光脚|shoe|boot|heel|sandal|slipper)/i;

    let clothWarnHtml = '';
    if (activeCat === 'clothing') {
      const hasInner = wornCloth.some(it => INNER_RE.test(`${it.name || ''} ${it.tag || ''} ${it.desc || ''}`));
      const hasSock = wornCloth.some(it => SOCK_RE.test(`${it.name || ''} ${it.tag || ''} ${it.desc || ''}`));
      const hasShoe = wornCloth.some(it => SHOE_RE.test(`${it.name || ''} ${it.tag || ''} ${it.desc || ''}`));
      const missing = [];
      if (!hasInner) missing.push({ label: '贴身内衣/内裤', tag: '贴身内裤' });
      if (!hasSock) missing.push({ label: '袜类', tag: '袜类' });
      if (!hasShoe) missing.push({ label: '鞋履', tag: '鞋履' });
      if (missing.length) {
        clothWarnHtml = `
          <div class="cg-innerwear-tip">
            <span>⚠ 当前身上未穿戴：<b>${missing.map(m => m.label).join('、')}</b>（未穿请标真空/裸足/赤脚）</span>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${(isSubApiReady(this.settings) || isMainApiUnlocked(this.settings))
                ? `<button type="button" class="cg-card-btn cg-card-btn-primary" data-ai-autofill-cloth title="调用已配置的 API 自动生成缺失的合理穿戴服饰（若明写全裸则跳过）">✨ AI 补全服饰</button>`
                : ''}
              ${missing.map(m => `<button type="button" class="cg-card-btn" data-quick-cloth-tag="${esc(m.tag)}" style="color:#a63268;border-color:rgba(186,64,120,0.4);">＋ 补录${esc(m.label.replace('贴身', ''))}</button>`).join('')}
            </div>
          </div>
        `;
      }
    }

    const activeCatLabel = INV_CATEGORIES.find(x => x.id === activeCat)?.label || '当前分类';

    cardEl.innerHTML = `
      <div class="cg-card-scroll">
        <div class="cg-inv-head">
          <div class="cg-inv-who">
            <div class="cg-bond-who-avatar cg-inv-avatar">
              ${c.avatar ? buildMediaImgAttrs(c.avatar, c.name) : esc(monogram)}
            </div>
            <div class="cg-inv-title-box">
              <div class="cg-inv-char-name">
                <span>${esc(c.name)}</span>${c.isUser ? '<span class="cg-card-badge cg-inv-user-badge">USER</span>' : ''}
              </div>
              <div class="cg-inv-art-sub" aria-label="随身名录">✦ 随身名录 <span class="cg-inv-art-en">· INVENTORY</span></div>
              <div class="cg-inv-counts">
                服饰 ${wornCloth.length}/${clothAll.length} · 装备 ${wornEquip.length}/${equipAll.length} · 物品 ${inv.items?.length || 0} · 道具 ${inv.props?.length || 0} · 技能 ${inv.skills?.length || 0}
              </div>
            </div>
          </div>
          <button class="cg-card-btn cg-card-btn-primary cg-inv-add-btn" data-action="add-item">＋ 添加条目</button>
        </div>

        ${isEquipCat ? `
          <div class="cg-info-block" style="margin-bottom:4px;">
            <div class="cg-outfit-head-row">
              <div class="cg-info-block-head" style="margin:0;">当前着装概览</div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:0.73em;color:var(--cg-card-faint);">已穿戴 ${wornCloth.length} 件服饰 · ${wornEquip.length} 件装备</span>
                <button type="button" class="cg-mini-icon-btn${this.settings.inject?.outfitToStory ? ' is-on' : ''}" data-action="toggle-outfit-story" title="开启后将典籍中的脱衣/换装操作同步提示给主 AI 写入正文（默认关闭以省 Token）">${this.settings.inject?.outfitToStory ? '✦ 同步正文：开' : '○ 同步正文：关'}</button>
                <button type="button" class="cg-mini-icon-btn" data-action="refresh-outfit-comment" title="同步刷新着装段落描写与角色性格评价" ${this.isOutfitCommentLoading ? 'disabled' : ''}>${this.isOutfitCommentLoading ? '⏳ 刷新中…' : '↻ 刷新概览与评价'}</button>
              </div>
            </div>
            <div class="cg-outfit-prose">${displayOutfit ? esc(displayOutfit) : '<span class="cg-empty-text">暂无着装记录</span>'}</div>
            <div class="cg-outfit-comment">
              <div class="cg-outfit-comment-text">
                评价：${displayComment ? `「${esc(displayComment)}」` : '<span class="cg-empty-text">暂无着装评价</span>'}
              </div>
              <div class="cg-outfit-comment-acts">
                <button type="button" class="cg-mini-icon-btn" data-action="refresh-outfit-comment" title="刷新当前着装概览描写与角色评价" ${this.isOutfitCommentLoading ? 'disabled' : ''}>${this.isOutfitCommentLoading ? '…' : '↻'}</button>
                <button type="button" class="cg-mini-icon-btn" data-action="edit-outfit-comment" title="手动编辑着装概览与评价">✎</button>
              </div>
            </div>
            ${(() => {
              const presets = normalizeOutfitPresets(c.outfitPresets);
              return `
                <div class="cg-preset-bar">
                  <span class="cg-preset-lbl">👗 套装预设</span>
                  ${presets.map(pr => `
                    <span class="cg-preset-pill" title="一键换装：${esc(pr.summary || pr.name)}">
                      <button type="button" class="cg-preset-apply" data-apply-preset="${esc(pr.id)}">${esc(pr.name)}</button>
                      <button type="button" class="cg-preset-del" data-del-preset="${esc(pr.id)}" title="删除此套装">×</button>
                    </span>
                  `).join('')}
                  <button type="button" class="cg-mini-icon-btn" data-action="save-outfit-preset" title="将当前穿戴的服饰与装备保存为一键套装预设">＋ 存为套装</button>
                </div>
              `;
            })()}
          </div>
        ` : ''}

        <div class="cg-cat-pills" role="tablist">
          ${INV_CATEGORIES.map(cat => {
            const cnt = inv[cat.id]?.length || 0;
            return `<button class="cg-cat-pill${activeCat === cat.id ? ' is-active' : ''}" role="tab" aria-selected="${activeCat === cat.id}" data-cat="${cat.id}">${cat.label} (${cnt})</button>`;
          }).join('')}
        </div>

        <div class="cg-inv-tray">
          ${isEquipCat && filtered.length ? (() => {
            const handSummary = activeCat === 'equipment' ? getHandSlotSummary(equipAll) : null;
            return `
            <div class="cg-inv-toggle-hint">
              <span>${activeCat === 'equipment'
                ? '点击切换「装备 / 卸下」· 单手武器可双持（最多 2 把），双手 / 双持套装武器不可再双持'
                : '点击卡片切换「穿戴 / 卸下」· 同部位服饰（如外套/连身/鞋袜）将自动替换旧件'}</span>
              <span style="display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap;">
                ${handSummary ? `<span class="cg-hand-meter">✋ ${esc(handSummary.label)}</span>` : ''}
                <span>已穿戴 ${activeCat === 'clothing' ? wornCloth.length : wornEquip.length} / ${filtered.length}</span>
              </span>
            </div>
            `;
          })() : ''}

          ${!isEquipCat ? `
            <div class="cg-inv-toggle-hint">
              <span>${activeCat === 'skills'
                ? '仅收录明确技能 / 功法法术 / 专业技艺 / 天赋（体质、性格、习惯与弱点不入库）'
                : '仅从宿主 MVU 变量同步或手动添加（已禁用正文与人设自动抓取）'}</span>
              <span>共 ${filtered.length} 项</span>
            </div>
          ` : ''}

          ${clothWarnHtml}

          ${filtered.length ? `
            <div class="cg-item-grid">
              ${filtered.map(it => {
                const equipped = isEquipCat ? isItemEquipped(it) : false;
                const slot = isEquipCat ? inferItemSlot(it, it._cat) : '';
                const isPaired = it._cat === 'equipment' && slot === 'weapon_2h' && isPairedDualWeapon(it);
                const slotLabel = isEquipCat ? (isPaired ? '双持武器(占双手)' : getSlotLabel(slot)) : '';
                const rawTag = String(it.tag || '').trim();
                const displayTag = isEquipCat && (rawTag === '穿戴中' || rawTag === slotLabel || (isPaired && /^(双持武器|双持套装|双手武器)$/.test(rawTag))) ? '' : rawTag;
                let handRoleBadge = '';
                if (it._cat === 'equipment' && equipped && slot === 'weapon_1h') {
                  const hs = getHandSlotSummary(equipAll);
                  if (hs.oneH.length >= 2) {
                    const posInDual = hs.oneH.findIndex(x => x.idx === it._idx);
                    handRoleBadge = posInDual === 0 ? '双持·主手' : '双持·副手';
                  }
                }
                const sig = `${rawTag} ${it.name || ''}`;
                let slotCls = ' cg-card-badge-slot';
                if (it._cat === 'clothing') {
                  if (slot === 'inner_top' || slot === 'inner_bottom' || slot === 'inner_set') slotCls = ' cg-card-badge-inner';
                  else if (slot === 'base_top') slotCls = ' cg-card-badge-base';
                  else if (slot === 'socks') slotCls = ' cg-card-badge-sock';
                  else if (slot === 'shoes') slotCls = ' cg-card-badge-shoe';
                } else if (it._cat === 'equipment') {
                  slotCls = slot === 'weapon_2h' ? ' cg-card-badge-2h' : ' cg-card-badge-equip';
                }
                let tagCls = '';
                if (it._cat === 'clothing') {
                  if (/(贴身|内衣|内裤|文胸|胸罩|抹胸|肚兜|胖次|亵裤|真空)/i.test(sig)) tagCls = ' cg-card-badge-inner';
                  else if (/(袜|丝袜|过膝袜|及膝袜|裸足)/i.test(sig) || (/过膝/.test(sig) && !/裙|裤|靴|鞋|大衣|外套/.test(sig))) tagCls = ' cg-card-badge-sock';
                  else if (/(鞋|靴|高跟|赤脚)/i.test(sig)) tagCls = ' cg-card-badge-shoe';
                } else if (it._cat === 'equipment') {
                  tagCls = ' cg-card-badge-equip';
                }
                const conflicts = (isEquipCat && !equipped)
                  ? findConflictingEquippedItems(inv[activeCat] || [], it, activeCat, it._idx)
                  : [];
                const conflictNames = conflicts.map(x => x.item.name);
                const hoverTip = isEquipCat
                  ? (equipped
                      ? '点击卸下'
                      : (conflictNames.length ? `点击穿戴（自动替换：${conflictNames.join('、')}）` : '点击穿戴'))
                  : '';
                const cardCls = isEquipCat
                  ? `cg-item-card is-toggleable ${equipped ? 'is-equipped' : 'is-unequipped'}`
                  : 'cg-item-card';
                return `
                <div class="${cardCls}" ${isEquipCat ? `data-toggle-cat="${it._cat}" data-toggle-idx="${it._idx}" title="${esc(hoverTip)}"` : ''}>
                  <div class="cg-item-top">
                    <span class="cg-item-name">${esc(it.name)}${(() => {
                      const cd = this.lastSyncDiff?.chars?.[c.id];
                      if (!cd) return '';
                      const ik = String(it.id || it.name || '').trim();
                      if (cd.addedItems?.[it._cat]?.includes(ik)) return renderPixelNewBadge('本轮新增', 'is-added is-item');
                      if (cd.changedItems?.[it._cat]?.includes(ik)) return renderPixelNewBadge('本轮有更新', 'is-item');
                      return '';
                    })()}</span>
                    <div class="cg-item-badges">
                      ${!isEquipCat ? `<span class="cg-card-badge">${catNames[it._cat]}</span>` : ''}
                      ${slotLabel ? `<span class="cg-card-badge${slotCls}">${esc(slotLabel)}</span>` : ''}
                      ${it.qty > 1 ? `<span class="cg-card-badge">×${esc(it.qty)}</span>` : ''}
                      ${displayTag ? `<span class="cg-card-badge${tagCls}">${esc(displayTag)}</span>` : ''}
                      ${handRoleBadge ? `<span class="cg-card-badge cg-card-badge-hand">${esc(handRoleBadge)}</span>` : ''}
                      ${isEquipCat && equipped ? '<span class="cg-card-badge cg-card-badge-wearing">穿戴中</span>' : ''}
                      <button class="cg-item-del" data-del-cat="${it._cat}" data-del-id="${esc(it.id || it.name)}" title="删除">✕</button>
                    </div>
                  </div>
                  <div class="cg-item-desc">${it.desc ? esc(it.desc) : '<span class="cg-empty-text">暂无详细说明</span>'}</div>
                  ${conflictNames.length
                    ? `<div class="cg-item-conflict-note">⇄ 穿戴时将自动替换：${esc(conflictNames.join('、'))}</div>`
                    : (it._cat === 'equipment' && !equipped && slot === 'weapon_1h' && getHandSlotSummary(equipAll).mode === 'single_1h'
                        ? '<div class="cg-item-conflict-note" style="color:#1e4b7a;">✦ 可直接与当前单手武器双持</div>'
                        : '')}
                </div>
                `;
              }).join('')}
            </div>
          ` : `<div class="cg-empty-state">「${esc(activeCatLabel)}」暂无记录，可点击右上角 <b>＋ 添加条目</b> 录入。</div>`}
        </div>
      </div>
    `;

    const renderedCatBar = cardEl.querySelector('.cg-cat-pills');
    if (renderedCatBar) {
      centerActiveInScrollBar(renderedCatBar, '.cg-cat-pill.is-active', {
        prevScrollLeft: prevCatLeft,
        smooth: !!opts.smoothCenterCat,
      });
    }

    cardEl.querySelectorAll('.cg-cat-pill').forEach(p => {
      p.addEventListener('click', () => {
        const curCatBar = cardEl.querySelector('.cg-cat-pills');
        const keepCatLeft = curCatBar ? curCatBar.scrollLeft : 0;
        if (this.inventoryFilter === p.dataset.cat) {
          centerActiveInScrollBar(curCatBar, '.cg-cat-pill.is-active', { smooth: true });
          return;
        }
        const sc = cardEl.querySelector('.cg-card-scroll');
        const prevCardTop = sc ? sc.scrollTop : 0;
        this.inventoryFilter = p.dataset.cat;
        this._fillInventoryCard(cardEl, c, index, { prevCatLeft: keepCatLeft, smoothCenterCat: true });
        const nextSc = cardEl.querySelector('.cg-card-scroll');
        if (nextSc && prevCardTop > 0) nextSc.scrollTop = prevCardTop;
      });
    });

    cardEl.querySelectorAll('[data-toggle-cat]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.cg-item-del')) return;
        const cat = el.dataset.toggleCat;
        const idx = Number(el.dataset.toggleIdx);
        const res = toggleItemEquippedWithSlots(c, cat, idx);
        if (!res.ok) return;
        recordPendingOutfitEvent(this.data, {
          charName: c.name,
          action: res.equipped ? 'equip' : 'unequip',
          itemName: res.item?.name || '',
        });
        this._syncOutfitFromInventory(c, { refreshComment: true });
        saveChatData(this.data);
        syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
        syncMVUPromptInjection(this.settings, this.data);
        const sc = cardEl.querySelector('.cg-card-scroll');
        const prevTop = sc ? sc.scrollTop : 0;
        this._fillInventoryCard(cardEl, c, index);
        const nextSc = cardEl.querySelector('.cg-card-scroll');
        if (nextSc) nextSc.scrollTop = prevTop;
        if (res.equipped) {
          const verb = cat === 'equipment' ? '装备' : '穿戴';
          const hsNow = cat === 'equipment' ? getHandSlotSummary(c.inventory?.equipment) : null;
          const isNowDual = cat === 'equipment' && inferItemSlot(res.item, 'equipment') === 'weapon_1h' && hsNow?.mode === 'dual_1h';
          const dualHint = isNowDual ? ' · 已进入双持' : '';
          const note = res.replaced.length ? `（已替换 ${res.replaced.length === 1 ? res.replaced[0] : `${res.replaced.length} 件`}）` : '';
          showToast(`已${verb}「${res.item.name}」${dualHint}${note}`, false, res.replaced.length ? 2600 : 1600);
        } else {
          showToast(`已卸下「${res.item.name}」`, false, 1500);
        }
      });
    });

    cardEl.querySelector('[data-action="toggle-outfit-story"]')?.addEventListener('click', () => {
      if (!this.settings.inject || typeof this.settings.inject !== 'object') {
        this.settings.inject = JSON.parse(JSON.stringify(DEFAULT_SETTINGS.inject));
      }
      this.settings.inject.outfitToStory = !this.settings.inject.outfitToStory;
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
      const sc = cardEl.querySelector('.cg-card-scroll');
      const prevTop = sc ? sc.scrollTop : 0;
      this._fillInventoryCard(cardEl, c, index);
      const nextSc = cardEl.querySelector('.cg-card-scroll');
      if (nextSc) nextSc.scrollTop = prevTop;
      showToast(this.settings.inject.outfitToStory ? '✦ 已开启「着装变化同步正文」：穿脱操作将体现在下轮正文' : '已关闭「着装变化同步正文」（省 Token）', false, 2400);
    });
    cardEl.querySelectorAll('[data-action="refresh-outfit-comment"]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (this.isOutfitCommentLoading) return;
        this.isOutfitCommentLoading = true;
        const sc = cardEl.querySelector('.cg-card-scroll');
        const prevTop = sc ? sc.scrollTop : 0;
        this._fillInventoryCard(cardEl, c, index);
        try {
          const res = await generateOutfitCommentAI({
            character: c,
            allCharacters: this.data.characters,
            settings: this.settings,
          });
          if (res?.outfit) c.outfit = res.outfit;
          if (res?.comment) c.outfitComment = res.comment;
          saveChatData(this.data);
          showToast('已刷新当前着装概览与角色评价');
        } catch (err) {
          this._syncOutfitFromInventory(c, { refreshComment: true, forceRotate: true });
          saveChatData(this.data);
          showToast(err.message || '已使用本地描写与评价兜底', true);
        } finally {
          this.isOutfitCommentLoading = false;
          if (this.activeTab === 'inventory') {
            this._fillInventoryCard(cardEl, c, index);
            const nextSc = cardEl.querySelector('.cg-card-scroll');
            if (nextSc) nextSc.scrollTop = prevTop;
          }
        }
      });
    });

    cardEl.querySelector('[data-action="edit-outfit-comment"]')?.addEventListener('click', () => {
      this._openSubModal({
        title: `编辑「${c.name}」的着装概览与评价`,
        bodyHtml: `
          <div class="cg-form-grid">
            <div class="cg-field is-full">
              <label>当前着装概览（段落描写）</label>
              <textarea class="cg-textarea" name="oo" rows="3" placeholder="用一段流畅的话描述当前实际穿着与佩戴的装备…">${esc(c.outfit || displayOutfit || '')}</textarea>
            </div>
            <div class="cg-field is-full">
              <label>角色第一人称评价 / 吐槽</label>
              <textarea class="cg-textarea" name="oc" rows="3" placeholder="贴合该角色性格的评价或吐槽…">${esc(c.outfitComment || displayComment || '')}</textarea>
            </div>
          </div>
        `,
        onSave: (modal) => {
          const live = this.data.characters.find(x => x.id === c.id);
          if (!live) { showToast('该角色已被移除，未能保存', true); return; }
          live.outfit = modal.querySelector('[name="oo"]')?.value.trim() || composeOutfitProse(live);
          live.outfitComment = modal.querySelector('[name="oc"]')?.value.trim() || '';
          saveChatData(this.data);
          if (cardEl.isConnected) this._fillInventoryCard(cardEl, live, index);
          else this.render({ preserveScroll: true });
          showToast('已更新着装概览与评价');
        },
      });
    });

    hydrateMediaElements(cardEl);
    cardEl.querySelector('[data-action="save-outfit-preset"]')?.addEventListener('click', () => {
      const charId = c.id;
      const sampleNames = ['日常穿搭', '居家睡衣', '宴会礼服', '外出巡查', '全副武装'];
      const curCount = (c.outfitPresets || []).length;
      this._openSubModal({
        title: `保存「${c.name}」的当前穿搭为套装`,
        saveLabel: '保存套装',
        bodyHtml: `
          <div class="cg-form-grid">
            <div class="cg-field is-full">
              <label>套装名称（如：日常巡查 / 居家睡衣 / 宴会礼服 / 全副武装）*</label>
              <input class="cg-input" name="preset_name" value="${esc(sampleNames[curCount % sampleNames.length])}" maxlength="24" placeholder="输入套装名…"/>
            </div>
            <div class="cg-field is-full">
              <div class="cg-hint-line" style="margin:0;">将记录当前已穿戴的 <b>${wornCloth.length}</b> 件服饰与 <b>${wornEquip.length}</b> 件装备，之后点击套装名即可一键整套换装并刷新着装描写与主 AI 注入。</div>
            </div>
          </div>
        `,
        onSave: (modal) => {
          const pName = modal.querySelector('[name="preset_name"]')?.value.trim() || '';
          if (!pName) { showToast('请填写套装名称', true); return false; }
          const live = this.data.characters.find(x => x.id === charId);
          if (!live) { showToast('该角色已被移除', true); return; }
          const preset = captureOutfitPresetFromChar(live, pName, isItemEquipped);
          if (!preset) return false;
          const prevList = normalizeOutfitPresets(live.outfitPresets).filter(x => x.name !== preset.name);
          live.outfitPresets = [...prevList, preset].slice(-12);
          live.updatedAt = Date.now();
          saveChatData(this.data);
          if (cardEl.isConnected) this._fillInventoryCard(cardEl, live, index);
          else this.render({ preserveScroll: true });
          const _totP = (preset.clothing?.length || 0) + (preset.equipment?.length || 0);
          showToast(`已保存套装「${preset.name}」（共 ${_totP} 件）`);
        },
      });
    });
    cardEl.querySelectorAll('[data-apply-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.applyPreset;
        const live = this.data.characters.find(x => x.id === c.id);
        if (!live) return;
        const preset = normalizeOutfitPresets(live.outfitPresets).find(x => x.id === pid);
        if (!preset) return;
        const res = applyOutfitPresetToChar(live, preset, enforceEquipExclusivity);
        recordPendingOutfitEvent(this.data, { charName: live.name, action: 'preset', itemName: preset.name });
        this._syncOutfitFromInventory(live, { refreshComment: true, forceRotate: true });
        live.updatedAt = Date.now();
        saveChatData(this.data);
        syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
        syncMVUPromptInjection(this.settings, this.data);
        if (cardEl.isConnected) this._fillInventoryCard(cardEl, live, index);
        else this.render({ preserveScroll: true });
        const missNote = res.missing.length ? ` · 缺 ${res.missing.length} 件` : '';
        showToast(`👗 已换上「${preset.name}」（${res.wornCloth}服/${res.wornEquip}装${missNote}）`, false, 2200);
      });
    });
    cardEl.querySelectorAll('[data-del-preset]').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const pid = btn.dataset.delPreset;
        const live = this.data.characters.find(x => x.id === c.id);
        const preset = normalizeOutfitPresets(live?.outfitPresets).find(x => x.id === pid);
        if (!live || !preset) return;
        this._confirmAction({
          title: `删除套装「${preset.name}」？`,
          message: '仅删除套装预设记录，不会删除衣橱中的任何服饰或装备。',
          confirmLabel: '确认删除',
          danger: true,
          onConfirm: () => {
            const cur = this.data.characters.find(x => x.id === c.id);
            if (!cur) return;
            cur.outfitPresets = normalizeOutfitPresets(cur.outfitPresets).filter(x => x.id !== pid);
            saveChatData(this.data);
            if (cardEl.isConnected) this._fillInventoryCard(cardEl, cur, index);
            else this.render({ preserveScroll: true });
            showToast(`已删除套装「${preset.name}」`);
          },
        });
      });
    });
    cardEl.querySelector('[data-action="add-item"]')?.addEventListener('click', () => {
      this._openAddItemModal(c, () => this._fillInventoryCard(cardEl, c, index), { defaultCat: activeCat });
    });
    cardEl.querySelectorAll('[data-quick-cloth-tag]').forEach(btn => {
      btn.addEventListener('click', () => {
        this._openAddItemModal(c, () => this._fillInventoryCard(cardEl, c, index), {
          defaultCat: 'clothing',
          defaultTag: btn.dataset.quickClothTag || '贴身内裤',
        });
      });
    });
    const aiClothBtn = cardEl.querySelector('[data-ai-autofill-cloth]');
    if (aiClothBtn) {
      aiClothBtn.addEventListener('click', async () => {
        if (aiClothBtn.disabled) return;
        const origTxt = aiClothBtn.textContent;
        aiClothBtn.disabled = true;
        aiClothBtn.textContent = '✨ 生成中…';
        try {
          const ctx = getSTContext();
          const cardName = String(ctx?.name2 || ctx?.characters?.[ctx?.characterId]?.name || '').trim();
          const res = await autoCompleteClothingViaApi({
            character: c,
            settings: this.settings,
            worldHint: cardName,
            allowMainApi: true,
          });
          if (res.skipped) {
            showToast(res.reason || '未补充服饰');
          } else {
            saveChatData(this.data);
            syncGrimoireToHostVars(this.data, this.settings);
            syncMVUPromptInjection(this.settings, this.data);
            this._fillInventoryCard(cardEl, c, index);
            showToast(`已为「${c.name}」自动补全 ${res.addedCount} 件穿戴服饰`);
          }
        } catch (err) {
          showToast(err?.message || 'AI 补全服饰失败', true, 3600);
        } finally {
          if (aiClothBtn.isConnected) {
            aiClothBtn.disabled = false;
            aiClothBtn.textContent = origTxt;
          }
        }
      });
    }
    cardEl.querySelectorAll('.cg-item-del').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const cat = btn.dataset.delCat;
        c.inventory[cat] = (c.inventory[cat] || []).filter(x => (x.id || x.name) !== btn.dataset.delId);
        if (cat === 'clothing' || cat === 'equipment') {
          this._syncOutfitFromInventory(c, { refreshComment: true });
        }
        saveChatData(this.data);
        this._fillInventoryCard(cardEl, c, index);
      });
    });
  }

  // ---------- 堆叠卡片抽出屏幕切页动画 ----------
  stepDeck(type, delta) {
    const list = type === 'archive' ? this._getArchiveChars() : this._getInventoryChars();
    if (list.length <= 1) return;
    const cur = type === 'archive' ? this.archiveIndex : this.inventoryIndex;
    this.jumpDeck(type, (cur + delta + list.length) % list.length, delta > 0 ? 1 : -1);
  }

  jumpDeck(type, nextIndex, direction = 1) {
    if (this.isAnimatingDeck) return;
    const doc = getHostDoc();
    const stage = this.overlay.querySelector('#cg-deck-stage');
    const oldCard = stage?.querySelector('#cg-active-card');
    if (!stage || !oldCard) return;

    const list = type === 'archive' ? this._getArchiveChars() : this._getInventoryChars();
    if (!list[nextIndex]) return;

    this._stopDeckFloat(type);
    this.isAnimatingDeck = true;
    if (type === 'archive') { this.archiveIndex = nextIndex; this.archiveFlipped = false; }
    else this.inventoryIndex = nextIndex;

    const newCard = doc.createElement('article');
    newCard.className = 'cg-deck-card';
    newCard.id = 'cg-active-card';
    if (type === 'archive') this._fillArchiveCard(newCard, list[nextIndex], nextIndex);
    else this._fillInventoryCard(newCard, list[nextIndex], nextIndex);

    oldCard.removeAttribute('id');

    if (direction >= 0) {
      stage.insertBefore(newCard, oldCard);
      newCard.classList.add('cg-rise-up');
      oldCard.classList.add('cg-slide-out-left');
    } else {
      stage.appendChild(newCard);
      newCard.classList.add('cg-slide-in-left');
      oldCard.classList.add('cg-slide-out-right');
    }

    const stripEl = this.overlay.querySelector(type === 'archive' ? '#cg-archive-strip' : '#cg-inv-strip');
    if (stripEl) {
      stripEl.querySelectorAll('.cg-char-pill').forEach((p, idx) => {
        p.classList.toggle('is-active', idx === nextIndex);
      });
      centerActiveInScrollBar(stripEl, '.cg-char-pill.is-active', { smooth: true });
    }
    const counter = this.overlay.querySelector('#cg-deck-counter');
    if (counter) counter.textContent = `第 ${nextIndex + 1} / ${list.length} 张`;

    setTimeout(() => {
      oldCard.remove();
      newCard.classList.remove('cg-rise-up', 'cg-slide-in-left');
      this.isAnimatingDeck = false;
    }, 450);
  }

  _bindDeckSwipe(stage, type) {
    if (!stage) return;
    let sx = 0, sy = 0, tracking = false;
    stage.addEventListener('touchstart', (e) => {
      if (e.touches.length !== 1) return;
      tracking = true;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 54 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        this.stepDeck(type, dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  _renderCharPill(c, isActive, idx) {
    const monogram = (c.name || '?').slice(0, 1);
    const cd = this.lastSyncDiff?.chars?.[c.id];
    const diffBadge = cd ? renderPixelNewBadge(cd.isNew ? '本轮新登场' : '本轮有更新', `is-pill${cd.isNew ? ' is-added' : ''}`) : '';
    const dead = isCharacterDead(c);
    const archCls = dead ? ' is-dead' : (isCharacterArchived(c) ? ' is-archived' : '');
    const titleTip = dead ? `${esc(c.name)}（已故${c.deathCause ? `·${esc(c.deathCause)}` : ''}）` : (isCharacterArchived(c) ? `${esc(c.name)}（已归档）` : esc(c.name));
    return `
      <button class="cg-char-pill${isActive ? ' is-active' : ''}${archCls}" data-idx="${idx}" title="${titleTip}">
        <span class="cg-pill-avatar">${c.avatar ? buildMediaImgAttrs(c.avatar, '') : esc(monogram)}</span>
        <span class="${dead ? 'cg-pill-name-dead' : ''}">${c.isUser ? `✦ ${esc(c.name)}` : (dead ? `⚰ ${esc(c.name)}` : esc(c.name))}</span>${diffBadge}
      </button>
    `;
  }

  // =========================================================================
  // TAB 3: 羁绊星图
  // =========================================================================
  _renderStarMapTab(container) {
    if (this._isStandbyState()) { this._destroyStarMap(); this._renderStandbyPane(container, '羁绊星图'); return; }
    container.innerHTML = `
      <div class="cg-starmap-pane">
        <div class="cg-starmap-frame">
          <canvas class="cg-starmap-canvas" id="cg-starmap-canvas"></canvas>
          <div class="cg-starmap-legend">
            <span><i class="cg-legend-dot" style="background:#ff9ec8"></i>爱慕</span>
            <span><i class="cg-legend-dot" style="background:#76c7ff"></i>友好</span>
            <span><i class="cg-legend-dot" style="background:#ecc371"></i>复杂</span>
            <span><i class="cg-legend-dot" style="background:#ff5d73"></i>敌对</span>
            <span><i class="cg-legend-dot" style="background:#c8d2e6"></i>中立</span>
          </div>
          <div class="cg-starmap-hint">长按空白平移星图 · 长按星核移动位置 · 拖拽旋转 · 滚轮/双指缩放 · 点击聚焦</div>
        </div>
        <section class="cg-bond-panel" id="cg-bond-detail"></section>
      </div>
    `;
    const canvas = container.querySelector('#cg-starmap-canvas');
    this.starMap = new BondStarMap(canvas, {
      savedPositions: this.data.starPositions || {},
      onSelectCharacter: (charId) => {
        this.starSelectedId = charId;
        this._renderBondDetail(container.querySelector('#cg-bond-detail'));
      },
      onLayoutChange: (posMap) => {
        this.data.starPositions = posMap;
        saveChatData(this.data);
        const rst = container.querySelector('#cg-reset-star-layout');
        if (rst) rst.style.display = this.starMap?.hasCustomLayout() ? '' : 'none';
      },
    });
    this.starMap.setData(this._getStarMapChars(), this.starSelectedId);
    this._renderBondDetail(container.querySelector('#cg-bond-detail'));
  }

  _getStarMapChars() {
    const all = Array.isArray(this.data?.characters) ? this.data.characters : [];
    if (!this.starHideInactive) return all;
    const filtered = all.filter(c => c && (c.isUser || c.id === 'user' || (!isCharacterDead(c) && !isCharacterArchived(c))));
    return filtered.length ? filtered : all;
  }

  _renderBondDetail(panelEl) {
    if (!panelEl) return;
    const chars = this.data.characters;
    const active = chars.find(c => c.id === this.starSelectedId) || chars[0];
    if (!active) { panelEl.innerHTML = '<div class="cg-empty-state">暂无角色星辰数据</div>'; return; }

    const isOverview = !this.starSelectedId;
    const monogram = (active.name || '?').slice(0, 1);

    panelEl.innerHTML = `
      <div class="cg-bond-head">
        <div class="cg-bond-who">
          <div class="cg-bond-who-avatar">${active.avatar ? buildMediaImgAttrs(active.avatar, active.name) : esc(monogram)}</div>
          <div>
            <div style="font-weight:700;color:var(--cg-gold);font-size:1.02em;">
              ${isOverview ? `全星海 · 预览「${esc(active.name)}」` : `${esc(active.name)} 的羁绊星轨`}
            </div>
            <div style="font-size:0.77em;color:var(--cg-text-muted);">已记录 ${active.bonds?.length || 0} 条关系</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <select class="cg-select" id="cg-star-char-select" style="width:auto;padding:4px 9px;font-size:0.82em;">
            ${chars.map(c => `<option value="${esc(c.id)}" ${c.id === active.id ? 'selected' : ''}>${c.isUser ? '✦ ' : (isCharacterDead(c) ? '⚰ ' : (isCharacterArchived(c) ? '📦 ' : ''))}${esc(c.name)}</option>`).join('')}
          </select>
          ${chars.some(c => isCharacterDead(c) || isCharacterArchived(c)) ? `<button class="cg-btn cg-btn-sm${this.starHideInactive ? ' cg-btn-primary' : ''}" id="cg-toggle-star-inactive" title="在 3D 星图中隐藏或显示已故与已归档角色">${this.starHideInactive ? '👁 显全部' : '◌ 隐退场'}</button>` : ''}
          <button class="cg-btn cg-btn-sm" id="cg-reset-star-layout" style="${this.starMap?.hasCustomLayout() ? '' : 'display:none;'}" title="恢复星辰默认排布与视角">↺ 复位星位</button>
          <button class="cg-btn cg-btn-sm" id="cg-sync-card-bonds" title="立即将星辉典籍中的所有好恶感数值覆写到角色卡自带变量（以典籍为准）">⇄ 校正卡内好感</button>
          <button class="cg-btn cg-btn-primary" id="cg-add-bond">＋ 添加关系</button>
        </div>
      </div>
      ${active.bonds?.length ? `
        <div class="cg-bond-list">
          ${active.bonds.map((b, idx) => `
            <div class="cg-bond-card">
              <div class="cg-bond-card-top">
                <button class="cg-bond-target-btn" data-fly-id="${esc(b.targetId || '')}" data-fly-name="${esc(b.targetName)}">
                  <span>✦</span><span>${esc(b.targetName)}</span>${(() => {
                    const bk = String(b.targetName || b.targetId || '').trim();
                    const bd = this.lastSyncDiff?.chars?.[active.id]?.bonds?.[bk];
                    if (!bd) return '';
                    const tags = [];
                    if (bd.isNew) tags.push(renderPixelNewBadge('本轮新增关系', 'is-added is-bond'));
                    if (bd.affDelta > 0) tags.push(`<span class="cg-diff-tag is-up">好+${bd.affDelta}</span>`);
                    else if (bd.affDelta < 0) tags.push(`<span class="cg-diff-tag is-down">好${bd.affDelta}</span>`);
                    if (bd.hosDelta > 0) tags.push(`<span class="cg-diff-tag is-hos-up">恶+${bd.hosDelta}</span>`);
                    else if (bd.hosDelta < 0) tags.push(`<span class="cg-diff-tag is-new">恶${bd.hosDelta}</span>`);
                    for (const lv of (bd.brokenLocks || [])) tags.push(`<span class="cg-diff-tag is-unlock">🔓破${lv}锁</span>`);
                    return tags.join('');
                  })()}
                </button>
                <div style="display:flex;align-items:center;gap:5px;">
                  <span class="cg-rel-tag cg-rel-${esc(b.category || 'neutral')}">${esc(b.relation || REL_LABELS[b.category] || '相识')}</span>
                  <button class="cg-item-del" data-edit-bond="${idx}" title="编辑">✎</button>
                  <button class="cg-item-del" data-del-bond="${idx}" title="删除">✕</button>
                </div>
              </div>
              <div class="cg-meters">
                <div class="cg-meter-row">
                  <span class="cg-meter-label">好感</span>
                  <div class="cg-meter-track"><div class="cg-meter-fill-aff" style="width:${Math.min(100, Math.max(0, b.affinity || 0))}%"></div></div>
                  <span class="cg-meter-num" style="color:var(--cg-love-bright)">${b.affinity ?? 0}</span>
                </div>
                <div class="cg-meter-row">
                  <span class="cg-meter-label">恶感</span>
                  <div class="cg-meter-track"><div class="cg-meter-fill-hos" style="width:${Math.min(100, Math.max(0, b.hostility || 0))}%"></div></div>
                  <span class="cg-meter-num" style="color:var(--cg-enemy-bright)">${b.hostility ?? 0}</span>
                </div>
              </div>
              ${(() => {
                const emo = this.settings.emotion || DEFAULT_SETTINGS.emotion;
                const tChar = this.data.characters.find(x => (b.targetId && x.id === b.targetId) || (b.targetName && x.name === b.targetName)) || null;
                const chips = getBondEmotionBadges(b, active, tChar, emo);
                if (!chips.length) return '';
                return `<div class="cg-bond-chips-row">${chips.map(cp => `<div class="cg-bond-lock-chip ${cp.cls || ''}" title="${esc(cp.title || '')}">${esc(cp.text)}</div>`).join('')}</div>`;
              })()}
              <div class="cg-bond-comment">${b.comment ? `「${esc(b.comment)}」` : (b.isAutoMirror ? '<span class="cg-empty-text">（首轮对称自动补建，待下轮同步角色原声评价）</span>' : '<span class="cg-empty-text">暂无心理评价</span>')}</div>
              ${(() => {
                const tChar = this.data.characters.find(x => (b.targetId && x.id === b.targetId) || (b.targetName && x.name === b.targetName)) || null;
                if (!tChar || !Array.isArray(tChar.bonds)) return '';
                const rev = tChar.bonds.find(rb => rb && ((rb.targetId && rb.targetId === active.id) || (rb.targetName && rb.targetName === active.name))) || null;
                if (!rev) return '';
                const rAff = rev.affinity ?? 0;
                const rHos = rev.hostility ?? 0;
                const rRel = rev.relation || REL_LABELS[rev.category] || '相识';
                const rCmt = rev.comment ? `「${esc(rev.comment)}」` : (rev.isAutoMirror ? '<span class="cg-empty-text">待同步原声评价</span>' : '<span class="cg-empty-text">暂无评价</span>');
                return `
                  <div class="cg-bond-recip" data-fly-id="${esc(tChar.id)}" data-fly-name="${esc(tChar.name)}" title="点击切换到「${esc(tChar.name)}」视角">
                    <div class="cg-bond-recip-head">
                      <span class="cg-bond-recip-who">⇄ ${esc(tChar.name)} 视角 · <em>${esc(rRel)}</em></span>
                      <span class="cg-bond-recip-nums">
                        <span class="is-aff">好 ${rAff}</span>
                        <span class="is-hos">恶 ${rHos}</span>
                      </span>
                    </div>
                    <div class="cg-bond-recip-cmt">${rCmt}</div>
                  </div>
                `;
              })()}
              ${(() => {
                const ms = normalizeBondMilestones(b.milestones);
                if (!ms.length) return '';
                return `
                  <details class="cg-bond-timeline">
                    <summary>⏳ 演变时间线（${ms.length} 个关键节点）</summary>
                    <div class="cg-bond-tl-list">
                      ${ms.slice().reverse().map(m => `
                        <div class="cg-bond-tl-row">
                          <span class="cg-bond-tl-time">${esc(m.worldTime || formatDateTime(new Date(m.at || Date.now())).slice(5))}</span>
                          <span>${esc(m.text)}</span>
                        </div>
                      `).join('')}
                    </div>
                  </details>
                `;
              })()}
            </div>
          `).join('')}
        </div>
      ` : `<div class="cg-empty-state" style="padding:18px 8px;">「${esc(active.name)}」尚未记录羁绊连线。</div>`}
    `;

    panelEl.querySelector('#cg-star-char-select')?.addEventListener('change', (e) => {
      this.starSelectedId = e.target.value;
      this.starMap?.focusNode(this.starSelectedId, true);
      this._renderBondDetail(panelEl);
    });
    panelEl.querySelector('#cg-toggle-star-inactive')?.addEventListener('click', () => {
      this.starHideInactive = !this.starHideInactive;
      const vis = this._getStarMapChars();
      if (this.starSelectedId && !vis.some(c => c.id === this.starSelectedId)) {
        this.starSelectedId = vis[0]?.id || null;
      }
      this.starMap?.setData(vis, this.starSelectedId);
      this._renderBondDetail(panelEl);
    });
    panelEl.querySelector('#cg-reset-star-layout')?.addEventListener('click', () => {
      this.starMap?.resetLayout();
      showToast('已复位星图排布与视角');
    });
    panelEl.querySelector('#cg-sync-card-bonds')?.addEventListener('click', () => {
      this._openMvuProjectionModal();
    });
    panelEl.querySelector('#cg-add-bond')?.addEventListener('click', () => {
      this._openBondEditor(active, null, () => { this.starMap?.setData(this._getStarMapChars(), active.id); this._renderBondDetail(panelEl); });
    });
    panelEl.querySelectorAll('[data-fly-name]').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = chars.find(c => c.id === btn.dataset.flyId || c.name === btn.dataset.flyName);
        if (t) { this.starSelectedId = t.id; this.starMap?.focusNode(t.id, true); this._renderBondDetail(panelEl); }
        else showToast(`「${btn.dataset.flyName}」尚未建立独立星核`);
      });
    });
    panelEl.querySelectorAll('[data-edit-bond]').forEach(btn => {
      btn.addEventListener('click', () => {
        this._openBondEditor(active, Number(btn.dataset.editBond), () => { this.starMap?.setData(this._getStarMapChars(), active.id); this._renderBondDetail(panelEl); });
      });
    });
    panelEl.querySelectorAll('[data-del-bond]').forEach(btn => {
      btn.addEventListener('click', () => {
        active.bonds.splice(Number(btn.dataset.delBond), 1);
        saveChatData(this.data);
        this.starMap?.setData(this._getStarMapChars(), active.id);
        this._renderBondDetail(panelEl);
      });
    });
  }

  // =========================================================================
  // TAB 4: 人物日记
  // =========================================================================
  _renderDiaryTab(container, opts = {}) {
    if (this._isStandbyState()) { this._renderStandbyPane(container, '人物日记'); return; }
    const prevDiaryStripLeft = typeof opts.prevStripLeft === 'number' ? opts.prevStripLeft : (container?.querySelector('#cg-diary-strip')?.scrollLeft ?? null);
    const chars = this.data.characters;
    let active = chars.find(c => c.id === this.diaryCharId) || chars[1] || chars[0];
    this.diaryCharId = active?.id || 'user';

    const _cSub = getCreativeSubApi(this.settings);
    const engineHint = isCreativeSubApiReady(this.settings)
      ? `${_cSub._isDedicatedCreative ? '精修API' : '副API'} · ${_cSub.model}`
      : isPreviewMode()
        ? '预览演示'
        : (isMainApiUnlocked(this.settings) ? '主API（已授权）' : '主API（未解锁）');

    const diaries = [...(active?.diaries || [])].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

    container.innerHTML = `
      <div class="cg-char-strip" id="cg-diary-strip">
        ${chars.map((c, i) => this._renderCharPill(c, c.id === active?.id, i)).join('')}
      </div>
      <div class="cg-scroll-pane">
        <div class="cg-diary-composer">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:6px;">
            <span style="font-weight:700;color:var(--cg-gold);">✒ 为「${esc(active?.name || '')}」撰写私密日记</span>
            <span class="cg-badge">${esc(engineHint)}</span>
          </div>
          <div class="cg-mood-grid">
            ${DIARY_MOOD_PRESETS.map(m => `
              <button class="cg-mood-chip${this.diaryMoods.includes(m.id) ? ' is-selected' : ''}" data-mood="${m.id}" title="${esc(m.hint)}">${esc(m.label)}</button>
            `).join('')}
          </div>
          <div class="cg-form-grid">
            <div class="cg-field is-full">
              <label><span>日记方向 / 指定事件（选填）</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-diary-dir"', !!String(this.diaryDirection || '').trim(), '清空日记方向')}</span></label>
              <textarea class="cg-textarea" id="cg-diary-dir" rows="2" placeholder="留空则结合最近剧情自由发挥...">${esc(this.diaryDirection)}</textarea>
            </div>
            <div class="cg-field">
              <label><span>日期 / 天气落款（选填）</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-diary-date"', !!String(this.diaryDateLabel || '').trim(), '恢复自动推断（清空）')}</span></label>
              <input class="cg-input" id="cg-diary-date" value="${esc(this.diaryDateLabel)}" placeholder="留空自动推断"/>
            </div>
            <div class="cg-field">
              <label><span>目标字数</span><span class="cg-val-group"><span class="cg-val-chip" id="cg-diary-wc-val">约 ${this.diaryWordCount} 字</span>${resetMiniBtnHtml('id="rst-diary-wc"', Number(this.diaryWordCount) !== DEFAULT_WORD_LIMITS.diary, `恢复默认（${DEFAULT_WORD_LIMITS.diary} 字）`)}</span></label>
              <div class="cg-range-row">
                <input class="cg-range" type="range" id="cg-diary-wc" min="100" max="3000" step="50" value="${Math.min(3000, Math.max(100, this.diaryWordCount))}"/>
                <input class="cg-input cg-num-mini" type="number" id="cg-diary-wc-num" min="100" max="3000" step="50" value="${this.diaryWordCount}"/>
              </div>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;margin-top:11px;">
            <button class="cg-btn cg-btn-primary" id="cg-diary-gen" ${this.isDiaryGenerating ? 'disabled' : ''}>
              ${this.isDiaryGenerating ? '⏳ 撰写中…' : '✦ 生成人物日记'}
            </button>
          </div>
        </div>

        <div class="cg-section-title cg-diary-head-bar">
          <span>📖 已封存的日记（${diaries.length} 篇${diaries.filter(x => x.wbRecall).length ? ` · 🌿 ${diaries.filter(x => x.wbRecall).length} 篇绿灯入书` : ''}）</span>
          <div class="cg-inline-row" style="gap:5px;">
            ${diaries.length ? '<button type="button" class="cg-btn cg-btn-sm" id="cg-diary-export-one" title="导出当前角色全部日记为 Markdown 手账">⬇ 导出本角色 MD</button>' : ''}
            ${chars.some(x => x.diaries?.length) ? '<button type="button" class="cg-btn cg-btn-sm" id="cg-diary-export-all" title="导出全角色所有日记为整本 Markdown 手账">📚 导出全员 MD</button>' : ''}
          </div>
        </div>
        <div class="cg-diary-list">
          ${diaries.length ? diaries.map(d => {
            const tags = (d.moods || []).map(id => DIARY_MOOD_PRESETS.find(x => x.id === id)?.label || id);
            return `
              <article class="cg-diary-entry">
                <div class="cg-diary-entry-head">
                  <div>
                    <h4 class="cg-diary-title">${d.pinned ? '📌 ' : ''}${esc(d.title)}</h4>
                    <div class="cg-diary-meta">
                      <span>${esc(d.dateLabel || d.createdAt)}</span>
                      <span>·</span>
                      <span>约 ${(d.content || '').replace(/\s/g, '').length} 字</span>
                      ${tags.map(t => `<span class="cg-card-badge">${esc(t)}</span>`).join('')}
                    </div>
                  </div>
                  <div style="display:flex;gap:5px;flex-shrink:0;flex-wrap:wrap;justify-content:flex-end;">
                    <button class="cg-card-btn${d.wbRecall ? ' is-recall-on' : ''}" data-recall-diary="${esc(d.id)}" title="${d.wbRecall ? `已标记为绿灯回忆条目（关键词：${esc(d.wbKeywords || `${active.name} / 标题`)}），点击修改或取消` : '标记为世界书绿灯回忆条目（平时 0 Token，提到关键词才注入主 AI）'}">${d.wbRecall ? '🌿 已入书' : '🌿 入书'}</button>
                    <button class="cg-card-btn" data-pin-diary="${esc(d.id)}">${d.pinned ? '取消置顶' : '置顶'}</button>
                    <button class="cg-card-btn" data-copy-diary="${esc(d.id)}">复制</button>
                    <button class="cg-card-btn cg-card-btn-danger" data-del-diary="${esc(d.id)}">删</button>
                  </div>
                </div>
                <div class="cg-diary-content">${esc(d.content)}</div>
                ${(() => {
                  const comments = Array.isArray(d.comments) ? d.comments.slice(0, 5) : [];
                  const isBusy = this.generatingCommentDiaryId === d.id;
                  const relatedCnt = getRelatedCommenters(active, chars).length;
                  return `
                    <div class="cg-diary-comments">
                      <div class="cg-diary-comments-head">
                        <span>💬 亲友评论 / 吐槽（${comments.length} / 5）</span>
                        <div class="cg-diary-comments-acts">
                          ${relatedCnt ? `<button type="button" class="cg-card-btn" data-gen-comments="${esc(d.id)}" ${isBusy ? 'disabled' : ''}>${isBusy ? '⏳ 生成中…' : (comments.length ? '↻ 换一批评论' : '✦ 生成评论')}</button>` : ''}
                          ${comments.length < 5 ? `<button type="button" class="cg-card-btn" data-add-comment="${esc(d.id)}">＋ 写评论</button>` : ''}
                        </div>
                      </div>
                      ${comments.length ? `
                        <div class="cg-diary-comment-list">
                          ${comments.map(cm => {
                            const cmChar = chars.find(x => (cm.authorId && x.id === cm.authorId) || x.name === cm.authorName);
                            const av = cmChar?.avatar || '';
                            const mono = (cm.authorName || '?').slice(0, 1);
                            const cat = cm.category || 'neutral';
                            return `
                              <div class="cg-diary-comment-item cat-${esc(cat)}">
                                <span class="cg-dcm-avatar">${av ? buildMediaImgAttrs(av, cm.authorName) : esc(mono)}</span>
                                <div class="cg-dcm-body">
                                  <div class="cg-dcm-meta">
                                    <span class="cg-dcm-author">${esc(cm.authorName)}</span>
                                    ${cm.relation ? `<span class="cg-card-badge">${esc(cm.relation)}</span>` : ''}
                                    ${cm.timeLabel ? `<span class="cg-dcm-time">${esc(cm.timeLabel)}</span>` : ''}
                                    <button type="button" class="cg-item-del" data-del-comment="${esc(d.id)}" data-comment-id="${esc(cm.id)}" title="删除此条评论">✕</button>
                                  </div>
                                  <div class="cg-dcm-text">「${esc(cm.content)}」</div>
                                </div>
                              </div>
                            `;
                          }).join('')}
                        </div>
                      ` : `<div class="cg-dcm-empty">${relatedCnt ? '还没有人翻到这篇日记，可点击「生成评论」随机邀请 1–5 位相关角色吐槽。' : '暂无关联角色可参与评论，可先在羁绊星图添加关系或手动写一条。'}</div>`}
                    </div>
                  `;
                })()}
              </article>
            `;
          }).join('') : `<div class="cg-empty-state">「${esc(active?.name || '')}」的日记本还是空白的。</div>`}
        </div>
      </div>
    `;

    syncAllRangeFills(container);

    const diaryStripEl = container.querySelector('#cg-diary-strip');
    if (diaryStripEl) {
      centerActiveInScrollBar(diaryStripEl, '.cg-char-pill.is-active', {
        prevScrollLeft: prevDiaryStripLeft,
        smooth: !!opts.smoothCenterStrip,
      });
    }
    container.querySelectorAll('#cg-diary-strip .cg-char-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = chars[Number(btn.dataset.idx)].id;
        const curStrip = container.querySelector('#cg-diary-strip');
        if (targetId === this.diaryCharId) {
          centerActiveInScrollBar(curStrip, '.cg-char-pill.is-active', { smooth: true });
          return;
        }
        const keepLeft = curStrip ? curStrip.scrollLeft : 0;
        this.diaryCharId = targetId;
        this._renderDiaryTab(container, { prevStripLeft: keepLeft, smoothCenterStrip: true });
      });
    });
    container.querySelectorAll('.cg-mood-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const id = chip.dataset.mood;
        this.diaryMoods = this.diaryMoods.includes(id) ? this.diaryMoods.filter(x => x !== id) : [...this.diaryMoods, id];
        chip.classList.toggle('is-selected');
      });
    });

    const wcEl = container.querySelector('#cg-diary-wc');
    const wcNum = container.querySelector('#cg-diary-wc-num');
    const wcVal = container.querySelector('#cg-diary-wc-val');
    const syncWc = (v) => {
      const n = Math.max(100, Math.min(3000, Math.round(Number(v) || 500)));
      this.diaryWordCount = n;
      this.settings.wordLimits.diary = n;
      saveSettings(this.settings);
      if (wcEl) { wcEl.value = String(n); updateRangeFill(wcEl); }
      if (wcNum) wcNum.value = String(n);
      if (wcVal) wcVal.textContent = `约 ${n} 字`;
      setResetDirty(container, '#rst-diary-wc', n !== DEFAULT_WORD_LIMITS.diary);
    };
    container.querySelector('#cg-diary-dir')?.addEventListener('input', (e) => {
      this.diaryDirection = e.target.value;
      setResetDirty(container, '#rst-diary-dir', !!this.diaryDirection.trim());
    });
    container.querySelector('#cg-diary-date')?.addEventListener('input', (e) => {
      this.diaryDateLabel = e.target.value;
      setResetDirty(container, '#rst-diary-date', !!this.diaryDateLabel.trim());
    });
    container.querySelector('#rst-diary-dir')?.addEventListener('click', () => {
      this.diaryDirection = '';
      const el = container.querySelector('#cg-diary-dir');
      if (el) el.value = '';
      setResetDirty(container, '#rst-diary-dir', false);
    });
    container.querySelector('#rst-diary-date')?.addEventListener('click', () => {
      this.diaryDateLabel = '';
      const el = container.querySelector('#cg-diary-date');
      if (el) el.value = '';
      setResetDirty(container, '#rst-diary-date', false);
    });
    container.querySelector('#rst-diary-wc')?.addEventListener('click', () => {
      syncWc(DEFAULT_WORD_LIMITS.diary);
      showToast(`日记目标字数已恢复默认（${DEFAULT_WORD_LIMITS.diary} 字）`);
    });
    wcEl?.addEventListener('input', () => syncWc(wcEl.value));
    wcNum?.addEventListener('change', () => syncWc(wcNum.value));

    container.querySelector('#cg-diary-gen')?.addEventListener('click', async () => {
      if (this.isDiaryGenerating || !active) return;
      this.isDiaryGenerating = true;
      this._renderDiaryTab(container);
      try {
        const entry = await generateCharacterDiary({
          character: active, allCharacters: this.data.characters, moods: this.diaryMoods, direction: this.diaryDirection,
          wordCount: this.diaryWordCount, dateLabel: this.diaryDateLabel, settings: this.settings,
        });
        active.diaries = [entry, ...(active.diaries || [])];
        saveChatData(this.data);
        showToast(`已生成《${entry.title}》${entry.comments?.length ? `（附 ${entry.comments.length} 条亲友评论）` : ''}`);
      } catch (err) {
        showToast(err.message || '日记生成失败', true, 3600);
      } finally {
        this.isDiaryGenerating = false;
        if (this.activeTab === 'diary') this._renderDiaryTab(container);
      }
    });

    hydrateMediaElements(container);
    const downloadMd = (filename, content) => {
      const doc = getHostDoc();
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    };
    container.querySelector('#cg-diary-export-one')?.addEventListener('click', () => {
      if (!active?.diaries?.length) return;
      const md = formatDiariesToMarkdown(this.data.characters, { onlyCharId: active.id, moodPresets: DIARY_MOOD_PRESETS, chatTitle: getSTContext()?.name2 || '' });
      downloadMd(`日记手账-${active.name}-${Date.now()}.md`, md);
      showToast(`已导出「${active.name}」的 Markdown 日记手账`);
    });
    container.querySelector('#cg-diary-export-all')?.addEventListener('click', () => {
      const md = formatDiariesToMarkdown(this.data.characters, { moodPresets: DIARY_MOOD_PRESETS, chatTitle: getSTContext()?.name2 || '' });
      downloadMd(`星辉典籍-全员日记手账-${Date.now()}.md`, md);
      showToast('已导出全员 Markdown 日记手账');
    });
    container.querySelectorAll('[data-recall-diary]').forEach(btn => {
      btn.addEventListener('click', () => {
        const diaryId = btn.dataset.recallDiary;
        const ownerId = active.id;
        const t = (active.diaries || []).find(x => x.id === diaryId);
        if (!t) return;
        const isWbChan = this.settings?.inject?.channel === 'worldbook';
        this._openSubModal({
          title: `🌿 绿灯回忆入书 · 《${t.title || '无题'}》`,
          saveLabel: '保存设置',
          bodyHtml: `
            <div class="cg-form-grid">
              <div class="cg-field is-full">
                <label class="cg-check">
                  <input type="checkbox" name="wb_on" ${t.wbRecall ? 'checked' : 'checked'}/>
                  <span>将此篇日记投影为世界书<b>绿灯回忆条目</b>（<code>【星辉】回忆·${esc(active.name)}</code>，平时 0 Token，提到关键词才激活）</span>
                </label>
              </div>
              <div class="cg-field is-full">
                <label>触发关键词（顿号 / 逗号分隔；留空默认使用「标题 + 角色名与别名」）</label>
                <input class="cg-input" name="wb_keys" value="${esc(t.wbKeywords || '')}" placeholder="例如：雨夜约定、旧怀表、${esc(active.name)}"/>
              </div>
              ${t.wbRecall ? '<div class="cg-field is-full"><div class="cg-hint-line" style="margin:0;">提示：取消勾选上方复选框后点保存，即可移出绿灯回忆条目。</div></div>' : ''}
              ${!isWbChan ? '<div class="cg-field is-full"><div class="cg-hint-line" style="margin:0;color:#ffe2a8;">⚠ 当前注入通道不是「标准世界书 ✦」，标记会先保留；切到标准世界书通道后将自动同步生成绿灯条目。</div></div>' : ''}
            </div>
          `,
          onSave: (modal) => {
            const liveOwner = this.data.characters.find(x => x.id === ownerId);
            const liveDiary = liveOwner?.diaries?.find(x => x.id === diaryId);
            if (!liveDiary) return;
            const on = !!modal.querySelector('[name="wb_on"]')?.checked;
            const keys = modal.querySelector('[name="wb_keys"]')?.value.trim() || '';
            liveDiary.wbRecall = on;
            liveDiary.wbKeywords = keys;
            saveChatData(this.data);
            syncMVUPromptInjection(this.settings, this.data);
            this._renderDiaryTab(container);
            showToast(on ? `🌿 已标记《${liveDiary.title}》为绿灯回忆条目` : `已取消《${liveDiary.title}》的绿灯入书`);
          },
        });
      });
    });
    container.querySelectorAll('[data-pin-diary]').forEach(btn => {
      btn.addEventListener('click', () => {
        const t = active.diaries.find(x => x.id === btn.dataset.pinDiary);
        if (t) { t.pinned = !t.pinned; saveChatData(this.data); this._renderDiaryTab(container); }
      });
    });
    container.querySelectorAll('[data-copy-diary]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const t = active.diaries.find(x => x.id === btn.dataset.copyDiary);
        if (!t) return;
        const ok = await copyTextSafe(`《${t.title}》\n${t.dateLabel}\n\n${t.content}`);
        showToast(ok ? '已复制日记' : '复制失败，请手动选中复制', !ok);
      });
    });
    container.querySelectorAll('[data-del-diary]').forEach(btn => {
      btn.addEventListener('click', () => {
        const diaryId = btn.dataset.delDiary;
        const ownerId = active.id;
        this._confirmAction({
          title: '删除这篇日记？',
          message: '确定删除这篇已封存的私密日记及其评论吗？',
          confirmLabel: '确认删除',
          danger: true,
          onConfirm: () => {
            const liveOwner = this.data.characters.find(x => x.id === ownerId);
            if (!liveOwner) return;
            liveOwner.diaries = (liveOwner.diaries || []).filter(x => x.id !== diaryId);
            saveChatData(this.data);
            this._renderDiaryTab(container);
            showToast('已删除日记');
          },
        });
      });
    });
    container.querySelectorAll('[data-gen-comments]').forEach(btn => {
      btn.addEventListener('click', async () => {
        if (this.generatingCommentDiaryId) return;
        const diary = active.diaries.find(x => x.id === btn.dataset.genComments);
        if (!diary) return;
        this.generatingCommentDiaryId = diary.id;
        const sc = container.querySelector('.cg-scroll-pane');
        const prevTop = sc ? sc.scrollTop : 0;
        this._renderDiaryTab(container);
        try {
          const list = await generateDiaryComments({
            diary, character: active, allCharacters: this.data.characters, settings: this.settings,
          });
          diary.comments = list.slice(0, 5);
          saveChatData(this.data);
          showToast(list.length ? `已生成 ${list.length} 条角色评论` : '暂无可参与评论的关联角色');
        } catch (err) {
          showToast(err.message || '评论生成失败', true);
        } finally {
          this.generatingCommentDiaryId = null;
          if (this.activeTab === 'diary') {
            this._renderDiaryTab(container);
            const nextSc = container.querySelector('.cg-scroll-pane');
            if (nextSc) nextSc.scrollTop = prevTop;
          }
        }
      });
    });
    container.querySelectorAll('[data-add-comment]').forEach(btn => {
      btn.addEventListener('click', () => {
        const diary = active.diaries.find(x => x.id === btn.dataset.addComment);
        if (!diary) return;
        diary.comments = Array.isArray(diary.comments) ? diary.comments.slice(0, 5) : [];
        if (diary.comments.length >= 5) { showToast('每篇日记最多保留 5 条评论', true); return; }
        const relList = getRelatedCommenters(active, chars);
        this._openSubModal({
          title: `为《${diary.title}》补充评论`,
          bodyHtml: `
            <div class="cg-form-grid">
              <div class="cg-field">
                <label>评论角色 *</label>
                ${relList.length ? `
                  <select class="cg-select" name="cm_author_sel">
                    ${relList.map(r => `<option value="${esc(r.name)}">${esc(r.name)}（${esc(r.relation || '相识')}）</option>`).join('')}
                    <option value="__custom__">手动输入其他角色…</option>
                  </select>
                ` : '<input class="cg-input" name="cm_author" placeholder="角色姓名"/>'}
              </div>
              <div class="cg-field" id="cg-cm-custom-wrap" style="${relList.length ? 'display:none;' : ''}">
                <label>自定义姓名</label>
                <input class="cg-input" name="cm_author_custom" placeholder="输入姓名"/>
              </div>
              <div class="cg-field">
                <label>批注时间 / 标签</label>
                <input class="cg-input" name="cm_time" value="页边批注" placeholder="如：深夜翻到 / 次日清晨"/>
              </div>
              <div class="cg-field is-full">
                <label>评论 / 吐槽内容 *</label>
                <textarea class="cg-textarea" name="cm_text" rows="3" placeholder="第一人称简短评论或吐槽…"></textarea>
              </div>
            </div>
          `,
          onSave: (modal) => {
            const sel = modal.querySelector('[name="cm_author_sel"]');
            let authorName = '';
            if (sel) {
              authorName = sel.value === '__custom__'
                ? (modal.querySelector('[name="cm_author_custom"]')?.value.trim() || '')
                : sel.value;
            } else {
              authorName = modal.querySelector('[name="cm_author"]')?.value.trim() || '';
            }
            const text = modal.querySelector('[name="cm_text"]')?.value.trim() || '';
            if (!authorName || !text) { showToast('请填写角色名与评论内容', true); return false; }
            const liveOwner = this.data.characters.find(x => x.id === active.id);
            const liveDiary = liveOwner?.diaries?.find(x => x.id === diary.id);
            if (!liveDiary) { showToast('原日记已不存在，未能保存评论', true); return; }
            liveDiary.comments = Array.isArray(liveDiary.comments) ? liveDiary.comments : [];
            const matched = relList.find(r => r.name === authorName);
            liveDiary.comments.push({
              id: `dcm_${Date.now().toString(36)}`,
              authorId: matched?.id || '',
              authorName,
              relation: matched?.relation || '相识',
              category: matched?.category || 'neutral',
              content: text,
              timeLabel: modal.querySelector('[name="cm_time"]')?.value.trim() || '页边批注',
            });
            liveDiary.comments = liveDiary.comments.slice(0, 5);
            saveChatData(this.data);
            this._renderDiaryTab(container);
            showToast(`已添加「${authorName}」的评论`);
          },
        });
        const selEl = this.subModal?.querySelector?.('[name="cm_author_sel"]');
        const cwEl = this.subModal?.querySelector?.('#cg-cm-custom-wrap');
        selEl?.addEventListener('change', () => {
          if (cwEl) cwEl.style.display = selEl.value === '__custom__' ? '' : 'none';
        });
      });
    });
    container.querySelectorAll('[data-del-comment]').forEach(btn => {
      btn.addEventListener('click', () => {
        const diary = active.diaries.find(x => x.id === btn.dataset.delComment);
        if (!diary || !Array.isArray(diary.comments)) return;
        diary.comments = diary.comments.filter(x => x.id !== btn.dataset.commentId);
        saveChatData(this.data);
        const sc = container.querySelector('.cg-scroll-pane');
        const prevTop = sc ? sc.scrollTop : 0;
        this._renderDiaryTab(container);
        const nextSc = container.querySelector('.cg-scroll-pane');
        if (nextSc) nextSc.scrollTop = prevTop;
      });
    });
  }

  // =========================================================================
  // TAB 5: 设置中心（极简折叠隐藏 + 极简细线滑块，无多余杂项）
  // =========================================================================
  // =========================================================================
  // ♡ 情感规则（外挂世界书模式 · 与设置中心注入完全分离 · v1.3.4）
  // =========================================================================
  _renderEmotionTab(container) {
    const emo = this.settings.emotion || (this.settings.emotion = { ...DEFAULT_SETTINGS.emotion });
    if (!emo.affinityLockConditions || typeof emo.affinityLockConditions !== 'object') {
      emo.affinityLockConditions = { ...DEFAULT_AFFINITY_LOCK_CONDITIONS };
    }
    const isOn = !!emo.enabled;
    const preview = buildEmotionRulePayload({ data: this.data, settings: this.settings, ctx: getSTContext(), forSubApi: false });
    const ert = getEmotionRuntimeStats();
    const irt = getInjectRuntimeStats();
    const lockStat = countLockedBonds(this.data, emo);
    const tplList = Object.values(EMOTION_RULE_TEMPLATES);
    const threshold = Math.max(0, Math.min(99, Math.round(Number(emo.hostilityLockThreshold ?? 20))));
    const affThreshold = Math.max(20, Math.min(90, Math.round(Number(emo.affinityLockThreshold ?? 50))));
    const ratio = Math.max(1, Math.min(6, Math.round(Number(emo.icebreakRatio ?? 3))));
    const cap50 = Math.max(10, Math.min(95, Math.round(Number(emo.hostilityCapAfter50 ?? 50))));
    const cap80 = Math.max(50, Math.min(99, Math.round(Number(emo.hostilityCapAfter80 ?? 90))));
    const colBelow = Math.max(10, Math.min(75, Math.round(Number(emo.collapseBelowAffinity ?? 50))));
    const colDiff = Math.max(10, Math.min(80, Math.round(Number(emo.collapseDiffThreshold ?? 30))));
    const colMult = Math.max(1.5, Math.min(5, Number(emo.collapseMultiplier ?? 2)));
    const ssOn = emo.sameSexCapEnabled !== false;
    const ssVal = Math.max(50, Math.min(99, Math.round(Number(emo.sameSexCapValue ?? 80))));
    const affLocksOn = emo.enableAffinityLocks !== false;
    const maxHosDrop = Math.max(0, Math.min(30, Math.round(Number(emo.maxHosDropPerTurn ?? 0))));
    const pathoMode = emo.pathologicalTriggerMode === 'single' ? 'single' : 'mutual';

    const affTicks = [0, ...EMOTION_RULE_TIERS];
    const hosTicks = [0, ...EMOTION_RULE_TIERS];

    container.innerHTML = `
      <div class="cg-scroll-pane">
        <!-- 顶部全局启停横幅（主动开启/关闭·默认关闭省流） -->
        <div class="cg-emo-hero${isOn ? '' : ' is-off'}">
          <div class="cg-emo-hero-info">
            <div class="cg-emo-hero-title">
              <span>♡ 情感规则 · 外挂世界书</span>
              <span class="cg-badge" id="emo-tpl-badge">${esc(preview.stats.templateLabel)}</span>
              ${isOn ? `<span class="cg-inj-save-pill">全局生效中</span>` : `<span class="cg-badge" style="opacity:.72;">已省流关闭</span>`}
            </div>
            <div class="cg-emo-hero-sub">
              类似常驻外挂世界书：生成正文前自动注入思维链，<strong>独立走主 API / 副 API</strong>（与「设置中心 → 典籍注入」完全分开）。内置<strong>防漏记补录、亲友基础好感（名分≠高好感）、双向封锁、六道好感锁、崩塌加速、双 90 病态 98 死锁与同性上限</strong>。关闭即 <strong>0 Token</strong>。
            </div>
          </div>
          <button type="button" class="cg-emo-master-btn${isOn ? ' is-on' : ''}" id="emo-master-toggle">
            <span class="cg-emo-master-dot"></span>
            <span>${isOn ? '● 已开启（点击关闭省流）' : '○ 已关闭（点击主动开启）'}</span>
          </button>
        </div>

        <!-- 实时状态仪表盘 -->
        <div class="cg-inj-diag" style="margin-top:0;">
          <div class="cg-inj-stat">
            <div class="cg-inj-stat-lbl">预计注入 Token</div>
            <div class="cg-inj-stat-val${isOn ? '' : ' is-save'}" id="emo-stat-tok">${isOn ? `~${preview.stats.estTokens}` : '0（已关）'}</div>
          </div>
          <div class="cg-inj-stat">
            <div class="cg-inj-stat-lbl">恶锁 / 护盾 / 病态</div>
            <div class="cg-inj-stat-val" style="color:${lockStat.pathoCount ? '#f5a8ff' : (lockStat.locked ? 'var(--cg-enemy-bright)' : '#84e6b4')};" id="emo-stat-lock">${lockStat.locked} / ${lockStat.shieldCount} / ${lockStat.pathoCount}</div>
          </div>
          <div class="cg-inj-stat">
            <div class="cg-inj-stat-lbl">主 API / 副 API 读取</div>
            <div class="cg-inj-stat-val is-ok">${ert.mainInterceptCount} / ${ert.subInjectCount} 次</div>
          </div>
          <div class="cg-inj-stat">
            <div class="cg-inj-stat-lbl">硬校验拦截 / 覆写</div>
            <div class="cg-inj-stat-val is-save">${ert.lastGuardIntercepts} / ${ert.lastHostOverrideCount}</div>
          </div>
        </div>

        <!-- 快捷操作条 -->
        <div class="cg-check-row" style="margin-bottom:12px;">
          <button type="button" class="cg-btn cg-btn-primary" id="emo-btn-preview">👁 预览注入文本 &amp; Token</button>
          <button type="button" class="cg-btn" id="emo-btn-export-wb" title="按《真实扮演角色心理模型》同款 SillyTavern 世界书格式导出 .json">📤 导出世界书 JSON</button>
          <button type="button" class="cg-btn" id="emo-btn-zero-all" title="手动将当前聊天所有角色的好感度与已破好感锁归 0（保留恶感）">↺ 全员好感归 0</button>
          <button type="button" class="cg-btn cg-btn-danger" id="emo-btn-zero-both" title="手动将当前聊天所有角色的好感、恶感与全部锁印归 0">↺ 好恶感全归 0</button>
          <button type="button" class="cg-btn" id="emo-btn-override-now" title="立即将典籍内当前好感/恶感写入宿主 stat_data 对应角色键（自动跳过关系网子树防误改）">⚡ 立即覆写角色卡变量</button>
          <button type="button" class="cg-btn" id="emo-btn-reset-all" title="将全部情感参数、滑块与六道好感锁契机恢复默认（保留总开关）">↺ 恢复情感默认参数</button>
        </div>

        <div class="cg-settings-grid${isOn ? '' : ' cg-emo-off-dim'}">

          <!-- A. 三套内置严格模板 -->
          <details class="cg-fold" ${this._foldAttr('emo-tpl', true)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">✦ 内置严格情感模板（三选一 · 可自由编辑）</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="emo-sum-tpl">${esc(preview.stats.templateLabel)} · 恶&gt;${threshold} / 好≥${affThreshold} · ${ratio}:1</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-emo-tpl-grid">
                ${tplList.map(t => `
                  <button type="button" class="cg-emo-tpl-card${emo.templateId === t.id ? ' is-active' : ''}" data-emo-tpl="${esc(t.id)}">
                    <div class="cg-emo-tpl-head">
                      <span>${emo.templateId === t.id ? '✓ ' : ''}${esc(t.label)}</span>
                      <span class="cg-badge">${esc(t.badge)}</span>
                    </div>
                    <div class="cg-emo-tpl-desc">${esc(t.desc)}</div>
                  </button>
                `).join('')}
              </div>

              <!-- 十一档刻度速查标尺 -->
              <div class="cg-emo-ruler-wrap">
                <div class="cg-emo-ruler-row">
                  <span class="cg-emo-ruler-lbl is-aff">好感</span>
                  ${affTicks.map(v => {
                    const isGate = affLocksOn && AFFINITY_LOCK_STAGES.includes(v);
                    const isCap = ssOn && v === ssVal;
                    const cls = isGate ? ' is-aff-lock' : (isCap ? ' is-aff-cap' : '');
                    const icon = isGate ? '🔑' : '';
                    const tip = isGate
                      ? `好感锁 ${v}${isCap ? `（同时为同性上限 ${ssVal}）` : ''}：需达成契机方可继续突破`
                      : (isCap ? `同性好感上限 ${ssVal}` : '');
                    return `<span class="cg-emo-tick is-aff${cls}" title="${esc(tip)}">${v}${icon}</span>`;
                  }).join('')}
                </div>
                <div class="cg-emo-ruler-row">
                  <span class="cg-emo-ruler-lbl is-hos">恶感</span>
                  ${hosTicks.map(v => `<span class="cg-emo-tick is-hos${v > threshold ? ' is-lock' : ''}" title="${v > threshold ? '超过恶感封锁阈值，锁死好感增长直至归 0' : ''}">${v}${v > threshold ? '🔒' : ''}</span>`).join('')}
                </div>
              </div>
              <div class="cg-hint-line">
                初始规则：<strong>陌生初见归 0</strong>；<strong>前楼漏记补录</strong>自动回溯前文不机械归 0；<strong>亲人/朋友</strong>按真实感情给基础好感；<strong>⚠️ 夫妻/恋人等名分 ≠ 必然高好感</strong>（联姻/契约/强迫/冷战可低至 0~20 甚至高恶感）。
              </div>
            </div>
          </details>

          <!-- B. 独立注入设置 -->
          <details class="cg-fold" ${this._foldAttr('emo-inj', true)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">⚡ 独立注入通道（与上方典籍注入完全分开）</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="emo-sum-inj">主API:${emo.injectMainApi ? '开' : '关'} · 副API:${emo.injectSubApi ? '开' : '关'}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-inj-banner" style="margin-top:10px;">
                <span>💡 即使「设置中心 → ⚡ 典籍注入与省 Token」<strong>完全关闭</strong>，此处的情感规则依然可以独立生效。</span>
                <span style="color:var(--cg-gold);font-weight:600;">通道：${esc(irt.channelBound || '待挂载')}</span>
              </div>
              <div class="cg-emo-split">
                <div class="cg-emo-chan-box${emo.injectMainApi ? ' is-on' : ''}" id="emo-box-main">
                  <div class="cg-emo-chan-head">
                    <span>📖 主 API 注入（正文前读取）</span>
                    <label class="cg-check" style="font-size:0.9em;">
                      <input type="checkbox" id="emo-injectMainApi" ${emo.injectMainApi ? 'checked' : ''}/><span>启用</span>
                    </label>
                  </div>
                  <div class="cg-field">
                    <label>注入方式</label>
                    <select class="cg-select" id="emo-mainChannel">
                      <option value="hook" ${emo.mainChannel === 'hook' ? 'selected' : ''}>底层 makeLast 双通道拦截（推荐·似世界书）</option>
                      <option value="extension_prompt" ${emo.mainChannel === 'extension_prompt' ? 'selected' : ''}>独立原生扩展槽位（兜底）</option>
                    </select>
                  </div>
                  <div class="cg-field">
                    <label>插入位置</label>
                    <select class="cg-select" id="emo-mainPosition">
                      <option value="depth" ${emo.mainPosition === 'depth' ? 'selected' : ''}>对话内深度 @D（默认 depth:1，对齐心理模型）</option>
                      <option value="tail" ${emo.mainPosition === 'tail' ? 'selected' : ''}>末尾锚点（Prefill 之前）</option>
                      <option value="top" ${emo.mainPosition === 'top' ? 'selected' : ''}>顶部系统提示</option>
                    </select>
                  </div>
                  <div class="cg-field" id="emo-depth-wrap" style="${emo.mainPosition === 'depth' ? '' : 'display:none;'}">
                    <label><span>插入深度 @D（支持 0）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-emoDepth">${emo.mainDepth}</span>${resetMiniBtnHtml('data-emo-rst="mainDepth"', Number(emo.mainDepth) !== DEFAULT_SETTINGS.emotion.mainDepth, `恢复默认（${DEFAULT_SETTINGS.emotion.mainDepth}）`)}</span></label>
                    <input class="cg-range" type="range" id="emo-mainDepth" min="0" max="12" step="1" value="${emo.mainDepth}"/>
                  </div>
                  <div class="cg-check-row" style="gap:7px 12px;">
                    <label class="cg-check" title="默认关闭以防与带破限/骰子/后置 CoT 的预设冲突导致爆思维链"><input type="checkbox" id="emo-cotPrefillAnchor" ${emo.cotPrefillAnchor ? 'checked' : ''}/><span>思维链预填轻校准（默认关·防爆CoT）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-includeBondState" ${emo.includeBondState ? 'checked' : ''}/><span>附带好恶锁位条（含关键群像）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-onDemandLock" ${emo.onDemandLockHint !== false ? 'checked' : ''}/><span>极简版按需仅注待破锁契机</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-observerCompat" ${emo.observerCompat ? 'checked' : ''}/><span>观测者防误清洗保护</span></label>
                  </div>
                </div>

                <div class="cg-emo-chan-box${emo.injectSubApi ? ' is-on' : ''}" id="emo-box-sub">
                  <div class="cg-emo-chan-head">
                    <span>🤖 副 API 注入（档案结算检索）</span>
                    <label class="cg-check" style="font-size:0.9em;">
                      <input type="checkbox" id="emo-injectSubApi" ${emo.injectSubApi ? 'checked' : ''}/><span>启用</span>
                    </label>
                  </div>
                  <div class="cg-hint-line" style="margin-top:0;font-size:0.79em;line-height:1.68;color:var(--cg-text-muted);">
                    • 开启后，每次使用 <strong>副 API 检索</strong> 或 <strong>手动主 API 静默同步</strong> 时，都会自动附带下方情感规则与全员好感/恶感/已破好感锁/护盾/破冰进度基线。<br/>
                    • <strong>只想让副 API 算分</strong>、主 API 省流：关左开右即可。<br/>
                    • <strong>只想让主 AI 在思维链里按规则演戏</strong>：开左关右即可。
                  </div>
                </div>
              </div>
              <div class="cg-fold-foot-reset">
                <span class="cg-hint-line">误触通道或深度时可一键复位本区设置。</span>
                <button type="button" class="cg-btn cg-btn-sm" id="emo-rst-sec-inj">↺ 恢复本区默认</button>
              </div>
            </div>
          </details>

          <!-- C. 覆盖角色卡变量与双向封锁阈值 -->
          <details class="cg-fold" ${this._foldAttr('emo-guard', true)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">⚖ 覆写角色卡变量与数学硬校验</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="emo-sum-guard">恶锁&gt;${threshold} · 好盾≥${affThreshold} · 硬校验:${emo.enforceMathGuard ? '开' : '关'}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field">
                  <label><span>恶感封锁阈值（超过即锁好感至归 0）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-emoThreshold">&gt; ${threshold}</span>${resetMiniBtnHtml('data-emo-rst="hostilityLockThreshold"', threshold !== DEFAULT_SETTINGS.emotion.hostilityLockThreshold, `恢复默认（> ${DEFAULT_SETTINGS.emotion.hostilityLockThreshold}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-threshold" min="0" max="60" step="5" value="${threshold}"/>
                </div>
                <div class="cg-field">
                  <label><span>好感封锁阈值（先破对应锁即锁恶感）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-emoAffThreshold">≥ ${affThreshold}</span>${resetMiniBtnHtml('data-emo-rst="affinityLockThreshold"', affThreshold !== DEFAULT_SETTINGS.emotion.affinityLockThreshold, `恢复默认（≥ ${DEFAULT_SETTINGS.emotion.affinityLockThreshold}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-affThreshold" min="20" max="80" step="10" value="${affThreshold}"/>
                </div>
                <div class="cg-field">
                  <label><span>破冰换算比（好感 +N 仅降 1 点恶感）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-emoRatio">${ratio} : 1</span>${resetMiniBtnHtml('data-emo-rst="icebreakRatio"', ratio !== DEFAULT_SETTINGS.emotion.icebreakRatio, `恢复默认（${DEFAULT_SETTINGS.emotion.icebreakRatio} : 1）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-ratio" min="1" max="6" step="1" value="${ratio}"/>
                </div>
                <div class="cg-field">
                  <label><span>同性好感上限（默认 80）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-emoSameSex">${ssOn ? `≤ ${ssVal}` : '不限'}</span>${resetMiniBtnHtml(`data-emo-rst="sameSexCapValue" ${ssOn ? '' : 'disabled'}`, ssOn && ssVal !== DEFAULT_SETTINGS.emotion.sameSexCapValue, `恢复默认（≤ ${DEFAULT_SETTINGS.emotion.sameSexCapValue}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-sameSexVal" min="50" max="95" step="5" value="${ssVal}" ${ssOn ? '' : 'disabled'}/>
                </div>
                <div class="cg-field is-full">
                  <label><span>单轮恶感最大直降上限（防 AI 跳过破冰暴降，0 = 不限）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-maxHosDrop">${maxHosDrop > 0 ? `≤ ${maxHosDrop}/轮` : '不限'}</span>${resetMiniBtnHtml('data-emo-rst="maxHosDropPerTurn"', maxHosDrop !== DEFAULT_SETTINGS.emotion.maxHosDropPerTurn, '恢复默认（不限）')}</span></label>
                  <input class="cg-range" type="range" id="emo-maxHosDrop" min="0" max="15" step="1" value="${maxHosDrop}"/>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-check-row" style="flex-direction:column;align-items:flex-start;gap:9px;">
                    <label class="cg-check"><input type="checkbox" id="emo-overrideCardRule" ${emo.overrideCardRule ? 'checked' : ''}/><span>Tier-0 提示词覆写角色卡 / 预设 / 外部世界书好感规则</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-forceDefaultZero" ${emo.forceDefaultZero ? 'checked' : ''}/><span>陌生新收录 / 新建羁绊缺省好感归 0（不影响既有亲友与补录初值）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-autoSeedLocks" ${emo.autoSeedBaselineLocks !== false ? 'checked' : ''}/><span>首次建档既有亲友（<code>isBaseline</code>）/ 漏记补录（<code>lateRegistered</code>）自动继承已跨过的好感锁</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-enforceMathGuard" ${emo.enforceMathGuard ? 'checked' : ''}/><span>代码层数学硬校验（拦截恶锁偷涨、偷破好感锁、越过护盾，并自动 <code>${ratio}:1</code> 累计破冰）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-strictEarlyIce" ${emo.strictEarlyIcebreak ? 'checked' : ''}/><span>早期破冰硬校验：恶感在 <code>1~${threshold}</code>（未封锁）期间，代码层也强制先按 <code>${ratio}:1</code> 抵消恶感</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-strictZeroLock" ${emo.strictZeroLock ? 'checked' : ''}/><span>严苛模式：只要恶感 &gt; 0 即锁死好感（不勾则为 &gt; ${threshold} 触发滞回锁）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-sameSexCap" ${ssOn ? 'checked' : ''}/><span>同性之间好感最高不超过 <strong>${ssVal}</strong>（后续为更进一步的阶段）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-overrideHostVars" ${emo.overrideHostVars ? 'checked' : ''}/><span>同步后反向覆写宿主 <code>stat_data</code> 对应角色的好感 / 恶感变量（自动避开关系网防误改）</span></label>
                  </div>
                </div>
              </div>
              <div class="cg-fold-foot-reset">
                <div class="cg-hint-line">说明：MVU 同步已加入消息哈希去重，重复点击「同步记录」不会再反复累计 <code>${ratio}:1</code> 破冰。</div>
                <button type="button" class="cg-btn cg-btn-sm" id="emo-rst-sec-guard">↺ 恢复本区默认</button>
              </div>
            </div>
          </details>

          <!-- D. 六道好感锁与高阶情感动力学 -->
          <details class="cg-fold" ${this._foldAttr('emo-locks', true)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">🔑 好感锁与高阶情感机制（50~100 契机）</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="emo-sum-locks">${affLocksOn ? '6道锁:开' : '好感锁:关'} · 盾${cap50}/${cap80} · 98:${emo.enablePathological98 !== false ? (pathoMode === 'single' ? '单向' : '双向') : '关'}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field is-full">
                  <div class="cg-check-row" style="flex-direction:column;align-items:flex-start;gap:9px;">
                    <label class="cg-check"><input type="checkbox" id="emo-enableAffLocks" ${affLocksOn ? 'checked' : ''}/><span>启用 <strong>50 - 60 - 70 - 80 - 90 - 100</strong> 六道好感锁（必须触发对应契机才能继续突破）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-affLockAutoCap" ${emo.affinityLockAutoCap !== false ? 'checked' : ''} ${affLocksOn ? '' : 'disabled'}/><span>代码层硬卡未破好感锁（需 AI 输出 <code>unlockLocks:[锁值]</code>，或在羁绊星图编辑弹窗手动解锁）</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-proactiveConfess" ${emo.enableProactiveConfess !== false ? 'checked' : ''}/><span>💘 好感 &gt; 80（破 80 锁）且恶感 &lt; 30：依据角色性格有概率主动表露好感</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-hos100After90" ${emo.requireHos100After90 !== false ? 'checked' : ''}/><span>🛡 好感 ≥ 90 且破 90 锁：恶感必须达到 <strong>100</strong> 才会掉好感</span></label>
                    <label class="cg-check"><input type="checkbox" id="emo-patho98" ${emo.enablePathological98 !== false ? 'checked' : ''}/><span>🩸 双 90 病态癫狂（好感 &gt; 90 且恶感 &gt; 90）：关系变为又爱又恨、病态癫狂，好恶卡在 <strong>98</strong>（且锁住恶感下限），直到任一方与其他异性突破 80 好感锁才坠落至 0</span></label>
                  </div>
                </div>

                <div class="cg-field is-full" id="emo-patho-mode-wrap" style="${emo.enablePathological98 !== false ? '' : 'display:none;'}">
                  <label>🩸 双 90 病态 98 死锁触发方式</label>
                  <select class="cg-select" id="emo-pathoMode">
                    <option value="mutual" ${pathoMode === 'mutual' ? 'selected' : ''}>双向触发（推荐 · 双方均 &gt;90 才连锁双方；单方 &gt;90 仅锁该方，不误锁对方低好感）</option>
                    <option value="single" ${pathoMode === 'single' ? 'selected' : ''}>单向连锁（任一方双 &gt;90 即同时将 AB 双方彼此好恶锁死在 98）</option>
                  </select>
                </div>

                <div class="cg-field">
                  <label><span>先破 ${affThreshold} 锁 · 恶感封锁上限</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-cap50">≤ ${cap50}</span>${resetMiniBtnHtml('data-emo-rst="hostilityCapAfter50"', cap50 !== DEFAULT_SETTINGS.emotion.hostilityCapAfter50, `恢复默认（≤ ${DEFAULT_SETTINGS.emotion.hostilityCapAfter50}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-cap50" min="20" max="90" step="5" value="${cap50}"/>
                </div>
                <div class="cg-field">
                  <label><span>先破 80 锁 · 恶感封锁上限</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-cap80">≤ ${cap80}</span>${resetMiniBtnHtml('data-emo-rst="hostilityCapAfter80"', cap80 !== DEFAULT_SETTINGS.emotion.hostilityCapAfter80, `恢复默认（≤ ${DEFAULT_SETTINGS.emotion.hostilityCapAfter80}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-cap80" min="60" max="95" step="5" value="${cap80}"/>
                </div>
                <div class="cg-field">
                  <label><span>破 80 崩塌 · 好感跌破阈值</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-colBelow">&lt; ${colBelow}</span>${resetMiniBtnHtml('data-emo-rst="collapseBelowAffinity"', colBelow !== DEFAULT_SETTINGS.emotion.collapseBelowAffinity, `恢复默认（< ${DEFAULT_SETTINGS.emotion.collapseBelowAffinity}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-colBelow" min="20" max="70" step="5" value="${colBelow}"/>
                </div>
                <div class="cg-field">
                  <label><span>破 80 崩塌 · 恶感 − 好感差值</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-colDiff">≥ ${colDiff}</span>${resetMiniBtnHtml('data-emo-rst="collapseDiffThreshold"', colDiff !== DEFAULT_SETTINGS.emotion.collapseDiffThreshold, `恢复默认（≥ ${DEFAULT_SETTINGS.emotion.collapseDiffThreshold}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-colDiff" min="10" max="60" step="5" value="${colDiff}"/>
                </div>
                <div class="cg-field is-full">
                  <label><span>💔 好感崩塌加速倍率（触发后加速掉落直至归 0）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-colMult">× ${colMult}</span>${resetMiniBtnHtml('data-emo-rst="collapseMultiplier"', colMult !== DEFAULT_SETTINGS.emotion.collapseMultiplier, `恢复默认（× ${DEFAULT_SETTINGS.emotion.collapseMultiplier}）`)}</span></label>
                  <input class="cg-range" type="range" id="emo-colMult" min="1.5" max="4" step="0.5" value="${colMult}"/>
                </div>
              </div>

              <div class="cg-inj-subbox" style="${affLocksOn ? '' : 'opacity:0.5;pointer-events:none;'}">
                <div class="cg-inj-subttl">
                  <span>🔑 自定义各档好感锁突破契机（实时注入提示词）</span>
                  <button type="button" class="cg-btn cg-btn-sm" id="emo-btn-reset-conds">恢复默认契机</button>
                </div>
                <div class="cg-lock-cond-list">
                  ${AFFINITY_LOCK_STAGES.map(st => {
                    const k = String(st);
                    const val = emo.affinityLockConditions[k] || DEFAULT_AFFINITY_LOCK_CONDITIONS[k] || '';
                    return `
                      <div class="cg-lock-cond-row">
                        <span class="cg-lock-stage-tag${st >= 90 ? ' is-peak' : ''}">🔑 锁 ${st}</span>
                        <div class="cg-lock-cond-input-wrap">
                          <input class="cg-input" type="text" data-lock-cond="${k}" value="${esc(val)}" placeholder="填写突破好感 ${st} 所需的剧情契机…"/>
                          ${resetMiniBtnHtml(`data-lock-cond-rst="${k}"`, String(val).trim() !== String(DEFAULT_AFFINITY_LOCK_CONDITIONS[k] || '').trim(), `恢复锁 ${st} 默认契机`)}
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
                <div class="cg-hint-line">
                  提示：好感锁 <code>50/60/70/80/90</code> 卡在对应数值，<code>100</code> 终锁卡在 <code>99→100</code>。在「✦ 羁绊星图」点任意羁绊卡片的 <code>✎ 编辑</code> 可随时手动解锁或上锁。
                </div>
              </div>
              <div class="cg-fold-foot-reset">
                <span class="cg-hint-line">单项 <code>↺</code> 亮金表示已改动，点右侧可一键恢复本区全部开关与滑块。</span>
                <button type="button" class="cg-btn cg-btn-sm" id="emo-rst-sec-locks">↺ 恢复本区默认</button>
              </div>
            </div>
          </details>

          <!-- E. 自定义规则正文 -->
          <details class="cg-fold" ${this._foldAttr('emo-rule', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">✒ 自定义情感规则正文（支持 XML 写法）</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="emo-sum-len">${String(emo.ruleText || '').length} 字 · 约 ~${preview.stats.estTokens} tok</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-field" style="margin-top:10px;">
                <label>
                  <span>规则正文（已启用 300ms 防抖保存，打字不卡顿）</span>
                  <button type="button" class="cg-btn cg-btn-sm" id="emo-btn-reset-tpl">恢复当前模板原文</button>
                </label>
                <textarea class="cg-textarea cg-emo-editor" id="emo-ruleText" spellcheck="false">${esc(emo.ruleText || '')}</textarea>
              </div>
              <div class="cg-field" style="margin-top:10px;">
                <label>
                  <span>额外自定义补充要求（追加在规则末尾，如针对特定角色卡的补充禁忌）</span>
                  <button type="button" class="cg-btn cg-btn-sm" id="emo-btn-clear-note">↺ 清空补充</button>
                </label>
                <textarea class="cg-textarea" id="emo-customNote" style="min-height:54px;" placeholder="例如：禁止角色因单次送礼增加超过 1 点好感；傲娇角色在好感 40 以下绝不主动道歉…">${esc(emo.customNote || '')}</textarea>
              </div>
            </div>
          </details>

          <!-- F. 🧮 情感结算模拟器（默认折叠） -->
          <details class="cg-fold" id="fold-emo-sim" ${this._foldAttr('emo-sim', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">🧮 情感结算模拟器（离线试算验证）</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary">不改真实存档 · 实时测试硬校验</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field">
                  <label>旧好感（0~100）</label>
                  <input class="cg-input" type="number" id="sim-oldAff" min="0" max="100" value="48"/>
                </div>
                <div class="cg-field">
                  <label>旧恶感（0~100）</label>
                  <input class="cg-input" type="number" id="sim-oldHos" min="0" max="100" value="25"/>
                </div>
                <div class="cg-field">
                  <label>本轮 AI 返回好感</label>
                  <input class="cg-input" type="number" id="sim-newAff" min="0" max="100" value="54"/>
                </div>
                <div class="cg-field">
                  <label>本轮 AI 返回恶感</label>
                  <input class="cg-input" type="number" id="sim-newHos" min="0" max="100" value="25"/>
                </div>
                <div class="cg-field">
                  <label>旧破冰余数（0~${Math.max(0, ratio - 1)}）</label>
                  <input class="cg-input" type="number" id="sim-oldProg" min="0" max="10" value="1"/>
                </div>
                <div class="cg-field">
                  <label>本轮 AI 声明破锁（如 50,60）</label>
                  <input class="cg-input" type="text" id="sim-unlock" value="" placeholder="留空或填 50 / 60 / 80"/>
                </div>
                <div class="cg-field is-full">
                  <label>已有已破好感锁（点击切换）</label>
                  <div class="cg-ed-lock-pills" id="sim-broken-pills">
                    ${AFFINITY_LOCK_STAGES.map(st => `<label class="cg-ed-lock-pill"><input type="checkbox" value="${st}"/><span>🔑 ${st}</span></label>`).join('')}
                  </div>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-check-row" style="gap:8px 14px;">
                    <label class="cg-check"><input type="checkbox" id="sim-isNew"/><span>首次建档（无旧值）</span></label>
                    <label class="cg-check"><input type="checkbox" id="sim-isBase"/><span>标 <code>isBaseline/lateRegistered</code></span></label>
                    <label class="cg-check"><input type="checkbox" id="sim-sameSex"/><span>同性角色</span></label>
                    <label class="cg-check"><input type="checkbox" id="sim-hosLock" checked/><span>旧状态含恶感锁</span></label>
                    <label class="cg-check"><input type="checkbox" id="sim-patho"/><span>旧状态含双90死锁</span></label>
                  </div>
                </div>
              </div>
              <div class="cg-emo-sim-out" id="sim-output"></div>
              <div class="cg-fold-foot-reset">
                <span class="cg-hint-line">试算仅读取当前上方规则参数，不会改动真实角色存档。</span>
                <button type="button" class="cg-btn cg-btn-sm" id="sim-btn-reset">↺ 重置试算参数</button>
              </div>
            </div>
          </details>

        </div>
      </div>
    `;

    const bind = (sel, evt, fn) => { const el = container.querySelector(sel); if (el) el.addEventListener(evt, fn); };
    const refreshLive = () => {
      const p = buildEmotionRulePayload({ data: this.data, settings: this.settings, ctx: getSTContext(), forSubApi: false });
      const ls = countLockedBonds(this.data, emo);
      const tVal = Math.max(0, Math.min(99, Math.round(Number(emo.hostilityLockThreshold ?? 20))));
      const aVal = Math.max(20, Math.min(90, Math.round(Number(emo.affinityLockThreshold ?? 50))));
      const rVal = Math.max(1, Math.min(6, Math.round(Number(emo.icebreakRatio ?? 3))));
      const c50 = Math.round(Number(emo.hostilityCapAfter50 ?? 50));
      const c80 = Math.round(Number(emo.hostilityCapAfter80 ?? 90));
      const pm = emo.pathologicalTriggerMode === 'single' ? '单向' : '双向';
      const tokEl = container.querySelector('#emo-stat-tok');
      if (tokEl) tokEl.textContent = emo.enabled ? `~${p.stats.estTokens}` : '0（已关）';
      const lockEl = container.querySelector('#emo-stat-lock');
      if (lockEl) lockEl.textContent = `${ls.locked} / ${ls.shieldCount} / ${ls.pathoCount}`;
      const bdg = container.querySelector('#emo-tpl-badge');
      if (bdg) bdg.textContent = p.stats.templateLabel;
      const st = container.querySelector('#emo-sum-tpl');
      if (st) st.textContent = `${p.stats.templateLabel} · 恶>${tVal} / 好≥${aVal} · ${rVal}:1`;
      const si = container.querySelector('#emo-sum-inj');
      if (si) si.textContent = `主API:${emo.injectMainApi ? '开' : '关'} · 副API:${emo.injectSubApi ? '开' : '关'}`;
      const sg = container.querySelector('#emo-sum-guard');
      if (sg) sg.textContent = `恶锁>${tVal} · 好盾≥${aVal} · 硬校验:${emo.enforceMathGuard ? '开' : '关'}`;
      const slk = container.querySelector('#emo-sum-locks');
      if (slk) slk.textContent = `${emo.enableAffinityLocks !== false ? '6道锁:开' : '好感锁:关'} · 盾${c50}/${c80} · 98:${emo.enablePathological98 !== false ? pm : '关'}`;
      const sl = container.querySelector('#emo-sum-len');
      if (sl) sl.textContent = `${String(emo.ruleText || '').length} 字 · 约 ~${p.stats.estTokens} tok`;
      const bm = container.querySelector('#emo-box-main');
      if (bm) bm.classList.toggle('is-on', !!emo.injectMainApi);
      const bs = container.querySelector('#emo-box-sub');
      if (bs) bs.classList.toggle('is-on', !!emo.injectSubApi);
      const dEmo = DEFAULT_SETTINGS.emotion;
      setResetDirty(container, '[data-emo-rst="mainDepth"]', Number(emo.mainDepth ?? dEmo.mainDepth) !== dEmo.mainDepth);
      setResetDirty(container, '[data-emo-rst="hostilityLockThreshold"]', tVal !== dEmo.hostilityLockThreshold);
      setResetDirty(container, '[data-emo-rst="affinityLockThreshold"]', aVal !== dEmo.affinityLockThreshold);
      setResetDirty(container, '[data-emo-rst="icebreakRatio"]', rVal !== dEmo.icebreakRatio);
      setResetDirty(container, '[data-emo-rst="sameSexCapValue"]', emo.sameSexCapEnabled !== false && Math.round(Number(emo.sameSexCapValue ?? dEmo.sameSexCapValue)) !== dEmo.sameSexCapValue);
      setResetDirty(container, '[data-emo-rst="maxHosDropPerTurn"]', Math.round(Number(emo.maxHosDropPerTurn ?? 0)) !== dEmo.maxHosDropPerTurn);
      setResetDirty(container, '[data-emo-rst="hostilityCapAfter50"]', c50 !== dEmo.hostilityCapAfter50);
      setResetDirty(container, '[data-emo-rst="hostilityCapAfter80"]', c80 !== dEmo.hostilityCapAfter80);
      setResetDirty(container, '[data-emo-rst="collapseBelowAffinity"]', Math.round(Number(emo.collapseBelowAffinity ?? dEmo.collapseBelowAffinity)) !== dEmo.collapseBelowAffinity);
      setResetDirty(container, '[data-emo-rst="collapseDiffThreshold"]', Math.round(Number(emo.collapseDiffThreshold ?? dEmo.collapseDiffThreshold)) !== dEmo.collapseDiffThreshold);
      setResetDirty(container, '[data-emo-rst="collapseMultiplier"]', Number(emo.collapseMultiplier ?? dEmo.collapseMultiplier) !== dEmo.collapseMultiplier);
    };

    const runSim = () => {
      const outEl = container.querySelector('#sim-output');
      if (!outEl) return;
      const isNew = !!container.querySelector('#sim-isNew')?.checked;
      const isBase = !!container.querySelector('#sim-isBase')?.checked;
      const isSameSex = !!container.querySelector('#sim-sameSex')?.checked;
      const oldHosLock = !!container.querySelector('#sim-hosLock')?.checked;
      const oldPatho = !!container.querySelector('#sim-patho')?.checked;
      const oldAff = Number(container.querySelector('#sim-oldAff')?.value) || 0;
      const oldHos = Number(container.querySelector('#sim-oldHos')?.value) || 0;
      const newAff = Number(container.querySelector('#sim-newAff')?.value) || 0;
      const newHos = Number(container.querySelector('#sim-newHos')?.value) || 0;
      const oldProg = Number(container.querySelector('#sim-oldProg')?.value) || 0;
      const unlockStr = String(container.querySelector('#sim-unlock')?.value || '').trim();
      const unlockLocks = unlockStr ? unlockStr.split(/[,，、\s]+/).map(Number).filter(Number.isFinite) : [];
      const broken = Array.from(container.querySelectorAll('#sim-broken-pills input:checked')).map(x => Number(x.value));

      const simCfg = { ...emo, enabled: true, enforceMathGuard: true };
      const existBond = isNew ? null : {
        affinity: oldAff,
        hostility: oldHos,
        hostilityLocked: oldHosLock && oldHos > 0,
        icebreakProgress: oldProg,
        brokenAffinityLocks: broken,
        affinityShieldTier: computeFreshShieldTier(oldAff, broken, simCfg),
        pathologicalLock: oldPatho && oldAff > 0 && oldHos > 0,
      };
      const res = applyEmotionMathGuard(existBond, newAff, newHos, simCfg, {
        isSameSex,
        rawBond: { unlockLocks, isBaseline: isBase },
      });
      const rNow = Math.max(1, Math.min(6, Math.round(Number(emo.icebreakRatio ?? 3))));
      const flags = [];
      if (res.pathologicalLock) flags.push('🩸98死锁');
      if (res.collapsing) flags.push('💔崩塌加速');
      if (res.hostilityLocked) flags.push(`🔒恶锁(破冰${res.icebreakProgress}/${rNow})`);
      else if (res.icebreakProgress > 0) flags.push(`❄破冰${res.icebreakProgress}/${rNow}`);
      if (res.affinityShieldTier >= 50) flags.push(`🛡${res.affinityShieldTier}盾`);
      if (res.brokenAffinityLocks.length) flags.push(`🔓已破[${res.brokenAffinityLocks.join('/')}]`);
      if (!flags.length) flags.push('正常无锁');

      const rHtml = (res.reasons && res.reasons.length)
        ? `<ul class="cg-emo-sim-reasons">${res.reasons.map(x => `<li>${esc(x)}</li>`).join('')}</ul>`
        : `<div style="color:#84e6b4;font-size:0.92em;">✓ 无拦截，按原值通过</div>`;
      outEl.innerHTML = `
        <div class="cg-emo-sim-nums">
          <span>结算结果：好感 <strong style="color:var(--cg-love-bright);">${res.affinity}</strong> ／ 恶感 <strong style="color:var(--cg-enemy-bright);">${res.hostility}</strong></span>
          <span class="cg-badge">${res.guarded ? '已触发硬校验' : '直接通过'}</span>
          <span style="color:var(--cg-text-muted);font-weight:500;">${esc(flags.join(' · '))}</span>
        </div>
        ${rHtml}
      `;
    };

    // 开关/滑块即时保存（不再每次重建顶部书签栏 DOM，避免移动端横向滚动条复位）
    const persistEmo = ({ updateTabDot = false } = {}) => {
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
      if (updateTabDot) {
        this._renderTabs();
        this._updateHeaderMeta();
      }
      refreshLive();
      runSim();
    };

    // 文本输入 300ms 防抖保存（修复低危 Bug：打字不卡顿、不重建 DOM）
    const persistEmoDebounced = () => {
      clearTimeout(this._emoDebounceTimer);
      this._emoDebounceTimer = setTimeout(() => {
        this._emoDebounceTimer = null;
        if (this._destroyed) return;
        saveSettings(this.settings);
        syncMVUPromptInjection(this.settings, this.data);
        if (container.isConnected) refreshLive();
      }, 300);
    };

    bind('#emo-master-toggle', 'click', () => {
      emo.enabled = !emo.enabled;
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
      this.render({ preserveScroll: true });
      showToast(emo.enabled ? '♡ 外挂情感世界书已开启（正文生成前自动读取）' : '已关闭情感规则（零 Token 省流）');
    });

    container.querySelectorAll('[data-emo-tpl]').forEach(btn => {
      btn.addEventListener('click', () => {
        const tid = btn.dataset.emoTpl;
        const tpl = EMOTION_RULE_TEMPLATES[tid];
        if (!tpl) return;
        const curText = String(emo.ruleText || '').trim();
        const isPresetSame = Object.values(EMOTION_RULE_TEMPLATES).some(x => x.content.trim() === curText);
        const applyTpl = () => {
          emo.templateId = tid;
          emo.ruleText = tpl.content;
          saveSettings(this.settings);
          syncMVUPromptInjection(this.settings, this.data);
          this.render({ preserveScroll: true });
          showToast(`已载入模板：${tpl.label}`);
        };
        if (curText && !isPresetSame && curText !== tpl.content.trim()) {
          this._openSubModal({
            title: `切换为「${tpl.label}」？`,
            saveLabel: '确认覆盖正文',
            bodyHtml: `<div class="cg-hint-line" style="font-size:0.9em;color:var(--cg-text);">检测到您手动修改过当前情感规则正文。切换模板将替换为「<strong>${esc(tpl.label)}</strong>」的标准协议，是否继续？</div>`,
            onSave: () => { applyTpl(); },
          });
        } else {
          applyTpl();
        }
      });
    });

    bind('#emo-injectMainApi', 'change', (e) => { emo.injectMainApi = e.target.checked; persistEmo(); });
    bind('#emo-mainChannel', 'change', (e) => { emo.mainChannel = e.target.value; persistEmo(); });
    bind('#emo-mainPosition', 'change', (e) => {
      emo.mainPosition = e.target.value;
      const dw = container.querySelector('#emo-depth-wrap');
      if (dw) dw.style.display = emo.mainPosition === 'depth' ? '' : 'none';
      persistEmo();
    });
    bind('#emo-mainDepth', 'input', (e) => {
      emo.mainDepth = Number(e.target.value);
      const l = container.querySelector('#lbl-emoDepth');
      if (l) l.textContent = String(emo.mainDepth);
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-cotPrefillAnchor', 'change', (e) => { emo.cotPrefillAnchor = e.target.checked; persistEmo(); });
    bind('#emo-includeBondState', 'change', (e) => { emo.includeBondState = e.target.checked; persistEmo(); });
    bind('#emo-onDemandLock', 'change', (e) => { emo.onDemandLockHint = e.target.checked; persistEmo(); });
    bind('#emo-observerCompat', 'change', (e) => { emo.observerCompat = e.target.checked; persistEmo(); });
    bind('#emo-injectSubApi', 'change', (e) => { emo.injectSubApi = e.target.checked; persistEmo(); });

    bind('#emo-threshold', 'input', (e) => {
      emo.hostilityLockThreshold = Number(e.target.value);
      const l = container.querySelector('#lbl-emoThreshold');
      if (l) l.textContent = `> ${emo.hostilityLockThreshold}`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-threshold', 'change', () => this.render({ preserveScroll: true }));

    bind('#emo-affThreshold', 'input', (e) => {
      emo.affinityLockThreshold = Number(e.target.value);
      const l = container.querySelector('#lbl-emoAffThreshold');
      if (l) l.textContent = `≥ ${emo.affinityLockThreshold}`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-affThreshold', 'change', () => this.render({ preserveScroll: true }));

    bind('#emo-ratio', 'input', (e) => {
      emo.icebreakRatio = Number(e.target.value);
      const l = container.querySelector('#lbl-emoRatio');
      if (l) l.textContent = `${emo.icebreakRatio} : 1`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-ratio', 'change', () => this.render({ preserveScroll: true }));

    bind('#emo-sameSexVal', 'input', (e) => {
      emo.sameSexCapValue = Number(e.target.value);
      const l = container.querySelector('#lbl-emoSameSex');
      if (l) l.textContent = `≤ ${emo.sameSexCapValue}`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-sameSexVal', 'change', () => this.render({ preserveScroll: true }));

    bind('#emo-maxHosDrop', 'input', (e) => {
      emo.maxHosDropPerTurn = Number(e.target.value);
      const l = container.querySelector('#lbl-maxHosDrop');
      if (l) l.textContent = emo.maxHosDropPerTurn > 0 ? `≤ ${emo.maxHosDropPerTurn}/轮` : '不限';
      updateRangeFill(e.target);
      persistEmo();
    });

    bind('#emo-overrideCardRule', 'change', (e) => { emo.overrideCardRule = e.target.checked; persistEmo(); });
    bind('#emo-forceDefaultZero', 'change', (e) => { emo.forceDefaultZero = e.target.checked; persistEmo(); });
    bind('#emo-autoSeedLocks', 'change', (e) => { emo.autoSeedBaselineLocks = e.target.checked; persistEmo(); });
    bind('#emo-enforceMathGuard', 'change', (e) => { emo.enforceMathGuard = e.target.checked; persistEmo(); });
    bind('#emo-strictEarlyIce', 'change', (e) => { emo.strictEarlyIcebreak = e.target.checked; persistEmo(); });
    bind('#emo-strictZeroLock', 'change', (e) => { emo.strictZeroLock = e.target.checked; persistEmo(); });
    bind('#emo-sameSexCap', 'change', (e) => {
      emo.sameSexCapEnabled = e.target.checked;
      persistEmo();
      this.render({ preserveScroll: true });
    });
    bind('#emo-overrideHostVars', 'change', (e) => { emo.overrideHostVars = e.target.checked; persistEmo(); });

    bind('#emo-enableAffLocks', 'change', (e) => {
      emo.enableAffinityLocks = e.target.checked;
      persistEmo();
      this.render({ preserveScroll: true });
    });
    bind('#emo-affLockAutoCap', 'change', (e) => { emo.affinityLockAutoCap = e.target.checked; persistEmo(); });
    bind('#emo-proactiveConfess', 'change', (e) => { emo.enableProactiveConfess = e.target.checked; persistEmo(); });
    bind('#emo-hos100After90', 'change', (e) => { emo.requireHos100After90 = e.target.checked; persistEmo(); });
    bind('#emo-patho98', 'change', (e) => {
      emo.enablePathological98 = e.target.checked;
      const pmw = container.querySelector('#emo-patho-mode-wrap');
      if (pmw) pmw.style.display = e.target.checked ? '' : 'none';
      persistEmo();
    });
    bind('#emo-pathoMode', 'change', (e) => { emo.pathologicalTriggerMode = e.target.value; persistEmo(); });

    bind('#emo-cap50', 'input', (e) => {
      emo.hostilityCapAfter50 = Number(e.target.value);
      const l = container.querySelector('#lbl-cap50');
      if (l) l.textContent = `≤ ${emo.hostilityCapAfter50}`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-cap80', 'input', (e) => {
      emo.hostilityCapAfter80 = Number(e.target.value);
      const l = container.querySelector('#lbl-cap80');
      if (l) l.textContent = `≤ ${emo.hostilityCapAfter80}`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-colBelow', 'input', (e) => {
      emo.collapseBelowAffinity = Number(e.target.value);
      const l = container.querySelector('#lbl-colBelow');
      if (l) l.textContent = `< ${emo.collapseBelowAffinity}`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-colDiff', 'input', (e) => {
      emo.collapseDiffThreshold = Number(e.target.value);
      const l = container.querySelector('#lbl-colDiff');
      if (l) l.textContent = `≥ ${emo.collapseDiffThreshold}`;
      updateRangeFill(e.target);
      persistEmo();
    });
    bind('#emo-colMult', 'input', (e) => {
      emo.collapseMultiplier = Number(e.target.value);
      const l = container.querySelector('#lbl-colMult');
      if (l) l.textContent = `× ${emo.collapseMultiplier}`;
      updateRangeFill(e.target);
      persistEmo();
    });

    container.querySelectorAll('[data-lock-cond]').forEach(inp => {
      inp.addEventListener('input', (e) => {
        const k = inp.dataset.lockCond;
        emo.affinityLockConditions[k] = e.target.value;
        setResetDirty(container, `[data-lock-cond-rst="${k}"]`, String(e.target.value || '').trim() !== String(DEFAULT_AFFINITY_LOCK_CONDITIONS[k] || '').trim());
        persistEmoDebounced();
      });
    });
    container.querySelectorAll('[data-lock-cond-rst]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.lockCondRst;
        const defVal = DEFAULT_AFFINITY_LOCK_CONDITIONS[k] || '';
        emo.affinityLockConditions[k] = defVal;
        const inp = container.querySelector(`[data-lock-cond="${k}"]`);
        if (inp) inp.value = defVal;
        btn.classList.remove('is-dirty');
        persistEmo();
        showToast(`好感锁 ${k} 契机已恢复默认`);
      });
    });
    const emoSliderResetMap = {
      mainDepth:              { sel: '#emo-mainDepth',    lbl: '#lbl-emoDepth',        fmt: v => String(v),                  name: '插入深度 @D' },
      hostilityLockThreshold: { sel: '#emo-threshold',    lbl: '#lbl-emoThreshold',    fmt: v => `> ${v}`,                    name: '恶感封锁阈值', rerender: true },
      affinityLockThreshold:  { sel: '#emo-affThreshold', lbl: '#lbl-emoAffThreshold', fmt: v => `≥ ${v}`,                    name: '好感封锁阈值', rerender: true },
      icebreakRatio:          { sel: '#emo-ratio',        lbl: '#lbl-emoRatio',        fmt: v => `${v} : 1`,                  name: '破冰换算比',   rerender: true },
      sameSexCapValue:        { sel: '#emo-sameSexVal',   lbl: '#lbl-emoSameSex',      fmt: v => `≤ ${v}`,                    name: '同性好感上限', rerender: true },
      maxHosDropPerTurn:      { sel: '#emo-maxHosDrop',   lbl: '#lbl-maxHosDrop',      fmt: v => (v > 0 ? `≤ ${v}/轮` : '不限'), name: '单轮恶感降幅上限' },
      hostilityCapAfter50:    { sel: '#emo-cap50',        lbl: '#lbl-cap50',           fmt: v => `≤ ${v}`,                    name: '先破锁恶感上限' },
      hostilityCapAfter80:    { sel: '#emo-cap80',        lbl: '#lbl-cap80',           fmt: v => `≤ ${v}`,                    name: '破80锁恶感上限' },
      collapseBelowAffinity:  { sel: '#emo-colBelow',     lbl: '#lbl-colBelow',        fmt: v => `< ${v}`,                    name: '崩塌跌破阈值' },
      collapseDiffThreshold:  { sel: '#emo-colDiff',      lbl: '#lbl-colDiff',         fmt: v => `≥ ${v}`,                    name: '崩塌差值阈值' },
      collapseMultiplier:     { sel: '#emo-colMult',      lbl: '#lbl-colMult',         fmt: v => `× ${v}`,                    name: '崩塌加速倍率' },
    };
    container.querySelectorAll('[data-emo-rst]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.emoRst;
        const meta = emoSliderResetMap[key];
        if (!meta) return;
        const defVal = DEFAULT_SETTINGS.emotion[key];
        emo[key] = defVal;
        const rEl = container.querySelector(meta.sel);
        if (rEl) { rEl.value = String(defVal); updateRangeFill(rEl); }
        const lEl = container.querySelector(meta.lbl);
        if (lEl) lEl.textContent = meta.fmt(defVal);
        persistEmo();
        if (meta.rerender) this.render({ preserveScroll: true });
        showToast(`${meta.name}已恢复默认（${meta.fmt(defVal)}）`);
      });
    });
    bind('#emo-rst-sec-inj', 'click', () => {
      const d = DEFAULT_SETTINGS.emotion;
      Object.assign(emo, {
        injectMainApi: d.injectMainApi, mainChannel: d.mainChannel, mainPosition: d.mainPosition,
        mainDepth: d.mainDepth, cotPrefillAnchor: d.cotPrefillAnchor, includeBondState: d.includeBondState,
        onDemandLockHint: d.onDemandLockHint, observerCompat: d.observerCompat, injectSubApi: d.injectSubApi,
      });
      persistEmo();
      this.render({ preserveScroll: true });
      showToast('已恢复独立注入通道默认设置');
    });
    bind('#emo-rst-sec-guard', 'click', () => {
      const d = DEFAULT_SETTINGS.emotion;
      Object.assign(emo, {
        hostilityLockThreshold: d.hostilityLockThreshold, affinityLockThreshold: d.affinityLockThreshold,
        icebreakRatio: d.icebreakRatio, sameSexCapEnabled: d.sameSexCapEnabled, sameSexCapValue: d.sameSexCapValue,
        maxHosDropPerTurn: d.maxHosDropPerTurn, overrideCardRule: d.overrideCardRule,
        forceDefaultZero: d.forceDefaultZero, autoSeedBaselineLocks: d.autoSeedBaselineLocks,
        enforceMathGuard: d.enforceMathGuard, strictEarlyIcebreak: d.strictEarlyIcebreak,
        strictZeroLock: d.strictZeroLock, overrideHostVars: d.overrideHostVars,
      });
      persistEmo();
      this.render({ preserveScroll: true });
      showToast('已恢复覆写与数学硬校验默认参数');
    });
    bind('#emo-rst-sec-locks', 'click', () => {
      const d = DEFAULT_SETTINGS.emotion;
      Object.assign(emo, {
        enableAffinityLocks: d.enableAffinityLocks, affinityLockAutoCap: d.affinityLockAutoCap,
        enableProactiveConfess: d.enableProactiveConfess, requireHos100After90: d.requireHos100After90,
        enablePathological98: d.enablePathological98, pathologicalTriggerMode: d.pathologicalTriggerMode,
        hostilityCapAfter50: d.hostilityCapAfter50, hostilityCapAfter80: d.hostilityCapAfter80,
        collapseBelowAffinity: d.collapseBelowAffinity, collapseDiffThreshold: d.collapseDiffThreshold,
        collapseMultiplier: d.collapseMultiplier,
        affinityLockConditions: { ...DEFAULT_AFFINITY_LOCK_CONDITIONS },
      });
      persistEmo();
      this.render({ preserveScroll: true });
      showToast('已恢复好感锁与高阶机制默认参数');
    });
    bind('#emo-btn-clear-note', 'click', () => {
      emo.customNote = '';
      const el = container.querySelector('#emo-customNote');
      if (el) el.value = '';
      persistEmo();
      showToast('已清空额外补充要求');
    });
    bind('#sim-btn-reset', 'click', () => {
      const setV = (s, v) => { const e = container.querySelector(s); if (e) e.value = String(v); };
      const setC = (s, v) => { const e = container.querySelector(s); if (e) e.checked = !!v; };
      setV('#sim-oldAff', 48); setV('#sim-oldHos', 25);
      setV('#sim-newAff', 54); setV('#sim-newHos', 25);
      setV('#sim-oldProg', 1); setV('#sim-unlock', '');
      setC('#sim-isNew', false); setC('#sim-isBase', false);
      setC('#sim-sameSex', false); setC('#sim-hosLock', true); setC('#sim-patho', false);
      container.querySelectorAll('#sim-broken-pills input').forEach(inp => {
        inp.checked = false;
        const pill = inp.closest('.cg-ed-lock-pill');
        if (pill) {
          pill.classList.remove('is-broken');
          const sp = pill.querySelector('span');
          if (sp) sp.textContent = `🔑 ${inp.value}`;
        }
      });
      runSim();
      showToast('模拟器试算参数已重置');
    });
    bind('#emo-btn-reset-all', 'click', () => {
      const keepEnabled = !!emo.enabled;
      const curText = String(emo.ruleText || '').trim();
      const isCustomBody = curText && !Object.values(EMOTION_RULE_TEMPLATES).some(x => x.content.trim() === curText);
      const doReset = (resetBody) => {
        const prevTpl = emo.templateId;
        const prevBody = emo.ruleText;
        this.settings.emotion = {
          ...structuredCloneSafe(DEFAULT_SETTINGS.emotion),
          enabled: keepEnabled,
          affinityLockConditions: { ...DEFAULT_AFFINITY_LOCK_CONDITIONS },
        };
        if (!resetBody) {
          this.settings.emotion.templateId = prevTpl;
          this.settings.emotion.ruleText = prevBody;
        }
        saveSettings(this.settings);
        syncMVUPromptInjection(this.settings, this.data);
        this.render({ preserveScroll: true });
        showToast(resetBody ? '已恢复全部情感规则与模板为默认' : '已恢复全部情感参数为默认（保留自定义正文）');
      };
      if (isCustomBody) {
        this._openSubModal({
          title: '恢复情感规则默认参数',
          saveLabel: '全部恢复（含正文）',
          bodyHtml: `<div class="cg-hint-line" style="font-size:0.9em;color:var(--cg-text);">检测到您自定义过情感规则正文。若仅想重置滑块与开关，请使用各折叠面板底部的「↺ 恢复本区默认」；点击下方将重置全部参数、契机与正文模板（保留总开关状态）。</div>`,
          onSave: () => doReset(true),
        });
      } else {
        doReset(true);
      }
    });

    bind('#emo-btn-reset-conds', 'click', () => {
      emo.affinityLockConditions = { ...DEFAULT_AFFINITY_LOCK_CONDITIONS };
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
      this.render({ preserveScroll: true });
      showToast('已恢复六道好感锁默认契机条件');
    });

    bind('#emo-ruleText', 'input', (e) => {
      emo.ruleText = e.target.value;
      const trimmed = emo.ruleText.trim();
      const matched = Object.values(EMOTION_RULE_TEMPLATES).find(x => x.content.trim() === trimmed);
      emo.templateId = matched ? matched.id : 'custom';
      persistEmoDebounced();
    });
    bind('#emo-customNote', 'input', (e) => { emo.customNote = e.target.value; persistEmoDebounced(); });

    bind('#emo-btn-reset-tpl', 'click', () => {
      const targetId = EMOTION_RULE_TEMPLATES[emo.templateId] ? emo.templateId : 'strict_compact';
      emo.templateId = targetId;
      emo.ruleText = EMOTION_RULE_TEMPLATES[targetId].content;
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
      this.render({ preserveScroll: true });
      showToast(`已恢复「${EMOTION_RULE_TEMPLATES[targetId].label}」原文`);
    });

    // 🧮 模拟器事件
    ['#sim-oldAff', '#sim-oldHos', '#sim-newAff', '#sim-newHos', '#sim-oldProg', '#sim-unlock'].forEach(sel => bind(sel, 'input', runSim));
    ['#sim-isNew', '#sim-isBase', '#sim-sameSex', '#sim-hosLock', '#sim-patho'].forEach(sel => bind(sel, 'change', runSim));
    container.querySelectorAll('#sim-broken-pills input').forEach(inp => {
      inp.addEventListener('change', () => {
        const pill = inp.closest('.cg-ed-lock-pill');
        if (pill) {
          pill.classList.toggle('is-broken', inp.checked);
          const sp = pill.querySelector('span');
          if (sp) sp.textContent = `${inp.checked ? '🔓' : '🔑'} ${inp.value}`;
        }
        runSim();
      });
    });
    runSim();

    bind('#emo-btn-preview', 'click', () => this._openEmotionPreviewModal());

    bind('#emo-btn-export-wb', 'click', () => {
      try {
        const wbObj = exportEmotionRuleAsWorldbook(this.settings);
        const blob = new Blob([JSON.stringify(wbObj, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = getHostDoc().createElement('a');
        a.href = url;
        a.download = `星辉典籍-情感规则世界书-${emo.templateId || 'custom'}.json`;
        getHostDoc().body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);
        showToast('已导出标准 SillyTavern 世界书 JSON');
      } catch (err) {
        showToast('导出失败：' + (err?.message || ''), true);
      }
    });

    bind('#emo-btn-zero-all', 'click', () => {
      this._openSubModal({
        title: '确认将全员好感度归 0？',
        saveLabel: '确认好感归 0',
        bodyHtml: `<div class="cg-hint-line" style="font-size:0.9em;color:var(--cg-text);">将把当前聊天记录册中所有角色羁绊的<strong>好感度、已破好感锁与好感护盾</strong>重置为 <code>0</code>（保留现有恶感度、恶感封锁与心理评价）。</div>`,
        onSave: () => {
          const res = resetBondsAffinityToZero(this.data, { resetHostility: false });
          this.data = res.data;
          saveChatData(this.data);
          syncGrimoireToHostVars(this.data, this.settings)
            .then(() => overrideHostBondVariables(this.data, this.settings))
            .then((ov) => { if (ov?.count) saveChatData(this.data); })
            .catch(() => {});
          syncMVUPromptInjection(this.settings, this.data);
          this.render({ preserveScroll: true });
          showToast(`已将 ${res.count} 条羁绊好感度与好感锁归 0`);
        },
      });
    });

    bind('#emo-btn-zero-both', 'click', () => {
      this._openSubModal({
        title: '确认将全员好感与恶感全部归 0？',
        saveLabel: '确认全部归 0',
        bodyHtml: `<div class="cg-hint-line" style="font-size:0.9em;color:var(--cg-text);">将把当前聊天记录册中所有角色羁绊的<strong>好感度、恶感度与全部锁印（恶感锁 / 好感锁 / 护盾 / 98死锁 / 崩塌）</strong>重置为 <code>0</code>。</div>`,
        onSave: () => {
          const res = resetBondsAffinityToZero(this.data, { resetHostility: true });
          this.data = res.data;
          saveChatData(this.data);
          syncGrimoireToHostVars(this.data, this.settings)
            .then(() => overrideHostBondVariables(this.data, this.settings))
            .then((ov) => { if (ov?.count) saveChatData(this.data); })
            .catch(() => {});
          syncMVUPromptInjection(this.settings, this.data);
          this.render({ preserveScroll: true });
          showToast(`已将 ${res.count} 条羁绊好恶感与锁印全部归 0`);
        },
      });
    });

    bind('#emo-btn-override-now', 'click', async () => {
      const r = await overrideHostBondVariables(this.data, this.settings, { force: true });
      if (!r.ok) {
        showToast(r.reason || '当前无宿主变量可覆写', true);
      } else {
        showToast(r.count > 0 ? `已向宿主 stat_data 覆写 ${r.count} 项好感/恶感变量` : '未在宿主 stat_data 中匹配到可覆写的好感/恶感键');
        this.render({ preserveScroll: true });
      }
    });
  }

  _openEmotionPreviewModal() {
    const emo = this.settings.emotion || DEFAULT_SETTINGS.emotion;
    const p = buildEmotionRulePayload({ data: this.data, settings: this.settings, ctx: getSTContext(), forSubApi: false });
    const fullText = p.fullBlock || '（无内容）';
    const prefillHtml = (emo.cotPrefillAnchor && p.prefillLine)
      ? `<div style="margin-top:10px;font-size:0.78em;color:var(--cg-text-muted);margin-bottom:4px;">思维链预填（Prefill）轻校准片段（仅当预设含未闭合 &lt;thinking&gt;/&lt;thought&gt;/&lt;cot&gt;/&lt;liwe&gt; 时追加）：</div><pre class="cg-inj-preview-pre" style="max-height:90px;">${esc(p.prefillLine.trim())}</pre>`
      : '';
    this._openSubModal({
      title: '♡ 情感规则实际注入预览 & Token 估算',
      saveLabel: '复制注入文本',
      bodyHtml: `
        <div class="cg-inj-diag" style="margin-top:0;">
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">当前总开关</div><div class="cg-inj-stat-val" style="color:${emo.enabled ? '#84e6b4' : 'var(--cg-text-muted)'};">${emo.enabled ? '已开启' : '已关闭'}</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">预估 Token</div><div class="cg-inj-stat-val">~${p.stats.estTokens}</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">模板</div><div class="cg-inj-stat-val">${esc(p.stats.templateLabel)}</div></div>
          <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">封锁羁绊</div><div class="cg-inj-stat-val">${p.stats.lockedCount} / ${p.stats.bondCount}</div></div>
        </div>
        <div class="cg-hint-line" style="margin:0 0 8px;">
          主 API 注入：<strong>${emo.injectMainApi ? `${emo.mainChannel === 'hook' ? '底层 makeLast' : '原生扩展槽'} · ${emo.mainPosition === 'depth' ? `@D=${emo.mainDepth}` : emo.mainPosition === 'tail' ? '末尾' : '顶部'}` : '已关闭'}</strong> ｜ 副 API 注入：<strong>${emo.injectSubApi ? '开启' : '关闭'}</strong>
        </div>
        <pre class="cg-inj-preview-pre">${esc(fullText)}</pre>
        ${prefillHtml}
      `,
      onSave: () => {
        copyTextSafe(fullText).then((ok) => {
          showToast(ok ? '已复制情感规则注入文本' : '复制失败，请手动选中复制', !ok);
        });
        return false;
      },
    });
  }

  // =========================================================================
  // 📜 日志诊断页（v1.4.0 · 完整取证 / 每次重试原文 / 情感硬校验明细 / 消除假红）
  // =========================================================================
  _renderLogsTab(container) {
    const chatId = getCurrentChatIdSafe();
    const log = getLatestDebugLog(chatId);
    const consoleLines = getConsoleLines();
    const statusCls = !log ? '' : (log.error ? 'is-err' : (log.status === '已取消' || log.status === '已作废' ? 'is-warn' : 'is-ok'));
    const failedAttempts = (log?.attempts || []).filter((a) => !!a.error).length;

    container.innerHTML = `
      <div class="cg-scroll-pane">
        <div class="cg-log-layout">
          <section class="cg-log-card">
            <div class="cg-log-head">
              <div>
                <div style="font-weight:700;color:var(--cg-gold);font-size:1.02em;">📜 最近一次同步诊断记录</div>
                <div class="cg-log-meta">版本 v${esc(CG_VERSION)} · 按聊天独立保存最近 8 份 · 新一轮彻底隔离不串台</div>
              </div>
              ${log ? `<span class="cg-log-status ${statusCls}">${esc(log.status || '—')}</span>` : ''}
            </div>

            ${log ? `
              <div class="cg-inj-diag" style="margin:8px 0;">
                <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">模式 / 通路</div><div class="cg-inj-stat-val" title="${esc(log.mode)}">${esc(log.transport || log.mode || '—')}</div></div>
                <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">模型</div><div class="cg-inj-stat-val" title="${esc(log.model)}">${esc(log.model || '—')}</div></div>
                <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">耗时 / 尝试</div><div class="cg-inj-stat-val is-ok">${((log.durationMs || 0) / 1000).toFixed(1)}s · ${Math.max(1, (log.attempts || []).length)} 次</div></div>
                <div class="cg-inj-stat"><div class="cg-inj-stat-lbl">新增 / 更新</div><div class="cg-inj-stat-val is-save">+${log.added || 0} / ~${log.updated || 0}</div></div>
              </div>
              <div class="cg-log-meta" style="margin-bottom:6px;">
                时间：${esc(formatDateTime(new Date(log.time || Date.now())))} ｜ 模式：${esc(log.mode || '—')} ｜ 锚点楼层：${log.floor >= 0 ? `#${log.floor}` : '—'}
              </div>
              ${log.summary ? `<div class="cg-log-summary">${esc(log.summary)}</div>` : ''}
              ${(log.notes || []).length ? `
                <div class="cg-log-notes">
                  ${log.notes.map((n) => `<div>· ${esc(n)}</div>`).join('')}
                </div>
              ` : ''}

              ${(log.guardDetails || []).length ? `
                <div class="cg-inj-subbox" style="margin-top:8px;">
                  <div class="cg-inj-subttl"><span>⚖ 情感硬校验逐条拦截明细（${log.guardDetails.length} 条）</span></div>
                  <div class="cg-log-notes">
                    ${log.guardDetails.map((g) => `<div>· ${esc(g)}</div>`).join('')}
                  </div>
                </div>
              ` : ''}

              ${log.error ? `
                <div class="cg-log-sec">
                  <button type="button" class="cg-log-toggle" data-ltog="error">${this.logCollapsed.error ? '▸' : '▾'} 报错详情</button>
                  ${this.logCollapsed.error ? '' : `<pre class="cg-log-pre is-error">${esc(log.error)}</pre>`}
                </div>
              ` : ''}

              ${(log.attempts || []).length > 1 ? `
                <div class="cg-log-sec">
                  <button type="button" class="cg-log-toggle" data-ltog="attempts">${this.logCollapsed.attempts ? '▸' : '▾'} 每次尝试完整原文（共 ${log.attempts.length} 次，失败 ${failedAttempts} 次 · 不截断）</button>
                  ${this.logCollapsed.attempts ? '' : `
                    <div class="cg-log-attempts">
                      ${log.attempts.map((a) => `
                        <div class="cg-log-attempt">
                          <div class="cg-log-meta" style="color:${a.error ? 'var(--cg-enemy-bright)' : '#8ce8ba'};">
                            第 ${a.attempt} 次 · ${a.error ? `失败：${esc(a.error)}` : '✓ 校验通过'}
                          </div>
                          <pre class="cg-log-pre${a.error ? ' is-error' : ''}">${esc(a.raw ?? '（本次未拿到响应正文）')}</pre>
                        </div>
                      `).join('')}
                    </div>
                  `}
                </div>
              ` : ''}

              <div class="cg-log-sec">
                <button type="button" class="cg-log-toggle" data-ltog="request">${this.logCollapsed.request ? '▸' : '▾'} 发送给模型的完整请求（${(log.request || '').length} 字）</button>
                ${this.logCollapsed.request ? '' : `<pre class="cg-log-pre">${esc(log.request || '（本次为本地 MVU 解析，无模型请求）')}</pre>`}
              </div>

              <div class="cg-log-sec">
                <button type="button" class="cg-log-toggle" data-ltog="response">${this.logCollapsed.response ? '▸' : '▾'} 模型最终原始输出（${(log.response || '').length} 字）</button>
                ${this.logCollapsed.response ? '' : `<pre class="cg-log-pre">${esc(log.response || '（空）')}</pre>`}
              </div>

              <div class="cg-inline-row" style="flex-wrap:wrap;margin-top:10px;">
                <button type="button" class="cg-btn cg-btn-primary cg-btn-sm" id="log-copy-err">📋 复制脱敏报错发给助手</button>
                <button type="button" class="cg-btn cg-btn-sm" id="log-copy-rec">复制完整同步记录</button>
                <button type="button" class="cg-btn cg-btn-sm" id="log-preview-inj">👁 预览当前注入</button>
                <button type="button" class="cg-btn cg-btn-sm cg-btn-danger" id="log-clear">清空本聊天日志</button>
              </div>
            ` : `
              <div class="cg-empty-state" style="padding:24px 10px;">
                当前聊天还没有同步诊断记录。<br/>点击右上角 <b>↻ 同步记录</b> 后，请求、输出、每次重试原文与情感硬校验明细都会留档在这里。
                <div style="margin-top:10px;">
                  <button type="button" class="cg-btn cg-btn-sm" id="log-preview-inj">👁 预览当前注入内容</button>
                </div>
              </div>
            `}
          </section>

          <section class="cg-log-card">
            <div class="cg-log-head">
              <div style="font-weight:700;color:var(--cg-gold);font-size:0.95em;">🖥 插件控制台输出（最近 ${consoleLines.length} / 150 条）</div>
              <button type="button" class="cg-btn cg-btn-sm" id="log-clear-console">清空</button>
            </div>
            <div class="cg-console-box">
              ${consoleLines.length ? consoleLines.map((ln) => `
                <div class="cg-console-line is-${esc(ln.level)}">
                  <span class="cg-console-time">${esc(new Date(ln.time).toLocaleTimeString('zh-CN', { hour12: false }))}</span>
                  <span>${esc(ln.text)}</span>
                </div>
              `).join('') : '<div class="cg-empty-text" style="font-size:0.85em;">（暂无插件控制台输出）</div>'}
            </div>
          </section>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-ltog]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.ltog;
        this.logCollapsed[k] = !this.logCollapsed[k];
        this.render({ preserveScroll: true });
      });
    });
    container.querySelector('#log-copy-err')?.addEventListener('click', async () => {
      const text = formatErrorReport(log, this.settings.subApi?.baseUrl || '');
      const ok = await copyTextSafe(text);
      showToast(ok ? '已复制脱敏诊断报告（可直接发给助手排查）' : '复制失败', !ok);
    });
    container.querySelector('#log-copy-rec')?.addEventListener('click', async () => {
      const ok = await copyTextSafe(formatSyncRecord(log));
      showToast(ok ? '已复制完整同步记录' : '复制失败', !ok);
    });
    container.querySelector('#log-preview-inj')?.addEventListener('click', () => this._openInjectPreviewModal());
    container.querySelector('#log-clear')?.addEventListener('click', () => {
      clearDebugLog(chatId);
      this.render({ preserveScroll: true });
      showToast('已清空本聊天同步日志');
    });
    container.querySelector('#log-clear-console')?.addEventListener('click', () => {
      clearConsoleLines();
      this.render({ preserveScroll: true });
    });
  }

  _renderSettingsTab(container) {
    const s = this.settings;
    const wl = { ...DEFAULT_WORD_LIMITS, ...(s.wordLimits || {}) };
    const themes = [
      { id: 'sapphire',  name: '星辉典籍', dot: 'linear-gradient(135deg,#122347 50%,#faf6ec 50%)' },
      { id: 'parchment', name: '羊皮古卷', dot: 'linear-gradient(135deg,#4b3624 50%,#fdfbf6 50%)' },
      { id: 'crimson',   name: '绯夜秘录', dot: 'linear-gradient(135deg,#2c0c17 50%,#fcf6f7 50%)' },
      { id: 'moonlight', name: '月影琉璃', dot: 'linear-gradient(135deg,#1d193a 50%,#f7f7fc 50%)' },
    ];
    const arkTop = isVolcengineArkUrl(s.subApi?.baseUrl) ? ARK_AGENT_PLAN_MODELS : [];
    const allModels = Array.from(new Set([...arkTop, ...(this.savedModels || []), ...KNOWN_MODELS])).filter(Boolean);
    const subSummary = isSubApiReady(s) ? `${s.subApi.model}${s.subApi.creativeModel ? ` + 精修:${s.subApi.creativeModel}` : ''}` : '未配置';
    const fwLabel = FONT_WEIGHT_OPTIONS.find(x => x.id === String(s.fontWeight || 'default'))?.label || '默认';
    const lookSummary = `${THEME_NAMES[s.theme] || '星辉典籍'} · ${FONT_NAMES[s.fontFamily] || '默认'} · ${s.fontSize}px · ${fwLabel}`;
    const wlSummary = `背景 ${wl.background || '不限'} / 私密 ${wl.privatePart || '不限'} / 日记 ${wl.diary}`;

    container.innerHTML = `
      <div class="cg-scroll-pane">
        <div class="cg-settings-grid">

          <!-- 1. 基础记录设置（默认展开） -->
          <details class="cg-fold" ${this._foldAttr('set-basic', true)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">◈ 基础记录设置</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-basic">${s.archiveDetail === 'compact' ? '精简档案' : '详细档案'} · 最近 ${s.historyDepth} 层</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field">
                  <label>档案资料显示</label>
                  <div class="cg-seg" id="set-archiveDetail-seg">
                    <button type="button" class="cg-seg-btn${s.archiveDetail === 'compact' ? ' is-active' : ''}" data-detail="compact">精简</button>
                    <button type="button" class="cg-seg-btn${s.archiveDetail !== 'compact' ? ' is-active' : ''}" data-detail="detailed">详细</button>
                  </div>
                </div>
                <div class="cg-field">
                  <label>记录模式</label>
                  <select class="cg-select" id="set-recordMode">
                    <option value="hybrid" ${s.recordMode === 'hybrid' ? 'selected' : ''}>混合（优先 MVU + 副 API）</option>
                    <option value="mvu" ${s.recordMode === 'mvu' ? 'selected' : ''}>MVU 变量模式</option>
                    <option value="sub_api" ${s.recordMode === 'sub_api' ? 'selected' : ''}>副 API 检索模式</option>
                    <option value="main_api" ${s.recordMode === 'main_api' ? 'selected' : ''}>酒馆主 API（简易 · 仅手动）</option>
                  </select>
                </div>
                <div class="cg-field is-full" id="main-api-box-wrap" style="${s.recordMode === 'main_api' ? '' : 'display:none;'}">
                  <div class="cg-main-api-box${s.mainApi?.enabled ? ' is-unlocked' : ''}" id="main-api-box">
                    <div class="cg-check-row" style="justify-content:space-between;">
                      <label class="cg-check" style="font-weight:700;color:${s.mainApi?.enabled ? '#8ce8ba' : 'var(--cg-gold)'};">
                        <input type="checkbox" id="set-mainApiEnabled" ${s.mainApi?.enabled ? 'checked' : ''}/>
                        手动授权启用「酒馆主 API」单次同步（默认锁定，绝不自动关联）
                      </label>
                      <span class="cg-badge">${s.mainApi?.enabled ? '已手动解锁' : '未解锁'}</span>
                    </div>
                    <label class="cg-check">
                      <input type="checkbox" id="set-mainApiTwoStage" ${s.mainApi?.twoStageDiscover ? 'checked' : ''}/>
                      启用两阶段角色发现（默认关闭，仅消耗 1 次主 API 请求；开启则消耗 2 次）
                    </label>
                    <div class="cg-hint-line" style="margin-top:0;">
                      • 安全保护：此模式<strong>不会</strong>随「AI 回复后自动同步」后台触发，也<strong>不会</strong>在副 API 缺失时自动回退；仅在您主动点顶部「↻ 同步记录」时消耗 1 次主 API 额度。<br/>
                      • 省流建议：若不想多花一次 API 请求，推荐改用 <strong>MVU 变量模式</strong> + 下方「⚡ 典籍注入与省 Token」，让主 AI 写正文时顺带吐出 <code>&lt;grimoire_update&gt;</code> 增量块。
                    </div>
                  </div>
                </div>
                <div class="cg-field">
                  <label>物品记录范围</label>
                  <select class="cg-select" id="set-inventoryScope">
                    <option value="all" ${s.inventoryScope === 'all' ? 'selected' : ''}>全角色记录</option>
                    <option value="user_only" ${s.inventoryScope === 'user_only' ? 'selected' : ''}>仅记录主角 {{user}}</option>
                  </select>
                </div>
                <div class="cg-field">
                  <label><span>读取最近层数</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-historyDepth">${s.historyDepth} 层</span>${resetMiniBtnHtml('id="rst-historyDepth"', Number(s.historyDepth) !== DEFAULT_SETTINGS.historyDepth, `恢复默认（${DEFAULT_SETTINGS.historyDepth} 层）`)}</span></label>
                  <input class="cg-range" type="range" id="set-historyDepth" min="2" max="40" step="1" value="${s.historyDepth}"/>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-check-row">
                    <label class="cg-check"><input type="checkbox" id="set-autoRecord" ${s.autoRecord ? 'checked' : ''}/><span>AI 回复后自动同步</span></label>
                    <label class="cg-check" title="重摇回复（Swipe）或删楼时，自动回溯到该楼层同步前的轻量化快照，避免好恶感重复叠加"><input type="checkbox" id="set-autoRollback" ${s.autoRollbackOnSwipe !== false ? 'checked' : ''}/><span>重摇 / 删楼自动回溯快照</span></label>
                    <label class="cg-check"><input type="checkbox" id="src-charCard" ${s.sources.charCard ? 'checked' : ''}/>角色卡参考</label>
                    <label class="cg-check"><input type="checkbox" id="src-chatBody" ${s.sources.chatBody ? 'checked' : ''}/>聊天正文</label>
                    <label class="cg-check"><input type="checkbox" id="src-cot" ${s.sources.cot ? 'checked' : ''}/>思维链</label>
                    <label class="cg-check"><input type="checkbox" id="src-worldInfo" ${s.sources.worldInfo ? 'checked' : ''}/>世界书</label>
                    <label class="cg-check"><input type="checkbox" id="src-persona" ${s.sources.persona ? 'checked' : ''}/>{{user}} 人设</label>
                  </div>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-inj-subbox" style="margin-top:2px;">
                    <div class="cg-inj-subttl"><span>🛡 独立数据源开关（严禁扫描裸正文 / 人设自动乱灌条目）</span></div>
                    <div class="cg-check-row" style="flex-direction:column;align-items:flex-start;gap:7px;">
                      <label class="cg-check" title="按 Mvu.getMvuData → 最新楼层变量 → 聊天变量 三级权威读取，避免已删键从旧楼层复活">
                        <input type="checkbox" id="ds-readHostStat" ${s.dataSources?.readHostStat !== false ? 'checked' : ''}/>
                        <span><b>① 读取宿主 MVU 变量</b>（<code>stat_data</code> · 三级权威读取链）</span>
                      </label>
                      <label class="cg-check" title="仅解析主 AI 显式输出的 <grimoire_update>...</grimoire_update> 协议块，绝不扫裸正文或其他折叠标签">
                        <input type="checkbox" id="ds-readGrimoireTag" ${s.dataSources?.readGrimoireTag !== false ? 'checked' : ''}/>
                        <span><b>② 解析专属 <code>&lt;grimoire_update&gt;</code> 协议块</b>（外挂状态栏必开；聊天气泡按真实入库状态显示）</span>
                      </label>
                      <label class="cg-check" title="兼容 ST-UniPhone / 标准 MVU 的 <UpdateVariable><JSONPatch>[...]</JSONPatch>（RFC 6902），仅解析显式标签，绝不扫裸正文">
                        <input type="checkbox" id="ds-readJsonPatch" ${s.dataSources?.readJsonPatch !== false ? 'checked' : ''}/>
                        <span><b>③ 兼容解析 <code>&lt;UpdateVariable&gt;</code> <code>&lt;JSONPatch&gt;</code></b>（RFC 6902 增量补丁）</span>
                      </label>
                      <label class="cg-check" title="默认关闭以防纯文字卡被误抓；开启后副 API / 主 API 可写入物品/道具/技能，且仍强制经过严苛分类过滤">
                        <input type="checkbox" id="ds-allowSubApiInventory" ${s.dataSources?.allowSubApiInventory === true ? 'checked' : ''}/>
                        <span><b>④ 允许副/主 API 写入物品 / 道具 / 技能</b>（默认关；服饰穿戴与自动补全不受影响）</span>
                      </label>
                    </div>
                  </div>
                </div>
                <div class="cg-field is-full" style="padding-top:6px;border-top:1px dashed var(--cg-border);">
                  <label class="cg-check">
                    <input type="checkbox" id="set-showImmoralMark" ${s.showImmoralMark !== false ? 'checked' : ''}/>
                    <span>私密档案：非主角复数对象显示紫色<b style="color:#d896ff;font-style:italic;letter-spacing:0.08em;margin:0 2px;">「背德」</b>艺术字（主角档案自动豁免）</span>
                  </label>
                </div>
              </div>
              <div class="cg-fold-foot-reset">
                <div class="cg-hint-line">主角规则：第 1 页固定为 {{user}} 人设预设；若与角色卡内主角名字冲突，以人设预设为准，自动舍弃剔除角色卡主角。</div>
                <button class="cg-btn cg-btn-sm" id="set-rst-basic" type="button">↺ 恢复本区默认</button>
              </div>
            </div>
          </details>

          <!-- 1b. 典籍注入与省 Token（观测者同款双通道底层拦截，默认折叠） -->
          ${(() => {
            const inj = { ...DEFAULT_SETTINGS.inject, ...(s.inject || {}) };
            const f = { ...DEFAULT_SETTINGS.inject.fields, ...(inj.fields || {}) };
            const rt = getInjectRuntimeStats();
            const curPrev = buildGrimoireInjectionPayload({ data: this.data, settings: s, ctx: getSTContext(), turnNumber: 1 });
            const fullPrev = buildGrimoireInjectionPayload({ data: this.data, settings: s, ctx: getSTContext(), turnNumber: 1, forceFullCompare: true });
            const savePct = fullPrev.stats.estTokens > 0
              ? Math.max(0, Math.round((1 - curPrev.stats.estTokens / fullPrev.stats.estTokens) * 100))
              : 0;
            const presetLbl = TOKEN_INJECT_PRESETS[inj.tokenPreset]?.label || '自定义';
            const modeShort = inj.outputMode === 'auto_adapt' ? '智能适配'
              : inj.outputMode === 'state_and_rule' ? '状态+规则'
              : inj.outputMode === 'state_only' ? '仅注状态' : '仅注规则';
            const fieldDefs = [
              ['basic', '基础身份'],
              ['personality', '性格与心理'],
              ['power', '力量 / 财富'],
              ['outfit', '外形与着装'],
              ['equipment', '武器装备'],
              ['inventory', '物品 / 道具 / 技能'],
              ['bonds', '羁绊好感'],
              ['encounters', '命运邂逅'],
              ['privateProfile', '私密档案'],
              ['diary', '最新日记'],
            ];
            return `
          <details class="cg-fold" id="fold-inject" ${this._foldAttr('set-inject', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">⚡ 典籍注入与省 Token</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-inject">${inj.enabled ? `${modeShort} · ${presetLbl} · ~${curPrev.stats.estTokens} tok` : '已关闭'}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-inj-diag">
                <div class="cg-inj-stat">
                  <div class="cg-inj-stat-lbl">当前预估注入</div>
                  <div class="cg-inj-stat-val" id="inj-stat-tok">${inj.enabled ? `~${curPrev.stats.estTokens} tok` : '0 tok'}</div>
                </div>
                <div class="cg-inj-stat">
                  <div class="cg-inj-stat-lbl">相比完整版节省</div>
                  <div class="cg-inj-stat-val is-save" id="inj-stat-save">${inj.enabled ? `${savePct}%（↓${Math.max(0, fullPrev.stats.estTokens - curPrev.stats.estTokens)}）` : '—'}</div>
                </div>
                <div class="cg-inj-stat">
                  <div class="cg-inj-stat-lbl">注入角色 / 拦截</div>
                  <div class="cg-inj-stat-val is-ok" id="inj-stat-hit">${curPrev.stats.charsIncluded}/${curPrev.stats.charsTotal} 人 · ${rt.interceptCount} 次</div>
                </div>
                <div class="cg-inj-stat">
                  <div class="cg-inj-stat-lbl">历史剥离已省</div>
                  <div class="cg-inj-stat-val is-save" id="inj-stat-strip">~${rt.totalSavedTokens} tok</div>
                </div>
              </div>

              <div class="cg-inj-banner" id="inj-var-banner">
                <span>变量探测：<b>${esc(curPrev.stats.nativeVarSummary)}</b></span>
                <span>通道：<code>${esc(inj.channel === 'hook' ? (rt.channelBound || 'makeLast 拦截') : (inj.channel === 'worldbook' ? '标准世界书（蓝/绿灯）' : '原生扩展槽'))}</code></span>
              </div>

              <div class="cg-form-grid">
                <div class="cg-field is-full">
                  <div class="cg-check-row">
                    <label class="cg-check"><input type="checkbox" id="inj-enabled" ${inj.enabled ? 'checked' : ''}/><b>启用典籍专属注入引擎</b>（观测者同款底层拦截，自动接管旧槽防重复）</label>
                  </div>
                </div>

                <div class="cg-field is-full">
                  <label>全适配注入模式</label>
                  <div class="cg-seg" id="inj-mode-seg">
                    <button type="button" class="cg-seg-btn${inj.outputMode === 'auto_adapt' ? ' is-active' : ''}" data-imode="auto_adapt" title="自动检测角色卡是否自带 MVU 变量：无自带变量时注入状态+增量协议，有自带变量时仅注状态避免重复输出">智能全适配（推荐）</button>
                    <button type="button" class="cg-seg-btn${inj.outputMode === 'state_and_rule' ? ' is-active' : ''}" data-imode="state_and_rule" title="强制注入状态快照 + 要求 AI 末尾输出 <grimoire_update>">状态 + 更新规则</button>
                    <button type="button" class="cg-seg-btn${inj.outputMode === 'state_only' ? ' is-active' : ''}" data-imode="state_only" title="仅注入精简档案记忆，不要求主 AI 输出标签（零输出 Token，适合搭配副 API）">仅注状态（零输出）</button>
                    <button type="button" class="cg-seg-btn${inj.outputMode === 'rule_only' ? ' is-active' : ''}" data-imode="rule_only" title="仅要求 AI 输出 <grimoire_update>，不注入当前状态">仅注规则</button>
                  </div>
                </div>

                <div class="cg-field">
                  <label>注入通道</label>
                  <div class="cg-seg" id="inj-chan-seg">
                    <button type="button" class="cg-seg-btn${inj.channel === 'hook' ? ' is-active' : ''}" data-ichan="hook">底层拦截 makeLast</button>
                    <button type="button" class="cg-seg-btn${inj.channel === 'extension_prompt' ? ' is-active' : ''}" data-ichan="extension_prompt">原生扩展槽</button>
                    <button type="button" class="cg-seg-btn${inj.channel === 'worldbook' ? ' is-active' : ''}" data-ichan="worldbook" title="写入标准 SillyTavern 世界书：1 条蓝灯常驻简报（注释围栏分区）+ N 条绿灯按需档案">标准世界书 ✦</button>
                  </div>
                </div>

                <div class="cg-field">
                  <label><span>注入位置</span><span class="cg-val-chip" id="inj-depth-wrap" style="display:${inj.position === 'depth' ? 'inline-flex' : 'none'};align-items:center;gap:4px;">倒数 <input class="cg-input cg-num-mini" type="number" id="inj-depth" min="0" max="20" value="${inj.depth}" style="width:48px;padding:1px 4px;"/> 层 ${resetMiniBtnHtml('id="rst-inj-depth"', Number(inj.depth) !== DEFAULT_SETTINGS.inject.depth, `恢复默认（${DEFAULT_SETTINGS.inject.depth} 层）`)}</span></label>
                  <div class="cg-seg" id="inj-pos-seg">
                    <button type="button" class="cg-seg-btn${inj.position === 'tail' ? ' is-active' : ''}" data-ipos="tail">末尾锚点</button>
                    <button type="button" class="cg-seg-btn${inj.position === 'top' ? ' is-active' : ''}" data-ipos="top">顶部系统</button>
                    <button type="button" class="cg-seg-btn${inj.position === 'depth' ? ' is-active' : ''}" data-ipos="depth">指定深度</button>
                  </div>
                </div>

                <div class="cg-field is-full">
                  <div class="cg-check-row">
                    <label class="cg-check" title="若预设末尾含未闭合的 <thinking>/<thought>/<cot> 预填，自动追加一句极短的状态核对提醒"><input type="checkbox" id="inj-cotPrefill" ${inj.cotPrefillAnchor ? 'checked' : ''}/>思维链 Prefill 轻校准</label>
                    <label class="cg-check" title="附加观测者 v5.4 识别的防清洗白名单标记，防止其预设清洗正则误改 JSON 协议"><input type="checkbox" id="inj-obsCompat" ${inj.observerCompat !== false ? 'checked' : ''}/>观测者防误清洗保护</label>
                    <label class="cg-check" title="隐藏聊天气泡中 AI 输出的 <grimoire_update> 裸文本（兼容 DOMPurify 剥离标签形态）"><input type="checkbox" id="inj-hideInChat" ${inj.hideInChat !== false ? 'checked' : ''}/>隐藏气泡内更新标签</label>
                    <label class="cg-check" title="隐藏标签后在消息底部展示极简「✦ 星辉典籍已收录」点击微条"><input type="checkbox" id="inj-showChip" ${inj.showChatChip !== false ? 'checked' : ''}/>显示同步微条</label>
                    <label class="cg-check" title="省 Token 默认关闭；开启后将典籍中的脱衣/穿戴操作与实时着装同步给主 AI，使其自然体现在正文互动中"><input type="checkbox" id="inj-outfitToStory" ${inj.outfitToStory === true ? 'checked' : ''}/>着装变化同步正文</label>
                    <label class="cg-check" title="同步把精简镜像写入宿主 stat_data.grimoire（仅写指定子路径，不覆盖角色卡原有变量）"><input type="checkbox" id="inj-syncVars" ${inj.syncToHostVars ? 'checked' : ''}/>镜像写入 stat_data</label>
                  </div>
                </div>
              </div>

              <!-- 节省 Token 专项 -->
              <div class="cg-inj-subbox">
                <div class="cg-inj-subttl">
                  <span>🍃 节省 Token 专项策略</span>
                  <span class="cg-inj-save-pill" id="inj-save-badge">较完整注入省 ${savePct}%</span>
                </div>
                <div class="cg-seg" id="inj-preset-seg" style="margin-bottom:9px;">
                  <button type="button" class="cg-seg-btn${inj.tokenPreset === 'ultra' ? ' is-active' : ''}" data-ipreset="ultra">极限省流</button>
                  <button type="button" class="cg-seg-btn${inj.tokenPreset === 'balanced' ? ' is-active' : ''}" data-ipreset="balanced">均衡推荐</button>
                  <button type="button" class="cg-seg-btn${inj.tokenPreset === 'full' ? ' is-active' : ''}" data-ipreset="full">完整注入</button>
                </div>
                <div class="cg-check-row" style="margin-bottom:9px;">
                  <label class="cg-check" title="发给模型前自动剥离历史 AI 回复里的旧 <grimoire_update>（最核心省流！）"><input type="checkbox" id="inj-stripHist" ${inj.stripHistoryBlocks !== false ? 'checked' : ''}/>剥离历史更新块</label>
                  <label class="cg-check" title="扫描最近聊天文本，仅注入已出场/提及角色（始终保留主角与当前角色卡）"><input type="checkbox" id="inj-onlyActive" ${inj.onlyActiveChars !== false ? 'checked' : ''}/>仅注在场角色</label>
                  <label class="cg-check" title="用紧凑单行协议替代 2700 字完整示例 JSON，每轮直省 ~700-1000 Token"><input type="checkbox" id="inj-compactSchema" ${inj.compactSchema !== false ? 'checked' : ''}/>紧凑单行协议</label>
                  <label class="cg-check" title="指令要求 AI 仅在有新增或变化时才输出标签，无变化直接省略"><input type="checkbox" id="inj-onlyDelta" ${inj.onlyDeltaOutput !== false ? 'checked' : ''}/>仅变化时输出</label>
                  <label class="cg-check" title="私密档案未勾选时，若最近 3 层正文出现亲密描写则按需临时注入"><input type="checkbox" id="inj-privWake" ${inj.privateAutoWake ? 'checked' : ''}/>亲密剧情唤醒私密</label>
                  <label class="cg-check" title="剥离较早楼层的原生 <UpdateVariable>（始终保留最新 1 条，默认关闭）"><input type="checkbox" id="inj-stripUV" ${inj.stripHistoryUV ? 'checked' : ''}/>剥离较早 UpdateVariable</label>
                </div>
                <div class="cg-form-grid" style="margin-top:4px;">
                  <div class="cg-field">
                    <label><span>最多注入角色数</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-inj-maxChars">${inj.maxCharsCount} 人</span>${resetMiniBtnHtml('id="rst-inj-maxChars"', Number(inj.maxCharsCount) !== DEFAULT_SETTINGS.inject.maxCharsCount, `恢复默认（${DEFAULT_SETTINGS.inject.maxCharsCount} 人）`)}</span></label>
                    <input class="cg-range" type="range" id="inj-maxChars" min="1" max="20" step="1" value="${inj.maxCharsCount}"/>
                  </div>
                  <div class="cg-field">
                    <label><span>在场判定回溯</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-inj-lookback">最近 ${inj.activeLookback} 层</span>${resetMiniBtnHtml('id="rst-inj-lookback"', Number(inj.activeLookback) !== DEFAULT_SETTINGS.inject.activeLookback, `恢复默认（最近 ${DEFAULT_SETTINGS.inject.activeLookback} 层）`)}</span></label>
                    <input class="cg-range" type="range" id="inj-lookback" min="2" max="20" step="1" value="${inj.activeLookback}"/>
                  </div>
                  <div class="cg-field">
                    <label><span>快照字数预算（0=不限）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-inj-budget">${inj.maxCharBudget > 0 ? `${inj.maxCharBudget} 字` : '不限'}</span>${resetMiniBtnHtml('id="rst-inj-budget"', Number(inj.maxCharBudget) !== DEFAULT_SETTINGS.inject.maxCharBudget, `恢复默认（${DEFAULT_SETTINGS.inject.maxCharBudget} 字）`)}</span></label>
                    <input class="cg-range" type="range" id="inj-budget" min="0" max="3600" step="100" value="${inj.maxCharBudget}"/>
                  </div>
                  <div class="cg-field">
                    <label>更新规则注入频率</label>
                    <select class="cg-select" id="inj-interval" style="padding:5px 8px;">
                      <option value="1" ${inj.ruleInterval === 1 ? 'selected' : ''}>每轮注入（最稳）</option>
                      <option value="2" ${inj.ruleInterval === 2 ? 'selected' : ''}>每 2 轮注入（省流）</option>
                      <option value="3" ${inj.ruleInterval === 3 ? 'selected' : ''}>每 3 轮注入（超省）</option>
                    </select>
                  </div>
                </div>
              </div>

              <!-- 按需勾选注入栏目 -->
              <div class="cg-inj-subbox">
                <div class="cg-inj-subttl"><span>📋 按需注入栏目（未穿戴库存已自动过滤）</span></div>
                <div class="cg-inj-field-pills" id="inj-fields-wrap">
                  ${fieldDefs.map(([k, lbl]) => `
                    <label class="cg-inj-fpill${f[k] ? ' is-on' : ''}">
                      <input type="checkbox" data-ifield="${k}" ${f[k] ? 'checked' : ''}/>
                      <span>${f[k] ? '✓ ' : ''}${lbl}</span>
                    </label>
                  `).join('')}
                </div>
              </div>

              <div class="cg-form-grid" style="margin-top:9px;">
                <div class="cg-field is-full">
                  ${(() => {
                    const wb = { ...DEFAULT_SETTINGS.inject.worldbook, ...(inj.worldbook || {}) };
                    const wbs = getWorldbookRuntimeStatus();
                    const isWbMode = inj.channel === 'worldbook';
                    return `
                      <div class="cg-wb-box" id="inj-wb-panel">
                        <div class="cg-inj-subttl">
                          <span>📚 标准世界书双灯通道 &amp; 读取防自反馈（v1.5.0）</span>
                          <span class="cg-badge" style="color:${isWbMode ? '#8ce8ba' : 'var(--cg-text-faint)'};">${isWbMode ? '当前启用写入' : '仅启用读排除'}</span>
                        </div>
                        <div id="inj-wb-write-opts" style="display:${isWbMode ? 'flex' : 'none'};flex-direction:column;gap:8px;">
                          <div class="cg-field">
                            <label>世界书落点（跨 iframe 串行写锁 · 绝不覆盖原卡其他条目）</label>
                            <div class="cg-seg" id="wb-target-seg">
                              <button type="button" class="cg-seg-btn${wb.targetMode === 'primary' ? ' is-active' : ''}" data-wbmode="primary">角色卡主世界书</button>
                              <button type="button" class="cg-seg-btn${wb.targetMode === 'chat' ? ' is-active' : ''}" data-wbmode="chat" title="群聊推荐：写入当前聊天专属世界书">聊天世界书（群聊推荐）</button>
                              <button type="button" class="cg-seg-btn${wb.targetMode === 'linked' ? ' is-active' : ''}" data-wbmode="linked" title="创建独立 CG_Grimoire_* 世界书并挂载到角色卡附加世界书，零侵入原书">独立挂载书（推荐）</button>
                            </div>
                          </div>
                          <div class="cg-check-row" style="flex-direction:column;align-items:flex-start;gap:6px;">
                            <label class="cg-check"><input type="checkbox" id="wb-splitGreen" ${wb.splitGreenEntries !== false ? 'checked' : ''}/><span>拆出<b>绿灯按需档案</b>（<code>【星辉】档案·角色名</code>，平时 0 Token，提到名字才激活；双向防递归 + 敏感词脱敏）</span></label>
                            <label class="cg-check"><input type="checkbox" id="wb-privGreen" ${wb.includePrivateGreen === true ? 'checked' : ''}/><span>绿灯同时拆出私密档案（<code>【星辉】私密·角色名</code>，默认关）</span></label>
                            <label class="cg-check"><input type="checkbox" id="wb-emoFence" ${wb.includeEmotionFence === true ? 'checked' : ''}/><span>将情感规则合并写入蓝灯简报的 <code>&lt;!-- cg:emotion --&gt;</code> 围栏分区（开启后自动避让 Hook/原生槽防重复）</span></label>
                            <label class="cg-check"><input type="checkbox" id="wb-autoSync" ${wb.autoSyncOnSave !== false ? 'checked' : ''}/><span>同步记录或修改设置后自动防抖写入世界书</span></label>
                          </div>
                          <div class="cg-wb-status is-${esc(wbs.status || 'idle')}" id="wb-status-line">
                            状态：${esc(wbs.message || '尚未写入')}
                          </div>
                          <div class="cg-inline-row" style="flex-wrap:wrap;">
                            <button class="cg-btn cg-btn-primary cg-btn-sm" id="wb-sync-now" type="button">📚 立即写入世界书</button>
                            <button class="cg-btn cg-btn-sm" id="wb-remove-now" type="button">🧹 移除典籍条目</button>
                            <button class="cg-btn cg-btn-sm" id="wb-dup-card" type="button" title="借鉴 ST-UniPhone：复制一份当前角色卡副本，无损测试挂载不碰原卡">📑 复制原卡副本</button>
                            <button class="cg-btn cg-btn-sm" id="wb-clean-orphans" type="button" title="清理已删除角色卡残留的独立 CG_Grimoire_* 世界书">🗑 清理孤儿世界书</button>
                          </div>
                        </div>
                        <details class="cg-details" style="margin-top:2px;" ${this._foldAttr('set-inj-wb-excl', false)}>
                          <summary>🛡 世界书读取防自反馈 &amp; 排除名单（所有通道通用）</summary>
                          <div class="cg-hint-line" style="margin:6px 0 4px;">副 API 采集世界书时已自动跳过<b>星辉典籍</b>自身生成的蓝/绿灯条目。如需额外排除其他插件或规则/状态栏/模板条目，请每行填一个关键词（标题/备注包含即跳过，不按逗号切分）：</div>
                          <textarea class="cg-textarea" id="wb-excludeNames" rows="3" placeholder="例如：&#10;MVU变量更新&#10;文风规范&#10;状态栏模板">${esc(wb.excludeNames || '')}</textarea>
                          <label class="cg-check" style="margin-top:6px;">
                            <input type="checkbox" id="wb-useEjs" ${wb.useEjsEval !== false ? 'checked' : ''}/>
                            <span>若宿主已安装 <code>EjsTemplate</code>，读取含 <code>&lt;% ... %&gt;</code> 的世界书条目时自动求值</span>
                          </label>
                        </details>
                      </div>
                    `;
                  })()}
                </div>
                <div class="cg-field is-full">
                  <details class="cg-details" ${this._foldAttr('set-inj-note', false)}>
                    <summary>附加自定义状态栏注入提示（可选）</summary>
                    <textarea class="cg-textarea" id="inj-customNote" rows="2" style="margin-top:6px;" placeholder="例如：角色更换衣物或受伤后务必第一时间更新；货币统一用金币记录...">${esc(inj.customNote || '')}</textarea>
                    <div style="margin-top:6px;"><button class="cg-btn cg-btn-sm" id="rst-inj-note" type="button">↺ 清空自定义提示</button></div>
                  </details>
                </div>
                <div class="cg-field is-full">
                  ${(() => {
                    const mp = { ...DEFAULT_MVU_PROJECTOR, ...(s.mvuProjector || {}) };
                    return `
                      <div class="cg-inj-subbox">
                        <div class="cg-inj-subttl">
                          <span>⇄ 典籍 → 原卡 MVU 字段投影（有就记、没有跳过）</span>
                          <div class="cg-inline-row" style="gap:5px;">
                            <button class="cg-btn cg-btn-sm" id="proj-undo-btn" type="button" ${getLastProjectionUndoInfo() ? '' : 'disabled'} title="撤销本次会话最近一次写入原卡的投影改动">↩ 撤销</button>
                            <button class="cg-btn cg-btn-sm" id="proj-preview-btn" type="button">🔍 预览 / 诊断</button>
                          </div>
                        </div>
                        <div class="cg-check-row" style="flex-direction:column;align-items:flex-start;gap:6px;">
                          <label class="cg-check"><input type="checkbox" id="proj-enabled" ${mp.enabled !== false ? 'checked' : ''}/><span><b>启用反向投影到原卡 <code>stat_data</code></b>（仅改已存在且类型一致的键，绝不写坏 HP/SAN/载具等原卡机制）</span></label>
                          <label class="cg-check"><input type="checkbox" id="proj-autoMvuEnd" ${mp.autoOnMvuEnd !== false ? 'checked' : ''}/><span>监听 <code>VARIABLE_UPDATE_ENDED</code>：每轮原生 MVU 结算后自动对齐</span></label>
                          <label class="cg-check"><input type="checkbox" id="proj-syncBonds" ${mp.syncBonds !== false ? 'checked' : ''}/><span>同步<b>好感 / 恶感 / 关系</b>（支持嵌套节点与扁平 <code>好感度[名]</code> 映射表，无恶感键自动跳过）</span></label>
                          <label class="cg-check"><input type="checkbox" id="proj-syncUserBasic" ${mp.syncUserBasic !== false ? 'checked' : ''}/><span>同步<b>主角基础资料</b>（姓名、性别、外貌等 + <code>队伍.队长</code> 空值补填，修复“未命名”）</span></label>
                          <label class="cg-check" style="margin-left:18px;"><input type="checkbox" id="proj-userOnlyEmpty" ${mp.userBasicOnlyEmpty !== false ? 'checked' : ''}/><span>仅当原卡为空 / <code>未命名</code> / <code>User</code> 时补填（取消勾选则始终以典籍为准）</span></label>
                          <label class="cg-check"><input type="checkbox" id="proj-syncNpcBasic" ${mp.syncNpcBasic === true ? 'checked' : ''}/><span>同步<b>队友 / NPC 基础资料</b>（默认关；原卡未建档的新队友自动跳过）</span></label>
                          <label class="cg-check"><input type="checkbox" id="proj-syncOutfit" ${mp.syncOutfitText === true ? 'checked' : ''}/><span>同步<b>纯文本着装字段</b>（复杂多槽装备对象自动保护跳过）</span></label>
                          <label class="cg-check"><input type="checkbox" id="proj-syncDeath" ${mp.syncDeathStatus === true ? 'checked' : ''}/><span>同步<b>已故角色存活 / 状态键</b>（默认关；仅在原卡已有 <code>存活/状态/isDead</code> 键时生效）</span></label>
                        </div>
                        <details class="cg-details" style="margin-top:6px;" ${this._foldAttr('set-inj-proj-adv', false)}>
                          <summary>⚙ 进阶：自定义字段映射 &amp; 排除路径（冷门卡专用）</summary>
                          <div class="cg-hint-line" style="margin:6px 0 4px;">自定义映射（每行一条 <code>源 -&gt; 目标路径</code>，支持 <code>user.*</code> 与 <code>npc.*</code> + <code>{name}</code>，仅改已存在键）：</div>
                          <textarea class="cg-textarea" id="proj-customMappings" rows="2" placeholder="user.name -&gt; 队伍.队长&#10;npc.affinity -&gt; 羁绊.{name}.好感">${esc(mp.customMappings || '')}</textarea>
                          <div class="cg-hint-line" style="margin:6px 0 4px;">排除路径（每行一个路径前缀或关键词，命中则绝不覆写）：</div>
                          <textarea class="cg-textarea" id="proj-excludePaths" rows="2" placeholder="人物.外貌&#10;队友.老周.好感">${esc(mp.excludePaths || '')}</textarea>
                        </details>
                      </div>
                    `;
                  })()}
                </div>
                <div class="cg-field is-full">
                  <div class="cg-inline-row" style="flex-wrap:wrap;justify-content:space-between;">
                    <div class="cg-inline-row" style="flex-wrap:wrap;">
                      <button class="cg-btn cg-btn-primary cg-btn-sm" id="inj-preview" type="button">👁 预览注入内容 &amp; Token</button>
                      <button class="cg-btn cg-btn-sm" id="inj-push-vars" type="button">⇄ 立即写入 MVU 变量</button>
                    </div>
                    <button class="cg-btn cg-btn-sm" id="inj-reset" type="button">↺ 恢复默认</button>
                  </div>
                </div>
              </div>
            </div>
          </details>
            `;
          })()}

          <!-- 2. 外观与字体显示（默认折叠隐藏，需要才点开） -->
          <details class="cg-fold" ${this._foldAttr('set-look', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">✧ 外观与字体显示</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-look">${esc(lookSummary)}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field is-full">
                  <label>主题配色（书框 / 纸卡双色分层）</label>
                  <div class="cg-theme-swatches">
                    ${themes.map(t => `
                      <button type="button" class="cg-swatch${s.theme === t.id ? ' is-active' : ''}" data-theme="${t.id}">
                        <span class="cg-swatch-dot" style="background:${t.dot}"></span><span>${t.name}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>
                <div class="cg-field">
                  <label>
                    <span>字体风格</span>
                    <button class="cg-btn cg-btn-sm" id="ui-reset-font" type="button" style="padding:1px 7px;">↺ 恢复默认</button>
                  </label>
                  <select class="cg-select" id="ui-fontFamily">
                    <option value="default" ${s.fontFamily === 'default' ? 'selected' : ''}>默认</option>
                    <option value="serif" ${s.fontFamily === 'serif' ? 'selected' : ''}>宋体 / 衬线</option>
                    <option value="kai" ${s.fontFamily === 'kai' ? 'selected' : ''}>楷体 / 手账</option>
                    <option value="sans" ${s.fontFamily === 'sans' ? 'selected' : ''}>黑体 / 清晰</option>
                    <option value="system" ${s.fontFamily === 'system' ? 'selected' : ''}>系统字体</option>
                    <option value="custom" ${s.fontFamily === 'custom' ? 'selected' : ''}>自定义</option>
                  </select>
                </div>
                <div class="cg-field">
                  <label><span>自定义字体名</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-customFont"', !!String(s.customFont || '').trim(), '清空自定义字体')}</span></label>
                  <input class="cg-input" id="ui-customFont" value="${esc(s.customFont)}" placeholder="选“自定义”时生效"/>
                </div>
                <div class="cg-field is-full">
                  <label><span>字体粗细</span><span class="cg-val-chip" id="lbl-fontWeight">${esc(fwLabel)}</span></label>
                  <div class="cg-seg" id="ui-fontWeight-seg">
                    ${FONT_WEIGHT_OPTIONS.map(opt => `
                      <button type="button" class="cg-seg-btn${String(s.fontWeight || 'default') === opt.id ? ' is-active' : ''}" data-fw="${opt.id}" style="${opt.css ? `font-weight:${opt.css}` : ''}">${opt.label}</button>
                    `).join('')}
                  </div>
                </div>
                <div class="cg-field">
                  <label><span>全局字号</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-fontSize">${s.fontSize}px</span>${resetMiniBtnHtml('id="rst-fontSize"', Number(s.fontSize) !== DEFAULT_SETTINGS.fontSize, `恢复默认（${DEFAULT_SETTINGS.fontSize}px）`)}</span></label>
                  <input class="cg-range" type="range" id="ui-fontSize" min="11" max="22" step="0.5" value="${s.fontSize}"/>
                </div>
                <div class="cg-field">
                  <label><span>窗口缩放</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-panelScale">${s.panelScale}%</span>${resetMiniBtnHtml('id="rst-panelScale"', Number(s.panelScale) !== DEFAULT_SETTINGS.panelScale, `恢复默认（${DEFAULT_SETTINGS.panelScale}%）`)}</span></label>
                  <input class="cg-range" type="range" id="ui-panelScale" min="75" max="115" step="1" value="${s.panelScale}"/>
                </div>
                <div class="cg-field is-full">
                  <label><span>窗口最大宽度</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-panelWidth">${s.panelWidth}px</span>${resetMiniBtnHtml('id="rst-panelWidth"', Number(s.panelWidth) !== DEFAULT_SETTINGS.panelWidth, `恢复默认（${DEFAULT_SETTINGS.panelWidth}px）`)}</span></label>
                  <input class="cg-range" type="range" id="ui-panelWidth" min="680" max="1220" step="20" value="${s.panelWidth}"/>
                </div>
              </div>
              <div class="cg-fold-foot-reset">
                <span class="cg-hint-line">可单独点滑块右侧 <code>↺</code>，或一键恢复主题/字体/窗口全部默认。</span>
                <button class="cg-btn cg-btn-sm" id="ui-rst-look" type="button">↺ 恢复本区默认</button>
              </div>
            </div>
          </details>

          <!-- 3. 记录字数要求（默认折叠隐藏） -->
          <details class="cg-fold" ${this._foldAttr('set-wl', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">✒ 记录字数要求</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-wl">${esc(wlSummary)}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-seg" style="margin-top:10px;">
                ${Object.entries(WORD_LIMIT_PRESETS).map(([k, p]) => `
                  <button class="cg-seg-btn" type="button" data-wl-preset="${k}">${esc(p.label)}</button>
                `).join('')}
                <button class="cg-seg-btn" type="button" id="wl-unlimited">全部不限 (0)</button>
                <button class="cg-seg-btn" type="button" id="wl-reset-all">↺ 恢复默认</button>
              </div>
              <div class="cg-form-grid">
                ${WORD_LIMIT_FIELDS.map(f => {
                  const cur = Number(wl[f.key] ?? DEFAULT_WORD_LIMITS[f.key]);
                  const defV = DEFAULT_WORD_LIMITS[f.key];
                  const disp = (!f.noZero && cur === 0) ? '不限' : `${cur} 字`;
                  return `
                    <div class="cg-field">
                      <label><span>${esc(f.label)}</span><span class="cg-val-group"><span class="cg-val-chip" data-wl-lbl="${f.key}">${disp}</span>${resetMiniBtnHtml(`data-wl-reset="${f.key}"`, cur !== defV, `恢复默认（${defV} 字）`)}</span></label>
                      <div class="cg-range-row">
                        <input class="cg-range" type="range" data-wl-range="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}" value="${cur}"/>
                        <input class="cg-input cg-num-mini" type="number" data-wl-num="${f.key}" min="${f.min}" max="${f.max}" step="${f.step}" value="${cur}"/>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
              <div class="cg-hint-line">填 0 表示不限字数；MVU 规范与副 API 会自动同步此处要求。</div>
            </div>
          </details>

          <!-- 4. 副 API 配置（默认折叠隐藏） -->
          <details class="cg-fold" ${this._foldAttr('set-sub', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">✦ 副 API 配置</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-sub">${esc(subSummary)}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field is-full">
                  <label>接口命名预设（一键保存 / 切换多套配置）</label>
                  <div class="cg-inline-row" style="flex-wrap:wrap;margin-bottom:6px;">
                    <select class="cg-select" id="sub-preset-select" style="min-width:140px;">
                      <option value="">选择已存预设…</option>
                      ${Object.keys(s.apiPresets || {}).map((pn) => `<option value="${esc(pn)}" ${this.selectedApiPreset === pn ? 'selected' : ''}>${esc(pn)}</option>`).join('')}
                    </select>
                    <button class="cg-btn cg-btn-sm" id="sub-preset-load" type="button">加载</button>
                    <button class="cg-btn cg-btn-sm cg-btn-danger" id="sub-preset-del" type="button">删除</button>
                  </div>
                  <div class="cg-inline-row">
                    <input class="cg-input" id="sub-preset-name" placeholder="输入预设名，如 DeepSeek / Gemini Flash"/>
                    <button class="cg-btn cg-btn-sm" id="sub-preset-save" type="button">＋ 存为预设</button>
                  </div>
                </div>
                <div class="cg-field is-full">
                  <label>Base URL（OpenAI 兼容，兼容 <code>/v3</code> 如火山方舟 <code>/api/plan/v3</code>；加 <code>#</code> 可跳过补全）</label>
                  <input class="cg-input" id="sub-baseUrl" value="${esc(s.subApi.baseUrl)}" placeholder="例如：https://ark.cn-beijing.volces.com/api/plan/v3 或 https://api.deepseek.com"/>
                </div>
                <div class="cg-field">
                  <label>API Key（仅存本机）</label>
                  <div class="cg-inline-row">
                    <input class="cg-input" type="password" id="sub-apiKey" value="${esc(s.subApi.apiKey)}" placeholder="sk-..."/>
                    <button class="cg-btn" id="sub-toggle-key" type="button">显隐</button>
                  </div>
                </div>
                <div class="cg-field">
                  <label>模型名称</label>
                  <div class="cg-inline-row">
                    <div class="cg-combo">
                      <input class="cg-input" id="sub-model" value="${esc(s.subApi.model)}" placeholder="自由输入或点 ▾" autocomplete="off"/>
                      <button class="cg-combo-btn" id="sub-model-toggle" type="button">▾</button>
                      <div class="cg-combo-menu" id="sub-model-menu"></div>
                    </div>
                    <button class="cg-btn" id="sub-fetch-models" type="button">拉取</button>
                  </div>
                </div>
                <div class="cg-field">
                  <label><span>Temperature</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-subTemp">${s.subApi.temperature}</span>${resetMiniBtnHtml('id="rst-subTemp"', Number(s.subApi.temperature) !== DEFAULT_SETTINGS.subApi.temperature, `恢复默认（${DEFAULT_SETTINGS.subApi.temperature}）`)}</span></label>
                  <input class="cg-range" type="range" id="sub-temperature" min="0" max="1" step="0.05" value="${s.subApi.temperature}"/>
                </div>
                <div class="cg-field">
                  <label><span>Max Tokens（思考模型建议 ≥16000）</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-subMaxTok"', Number(s.subApi.maxTokens) !== DEFAULT_SETTINGS.subApi.maxTokens, `恢复默认（${DEFAULT_SETTINGS.subApi.maxTokens}）`)}</span></label>
                  <input class="cg-input" type="number" id="sub-maxTokens" min="256" max="131072" value="${s.subApi.maxTokens}"/>
                </div>
                <div class="cg-field">
                  <label><span title="流式输出时为「空闲超时」（只要持续吐字就不掐断，总上限 ≥ 3 倍或 7 分钟）；非流式为总超时">请求超时（流式=空闲超时）</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-subTimeout">${s.subApi.timeoutSec || 120} 秒</span>${resetMiniBtnHtml('id="rst-subTimeout"', Number(s.subApi.timeoutSec ?? 120) !== DEFAULT_SETTINGS.subApi.timeoutSec, `恢复默认（${DEFAULT_SETTINGS.subApi.timeoutSec} 秒）`)}</span></label>
                  <input class="cg-range" type="range" id="sub-timeoutSec" min="15" max="420" step="5" value="${s.subApi.timeoutSec || 120}"/>
                </div>
                <div class="cg-field">
                  <label><span>失败原样重试次数（0~5）</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-subRetry"', Number(s.subApi.retryCount ?? 2) !== DEFAULT_SETTINGS.subApi.retryCount, `恢复默认（${DEFAULT_SETTINGS.subApi.retryCount} 次）`)}</span></label>
                  <input class="cg-input" type="number" id="sub-retryCount" min="0" max="5" step="1" value="${s.subApi.retryCount ?? 2}"/>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-check-row" style="flex-direction:column;align-items:flex-start;gap:8px;">
                    <label class="cg-check">
                      <input type="checkbox" id="sub-direct" ${s.subApi.direct !== false ? 'checked' : ''}/>
                      <span>直连接口（浏览器直接请求；遇跨域 CORS 不通时<strong>自动降级酒馆转发</strong>）${s.subApi.direct !== false && isDirectDegraded() ? ' <span class="cg-badge" id="sub-degraded-badge" style="color:#ffd58a;">当前已降级转发</span>' : ''}</span>
                    </label>
                    <label class="cg-check">
                      <input type="checkbox" id="sub-stream" ${s.subApi.stream ? 'checked' : ''}/>
                      <span>SSE 流式输出（长输出或思考模型更不易被中转网关掐断）</span>
                    </label>
                    <label class="cg-check">
                      <input type="checkbox" id="sub-prefill" ${s.subApi.prefill ? 'checked' : ''}/>
                      <span>JSON 起手预填充 <code>{</code>（引导模型直接吐 JSON，部分供应商不支持可关闭）</span>
                    </label>
                    <label class="cg-check">
                      <input type="checkbox" id="sub-deltaSync" ${s.subApi.deltaSync !== false ? 'checked' : ''}/>
                      <span>⚡ <strong>智能请求瘦身 &amp; 纯增量输出</strong>（推荐开启：自动折叠未出场已故/归档与已完备私密档案，老角色仅输出变动项，速度与省 Token 翻倍）</span>
                    </label>
                    <label class="cg-check">
                      <input type="checkbox" id="sub-twoStage" ${s.subApi.twoStageDiscover !== false ? 'checked' : ''}/>
                      <span>两阶段防污染检索（先仅从正文与状态栏甄别真实登场角色，再分类提取）</span>
                    </label>
                    <label class="cg-check">
                      <input type="checkbox" id="sub-autoGenOutfit" ${s.subApi.autoGenOutfit !== false ? 'checked' : ''}/>
                      <span>👗 填入 API 时，穿着服饰在没有特别标注的情况下<strong>自动生成合理穿戴服饰</strong>（明写全裸/脱光时跳过）</span>
                    </label>
                    <label class="cg-check">
                      <input type="checkbox" id="sub-autoGenPrivateNsfw" ${s.subApi.autoGenPrivateNsfw !== false ? 'checked' : ''}/>
                      <span>♥ 填入 API 时，<strong>自动补全背面私密档案 NSFW 栏位</strong>（除私密对象与行房记录外绝不留空，有设定照设定扩展）</span>
                    </label>
                    <label class="cg-check">
                      <input type="checkbox" id="sub-autoOffscreen" ${s.subApi.autoOffscreenUpdate !== false ? 'checked' : ''}/>
                      <span>🎭 同步记录时，<strong>顺带为未登场存活角色推演 1 句后台行动</strong>（0 额外 API 请求，可在「☰ 角色名册」查看）</span>
                    </label>
                  </div>
                </div>
                <div class="cg-field is-full">
                  <details class="cg-details" ${this._foldAttr('set-sub-creative', Boolean(s.subApi.creativeModel || s.subApi.creativeBaseUrl))}>
                    <summary>✒ 快慢双模型分工：日记 / 私密精修专属模型（选填 · 留空则共用上方模型）</summary>
                    <div class="cg-hint-line" style="margin:6px 0 8px;">日常每轮自动同步用上方的<b>高速轻量模型</b>（如 <code>deepseek-v4.1-flash</code> / <code>flash-low</code>），而主动撰写<b>人物日记、亲友批注、一键精修 NSFW 私密档案与着装评价</b>时自动切换到下方文笔更细腻的大模型：</div>
                    <div class="cg-form-grid">
                      <div class="cg-field is-full">
                        <label>精修模型名称（留空=共用常规模型）</label>
                        <div class="cg-inline-row">
                          <input class="cg-input" id="sub-creativeModel" list="cg-creative-models-dl" value="${esc(s.subApi.creativeModel || '')}" placeholder="例如：doubao-seed-2.1-pro / deepseek-v4-pro / glm-5.3"/>
                          <datalist id="cg-creative-models-dl">
                            ${allModels.map(m => `<option value="${esc(m)}"></option>`).join('')}
                          </datalist>
                          <button class="cg-btn cg-btn-sm" id="sub-clear-creative" type="button" title="清空精修独立配置，恢复共用上方常规模型">清空</button>
                        </div>
                      </div>
                      <div class="cg-field">
                        <label>独立 Base URL（选填，留空共用上方）</label>
                        <input class="cg-input" id="sub-creativeBaseUrl" value="${esc(s.subApi.creativeBaseUrl || '')}" placeholder="跨平台分工时填写"/>
                      </div>
                      <div class="cg-field">
                        <label>独立 API Key（选填，留空共用上方）</label>
                        <input class="cg-input" type="password" id="sub-creativeApiKey" value="${esc(s.subApi.creativeApiKey || '')}" placeholder="留空共用上方 Key"/>
                      </div>
                    </div>
                  </details>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-inline-row" style="flex-wrap:wrap;">
                    <button class="cg-btn cg-btn-primary" id="sub-run-now" type="button">↻ 立即检索</button>
                    <button class="cg-btn" id="sub-test-conn" type="button">⚡ 对话探针测试</button>
                    <button class="cg-btn" id="sub-open-logs" type="button">📜 查看同步日志</button>
                  </div>
                  ${this.subProbeResult ? `
                    <div class="cg-probe-box ${this.subProbeResult.ok ? 'is-ok' : 'is-err'}" id="sub-probe-result">
                      <div class="cg-probe-summary">${esc(this.subProbeResult.summary)}</div>
                      ${(this.subProbeResult.lines || []).map((ln) => `<div class="cg-probe-line">${esc(ln)}</div>`).join('')}
                    </div>
                  ` : '<div id="sub-probe-result"></div>'}
                </div>
                <div class="cg-field is-full">
                  ${isLegacySubApiPrompt(s.subApi.customSystemPrompt) ? `
                    <div class="cg-legacy-prompt-tip">
                      <span>⚠ 检测到当前副 API 提取提示词为旧版本（缺少「正面身高种族性格防空壳必补 / 新角色初遇必录 / 纯增量极速同步 / NPC↔NPC首轮羁绊」铁律）。</span>
                      <button class="cg-btn cg-btn-primary cg-btn-sm" id="sub-upgrade-prompt" type="button">✨ 一键升级新版提示词</button>
                    </div>
                  ` : ''}
                  <details class="cg-details" ${this._foldAttr('set-sub-prompt', false)}>
                    <summary>自定义提取提示词</summary>
                    <textarea class="cg-textarea" id="sub-sysPrompt" rows="6" style="margin-top:6px;">${esc(s.subApi.customSystemPrompt)}</textarea>
                    <div style="margin-top:6px;"><button class="cg-btn cg-btn-sm" id="sub-reset-prompt" type="button">↺ 恢复默认提示词</button></div>
                  </details>
                </div>
              </div>
              <div class="cg-fold-foot-reset">
                <span class="cg-hint-line">恢复参数默认会保留已填写的 Base URL、API Key 与模型名。</span>
                <button class="cg-btn cg-btn-sm" id="sub-rst-params" type="button">↺ 恢复参数默认</button>
              </div>
            </div>
          </details>

          <!-- 5. MVU 变量规则（默认折叠隐藏） -->
          <details class="cg-fold" ${this._foldAttr('set-mvu', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">❖ MVU 变量规则</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-mvu">${s.inject?.enabled ? '由注入引擎接管' : (s.mvuAutoInject ? '自动注入开' : '纯只读兼容')}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field">
                  <label><span>变量路径（自动兼容通用状态栏）</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-mvu-path"', String(s.mvuPath || '') !== DEFAULT_SETTINGS.mvuPath, `恢复默认（${DEFAULT_SETTINGS.mvuPath}）`)}</span></label>
                  <input class="cg-input" id="mvu-path" value="${esc(s.mvuPath)}" placeholder="stat_data.grimoire"/>
                </div>
                <div class="cg-field">
                  <label><span>注入深度</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-mvu-depth"', Number(s.mvuInjectDepth ?? 2) !== DEFAULT_SETTINGS.mvuInjectDepth, `恢复默认（${DEFAULT_SETTINGS.mvuInjectDepth}）`)}</span></label>
                  <input class="cg-input" type="number" id="mvu-depth" min="0" max="20" value="${s.mvuInjectDepth}"/>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-inline-row" style="justify-content:space-between;flex-wrap:wrap;">
                    <label class="cg-check"><input type="checkbox" id="mvu-autoInject" ${s.mvuAutoInject ? 'checked' : ''}/>自动注入 MVU 更新规范</label>
                    <button class="cg-btn cg-btn-sm" id="mvu-copy-rule" type="button">复制规范</button>
                  </div>
                </div>
                <div class="cg-field is-full">
                  <details class="cg-details" ${this._foldAttr('set-mvu-prompt', false)}>
                    <summary>编辑 MVU 规范模板</summary>
                    <textarea class="cg-textarea" id="mvu-rulePrompt" rows="6" style="margin-top:6px;">${esc(s.mvuRulePrompt)}</textarea>
                    <div style="margin-top:6px;"><button class="cg-btn cg-btn-sm" id="mvu-reset-rule" type="button">↺ 恢复默认规范</button></div>
                  </details>
                </div>
              </div>
              <div class="cg-fold-foot-reset">
                <span class="cg-hint-line">重置路径、深度、开关与 MVU 规范模板。</span>
                <button class="cg-btn cg-btn-sm" id="mvu-rst-sec" type="button">↺ 恢复本区默认</button>
              </div>
            </div>
          </details>

          <!-- 6. 悬浮书设置（默认折叠隐藏） -->
          <details class="cg-fold" ${this._foldAttr('set-book', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">📖 悬浮书设置</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-book">${this.floatingBook?.isExternallyCollected?.() ? '已由收纳盒托管' : (s.bookHidden ? '已完全隐藏' : (s.bookStowed ? `已贴边收纳（${s.bookStowSide === 'left' ? '左' : '右'}）` : `悬浮中 · ${s.bookSize}px`))}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field">
                  <label>悬浮入口 / 收纳状态</label>
                  <div class="cg-seg" id="ui-bookMode-seg">
                    <button type="button" class="cg-seg-btn${!s.bookStowed && !s.bookHidden ? ' is-active' : ''}" data-bmode="float">完整悬浮书</button>
                    <button type="button" class="cg-seg-btn${s.bookStowed && !s.bookHidden ? ' is-active' : ''}" data-bmode="stowed">贴边收纳条</button>
                    <button type="button" class="cg-seg-btn${s.bookHidden ? ' is-active' : ''}" data-bmode="hidden">完全隐藏</button>
                  </div>
                </div>
                <div class="cg-field">
                  <label>贴边收纳侧边</label>
                  <div class="cg-seg" id="ui-bookSide-seg">
                    <button type="button" class="cg-seg-btn${s.bookStowSide === 'left' ? ' is-active' : ''}" data-bside="left">停靠左侧</button>
                    <button type="button" class="cg-seg-btn${s.bookStowSide !== 'left' ? ' is-active' : ''}" data-bside="right">停靠右侧</button>
                  </div>
                </div>
                <div class="cg-field">
                  <label><span>悬浮书尺寸</span><span class="cg-val-group"><span class="cg-val-chip" id="lbl-bookSize">${s.bookSize}px</span>${resetMiniBtnHtml('id="rst-bookSize"', Number(s.bookSize || 84) !== DEFAULT_SETTINGS.bookSize, `恢复默认（${DEFAULT_SETTINGS.bookSize}px）`)}</span></label>
                  <input class="cg-range" type="range" id="ui-bookSize" min="48" max="114" step="2" value="${Math.min(114, s.bookSize || 84)}"/>
                </div>
                <div class="cg-field" style="justify-content:flex-end;">
                  <div class="cg-check-row">
                    <label class="cg-check"><input type="checkbox" id="ui-bookEdgeAutoStow" ${s.bookEdgeAutoStow !== false ? 'checked' : ''}/>拖至屏幕边缘自动收纳</label>
                    <label class="cg-check"><input type="checkbox" id="ui-bookFloat" ${s.bookFloat ? 'checked' : ''}/>上下漂浮</label>
                    <label class="cg-check"><input type="checkbox" id="ui-bookGlow" ${s.bookGlow ? 'checked' : ''}/>微光星尘</label>
                    <label class="cg-check"><input type="checkbox" id="ui-bookOpenAnim" ${s.bookOpenAnim !== false ? 'checked' : ''}/>开合书本翻页动画</label>
                  </div>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-inline-row" style="flex-wrap:wrap;">
                    <button class="cg-btn cg-btn-sm" id="ui-upload-cover" type="button">自定义封皮</button>
                    ${s.customCoverUrl ? '<button class="cg-btn cg-btn-sm" id="ui-clear-cover" type="button">恢复默认皮质封皮</button>' : ''}
                    <button class="cg-btn cg-btn-sm" id="ui-reset-pos" type="button">重置位置与显示</button>
                    <button class="cg-btn cg-btn-sm" id="ui-rst-book" type="button">↺ 恢复悬浮书默认</button>
                  </div>
                  <div class="cg-hint-line">提示：已深度适配「观测者」悬浮收纳盒（保持「完整悬浮书」或「贴边收纳条」即可被自动扫描或手动拾取；若选「完全隐藏」会跳过扫描，请改从魔法棒菜单或扩展设置抽屉打开）。</div>
                </div>
              </div>
            </div>
          </details>

          <!-- 7. 数据备份（默认折叠隐藏） -->
          <details class="cg-fold" ${this._foldAttr('set-data', false)}>
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">📦 数据导入与导出</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary">v2.4.6</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-inline-row" style="flex-wrap:wrap;margin-top:10px;">
                <button class="cg-btn cg-btn-sm" id="data-export" type="button" title="自动将媒体库头像内联为便携 JSON，跨设备导入不丢图">⬇ 导出便携 JSON</button>
                <button class="cg-btn cg-btn-sm" id="data-import" type="button">⬆ 导入 JSON</button>
                <button class="cg-btn cg-btn-sm" id="media-migrate" type="button" title="将旧存档 Base64 头像/封皮迁入 IndexedDB 媒体库">📦 迁移旧大图</button>
                <button class="cg-btn cg-btn-sm" id="media-prune" type="button" title="安全清理未被任何聊天或快照引用的孤儿图片缓存">🧹 清理未引用媒体</button>
                <button class="cg-btn cg-btn-sm cg-btn-danger" id="data-clear" type="button">🗑 重置当前聊天</button>
              </div>
              ${(() => {
                const ps = getArchivePoolStats(this.data);
                const ms = this.mediaStats;
                const fmtKb = (b) => b >= 1048576 ? `${(b / 1048576).toFixed(2)} MB` : `${Math.max(0, Math.round(b / 1024))} KB`;
                const mText = ms ? (ms.available ? `IndexedDB 媒体库：${ms.count} 张（${fmtKb(ms.totalBytes)}）` : 'IndexedDB 不可用（已降级 Base64）') : 'IndexedDB 媒体库：统计中…';
                return `
                  <div class="cg-storage-pills">
                    <span class="cg-storage-pill" id="cg-media-stat-pill">🖼 ${esc(mText)}</span>
                    <span class="cg-storage-pill">🗂 日记归档池：${ps.count} 条去重（${fmtKb(ps.approxBytes)}）</span>
                  </div>
                `;
              })()}
              <div class="cg-inj-subbox" style="margin-top:11px;">
                <div class="cg-inj-subttl">
                  <span>⏪ 楼层快照回滚（最多 8 份 · 日记内容指纹去重 + 头像媒体引用）</span>
                  <div class="cg-inline-row" style="gap:5px;">
                    <button class="cg-btn cg-btn-sm" id="snap-create" type="button">📸 立即备份</button>
                    ${getChatSnapshots(this.data).length ? '<button class="cg-btn cg-btn-sm" id="snap-clear" type="button">清空快照</button>' : ''}
                  </div>
                </div>
                ${(() => {
                  const snaps = getChatSnapshots(this.data);
                  if (!snaps.length) {
                    return '<div class="cg-hint-line" style="margin-top:2px;">暂无快照。每次同步更新、删除角色或导入前会自动创建一份，用于重摇（Swipe）/ 删楼自动回溯或手动撤销。</div>';
                  }
                  return `<div class="cg-snap-list">${snaps.map(sn => `
                    <div class="cg-snap-row">
                      <div class="cg-snap-meta">
                        <span class="cg-snap-title">${esc(sn.reason || '快照')}</span>
                        <span class="cg-snap-sub">${esc(formatDateTime(new Date(sn.at || Date.now())))} · ${sn.charCount || 0} 位角色${sn.chatLen ? ` · 聊天 ${sn.chatLen} 层` : ''}${sn.worldTime ? ` · 🕰 ${esc(sn.worldTime)}` : ''}</span>
                      </div>
                      <button class="cg-btn cg-btn-sm" type="button" data-snap-restore="${esc(sn.id)}">↺ 回滚到此</button>
                    </div>
                  `).join('')}</div>`;
                })()}
              </div>
              <div class="cg-hint-line">数据独立保存在当前聊天 <code>chatMetadata.chronicle_grimoire_mvu</code>，不修改原有 MVU <code>stat_data</code>。</div>
            </div>
          </details>

        </div>
      </div>
    `;

    const bind = (id, ev, fn) => container.querySelector(id)?.addEventListener(ev, fn);
    const refreshSummaries = () => {
      const sb = container.querySelector('#sum-basic');
      if (sb) sb.textContent = `${this.settings.archiveDetail === 'compact' ? '精简档案' : '详细档案'} · 最近 ${this.settings.historyDepth} 层`;
      const sl = container.querySelector('#sum-look');
      const fwl = FONT_WEIGHT_OPTIONS.find(x => x.id === String(this.settings.fontWeight || 'default'))?.label || '默认';
      if (sl) sl.textContent = `${THEME_NAMES[this.settings.theme] || '星辉典籍'} · ${FONT_NAMES[this.settings.fontFamily] || '默认'} · ${this.settings.fontSize}px · ${fwl}`;
      const sw = container.querySelector('#sum-wl');
      const w = this.settings.wordLimits || DEFAULT_WORD_LIMITS;
      if (sw) sw.textContent = `背景 ${w.background || '不限'} / 私密 ${w.privatePart || '不限'} / 日记 ${w.diary}`;
      const ss = container.querySelector('#sum-sub');
      if (ss) ss.textContent = isSubApiReady(this.settings) ? this.settings.subApi.model : '未配置';
      const si = container.querySelector('#sum-inject');
      const injNow = { ...DEFAULT_SETTINGS.inject, ...(this.settings.inject || {}) };
      const curPrevNow = buildGrimoireInjectionPayload({ data: this.data, settings: this.settings, ctx: getSTContext(), turnNumber: 1 });
      const fullPrevNow = buildGrimoireInjectionPayload({ data: this.data, settings: this.settings, ctx: getSTContext(), turnNumber: 1, forceFullCompare: true });
      const savePctNow = fullPrevNow.stats.estTokens > 0
        ? Math.max(0, Math.round((1 - curPrevNow.stats.estTokens / fullPrevNow.stats.estTokens) * 100))
        : 0;
      const presetLblNow = TOKEN_INJECT_PRESETS[injNow.tokenPreset]?.label || '自定义';
      const modeShortNow = injNow.outputMode === 'auto_adapt' ? '智能适配'
        : injNow.outputMode === 'state_and_rule' ? '状态+规则'
        : injNow.outputMode === 'state_only' ? '仅注状态' : '仅注规则';
      if (si) si.textContent = injNow.enabled ? `${modeShortNow} · ${presetLblNow} · ~${curPrevNow.stats.estTokens} tok` : '已关闭';
      const stTok = container.querySelector('#inj-stat-tok');
      if (stTok) stTok.textContent = injNow.enabled ? `~${curPrevNow.stats.estTokens} tok` : '0 tok';
      const stSave = container.querySelector('#inj-stat-save');
      if (stSave) stSave.textContent = injNow.enabled ? `${savePctNow}%（↓${Math.max(0, fullPrevNow.stats.estTokens - curPrevNow.stats.estTokens)}）` : '—';
      const stHit = container.querySelector('#inj-stat-hit');
      const rtNow = getInjectRuntimeStats();
      if (stHit) stHit.textContent = `${curPrevNow.stats.charsIncluded}/${curPrevNow.stats.charsTotal} 人 · ${rtNow.interceptCount} 次`;
      const stStrip = container.querySelector('#inj-stat-strip');
      if (stStrip) stStrip.textContent = `~${rtNow.totalSavedTokens} tok`;
      const stBadge = container.querySelector('#inj-save-badge');
      if (stBadge) stBadge.textContent = `较完整注入省 ${savePctNow}%`;
      const smvu = container.querySelector('#sum-mvu');
      if (smvu) smvu.textContent = injNow.enabled ? '由注入引擎接管' : (this.settings.mvuAutoInject ? '自动注入开' : '纯只读兼容');
      const sk = container.querySelector('#sum-book');
      if (sk) sk.textContent = this.floatingBook?.isExternallyCollected?.() ? '已由收纳盒托管' : (this.settings.bookHidden ? '已完全隐藏' : (this.settings.bookStowed ? `已贴边收纳（${this.settings.bookStowSide === 'left' ? '左' : '右'}）` : `悬浮中 · ${this.settings.bookSize}px`));
    };
    const persist = () => {
      saveSettings(this.settings);
      this._applyThemeAndTypography();
      this._updateHeaderMeta();
      refreshSummaries();
    };

    // 1. 基础设置
    container.querySelectorAll('#set-archiveDetail-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.settings.archiveDetail = btn.dataset.detail;
        this.expandedCompactIds.clear();
        container.querySelectorAll('#set-archiveDetail-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        persist();
      });
    });
    bind('#set-recordMode', 'change', (e) => {
      this.settings.recordMode = e.target.value;
      const wrap = container.querySelector('#main-api-box-wrap');
      if (wrap) wrap.style.display = this.settings.recordMode === 'main_api' ? '' : 'none';
      if (this.settings.recordMode === 'main_api' && !this.settings.mainApi?.enabled) {
        showToast('已选酒馆主 API 模式：请手动勾选下方授权开关后再点击同步', false, 3000);
      }
      syncMVUPromptInjection(this.settings, this.data);
      persist();
    });
    bind('#set-mainApiEnabled', 'change', (e) => {
      if (!this.settings.mainApi) this.settings.mainApi = { enabled: false, twoStageDiscover: false };
      this.settings.mainApi.enabled = e.target.checked;
      const box = container.querySelector('#main-api-box');
      if (box) {
        box.classList.toggle('is-unlocked', e.target.checked);
        const badge = box.querySelector('.cg-badge');
        if (badge) badge.textContent = e.target.checked ? '已手动解锁' : '未解锁';
        const lbl = e.target.closest('label');
        if (lbl) lbl.style.color = e.target.checked ? '#8ce8ba' : 'var(--cg-gold)';
      }
      persist();
      showToast(e.target.checked ? '已手动解锁酒馆主 API（仅点击同步时触发）' : '已锁定酒馆主 API 同步');
    });
    bind('#set-mainApiTwoStage', 'change', (e) => {
      if (!this.settings.mainApi) this.settings.mainApi = { enabled: false, twoStageDiscover: false };
      this.settings.mainApi.twoStageDiscover = e.target.checked;
      persist();
    });
    bind('#set-inventoryScope', 'change', (e) => { this.settings.inventoryScope = e.target.value; persist(); });
    bind('#set-historyDepth', 'input', (e) => {
      this.settings.historyDepth = Number(e.target.value);
      container.querySelector('#lbl-historyDepth').textContent = `${this.settings.historyDepth} 层`;
      setResetDirty(container, '#rst-historyDepth', this.settings.historyDepth !== DEFAULT_SETTINGS.historyDepth);
      updateRangeFill(e.target);
      persist();
    });
    bind('#rst-historyDepth', 'click', () => {
      const defV = DEFAULT_SETTINGS.historyDepth;
      this.settings.historyDepth = defV;
      const el = container.querySelector('#set-historyDepth');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      const lb = container.querySelector('#lbl-historyDepth');
      if (lb) lb.textContent = `${defV} 层`;
      setResetDirty(container, '#rst-historyDepth', false);
      persist();
      showToast(`读取最近层数已恢复默认（${defV} 层）`);
    });
    bind('#set-autoRecord', 'change', (e) => { this.settings.autoRecord = e.target.checked; persist(); });
    bind('#set-autoRollback', 'change', (e) => { this.settings.autoRollbackOnSwipe = e.target.checked; persist(); });
    bind('#set-rst-basic', 'click', () => {
      this.settings.recordMode = DEFAULT_SETTINGS.recordMode;
      this.settings.archiveDetail = DEFAULT_SETTINGS.archiveDetail;
      this.settings.inventoryScope = DEFAULT_SETTINGS.inventoryScope;
      this.settings.historyDepth = DEFAULT_SETTINGS.historyDepth;
      this.settings.autoRecord = DEFAULT_SETTINGS.autoRecord;
      this.settings.autoRollbackOnSwipe = DEFAULT_SETTINGS.autoRollbackOnSwipe;
      this.settings.showImmoralMark = DEFAULT_SETTINGS.showImmoralMark;
      this.settings.sources = { ...DEFAULT_SETTINGS.sources };
      this.settings.dataSources = { ...DEFAULT_SETTINGS.dataSources };
      this.settings.mainApi = { ...DEFAULT_SETTINGS.mainApi };
      persist();
      this._scheduleChatTagHide(40, true);
      this.render({ preserveScroll: true });
      showToast('已恢复基础记录默认设置');
    });
    const ensureDs = () => {
      if (!this.settings.dataSources || typeof this.settings.dataSources !== 'object') {
        this.settings.dataSources = { ...DEFAULT_SETTINGS.dataSources };
      }
      return this.settings.dataSources;
    };
    bind('#ds-readHostStat', 'change', (e) => { ensureDs().readHostStat = e.target.checked; persist(); });
    bind('#ds-readGrimoireTag', 'change', (e) => {
      ensureDs().readGrimoireTag = e.target.checked;
      persist();
      this._scheduleChatTagHide(40, true);
    });
    bind('#ds-readJsonPatch', 'change', (e) => { ensureDs().readJsonPatch = e.target.checked; persist(); });
    bind('#ds-allowSubApiInventory', 'change', (e) => { ensureDs().allowSubApiInventory = e.target.checked; persist(); });
    bind('#set-showImmoralMark', 'change', (e) => {
      this.settings.showImmoralMark = e.target.checked;
      persist();
      showToast(e.target.checked ? '已开启紫色「背德」艺术字' : '已关闭紫色「背德」艺术字');
    });
    for (const k of ['charCard', 'chatBody', 'cot', 'worldInfo', 'persona']) {
      bind(`#src-${k}`, 'change', (e) => { this.settings.sources[k] = e.target.checked; persist(); });
    }

    // 1b. 典籍注入与省 Token
    const ensureInj = () => {
      if (!this.settings.inject) this.settings.inject = JSON.parse(JSON.stringify(DEFAULT_SETTINGS.inject));
      if (!this.settings.inject.fields) this.settings.inject.fields = { ...DEFAULT_SETTINGS.inject.fields };
      return this.settings.inject;
    };
    const markCustomPreset = () => {
      ensureInj().tokenPreset = 'custom';
      container.querySelectorAll('#inj-preset-seg .cg-seg-btn').forEach(x => x.classList.remove('is-active'));
    };
    const persistInj = () => {
      syncMVUPromptInjection(this.settings, this.data);
      persist();
    };

    bind('#inj-enabled', 'change', (e) => {
      ensureInj().enabled = e.target.checked;
      if (e.target.checked) this._bindPromptHooks();
      persistInj();
      showToast(e.target.checked ? '已启用典籍专属注入引擎' : '已关闭典籍专属注入引擎', false, 1600);
    });

    container.querySelectorAll('#inj-mode-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ensureInj().outputMode = btn.dataset.imode;
        container.querySelectorAll('#inj-mode-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        persistInj();
      });
    });

    container.querySelectorAll('#inj-chan-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ensureInj().channel = btn.dataset.ichan;
        container.querySelectorAll('#inj-chan-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        if (btn.dataset.ichan === 'hook') this._bindPromptHooks();
        persistInj();
        const bannerCode = container.querySelector('#inj-var-banner code');
        if (bannerCode) {
          bannerCode.textContent = btn.dataset.ichan === 'hook'
            ? (getInjectRuntimeStats().channelBound || 'makeLast 拦截')
            : (btn.dataset.ichan === 'worldbook' ? '标准世界书（蓝/绿灯）' : '原生扩展槽');
        }
        const wbOpts = container.querySelector('#inj-wb-write-opts');
        if (wbOpts) wbOpts.style.display = btn.dataset.ichan === 'worldbook' ? 'flex' : 'none';
        const wbBadge = container.querySelector('#inj-wb-panel .cg-badge');
        if (wbBadge) {
          wbBadge.textContent = btn.dataset.ichan === 'worldbook' ? '当前启用写入' : '仅启用读排除';
          wbBadge.style.color = btn.dataset.ichan === 'worldbook' ? '#8ce8ba' : 'var(--cg-text-faint)';
        }
      });
    });

    const ensureWb = () => {
      const injObj = ensureInj();
      if (!injObj.worldbook || typeof injObj.worldbook !== 'object') {
        injObj.worldbook = { ...DEFAULT_SETTINGS.inject.worldbook };
      }
      return injObj.worldbook;
    };
    const updateWbStatusEl = (res) => {
      const el = container.querySelector('#wb-status-line');
      if (el && res) {
        el.className = `cg-wb-status is-${res.status || 'idle'}`;
        el.textContent = `状态：${res.message || ''}`;
      }
    };
    container.querySelectorAll('#wb-target-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ensureWb().targetMode = btn.dataset.wbmode;
        container.querySelectorAll('#wb-target-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        persistInj();
      });
    });
    bind('#wb-splitGreen', 'change', (e) => { ensureWb().splitGreenEntries = e.target.checked; persistInj(); });
    bind('#wb-privGreen', 'change', (e) => { ensureWb().includePrivateGreen = e.target.checked; persistInj(); });
    bind('#wb-emoFence', 'change', (e) => { ensureWb().includeEmotionFence = e.target.checked; persistInj(); });
    bind('#wb-autoSync', 'change', (e) => { ensureWb().autoSyncOnSave = e.target.checked; persistInj(); });
    bind('#wb-excludeNames', 'input', (e) => { ensureWb().excludeNames = e.target.value; persist(); });
    bind('#wb-useEjs', 'change', (e) => { ensureWb().useEjsEval = e.target.checked; persist(); });
    bind('#wb-sync-now', 'click', async (e) => {
      const b = e.currentTarget;
      if (b) { b.disabled = true; b.textContent = '⏳ 写入中…'; }
      try {
        const token = captureOwnershipToken(this.data, getSTContext());
        const res = await syncGrimoireToWorldbook(this.settings, this.data, { ownershipToken: token, getLatestData: () => this.data });
        updateWbStatusEl(res);
        showToast(res.message || '世界书同步完成', res.status === 'error', res.status === 'error' ? 4000 : 2800);
      } finally {
        if (b && b.isConnected) { b.disabled = false; b.textContent = '📚 立即写入世界书'; }
      }
    });
    bind('#wb-remove-now', 'click', () => {
      this._confirmAction({
        title: '移除星辉典籍世界书条目？',
        message: '仅删除目标世界书中由星辉典籍生成的蓝灯简报与绿灯档案条目，绝不影响角色卡原有的其他条目。',
        confirmLabel: '确认移除',
        danger: true,
        onConfirm: async () => {
          const res = await syncGrimoireToWorldbook(this.settings, this.data, { remove: true });
          updateWbStatusEl(res);
          showToast(res.message || '已移除', res.status === 'error', 2800);
        },
      });
    });
    bind('#wb-dup-card', 'click', () => {
      this._confirmAction({
        title: '复制当前角色卡副本？',
        message: '将调用酒馆接口复制一份当前角色卡（无损挂载用），原卡与当前聊天不会被修改。',
        confirmLabel: '创建副本',
        onConfirm: async () => {
          try {
            const r = await duplicateCurrentCharacterCard();
            showToast(`已创建「${r.sourceName || '当前角色卡'}」的副本，可在角色列表中切换使用`, false, 3400);
          } catch (err) {
            showToast(err?.message || '复制角色卡失败', true, 3600);
          }
        },
      });
    });
    bind('#wb-clean-orphans', 'click', () => {
      this._confirmAction({
        title: '清理孤儿独立世界书？',
        message: '扫描并删除已不存在对应角色卡的 CG_Grimoire_* 独立挂载世界书，不会触碰任何其他世界书。',
        confirmLabel: '扫描并清理',
        danger: true,
        onConfirm: async () => {
          const r = await cleanupOrphanManagedWorldbooks();
          if (r.removed.length) showToast(`已清理 ${r.removed.length} 本孤儿世界书：${r.removed.join('、')}`, false, 3600);
          else showToast(`扫描了 ${r.scanned} 本独立挂载书，未发现孤儿世界书`, false, 2400);
        },
      });
    });

    container.querySelectorAll('#inj-pos-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        ensureInj().position = btn.dataset.ipos;
        container.querySelectorAll('#inj-pos-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        const dw = container.querySelector('#inj-depth-wrap');
        if (dw) dw.style.display = btn.dataset.ipos === 'depth' ? 'inline-flex' : 'none';
        persistInj();
      });
    });

    bind('#inj-depth', 'change', (e) => {
      ensureInj().depth = Math.max(0, Math.min(20, Math.round(Number(e.target.value) || 0))); setResetDirty(container, '#rst-inj-depth', ensureInj().depth !== DEFAULT_SETTINGS.inject.depth);
      e.target.value = ensureInj().depth;
      persistInj();
    });

    bind('#inj-cotPrefill', 'change', (e) => { ensureInj().cotPrefillAnchor = e.target.checked; persistInj(); });
    bind('#inj-obsCompat', 'change', (e) => { ensureInj().observerCompat = e.target.checked; persistInj(); });
    bind('#inj-hideInChat', 'change', (e) => { ensureInj().hideInChat = e.target.checked; this._scheduleChatTagHide(40, true); persistInj(); });
    bind('#inj-showChip', 'change', (e) => { ensureInj().showChatChip = e.target.checked; this._scheduleChatTagHide(40, true); persistInj(); });
    bind('#inj-outfitToStory', 'change', (e) => { ensureInj().outfitToStory = e.target.checked; markCustomPreset(); persistInj(); });
    bind('#inj-syncVars', 'change', (e) => {
      ensureInj().syncToHostVars = e.target.checked;
      if (e.target.checked) syncGrimoireToHostVars(this.data, this.settings);
      persistInj();
    });

    container.querySelectorAll('#inj-preset-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const pid = btn.dataset.ipreset;
        const p = TOKEN_INJECT_PRESETS[pid];
        if (!p) return;
        const inj = ensureInj();
        const keepPriv = !!inj.fields.privateProfile;
        inj.tokenPreset = pid;
        inj.stripHistoryBlocks = p.stripHistoryBlocks;
        inj.stripHistoryUV = p.stripHistoryUV;
        inj.onlyActiveChars = p.onlyActiveChars;
        inj.activeLookback = p.activeLookback;
        inj.maxCharsCount = p.maxCharsCount;
        inj.maxCharBudget = p.maxCharBudget;
        inj.ruleInterval = p.ruleInterval;
        inj.compactSchema = p.compactSchema;
        inj.onlyDeltaOutput = p.onlyDeltaOutput;
        inj.fields = { ...p.fields, privateProfile: keepPriv };
        saveSettings(this.settings);
        syncMVUPromptInjection(this.settings, this.data);
        // 刷新 DOM 控件状态（保持当前折叠栏展开）
        container.querySelectorAll('#inj-preset-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        const setChk = (sel, v) => { const el = container.querySelector(sel); if (el) el.checked = !!v; };
        setChk('#inj-stripHist', inj.stripHistoryBlocks);
        setChk('#inj-stripUV', inj.stripHistoryUV);
        setChk('#inj-onlyActive', inj.onlyActiveChars);
        setChk('#inj-compactSchema', inj.compactSchema);
        setChk('#inj-onlyDelta', inj.onlyDeltaOutput);
        const setRng = (sel, lblSel, val, text) => {
          const el = container.querySelector(sel);
          if (el) { el.value = val; updateRangeFill(el); }
          const lb = container.querySelector(lblSel);
          if (lb) lb.textContent = text;
        };
        setRng('#inj-maxChars', '#lbl-inj-maxChars', inj.maxCharsCount, `${inj.maxCharsCount} 人`);
        setRng('#inj-lookback', '#lbl-inj-lookback', inj.activeLookback, `最近 ${inj.activeLookback} 层`);
        setRng('#inj-budget', '#lbl-inj-budget', inj.maxCharBudget, inj.maxCharBudget > 0 ? `${inj.maxCharBudget} 字` : '不限');
        const ivEl = container.querySelector('#inj-interval');
        if (ivEl) ivEl.value = String(inj.ruleInterval);
        container.querySelectorAll('#inj-fields-wrap input[data-ifield]').forEach(cb => {
          const fk = cb.dataset.ifield;
          const on = !!inj.fields[fk];
          cb.checked = on;
          const pill = cb.closest('.cg-inj-fpill');
          if (pill) {
            pill.classList.toggle('is-on', on);
            const sp = pill.querySelector('span');
            if (sp) sp.textContent = (on ? '✓ ' : '') + sp.textContent.replace(/^✓\s*/, '');
          }
        });
        refreshSummaries();
        showToast(`已切换「${p.label}」省 Token 方案`, false, 1600);
      });
    });

    bind('#inj-stripHist', 'change', (e) => { ensureInj().stripHistoryBlocks = e.target.checked; markCustomPreset(); persistInj(); });
    bind('#inj-stripUV', 'change', (e) => { ensureInj().stripHistoryUV = e.target.checked; markCustomPreset(); persistInj(); });
    bind('#inj-onlyActive', 'change', (e) => { ensureInj().onlyActiveChars = e.target.checked; markCustomPreset(); persistInj(); });
    bind('#inj-compactSchema', 'change', (e) => { ensureInj().compactSchema = e.target.checked; markCustomPreset(); persistInj(); });
    bind('#inj-onlyDelta', 'change', (e) => { ensureInj().onlyDeltaOutput = e.target.checked; markCustomPreset(); persistInj(); });
    bind('#inj-privWake', 'change', (e) => { ensureInj().privateAutoWake = e.target.checked; persistInj(); });

    bind('#rst-inj-depth', 'click', () => {
      const defV = DEFAULT_SETTINGS.inject.depth;
      ensureInj().depth = defV;
      const el = container.querySelector('#inj-depth');
      if (el) el.value = String(defV);
      setResetDirty(container, '#rst-inj-depth', false);
      persistInj();
      showToast(`注入深度已恢复默认（${defV} 层）`);
    });
    bind('#inj-maxChars', 'input', (e) => {
      const v = Number(e.target.value) || 1;
      ensureInj().maxCharsCount = v;
      const lb = container.querySelector('#lbl-inj-maxChars');
      if (lb) lb.textContent = `${v} 人`;
      setResetDirty(container, '#rst-inj-maxChars', v !== DEFAULT_SETTINGS.inject.maxCharsCount);
      updateRangeFill(e.target);
      markCustomPreset();
      persistInj();
    });
    bind('#rst-inj-maxChars', 'click', () => {
      const defV = DEFAULT_SETTINGS.inject.maxCharsCount;
      ensureInj().maxCharsCount = defV;
      const el = container.querySelector('#inj-maxChars');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      const lb = container.querySelector('#lbl-inj-maxChars');
      if (lb) lb.textContent = `${defV} 人`;
      setResetDirty(container, '#rst-inj-maxChars', false);
      markCustomPreset();
      persistInj();
      showToast(`最多注入角色数已恢复默认（${defV} 人）`);
    });
    bind('#inj-lookback', 'input', (e) => {
      const v = Number(e.target.value) || 2;
      ensureInj().activeLookback = v;
      const lb = container.querySelector('#lbl-inj-lookback');
      if (lb) lb.textContent = `最近 ${v} 层`;
      setResetDirty(container, '#rst-inj-lookback', v !== DEFAULT_SETTINGS.inject.activeLookback);
      updateRangeFill(e.target);
      markCustomPreset();
      persistInj();
    });
    bind('#rst-inj-lookback', 'click', () => {
      const defV = DEFAULT_SETTINGS.inject.activeLookback;
      ensureInj().activeLookback = defV;
      const el = container.querySelector('#inj-lookback');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      const lb = container.querySelector('#lbl-inj-lookback');
      if (lb) lb.textContent = `最近 ${defV} 层`;
      setResetDirty(container, '#rst-inj-lookback', false);
      markCustomPreset();
      persistInj();
      showToast(`在场判定回溯已恢复默认（最近 ${defV} 层）`);
    });
    bind('#inj-budget', 'input', (e) => {
      const v = Number(e.target.value) || 0;
      ensureInj().maxCharBudget = v;
      const lb = container.querySelector('#lbl-inj-budget');
      if (lb) lb.textContent = v > 0 ? `${v} 字` : '不限';
      setResetDirty(container, '#rst-inj-budget', v !== DEFAULT_SETTINGS.inject.maxCharBudget);
      updateRangeFill(e.target);
      markCustomPreset();
      persistInj();
    });
    bind('#rst-inj-budget', 'click', () => {
      const defV = DEFAULT_SETTINGS.inject.maxCharBudget;
      ensureInj().maxCharBudget = defV;
      const el = container.querySelector('#inj-budget');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      const lb = container.querySelector('#lbl-inj-budget');
      if (lb) lb.textContent = defV > 0 ? `${defV} 字` : '不限';
      setResetDirty(container, '#rst-inj-budget', false);
      markCustomPreset();
      persistInj();
      showToast(`快照字数预算已恢复默认（${defV} 字）`);
    });
    bind('#rst-inj-note', 'click', () => {
      ensureInj().customNote = '';
      const el = container.querySelector('#inj-customNote');
      if (el) el.value = '';
      persistInj();
      showToast('已清空自定义注入提示');
    });
    bind('#inj-interval', 'change', (e) => {
      ensureInj().ruleInterval = Math.max(1, Math.min(5, Number(e.target.value) || 1));
      markCustomPreset();
      persistInj();
    });

    container.querySelectorAll('#inj-fields-wrap input[data-ifield]').forEach(cb => {
      cb.addEventListener('change', () => {
        const fk = cb.dataset.ifield;
        const on = !!cb.checked;
        ensureInj().fields[fk] = on;
        const pill = cb.closest('.cg-inj-fpill');
        if (pill) {
          pill.classList.toggle('is-on', on);
          const sp = pill.querySelector('span');
          if (sp) sp.textContent = (on ? '✓ ' : '') + sp.textContent.replace(/^✓\s*/, '');
        }
        if (fk !== 'privateProfile') markCustomPreset();
        persistInj();
      });
    });

    bind('#inj-customNote', 'input', (e) => {
      ensureInj().customNote = e.target.value;
      persistInj();
    });

    const ensureProj = () => {
      if (!this.settings.mvuProjector || typeof this.settings.mvuProjector !== 'object') {
        this.settings.mvuProjector = { ...DEFAULT_MVU_PROJECTOR };
      }
      return this.settings.mvuProjector;
    };
    bind('#proj-enabled', 'change', (e) => { ensureProj().enabled = e.target.checked; persist(); });
    bind('#proj-autoMvuEnd', 'change', (e) => { ensureProj().autoOnMvuEnd = e.target.checked; persist(); });
    bind('#proj-syncBonds', 'change', (e) => { ensureProj().syncBonds = e.target.checked; persist(); });
    bind('#proj-syncUserBasic', 'change', (e) => { ensureProj().syncUserBasic = e.target.checked; persist(); });
    bind('#proj-userOnlyEmpty', 'change', (e) => { ensureProj().userBasicOnlyEmpty = e.target.checked; persist(); });
    bind('#proj-syncNpcBasic', 'change', (e) => { ensureProj().syncNpcBasic = e.target.checked; persist(); });
    bind('#proj-syncOutfit', 'change', (e) => { ensureProj().syncOutfitText = e.target.checked; persist(); });
    bind('#proj-syncDeath', 'change', (e) => { ensureProj().syncDeathStatus = e.target.checked; persist(); });
    bind('#proj-customMappings', 'input', (e) => { ensureProj().customMappings = e.target.value; persist(); });
    bind('#proj-excludePaths', 'input', (e) => { ensureProj().excludePaths = e.target.value; persist(); });
    bind('#proj-undo-btn', 'click', async () => {
      const ur = await undoGrimoireMvuProjection(this.data);
      if (ur.ok) {
        saveChatData(this.data, { bumpRevision: false });
        showToast(`↩ 已撤销上次投影（恢复 ${ur.count} 项）`);
        this.render({ preserveScroll: true });
      } else {
        showToast(ur.reason || '暂无可撤销的投影记录');
      }
    });
    bind('#proj-preview-btn', 'click', () => this._openMvuProjectionModal());

    bind('#inj-preview', 'click', () => this._openInjectPreviewModal());

    bind('#inj-push-vars', 'click', async () => {
      const r = await syncGrimoireToHostVars(this.data, this.settings, { force: true });
      if (r.ok) showToast(`已镜像写入 ${r.path}（${r.count} 位角色，未改动原有变量）`, false, 2400);
      else showToast(r.reason || '当前环境无宿主变量', true, 2200);
    });

    bind('#inj-reset', 'click', () => {
      this.settings.inject = JSON.parse(JSON.stringify(DEFAULT_SETTINGS.inject));
      this.settings.mvuProjector = JSON.parse(JSON.stringify(DEFAULT_SETTINGS.mvuProjector));
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
      this.render({ preserveScroll: true });
      const fld = this.overlay?.querySelector('#fold-inject');
      if (fld) fld.open = true;
      showToast('已恢复默认注入与省 Token 设置');
    });

    // 2. 外观与字体
    container.querySelectorAll('.cg-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        this.settings.theme = btn.dataset.theme;
        container.querySelectorAll('.cg-swatch').forEach(x => x.classList.toggle('is-active', x === btn));
        persist();
      });
    });
    bind('#ui-fontFamily', 'change', (e) => { this.settings.fontFamily = e.target.value; persist(); });
    bind('#ui-customFont', 'input', (e) => { this.settings.customFont = e.target.value; setResetDirty(container, '#rst-customFont', !!this.settings.customFont.trim()); persist(); });
    container.querySelectorAll('#ui-fontWeight-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.settings.fontWeight = btn.dataset.fw;
        container.querySelectorAll('#ui-fontWeight-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        const opt = FONT_WEIGHT_OPTIONS.find(x => x.id === btn.dataset.fw);
        if (opt) container.querySelector('#lbl-fontWeight').textContent = opt.label;
        persist();
      });
    });
    bind('#ui-reset-font', 'click', () => {
      this.settings.fontFamily = 'default';
      this.settings.fontWeight = 'default';
      this.settings.customFont = '';
      this.settings.fontSize = 14;
      container.querySelector('#ui-fontFamily').value = 'default';
      container.querySelector('#ui-customFont').value = '';
      const fsEl = container.querySelector('#ui-fontSize');
      fsEl.value = '14';
      updateRangeFill(fsEl);
      container.querySelector('#lbl-fontSize').textContent = '14px';
      container.querySelector('#lbl-fontWeight').textContent = '默认';
      setResetDirty(container, '#rst-fontSize', false);
      setResetDirty(container, '#rst-customFont', false);
      container.querySelectorAll('#ui-fontWeight-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x.dataset.fw === 'default'));
      persist();
      showToast('字体已恢复默认');
    });
    bind('#rst-customFont', 'click', () => {
      this.settings.customFont = '';
      const el = container.querySelector('#ui-customFont');
      if (el) el.value = '';
      setResetDirty(container, '#rst-customFont', false);
      persist();
      showToast('已清空自定义字体名');
    });
    bind('#ui-fontSize', 'input', (e) => {
      this.settings.fontSize = Number(e.target.value);
      container.querySelector('#lbl-fontSize').textContent = `${this.settings.fontSize}px`;
      setResetDirty(container, '#rst-fontSize', this.settings.fontSize !== DEFAULT_SETTINGS.fontSize);
      updateRangeFill(e.target);
      persist();
    });
    bind('#rst-fontSize', 'click', () => {
      const defV = DEFAULT_SETTINGS.fontSize;
      this.settings.fontSize = defV;
      const el = container.querySelector('#ui-fontSize');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      container.querySelector('#lbl-fontSize').textContent = `${defV}px`;
      setResetDirty(container, '#rst-fontSize', false);
      persist();
      showToast(`全局字号已恢复默认（${defV}px）`);
    });
    bind('#ui-panelScale', 'input', (e) => {
      this.settings.panelScale = Number(e.target.value);
      container.querySelector('#lbl-panelScale').textContent = `${this.settings.panelScale}%`;
      setResetDirty(container, '#rst-panelScale', this.settings.panelScale !== DEFAULT_SETTINGS.panelScale);
      updateRangeFill(e.target);
      persist();
    });
    bind('#rst-panelScale', 'click', () => {
      const defV = DEFAULT_SETTINGS.panelScale;
      this.settings.panelScale = defV;
      const el = container.querySelector('#ui-panelScale');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      container.querySelector('#lbl-panelScale').textContent = `${defV}%`;
      setResetDirty(container, '#rst-panelScale', false);
      persist();
      showToast(`窗口缩放已恢复默认（${defV}%）`);
    });
    bind('#ui-panelWidth', 'input', (e) => {
      this.settings.panelWidth = Number(e.target.value);
      container.querySelector('#lbl-panelWidth').textContent = `${this.settings.panelWidth}px`;
      setResetDirty(container, '#rst-panelWidth', this.settings.panelWidth !== DEFAULT_SETTINGS.panelWidth);
      updateRangeFill(e.target);
      persist();
    });
    bind('#rst-panelWidth', 'click', () => {
      const defV = DEFAULT_SETTINGS.panelWidth;
      this.settings.panelWidth = defV;
      const el = container.querySelector('#ui-panelWidth');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      container.querySelector('#lbl-panelWidth').textContent = `${defV}px`;
      setResetDirty(container, '#rst-panelWidth', false);
      persist();
      showToast(`窗口最大宽度已恢复默认（${defV}px）`);
    });
    bind('#ui-rst-look', 'click', () => {
      this.settings.theme = DEFAULT_SETTINGS.theme;
      this.settings.fontFamily = DEFAULT_SETTINGS.fontFamily;
      this.settings.fontWeight = DEFAULT_SETTINGS.fontWeight;
      this.settings.customFont = DEFAULT_SETTINGS.customFont;
      this.settings.fontSize = DEFAULT_SETTINGS.fontSize;
      this.settings.panelScale = DEFAULT_SETTINGS.panelScale;
      this.settings.panelWidth = DEFAULT_SETTINGS.panelWidth;
      persist();
      this.render({ preserveScroll: true });
      showToast('外观与字体已全部恢复默认');
    });

    // 3. 字数要求
    const setWl = (key, rawVal) => {
      const def = WORD_LIMIT_FIELDS.find(x => x.key === key);
      if (!def) return;
      let n = Math.round(Number(rawVal));
      if (!Number.isFinite(n)) n = DEFAULT_WORD_LIMITS[key];
      n = Math.max(def.min, Math.min(def.max, n));
      this.settings.wordLimits[key] = n;
      if (key === 'diary') this.diaryWordCount = n;
      const r = container.querySelector(`[data-wl-range="${key}"]`);
      const ni = container.querySelector(`[data-wl-num="${key}"]`);
      const lbl = container.querySelector(`[data-wl-lbl="${key}"]`);
      if (r) { r.value = String(n); updateRangeFill(r); }
      if (ni) ni.value = String(n);
      if (lbl) lbl.textContent = (!def.noZero && n === 0) ? '不限' : `${n} 字`;
      setResetDirty(container, `[data-wl-reset="${key}"]`, n !== DEFAULT_WORD_LIMITS[key]);
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings, this.data);
      refreshSummaries();
    };
    container.querySelectorAll('[data-wl-range]').forEach(el => el.addEventListener('input', () => setWl(el.dataset.wlRange, el.value)));
    container.querySelectorAll('[data-wl-num]').forEach(el => el.addEventListener('change', () => setWl(el.dataset.wlNum, el.value)));
    container.querySelectorAll('[data-wl-preset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const p = WORD_LIMIT_PRESETS[btn.dataset.wlPreset];
        if (!p) return;
        WORD_LIMIT_FIELDS.forEach(f => setWl(f.key, p[f.key]));
        showToast(`已切换字数预设：${p.label}`);
      });
    });
    bind('#wl-unlimited', 'click', () => {
      WORD_LIMIT_FIELDS.forEach(f => { if (!f.noZero) setWl(f.key, 0); });
      showToast('档案字数已全部设为不限');
    });
    bind('#wl-reset-all', 'click', () => {
      WORD_LIMIT_FIELDS.forEach(f => setWl(f.key, DEFAULT_WORD_LIMITS[f.key]));
      showToast('记录字数要求已全部恢复默认');
    });
    container.querySelectorAll('[data-wl-reset]').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.wlReset;
        const f = WORD_LIMIT_FIELDS.find(x => x.key === k);
        setWl(k, DEFAULT_WORD_LIMITS[k]);
        showToast(`${f?.label || k}已恢复默认（${DEFAULT_WORD_LIMITS[k]} 字）`);
      });
    });

    // 4. 副 API
    // 命名接口预设
    bind('#sub-preset-select', 'change', (e) => { this.selectedApiPreset = e.target.value; });
    bind('#sub-preset-save', 'click', () => {
      const inp = container.querySelector('#sub-preset-name');
      const name = String(inp?.value || '').trim();
      if (!name) { showToast('请先输入预设名称', true); return; }
      if (!this.settings.apiPresets || typeof this.settings.apiPresets !== 'object') this.settings.apiPresets = {};
      const snap = structuredCloneSafe(this.settings.subApi);
      delete snap.customSystemPrompt;
      this.settings.apiPresets[name] = snap;
      this.selectedApiPreset = name;
      persist();
      this.render({ preserveScroll: true });
      showToast(`已保存接口预设「${name}」`);
    });
    bind('#sub-preset-load', 'click', () => {
      const name = String(container.querySelector('#sub-preset-select')?.value || this.selectedApiPreset || '').trim();
      const preset = name ? this.settings.apiPresets?.[name] : null;
      if (!preset) { showToast('请先选择要加载的预设', true); return; }
      const keepPrompt = this.settings.subApi.customSystemPrompt;
      const loaded = { ...DEFAULT_SETTINGS.subApi, ...structuredCloneSafe(preset), customSystemPrompt: keepPrompt };
      let upgradedNote = '';
      if ((Number(loaded.maxTokens) || 0) < 8192) {
        loaded.maxTokens = 16000;
        upgradedNote = '（已自动将旧预设过小的 Max Tokens 提升至 16000）';
      }
      if ((Number(loaded.timeoutSec) || 0) <= 60) {
        loaded.timeoutSec = 150;
      }
      this.settings.subApi = loaded;
      this.selectedApiPreset = name;
      resetDirectDegraded();
      this.subProbeResult = null;
      persist();
      this.render({ preserveScroll: true });
      showToast(`已加载接口预设「${name}」${upgradedNote}`);
    });
    bind('#sub-preset-del', 'click', () => {
      const name = String(container.querySelector('#sub-preset-select')?.value || this.selectedApiPreset || '').trim();
      if (!name || !this.settings.apiPresets?.[name]) { showToast('请先选择要删除的预设', true); return; }
      this._confirmAction({
        title: `删除接口预设「${name}」？`,
        message: '仅删除已存预设条目，不影响当前正在使用的接口配置。',
        confirmLabel: '确认删除',
        danger: true,
        onConfirm: () => {
          delete this.settings.apiPresets[name];
          if (this.selectedApiPreset === name) this.selectedApiPreset = '';
          persist();
          this.render({ preserveScroll: true });
          showToast(`已删除接口预设「${name}」`);
        },
      });
    });
    bind('#sub-baseUrl', 'input', (e) => {
      this.settings.subApi.baseUrl = e.target.value;
      resetDirectDegraded();
      persist();
    });
    bind('#sub-apiKey', 'input', (e) => { this.settings.subApi.apiKey = e.target.value; persist(); });
    bind('#sub-toggle-key', 'click', () => {
      const inp = container.querySelector('#sub-apiKey');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    const modelInp = container.querySelector('#sub-model');
    const modelMenu = container.querySelector('#sub-model-menu');
    const renderModelMenu = (list) => {
      if (!modelMenu) return;
      modelMenu.innerHTML = list.map(m => `<button class="cg-combo-opt${m === this.settings.subApi.model ? ' is-selected' : ''}" type="button" data-pick-model="${esc(m)}">${esc(m)}</button>`).join('');
      modelMenu.querySelectorAll('[data-pick-model]').forEach(opt => {
        opt.addEventListener('click', () => {
          this.settings.subApi.model = opt.dataset.pickModel;
          if (modelInp) modelInp.value = this.settings.subApi.model;
          modelMenu.classList.remove('is-open');
          persist();
        });
      });
    };
    renderModelMenu(allModels);
    modelInp?.addEventListener('input', (e) => { this.settings.subApi.model = e.target.value; persist(); });
    bind('#sub-model-toggle', 'click', (e) => { e.stopPropagation(); modelMenu?.classList.toggle('is-open'); });
    bind('#sub-temperature', 'input', (e) => {
      this.settings.subApi.temperature = Number(e.target.value);
      container.querySelector('#lbl-subTemp').textContent = String(this.settings.subApi.temperature);
      setResetDirty(container, '#rst-subTemp', this.settings.subApi.temperature !== DEFAULT_SETTINGS.subApi.temperature);
      updateRangeFill(e.target);
      persist();
    });
    bind('#rst-subTemp', 'click', () => {
      const defV = DEFAULT_SETTINGS.subApi.temperature;
      this.settings.subApi.temperature = defV;
      const el = container.querySelector('#sub-temperature');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      container.querySelector('#lbl-subTemp').textContent = String(defV);
      setResetDirty(container, '#rst-subTemp', false);
      persist();
      showToast(`Temperature 已恢复默认（${defV}）`);
    });
    bind('#sub-maxTokens', 'change', (e) => {
      this.settings.subApi.maxTokens = Number(e.target.value) || 3200;
      setResetDirty(container, '#rst-subMaxTok', this.settings.subApi.maxTokens !== DEFAULT_SETTINGS.subApi.maxTokens);
      persist();
    });
    bind('#rst-subMaxTok', 'click', () => {
      const defV = DEFAULT_SETTINGS.subApi.maxTokens;
      this.settings.subApi.maxTokens = defV;
      const el = container.querySelector('#sub-maxTokens');
      if (el) el.value = String(defV);
      setResetDirty(container, '#rst-subMaxTok', false);
      persist();
      showToast(`Max Tokens 已恢复默认（${defV}）`);
    });
    bind('#sub-timeoutSec', 'input', (e) => {
      this.settings.subApi.timeoutSec = Number(e.target.value) || 60;
      const l = container.querySelector('#lbl-subTimeout');
      if (l) l.textContent = `${this.settings.subApi.timeoutSec} 秒`;
      setResetDirty(container, '#rst-subTimeout', this.settings.subApi.timeoutSec !== DEFAULT_SETTINGS.subApi.timeoutSec);
      updateRangeFill(e.target);
      persist();
    });
    bind('#rst-subTimeout', 'click', () => {
      const defV = DEFAULT_SETTINGS.subApi.timeoutSec;
      this.settings.subApi.timeoutSec = defV;
      const el = container.querySelector('#sub-timeoutSec');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      const l = container.querySelector('#lbl-subTimeout');
      if (l) l.textContent = `${defV} 秒`;
      setResetDirty(container, '#rst-subTimeout', false);
      persist();
      showToast(`请求超时已恢复默认（${defV} 秒）`);
    });
    bind('#sub-upgrade-prompt', 'click', (e) => {
      this.settings.subApi.customSystemPrompt = DEFAULT_SUB_API_SYSTEM_PROMPT;
      const spEl = container.querySelector('#sub-sysPrompt');
      if (spEl) spEl.value = DEFAULT_SUB_API_SYSTEM_PROMPT;
      e.currentTarget?.closest?.('.cg-legacy-prompt-tip')?.remove();
      persist();
      showToast('✨ 已升级为新版副 API 提取提示词');
    });
    bind('#sub-retryCount', 'change', (e) => {
      const v = Math.max(0, Math.min(5, Math.round(Number(e.target.value) || 0)));
      this.settings.subApi.retryCount = v;
      e.target.value = String(v);
      setResetDirty(container, '#rst-subRetry', v !== DEFAULT_SETTINGS.subApi.retryCount);
      persist();
    });
    bind('#rst-subRetry', 'click', () => {
      const defV = DEFAULT_SETTINGS.subApi.retryCount;
      this.settings.subApi.retryCount = defV;
      const el = container.querySelector('#sub-retryCount');
      if (el) el.value = String(defV);
      setResetDirty(container, '#rst-subRetry', false);
      persist();
      showToast(`失败重试次数已恢复默认（${defV} 次）`);
    });
    bind('#sub-direct', 'change', (e) => {
      this.settings.subApi.direct = e.target.checked;
      resetDirectDegraded();
      container.querySelector('#sub-degraded-badge')?.remove();
      persist();
    });
    bind('#sub-stream', 'change', (e) => { this.settings.subApi.stream = e.target.checked; persist(); });
    bind('#sub-prefill', 'change', (e) => { this.settings.subApi.prefill = e.target.checked; persist(); });
    bind('#sub-rst-params', 'click', () => {
      const d = DEFAULT_SETTINGS.subApi;
      this.settings.subApi.direct = d.direct;
      this.settings.subApi.stream = d.stream;
      this.settings.subApi.prefill = d.prefill;
      this.settings.subApi.retryCount = d.retryCount;
      this.settings.subApi.temperature = d.temperature;
      this.settings.subApi.maxTokens = d.maxTokens;
      this.settings.subApi.timeoutSec = d.timeoutSec;
      this.settings.subApi.twoStageDiscover = d.twoStageDiscover;
      this.settings.subApi.deltaSync = d.deltaSync;
      this.settings.subApi.autoGenOutfit = d.autoGenOutfit;
      this.settings.subApi.autoGenPrivateNsfw = d.autoGenPrivateNsfw;
      this.settings.subApi.autoOffscreenUpdate = d.autoOffscreenUpdate;
      this.settings.subApi.customSystemPrompt = DEFAULT_SUB_API_SYSTEM_PROMPT;
      resetDirectDegraded();
      persist();
      this.render({ preserveScroll: true });
      showToast('已恢复副 API 参数默认（保留 URL / Key / 模型）');
    });
    bind('#sub-deltaSync', 'change', (e) => { this.settings.subApi.deltaSync = e.target.checked; persist(); });
    bind('#sub-twoStage', 'change', (e) => { this.settings.subApi.twoStageDiscover = e.target.checked; persist(); });
    bind('#sub-creativeModel', 'input', (e) => { this.settings.subApi.creativeModel = e.target.value.trim(); persist(); });
    bind('#sub-creativeBaseUrl', 'input', (e) => { this.settings.subApi.creativeBaseUrl = e.target.value.trim(); persist(); });
    bind('#sub-creativeApiKey', 'input', (e) => { this.settings.subApi.creativeApiKey = e.target.value.trim(); persist(); });
    bind('#sub-clear-creative', 'click', () => {
      this.settings.subApi.creativeModel = '';
      this.settings.subApi.creativeBaseUrl = '';
      this.settings.subApi.creativeApiKey = '';
      const mEl = container.querySelector('#sub-creativeModel');
      const uEl = container.querySelector('#sub-creativeBaseUrl');
      const kEl = container.querySelector('#sub-creativeApiKey');
      if (mEl) mEl.value = '';
      if (uEl) uEl.value = '';
      if (kEl) kEl.value = '';
      persist();
      showToast('已清空独立精修模型配置，恢复共用常规模型');
    });
    bind('#sub-autoGenOutfit', 'change', (e) => { this.settings.subApi.autoGenOutfit = e.target.checked; persist(); });
    bind('#sub-autoGenPrivateNsfw', 'change', (e) => { this.settings.subApi.autoGenPrivateNsfw = e.target.checked; persist(); });
    bind('#sub-autoOffscreen', 'change', (e) => { this.settings.subApi.autoOffscreenUpdate = e.target.checked; persist(); });
    bind('#sub-sysPrompt', 'input', (e) => { this.settings.subApi.customSystemPrompt = e.target.value; persist(); });
    bind('#sub-reset-prompt', 'click', () => {
      this.settings.subApi.customSystemPrompt = DEFAULT_SUB_API_SYSTEM_PROMPT;
      container.querySelector('#sub-sysPrompt').value = DEFAULT_SUB_API_SYSTEM_PROMPT;
      persist();
      showToast('已恢复默认提示词');
    });
    bind('#sub-fetch-models', 'click', async () => {
      try {
        showToast('正在拉取模型…');
        const list = await fetchSubApiModels(this.settings.subApi);
        this.savedModels = list;
        renderModelMenu(Array.from(new Set([...list, ...KNOWN_MODELS])));
        modelMenu?.classList.add('is-open');
        if (isVolcengineArkUrl(this.settings.subApi?.baseUrl)) {
          showToast(`已填入火山方舟常用模型（${list.length} 个），也可直接手填 Model ID`, false, 3200);
        } else {
          showToast(`拉取成功（${list.length} 个）`);
        }
      } catch (err) { showToast(err.message || '拉取失败', true, 3400); }
    });
    bind('#sub-test-conn', 'click', async (e) => {
      const btn = e.currentTarget;
      if (btn) { btn.disabled = true; btn.textContent = '⏳ 探测中…'; }
      try {
        const res = await probeSubApiConnection(this.settings.subApi, {
          onDegrade: () => showToast('直连不通，探针已自动降级走酒馆转发', false, 3200),
        });
        this.subProbeResult = res;
        showToast(res.summary, !res.ok, res.ok ? 2800 : 4000);
        const box = container.querySelector('#sub-probe-result');
        if (box) {
          box.className = `cg-probe-box ${res.ok ? 'is-ok' : 'is-err'}`;
          box.innerHTML = `<div class="cg-probe-summary">${esc(res.summary)}</div>${(res.lines || []).map((ln) => `<div class="cg-probe-line">${esc(ln)}</div>`).join('')}`;
        }
      } catch (err) {
        showToast(`测试异常：${err?.message || err}`, true, 3600);
      } finally {
        if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = '⚡ 对话探针测试'; }
      }
    });
    bind('#sub-open-logs', 'click', () => this.setTab('logs'));
    bind('#sub-run-now', 'click', () => {
      if (this.isSyncing) { showToast('当前正在同步中，请稍候或点顶部「取消同步」'); return; }
      this.triggerSync('manual', { forceMode: 'sub_api' });
    });

    // 5. MVU
    bind('#mvu-path', 'input', (e) => {
      this.settings.mvuPath = e.target.value;
      setResetDirty(container, '#rst-mvu-path', this.settings.mvuPath !== DEFAULT_SETTINGS.mvuPath);
      persist();
    });
    bind('#rst-mvu-path', 'click', () => {
      this.settings.mvuPath = DEFAULT_SETTINGS.mvuPath;
      const el = container.querySelector('#mvu-path');
      if (el) el.value = DEFAULT_SETTINGS.mvuPath;
      setResetDirty(container, '#rst-mvu-path', false);
      persist();
      showToast(`变量路径已恢复默认（${DEFAULT_SETTINGS.mvuPath}）`);
    });
    bind('#mvu-depth', 'change', (e) => {
      this.settings.mvuInjectDepth = Number(e.target.value) || 0;
      setResetDirty(container, '#rst-mvu-depth', this.settings.mvuInjectDepth !== DEFAULT_SETTINGS.mvuInjectDepth);
      syncMVUPromptInjection(this.settings, this.data);
      persist();
    });
    bind('#rst-mvu-depth', 'click', () => {
      this.settings.mvuInjectDepth = DEFAULT_SETTINGS.mvuInjectDepth;
      const el = container.querySelector('#mvu-depth');
      if (el) el.value = String(DEFAULT_SETTINGS.mvuInjectDepth);
      setResetDirty(container, '#rst-mvu-depth', false);
      syncMVUPromptInjection(this.settings, this.data);
      persist();
      showToast(`注入深度已恢复默认（${DEFAULT_SETTINGS.mvuInjectDepth}）`);
    });
    bind('#mvu-rst-sec', 'click', () => {
      this.settings.mvuPath = DEFAULT_SETTINGS.mvuPath;
      this.settings.mvuInjectDepth = DEFAULT_SETTINGS.mvuInjectDepth;
      this.settings.mvuAutoInject = DEFAULT_SETTINGS.mvuAutoInject;
      this.settings.mvuRulePrompt = DEFAULT_MVU_RULE_PROMPT;
      syncMVUPromptInjection(this.settings, this.data);
      persist();
      this.render({ preserveScroll: true });
      showToast('已恢复 MVU 变量规则默认设置');
    });
    bind('#mvu-autoInject', 'change', (e) => { this.settings.mvuAutoInject = e.target.checked; syncMVUPromptInjection(this.settings, this.data); persist(); });
    bind('#mvu-rulePrompt', 'input', (e) => { this.settings.mvuRulePrompt = e.target.value; syncMVUPromptInjection(this.settings, this.data); persist(); });
    bind('#mvu-reset-rule', 'click', () => {
      this.settings.mvuRulePrompt = DEFAULT_MVU_RULE_PROMPT;
      container.querySelector('#mvu-rulePrompt').value = DEFAULT_MVU_RULE_PROMPT;
      syncMVUPromptInjection(this.settings, this.data);
      persist();
      showToast('已恢复默认 MVU 规范');
    });
    bind('#mvu-copy-rule', 'click', async () => {
      const ok = await copyTextSafe(getEffectiveMvuRulePrompt(this.settings));
      showToast(ok ? '已复制完整 MVU 规范' : '复制失败，请手动选中复制', !ok);
    });

    // 6. 悬浮书与收纳
    container.querySelectorAll('#ui-bookMode-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.bmode || 'float';
        container.querySelectorAll('#ui-bookMode-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        this.setBookDisplayMode(mode, { closeIfStow: false, silent: false });
        refreshSummaries();
      });
    });
    container.querySelectorAll('#ui-bookSide-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        this.settings.bookStowSide = btn.dataset.bside === 'left' ? 'left' : 'right';
        container.querySelectorAll('#ui-bookSide-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        persist();
        this._syncSTDrawerLabels();
      });
    });
    bind('#ui-bookEdgeAutoStow', 'change', (e) => { this.settings.bookEdgeAutoStow = e.target.checked; persist(); });
    bind('#ui-bookSize', 'input', (e) => {
      this.settings.bookSize = Number(e.target.value);
      container.querySelector('#lbl-bookSize').textContent = `${this.settings.bookSize}px`;
      setResetDirty(container, '#rst-bookSize', this.settings.bookSize !== DEFAULT_SETTINGS.bookSize);
      updateRangeFill(e.target);
      persist();
    });
    bind('#rst-bookSize', 'click', () => {
      const defV = DEFAULT_SETTINGS.bookSize;
      this.settings.bookSize = defV;
      const el = container.querySelector('#ui-bookSize');
      if (el) { el.value = String(defV); updateRangeFill(el); }
      container.querySelector('#lbl-bookSize').textContent = `${defV}px`;
      setResetDirty(container, '#rst-bookSize', false);
      persist();
      showToast(`悬浮书尺寸已恢复默认（${defV}px）`);
    });
    bind('#ui-rst-book', 'click', () => {
      this.settings.bookSize = DEFAULT_SETTINGS.bookSize;
      this.settings.bookFloat = DEFAULT_SETTINGS.bookFloat;
      this.settings.bookGlow = DEFAULT_SETTINGS.bookGlow;
      this.settings.bookOpenAnim = DEFAULT_SETTINGS.bookOpenAnim;
      this.settings.bookEdgeAutoStow = DEFAULT_SETTINGS.bookEdgeAutoStow;
      this.settings.bookStowed = false;
      this.settings.bookHidden = false;
      this.settings.bookStowSide = DEFAULT_SETTINGS.bookStowSide;
      this.settings.bookStowY = null;
      this.settings.bookPos = null;
      this.settings.bookPosMobile = null;
      this.settings.bookPosDesktop = null;
      this.settings.customCoverUrl = '';
      persist();
      this.render({ preserveScroll: true });
      showToast('悬浮书已全部恢复默认');
    });
    bind('#ui-bookFloat', 'change', (e) => { this.settings.bookFloat = e.target.checked; persist(); });
    bind('#ui-bookGlow', 'change', (e) => { this.settings.bookGlow = e.target.checked; persist(); });
    bind('#ui-bookOpenAnim', 'change', (e) => { this.settings.bookOpenAnim = e.target.checked; persist(); });
    bind('#ui-upload-cover', 'click', () => {
      this._pickImageFile(async (dataUrl) => {
        const stored = await saveMediaFromDataUrl(dataUrl, 'cov');
        this.settings.customCoverUrl = stored;
        this.mediaStats = await getMediaStoreStats().catch(() => this.mediaStats);
        persist();
        this.render({ preserveScroll: true });
        showToast(`已更换封皮底图${isMediaRef(stored) ? '（已存入媒体库）' : ''}`);
      });
    });
    bind('#ui-clear-cover', 'click', () => {
      this.settings.customCoverUrl = '';
      persist();
      this.render({ preserveScroll: true });
      showToast('已恢复默认皮质封皮');
    });
    bind('#ui-reset-pos', 'click', () => {
      this.settings.bookPos = null;
      this.settings.bookPosMobile = null;
      this.settings.bookPosDesktop = null;
      this.settings.bookStowY = null;
      this.settings.bookStowed = false;
      this.settings.bookHidden = false;
      container.querySelectorAll('#ui-bookMode-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x.dataset.bmode === 'float'));
      persist();
      this._syncSTDrawerLabels();
      showToast('已重置悬浮书位置并恢复显示');
    });

    // 7. 数据导入导出 & IndexedDB 媒体库维护
    if (!this.mediaStats) {
      getMediaStoreStats().then((ms) => {
        this.mediaStats = ms;
        const pill = container.querySelector('#cg-media-stat-pill');
        if (pill && pill.isConnected) {
          const kb = ms.totalBytes >= 1048576 ? `${(ms.totalBytes / 1048576).toFixed(2)} MB` : `${Math.round(ms.totalBytes / 1024)} KB`;
          pill.textContent = ms.available ? `🖼 IndexedDB 媒体库：${ms.count} 张（${kb}）` : '🖼 IndexedDB 不可用（已降级 Base64）';
        }
      }).catch(() => {});
    }
    bind('#data-export', 'click', async () => {
      const doc = getHostDoc();
      const portable = await inlineMediaRefsForExport(this.data);
      const blob = new Blob([JSON.stringify(portable, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url;
      a.download = `chronicle-grimoire-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已导出便携 JSON（已自动内联媒体库头像）');
    });
    bind('#media-migrate', 'click', async () => {
      const movedCover = await migrateCoverToMediaStore(this.settings);
      if (movedCover) { saveSettings(this.settings); this.floatingBook?.update(this.settings); }
      const movedAv = await migrateChatAvatarsToMediaStore(this.data);
      if (movedAv > 0) saveChatData(this.data, { bumpRevision: false });
      this.mediaStats = await getMediaStoreStats();
      this.render({ preserveScroll: true });
      showToast((movedAv || movedCover) ? `已迁移 ${movedAv} 张头像${movedCover ? ' + 1 张封皮' : ''} 到 IndexedDB 媒体库` : '当前聊天没有需要迁移的 Base64 大图');
    });
    bind('#media-prune', 'click', async () => {
      const removed = await pruneUnusedMedia(this._collectActiveMediaRefs());
      this.mediaStats = await getMediaStoreStats();
      this.render({ preserveScroll: true });
      showToast(removed > 0 ? `已清理 ${removed} 张未引用媒体缓存` : '媒体库很干净，没有孤儿图片');
    });
    bind('#data-import', 'click', () => {
      const doc = getHostDoc();
      const inp = doc.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = async () => {
        const file = inp.files?.[0];
        if (!file) return;
        try {
          const rawParsed = JSON.parse(await file.text());
          const parsed = stripDangerousKeys(rawParsed);
          if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.characters)) throw new Error('缺少 characters 数组');
          const doImport = () => {
            pushChatSnapshot(this.data, '导入备份前');
            const keptSnapshots = Array.isArray(this.data._snapshots) ? this.data._snapshots : [];
            const keptArchivePool = (this.data._archivePool && typeof this.data._archivePool === 'object' && !Array.isArray(this.data._archivePool))
              ? this.data._archivePool
              : null;
            const nextGen = (Number(this.data?._generation) || 0) + 1;
            delete parsed._processedMvuHashes;
            delete parsed._archivePool;
            parsed._snapshots = keptSnapshots;
            if (keptArchivePool) parsed._archivePool = keptArchivePool;
            parsed._generation = nextGen;
            parsed._revision = 0;
            this.lastSyncDiff = null;
            this.data = parsed;
            ensureUserFirstAndNormalized(this.data);
            saveChatData(this.data);
            syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
            syncMVUPromptInjection(this.settings, this.data);
            this.archiveIndex = 0;
            this.inventoryIndex = 0;
            this.starSelectedId = this.data.characters[0]?.id || null;
            this._runBackgroundMediaMigration();
            showToast(`导入成功（${this.data.characters.length} 位角色，原档已存入快照）`);
            this.render();
            this._runBackgroundMediaMigration();
          };
          if ((this.data?.characters?.length || 0) >= 2) {
            this._confirmAction({
              title: '确认导入备份？',
              message: `即将导入 ${parsed.characters.length} 位角色。当前记录会先自动存为快照，以便随时回滚。`,
              confirmLabel: '确认导入',
              onConfirm: doImport,
            });
          } else {
            doImport();
          }
        } catch (err) { showToast(`导入失败：${err.message}`, true); }
      };
      inp.click();
    });
    bind('#snap-create', 'click', () => {
      const curCtx = getSTContext();
      const chatLen = Array.isArray(curCtx?.chat) ? curCtx.chat.length : 0;
      pushChatSnapshot(this.data, `手动备份${chatLen ? `(第${chatLen}层)` : ''}`, curCtx, { force: true });
      saveChatData(this.data);
      this.render({ preserveScroll: true });
      showToast('📸 已创建当前记录快照');
    });
    bind('#snap-clear', 'click', () => {
      this._confirmAction({
        title: '清空全部历史快照？',
        message: '此操作仅删除当前聊天的历史回滚快照，不会影响当前角色档案。',
        confirmLabel: '确认清空',
        danger: true,
        onConfirm: () => {
          clearChatSnapshots(this.data);
          saveChatData(this.data);
          this.render({ preserveScroll: true });
          showToast('已清空快照列表');
        },
      });
    });
    container.querySelectorAll('[data-snap-restore]').forEach(btn => {
      btn.addEventListener('click', () => {
        const sid = btn.dataset.snapRestore;
        this._confirmAction({
          title: '回滚到此快照？',
          message: '当前状态会先自动留存一份「回滚前备份」快照，确认恢复到所选时间点吗？',
          confirmLabel: '确认回滚',
          onConfirm: () => {
            const r = restoreChatSnapshot(this.data, sid, { keepBackup: true, backupReason: '回滚前备份' });
            if (!r.ok || !r.data) { showToast(r.reason || '回滚失败', true); return; }
            r.data._generation = Number(this.data?._generation || 0);
            r.data._revision = Number(this.data?._revision || 0);
            this.data = r.data;
            saveChatData(this.data);
            syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
            syncMVUPromptInjection(this.settings, this.data);
            this._scheduleChatTagHide(60, true);
            this.archiveIndex = 0;
            this.inventoryIndex = 0;
            this.starSelectedId = this.data.characters[0]?.id || null;
            this.render({ preserveScroll: true });
            showToast(`↺ 已回滚至「${r.snapshot?.reason || '快照'}」`);
          },
        });
      });
    });
    bind('#data-clear', 'click', () => {
      this._confirmAction({
        title: '重置当前聊天的记录册？',
        message: '此操作会清空当前全部角色（自动保留一份重置前快照以便撤销），并使所有在途异步同步自动作废。',
        confirmLabel: '确认重置',
        danger: true,
        onConfirm: () => {
          pushChatSnapshot(this.data, '重置聊天前', getSTContext(), { force: true });
          const keptSnaps = Array.isArray(this.data._snapshots) ? this.data._snapshots : [];
          const keptArchivePool = (this.data._archivePool && typeof this.data._archivePool === 'object' && !Array.isArray(this.data._archivePool))
            ? this.data._archivePool
            : null;
          const nextGen = (Number(this.data?._generation) || 0) + 1;
          this.data = initEmptyChatDataFromST(getSTContext());
          this.data._snapshots = keptSnaps;
          if (keptArchivePool) this.data._archivePool = keptArchivePool;
          this.data._generation = nextGen;
          this.data._revision = 0;
          this.lastSyncDiff = null;
          saveChatData(this.data);
          syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
          syncMVUPromptInjection(this.settings, this.data);
          this._scheduleChatTagHide(60, true);
          this.archiveIndex = 0;
          this.inventoryIndex = 0;
          this.starSelectedId = this.data.characters[0]?.id || null;
          showToast('已重置当前聊天记录册（可从快照回滚）');
          this.render();
        },
      });
    });
  }

  // =========================================================================
  // 二级弹窗：编辑角色 / 添加物品 / 编辑羁绊
  // =========================================================================
  _openSubModal({ title, bodyHtml, onSave, saveLabel = '保存' }) {
    this._closeSubModal();
    const doc = getHostDoc();
    const bd = doc.createElement('div');
    bd.className = `cg-submodal-backdrop cg-theme-${this.settings.theme || 'sapphire'}`;
    const _fk = this.settings.fontFamily || 'default';
    const _ff = _fk === 'custom' && this.settings.customFont?.trim() ? this.settings.customFont.trim() : (FONT_MAP[_fk] || FONT_MAP.default);
    bd.style.setProperty('--cg-font', _ff);
    bd.style.setProperty('--cg-font-size', `${Number(this.settings.fontSize) || 14}px`);
    bd.innerHTML = `
      <div class="cg-submodal">
        <div class="cg-submodal-head">
          <span>${esc(title)}</span>
          <button class="cg-btn cg-btn-icon" data-close>✕</button>
        </div>
        <div class="cg-submodal-body">${bodyHtml}</div>
        <div class="cg-submodal-foot">
          <button class="cg-btn" data-close>取消</button>
          <button class="cg-btn cg-btn-primary" data-save>${esc(saveLabel)}</button>
        </div>
      </div>
    `;
    doc.body.appendChild(bd);
    this.subModal = bd;
    syncAllRangeFills(bd);
    bd.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => this._closeSubModal()));
    bd.addEventListener('click', (e) => { if (e.target === bd) this._closeSubModal(); });
    bd.querySelector('[data-save]').addEventListener('click', () => { if (onSave?.(bd) !== false) this._closeSubModal(); });
    return bd;
  }

  _closeSubModal() {
    if (this.subModal) { this.subModal.remove(); this.subModal = null; }
  }

  /** 内联确认弹窗（彻底取代原生 window.confirm，适配移动端 WebView 与 TauriTavern） */
  _confirmAction({ title = '确认操作', message = '', confirmLabel = '确认', danger = false, onConfirm } = {}) {
    const bd = this._openSubModal({
      title,
      saveLabel: confirmLabel,
      bodyHtml: `<div class="cg-hint-line" style="font-size:0.92em;line-height:1.68;color:var(--cg-text);margin:2px 0;">${esc(message)}</div>`,
      onSave: () => {
        onConfirm?.();
      },
    });
    if (danger && bd) {
      const saveBtn = bd.querySelector('[data-save]');
      if (saveBtn) {
        saveBtn.classList.remove('cg-btn-primary');
        saveBtn.classList.add('cg-btn-danger');
      }
    }
    return bd;
  }

  _openCharacterEditor(existingChar, focusSection = 'front') {
    const isNew = !existingChar;
    const c = existingChar || createEmptyCharacter({ gender: '' });
    const gCur = normalizeGender(c.gender);
    const ps = c.powerSystem || { mode: 'supernatural', systemName: '', currentLevel: '', summary: '', milestones: [] };
    const priv = c.privateProfile || { partners: [], preferences: '', weaknesses: '', scent: '', body: {} };
    const draftPartners = (priv.partners || []).map(p => ({ ...p }));
    const draftMilestones = (ps.milestones || []).map(m => ({ ...m }));
    const draftEncounters = (c.fatefulEncounters || []).map(e => ({ ...e }));

    const renderPartnerRows = () => draftPartners.length ? draftPartners.map((p, i) => `
      <div class="cg-info-block" data-pidx="${i}" style="margin-bottom:8px;border-color:rgba(255,158,201,0.48);">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <strong style="color:#ff9ec9;font-size:0.86em;">私密对象 #${i + 1}</strong>
          <button type="button" class="cg-btn cg-btn-sm cg-btn-danger" data-del-partner="${i}">删除</button>
        </div>
        <div class="cg-form-grid">
          <div class="cg-field"><label>对象姓名 *</label><input class="cg-input" data-pf="name" value="${esc(p.name)}"/></div>
          <div class="cg-field">
            <label>身份关系</label>
            <select class="cg-select" data-pf="relationType">
              ${['夫妻', '情侣', '炮友', '强迫', '其他'].map(opt => `<option value="${opt}" ${p.relationType === opt ? 'selected' : ''}>${opt}</option>`).join('')}
            </select>
          </div>
          <div class="cg-field">
            <label>明确行房次数（正整数，勿填大约）</label>
            <div class="cg-inline-row">
              <input class="cg-input" type="number" min="1" step="1" data-pf="count" value="${esc(parseExactCountNumber(p.count) ?? '')}" placeholder="如：6"/>
              <span style="font-size:0.84em;color:var(--cg-text-muted);flex-shrink:0;">次</span>
              <button type="button" class="cg-btn cg-btn-sm" data-inc-count="${i}" title="次数 +1">＋1</button>
            </div>
          </div>
          <div class="cg-field"><label>生理状态</label><input class="cg-input" data-pf="physiology" value="${esc(p.physiology)}"/></div>
          <div class="cg-field is-full"><label>心理状态</label><input class="cg-input" data-pf="psychology" value="${esc(p.psychology)}"/></div>
          <div class="cg-field"><label>第一次时间</label><input class="cg-input" data-pf="firstTime" value="${esc(p.firstTime)}"/></div>
          <div class="cg-field"><label>最近一次时间</label><input class="cg-input" data-pf="lastTime" value="${esc(p.lastTime)}"/></div>
          <div class="cg-field is-full"><label>第一次过程描述</label><textarea class="cg-textarea" rows="2" data-pf="firstDesc">${esc(p.firstDesc)}</textarea></div>
          <div class="cg-field is-full"><label>最近一次过程描述</label><textarea class="cg-textarea" rows="2" data-pf="lastDesc">${esc(p.lastDesc)}</textarea></div>
          <div class="cg-field is-full"><label>对其房事能力的吐槽</label><textarea class="cg-textarea" rows="2" data-pf="abilityRoast">${esc(p.abilityRoast)}</textarea></div>
        </div>
      </div>
    `).join('') : '<div class="cg-hint-line" style="margin-bottom:6px;">当前无对象（仅登记实际发生过关系的对象）。</div>';

    const bd = this._openSubModal({
      title: isNew ? '新建角色' : `编辑「${c.name}」`,
      bodyHtml: `
        <div class="cg-seg" id="ed-tab-seg" style="margin-bottom:12px;">
          <button type="button" class="cg-seg-btn${focusSection !== 'private' ? ' is-active' : ''}" data-edtab="front">正面档案</button>
          <button type="button" class="cg-seg-btn${focusSection === 'private' ? ' is-active' : ''}" data-edtab="private">♥ 背面私密档案</button>
          <button type="button" class="cg-btn cg-btn-sm" id="ed-autofill-nsfw" style="margin-left:auto;" title="有 API 时调用 AI 按人设生成 NSFW 私密描写；无 API 时填补基础 NSFW 模板">✦ 补全私密 NSFW</button>
        </div>

        <div id="ed-pane-front" style="${focusSection === 'private' ? 'display:none;' : ''}">
          <div class="cg-form-grid">
            <div class="cg-field"><label>姓名 *</label><input class="cg-input" name="name" value="${esc(c.name)}"/></div>
            <div class="cg-field"><label>身份 / 职业</label><input class="cg-input" name="title" value="${esc(c.title)}"/></div>
            <div class="cg-field is-full"><label>别名 / 昵称（顿号或逗号分隔 · 同时用于搜索、在场判定与绿灯世界书触发）</label><input class="cg-input" name="aliases" value="${esc(c.aliases || '')}" placeholder="例如：小雪、雪莉、大小姐"/></div>
            ${!c.isUser ? `
              <div class="cg-field is-full">
                <label class="cg-check"><input type="checkbox" name="isDead" ${isCharacterDead(c) ? 'checked' : ''}/><span>⚰ 标记此角色已死亡（名字与头像置灰，完整保留档案与日记，不占活跃注入名额）</span></label>
              </div>
              <div class="cg-field"><label>死亡时间 / 场景</label><input class="cg-input" name="deathTime" value="${esc(c.deathTime || '')}" placeholder="选填"/></div>
              <div class="cg-field"><label>死因简述</label><input class="cg-input" name="deathCause" value="${esc(c.deathCause || '')}" placeholder="选填"/></div>
            ` : ''}
            <div class="cg-field">
              <label>性别</label>
              <select class="cg-select" name="gender" id="ed-gender">
                <option value="" ${!gCur ? 'selected' : ''}>未设</option>
                <option value="女" ${gCur === '女' ? 'selected' : ''}>女</option>
                <option value="男" ${gCur === '男' ? 'selected' : ''}>男</option>
                <option value="扶她" ${gCur === '扶她' ? 'selected' : ''}>扶她</option>
                <option value="其他" ${gCur === '其他' ? 'selected' : ''}>其他</option>
              </select>
            </div>
            <div class="cg-field"><label>年龄</label><input class="cg-input" name="age" value="${esc(c.age)}"/></div>
            <div class="cg-field"><label>身高</label><input class="cg-input" name="height" value="${esc(c.height)}"/></div>
            <div class="cg-field"><label>种族</label><input class="cg-input" name="race" value="${esc(c.race)}"/></div>
            <div class="cg-field is-full"><label>性格</label><textarea class="cg-textarea" name="personality" rows="2">${esc(c.personality)}</textarea></div>
            <div class="cg-field is-full"><label>此刻心里话</label><textarea class="cg-textarea" name="innerThoughts" rows="2">${esc(c.innerThoughts)}</textarea></div>
            <div class="cg-field is-full"><label>心理状态</label><textarea class="cg-textarea" name="mentalState" rows="2">${esc(c.mentalState)}</textarea></div>

            <div class="cg-field is-full"><div class="cg-section-title" style="margin:4px 0 0;">◈ 力量体系 / 财富</div></div>
            <div class="cg-field">
              <label>世界观模式</label>
              <select class="cg-select" name="ps_mode">
                <option value="supernatural" ${ps.mode !== 'wealth' ? 'selected' : ''}>超凡力量体系</option>
                <option value="wealth" ${ps.mode === 'wealth' ? 'selected' : ''}>无超凡（记录财富）</option>
              </select>
            </div>
            <div class="cg-field"><label>体系名 / 货币</label><input class="cg-input" name="ps_systemName" value="${esc(ps.systemName)}" placeholder="如：修仙境界 / 联邦信用点"/></div>
            <div class="cg-field is-full"><label>当前境界 / 当前资产</label><input class="cg-input" name="ps_currentLevel" value="${esc(ps.currentLevel)}" placeholder="如：筑基初期 / 约 120 万信用点"/></div>
            <div class="cg-field is-full"><label>概况说明</label><textarea class="cg-textarea" name="ps_summary" rows="2">${esc(ps.summary)}</textarea></div>
            <div class="cg-field is-full">
              <label>关键突破 / 财富节点（每行一条：时间 | 节点 | 备注）</label>
              <textarea class="cg-textarea" name="ps_milestones" rows="3" placeholder="天启三年冬 | 炼气九层→筑基初期 | 服用筑基丹突破">${esc(draftMilestones.map(m => [m.time, m.stage, m.note].join(' | ')).join('\n'))}</textarea>
            </div>

            <div class="cg-field is-full"><div class="cg-section-title" style="margin:4px 0 0;">◈ 面容、身世与关系</div></div>
            <div class="cg-field is-full"><label>面容与穿着体格（整体外形）</label><textarea class="cg-textarea" name="appearance" rows="2">${esc(c.appearance)}</textarea></div>
            <div class="cg-field is-full"><label>当前着装（须含内衣内裤、鞋与袜）</label><textarea class="cg-textarea" name="outfit" rows="2">${esc(c.outfit)}</textarea></div>
            <div class="cg-field is-full"><label>着装评价 / 吐槽（角色第一人称）</label><input class="cg-input" name="outfitComment" value="${esc(c.outfitComment || '')}" placeholder="角色对自己当前穿着搭配的评价或吐槽"/></div>
            <div class="cg-field is-full"><label>背景故事</label><textarea class="cg-textarea" name="background" rows="3">${esc(c.background)}</textarea></div>
            <div class="cg-field is-full"><label>人物关系概览</label><textarea class="cg-textarea" name="relationsSummary" rows="2">${esc(c.relationsSummary)}</textarea></div>
            <div class="cg-field is-full">
              <label>命运的邂逅（每行一条：对象名 | 初遇情景 | 当时吐槽）</label>
              <textarea class="cg-textarea" name="fatefulEncounters" rows="3" placeholder="林澈 | 暴雨夜屋檐下避雨初遇 | 湿透了还死要面子">${esc(draftEncounters.map(e => [e.targetName, e.scene, e.roast].join(' | ')).join('\n'))}</textarea>
            </div>
          </div>
        </div>

        <div id="ed-pane-private" style="${focusSection === 'private' ? '' : 'display:none;'}">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <span style="font-size:0.84em;color:#ff9ec9;font-weight:700;">♥ 私密对象列表（仅发生过关系）</span>
            <button type="button" class="cg-btn cg-btn-sm cg-btn-primary" id="ed-add-partner">＋ 新增对象</button>
          </div>
          <div id="ed-partners-host">${renderPartnerRows()}</div>

          <div class="cg-form-grid" style="margin-top:8px;">
            <div class="cg-field is-full"><div class="cg-section-title" style="margin:2px 0 0;color:#ff9ec9;">✧ 隐秘特质与私密身体</div></div>
            <div class="cg-field"><label>隐秘偏好</label><textarea class="cg-textarea" name="pp_preferences" rows="2">${esc(priv.preferences)}</textarea></div>
            <div class="cg-field"><label>私密弱点</label><textarea class="cg-textarea" name="pp_weaknesses" rows="2">${esc(priv.weaknesses)}</textarea></div>
            <div class="cg-field is-full"><label>私密体香</label><input class="cg-input" name="pp_scent" value="${esc(priv.scent)}"/></div>
            <div class="cg-field is-full"><label>私密全身（裸体描述）</label><textarea class="cg-textarea" name="pb_nakedFull" rows="2">${esc(priv.body?.nakedFull)}</textarea></div>
            <div class="cg-field" data-pg="female"><label>胸部</label><input class="cg-input" name="pb_breasts" value="${esc(priv.body?.breasts)}"/></div>
            <div class="cg-field" data-pg="female"><label>乳头</label><input class="cg-input" name="pb_nipples" value="${esc(priv.body?.nipples)}"/></div>
            <div class="cg-field" data-pg="female"><label>臀部</label><input class="cg-input" name="pb_hips" value="${esc(priv.body?.hips)}"/></div>
            <div class="cg-field" data-pg="female"><label>蜜穴</label><input class="cg-input" name="pb_vagina" value="${esc(priv.body?.vagina)}"/></div>
            <div class="cg-field" data-pg="female"><label>后庭</label><input class="cg-input" name="pb_anus" value="${esc(priv.body?.anus)}"/></div>
            <div class="cg-field" data-pg="female"><label>足</label><input class="cg-input" name="pb_feet" value="${esc(priv.body?.feet)}" placeholder="尺码、足型、肌肤与细节"/></div>
            <div class="cg-field" data-pg="male"><label>阳具</label><input class="cg-input" name="pb_penis" value="${esc(priv.body?.penis)}"/></div>
            <div class="cg-field" data-pg="male"><label>阴囊</label><input class="cg-input" name="pb_scrotum" value="${esc(priv.body?.scrotum)}"/></div>
          </div>
        </div>
      `,
      onSave: (modal) => {
        syncDraftPartnersFromDom();
        const v = (n) => modal.querySelector(`[name="${n}"]`)?.value.trim() || '';
        const name = v('name');
        if (!name) { showToast('姓名不能为空', true); return false; }

        // 按 ID 从当前最新 this.data 重新认领角色，防止编辑期间后台自动同步丢草稿
        const target = isNew ? c : this.data.characters.find(x => x.id === c.id);
        if (!target) { showToast(`角色「${c.name}」在编辑期间已被移除，无法保存`, true, 3200); return; }
        const _prevPrivSnap = structuredCloneSafe(target.privateProfile || {});
        target.name = name; target.title = v('title'); target.aliases = normalizeAliasesString(v('aliases')); target.gender = normalizeGender(v('gender'));
        target.age = v('age'); target.height = v('height'); target.race = v('race');
        if (!target.isUser) {
          target.isDead = !!modal.querySelector('[name="isDead"]')?.checked;
          target.deathTime = v('deathTime').slice(0, 48);
          target.deathCause = v('deathCause').slice(0, 120);
        }
        target.personality = v('personality'); target.innerThoughts = v('innerThoughts');
        target.mentalState = v('mentalState'); target.appearance = v('appearance');
        target.outfit = v('outfit'); target.outfitComment = v('outfitComment'); target.background = v('background'); target.relationsSummary = v('relationsSummary');

        const parseLines3 = (raw) => raw.split(/\n+/).map(l => l.trim()).filter(Boolean).map(l => {
          const [a = '', b = '', d = ''] = l.split(/\s*[|｜]\s*/);
          return [a.trim(), b.trim(), d.trim()];
        });
        target.powerSystem = {
          mode: v('ps_mode') === 'wealth' ? 'wealth' : 'supernatural',
          systemName: v('ps_systemName'),
          currentLevel: v('ps_currentLevel'),
          summary: v('ps_summary'),
          milestones: parseLines3(v('ps_milestones')).map(([time, stage, note]) => ({ time, stage, note })),
        };
        target.fatefulEncounters = parseLines3(v('fatefulEncounters')).map(([targetName, scene, roast]) => ({ targetName, scene, roast }));

        const validDraftPartners = draftPartners.filter(p => p.name && !/^(无|无对象|暂无)$/.test(p.name));
        for (const dp of validDraftPartners) {
          const num = parseExactCountNumber(dp.count);
          if (dp.count && num === null) {
            showToast(`「${dp.name}」的行房次数请填写明确正整数，不要写大约次数`, true, 3200);
            return false;
          }
          dp.count = num !== null ? `${num}次` : '1次';
        }
        target.privateProfile = {
          partners: validDraftPartners.map(createEmptyPrivatePartner),
          preferences: v('pp_preferences'),
          weaknesses: v('pp_weaknesses'),
          scent: v('pp_scent'),
          body: {
            nakedFull: v('pb_nakedFull'),
            breasts: v('pb_breasts'), nipples: v('pb_nipples'),
            hips: v('pb_hips'), vagina: v('pb_vagina'), anus: v('pb_anus'), feet: v('pb_feet'),
            penis: v('pb_penis'), scrotum: v('pb_scrotum'),
          },
        };
        linkIntimateMilestones({ privateProfile: _prevPrivSnap }, target);
        target.updatedAt = Date.now();
        if (isNew) {
          if (this.data.ignoredNames?.[target.name]) delete this.data.ignoredNames[target.name];
          this.data.characters.push(target);
          this.archiveFilter = isCharacterDead(target) ? 'dead' : 'active_all';
          this.archiveSearch = '';
          this.archiveIndex = Math.max(0, this._getArchiveChars().findIndex(x => x.id === target.id));
          this.archiveFlipped = false;
        } else {
          const nextArchList = this._getArchiveChars();
          if (this.archiveIndex >= nextArchList.length) {
            this.archiveIndex = Math.max(0, nextArchList.length - 1);
          }
        }
        reconcileSpousePartnerPlaceholders(this.data);
        saveChatData(this.data);
        syncGrimoireToHostVars(this.data, this.settings).catch(() => {});
        projectGrimoireToNativeMvu(this.data, this.settings).catch(() => {});
        syncMVUPromptInjection(this.settings, this.data);
        this.render({ preserveScroll: !isNew });
        showToast(isNew ? `已新建「${target.name}」` : `已保存「${target.name}」`);
      },
    });


    const fillNsfwFallbackInModal = () => {
      const nVal = bd.querySelector('[name="name"]')?.value.trim() || c.name || '该角色';
      const gVal = normalizeGender(bd.querySelector('#ed-gender')?.value || c.gender || '');
      const isFem = gVal === '女' || gVal === '扶她' || !gVal;
      const isMale = gVal === '男' || gVal === '扶她';
      const fillEmpty = (fieldName, txt) => {
        const el = bd.querySelector(`[name="${fieldName}"]`);
        if (!el) return;
        if (isPlaceholderPrivateVal(el.value)) el.value = txt;
      };
      fillEmpty('pp_preferences', `${nVal}在亲密接触中偏爱循序渐进的贴身挑逗与耳畔低语，对肌肤相贴的温热压迫感格外敏感`);
      fillEmpty('pp_weaknesses', `颈侧、耳后与腰窝为高敏感带，被轻吻或指尖反复摩挲时极易呼吸紊乱、腿软颤栗`);
      fillEmpty('pp_scent', `贴身肌肤透着淡淡的温热体香与清浅汗意，动情靠近时荷尔蒙气息愈发撩人`);
      fillEmpty('pb_nakedFull', `褪去衣物后全身肌肤细腻紧致，体态比例匀称分明，随呼吸起伏在胸颈与腰际泛起微红`);
      if (isFem) {
        fillEmpty('pb_breasts', `胸型饱满匀称、肤质柔滑富有弹性，动情或体温升高时乳肉微胀，触手温软`);
        fillEmpty('pb_nipples', `乳晕粉润大小适中，乳尖小巧敏感，遇微凉空气或轻捻便迅速充血挺立`);
        fillEmpty('pb_hips', `臀胯圆润翘挺、腰臀衔接流畅，大腿内侧肌肤软嫩紧致，发力时极富肉感`);
        fillEmpty('pb_vagina', `私处娇嫩紧致，花唇色泽粉润细腻，情动时很快渗出温热清亮的爱液，内壁敏感`);
        fillEmpty('pb_anus', `后庭紧实隐秘、色泽柔和，边缘褶皱细腻，稍受抚触便会本能地轻微收缩`);
        fillEmpty('pb_feet', `足型秀气匀称、足弓弧度柔和，脚踝纤细，足底与趾缝敏感易在挑逗中蜷缩`);
      }
      if (isMale) {
        fillEmpty('pb_penis', `阴茎形态挺拔修长、肤色温润，勃起时充血坚挺且青筋微显，冠状沟与系带尤为敏感`);
        fillEmpty('pb_scrotum', `阴囊饱满紧实、肤质细嫩，随体温与情欲波动自然收紧或垂坠`);
      }
    };
    bd.querySelector('#ed-autofill-nsfw')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const origTxt = btn.textContent;
      const hasApi = isCreativeSubApiReady(this.settings) || isSubApiReady(this.settings) || isMainApiUnlocked(this.settings);
      if (!hasApi) {
        fillNsfwFallbackInModal();
        bd.querySelector('[data-edtab="private"]')?.click();
        showToast('未配置 API，已用基础 NSFW 模板补齐空白栏位（配置副 API 后可按人设深度定制）', false, 3000);
        return;
      }
      btn.disabled = true;
      btn.textContent = '⏳ 生成中…';
      try {
        const draftChar = structuredCloneSafe(c);
        draftChar.name = bd.querySelector('[name="name"]')?.value.trim() || c.name;
        draftChar.gender = normalizeGender(bd.querySelector('#ed-gender')?.value || c.gender);
        draftChar.age = bd.querySelector('[name="age"]')?.value.trim() || c.age;
        draftChar.height = bd.querySelector('[name="height"]')?.value.trim() || c.height;
        draftChar.title = bd.querySelector('[name="title"]')?.value.trim() || c.title;
        draftChar.personality = bd.querySelector('[name="personality"]')?.value.trim() || c.personality;
        draftChar.appearance = bd.querySelector('[name="appearance"]')?.value.trim() || c.appearance;
        draftChar.background = bd.querySelector('[name="background"]')?.value.trim() || c.background;
        draftChar.privateProfile = {
          ...(draftChar.privateProfile || {}),
          preferences: bd.querySelector('[name="pp_preferences"]')?.value.trim() || '',
          weaknesses: bd.querySelector('[name="pp_weaknesses"]')?.value.trim() || '',
          scent: bd.querySelector('[name="pp_scent"]')?.value.trim() || '',
          body: {
            nakedFull: bd.querySelector('[name="pb_nakedFull"]')?.value.trim() || '',
            breasts: bd.querySelector('[name="pb_breasts"]')?.value.trim() || '',
            nipples: bd.querySelector('[name="pb_nipples"]')?.value.trim() || '',
            hips: bd.querySelector('[name="pb_hips"]')?.value.trim() || '',
            vagina: bd.querySelector('[name="pb_vagina"]')?.value.trim() || '',
            anus: bd.querySelector('[name="pb_anus"]')?.value.trim() || '',
            feet: bd.querySelector('[name="pb_feet"]')?.value.trim() || '',
            penis: bd.querySelector('[name="pb_penis"]')?.value.trim() || '',
            scrotum: bd.querySelector('[name="pb_scrotum"]')?.value.trim() || '',
          },
        };
        const chk = inspectCharMissingPrivate(draftChar);
        const r = await autoCompletePrivateProfileViaApi({
          character: draftChar,
          settings: this.settings,
          worldHint: String(getSTContext()?.name2 || '').trim(),
          forceAll: chk.isComplete,
          allowMainApi: true,
        });
        const setEl = (nm, val) => { const el = bd.querySelector(`[name="${nm}"]`); if (el && val) el.value = val; };
        setEl('pp_preferences', draftChar.privateProfile.preferences);
        setEl('pp_weaknesses', draftChar.privateProfile.weaknesses);
        setEl('pp_scent', draftChar.privateProfile.scent);
        for (const bk of ['nakedFull', 'breasts', 'nipples', 'hips', 'vagina', 'anus', 'feet', 'penis', 'scrotum']) {
          setEl(`pb_${bk}`, draftChar.privateProfile.body?.[bk]);
        }
        bd.querySelector('[data-edtab="private"]')?.click();
        showToast(`♥ AI 已补全 ${r.filledCount} 项 NSFW 私密栏位，确认后点击「保存」生效`, false, 3000);
      } catch (err) {
        showToast(err?.message || 'AI 补全失败', true, 3600);
      } finally {
        if (btn.isConnected) { btn.disabled = false; btn.textContent = origTxt; }
      }
    });

    const host = bd.querySelector('#ed-partners-host');
    const syncDraftPartnersFromDom = () => {
      host.querySelectorAll('[data-pidx]').forEach(box => {
        const i = Number(box.dataset.pidx);
        if (!draftPartners[i]) return;
        box.querySelectorAll('[data-pf]').forEach(el => {
          const fk = el.dataset.pf;
          const rawV = el.value.trim();
          draftPartners[i][fk] = fk === 'count' ? (rawV ? normalizeExactCount(rawV) : '') : rawV;
        });
      });
    };
    const bindPartnerDel = () => {
      host.querySelectorAll('[data-del-partner]').forEach(btn => {
        btn.addEventListener('click', () => {
          syncDraftPartnersFromDom();
          draftPartners.splice(Number(btn.dataset.delPartner), 1);
          host.innerHTML = renderPartnerRows();
          bindPartnerDel();
        });
      });
      host.querySelectorAll('[data-inc-count]').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = Number(btn.dataset.incCount);
          const inp = host.querySelector(`[data-pidx="${idx}"] [data-pf="count"]`);
          if (!inp) return;
          const cur = Math.max(0, parseInt(inp.value, 10) || 0);
          inp.value = String(cur + 1);
        });
      });
    };
    bindPartnerDel();

    bd.querySelector('#ed-add-partner')?.addEventListener('click', () => {
      syncDraftPartnersFromDom();
      draftPartners.push(createEmptyPrivatePartner({ relationType: '情侣', count: '1次' }));
      host.innerHTML = renderPartnerRows();
      bindPartnerDel();
    });

    bd.querySelectorAll('#ed-tab-seg .cg-seg-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const isPriv = btn.dataset.edtab === 'private';
        bd.querySelectorAll('#ed-tab-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x === btn));
        bd.querySelector('#ed-pane-front').style.display = isPriv ? 'none' : '';
        bd.querySelector('#ed-pane-private').style.display = isPriv ? '' : 'none';
      });
    });

    const syncG = () => {
      const g = bd.querySelector('#ed-gender').value;
      bd.querySelectorAll('[data-pg="male"]').forEach(el => { el.style.display = (g === '男' || g === '扶她' || g === '其他') ? '' : 'none'; });
      bd.querySelectorAll('[data-pg="female"]').forEach(el => { el.style.display = (g === '女' || g === '扶她' || g === '其他') ? '' : 'none'; });
    };
    bd.querySelector('#ed-gender').addEventListener('change', syncG);
    syncG();
  }

  _openAddItemModal(charObj, onDone, { defaultCat = 'items', defaultTag = '' } = {}) {
    this._openSubModal({
      title: `为「${charObj.name}」添加记录`,
      bodyHtml: `
        <div class="cg-form-grid">
          <div class="cg-field">
            <label>分类</label>
            <select class="cg-select" name="cat">
              <option value="clothing" ${defaultCat === 'clothing' ? 'selected' : ''}>穿着服饰（含内衣/内裤/鞋/袜）</option>
              <option value="equipment" ${defaultCat === 'equipment' ? 'selected' : ''}>武器装备</option>
              <option value="items" ${defaultCat === 'items' ? 'selected' : ''}>随身物品</option>
              <option value="props" ${defaultCat === 'props' ? 'selected' : ''}>特殊道具</option>
              <option value="skills" ${defaultCat === 'skills' ? 'selected' : ''}>持有技能</option>
            </select>
          </div>
          <div class="cg-field"><label>数量</label><input class="cg-input" type="number" name="qty" min="1" value="1"/></div>
          <div class="cg-field"><label>名称 *</label><input class="cg-input" name="name" placeholder="${defaultCat === 'skills' ? '如：霜辉屏障 / 圣辉剑术 / 外科急救' : defaultCat === 'items' ? '如：鎏金怀表 / 通行徽章 / 急救绷带' : defaultCat === 'props' ? '如：银月星盘 / 暗号火漆印' : '如：蕾丝文胸 / 过膝袜 / 小皮鞋 / 长剑'}"/></div>
          <div class="cg-field"><label>标签</label><input class="cg-input" name="tag" value="${esc(defaultTag)}" placeholder="${defaultCat === 'skills' ? '主动技能 / 被动技能 / 功法法术 / 专业技艺 / 天赋' : defaultCat === 'items' ? '随身 / 常用 / 珍贵 / 消耗品' : defaultCat === 'props' ? '特殊道具 / 信物 / 法器 / 任务关键' : '穿戴中 / 贴身内衣 / 贴身内裤 / 袜类 / 鞋履 / 武器'}"/></div>
          <div class="cg-field is-full"><label>说明</label><textarea class="cg-textarea" name="desc" rows="3"></textarea></div>
          <div class="cg-field is-full" id="cg-add-item-slot-row" style="${(defaultCat === 'clothing' || defaultCat === 'equipment') ? '' : 'display:none;'}">
            <label>部位 / 类型（同部位自动互斥替换）</label>
            <select class="cg-select" name="slot">
              ${(defaultCat === 'equipment' ? EQUIPMENT_SLOT_OPTIONS : CLOTHING_SLOT_OPTIONS).map(opt =>
                `<option value="${opt.id}">${esc(opt.label)}</option>`
              ).join('')}
            </select>
          </div>
          <div class="cg-field is-full" id="cg-add-item-eq-row" style="${(defaultCat === 'clothing' || defaultCat === 'equipment') ? '' : 'display:none;'}">
            <label class="cg-check"><input type="checkbox" name="equipped" checked/><span>添加后立即穿戴（同部位或冲突武器将自动卸下）</span></label>
          </div>
        </div>
      `,
      onSave: (modal) => {
        const val = (n) => modal.querySelector(`[name="${n}"]`)?.value.trim() || '';
        const name = val('name');
        if (!name) { showToast('名称不能为空', true); return false; }
        const liveChar = this.data.characters.find(x => x.id === charObj.id);
        if (!liveChar) { showToast(`角色「${charObj.name}」已被移除，未能添加`, true); return; }
        const cat = val('cat');
        if (!liveChar.inventory || typeof liveChar.inventory !== 'object') {
          liveChar.inventory = { clothing: [], equipment: [], items: [], props: [], skills: [] };
        }
        liveChar.inventory[cat] = liveChar.inventory[cat] || [];
        const newItem = { id: `it_${Date.now().toString(36)}`, name, qty: Math.max(1, Number(val('qty')) || 1), tag: val('tag'), desc: val('desc') };
        let replaced = [];
        if (cat === 'clothing' || cat === 'equipment') {
          const slotVal = val('slot');
          if (slotVal && slotVal !== 'auto') newItem.slot = slotVal;
          newItem.equipped = !!modal.querySelector('[name="equipped"]')?.checked;
          if (!newItem.equipped && newItem.tag === '穿戴中') newItem.tag = '';
        }
        liveChar.inventory[cat].push(newItem);
        if (cat === 'clothing' || cat === 'equipment') {
          if (newItem.equipped) {
            newItem.equippedAt = Date.now() * 100;
            replaced = enforceEquipExclusivity(liveChar.inventory[cat], cat, liveChar.inventory[cat].length - 1);
          }
          this._syncOutfitFromInventory(liveChar, { refreshComment: true });
        }
        saveChatData(this.data);
        if (liveChar === charObj) onDone?.();
        else this.render({ preserveScroll: true });
        showToast(`已添加「${name}」${replaced.length ? `（替换 ${replaced.length} 件）` : ''}`, false, 2000);
      },
    });
    const catSel = this.subModal?.querySelector?.('[name="cat"]');
    const eqRow = this.subModal?.querySelector?.('#cg-add-item-eq-row');
    const slotRow = this.subModal?.querySelector?.('#cg-add-item-slot-row');
    const slotSel = this.subModal?.querySelector?.('[name="slot"]');
    catSel?.addEventListener('change', () => {
      const isEq = catSel.value === 'clothing' || catSel.value === 'equipment';
      if (eqRow) eqRow.style.display = isEq ? '' : 'none';
      if (slotRow) slotRow.style.display = isEq ? '' : 'none';
      if (isEq && slotSel) {
        const opts = catSel.value === 'equipment' ? EQUIPMENT_SLOT_OPTIONS : CLOTHING_SLOT_OPTIONS;
        slotSel.innerHTML = opts.map(o => `<option value="${o.id}">${esc(o.label)}</option>`).join('');
      }
      const nameInp = this.subModal?.querySelector?.('[name="name"]');
      const tagInp = this.subModal?.querySelector?.('[name="tag"]');
      if (nameInp && tagInp) {
        if (catSel.value === 'skills') {
          nameInp.placeholder = '如：霜辉屏障 / 圣辉剑术 / 外科急救';
          tagInp.placeholder = '主动技能 / 被动技能 / 功法法术 / 专业技艺 / 天赋';
        } else if (catSel.value === 'items') {
          nameInp.placeholder = '如：鎏金怀表 / 通行徽章 / 急救绷带';
          tagInp.placeholder = '随身 / 常用 / 珍贵 / 消耗品';
        } else if (catSel.value === 'props') {
          nameInp.placeholder = '如：银月星盘 / 暗号火漆印';
          tagInp.placeholder = '特殊道具 / 信物 / 法器 / 任务关键';
        } else {
          nameInp.placeholder = '如：蕾丝文胸 / 过膝袜 / 小皮鞋 / 长剑';
          tagInp.placeholder = '穿戴中 / 贴身内衣 / 贴身内裤 / 袜类 / 鞋履 / 武器';
        }
      }
    });
  }

  _openBondEditor(charObj, editIdx, onDone) {
    const isEdit = editIdx !== null && editIdx !== undefined;
    const emo = this.settings.emotion || DEFAULT_SETTINGS.emotion;
    const defAff = (emo.enabled && emo.forceDefaultZero !== false) ? 0 : 50;
    const b = isEdit
      ? charObj.bonds[editIdx]
      : {
          targetId: '', targetName: '', relation: '',
          category: defAff === 0 ? 'neutral' : 'friend',
          affinity: defAff, hostility: 0,
          hostilityLocked: false, icebreakProgress: 0,
          brokenAffinityLocks: [], affinityShieldTier: 0,
          collapsing: false, pathologicalLock: false, pathologicalBroken: false, pathologicalBreakerName: '',
          comment: '',
        };
    const others = this.data.characters.filter(c => c.id !== charObj.id);
    const brokenSet = new Set(normalizeBrokenLocks(b.brokenAffinityLocks));
    const initTarget = this.data.characters.find(x => (b.targetId && x.id === b.targetId) || (b.targetName && x.name === b.targetName)) || null;
    const initSameSex = emo.sameSexCapEnabled !== false && initTarget && areSameSexChars(charObj, initTarget);
    const ssVal = Math.max(50, Math.min(99, Math.round(Number(emo.sameSexCapValue ?? 80))));

    const bd = this._openSubModal({
      title: isEdit ? `编辑「${charObj.name} → ${b.targetName}」` : `为「${charObj.name}」添加羁绊`,
      bodyHtml: `
        <div class="cg-form-grid">
          <div class="cg-field">
            <label>目标角色 *</label>
            <input class="cg-input" name="targetName" list="cg-bond-targets" value="${esc(b.targetName)}" placeholder="选择或输入名字"/>
            <datalist id="cg-bond-targets">${others.map(o => `<option value="${esc(o.name)}"></option>`).join('')}</datalist>
          </div>
          <div class="cg-field">
            <label>性质</label>
            <select class="cg-select" name="category">
              <option value="love" ${b.category === 'love' ? 'selected' : ''}>爱慕 / 亲密</option>
              <option value="friend" ${b.category === 'friend' ? 'selected' : ''}>友好 / 队友</option>
              <option value="complex" ${b.category === 'complex' ? 'selected' : ''}>复杂 / 爱恨</option>
              <option value="enemy" ${b.category === 'enemy' ? 'selected' : ''}>敌对 / 恶感</option>
              <option value="neutral" ${b.category === 'neutral' ? 'selected' : ''}>中立 / 熟识</option>
            </select>
          </div>
          <div class="cg-field is-full"><label>现实关系 *</label><input class="cg-input" name="relation" value="${esc(b.relation)}" placeholder="如：青梅竹马、队友、仇敌"/></div>
          <div class="cg-field">
            <label><span>好感度</span><span class="cg-val-group"><span class="cg-val-chip" id="ed-aff-lbl">${b.affinity ?? 0}</span>${resetMiniBtnHtml('id="rst-ed-aff"', false, `还原原值（${b.affinity ?? 0}）`)}</span></label>
            <input class="cg-range" type="range" name="affinity" min="0" max="100" value="${b.affinity ?? 0}"/>
          </div>
          <div class="cg-field">
            <label><span>恶感度</span><span class="cg-val-group"><span class="cg-val-chip" id="ed-hos-lbl">${b.hostility ?? 0}</span>${resetMiniBtnHtml('id="rst-ed-hos"', false, `还原原值（${b.hostility ?? 0}）`)}</span></label>
            <input class="cg-range" type="range" name="hostility" min="0" max="100" value="${b.hostility ?? 0}"/>
          </div>
          <div class="cg-field is-full" id="ed-samesex-hint" style="${initSameSex ? '' : 'display:none;'}">
            <div class="cg-hint-line" style="margin:0;color:#9cdfff;">🤝 提示：双方为同性，情感规则开启硬校验时好感最高上限为 <strong>${ssVal}</strong>（可在「♡ 情感规则」调整或关闭）。</div>
          </div>
          <div class="cg-field is-full">
            <label>🔑 已突破的好感锁（点击手动解锁 / 上锁）</label>
            <div class="cg-ed-lock-pills" id="ed-lock-pills">
              ${AFFINITY_LOCK_STAGES.map(st => {
                const on = brokenSet.has(st);
                return `<label class="cg-ed-lock-pill${on ? ' is-broken' : ''}" data-ed-lock="${st}"><input type="checkbox" name="brokenLock" value="${st}" ${on ? 'checked' : ''}/><span>${on ? '🔓' : '🔑'} 锁 ${st}</span></label>`;
              }).join('')}
            </div>
          </div>
          <div class="cg-field is-full">
            <div class="cg-check-row" style="gap:8px 14px;">
              <label class="cg-check"><input type="checkbox" name="hostilityLocked" ${b.hostilityLocked ? 'checked' : ''}/><span>🔒 恶感封锁中</span></label>
              <label class="cg-check"><input type="checkbox" name="collapsing" ${b.collapsing ? 'checked' : ''}/><span>💔 崩塌加速中</span></label>
              <label class="cg-check"><input type="checkbox" name="pathologicalLock" ${b.pathologicalLock ? 'checked' : ''}/><span>🩸 双90病态98死锁</span></label>
            </div>
          </div>
          <div class="cg-field is-full"><label><span>心理评价 / 吐槽（第一人称）</span><span class="cg-val-group">${resetMiniBtnHtml('id="rst-ed-comment"', false, '还原原评价')}</span></label><textarea class="cg-textarea" name="comment" rows="3">${esc(b.comment || '')}</textarea></div>
        </div>
      `,
      onSave: (modal) => {
        const val = (n) => modal.querySelector(`[name="${n}"]`)?.value.trim() || '';
        const chk = (n) => !!modal.querySelector(`[name="${n}"]`)?.checked;
        const targetName = val('targetName');
        if (!targetName) { showToast('请填写目标角色名', true); return false; }
        const matched = this.data.characters.find(x => x.name === targetName) || null;
        let aff = Math.max(0, Math.min(100, Number(val('affinity')) || 0));
        let hos = Math.max(0, Math.min(100, Number(val('hostility')) || 0));
        const brokenAffinityLocks = normalizeBrokenLocks(
          Array.from(modal.querySelectorAll('input[name="brokenLock"]:checked')).map(x => Number(x.value))
        );
        // 按当前手动保存的好感与已破好感锁重新计算护盾等级（修复调低好感/取消锁后旧 90 护盾不降级）
        const shieldTier = computeFreshShieldTier(aff, brokenAffinityLocks, emo);

        const nb = {
          targetId: matched ? matched.id : '',
          targetName,
          category: val('category') || 'neutral',
          relation: val('relation') || '相识',
          affinity: aff,
          hostility: hos,
          hostilityLocked: hos > 0 ? chk('hostilityLocked') : false,
          icebreakProgress: hos > 0 ? Math.max(0, Math.round(Number(b.icebreakProgress) || 0)) : 0,
          brokenAffinityLocks: aff === 0 ? [] : brokenAffinityLocks,
          affinityShieldTier: shieldTier,
          hostilityCappedByAffinity: !!b.hostilityCappedByAffinity && aff > 0,
          collapsing: aff > 0 ? chk('collapsing') : false,
          pathologicalLock: (aff > 0 && hos > 0) ? chk('pathologicalLock') : false,
          pathologicalBroken: aff > 0 ? (chk('pathologicalLock') ? false : !!b.pathologicalBroken) : false,
          pathologicalBreakerName: aff > 0 && !chk('pathologicalLock') ? String(b.pathologicalBreakerName || '') : '',
          comment: val('comment'),
        };
        if (nb.pathologicalLock) {
          nb.affinity = Math.min(nb.affinity, 98);
          nb.hostility = Math.min(nb.hostility, 98);
        }
        const liveChar = this.data.characters.find(x => x.id === charObj.id);
        if (!liveChar) { showToast(`角色「${charObj.name}」已被移除，未能保存关系`, true); return; }
        liveChar.bonds = Array.isArray(liveChar.bonds) ? liveChar.bonds : [];
        if (isEdit) {
          let idx = liveChar.bonds.findIndex(x => (b.targetId && x.targetId === b.targetId) || (b.targetName && x.targetName === b.targetName));
          if (idx === -1 && editIdx >= 0 && editIdx < liveChar.bonds.length) idx = editIdx;
          const prevB = idx >= 0 ? liveChar.bonds[idx] : b;
          nb.milestones = evolveBondMilestones(prevB, nb);
          if (idx >= 0) liveChar.bonds[idx] = nb;
          else liveChar.bonds.push(nb);
        } else {
          nb.milestones = evolveBondMilestones(null, nb);
          liveChar.bonds.push(nb);
        }
        if (emo.enabled && emo.enforceMathGuard) {
          reconcileAllBondsEmotionState(this.data, emo);
        }
        liveChar.updatedAt = Date.now();
        saveChatData(this.data);
        syncGrimoireToHostVars(this.data, this.settings)
          .then(() => overrideHostBondVariables(this.data, this.settings))
          .then((ov) => { if (ov?.count) saveChatData(this.data, { bumpRevision: false }); })
          .catch(() => {});
        syncMVUPromptInjection(this.settings, this.data);
        if (liveChar === charObj) onDone?.();
        else this.render({ preserveScroll: true });
        showToast('已保存关系');
      },
    });
    const origAff = Number(b.affinity ?? 0);
    const origHos = Number(b.hostility ?? 0);
    const origComment = String(b.comment || '');
    const edAffInp = bd.querySelector('[name="affinity"]');
    const edHosInp = bd.querySelector('[name="hostility"]');
    const edCmtInp = bd.querySelector('[name="comment"]');
    edAffInp.addEventListener('input', (e) => {
      bd.querySelector('#ed-aff-lbl').textContent = e.target.value;
      setResetDirty(bd, '#rst-ed-aff', Number(e.target.value) !== origAff);
      updateRangeFill(e.target);
    });
    edHosInp.addEventListener('input', (e) => {
      bd.querySelector('#ed-hos-lbl').textContent = e.target.value;
      setResetDirty(bd, '#rst-ed-hos', Number(e.target.value) !== origHos);
      updateRangeFill(e.target);
    });
    edCmtInp?.addEventListener('input', (e) => {
      setResetDirty(bd, '#rst-ed-comment', e.target.value !== origComment);
    });
    bd.querySelector('#rst-ed-aff')?.addEventListener('click', () => {
      edAffInp.value = String(origAff);
      bd.querySelector('#ed-aff-lbl').textContent = String(origAff);
      setResetDirty(bd, '#rst-ed-aff', false);
      updateRangeFill(edAffInp);
    });
    bd.querySelector('#rst-ed-hos')?.addEventListener('click', () => {
      edHosInp.value = String(origHos);
      bd.querySelector('#ed-hos-lbl').textContent = String(origHos);
      setResetDirty(bd, '#rst-ed-hos', false);
      updateRangeFill(edHosInp);
    });
    bd.querySelector('#rst-ed-comment')?.addEventListener('click', () => {
      if (edCmtInp) edCmtInp.value = origComment;
      setResetDirty(bd, '#rst-ed-comment', false);
    });
    bd.querySelector('[name="targetName"]').addEventListener('input', (e) => {
      const m = this.data.characters.find(x => x.name === e.target.value.trim()) || null;
      const hint = bd.querySelector('#ed-samesex-hint');
      if (hint) hint.style.display = (emo.sameSexCapEnabled !== false && m && areSameSexChars(charObj, m)) ? '' : 'none';
    });
    bd.querySelectorAll('#ed-lock-pills input[type="checkbox"]').forEach(inp => {
      inp.addEventListener('change', () => {
        const pill = inp.closest('.cg-ed-lock-pill');
        if (!pill) return;
        pill.classList.toggle('is-broken', inp.checked);
        const sp = pill.querySelector('span');
        if (sp) sp.textContent = `${inp.checked ? '🔓' : '🔑'} 锁 ${inp.value}`;
      });
    });
  }

  _pickImageFile(onLoad) {
    const doc = getHostDoc();
    const inp = doc.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = () => {
      const file = inp.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxDim = 360;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            const r = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * r); h = Math.round(h * r);
          }
          const c = doc.createElement('canvas');
          c.width = w; c.height = h;
          c.getContext('2d').drawImage(img, 0, 0, w, h);
          const webpUrl = c.toDataURL('image/webp', 0.85);
          onLoad(webpUrl.startsWith('data:image/webp') ? webpUrl : c.toDataURL('image/jpeg', 0.86));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    };
    inp.click();
  }
}

// ---------- 自动挂载入口（兼容 SillyTavern、TauriTavern 与酒馆助手 iframe） ----------
function waitForTauriTavernReady(timeoutMs = 4000) {
  if (typeof window === 'undefined' || window.__CG_PREVIEW_MODE__) return Promise.resolve();
  const hw = getHostWin();
  const tt = hw.__TAURITAVERN__ || window.__TAURITAVERN__;
  if (!tt) return Promise.resolve();
  if (tt.ready && typeof tt.ready.then === 'function') {
    return Promise.race([tt.ready.catch(() => {}), new Promise(r => setTimeout(r, timeoutMs))]);
  }
  if (tt.ready === false) {
    return new Promise(resolve => {
      const start = Date.now();
      const iv = setInterval(() => {
        if ((hw.__TAURITAVERN__?.ready || window.__TAURITAVERN__?.ready) || Date.now() - start >= timeoutMs) {
          clearInterval(iv); resolve();
        }
      }, 100);
    });
  }
  return Promise.resolve();
}

function mountAppOnce() {
  const hw = getHostWin();
  if (hw.__chronicleGrimoireApp?.destroy) {
    try { hw.__chronicleGrimoireApp.destroy(); } catch (_) {}
  }
  const app = new ChronicleGrimoireApp();
  hw.__chronicleGrimoireApp = app;
  window.__chronicleGrimoireApp = app;
  app.init();

  try {
    if (typeof eventOn === 'function' && typeof getButtonEvent === 'function') {
      eventOn(getButtonEvent('星辉典籍'), () => app.open());
    }
  } catch (_) {}

  window.addEventListener('pagehide', () => {
    try {
      if (hw.__chronicleGrimoireApp === app) { app.destroy(); delete hw.__chronicleGrimoireApp; }
    } catch (_) {}
  }, { once: true });
}

function bootstrap() {
  waitForTauriTavernReady(1800).finally(mountAppOnce);
}

if (typeof window !== 'undefined') {
  if (window.jQuery) window.jQuery(() => bootstrap());
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
}

export { ChronicleGrimoireApp, EXT_KEY, DEFAULT_SETTINGS };
