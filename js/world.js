(function () {
  // MiniCraft — 世界存储 & 程序化地形生成
  const C = MC.CONST;
  const B = MC.BLOCK;

  // 简单的 value noise + fbm
  function hash2(x, z, seed) {
    let h = Math.sin(x * 127.1 + z * 311.7 + seed * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }

  function smoothstep(t) {
    return t * t * (3 - 2 * t);
  }

  function valueNoise(x, z, seed) {
    const xi = Math.floor(x), zi = Math.floor(z);
    const xf = x - xi, zf = z - zi;
    const a = hash2(xi,     zi,     seed);
    const b = hash2(xi + 1, zi,     seed);
    const c = hash2(xi,     zi + 1, seed);
    const d = hash2(xi + 1, zi + 1, seed);
    const u = smoothstep(xf), v = smoothstep(zf);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }

  function fbm(x, z, seed) {
    let amp = 1, freq = 1, sum = 0, norm = 0;
    for (let i = 0; i < 4; i++) {
      sum += valueNoise(x * freq, z * freq, seed + i * 31) * amp;
      norm += amp;
      amp *= 0.5;
      freq *= 2.0;
    }
    return sum / norm;
  }

  class World {
    constructor(seed) {
      this.seed = seed == null ? 1337 : seed;
      this.size = C.WORLD_SIZE;
      this.minY = C.WORLD_MIN_Y;
      this.maxY = C.WORLD_MAX_Y;
      this.blocks = new Map(); // key: `${x},${y},${z}` -> blockId
      this.heightMap = new Map(); // key: `${x},${z}` -> 地表 y
      this.generate();
    }

    _k(x, y, z) { return `${x},${y},${z}`; }

    getBlock(x, y, z) {
      if (y < this.minY || y >= this.maxY) return B.AIR;
      if (x < 0 || x >= this.size || z < 0 || z >= this.size) return B.AIR;
      return this.blocks.get(this._k(x, y, z)) || B.AIR;
    }

    setBlock(x, y, z, id) {
      if (x < 0 || x >= this.size || z < 0 || z >= this.size) return;
      if (y < this.minY || y >= this.maxY) return;
      const k = this._k(x, y, z);
      if (id === B.AIR) this.blocks.delete(k);
      else this.blocks.set(k, id);
    }

    isSolid(x, y, z) {
      const id = this.getBlock(x, y, z);
      if (id === B.AIR) return false;
      const info = MC.BLOCK_INFO[id];
      return !!info && info.solid;
    }

    isOpaque(x, y, z) {
      const id = this.getBlock(x, y, z);
      if (id === B.AIR) return false;
      const info = MC.BLOCK_INFO[id];
      return !!info && !info.transparent;
    }

    // 返回地面高度（地表方块的顶部 y）
    getHeight(x, z) {
      if (x < 0 || x >= this.size || z < 0 || z >= this.size) return 0;
      return this.heightMap.get(`${x},${z}`) || 0;
    }

    // 生成地形
    generate() {
      const seed = this.seed;
      const halfSize = this.size / 2;

      // 第一步：填地形
      for (let x = 0; x < this.size; x++) {
        for (let z = 0; z < this.size; z++) {
          // 以距中心的距离做一点"盆地"效应，保证四周略高
          const nx = (x - halfSize) / 10;
          const nz = (z - halfSize) / 10;
          const n = fbm(nx, nz, seed); // 0~1
          // 添加一点山脉起伏
          const ridge = 1 - Math.abs(fbm(nx * 0.6 + 100, nz * 0.6 + 100, seed + 9) - 0.5) * 2;
          const base = 8 + n * 10 + ridge * 4;
          // 距离中心越远越高，营造四周有山的感觉
          const distFromCenter = Math.sqrt((x - halfSize) ** 2 + (z - halfSize) ** 2) / halfSize;
          const rim = Math.max(0, distFromCenter - 0.6) * 10;
          const height = Math.floor(base + rim);
          const h = Math.max(C.WATER_LEVEL - 2, Math.min(this.maxY - 2, height));

          this.heightMap.set(`${x},${z}`, h);

          for (let y = 0; y <= h; y++) {
            let id;
            if (y === h) {
              if (h <= C.WATER_LEVEL + 1) id = B.SAND;
              else if (h >= 22) id = B.SNOW;
              else id = B.GRASS;
            } else if (y >= h - 3) {
              if (h <= C.WATER_LEVEL + 1) id = B.SAND;
              else if (h >= 22) id = B.SNOW;
              else id = B.DIRT;
            } else if (y >= 1) {
              id = B.STONE;
            } else {
              id = B.COBBLE;
            }
            this.setBlock(x, y, z, id);
          }

          // 低于水面的部分：水方块填到水面
          if (h < C.WATER_LEVEL) {
            for (let y = h + 1; y <= C.WATER_LEVEL; y++) {
              this.setBlock(x, y, z, B.WATER);
            }
          }
        }
      }

      // 第二步：随机放置树
      const rnd = Math.seededRandom ? Math.seededRandom(seed) : pseudo(seed + 42);
      const treeCount = Math.floor(this.size * this.size * 0.012);
      for (let i = 0; i < treeCount; i++) {
        const tx = Math.floor(rnd() * this.size);
        const tz = Math.floor(rnd() * this.size);
        const th = this.getHeight(tx, tz);
        // 只在草地且高于水面的位置生成
        const topBlock = this.getBlock(tx, th, tz);
        if (topBlock !== B.GRASS) continue;
        this._placeTree(tx, th + 1, tz, rnd);
      }

      // 第三步：少量洞穴（用 sin 噪声去掉一些石头方块）
      for (let x = 1; x < this.size - 1; x++) {
        for (let z = 1; z < this.size - 1; z++) {
          const h = this.getHeight(x, z);
          for (let y = 2; y < h - 3; y++) {
            const n = fbm(x * 0.35, y * 0.4 + z * 0.1, seed + 77)
                    + fbm(z * 0.35, y * 0.4 - x * 0.1, seed + 123);
            if (n > 1.1) this.setBlock(x, y, z, B.AIR);
          }
        }
      }
    }

    _placeTree(x, y, z, rnd) {
      const trunkH = 4 + Math.floor(rnd() * 2);
      for (let i = 0; i < trunkH; i++) {
        this.setBlock(x, y + i, z, B.WOOD);
      }
      // 叶子层
      const topY = y + trunkH;
      const leafR = 2;
      for (let dx = -leafR; dx <= leafR; dx++) {
        for (let dz = -leafR; dz <= leafR; dz++) {
          for (let dy = -1; dy <= 1; dy++) {
            const ax = x + dx, ay = topY + dy, az = z + dz;
            if (dx === 0 && dz === 0 && dy <= 0) continue;
            if (Math.abs(dx) === leafR && Math.abs(dz) === leafR && rnd() > 0.5) continue;
            if (this.getBlock(ax, ay, az) !== B.AIR) continue;
            this.setBlock(ax, ay, az, B.LEAVES);
          }
        }
      }
      // 顶部再加一层
      for (let dx = -1; dx <= 1; dx++) {
        for (let dz = -1; dz <= 1; dz++) {
          if (Math.abs(dx) + Math.abs(dz) > 2) continue;
          if (this.getBlock(x + dx, topY + 1, z + dz) === B.AIR) {
            this.setBlock(x + dx, topY + 1, z + dz, B.LEAVES);
          }
        }
      }
      // 顶端单个
      this.setBlock(x, topY + 2, z, B.LEAVES);
    }

    // 遍历所有非空气方块 — 供渲染器使用
    forEachBlock(callback) {
      for (const [key, id] of this.blocks) {
        const [xs, ys, zs] = key.split(',');
        callback(parseInt(xs, 10), parseInt(ys, 10), parseInt(zs, 10), id);
      }
    }

    get blockCount() { return this.blocks.size; }
  }

  function pseudo(seed) {
    let s = seed | 0;
    return function () {
      s = (s * 1664525 + 1013904223) | 0;
      return ((s >>> 0) % 1000000) / 1000000;
    };
  }

  MC.World = World;
})();
