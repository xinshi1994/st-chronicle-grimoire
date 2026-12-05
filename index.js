// index.js — 星辉典籍 · MVU 通用记录册主入口与交互控制器

import {
  DEFAULT_MVU_RULE_PROMPT,
  DEFAULT_SUB_API_SYSTEM_PROMPT,
  DIARY_MOOD_PRESETS,
} from './prompts.js';
import { mountFloatingBook } from './book-widget.js';
import { BondStarMap } from './star-map.js';
import {
  DEFAULT_SETTINGS,
  EXT_KEY,
  createDemoData,
  createEmptyCharacter,
  ensureUserFirstAndNormalized,
  extractMVUUpdateFromST,
  fetchSubApiModels,
  formatDateTime,
  generateCharacterDiary,
  getSTContext,
  initEmptyChatDataFromST,
  isPreviewMode,
  loadChatData,
  loadSettings,
  runSubApiExtraction,
  saveChatData,
  saveSettings,
  syncMVUPromptInjection,
} from './data-engine.js';

const FONT_MAP = {
  system: 'system-ui, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif',
  serif: '"Noto Serif SC", "Source Han Serif SC", "Songti SC", "STSong", Georgia, serif',
  kai: '"LXGW WenKai", "Kaiti SC", "STKaiti", "KaiTi", "FangSong", serif',
  sans: '"Noto Sans SC", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
};

const TABS = [
  { id: 'archive',   label: '角色档案', icon: '◈' },
  { id: 'inventory', label: '物品记录', icon: '❖' },
  { id: 'starmap',   label: '羁绊星图', icon: '✦' },
  { id: 'diary',     label: '人物日记', icon: '✒' },
  { id: 'settings',  label: '设置中心', icon: '⚙' },
];

const INV_CATEGORIES = [
  { id: 'all',      label: '全部' },
  { id: 'clothing', label: '穿着服饰' },
  { id: 'items',    label: '随身物品' },
  { id: 'props',    label: '特殊道具' },
  { id: 'skills',   label: '持有技能' },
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
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showToast(msg, isError = false, duration = 2600) {
  let host = document.getElementById('cg-toast-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'cg-toast-host';
    host.className = 'cg-toast-host';
    document.body.appendChild(host);
  }
  const el = document.createElement('div');
  el.className = `cg-toast${isError ? ' is-error' : ''}`;
  el.textContent = msg;
  host.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(-6px)';
    el.style.transition = 'opacity 0.25s, transform 0.25s';
    setTimeout(() => el.remove(), 260);
  }, duration);
}

class ChronicleGrimoireApp {
  constructor() {
    this.settings = loadSettings();
    this.data = loadChatData();

    this.isOpen = false;
    this.activeTab = 'archive';
    this.archiveIndex = 0;
    this.inventoryIndex = 0;
    this.inventoryFilter = 'all';
    this.starSelectedId = this.data.characters[0]?.id || null;
    this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
    this.diaryMoods = ['secret', 'recent'];
    this.diaryDirection = '';
    this.diaryWordCount = 500;
    this.diaryDateLabel = '';
    this.isDiaryGenerating = false;
    this.isSyncing = false;
    this.isAnimatingDeck = false;

    this.starMap = null;
    this.floatingBook = null;
    this.overlay = null;
    this.subModal = null;
    this._autoTimer = null;
    this._stEventsBound = false;
    this._stHydrated = !!getSTContext();
  }

  init() {
    if (document.getElementById('cg-floating-book')) return;

    this._mountFloatingBook();
    this._mountOverlay();
    this._applyThemeAndTypography();
    this._mountSTExtensionDrawer();
    this._bindSTEvents();
    this._bindGlobalKeys();
    syncMVUPromptInjection(this.settings);

    // 针对 TauriTavern / 移动端 WebView 延迟注入上下文或懒加载扩展抽屉的兜底重试
    if (!window.__CG_PREVIEW_MODE__) {
      this._scheduleSTHostWatch();
    }
  }

  _scheduleSTHostWatch() {
    let attempts = 0;
    const maxAttempts = 18; // 最长约 7.2 秒
    const timer = setInterval(() => {
      attempts++;
      const hasCtx = !!getSTContext();
      const hasDrawer = !!document.getElementById('cg-st-drawer');
      if (hasCtx && (!this._stHydrated || !this._stEventsBound)) {
        this._hydrateFromST();
      }
      if (!hasDrawer) {
        this._mountSTExtensionDrawer();
      }
      if ((this._stHydrated && this._stEventsBound && document.getElementById('cg-st-drawer')) || attempts >= maxAttempts) {
        clearInterval(timer);
      }
    }, 400);
  }

  _hydrateFromST() {
    const ctx = getSTContext();
    if (!ctx) return;
    this._stHydrated = true;
    this.settings = loadSettings();
    this.data = loadChatData();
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
    this.floatingBook = mountFloatingBook({
      container: document.body,
      settings: this.settings,
      onOpen: () => this.open(),
      onPositionChange: (pos) => {
        if (window.innerWidth <= 720) {
          this.settings.bookPosMobile = pos;
        } else {
          this.settings.bookPosDesktop = pos;
        }
        this.settings.bookPos = null;
        saveSettings(this.settings);
      },
    });
  }

  _mountOverlay() {
    const ov = document.createElement('div');
    ov.id = 'cg-overlay';
    ov.className = 'cg-overlay';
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
              <button class="cg-btn cg-btn-primary" id="cg-btn-sync" title="立即执行记录同步">
                <span id="cg-sync-icon">↻</span> <span id="cg-sync-label">同步记录</span>
              </button>
              <button class="cg-btn cg-btn-icon" id="cg-btn-close" title="收起记录册 (ESC)">✕</button>
            </div>
          </header>
          <main class="cg-content" id="cg-content"></main>
        </div>
      </div>
    `;
    document.body.appendChild(ov);
    this.overlay = ov;

    ov.addEventListener('click', (e) => {
      if (e.target === ov) this.close();
    });
    ov.querySelector('#cg-btn-close').addEventListener('click', () => this.close());
    ov.querySelector('#cg-btn-sync').addEventListener('click', () => this.triggerSync('manual'));
  }

  _mountSTExtensionDrawer() {
    const host = document.getElementById('extensions_settings');
    if (!host || document.getElementById('cg-st-drawer')) return;
    const wrap = document.createElement('div');
    wrap.id = 'cg-st-drawer';
    wrap.className = 'inline-drawer';
    wrap.innerHTML = `
      <div class="inline-drawer-toggle inline-drawer-header">
        <b>星辉典籍 · MVU通用记录册</b>
        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
      </div>
      <div class="inline-drawer-content" style="padding:8px 4px;display:flex;flex-wrap:wrap;gap:8px;">
        <button class="menu_button" id="cg-st-open">打开记录册</button>
        <button class="menu_button" id="cg-st-sync">立即同步检索</button>
        <button class="menu_button" id="cg-st-reset-pos">重置悬浮书位置</button>
      </div>
    `;
    host.appendChild(wrap);
    wrap.querySelector('#cg-st-open')?.addEventListener('click', () => this.open());
    wrap.querySelector('#cg-st-sync')?.addEventListener('click', () => this.triggerSync('manual'));
    wrap.querySelector('#cg-st-reset-pos')?.addEventListener('click', () => {
      this.settings.bookPos = null;
      this.settings.bookPosMobile = null;
      this.settings.bookPosDesktop = null;
      saveSettings(this.settings);
      this.floatingBook?.update(this.settings);
      showToast('已重置悬浮书位置');
    });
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
      this.starSelectedId = this.data.characters[0]?.id || null;
      this.diaryCharId = this.data.characters[1]?.id || this.data.characters[0]?.id || 'user';
      if (this.isOpen) this.render();
    };

    const scheduleAutoSync = () => {
      if (!this.settings.autoRecord) return;
      clearTimeout(this._autoTimer);
      this._autoTimer = setTimeout(() => {
        this.triggerSync('auto');
      }, 900);
    };

    if (et.APP_READY) ev.on(et.APP_READY, () => {
      this._mountSTExtensionDrawer();
      reloadForChat();
      syncMVUPromptInjection(this.settings);
    });
    if (et.CHAT_CHANGED) ev.on(et.CHAT_CHANGED, reloadForChat);
    if (et.CHARACTER_MESSAGE_RENDERED) ev.on(et.CHARACTER_MESSAGE_RENDERED, scheduleAutoSync);
    if (et.MESSAGE_SWIPED) ev.on(et.MESSAGE_SWIPED, scheduleAutoSync);
    if (et.MESSAGE_EDITED) ev.on(et.MESSAGE_EDITED, () => {
      if (this.settings.recordMode === 'mvu' || this.settings.recordMode === 'hybrid') {
        this.triggerSync('mvu_silent');
      }
    });
  }

  _bindGlobalKeys() {
    document.addEventListener('keydown', (e) => {
      if (!this.isOpen || this.subModal) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        this.close();
      } else if (e.key === 'ArrowRight') {
        if (this.activeTab === 'archive') this.stepDeck('archive', 1);
        else if (this.activeTab === 'inventory') this.stepDeck('inventory', 1);
      } else if (e.key === 'ArrowLeft') {
        if (this.activeTab === 'archive') this.stepDeck('archive', -1);
        else if (this.activeTab === 'inventory') this.stepDeck('inventory', -1);
      }
    });
  }

  _applyThemeAndTypography() {
    const s = this.settings;
    const themeClass = `cg-theme-${s.theme || 'sapphire'}`;
    if (this.overlay) {
      this.overlay.classList.remove('cg-theme-sapphire', 'cg-theme-parchment', 'cg-theme-crimson', 'cg-theme-moonlight');
      this.overlay.classList.add(themeClass);
      const font = s.fontFamily === 'custom' && s.customFont?.trim()
        ? s.customFont.trim()
        : (FONT_MAP[s.fontFamily] || FONT_MAP.serif);
      this.overlay.style.setProperty('--cg-font', font);
      this.overlay.style.setProperty('--cg-font-size', `${Number(s.fontSize) || 14}px`);
      this.overlay.style.setProperty('--cg-panel-scale', String((Number(s.panelScale) || 100) / 100));
      this.overlay.style.setProperty('--cg-panel-width', `${Number(s.panelWidth) || 920}px`);
    }
    this.floatingBook?.update(s);
  }

  open(tabId) {
    if (tabId) this.activeTab = tabId;
    ensureUserFirstAndNormalized(this.data);
    this.isOpen = true;
    this.overlay.classList.add('is-open');
    this.floatingBook?.setStatus('idle');
    this.render();
  }

  close() {
    this.isOpen = false;
    this.overlay.classList.remove('is-open');
    this._destroyStarMap();
  }

  _destroyStarMap() {
    if (this.starMap) {
      this.starMap.destroy();
      this.starMap = null;
    }
  }

  setTab(tabId) {
    if (this.activeTab === tabId) return;
    this._destroyStarMap();
    this.activeTab = tabId;
    this.render();
  }

  _updateHeaderMeta() {
    const meta = this.overlay.querySelector('#cg-brand-meta');
    if (!meta) return;
    const modeLabel =
      this.settings.recordMode === 'mvu' ? 'MVU模式' :
      this.settings.recordMode === 'sub_api' ? '副API模式' : '混合模式';
    const syncInfo = this.data.lastSyncAt
      ? `上次同步 ${formatDateTime(new Date(this.data.lastSyncAt))}`
      : '尚未同步';
    meta.textContent = `${modeLabel} · ${this.data.characters.length} 位角色 · ${syncInfo}`;

    const syncBtn = this.overlay.querySelector('#cg-btn-sync');
    const syncLbl = this.overlay.querySelector('#cg-sync-label');
    if (syncBtn && syncLbl) {
      syncBtn.disabled = this.isSyncing;
      syncLbl.textContent = this.isSyncing ? '检索中…' : '同步记录';
    }
  }

  async triggerSync(reason = 'manual') {
    if (this.isSyncing) return;
    const mode = this.settings.recordMode;

    // 1. 先尝试 MVU 读取
    if (mode === 'mvu' || mode === 'hybrid' || reason === 'mvu_silent') {
      const res = extractMVUUpdateFromST(this.settings, this.data);
      if (res.found) {
        this.data = res.data;
        saveChatData(this.data);
        if (this.isOpen) this.render();
        else this.floatingBook?.setStatus('updated');
        if (reason === 'manual') showToast(`已从 ${res.source} 同步 MVU 数据`);
        if (mode === 'mvu' || reason === 'mvu_silent') return;
      } else if (mode === 'mvu') {
        if (reason === 'manual') {
          showToast('未检测到新的 MVU 变量或 <grimoire_update> 更新块', true);
        }
        return;
      }
    }

    if (reason === 'mvu_silent') return;

    // 2. 副 API 检索
    if (mode === 'sub_api' || (mode === 'hybrid' && (reason === 'manual' || this.settings.subApi?.apiKey?.trim()))) {
      if (isPreviewMode() && !this.settings.subApi?.apiKey?.trim()) {
        if (reason === 'manual') {
          showToast('当前为演示模式；配置副 API 或安装到 SillyTavern 后即可实时检索角色卡/正文/思维链/世界书');
        }
        return;
      }
      this.isSyncing = true;
      this.floatingBook?.setStatus('syncing');
      this._updateHeaderMeta();
      try {
        const { data, stats } = await runSubApiExtraction(this.settings, this.data);
        this.data = data;
        saveChatData(this.data);
        if (this.isOpen) this.render();
        else this.floatingBook?.setStatus('updated');
        showToast(
          `副 API 同步完成（正文 ${stats.messages} 条 / 思维链 ${stats.cotCount} 条 / 世界书 ${stats.worldInfo} 条）`
        );
      } catch (err) {
        console.error('[ChronicleGrimoire] 同步失败:', err);
        this.floatingBook?.setStatus('error');
        if (reason === 'manual') showToast(err.message || '副 API 检索失败', true, 3600);
      } finally {
        this.isSyncing = false;
        this._updateHeaderMeta();
      }
    }
  }

  render() {
    if (!this.overlay) return;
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
  }

  _renderTabs() {
    const bar = this.overlay.querySelector('#cg-tabs-bar');
    bar.innerHTML = TABS.map(t => `
      <button class="cg-tab-btn${t.id === this.activeTab ? ' is-active' : ''}" data-tab="${t.id}">
        <span>${t.icon}</span>
        <span>${t.label}</span>
      </button>
    `).join('');

    bar.querySelectorAll('.cg-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.setTab(btn.dataset.tab));
    });
  }

  // =========================================================================
  // TAB 1: 角色档案（堆叠人物卡 + 滑出窗口切页特效）
  // =========================================================================
  _renderArchiveTab(container) {
    const chars = this.data.characters;
    if (this.archiveIndex >= chars.length) this.archiveIndex = 0;

    container.innerHTML = `
      <div class="cg-char-strip" id="cg-archive-strip">
        ${chars.map((c, i) => this._renderCharPill(c, i === this.archiveIndex, i)).join('')}
        <div class="cg-strip-right">
          <button class="cg-btn" id="cg-add-char">＋ 新建角色</button>
        </div>
      </div>
      <div class="cg-deck-wrapper">
        <button class="cg-deck-nav cg-deck-prev" id="cg-deck-prev" ${chars.length <= 1 ? 'disabled' : ''} title="上一张 (←)">‹</button>
        <div class="cg-deck-stage" id="cg-deck-stage">
          ${chars.length >= 3 ? '<div class="cg-stack-ghost cg-stack-ghost-2"></div>' : ''}
          ${chars.length >= 2 ? '<div class="cg-stack-ghost cg-stack-ghost-1"></div>' : ''}
          <article class="cg-deck-card" id="cg-active-card"></article>
        </div>
        <button class="cg-deck-nav cg-deck-next" id="cg-deck-next" ${chars.length <= 1 ? 'disabled' : ''} title="下一张 (→)">›</button>
        <div class="cg-deck-footer">
          <span id="cg-deck-counter">第 ${this.archiveIndex + 1} / ${chars.length} 张</span>
          <span>·</span>
          <span>支持左右滑动 / 方向键切页（首张固定为 {{user}}）</span>
        </div>
      </div>
    `;

    this._fillArchiveCard(container.querySelector('#cg-active-card'), chars[this.archiveIndex], this.archiveIndex);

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
    this._bindDeckSwipe(container.querySelector('#cg-deck-stage'), 'archive');
  }

  _fillArchiveCard(cardEl, c, index) {
    const total = this.data.characters.length;
    const isMale = c.gender === '男';
    const isFemale = c.gender === '女';
    const monogram = (c.name || '?').trim().slice(0, 1);

    const bodyFields = isMale
      ? [
          { key: 'face', label: '面容 / 脸' },
          { key: 'physique', label: '身材 / 体格' },
          { key: 'penis', label: '鸡巴 / 私密' },
          { key: 'physiology', label: '生理状态' },
        ]
      : isFemale
      ? [
          { key: 'face', label: '面容 / 脸' },
          { key: 'physique', label: '身材 / 曲线' },
          { key: 'feet', label: '足部' },
          { key: 'breasts', label: '胸部' },
          { key: 'hips', label: '臀部' },
          { key: 'vagina', label: '穴 / 私密' },
          { key: 'physiology', label: '生理状态', wide: true },
        ]
      : [
          { key: 'face', label: '面容 / 脸' },
          { key: 'physique', label: '身材 / 体格' },
          { key: 'feet', label: '足部' },
          { key: 'breasts', label: '胸部' },
          { key: 'hips', label: '臀部' },
          { key: 'penis', label: '鸡巴 / 私密(男)' },
          { key: 'vagina', label: '穴 / 私密(女)' },
          { key: 'physiology', label: '生理状态', wide: true },
        ];

    const valOrEmpty = (v) => v && String(v).trim()
      ? esc(v)
      : '<span class="cg-empty-text">暂无记录</span>';

    cardEl.innerHTML = `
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
                <div class="cg-char-title">${c.title ? esc(c.title) : (c.isUser ? '主角 · {{user}}' : '登场角色')}</div>
              </div>
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end;">
                <span class="cg-card-index-badge">NO.${String(index + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}</span>
                <button class="cg-btn" data-action="edit-char">✎ 编辑</button>
                ${!c.isUser ? '<button class="cg-btn cg-btn-danger" data-action="del-char" title="删除角色">🗑</button>' : ''}
              </div>
            </div>

            <div class="cg-meta-grid">
              <div class="cg-meta-chip">
                <div class="cg-meta-label">性别</div>
                <div class="cg-meta-val">${valOrEmpty(c.gender)}</div>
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

        <div class="cg-thought-box">
          <div class="cg-thought-label">✦ 此刻心里话</div>
          <div>「${valOrEmpty(c.innerThoughts)}」</div>
        </div>

        <div class="cg-section-title">◈ 装束、身世与关系</div>
        <div class="cg-info-stack">
          <div class="cg-info-block">
            <div class="cg-info-block-head">穿着服饰</div>
            <div>${valOrEmpty(c.outfit)}</div>
          </div>
          <div class="cg-info-block">
            <div class="cg-info-block-head">背景故事</div>
            <div>${valOrEmpty(c.background)}</div>
          </div>
          <div class="cg-info-block">
            <div class="cg-info-block-head">人物关系</div>
            <div>${valOrEmpty(c.relationsSummary)}</div>
            ${c.bonds?.length ? `
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:7px;">
                ${c.bonds.map(b => `
                  <span class="cg-rel-tag cg-rel-${esc(b.category || 'neutral')}" style="cursor:pointer" data-jump-star="${esc(c.id)}">
                    ${esc(b.targetName)} · ${esc(b.relation)}（好感${b.affinity}/恶感${b.hostility}）
                  </span>
                `).join('')}
              </div>
            ` : ''}
          </div>
        </div>

        <div class="cg-section-title">✧ 身体档案（${esc(c.gender || '未设')}）</div>
        <div class="cg-body-grid">
          ${bodyFields.map(f => `
            <div class="cg-body-item${f.wide ? ' is-wide' : ''}">
              <div class="cg-body-item-label">${f.label}</div>
              <div class="cg-body-item-val">${valOrEmpty(c.body?.[f.key])}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    cardEl.querySelector('[data-action="upload-avatar"]')?.addEventListener('click', () => {
      this._pickImageFile((dataUrl) => {
        c.avatar = dataUrl;
        saveChatData(this.data);
        this.render();
        showToast(`已更新「${c.name}」的头像`);
      });
    });

    cardEl.querySelector('[data-action="edit-char"]')?.addEventListener('click', () => {
      this._openCharacterEditor(c);
    });

    cardEl.querySelector('[data-action="del-char"]')?.addEventListener('click', () => {
      if (!confirm(`确定要从记录册中删除角色「${c.name}」吗？`)) return;
      this.data.characters = this.data.characters.filter(x => x.id !== c.id);
      if (this.archiveIndex >= this.data.characters.length) {
        this.archiveIndex = Math.max(0, this.data.characters.length - 1);
      }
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
  // TAB 2: 物品记录（同样采用堆叠人物卡 + 滑出切页动画，可选仅 {{user}} 或全记录）
  // =========================================================================
  _getInventoryChars() {
    if (this.settings.inventoryScope === 'user_only') {
      return this.data.characters.slice(0, 1);
    }
    return this.data.characters;
  }

  _renderInventoryTab(container) {
    const chars = this._getInventoryChars();
    if (this.inventoryIndex >= chars.length) this.inventoryIndex = 0;
    const isUserOnly = this.settings.inventoryScope === 'user_only';

    container.innerHTML = `
      <div class="cg-char-strip" id="cg-inv-strip">
        ${chars.map((c, i) => this._renderCharPill(c, i === this.inventoryIndex, i)).join('')}
        <div class="cg-strip-right">
          <div class="cg-scope-switch" title="切换物品记录范围">
            <button class="cg-scope-btn${isUserOnly ? ' is-active' : ''}" data-scope="user_only">仅 {{user}}</button>
            <button class="cg-scope-btn${!isUserOnly ? ' is-active' : ''}" data-scope="all">全角色记录</button>
          </div>
        </div>
      </div>
      <div class="cg-deck-wrapper">
        <button class="cg-deck-nav cg-deck-prev" id="cg-deck-prev" ${chars.length <= 1 ? 'disabled' : ''} title="上一张 (←)">‹</button>
        <div class="cg-deck-stage" id="cg-deck-stage">
          ${chars.length >= 3 ? '<div class="cg-stack-ghost cg-stack-ghost-2"></div>' : ''}
          ${chars.length >= 2 ? '<div class="cg-stack-ghost cg-stack-ghost-1"></div>' : ''}
          <article class="cg-deck-card" id="cg-active-card"></article>
        </div>
        <button class="cg-deck-nav cg-deck-next" id="cg-deck-next" ${chars.length <= 1 ? 'disabled' : ''} title="下一张 (→)">›</button>
        <div class="cg-deck-footer">
          <span id="cg-deck-counter">第 ${this.inventoryIndex + 1} / ${chars.length} 张</span>
          <span>·</span>
          <span>${isUserOnly ? '当前仅记录 {{user}} 行囊与技能' : '全角色行囊 · 服饰 / 物品 / 道具 / 技能'}</span>
        </div>
      </div>
    `;

    this._fillInventoryCard(container.querySelector('#cg-active-card'), chars[this.inventoryIndex], this.inventoryIndex);

    container.querySelectorAll('#cg-inv-strip .cg-char-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        if (idx !== this.inventoryIndex) {
          this.jumpDeck('inventory', idx, idx > this.inventoryIndex ? 1 : -1);
        }
      });
    });

    container.querySelectorAll('.cg-scope-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextScope = btn.dataset.scope;
        if (nextScope === this.settings.inventoryScope) return;
        this.settings.inventoryScope = nextScope;
        this.inventoryIndex = 0;
        saveSettings(this.settings);
        this.render();
        showToast(nextScope === 'user_only' ? '已切换为：仅记录 {{user}}' : '已切换为：全角色物品记录');
      });
    });

    container.querySelector('#cg-deck-prev')?.addEventListener('click', () => this.stepDeck('inventory', -1));
    container.querySelector('#cg-deck-next')?.addEventListener('click', () => this.stepDeck('inventory', 1));
    this._bindDeckSwipe(container.querySelector('#cg-deck-stage'), 'inventory');
  }

  _fillInventoryCard(cardEl, c, index) {
    const inv = c.inventory || { clothing: [], items: [], props: [], skills: [] };
    const catNames = { clothing: '服饰', items: '物品', props: '道具', skills: '技能' };
    const allList = [];
    for (const cat of ['clothing', 'items', 'props', 'skills']) {
      for (const it of inv[cat] || []) {
        allList.push({ ...it, _cat: cat });
      }
    }
    const filtered = this.inventoryFilter === 'all'
      ? allList
      : allList.filter(it => it._cat === this.inventoryFilter);

    const monogram = (c.name || '?').slice(0, 1);

    cardEl.innerHTML = `
      <div class="cg-card-scroll">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:8px;">
          <div style="display:flex;align-items:center;gap:11px;">
            <div class="cg-bond-who-avatar" style="width:46px;height:46px;font-size:1.1em;">
              ${c.avatar ? `<img src="${esc(c.avatar)}" alt="${esc(c.name)}"/>` : esc(monogram)}
            </div>
            <div>
              <div style="font-size:1.18em;font-weight:700;color:var(--cg-gold);">
                ${esc(c.name)} 的随身名录 ${c.isUser ? '<span class="cg-badge" style="margin-left:4px;">USER</span>' : ''}
              </div>
              <div style="font-size:0.78em;color:var(--cg-text-muted);">
                服饰 ${inv.clothing?.length || 0} · 物品 ${inv.items?.length || 0} · 道具 ${inv.props?.length || 0} · 技能 ${inv.skills?.length || 0}
              </div>
            </div>
          </div>
          <button class="cg-btn cg-btn-primary" data-action="add-item">＋ 添加条目</button>
        </div>

        ${c.outfit ? `
          <div class="cg-info-block" style="margin-bottom:10px;">
            <div class="cg-info-block-head">当前整套着装概览（同步自角色档案）</div>
            <div>${esc(c.outfit)}</div>
          </div>
        ` : ''}

        <div class="cg-cat-pills">
          ${INV_CATEGORIES.map(cat => {
            const cnt = cat.id === 'all' ? allList.length : (inv[cat.id]?.length || 0);
            return `<button class="cg-cat-pill${this.inventoryFilter === cat.id ? ' is-active' : ''}" data-cat="${cat.id}">${cat.label} (${cnt})</button>`;
          }).join('')}
        </div>

        ${filtered.length ? `
          <div class="cg-item-grid">
            ${filtered.map(it => `
              <div class="cg-item-card">
                <div class="cg-item-top">
                  <span class="cg-item-name">${esc(it.name)}</span>
                  <div class="cg-item-badges">
                    <span class="cg-badge cg-badge-cat">${catNames[it._cat]}</span>
                    ${it.qty > 1 ? `<span class="cg-badge">×${esc(it.qty)}</span>` : ''}
                    ${it.tag ? `<span class="cg-badge">${esc(it.tag)}</span>` : ''}
                    <button class="cg-item-del" data-del-cat="${it._cat}" data-del-id="${esc(it.id || it.name)}" title="删除">✕</button>
                  </div>
                </div>
                <div class="cg-item-desc">${it.desc ? esc(it.desc) : '<span class="cg-empty-text">暂无详细说明</span>'}</div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="cg-empty-state">
            此分类暂无记录。<br/>
            可点击右上角 <b>＋ 添加条目</b> 手动录入，或通过 MVU / 副 API 自动同步。
          </div>
        `}
      </div>
    `;

    cardEl.querySelectorAll('.cg-cat-pill').forEach(p => {
      p.addEventListener('click', () => {
        this.inventoryFilter = p.dataset.cat;
        this._fillInventoryCard(cardEl, c, index);
      });
    });

    cardEl.querySelector('[data-action="add-item"]')?.addEventListener('click', () => {
      this._openAddItemModal(c, () => this._fillInventoryCard(cardEl, c, index));
    });

    cardEl.querySelectorAll('.cg-item-del').forEach(btn => {
      btn.addEventListener('click', () => {
        const cat = btn.dataset.delCat;
        const id = btn.dataset.delId;
        c.inventory[cat] = (c.inventory[cat] || []).filter(x => (x.id || x.name) !== id);
        saveChatData(this.data);
        this._fillInventoryCard(cardEl, c, index);
      });
    });
  }

  // ---------- 堆叠卡片滑出窗口切页核心动画 ----------
  stepDeck(type, delta) {
    const list = type === 'archive' ? this.data.characters : this._getInventoryChars();
    if (list.length <= 1) return;
    const cur = type === 'archive' ? this.archiveIndex : this.inventoryIndex;
    const next = (cur + delta + list.length) % list.length;
    this.jumpDeck(type, next, delta > 0 ? 1 : -1);
  }

  jumpDeck(type, nextIndex, direction = 1) {
    if (this.isAnimatingDeck) return;
    const stage = this.overlay.querySelector('#cg-deck-stage');
    const oldCard = stage?.querySelector('#cg-active-card');
    if (!stage || !oldCard) return;

    const list = type === 'archive' ? this.data.characters : this._getInventoryChars();
    if (!list[nextIndex]) return;

    this.isAnimatingDeck = true;
    if (type === 'archive') this.archiveIndex = nextIndex;
    else this.inventoryIndex = nextIndex;

    const newCard = document.createElement('article');
    newCard.className = 'cg-deck-card';
    newCard.id = 'cg-active-card';
    if (type === 'archive') {
      this._fillArchiveCard(newCard, list[nextIndex], nextIndex);
    } else {
      this._fillInventoryCard(newCard, list[nextIndex], nextIndex);
    }

    oldCard.removeAttribute('id');

    if (direction >= 0) {
      // 下一张：当前前排卡片向左旋转滑出窗口，底层新卡片上浮就位
      stage.insertBefore(newCard, oldCard);
      newCard.classList.add('cg-rise-up');
      oldCard.classList.add('cg-slide-out-left');
    } else {
      // 上一张：新卡片从左侧窗外滑回牌堆顶部，当前卡片向右轻滑退场
      stage.appendChild(newCard);
      newCard.classList.add('cg-slide-in-left');
      oldCard.classList.add('cg-slide-out-right');
    }

    // 更新顶部角色条高亮与页码
    const stripId = type === 'archive' ? '#cg-archive-strip' : '#cg-inv-strip';
    this.overlay.querySelectorAll(`${stripId} .cg-char-pill`).forEach((p, idx) => {
      p.classList.toggle('is-active', idx === nextIndex);
      if (idx === nextIndex) p.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    });
    const counter = this.overlay.querySelector('#cg-deck-counter');
    if (counter) counter.textContent = `第 ${nextIndex + 1} / ${list.length} 张`;

    setTimeout(() => {
      oldCard.remove();
      newCard.classList.remove('cg-rise-up', 'cg-slide-in-left');
      this.isAnimatingDeck = false;
    }, 430);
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
      const t = e.changedTouches[0];
      const dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (Math.abs(dx) > 58 && Math.abs(dx) > Math.abs(dy) * 1.45) {
        this.stepDeck(type, dx < 0 ? 1 : -1);
      }
    }, { passive: true });
  }

  _renderCharPill(c, isActive, idx) {
    const monogram = (c.name || '?').slice(0, 1);
    return `
      <button class="cg-char-pill${isActive ? ' is-active' : ''}" data-idx="${idx}">
        <span class="cg-pill-avatar">
          ${c.avatar ? `<img src="${esc(c.avatar)}" alt=""/>` : esc(monogram)}
        </span>
        <span>${c.isUser ? `✦ ${esc(c.name)}` : esc(c.name)}</span>
      </button>
    `;
  }

  // =========================================================================
  // TAB 3: 羁绊星图（纯中间 3D 交互星海，去掉参考视频顶部杂乱窗口！）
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
          <div class="cg-starmap-hint">拖拽旋转 · 滚轮/双指缩放 · 点击角色星核聚焦观察 · 点空白处返回全星图</div>
        </div>
        <section class="cg-bond-panel" id="cg-bond-detail"></section>
      </div>
    `;

    const canvas = container.querySelector('#cg-starmap-canvas');
    this.starMap = new BondStarMap(canvas, {
      onSelectCharacter: (charId) => {
        this.starSelectedId = charId;
        this._renderBondDetail(container.querySelector('#cg-bond-detail'));
      },
    });
    this.starMap.setData(this.data.characters, this.starSelectedId);
    this._renderBondDetail(container.querySelector('#cg-bond-detail'));
  }

  _renderBondDetail(panelEl) {
    if (!panelEl) return;
    const chars = this.data.characters;
    const active = chars.find(c => c.id === this.starSelectedId) || chars[0];

    if (!active) {
      panelEl.innerHTML = '<div class="cg-empty-state">暂无角色星辰数据</div>';
      return;
    }

    const isOverview = !this.starSelectedId;
    const monogram = (active.name || '?').slice(0, 1);

    panelEl.innerHTML = `
      <div class="cg-bond-head">
        <div class="cg-bond-who">
          <div class="cg-bond-who-avatar">
            ${active.avatar ? `<img src="${esc(active.avatar)}" alt="${esc(active.name)}"/>` : esc(monogram)}
          </div>
          <div>
            <div style="font-weight:700;color:var(--cg-gold);font-size:1.04em;">
              ${isOverview ? `全星海总览 · 当前预览「${esc(active.name)}」` : `${esc(active.name)} 的羁绊星轨`}
            </div>
            <div style="font-size:0.78em;color:var(--cg-text-muted);">
              已记录 ${active.bonds?.length || 0} 条关系 · 点击下方任意角色名可飞跃切换至该星核
            </div>
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <select class="cg-select" id="cg-star-char-select" style="width:auto;padding:4px 9px;font-size:0.82em;">
            ${chars.map(c => `<option value="${esc(c.id)}" ${c.id === active.id ? 'selected' : ''}>${c.isUser ? '✦ ' : ''}${esc(c.name)}</option>`).join('')}
          </select>
          <button class="cg-btn cg-btn-primary" id="cg-add-bond">＋ 添加关系</button>
        </div>
      </div>

      ${active.bonds?.length ? `
        <div class="cg-bond-list">
          ${active.bonds.map((b, idx) => `
            <div class="cg-bond-card">
              <div class="cg-bond-card-top">
                <button class="cg-bond-target-btn" data-fly-id="${esc(b.targetId || '')}" data-fly-name="${esc(b.targetName)}">
                  <span>✦</span>
                  <span>${esc(b.targetName)}</span>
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
                  <span class="cg-meter-num" style="color:var(--cg-love)">${b.affinity ?? 0}</span>
                </div>
                <div class="cg-meter-row">
                  <span class="cg-meter-label">恶感</span>
                  <div class="cg-meter-track"><div class="cg-meter-fill-hos" style="width:${Math.min(100, Math.max(0, b.hostility || 0))}%"></div></div>
                  <span class="cg-meter-num" style="color:var(--cg-enemy)">${b.hostility ?? 0}</span>
                </div>
              </div>
              <div class="cg-bond-comment">
                ${b.comment ? `「${esc(b.comment)}」` : '<span class="cg-empty-text">暂无心理评价或吐槽</span>'}
              </div>
            </div>
          `).join('')}
        </div>
      ` : `
        <div class="cg-empty-state" style="padding:20px 10px;">
          「${esc(active.name)}」尚未记录羁绊连线，可点击 <b>＋ 添加关系</b> 手动录入或同步剧情自动提取。
        </div>
      `}
    `;

    panelEl.querySelector('#cg-star-char-select')?.addEventListener('change', (e) => {
      this.starSelectedId = e.target.value;
      this.starMap?.focusNode(this.starSelectedId, true);
      this._renderBondDetail(panelEl);
    });

    panelEl.querySelector('#cg-add-bond')?.addEventListener('click', () => {
      this._openBondEditor(active, null, () => {
        this.starMap?.setData(this.data.characters, active.id);
        this._renderBondDetail(panelEl);
      });
    });

    panelEl.querySelectorAll('[data-fly-name]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = chars.find(c => c.id === btn.dataset.flyId || c.name === btn.dataset.flyName);
        if (target) {
          this.starSelectedId = target.id;
          this.starMap?.focusNode(target.id, true);
          this._renderBondDetail(panelEl);
        } else {
          showToast(`「${btn.dataset.flyName}」尚未建立独立角色星核`, false);
        }
      });
    });

    panelEl.querySelectorAll('[data-edit-bond]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.editBond);
        this._openBondEditor(active, idx, () => {
          this.starMap?.setData(this.data.characters, active.id);
          this._renderBondDetail(panelEl);
        });
      });
    });

    panelEl.querySelectorAll('[data-del-bond]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.delBond);
        active.bonds.splice(idx, 1);
        saveChatData(this.data);
        this.starMap?.setData(this.data.characters, active.id);
        this._renderBondDetail(panelEl);
      });
    });
  }

  // =========================================================================
  // TAB 4: 人物日记（仅在用户主动点击时生成，支持酸甜苦辣/心里话/回忆等自定义方向）
  // =========================================================================
  _renderDiaryTab(container) {
    const chars = this.data.characters;
    let active = chars.find(c => c.id === this.diaryCharId);
    if (!active) {
      active = chars[1] || chars[0];
      this.diaryCharId = active?.id || 'user';
    }

    const hasSubApi =
      this.settings.subApi?.baseUrl &&
      this.settings.subApi?.model &&
      (this.settings.subApi?.apiKey?.trim() || /localhost|127\.0\.0\.1/.test(this.settings.subApi.baseUrl));
    const engineHint = hasSubApi
      ? `将使用副 API（${this.settings.subApi.model}）`
      : isPreviewMode()
      ? '预览演示模式（内置示例生成）'
      : '将使用 SillyTavern 主 API';

    const diaries = [...(active?.diaries || [])].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));

    container.innerHTML = `
      <div class="cg-char-strip" id="cg-diary-strip">
        ${chars.map((c, i) => this._renderCharPill(c, c.id === active?.id, i)).join('')}
      </div>
      <div class="cg-scroll-pane">
        <div class="cg-diary-composer">
          <div style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:8px;">
            <div style="font-weight:700;color:var(--cg-gold);font-size:1.02em;">
              ✒ 为「${esc(active?.name || '')}」撰写私密日记
            </div>
            <span class="cg-badge">${esc(engineHint)}</span>
          </div>

          <div style="font-size:0.78em;color:var(--cg-text-muted);margin-bottom:4px;">
            选择情绪基调与方向（可多选，仅在你主动点击生成时触发）：
          </div>
          <div class="cg-mood-grid">
            ${DIARY_MOOD_PRESETS.map(m => `
              <button class="cg-mood-chip${this.diaryMoods.includes(m.id) ? ' is-selected' : ''}" data-mood="${m.id}" title="${esc(m.hint)}">${esc(m.label)}</button>
            `).join('')}
          </div>

          <div class="cg-form-grid">
            <div class="cg-field is-full">
              <label>自定义日记方向 / 指定事件 / 心理话题（选填）</label>
              <textarea class="cg-textarea" id="cg-diary-dir" rows="2" placeholder="例如：写今天雨夜避雨后的微妙心情，带点吃醋与口是心非的吐槽，或者回忆五年前第一次见面的场景...">${esc(this.diaryDirection)}</textarea>
            </div>
            <div class="cg-field">
              <label>剧情日期/天气落款（留空则自动推断）</label>
              <input class="cg-input" id="cg-diary-date" value="${esc(this.diaryDateLabel)}" placeholder="如：星历402年 · 霜降夜 · 小雪"/>
            </div>
            <div class="cg-field">
              <label>
                <span>目标字数</span>
                <strong id="cg-diary-wc-val" style="color:var(--cg-gold)">约 ${this.diaryWordCount} 字</strong>
              </label>
              <input class="cg-range" type="range" id="cg-diary-wc" min="250" max="1000" step="50" value="${this.diaryWordCount}"/>
            </div>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px;">
            <button class="cg-btn cg-btn-primary" id="cg-diary-gen" ${this.isDiaryGenerating ? 'disabled' : ''}>
              ${this.isDiaryGenerating ? '⏳ 正在落笔撰写中…' : '✦ 立即生成人物日记'}
            </button>
          </div>
        </div>

        <div class="cg-section-title">📖 已封存的日记（${diaries.length} 篇）</div>
        <div class="cg-diary-list">
          ${diaries.length ? diaries.map(d => {
            const moodTags = (d.moods || []).map(id => {
              const found = DIARY_MOOD_PRESETS.find(x => x.id === id);
              return found ? found.label : id;
            });
            return `
              <article class="cg-diary-entry">
                <div class="cg-diary-entry-head">
                  <div>
                    <h4 class="cg-diary-title">${d.pinned ? '📌 ' : ''}${esc(d.title)}</h4>
                    <div class="cg-diary-meta">
                      <span>${esc(d.dateLabel || d.createdAt)}</span>
                      <span>·</span>
                      <span>约 ${(d.content || '').replace(/\s/g, '').length} 字</span>
                      ${moodTags.map(t => `<span class="cg-badge">${esc(t)}</span>`).join('')}
                    </div>
                  </div>
                  <div style="display:flex;gap:5px;flex-shrink:0;">
                    <button class="cg-btn" data-pin-diary="${esc(d.id)}" title="${d.pinned ? '取消置顶' : '置顶'}">${d.pinned ? '取消置顶' : '置顶'}</button>
                    <button class="cg-btn" data-copy-diary="${esc(d.id)}" title="复制正文">复制</button>
                    <button class="cg-btn cg-btn-danger" data-del-diary="${esc(d.id)}" title="删除">删</button>
                  </div>
                </div>
                <div class="cg-diary-content">${esc(d.content)}</div>
              </article>
            `;
          }).join('') : `
            <div class="cg-empty-state">
              「${esc(active?.name || '')}」的日记本还是空白的。<br/>
              选好情绪方向后，点击上方 <b>✦ 立即生成人物日记</b> 即可翻开第一页。
            </div>
          `}
        </div>
      </div>
    `;

    container.querySelectorAll('#cg-diary-strip .cg-char-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        this.diaryCharId = chars[idx].id;
        this._renderDiaryTab(container);
      });
    });

    container.querySelectorAll('.cg-mood-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const id = chip.dataset.mood;
        if (this.diaryMoods.includes(id)) {
          this.diaryMoods = this.diaryMoods.filter(x => x !== id);
        } else {
          this.diaryMoods.push(id);
        }
        chip.classList.toggle('is-selected');
      });
    });

    const dirEl = container.querySelector('#cg-diary-dir');
    const dateEl = container.querySelector('#cg-diary-date');
    const wcEl = container.querySelector('#cg-diary-wc');
    const wcVal = container.querySelector('#cg-diary-wc-val');

    dirEl?.addEventListener('input', () => { this.diaryDirection = dirEl.value; });
    dateEl?.addEventListener('input', () => { this.diaryDateLabel = dateEl.value; });
    wcEl?.addEventListener('input', () => {
      this.diaryWordCount = Number(wcEl.value);
      if (wcVal) wcVal.textContent = `约 ${this.diaryWordCount} 字`;
    });

    container.querySelector('#cg-diary-gen')?.addEventListener('click', async () => {
      if (this.isDiaryGenerating || !active) return;
      this.isDiaryGenerating = true;
      this._renderDiaryTab(container);
      try {
        const entry = await generateCharacterDiary({
          character: active,
          moods: this.diaryMoods,
          direction: this.diaryDirection,
          wordCount: this.diaryWordCount,
          dateLabel: this.diaryDateLabel,
          settings: this.settings,
        });
        active.diaries = [entry, ...(active.diaries || [])];
        saveChatData(this.data);
        showToast(`已生成「${active.name}」的日记《${entry.title}》`);
      } catch (err) {
        console.error('[ChronicleGrimoire] 日记生成失败:', err);
        showToast(err.message || '日记生成失败', true, 3600);
      } finally {
        this.isDiaryGenerating = false;
        if (this.activeTab === 'diary') this._renderDiaryTab(container);
      }
    });

    container.querySelectorAll('[data-pin-diary]').forEach(btn => {
      btn.addEventListener('click', () => {
        const target = active.diaries.find(x => x.id === btn.dataset.pinDiary);
        if (target) {
          target.pinned = !target.pinned;
          saveChatData(this.data);
          this._renderDiaryTab(container);
        }
      });
    });

    container.querySelectorAll('[data-copy-diary]').forEach(btn => {
      btn.addEventListener('click', async () => {
        const target = active.diaries.find(x => x.id === btn.dataset.copyDiary);
        if (!target) return;
        const text = `《${target.title}》\n${target.dateLabel}\n\n${target.content}`;
        try {
          await navigator.clipboard.writeText(text);
          showToast('已复制日记到剪贴板');
        } catch (_) {
          showToast('复制失败，请手动选中文本', true);
        }
      });
    });

    container.querySelectorAll('[data-del-diary]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (!confirm('确定删除这篇日记吗？')) return;
        active.diaries = active.diaries.filter(x => x.id !== btn.dataset.delDiary);
        saveChatData(this.data);
        this._renderDiaryTab(container);
      });
    });
  }

  // =========================================================================
  // TAB 5: 设置中心（字体/大小/美化/悬浮书特效/MVU vs 副API/数据源/备份）
  // =========================================================================
  _renderSettingsTab(container) {
    const s = this.settings;
    const themes = [
      { id: 'sapphire',  name: '星辉典籍', dot: 'linear-gradient(135deg,#275da5,#e6c98e)' },
      { id: 'parchment', name: '羊皮古卷', dot: 'linear-gradient(135deg,#f3ead8,#8c632b)' },
      { id: 'crimson',   name: '绯夜秘录', dot: 'linear-gradient(135deg,#5e192d,#ebd09c)' },
      { id: 'moonlight', name: '月影琉璃', dot: 'linear-gradient(135deg,#3f367a,#dfd8ff)' },
    ];

    container.innerHTML = `
      <div class="cg-scroll-pane">
        <div class="cg-settings-grid">

          <!-- 1. 记录模式与数据源 -->
          <section class="cg-settings-card">
            <h3>◈ 记录模式与检索数据源</h3>
            <div class="cg-form-grid">
              <div class="cg-field">
                <label>记录引擎模式</label>
                <select class="cg-select" id="set-recordMode">
                  <option value="mvu" ${s.recordMode === 'mvu' ? 'selected' : ''}>MVU 变量模式（读取主模型 MVU/标签）</option>
                  <option value="sub_api" ${s.recordMode === 'sub_api' ? 'selected' : ''}>副 API 精准检索模式</option>
                  <option value="hybrid" ${s.recordMode === 'hybrid' ? 'selected' : ''}>混合模式（优先 MVU + 支持副 API 精准检索）</option>
                </select>
              </div>
              <div class="cg-field">
                <label>物品记录范围</label>
                <select class="cg-select" id="set-inventoryScope">
                  <option value="all" ${s.inventoryScope === 'all' ? 'selected' : ''}>全角色记录（含服饰/物品/道具/技能）</option>
                  <option value="user_only" ${s.inventoryScope === 'user_only' ? 'selected' : ''}>仅记录 {{user}}</option>
                </select>
              </div>
              <div class="cg-field">
                <label>
                  <span>读取最近聊天层数</span>
                  <strong id="lbl-historyDepth" style="color:var(--cg-gold)">${s.historyDepth} 层</strong>
                </label>
                <input class="cg-range" type="range" id="set-historyDepth" min="2" max="40" step="1" value="${s.historyDepth}"/>
              </div>
              <div class="cg-field" style="justify-content:flex-end;">
                <label class="cg-check">
                  <input type="checkbox" id="set-autoRecord" ${s.autoRecord ? 'checked' : ''}/>
                  <span>AI 每次回复后自动记录更新</span>
                </label>
              </div>
              <div class="cg-field is-full">
                <label>启用检索的数据源</label>
                <div class="cg-check-row">
                  <label class="cg-check"><input type="checkbox" id="src-charCard" ${s.sources.charCard ? 'checked' : ''}/>角色卡设定</label>
                  <label class="cg-check"><input type="checkbox" id="src-chatBody" ${s.sources.chatBody ? 'checked' : ''}/>聊天正文</label>
                  <label class="cg-check"><input type="checkbox" id="src-cot" ${s.sources.cot ? 'checked' : ''}/>思维链 (CoT / reasoning)</label>
                  <label class="cg-check"><input type="checkbox" id="src-worldInfo" ${s.sources.worldInfo ? 'checked' : ''}/>世界书 (World Info)</label>
                  <label class="cg-check"><input type="checkbox" id="src-persona" ${s.sources.persona ? 'checked' : ''}/>{{user}} 人设设定</label>
                </div>
              </div>
            </div>
          </section>

          <!-- 2. 副 API 配置 -->
          <section class="cg-settings-card">
            <h3>✦ 副 API 精准检索配置（OpenAI 兼容接口）</h3>
            <div class="cg-form-grid">
              <div class="cg-field is-full">
                <label>Base URL（支持中转站、DeepSeek、Gemini 兼容端点、本地 Ollama）</label>
                <input class="cg-input" id="sub-baseUrl" value="${esc(s.subApi.baseUrl)}" placeholder="https://api.openai.com/v1"/>
              </div>
              <div class="cg-field">
                <label>API Key</label>
                <div class="cg-inline-row">
                  <input class="cg-input" type="password" id="sub-apiKey" value="${esc(s.subApi.apiKey)}" placeholder="sk-..."/>
                  <button class="cg-btn" id="sub-toggle-key" type="button">显隐</button>
                </div>
              </div>
              <div class="cg-field">
                <label>模型名称</label>
                <div class="cg-inline-row">
                  <input class="cg-input" id="sub-model" list="cg-model-datalist" value="${esc(s.subApi.model)}" placeholder="如 gpt-4o-mini / deepseek-chat"/>
                  <datalist id="cg-model-datalist"></datalist>
                  <button class="cg-btn" id="sub-fetch-models" type="button">拉取</button>
                </div>
              </div>
              <div class="cg-field">
                <label><span>Temperature</span><strong id="lbl-subTemp" style="color:var(--cg-gold)">${s.subApi.temperature}</strong></label>
                <input class="cg-range" type="range" id="sub-temperature" min="0" max="1" step="0.05" value="${s.subApi.temperature}"/>
              </div>
              <div class="cg-field">
                <label>Max Tokens</label>
                <input class="cg-input" type="number" id="sub-maxTokens" min="512" max="16000" step="100" value="${s.subApi.maxTokens}"/>
              </div>
              <div class="cg-field is-full">
                <div class="cg-inline-row" style="flex-wrap:wrap;">
                  <button class="cg-btn cg-btn-primary" id="sub-run-now" type="button">↻ 立即用副 API 全量检索</button>
                  <button class="cg-btn" id="sub-test-conn" type="button">测试连接</button>
                </div>
              </div>
              <div class="cg-field is-full">
                <details class="cg-details">
                  <summary>高级：自定义副 API 提取提示词</summary>
                  <textarea class="cg-textarea" id="sub-sysPrompt" rows="7" style="margin-top:6px;">${esc(s.subApi.customSystemPrompt)}</textarea>
                  <div style="margin-top:6px;">
                    <button class="cg-btn" id="sub-reset-prompt" type="button">恢复默认提取提示词</button>
                  </div>
                </details>
              </div>
            </div>
          </section>

          <!-- 3. MVU 规则设置 -->
          <section class="cg-settings-card">
            <h3>❖ MVU 变量兼容与提示词注入</h3>
            <div class="cg-form-grid">
              <div class="cg-field">
                <label>MVU 变量路径（兼容 stat_data）</label>
                <input class="cg-input" id="mvu-path" value="${esc(s.mvuPath)}" placeholder="stat_data.grimoire"/>
              </div>
              <div class="cg-field">
                <label>提示词注入深度（距末尾消息层数）</label>
                <input class="cg-input" type="number" id="mvu-depth" min="0" max="20" value="${s.mvuInjectDepth}"/>
              </div>
              <div class="cg-field is-full">
                <div class="cg-inline-row" style="justify-content:space-between;flex-wrap:wrap;">
                  <label class="cg-check">
                    <input type="checkbox" id="mvu-autoInject" ${s.mvuAutoInject ? 'checked' : ''}/>
                    <span>自动向主提示词注入 MVU 更新规范（开启后主模型会在回复末尾自动输出增量更新）</span>
                  </label>
                  <button class="cg-btn" id="mvu-copy-rule" type="button">📋 一键复制 MVU 规范提示词</button>
                </div>
              </div>
              <div class="cg-field is-full">
                <details class="cg-details">
                  <summary>查看 / 编辑 MVU 注入提示词</summary>
                  <textarea class="cg-textarea" id="mvu-rulePrompt" rows="7" style="margin-top:6px;">${esc(s.mvuRulePrompt)}</textarea>
                  <div style="margin-top:6px;">
                    <button class="cg-btn" id="mvu-reset-rule" type="button">恢复默认 MVU 规范</button>
                  </div>
                </details>
              </div>
            </div>
          </section>

          <!-- 4. 外观美化与悬浮书特效 -->
          <section class="cg-settings-card">
            <h3>✧ 外观美化、字体与悬浮书特效</h3>
            <div class="cg-form-grid">
              <div class="cg-field is-full">
                <label>典籍主题配色</label>
                <div class="cg-theme-swatches">
                  ${themes.map(t => `
                    <button type="button" class="cg-swatch${s.theme === t.id ? ' is-active' : ''}" data-theme="${t.id}">
                      <span class="cg-swatch-dot" style="background:${t.dot}"></span>
                      <span>${t.name}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
              <div class="cg-field">
                <label>字体风格</label>
                <select class="cg-select" id="ui-fontFamily">
                  <option value="serif" ${s.fontFamily === 'serif' ? 'selected' : ''}>典雅宋体 / 衬线</option>
                  <option value="kai" ${s.fontFamily === 'kai' ? 'selected' : ''}>温润楷体 / 手账感</option>
                  <option value="sans" ${s.fontFamily === 'sans' ? 'selected' : ''}>现代黑体 / 清晰</option>
                  <option value="system" ${s.fontFamily === 'system' ? 'selected' : ''}>系统默认</option>
                  <option value="custom" ${s.fontFamily === 'custom' ? 'selected' : ''}>自定义字体名</option>
                </select>
              </div>
              <div class="cg-field">
                <label>自定义字体名（选“自定义”时生效）</label>
                <input class="cg-input" id="ui-customFont" value="${esc(s.customFont)}" placeholder="例如：LXGW WenKai, serif"/>
              </div>
              <div class="cg-field">
                <label><span>全局字号</span><strong id="lbl-fontSize" style="color:var(--cg-gold)">${s.fontSize}px</strong></label>
                <input class="cg-range" type="range" id="ui-fontSize" min="12" max="20" step="0.5" value="${s.fontSize}"/>
              </div>
              <div class="cg-field">
                <label><span>窗口缩放比例</span><strong id="lbl-panelScale" style="color:var(--cg-gold)">${s.panelScale}%</strong></label>
                <input class="cg-range" type="range" id="ui-panelScale" min="75" max="115" step="1" value="${s.panelScale}"/>
              </div>
              <div class="cg-field">
                <label><span>窗口最大宽度</span><strong id="lbl-panelWidth" style="color:var(--cg-gold)">${s.panelWidth}px</strong></label>
                <input class="cg-range" type="range" id="ui-panelWidth" min="680" max="1220" step="20" value="${s.panelWidth}"/>
              </div>
              <div class="cg-field">
                <label><span>悬浮书尺寸</span><strong id="lbl-bookSize" style="color:var(--cg-gold)">${s.bookSize}px</strong></label>
                <input class="cg-range" type="range" id="ui-bookSize" min="56" max="136" step="2" value="${s.bookSize}"/>
              </div>
              <div class="cg-field">
                <label><span>自动翻页间隔</span><strong id="lbl-flipInterval" style="color:var(--cg-gold)">${s.flipInterval} 秒</strong></label>
                <input class="cg-range" type="range" id="ui-flipInterval" min="1.5" max="8" step="0.5" value="${s.flipInterval}"/>
              </div>
              <div class="cg-field" style="justify-content:flex-end;">
                <div class="cg-check-row">
                  <label class="cg-check"><input type="checkbox" id="ui-bookFloat" ${s.bookFloat ? 'checked' : ''}/>漂浮动画</label>
                  <label class="cg-check"><input type="checkbox" id="ui-bookAutoFlip" ${s.bookAutoFlip ? 'checked' : ''}/>自动翻页</label>
                  <label class="cg-check"><input type="checkbox" id="ui-bookGlow" ${s.bookGlow ? 'checked' : ''}/>星辉光效</label>
                </div>
              </div>
              <div class="cg-field is-full">
                <div class="cg-inline-row" style="flex-wrap:wrap;">
                  <button class="cg-btn" id="ui-upload-cover" type="button">🖼 自定义书封底图</button>
                  ${s.customCoverUrl ? '<button class="cg-btn" id="ui-clear-cover" type="button">恢复默认纯净蓝金封皮</button>' : ''}
                  <button class="cg-btn" id="ui-reset-pos" type="button">↺ 重置悬浮书位置</button>
                </div>
              </div>
            </div>
          </section>

          <!-- 5. 数据备份与管理 -->
          <section class="cg-settings-card">
            <h3>📦 数据管理与备份</h3>
            <div class="cg-inline-row" style="flex-wrap:wrap;">
              <button class="cg-btn" id="data-export" type="button">⬇ 导出当前记录册 JSON</button>
              <button class="cg-btn" id="data-import" type="button">⬆ 导入记录册 JSON</button>
              <button class="cg-btn" id="data-demo" type="button">✦ 载入演示角色数据</button>
              <button class="cg-btn cg-btn-danger" id="data-clear" type="button">🗑 重置当前聊天记录</button>
            </div>
          </section>

        </div>
      </div>
    `;

    const bind = (id, ev, fn) => container.querySelector(id)?.addEventListener(ev, fn);
    const persist = () => {
      saveSettings(this.settings);
      this._applyThemeAndTypography();
      this._updateHeaderMeta();
    };

    // 模式与数据源
    bind('#set-recordMode', 'change', (e) => {
      this.settings.recordMode = e.target.value;
      syncMVUPromptInjection(this.settings);
      persist();
    });
    bind('#set-inventoryScope', 'change', (e) => {
      this.settings.inventoryScope = e.target.value;
      persist();
    });
    bind('#set-historyDepth', 'input', (e) => {
      this.settings.historyDepth = Number(e.target.value);
      container.querySelector('#lbl-historyDepth').textContent = `${this.settings.historyDepth} 层`;
      persist();
    });
    bind('#set-autoRecord', 'change', (e) => { this.settings.autoRecord = e.target.checked; persist(); });
    for (const key of ['charCard', 'chatBody', 'cot', 'worldInfo', 'persona']) {
      bind(`#src-${key}`, 'change', (e) => { this.settings.sources[key] = e.target.checked; persist(); });
    }

    // 副 API
    bind('#sub-baseUrl', 'input', (e) => { this.settings.subApi.baseUrl = e.target.value; persist(); });
    bind('#sub-apiKey', 'input', (e) => { this.settings.subApi.apiKey = e.target.value; persist(); });
    bind('#sub-toggle-key', 'click', () => {
      const inp = container.querySelector('#sub-apiKey');
      inp.type = inp.type === 'password' ? 'text' : 'password';
    });
    bind('#sub-model', 'input', (e) => { this.settings.subApi.model = e.target.value; persist(); });
    bind('#sub-temperature', 'input', (e) => {
      this.settings.subApi.temperature = Number(e.target.value);
      container.querySelector('#lbl-subTemp').textContent = String(this.settings.subApi.temperature);
      persist();
    });
    bind('#sub-maxTokens', 'change', (e) => { this.settings.subApi.maxTokens = Number(e.target.value) || 2800; persist(); });
    bind('#sub-sysPrompt', 'input', (e) => { this.settings.subApi.customSystemPrompt = e.target.value; persist(); });
    bind('#sub-reset-prompt', 'click', () => {
      this.settings.subApi.customSystemPrompt = DEFAULT_SUB_API_SYSTEM_PROMPT;
      container.querySelector('#sub-sysPrompt').value = DEFAULT_SUB_API_SYSTEM_PROMPT;
      persist();
      showToast('已恢复默认提取提示词');
    });
    bind('#sub-fetch-models', 'click', async () => {
      try {
        showToast('正在拉取模型列表…');
        const list = await fetchSubApiModels(this.settings.subApi);
        const dl = container.querySelector('#cg-model-datalist');
        dl.innerHTML = list.map(m => `<option value="${esc(m)}"></option>`).join('');
        showToast(`拉取成功，共 ${list.length} 个模型（点击输入框下拉选择）`);
      } catch (err) {
        showToast(err.message || '拉取模型失败', true);
      }
    });
    bind('#sub-test-conn', 'click', async () => {
      try {
        showToast('正在测试副 API 连接…');
        const list = await fetchSubApiModels(this.settings.subApi);
        showToast(`连接成功！可用模型数：${list.length}`);
      } catch (err) {
        showToast(`连接失败：${err.message}`, true, 3600);
      }
    });
    bind('#sub-run-now', 'click', () => {
      const prevMode = this.settings.recordMode;
      this.settings.recordMode = 'sub_api';
      this.triggerSync('manual').finally(() => {
        this.settings.recordMode = prevMode;
        this._updateHeaderMeta();
      });
    });

    // MVU
    bind('#mvu-path', 'input', (e) => { this.settings.mvuPath = e.target.value; persist(); });
    bind('#mvu-depth', 'change', (e) => {
      this.settings.mvuInjectDepth = Number(e.target.value) || 0;
      syncMVUPromptInjection(this.settings);
      persist();
    });
    bind('#mvu-autoInject', 'change', (e) => {
      this.settings.mvuAutoInject = e.target.checked;
      syncMVUPromptInjection(this.settings);
      persist();
      showToast(e.target.checked ? '已开启 MVU 提示词自动注入' : '已关闭 MVU 自动注入');
    });
    bind('#mvu-rulePrompt', 'input', (e) => {
      this.settings.mvuRulePrompt = e.target.value;
      syncMVUPromptInjection(this.settings);
      persist();
    });
    bind('#mvu-reset-rule', 'click', () => {
      this.settings.mvuRulePrompt = DEFAULT_MVU_RULE_PROMPT;
      container.querySelector('#mvu-rulePrompt').value = DEFAULT_MVU_RULE_PROMPT;
      syncMVUPromptInjection(this.settings);
      persist();
      showToast('已恢复默认 MVU 规范');
    });
    bind('#mvu-copy-rule', 'click', async () => {
      try {
        await navigator.clipboard.writeText(this.settings.mvuRulePrompt || DEFAULT_MVU_RULE_PROMPT);
        showToast('已复制 MVU 规范提示词，可粘贴到预设或世界书');
      } catch (_) {
        showToast('复制失败，请展开文本框手动复制', true);
      }
    });

    // 外观与悬浮书
    container.querySelectorAll('.cg-swatch').forEach(btn => {
      btn.addEventListener('click', () => {
        this.settings.theme = btn.dataset.theme;
        container.querySelectorAll('.cg-swatch').forEach(x => x.classList.toggle('is-active', x === btn));
        persist();
      });
    });
    bind('#ui-fontFamily', 'change', (e) => { this.settings.fontFamily = e.target.value; persist(); });
    bind('#ui-customFont', 'input', (e) => { this.settings.customFont = e.target.value; persist(); });
    bind('#ui-fontSize', 'input', (e) => {
      this.settings.fontSize = Number(e.target.value);
      container.querySelector('#lbl-fontSize').textContent = `${this.settings.fontSize}px`;
      persist();
    });
    bind('#ui-panelScale', 'input', (e) => {
      this.settings.panelScale = Number(e.target.value);
      container.querySelector('#lbl-panelScale').textContent = `${this.settings.panelScale}%`;
      persist();
    });
    bind('#ui-panelWidth', 'input', (e) => {
      this.settings.panelWidth = Number(e.target.value);
      container.querySelector('#lbl-panelWidth').textContent = `${this.settings.panelWidth}px`;
      persist();
    });
    bind('#ui-bookSize', 'input', (e) => {
      this.settings.bookSize = Number(e.target.value);
      container.querySelector('#lbl-bookSize').textContent = `${this.settings.bookSize}px`;
      persist();
    });
    bind('#ui-flipInterval', 'input', (e) => {
      this.settings.flipInterval = Number(e.target.value);
      container.querySelector('#lbl-flipInterval').textContent = `${this.settings.flipInterval} 秒`;
      persist();
    });
    bind('#ui-bookFloat', 'change', (e) => { this.settings.bookFloat = e.target.checked; persist(); });
    bind('#ui-bookAutoFlip', 'change', (e) => { this.settings.bookAutoFlip = e.target.checked; persist(); });
    bind('#ui-bookGlow', 'change', (e) => { this.settings.bookGlow = e.target.checked; persist(); });
    bind('#ui-upload-cover', 'click', () => {
      this._pickImageFile((dataUrl) => {
        this.settings.customCoverUrl = dataUrl;
        persist();
        this._renderSettingsTab(container);
        showToast('已更新悬浮书封皮底图');
      });
    });
    bind('#ui-clear-cover', 'click', () => {
      this.settings.customCoverUrl = '';
      persist();
      this._renderSettingsTab(container);
      showToast('已恢复默认纯净蓝金封皮');
    });
    bind('#ui-reset-pos', 'click', () => {
      this.settings.bookPos = null;
      this.settings.bookPosMobile = null;
      this.settings.bookPosDesktop = null;
      persist();
      showToast('已重置悬浮书位置');
    });

    // 数据管理
    bind('#data-export', 'click', () => {
      const blob = new Blob([JSON.stringify(this.data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chronicle-grimoire-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('已导出记录册 JSON');
    });
    bind('#data-import', 'click', () => {
      const inp = document.createElement('input');
      inp.type = 'file';
      inp.accept = '.json,application/json';
      inp.onchange = async () => {
        const file = inp.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          if (!Array.isArray(parsed?.characters)) throw new Error('JSON 中缺少 characters 数组');
          this.data = parsed;
          ensureUserFirstAndNormalized(this.data);
          saveChatData(this.data);
          this.archiveIndex = 0;
          this.inventoryIndex = 0;
          this.starSelectedId = this.data.characters[0]?.id || null;
          showToast(`导入成功，共 ${this.data.characters.length} 位角色`);
          this.render();
        } catch (err) {
          showToast(`导入失败：${err.message}`, true);
        }
      };
      inp.click();
    });
    bind('#data-demo', 'click', () => {
      if (!confirm('载入演示角色数据会覆盖当前聊天的记录册，确定继续吗？')) return;
      const ctx = getSTContext();
      this.data = createDemoData(ctx?.name1 || '林澈');
      saveChatData(this.data);
      this.archiveIndex = 0;
      this.inventoryIndex = 0;
      this.starSelectedId = this.data.characters[0]?.id || null;
      this.diaryCharId = this.data.characters[1]?.id || 'user';
      showToast('已载入 5 位演示角色与完整羁绊星图');
      this.setTab('archive');
    });
    bind('#data-clear', 'click', () => {
      if (!confirm('确定清空并重置当前聊天的记录册吗？此操作不可撤销。')) return;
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
  _openSubModal({ title, bodyHtml, onSave }) {
    this._closeSubModal();
    const bd = document.createElement('div');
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
          <button class="cg-btn cg-btn-primary" data-save>保存</button>
        </div>
      </div>
    `;
    document.body.appendChild(bd);
    this.subModal = bd;
    bd.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => this._closeSubModal()));
    bd.addEventListener('click', (e) => { if (e.target === bd) this._closeSubModal(); });
    bd.querySelector('[data-save]').addEventListener('click', () => {
      if (onSave(bd) !== false) this._closeSubModal();
    });
    return bd;
  }

  _closeSubModal() {
    if (this.subModal) {
      this.subModal.remove();
      this.subModal = null;
    }
  }

  _openCharacterEditor(existingChar) {
    const isNew = !existingChar;
    const c = existingChar || createEmptyCharacter({ gender: '女' });

    const bd = this._openSubModal({
      title: isNew ? '新建角色档案卡' : `编辑「${c.name}」的档案`,
      bodyHtml: `
        <div class="cg-form-grid">
          <div class="cg-field"><label>姓名 *</label><input class="cg-input" name="name" value="${esc(c.name)}"/></div>
          <div class="cg-field"><label>身份 / 称号</label><input class="cg-input" name="title" value="${esc(c.title)}"/></div>
          <div class="cg-field">
            <label>性别（动态切换身体档案字段）</label>
            <select class="cg-select" name="gender" id="ed-gender">
              <option value="女" ${c.gender === '女' ? 'selected' : ''}>女</option>
              <option value="男" ${c.gender === '男' ? 'selected' : ''}>男</option>
              <option value="其他" ${c.gender !== '女' && c.gender !== '男' ? 'selected' : ''}>其他（显示全部字段）</option>
            </select>
          </div>
          <div class="cg-field"><label>年龄</label><input class="cg-input" name="age" value="${esc(c.age)}"/></div>
          <div class="cg-field"><label>身高</label><input class="cg-input" name="height" value="${esc(c.height)}"/></div>
          <div class="cg-field"><label>种族</label><input class="cg-input" name="race" value="${esc(c.race)}"/></div>
          <div class="cg-field is-full"><label>星图星辰主色</label><input class="cg-input" type="color" name="accentColor" value="${esc(c.accentColor || '#8fcfff')}" style="height:36px;padding:3px;"/></div>
          <div class="cg-field is-full"><label>性格</label><input class="cg-input" name="personality" value="${esc(c.personality)}"/></div>
          <div class="cg-field is-full"><label>心里话</label><textarea class="cg-textarea" name="innerThoughts" rows="2">${esc(c.innerThoughts)}</textarea></div>
          <div class="cg-field is-full"><label>穿着服饰</label><textarea class="cg-textarea" name="outfit" rows="2">${esc(c.outfit)}</textarea></div>
          <div class="cg-field is-full"><label>背景故事</label><textarea class="cg-textarea" name="background" rows="2">${esc(c.background)}</textarea></div>
          <div class="cg-field is-full"><label>人物关系概览</label><textarea class="cg-textarea" name="relationsSummary" rows="2">${esc(c.relationsSummary)}</textarea></div>

          <div class="cg-field is-full"><div class="cg-section-title" style="margin:6px 0 2px;">✧ 身体档案</div></div>
          <div class="cg-field is-full"><label>脸 / 面容</label><input class="cg-input" name="b_face" value="${esc(c.body?.face)}"/></div>
          <div class="cg-field is-full"><label>身材</label><input class="cg-input" name="b_physique" value="${esc(c.body?.physique)}"/></div>
          <div class="cg-field is-full" data-g="male"><label>鸡巴</label><input class="cg-input" name="b_penis" value="${esc(c.body?.penis)}"/></div>
          <div class="cg-field" data-g="female"><label>足部</label><input class="cg-input" name="b_feet" value="${esc(c.body?.feet)}"/></div>
          <div class="cg-field" data-g="female"><label>胸部</label><input class="cg-input" name="b_breasts" value="${esc(c.body?.breasts)}"/></div>
          <div class="cg-field" data-g="female"><label>臀部</label><input class="cg-input" name="b_hips" value="${esc(c.body?.hips)}"/></div>
          <div class="cg-field" data-g="female"><label>穴</label><input class="cg-input" name="b_vagina" value="${esc(c.body?.vagina)}"/></div>
          <div class="cg-field is-full"><label>生理状态</label><input class="cg-input" name="b_physiology" value="${esc(c.body?.physiology)}"/></div>
        </div>
      `,
      onSave: (modal) => {
        const val = (n) => modal.querySelector(`[name="${n}"]`)?.value.trim() || '';
        const name = val('name');
        if (!name) {
          showToast('角色姓名不能为空', true);
          return false;
        }
        c.name = name;
        c.title = val('title');
        c.gender = val('gender');
        c.age = val('age');
        c.height = val('height');
        c.race = val('race');
        c.accentColor = val('accentColor');
        c.personality = val('personality');
        c.innerThoughts = val('innerThoughts');
        c.outfit = val('outfit');
        c.background = val('background');
        c.relationsSummary = val('relationsSummary');
        c.body = {
          face: val('b_face'),
          physique: val('b_physique'),
          penis: val('b_penis'),
          breasts: val('b_breasts'),
          hips: val('b_hips'),
          feet: val('b_feet'),
          vagina: val('b_vagina'),
          physiology: val('b_physiology'),
        };
        c.updatedAt = Date.now();
        if (isNew) {
          this.data.characters.push(c);
          this.archiveIndex = this.data.characters.length - 1;
        }
        saveChatData(this.data);
        this.render();
        showToast(isNew ? `已新建角色「${c.name}」` : `已保存「${c.name}」`);
      },
    });

    const syncGenderFields = () => {
      const g = bd.querySelector('#ed-gender').value;
      bd.querySelectorAll('[data-g="male"]').forEach(el => { el.style.display = (g === '男' || g === '其他') ? '' : 'none'; });
      bd.querySelectorAll('[data-g="female"]').forEach(el => { el.style.display = (g === '女' || g === '其他') ? '' : 'none'; });
    };
    bd.querySelector('#ed-gender').addEventListener('change', syncGenderFields);
    syncGenderFields();
  }

  _openAddItemModal(charObj, onDone) {
    this._openSubModal({
      title: `为「${charObj.name}」添加记录`,
      bodyHtml: `
        <div class="cg-form-grid">
          <div class="cg-field">
            <label>分类</label>
            <select class="cg-select" name="cat">
              <option value="clothing">穿着服饰</option>
              <option value="items" selected>随身物品</option>
              <option value="props">特殊道具</option>
              <option value="skills">持有技能</option>
            </select>
          </div>
          <div class="cg-field"><label>数量</label><input class="cg-input" type="number" name="qty" min="1" value="1"/></div>
          <div class="cg-field"><label>名称 *</label><input class="cg-input" name="name" placeholder="如：银月星盘"/></div>
          <div class="cg-field"><label>状态/标签</label><input class="cg-input" name="tag" placeholder="如：穿戴中 / 精通 / 稀有"/></div>
          <div class="cg-field is-full"><label>详细说明</label><textarea class="cg-textarea" name="desc" rows="3" placeholder="外观、来历、效果或附魔细节..."></textarea></div>
        </div>
      `,
      onSave: (modal) => {
        const val = (n) => modal.querySelector(`[name="${n}"]`)?.value.trim() || '';
        const name = val('name');
        if (!name) { showToast('名称不能为空', true); return false; }
        const cat = val('cat');
        charObj.inventory[cat] = charObj.inventory[cat] || [];
        charObj.inventory[cat].push({
          id: `it_${Date.now().toString(36)}`,
          name,
          qty: Math.max(1, Number(val('qty')) || 1),
          tag: val('tag'),
          desc: val('desc'),
        });
        saveChatData(this.data);
        onDone?.();
        showToast(`已添加「${name}」`);
      },
    });
  }

  _openBondEditor(charObj, editIdx, onDone) {
    const isEdit = editIdx !== null && editIdx !== undefined;
    const b = isEdit ? charObj.bonds[editIdx] : {
      targetId: '',
      targetName: '',
      relation: '',
      category: 'friend',
      affinity: 50,
      hostility: 0,
      comment: '',
    };
    const others = this.data.characters.filter(c => c.id !== charObj.id);

    const bd = this._openSubModal({
      title: isEdit ? `编辑「${charObj.name} → ${b.targetName}」的关系` : `为「${charObj.name}」添加羁绊`,
      bodyHtml: `
        <div class="cg-form-grid">
          <div class="cg-field">
            <label>目标角色 *</label>
            <input class="cg-input" name="targetName" list="cg-bond-targets" value="${esc(b.targetName)}" placeholder="选择已有角色或输入新名字"/>
            <datalist id="cg-bond-targets">
              ${others.map(o => `<option value="${esc(o.name)}"></option>`).join('')}
            </datalist>
          </div>
          <div class="cg-field">
            <label>星线性质</label>
            <select class="cg-select" name="category">
              <option value="love" ${b.category === 'love' ? 'selected' : ''}>爱慕 / 夫妻 / 暧昧（粉金）</option>
              <option value="friend" ${b.category === 'friend' ? 'selected' : ''}>友好 / 亲人 / 盟友（星蓝）</option>
              <option value="complex" ${b.category === 'complex' ? 'selected' : ''}>复杂 / 爱恨交织（鎏金）</option>
              <option value="enemy" ${b.category === 'enemy' ? 'selected' : ''}>敌对 / 仇敌 / 厌恶（绯红）</option>
              <option value="neutral" ${b.category === 'neutral' ? 'selected' : ''}>中立 / 熟识 / 陌生（银白）</option>
            </select>
          </div>
          <div class="cg-field is-full">
            <label>现实关系标签 *</label>
            <input class="cg-input" name="relation" value="${esc(b.relation)}" placeholder="如：夫妻、青梅竹马、仇敌、上下级、主仆"/>
          </div>
          <div class="cg-field">
            <label><span>好感度</span><strong id="ed-aff-lbl" style="color:var(--cg-love)">${b.affinity}</strong></label>
            <input class="cg-range" type="range" name="affinity" min="0" max="100" value="${b.affinity}"/>
          </div>
          <div class="cg-field">
            <label><span>恶感度</span><strong id="ed-hos-lbl" style="color:var(--cg-enemy)">${b.hostility}</strong></label>
            <input class="cg-range" type="range" name="hostility" min="0" max="100" value="${b.hostility}"/>
          </div>
          <div class="cg-field is-full">
            <label>「${esc(charObj.name)}」对 TA 的心理评价 / 吐槽</label>
            <textarea class="cg-textarea" name="comment" rows="3" placeholder="用第一人称写出最真实的想法或吐槽...">${esc(b.comment)}</textarea>
          </div>
        </div>
      `,
      onSave: (modal) => {
        const val = (n) => modal.querySelector(`[name="${n}"]`)?.value.trim() || '';
        const targetName = val('targetName');
        if (!targetName) { showToast('请填写目标角色名', true); return false; }
        const matched = this.data.characters.find(x => x.name === targetName);
        const nextBond = {
          targetId: matched ? matched.id : '',
          targetName,
          category: val('category') || 'neutral',
          relation: val('relation') || '相识',
          affinity: Number(val('affinity')) || 0,
          hostility: Number(val('hostility')) || 0,
          comment: val('comment'),
        };
        if (isEdit) charObj.bonds[editIdx] = nextBond;
        else charObj.bonds.push(nextBond);
        saveChatData(this.data);
        onDone?.();
        showToast('已保存羁绊关系');
      },
    });

    bd.querySelector('[name="affinity"]').addEventListener('input', (e) => {
      bd.querySelector('#ed-aff-lbl').textContent = e.target.value;
    });
    bd.querySelector('[name="hostility"]').addEventListener('input', (e) => {
      bd.querySelector('#ed-hos-lbl').textContent = e.target.value;
    });
  }

  _pickImageFile(onLoad) {
    const inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.onchange = () => {
      const file = inp.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        // 压缩大图以防止 chatMetadata / localStorage 体积膨胀
        const img = new Image();
        img.onload = () => {
          const maxDim = 360;
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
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

// ---------- 自动挂载入口（兼容标准 SillyTavern 与 TauriTavern） ----------
function waitForTauriTavernReady(timeoutMs = 4000) {
  if (typeof window === 'undefined' || window.__CG_PREVIEW_MODE__) {
    return Promise.resolve();
  }
  const tt = window.__TAURITAVERN__;
  if (!tt) return Promise.resolve();
  const ready = tt.ready;
  if (ready && typeof ready.then === 'function') {
    return Promise.race([
      ready.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  }
  if (ready === false) {
    return new Promise((resolve) => {
      const start = Date.now();
      const iv = setInterval(() => {
        if (window.__TAURITAVERN__?.ready || Date.now() - start >= timeoutMs) {
          clearInterval(iv);
          resolve();
        }
      }, 100);
    });
  }
  return Promise.resolve();
}

function mountAppOnce() {
  if (window.__chronicleGrimoireApp) return;
  const app = new ChronicleGrimoireApp();
  window.__chronicleGrimoireApp = app;
  app.init();
}

function bootstrap() {
  waitForTauriTavernReady(4000).finally(() => mountAppOnce());
}

if (typeof window !== 'undefined') {
  if (window.jQuery) {
    window.jQuery(() => bootstrap());
  } else if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
}

export { ChronicleGrimoireApp, EXT_KEY, DEFAULT_SETTINGS };
