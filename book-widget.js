import { getFloatingDockEntry, prefersReducedMotion } from './host.js';
import { getCachedMediaUrl, hydrateMediaElements, isMediaRef } from './media-store.js';

// book-widget.js — 悬浮复古哑光做旧皮质精装记录册 v2.4.4
// 哑光做旧暗褐红旧革封面（无反光亮面、无封面文字）、氧化古铜铆钉护角、压花三角齿纹边框、双皮带搭扣、茶染泛黄书页与布质书签。
// 点击动画严格保持 1:2 等比例（展开宽 = 2 × 单页封面宽）：解扣 → 原地直立打开 → 沿底边向后倒下 → 低视角快速连续翻页。

function createVintageCoverSVG(customCoverUrl = '', p = 'cg-vb') {
  const rawCover = String(customCoverUrl || '').trim();
  const escSvg = (v) => String(v || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let customImg = '';
  if (rawCover && isMediaRef(rawCover)) {
    const cached = getCachedMediaUrl(rawCover);
    const hrefAttr = cached ? `href="${escSvg(cached)}" ` : '';
    const disp = cached ? '' : 'display:none;';
    customImg = `<image ${hrefAttr}data-cg-media="${escSvg(rawCover)}" x="14" y="13" width="68" height="98" preserveAspectRatio="xMidYMid slice" clip-path="url(#${p}-inner-clip)" opacity="0.88" style="filter:sepia(0.22) contrast(0.92) brightness(0.9);${disp}"/>`;
  } else if (rawCover && /^(?:https?:|data:image\/|blob:|\/|\.)/i.test(rawCover)) {
    customImg = `<image href="${escSvg(rawCover)}" x="14" y="13" width="68" height="98" preserveAspectRatio="xMidYMid slice" clip-path="url(#${p}-inner-clip)" opacity="0.88" style="filter:sepia(0.22) contrast(0.92) brightness(0.9);"/>`;
  }

  const topTeeth = Array.from({ length: 24 }, (_, i) => {
    const x = 14 + i * 2.85;
    return `M${x.toFixed(2)},8.8 L${(x + 1.42).toFixed(2)},5.9 L${(x + 2.85).toFixed(2)},8.8`;
  }).join(' ');
  const botTeeth = Array.from({ length: 24 }, (_, i) => {
    const x = 14 + i * 2.85;
    return `M${x.toFixed(2)},115.2 L${(x + 1.42).toFixed(2)},118.1 L${(x + 2.85).toFixed(2)},115.2`;
  }).join(' ');
  const leftTeeth = Array.from({ length: 32 }, (_, i) => {
    const y = 14 + i * 3.0;
    return `M10.4,${y.toFixed(2)} L7.5,${(y + 1.5).toFixed(2)} L10.4,${(y + 3.0).toFixed(2)}`;
  }).join(' ');
  const rightTeeth = Array.from({ length: 32 }, (_, i) => {
    const y = 14 + i * 3.0;
    return `M85.6,${y.toFixed(2)} L88.5,${(y + 1.5).toFixed(2)} L85.6,${(y + 3.0).toFixed(2)}`;
  }).join(' ');

  return `<svg class="cg-fc-svg" viewBox="0 0 96 124" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none">
    <defs>
      <!-- 低饱和哑光做旧暗褐红旧革（平实无亮面高光） -->
      <linearGradient id="${p}-leather" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#4c2319"/>
        <stop offset="38%" stop-color="#411d14"/>
        <stop offset="72%" stop-color="#35160f"/>
        <stop offset="100%" stop-color="#29100a"/>
      </linearGradient>
      <!-- 仅四周边缘做旧暗渍（中心完全透明，绝不产生亮面光斑） -->
      <radialGradient id="${p}-vignette" cx="50%" cy="48%" r="64%">
        <stop offset="0%" stop-color="#1b0905" stop-opacity="0"/>
        <stop offset="60%" stop-color="#1b0905" stop-opacity="0.14"/>
        <stop offset="100%" stop-color="#120502" stop-opacity="0.58"/>
      </radialGradient>
      <!-- 干革磨白边角微尘（哑光灰棕） -->
      <radialGradient id="${p}-rub-b" cx="76%" cy="84%" r="36%">
        <stop offset="0%" stop-color="#6b4331" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#6b4331" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${p}-rub-t" cx="26%" cy="22%" r="32%">
        <stop offset="0%" stop-color="#623c2b" stop-opacity="0.16"/>
        <stop offset="100%" stop-color="#623c2b" stop-opacity="0"/>
      </radialGradient>
      <!-- 左侧书脊哑光折痕阴影（无高光反光条） -->
      <linearGradient id="${p}-spine-shade" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#160603" stop-opacity="0.80"/>
        <stop offset="34%" stop-color="#5a3122" stop-opacity="0.20"/>
        <stop offset="70%" stop-color="#280d07" stop-opacity="0.34"/>
        <stop offset="100%" stop-color="#120402" stop-opacity="0.78"/>
      </linearGradient>
      <!-- 氧化哑光古铜 / 做旧黄铜金属（去除刺眼亮金反光） -->
      <linearGradient id="${p}-brass" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#967f52"/>
        <stop offset="38%" stop-color="#76613a"/>
        <stop offset="74%" stop-color="#564527"/>
        <stop offset="100%" stop-color="#382c17"/>
      </linearGradient>
      <linearGradient id="${p}-brass-r" x1="100%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#927b4f"/>
        <stop offset="40%" stop-color="#725d37"/>
        <stop offset="76%" stop-color="#524224"/>
        <stop offset="100%" stop-color="#352915"/>
      </linearGradient>
      <radialGradient id="${p}-rivet" cx="40%" cy="36%" r="68%">
        <stop offset="0%" stop-color="#a89060"/>
        <stop offset="52%" stop-color="#6c5833"/>
        <stop offset="100%" stop-color="#2f2310"/>
      </radialGradient>
      <!-- 细密干革颗粒纹理 -->
      <filter id="${p}-grain" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="1.25" numOctaves="4" seed="17" result="noise"/>
        <feColorMatrix type="matrix" values="0.26 0 0 0 0.04  0.15 0 0 0 0.02  0.09 0 0 0 0.01  0 0 0 0.44 0" in="noise" result="colored"/>
        <feComposite in="colored" in2="SourceGraphic" operator="in"/>
      </filter>
      <!-- 大尺度斑驳陈旧包浆 / 水渍暗斑 -->
      <filter id="${p}-patina" x="0%" y="0%" width="100%" height="100%">
        <feTurbulence type="fractalNoise" baseFrequency="0.068" numOctaves="3" seed="5" result="blotch"/>
        <feColorMatrix type="matrix" values="0.16 0 0 0 0.02  0.08 0 0 0 0.01  0.05 0 0 0 0.005  0 0 0 0.34 0" in="blotch" result="stain"/>
        <feComposite in="stain" in2="SourceGraphic" operator="in"/>
      </filter>
      <clipPath id="${p}-cover-clip">
        <rect x="0.6" y="0.6" width="94.8" height="122.8" rx="2.0"/>
      </clipPath>
      <clipPath id="${p}-inner-clip">
        <rect x="13.6" y="12.4" width="68.8" height="99.2" rx="1"/>
      </clipPath>
    </defs>

    <g clip-path="url(#${p}-cover-clip)">
      <!-- 哑光旧革基底 -->
      <rect x="0" y="0" width="96" height="124" fill="url(#${p}-leather)"/>
      <!-- 斑驳岁月包浆暗渍 -->
      <rect x="0" y="0" width="96" height="124" fill="#1e0b06" filter="url(#${p}-patina)" opacity="0.82"/>
      <!-- 细密干革磨砂颗粒 -->
      <rect x="0" y="0" width="96" height="124" fill="#3a2016" filter="url(#${p}-grain)" opacity="0.88"/>
      <!-- 轻微干革磨白区域（低饱和哑光） -->
      <rect x="0" y="0" width="96" height="124" fill="url(#${p}-rub-b)"/>
      <rect x="0" y="0" width="96" height="124" fill="url(#${p}-rub-t)"/>
      <!-- 四周手汗/灰尘暗角 -->
      <rect x="0" y="0" width="96" height="124" fill="url(#${p}-vignette)"/>

      <!-- 岁月暗斑（角落与搭扣周边自然磨损污痕） -->
      <ellipse cx="18" cy="108" rx="14" ry="9" fill="#180703" opacity="0.28"/>
      <ellipse cx="79" cy="44" rx="8" ry="11" fill="#160602" opacity="0.24"/>
      <ellipse cx="79" cy="81" rx="8" ry="11" fill="#160602" opacity="0.24"/>
      <ellipse cx="42" cy="68" rx="18" ry="11" fill="#210b06" opacity="0.16"/>
      <ellipse cx="64" cy="24" rx="12" ry="7" fill="#1a0804" opacity="0.20"/>

      <!-- 自然不规则干革折痕与细微磨损（哑光灰褐，绝不刺眼） -->
      <path d="M16,104 Q28,96 36,92 T58,83 L71,76" fill="none" stroke="#6f4632" stroke-width="0.65" opacity="0.26" stroke-linecap="round"/>
      <path d="M16,104.7 Q28,96.7 36,92.7 T58,83.7 L71,76.7" fill="none" stroke="#180603" stroke-width="0.55" opacity="0.30"/>
      <path d="M24,62 Q35,66 44,72 T64,86" fill="none" stroke="#663e2b" stroke-width="0.5" opacity="0.22" stroke-linecap="round"/>
      <path d="M29,111 Q39,101 47,94" fill="none" stroke="#744b36" stroke-width="0.55" opacity="0.22" stroke-linecap="round"/>
      <path d="M62,31 Q67,44 65,57 T69,71" fill="none" stroke="#180603" stroke-width="0.7" opacity="0.28"/>
      <path d="M19,49 Q27,47 34,51" fill="none" stroke="#6d4532" stroke-width="0.48" opacity="0.22"/>
      <path d="M51,105 Q61,103 73,108" fill="none" stroke="#734935" stroke-width="0.5" opacity="0.20"/>
      <!-- 书脊反复翻折产生的纵向细裂纹 -->
      <path d="M8.6,22 L8.3,34 M8.9,46 L8.5,63 M8.4,78 L8.8,95 M9.3,68 L9.1,76" fill="none" stroke="#6e4632" stroke-width="0.45" opacity="0.30"/>
      <!-- 细碎干裂点蚀 -->
      <circle cx="28" cy="84" r="0.65" fill="#170603" opacity="0.38"/>
      <circle cx="53" cy="54" r="0.55" fill="#170603" opacity="0.34"/>
      <circle cx="71" cy="96" r="0.75" fill="#170603" opacity="0.36"/>
      <circle cx="38" cy="48" r="0.5" fill="#6f4733" opacity="0.26"/>
      <circle cx="64" cy="64" r="0.55" fill="#6f4733" opacity="0.22"/>
      <circle cx="22" cy="76" r="0.6" fill="#6d4430" opacity="0.24"/>

      <!-- 左侧书脊隆起与压槽（哑光磨旧） -->
      <rect x="0" y="0" width="6.2" height="124" fill="url(#${p}-spine-shade)"/>
      <line x1="6.3" y1="0" x2="6.3" y2="124" stroke="#140502" stroke-width="1.35"/>
      <line x1="7.3" y1="0" x2="7.3" y2="124" stroke="#683d29" stroke-width="0.48" opacity="0.36"/>

      <!-- 外围盲压双线框 -->
      <rect x="6.5" y="4.6" width="83" height="114.8" fill="none" stroke="#160502" stroke-width="1.25"/>
      <rect x="7.5" y="5.6" width="81" height="112.8" fill="none" stroke="#673c28" stroke-width="0.42" opacity="0.34"/>

      <!-- 四边压花三角齿纹带 -->
      <path d="${topTeeth} ${botTeeth} ${leftTeeth} ${rightTeeth}" fill="none" stroke="#170502" stroke-width="0.75" opacity="0.82"/>
      <path d="${topTeeth} ${botTeeth}" fill="none" stroke="#6c402b" stroke-width="0.3" opacity="0.28" transform="translate(0,0.45)"/>

      <!-- 内层盲压三重框 -->
      <rect x="11.2" y="9.8" width="73.6" height="104.4" fill="none" stroke="#140502" stroke-width="1.3"/>
      <rect x="12.2" y="10.8" width="71.6" height="102.4" fill="none" stroke="#693e2a" stroke-width="0.44" opacity="0.30"/>
      <rect x="13.8" y="12.4" width="68.4" height="99.2" fill="none" stroke="#1e0804" stroke-width="0.72" opacity="0.72"/>

      <!-- 用户自定义封皮底图（选填，轻柔复古色调融合） -->
      ${customImg}

      <!-- 上中凹陷圆角矩形铭牌框（严格留空，无任何封面文字） -->
      <rect x="21.0" y="21.0" width="54.0" height="20.2" rx="3.2" fill="#230b06" fill-opacity="0.38" stroke="#140402" stroke-width="1.3"/>
      <rect x="22.1" y="22.1" width="51.8" height="18.0" rx="2.4" fill="none" stroke="#683d29" stroke-width="0.46" opacity="0.34"/>
      <rect x="23.0" y="23.0" width="50.0" height="16.2" rx="1.8" fill="none" stroke="#1c0703" stroke-width="0.42" opacity="0.52"/>
    </g>

    <!-- 外缘硬壳哑光磨损描边 -->
    <rect x="0.6" y="0.6" width="94.8" height="122.8" rx="2.0" fill="none" stroke="#190703" stroke-width="1.25"/>
    <line x1="1.6" y1="1.25" x2="94.4" y2="1.25" stroke="#6b422e" stroke-width="0.48" opacity="0.32"/>
    <line x1="1.6" y1="122.7" x2="94.4" y2="122.7" stroke="#623c2a" stroke-width="0.45" opacity="0.28"/>

    <!-- 四角氧化哑光古铜雕花包角（带旧化锈迹暗影，无亮面反光） -->
    <!-- 左上 -->
    <g>
      <path d="M0.6,0.6 L14.8,0.6 L14.0,3.8 Q10.0,4.8 8.8,9.0 L5.6,10.6 L3.6,15.2 L0.6,16.0 Z"
        fill="url(#${p}-brass)" stroke="#211507" stroke-width="0.82" stroke-linejoin="round"/>
      <path d="M1.6,1.6 L12.4,1.6 M1.6,1.6 L1.6,13.2" stroke="#ab9464" stroke-width="0.52" opacity="0.32"/>
      <circle cx="4.9" cy="4.9" r="1.6" fill="url(#${p}-rivet)" stroke="#211607" stroke-width="0.52"/>
      <circle cx="8.0" cy="3.6" r="0.6" fill="#2c210e" opacity="0.36"/>
    </g>
    <!-- 右上 -->
    <g>
      <path d="M95.4,0.6 L76.2,0.6 L77.0,4.0 Q82.5,4.8 84.3,9.0 L88.2,10.6 L90.4,15.8 L95.4,17.0 Z"
        fill="url(#${p}-brass-r)" stroke="#211507" stroke-width="0.82" stroke-linejoin="round"/>
      <path d="M94.3,1.6 L78.4,1.6 M94.3,1.6 L94.3,14.8" stroke="#a68f60" stroke-width="0.52" opacity="0.28"/>
      <circle cx="90.5" cy="5.0" r="1.7" fill="url(#${p}-rivet)" stroke="#211607" stroke-width="0.52"/>
      <circle cx="87.8" cy="8.2" r="0.8" fill="#2a1f0d" opacity="0.44"/>
      <circle cx="83.4" cy="3.4" r="0.55" fill="#2c2311" opacity="0.34"/>
    </g>
    <!-- 左下 -->
    <g>
      <path d="M0.6,123.4 L15.0,123.4 L14.2,120.0 Q10.0,119.0 8.8,114.8 L5.6,113.4 L3.6,108.6 L0.6,107.8 Z"
        fill="url(#${p}-brass)" stroke="#211507" stroke-width="0.82" stroke-linejoin="round"/>
      <path d="M1.6,122.4 L1.6,110.2" stroke="#9e8759" stroke-width="0.48" opacity="0.26"/>
      <circle cx="4.9" cy="119.1" r="1.6" fill="url(#${p}-rivet)" stroke="#211607" stroke-width="0.52"/>
      <circle cx="7.4" cy="120.4" r="0.65" fill="#281d0b" opacity="0.38"/>
    </g>
    <!-- 右下 -->
    <g>
      <path d="M95.4,123.4 L76.2,123.4 L77.0,120.0 Q82.5,119.2 84.3,115.0 L88.2,113.4 L90.4,108.2 L95.4,107.0 Z"
        fill="url(#${p}-brass-r)" stroke="#211507" stroke-width="0.82" stroke-linejoin="round"/>
      <path d="M94.3,122.4 L94.3,109.2" stroke="#998255" stroke-width="0.48" opacity="0.26"/>
      <circle cx="90.5" cy="119.0" r="1.7" fill="url(#${p}-rivet)" stroke="#211607" stroke-width="0.52"/>
      <circle cx="87.8" cy="115.8" r="0.8" fill="#2a1f0d" opacity="0.44"/>
    </g>

    <!-- 封面右侧两枚氧化古铜搭扣底座 -->
    <g class="cg-vb-clasp-base">
      <path d="M95.4,37.0 L90.5,37.0 Q88.8,40.2 86.6,42.1 Q85.5,43.5 86.6,44.9 Q88.8,46.8 90.5,50.0 L95.4,50.0 Z"
        fill="url(#${p}-brass-r)" stroke="#211507" stroke-width="0.72"/>
      <circle cx="91.6" cy="43.5" r="1.35" fill="url(#${p}-rivet)" stroke="#211607" stroke-width="0.46"/>
      <path d="M95.4,74.0 L90.5,74.0 Q88.8,77.2 86.6,79.1 Q85.5,80.5 86.6,81.9 Q88.8,83.8 90.5,87.0 L95.4,87.0 Z"
        fill="url(#${p}-brass-r)" stroke="#211507" stroke-width="0.72"/>
      <circle cx="91.6" cy="80.5" r="1.35" fill="url(#${p}-rivet)" stroke="#211607" stroke-width="0.46"/>
    </g>
  </svg>`;
}

function createClosedBookMarkup(customCoverUrl = '') {
  return `
  <svg class="cg-obs-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M12 7v4"/><path d="M10 9h4"/></svg>
  <div class="cg-book-scene" aria-hidden="true">
    <div class="cg-book-aura"></div>
    <div class="cg-book-sparkles">
      <span class="cg-spark cg-spark-1"></span>
      <span class="cg-spark cg-spark-2"></span>
      <span class="cg-spark cg-spark-3"></span>
    </div>

    <div class="cg-book-float">
      <div class="cg-vintage-stage">
        <div class="cg-vintage-book">
          <!-- 底部三色做旧布质丝带书签 -->
          <div class="cg-vb-ribbons">
            <span class="cg-vb-rib is-gold"></span>
            <span class="cg-vb-rib is-wine"></span>
            <span class="cg-vb-rib is-olive"></span>
          </div>

          <!-- 后硬壳封底（右侧微探做旧古铜包角） -->
          <div class="cg-vb-back">
            <span class="cg-vb-back-corner is-top"></span>
            <span class="cg-vb-back-corner is-bot"></span>
          </div>

          <!-- 右侧茶染泛黄厚书页切口 + 阶梯索引凹槽 -->
          <div class="cg-vb-fore-edge">
            <span class="cg-vb-notch" style="top:15%"></span>
            <span class="cg-vb-notch" style="top:35%"></span>
            <span class="cg-vb-notch" style="top:57%"></span>
            <span class="cg-vb-notch" style="top:78%"></span>
          </div>

          <!-- 左侧皮质书脊 -->
          <div class="cg-vb-spine"></div>

          <!-- 前硬壳哑光做旧皮面封面 -->
          <div class="cg-vb-front-outer">
            ${createVintageCoverSVG(customCoverUrl, 'cg-vb')}
          </div>

          <!-- 右侧双做旧棕红皮带与氧化古铜扣钩 -->
          <div class="cg-vb-strap is-top"><span class="cg-vb-hook"></span></div>
          <div class="cg-vb-strap is-bot"><span class="cg-vb-hook"></span></div>
        </div>
      </div>
    </div>

    <div class="cg-book-shadow"></div>
    <span class="cg-book-status-dot" title="同步状态"></span>
    <button type="button" class="cg-book-stow-btn" data-cg-stow-btn title="贴边收纳悬浮书" aria-label="贴边收纳悬浮书">›</button>
  </div>
  <div class="cg-stow-tab" aria-hidden="true">
    <span class="cg-stow-tab-grip"></span>
    <span class="cg-stow-tab-star">✦</span>
    <span class="cg-stow-tab-arrow">‹</span>
    <span class="cg-stow-tab-dot"></span>
  </div>
  `;
}

// 低视角平摊书本 SVG（viewBox 200x116，硬壳底板 x=8..192 占 92%，1:1 匹配 2×单页封面宽，配色同步哑光做旧）
function createLowAngleOpenBookSVG() {
  return `<svg class="cg-flip-svg" viewBox="0 0 200 116" xmlns="http://www.w3.org/2000/svg" overflow="visible">
    <defs>
      <linearGradient id="cg-lo-cover" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#36160e"/>
        <stop offset="22%" stop-color="#492016"/>
        <stop offset="50%" stop-color="#2d110a"/>
        <stop offset="78%" stop-color="#492016"/>
        <stop offset="100%" stop-color="#32140c"/>
      </linearGradient>
      <linearGradient id="cg-lo-edge-l" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#8b7d63"/>
        <stop offset="55%" stop-color="#ab9d82"/>
        <stop offset="100%" stop-color="#82745a"/>
      </linearGradient>
      <linearGradient id="cg-lo-edge-r" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#7f7158"/>
        <stop offset="45%" stop-color="#a89a7f"/>
        <stop offset="100%" stop-color="#887a60"/>
      </linearGradient>
      <linearGradient id="cg-lo-top-l" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#dfd3ba"/>
        <stop offset="68%" stop-color="#ece2cb"/>
        <stop offset="100%" stop-color="#c3b497"/>
      </linearGradient>
      <linearGradient id="cg-lo-top-r" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#c0b193"/>
        <stop offset="32%" stop-color="#ebe1c9"/>
        <stop offset="100%" stop-color="#ddd0b6"/>
      </linearGradient>
      <linearGradient id="cg-lo-brass" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#947d50"/>
        <stop offset="60%" stop-color="#6d5934"/>
        <stop offset="100%" stop-color="#3e3018"/>
      </linearGradient>
      <radialGradient id="cg-lo-shadow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#080301" stop-opacity="0.54"/>
        <stop offset="72%" stop-color="#080301" stop-opacity="0.18"/>
        <stop offset="100%" stop-color="#080301" stop-opacity="0"/>
      </radialGradient>
    </defs>

    <!-- 底部柔影 -->
    <ellipse cx="100" cy="105" rx="88" ry="6.8" fill="url(#cg-lo-shadow)"/>

    <!-- 左侧茶染旧书页顶面 -->
    <path d="M18,93.5 L34,68.5 Q67,60 100,66 L100,91 Q62,79 18,93.5 Z"
      fill="url(#cg-lo-top-l)" stroke="#9e8f72" stroke-width="0.65" stroke-linejoin="round"/>
    <!-- 右侧茶染旧书页顶面 -->
    <path d="M182,93.5 L166,68.5 Q133,60 100,66 L100,91 Q138,79 182,93.5 Z"
      fill="url(#cg-lo-top-r)" stroke="#9e8f72" stroke-width="0.65" stroke-linejoin="round"/>

    <!-- 左侧正面厚书页分层切口 -->
    <path d="M13,98.2 L18,93.2 Q60,79.5 100,91.2 L100,98.2 Q64,92.4 13,98.2 Z"
      fill="url(#cg-lo-edge-l)" stroke="#62553f" stroke-width="0.62" stroke-linejoin="round"/>
    <path d="M16.5,95.4 Q61,83.5 96.5,93.5" fill="none" stroke="#6c5e47" stroke-width="0.52" opacity="0.72"/>
    <path d="M20,97.0 Q62,87.5 95,95.6" fill="none" stroke="#584b36" stroke-width="0.48" opacity="0.6"/>

    <!-- 右侧正面厚书页分层切口 -->
    <path d="M187,98.2 L182,93.2 Q140,79.5 100,91.2 L100,98.2 Q136,92.4 187,98.2 Z"
      fill="url(#cg-lo-edge-r)" stroke="#62553f" stroke-width="0.62" stroke-linejoin="round"/>
    <path d="M183.5,95.4 Q139,83.5 103.5,93.5" fill="none" stroke="#6c5e47" stroke-width="0.52" opacity="0.72"/>
    <path d="M180,97.0 Q138,87.5 105,95.6" fill="none" stroke="#584b36" stroke-width="0.48" opacity="0.6"/>

    <!-- 翻页掠过时的动态投影 -->
    <path class="cg-lo-cast-shadow" d="" fill="#24170a" opacity="0"/>

    <!-- 哑光暗褐红硬壳底板 + 居中拱形书脊（x=8..192，严格占 92%） -->
    <path d="M8,98.6 L89,96.8 Q100,104.8 111,96.8 L192,98.6 L192,102.0 L112,100.1 Q100,108.0 88,100.1 L8,102.0 Z"
      fill="url(#cg-lo-cover)" stroke="#1b0703" stroke-width="0.8" stroke-linejoin="round"/>
    <!-- 左右氧化古铜包角边饰 -->
    <rect x="7.8" y="98.3" width="10" height="3.8" rx="0.6" fill="url(#cg-lo-brass)" stroke="#211507" stroke-width="0.55"/>
    <rect x="182.2" y="98.3" width="10" height="3.8" rx="0.6" fill="url(#cg-lo-brass)" stroke="#211507" stroke-width="0.55"/>

    <!-- 中央拱形书脊暗腔 -->
    <path d="M89.8,97.6 Q100,89.4 110.2,97.6 Q100,102.8 89.8,97.6 Z"
      fill="#181213" stroke="#b3a07c" stroke-width="1.0" stroke-linejoin="round"/>
    <path d="M92.0,97.5 Q100,91.8 108.0,97.5" fill="none" stroke="#5c4c36" stroke-width="0.55" opacity="0.72"/>

    <!-- 前方右侧垂落的做旧布质丝带书签 -->
    <g class="cg-lo-ribbon">
      <path d="M115,93.4 Q119.5,94.4 123,99.8 L128.4,106.0 L123.2,103.8 L120.4,108.4 L117.8,99.5 Q116.4,95.4 113.2,94.0 Z"
        fill="#6e232a" stroke="#2c0b0f" stroke-width="0.48" stroke-linejoin="round"/>
      <path d="M120.5,93.8 Q124.2,94.8 127.0,99.2 L131.0,104.2 L127.4,102.7 L125.4,105.8 L123.4,99.0 Z"
        fill="#9a7d44" stroke="#3c2e14" stroke-width="0.42" stroke-linejoin="round" opacity="0.92"/>
    </g>

    <!-- 动态快速弧形翻页层 -->
    <g class="cg-lo-pages-layer"></g>

    <!-- 轻柔暖金微尘 -->
    <g class="cg-lo-sparks" pointer-events="none">
      <circle cx="100" cy="36" r="1.4" fill="#ecd8a8" opacity="0"/>
      <circle cx="82"  cy="44" r="1.1" fill="#d8b978" opacity="0"/>
      <circle cx="120" cy="40" r="1.2" fill="#e8cfa0" opacity="0"/>
    </g>
  </svg>`;
}

// 精确 4 点三次贝塞尔插值：保证曲线严格穿过 p0, p1(1/3), p2(2/3), p3(1)，杜绝尖角收窄或交叉
function interpCubicPts(p0, p1, p2, p3) {
  const c1x = (-5 * p0[0] + 18 * p1[0] - 9 * p2[0] + 2 * p3[0]) / 6;
  const c1y = (-5 * p0[1] + 18 * p1[1] - 9 * p2[1] + 2 * p3[1]) / 6;
  const c2x = (2 * p0[0] - 9 * p1[0] + 18 * p2[0] - 5 * p3[0]) / 6;
  const c2y = (2 * p0[1] - 9 * p1[1] + 18 * p2[1] - 5 * p3[1]) / 6;
  return [c1x, c1y, c2x, c2y];
}

function buildCurvedFlipPagePath(t) {
  const cx = 100;
  const sfy = 91.0;
  const sby = 66.0;

  const e = t < 0.5
    ? 2 * t * t
    : 1 - Math.pow(-2 * t + 2, 2) / 2;

  const env = Math.sin(e * Math.PI);
  const baseTh = e * Math.PI; // 0(右页) → π/2(竖起) → π(左页)

  // 前后两缘使用严格一致的单调滞后角，保证书页饱满舒展、绝不捏尖/交叉
  const sampleEdge = (u, rx, ry, sy, restingArch) => {
    const lag = env * 0.34 * Math.pow(u, 1.35);
    const th = Math.max(0.0, Math.min(Math.PI, baseTh - lag));
    const dome = restingArch * Math.sin(u * Math.PI) * (1 - 0.55 * env);
    const x = cx + Math.cos(th) * (rx * u);
    const y = sy - Math.sin(th) * (ry * u) - dome + 2.4 * u * Math.abs(Math.cos(th));
    return [x, y];
  };

  const f0 = [cx, sfy];
  const f1 = sampleEdge(0.34, 82, 46, sfy, 7.2);
  const f2 = sampleEdge(0.68, 82, 46, sfy, 7.2);
  const f3 = sampleEdge(1.00, 82, 46, sfy, 7.2);

  const b0 = [cx, sby];
  const b1 = sampleEdge(0.34, 66, 40, sby, 6.0);
  const b2 = sampleEdge(0.68, 66, 40, sby, 6.0);
  const b3 = sampleEdge(1.00, 66, 40, sby, 6.0);

  const [fc1x, fc1y, fc2x, fc2y] = interpCubicPts(f0, f1, f2, f3);
  const [bc1x, bc1y, bc2x, bc2y] = interpCubicPts(b3, b2, b1, b0);

  const f = (n) => n.toFixed(1);
  const d = [
    `M${f(f0[0])},${f(f0[1])}`,
    `C${f(fc1x)},${f(fc1y)} ${f(fc2x)},${f(fc2y)} ${f(f3[0])},${f(f3[1])}`,
    `L${f(b3[0])},${f(b3[1])}`,
    `C${f(bc1x)},${f(bc1y)} ${f(bc2x)},${f(bc2y)} ${f(b0[0])},${f(b0[1])}`,
    'Z',
  ].join(' ');

  // 哑光茶染旧羊皮纸动态明暗（随角度柔和过渡）
  let fill;
  let stroke = '#8e7f63';
  if (e < 0.38) {
    const k = e / 0.38;
    const r = Math.round(237 - k * 14);
    const g = Math.round(227 - k * 16);
    const b = Math.round(204 - k * 20);
    fill = `rgb(${r},${g},${b})`;
  } else if (e < 0.64) {
    const k = (e - 0.38) / 0.26;
    const dip = Math.sin(k * Math.PI);
    const r = Math.round(223 - dip * 26);
    const g = Math.round(211 - dip * 26);
    const b = Math.round(184 - dip * 26);
    fill = `rgb(${r},${g},${b})`;
    stroke = '#76684f';
  } else {
    const k = (e - 0.64) / 0.36;
    const r = Math.round(218 + k * 18);
    const g = Math.round(207 + k * 18);
    const b = Math.round(181 + k * 20);
    fill = `rgb(${r},${g},${b})`;
  }

  return { d, fill, stroke, e };
}

// 统一等比三段式动画：1. 原地直立打开 → 2. 沿底部书脊向后倒下 → 3. 同宽低视角快速翻页
function playOpenTiltFlip({ doc, win, anchorBtn, customCoverUrl, onComplete }) {
  doc.getElementById('cg-book-flip-stage')?.remove();

  const bookEl = anchorBtn.querySelector('.cg-vintage-book') || anchorBtn;
  const bRect = bookEl.getBoundingClientRect();
  const cw = Math.max(40, bRect.width || 60);
  const ch = Math.max(52, bRect.height || 77);

  // 严格等比：双页展开总宽 = 2 × 单页封面宽（微留 2% 书脊裕量），绝不异常拉长！
  const spreadW = cw * 2.02;
  const spineHalf = cw * 0.01;

  // 自然状态：前封面绕左侧书脊向左展开，因此理想左缘为 bRect.left - cw
  const idealLeft = bRect.left - cw - spineHalf;
  const clampedLeft = Math.min(
    Math.max(10, idealLeft),
    Math.max(10, win.innerWidth - spreadW - 10)
  );
  const shiftX = clampedLeft - idealLeft; // 若靠左边缘，展开时平滑右移防裁切

  const baseTop = Math.max(24, bRect.top);
  const baseBottom = baseTop + ch;

  // 低视角 SVG 容器：硬壳底板 x=8..192 (占 92%)，令 svgW * 0.92 === spreadW → 1:1 像素等宽！
  const svgW = spreadW / 0.92;
  const svgH = svgW * (116 / 200);
  // 硬壳底板 y=100/116 ≈ 0.862，使其底部精确落于直立书本底边 baseBottom
  const svgLeft = clampedLeft - svgW * 0.04;
  const svgTop = baseBottom - svgH * (100 / 116);

  const stage = doc.createElement('div');
  stage.id = 'cg-book-flip-stage';
  stage.className = 'cg-book-flip-stage';

  // 第 1+2 段：直立打开 → 向后倒下的 3D 克隆书
  const uprightWrap = doc.createElement('div');
  uprightWrap.className = 'cg-ot-upright-wrap';
  uprightWrap.style.left = `${(idealLeft).toFixed(1)}px`;
  uprightWrap.style.top = `${baseTop.toFixed(1)}px`;
  uprightWrap.style.width = `${spreadW.toFixed(1)}px`;
  uprightWrap.style.height = `${ch.toFixed(1)}px`;
  uprightWrap.style.setProperty('--cg-shift-x', `${shiftX.toFixed(1)}px`);
  uprightWrap.innerHTML = `
    <div class="cg-ot-tilt-pivot">
      <div class="cg-ot-spread">
        <!-- 底部三色做旧丝带 -->
        <div class="cg-ot-ribbons" style="left:${(cw * 1.48).toFixed(1)}px;">
          <span class="cg-vb-rib is-gold"></span>
          <span class="cg-vb-rib is-wine"></span>
          <span class="cg-vb-rib is-olive"></span>
        </div>
        <!-- 右半硬壳封底 + 右侧底页（初始位于原合上书本正上方） -->
        <div class="cg-ot-right-board" style="left:${(cw + spineHalf * 2).toFixed(1)}px;width:${cw.toFixed(1)}px;">
          <div class="cg-ot-page is-right">
            <span class="cg-vb-line is-title"></span>
            <span class="cg-vb-line"></span>
            <span class="cg-vb-line"></span>
            <span class="cg-vb-line is-short"></span>
            <span class="cg-vb-line"></span>
            <span class="cg-vb-line is-short"></span>
          </div>
        </div>
        <!-- 居中书脊条 -->
        <div class="cg-ot-spine-bar" style="left:${(cw - 1.5).toFixed(1)}px;"></div>
        <!-- 跟随封面掀开的两张轻薄过渡内页 -->
        <div class="cg-ot-fan-leaf is-leaf-b" style="left:${(cw + spineHalf).toFixed(1)}px;width:${(cw * 0.94).toFixed(1)}px;"></div>
        <div class="cg-ot-fan-leaf is-leaf-a" style="left:${(cw + spineHalf).toFixed(1)}px;width:${(cw * 0.94).toFixed(1)}px;"></div>
        <!-- 前硬壳封面（绕中缝书脊向左直立翻开 176°） -->
        <div class="cg-ot-front-pivot" style="left:${(cw + spineHalf * 2).toFixed(1)}px;width:${cw.toFixed(1)}px;">
          <div class="cg-ot-front-outer">
            ${createVintageCoverSVG(customCoverUrl, 'cg-vb-cl')}
          </div>
          <div class="cg-ot-front-inner">
            <div class="cg-ot-page is-left">
              <span class="cg-vb-line is-title"></span>
              <span class="cg-vb-line"></span>
              <span class="cg-vb-line"></span>
              <span class="cg-vb-line is-short"></span>
              <span class="cg-vb-line"></span>
            </div>
          </div>
        </div>
        <!-- 双旧皮带搭扣（先弹开） -->
        <div class="cg-ot-strap is-top" style="right:-${(cw * 0.10).toFixed(1)}px;width:${(cw * 0.145).toFixed(1)}px;"><span class="cg-vb-hook"></span></div>
        <div class="cg-ot-strap is-bot" style="right:-${(cw * 0.10).toFixed(1)}px;width:${(cw * 0.145).toFixed(1)}px;"><span class="cg-vb-hook"></span></div>
      </div>
    </div>
  `;

  // 第 3 段：同宽低视角平摊书本（承接向后倒下的瞬间）
  const lowWrap = doc.createElement('div');
  lowWrap.className = 'cg-ot-low-wrap';
  lowWrap.style.left = `${svgLeft.toFixed(1)}px`;
  lowWrap.style.top = `${svgTop.toFixed(1)}px`;
  lowWrap.style.width = `${svgW.toFixed(1)}px`;
  lowWrap.style.height = `${svgH.toFixed(1)}px`;
  lowWrap.innerHTML = `<div class="cg-flip-glow"></div>${createLowAngleOpenBookSVG()}`;

  // 在原书位置放置轻量防穿透透明护盾，防止 3D 展开期间的合成 click 或误触点到后方角色卡
  const shieldRect = anchorBtn.getBoundingClientRect();
  const hitShield = doc.createElement('div');
  hitShield.className = 'cg-flip-hit-shield';
  hitShield.style.left = `${Math.max(0, shieldRect.left - 14).toFixed(1)}px`;
  hitShield.style.top = `${Math.max(0, shieldRect.top - 14).toFixed(1)}px`;
  hitShield.style.width = `${(Math.max(48, shieldRect.width) + 28).toFixed(1)}px`;
  hitShield.style.height = `${(Math.max(48, shieldRect.height) + 28).toFixed(1)}px`;
  const swallow = (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
  };
  for (const evtName of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'touchstart', 'touchend']) {
    hitShield.addEventListener(evtName, swallow, { passive: false });
  }
  stage.appendChild(hitShield);
  stage.appendChild(lowWrap);
  stage.appendChild(uprightWrap);
  doc.body.appendChild(stage);

  // 立刻隐藏原静态悬浮书，避免重影
  anchorBtn.classList.add('is-anim-hidden');

  const svgNS = 'http://www.w3.org/2000/svg';
  const pagesLayer = lowWrap.querySelector('.cg-lo-pages-layer');
  const castShadow = lowWrap.querySelector('.cg-lo-cast-shadow');
  const sparks = Array.from(lowWrap.querySelectorAll('.cg-lo-sparks circle'));
  const ribbon = lowWrap.querySelector('.cg-lo-ribbon');

  // 时间轴（ms）：
  // 0 ~ 250   : Phase 1 — 解扣并原地直立打开双页（宽度 cw → 2*cw）
  // 240 ~ 450 : Phase 2 — 翻开的书本沿底边向后倒下（rotateX 0 → 70deg）
  // 375 ~ 455 : 与同宽低视角 SVG 平滑交叉淡入承接
  // 420 ~ 930 : Phase 3 — 低视角快速连续翻动 7 张饱满弧形书页
  const PAGE_COUNT = 7;
  const STAGGER = 56;
  const PAGE_DUR = 225;
  const FLIP_START = 415;
  const TOTAL_DUR = FLIP_START + (PAGE_COUNT - 1) * STAGGER + PAGE_DUR + 45; // ~1020ms

  const pageEls = [];
  for (let i = 0; i < PAGE_COUNT; i++) {
    const p = doc.createElementNS(svgNS, 'path');
    p.setAttribute('stroke-width', '0.68');
    p.setAttribute('stroke-linejoin', 'round');
    p.setAttribute('opacity', '0');
    pagesLayer.appendChild(p);
    pageEls.push(p);
  }

  let rafId = null;
  let watchdogId = null;
  let fadeTimerId = null;
  let cancelled = false;
  let finished = false;
  let tilted = false;
  let swapped = false;
  let t0 = null;

  const finishOnce = () => {
    if (cancelled || finished) return;
    finished = true;
    if (rafId) { win.cancelAnimationFrame(rafId); rafId = null; }
    if (watchdogId) { win.clearTimeout(watchdogId); watchdogId = null; }
    onComplete?.();
    lowWrap.classList.add('is-fade-out');
    fadeTimerId = win.setTimeout(() => stage.remove(), 200);
  };

  watchdogId = win.setTimeout(finishOnce, TOTAL_DUR + 320);

  win.requestAnimationFrame(() => {
    if (!cancelled) uprightWrap.classList.add('is-opened');
  });

  const tick = (now) => {
    if (cancelled || finished) return;
    if (t0 === null) t0 = now;
    const elapsed = Math.max(0, now - t0);

    if (!tilted && elapsed >= 235) {
      tilted = true;
      uprightWrap.classList.add('is-tilting-back');
    }

    if (!swapped && elapsed >= 370) {
      swapped = true;
      lowWrap.classList.add('is-visible');
      uprightWrap.classList.add('is-handed-off');
    }

    if (swapped) {
      if (ribbon) {
        const sway = Math.sin((elapsed - 370) * 0.022) * 2.8;
        ribbon.setAttribute('transform', `rotate(${sway.toFixed(1)} 117 94)`);
      }

      const activeDraw = [];
      for (let i = 0; i < PAGE_COUNT; i++) {
        const localT = (elapsed - (FLIP_START + i * STAGGER)) / PAGE_DUR;
        const el = pageEls[i];
        if (localT <= 0 || localT >= 1) {
          el.setAttribute('opacity', '0');
          continue;
        }
        const geom = buildCurvedFlipPagePath(localT);
        const fadeIn = Math.min(1, localT * 10);
        const fadeOut = Math.min(1, (1 - localT) * 10);
        const opacity = Math.min(fadeIn, fadeOut) * 0.99;
        const sortKey = geom.e < 0.5 ? (100 - i) : (200 + i);
        activeDraw.push({ el, geom, opacity, sortKey });
      }

      activeDraw.sort((a, b) => a.sortKey - b.sortKey);
      for (const item of activeDraw) {
        item.el.setAttribute('d', item.geom.d);
        item.el.setAttribute('fill', item.geom.fill);
        item.el.setAttribute('stroke', item.geom.stroke);
        item.el.setAttribute('opacity', item.opacity.toFixed(3));
        pagesLayer.appendChild(item.el);
      }

      if (castShadow && activeDraw.length) {
        const avgE = activeDraw.reduce((s, x) => s + x.geom.e, 0) / activeDraw.length;
        const sx = 100 + Math.cos(avgE * Math.PI) * 46;
        const w = 18 + Math.sin(avgE * Math.PI) * 18;
        castShadow.setAttribute(
          'd',
          `M100,91 L${(sx - w * 0.5).toFixed(1)},85 L${(sx + w * 0.5).toFixed(1)},85 L100,66 Z`
        );
        castShadow.setAttribute('opacity', (0.13 * Math.sin(avgE * Math.PI)).toFixed(3));
      } else if (castShadow) {
        castShadow.setAttribute('opacity', '0');
      }

      sparks.forEach((sp, idx) => {
        const st = (elapsed - (FLIP_START + 40 + idx * 90)) / 440;
        if (st <= 0 || st >= 1) {
          sp.setAttribute('opacity', '0');
        } else {
          const op = Math.sin(st * Math.PI) * 0.72;
          const dy = -st * 16;
          const dx = Math.sin(st * 4 + idx) * 4.5;
          sp.setAttribute('opacity', op.toFixed(2));
          sp.setAttribute('transform', `translate(${dx.toFixed(1)}, ${dy.toFixed(1)})`);
        }
      });
    }

    if (elapsed >= TOTAL_DUR - 120) {
      lowWrap.classList.add('is-bloom');
    }

    if (elapsed < TOTAL_DUR) {
      rafId = win.requestAnimationFrame(tick);
    } else {
      finishOnce();
    }
  };

  rafId = win.requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    if (rafId) win.cancelAnimationFrame(rafId);
    if (watchdogId) win.clearTimeout(watchdogId);
    if (fadeTimerId) win.clearTimeout(fadeTimerId);
    anchorBtn.classList.remove('is-anim-hidden');
    stage.remove();
  };
}

// 计算悬浮书未缩放时的精确锚点（避免 is-hidden-for-modal 的 scale(0.9) 导致像素偏差）
function getUnscaledBookRect(anchorBtn, settings, win) {
  const size = Number(settings?.bookSize) || 84;
  const cw = Math.max(40, size * 0.72);
  const ch = Math.max(52, size * 0.92);
  const vw = win?.innerWidth || 390;
  const vh = win?.innerHeight || 720;
  const btnRect = anchorBtn.getBoundingClientRect();
  const valid = btnRect.width > 10 && btnRect.height > 10;
  const cx = valid ? (btnRect.left + btnRect.width * 0.5) : (vw - size * 0.5 - 18);
  const cy = valid ? (btnRect.top + btnRect.height * 0.5) : (vh - size * 0.5 - 112);
  return {
    left: Math.min(Math.max(12, cx - cw * 0.5 - 3), Math.max(12, vw - cw - 12)),
    top: Math.min(Math.max(24, cy - ch * 0.5), Math.max(24, vh - ch - 12)),
    width: cw,
    height: ch,
  };
}

// 逆向等比合书动画：低视角回翻 3 页 → 书本竖直立起 → 封面合拢 → 双搭扣扣紧 → 回归悬浮书
function playCloseTiltShut({ doc, win, anchorBtn, settings, onComplete }) {
  doc.getElementById('cg-book-flip-stage')?.remove();

  const customCoverUrl = settings?.customCoverUrl || '';
  const bRect = getUnscaledBookRect(anchorBtn, settings, win);
  const cw = bRect.width;
  const ch = bRect.height;

  const spreadW = cw * 2.02;
  const spineHalf = cw * 0.01;
  const idealLeft = bRect.left - cw - spineHalf;
  const clampedLeft = Math.min(
    Math.max(10, idealLeft),
    Math.max(10, win.innerWidth - spreadW - 10)
  );
  const shiftX = clampedLeft - idealLeft;
  const baseTop = Math.max(24, bRect.top);
  const baseBottom = baseTop + ch;

  const svgW = spreadW / 0.92;
  const svgH = svgW * (116 / 200);
  const svgLeft = clampedLeft - svgW * 0.04;
  const svgTop = baseBottom - svgH * (100 / 116);

  const stage = doc.createElement('div');
  stage.id = 'cg-book-flip-stage';
  stage.className = 'cg-book-flip-stage';

  // 直立 3D 克隆书（初始处于：已打开 + 已向后倒下 + 已偏移）
  const uprightWrap = doc.createElement('div');
  uprightWrap.className = 'cg-ot-upright-wrap is-closing-mode is-opened is-tilting-back is-handed-off';
  uprightWrap.style.left = `${idealLeft.toFixed(1)}px`;
  uprightWrap.style.top = `${baseTop.toFixed(1)}px`;
  uprightWrap.style.width = `${spreadW.toFixed(1)}px`;
  uprightWrap.style.height = `${ch.toFixed(1)}px`;
  uprightWrap.style.setProperty('--cg-shift-x', `${shiftX.toFixed(1)}px`);
  uprightWrap.innerHTML = `
    <div class="cg-ot-tilt-pivot">
      <div class="cg-ot-spread">
        <div class="cg-ot-ribbons" style="left:${(cw * 1.48).toFixed(1)}px;">
          <span class="cg-vb-rib is-gold"></span>
          <span class="cg-vb-rib is-wine"></span>
          <span class="cg-vb-rib is-olive"></span>
        </div>
        <div class="cg-ot-right-board" style="left:${(cw + spineHalf * 2).toFixed(1)}px;width:${cw.toFixed(1)}px;">
          <div class="cg-ot-page is-right">
            <span class="cg-vb-line is-title"></span>
            <span class="cg-vb-line"></span>
            <span class="cg-vb-line"></span>
            <span class="cg-vb-line is-short"></span>
            <span class="cg-vb-line"></span>
            <span class="cg-vb-line is-short"></span>
          </div>
        </div>
        <div class="cg-ot-spine-bar" style="left:${(cw - 1.5).toFixed(1)}px;"></div>
        <div class="cg-ot-fan-leaf is-leaf-b" style="left:${(cw + spineHalf).toFixed(1)}px;width:${(cw * 0.94).toFixed(1)}px;"></div>
        <div class="cg-ot-fan-leaf is-leaf-a" style="left:${(cw + spineHalf).toFixed(1)}px;width:${(cw * 0.94).toFixed(1)}px;"></div>
        <div class="cg-ot-front-pivot" style="left:${(cw + spineHalf * 2).toFixed(1)}px;width:${cw.toFixed(1)}px;">
          <div class="cg-ot-front-outer">
            ${createVintageCoverSVG(customCoverUrl, 'cg-vb-cl')}
          </div>
          <div class="cg-ot-front-inner">
            <div class="cg-ot-page is-left">
              <span class="cg-vb-line is-title"></span>
              <span class="cg-vb-line"></span>
              <span class="cg-vb-line"></span>
              <span class="cg-vb-line is-short"></span>
              <span class="cg-vb-line"></span>
            </div>
          </div>
        </div>
        <div class="cg-ot-strap is-top" style="right:-${(cw * 0.10).toFixed(1)}px;width:${(cw * 0.145).toFixed(1)}px;"><span class="cg-vb-hook"></span></div>
        <div class="cg-ot-strap is-bot" style="right:-${(cw * 0.10).toFixed(1)}px;width:${(cw * 0.145).toFixed(1)}px;"><span class="cg-vb-hook"></span></div>
        <div class="cg-ot-seal-ring" style="left:${(cw * 1.5).toFixed(1)}px;top:${(ch * 0.5).toFixed(1)}px;"></div>
      </div>
    </div>
  `;

  // 低视角平摊书本（初始淡入承接视窗收拢，回翻 3 页后交棒给直立书本立起合盖）
  const lowWrap = doc.createElement('div');
  lowWrap.className = 'cg-ot-low-wrap is-close-enter';
  lowWrap.style.left = `${svgLeft.toFixed(1)}px`;
  lowWrap.style.top = `${svgTop.toFixed(1)}px`;
  lowWrap.style.width = `${svgW.toFixed(1)}px`;
  lowWrap.style.height = `${svgH.toFixed(1)}px`;
  lowWrap.innerHTML = `<div class="cg-flip-glow"></div>${createLowAngleOpenBookSVG()}`;

  stage.appendChild(lowWrap);
  stage.appendChild(uprightWrap);
  doc.body.appendChild(stage);

  anchorBtn.classList.add('is-anim-hidden');

  const svgNS = 'http://www.w3.org/2000/svg';
  const pagesLayer = lowWrap.querySelector('.cg-lo-pages-layer');
  const castShadow = lowWrap.querySelector('.cg-lo-cast-shadow');
  const ribbon = lowWrap.querySelector('.cg-lo-ribbon');

  // 3 张快速逆向回翻书页（左 → 右），随后直立起书并合盖扣紧
  const PAGE_COUNT = 3;
  const STAGGER = 46;
  const PAGE_DUR = 165;
  const STAND_AT = 240;
  const SHUT_AT = 395;
  const SEAL_AT = 595;
  const TOTAL_DUR = 700;

  const pageEls = [];
  for (let i = 0; i < PAGE_COUNT; i++) {
    const p = doc.createElementNS(svgNS, 'path');
    p.setAttribute('stroke-width', '0.68');
    p.setAttribute('stroke-linejoin', 'round');
    p.setAttribute('opacity', '0');
    pagesLayer.appendChild(p);
    pageEls.push(p);
  }

  let rafId = null;
  let watchdogId = null;
  let cancelled = false;
  let finished = false;
  let stood = false;
  let shut = false;
  let sealed = false;
  let t0 = null;

  const finishOnce = () => {
    if (cancelled || finished) return;
    finished = true;
    if (rafId) { win.cancelAnimationFrame(rafId); rafId = null; }
    if (watchdogId) { win.clearTimeout(watchdogId); watchdogId = null; }
    anchorBtn.classList.remove('is-anim-hidden', 'is-hidden-for-modal');
    stage.remove();
    onComplete?.();
  };

  watchdogId = win.setTimeout(finishOnce, TOTAL_DUR + 320);

  win.requestAnimationFrame(() => {
    if (!cancelled) lowWrap.classList.add('is-visible');
  });

  const tick = (now) => {
    if (cancelled || finished) return;
    if (t0 === null) t0 = now;
    const elapsed = Math.max(0, now - t0);

    if (!stood) {
      if (ribbon) {
        const sway = Math.sin(elapsed * 0.024) * 2.4;
        ribbon.setAttribute('transform', `rotate(${sway.toFixed(1)} 117 94)`);
      }
      const activeDraw = [];
      for (let i = 0; i < PAGE_COUNT; i++) {
        const localT = (elapsed - (25 + i * STAGGER)) / PAGE_DUR;
        const el = pageEls[i];
        if (localT <= 0 || localT >= 1) {
          el.setAttribute('opacity', '0');
          continue;
        }
        // 逆向 1 → 0：书页从左侧迅速收拢回翻到右侧
        const revT = 1 - localT;
        const geom = buildCurvedFlipPagePath(revT);
        const fadeIn = Math.min(1, localT * 9);
        const fadeOut = Math.min(1, (1 - localT) * 9);
        const opacity = Math.min(fadeIn, fadeOut) * 0.98;
        const sortKey = geom.e > 0.5 ? (100 - i) : (200 + i);
        activeDraw.push({ el, geom, opacity, sortKey });
      }
      activeDraw.sort((a, b) => a.sortKey - b.sortKey);
      for (const item of activeDraw) {
        item.el.setAttribute('d', item.geom.d);
        item.el.setAttribute('fill', item.geom.fill);
        item.el.setAttribute('stroke', item.geom.stroke);
        item.el.setAttribute('opacity', item.opacity.toFixed(3));
        pagesLayer.appendChild(item.el);
      }
      if (castShadow && activeDraw.length) {
        const avgE = activeDraw.reduce((s, x) => s + x.geom.e, 0) / activeDraw.length;
        const sx = 100 + Math.cos(avgE * Math.PI) * 44;
        const w = 16 + Math.sin(avgE * Math.PI) * 16;
        castShadow.setAttribute(
          'd',
          `M100,91 L${(sx - w * 0.5).toFixed(1)},85 L${(sx + w * 0.5).toFixed(1)},85 L100,66 Z`
        );
        castShadow.setAttribute('opacity', (0.12 * Math.sin(avgE * Math.PI)).toFixed(3));
      } else if (castShadow) {
        castShadow.setAttribute('opacity', '0');
      }
    }

    if (!stood && elapsed >= STAND_AT) {
      stood = true;
      uprightWrap.classList.remove('is-handed-off');
      lowWrap.classList.remove('is-visible');
      void uprightWrap.offsetWidth;
      uprightWrap.classList.remove('is-tilting-back');
    }

    if (!shut && elapsed >= SHUT_AT) {
      shut = true;
      uprightWrap.classList.remove('is-opened');
    }

    if (!sealed && elapsed >= SEAL_AT) {
      sealed = true;
      uprightWrap.classList.add('is-sealed');
    }

    if (elapsed < TOTAL_DUR) {
      rafId = win.requestAnimationFrame(tick);
    } else {
      finishOnce();
    }
  };

  rafId = win.requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    if (rafId) win.cancelAnimationFrame(rafId);
    if (watchdogId) win.clearTimeout(watchdogId);
    anchorBtn.classList.remove('is-anim-hidden');
    stage.remove();
  };
}

export function mountFloatingBook({ container, settings, onOpen, onPositionChange, onStowChange }) {
  const doc = container?.ownerDocument || document;
  const win = doc.defaultView || window;
  const btn = doc.createElement('div');
  btn.id = 'cg-floating-book';
  btn.className = 'cg-floating-book';
  btn.setAttribute('role', 'button');
  btn.setAttribute('tabindex', '0');
  btn.setAttribute('aria-label', '星辉典籍');
  btn.setAttribute('data-title', '星辉典籍');
  btn.dataset.coverUrl = settings.customCoverUrl || '';
  btn.innerHTML = createClosedBookMarkup(settings.customCoverUrl || '');

  applyBookStyle(btn, settings);
  container.appendChild(btn);
  hydrateMediaElements(btn);

  let latestSettings = settings;
  let dragging = false;
  let dragWasStowed = false;
  let moved = false;
  let opening = false;
  let cancelFlip = null;
  let activePointerId = null;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;
  let edgeSnapSide = null;
  let suppressClickUntil = 0;
  let ghostShieldTimer = null;
  let ghostShieldPoint = null;

  // 坐标级幽灵点击吸收盾：在触摸/点击悬浮书或收纳条后的短时间内，拦截浏览器/WebView
  // 延迟派发到后方 SillyTavern 页面（如角色卡）的合成 click / mousedown / mouseup
  const onDocCaptureSwallow = (ev) => {
    if (!ghostShieldPoint) return;
    if (Date.now() > ghostShieldPoint.until) {
      disarmGhostClickShield();
      return;
    }
    if (ev.isTrusted === false) return;
    const t = ev.target;
    if (t && (t === btn || btn.contains?.(t) || t.closest?.('#cg-overlay, .cg-submodal-backdrop, #cg-toast-host'))) {
      return;
    }
    const cx = typeof ev.clientX === 'number' ? ev.clientX : (ev.changedTouches?.[0]?.clientX ?? null);
    const cy = typeof ev.clientY === 'number' ? ev.clientY : (ev.changedTouches?.[0]?.clientY ?? null);
    if (cx === null || cy === null || Math.hypot(cx - ghostShieldPoint.x, cy - ghostShieldPoint.y) <= 56) {
      ev.preventDefault();
      ev.stopPropagation();
      if (typeof ev.stopImmediatePropagation === 'function') ev.stopImmediatePropagation();
    }
  };

  const disarmGhostClickShield = () => {
    ghostShieldPoint = null;
    if (ghostShieldTimer) { win.clearTimeout(ghostShieldTimer); ghostShieldTimer = null; }
    for (const evtName of ['click', 'mousedown', 'mouseup', 'auxclick', 'dblclick']) {
      doc.removeEventListener(evtName, onDocCaptureSwallow, true);
    }
  };

  const armGhostClickShield = (x, y, durationMs = 560) => {
    if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return;
    const alreadyActive = !!ghostShieldPoint;
    ghostShieldPoint = { x, y, until: Date.now() + durationMs };
    if (!alreadyActive) {
      for (const evtName of ['click', 'mousedown', 'mouseup', 'auxclick', 'dblclick']) {
        doc.addEventListener(evtName, onDocCaptureSwallow, true);
      }
    }
    if (ghostShieldTimer) win.clearTimeout(ghostShieldTimer);
    ghostShieldTimer = win.setTimeout(disarmGhostClickShield, durationMs + 40);
  };

  const isExternallyCollected = () => (
    btn.classList.contains('st-obs-hidden-orb') ||
    btn.classList.contains('st-obs-click-pass') ||
    btn.hasAttribute('data-floating-dock-hidden') ||
    !!btn.closest?.('.st-obs-hidden-orb') ||
    !!getFloatingDockEntry(['chronicle-grimoire', 'cg-floating-book'])
  );

  const stopAnim = () => {
    if (cancelFlip) { cancelFlip(); cancelFlip = null; }
    doc.getElementById('cg-book-flip-stage')?.remove();
    btn.classList.remove('is-anim-hidden');
    opening = false;
  };

  const resetDragState = () => {
    dragging = false;
    edgeSnapSide = null;
    btn.classList.remove('is-dragging', 'is-edge-snap-left', 'is-edge-snap-right');
    if (activePointerId !== null) {
      try { btn.releasePointerCapture(activePointerId); } catch (_) {}
      activePointerId = null;
    }
  };

  const triggerStowFromCurrent = (forcedSide = null) => {
    stopAnim();
    resetDragState();
    const rect = btn.getBoundingClientRect();
    const vw = win.innerWidth || 390;
    const vh = win.innerHeight || 720;
    const valid = rect.width > 8 && rect.height > 8;
    const side = forcedSide || (valid && (rect.left + rect.width * 0.5) < vw * 0.5 ? 'left' : 'right');
    const cy = valid ? (rect.top + rect.height * 0.5 - 38) : (vh * 0.56);
    const stowY = Math.round(Math.min(Math.max(48, cy), Math.max(48, vh - 110)));
    onStowChange?.({ stowed: true, side, stowY, source: 'widget' });
  };

  const triggerOpenWithUnfold = ({ external = false } = {}) => {
    if (opening) return;
    const ext = !!external || isExternallyCollected();
    // 外部收纳盒触发、贴边收纳、隐藏状态、关闭动画开关或系统减少动效时：跳过空位 3D 翻书，直接响应开关
    if (ext || latestSettings.bookOpenAnim === false || latestSettings.bookStowed || latestSettings.bookHidden || prefersReducedMotion()) {
      onOpen?.({ external: ext });
      return;
    }
    opening = true;
    btn.classList.remove('is-hidden-for-modal', 'is-anim-hidden');
    cancelFlip = playOpenTiltFlip({
      doc,
      win,
      anchorBtn: btn,
      customCoverUrl: getCachedMediaUrl(latestSettings.customCoverUrl || '') || latestSettings.customCoverUrl || '',
      onComplete: () => {
        cancelFlip = null;
        onOpen?.({ external: false });
        win.setTimeout(() => { opening = false; }, 120);
      },
    });
  };

  const clampPos = (left, top) => {
    const size = Number(latestSettings.bookSize) || 84;
    const maxL = Math.max(4, win.innerWidth - size - 4);
    const maxT = Math.max(8, win.innerHeight - size - 8);
    return {
      left: Math.min(Math.max(4, left), maxL),
      top: Math.min(Math.max(8, top), maxT),
    };
  };

  const clampStowY = (top) => {
    const h = 96;
    const maxT = Math.max(36, win.innerHeight - h - 20);
    return Math.min(Math.max(36, top), maxT);
  };

  const bindStowCornerBtn = () => {
    const stowBtn = btn.querySelector('[data-cg-stow-btn]');
    if (!stowBtn) return;
    stowBtn.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.isTrusted) {
        e.preventDefault();
        armGhostClickShield(e.clientX, e.clientY);
      }
    });
    stowBtn.addEventListener('pointerup', (e) => {
      e.stopPropagation();
      if (e.isTrusted) {
        e.preventDefault();
        armGhostClickShield(e.clientX, e.clientY);
        suppressClickUntil = Date.now() + 450;
        triggerStowFromCurrent();
      }
    });
    stowBtn.addEventListener('touchstart', (e) => { e.stopPropagation(); }, { passive: true });
    stowBtn.addEventListener('touchend', (e) => { e.preventDefault(); e.stopPropagation(); }, { passive: false });
    stowBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (Date.now() < suppressClickUntil) return;
      suppressClickUntil = Date.now() + 450;
      armGhostClickShield(e.clientX, e.clientY);
      triggerStowFromCurrent();
    });
  };
  bindStowCornerBtn();

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest?.('[data-cg-stow-btn]')) return;
    const ext = isExternallyCollected() || e.isTrusted === false;
    if (!ext) {
      e.stopPropagation();
      if (e.isTrusted) {
        e.preventDefault();
        armGhostClickShield(e.clientX, e.clientY);
      }
    }
    if (opening || (latestSettings.bookHidden && !ext)) return;
    dragging = true;
    dragWasStowed = !!latestSettings.bookStowed && !ext;
    moved = false;
    edgeSnapSide = null;
    activePointerId = e.isTrusted ? e.pointerId : null;
    const rect = btn.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    if (!ext) btn.classList.add('is-dragging');
    if (e.isTrusted && e.pointerId != null) {
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    }
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    if (e.isTrusted) e.stopPropagation();
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    // 收纳书签条与触屏放宽点击抖动容差，避免拇指轻微晃动被误判为拖拽导致“点不到”
    const threshold = dragWasStowed ? 14 : (e.pointerType === 'touch' ? 10 : 6);
    if (!moved && Math.hypot(dx, dy) > threshold) moved = true;
    if (!moved) return;

    if (dragWasStowed) {
      const side = latestSettings.bookStowSide === 'left' ? 'left' : 'right';
      const nextY = clampStowY(origTop + dy);
      btn.style.top = `${nextY}px`;
      btn.style.bottom = 'auto';
      // 向屏幕内侧横向拖拉预览微探
      const inward = side === 'left' ? Math.max(0, dx) : Math.max(0, -dx);
      const peek = Math.min(26, inward * 0.65);
      btn.style.transform = `translateX(${side === 'left' ? peek : -peek}px)`;
      return;
    }

    const pos = clampPos(origLeft + dx, origTop + dy);
    btn.style.left = `${pos.left}px`;
    btn.style.top = `${pos.top}px`;
    btn.style.right = 'auto';
    btn.style.bottom = 'auto';

    if (latestSettings.bookEdgeAutoStow !== false) {
      const size = Number(latestSettings.bookSize) || 84;
      const nearLeft = pos.left <= 10;
      const nearRight = pos.left >= (win.innerWidth - size - 10);
      edgeSnapSide = nearLeft ? 'left' : (nearRight ? 'right' : null);
      btn.classList.toggle('is-edge-snap-left', edgeSnapSide === 'left');
      btn.classList.toggle('is-edge-snap-right', edgeSnapSide === 'right');
    } else {
      edgeSnapSide = null;
      btn.classList.remove('is-edge-snap-left', 'is-edge-snap-right');
    }
  };

  const onPointerCancel = (e) => {
    if (!dragging) return;
    if (e?.isTrusted) e.stopPropagation();
    resetDragState();
    btn.style.transform = '';
    applyBookStyle(btn, latestSettings);
  };

  const onPointerUp = (e) => {
    if (!dragging) return;
    const ext = isExternallyCollected() || e.isTrusted === false;
    if (!ext) {
      e.stopPropagation();
      if (e.isTrusted) {
        e.preventDefault();
        armGhostClickShield(e.clientX, e.clientY);
      }
    }
    const snap = edgeSnapSide;
    const wasMoved = moved;
    const wasStowed = dragWasStowed;
    const dx = e.clientX - startX;
    resetDragState();
    btn.style.transform = '';

    suppressClickUntil = Date.now() + 480;
    if (!wasMoved) {
      triggerOpenWithUnfold({ external: ext });
      return;
    }

    if (wasStowed) {
      const side = latestSettings.bookStowSide === 'left' ? 'left' : 'right';
      const inward = side === 'left' ? dx : -dx;
      const rect = btn.getBoundingClientRect();
      if (inward >= 36) {
        // 向内拉出：取消收纳并把悬浮书放到顺手位置
        const size = Number(latestSettings.bookSize) || 84;
        const pos = clampPos(
          side === 'left' ? 18 : (win.innerWidth - size - 18),
          rect.top
        );
        onPositionChange?.({ x: Math.round(pos.left), y: Math.round(pos.top) });
        onStowChange?.({ stowed: false, side, stowY: Math.round(rect.top), source: 'pullout' });
      } else {
        onStowChange?.({ stowed: true, side, stowY: Math.round(clampStowY(rect.top)), source: 'reposition' });
      }
      return;
    }

    if (snap && latestSettings.bookEdgeAutoStow !== false) {
      triggerStowFromCurrent(snap);
      return;
    }

    const rect = btn.getBoundingClientRect();
    updateStowCornerDirection(btn, rect.left + rect.width * 0.5, win.innerWidth);
    onPositionChange?.({ x: Math.round(rect.left), y: Math.round(rect.top) });
  };

  btn.addEventListener('pointerdown', onPointerDown);
  btn.addEventListener('pointermove', onPointerMove);
  btn.addEventListener('pointerup', onPointerUp);
  btn.addEventListener('pointercancel', onPointerCancel);
  // 阻断移动端 WebView / 桌面端的兼容 mouse & touch 事件向底层酒馆页面冒泡或触发穿透点击
  const blockPassThrough = (e) => {
    if (e.isTrusted === false || isExternallyCollected()) return;
    e.stopPropagation();
    if (e.cancelable) e.preventDefault();
  };
  btn.addEventListener('mousedown', blockPassThrough);
  btn.addEventListener('mouseup', blockPassThrough);
  btn.addEventListener('touchstart', (e) => {
    if (e.isTrusted === false || isExternallyCollected()) return;
    e.stopPropagation();
  }, { passive: true });
  btn.addEventListener('touchend', (e) => {
    if (e.isTrusted === false || isExternallyCollected()) return;
    e.stopPropagation();
    const touch = e.changedTouches?.[0];
    if (touch) armGhostClickShield(touch.clientX, touch.clientY);
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  btn.addEventListener('lostpointercapture', () => {
    if (dragging) {
      resetDragState();
      btn.style.transform = '';
      applyBookStyle(btn, latestSettings);
    }
  });
  // 原生 click 兜底：确保外部收纳盒仅调用 el.click() 时 100% 可打开，同时彻底拦截向后方页面冒泡
  btn.addEventListener('click', (e) => {
    if (e.target.closest?.('[data-cg-stow-btn]')) return;
    const ext = isExternallyCollected() || e.isTrusted === false;
    if (!ext) {
      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
      armGhostClickShield(e.clientX, e.clientY);
    }
    if (Date.now() < suppressClickUntil) return;
    if (latestSettings.bookHidden && !ext) return;
    suppressClickUntil = Date.now() + 420;
    triggerOpenWithUnfold({ external: ext });
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      triggerOpenWithUnfold();
    }
  });

  const onResize = () => applyBookStyle(btn, latestSettings);
  win.addEventListener('resize', onResize);
  win.addEventListener('orientationchange', onResize);

  return {
    el: btn,
    stopAnim,
    isExternallyCollected,
    update(newSettings) {
      latestSettings = newSettings;
      const nextCover = newSettings.customCoverUrl || '';
      if (btn.dataset.coverUrl !== nextCover) {
        btn.innerHTML = createClosedBookMarkup(nextCover);
        btn.dataset.coverUrl = nextCover;
        bindStowCornerBtn();
        hydrateMediaElements(btn);
      }
      applyBookStyle(btn, newSettings);
    },
    setOpened(isOpen) {
      stopAnim();
      btn.classList.toggle('is-hidden-for-modal', !!isOpen);
    },
    setHiddenForModal(hidden) {
      stopAnim();
      btn.classList.toggle('is-hidden-for-modal', !!hidden);
    },
    setStatus(state) {
      btn.dataset.status = state || 'idle';
    },
    triggerUnfoldOpen() {
      triggerOpenWithUnfold();
    },
    triggerCloseShut(onDone) {
      stopAnim();
      if (isExternallyCollected() || latestSettings.bookOpenAnim === false || latestSettings.bookStowed || latestSettings.bookHidden || prefersReducedMotion()) {
        btn.classList.remove('is-hidden-for-modal', 'is-anim-hidden');
        onDone?.();
        return;
      }
      opening = true;
      cancelFlip = playCloseTiltShut({
        doc,
        win,
        anchorBtn: btn,
        settings: latestSettings,
        onComplete: () => {
          cancelFlip = null;
          opening = false;
          onDone?.();
        },
      });
    },
    destroy() {
      disarmGhostClickShield();
      stopAnim();
      resetDragState();
      win.removeEventListener('resize', onResize);
      win.removeEventListener('orientationchange', onResize);
      btn.remove();
    },
  };
}

function updateStowCornerDirection(el, centerX, viewW) {
  const isLeft = centerX < (viewW || 390) * 0.5;
  el.classList.toggle('is-near-left', isLeft);
  const cornerBtn = el.querySelector('[data-cg-stow-btn]');
  if (cornerBtn) cornerBtn.textContent = isLeft ? '‹' : '›';
}

function applyBookStyle(el, settings) {
  const win = el?.ownerDocument?.defaultView || window;
  const isMobile = win.innerWidth <= 720;
  const size = Math.min(114, Math.max(48, Number(settings.bookSize) || 84));
  const isHidden = !!settings.bookHidden;
  const isStowed = !isHidden && !!settings.bookStowed;
  const side = settings.bookStowSide === 'left' ? 'left' : 'right';

  el.classList.toggle('is-user-hidden', isHidden);
  el.classList.toggle('is-stowed', isStowed);
  el.classList.toggle('stow-left', isStowed && side === 'left');
  el.classList.toggle('stow-right', isStowed && side === 'right');
  el.classList.toggle('no-float', settings.bookFloat === false);
  el.classList.toggle('no-glow', settings.bookGlow === false);
  el.style.transform = '';

  const arrowEl = el.querySelector('.cg-stow-tab-arrow');
  if (arrowEl) arrowEl.textContent = side === 'left' ? '›' : '‹';

  if (isHidden) {
    el.setAttribute('aria-hidden', 'true');
    return;
  }
  el.removeAttribute('aria-hidden');

  if (isStowed) {
    el.style.width = '';
    el.style.height = '';
    el.title = '星辉典籍（已贴边收纳，点击直接呼出｜上下拖调高度｜向内拖出恢复悬浮书）';
    const maxT = Math.max(36, win.innerHeight - 96 - 20);
    const defaultY = Math.round(win.innerHeight * (isMobile ? 0.56 : 0.60));
    const y = (typeof settings.bookStowY === 'number' && Number.isFinite(settings.bookStowY))
      ? Math.min(Math.max(36, settings.bookStowY), maxT)
      : Math.min(Math.max(36, defaultY), maxT);
    el.style.top = `${y}px`;
    el.style.bottom = 'auto';
    if (side === 'left') {
      el.style.left = 'env(safe-area-inset-left, 0px)';
      el.style.right = 'auto';
    } else {
      el.style.left = 'auto';
      el.style.right = 'env(safe-area-inset-right, 0px)';
    }
    return;
  }

  el.title = '星辉典籍（点击打开记录册，可拖拽移动）';
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.setProperty('--cg-book-size', `${size}px`);

  const activePos = (isMobile ? settings.bookPosMobile : settings.bookPosDesktop) || settings.bookPos;
  if (activePos && typeof activePos.x === 'number' && typeof activePos.y === 'number') {
    const maxL = Math.max(8, win.innerWidth - size - 8);
    const maxT = Math.max(8, win.innerHeight - size - 8);
    const clampedX = Math.min(Math.max(8, activePos.x), maxL);
    el.style.left = `${clampedX}px`;
    el.style.top = `${Math.min(Math.max(8, activePos.y), maxT)}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    updateStowCornerDirection(el, clampedX + size * 0.5, win.innerWidth);
  } else {
    el.style.left = 'auto';
    el.style.top = 'auto';
    el.style.right = 'calc(18px + env(safe-area-inset-right, 0px))';
    el.style.bottom = isMobile
      ? 'calc(96px + env(safe-area-inset-bottom, 0px))'
      : 'calc(112px + env(safe-area-inset-bottom, 0px))';
    updateStowCornerDirection(el, win.innerWidth - 18 - size * 0.5, win.innerWidth);
  }
}
