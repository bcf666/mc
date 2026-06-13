(function () {
  // MiniCraft — 入口
  function start() {
    if (typeof THREE === 'undefined') {
      const root = document.getElementById('game-root');
      const err = document.createElement('div');
      err.id = 'webgl-error';
      err.style.fontFamily = 'Courier New, monospace';
      err.style.color = '#fff';
      err.style.textAlign = 'center';
      err.textContent = '无法加载 Three.js，请检查网络后刷新页面重试。';
      root.appendChild(err);
      return;
    }

    // 简易 WebGL 检测
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
      if (!gl) {
        document.body.innerHTML =
          '<div style="padding:40px;font-family:Courier New,monospace;color:#fff;background:#111;height:100vh;display:flex;align-items:center;justify-content:center;text-align:center;">您的浏览器不支持 WebGL，无法运行本游戏。</div>';
        return;
      }
    } catch (e) { /* ignore */ }

    window.__GAME__ = new MC.Game();
    // 此时用户会看到开始遮罩，点击按钮后游戏才会启动
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
