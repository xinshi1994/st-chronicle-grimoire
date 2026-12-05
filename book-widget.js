// book-widget.js — 悬浮魔法记录册小组件 v2.1
// 严格正交 3D 几何对齐（参考图1深蓝宝石+象牙白+鎏金护角，已去除封皮光纹与书脊星星）
// 采用真实 3D 投影贝塞尔路径变形（SVG SMIL）实现 3.5s 丝滑翻页特效 + 漂浮光效

export function createBookSVG(customCoverUrl = '', flipInterval = 3.5) {
  const dur = `${Number(flipInterval) || 3.5}s`;
  const customCoverClip = customCoverUrl
    ? `<image href="${customCoverUrl}" x="63.4" y="35.2" width="67.3" height="87.7" preserveAspectRatio="xMidYMid slice" clip-path="url(#cg-cover-clip)" opacity="0.93"/>`
    : '';

  return `
  <div class="cg-book-scene" aria-hidden="true">
    <div class="cg-book-aura"></div>
    <div class="cg-book-sparkles">
      <span class="cg-spark cg-spark-1"></span>
      <span class="cg-spark cg-spark-2"></span>
      <span class="cg-spark cg-spark-3"></span>
      <span class="cg-spark cg-spark-4"></span>
    </div>

    <div class="cg-book-float">
      <svg class="cg-book-svg" viewBox="8 2 146 150" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <!-- 蓝宝石封皮基础渐变 -->
          <linearGradient id="cg-cover-base" x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stop-color="#2252a6"/>
            <stop offset="48%" stop-color="#143375"/>
            <stop offset="100%" stop-color="#091942"/>
          </linearGradient>

          <!-- 封皮柔和宝石光泽 -->
          <radialGradient id="cg-cover-glow" cx="38%" cy="28%" r="68%">
            <stop offset="0%" stop-color="#7ec0ff" stop-opacity="0.24"/>
            <stop offset="52%" stop-color="#275da5" stop-opacity="0.04"/>
            <stop offset="100%" stop-color="#050d26" stop-opacity="0.38"/>
          </radialGradient>

          <!-- 圆柱书脊蓝宝石横向明暗 -->
          <linearGradient id="cg-spine-cyl" x1="0%" y1="15%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#102961"/>
            <stop offset="28%" stop-color="#2a62b8"/>
            <stop offset="56%" stop-color="#173a7f"/>
            <stop offset="86%" stop-color="#0c1f4f"/>
            <stop offset="100%" stop-color="#071230"/>
          </linearGradient>

          <!-- 圆柱书脊银灰金属包边 -->
          <linearGradient id="cg-spine-cap" x1="0%" y1="12%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#8395a8"/>
            <stop offset="28%" stop-color="#e5edf4"/>
            <stop offset="48%" stop-color="#f2f6fa"/>
            <stop offset="76%" stop-color="#8a9db0"/>
            <stop offset="100%" stop-color="#58697a"/>
          </linearGradient>

          <!-- 象牙白硬壳封框 -->
          <linearGradient id="cg-ivory-rim" x1="12%" y1="6%" x2="88%" y2="94%">
            <stop offset="0%" stop-color="#f7f2e8"/>
            <stop offset="48%" stop-color="#e5dccb"/>
            <stop offset="100%" stop-color="#c9bba4"/>
          </linearGradient>

          <!-- 鎏金金属护角渐变 -->
          <linearGradient id="cg-gold-metal" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#faeac2"/>
            <stop offset="42%" stop-color="#dbb977"/>
            <stop offset="78%" stop-color="#b9934f"/>
            <stop offset="100%" stop-color="#967437"/>
          </linearGradient>

          <!-- 书页纸张渐变 -->
          <linearGradient id="cg-page-left-grad" x1="0%" y1="0%" x2="100%" y2="25%">
            <stop offset="0%" stop-color="#dcd6c7"/>
            <stop offset="55%" stop-color="#ece7db"/>
            <stop offset="100%" stop-color="#f7f4ec"/>
          </linearGradient>

          <linearGradient id="cg-page-right-grad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#cfc8b8"/>
            <stop offset="32%" stop-color="#ebe6da"/>
            <stop offset="100%" stop-color="#fbf9f2"/>
          </linearGradient>

          <!-- 扫光流光 -->
          <linearGradient id="cg-edge-shimmer" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="#d8f0ff" stop-opacity="0"/>
            <stop offset="50%" stop-color="#fff4d6" stop-opacity="0.34"/>
            <stop offset="100%" stop-color="#d8f0ff" stop-opacity="0"/>
          </linearGradient>

          <clipPath id="cg-cover-clip">
            <polygon points="67.01,55.09 103.21,35.24 111.06,38.18 130.78,93.94 127.22,103.14 91.02,122.99 83.17,120.05 63.45,64.29"/>
          </clipPath>

          <clipPath id="cg-spine-clip">
            <path d="M 27.00,53.80 Q 41.83,64.33 50.00,56.00 L 79.00,138.00 Q 70.83,146.33 56.00,135.80 Z"/>
          </clipPath>

          <filter id="cg-book-drop" x="-22%" y="-18%" width="144%" height="146%">
            <feDropShadow dx="0" dy="5.5" stdDeviation="4.2" flood-color="#040c21" flood-opacity="0.62"/>
          </filter>
        </defs>

        <g filter="url(#cg-book-drop)">
          <!-- 1. 左侧直立后封皮 + 鎏金顶角 -->
          <polygon points="25.65,53.66 30.85,15.10 34.00,15.50 28.20,53.80"
            fill="url(#cg-ivory-rim)" stroke="#1b2438" stroke-width="1.05" stroke-linejoin="round"/>
          <polygon points="30.85,15.10 34.00,15.50 32.26,27.05 29.11,26.65"
            fill="url(#cg-gold-metal)" stroke="#523e1b" stroke-width="0.55" stroke-linejoin="round"/>
          <polygon points="30.85,15.10 32.58,15.32 30.84,26.87 29.11,26.65"
            fill="#fff2cc" opacity="0.52"/>

          <!-- 2. 左侧饱满实心书页堆叠（无镂空锯齿） -->
          <path d="M 28.80,54.40 Q 31.40,36.45 35.00,18.50 Q 40.00,17.95 49.20,20.70 Q 45.67,39.48 38.13,53.86 Z" fill="url(#cg-page-left-grad)" stroke="#44423d" stroke-width="0.88" stroke-linejoin="round"/>
          <path d="M 35.93,54.06 Q 41.77,38.73 43.80,19.60 L 49.20,20.70 Q 45.67,39.48 38.93,56.13 Z" fill="#f8f5ec" stroke="#a39b8c" stroke-width="0.48" stroke-linejoin="round"/>
          <path d="M 38.93,56.13 Q 48.57,42.91 49.20,20.70 Q 45.67,39.48 40.13,53.86 Z" fill="#bfb6a6" opacity="0.48"/>
                    <path d="M 30.11,54.32 Q 33.15,36.91 36.58,18.70" fill="none" stroke="#999182" stroke-width="0.52" opacity="0.72"/>
          <path d="M 31.42,54.25 Q 34.59,36.97 38.17,18.90" fill="none" stroke="#999182" stroke-width="0.52" opacity="0.72"/>
          <path d="M 32.73,54.17 Q 36.04,37.03 39.75,19.09" fill="none" stroke="#999182" stroke-width="0.52" opacity="0.72"/>
          <path d="M 34.04,54.10 Q 37.49,37.10 41.34,19.29" fill="none" stroke="#999182" stroke-width="0.52" opacity="0.72"/>

          <!-- 3. 右侧饱满实心书页堆叠（与前封顶边严格平行对齐） -->
          <path d="M 37.52,52.75 Q 57.71,40.65 99.46,16.79 L 108.11,22.99 L 51.24,55.32 L 38.93,56.13 Z" fill="url(#cg-page-right-grad)" stroke="#44423d" stroke-width="0.88" stroke-linejoin="round"/>
          <path d="M 37.52,52.75 Q 57.71,40.65 99.46,16.79 L 101.62,18.22 Q 58.73,42.50 37.65,52.99 Z" fill="#fffdf8" opacity="0.92"/>
                    <path d="M 37.65,52.99 Q 58.73,42.50 101.62,18.22" fill="none" stroke="#a49c8c" stroke-width="0.52" opacity="0.82"/>
          <path d="M 37.78,53.22 Q 59.70,44.28 103.67,19.61" fill="none" stroke="#968e7f" stroke-width="0.52" opacity="0.82"/>
          <path d="M 37.91,53.45 Q 60.67,46.05 105.60,21.06" fill="none" stroke="#8a8273" stroke-width="0.52" opacity="0.82"/>
          <path d="M 38.02,53.66 Q 61.56,47.67 107.30,22.41" fill="none" stroke="#7b7467" stroke-width="0.52" opacity="0.82"/>
          <polygon points="38.93,56.13 51.86,54.98 108.59,23.87 106.96,22.37 54.19,51.88" fill="#b3aa9a" opacity="0.45"/>

          <!-- 4. 自动翻页动态书页（真实 3D 投影贝塞尔变形，默认每 3.5s 优雅翻过一页） -->
          <g class="cg-smil-flip-group">
            <!-- 伴随微光跟翻页 -->
            <path d="M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z" fill="#fffdf7" stroke="#b8af9d" stroke-width="0.5" stroke-linejoin="round" opacity="0">
              <animate class="cg-smil-anim" attributeName="d" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.73;0.76;0.82;0.88;0.94;0.985;1" values="M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z;M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z;M 42.11,55.02 Q 67.02,31.85 97.60,15.52 Q 88.47,18.56 78.34,22.90 Q 57.82,37.33 38.69,53.36 Z;M 41.29,55.26 Q 61.77,29.14 91.30,13.55 Q 81.52,14.17 70.74,18.79 Q 52.26,33.61 38.09,53.36 Z;M 40.22,55.57 Q 55.03,28.95 79.61,13.56 Q 70.88,12.35 61.15,16.30 Q 46.46,31.66 37.31,53.36 Z;M 39.15,55.89 Q 48.80,33.04 63.95,16.48 Q 58.42,15.23 51.90,17.04 Q 42.57,33.32 36.53,53.36 Z;M 38.42,56.10 Q 44.31,37.82 50.78,20.20 Q 48.73,19.66 45.68,19.44 Q 40.66,36.20 35.99,53.36 Z;M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z"/>
              <animate class="cg-smil-anim" attributeName="opacity" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.73;0.76;0.82;0.88;0.94;0.985;1" values="0.00;0.00;0.55;0.58;0.50;0.34;0.00;0.00"/>
            </path>

            <!-- 主翻动书页（从右页块剥离 → 迎光拱起 → 跨过中轴明暗过渡 → 齐平落到左页块） -->
            <path d="M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z" fill="#fffef8" stroke="#756d5f" stroke-width="0.72" stroke-linejoin="round" opacity="0">
              <animate class="cg-smil-anim" attributeName="d" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z;M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z;M 42.27,54.97 Q 68.00,32.58 98.58,16.12 Q 89.73,19.71 79.88,23.95 Q 59.00,38.26 38.81,53.36 Z;M 41.78,55.12 Q 64.96,30.55 95.36,14.52 Q 85.82,16.52 75.27,21.02 Q 55.52,35.65 38.45,53.36 Z;M 41.04,55.33 Q 60.17,28.72 88.96,13.30 Q 79.23,13.33 68.50,17.93 Q 50.75,32.84 37.91,53.36 Z;M 40.30,55.55 Q 55.52,28.81 80.65,13.46 Q 71.76,12.32 61.88,16.37 Q 46.83,31.67 37.37,53.36 Z;M 39.56,55.77 Q 51.17,31.00 70.44,15.01 Q 63.43,13.59 55.42,16.37 Q 43.86,32.28 36.83,53.36 Z;M 38.91,55.96 Q 47.36,34.50 59.77,17.57 Q 55.29,16.51 49.81,17.66 Q 41.89,34.15 36.35,53.36 Z;M 38.46,56.09 Q 44.57,37.52 51.56,19.96 Q 49.29,19.37 46.02,19.26 Q 40.76,36.01 36.02,53.36 Z;M 38.33,56.13 Q 43.77,38.41 49.20,20.70 Q 47.60,20.25 45.00,19.80 Q 40.47,36.58 35.93,53.36 Z;M 42.43,54.93 Q 68.95,33.36 99.46,16.79 Q 90.95,20.93 81.43,25.08 Q 60.18,39.22 38.93,53.36 Z"/>
              <animate class="cg-smil-anim" attributeName="opacity" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="0.00;0.00;1.00;1.00;1.00;1.00;1.00;1.00;0.92;0.00;0.00"/>
              <animate class="cg-smil-anim" attributeName="fill" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="#fffef8;#fffef8;#fffef8;#fffdf6;#fdfbf2;#f5f0e3;#ece5d5;#e4dccb;#ded6c4;#ded6c4;#fffef8"/>
            </path>

            <!-- 翻页纸面细腻横纹（随纸面同步弯曲） -->
            <path d="M 59.41,40.12 L 64.40,37.87" fill="none" stroke="#c2b8a3" stroke-width="0.5" stroke-linecap="round" opacity="0">
              <animate class="cg-smil-anim" attributeName="d" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="M 59.41,40.12 L 64.40,37.87;M 59.41,40.12 L 64.40,37.87;M 58.54,39.46 L 63.66,37.33;M 55.91,37.73 L 61.28,35.93;M 52.08,35.93 L 57.45,34.63;M 48.55,35.26 L 53.49,34.53;M 45.37,35.78 L 49.49,35.70;M 42.77,37.18 L 45.81,37.72;M 41.04,38.56 L 43.12,39.53;M 40.56,38.98 L 42.35,40.07;M 59.41,40.12 L 64.40,37.87"/>
              <animate class="cg-smil-anim" attributeName="opacity" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="0.00;0.00;0.09;0.35;0.63;0.72;0.58;0.31;0.06;0.00;0.00"/>
            </path>
            <path d="M 68.51,34.08 L 75.16,30.78" fill="none" stroke="#c2b8a3" stroke-width="0.5" stroke-linecap="round" opacity="0">
              <animate class="cg-smil-anim" attributeName="d" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="M 68.51,34.08 L 75.16,30.78;M 68.51,34.08 L 75.16,30.78;M 67.39,33.23 L 74.25,30.09;M 64.00,31.00 L 71.29,28.32;M 58.98,28.68 L 66.33,26.70;M 54.18,27.77 L 60.94,26.52;M 49.66,28.33 L 55.19,27.86;M 45.80,29.98 L 49.68,30.23;M 43.17,31.67 L 45.60,32.41;M 42.45,32.20 L 44.44,33.08;M 68.51,34.08 L 75.16,30.78"/>
              <animate class="cg-smil-anim" attributeName="opacity" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="0.00;0.00;0.09;0.35;0.63;0.72;0.58;0.31;0.06;0.00;0.00"/>
            </path>
            <path d="M 76.75,28.72 L 84.46,24.94" fill="none" stroke="#c2b8a3" stroke-width="0.48" stroke-linecap="round" opacity="0">
              <animate class="cg-smil-anim" attributeName="d" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="M 76.75,28.72 L 84.46,24.94;M 76.75,28.72 L 84.46,24.94;M 75.45,27.75 L 83.43,24.17;M 71.53,25.23 L 80.06,22.20;M 65.60,22.62 L 74.25,20.41;M 59.70,21.54 L 67.65,20.12;M 53.87,22.02 L 60.29,21.39;M 48.71,23.71 L 53.08,23.77;M 45.13,25.51 L 47.69,26.03;M 44.14,26.09 L 46.16,26.73;M 76.75,28.72 L 84.46,24.94"/>
              <animate class="cg-smil-anim" attributeName="opacity" dur="${dur}" repeatCount="indefinite"
                keyTimes="0;0.69;0.71;0.75;0.8;0.85;0.9;0.94;0.975;0.992;1" values="0.00;0.00;0.09;0.35;0.63;0.72;0.58;0.31;0.06;0.00;0.00"/>
            </path>
          </g>

          <!-- 5. 书脊顶部中空装订口 & 锁线堵头布（还原精装立体结构） -->
          <path d="M 27.00,53.80 Q 41.83,64.33 50.00,56.00 Q 37.00,50.66 27.00,53.80 Z" fill="#3d4352" stroke="#1b2438" stroke-width="0.88" stroke-linejoin="round"/>
          <path d="M 29.11,54.74 Q 40.06,59.32 48.43,56.59 Q 37.63,52.44 29.11,54.74 Z" fill="#e6e1d5" stroke="#7d7970" stroke-width="0.42"/>
          <line x1="33.28" y1="53.96" x2="34.09" y2="56.24" stroke="#9b968c" stroke-width="0.42" opacity="0.72"/>
          <line x1="38.25" y1="54.19" x2="39.37" y2="57.35" stroke="#9b968c" stroke-width="0.42" opacity="0.72"/>
          <line x1="43.40" y1="54.93" x2="44.21" y2="57.21" stroke="#9b968c" stroke-width="0.42" opacity="0.72"/>

          <!-- 6. 圆柱形精装书脊（纯净蓝宝石切面 + 上下银灰金属包边，无星星图案） -->
          <g clip-path="url(#cg-spine-clip)">
            <path d="M 27.00,53.80 Q 41.83,64.33 50.00,56.00 L 79.00,138.00 Q 70.83,146.33 56.00,135.80 Z" fill="url(#cg-spine-cyl)"/>
            <polygon points="31.35,66.10 47.46,81.50 38.16,85.37" fill="#2b65bd" opacity="0.46"/>
            <polygon points="54.35,68.30 47.46,81.50 61.16,87.57" fill="#08163b" opacity="0.54"/>
            <polygon points="31.35,66.10 54.35,68.30 47.46,81.50" fill="#1f4d9c" opacity="0.34"/>
            <polygon points="38.16,85.37 54.28,100.77 44.98,104.64" fill="#2b65bd" opacity="0.46"/>
            <polygon points="61.16,87.57 54.28,100.77 67.98,106.84" fill="#08163b" opacity="0.54"/>
            <polygon points="38.16,85.37 61.16,87.57 54.28,100.77" fill="#1f4d9c" opacity="0.34"/>
            <polygon points="44.98,104.64 61.16,120.24 51.94,124.32" fill="#2b65bd" opacity="0.46"/>
            <polygon points="67.98,106.84 61.16,120.24 74.94,126.52" fill="#08163b" opacity="0.54"/>
            <polygon points="44.98,104.64 67.98,106.84 61.16,120.24" fill="#1f4d9c" opacity="0.34"/>
            <!-- 顶部 & 底部银灰金属包边 -->
            <path d="M 27.00,53.80 Q 41.83,64.33 50.00,56.00 L 54.20,67.89 Q 46.04,76.22 31.20,65.69 Z" fill="url(#cg-spine-cap)"/>
            <path d="M 52.09,124.73 Q 66.92,135.26 75.09,126.93 L 79.00,138.00 Q 70.83,146.33 56.00,135.80 Z" fill="url(#cg-spine-cap)"/>
            <!-- 精致金银双饰带 -->
            <path d="M 31.20,65.69 Q 46.04,76.22 54.20,67.89" fill="none" stroke="#e9cf96" stroke-width="1.25"/>
            <path d="M 32.37,68.97 Q 47.20,79.50 55.37,71.17" fill="none" stroke="#9fc8ee" stroke-width="0.65" opacity="0.78"/>
            <path d="M 50.92,121.45 Q 65.76,131.98 73.92,123.65" fill="none" stroke="#9fc8ee" stroke-width="0.65" opacity="0.78"/>
            <path d="M 52.09,124.73 Q 66.92,135.26 75.09,126.93" fill="none" stroke="#e9cf96" stroke-width="1.25"/>
          </g>
          <path d="M 27.00,53.80 Q 41.83,64.33 50.00,56.00 L 79.00,138.00 Q 70.83,146.33 56.00,135.80 Z" fill="none" stroke="#1b2438" stroke-width="1.15" stroke-linejoin="round"/>

          <!-- 7. 前封皮 3D 厚度侧沿（底边与右边） -->
          <polygon points="79.00,138.00 141.00,104.00 142.50,106.80 80.50,140.80"
            fill="#8a7757" stroke="#1b2438" stroke-width="0.72" stroke-linejoin="round"/>
          <polygon points="112.00,22.00 141.00,104.00 142.50,106.80 113.50,24.80"
            fill="#ac966f" stroke="#1b2438" stroke-width="0.72" stroke-linejoin="round"/>

          <!-- 8. 前封皮象牙白硬壳外框（四边严格平行对齐） -->
          <polygon points="50.00,56.00 112.00,22.00 141.00,104.00 79.00,138.00" fill="url(#cg-ivory-rim)"/>
          <!-- 细腻斜向光泽面 -->
          <polygon points="53.22,54.23 78.52,40.36 63.66,83.75" fill="#ffffff" opacity="0.46"/>
          <polygon points="84.72,36.96 100.84,28.12 72.36,108.35 66.56,91.95" fill="#fffcf5" opacity="0.26"/>
          <polygon points="126.50,63.00 141.00,104.00 106.28,123.04" fill="#b8a88e" opacity="0.34"/>

          <!-- 书脊与前封连接凸起书槽 -->
          <polygon points="50.00,56.00 53.22,54.23 82.22,136.23 79.00,138.00" fill="#f2ede2"/>
          <line x1="50.74" y1="55.99" x2="79.50" y2="137.33" stroke="#ffffff" stroke-width="0.8" opacity="0.72"/>
          <line x1="53.34" y1="54.56" x2="82.11" y2="135.90" stroke="#877a66" stroke-width="0.95"/>
          <line x1="53.96" y1="54.22" x2="82.73" y2="135.56" stroke="#fffdf8" stroke-width="0.55" opacity="0.75"/>

          <!-- 9. 居中对称八边形切角鎏金嵌框 -->
          <polygon points="65.95,54.20 103.39,33.67 111.91,36.83 132.15,94.07 128.27,104.03 90.83,124.56 82.31,121.40 62.07,64.16" fill="url(#cg-gold-metal)" stroke="#624b22" stroke-width="0.58" stroke-linejoin="round"/>
          <polyline points="82.31,121.40 62.07,64.16 65.95,54.20 103.39,33.67 111.91,36.83" fill="none" stroke="#fff3cf" stroke-width="0.72" opacity="0.82"/>

          <!-- 10. 纯净深蓝宝石对称菱格切面（已彻底移除封皮光纹图案） -->
          <g clip-path="url(#cg-cover-clip)">
            <polygon points="67.01,55.09 103.21,35.24 111.06,38.18 130.78,93.94 127.22,103.14 91.02,122.99 83.17,120.05 63.45,64.29" fill="url(#cg-cover-base)"/>
            <polygon points="67.01,55.09 85.11,45.17 79.21,68.67" fill="#306fc9" opacity="0.68"/>
            <polygon points="85.11,45.17 103.21,35.24 103.01,55.62" fill="#3c80e0" opacity="0.56"/>
            <polygon points="85.11,45.17 103.01,55.62 97.11,79.12 79.21,68.67" fill="#2050a3" opacity="0.72"/>
            <polygon points="63.45,64.29 67.01,55.09 79.21,68.67 73.31,92.17" fill="#1a428c" opacity="0.70"/>
            <polygon points="103.21,35.24 111.06,38.18 120.92,66.06 103.01,55.62" fill="#275eb8" opacity="0.60"/>
            <polygon points="73.31,92.17 79.21,68.67 97.11,79.12 91.21,102.62" fill="#123070" opacity="0.76"/>
            <polygon points="97.11,79.12 103.01,55.62 120.92,66.06 115.02,89.56" fill="#2253a8" opacity="0.64"/>
            <polygon points="73.31,92.17 91.21,102.62 91.02,122.99 83.17,120.05" fill="#0c2152" opacity="0.82"/>
            <polygon points="120.92,66.06 130.78,93.94 127.22,103.14 115.02,89.56" fill="#102a66" opacity="0.76"/>
            <polygon points="97.11,79.12 115.02,89.56 109.12,113.06 91.21,102.62" fill="#173d85" opacity="0.72"/>
            <polygon points="91.02,122.99 91.21,102.62 109.12,113.06" fill="#1e4b99" opacity="0.60"/>
            <polygon points="109.12,113.06 115.02,89.56 127.22,103.14" fill="#08173d" opacity="0.84"/>
            <!-- 左上柔和镜面反光 -->
            <polygon points="67.01,55.09 87.96,43.60 72.83,90.81 63.45,64.29" fill="#b0d9ff" opacity="0.12"/>
            <!-- 宝石径向柔光罩层 -->
            <polygon points="67.01,55.09 103.21,35.24 111.06,38.18 130.78,93.94 127.22,103.14 91.02,122.99 83.17,120.05 63.45,64.29" fill="url(#cg-cover-glow)"/>
            <!-- 极细对称内压线 + 四角小菱钉（纯装帧边框，无中心图案） -->
            <polygon points="69.13,57.65 103.28,38.92 108.62,40.92 127.51,94.33 125.09,100.59 90.94,119.31 85.60,117.31 66.72,63.90" fill="none" stroke="#d9ecff" stroke-width="0.56" opacity="0.42" stroke-linejoin="round"/>
            <polygon points="68.85,60.27 68.27,61.76 67.00,61.28 67.57,59.78" fill="#f3dfb0" opacity="0.72"/>
            <polygon points="106.87,39.42 106.30,40.91 105.03,40.43 105.60,38.93" fill="#f3dfb0" opacity="0.72"/>
            <polygon points="127.22,96.95 126.65,98.45 125.38,97.96 125.95,96.47" fill="#f3dfb0" opacity="0.72"/>
            <polygon points="89.19,117.81 88.62,119.30 87.35,118.82 87.92,117.32" fill="#f3dfb0" opacity="0.72"/>
            <!-- 用户自定义封皮底图（若已上传） -->
            ${customCoverClip}
            <!-- 随翻页节奏轻扫的典雅流光 -->
            <rect class="cg-cover-sweep" x="28" y="10" width="26" height="140"
              fill="url(#cg-edge-shimmer)" transform="rotate(24 90 80)"/>
          </g>
          <polygon points="67.01,55.09 103.21,35.24 111.06,38.18 130.78,93.94 127.22,103.14 91.02,122.99 83.17,120.05 63.45,64.29" fill="none" stroke="#f0d9a2" stroke-width="0.82" stroke-linejoin="round"/>

          <!-- 11. 四角对称立体鎏金护角（100% 沿封皮坐标轴对齐） -->

          <g class="cg-corner-guard" data-corner="tr">
            <polygon points="112.00,22.00 96.19,30.67 98.10,36.08 104.49,32.58 110.45,34.79 112.86,41.60 117.94,38.81" fill="url(#cg-gold-metal)" stroke="#4f3b19" stroke-width="0.65" stroke-linejoin="round"/>
            <polygon points="112.00,22.00 96.19,30.67 98.10,36.08 109.72,27.90" fill="#fff1ca" opacity="0.58"/>
            <polygon points="112.00,22.00 109.72,27.90 112.86,41.60 117.94,38.81" fill="#8a6a31" opacity="0.34"/>
            <path d="M 98.10,36.08 L 104.49,32.58 L 110.45,34.79 L 112.86,41.60" fill="none" stroke="#fff6db" stroke-width="0.45" opacity="0.72"/>
            <circle cx="110.22" cy="26.59" r="1.15" fill="#fff7df" stroke="#664d21" stroke-width="0.38"/>
          </g>

          <g class="cg-corner-guard" data-corner="br">
            <polygon points="141.00,104.00 125.19,112.67 123.28,107.26 129.66,103.76 132.38,96.78 129.97,89.98 135.06,87.19" fill="url(#cg-gold-metal)" stroke="#4f3b19" stroke-width="0.65" stroke-linejoin="round"/>
            <polygon points="141.00,104.00 125.19,112.67 123.28,107.26 135.96,102.11" fill="#fff1ca" opacity="0.58"/>
            <polygon points="141.00,104.00 135.96,102.11 129.97,89.98 135.06,87.19" fill="#8a6a31" opacity="0.34"/>
            <path d="M 123.28,107.26 L 129.66,103.76 L 132.38,96.78 L 129.97,89.98" fill="none" stroke="#fff6db" stroke-width="0.45" opacity="0.72"/>
            <circle cx="137.08" cy="102.53" r="1.15" fill="#fff7df" stroke="#664d21" stroke-width="0.38"/>
          </g>

          <g class="cg-corner-guard" data-corner="tl">
            <polygon points="53.22,54.23 65.31,47.60 66.88,52.03 62.11,54.65 60.03,60.09 61.83,65.18 57.86,67.35" fill="url(#cg-gold-metal)" stroke="#4f3b19" stroke-width="0.65" stroke-linejoin="round"/>
            <polygon points="53.22,54.23 65.31,47.60 66.88,52.03 57.21,55.85" fill="#fff1ca" opacity="0.58"/>
            <polygon points="53.22,54.23 57.21,55.85 61.83,65.18 57.86,67.35" fill="#8a6a31" opacity="0.34"/>
            <path d="M 66.88,52.03 L 62.11,54.65 L 60.03,60.09 L 61.83,65.18" fill="none" stroke="#fff6db" stroke-width="0.45" opacity="0.72"/>
            <circle cx="56.32" cy="55.49" r="1.15" fill="#fff7df" stroke="#664d21" stroke-width="0.38"/>
          </g>

          <g class="cg-corner-guard" data-corner="bl">
            <polygon points="82.22,136.23 94.31,129.60 92.75,125.17 87.97,127.79 83.35,126.02 81.55,120.94 77.58,123.11" fill="url(#cg-gold-metal)" stroke="#4f3b19" stroke-width="0.65" stroke-linejoin="round"/>
            <polygon points="82.22,136.23 94.31,129.60 92.75,125.17 83.95,131.48" fill="#fff1ca" opacity="0.58"/>
            <polygon points="82.22,136.23 83.95,131.48 81.55,120.94 77.58,123.11" fill="#8a6a31" opacity="0.34"/>
            <path d="M 92.75,125.17 L 87.97,127.79 L 83.35,126.02 L 81.55,120.94" fill="none" stroke="#fff6db" stroke-width="0.45" opacity="0.72"/>
            <circle cx="83.57" cy="132.53" r="1.15" fill="#fff7df" stroke="#664d21" stroke-width="0.38"/>
          </g>

          <!-- 12. 前封皮外轮廓主线条（保证小尺寸图标依然锐利清晰） -->
          <polygon points="50.00,56.00 112.00,22.00 141.00,104.00 79.00,138.00"
            fill="none" stroke="#1b2438" stroke-width="1.15" stroke-linejoin="round"/>
        </g>
      </svg>
    </div>

    <div class="cg-book-shadow"></div>
    <span class="cg-book-status-dot" title="同步状态"></span>
  </div>
  `;
}

export function mountFloatingBook({ container, settings, onOpen, onPositionChange }) {
  const btn = document.createElement('div');
  btn.id = 'cg-floating-book';
  btn.className = 'cg-floating-book';
  btn.setAttribute('role', 'button');
  btn.setAttribute('tabindex', '0');
  btn.setAttribute('aria-label', '打开星辉典籍记录册');
  btn.title = '点击打开记录册（可拖拽移动）';
  btn.dataset.coverUrl = settings.customCoverUrl || '';
  btn.innerHTML = createBookSVG(settings.customCoverUrl || '', settings.flipInterval || 3.5);

  applyBookStyle(btn, settings);
  container.appendChild(btn);

  // 拖拽逻辑（同时支持桌面鼠标与移动端触控，精准区分点击与拖动）
  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;
  let origLeft = 0;
  let origTop = 0;

  const clampPos = (left, top) => {
    const rect = btn.getBoundingClientRect();
    const w = rect.width || settings.bookSize || 88;
    const h = rect.height || settings.bookSize || 88;
    const maxL = Math.max(8, window.innerWidth - w - 8);
    const maxT = Math.max(8, window.innerHeight - h - 8);
    return {
      left: Math.min(Math.max(8, left), maxL),
      top: Math.min(Math.max(8, top), maxT),
    };
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true;
    moved = false;
    const rect = btn.getBoundingClientRect();
    startX = e.clientX;
    startY = e.clientY;
    origLeft = rect.left;
    origTop = rect.top;
    btn.classList.add('is-dragging');
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
  };

  const onPointerMove = (e) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!moved && Math.hypot(dx, dy) > 6) {
      moved = true;
    }
    if (moved) {
      const pos = clampPos(origLeft + dx, origTop + dy);
      btn.style.left = `${pos.left}px`;
      btn.style.top = `${pos.top}px`;
      btn.style.right = 'auto';
      btn.style.bottom = 'auto';
    }
  };

  const onPointerUp = (e) => {
    if (!dragging) return;
    dragging = false;
    btn.classList.remove('is-dragging');
    try { btn.releasePointerCapture(e.pointerId); } catch (_) {}
    if (moved) {
      const rect = btn.getBoundingClientRect();
      onPositionChange?.({ x: Math.round(rect.left), y: Math.round(rect.top) });
    } else {
      onOpen?.();
    }
  };

  btn.addEventListener('pointerdown', onPointerDown);
  btn.addEventListener('pointermove', onPointerMove);
  btn.addEventListener('pointerup', onPointerUp);
  btn.addEventListener('pointercancel', onPointerUp);
  btn.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onOpen?.();
    }
  });

  let latestSettings = settings;
  const onResize = () => {
    applyBookStyle(btn, latestSettings);
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', onResize);

  return {
    el: btn,
    update(newSettings) {
      latestSettings = newSettings;
      const nextCover = newSettings.customCoverUrl || '';
      if (btn.dataset.coverUrl !== nextCover) {
        btn.innerHTML = createBookSVG(nextCover, newSettings.flipInterval || 3.5);
        btn.dataset.coverUrl = nextCover;
      }
      applyBookStyle(btn, newSettings);
    },
    setStatus(state) {
      btn.dataset.status = state || 'idle';
    },
    destroy() {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      btn.remove();
    },
  };
}

export function applyBookStyle(el, settings) {
  const size = Number(settings.bookSize) || 88;
  const flipSec = Number(settings.flipInterval) || 3.5;
  el.style.width = `${size}px`;
  el.style.height = `${size}px`;
  el.style.setProperty('--cg-flip-interval', `${flipSec}s`);
  el.classList.toggle('no-float', settings.bookFloat === false);
  el.classList.toggle('no-glow', settings.bookGlow === false);
  el.classList.toggle('no-flip', settings.bookAutoFlip === false);

  // 同步更新 SVG SMIL 自动翻页周期
  const durStr = `${flipSec}s`;
  if (el.dataset.flipDur !== durStr) {
    el.dataset.flipDur = durStr;
    el.querySelectorAll('.cg-smil-anim').forEach((anim) => {
      anim.setAttribute('dur', durStr);
    });
  }

  const isMobile = window.innerWidth <= 720;
  const activePos = (isMobile ? settings.bookPosMobile : settings.bookPosDesktop) || settings.bookPos;
  if (activePos && typeof activePos.x === 'number' && typeof activePos.y === 'number') {
    const maxL = Math.max(8, window.innerWidth - size - 8);
    const maxT = Math.max(8, window.innerHeight - size - 8);
    el.style.left = `${Math.min(Math.max(8, activePos.x), maxL)}px`;
    el.style.top = `${Math.min(Math.max(8, activePos.y), maxT)}px`;
    el.style.right = 'auto';
    el.style.bottom = 'auto';
  } else {
    el.style.left = 'auto';
    el.style.top = 'auto';
    el.style.right = 'calc(18px + env(safe-area-inset-right, 0px))';
    el.style.bottom = isMobile
      ? 'calc(96px + env(safe-area-inset-bottom, 0px))'
      : 'calc(112px + env(safe-area-inset-bottom, 0px))';
  }
}
