(function () {
  // MiniCraft — 程序化生成的 16x16 像素风贴图
  const TEX_SIZE = 16;

  // 创建一个指定大小的 canvas 并返回 context
  function makeCanvas(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  }

  // 用简单的伪随机（种子化）保证贴图一致
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = a;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // 以 base 色为主，用随机扰动生成噪声纹理
  function noiseTexture(seed, baseRgb, variance, size) {
    const c = makeCanvas(size);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(size, size);
    const rnd = mulberry32(seed);
    for (let i = 0; i < size * size; i++) {
      const jitter = (rnd() * 2 - 1) * variance;
      const r = Math.max(0, Math.min(255, baseRgb[0] + jitter));
      const g = Math.max(0, Math.min(255, baseRgb[1] + jitter));
      const b = Math.max(0, Math.min(255, baseRgb[2] + jitter));
      img.data[i * 4 + 0] = r;
      img.data[i * 4 + 1] = g;
      img.data[i * 4 + 2] = b;
      img.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // 在已绘制的 canvas 上叠加暗色噪点边缘，增加颗粒感
  function sprinkleBorder(canvas, darkColor, count) {
    const ctx = canvas.getContext('2d');
    const size = canvas.width;
    const rnd = mulberry32(size * 13 + count);
    ctx.fillStyle = darkColor;
    for (let i = 0; i < count; i++) {
      const x = Math.floor(rnd() * size);
      const y = Math.floor(rnd() * size);
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // 草地顶部 — 亮绿色噪声
  function grassTop() {
    const c = noiseTexture(11, [86, 150, 60], 24, TEX_SIZE);
    sprinkleBorder(c, 'rgba(40,80,30,0.9)', 30);
    return c;
  }

  // 草地侧面 — 上半绿色带、下半泥土色
  function grassSide() {
    const c = noiseTexture(12, [134, 96, 67], 18, TEX_SIZE);
    const ctx = c.getContext('2d');
    // 上方草地色带（2-3 像素，略带锯齿）
    const rnd = mulberry32(777);
    for (let x = 0; x < TEX_SIZE; x++) {
      const h = 4 + Math.floor(rnd() * 2);
      const grd = ctx.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, '#6aaf3a');
      grd.addColorStop(1, '#4e8a2a');
      ctx.fillStyle = grd;
      ctx.fillRect(x, 0, 1, h);
      // 草叶过渡的不规则像素
      if (rnd() > 0.5) ctx.fillStyle = '#5aa030';
      ctx.fillRect(x, h, 1, 1);
    }
    sprinkleBorder(c, 'rgba(60,40,20,0.9)', 22);
    return c;
  }

  // 泥土 — 棕色噪声
  function dirt() {
    const c = noiseTexture(21, [134, 96, 67], 20, TEX_SIZE);
    sprinkleBorder(c, 'rgba(40,25,12,0.9)', 20);
    return c;
  }

  // 石头 — 灰色噪声，带一点深色斑点
  function stone() {
    const c = noiseTexture(31, [130, 130, 130], 22, TEX_SIZE);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(333);
    ctx.fillStyle = 'rgba(70,70,70,0.9)';
    for (let i = 0; i < 10; i++) {
      ctx.fillRect(Math.floor(rnd() * TEX_SIZE), Math.floor(rnd() * TEX_SIZE), 2, 2);
    }
    return c;
  }

  function cobble() {
    // 圆石 — 比石头略深、带裂纹
    const c = noiseTexture(131, [115, 115, 115], 26, TEX_SIZE);
    const ctx = c.getContext('2d');
    ctx.strokeStyle = 'rgba(55,55,55,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, 3); ctx.lineTo(9, 5); ctx.lineTo(6, 10);
    ctx.moveTo(10, 2); ctx.lineTo(12, 9); ctx.lineTo(14, 14);
    ctx.moveTo(3, 12); ctx.lineTo(8, 14);
    ctx.stroke();
    return c;
  }

  // 沙子 — 浅黄噪声
  function sand() {
    const c = noiseTexture(41, [220, 200, 140], 18, TEX_SIZE);
    sprinkleBorder(c, 'rgba(180,160,110,0.8)', 18);
    return c;
  }

  // 木头侧面 — 垂直条纹
  function woodSide() {
    const c = noiseTexture(51, [120, 85, 50], 12, TEX_SIZE);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(555);
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        if (rnd() > 0.7) {
          ctx.fillStyle = rnd() > 0.5 ? 'rgba(75,50,30,0.7)' : 'rgba(160,115,70,0.5)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    return c;
  }

  // 木头顶部 — 年轮
  function woodTop() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#a37a4d';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 1;
    for (let r = 2; r <= 8; r += 2) {
      ctx.beginPath();
      ctx.arc(TEX_SIZE / 2, TEX_SIZE / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    sprinkleBorder(c, 'rgba(80,55,30,0.7)', 12);
    return c;
  }

  // 树叶 — 绿色斑点
  function leaves() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(666);
    for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
      const x = i % TEX_SIZE, y = Math.floor(i / TEX_SIZE);
      const base = rnd();
      if (base < 0.6) ctx.fillStyle = '#3f8b3a';
      else if (base < 0.85) ctx.fillStyle = '#2e6b2a';
      else ctx.fillStyle = '#5fa84c';
      ctx.fillRect(x, y, 1, 1);
    }
    return c;
  }

  // 玻璃 — 半透明浅蓝色
  function glass() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(170, 220, 240, 0.55)';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, TEX_SIZE - 1, TEX_SIZE - 1);
    // 高光
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(2, 2, 3, 3);
    ctx.fillRect(11, 10, 2, 2);
    return c;
  }

  // 木板 — 带横向纹路
  function planks() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(888);
    // 三段横向板
    const bands = [
      { y: 0,  h: 5,  col: '#b48a5a' },
      { y: 5,  h: 6,  col: '#a37a4d' },
      { y: 11, h: 5,  col: '#b48a5a' },
    ];
    bands.forEach(b => {
      ctx.fillStyle = b.col;
      ctx.fillRect(0, b.y, TEX_SIZE, b.h);
      for (let x = 0; x < TEX_SIZE; x++) {
        if (rnd() > 0.7) {
          ctx.fillStyle = 'rgba(70,45,25,0.55)';
          ctx.fillRect(x, b.y + Math.floor(rnd() * b.h), 1, 1);
        }
      }
      // 板缝
      ctx.fillStyle = 'rgba(55,35,15,0.9)';
      ctx.fillRect(0, b.y + b.h - 1, TEX_SIZE, 1);
    });
    return c;
  }

  // 砖块 — 错列砖缝
  function brick() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#a84a3a';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.fillStyle = '#6b2f26';
    // 砖缝
    const brickH = 4;
    for (let y = 0; y < TEX_SIZE; y += brickH) {
      ctx.fillRect(0, y, TEX_SIZE, 1);
      const offset = (y / brickH) % 2 === 0 ? 0 : 4;
      for (let x = offset; x < TEX_SIZE; x += 8) {
        ctx.fillRect(x, y, 1, brickH);
      }
    }
    sprinkleBorder(c, 'rgba(70,25,15,0.6)', 14);
    return c;
  }

  // TNT — 红底白字 TNT
  function tnt() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    // 红色底 + 上下暗色带
    ctx.fillStyle = '#b53a2a';
    ctx.fillRect(0, 0, TEX_SIZE, TEX_SIZE);
    ctx.fillStyle = '#2a2a2a';
    ctx.fillRect(0, 0, TEX_SIZE, 2);
    ctx.fillRect(0, TEX_SIZE - 2, TEX_SIZE, 2);
    // 白色 "TNT" 字样（简化为矩形 + 字母）
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, 6, 2, 4); // T
    ctx.fillRect(3, 6, 4, 1);
    ctx.fillRect(8, 6, 1, 4); // N 简化
    ctx.fillRect(8, 6, 1, 1);
    ctx.fillRect(9, 7, 1, 1);
    ctx.fillRect(10, 8, 1, 1);
    ctx.fillRect(11, 6, 1, 4);
    ctx.fillRect(12, 6, 2, 1); // T
    ctx.fillRect(13, 6, 1, 4);
    return c;
  }

  // 水 — 蓝色带波纹
  function water() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(999);
    for (let y = 0; y < TEX_SIZE; y++) {
      for (let x = 0; x < TEX_SIZE; x++) {
        const v = rnd();
        const col = v < 0.5 ? '#3a7fd0' : (v < 0.85 ? '#4a90e0' : '#5aa4f0');
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    return c;
  }

  // 雪 — 白色带灰色细点
  function snow() {
    const c = makeCanvas(TEX_SIZE);
    const ctx = c.getContext('2d');
    const rnd = mulberry32(111);
    for (let i = 0; i < TEX_SIZE * TEX_SIZE; i++) {
      const x = i % TEX_SIZE, y = Math.floor(i / TEX_SIZE);
      const v = rnd();
      ctx.fillStyle = v < 0.85 ? '#ffffff' : (v < 0.95 ? '#e8eef2' : '#cfd8dc');
      ctx.fillRect(x, y, 1, 1);
    }
    return c;
  }

  // ======== 为每种方块分配 6 个面贴图（top, bottom, +x, -x, +z, -z） ========
  // 每个面返回一个 canvas，稍后由 renderer 转为 THREE.CanvasTexture
  const blocks = {
    // 空气不渲染
    [MC.BLOCK.AIR]: null,
    [MC.BLOCK.GRASS]:  { top: grassTop, bottom: dirt, sides: grassSide },
    [MC.BLOCK.DIRT]:   { all: dirt },
    [MC.BLOCK.STONE]:  { all: stone },
    [MC.BLOCK.COBBLE]: { all: cobble },
    [MC.BLOCK.SAND]:   { all: sand },
    [MC.BLOCK.WOOD]:   { top: woodTop, bottom: woodTop, sides: woodSide },
    [MC.BLOCK.LEAVES]: { all: leaves },
    [MC.BLOCK.GLASS]:  { all: glass },
    [MC.BLOCK.PLANKS]: { all: planks },
    [MC.BLOCK.BRICK]:  { all: brick },
    [MC.BLOCK.TNT]:    { top: tnt, bottom: stone, sides: tnt },
    [MC.BLOCK.WATER]:  { all: water },
    [MC.BLOCK.SNOW]:   { all: snow },
  };

  // 将 "top/bottom/sides/all" 展开为 6 面 canvas 数组
  // 顺序: [+x, -x, +y(top), -y(bottom), +z, -z]
  function makeFaceCanvases(blockId) {
    const b = blocks[blockId];
    if (!b) return null;
    if (b.all) {
      const c = b.all();
      return [c, c, c, c, c, c];
    }
    const top = b.top();
    const bottom = b.bottom();
    const side1 = b.sides();
    const side2 = b.sides();
    const side3 = b.sides();
    const side4 = b.sides();
    return [side1, side2, top, bottom, side3, side4];
  }

  // 构建方块 -> 6 个 Three.js 材质（共享 texture 以节约内存）
  function buildMaterials() {
    const out = {};
    const texCache = new Map();

    function makeTexture(canvas) {
      // 若同一个 canvas 已生成过 texture，复用
      if (texCache.has(canvas)) return texCache.get(canvas);
      const tex = new THREE.CanvasTexture(canvas);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.needsUpdate = true;
      texCache.set(canvas, tex);
      return tex;
    }

    for (const idStr in blocks) {
      const id = parseInt(idStr, 10);
      const faces = makeFaceCanvases(id);
      if (!faces) continue;
      const info = MC.BLOCK_INFO[id];
      const mats = faces.map(canvas => new THREE.MeshLambertMaterial({
        map: makeTexture(canvas),
        transparent: !!info.transparent,
        opacity: info.transparent ? 0.98 : 1.0,
        alphaTest: info.transparent && id !== MC.BLOCK.GLASS && id !== MC.BLOCK.WATER ? 0.1 : 0,
        side: THREE.DoubleSide,
      }));
      out[id] = mats;
    }
    return out;
  }

  // 供 UI 展示的"方块图标"（使用顶面或 all 面）
  function makeIconCanvas(blockId) {
    const b = blocks[blockId];
    if (!b) return makeCanvas(TEX_SIZE);
    if (b.all) return b.all();
    return b.top();
  }

  MC.BLOCKS = {
    buildMaterials,
    makeIconCanvas,
    TEX_SIZE,
  };
})();
