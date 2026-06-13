(function () {
  // MiniCraft — 主循环 & 游戏组装
  const C = MC.CONST;

  class Game {
    constructor() {
      this.canvas = document.getElementById('game-canvas');
      this.overlay = document.getElementById('overlay');
      this.startBtn = document.getElementById('start-btn');

      this.world = new MC.World(Date.now() & 0xffff);
      this.renderer = new MC.Renderer(this.canvas, this.world);
      this.player = new MC.Player(this.world);
      this.input = new MC.Input();
      this.ui = new MC.UI();

      // 简单的"方块破坏/放置节流
      this._lastBreakAt = -1000;
      this._lastPlaceAt = -1000;
      this._target = null;

      this._fpsFrames = 0;
      this._fpsTime = 0;
      this.fps = 0;

      this._bind();
      this._running = false;
    }

    _bind() {
      this.startBtn.addEventListener('click', () => this.start());

      this.input.on('digit', i => {
        if (i < this.ui.slots.length) this.ui.setSelected(i);
      });
      this.input.on('wheel', dir => this.ui.cycle(dir));
      this.input.on('hotkey', k => {
        if (k === 'f3') this.ui.toggleDebug();
        if (k === 'h') this.ui.toggleHelp();
      });

      this.input.on('leftClick', () => this._tryBreak());
      this.input.on('rightClick', () => this._tryPlace());
    }

    start() {
      if (this._running) return;
      this._running = true;
      this.input.enabled = true;

      // 请求 Pointer Lock
      const body = document.body;
      const req = body.requestPointerLock || body.mozRequestPointerLock || body.webkitRequestPointerLock;
      if (req) req.call(body);

      // 某些浏览器必须在按键或点击后才会锁定，失败时每帧重试一次
      document.addEventListener('click', () => {
        if (!document.pointerLockElement) req && req.call(body);
      });

      this.overlay.style.display = 'none';

      this._lastTime = performance.now();
      this._loop(this._lastTime);
    }

    _tryBreak() {
      if (!this._target) return;
      const now = performance.now();
      if (now - this._lastBreakAt < 120) return;
      this._lastBreakAt = now;
      const { x, y, z } = this._target;
      if (this.world.getBlock(x, y, z) !== MC.BLOCK.AIR) {
        this.world.setBlock(x, y, z, MC.BLOCK.AIR);
        this.renderer.refreshBlock(x, y, z);
      }
    }

    _tryPlace() {
      if (!this._target) return;
      const now = performance.now();
      if (now - this._lastPlaceAt < 120) return;
      this._lastPlaceAt = now;
      const p = this._target;
      const n = this._normal;
      if (!n) return;
      const nx = p.x + n.x, ny = p.y + n.y, nz = p.z + n.z;
      // 不允许放在玩家 AABB 内
      const newBlockBB = {
        minX: nx, maxX: nx + 1,
        minY: ny, maxY: ny + 1,
        minZ: nz, maxZ: nz + 1,
      };
      const pBB = this.player._aabb(this.player.position);
      const overlap =
        pBB.minX < newBlockBB.maxX && pBB.maxX > newBlockBB.minX &&
        pBB.minY < newBlockBB.maxY && pBB.maxY > newBlockBB.minY &&
        pBB.minZ < newBlockBB.maxZ && pBB.maxZ > newBlockBB.minZ;
      if (overlap) return;
      const blockId = this.ui.getSelectedBlockId();
      if (this.world.getBlock(nx, ny, nz) === MC.BLOCK.AIR) {
        this.world.setBlock(nx, ny, nz, blockId);
        this.renderer.refreshBlock(nx, ny, nz);
      }
    }

    _loop(now) {
      if (!this._running) return;
      const dt = Math.min(0.05, (now - this._lastTime) / 1000);
      this._lastTime = now;

      // 视角更新
      const md = this.input.consumeMouseDelta();
      const sensitivity = 0.0022;
      this.player.yaw -= md.x * sensitivity;
      this.player.pitch -= md.y * sensitivity;
      const PIO2 = Math.PI / 2 - 0.01;
      if (this.player.pitch > PIO2) this.player.pitch = PIO2;
      if (this.player.pitch < -PIO2) this.player.pitch = -PIO2;

      this.player.isSprinting = this.input.sprint;
      this.player.update(dt, this.input);

      // raycast 目标方块
      const hit = this.player.raycast(C.REACH_DISTANCE);
      if (hit) {
        this._target = hit.block;
        this._normal = hit.normal;
        this.renderer.setHighlight(hit.block);
      } else {
        this._target = null;
        this._normal = null;
        this.renderer.setHighlight(null);
      }

      // 相机
      const eye = this.player.getEyePosition();
      this.renderer.setCamera(eye, this.player.yaw, this.player.pitch);

      // 渲染
      this.renderer.render();

      // FPS
      this._fpsFrames++;
      this._fpsTime += dt;
      if (this._fpsTime >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsTime);
        this._fpsFrames = 0;
        this._fpsTime = 0;
      }

      // 调试信息
      this.ui.updateDebug({
        fps: this.fps,
        pos: this.player.position,
        target: this._target,
        targetName: this._target ? MC.BLOCK_INFO[this.world.getBlock(this._target.x, this._target.y, this._target.z)]?.name : '',
        blocks: this.renderer.getMeshCount(),
      });

      this.input.endFrame();
      requestAnimationFrame(t => this._loop(t));
    }
  }

  MC.Game = Game;
})();
