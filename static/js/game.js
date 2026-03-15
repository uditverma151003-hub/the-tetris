/* game.js — The Tetris Game Engine */

const COLS = 10;
const ROWS = 20;

const PIECES = {
  I: { shape:[[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], color:'#00FFFF', shadow:'#006666' },
  O: { shape:[[1,1],[1,1]],                              color:'#FFD700', shadow:'#665800' },
  T: { shape:[[0,1,0],[1,1,1],[0,0,0]],                  color:'#FF00FF', shadow:'#660066' },
  S: { shape:[[0,1,1],[1,1,0],[0,0,0]],                  color:'#00FF55', shadow:'#006622' },
  Z: { shape:[[1,1,0],[0,1,1],[0,0,0]],                  color:'#FF1A1A', shadow:'#660000' },
  J: { shape:[[1,0,0],[1,1,1],[0,0,0]],                  color:'#0088FF', shadow:'#003366' },
  L: { shape:[[0,0,1],[1,1,1],[0,0,0]],                  color:'#FF8C00', shadow:'#663800' },
};

const PIECE_TYPES = Object.keys(PIECES);

const DIFFICULTY = {
  easy:   { startMs:900,  decreasePerLevel:55 },
  medium: { startMs:600,  decreasePerLevel:45 },
  hard:   { startMs:320,  decreasePerLevel:28 },
};

const LINE_SCORES = [0, 100, 300, 500, 800];

function cloneShape(s) { return s.map(r => [...r]); }

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const out = Array.from({length:cols}, () => Array(rows).fill(0));
  for (let r=0;r<rows;r++)
    for (let c=0;c<cols;c++)
      out[c][rows-1-r] = shape[r][c];
  return out;
}

class Bag {
  constructor() { this.bag = []; }
  next() {
    if (!this.bag.length) {
      this.bag = [...PIECE_TYPES];
      for (let i=this.bag.length-1;i>0;i--) {
        const j = (Math.random()*(i+1))|0;
        [this.bag[i],this.bag[j]] = [this.bag[j],this.bag[i]];
      }
    }
    return this.bag.pop();
  }
}

class Tetris {
  constructor({ canvasId, nextCanvasId, holdCanvasId, difficulty, playerName,
                mobile, mobGameOverId, mobMiniLbId }) {
    this.mobile      = mobile;
    this.canvas      = document.getElementById(canvasId);
    this.ctx         = this.canvas.getContext('2d');
    this.nextCanvas  = document.getElementById(nextCanvasId);
    this.nextCtx     = this.nextCanvas.getContext('2d');
    this.holdCanvas  = document.getElementById(holdCanvasId);
    this.holdCtx     = this.holdCanvas.getContext('2d');
    this.mobGameOverId = mobGameOverId;
    this.mobMiniLbId   = mobMiniLbId;

    this.difficulty  = difficulty;
    this.playerName  = playerName;
    this.bag         = new Bag();

    this.BLOCK = this._computeBlock();
    this._resizeCanvas();

    this.board     = Array.from({length:ROWS}, () => Array(COLS).fill(null));
    this.score     = 0; this.level = 1; this.lines = 0;
    this.gameOver  = false; this.paused = false;
    this.current   = null; this.next = null; this.hold = null; this.canHold = true;
    this.dropMs    = DIFFICULTY[difficulty].startMs;
    this.lastDrop  = 0; this.rafId = null;
    this._lastLevelSound = 1;
    this.flashRows = []; this.flashUntil = 0;

    this._bound = this._loop.bind(this);
    this._spawnNext();
    this._setupControls();
    if (mobile) this._setupSwipeGestures();
    else        this._setupTouch();
    this.rafId = requestAnimationFrame(this._bound);
  }

  /* ── Canvas sizing ─────────────────────────────────── */
  _computeBlock() {
    if (!this.mobile) return 28;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    // Reserved: topbar 52px + hud 100px + canvas padding ~12px
    const availH = vh - 52 - 100 - 16;
    const availW = vw - 16; // 8px each side
    const bW = Math.floor(availW / COLS);
    const bH = Math.floor(availH / ROWS);
    return Math.max(16, Math.min(bW, bH));
  }

  _resizeCanvas() {
    const B = this.BLOCK;
    const W = B * COLS, H = B * ROWS;
    this.canvas.width  = W;
    this.canvas.height = H;
    this.canvas.style.width  = W + 'px';
    this.canvas.style.height = H + 'px';
  }

  /* ── Board ─────────────────────────────────────────── */
  _collides(shape, px, py) {
    for (let r=0;r<shape.length;r++)
      for (let c=0;c<shape[r].length;c++) {
        if (!shape[r][c]) continue;
        const nx=px+c, ny=py+r;
        if (nx<0||nx>=COLS||ny>=ROWS) return true;
        if (ny>=0 && this.board[ny][nx]) return true;
      }
    return false;
  }

  /* ── Spawn ─────────────────────────────────────────── */
  _makePiece(type) {
    const def = PIECES[type];
    return {
      type, shape:cloneShape(def.shape), color:def.color,
      x:((COLS-def.shape[0].length)>>1), y:-1,
    };
  }

  _spawnNext() {
    if (!this.next) this.next = this._makePiece(this.bag.next());
    this.current = this.next;
    this.current.x = (COLS-this.current.shape[0].length)>>1;
    this.current.y = -1;
    this.next    = this._makePiece(this.bag.next());
    this.canHold = true;
    this._drawNext();
    if (this._collides(this.current.shape, this.current.x, this.current.y+1)) {
      this._endGame();
    }
  }

  /* ── Ghost ─────────────────────────────────────────── */
  _ghostY() {
    let gy = this.current.y;
    while (!this._collides(this.current.shape, this.current.x, gy+1)) gy++;
    return gy;
  }

  /* ── Movement ──────────────────────────────────────── */
  moveLeft()  { if (!this._collides(this.current.shape,this.current.x-1,this.current.y)){this.current.x--;sounds.move();} }
  moveRight() { if (!this._collides(this.current.shape,this.current.x+1,this.current.y)){this.current.x++;sounds.move();} }

  softDrop() {
    if (!this._collides(this.current.shape,this.current.x,this.current.y+1)) {
      this.current.y++; this.score++; this._updateUI(); this.lastDrop=performance.now();
    } else { this._lock(); }
  }

  hardDrop() {
    let d=0;
    while (!this._collides(this.current.shape,this.current.x,this.current.y+1)){this.current.y++;d++;}
    this.score+=d*2; sounds.drop(); this._updateUI(); this._lock();
  }

  rotate() {
    const rot=rotateCW(this.current.shape);
    for (const dx of [0,1,-1,2,-2]) {
      if (!this._collides(rot,this.current.x+dx,this.current.y)){
        this.current.shape=rot; this.current.x+=dx; sounds.rotate(); return;
      }
    }
  }

  holdPiece() {
    if (!this.canHold) return;
    sounds.move();
    const type=this.current.type;
    if (this.hold) {
      this.current=this._makePiece(this.hold.type);
      this.current.x=(COLS-this.current.shape[0].length)>>1;
      this.current.y=-1; this.hold={type};
    } else { this.hold={type}; this._spawnNext(); }
    this.canHold=false; this._drawHold();
  }

  togglePause() {
    if (this.gameOver) return;
    this.paused=!this.paused;
    const ids = this.mobile
      ? ['mobPauseOverlay']
      : ['pauseOverlay'];
    ids.forEach(id=>{
      const el=document.getElementById(id);
      if(el) el.style.display=this.paused?'flex':'none';
    });
    if (!this.paused) { this.lastDrop=performance.now(); this.rafId=requestAnimationFrame(this._bound); }
    // sync pause btn
    const btn=document.getElementById('pauseBtn');
    if(btn) btn.textContent=this.paused?'RESUME':'PAUSE';
  }

  /* ── Lock & clear ──────────────────────────────────── */
  _lock() {
    const {shape,x,y,color}=this.current;
    for (let r=0;r<shape.length;r++)
      for (let c=0;c<shape[r].length;c++) {
        if (!shape[r][c]) continue;
        const ny=y+r, nx=x+c;
        if (ny<0){this._endGame();return;}
        this.board[ny][nx]=color;
      }
    sounds.lock(); this._clearLines(); this._spawnNext();
  }

  _clearLines() {
    const cleared=[];
    for (let r=ROWS-1;r>=0;r--){
      if (this.board[r].every(c=>c!==null)) cleared.push(r);
    }
    if (!cleared.length) return;
    this.flashRows=cleared; this.flashUntil=performance.now()+320;
    setTimeout(()=>{
      cleared.sort((a,b)=>b-a).forEach(r=>{
        this.board.splice(r,1);
        this.board.unshift(Array(COLS).fill(null));
      });
      const n=cleared.length;
      const earned=(LINE_SCORES[n]||1200)*this.level;
      this.score+=earned; this.lines+=n;
      const nl=Math.floor(this.lines/10)+1;
      if (nl>this.level){
        this.level=nl;
        const diff=DIFFICULTY[this.difficulty];
        this.dropMs=Math.max(60,diff.startMs-(this.level-1)*diff.decreasePerLevel);
        if (this.level>this._lastLevelSound){this._lastLevelSound=this.level;sounds.levelUp();}
      }
      if (n===4) sounds.tetris(); else sounds.lineClear();
      this.flashRows=[]; this._updateUI();
    },300);
  }

  /* ── Drawing ───────────────────────────────────────── */
  _loop(ts) {
    if (this.gameOver) return;
    if (this.paused){this.rafId=requestAnimationFrame(this._bound);return;}
    if (!this.lastDrop) this.lastDrop=ts;
    if (ts-this.lastDrop>=this.dropMs && !this.flashRows.length){
      if (!this._collides(this.current.shape,this.current.x,this.current.y+1))
        this.current.y++;
      else this._lock();
      this.lastDrop=ts;
    }
    this._draw(ts);
    this.rafId=requestAnimationFrame(this._bound);
  }

  _draw(ts) {
    const ctx=this.ctx, B=this.BLOCK;
    const W=COLS*B, H=ROWS*B;
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle='#060202'; ctx.fillRect(0,0,W,H);
    ctx.strokeStyle='rgba(255,26,26,0.07)'; ctx.lineWidth=0.5;
    for(let c=0;c<=COLS;c++){ctx.beginPath();ctx.moveTo(c*B,0);ctx.lineTo(c*B,H);ctx.stroke();}
    for(let r=0;r<=ROWS;r++){ctx.beginPath();ctx.moveTo(0,r*B);ctx.lineTo(W,r*B);ctx.stroke();}
    for(let r=0;r<ROWS;r++){
      const flash=this.flashRows.includes(r);
      const bright=flash?(Math.sin(ts*.03)>0?2.5:1.5):1;
      for(let c=0;c<COLS;c++){
        if(this.board[r][c]) this._drawBlock(ctx,c,r,this.board[r][c],1,bright);
      }
    }
    if(this.current&&!this.flashRows.length){
      this._drawPiece(ctx,this.current,this.current.x,this._ghostY(),true);
      this._drawPiece(ctx,this.current,this.current.x,this.current.y,false);
    }
  }

  _drawBlock(ctx,col,row,color,alpha=1,brightness=1){
    const B=this.BLOCK;
    const x=col*B+1, y=row*B+1, s=B-2;
    ctx.save();
    ctx.globalAlpha=alpha;
    if(brightness!==1) ctx.filter=`brightness(${brightness})`;
    ctx.fillStyle=color; ctx.fillRect(x,y,s,s);
    ctx.fillStyle='rgba(255,255,255,0.28)';
    ctx.fillRect(x,y,s,4); ctx.fillRect(x,y,4,s);
    ctx.fillStyle='rgba(0,0,0,0.40)';
    ctx.fillRect(x+s-4,y,4,s); ctx.fillRect(x,y+s-4,s,4);
    ctx.restore();
  }

  _drawPiece(ctx,piece,px,py,ghost){
    piece.shape.forEach((row,r)=>{
      row.forEach((cell,c)=>{
        if(!cell) return;
        const nx=px+c, ny=py+r;
        if(ny<0) return;
        if(ghost){
          ctx.save();
          ctx.globalAlpha=0.22; ctx.fillStyle=piece.color;
          ctx.fillRect(nx*this.BLOCK+1,ny*this.BLOCK+1,this.BLOCK-2,this.BLOCK-2);
          ctx.globalAlpha=0.30; ctx.strokeStyle=piece.color; ctx.lineWidth=1.5;
          ctx.strokeRect(nx*this.BLOCK+1.5,ny*this.BLOCK+1.5,this.BLOCK-3,this.BLOCK-3);
          ctx.restore();
        } else {
          this._drawBlock(ctx,nx,ny,piece.color);
        }
      });
    });
  }

  /* ── Mini canvas ───────────────────────────────────── */
  _drawMini(ctx,canvasEl,piece){
    const W=canvasEl.width, H=canvasEl.height;
    ctx.clearRect(0,0,W,H);
    if(!piece) return;
    const SZ=Math.floor(Math.min(W,H)/4);
    const cols=Math.max(...piece.shape.map(r=>r.lastIndexOf(1)+1));
    const rows=piece.shape.filter(r=>r.some(c=>c)).length;
    const ox=((W/SZ-cols)/2*SZ)|0;
    const oy=((H/SZ-rows)/2*SZ)|0;
    let dr=0;
    piece.shape.forEach((row,r)=>{
      if(row.every(c=>!c)) return;
      row.forEach((cell,c)=>{
        if(!cell) return;
        const x=ox+c*SZ+1, y=oy+dr*SZ+1;
        ctx.fillStyle=piece.color; ctx.fillRect(x,y,SZ-2,SZ-2);
        ctx.fillStyle='rgba(255,255,255,0.25)'; ctx.fillRect(x,y,SZ-2,3);
        ctx.fillStyle='rgba(0,0,0,0.35)'; ctx.fillRect(x,y+SZ-4,SZ-2,3);
      });
      dr++;
    });
  }

  _drawNext(){
    const p=this.next?{shape:this.next.shape,color:this.next.color}:null;
    this._drawMini(this.nextCtx,this.nextCanvas,p);
  }

  _drawHold(){
    if(!this.hold){this.holdCtx.clearRect(0,0,this.holdCanvas.width,this.holdCanvas.height);return;}
    const def=PIECES[this.hold.type];
    this._drawMini(this.holdCtx,this.holdCanvas,{shape:def.shape,color:this.canHold?def.color:'#444'});
  }

  /* ── UI ────────────────────────────────────────────── */
  _updateUI(){
    const s=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
    const scoreStr = this.score.toLocaleString();
    s('score',scoreStr); s('level',this.level); s('lines',this.lines);
    // Mobile mirrors
    s('mScore',scoreStr); s('mLevel',this.level); s('mLines',this.lines);
  }

  /* ── End game ──────────────────────────────────────── */
  async _endGame(){
    this.gameOver=true;
    cancelAnimationFrame(this.rafId);
    sounds.gameOver(); sounds.stopMusic();
    try {
      await fetch('/api/leaderboard',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({name:this.playerName,score:this.score,level:this.level,lines:this.lines,difficulty:this.difficulty}),
      });
    } catch{}
    const s=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v;};
    const scoreStr=this.score.toLocaleString();
    // Desktop overlay
    s('goScore',scoreStr); s('goLevel',this.level); s('goLines',this.lines);
    // Mobile overlay
    s('mGoScore',scoreStr); s('mGoLevel',this.level); s('mGoLines',this.lines);

    const goId = this.mobile ? 'mobGameOverOverlay' : 'gameOverOverlay';
    const lbId = this.mobile ? 'mobMiniLb' : 'miniLb';
    const overlay=document.getElementById(goId);
    if(overlay) overlay.style.display='flex';
    loadLeaderboardMini(lbId);
  }

  /* ── Keyboard controls ─────────────────────────────── */
  _setupControls(){
    let dasTimeout=null, dasInterval=null;
    const DAS_DELAY=160, DAS_RATE=50;
    const startDAS=(fn)=>{fn();clearTimeout(dasTimeout);clearInterval(dasInterval);dasTimeout=setTimeout(()=>{dasInterval=setInterval(fn,DAS_RATE);},DAS_DELAY);};
    const stopDAS =()=>{clearTimeout(dasTimeout);clearInterval(dasInterval);};
    document.addEventListener('keydown',e=>{
      if(this.gameOver) return;
      switch(e.code){
        case 'ArrowLeft':  e.preventDefault();startDAS(()=>this.moveLeft()); break;
        case 'ArrowRight': e.preventDefault();startDAS(()=>this.moveRight());break;
        case 'ArrowDown':  e.preventDefault();this.softDrop();break;
        case 'ArrowUp':
        case 'KeyX':       e.preventDefault();this.rotate();break;
        case 'Space':      e.preventDefault();this.hardDrop();break;
        case 'KeyC':
        case 'ShiftLeft':
        case 'ShiftRight': e.preventDefault();this.holdPiece();break;
        case 'KeyP':
        case 'Escape':     e.preventDefault();this.togglePause();break;
      }
    });
    document.addEventListener('keyup',e=>{
      if(e.code==='ArrowLeft'||e.code==='ArrowRight') stopDAS();
    });
  }

  /* ── Legacy button touch (desktop fallback) ─────────── */
  _setupTouch(){ /* no-op — desktop uses keyboard */ }

  /* ══════════════════════════════════════════════
     SWIPE GESTURE ENGINE (mobile only)
     ══════════════════════════════════════════════
     - Tap (< 180ms, < 12px movement) → rotate
     - Swipe Left  → move left
     - Swipe Right → move right
     - Swipe Down slow  → soft drop
     - Swipe Down fast / large → hard drop
     - Hold C/Shift equiv: double-tap with 2 fingers (not needed, use HUD H label tap)
  */
  _setupSwipeGestures(){
    const canvas=this.canvas;
    let touchStart=null;

    // Hold button via data-action on DOM (mob-hud area taps handled separately)
    // We also listen on document for H key simulation from HUD
    document.addEventListener('holdAction', ()=>this.holdPiece());

    canvas.addEventListener('touchstart', e=>{
      e.preventDefault();
      if(this.gameOver||this.paused) return;
      const t=e.touches[0];
      touchStart={ x:t.clientX, y:t.clientY, time:Date.now() };
    },{passive:false});

    canvas.addEventListener('touchend', e=>{
      e.preventDefault();
      if(!touchStart||this.gameOver||this.paused) return;
      const t=e.changedTouches[0];
      const dx=t.clientX-touchStart.x;
      const dy=t.clientY-touchStart.y;
      const dt=Date.now()-touchStart.time;
      const dist=Math.sqrt(dx*dx+dy*dy);
      touchStart=null;

      // Tap: tiny movement, quick
      if(dist<14 && dt<200){
        this.rotate(); return;
      }

      const absDx=Math.abs(dx), absDy=Math.abs(dy);

      // Horizontal swipe: dominant horizontal movement
      if(absDx>absDy && absDx>18){
        // Repeat moves proportionally to swipe length
        const steps=Math.max(1, Math.round(absDx/(this.BLOCK*1.5)));
        for(let i=0;i<steps;i++){
          if(dx<0) this.moveLeft(); else this.moveRight();
        }
        return;
      }

      // Vertical down swipe
      if(dy>20 && absDy>absDx){
        const speed=absDy/dt; // px/ms
        if(speed>1.2 || absDy>this.BLOCK*5){
          this.hardDrop();
        } else {
          const steps=Math.max(1,Math.round(absDy/(this.BLOCK*1.2)));
          for(let i=0;i<steps;i++) this.softDrop();
        }
      }
    },{passive:false});

    // Cancel on touchcancel
    canvas.addEventListener('touchcancel',()=>{touchStart=null;},{passive:true});

    // Hold & Drop buttons in mobile HUD
    const holdBox=document.getElementById('mobHoldCanvas');
    if(holdBox){
      holdBox.parentElement.addEventListener('click', ()=>this.holdPiece());
      holdBox.parentElement.addEventListener('touchstart',e=>{
        e.preventDefault(); this.holdPiece();
      },{passive:false});
    }
  }
}

/* ── Page globals ───────────────────────────────────── */
let game=null;
let soundOn=true;

function initGame({mobile}={}) {
  const meta=document.getElementById('gameMeta');
  const name=meta.dataset.name||'PLAYER 1';
  const diff=meta.dataset.difficulty||'medium';

  const ids = mobile
    ? { canvasId:'mobGameCanvas', nextCanvasId:'mobNextCanvas', holdCanvasId:'mobHoldCanvas' }
    : { canvasId:'gameCanvas',    nextCanvasId:'nextCanvas',    holdCanvasId:'holdCanvas'    };

  game=new Tetris({
    ...ids,
    difficulty:diff, playerName:name, mobile:!!mobile,
    mobGameOverId:'mobGameOverOverlay', mobMiniLbId:'mobMiniLb',
  });
  sounds.startMusic();
}

function toggleSound(){
  soundOn=!soundOn;
  sounds.setEnabled(soundOn);
  if(soundOn) sounds.startMusic();
  ['soundBtn','mSoundBtn'].forEach(id=>{
    const btn=document.getElementById(id);
    if(btn){
      btn.textContent=soundOn?'🔊':'🔇';
      btn.classList.toggle('active',!soundOn);
    }
  });
}

function pauseGame(){
  if(game) game.togglePause();
}

async function loadLeaderboardMini(targetId){
  try{
    const res=await fetch('/api/leaderboard');
    const data=await res.json();
    const el=document.getElementById(targetId||'miniLb');
    if(!el) return;
    el.innerHTML=data.slice(0,5).map((e,i)=>`
      <div class="lb-row ${i===0?'gold':i===1?'silver':i===2?'bronze':''}">
        <span class="lb-rank">${['🥇','🥈','🥉'][i]||'#'+(i+1)}</span>
        <span class="lb-name">${String(e.name).replace(/&/g,'&amp;').replace(/</g,'&lt;')}</span>
        <span class="lb-score">${Number(e.score).toLocaleString()}</span>
      </div>`).join('')||'<div class="lb-empty">NO SCORES YET</div>';
  }catch{}
}
