(function () {
  // MiniCraft — 键盘 & 鼠标输入（Pointer Lock）
  class Input {
    constructor() {
      this.keys = new Set();
      this.buttons = { left: false, right: false };
      this.mouseDelta = { x: 0, y: 0 };
      this.pointerLocked = false;
      this._listeners = {
        leftClick: [],
        rightClick: [],
        wheel: [],
        digit: [],
        hotkey: [],
      };
      this.enabled = false;
      this._bind();
    }

    on(ev, cb) {
      if (this._listeners[ev]) this._listeners[ev].push(cb);
    }

    _emit(ev, payload) {
      if (this._listeners[ev]) this._listeners[ev].forEach(cb => cb(payload));
    }

    _bind() {
      window.addEventListener('keydown', (e) => {
        if (!this.enabled) return;
        const key = e.key.toLowerCase();
        this.keys.add(key);
        // 数字键 1-9
        if (/^[1-9]$/.test(key)) {
          this._emit('digit', parseInt(key, 10) - 1);
        }
        if (key === 'f3') this._emit('hotkey', 'f3');
        if (key === 'h') this._emit('hotkey', 'h');
        // Shift 不拦截以允许浏览器默认，但我们仍记录
      });
      window.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        this.keys.delete(key);
      });

      window.addEventListener('mousedown', (e) => {
        if (!this.enabled || !this.pointerLocked) return;
        if (e.button === 0) { this.buttons.left = true; this._emit('leftClick'); }
        if (e.button === 2) { this.buttons.right = true; this._emit('rightClick'); }
      });
      window.addEventListener('mouseup', (e) => {
        if (e.button === 0) this.buttons.left = false;
        if (e.button === 2) this.buttons.right = false;
      });
      window.addEventListener('contextmenu', (e) => e.preventDefault());

      window.addEventListener('mousemove', (e) => {
        if (!this.pointerLocked) return;
        this.mouseDelta.x += e.movementX || 0;
        this.mouseDelta.y += e.movementY || 0;
      });

      window.addEventListener('wheel', (e) => {
        if (!this.enabled || !this.pointerLocked) return;
        this._emit('wheel', e.deltaY > 0 ? 1 : -1);
        e.preventDefault();
      }, { passive: false });

      document.addEventListener('pointerlockchange', () => {
        this.pointerLocked = document.pointerLockElement != null;
      });
    }

    // 每帧末尾调用，清零瞬时量
    endFrame() {
      this.mouseDelta.x = 0;
      this.mouseDelta.y = 0;
    }

    consumeMouseDelta() {
      const d = { x: this.mouseDelta.x, y: this.mouseDelta.y };
      this.mouseDelta.x = 0;
      this.mouseDelta.y = 0;
      return d;
    }

    get forward()  { return this.keys.has('w'); }
    get backward() { return this.keys.has('s'); }
    get left()     { return this.keys.has('a'); }
    get right()    { return this.keys.has('d'); }
    get jump()     { return this.keys.has(' ') || this.keys.has('spacebar') || this.keys.has('space'); }
    get sprint()   { return this.keys.has('shift'); }
  }

  MC.Input = Input;
})();
