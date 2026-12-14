// The frozen laboratory uses the existing 384 × 224 room grid.
{
const { cx, hash, RM } = G;
const ink = '#152037', brass = '#e8ab58', snow = '#d3faff';
const stones = ['#394f69', '#3b526e', '#425a73', '#364c68', '#455a70', '#395572'];
function brush(ctx) {
  return (x, y, w, h, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
}
const paint = brush(cx);

function masonry(p, x, y, w, h, face) {
  p(x, y, w, h, '#24324a');
  p(x + 1, y, w - 2, h - 2, face);
  p(x + 2, y, w - 4, 1, '#75849b');
  p(x + 1, y + 2, 1, h - 4, '#596f8b');
  p(x + 3, y + 2, 4, 1, '#9cacba44');
  p(x + w - 5, y + h - 4, 3, 1, '#23314555');
}

function floor(p, palette = stones, grout = '#2e445e') {
  p(15, 14, 354, 195, grout);
  for (let y = 14; y < 208;) {
    const h = 10 + Math.floor(hash(y, 35) * 6);
    for (let x = 10 - Math.floor(hash(y, 22) * 17); x < 368;) {
      const w = 15 + Math.floor(hash(x, y) * 19);
      const face = palette[Math.floor(hash(y, x) * palette.length)];
      p(x + 1, y, w - 1, h - 1, face);
      p(x + 3, y - 1, w - 7, 2, face);
      p(x, y + 3, 2, h - 6, face);
      p(x + 2, y, w - 7, 1, '#9dd3e21c');
      p(x + w - 4, y + h - 2, 4, 2, palette === stones ? '#304862' : grout);
      for (let j = 0; j < 10; j++) {
        const dx = Math.floor(hash(x + j, y) * (w - 3));
        const dy = Math.floor(hash(y - j, x) * h);
        p(x + dx, y + dy, j % 3 + 1, 1, j % 2 ? '#97d3e524' : '#15294630');
      }
      x += w;
    }
    y += h;
  }
}

// Inlaid orbits, rasterized once so even shallow curves stay pixel aligned.
function atom(p, x, y, size, color) {
  for (let i = 0; i < size * 8; i++) {
    const phase = i * Math.PI / (size * 4);
    for (let axis = 0; axis < 3; axis++) {
      const angle = axis * Math.PI / 3;
      const u = Math.sin(phase) * size, v = Math.cos(phase) * size * .38;
      p(x + u * Math.sin(angle) + v * Math.cos(angle),
        y + .82 * (u * Math.cos(angle) - v * Math.sin(angle)), 1, 1, color);
    }
  }
  p(x - 1, y - 1, 3, 3, color);
}

function banner(p, x, y, h) {
  for (let i = -7; i <= 7; i++) {
    const length = h - Math.floor(Math.abs(i) * .8);
    p(x + i, y, 1, length, Math.abs(i) === 7 ? '#bb7043' : i < -4 || i > 4 ? '#701f35' : '#9d3141');
    p(x + i, y + length - 2, 1, 1, brass);
  }
  p(x - 9, y, 19, 1, '#c6874e');
  if (h > 22) {
    for (let i = -4; i <= 4; i++) {
      const offset = 5 - Math.abs(i);
      p(x + i, y + 11 - offset, 1, 1, brass);
      p(x + i, y + 11 + offset, 1, 1, brass);
    }
    p(x, y + 9, 1, 5, '#ffda82');
    p(x - 1, y + 11, 3, 1, '#ffda82');
  }
}

function arch(p, center, radius, base) {
  for (let i = -radius; i <= radius; i++) {
    const rise = Math.round(Math.sqrt(radius * radius - i * i) * .66);
    p(center + i, 6 - rise, 1, base - 6 + rise, ink);
    p(center + i, 1 - rise, 1, 5, i % 7 ? '#576984' : '#29364c');
    p(center + i, 1 - rise, 1, 1, '#9ba8ae');
    p(center + i, 5 - rise, 1, 1, '#bc8957');
  }
  for (const x of [center - radius - 5, center + radius]) {
    masonry(p, x, 5, 6, base - 3, '#51617a');
    masonry(p, x - 2, 4, 10, 5, '#867969');
  }
  masonry(p, center - 3, -Math.round(radius * .66), 7, 8, '#988063');
}

function crystal(p, x, y, height, lean) {
  for (let i = 0; i < height; i++) {
    const mid = x + Math.round(lean * i / height);
    const w = Math.min(3, height - i - 1);
    p(mid - w, y - i, w + 1, 1, i > height - 6 ? '#a4efff' : '#4daacc');
    p(mid + 1, y - i, w, 1, i > height - 6 ? '#65c6e5' : '#266593');
    p(mid - w, y - i, 1, 1, i > height / 2 ? snow : '#73d4ed');
    if (i > 3) p(mid, y - i, 1, 1, '#89def7');
  }
}

function bake(ctx) {
  const p = brush(ctx);
  const left = -G.OX, top = -G.OY;
  p(left, top, G.CW, G.CH, ink);
  for (let y = -G.OY - 10; y < 224 + G.OY; y += 10) {
    for (let x = left - ((y - top) % 20 ? 11 : 0); x < 384 + G.OX; x += 22) {
      masonry(p, x, y, 22, 10, '#35435b');
    }
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(15, 14, 354, 195); ctx.clip();
  floor(p);
  ctx.restore();
  for (const radius of [27, 32]) {
    for (let i = 0; i < 230; i++) {
      const a = Math.PI * i / 115;
      p(192 + radius * Math.cos(a), 84 + radius * .75 * Math.sin(a), 1, 1, '#90adc05c');
    }
  }
  atom(p, 192, 84, 17, '#b5bbaa70');
  for (const y of [0, 208]) {
    for (let x = 0; x < 384; x += 24) masonry(p, x, y, 24, 16, '#53647d');
    p(0, y + (y ? 0 : 15), 384, 1, '#98aabe');
  }
  for (const x of [0, 368]) {
    for (let y = 0; y < 208; y += 16) masonry(p, x, y, 16, 16, '#485973');
    for (const y of [23, 98, 151]) masonry(p, x - 1, y, 18, 7, '#697991');
    banner(p, x + 8, 105, 36);
  }
  for (const x of [56, 328]) for (const y of [48, 160]) {
    p(x - 6, y + 1, 19, 15, '#16243b80');
    masonry(p, x - 5, y - 9, 10, 19, '#6a6d7c');
    p(x - 2, y - 4, 4, 9, '#394253');
    p(x - 1, y - 3, 2, 7, '#bb8052');
    for (const dy of [-11, 6]) masonry(p, x - 7, y + dy, 14, 7, '#96836e');
    p(x - 5, y - 11, 10, 1, '#ffdc96');
  }
  for (const x of [52, 113, 255, 316]) {
    arch(p, x, 14, 16);
    p(x - 13, 13, 27, 2, '#956044');
    if (x === 255) atom(p, x - 4, 5, 8, '#cb8b50');
    else for (let j = 0; j < 6; j++) {
      const h = 5 + Math.floor(hash(j, x) * 6);
      p(x - 11 + j * 4, 13 - h, 3, h, ['#994039','#39848c','#b48446'][j % 3]);
      p(x - 11 + j * 4, 15 - h, 3, 1, '#f8ca7e');
    }
  }
  arch(p, 176, 16, 16);
  for (const x of [142, 210]) banner(p, x, -8, 31);
  for (const x of [63, 136, 235, 314]) banner(p, x, 209, 20);
  for (const [x, y, sign] of [[17,207,1],[364,74,-1],[303,207,1],[19,32,1]]) {
    for (let i = 0; i < 110; i++) {
      const distance = hash(i, x) * 30;
      p(x + sign * distance, y - hash(y, i) * (30 - distance) * .55, 2, 1, '#87d6ef66');
    }
    crystal(p, x + sign * 7, y, 13, sign * 5);
    crystal(p, x + sign * 2, y, 20, sign);
  }
  for (const x of [35, 120, 216, 307, 337]) {
    for (let j = 0; j < 6; j++) {
      const h = 2 + Math.floor(hash(x, j) * 11);
      p(x + j * 2, 16, 2, Math.ceil(h / 3), '#85cce8');
      p(x + j * 2, 16, 1, h, snow);
    }
  }
  p(32,112,320,18,ink);
  p(48,113,272,14,'#22638e');
  for (let y = 0; y < 11; y++) {
    for (let x = 0; x < 272; x++) {
      const band = (x + y + Math.floor(x / 62) * 6) % 43;
      const face = band < 2 ? '#8de8ed' : band < 13 ? '#52bfdc' : band < 28 ? '#3296c5' : '#3aaed2';
      p(48 + x, 114 + y, 1, 1, face);
    }
  }
  for (let i = 0; i < 105; i++) p(49 + hash(i, 18) * 263, 114 + hash(i, 57) * 10, 1 + i % 5, 1, '#c3ffff70');
  for (const y of [113,125]) {
    p(48,y,272,1,snow);
    p(48,y + 1,272,1,'#79d5ea');
  }
  for (let x = 320; x < 352; x += 4) p(x,113,3,3 + x % 7,'#202b40');
  masonry(p,32,112,15,16,'#58647a');
  p(34,116,13,7,ink);
  for (let i = 0; i < 11; i++) p(35 + i,117 + (i % 3),1,3,brass);
  p(45,114,3,11,'#ffa949');
  p(46,114,1,10,'#fff3ad');
}

let previous, placed, pressedAt;
function track(R) {
  const time = G.time, ball = R.ball;
  if (previous !== R) {
    previous = R;
    placed = new Array(24).fill(null);
    pressedAt = null;
  }
  const glint = Math.floor((time * 58) % 510);
  if (!RM && glint < 262) {
    for (let i = 0; i < 9; i++) paint(49 + glint + i,124 - i,2,1,'#deffffbb');
  }
  for (let cell = 3; cell <= 19; cell++) {
    if (!R.sand[cell]) { placed[cell] = null; continue; }
    if (placed[cell] === null) placed[cell] = time;
    const x = cell * 16, age = time - placed[cell];
    paint(x,114,16,12,'#c88a39');
    for (let j = 0; j < 54; j++) {
      paint(x + j % 16,115 + hash(j,cell) * 9,1,1,j % 2 ? '#ffdb73' : '#956029');
      if (!RM && age < .42 && j < 12) {
        paint(x + 8 + (j - 6) * age * 4,118 - Math.sin(age * 7.5) * (6 + j % 6),1,1,'#ffe288');
      }
    }
  }
  const down = R.solved || (ball.phase === 'rest' && ball.x >= 15 && ball.x < 17);
  if (down && pressedAt === null) pressedAt = time;
  const age = time - pressedAt;
  const y = down ? 116 : 113;
  paint(240,112,32,16,ink);
  paint(241,y,30,12,'#596678');
  paint(242,y,28,1,down ? brass : '#c1d8e2');
  paint(244,y + 2,24,8,'#26374b');
  paint(245,y + 2,22,6,'#43556a');
  paint(251,y + 4,10,2,down ? '#ffd45c' : '#bbd1ce');
  for (const x of [242,269]) {
    paint(x,y + 2,1,8,down ? brass : '#9facbb');
    if (!RM && down && age < .5) paint(x,112 - age * 15,2,2,'#ffda74');
  }
  for (const cell of [15, 16]) {
    if (!R.sand[cell]) continue;
    for (let i = 0; i < 42; i++) {
      paint(cell * 16 + i % 16, y + 7 + hash(i, cell) * 3, 1, 1, i % 2 ? '#ffd574' : '#de9237');
    }
  }
  if (!RM && ball.phase === 'roll') {
    for (let i = 0; i < 9; i++) {
      const phase = (time * 4 + i / 9) % 1;
      paint(ball.x * 16 - phase * 13,124 - Math.sin(phase * Math.PI) * (i % 6 + 2),1,1,snow);
    }
  }
}

const sconces = [[88,6],[264,6],[88,214],[264,214],[8,68],[376,68]];
function light() {
  cx.save();
  for (const [x,y] of sconces) {
    const pulse = G.academyFlicker(G.time,x + y);
    const halo = cx.createRadialGradient(x,y,0,x,y,61);
    halo.addColorStop(0, '#ff9a35b0');
    halo.addColorStop(.38, '#ff862952');
    halo.addColorStop(1, '#ff862900');
    cx.globalAlpha = .86 + pulse * 5;
    paint(x - 61,y - 61,122,122,halo);
    cx.globalAlpha = 1;
    G.academyFlame(cx,x,y,G.time);
    paint(x - 2,y - 3,4,4,'#ff9a19');
    paint(x - 1,y - 3,2,4,'#fff5a2');
    paint(x + (RM ? 0 : Math.round(Math.sin(G.time * 8 + x))),y - 5,1,3,'#ffd551');
  }
  cx.globalCompositeOperation = 'lighter';
  if (G.R.solved) G.academyGlow(cx,176,13,34,.42);
  for (const item of G.R.items) if (!item.taken) G.academyGlow(cx,item.x,item.y - 5,11,.28);
  if (!RM) for (let i = 0; i < 32; i++) {
    const age = (hash(i,142) + G.time * .083) % 1;
    cx.globalAlpha = Math.sin(age * Math.PI) * .6;
    paint(16 + hash(i,4) * 350 + Math.sin(i + G.time) * 3,16 + age * 190,1,1,'#9adffe');
  }
  cx.restore();
}
G.academyArt = { brush, masonry, arch, banner, atom, floor };
G.frozen = { bake, track, light };
}
