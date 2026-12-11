'use strict';
/* ============ CẤU HÌNH (dễ chỉnh sửa) ============ */
const START_BAL = 60000, WIN_RATE = 0.97, KEY = 'cuocvui_v1', BAO_PAYOUT = 16;  // BAO_PAYOUT: cược bão ăn 1:16
const DEALER_IMG = 'assets/dealer.png';                       // ảnh nhân vật lắc bát
const SPEC_IMGS = Array.from({length:10 }, (_, i) => `assets/char${i + 1}.png`); // 10 người xem
const CHIPS = [10000, 20000, 50000, 100000, 200000, 500000];
const SHAKE_SEC = 4;   // số giây lắc bát (bát + xúc xắc lắc cùng lúc)
const NAMES = ['','','','','','','','','',''];
const LINES = {
  idle: ['Hôm nay vui quá!','All in tài cho tao!','Xỉu rồi bọn ngu!','All xỉu mua nhà','Bẻ xỉu rồi bọn ngu!','Nghe tao all xỉu','tài nha ae',' xỉu thì chết đi','all tài là húp','bọn ngu đặt tài ăn lồn','đặt xỉu là húp nhé','tài 13','xỉu 9 nhé ae', 'tài 12 là húp','bọn ngu dồn tài bị bẻ bay giờ','dồn xỉu cho chết à bọn ngu'],
  tense: ['Mở đi mở đi!','Ra xỉu đi mà ','Tàiiii','Tài húp nhé','tài ơi cứu tao','xỉu ơi cứuu','bọn l ngu'],
  tai: ['Địt mẹ lại tài! 🎉','Tài cứu mạng tao rồi','Húpppp'],
  xiu: ['Húp xỉu! 🎉','All xỉu về bờ','Tao nói xỉu mà ','húp xỉu nhé'],
lose: [
  'Trời ơi!',
  'Bán nhà...',
  'lại bẻ địt mẹ nhà cái',
  'bẻ cầu cái lồn má mày',
  'game lồn',
  'bỏ đi ae đừng chơi nữa'
]
};
const POS = [
  [12, 18], [25, 18], [78, 18], [88, 18],
  [8, 50], [92, 50],
  [12, 85], [88, 85],
  [29, 94], [74, 94]
];
const PIPS = {1:[4],2:[0,8],3:[0,4,8],4:[0,2,6,8],5:[0,2,4,6,8],6:[0,2,3,5,6,8]};

/* ============ TIỆN ÍCH ============ */
const $ = id => document.getElementById(id);
const fmt = n => Math.round(n).toLocaleString('vi-VN');
const rnd = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;
const pick = a => a[rnd(0, a.length - 1)];
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* Ảnh dự phòng (SVG) khi ảnh không tải được */
function fallback(seed) {
  const H = ['#2b2b3a','#7b2cff','#ff4fa3','#ffd34f','#3be3ff','#e8e8f0','#ff6a3d','#3dff9a','#5a3df0','#c0392b'];
  const C = ['#7b2cff','#c0143c','#0b7285','#d99100','#2b8a3e','#a61e4d','#364fc7','#e8590c','#5f3dc4','#1864ab'];
  const s = ['#ffe0c8','#f6cfae','#fbd8c4'][seed % 3], h = H[seed % 10], c = C[(seed * 3 + 1) % 10];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 140'><path d='M8 140Q12 92 50 90Q88 92 92 140Z' fill='${c}'/><rect x='42' y='76' width='16' height='18' fill='${s}'/><ellipse cx='50' cy='52' rx='28' ry='32' fill='${s}'/><path d='M20 52Q16 10 50 10Q84 10 80 52Q70 28 50 28Q30 28 20 52Z' fill='${h}'/><ellipse cx='38' cy='54' rx='4' ry='6.5' fill='#222'/><ellipse cx='62' cy='54' rx='4' ry='6.5' fill='#222'/><circle cx='39.5' cy='51.5' r='1.6' fill='#fff'/><circle cx='63.5' cy='51.5' r='1.6' fill='#fff'/><path d='M42 70Q50 77 58 70' stroke='#b03' fill='none' stroke-width='2.2'/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
function setImg(img, src, seed) { img.onerror = () => { img.onerror = null; img.src = fallback(seed); }; img.src = src; }

/* ============ TRẠNG THÁI ============ */
function load() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d && typeof d.bal === 'number') return d; } catch (e) {}
  return { bal: START_BAL, hist: [], stats: { tai: 0, xiu: 0 } };
}
let S = load();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
let phase = 'betting';            // betting | shaking | waiting | result
let side = null, bet = 10000, baoBet = 0, baoMode = false, musicOn = false, sfxOn = false;let chipStacked = false;          // true = các lần bấm chip tiếp theo sẽ CỘNG DỒN vào mức cược
let bot = { tai: {n: 0, sum: 0}, xiu: {n: 0, sum: 0} };
let diceVals = [1, 1, 1], tickId = 0;
const specs = [];

/* ============ ÂM THANH ============ */
const SND_DIR = 'assets/sounds/';
const SFX_FILES = {
  click: 'click.mp3', chip: 'chip.mp3', shake: 'shake.mp3',
  dice: 'dice.mp3', open: 'open.mp3', win: 'win.mp3', lose: 'lose.mp3'
};

// Nhạc nền
const bgm = new Audio(SND_DIR + 'bgm.mp3');
bgm.loop = true;
bgm.volume = 0.3;          // 0 đến 1, chỉnh nhỏ/to tại đây

// Hiệu ứng
const sfxPool = {};
Object.entries(SFX_FILES).forEach(([k, f]) => {
  const a = new Audio(SND_DIR + f);
  a.preload = 'auto';
  a.volume = 0.8;           // âm lượng hiệu ứng
  a.addEventListener('error', () => { a._bad = true; });
  sfxPool[k] = a;
});

// Tiếng bíp cũ (dùng dự phòng khi thiếu file)
let AC = null;
function beep(f, d = .08, type = 'square', v = .06, delay = 0) {
   if (!sfxOn) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain(), t = AC.currentTime + delay;
    o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
  } catch (e) {}
}
const sndShake = () => beep(120 + rnd(0, 200), .06, 'sawtooth', .05);

// Phát hiệu ứng: có file thì phát file, không thì dùng bíp dự phòng
function playSfx(name, fallback) {
    if (!sfxOn) return;

    const a = sfxPool[name];

    if (!a || a._bad) {
        if (fallback) fallback();
        return;
    }

    const c = a.cloneNode();
    c.volume = a.volume;

    c.play().catch(() => {
        if (fallback) fallback();
    });
}

// Âm thanh lắc bát (lặp trong lúc lắc)
function startShakeSound() {
   if (!sfxOn) return null;
  const a = sfxPool.shake;
  if (a._bad) return setInterval(sndShake, 150);
  a.loop = true; a.currentTime = 0;
  a.play().catch(() => {});
  return a;
}
function stopShakeSound(h) {
  if (!h) return;
  if (h instanceof HTMLAudioElement) { h.pause(); h.currentTime = 0; }
  else clearInterval(h);
}

const sndDice = () => playSfx('dice', () => [0, .09, .18].forEach(d => beep(300 + rnd(0, 300), .05, 'triangle', .08, d)));
const sndWin  = () => playSfx('win',  () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .25, 'sine', .1, i * .12)));
const sndLose = () => playSfx('lose', () => [330, 262, 196].forEach((f, i) => beep(f, .3, 'sawtooth', .06, i * .15)));
const SPEC_SPACING = 10

/* ============ KHỞI TẠO GIAO DIỆN ============ */
function buildStage() {
  setImg($('dealer').querySelector('img'), DEALER_IMG, 99);
  const names = NAMES.slice().sort(() => Math.random() - .5).slice(0, POS.length);  POS.forEach((p, i) => {
    const el = document.createElement('div');
    el.className = 'spec';
    el.style.left = p[0] + '%';
    el.style.top = p[1] + '%';
    el.innerHTML = '<div class="bub"></div><img alt=""><div class="nm"></div>';
    el.querySelector('.nm').textContent = names[i];
    setImg(el.querySelector('img'), SPEC_IMGS[i], i);
    el.style.animationDelay = (i * .2) + 's';
    $('spectators').appendChild(el);
    specs.push({ el, name: names[i], pick: 'tai', t: 0 });
  });
}
function say(s, text, ms = 2500) {
  const b = s.el.querySelector('.bub'); b.textContent = text; b.classList.add('on');
  clearTimeout(s.t); s.t = setTimeout(() => b.classList.remove('on'), ms);
}
function react(cls, ms) {
  specs.forEach(s => { s.el.classList.remove('clap','cheer','shock','tense'); void s.el.offsetWidth; if (cls) s.el.classList.add(cls); });
  if (cls) setTimeout(() => specs.forEach(s => s.el.classList.remove(cls)), ms);
}
function chatter() {
  if (phase === 'shaking' || phase === 'waiting') { const s = pick(specs); say(s, pick(LINES.tense)); }
  else if (phase === 'betting') { const s = pick(specs); say(s, pick(LINES.idle)); }
}
function toast(msg, cls = '', ms = 2500) {
  const t = $('toast'); t.textContent = msg; t.className = 'on ' + cls;
  clearTimeout(t._t); t._t = setTimeout(() => t.className = '', ms);
}
function setDie(el, v) { el.innerHTML = Array.from({length: 9}, (_, i) => `<i class="${PIPS[v].includes(i) ? 'on' : ''}"></i>`).join(''); }
function render() {
  $('bal').textContent = fmt(S.bal);
  const mt = side === 'tai' ? bet : 0, mx = side === 'xiu' ? bet : 0;
  $('mineTai').textContent = fmt(mt); $('mineXiu').textContent = fmt(mx);
  $('cntTai').textContent = bot.tai.n + (mt ? 1 : 0); $('cntXiu').textContent = bot.xiu.n + (mx ? 1 : 0);
  $('sumTai').textContent = fmt(bot.tai.sum + mt); $('sumXiu').textContent = fmt(bot.xiu.sum + mx);
  $('tai').classList.toggle('sel', side === 'tai'); $('xiu').classList.toggle('sel', side === 'xiu');
  const open = phase === 'betting';
  ['tai','xiu'].forEach(k => $(k).classList.toggle('locked', !open));
  $('btnMinus').disabled = !open; $('btnPlus').disabled = !open;
  $('btnReset').disabled = (phase === 'shaking' || phase === 'waiting');
   $('betInput').disabled = !open; $('btnStart').disabled = !open;
  $('btnCancel').disabled = !open || !side;   // chỉ bấm được khi đang đặt cược và đã chọn TÀI/XỈU
  document.querySelectorAll('.chip').forEach(c => { c.disabled = !open; c.classList.toggle('on', !baoMode && +c.dataset.v === bet); });
  $('betInput').value = bet;
  $('mineBao').textContent = fmt(baoBet);
  $('baoZone').classList.toggle('sel', baoMode);
  $('baoZone').classList.toggle('locked', !open);
  $('baoClear').disabled = !open;
  const t = S.stats.tai + S.stats.xiu || 1;
  $('stTai').textContent = S.stats.tai; $('stXiu').textContent = S.stats.xiu;
  $('pcTai').textContent = Math.round(S.stats.tai * 100 / t); $('pcXiu').textContent = Math.round(S.stats.xiu * 100 / t);
  $('history').innerHTML = S.hist.slice(0, 10).map(h =>
    `<span class="h ${h.r}">${h.d.join('-')} = <b>${h.t}</b> ${h.r === 'tai' ? 'TÀI' : h.r === 'xiu' ? 'XỈU' : '🌪️ BÃO'}</span>`).join('') || '<span style="opacity:.6">Chưa có lượt nào</span>';
}


function renderDiceChart() {
  // Lấy 10 lượt gần nhất, sắp xếp từ cũ đến mới
  const data = S.hist.slice(0, 10).reverse();

  if (!data.length) {
    return `
      <div style="text-align:center;padding:30px;color:#aaa;
        background:#10051f;border:2px solid #a83dff;border-radius:16px;">
        Chưa có lịch sử xúc xắc
      </div>
    `;
  }

  const W = 900, H = 430;
  const left = 85, right = 870;
  const top = 100, bottom = 340;

  // Trục X: vị trí các lượt, luôn tiến từ trái sang phải
  const x = i => data.length === 1
    ? (left + right) / 2
    : left + i * (right - left) / (data.length - 1);

  // Trục Y: giá trị mặt xúc xắc từ 1 đến 6
  const y = v => bottom - ((v - 1) / 5) * (bottom - top);

  const colors = ['#ff36a6', '#22d8ff', '#ffe033'];
  const names = ['Xúc xắc 1', 'Xúc xắc 2', 'Xúc xắc 3'];

  // Tạo dữ liệu 3 đường
  const diceLines = [0, 1, 2].map(die =>
    data.map((h, i) => ({
      index: i,
      value: Number(h.d?.[die]),
      total: Number(h.t)
    })).filter(p =>
      Number.isFinite(p.value) &&
      p.value >= 1 && p.value <= 6
    )
  );

  let svg = `
    <svg viewBox="0 0 ${W} ${H}"
      style="width:100%;min-width:620px;display:block"
      xmlns="http://www.w3.org/2000/svg">

      <text x="450" y="38" text-anchor="middle"
        fill="#ffd34f" font-size="27" font-weight="bold">
        LỊCH SỬ XÚC XẮC
      </text>

      <!-- CHÚ THÍCH -->
      ${names.map((name, i) => `
        <circle cx="${260 + i * 190}" cy="72"
          r="8" fill="${colors[i]}"/>
        <text x="${278 + i * 190}" y="78"
          fill="white" font-size="16">${name}</text>
      `).join('')}

      <!-- LƯỚI NGANG: MẶT XÚC XẮC 1-6 -->
      ${Array.from({length: 6}, (_, i) => {
        const v = i + 1;
        return `
          <line x1="${left}" y1="${y(v)}"
            x2="${right}" y2="${y(v)}"
            stroke="#713caa" stroke-dasharray="5 5"/>

          <text x="${left - 20}" y="${y(v) + 6}"
            fill="#ffe033" font-size="17"
            text-anchor="end">${v}</text>
        `;
      }).join('')}

      <!-- LƯỚI DỌC THEO LƯỢT -->
      ${data.map((h, i) => `
        <line x1="${x(i)}" y1="${top}"
          x2="${x(i)}" y2="${bottom}"
          stroke="#713caa" stroke-dasharray="5 5"/>
      `).join('')}

      <!-- BA ĐƯỜNG GẤP KHÚC -->
      ${diceLines.map((points, die) => {
        const coords = points.map(p =>
          `${x(p.index)},${y(p.value)}`
        ).join(' ');

        return `
          <polyline points="${coords}"
            fill="none"
            stroke="${colors[die]}"
            stroke-width="4"
            stroke-linecap="round"
            stroke-linejoin="round"/>

          ${points.map(p => `
            <circle cx="${x(p.index)}"
              cy="${y(p.value)}"
              r="7"
              fill="${colors[die]}"
              stroke="white"
              stroke-width="1.5"/>
          `).join('')}
        `;
      }).join('')}

      <!-- TỔNG ĐIỂM HIỂN THỊ DƯỚI TRỤC X -->
      ${data.map((h, i) => `
        <text x="${x(i)}" y="${bottom + 30}"
          fill="#ffe033"
          font-size="16"
          font-weight="bold"
          text-anchor="middle">
          ${h.t}
        </text>
      `).join('')}

      <!-- TRỤC TỌA ĐỘ -->
      <line x1="${left}" y1="${top}"
        x2="${left}" y2="${bottom}"
        stroke="#d8aaff" stroke-width="2"/>

      <line x1="${left}" y1="${bottom}"
        x2="${right}" y2="${bottom}"
        stroke="#d8aaff" stroke-width="2"/>

      <!-- TÊN TRỤC -->
      <text x="25" y="220"
        fill="white" font-size="17"
        text-anchor="middle"
        transform="rotate(-90 25 220)">
        Mặt xúc xắc (1-6)
      </text>

      <text x="475" y="405"
        fill="white" font-size="18"
        text-anchor="middle">
        Tổng 3 mặt xúc xắc
      </text>

    </svg>
  `;

  return `
    <div style="
      width:100%;
      overflow-x:auto;
      box-sizing:border-box;
      padding:12px;
      border:2px solid #a83dff;
      border-radius:16px;
      background:#10051f;
      box-shadow:0 0 15px #812bff;
    ">
      ${svg}
    </div>
  `;
}



const stake = () => side ? bet : 0;      // tiền cược chính (0 nếu chưa chọn Tài/Xỉu)
function clampBet() {
  bet = Math.floor(+bet) || 1;
  if (bet < 1) bet = 1;
  if (bet > S.bal) bet = Math.max(1, S.bal);
  clampBao();
}
function clampBao() {
  baoBet = Math.max(0, Math.floor(+baoBet) || 0);
  if (baoBet > S.bal - stake()) baoBet = Math.max(0, S.bal - stake());   // cược chính + bão không vượt số điểm đang có
}

/* ============ VÒNG CHƠI ============ */
function newRound() {
  bowlOpened = false;
isDraggingBowl = false;
  phase = 'betting'; side = null; baoBet = 0; baoMode = false; chipStacked = false; clampBet();
  $('shaker').classList.remove('shaking');
  bot = { tai: {n: rnd(8, 30), sum: rnd(20, 90) * 1000}, xiu: {n: rnd(8, 30), sum: rnd(20, 90) * 1000} };
  $('total').className = ''; $('bowl').className = '';
  $('dice').classList.remove('settled');
  document.querySelectorAll('.die').forEach(d => { d.classList.remove('show','roll'); d.style.transform = ''; });
  react(null); $('status').textContent = S.bal <= 0 ? 'Hết điểm! Nhấn "Chơi lại" để bắt đầu lại' : 'Chọn TÀI hoặc XỈU rồi nhấn BẮT ĐẦU';
  $('timer').textContent = ''; render();
}
async function countdown(sec, label) {
  const id = ++tickId;
  for (let s = sec; s > 0; s--) { if (id !== tickId) return false; $('timer').textContent = `${label} ${s}s`; await sleep(1000); }
  $('timer').textContent = ''; return id === tickId;
}

async function start() {
  if (phase !== 'betting') return;
  clampBet();
  if (S.bal <= 0) return toast('Bạn đã hết điểm ảo! Hãy nhấn "Chơi lại".', 'lose');
  if (!side && baoBet <= 0) return toast('Hãy chọn TÀI, XỈU hoặc đặt cược BÃO trước!');
  if (bet < 1 || stake() + baoBet > S.bal) return toast('Số điểm đặt không hợp lệ!');

  phase = 'shaking';
  render();

  specs.forEach(s => s.pick = Math.random() < .5 ? 'tai' : 'xiu');

  $('status').textContent = 'Đang lắc bát...';
  $('dealer').classList.add('shaking');
  react('tense', SHAKE_SEC * 1000 + 500);

  // Bát + xúc xắc nằm chung trong #shaker nên lắc CÙNG LÚC, không tách rời
 
const dice = document.querySelectorAll('.die');

// Xúc xắc nằm dưới bát, tuyệt đối không hiện khi lắc
$('dice').classList.remove('settled');
dice.forEach(d => {
    setDie(d, rnd(1, 6));
    d.classList.remove('show', 'roll');
    d.style.transform = '';
});

// Bát và xúc xắc lắc chung một khối
$('shaker').classList.add('shaking');

// Xúc xắc vẫn thay đổi kết quả ở bên dưới bát
const rv = setInterval(() => {
    dice.forEach(d => setDie(d, rnd(1, 6)));
}, 80);


  const iv = startShakeSound();
  await countdown(SHAKE_SEC, 'Lắc bát');
  stopShakeSound(iv);
  clearInterval(rv);

  // Tạo kết quả xúc xắc
   // Tỉ lệ ra bão 3 con (0.0278 ≈ 2,78% là tỉ lệ thật; 0.1 = 10%; 0 = không bao giờ)
  const BAO_RATE = 0.08;

  if (Math.random() < BAO_RATE) {
    const v = rnd(1, 6);
    diceVals = [v, v, v];
  } else {
    do {
      diceVals = [rnd(1, 6), rnd(1, 6), rnd(1, 6)];
    } while (diceVals[0] === diceVals[1] && diceVals[1] === diceVals[2]);
  }

  // Dừng lắc: bát và xúc xắc dừng cùng một lúc
 
// Dừng lắc: bát và xúc xắc cùng dừng
$('shaker').classList.remove('shaking');
$('dealer').classList.remove('shaking');
react(null);

// Lưu kết quả xúc xắc nhưng tiếp tục giấu dưới bát
dice.forEach((d, i) => {
    d.classList.remove('show', 'roll');
    setDie(d, diceVals[i]);
    // Xúc xắc tách khỏi bát, nằm lệch nhẹ trên mặt bàn (bát vẫn che phía trên)
    d.style.transform = `translate(${rnd(-5, 5)}px, ${rnd(-6, 6)}px) rotate(${rnd(-22, 22)}deg)`;
});
$('dice').classList.add('settled');

  sndDice();

  // Cho phép kéo bát để mở
  phase = 'waiting';
  $('bowl').className = 'ready';
  $('status').textContent = '👆 Xúc xắc đã dừng! Kéo bát để mở!';
}

async function openBowl() {
  if (phase !== 'waiting') return;

  phase = 'result';

  const total = diceVals.reduce((a, b) => a + b, 0);
    const res = total >= 11 ? 'tai' : 'xiu';
  const isBao = diceVals[0] === diceVals[1] && diceVals[1] === diceVals[2];

  // Mở bát, không xoay xúc xắc lại
  $('bowl').className = 'open';
  playSfx('open');
  $('flash').classList.remove('go');
  void $('flash').offsetWidth;
  $('flash').classList.add('go');

  await sleep(500);

  const dice = document.querySelectorAll('.die');
  dice.forEach((d, i) => {
    d.classList.add('show');
    d.classList.remove('roll');
    setDie(d, diceVals[i]);
  });

  const t = $('total');
    t.innerHTML = `${total}<small>${res === 'tai' ? 'TÀI' : 'XỈU'}</small>` +
    (isBao ? `<small class="bao">🌪️ BÃO 3 CON 🌪️</small>` : '');
  t.className = res + ' show';

   $('status').textContent =
    `Kết quả: ${diceVals.join(' - ')} = ${total} → ${res === 'tai' ? 'TÀI' : 'XỈU'}` + (isBao ? ' · BÃO 3 CON' : '');

  // Cập nhật điểm (bão: Tài và Xỉu đều thua)
  const won = !!side && !isBao && side === res;
  const delta = side ? (won ? Math.round(bet * WIN_RATE) : -bet) : 0;          // cược chính
  const baoDelta = baoBet > 0 ? (isBao ? baoBet * BAO_PAYOUT : -baoBet) : 0;  // cược bão
  const net = delta + baoDelta;

  S.bal += net;
  if (!isBao) S.stats[res]++;
  S.hist.unshift({ d: diceVals.slice(), t: total, r: isBao ? 'bao' : res });
  S.hist = S.hist.slice(0, 10);
  save();

  const parts = [];
  if (side) parts.push(isBao ? `Tài/Xỉu −${fmt(bet)}` : (won ? `THẮNG +${fmt(delta)}` : `THUA −${fmt(bet)}`));
  if (baoBet > 0) parts.push(isBao ? `Bão +${fmt(baoDelta)}` : `Bão −${fmt(baoBet)}`);
  toast((isBao ? '🌪️ BÃO! ' : (won ? '🎉 ' : '😢 ')) + parts.join(' · '), net > 0 ? 'win' : 'lose');

  net > 0 ? sndWin() : sndLose();

  confetti(
    res === 'tai'
      ? ['#ffd34f', '#ff3b3b', '#fff3b0']
      : ['#3be3ff', '#7b2cff', '#c9b3ff']
  );

  // Phản ứng khán giả
  specs.forEach((s, i) => {
    const ok = !isBao && s.pick === res;
    s.el.classList.remove('clap', 'cheer', 'shock', 'tense');
    void s.el.offsetWidth;
    s.el.classList.add(ok ? (i % 2 ? 'cheer' : 'clap') : 'shock');
    say(s, ok ? pick(LINES[res]) : pick(LINES.lose), ok ? 2500 : 5000);
  });

 
  render();
$('historyChart').innerHTML = renderDiceChart();

  if (!(await countdown(5, 'Lượt mới sau'))) return;
  newRound();
}

/* ============ PHÁO SÁNG ============ */
const cv = $('fx'), cx = cv.getContext('2d'); let parts = [], raf = 0;
function confetti(cols) {
  cv.width = cv.clientWidth; cv.height = cv.clientHeight;
  for (let i = 0; i < 140; i++) parts.push({ x: cv.width / 2, y: cv.height * .5, vx: (Math.random() - .5) * 14, vy: -Math.random() * 12 - 2,
    r: 2 + Math.random() * 4, c: pick(cols), life: 70 + rnd(0, 50) });
  if (!raf) raf = requestAnimationFrame(loop);
}
function loop() {
  cx.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => p.life-- > 0);
  parts.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .35; cx.globalAlpha = Math.min(1, p.life / 30); cx.fillStyle = p.c;
    cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); });
  raf = parts.length ? requestAnimationFrame(loop) : 0;
  if (!raf) cx.clearRect(0, 0, cv.width, cv.height);
}

/* ============ SỰ KIỆN ============ */
function selectSide(s) { if (phase !== 'betting') return; side = s; baoMode = false; clampBao(); playSfx('click'); render(); }$('tai').onclick = () => selectSide('tai');
$('xiu').onclick = () => selectSide('xiu');


// ============ TỰ KÉO BÁT ĐỂ MỞ ============

const bowl = $('bowl');

let dragStartX = 0;
let dragStartY = 0;
let isDraggingBowl = false;
let bowlOpened = false;

// BẮT ĐẦU KÉO
bowl.addEventListener('pointerdown', function(e) {
    if (phase !== 'waiting' || bowlOpened) return;

    e.preventDefault();

    isDraggingBowl = true;

    dragStartX = e.clientX;
    dragStartY = e.clientY;

    bowl.classList.add('dragging');

    bowl.setPointerCapture(e.pointerId);
});

// KÉO BÁT DI CHUYỂN TỪ TỪ THEO TAY
bowl.addEventListener('pointermove', function(e) {
    if (!isDraggingBowl || phase !== 'waiting' || bowlOpened) return;

    e.preventDefault();

    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;

    // Giới hạn chuyển động để kéo mượt hơn
    const moveX = Math.max(-180, Math.min(180, dx * 0.85));
    const moveY = Math.max(-180, Math.min(180, dy * 0.85));

    bowl.style.setProperty('--drag-x', moveX + 'px');
    bowl.style.setProperty('--drag-y', moveY + 'px');
    bowl.style.setProperty('--drag-rotate', (dx * 0.04) + 'deg');

    // Phải tự kéo đủ 140px mới mở bát
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance >= 140) {
        isDraggingBowl = false;
        bowlOpened = true;

        bowl.classList.remove('dragging');
        bowl.style.removeProperty('--drag-x');
        bowl.style.removeProperty('--drag-y');
        bowl.style.removeProperty('--drag-rotate');

        openBowl();
    }
});

// THẢ CHUỘT HOẶC NGÓN TAY
function stopBowlDrag() {
    if (!isDraggingBowl) return;

    isDraggingBowl = false;

    bowl.classList.remove('dragging');

    bowl.style.removeProperty('--drag-x');
    bowl.style.removeProperty('--drag-y');
    bowl.style.removeProperty('--drag-rotate');
}

bowl.addEventListener('pointerup', stopBowlDrag);
bowl.addEventListener('pointercancel', stopBowlDrag);
bowl.addEventListener('lostpointercapture', stopBowlDrag);


$('btnStart').onclick = start;
$('btnCancel').onclick = () => {
  if (phase !== 'betting' || !side) return;
  side = null;            // bỏ chọn TÀI/XỈU
  chipStacked = false;    // lần bấm chip kế tiếp sẽ tính lại từ đầu
  playSfx('click');
  render();
  toast('Đã hủy cược TÀI/XỈU');
};
$('btnMinus').onclick = () => { if (phase !== 'betting') return; bet = Math.max(1, bet - 50); chipStacked = true; clampBet(); render(); };
$('btnPlus').onclick = () => { if (phase !== 'betting') return; bet += 50; chipStacked = true; clampBet(); render(); };
$('betInput').onchange = e => { if (phase !== 'betting') return; bet = +e.target.value; chipStacked = true; clampBet(); render(); };
CHIPS.forEach(v => {
  const b = document.createElement('button'); b.className = 'chip'; b.dataset.v = v; b.textContent = v;
  b.onclick = () => {
    if (phase !== 'betting') return;
    playSfx('chip');
    if (baoMode) { baoBet += v; clampBao(); }     // đang chọn ô BÃO: cộng dồn tiền cược bão
    else {
      // Chọn TÀI/XỈU rồi bấm chip: mỗi lần bấm NÂNG THÊM mức cược.
      // (Lần bấm đầu tiên của lượt đặt đúng bằng mệnh giá chip, các lần sau cộng dồn)
      const room = Math.max(1, S.bal - baoBet);   // tối đa còn lại sau khi trừ cược bão
      const want = chipStacked ? bet + v : v;
      bet = Math.min(want, room);
      chipStacked = true;
      if (want > room) toast('Đã chạm mức cược tối đa theo số điểm đang có');
      clampBet();
    }
    render();
  };
  $('chips').appendChild(b);
});
// Ô cược BÃO: bấm để chọn / bỏ chọn, rồi bấm chip để cộng tiền
$('baoZone').onclick = () => {
  if (phase !== 'betting') return;
  baoMode = !baoMode; playSfx('click'); render();
  if (baoMode) toast('🌪️ Đã chọn ô BÃO: bấm chip để cộng tiền cược');
};
$('baoClear').onclick = e => { e.stopPropagation(); if (phase !== 'betting') return; baoBet = 0; render(); };
function setMusic(on) {
  musicOn = on;
  $('btnMusic').textContent = on ? '🎵 Nhạc' : '🔇 Nhạc';
  if (on) bgm.play().catch(() => {});
  else bgm.pause();
}
function setSfx(on) {
  sfxOn = on;
  $('btnSfx').textContent = on ? '🔊 Hiệu ứng' : '🔇 Hiệu ứng';
  if (!on) sfxPool.shake.pause();
}
$('btnMusic').onclick = () => setMusic(!musicOn);
$('btnSfx').onclick = () => setSfx(!sfxOn);
$('btnFs').onclick = () => {
  if (!document.fullscreenElement) (document.documentElement.requestFullscreen || (() => {})).call(document.documentElement);
  else document.exitFullscreen();
};
$('btnReset').onclick = () => {
  if (phase === 'shaking' || phase === 'waiting') return toast('Hãy hoàn tất lượt hiện tại trước!');
  if (!confirm('Chơi lại từ đầu? Điểm sẽ về 60.000 và lịch sử bị xóa.')) return;
 tickId++;

S = {
    bal: START_BAL,
    hist: [],
    stats: { tai: 0, xiu: 0 }
};

bet = 10000;
chipStacked = false;

save();
newRound();

toast('Đã đặt lại trò chơi!');
};
window.addEventListener('resize', () => { cv.width = cv.clientWidth; cv.height = cv.clientHeight; });
setInterval(() => { if (phase === 'betting') {
  bot.tai.n += rnd(0, 3); bot.xiu.n += rnd(0, 3); bot.tai.sum += rnd(0, 3) * rnd(1, 10) * 100; bot.xiu.sum += rnd(0, 3) * rnd(1, 10) * 100; render(); } }, 1000);
setInterval(chatter, 2200);

/* ============ CHẠY ============ */
buildStage(); newRound();
