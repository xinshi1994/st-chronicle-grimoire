// star-map.js — 交互式 3D 羁绊星图（还原参考视频中间星海：拖拽旋转、滚轮/双指缩放、点击星核聚焦与双环金圈准星、点击空白返回全星图）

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

function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export class BondStarMap {
  constructor(canvas, { onSelectCharacter } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectCharacter = onSelectCharacter;

    this.characters = [];
    this.nodes = [];
    this.edges = [];
    this.selectedId = null;
    this.hoveredId = null;

    // 3D 相机状态（支持平滑插值与惯性阻尼）
    this.yaw = 0.25;
    this.pitch = 0.22;
    this.velYaw = 0;
    this.velPitch = 0;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.focusOffset = { x: 0, y: 0, z: 0 };
    this.targetFocusOffset = { x: 0, y: 0, z: 0 };
    this.autoRotate = true;

    // 指针交互状态
    this.pointers = new Map();
    this.isDragging = false;
    this.dragMoved = false;
    this.lastX = 0;
    this.lastY = 0;
    this.pinchDist = 0;

    // 背景 3D 深空星尘与柔光星云
    this.bgStars = this._generateBgStars(320);
    this.nebulas = this._generateNebulas(10);

    this.width = 600;
    this.height = 380;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.rafId = null;
    this.time = 0;
    this.lastFrame = performance.now();
    this.projectedNodes = [];

    this._bindEvents();
    this.resize();
    this.start();
  }

  _generateBgStars(count) {
    const colors = ['#ffffff', '#dce9ff', '#ffe9c7', '#e9dcff', '#c2e4ff', '#ffd9d9'];
    const list = [];
    for (let i = 0; i < count; i++) {
      // 均匀球面分布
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

  setData(characters, selectedId = null) {
    this.characters = Array.isArray(characters) ? characters : [];
    const n = this.characters.length;

    // 计算稳定美观的 3D 星座坐标（主角居于近心主星，其余按黄金螺旋球面分布）
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    this.nodes = this.characters.map((ch, idx) => {
      const h = hashStr(ch.id || ch.name || String(idx));
      let x = 0, y = 0, z = 0;
      if (idx === 0 && ch.isUser) {
        x = 0; y = -6; z = 0;
      } else {
        const k = ch.isUser ? idx : idx;
        const total = Math.max(1, n - (this.characters[0]?.isUser ? 1 : 0));
        const posIdx = this.characters[0]?.isUser ? k - 1 : k;
        if (total === 1) {
          x = 128; y = 18; z = 24;
        } else if (total === 2) {
          x = posIdx === 0 ? -125 : 125;
          y = posIdx === 0 ? -28 : 26;
          z = posIdx === 0 ? 45 : -45;
        } else {
          const t = (posIdx + 0.5) / total;
          const yNorm = 1 - 2 * t;
          const radiusAtY = Math.sqrt(Math.max(0.08, 1 - yNorm * yNorm));
          const theta = goldenAngle * posIdx + ((h % 100) / 100) * 0.32;
          const shell = 112 + (posIdx % 3) * 28 + ((h >> 8) % 24);
          x = Math.cos(theta) * radiusAtY * shell;
          y = yNorm * shell * 0.68;
          z = Math.sin(theta) * radiusAtY * shell;
        }
      }

      const color = ch.accentColor || (ch.isUser ? '#f6d89c' : NODE_PALETTE[idx % NODE_PALETTE.length]);
      return {
        id: ch.id,
        name: ch.name || '未命名',
        title: ch.title || '',
        isUser: !!ch.isUser,
        x, y, z,
        baseRadius: ch.isUser ? 8.2 : 6.0,
        color,
        phase: (h % 628) / 100,
      };
    });

    // 构建连线边（合并双向连线，保留最强关系色与元数据）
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
        const existing = edgeMap.get(pairKey);
        if (!existing || strength > existing.strength) {
          edgeMap.set(pairKey, {
            from: fromNode,
            to: toNode,
            category: b.category || this._inferCategory(b),
            relation: b.relation || '',
            affinity: Number(b.affinity) || 0,
            hostility: Number(b.hostility) || 0,
            strength,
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

  _inferCategory(bond) {
    const aff = Number(bond.affinity) || 0;
    const hos = Number(bond.hostility) || 0;
    const rel = (bond.relation || '').toLowerCase();
    if (/仇|敌|恨|杀|死敌/.test(rel) || (hos >= 60 && aff < 35)) return 'enemy';
    if (aff >= 55 && hos >= 45) return 'complex';
    if (/夫妻|恋人|爱|妻|夫|暗恋|暧昧|伴侣|未婚/.test(rel) || aff >= 80) return 'love';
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
    this.targetZoom = 1.48;
    if (!animate) {
      this.focusOffset = { ...this.targetFocusOffset };
      this.zoom = this.targetZoom;
    }
  }

  resetView(animate = true) {
    this.selectedId = null;
    this.targetFocusOffset = { x: 0, y: 0, z: 0 };
    this.targetZoom = 1.0;
    if (!animate) {
      this.focusOffset = { x: 0, y: 0, z: 0 };
      this.zoom = 1.0;
    }
  }

  resize() {
    const rect = this.canvas.parentElement?.getBoundingClientRect();
    if (!rect || rect.width < 10 || rect.height < 10) return;
    this.width = rect.width;
    this.height = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  _bindEvents() {
    this._onPointerDown = (e) => {
      this.canvas.setPointerCapture?.(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.pointers.size === 1) {
        this.isDragging = true;
        this.dragMoved = false;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.velYaw = 0;
        this.velPitch = 0;
        this.autoRotate = false;
      } else if (this.pointers.size === 2) {
        const pts = Array.from(this.pointers.values());
        this.pinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.dragMoved = true;
      }
    };

    this._onPointerMove = (e) => {
      if (this.pointers.has(e.pointerId)) {
        this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }
      if (this.pointers.size === 2) {
        const pts = Array.from(this.pointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (this.pinchDist > 0) {
          const ratio = dist / this.pinchDist;
          this.targetZoom = Math.min(2.6, Math.max(0.55, this.targetZoom * ratio));
        }
        this.pinchDist = dist;
        return;
      }
      if (this.isDragging) {
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        if (Math.hypot(dx, dy) > 2.5) this.dragMoved = true;
        const sensitivity = 0.0065;
        this.yaw += dx * sensitivity;
        this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + dy * sensitivity));
        this.velYaw = dx * sensitivity * 0.55;
        this.velPitch = dy * sensitivity * 0.55;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
      } else {
        const rect = this.canvas.getBoundingClientRect();
        const hit = this._hitTest(e.clientX - rect.left, e.clientY - rect.top);
        this.hoveredId = hit ? hit.id : null;
        this.canvas.style.cursor = hit ? 'pointer' : 'grab';
      }
    };

    this._onPointerUp = (e) => {
      this.pointers.delete(e.pointerId);
      try { this.canvas.releasePointerCapture?.(e.pointerId); } catch (_) {}
      if (this.pointers.size < 2) this.pinchDist = 0;

      if (this.isDragging && this.pointers.size === 0) {
        this.isDragging = false;
        if (!this.dragMoved) {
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
      }
    };

    this._onWheel = (e) => {
      e.preventDefault();
      const factor = e.deltaY > 0 ? 0.9 : 1.11;
      this.targetZoom = Math.min(2.6, Math.max(0.55, this.targetZoom * factor));
    };

    this._resizeObserver = new ResizeObserver(() => this.resize());
    if (this.canvas.parentElement) {
      this._resizeObserver.observe(this.canvas.parentElement);
    }

    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('pointermove', this._onPointerMove);
    this.canvas.addEventListener('pointerup', this._onPointerUp);
    this.canvas.addEventListener('pointercancel', this._onPointerUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
  }

  _hitTest(mx, my) {
    // 优先检测距离相机更近（最后绘制）的星辰节点
    let best = null;
    let bestDist = Infinity;
    for (const p of this.projectedNodes) {
      if (p.depth <= -350) continue;
      const hitRadius = Math.max(22, p.radius * 3.1);
      const d = Math.hypot(mx - p.sx, my - p.sy);
      // 同时支持点击节点上方文字标签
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

    const fov = Math.min(this.width, this.height) * 1.15;
    const cameraDist = 410 / this.zoom;
    const zCam = cameraDist + r.z;
    if (zCam <= 20) return null;
    const scale = fov / zCam;
    return {
      sx: this.width * 0.5 + r.x * scale,
      sy: this.height * 0.5 + r.y * scale,
      scale,
      depth: r.z,
    };
  }

  start() {
    if (this.rafId) return;
    this.lastFrame = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
      this.lastFrame = now;
      this.time += dt;
      this._update(dt);
      this._render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  destroy() {
    this.stop();
    this._resizeObserver?.disconnect();
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('pointermove', this._onPointerMove);
    this.canvas.removeEventListener('pointerup', this._onPointerUp);
    this.canvas.removeEventListener('pointercancel', this._onPointerUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
  }

  _update(dt) {
    if (!this.isDragging) {
      this.yaw += this.velYaw;
      this.pitch = Math.max(-1.25, Math.min(1.25, this.pitch + this.velPitch));
      this.velYaw *= 0.92;
      this.velPitch *= 0.92;
      if (Math.abs(this.velYaw) < 0.0001 && Math.abs(this.velPitch) < 0.0001) {
        // 极其轻柔的星海自转，让画面鲜活
        this.yaw += dt * (this.selectedId ? 0.032 : 0.055);
      }
    }

    const lerp = 1 - Math.exp(-dt * 6.5);
    this.zoom += (this.targetZoom - this.zoom) * lerp;
    this.focusOffset.x += (this.targetFocusOffset.x - this.focusOffset.x) * lerp;
    this.focusOffset.y += (this.targetFocusOffset.y - this.focusOffset.y) * lerp;
    this.focusOffset.z += (this.targetFocusOffset.z - this.focusOffset.z) * lerp;
  }

  _render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    // 1. 深邃宇宙底色（贴近参考视频的纯黑深蓝星海）
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.5, this.height * 0.46, 20,
      this.width * 0.5, this.height * 0.5, Math.max(this.width, this.height) * 0.82
    );
    bgGrad.addColorStop(0, '#0a0f1e');
    bgGrad.addColorStop(0.58, '#05070e');
    bgGrad.addColorStop(1, '#020307');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. 柔光星云尘埃（随视角轻微视差旋转）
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

    // 3. 背景闪烁星尘
    for (const s of this.bgStars) {
      const r = this._rotatePoint(s.x, s.y, s.z);
      const zCam = 520 + r.z;
      if (zCam <= 40) continue;
      const sc = 460 / zCam;
      const sx = this.width * 0.5 + r.x * sc;
      const sy = this.height * 0.5 + r.y * sc;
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

    // 5. 收集与当前选中节点相连的邻居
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
      ctx.globalAlpha = isActive ? (this.selectedId ? 0.92 : 0.62) * depthAlpha : 0.14 * depthAlpha;

      const grad = ctx.createLinearGradient(pf.sx, pf.sy, pt.sx, pt.sy);
      grad.addColorStop(0, style.line);
      grad.addColorStop(0.5, isActive && this.selectedId ? '#fff2d2' : style.line);
      grad.addColorStop(1, style.line);

      ctx.strokeStyle = grad;
      ctx.lineWidth = isActive && this.selectedId ? 1.45 : 0.85;
      ctx.beginPath();
      ctx.moveTo(pf.sx, pf.sy);
      ctx.lineTo(pt.sx, pt.sy);
      ctx.stroke();

      // 选中时在连线上流动一颗微小星光脉冲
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

    // 7. 按深度从远到近排序绘制星辰节点与名称标签
    projected.sort((a, b) => b.depth - a.depth);
    this.projectedNodes = projected;

    for (const p of projected) {
      const isSelected = p.id === this.selectedId;
      const isHovered = p.id === this.hoveredId;
      const isConnected = !this.selectedId || connectedIds.has(p.id);
      const pulse = 0.9 + 0.1 * Math.sin(this.time * 2.1 + p.phase);
      const depthAlpha = Math.max(0.35, Math.min(1, 1.05 - p.depth / 480));
      const baseAlpha = isConnected ? depthAlpha : depthAlpha * 0.34;

      ctx.save();
      ctx.globalAlpha = baseAlpha;

      // 柔和外圈光晕
      const haloR = p.radius * (isSelected ? 5.2 : isHovered ? 4.4 : 3.4) * pulse;
      const halo = ctx.createRadialGradient(p.sx, p.sy, 0, p.sx, p.sy, haloR);
      halo.addColorStop(0, '#ffffff');
      halo.addColorStop(0.22, p.color);
      halo.addColorStop(0.55, this._hexToRgba(p.color, 0.24));
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, haloR, 0, Math.PI * 2);
      ctx.fill();

      // 精致十字星芒
      if (isSelected || isHovered || p.isUser || p.radius > 5.2) {
        const spikeLen = p.radius * (isSelected ? 4.2 : 2.6) * pulse;
        ctx.strokeStyle = this._hexToRgba(p.color, isSelected ? 0.72 : 0.42);
        ctx.lineWidth = isSelected ? 1.15 : 0.75;
        ctx.beginPath();
        ctx.moveTo(p.sx - spikeLen, p.sy);
        ctx.lineTo(p.sx + spikeLen, p.sy);
        ctx.moveTo(p.sx, p.sy - spikeLen);
        ctx.lineTo(p.sx, p.sy + spikeLen);
        ctx.stroke();
      }

      // 选中时的双环鎏金罗盘准星（高度还原参考视频！）
      if (isSelected) {
        ctx.save();
        ctx.translate(p.sx, p.sy);
        const outerR = p.radius * 3.1 + 7;
        const innerR = p.radius * 1.9 + 3;

        // 外淡金虚光圈
        ctx.strokeStyle = 'rgba(235, 206, 148, 0.78)';
        ctx.lineWidth = 1.15;
        ctx.beginPath();
        ctx.arc(0, 0, outerR, 0, Math.PI * 2);
        ctx.stroke();

        // 内细金圈
        ctx.strokeStyle = 'rgba(255, 240, 204, 0.48)';
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(0, 0, innerR, 0, Math.PI * 2);
        ctx.stroke();

        // 缓慢旋转的四向刻度针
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

      // 明亮星核
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, p.radius * 0.62, 0, Math.PI * 2);
      ctx.fill();

      // 节点上方角色名称（清晰柔和投影，随景深微缩放）
      const fontSize = Math.round(Math.max(10.5, Math.min(14.5, (isSelected ? 14 : 11.8) * Math.pow(p.scale, 0.22))));
      ctx.font = `${isSelected || p.isUser ? '600' : '500'} ${fontSize}px "Noto Serif SC", "PingFang SC", "Microsoft YaHei", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';

      const labelY = p.sy - (isSelected ? p.radius * 3.1 + 14 : p.radius + 9);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.92)';
      ctx.shadowBlur = 7;
      ctx.fillStyle = isSelected ? '#ffe7b3' : isHovered ? '#ffffff' : isConnected ? '#f0f4ff' : '#9aa6bf';
      ctx.fillText(p.isUser ? `✦ ${p.name}` : p.name, p.sx, labelY);

      ctx.restore();
    }

    // 8. 细微四角金边装饰线（保留参考视频的典雅星图边框感，不含顶部杂乱按钮）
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
