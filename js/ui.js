(function () {
  // MiniCraft — HUD（物品栏、调试信息、提示）
  class UI {
    constructor() {
      this.hotbar = document.getElementById('hotbar');
      this.helpHint = document.getElementById('help-hint');
      this.debugInfo = document.getElementById('debug-info');

      this.slots = [];
      this.selected = 0;
      this.debugVisible = false;
      this.helpVisible = true;

      this._buildHotbar();
      this._initDebugInfo();
      this._toggleHelp(true);
    }

    _buildHotbar() {
      const blocks = MC.HOTBAR_BLOCKS;
      this.slots = blocks.map((blockId, i) => {
        const slot = document.createElement('div');
        slot.className = 'slot';
        const canvas = document.createElement('canvas');
        canvas.width = MC.BLOCKS.TEX_SIZE;
        canvas.height = MC.BLOCKS.TEX_SIZE;
        const src = MC.BLOCKS.makeIconCanvas(blockId);
        canvas.getContext('2d').drawImage(src, 0, 0);
        canvas.style.imageRendering = 'pixelated';
        slot.appendChild(canvas);
        const num = document.createElement('span');
        num.className = 'num';
        num.textContent = (i + 1) % 10;
        slot.appendChild(num);
        this.hotbar.appendChild(slot);
        return { el: slot, blockId };
      });
      this._updateHotbarHighlight();
    }

    _initDebugInfo() {
      const fps = document.createElement('div');
      fps.id = 'debug-fps';
      fps.textContent = 'FPS: 0';
      const pos = document.createElement('div');
      pos.id = 'debug-pos';
      pos.textContent = 'X: 0 Y: 0 Z: 0';
      const target = document.createElement('div');
      target.id = 'debug-target';
      target.textContent = 'Target: --';
      const blocks = document.createElement('div');
      blocks.id = 'debug-blocks';
      blocks.textContent = 'Blocks: 0';
      // 替换（旧 html 中已有的占位元素会被覆盖，这里直接重写）
      this.debugInfo.innerHTML = '';
      this.debugInfo.appendChild(fps);
      this.debugInfo.appendChild(pos);
      this.debugInfo.appendChild(target);
      this.debugInfo.appendChild(blocks);
      this.debugInfo.classList.add('hidden');
    }

    _updateHotbarHighlight() {
      this.slots.forEach((s, i) => {
        s.el.classList.toggle('active', i === this.selected);
      });
    }

    setSelected(index) {
      if (index < 0 || index >= this.slots.length) return;
      this.selected = index;
      this._updateHotbarHighlight();
    }

    cycle(dir) {
      this.selected = (this.selected + dir + this.slots.length) % this.slots.length;
      this._updateHotbarHighlight();
    }

    getSelectedBlockId() {
      return this.slots[this.selected].blockId;
    }

    _toggleHelp(force) {
      this.helpVisible = typeof force === 'boolean' ? force : !this.helpVisible;
      this.helpHint.classList.toggle('hidden', !this.helpVisible);
    }

    toggleDebug() {
      this.debugVisible = !this.debugVisible;
      this.debugInfo.classList.toggle('hidden', !this.debugVisible);
    }

    toggleHelp() { this._toggleHelp(); }

    updateDebug(state) {
      if (!this.debugVisible) return;
      document.getElementById('debug-fps').textContent = `FPS: ${state.fps}`;
      document.getElementById('debug-pos').textContent =
        `X: ${state.pos.x.toFixed(2)} Y: ${state.pos.y.toFixed(2)} Z: ${state.pos.z.toFixed(2)}`;
      document.getElementById('debug-target').textContent = state.target
        ? `Target: (${state.target.x}, ${state.target.y}, ${state.target.z}) [${state.targetName}]`
        : 'Target: (none)';
      document.getElementById('debug-blocks').textContent = `Blocks: ${state.blocks}`;
    }
  }

  MC.UI = UI;
})();
