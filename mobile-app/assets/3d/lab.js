// Leaf Lab — microscope mode (Astra-style flow). All UI lives in-scene.
// Cell view is pure 2D canvas: epidermal cells + stomata + chloroplasts,
// driven by live sensor data OR the sim sliders depending on sample source.
const $ = (id) => document.getElementById(id);
const ui = $('labui'), cv = $('scopeCv'), ctx = cv.getContext('2d');
const stepBtn = $('labStep'), statusEl = $('labStatus'), focusEl = $('labFocus');
const focusWrap = $('focusWrap'), emptyEl = $('scopeEmpty');
const aiCard = $('aicard'), helpEl = $('labhelp'), sampleSel = $('labSample');

const L = { open: false, step: 0, mag: 40, focus: 30, lesson: false, sample: 'live' };
const FOCUS_SWEET = 62;
const PW = 720; // pattern resolution (40× fills the eyepiece)

// ---------- seeded rng so cell layout is stable per sample state ----------
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, k) => a + (b - a) * k;
const mixc = (c1, c2, k) => [0, 1, 2].map(i => Math.round(lerp(c1[i], c2[i], k)));

// ---------- sample → physical state ----------
function derive() {
  const F = window.FLORA, s = F?.state || {}, raw = s.raw || {};
  switch (L.sample) {
    case 'sim': return { soil: s.simSoil ?? 50, temp: s.simTemp ?? 30, health: s.leafHealth ?? 0.8, src: 'ตัวอย่างจำลอง · sim sliders' };
    case 'dry': return { soil: 14, temp: 31, health: 0.35, src: 'preset · ใบขาดน้ำ' };
    case 'hot': return { soil: 45, temp: 43, health: 0.45, src: 'preset · ใบร้อนเกิน' };
    default: return {
      soil: raw.soil ?? Math.round((s.soil ?? 0.5) * 100),
      temp: raw.airT ?? 30, health: s.leafHealth ?? 0.8,
      src: 'ใบจากต้นจริง · เซนเซอร์ live',
    };
  }
}

// ---------- pattern: rebuild when derived state changes ----------
const pat = document.createElement('canvas');
pat.width = pat.height = PW;
const pc = pat.getContext('2d');
let patKey = '';
let stomataPts = [], chlPt = null, wallPt = null;

function buildPattern(d) {
  const rnd = mulberry32(Math.round(d.soil * 31 + d.temp * 17 + d.health * 997 + 7));
  const wilt = clamp((35 - d.soil) / 25, 0, 1);          // dry → shriveled cells
  const burn = clamp((d.temp - 36) / 8, 0, 1);           // hot → necrosis spots
  const healthK = clamp(d.health, 0, 1);

  // background — sap yellow-green, darker when wilted
  const bg = mixc([214, 228, 190], [188, 198, 160], wilt);
  pc.fillStyle = `rgb(${bg[0]},${bg[1]},${bg[2]})`;
  pc.fillRect(0, 0, PW, PW);

  // epidermal cell grid, jittered blobs
  const cols = 7, rows = 6, cw = PW / cols, ch = PW / rows;
  const cellFill = mixc([196, 190, 120], [140, 200, 110], healthK);
  const cellWall = mixc([120, 105, 60], [52, 110, 52], healthK);
  const chlCol = mixc([150, 140, 70], [52, 138, 58], healthK);
  stomataPts = []; chlPt = null; wallPt = null;
  const shrink = 1 - wilt * 0.4;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = (c + 0.5) * cw + (rnd() - 0.5) * cw * 0.3;
      const cy = (r + 0.5) * ch + (rnd() - 0.5) * ch * 0.3;
      const rad = (cw * 0.46) * shrink * (0.85 + rnd() * 0.3);
      pc.beginPath();
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rr = rad * (0.8 + rnd() * 0.3);
        const x = cx + Math.cos(a) * rr * 1.15, y = cy + Math.sin(a) * rr;
        i ? pc.lineTo(x, y) : pc.moveTo(x, y);
      }
      pc.closePath();
      pc.fillStyle = `rgba(${cellFill[0]},${cellFill[1]},${cellFill[2]},.6)`;
      pc.fill();
      pc.strokeStyle = `rgba(${cellWall[0]},${cellWall[1]},${cellWall[2]},.9)`;
      pc.lineWidth = 3.5;
      pc.stroke();
      if (!wallPt) wallPt = { x: cx + rad, y: cy };
      // chloroplasts inside
      const nChl = 4 + Math.floor(rnd() * 4);
      for (let i = 0; i < nChl; i++) {
        const a = rnd() * Math.PI * 2, rr = rad * 0.55 * rnd();
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        pc.beginPath();
        pc.ellipse(x, y, 5 + rnd() * 5, 3.5 + rnd() * 3, rnd() * Math.PI, 0, Math.PI * 2);
        pc.fillStyle = `rgba(${chlCol[0]},${chlCol[1]},${chlCol[2]},.85)`;
        pc.fill();
        if (!chlPt) chlPt = { x, y };
      }
    }
  }

  // stomata — bean-pair guard cells; gap scales with soil moisture
  const openK = clamp(d.soil / 55, 0.06, 1);
  const nSt = 15;
  for (let i = 0; i < nSt; i++) {
    const x = 40 + rnd() * (PW - 80), y = 40 + rnd() * (PW - 80);
    const a = rnd() * Math.PI;
    const gap = 3 + openK * 7, len = 13, wdt = 6;
    stomataPts.push({ x, y });
    pc.save();
    pc.translate(x, y); pc.rotate(a);
    for (const s of [-1, 1]) {
      pc.beginPath();
      pc.ellipse(0, s * (gap / 2 + wdt / 2), len, wdt, 0, 0, Math.PI * 2);
      pc.fillStyle = `rgba(${cellWall[0] * 0.7 | 0},${cellWall[1] * 0.85 | 0},${cellWall[2] * 0.7 | 0},.9)`;
      pc.fill();
      pc.strokeStyle = 'rgba(30,60,30,.9)';
      pc.lineWidth = 1.6;
      pc.stroke();
    }
    pc.restore();
  }

  // heat necrosis — brown blotches
  const nBurn = Math.round(burn * 14);
  for (let i = 0; i < nBurn; i++) {
    const x = rnd() * PW, y = rnd() * PW, r = 18 + rnd() * 34;
    const g = pc.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(140,80,30,.55)');
    g.addColorStop(1, 'rgba(140,80,30,0)');
    pc.fillStyle = g;
    pc.beginPath(); pc.arc(x, y, r, 0, Math.PI * 2); pc.fill();
  }
}

// ---------- eyepiece render ----------
function draw() {
  const d = derive();
  const key = `${L.sample}|${Math.round(d.soil)}|${Math.round(d.temp)}|${d.health.toFixed(2)}`;
  if (key !== patKey) { patKey = key; buildPattern(d); }

  emptyEl.style.display = L.step >= 2 ? 'none' : 'flex';
  if (L.step < 2) { ctx.clearRect(0, 0, cv.width, cv.height); return; }

  const blur = Math.abs(L.focus - FOCUS_SWEET) * 0.22;
  const sw = PW * (40 / L.mag);
  const cx = (PW - sw) / 2, cy = (PW - sw) / 2;
  ctx.clearRect(0, 0, cv.width, cv.height);
  try { ctx.filter = blur > 0.4 ? `blur(${blur.toFixed(1)}px)` : 'none'; } catch (_) {}
  ctx.drawImage(pat, cx, cy, sw, sw, 0, 0, cv.width, cv.height);
  try { ctx.filter = 'none'; } catch (_) {}

  // vignette
  const v = ctx.createRadialGradient(320, 320, 240, 320, 320, 330);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,.45)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, 640, 640);

  if (L.lesson && blur < 2) drawLabels(cx, cy, sw);
}

function toScreen(wx, wy, cx, cy, sw) {
  return [(wx - cx) / sw * 640, (wy - cy) / sw * 640];
}
function drawLabel(pt, text, dx, dy) {
  ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(pt[0], pt[1]); ctx.lineTo(pt[0] + dx, pt[1] + dy); ctx.stroke();
  ctx.font = '700 22px -apple-system, sans-serif';
  const w = ctx.measureText(text).width + 16;
  const bx = pt[0] + dx - (dx < 0 ? w : 0), by = pt[1] + dy - 30;
  ctx.fillStyle = 'rgba(17,59,32,.92)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(bx, by, w, 30, 8); else ctx.rect(bx, by, w, 30);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText(text, bx + 8, by + 21);
}
function drawLabels(cx, cy, sw) {
  const p = (w) => toScreen(w.x, w.y, cx, cy, sw);
  if (stomataPts[0]) { const q = p(stomataPts[0]); if (q[0] > 30 && q[0] < 610 && q[1] > 30 && q[1] < 610) drawLabel(q, 'สตอมาตา', 60, -50); }
  if (chlPt) { const q = p(chlPt); if (q[0] > 30 && q[0] < 610 && q[1] > 30 && q[1] < 610) drawLabel(q, 'คลอโรพลาสต์', -140, 60); }
  if (wallPt) { const q = p(wallPt); if (q[0] > 30 && q[0] < 610 && q[1] > 30 && q[1] < 610) drawLabel(q, 'ผนังเซลล์', 60, 60); }
}

// ---------- AI findings ----------
function analyze() {
  const d = derive();
  const stom = Math.round(clamp((45 - d.soil) * 2.4, 5, 95));
  const rows = [];
  rows.push(d.soil < 35
    ? ['#d98324', `สตอมาตาปิด ~${stom}% — พืชประหยัดน้ำ (ดิน ${Math.round(d.soil)}%)`]
    : ['#2f7d46', `สตอมาตาเปิดปกติ — transpiration ดี (ดิน ${Math.round(d.soil)}%)`]);
  const chl = Math.round(d.health * 100);
  rows.push([d.health > 0.6 ? '#2f7d46' : '#d98324',
    `คลอโรฟิลล์ ~${chl}% — ${d.health > 0.6 ? 'เขียวสมบูรณ์' : 'ซีดลง เริ่มเครียด'}`]);
  rows.push(d.temp > 36
    ? ['#b03a2e', `พบจุดไหม้จากความร้อน (${Math.round(d.temp)}°C)`]
    : ['#2f7d46', `ไม่พบความเครียดจากอุณหภูมิ (${Math.round(d.temp)}°C)`]);
  const bad = d.soil < 35 || d.temp > 36 || d.health < 0.5;
  return { rows, verdict: bad ? '⚠️ พืชเครียด — ควรรดน้ำ/ลดความร้อน' : '✅ ใบสุขภาพดี', src: d.src };
}
function showAi() {
  const { rows, verdict, src } = analyze();
  aiCard.innerHTML = `
    <div class="ah">🔬 AI วิเคราะห์ใบ <span style="margin-left:auto;font-weight:600">${L.mag}×</span></div>
    <div class="ab">
      ${rows.map(([c, t]) => `<div class="f"><span class="dot" style="background:${c}"></span><span>${t}</span></div>`).join('')}
      <div class="f"><span class="dot" style="background:#5f7266"></span><span><b>${verdict}</b></span></div>
      <div class="src">อ้างอิง: ${src}</div>
    </div>`;
  aiCard.style.display = 'block';
}

// ---------- flow state machine ----------
const STEPS = [
  { status: 'ยังไม่มีสไลด์บนแท่นวาง — กด <b>+ เก็บใบ</b> เพื่อเริ่ม', btn: '+ เก็บใบ' },
  { status: 'เก็บตัวอย่างใบแล้ว — กด <b>+ วางสไลด์</b>', btn: '+ วางสไลด์' },
  { status: 'สไลด์พร้อม — ลาก <b>โฟกัส</b> จนภาพชัด', btn: '⏳ รอโฟกัส…' },
  { status: 'โฟกัสชัด ✓ — ปรับกำลังขยาย หรือกด <b>AI วิเคราะห์</b>', btn: '🔬 AI วิเคราะห์' },
  { status: 'วิเคราะห์เสร็จ — ดูผลในการ์ดซ้าย', btn: '↺ เริ่มใหม่' },
];
function setStep(n) {
  L.step = n;
  statusEl.innerHTML = STEPS[n].status;
  stepBtn.textContent = STEPS[n].btn;
  stepBtn.disabled = n === 2;
  draw();
}
stepBtn.addEventListener('click', () => {
  if (L.step === 0) {
    stepBtn.disabled = true;
    statusEl.innerHTML = 'กำลังเก็บใบ…';
    window.FLORA?.flyLeaf(() => setStep(1));
  } else if (L.step === 1) {
    window.FLORA?.setSlide(true);
    focusEl.disabled = false;
    focusWrap.classList.remove('dis');
    setStep(2);
  } else if (L.step === 3) {
    showAi();
    setStep(4);
  } else if (L.step === 4) {
    aiCard.style.display = 'none';
    window.FLORA?.setSlide(false);
    focusEl.disabled = true;
    focusWrap.classList.add('dis');
    focusEl.value = L.focus = 30;
    setStep(0);
  }
});
focusEl.addEventListener('input', (e) => {
  L.focus = +e.target.value;
  if (L.step === 2 && Math.abs(L.focus - FOCUS_SWEET) <= 5) setStep(3);
  else if (L.step === 3 && Math.abs(L.focus - FOCUS_SWEET) > 5) {
    statusEl.innerHTML = 'โฟกัสเพี้ยน — ลากกลับให้ชัดอีกครั้ง';
  }
  draw();
});
document.querySelectorAll('#labMag button').forEach(b => {
  b.addEventListener('click', () => {
    L.mag = +b.dataset.mag;
    document.querySelectorAll('#labMag button').forEach(x => x.classList.toggle('on', x === b));
    draw();
  });
});
sampleSel.addEventListener('change', () => { L.sample = sampleSel.value; patKey = ''; draw(); });
$('labLesson').addEventListener('click', (e) => {
  L.lesson = !L.lesson;
  e.currentTarget.classList.toggle('on', L.lesson);
  draw();
});
$('labHelp').addEventListener('click', () => {
  helpEl.style.display = helpEl.style.display === 'block' ? 'none' : 'block';
});
$('labGear').addEventListener('click', () => {
  const p = $('simpanel');
  p.style.display = p.style.display === 'block' ? 'none' : 'block';
});

// live source keeps tracking sensors while lab is open
setInterval(() => { if (L.open && L.sample === 'live') draw(); }, 800);

// ---------- enter / exit ----------
function enter() {
  L.open = true;
  ui.style.display = 'block';
  window.FLORA?.enterLab();
  setStep(L.step); // refresh status + redraw
}
function exit() {
  L.open = false;
  ui.style.display = 'none';
  helpEl.style.display = 'none';
  window.FLORA?.exitLab();
}
window.__floraLab = { enter, exit, isOpen: () => L.open };
$('labBtn').addEventListener('click', enter);
$('labClose').addEventListener('click', exit);
if (window.__floraPendingLab) { window.__floraPendingLab = false; enter(); }
