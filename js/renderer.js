(function () {
  // MiniCraft — Three.js 场景 & 方块网格管理
  const C = MC.CONST;
  const B = MC.BLOCK;

  class Renderer {
    constructor(canvas, world) {
      this.canvas = canvas;
      this.world = world;

      // 网格查找：key "x,y,z" -> THREE.Mesh
      this.meshMap = new Map();
      // 每种方块 id -> BoxGeometry(1,1,1) 实例 + 材质数组
      this.materials = MC.BLOCKS.buildMaterials();
      this.geometry = new THREE.BoxGeometry(1, 1, 1);
      // 通过设置 materialIndex 给每个面指定不同材质
      // BoxGeometry 的面顺序: +x, -x, +y, -y, +z, -z，
      // 正好与 blocks.js 中 makeFaceCanvases 的输出一致
      // 在 BoxGeometry 中每个面 group 对应 materialIndex = face索引
      // 因此我们直接用 materials 数组（6 个）作为 multi-material

      this._initScene();
      this._initLights();
      this._rebuildAllMeshes();

      // 选中高亮框
      this._initHighlight();

      window.addEventListener('resize', () => this.onResize());
    }

    _initScene() {
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(C.SKY_COLOR);
      this.scene.fog = new THREE.Fog(C.FOG_COLOR, 20, 70);

      this.camera = new THREE.PerspectiveCamera(
        75,
        window.innerWidth / window.innerHeight,
        0.1,
        200
      );
      this.camera.position.set(this.world.size / 2, 20, this.world.size / 2);

      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: false,
      });
      this.renderer.setPixelRatio(window.devicePixelRatio || 1);
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setClearColor(C.SKY_COLOR, 1);
    }

    _initLights() {
      const hemi = new THREE.HemisphereLight(0xcfe7ff, 0x5a4b3a, 0.9);
      this.scene.add(hemi);

      const sun = new THREE.DirectionalLight(0xfff2c8, 0.9);
      sun.position.set(40, 60, 20);
      this.scene.add(sun);

      const fill = new THREE.AmbientLight(0xffffff, 0.25);
      this.scene.add(fill);
    }

    _initHighlight() {
      const geo = new THREE.BoxGeometry(1.002, 1.002, 1.002);
      const edges = new THREE.EdgesGeometry(geo);
      const mat = new THREE.LineBasicMaterial({
        color: 0x000000,
        linewidth: 2,
        transparent: true,
        opacity: 0.85,
      });
      this.highlight = new THREE.LineSegments(edges, mat);
      this.highlight.visible = false;
      this.scene.add(this.highlight);
    }

    // 某个方块是否需要渲染（邻居至少一个为空气/透明 —— 否则完全被包住）
    _shouldRender(x, y, z, id) {
      if (!MC.BLOCK_INFO[id] || !MC.BLOCK_INFO[id].render) return false;
      // 透明方块（玻璃、树叶、水）总是渲染以便看到
      if (MC.BLOCK_INFO[id].transparent) {
        // 但如果邻居 6 面全是相同方块，则可以跳过
        let sameCount = 0;
        const nbrs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
        for (const [dx, dy, dz] of nbrs) {
          if (this.world.getBlock(x + dx, y + dy, z + dz) === id) sameCount++;
        }
        return sameCount < 6;
      }
      // 不透明方块：任意一个邻居为空气/透明则需要画
      const nbrs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
      for (const [dx, dy, dz] of nbrs) {
        const n = this.world.getBlock(x + dx, y + dy, z + dz);
        if (n === B.AIR || MC.BLOCK_INFO[n]?.transparent) return true;
      }
      return false;
    }

    _addBlockMesh(x, y, z, id) {
      const mats = this.materials[id];
      if (!mats) return;
      const mesh = new THREE.Mesh(this.geometry, mats);
      // 方块中心位于 (x+0.5, y+0.5, z+0.5)
      mesh.position.set(x + 0.5, y + 0.5, z + 0.5);
      mesh.userData = { bx: x, by: y, bz: z, id };
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.scene.add(mesh);
      this.meshMap.set(`${x},${y},${z}`, mesh);
    }

    _removeBlockMesh(x, y, z) {
      const key = `${x},${y},${z}`;
      const mesh = this.meshMap.get(key);
      if (mesh) {
        this.scene.remove(mesh);
        this.meshMap.delete(key);
      }
    }

    _rebuildAllMeshes() {
      // 清理
      for (const mesh of this.meshMap.values()) this.scene.remove(mesh);
      this.meshMap.clear();

      this.world.forEachBlock((x, y, z, id) => {
        if (this._shouldRender(x, y, z, id)) {
          this._addBlockMesh(x, y, z, id);
        }
      });
    }

    // 世界更新后刷新一个方块（以及其邻居可能变化的可见性）
    refreshBlock(x, y, z) {
      const id = this.world.getBlock(x, y, z);
      this._removeBlockMesh(x, y, z);
      if (id !== B.AIR && this._shouldRender(x, y, z, id)) {
        this._addBlockMesh(x, y, z, id);
      }
      // 邻居可能现在需要/不需要绘制
      const nbrs = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
      for (const [dx, dy, dz] of nbrs) {
        const nx = x + dx, ny = y + dy, nz = z + dz;
        const nid = this.world.getBlock(nx, ny, nz);
        this._removeBlockMesh(nx, ny, nz);
        if (nid !== B.AIR && this._shouldRender(nx, ny, nz, nid)) {
          this._addBlockMesh(nx, ny, nz, nid);
        }
      }
    }

    setHighlight(pos) {
      if (!pos) {
        this.highlight.visible = false;
        return;
      }
      this.highlight.position.set(pos.x + 0.5, pos.y + 0.5, pos.z + 0.5);
      this.highlight.visible = true;
    }

    setCamera(pos, yaw, pitch) {
      this.camera.position.copy(pos);
      // 由 yaw/pitch 直接设置方向
      const cosP = Math.cos(pitch);
      const dir = new THREE.Vector3(
        Math.sin(yaw) * cosP,
        Math.sin(pitch),
        -Math.cos(yaw) * cosP,
      );
      const target = pos.clone().add(dir);
      this.camera.lookAt(target);
    }

    onResize() {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    render() {
      this.renderer.render(this.scene, this.camera);
    }

    getMeshCount() {
      return this.meshMap.size;
    }
  }

  MC.Renderer = Renderer;
})();
