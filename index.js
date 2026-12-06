// index.js — 星辉典籍 · MVU 通用记录册 v1.2.7（精简重构版 · 废弃 v2.0.0）

import {
  DEFAULT_MVU_RULE_PROMPT,
  DEFAULT_SUB_API_SYSTEM_PROMPT,
  DEFAULT_WORD_LIMITS,
  DIARY_MOOD_PRESETS,
  WORD_LIMIT_PRESETS,
} from './prompts.js';
import { mountFloatingBook } from './book-widget.js';
import { BondStarMap } from './star-map.js';
import {
  DEFAULT_SETTINGS,
  EXT_KEY,
  KNOWN_MODELS,
  createEmptyCharacter,
  CLOTHING_SLOT_OPTIONS,
  EQUIPMENT_SLOT_OPTIONS,
  buildLocalOutfitComment,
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
  isPreviewMode,
  isSubApiReady,
  loadChatData,
  loadSavedModels,
  loadSettings,
  normalizeGender,
  runSubApiExtraction,
  saveChatData,
  saveSettings,
  syncMVUPromptInjection,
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
  { id: 'inventory', label: '物品记录', icon: '❖' },
  { id: 'starmap',   label: '羁绊星图', icon: '✦' },
  { id: 'diary',     label: '人物日记', icon: '✒' },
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

function showToast(msg, isError = false, duration = 2600) {
  const doc = getHostDoc();
  let host = doc.getElementById('cg-toast-host');
  if (!host) {
    host = doc.createElement('div');
    host.id = 'cg-toast-host';
    host.className = 'cg-toast-host';
    doc.body.appendChild(host);
  }
  const el = doc.createElement('div');
  el.className = `cg-toast${isError ? ' is-error' : ''}`;
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'opacity 0.24s, transform 0.24s';
    setTimeout(() => el.remove(), 250);
  }, duration);
}

function hostConfirm(msg) {
  const hw = getHostWin();
  try { if (hw && typeof hw.confirm === 'function') return hw.confirm(msg); } catch (_) {}
  try { return window.confirm(msg); } catch (_) { return true; }
}

class ChronicleGrimoireApp {
  constructor() {
    this.settings = loadSettings();
    this.data = loadChatData();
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
    this._stHydrated = !!getSTContext();
    this._keyHandler = null;
    this._docClickHandler = null;
  }

  init() {
    const doc = getHostDoc();
    doc.getElementById('cg-floating-book')?.remove();
    doc.getElementById('cg-overlay')?.remove();

    this._mountFloatingBook();
    this._mountOverlay();
    this._applyThemeAndTypography();
    this._mountSTExtensionDrawer();
    this._bindSTEvents();
    this._bindGlobalKeys();
    syncMVUPromptInjection(this.settings);

    if (!window.__CG_PREVIEW_MODE__) {
      this._scheduleSTHostWatch();
    }
  }

  destroy() {
    this._destroyed = true;
    clearTimeout(this._autoTimer);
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
    clearInterval(this._hostWatchTimer);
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
    syncMVUPromptInjection(this.settings);
    if (this.isOpen) this.render();
  }

  _mountFloatingBook() {
    const doc = getHostDoc();
    const win = getHostWin();
    this.floatingBook = mountFloatingBook({
      container: doc.body,
      settings: this.settings,
      onOpen: () => this.open(),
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
          showToast('已贴边收纳（点书签打开，向内拖出恢复）', false, 2200);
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
          <main class="cg-content" id="cg-content"></main>
        </div>
      </div>
    `;
    doc.body.appendChild(ov);
    this.overlay = ov;

    ov.addEventListener('click', (e) => { if (e.target === ov) this.close(); });
    ov.querySelector('#cg-btn-close').addEventListener('click', () => this.close());
    ov.querySelector('#cg-btn-stow').addEventListener('click', () => this.toggleStowFromHeader());
    ov.querySelector('#cg-btn-sync').addEventListener('click', () => this.triggerSync('manual'));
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
        <b>星辉典籍 · MVU通用记录册 v1.2.7</b>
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
    if (this.settings.bookStowed || this.settings.bookHidden) {
      this.setBookDisplayMode('float');
      if (this.activeTab === 'settings') this.render({ preserveScroll: true });
    } else {
      this.setBookDisplayMode('stowed', { closeIfStow: true });
    }
  }

  _bindSTEvents() {
    if (this._stEventsBound) return;
    const ctx = getSTContext();
    if (!ctx?.eventSource || !ctx?.event_types) return;
    this._stEventsBound = true;
    const ev = ctx.eventSource;
    const et = ctx.event_types;

    const reloadForChat = () => {
      this.data = loadChatData();
      this.archiveIndex = 0;
      this.inventoryIndex = 0;
      this.expandedCompactIds.clear();
      this.starSelectedId = this.data.characters[0]?.id || null;
      this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
      if (this.isOpen) this.render();
    };

    const scheduleAutoSync = () => {
      if (!this.settings.autoRecord) return;
      clearTimeout(this._autoTimer);
      this._autoTimer = setTimeout(() => this.triggerSync('auto'), 950);
    };

    const reg = (evtName, fn) => {
      if (!evtName) return;
      const wrapped = (...args) => { if (!this._destroyed) return fn(...args); };
      ev.on(evtName, wrapped);
      this._boundStHandlers.push([evtName, wrapped]);
    };
    reg(et.APP_READY, () => { this._mountSTExtensionDrawer(); reloadForChat(); });
    reg(et.CHAT_CHANGED, reloadForChat);
    reg(et.CHARACTER_MESSAGE_RENDERED, scheduleAutoSync);
    reg(et.MESSAGE_SWIPED, scheduleAutoSync);
    reg(et.MESSAGE_EDITED, () => {
      if (this.settings.recordMode === 'mvu' || this.settings.recordMode === 'hybrid') this.triggerSync('mvu_silent');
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
    ensureUserFirstAndNormalized(this.data);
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
  }

  close({ skipBookAnim = false } = {}) {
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

    const playBookAnim = !skipBookAnim && this.settings.bookOpenAnim !== false && !this.settings.bookStowed && !this.settings.bookHidden;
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

  setTab(tabId) {
    if (this.activeTab === tabId) return;
    this._destroyStarMap();
    this.activeTab = tabId;
    if (tabId === 'archive' || tabId === 'inventory') {
      this.deckIdleFloat[tabId] = true;
    }
    this.render();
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
      const mLbl = this.settings.recordMode === 'mvu' ? 'MVU' : this.settings.recordMode === 'sub_api' ? '副API' : '混合';
      const dLbl = this.settings.archiveDetail === 'compact' ? '精简' : '详细';
      meta.textContent = `${mLbl} · ${dLbl} · ${this.data.characters.length} 位角色`;
    }
    const syncBtn = this.overlay?.querySelector('#cg-btn-sync');
    const syncLbl = this.overlay?.querySelector('#cg-sync-label');
    if (syncBtn && syncLbl) {
      syncBtn.disabled = this.isSyncing;
      syncLbl.textContent = this.isSyncing ? '检索中…' : '同步记录';
    }
    const stowBtn = this.overlay?.querySelector('#cg-btn-stow');
    const stowIcon = this.overlay?.querySelector('#cg-stow-icon');
    const stowLbl = this.overlay?.querySelector('#cg-stow-label');
    if (stowBtn && stowIcon && stowLbl) {
      const tucked = !!(this.settings.bookStowed || this.settings.bookHidden);
      stowIcon.textContent = tucked ? '⇤' : '⇥';
      stowLbl.textContent = tucked ? '放出' : '收纳';
      stowBtn.title = tucked ? '取消收纳，恢复完整悬浮书显示' : '将悬浮书贴边收纳并关闭窗口';
    }
  }

  async triggerSync(reason = 'manual') {
    if (this.isSyncing) return;
    const mode = this.settings.recordMode;
    let mvuHit = false;

    if (mode === 'mvu' || mode === 'hybrid' || reason === 'mvu_silent') {
      try {
        const res = await extractMVUUpdateFromST(this.settings, this.data);
        if (res.found) {
          mvuHit = true;
          this.data = res.data;
          saveChatData(this.data);
          if (this.isOpen) this.render({ preserveScroll: true });
          else this.floatingBook?.setStatus('updated');
          if (reason === 'manual') {
            const note = res.discardedHeroName ? `（已舍弃冲突主角「${res.discardedHeroName}」）` : '';
            showToast(`MVU 同步完成：新增 ${res.added} / 更新 ${res.updated}${note}`);
          }
          if (mode === 'mvu' || reason === 'mvu_silent') return;
        } else if (mode === 'mvu') {
          if (reason === 'manual') showToast('未检测到新的 MVU 角色变量');
          return;
        }
      } catch (err) {
        console.warn('[ChronicleGrimoire] MVU 同步异常:', err);
      }
    }

    if (reason === 'mvu_silent') return;

    const subReady = isSubApiReady(this.settings);
    if (reason === 'auto' && !subReady) return;

    if (mode === 'sub_api' || (mode === 'hybrid' && (subReady || (reason === 'manual' && !mvuHit)))) {
      if (isPreviewMode() && !subReady) {
        if (reason === 'manual') showToast('当前为独立预览模式；安装到酒馆或配置副 API 后可实时同步');
        return;
      }
      if (!subReady) {
        if (reason === 'manual' && !mvuHit) showToast('未检测到 MVU 变量，请在设置中心展开「副 API 配置」填写接口', true, 3200);
        return;
      }

      this.isSyncing = true;
      this.floatingBook?.setStatus('syncing');
      this._updateHeaderMeta();
      try {
        const { data, stats } = await runSubApiExtraction(this.settings, this.data);
        this.data = data;
        saveChatData(this.data);
        if (this.isOpen) this.render({ preserveScroll: true });
        else this.floatingBook?.setStatus('updated');
        showToast(`同步完成：新增 ${stats.added} / 更新 ${stats.updated}（正文 ${stats.messages} · 思维链 ${stats.cotCount} · 世界书 ${stats.worldInfo}）`);
      } catch (err) {
        console.error('[ChronicleGrimoire] 同步失败:', err);
        this.floatingBook?.setStatus('error');
        if (reason === 'manual') showToast(err.message || '副 API 检索失败', true, 3800);
      } finally {
        this.isSyncing = false;
        this._updateHeaderMeta();
      }
    }
  }

  render(opts = {}) {
    if (!this.overlay) return;
    const scroller = opts.preserveScroll
      ? this.overlay.querySelector('.cg-card-scroll, .cg-scroll-pane, .cg-starmap-pane')
      : null;
    const prevTop = scroller ? scroller.scrollTop : 0;

    ensureUserFirstAndNormalized(this.data);
    this._renderTabs();
    this._updateHeaderMeta();

    const content = this.overlay.querySelector('#cg-content');
    this._destroyStarMap();

    switch (this.activeTab) {
      case 'archive':   this._renderArchiveTab(content); break;
      case 'inventory': this._renderInventoryTab(content); break;
      case 'starmap':   this._renderStarMapTab(content); break;
      case 'diary':     this._renderDiaryTab(content); break;
      case 'settings':  this._renderSettingsTab(content); break;
      default:          this._renderArchiveTab(content);
    }

    syncAllRangeFills(content);

    if (opts.preserveScroll && prevTop > 0) {
      const nextScroller = this.overlay.querySelector('.cg-card-scroll, .cg-scroll-pane, .cg-starmap-pane');
      if (nextScroller) {
        nextScroller.scrollTop = prevTop;
        getHostWin().requestAnimationFrame?.(() => { if (nextScroller) nextScroller.scrollTop = prevTop; });
      }
    }
  }

  _renderTabs() {
    const bar = this.overlay.querySelector('#cg-tabs-bar');
    bar.innerHTML = TABS.map(t => `
      <button class="cg-tab-btn${t.id === this.activeTab ? ' is-active' : ''}" data-tab="${t.id}">
        <span>${t.icon}</span><span>${t.label}</span>
      </button>
    `).join('');
    bar.querySelectorAll('.cg-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setTab(btn.dataset.tab));
    });
  }

  // =========================================================================
  // TAB 1: 角色档案（高色差堆叠纸卡 · 未点浮动/点击停止 · 抽出屏幕切页 · 精简/详细）
  // =========================================================================
  _renderArchiveTab(container) {
    const chars = this.data.characters;
    if (this.archiveIndex >= chars.length) this.archiveIndex = 0;
    const isIdle = this.deckIdleFloat.archive;

    container.innerHTML = `
      <div class="cg-char-strip" id="cg-archive-strip">
        ${chars.map((c, i) => this._renderCharPill(c, i === this.archiveIndex, i)).join('')}
        <div class="cg-strip-right">
          <button class="cg-btn cg-btn-sm" id="cg-add-char">＋ 新建角色</button>
        </div>
      </div>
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
          <span>首张固定为主角 {{user}} · 左右滑动抽出切页</span>
        </div>
      </div>
    `;

    const stage = container.querySelector('#cg-deck-stage');
    this._fillArchiveCard(stage.querySelector('#cg-active-card'), chars[this.archiveIndex], this.archiveIndex);

    // 点击卡片任意位置立刻停止上下浮动
    stage.addEventListener('pointerdown', () => this._stopDeckFloat('archive'));

    container.querySelectorAll('#cg-archive-strip .cg-char-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        if (idx !== this.archiveIndex) {
          this.jumpDeck('archive', idx, idx > this.archiveIndex ? 1 : -1);
        }
      });
    });

    container.querySelector('#cg-add-char')?.addEventListener('click', () => this._openCharacterEditor(null));
    container.querySelector('#cg-deck-prev')?.addEventListener('click', () => this.stepDeck('archive', -1));
    container.querySelector('#cg-deck-next')?.addEventListener('click', () => this.stepDeck('archive', 1));
    this._bindDeckSwipe(stage, 'archive');
  }

  _fillArchiveCard(cardEl, c, index) {
    const total = this.data.characters.length;
    const g = normalizeGender(c.gender);
    const isCompactSetting = this.settings.archiveDetail === 'compact';
    const isTempExpanded = this.expandedCompactIds.has(c.id);
    const isCompact = isCompactSetting && !isTempExpanded;
    const monogram = (c.name || '?').trim().slice(0, 1);
    const valOrEmpty = (v) => v && String(v).trim() ? esc(v) : '<span class="cg-empty-text">暂无记录</span>';
    const subtitle = c.title ? esc(c.title) : (c.isUser ? '主角 · {{user}}' : '登场角色');

    cardEl.classList.add('is-flippable');
    cardEl.classList.toggle('is-flipped', !!this.archiveFlipped);

    // ---------- 1. 正面：心理状态 / 力量体系或财富 / 面容、身世与关系 / 命运的邂逅 ----------
    const bondsChips = c.bonds?.length ? `
      <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:${c.relationsSummary ? '7px' : '2px'};">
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
                ${c.avatar ? `<img src="${esc(c.avatar)}" alt="${esc(c.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='block'"/>` : ''}
                <span class="cg-avatar-monogram" style="${c.avatar ? 'display:none' : ''}">${esc(monogram)}</span>
                ${c.isUser ? '<span class="cg-user-ribbon">USER</span>' : ''}
                <div class="cg-avatar-overlay">点击更换<br/>角色头像</div>
              </div>

              <div class="cg-hero-info">
                <div class="cg-hero-top">
                  <div>
                    <h2 class="cg-char-name">${esc(c.name)}</h2>
                    <div class="cg-char-title">${subtitle}</div>
                  </div>
                  <div class="cg-card-toolbar">
                    <span class="cg-card-index-badge">NO.${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
                    <button class="cg-card-btn" data-action="edit-char">✎ 编辑</button>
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
      this._pickImageFile((dataUrl) => {
        c.avatar = dataUrl;
        saveChatData(this.data);
        this.render({ preserveScroll: true });
        showToast(`已更新「${c.name}」的头像`);
      });
    });

    cardEl.querySelector('[data-action="edit-char"]')?.addEventListener('click', () => this._openCharacterEditor(c, 'front'));
    cardEl.querySelectorAll('[data-action="edit-char-priv"]').forEach(b => {
      b.addEventListener('click', () => this._openCharacterEditor(c, 'private'));
    });

    cardEl.querySelector('[data-action="del-char"]')?.addEventListener('click', () => {
      if (!hostConfirm(`确定删除角色「${c.name}」吗？`)) return;
      if (!this.data.ignoredNames || typeof this.data.ignoredNames !== 'object') this.data.ignoredNames = {};
      if (c.name) this.data.ignoredNames[c.name] = 'deleted';
      this.data.characters = this.data.characters.filter(x => x.id !== c.id);
      if (this.archiveIndex >= this.data.characters.length) this.archiveIndex = Math.max(0, this.data.characters.length - 1);
      this.archiveFlipped = false;
      saveChatData(this.data);
      this.render();
      showToast(`已删除「${c.name}」`);
    });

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
  _getInventoryChars() {
    return this.settings.inventoryScope === 'user_only'
      ? this.data.characters.slice(0, 1)
      : this.data.characters;
  }

  _renderInventoryTab(container) {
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

  _fillInventoryCard(cardEl, c, index) {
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
              ${missing.map(m => `<button type="button" class="cg-card-btn" data-quick-cloth-tag="${esc(m.tag)}" style="color:#a63268;border-color:rgba(186,64,120,0.4);">＋ 补录${esc(m.label.replace('贴身', ''))}</button>`).join('')}
            </div>
          </div>
        `;
      }
    }

    const activeCatLabel = INV_CATEGORIES.find(x => x.id === activeCat)?.label || '当前分类';

    cardEl.innerHTML = `
      <div class="cg-card-scroll">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:11px;">
            <div class="cg-bond-who-avatar" style="width:44px;height:44px;border-color:var(--cg-card-border);">
              ${c.avatar ? `<img src="${esc(c.avatar)}" alt="${esc(c.name)}"/>` : esc(monogram)}
            </div>
            <div>
              <div style="font-size:1.15em;font-weight:700;color:var(--cg-card-title);">
                ${esc(c.name)} 的随身名录 ${c.isUser ? '<span class="cg-card-badge" style="margin-left:4px;">USER</span>' : ''}
              </div>
              <div style="font-size:0.77em;color:var(--cg-card-muted);">
                服饰 ${wornCloth.length}/${clothAll.length} · 装备 ${wornEquip.length}/${equipAll.length} · 物品 ${inv.items?.length || 0} · 道具 ${inv.props?.length || 0} · 技能 ${inv.skills?.length || 0}
              </div>
            </div>
          </div>
          <button class="cg-card-btn cg-card-btn-primary" data-action="add-item">＋ 添加条目</button>
        </div>

        ${isEquipCat ? `
          <div class="cg-info-block" style="margin-bottom:4px;">
            <div class="cg-outfit-head-row">
              <div class="cg-info-block-head" style="margin:0;">当前着装概览</div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <span style="font-size:0.73em;color:var(--cg-card-faint);">已穿戴 ${wornCloth.length} 件服饰 · ${wornEquip.length} 件装备</span>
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
                  else if (slot === 'socks') slotCls = ' cg-card-badge-sock';
                  else if (slot === 'shoes') slotCls = ' cg-card-badge-shoe';
                } else if (it._cat === 'equipment') {
                  slotCls = slot === 'weapon_2h' ? ' cg-card-badge-2h' : ' cg-card-badge-equip';
                }
                let tagCls = '';
                if (it._cat === 'clothing') {
                  if (/(贴身|内衣|内裤|文胸|胸罩|抹胸|肚兜|胖次|亵裤|真空)/i.test(sig)) tagCls = ' cg-card-badge-inner';
                  else if (/(袜|丝袜|过膝|裸足)/i.test(sig)) tagCls = ' cg-card-badge-sock';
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
                    <span class="cg-item-name">${esc(it.name)}</span>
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

    cardEl.querySelectorAll('.cg-cat-pill').forEach(p => {
      p.addEventListener('click', () => { this.inventoryFilter = p.dataset.cat; this._fillInventoryCard(cardEl, c, index); });
    });

    cardEl.querySelectorAll('[data-toggle-cat]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('.cg-item-del')) return;
        const cat = el.dataset.toggleCat;
        const idx = Number(el.dataset.toggleIdx);
        const res = toggleItemEquippedWithSlots(c, cat, idx);
        if (!res.ok) return;
        this._syncOutfitFromInventory(c, { refreshComment: true });
        saveChatData(this.data);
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
          const note = res.replaced.length ? `（自动卸下冲突：${res.replaced.join('、')}）` : '';
          showToast(`已${verb}「${res.item.name}」${dualHint}${note}`, false, res.replaced.length ? 2600 : 1600);
        } else {
          showToast(`已卸下「${res.item.name}」`, false, 1500);
        }
      });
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
          c.outfit = modal.querySelector('[name="oo"]')?.value.trim() || composeOutfitProse(c);
          c.outfitComment = modal.querySelector('[name="oc"]')?.value.trim() || '';
          saveChatData(this.data);
          this._fillInventoryCard(cardEl, c, index);
          showToast('已更新着装概览与评价');
        },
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
    const list = type === 'archive' ? this.data.characters : this._getInventoryChars();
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

    const list = type === 'archive' ? this.data.characters : this._getInventoryChars();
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
        if (idx === nextIndex) {
          stripEl.scrollTo({ left: Math.max(0, p.offsetLeft - stripEl.clientWidth / 2 + p.offsetWidth / 2), behavior: 'smooth' });
        }
      });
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
    return `
      <button class="cg-char-pill${isActive ? ' is-active' : ''}" data-idx="${idx}">
        <span class="cg-pill-avatar">${c.avatar ? `<img src="${esc(c.avatar)}" alt=""/>` : esc(monogram)}</span>
        <span>${c.isUser ? `✦ ${esc(c.name)}` : esc(c.name)}</span>
      </button>
    `;
  }

  // =========================================================================
  // TAB 3: 羁绊星图
  // =========================================================================
  _renderStarMapTab(container) {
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
    this.starMap.setData(this.data.characters, this.starSelectedId);
    this._renderBondDetail(container.querySelector('#cg-bond-detail'));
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
          <div class="cg-bond-who-avatar">${active.avatar ? `<img src="${esc(active.avatar)}" alt="${esc(active.name)}"/>` : esc(monogram)}</div>
          <div>
            <div style="font-weight:700;color:var(--cg-gold);font-size:1.02em;">
              ${isOverview ? `全星海 · 预览「${esc(active.name)}」` : `${esc(active.name)} 的羁绊星轨`}
            </div>
            <div style="font-size:0.77em;color:var(--cg-text-muted);">已记录 ${active.bonds?.length || 0} 条关系</div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <select class="cg-select" id="cg-star-char-select" style="width:auto;padding:4px 9px;font-size:0.82em;">
            ${chars.map(c => `<option value="${esc(c.id)}" ${c.id === active.id ? 'selected' : ''}>${c.isUser ? '✦ ' : ''}${esc(c.name)}</option>`).join('')}
          </select>
          <button class="cg-btn cg-btn-sm" id="cg-reset-star-layout" style="${this.starMap?.hasCustomLayout() ? '' : 'display:none;'}" title="恢复星辰默认排布与视角">↺ 复位星位</button>
          <button class="cg-btn cg-btn-primary" id="cg-add-bond">＋ 添加关系</button>
        </div>
      </div>
      ${active.bonds?.length ? `
        <div class="cg-bond-list">
          ${active.bonds.map((b, idx) => `
            <div class="cg-bond-card">
              <div class="cg-bond-card-top">
                <button class="cg-bond-target-btn" data-fly-id="${esc(b.targetId || '')}" data-fly-name="${esc(b.targetName)}">
                  <span>✦</span><span>${esc(b.targetName)}</span>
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
              <div class="cg-bond-comment">${b.comment ? `「${esc(b.comment)}」` : '<span class="cg-empty-text">暂无心理评价</span>'}</div>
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
    panelEl.querySelector('#cg-reset-star-layout')?.addEventListener('click', () => {
      this.starMap?.resetLayout();
      showToast('已复位星图排布与视角');
    });
    panelEl.querySelector('#cg-add-bond')?.addEventListener('click', () => {
      this._openBondEditor(active, null, () => { this.starMap?.setData(this.data.characters, active.id); this._renderBondDetail(panelEl); });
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
        this._openBondEditor(active, Number(btn.dataset.editBond), () => { this.starMap?.setData(this.data.characters, active.id); this._renderBondDetail(panelEl); });
      });
    });
    panelEl.querySelectorAll('[data-del-bond]').forEach(btn => {
      btn.addEventListener('click', () => {
        active.bonds.splice(Number(btn.dataset.delBond), 1);
        saveChatData(this.data);
        this.starMap?.setData(this.data.characters, active.id);
        this._renderBondDetail(panelEl);
      });
    });
  }

  // =========================================================================
  // TAB 4: 人物日记
  // =========================================================================
  _renderDiaryTab(container) {
    const chars = this.data.characters;
    let active = chars.find(c => c.id === this.diaryCharId) || chars[1] || chars[0];
    this.diaryCharId = active?.id || 'user';

    const engineHint = isSubApiReady(this.settings)
      ? `副API · ${this.settings.subApi.model}`
      : isPreviewMode() ? '预览演示' : '主API';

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
              <label>日记方向 / 指定事件（选填）</label>
              <textarea class="cg-textarea" id="cg-diary-dir" rows="2" placeholder="留空则结合最近剧情自由发挥...">${esc(this.diaryDirection)}</textarea>
            </div>
            <div class="cg-field">
              <label>日期 / 天气落款（选填）</label>
              <input class="cg-input" id="cg-diary-date" value="${esc(this.diaryDateLabel)}" placeholder="留空自动推断"/>
            </div>
            <div class="cg-field">
              <label><span>目标字数</span><span class="cg-val-chip" id="cg-diary-wc-val">约 ${this.diaryWordCount} 字</span></label>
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

        <div class="cg-section-title">📖 已封存的日记（${diaries.length} 篇）</div>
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
                  <div style="display:flex;gap:5px;flex-shrink:0;">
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
                                <span class="cg-dcm-avatar">${av ? `<img src="${esc(av)}" alt="${esc(cm.authorName)}"/>` : esc(mono)}</span>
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

    container.querySelectorAll('#cg-diary-strip .cg-char-pill').forEach(btn => {
      btn.addEventListener('click', () => { this.diaryCharId = chars[Number(btn.dataset.idx)].id; this._renderDiaryTab(container); });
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
    };
    container.querySelector('#cg-diary-dir')?.addEventListener('input', (e) => { this.diaryDirection = e.target.value; });
    container.querySelector('#cg-diary-date')?.addEventListener('input', (e) => { this.diaryDateLabel = e.target.value; });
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
        try { await getHostWin().navigator.clipboard.writeText(`《${t.title}》\n${t.dateLabel}\n\n${t.content}`); showToast('已复制日记'); }
        catch (_) { showToast('复制失败', true); }
      });
    });
    container.querySelectorAll('[data-del-diary]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!hostConfirm('确定删除这篇日记吗？')) return;
        active.diaries = active.diaries.filter(x => x.id !== btn.dataset.delDiary);
        saveChatData(this.data);
        this._renderDiaryTab(container);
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
            const matched = relList.find(r => r.name === authorName);
            diary.comments.push({
              id: `dcm_${Date.now().toString(36)}`,
              authorId: matched?.id || '',
              authorName,
              relation: matched?.relation || '相识',
              category: matched?.category || 'neutral',
              content: text,
              timeLabel: modal.querySelector('[name="cm_time"]')?.value.trim() || '页边批注',
            });
            diary.comments = diary.comments.slice(0, 5);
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
  _renderSettingsTab(container) {
    const s = this.settings;
    const wl = { ...DEFAULT_WORD_LIMITS, ...(s.wordLimits || {}) };
    const themes = [
      { id: 'sapphire',  name: '星辉典籍', dot: 'linear-gradient(135deg,#122347 50%,#faf6ec 50%)' },
      { id: 'parchment', name: '羊皮古卷', dot: 'linear-gradient(135deg,#4b3624 50%,#fdfbf6 50%)' },
      { id: 'crimson',   name: '绯夜秘录', dot: 'linear-gradient(135deg,#2c0c17 50%,#fcf6f7 50%)' },
      { id: 'moonlight', name: '月影琉璃', dot: 'linear-gradient(135deg,#1d193a 50%,#f7f7fc 50%)' },
    ];
    const allModels = Array.from(new Set([...(this.savedModels || []), ...KNOWN_MODELS])).filter(Boolean);
    const subSummary = isSubApiReady(s) ? s.subApi.model : '未配置';
    const fwLabel = FONT_WEIGHT_OPTIONS.find(x => x.id === String(s.fontWeight || 'default'))?.label || '默认';
    const lookSummary = `${THEME_NAMES[s.theme] || '星辉典籍'} · ${FONT_NAMES[s.fontFamily] || '默认'} · ${s.fontSize}px · ${fwLabel}`;
    const wlSummary = `背景 ${wl.background || '不限'} / 私密 ${wl.privatePart || '不限'} / 日记 ${wl.diary}`;

    container.innerHTML = `
      <div class="cg-scroll-pane">
        <div class="cg-settings-grid">

          <!-- 1. 基础记录设置（默认展开） -->
          <details class="cg-fold" open>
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
                  </select>
                </div>
                <div class="cg-field">
                  <label>物品记录范围</label>
                  <select class="cg-select" id="set-inventoryScope">
                    <option value="all" ${s.inventoryScope === 'all' ? 'selected' : ''}>全角色记录</option>
                    <option value="user_only" ${s.inventoryScope === 'user_only' ? 'selected' : ''}>仅记录主角 {{user}}</option>
                  </select>
                </div>
                <div class="cg-field">
                  <label><span>读取最近层数</span><span class="cg-val-chip" id="lbl-historyDepth">${s.historyDepth} 层</span></label>
                  <input class="cg-range" type="range" id="set-historyDepth" min="2" max="40" step="1" value="${s.historyDepth}"/>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-check-row">
                    <label class="cg-check"><input type="checkbox" id="set-autoRecord" ${s.autoRecord ? 'checked' : ''}/>AI 回复后自动同步</label>
                    <label class="cg-check"><input type="checkbox" id="src-charCard" ${s.sources.charCard ? 'checked' : ''}/>角色卡参考</label>
                    <label class="cg-check"><input type="checkbox" id="src-chatBody" ${s.sources.chatBody ? 'checked' : ''}/>聊天正文</label>
                    <label class="cg-check"><input type="checkbox" id="src-cot" ${s.sources.cot ? 'checked' : ''}/>思维链</label>
                    <label class="cg-check"><input type="checkbox" id="src-worldInfo" ${s.sources.worldInfo ? 'checked' : ''}/>世界书</label>
                    <label class="cg-check"><input type="checkbox" id="src-persona" ${s.sources.persona ? 'checked' : ''}/>{{user}} 人设</label>
                  </div>
                </div>
                <div class="cg-field is-full" style="padding-top:6px;border-top:1px dashed var(--cg-border);">
                  <label class="cg-check">
                    <input type="checkbox" id="set-showImmoralMark" ${s.showImmoralMark !== false ? 'checked' : ''}/>
                    <span>私密档案：非主角复数对象显示紫色<b style="color:#d896ff;font-style:italic;letter-spacing:0.08em;margin:0 2px;">「背德」</b>艺术字（主角档案自动豁免）</span>
                  </label>
                </div>
              </div>
              <div class="cg-hint-line">主角规则：第 1 页固定为 {{user}} 人设预设；若与角色卡内主角名字冲突，以人设预设为准，自动舍弃剔除角色卡主角。</div>
            </div>
          </details>

          <!-- 2. 外观与字体显示（默认折叠隐藏，需要才点开） -->
          <details class="cg-fold">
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
                  <label>自定义字体名</label>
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
                  <label><span>全局字号</span><span class="cg-val-chip" id="lbl-fontSize">${s.fontSize}px</span></label>
                  <input class="cg-range" type="range" id="ui-fontSize" min="11" max="22" step="0.5" value="${s.fontSize}"/>
                </div>
                <div class="cg-field">
                  <label><span>窗口缩放</span><span class="cg-val-chip" id="lbl-panelScale">${s.panelScale}%</span></label>
                  <input class="cg-range" type="range" id="ui-panelScale" min="75" max="115" step="1" value="${s.panelScale}"/>
                </div>
                <div class="cg-field is-full">
                  <label><span>窗口最大宽度</span><span class="cg-val-chip" id="lbl-panelWidth">${s.panelWidth}px</span></label>
                  <input class="cg-range" type="range" id="ui-panelWidth" min="680" max="1220" step="20" value="${s.panelWidth}"/>
                </div>
              </div>
            </div>
          </details>

          <!-- 3. 记录字数要求（默认折叠隐藏） -->
          <details class="cg-fold">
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
              </div>
              <div class="cg-form-grid">
                ${WORD_LIMIT_FIELDS.map(f => {
                  const cur = Number(wl[f.key] ?? DEFAULT_WORD_LIMITS[f.key]);
                  const disp = (!f.noZero && cur === 0) ? '不限' : `${cur} 字`;
                  return `
                    <div class="cg-field">
                      <label><span>${esc(f.label)}</span><span class="cg-val-chip" data-wl-lbl="${f.key}">${disp}</span></label>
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
          <details class="cg-fold">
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
                  <label>Base URL（OpenAI 兼容接口）</label>
                  <input class="cg-input" id="sub-baseUrl" value="${esc(s.subApi.baseUrl)}" placeholder="例如：https://api.deepseek.com/v1"/>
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
                  <label><span>Temperature</span><span class="cg-val-chip" id="lbl-subTemp">${s.subApi.temperature}</span></label>
                  <input class="cg-range" type="range" id="sub-temperature" min="0" max="1" step="0.05" value="${s.subApi.temperature}"/>
                </div>
                <div class="cg-field">
                  <label>Max Tokens</label>
                  <input class="cg-input" type="number" id="sub-maxTokens" min="512" max="16000" step="100" value="${s.subApi.maxTokens}"/>
                </div>
                <div class="cg-field is-full">
                  <label class="cg-check">
                    <input type="checkbox" id="sub-twoStage" ${s.subApi.twoStageDiscover !== false ? 'checked' : ''}/>
                    <span>两阶段防污染检索（先仅从正文与状态栏甄别真实登场角色，再分类提取）</span>
                  </label>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-inline-row" style="flex-wrap:wrap;">
                    <button class="cg-btn cg-btn-primary" id="sub-run-now" type="button">↻ 立即检索</button>
                    <button class="cg-btn" id="sub-test-conn" type="button">测试连接</button>
                  </div>
                </div>
                <div class="cg-field is-full">
                  <details class="cg-details">
                    <summary>自定义提取提示词</summary>
                    <textarea class="cg-textarea" id="sub-sysPrompt" rows="6" style="margin-top:6px;">${esc(s.subApi.customSystemPrompt)}</textarea>
                    <div style="margin-top:6px;"><button class="cg-btn cg-btn-sm" id="sub-reset-prompt" type="button">恢复默认</button></div>
                  </details>
                </div>
              </div>
            </div>
          </details>

          <!-- 5. MVU 变量规则（默认折叠隐藏） -->
          <details class="cg-fold">
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">❖ MVU 变量规则</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary">${s.mvuAutoInject ? '自动注入开' : '纯只读兼容'}</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-form-grid">
                <div class="cg-field">
                  <label>变量路径（自动递归兼容通用状态栏）</label>
                  <input class="cg-input" id="mvu-path" value="${esc(s.mvuPath)}" placeholder="stat_data.grimoire"/>
                </div>
                <div class="cg-field">
                  <label>注入深度</label>
                  <input class="cg-input" type="number" id="mvu-depth" min="0" max="20" value="${s.mvuInjectDepth}"/>
                </div>
                <div class="cg-field is-full">
                  <div class="cg-inline-row" style="justify-content:space-between;flex-wrap:wrap;">
                    <label class="cg-check"><input type="checkbox" id="mvu-autoInject" ${s.mvuAutoInject ? 'checked' : ''}/>自动注入 MVU 更新规范</label>
                    <button class="cg-btn cg-btn-sm" id="mvu-copy-rule" type="button">复制规范</button>
                  </div>
                </div>
                <div class="cg-field is-full">
                  <details class="cg-details">
                    <summary>编辑 MVU 规范模板</summary>
                    <textarea class="cg-textarea" id="mvu-rulePrompt" rows="6" style="margin-top:6px;">${esc(s.mvuRulePrompt)}</textarea>
                    <div style="margin-top:6px;"><button class="cg-btn cg-btn-sm" id="mvu-reset-rule" type="button">恢复默认</button></div>
                  </details>
                </div>
              </div>
            </div>
          </details>

          <!-- 6. 悬浮书设置（默认折叠隐藏） -->
          <details class="cg-fold">
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">📖 悬浮书设置</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary" id="sum-book">${s.bookHidden ? '已完全隐藏' : (s.bookStowed ? `已贴边收纳（${s.bookStowSide === 'left' ? '左' : '右'}）` : `悬浮中 · ${s.bookSize}px`)}</span>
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
                  <label><span>悬浮书尺寸</span><span class="cg-val-chip" id="lbl-bookSize">${s.bookSize}px</span></label>
                  <input class="cg-range" type="range" id="ui-bookSize" min="56" max="130" step="2" value="${s.bookSize}"/>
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
                  </div>
                  <div class="cg-hint-line">提示：已同步注册酒馆输入框旁「魔法棒扩展菜单」入口（兼容第三方收纳插件）；贴边书签支持上下拖动调高度、向内拖出恢复悬浮书；若选「完全隐藏」可随时通过魔法棒菜单、扩展设置抽屉或酒馆助手按钮打开。</div>
                </div>
              </div>
            </div>
          </details>

          <!-- 7. 数据备份（默认折叠隐藏） -->
          <details class="cg-fold">
            <summary>
              <span class="cg-fold-left"><span class="cg-fold-title">📦 数据导入与导出</span></span>
              <span class="cg-fold-right">
                <span class="cg-fold-summary">v1.2.7</span>
                <span class="cg-fold-arrow">▸</span>
              </span>
            </summary>
            <div class="cg-fold-body">
              <div class="cg-inline-row" style="flex-wrap:wrap;margin-top:10px;">
                <button class="cg-btn cg-btn-sm" id="data-export" type="button">⬇ 导出 JSON</button>
                <button class="cg-btn cg-btn-sm" id="data-import" type="button">⬆ 导入 JSON</button>
                <button class="cg-btn cg-btn-sm cg-btn-danger" id="data-clear" type="button">🗑 重置当前聊天</button>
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
      const sk = container.querySelector('#sum-book');
      if (sk) sk.textContent = this.settings.bookHidden ? '已完全隐藏' : (this.settings.bookStowed ? `已贴边收纳（${this.settings.bookStowSide === 'left' ? '左' : '右'}）` : `悬浮中 · ${this.settings.bookSize}px`);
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
    bind('#set-recordMode', 'change', (e) => { this.settings.recordMode = e.target.value; syncMVUPromptInjection(this.settings); persist(); });
    bind('#set-inventoryScope', 'change', (e) => { this.settings.inventoryScope = e.target.value; persist(); });
    bind('#set-historyDepth', 'input', (e) => {
      this.settings.historyDepth = Number(e.target.value);
      container.querySelector('#lbl-historyDepth').textContent = `${this.settings.historyDepth} 层`;
      updateRangeFill(e.target);
      persist();
    });
    bind('#set-autoRecord', 'change', (e) => { this.settings.autoRecord = e.target.checked; persist(); });
    bind('#set-showImmoralMark', 'change', (e) => {
      this.settings.showImmoralMark = e.target.checked;
      persist();
      showToast(e.target.checked ? '已开启紫色「背德」艺术字' : '已关闭紫色「背德」艺术字');
    });
    for (const k of ['charCard', 'chatBody', 'cot', 'worldInfo', 'persona']) {
      bind(`#src-${k}`, 'change', (e) => { this.settings.sources[k] = e.target.checked; persist(); });
    }

    // 2. 外观与字体
    container.querySelectorAll('.cg-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        this.settings.theme = btn.dataset.theme;
        container.querySelectorAll('.cg-swatch').forEach(x => x.classList.toggle('is-active', x === btn));
        persist();
      });
    });
    bind('#ui-fontFamily', 'change', (e) => { this.settings.fontFamily = e.target.value; persist(); });
    bind('#ui-customFont', 'input', (e) => { this.settings.customFont = e.target.value; persist(); });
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
      container.querySelectorAll('#ui-fontWeight-seg .cg-seg-btn').forEach(x => x.classList.toggle('is-active', x.dataset.fw === 'default'));
      persist();
      showToast('字体已恢复默认');
    });
    bind('#ui-fontSize', 'input', (e) => {
      this.settings.fontSize = Number(e.target.value);
      container.querySelector('#lbl-fontSize').textContent = `${this.settings.fontSize}px`;
      updateRangeFill(e.target);
      persist();
    });
    bind('#ui-panelScale', 'input', (e) => {
      this.settings.panelScale = Number(e.target.value);
      container.querySelector('#lbl-panelScale').textContent = `${this.settings.panelScale}%`;
      updateRangeFill(e.target);
      persist();
    });
    bind('#ui-panelWidth', 'input', (e) => {
      this.settings.panelWidth = Number(e.target.value);
      container.querySelector('#lbl-panelWidth').textContent = `${this.settings.panelWidth}px`;
      updateRangeFill(e.target);
      persist();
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
      saveSettings(this.settings);
      syncMVUPromptInjection(this.settings);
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

    // 4. 副 API
    bind('#sub-baseUrl', 'input', (e) => { this.settings.subApi.baseUrl = e.target.value; persist(); });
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
      updateRangeFill(e.target);
      persist();
    });
    bind('#sub-maxTokens', 'change', (e) => { this.settings.subApi.maxTokens = Number(e.target.value) || 3200; persist(); });
    bind('#sub-twoStage', 'change', (e) => { this.settings.subApi.twoStageDiscover = e.target.checked; persist(); });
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
        showToast(`拉取成功（${list.length} 个）`);
      } catch (err) { showToast(err.message || '拉取失败', true, 3400); }
    });
    bind('#sub-test-conn', 'click', async () => {
      try {
        showToast('正在测试连接…');
        const list = await fetchSubApiModels(this.settings.subApi);
        showToast(`连接成功，可用模型 ${list.length} 个`);
      } catch (err) { showToast(`连接失败：${err.message}`, true, 3600); }
    });
    bind('#sub-run-now', 'click', () => {
      const prev = this.settings.recordMode;
      this.settings.recordMode = 'sub_api';
      this.triggerSync('manual').finally(() => { this.settings.recordMode = prev; this._updateHeaderMeta(); });
    });

    // 5. MVU
    bind('#mvu-path', 'input', (e) => { this.settings.mvuPath = e.target.value; persist(); });
    bind('#mvu-depth', 'change', (e) => { this.settings.mvuInjectDepth = Number(e.target.value) || 0; syncMVUPromptInjection(this.settings); persist(); });
    bind('#mvu-autoInject', 'change', (e) => { this.settings.mvuAutoInject = e.target.checked; syncMVUPromptInjection(this.settings); persist(); });
    bind('#mvu-rulePrompt', 'input', (e) => { this.settings.mvuRulePrompt = e.target.value; syncMVUPromptInjection(this.settings); persist(); });
    bind('#mvu-reset-rule', 'click', () => {
      this.settings.mvuRulePrompt = DEFAULT_MVU_RULE_PROMPT;
      container.querySelector('#mvu-rulePrompt').value = DEFAULT_MVU_RULE_PROMPT;
      syncMVUPromptInjection(this.settings);
      persist();
      showToast('已恢复默认 MVU 规范');
    });
    bind('#mvu-copy-rule', 'click', async () => {
      try { await getHostWin().navigator.clipboard.writeText(getEffectiveMvuRulePrompt(this.settings)); showToast('已复制完整 MVU 规范'); }
      catch (_) { showToast('复制失败', true); }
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
      updateRangeFill(e.target);
      persist();
    });
    bind('#ui-bookFloat', 'change', (e) => { this.settings.bookFloat = e.target.checked; persist(); });
    bind('#ui-bookGlow', 'change', (e) => { this.settings.bookGlow = e.target.checked; persist(); });
    bind('#ui-bookOpenAnim', 'change', (e) => { this.settings.bookOpenAnim = e.target.checked; persist(); });
    bind('#ui-upload-cover', 'click', () => {
      this._pickImageFile((dataUrl) => {
        this.settings.customCoverUrl = dataUrl;
        persist();
        this.render({ preserveScroll: true });
        showToast('已更换封皮底图');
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

    // 7. 数据导入导出
    bind('#data-export', 'click', () => {
      const doc = getHostDoc();
      const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = doc.createElement('a');
      a.href = url;
      a.download = `chronicle-grimoire-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已导出 JSON');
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
          const parsed = JSON.parse(await file.text());
          if (!Array.isArray(parsed?.characters)) throw new Error('缺少 characters 数组');
          this.data = parsed;
          ensureUserFirstAndNormalized(this.data);
          saveChatData(this.data);
          this.archiveIndex = 0;
          this.inventoryIndex = 0;
          this.starSelectedId = this.data.characters[0]?.id || null;
          showToast(`导入成功（${this.data.characters.length} 位角色）`);
          this.render();
        } catch (err) { showToast(`导入失败：${err.message}`, true); }
      };
      inp.click();
    });
    bind('#data-clear', 'click', () => {
      if (!hostConfirm('确定重置当前聊天的记录册吗？此操作不可撤销。')) return;
      this.data = initEmptyChatDataFromST(getSTContext());
      saveChatData(this.data);
      this.archiveIndex = 0;
      this.inventoryIndex = 0;
      this.starSelectedId = this.data.characters[0]?.id || null;
      showToast('已重置当前聊天记录册');
      this.render();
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
        </div>

        <div id="ed-pane-front" style="${focusSection === 'private' ? 'display:none;' : ''}">
          <div class="cg-form-grid">
            <div class="cg-field"><label>姓名 *</label><input class="cg-input" name="name" value="${esc(c.name)}"/></div>
            <div class="cg-field"><label>身份 / 职业</label><input class="cg-input" name="title" value="${esc(c.title)}"/></div>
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

        c.name = name; c.title = v('title'); c.gender = normalizeGender(v('gender'));
        c.age = v('age'); c.height = v('height'); c.race = v('race');
        c.personality = v('personality'); c.innerThoughts = v('innerThoughts');
        c.mentalState = v('mentalState'); c.appearance = v('appearance');
        c.outfit = v('outfit'); c.outfitComment = v('outfitComment'); c.background = v('background'); c.relationsSummary = v('relationsSummary');

        const parseLines3 = (raw) => raw.split(/\n+/).map(l => l.trim()).filter(Boolean).map(l => {
          const [a = '', b = '', d = ''] = l.split(/\s*[|｜]\s*/);
          return [a.trim(), b.trim(), d.trim()];
        });
        c.powerSystem = {
          mode: v('ps_mode') === 'wealth' ? 'wealth' : 'supernatural',
          systemName: v('ps_systemName'),
          currentLevel: v('ps_currentLevel'),
          summary: v('ps_summary'),
          milestones: parseLines3(v('ps_milestones')).map(([time, stage, note]) => ({ time, stage, note })),
        };
        c.fatefulEncounters = parseLines3(v('fatefulEncounters')).map(([targetName, scene, roast]) => ({ targetName, scene, roast }));

        const validDraftPartners = draftPartners.filter(p => p.name && !/^(无|无对象|暂无)$/.test(p.name));
        for (const dp of validDraftPartners) {
          const num = parseExactCountNumber(dp.count);
          if (dp.count && num === null) {
            showToast(`「${dp.name}」的行房次数请填写明确正整数，不要写大约次数`, true, 3200);
            return false;
          }
          dp.count = num !== null ? `${num}次` : '1次';
        }
        c.privateProfile = {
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
        c.updatedAt = Date.now();
        if (isNew) {
          if (this.data.ignoredNames?.[c.name]) delete this.data.ignoredNames[c.name];
          this.data.characters.push(c);
          this.archiveIndex = this.data.characters.length - 1;
          this.archiveFlipped = false;
        }
        saveChatData(this.data);
        this.render({ preserveScroll: !isNew });
        showToast(isNew ? `已新建「${c.name}」` : `已保存「${c.name}」`);
      },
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
          <div class="cg-field"><label>名称 *</label><input class="cg-input" name="name" placeholder="如：蕾丝文胸 / 过膝袜 / 小皮鞋 / 长剑"/></div>
          <div class="cg-field"><label>标签</label><input class="cg-input" name="tag" value="${esc(defaultTag)}" placeholder="穿戴中 / 贴身内衣 / 贴身内裤 / 袜类 / 鞋履 / 武器"/></div>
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
        const cat = val('cat');
        charObj.inventory[cat] = charObj.inventory[cat] || [];
        const newItem = { id: `it_${Date.now().toString(36)}`, name, qty: Math.max(1, Number(val('qty')) || 1), tag: val('tag'), desc: val('desc') };
        let replaced = [];
        if (cat === 'clothing' || cat === 'equipment') {
          const slotVal = val('slot');
          if (slotVal && slotVal !== 'auto') newItem.slot = slotVal;
          newItem.equipped = !!modal.querySelector('[name="equipped"]')?.checked;
          if (!newItem.equipped && newItem.tag === '穿戴中') newItem.tag = '';
        }
        charObj.inventory[cat].push(newItem);
        if (cat === 'clothing' || cat === 'equipment') {
          if (newItem.equipped) {
            newItem.equippedAt = Date.now() * 100;
            replaced = enforceEquipExclusivity(charObj.inventory[cat], cat, charObj.inventory[cat].length - 1);
          }
          this._syncOutfitFromInventory(charObj, { refreshComment: true });
        }
        saveChatData(this.data);
        onDone?.();
        showToast(`已添加「${name}」${replaced.length ? `（自动卸下冲突：${replaced.join('、')}）` : ''}`, false, replaced.length ? 2800 : 2000);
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
    });
  }

  _openBondEditor(charObj, editIdx, onDone) {
    const isEdit = editIdx !== null && editIdx !== undefined;
    const b = isEdit ? charObj.bonds[editIdx] : { targetId: '', targetName: '', relation: '', category: 'friend', affinity: 50, hostility: 0, comment: '' };
    const others = this.data.characters.filter(c => c.id !== charObj.id);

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
            <label><span>好感度</span><span class="cg-val-chip" id="ed-aff-lbl">${b.affinity}</span></label>
            <input class="cg-range" type="range" name="affinity" min="0" max="100" value="${b.affinity}"/>
          </div>
          <div class="cg-field">
            <label><span>恶感度</span><span class="cg-val-chip" id="ed-hos-lbl">${b.hostility}</span></label>
            <input class="cg-range" type="range" name="hostility" min="0" max="100" value="${b.hostility}"/>
          </div>
          <div class="cg-field is-full"><label>心理评价 / 吐槽（第一人称）</label><textarea class="cg-textarea" name="comment" rows="3">${esc(b.comment)}</textarea></div>
        </div>
      `,
      onSave: (modal) => {
        const val = (n) => modal.querySelector(`[name="${n}"]`)?.value.trim() || '';
        const targetName = val('targetName');
        if (!targetName) { showToast('请填写目标角色名', true); return false; }
        const matched = this.data.characters.find(x => x.name === targetName);
        const nb = {
          targetId: matched ? matched.id : '', targetName,
          category: val('category') || 'neutral', relation: val('relation') || '相识',
          affinity: Number(val('affinity')) || 0, hostility: Number(val('hostility')) || 0, comment: val('comment'),
        };
        if (isEdit) charObj.bonds[editIdx] = nb; else charObj.bonds.push(nb);
        saveChatData(this.data);
        onDone?.();
        showToast('已保存关系');
      },
    });
    bd.querySelector('[name="affinity"]').addEventListener('input', (e) => { bd.querySelector('#ed-aff-lbl').textContent = e.target.value; updateRangeFill(e.target); });
    bd.querySelector('[name="hostility"]').addEventListener('input', (e) => { bd.querySelector('#ed-hos-lbl').textContent = e.target.value; updateRangeFill(e.target); });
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
          onLoad(c.toDataURL('image/webp', 0.85));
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
  waitForTauriTavernReady(4000).finally(mountAppOnce);
}

if (typeof window !== 'undefined') {
  if (window.jQuery) window.jQuery(() => bootstrap());
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootstrap);
  else bootstrap();
}

export { ChronicleGrimoireApp, EXT_KEY, DEFAULT_SETTINGS };
