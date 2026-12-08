// star-map.js — 交互式 3D 羁绊星图 v2.4.0
// 支持：长按空白平移移动整个星图 / 长按星核拖动调整节点位置 / 短拖3D旋转 / 滚轮与双指缩放 / 点击聚焦 / 点击空白复位

const CATEGORY_COLORS = {
  love:    { line: 'rgba(255, 168, 206, 0.78)', glow: '#ff9ec8', star: '#ffd1e6', label: '爱慕 / 羁绊' },
  friend:  { line: 'rgba(130, 206, 255, 0.72)', glow: '#76c7ff', star: '#ccebff', label: '信任 / 友好' },
  neutral: { line: 'rgba(205, 212, 226, 0.45)', glow: '#c8d2e6', star: '#e8edf7', label: '中立 / 熟识' },
  enemy:   { line: 'rgba(255, 102, 118, 0.78)', glow: '#ff5d73', star: '#ffc2cb', label: '敌对 / 恶感' },
  complex: { line: 'rgba(232, 198, 128, 0.78)', glow: '#ecc371', star: '#fff0cc', label: '复杂 / 爱恨' },
};

const NODE_PALETTE = [
  '#f6d89c', // 暖鎏金
  '#8fcfff', // 冰星蓝
  '#ffc4df', // 绯樱粉
  '#c9b8ff', // 星云紫
  '#9ce6d4', // 翡翠青
  '#ffcca0', // 琥珀橙
  '#e7eeff', // 纯星白
];

const LONG_PRESS_MS = 240;

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class BondStarMap {
  constructor(canvas, { onSelectCharacter, onLayoutChange, savedPositions } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectCharacter = onSelectCharacter;
    this.onLayoutChange = onLayoutChange;
    this.customPositions = (savedPositions && typeof savedPositions === 'object') ? { ...savedPositions } : {};

    this.characters = [];
    this.nodes = [];
    this.edges = [];
    this.selectedId = null;
    this.hoveredId = null;

    // 3D 相机状态（旋转 + 缩放 + 长按平移）
    this.yaw = 0.28;
    this.pitch = 0.16;
    this.velYaw = 0;
    this.velPitch = 0;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.panX = 0;
    this.panY = 0;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.velPanX = 0;
    this.velPanY = 0;
    this.focusOffset = { x: 0, y: 0, z: 0 };
    this.targetFocusOffset = { x: 0, y: 0, z: 0 };
    this.autoRotate = true;

    // 指针与长按移动状态
    this.pointers = new Map();
    this.activePointerId = null;
    this.pointerType = 'mouse';
    this.interactionMode = 'idle'; // 'idle' | 'pending' | 'pan-map' | 'move-node' | 'rotate' | 'scroll-yield' | 'pinch'
    this.movingNodeId = null;
    this.pressStartX = 0;
    this.pressStartY = 0;
    this.pressCanvasX = 0;
    this.pressCanvasY = 0;
    this.pressStartTime = 0;
    this.pressTimer = null;
    this.pressHitNode = null;
    this.lastX = 0;
    this.lastY = 0;
    this.dragMoved = false;
    this.pinchDist = 0;
    this.pinchMidX = 0;
    this.pinchMidY = 0;

    // 长按解锁瞬间的金色扩散波纹
    this.pulseRing = null; // { x, y, t0, color }

    // 背景 3D 深空星尘与柔光星云
    this.bgStars = this._generateBgStars(320);
    this.nebulas = this._generateNebulas(10);

    this.width = 600;
    this.height = 380;
    this.dpr = Math.min((this.canvas?.ownerDocument?.defaultView?.devicePixelRatio || window.devicePixelRatio || 1), 2);
    this.rafId = null;
    this.time = 0;
    this.lastFrame = this._now();
    this.projectedNodes = [];

    // 默认允许触屏纵向滚动页面，长按/横滑/双指时动态锁住画布
    this.canvas.style.touchAction = 'pan-y';
    this._bindEvents();
    this.resize();
    this.start();
  }

  _hostWin() {
    return this.canvas?.ownerDocument?.defaultView || window;
  }

  _now() {
    const w = this._hostWin();
    return (w && w.performance && typeof w.performance.now === 'function')
      ? w.performance.now()
      : performance.now();
  }

  _generateBgStars(count) {
    const colors = ['#ffffff', '#dce9ff', '#ffe9c7', '#e9dcff', '#c2e4ff', '#ffd9d9'];
    const list = [];
    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2 * Math.PI;
      const phi = Math.acos(2 * v - 1);
      const r = 340 + Math.random() * 280;
      list.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta),
        z: r * Math.cos(phi),
        size: Math.random() < 0.14 ? 1.5 + Math.random() * 1.1 : 0.45 + Math.random() * 0.9,
        alpha: 0.22 + Math.random() * 0.68,
        twinkleSpeed: 0.7 + Math.random() * 2.2,
        twinklePhase: Math.random() * Math.PI * 2,
        color: colors[i % colors.length],
      });
    }
    return list;
  }

  _generateNebulas(count) {
    const tints = [
      'rgba(52, 86, 158, 0.13)',
      'rgba(128, 96, 56, 0.10)',
      'rgba(86, 60, 128, 0.11)',
      'rgba(46, 112, 134, 0.09)',
      'rgba(136, 70, 96, 0.08)',
    ];
    const list = [];
    for (let i = 0; i < count; i++) {
      const theta = (i / count) * Math.PI * 2 + Math.random() * 0.5;
      const phi = 0.6 + Math.random() * 1.9;
      const r = 260 + Math.random() * 110;
      list.push({
        x: r * Math.sin(phi) * Math.cos(theta),
        y: r * Math.sin(phi) * Math.sin(theta),
        z: r * Math.cos(phi),
        radius: 90 + Math.random() * 110,
        color: tints[i % tints.length],
      });
    }
    return list;
  }

  _computeDefaultPos(ch, idx, totalOthers, hasUserFirst) {
    const h = hashStr(ch.id || ch.name || String(idx));
    if (idx === 0 && ch.isUser) {
      return { x: 0, y: 4, z: 0 };
    }
    const posIdx = hasUserFirst ? idx - 1 : idx;
    if (totalOthers <= 1) {
      return { x: 132, y: 12, z: 20 };
    }
    if (totalOthers === 2) {
      return posIdx === 0
        ? { x: -135, y: -16, z: 36 }
        : { x: 135, y: 20, z: -36 };
    }
    if (totalOthers <= 6) {
      // 中小规模角色用均匀宽阔的 3D 环带分布，避免节点前后遮挡重叠或贴近右上角图例
      const baseAngle = -0.35 + (posIdx / totalOthers) * Math.PI * 2;
      const radius = 128 + (posIdx % 2) * 26;
      const yWave = ((posIdx % 2 === 0 ? -1 : 1) * 34) + (((h % 21) - 10) * 1.1);
      return {
        x: Math.cos(baseAngle) * radius,
        y: yWave,
        z: Math.sin(baseAngle) * radius * 0.72,
      };
    }
    // 较多角色时采用黄金螺旋球面分布
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const t = (posIdx + 0.5) / totalOthers;
    const yNorm = 1 - 2 * t;
    const radiusAtY = Math.sqrt(Math.max(0.18, 1 - yNorm * yNorm));
    const theta = goldenAngle * posIdx + ((h % 100) / 100) * 0.25;
    const shell = 124 + (posIdx % 3) * 26 + ((h >> 8) % 20);
    return {
      x: Math.cos(theta) * radiusAtY * shell,
      y: yNorm * shell * 0.58,
      z: Math.sin(theta) * radiusAtY * shell,
    };
  }

  setData(characters, selectedId = null) {
    this.characters = Array.isArray(characters) ? characters : [];
    const n = this.characters.length;
    const hasUserFirst = !!this.characters[0]?.isUser;
    const totalOthers = Math.max(1, n - (hasUserFirst ? 1 : 0));

    this.nodes = this.characters.map((ch, idx) => {
      const h = hashStr(ch.id || ch.name || String(idx));
      const def = this._computeDefaultPos(ch, idx, totalOthers, hasUserFirst);
      const saved = this.customPositions[ch.id];
      const x = saved && Number.isFinite(saved.x) ? saved.x : def.x;
      const y = saved && Number.isFinite(saved.y) ? saved.y : def.y;
      const z = saved && Number.isFinite(saved.z) ? saved.z : def.z;
      const isDead = !ch.isUser && (ch.isDead === true || ch.status === 'dead');
      const isArchived = !ch.isUser && ch.archived === true && !isDead;
      const color = isDead
        ? '#7b8396'
        : (ch.accentColor || (ch.isUser ? '#f6d89c' : NODE_PALETTE[idx % NODE_PALETTE.length]));
      return {
        id: ch.id,
        name: ch.name || '未命名',
        title: ch.title || '',
        isUser: !!ch.isUser,
        isDead,
        isArchived,
        x, y, z,
        baseRadius: ch.isUser ? 8.0 : (isDead ? 4.9 : (isArchived ? 5.3 : 6.0)),
        color,
        phase: (h % 628) / 100,
      };
    });

    const nodeMap = new Map(this.nodes.map(nd => [nd.id, nd]));
    const nameMap = new Map(this.nodes.map(nd => [nd.name, nd]));
    const edgeMap = new Map();

    for (const ch of this.characters) {
      const fromNode = nodeMap.get(ch.id);
      if (!fromNode || !Array.isArray(ch.bonds)) continue;
      for (const b of ch.bonds) {
        const toNode = nodeMap.get(b.targetId) || nameMap.get(b.targetName);
        if (!toNode || toNode.id === fromNode.id) continue;
        const pairKey = [fromNode.id, toNode.id].sort().join('::');
        const strength = Math.max(Number(b.affinity) || 0, Number(b.hostility) || 0);
        const prio = this._relPriority(b.relation || '');
        const score = prio * 1000 + strength;
        const existing = edgeMap.get(pairKey);
        if (!existing || score > existing.score) {
          edgeMap.set(pairKey, {
            from: fromNode,
            to: toNode,
            category: b.category || this._inferCategory(b),
            relation: b.relation || '',
            affinity: Number(b.affinity) || 0,
            hostility: Number(b.hostility) || 0,
            strength,
            score,
          });
        }
      }
    }
    this.edges = Array.from(edgeMap.values());

    if (selectedId && nodeMap.has(selectedId)) {
      this.focusNode(selectedId, false);
    } else if (this.selectedId && nodeMap.has(this.selectedId)) {
      this.focusNode(this.selectedId, false);
    } else {
      this.selectedId = null;
      this.resetView(false);
    }
  }

  hasCustomLayout() {
    return Object.keys(this.customPositions).length > 0 || Math.hypot(this.targetPanX, this.targetPanY) > 6;
  }

  resetLayout() {
    this.customPositions = {};
    const n = this.characters.length;
    const hasUserFirst = !!this.characters[0]?.isUser;
    const totalOthers = Math.max(1, n - (hasUserFirst ? 1 : 0));
    this.nodes.forEach((nd, idx) => {
      const def = this._computeDefaultPos(this.characters[idx] || nd, idx, totalOthers, hasUserFirst);
      nd.x = def.x; nd.y = def.y; nd.z = def.z;
    });
    this.yaw = 0.28;
    this.pitch = 0.16;
    this.velYaw = 0;
    this.velPitch = 0;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.velPanX = 0;
    this.velPanY = 0;
    if (this.selectedId) {
      const nd = this.nodes.find(x => x.id === this.selectedId);
      if (nd) this.targetFocusOffset = { x: nd.x, y: nd.y, z: nd.z };
    } else {
      this.targetFocusOffset = { x: 0, y: 0, z: 0 };
      this.targetZoom = 1.0;
    }
    this.onLayoutChange?.({});
  }

  _relPriority(raw) {
    const s = String(raw || '');
    if (/夫妻|配偶|丈夫|妻子|道侣|未婚/.test(s)) return 7;
    if (/恋人|情侣|爱人|情人|暗恋|暧昧/.test(s)) return 6;
    if (/父|母|兄|弟|姐|妹|亲人|家人|血亲|叔|姨|姑|舅|养/.test(s)) return 5;
    if (/师徒|师父|师尊|弟子|徒弟|主仆|契约|上下级|上司|下属|队长/.test(s)) return 4;
    if (/死敌|仇敌|仇人|宿敌|情敌|敌对|敌视|反目/.test(s)) return 3;
    if (/闺蜜|挚友|死党|青梅|竹马|知己|好友|朋友/.test(s)) return 2;
    if (/同伴|队友|搭档|同事|同学|同门|盟友|同行/.test(s)) return 1;
    return 0;
  }

  _inferCategory(bond) {
    const aff = Number(bond.affinity) || 0;
    const hos = Number(bond.hostility) || 0;
    const rel = String(bond.relation || '');
    if (/仇|敌|恨|杀|死敌|宿敌/.test(rel) || (hos >= 60 && aff < 35)) return 'enemy';
    if (aff >= 55 && hos >= 45) return 'complex';
    if (/夫妻|配偶|恋人|爱|妻|夫|暗恋|暧昧|伴侣|未婚|道侣/.test(rel)) {
      if (hos >= 35 && aff < 35) return 'enemy';
      if (hos >= 20 && (aff < 50 || hos >= 35)) return 'complex';
      if (aff < 25) return 'neutral';
      return 'love';
    }
    if (/情/.test(rel) && !/情敌|无情|冷情/.test(rel) && aff >= 45 && hos < 30) return 'love';
    if (aff >= 80) return 'love';
    if (/友|兄|姐|弟|妹|父|母|师|徒|盟|搭档|信任/.test(rel) || aff >= 50) return 'friend';
    return 'neutral';
  }

  focusNode(id, animate = true) {
    const node = this.nodes.find(n => n.id === id);
    if (!node) {
      this.resetView(animate);
      return;
    }
    this.selectedId = node.id;
    this.targetFocusOffset = { x: node.x, y: node.y, z: node.z };
    this.targetZoom = 1.24;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.velPanX = 0;
    this.velPanY = 0;
    if (!animate) {
      this.focusOffset = { ...this.targetFocusOffset };
      this.zoom = this.targetZoom;
      this.panX = 0;
      this.panY = 0;
    }
  }

  resetView(animate = true) {
    this.selectedId = null;
    this.targetFocusOffset = { x: 0, y: 0, z: 0 };
    this.targetZoom = 0.96;
    this.targetPanX = 0;
    this.targetPanY = 0;
    this.velPanX = 0;
    this.velPanY = 0;
    if (!animate) {
      this.focusOffset = { x: 0, y: 0, z: 0 };
      this.zoom = this.targetZoom;
      this.panX = 0;
      this.panY = 0;
    }
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min((this.canvas?.ownerDocument?.defaultView?.devicePixelRatio || window.devicePixelRatio || 1), 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  _clearPressTimer() {
    if (this.pressTimer) {
      clearTimeout(this.pressTimer);
      this.pressTimer = null;
    }
  }

  _screenDeltaToWorld(dx, dy, scale) {
    // 将屏幕位移反变换回 3D 世界坐标位移，使长按拖动星核 1:1 跟随指针
    const s = Math.max(0.25, scale || 1);
    const rx = dx / s;
    const ry = dy / s;
    const rz = 0;

    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);

    // 逆 pitch 旋转
    const x1 = rx;
    const y1 = ry * cosP + rz * sinP;
    const z1 = -ry * sinP + rz * cosP;

    // 逆 yaw 旋转
    const wx = x1 * cosY + z1 * sinY;
    const wy = y1;
    const wz = -x1 * sinY + z1 * cosY;
    return { wx, wy, wz };
  }

  _bindEvents() {
    this._onContextMenu = (e) => {
      // 阻止移动端长按弹出浏览器右键菜单
      e.preventDefault();
    };

    this._onPointerDown = (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.pointers.size === 2) {
        this._clearPressTimer();
        this.interactionMode = 'pinch';
        this.canvas.style.touchAction = 'none';
        const pts = Array.from(this.pointers.values());
        this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.pinchMidX = (pts[0].x + pts[1].x) * 0.5;
        this.pinchMidY = (pts[0].y + pts[1].y) * 0.5;
        this.dragMoved = true;
        return;
      }

      if (this.pointers.size === 1) {
        const rect = this.canvas.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;

        this.activePointerId = e.pointerId;
        this.pointerType = e.pointerType || 'mouse';
        this.pressStartX = e.clientX;
        this.pressStartY = e.clientY;
        this.pressCanvasX = mx;
        this.pressCanvasY = my;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.pressStartTime = this._now();
        this.dragMoved = false;
        this.velYaw = 0;
        this.velPitch = 0;
        this.velPanX = 0;
        this.velPanY = 0;
        this.pressHitNode = this._hitTest(mx, my);
        this.movingNodeId = null;
        this.interactionMode = 'pending';

        if (this.pointerType === 'mouse') {
          try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
        }

        this._clearPressTimer();
        this.pressTimer = setTimeout(() => {
          if (this.interactionMode !== 'pending' || this.activePointerId !== e.pointerId) return;
          this.autoRotate = false;
          this.dragMoved = true;
          this.canvas.style.touchAction = 'none';
          try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
          try { (this.canvas.ownerDocument?.defaultView?.navigator || navigator).vibrate?.(12); } catch (_) {}

          if (this.pressHitNode) {
            this.interactionMode = 'move-node';
            this.movingNodeId = this.pressHitNode.id;
            this.pulseRing = {
              x: this.pressHitNode.sx,
              y: this.pressHitNode.sy,
              t0: this._now(),
              color: this.pressHitNode.color || '#f6d89c',
            };
          } else {
            this.interactionMode = 'pan-map';
            this.pulseRing = {
              x: this.pressCanvasX,
              y: this.pressCanvasY,
              t0: this._now(),
              color: '#f6d89c',
            };
          }
          this.canvas.style.cursor = 'grabbing';
        }, LONG_PRESS_MS);
      }
    };

    this._onPointerMove = (e) => {
      if (this.pointers.has(e.pointerId)) {
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (this.pointers.size === 2 && this.interactionMode === 'pinch') {
        const pts = Array.from(this.pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;
        if (this.pinchDist > 0) {
          const ratio = dist / this.pinchDist;
          this.targetZoom = Math.min(2.6, Math.max(0.5, this.targetZoom * ratio));
        }
        const mdx = midX - this.pinchMidX;
        const mdy = midY - this.pinchMidY;
        this.panX += mdx; this.panY += mdy;
        this.targetPanX = this.panX; this.targetPanY = this.panY;
        this.pinchDist = dist;
        this.pinchMidX = midX;
        this.pinchMidY = midY;
        return;
      }

      if (this.activePointerId !== e.pointerId) {
        if (this.interactionMode === 'idle') {
          const rect = this.canvas.getBoundingClientRect();
          const hit = this._hitTest(e.clientX - rect.left, e.clientY - rect.top);
          this.hoveredId = hit ? hit.id : null;
          this.canvas.style.cursor = hit ? 'pointer' : 'grab';
        }
        return;
      }

      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      const totalDx = e.clientX - this.pressStartX;
      const totalDy = e.clientY - this.pressStartY;
      const totalDist = Math.hypot(totalDx, totalDy);

      if (this.interactionMode === 'pending') {
        if (totalDist > 8) {
          // 未达到长按时长就开始快速滑动
          this._clearPressTimer();
          this.dragMoved = true;
          if (this.pointerType === 'touch' && Math.abs(totalDy) > Math.abs(totalDx) * 1.15) {
            // 手机端短按竖划：让出给页面滚动，不卡死
            this.interactionMode = 'scroll-yield';
            return;
          }
          // 鼠标直接拖动 / 触屏横向滑动：进入 3D 旋转视角
          this.interactionMode = 'rotate';
          this.autoRotate = false;
          this.canvas.style.touchAction = 'none';
          try { this.canvas.setPointerCapture?.(e.pointerId); } catch (_) {}
          this.canvas.style.cursor = 'grabbing';
        } else {
          return;
        }
      }

      if (this.interactionMode === 'scroll-yield') return;

      if (this.interactionMode === 'pan-map') {
        const maxPanX = this.width * 0.72;
        const maxPanY = this.height * 0.72;
        this.panX = Math.max(-maxPanX, Math.min(maxPanX, this.panX + dx));
        this.panY = Math.max(-maxPanY, Math.min(maxPanY, this.panY + dy));
        this.targetPanX = this.panX;
        this.targetPanY = this.panY;
        this.velPanX = dx * 0.45;
        this.velPanY = dy * 0.45;
      } else if (this.interactionMode === 'move-node' && this.movingNodeId) {
        const node = this.nodes.find(n => n.id === this.movingNodeId);
        const proj = this.projectedNodes.find(p => p.id === this.movingNodeId);
        if (node) {
          const { wx, wy, wz } = this._screenDeltaToWorld(dx, dy, proj?.scale || 1);
          node.x += wx;
          node.y += wy;
          node.z += wz;
          this.customPositions[node.id] = {
            x: Math.round(node.x * 10) / 10,
            y: Math.round(node.y * 10) / 10,
            z: Math.round(node.z * 10) / 10,
          };
        }
      } else if (this.interactionMode === 'rotate') {
        const sensitivity = 0.0062;
        this.yaw += dx * sensitivity;
        this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + dy * sensitivity));
        this.velYaw = dx * sensitivity * 0.5;
        this.velPitch = dy * sensitivity * 0.5;
      }

      this.lastX = e.clientX;
      this.lastY = e.clientY;
    };

    this._onPointerUp = (e) => {
      this.pointers.delete(e.pointerId);
      try { this.canvas.releasePointerCapture?.(e.pointerId); } catch (_) {}

      if (this.pointers.size < 2) this.pinchDist = 0;

      if (this.activePointerId === e.pointerId || this.pointers.size === 0) {
        const prevMode = this.interactionMode;
        const wasMoved = this.dragMoved;
        this._clearPressTimer();
        this.interactionMode = 'idle';
        this.activePointerId = null;
        this.canvas.style.touchAction = 'pan-y';
        this.canvas.style.cursor = 'grab';

        if (prevMode === 'move-node' && this.movingNodeId) {
          this.movingNodeId = null;
          this.onLayoutChange?.({ ...this.customPositions });
        } else if (prevMode === 'pan-map') {
          this.onLayoutChange?.({ ...this.customPositions });
        } else if (prevMode === 'pending' && !wasMoved) {
          const rect = this.canvas.getBoundingClientRect();
          const hit = this._hitTest(e.clientX - rect.left, e.clientY - rect.top);
          if (hit) {
            this.focusNode(hit.id, true);
            this.onSelectCharacter?.(hit.id);
          } else {
            this.resetView(true);
            this.onSelectCharacter?.(null);
          }
        }
        this.pressHitNode = null;
      }
    };

    this._onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.9 : 1.11;
      this.targetZoom = Math.min(2.6, Math.max(0.5, this.targetZoom * factor));
    };

    const _RO = this.canvas?.ownerDocument?.defaultView?.ResizeObserver || window.ResizeObserver;
    this._resizeObserver = _RO ? new _RO(() => this.resize()) : null;
    if (this.canvas.parentElement && this._resizeObserver) {
      this._resizeObserver.observe(this.canvas.parentElement);
    }

    this.canvas.addEventListener('contextmenu', this._onContextMenu);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
  }

  _hitTest(mx, my) {
    let best = null;
    let bestDist = Infinity;
    for (const p of this.projectedNodes) {
      if (p.depth <= -350) continue;
      const hitRadius = Math.max(22, p.radius * 3.1);
      const d = Math.hypot(mx - p.sx, my - p.sy);
      const labelHit =
        Math.abs(mx - p.sx) < Math.max(30, p.name.length * 7.5) &&
        my >= p.sy - p.radius - 26 &&
        my <= p.sy - p.radius + 4;
      if ((d <= hitRadius || labelHit) && d < bestDist) {
        best = p;
        bestDist = d;
      }
    }
    return best;
  }

  _rotatePoint(x, y, z) {
    const cosY = Math.cos(this.yaw);
    const sinY = Math.sin(this.yaw);
    const cosP = Math.cos(this.pitch);
    const sinP = Math.sin(this.pitch);

    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y2 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP;
    return { x: x1, y: y2, z: z2 };
  }

  _project(x, y, z, applyFocus = true) {
    const fx = applyFocus ? x - this.focusOffset.x : x;
    const fy = applyFocus ? y - this.focusOffset.y : y;
    const fz = applyFocus ? z - this.focusOffset.z : z;
    const r = this._rotatePoint(fx, fy, fz);

    const fov = Math.min(this.width, this.height) * 1.12;
    const cameraDist = 420 / this.zoom;
    const zCam = cameraDist + r.z;
    if (zCam <= 20) return null;
    const scale = fov / zCam;
    const px = applyFocus ? this.panX : this.panX * 0.22;
    const py = applyFocus ? this.panY : this.panY * 0.22;
    return {
      sx: this.width * 0.5 + px + r.x * scale,
      sy: this.height * 0.5 + py + r.y * scale,
      scale,
      depth: r.z,
    };
  }

  start() {
    if (this.rafId) return;
    this.lastFrame = this._now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.time += dt;
      this._update(dt);
      this._render(now);
      this.rafId = this._hostWin().requestAnimationFrame(tick);
    };
    this.rafId = this._hostWin().requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      this._hostWin().cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this._clearPressTimer();
    this.stop();
    this._resizeObserver?.disconnect();
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
  }

  _update(dt) {
    const isInteracting = this.interactionMode === 'rotate' || this.interactionMode === 'pan-map' || this.interactionMode === 'move-node' || this.interactionMode === 'pinch';
    if (!isInteracting) {
      this.yaw += this.velYaw;
      this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + this.velPitch));
      this.velYaw *= 0.91;
      this.velPitch *= 0.91;

      if (Math.abs(this.velPanX) > 0.05 || Math.abs(this.velPanY) > 0.05) {
        const maxPanX = this.width * 0.72;
        const maxPanY = this.height * 0.72;
        this.targetPanX = Math.max(-maxPanX, Math.min(maxPanX, this.targetPanX + this.velPanX));
        this.targetPanY = Math.max(-maxPanY, Math.min(maxPanY, this.targetPanY + this.velPanY));
        this.velPanX *= 0.88;
        this.velPanY *= 0.88;
      }

      // 若用户尚未长按移动星核，则保持极轻柔星海自转
      const hasMovedNodes = Object.keys(this.customPositions).length > 0;
      if (!hasMovedNodes && this.interactionMode !== 'pending' && Math.abs(this.velYaw) < 0.0001 && Math.abs(this.velPitch) < 0.0001) {
        this.yaw += dt * (this.selectedId ? 0.018 : 0.036);
      }
    }

    const lerp = 1 - Math.exp(-dt * 7.2);
    this.zoom += (this.targetZoom - this.zoom) * lerp;
    if (this.interactionMode !== 'pan-map' && this.interactionMode !== 'pinch') {
      this.panX += (this.targetPanX - this.panX) * lerp;
      this.panY += (this.targetPanY - this.panY) * lerp;
    }
    this.focusOffset.x += (this.targetFocusOffset.x - this.focusOffset.x) * lerp;
    this.focusOffset.y += (this.targetFocusOffset.y - this.focusOffset.y) * lerp;
    this.focusOffset.z += (this.targetFocusOffset.z - this.focusOffset.z) * lerp;
  }

  _render(now = this._now()) {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. 深邃宇宙底色
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.5 + this.panX * 0.12, this.height * 0.46 + this.panY * 0.12, 20,
      this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.85
    );
    bgGrad.addColorStop(0, '#0a0f1e');
    bgGrad.addColorStop(0.58, '#05070e');
    bgGrad.addColorStop(1, '#020307');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. 柔光星云尘埃
    for (const neb of this.nebulas) {
      const p = this._project(neb.x, neb.y, neb.z, false);
      if (!p) continue;
      const rad = Math.max(30, neb.radius * p.scale * 0.8);
      const g = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, rad);
      g.addColorStop(0, neb.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 背景闪烁星尘（带微弱平移视差）
    for (const s of this.bgStars) {
      const r = this._rotatePoint(s.x, s.y, s.z);
      const zCam = 520 + r.z;
      if (zCam <= 40) continue;
      const sc = 460 / zCam;
      const sx = this.width * 0.5 + this.panX * 0.16 + r.x * sc;
      const sy = this.height * 0.5 + this.panY * 0.16 + r.y * sc;
      if (sx < -6 || sx > this.width + 6 || sy < -6 || sy > this.height + 6) continue;
      const twinkle = 0.62 + 0.38 * Math.sin(this.time * s.twinkleSpeed + s.twinklePhase);
      const depthFade = Math.min(1, Math.max(0.18, (600 - r.z) / 800));
      ctx.globalAlpha = s.alpha * twinkle * depthFade;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(sx, sy, s.size * Math.min(1.4, sc * 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 4. 投影所有角色星辰
    const projMap = new Map();
    const projected = [];
    for (const node of this.nodes) {
      const p = this._project(node.x, node.y, node.z, true);
      if (!p) continue;
      const item = {
        ...node,
        sx: p.sx,
        sy: p.sy,
        scale: p.scale,
        depth: p.depth,
        radius: Math.max(3.4, Math.min(13.5, node.baseRadius * Math.pow(p.scale, 0.72))),
      };
      projected.push(item);
      projMap.set(node.id, item);
    }

    // 5. 收集相连邻居
    const connectedIds = new Set();
    if (this.selectedId) {
      connectedIds.add(this.selectedId);
      for (const e of this.edges) {
        if (e.from.id === this.selectedId) connectedIds.add(e.to.id);
        if (e.to.id === this.selectedId) connectedIds.add(e.from.id);
      }
    }

    // 6. 绘制星座羁绊连线
    for (const e of this.edges) {
      const pf = projMap.get(e.from.id);
      const pt = projMap.get(e.to.id);
      if (!pf || !pt) continue;
      const isActive =
        !this.selectedId ||
        e.from.id === this.selectedId ||
        e.to.id === this.selectedId;
      const style = CATEGORY_COLORS[e.category] || CATEGORY_COLORS.neutral;

      ctx.save();
      const avgDepth = (pf.depth + pt.depth) * 0.5;
      const depthAlpha = Math.max(0.28, Math.min(1, 1 - avgDepth / 540));
      const edgeDim = (pf.isDead || pt.isDead) ? 0.48 : ((pf.isArchived || pt.isArchived) ? 0.68 : 1);
      ctx.globalAlpha = (isActive ? (this.selectedId ? 0.92 : 0.64 * edgeDim) : 0.16 * edgeDim) * depthAlpha;

      const grad = ctx.createLinearGradient(pf.sx, pf.sy, pt.sx, pt.sy);
      grad.addColorStop(0, style.line);
      grad.addColorStop(0.5, isActive && this.selectedId ? '#fff2d2' : style.line);
      grad.addColorStop(1, style.line);

      ctx.strokeStyle = grad;
      ctx.lineWidth = isActive && this.selectedId ? 1.45 : 0.88;
      ctx.beginPath();
      ctx.moveTo(pf.sx, pf.sy);
      ctx.lineTo(pt.sx, pt.sy);
      ctx.stroke();

      if (isActive && this.selectedId) {
        const pulseT = (this.time * 0.42 + (pf.phase || 0)) % 1;
        const fromP = e.from.id === this.selectedId ? pf : pt;
        const toP = e.from.id === this.selectedId ? pt : pf;
        const px = fromP.sx + (toP.sx - fromP.sx) * pulseT;
        const py = fromP.sy + (toP.sy - fromP.sy) * pulseT;
        ctx.globalAlpha = Math.sin(pulseT * Math.PI) * 0.9;
        ctx.fillStyle = style.star;
        ctx.beginPath();
        ctx.arc(px, py, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 7. 按深度绘制星辰节点与名称
    projected.sort((a, b) => b.depth - a.depth);
    this.projectedNodes = projected;

    for (const p of projected) {
      const isSelected = p.id === this.selectedId;
      const isMoving = p.id === this.movingNodeId && this.interactionMode === 'move-node';
      const isHovered = p.id === this.hoveredId;
      const isConnected = !this.selectedId || connectedIds.has(p.id);
      const pulse = p.isDead ? 1 : (0.9 + 0.1 * Math.sin(this.time * 2.1 + p.phase));
      const depthAlpha = Math.max(0.35, Math.min(1, 1.05 - p.depth / 480));
      const stateMul = isSelected || isMoving ? 1 : (p.isDead ? 0.56 : (p.isArchived ? 0.70 : 1));
      const baseAlpha = isMoving ? 1 : (isConnected ? depthAlpha * stateMul : depthAlpha * 0.36 * stateMul);

      ctx.save();
      ctx.globalAlpha = baseAlpha;

      const haloR = p.radius * (isMoving ? 6.0 : isSelected ? 5.2 : isHovered ? 4.4 : (p.isDead ? 2.4 : 3.4)) * pulse;
      const halo = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, haloR);
      halo.addColorStop(0, p.isDead ? '#cfd5e2' : '#ffffff');
      halo.addColorStop(0.22, p.color);
      halo.addColorStop(0.55, this._hexToRgba(p.color, p.isDead ? 0.16 : 0.25));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      if (isMoving || isSelected || isHovered || p.isUser || (!p.isDead && p.radius > 5.2)) {
        const spikeLen = p.radius * (isMoving ? 4.8 : isSelected ? 4.2 : 2.6) * pulse;
        ctx.strokeStyle = this._hexToRgba(p.color, isMoving || isSelected ? 0.78 : 0.42);
        ctx.lineWidth = isMoving || isSelected ? 1.2 : 0.75;
        ctx.beginPath();
        ctx.moveTo(p.sx - spikeLen, p.sy);
        ctx.lineTo(p.sx + spikeLen, p.sy);
        ctx.moveTo(p.sx, p.sy - spikeLen);
        ctx.lineTo(p.sx, p.sy + spikeLen);
        ctx.stroke();
      }

      if (isMoving) {
        // 长按抓取移动时的虚线金环指示
        ctx.save();
        ctx.translate(p.sx, p.sy);
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(255, 232, 168, 0.95)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.radius * 3.4 + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (isSelected) {
        ctx.save();
        ctx.translate(p.sx, p.sy);
        const outerR = p.radius * 3.0 + 7;
        const innerR = p.radius * 1.85 + 3;
        ctx.strokeStyle = 'rgba(235, 206, 148, 0.78)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 240, 204, 0.48)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        ctx.stroke();
        ctx.rotate(this.time * 0.28);
        ctx.strokeStyle = 'rgba(246, 219, 162, 0.92)';
        ctx.lineWidth = 1.2;
        for (let k = 0; k < 4; k++) {
          const ang = (k * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (outerR - 3.5), Math.sin(ang) * (outerR - 3.5));
          ctx.lineTo(Math.cos(ang) * (outerR + 4.5), Math.sin(ang) * (outerR + 4.5));
          ctx.stroke();
        }
        ctx.restore();
      } else if (isHovered) {
        ctx.strokeStyle = 'rgba(235, 206, 148, 0.52)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, p.radius * 2.5 + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = p.isDead ? '#b8c0d0' : '#ffffff';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, p.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();

      const fontSize = Math.round(Math.max(10.5, Math.min(14.5, (isMoving || isSelected ? 13.8 : 11.8) * Math.pow(p.scale, 0.2))));
      ctx.font = `${isMoving || isSelected || p.isUser ? '600' : '500'} ${fontSize}px "Noto Serif SC", "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      const labelY = p.sy - (isMoving || isSelected ? p.radius * 3.0 + 13 : p.radius + 9);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 7;
      ctx.fillStyle = isMoving
        ? '#fff3c4'
        : isSelected
          ? (p.isDead ? '#cfd6e6' : '#ffe7b3')
          : p.isDead
            ? '#949db0'
            : isHovered
              ? '#ffffff'
              : isConnected
                ? '#f0f4ff'
                : '#9aa6bf';
      const dispName = p.isUser ? `✦ ${p.name}` : (p.isDead ? `⚰ ${p.name}` : (p.isArchived && !isSelected ? `📦 ${p.name}` : p.name));
      ctx.fillText(dispName, p.sx, labelY);

      ctx.restore();
    }

    // 8. 长按蓄力圆环反馈（按住 45ms ~ 240ms 期间显示）
    if (this.interactionMode === 'pending') {
      const held = now - this.pressStartTime;
      if (held > 45) {
        const prog = Math.min(1, (held - 45) / (LONG_PRESS_MS - 45));
        const rx = this.pressHitNode ? this.pressHitNode.sx : this.pressCanvasX;
        const ry = this.pressHitNode ? this.pressHitNode.sy : this.pressCanvasY;
        const rad = this.pressHitNode ? (this.pressHitNode.radius * 2.6 + 10) : 18;
        ctx.save();
        ctx.strokeStyle = 'rgba(246, 219, 162, 0.24)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#f6d89c';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 9. 长按解锁扩散波纹
    if (this.pulseRing) {
      const pt = (now - this.pulseRing.t0) / 360;
      if (pt >= 1) {
        this.pulseRing = null;
      } else {
        ctx.save();
        ctx.globalAlpha = (1 - pt) * 0.72;
        ctx.strokeStyle = this.pulseRing.color;
        ctx.lineWidth = 1.6 * (1 - pt) + 0.5;
        ctx.beginPath();
        ctx.arc(this.pulseRing.x, this.pulseRing.y, 16 + pt * 30, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 10. 移动模式左上角轻提示胶囊
    if (this.interactionMode === 'pan-map' || this.interactionMode === 'move-node') {
      const mvNode = this.movingNodeId ? this.nodes.find(x => x.id === this.movingNodeId) : null;
      const text = this.interactionMode === 'move-node' && mvNode
        ? `✦ 移动星核 · ${mvNode.name}`
        : '✦ 移动模式 · 拖动平移星图';
      ctx.save();
      ctx.font = '600 11.5px "Noto Serif SC", "PingFang SC", sans-serif';
      const tw = ctx.measureText(text).width;
      const bx = 14, by = 11, bw = tw + 18, bh = 23;
      ctx.fillStyle = 'rgba(18, 28, 54, 0.84)';
      ctx.strokeStyle = 'rgba(246, 216, 156, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(bx, by, bw, bh, 11.5) : ctx.rect(bx, by, bw, bh);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe8b6';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(text, bx + 9, by + bh * 0.5 + 0.5);
      ctx.restore();
    }

    // 11. 四角细金边框装饰线
    ctx.strokeStyle = 'rgba(208, 178, 122, 0.28)';
    ctx.lineWidth = 1;
    const m = 8, c = 12;
    ctx.beginPath();
    ctx.moveTo(m, m + c); ctx.lineTo(m, m); ctx.lineTo(m + c, m);
    ctx.moveTo(this.width - m - c, m); ctx.lineTo(this.width - m, m); ctx.lineTo(this.width - m, m + c);
    ctx.moveTo(m, this.height - m - c); ctx.lineTo(m, this.height - m); ctx.lineTo(m + c, this.height - m);
    ctx.moveTo(this.width - m - c, this.height - m); ctx.lineTo(this.width - m, this.height - m); ctx.lineTo(this.width - m, this.height - m - c);
    ctx.stroke();

    ctx.restore();
  }

  _hexToRgba(hex, a) {
    if (!hex || !hex.startsWith('#')) return `rgba(210, 225, 255, ${a})`;
    const clean = hex.slice(1);
    const full = clean.length === 3 ? clean.split('').map(x => x + x).join('') : clean;
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return `rgba(${r}, ${g}, ${b}, ${a})`;
  }
}
