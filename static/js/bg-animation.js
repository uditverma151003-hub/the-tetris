/* bg-animation.js — Falling Tetromino Background */
(function () {
  const canvas = document.getElementById('bgCanvas');
  const ctx    = canvas.getContext('2d');

  const BLOCK = 22;

  const SHAPES = [
    { cells: [[0,0],[1,0],[2,0],[3,0]], color: '#00FFFF' }, // I
    { cells: [[0,0],[1,0],[0,1],[1,1]], color: '#FFD700' }, // O
    { cells: [[1,0],[0,1],[1,1],[2,1]], color: '#FF00FF' }, // T
    { cells: [[1,0],[2,0],[0,1],[1,1]], color: '#00FF55' }, // S
    { cells: [[0,0],[1,0],[1,1],[2,1]], color: '#FF1A1A' }, // Z
    { cells: [[0,0],[0,1],[1,1],[2,1]], color: '#0066FF' }, // J
    { cells: [[2,0],[0,1],[1,1],[2,1]], color: '#FF8C00' }, // L
  ];

  let pieces = [];
  let W, H;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }

  function randomPiece() {
    const s     = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const rot   = Math.floor(Math.random() * 4);
    let cells   = s.cells.map(c => [...c]);

    for (let r = 0; r < rot; r++) cells = rotate(cells);

    const minX  = Math.min(...cells.map(c => c[0]));
    const maxX  = Math.max(...cells.map(c => c[0]));
    const width = maxX - minX + 1;

    const startX = (Math.random() * (W - width * BLOCK)) | 0;
    const startY = -(Math.max(...cells.map(c => c[1])) + 1) * BLOCK - Math.random() * H;

    return {
      cells,
      color: s.color,
      x: startX - minX * BLOCK,
      y: startY,
      speed: 0.4 + Math.random() * 0.9,
      alpha: 0.08 + Math.random() * 0.18,
      angle: 0,
      angleSpeed: (Math.random() - 0.5) * 0.006,
    };
  }

  function rotate(cells) {
    const maxR = Math.max(...cells.map(c => c[1]));
    return cells.map(([x, y]) => [maxR - y, x]);
  }

  function init() {
    resize();
    pieces = Array.from({ length: 28 }, randomPiece);
    requestAnimationFrame(loop);
  }

  function loop() {
    ctx.clearRect(0, 0, W, H);

    pieces.forEach((p, i) => {
      p.y     += p.speed;
      p.angle += p.angleSpeed;

      // Respawn when off-screen bottom
      if (p.y > H + 200) {
        pieces[i] = randomPiece();
        return;
      }

      ctx.save();

      // Find centroid
      const cx = p.x + (Math.max(...p.cells.map(c => c[0])) + 1) * BLOCK / 2;
      const cy = p.y + (Math.max(...p.cells.map(c => c[1])) + 1) * BLOCK / 2;

      ctx.translate(cx, cy);
      ctx.rotate(p.angle);
      ctx.translate(-cx, -cy);

      p.cells.forEach(([dx, dy]) => {
        const bx = p.x + dx * BLOCK;
        const by = p.y + dy * BLOCK;

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle   = p.color;
        ctx.fillRect(bx + 1, by + 1, BLOCK - 2, BLOCK - 2);

        // highlight
        ctx.globalAlpha = p.alpha * 0.6;
        ctx.fillStyle   = 'rgba(255,255,255,0.35)';
        ctx.fillRect(bx + 1, by + 1, BLOCK - 2, 4);

        // border
        ctx.globalAlpha = p.alpha * 1.4;
        ctx.strokeStyle = p.color;
        ctx.lineWidth   = 1;
        ctx.strokeRect(bx + 0.5, by + 0.5, BLOCK - 1, BLOCK - 1);
      });

      ctx.restore();
    });

    ctx.globalAlpha = 1;
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', resize);
  init();
})();
