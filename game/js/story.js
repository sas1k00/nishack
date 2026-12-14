/* Катсцена в начале: как семиклассник попал внутрь учебника физики.
   Каждая сцена — текст и функция рисования на холсте 384×224. E, пробел или клик — дальше, «Пропустить» — сразу к игре. */
{
const cx = G.cx, VW = G.VW, VH = G.VH;
const b = (x, y, w, h, c) => { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), w, h); };
// формулы в катсцене — Literata, как и все формулы в игре
const px = (size) => `600 ${size + 2}px Literata, Georgia, serif`;
const hero = (x, y, s, fr) => { cx.imageSmoothingEnabled = false; cx.drawImage(G.HERO[fr || 0], Math.round(x), Math.round(y), 12 * s, 14 * s); };

const A = G.academy;
const F = ['F = m·g', 'I = U / R', 'F₁·l₁ = F₂·l₂', 'F = μ·N', 'N ↔ S', 'v = √(g·R)', 's = v² / 2μg', 'P = m·g'];

function sceneCanvas(draw) {
  const canvas = document.createElement('canvas');
  canvas.width = VW; canvas.height = VH;
  const ctx = canvas.getContext('2d');
  draw(ctx, (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); });
  return canvas;
}

function windowView(p, x, y) {
  p(x - 3, y - 3, 90, 65, '#20272f');
  p(x, y, 84, 60, '#82694f');
  p(x + 2, y + 2, 80, 56, '#18232f');
  p(x + 3, y + 18, 78, 38, '#202e3e');
  p(x + 3, y + 35, 78, 21, '#2a3d4e');
  p(x + 3, y + 45, 78, 11, '#3d5360');
  p(x + 3, y + 2, 78, 2, '#121b26'); p(x + 3, y + 3, 2, 51, '#1a2531');
  for (let i = 0; i < 18; i++) {
    const sx = 5 + Math.floor(G.hash(i, 3) * 73), sy = 5 + Math.floor(G.hash(3, i) * 36);
    p(x + sx, y + sy, i % 8 === 0 ? 2 : 1, 1, i % 3 === 0 ? '#b8c6cb' : '#607789');
  }
  p(x + 59, y + 9, 7, 2, '#cbd2c5'); p(x + 57, y + 11, 11, 6, '#dce0c9');
  p(x + 58, y + 17, 9, 3, '#aab9b5'); p(x + 60, y + 20, 5, 1, '#aab9b5');
  p(x + 59, y + 11, 2, 4, '#eef0d6'); p(x + 60, y + 17, 4, 1, '#c5cec0');
  p(x + 63, y + 8, 6, 6, '#151f2c'); p(x + 65, y + 13, 4, 3, '#151f2c');
  for (let i = 0; i < 15; i++) {
    const h = 4 + Math.floor(G.hash(i, 12) * 12), sx = x + 3 + 5 * i;
    p(sx, y + 56 - h, 5, h, i % 2 ? '#293744' : '#202d39');
    if (i % 3 === 1) {
      p(sx + 1, y + 55 - h, 3, 1, '#25303b'); p(sx + 1, y + 58 - h, 1, 2, '#a18b68');
    }
  }
  for (const [sx, h] of [[11, 8], [29, 11], [49, 7], [68, 10]]) {
    p(x + sx, y + 56 - h, 7, h, '#1d2933');
    p(x + sx + 1, y + 55 - h, 5, 1, '#17232e');
    p(x + sx + 2, y + 58 - h, 1, 1, '#796e5b');
  }
  p(x + 2, y + 29, 80, 2, '#65543f'); p(x + 2, y + 29, 80, 1, '#8c765b');
  p(x + 41, y + 2, 3, 56, '#6f5a42');
  p(x + 41, y + 2, 1, 56, '#9b8060');
  p(x - 3, y + 58, 90, 3, '#ad9270'); p(x - 2, y + 61, 88, 3, '#514437');
  p(x - 1, y + 59, 85, 1, '#c1ad8a'); p(x + 3, y + 63, 77, 1, '#413933');
  for (const [sx, dir] of [[x - 6, 1], [x + 84, -1]]) {
    p(sx - 2, y - 5, 8, 60, '#333d48'); p(sx, y - 4, 3, 56, '#485463');
    p(sx + dir * 3, y - 4, 3, 32, '#566371'); p(sx, y + 33, 5, 2, '#a18b6c');
  }
  p(x - 10, y - 7, 104, 2, '#635442');
}

function paintBedroom(ctx, p) {
  p(0, 0, VW, 151, '#443e39');
  p(0, 0, VW, 5, '#342e2a'); p(0, 5, VW, 2, '#51463d');
  p(0, 7, VW, 3, '#3d3631');
  for (let x = 12; x < VW; x += 21) {
    p(x, 10, 1, 112, '#48413b');
    p(x + 1, 14 + (x % 4) * 13, 1, 25, '#49423b');
  }
  p(0, 121, VW, 2, '#6b5746'); p(0, 123, VW, 2, '#312a25'); p(0, 125, VW, 22, '#494139');
  for (let x = 11; x < VW; x += 26) {
    p(x, 126, 2, 20, '#3b332e'); p(x + 2, 126, 1, 20, '#5a4a3e');
    p(x + 3, 126, 21, 1, '#4f453a');
  }
  p(0, 146, VW, 1, '#655344'); p(0, 147, VW, 3, '#56453a'); p(0, 150, VW, 2, '#2d2825');
  for (let y = 152; y < VH; y += 9) {
    for (let x = (y % 2 ? -18 : 0); x < VW; x += 39) {
      const h = G.hash(x, y);
      p(x, y, 39, 9, h > .5 ? '#584639' : '#4e4036');
      p(x, y, 39, 1, '#40362e'); p(x, y + 1, 1, 8, '#47382f');
      if (h > .57) G.academyWoodGrain(p, x + 5, y + 5, 29);
    }
  }
  const moon = ctx.createRadialGradient(86, 79, 3, 86, 79, 72);
  moon.addColorStop(0, 'rgba(137,167,193,.16)'); moon.addColorStop(1, 'rgba(137,167,193,0)');
  ctx.fillStyle = moon; ctx.fillRect(14, 7, 144, 144);
  p(44, 91, 92, 3, 'rgba(20,18,16,.33)');
  windowView(p, 48, 32);
  // Bed and folded quilt.
  p(19, 159, 105, 13, 'rgba(20,20,22,.4)');
  G.academyShadow(ctx, 72, 166, 91, 6);
  p(22, 117, 9, 47, '#41352e'); p(23, 117, 7, 4, '#8a6c53');
  p(27, 135, 90, 26, '#5d4738'); p(30, 159, 5, 8, '#3d322b');
  p(108, 156, 5, 11, '#3d322b'); p(28, 128, 87, 25, '#526674');
  p(33, 126, 80, 5, '#708391'); p(28, 150, 87, 6, '#3b4b59');
  p(30, 127, 25, 11, '#a8aea9'); p(33, 126, 17, 2, '#c5c5b5');
  p(32, 137, 22, 2, '#7f8a8b');
  p(35, 128, 17, 1, '#c3c5b7'); p(35, 134, 14, 1, '#8d9c9d');
  p(49, 133, 3, 1, '#99a6a3'); p(29, 148, 82, 1, '#4b606c');
  p(59, 128, 54, 4, '#798b96'); p(57, 131, 58, 2, '#485c6d');
  for (let x = 61; x < 112; x += 12) {
    p(x, 134, 1, 16, '#455965'); p(x + 1, 141, 10, 1, '#657888');
    p(x + 2, 138, 6, 1, '#5a6d7b'); p(x + 5, 146, 4, 1, '#677c88');
  }
  p(103, 133, 8, 17, '#5e788b'); p(105, 134, 2, 16, '#7b9099');
  for (let x = 60; x < 108; x += 5) p(x, 149, 2, 1, '#89989a');
  // Shelf and wall study sheets.
  p(200, 58, 153, 3, '#252a2f'); p(198, 54, 156, 4, '#8e7155');
  p(198, 54, 156, 1, '#aa8963'); p(205, 58, 4, 8, '#58483b'); p(343, 58, 4, 8, '#58483b');
  const spines = ['#8f5b55', '#607887', '#aa916f', '#69785f', '#7f695c'];
  for (let i = 0; i < 10; i++) {
    const h = 11 + Math.floor(G.hash(i, 2) * 12), x = 207 + i * 6;
    p(x, 54 - h, 5, h, spines[i % spines.length]);
    p(x, 55 - h, 1, h - 1, '#524a42'); p(x + 1, 57 - h, 3, 1, '#b5a28a');
    p(x + 1, 51, 3, 1, '#554f47');
    if (i % 3 === 1) { p(x + 3, 56 - h, 1, h - 3, '#b8a58a'); p(x + 1, 54 - h, 3, 1, '#c2ae90'); }
    else if (i % 3 === 2) p(x + 1, 59 - h, 3, 1, '#95826b');
  }
  p(151, 69, 25, 19, '#39332e'); p(150, 68, 23, 18, '#898275');
  p(160, 67, 4, 1, '#aa9576'); p(153, 81, 15, 1, '#5f5b54');
  p(154, 73, 1, 8, '#5f5b54'); p(157, 78, 3, 1, '#b1a18b');
  p(160, 77, 3, 1, '#b1a18b'); p(163, 75, 4, 1, '#b1a18b');
  p(286, 68, 30, 23, '#2c3439'); p(285, 67, 28, 21, '#92938a'); p(288, 69, 20, 1, '#b0aa92');
  p(290, 82, 16, 1, '#5f686c'); p(291, 75, 1, 7, '#5f686c');
  for (let i = 0; i < 12; i++) p(293 + i, 81 - Math.floor(i * i / 24), 1, 1, '#775a4d');
  p(329, 69, 17, 14, '#6b7578'); p(331, 72, 12, 1, '#9da49a');
  p(331, 75, 8, 1, '#929c94'); p(331, 78, 10, 1, '#929c94');
  // Chair, desk and drawer bank.
  p(140, 176, 214, 12, 'rgba(25,23,23,.35)');
  G.academyShadow(ctx, 180, 177, 44, 5); G.academyShadow(ctx, 318, 180, 46, 6);
  p(151, 121, 25, 39, '#463a33'); p(152, 118, 7, 42, '#72543f');
  p(154, 121, 2, 28, '#8b694c'); p(157, 122, 18, 10, '#70543e');
  p(153, 153, 36, 6, '#6e523d'); p(155, 154, 31, 1, '#a27c55');
  p(155, 158, 5, 19, '#514035'); p(179, 158, 5, 19, '#49382c');
  p(190, 137, 8, 44, '#584233'); p(191, 141, 2, 38, '#87674c');
  p(293, 139, 48, 41, '#594434'); p(296, 139, 41, 38, '#79583f');
  for (const y of [145, 155, 165]) {
    p(298, y, 37, 8, '#664b38'); p(299, y, 35, 1, '#af895f');
    p(299, y + 1, 34, 1, '#825e41'); p(299, y + 7, 35, 1, '#503c2e');
    G.academyWoodGrain(p, 299, y + 4, 33);
    p(309, y + 3, 12, 4, '#4d3b2c'); p(310, y + 3, 10, 2, '#b89667');
    p(311, y + 3, 8, 1, '#d5af77'); p(311, y + 5, 8, 1, '#8e6a48');
  }
  p(184, 130, 160, 11, '#513b2e'); p(186, 128, 157, 6, '#9d7855');
  p(193, 126, 146, 4, '#a68360'); p(184, 133, 160, 2, '#ba9066');
  p(186, 135, 155, 2, '#76523a'); p(193, 138, 144, 1, '#342d28');
  p(195, 126, 143, 1, '#b89469');
  G.academyWoodGrain(p, 195, 129, 140); G.academyWoodGrain(p, 187, 136, 152);
  p(194, 140, 141, 1, '#362b25');
  p(190, 144, 1, 28, '#78583e'); p(196, 142, 1, 33, '#48352b');
  // School backpack and stationery.
  p(124, 174, 25, 4, '#3d322b'); p(130, 150, 9, 5, '#39434c');
  p(128, 153, 15, 2, '#51636d'); p(125, 156, 21, 18, '#344754');
  p(127, 156, 16, 14, '#4d6270'); p(129, 155, 12, 2, '#6e8790');
  p(128, 163, 13, 8, '#3c515f'); p(128, 163, 13, 1, '#84908b');
  p(130, 164, 2, 3, '#bda47f'); p(143, 158, 2, 13, '#73848a');
  p(126, 157, 2, 13, '#677b82'); p(128, 158, 11, 3, '#596f7a');
  p(128, 161, 10, 1, '#73848a'); p(130, 168, 9, 1, '#6b7f86');
  p(127, 172, 14, 1, '#263742');
  p(278, 126, 22, 5, '#704a43'); p(280, 125, 21, 3, '#bbab8f');
  p(278, 123, 23, 2, '#8a5551'); p(282, 120, 17, 3, '#657e87'); p(283, 121, 15, 1, '#c2c7b4');
  p(284, 125, 16, 1, '#e2cdaa'); p(281, 127, 17, 1, '#a68c6d');
  p(283, 120, 14, 1, '#829398'); p(285, 124, 14, 1, '#a8695e');
  p(262, 129, 12, 1, '#6d4936'); p(263, 128, 10, 1, '#c29455'); p(273, 128, 2, 1, '#d3c2a5');
  p(201, 116, 7, 12, '#777c74'); p(202, 114, 1, 7, '#b89b62'); p(205, 113, 1, 6, '#a97057');
  // Lamp with a stepped shade and articulated arm.
  p(312, 126, 22, 3, '#3c3831'); p(314, 124, 18, 2, '#79766a');
  p(322, 109, 3, 16, '#504e45'); p(322, 110, 1, 12, '#979589');
  for (let i = 0; i < 12; i++) p(311 + i, 98 + i, 3, 2, '#79766a');
  p(319, 106, 5, 4, '#81796a'); p(320, 106, 2, 1, '#b5a487');
  p(303, 92, 9, 3, '#9b7455'); p(300, 95, 15, 3, '#986947');
  p(298, 98, 20, 4, '#775439'); p(299, 101, 18, 2, A.amber);
  p(302, 101, 11, 1, A.paper);
  p(305, 93, 4, 1, '#c79c6f'); p(302, 96, 5, 2, '#ba8a5b'); p(308, 98, 7, 1, '#986d48');
  p(304, 102, 5, 1, '#eacb95'); p(322, 108, 2, 1, '#483c30');
  p(315, 125, 15, 1, '#a29a85'); p(316, 128, 13, 1, '#4a3930');
  G.academyGlow(ctx, 294, 121, 90, .29);
  G.academyGlow(ctx, 307, 104, 32, .18);
}

const bedroomArt = sceneCanvas(paintBedroom);

function paintOpenBook(b, x, y, light) {
  b(x - 2, y + 9, 49, 3, '#503d30');
  b(x, y + 2, 45, 9, '#997557');
  b(x + 1, y + 1, 19, 7, light ? '#fff2d1' : '#d3c3a6');
  b(x + 3, y, 16, 1, light ? '#fff5da' : '#e5d7b7');
  b(x + 19, y + 2, 4, 7, '#b79e78');
  b(x + 23, y + 1, 20, 7, light ? A.paper : '#e8d6b7');
  b(x + 25, y, 15, 1, light ? '#fff5da' : '#f1e2c4');
  b(x + 20, y + 7, 3, 2, '#836d52');
  b(x + 2, y + 8, 17, 1, '#b6a281'); b(x + 24, y + 8, 18, 1, '#bea889');
  b(x + 1, y + 9, 17, 1, '#ae855e'); b(x + 25, y + 9, 18, 1, '#ae855e');
  b(x + 3, y + 8, 11, 1, '#c7ad87'); b(x + 27, y + 8, 12, 1, '#d1b58f');
  for (let i = 0; i < 3; i++) {
    b(x + 4, y + 2 + i * 2, 12 - i * 2, 1, '#a99476');
    b(x + 26, y + 2 + i * 2, 13 - (i % 2) * 4, 1, '#b09b7c');
  }
  b(x + 15, y + 8, 2, 4, A.red);
}

const openBook = (x, y, light) => paintOpenBook(b, x, y, light);

function paperFragment(x, y, flip, glint) {
  b(x + 1, y, 5, 1, glint ? '#fff1d1' : '#d6b88c');
  b(x, y + 1, 7, 2, glint ? A.paper : '#caaa7e');
  b(x + (flip ? 2 : 0), y + 3, 5, 1, glint ? '#dabb8b' : '#ad8e68');
  b(x + 2, y + 1, 3, 1, '#b59670');
}
function bookParticles(t, x, y, spread, count) {
  cx.save();
  for (let i = 0; i < count; i++) {
    const phase = ((G.RM ? 0 : t * (.29 + G.hash(i, 9) * .12)) + G.hash(i, 1)) % 1;
    const angle = (G.RM ? 0 : t * .95) + i * 2.4 + phase * 3.7;
    const r = 8 + phase * spread;
    const sx = x + Math.cos(angle) * r, sy = y - (spread * .52 * phase) + Math.sin(angle) * r * .32;
    cx.globalAlpha = Math.min(1, phase * 7, (1 - phase) * 3);
    if (i % 4 === 0) paperFragment(sx, sy, i % 8 === 0, i % 3 === 0);
    else b(sx, sy, i % 6 === 0 ? 2 : 1, 1, i % 3 === 0 ? A.paper : A.amber);
  }
  cx.restore();
}

const bedroomStars = [[56, 44], [74, 53], [98, 41], [124, 51], [113, 67]];
function bedroom(t, closed, glow) {
  cx.drawImage(bedroomArt, 0, 0);
  G.academyGlow(cx, 305, 113, 54, .113 + G.academyFlicker(t, 5));
  if (!G.RM) {
    bedroomStars.forEach(([x, y], i) => {
      const phase = (t * .14 + i * .36) % 1;
      if (phase < .27) b(x, y, 1, 1, `rgba(224,222,198,${Math.sin(phase / .27 * Math.PI) * .73})`);
    });
    G.academyMotes(cx, 302, 123, t, 6);
  }
  b(319, 39, 26, 15, '#262a2a'); b(321, 41, 22, 11, '#404542'); b(321, 52, 22, 1, '#8e806b');
  G.txt('23', 322, 44, '#d2b489'); G.txt('00', 334, 44, '#d2b489');
  if (G.RM || (t * 2 | 0) % 2) { b(331, 45, 1, 1, '#d2b489'); b(331, 48, 1, 1, '#d2b489'); }
  hero(154, 104, 3, 0);
  b(173, 137, 10, 4, '#6f563f'); b(176, 137, 10, 1, '#a78158');
  if (!closed) openBook(217, 122, false);
  else {
    b(219, 129, 44, 3, '#4b3a2e'); b(220, 121, 41, 9, '#784d43');
    b(221, 121, 38, 1, A.brass); b(221, 128, 38, 2, '#c4ac84');
    b(222, 122, 2, 6, '#a67d59'); b(235, 123, 12, 1, '#d9b681'); b(238, 125, 6, 1, '#d9b681');
  }
  if (glow) {
    const pulse = G.RM ? .5 : .5 + .5 * Math.sin(t * 3.4);
    G.academyGlow(cx, 240, 124, 91 + pulse * 10, .39 + pulse * .12);
    b(222, 128, 37, 1, A.paper);
    const edge = G.RM ? 127 : 127 - Math.round(pulse);
    b(224, edge, 12, 1, '#fff0cf'); b(245, edge, 11, 1, '#f1d7ad');
    bookParticles(t, 240, 124, 67, 45);
  }
}

function thought() {
  b(192, 104, 2, 2, A.brass); b(198, 98, 4, 3, A.paper);
  b(204, 72, 69, 25, '#352e27'); b(205, 73, 67, 23, '#e2d4b8');
  b(206, 74, 65, 1, A.paper); b(205, 95, 67, 1, '#bda581');
  cx.font = px(7); cx.textAlign = 'center'; cx.fillStyle = '#514339';
  cx.fillText('F·l = ?', 238, 83); cx.fillText('μ ... ?!', 238, 92);
}

function vortex(t) {
  b(0, 0, VW, VH, '#24231f');
  G.academyGlow(cx, 192, 113, 152, .46);
  const time = G.RM ? 0 : t;
  cx.save();
  for (let i = 0; i < 100; i++) {
    const phase = (time * .32 + i / 100) % 1, angle = i * 2.4 + time + phase * 4.5;
    const r = 13 + phase * 171, x = 192 + Math.cos(angle) * r, y = 105 + Math.sin(angle) * r * .56;
    cx.globalAlpha = Math.min(1, phase * 5, (1 - phase) * 3) * (.45 + G.hash(i, 3) * .55);
    if (i % 9 === 0) paperFragment(x, y, i % 2 === 0, i % 3 === 0);
    else b(x, y, i % 4 === 0 ? 2 : 1, 1, i % 3 === 0 ? A.paper : A.amber);
  }
  cx.restore();
  cx.save(); cx.textAlign = 'center';
  F.forEach((f, i) => {
    const phase = (time * .25 + i / F.length + .12) % 1;
    const angle = i * 2.4 + time * .33, r = 54 + phase * 123;
    const y = 102 + Math.sin(angle) * r * .51, dir = Math.cos(angle);
    cx.font = px(phase > .58 ? 11 : 8);
    const half = cx.measureText(f).width / 2;
    const rawX = 192 + dir * r;
    const clearX = y > 76 && y < 142 ? 192 + Math.sign(dir) * Math.max(29 + half, Math.abs(rawX - 192)) : rawX;
    const x = Math.min(VW - half - 7, Math.max(half + 7, clearX));
    cx.globalAlpha = Math.min(1, phase * 6, (1 - phase) * 5);
    cx.fillStyle = i % 2 ? '#edca95' : A.paper;
    cx.fillText(f, Math.round(x), Math.round(y));
  });
  cx.restore();
  openBook(170, 127, true);
  G.academyGlow(cx, 192, 130, 52, .41);
  cx.save(); cx.translate(192 + Math.round(Math.sin(time * 2) * 7), 103 + Math.round(Math.cos(time * 2.2) * 5));
  cx.rotate(Math.sin(time * 1.9) * .25); hero(-18, -21, 3, (time * 6 | 0) % 2); cx.restore();
}

const dungeonArt = sceneCanvas((ctx, p) => {
  for (let ty = 0; ty < 14; ty++) for (let tx = 0; tx < 24; tx++) {
    const draw = ty < 4 ? G.drawAcademyWall : G.drawAcademyFloor;
    draw(ctx, tx * 16, ty * 16, tx, ty);
  }
  for (const x of [24, 144, 264]) {
    p(x, 26, 96, 39, '#423b33');
    p(x + 6, 16, 84, 48, '#554b40'); p(x + 17, 9, 62, 48, '#5f5549');
    p(x + 28, 5, 40, 49, '#665b4d');
    p(x + 9, 29, 78, 35, '#241f1a');
    p(x + 15, 20, 66, 44, '#29231d'); p(x + 23, 14, 50, 50, '#29231d');
    p(x + 32, 11, 32, 53, '#29231d');
    p(x + 16, 19, 9, 1, '#897963'); p(x + 32, 10, 32, 1, '#8d7d66');
    p(x + 71, 19, 10, 1, '#897963'); p(x + 80, 28, 7, 1, '#897963');
    p(x + 17, 32, 62, 32, '#3b332b'); p(x + 25, 27, 46, 7, '#352d25');
    p(x + 42, 25, 12, 2, '#302921');
    p(x + 17, 32, 2, 31, '#4d4133'); p(x + 77, 32, 2, 31, '#28231f');
    p(x + 19, 40, 58, 1, '#2d2721'); p(x + 19, 53, 58, 1, '#2d2721');
    p(x + 25, 41, 1, 12, '#2d2721'); p(x + 55, 32, 1, 8, '#2d2721');
    p(x + 37, 54, 1, 7, '#2d2721');
    for (const [dx, dy, w, h] of [[29, 6, 1, 5], [47, 5, 2, 5], [66, 6, 1, 6],
      [17, 13, 5, 1], [74, 13, 5, 1], [9, 24, 5, 1], [82, 24, 5, 1]]) {
      p(x + dx, dy, w, h, '#484034');
    }
  }
  p(0, 61, VW, 2, '#8a7964'); p(0, 63, VW, 4, '#493e32');
  p(0, 67, VW, 2, '#322a23'); p(0, 69, VW, 3, 'rgba(31,25,22,.48)');
  p(0, 72, VW, 3, 'rgba(31,25,22,.21)'); p(0, 75, VW, 2, 'rgba(31,25,22,.09)');
  for (const x of [15, 133, 253, 370]) {
    p(x - 4, 3, 14, 64, '#302a24'); p(x - 2, 6, 10, 58, '#655a4b');
    p(x - 1, 6, 2, 56, '#817360'); p(x + 4, 6, 3, 58, '#544b40');
    for (const y of [17, 35, 52]) p(x - 2, y, 10, 1, '#483f35');
    p(x - 5, 62, 16, 5, '#39332c'); p(x - 4, 62, 14, 1, '#9a886d');
    G.academyShadow(ctx, x + 3, 68, 17, 4);
  }
  for (let i = 0; i < 7; i++) {
    const x = 22 + i * 53, y = 86 + Math.floor(G.hash(i, 4) * 70);
    p(x + 1, y + 2, 11, 5, '#484138'); p(x, y + 1, 10, 4, '#a4977e');
    p(x + 1, y, 8, 1, '#b6a78b'); p(x + 2, y + 2, 5, 1, '#827660');
  }
});

function spiritAt(x, y, s, t) {
  G.academyShadow(cx, x + 2, y + 15 * s, 17 * s, 2 * s);
  y += G.RM ? 0 : Math.round(Math.sin(t * 2.4) * s);
  const p = (dx, dy, w, h, color) => b(x + dx * s, y + dy * s, w * s, h * s, color);
  G.academyGlow(cx, x, y + 2, 25 * s, .23);
  bookParticles(t, x, y + 9, 6 * s, 9);
  p(-8, -9, 16, 19, '#322620'); p(-10, -7, 20, 15, '#392b24');
  p(-7, -8, 16, 3, '#b99e76'); p(-6, -9, 14, 1, '#e8d5ad');
  p(-6, -8, 15, 1, '#f0dfb8'); p(-5, -7, 13, 1, '#ccba93');
  p(-7, -6, 16, 13, '#895147'); p(-6, -4, 14, 9, '#9c5e4b');
  p(-9, -7, 3, 16, '#593b32'); p(-9, -6, 1, 13, '#ac805c');
  for (const dy of [-4, 4]) p(-9, dy, 3, 1, '#ca9d70');
  p(-6, -5, 13, 1, '#c49a71'); p(-6, 6, 13, 1, '#bd9166');
  p(8, -4, 1, 10, '#5e3b31');
  for (const ex of [-6, 6]) for (const dy of [-5, 5]) p(ex, dy, 2, 1, '#e4bf89');
  p(-6, 8, 14, 1, '#d3b990'); p(-5, 9, 12, 1, '#928268');
  p(2, 8, 2, 4, A.red); p(2, 8, 1, 3, '#be6c58');
  const blink = !G.RM && t % 3.2 > 3.05;
  for (const ex of [-5, 2]) {
    p(ex, -2, 4, 4, '#733e36');
    p(ex, -2, 4, blink ? 1 : 3, A.paper);
    if (!blink) {
      p(ex + 1, -1, 2, 2, '#36312d');
      p(ex + 1, -1, 1, 1, '#ae987a');
    }
  }
  p(-3, 2, 1, 1, '#c48063'); p(5, 2, 1, 1, '#c48063');
  p(-1, 3, 3, 1, '#4f302a'); p(0, 4, 2, 1, '#d5a582');
}

const arrivalCracks = [
  [[38, 39], [44, 42], [49, 42], [54, 47], [56, 53]],
  [[130, 13], [126, 22], [120, 24], [116, 31]],
  [[241, 54], [246, 50], [251, 50], [254, 43]],
  [[329, 94], [335, 93], [339, 89], [348, 87], [353, 82]]
];

function dungeon(t, big) {
  cx.drawImage(dungeonArt, 0, 0);
  for (const x of [78, 314]) {
    const flicker = G.academyFlicker(t, x);
    G.academyGlow(cx, x, 45, 76, .37 + flicker);
    G.academyGlow(cx, x, 38, 24, .29 + flicker);
    G.academyFlame(cx, x, 39, t, 2);
    G.academyMotes(cx, x, 71, t, 3);
  }
  const light = G.RM ? .31 : .30 + .11 * Math.sin(t * 2);
  cx.save(); cx.lineCap = 'round';
  for (const points of arrivalCracks) {
    cx.beginPath();
    points.forEach(([x, y], i) => i ? cx.lineTo(x + .5, y + .5) : cx.moveTo(x + .5, y + .5));
    cx.strokeStyle = '#302624'; cx.lineWidth = 2;
    cx.stroke();
    cx.strokeStyle = `rgba(194,158,133,${light})`; cx.lineWidth = 1;
    cx.stroke();
  }
  cx.restore();
  for (const [x, y, seed] of [[49, 76, 3], [243, 82, 5], [326, 112, 8]]) {
    const drift = G.RM ? 0 : Math.round(Math.sin(t * 1.65 + seed) * 2);
    G.academyShadow(cx, x + 4, y + 3, 7, 2);
    b(x + 2, y - 8 + drift, 6, 3, '#4d4238'); b(x + 3, y - 9 + drift, 4, 2, '#8b7b69');
  }
  if (big) spiritAt(VW / 2, VH / 2 - 10, 4, t);
  else {
    G.academyShadow(cx, 128, 154, 24, 5);
    hero(110, 113, 3, 0);
    spiritAt(270, 112, 2, t);
  }
}

const chapterArt = {
  friction(ctx, p) {
    p(8, 34, 50, 10, '#2b353b'); p(8, 33, 50, 8, '#688ba0');
    p(8, 33, 50, 1, '#c2d7dc'); p(10, 38, 13, 1, '#8baebf'); p(40, 36, 12, 1, '#a0c0cd');
    p(14, 41, 43, 1, '#48606e');
    G.academyShadow(ctx, 30, 36, 23, 4);
    p(23, 16, 14, 23, '#37413e'); p(19, 20, 22, 14, '#37413e');
    p(23, 19, 14, 17, '#879890'); p(21, 22, 18, 9, '#9caba0');
    p(24, 18, 10, 3, '#c2c9b8'); p(22, 21, 4, 5, '#cbd0c0');
    p(33, 25, 6, 8, '#667b74'); p(27, 33, 11, 3, '#52635c');
    p(26, 26, 3, 1, '#758982'); p(31, 22, 2, 1, '#b1beb0');
  },
  gravity(ctx, p) {
    p(8, 36, 49, 9, '#30332d'); p(10, 35, 45, 3, '#9b8d75'); p(12, 39, 41, 5, '#51493b');
    for (const x of [20, 36, 48]) p(x, 38, 1, 6, '#38392f');
    G.academyGlow(ctx, 33, 25, 22, .22);
    p(30, 11, 7, 24, '#414940'); p(25, 18, 15, 11, '#727d70');
    p(28, 15, 11, 16, '#a0a994'); p(31, 11, 4, 21, '#d5d4b9');
    p(28, 19, 4, 9, '#eee5c9'); p(34, 17, 5, 10, '#a7ad98'); p(34, 27, 3, 5, '#7d8a7d');
    for (const [x, y] of [[19, 23], [45, 17], [48, 30]]) {
      p(x, y, 4, 2, '#796e5c'); p(x, y, 2, 1, '#ac9c82');
    }
  },
  lever(ctx, p) {
    G.academyShadow(ctx, 33, 41, 41, 4);
    p(23, 38, 20, 4, '#332b23'); p(29, 33, 8, 5, '#a58a65');
    p(31, 28, 4, 5, '#bca17b'); p(32, 30, 2, 2, '#554333');
    for (let i = 0; i < 5; i++) {
      p(9 + i * 9, 31 - i * 2, 10, 5, '#694c36'); p(9 + i * 9, 31 - i * 2, 10, 1, '#b68d60');
    }
    G.academyMetal(ctx, 12, 22, 12, 8, '#716750', '#b6a182');
    p(16, 19, 4, 3, '#a48d6b'); p(48, 24, 1, 9, '#c7b07f');
    G.academyMetal(ctx, 43, 33, 11, 7, '#7d6349', '#b49a76');
  },
  magnet(ctx, p) {
    G.academyShadow(ctx, 33, 41, 35, 4);
    p(17, 14, 33, 14, '#312b27'); p(17, 24, 12, 16, '#312b27'); p(38, 24, 12, 16, '#312b27');
    p(19, 16, 29, 10, '#765750'); p(19, 17, 9, 17, G.poleColors.N);
    p(39, 17, 9, 17, G.poleColors.S); p(33, 16, 15, 2, '#8da3ad'); p(19, 16, 12, 2, '#c18a79');
    p(19, 33, 9, 5, '#c1ada1'); p(39, 33, 9, 5, '#b0b6ad');
    p(30, 35, 2, 1, '#cfa996'); p(33, 38, 2, 1, '#c3c9b5'); p(36, 35, 2, 1, '#9caeac');
  },
  ohm(ctx, p) {
    G.academyGlow(ctx, 32, 23, 28, .34);
    G.academyMetal(ctx, 22, 30, 23, 13, '#695542', '#aa8b65');
    p(31, 29, 4, 7, '#9e805c'); p(28, 25, 10, 5, '#6d5940');
    p(24, 17, 18, 7, '#926b45'); p(27, 13, 12, 5, '#c59960');
    p(23, 19, 20, 4, A.amber); p(25, 21, 16, 3, A.paper);
    p(30, 35, 7, 3, '#dbc295'); p(32, 35, 3, 2, A.paper);
    p(9, 36, 13, 2, '#987150'); p(45, 36, 12, 2, '#987150');
  },
  combined(ctx, p) {
    ctx.save(); ctx.translate(12, 23); ctx.scale(.94, 1.32);
    paintOpenBook(p, 0, 0, true);
    ctx.restore();
    G.academyGlow(ctx, 33, 25, 24, .21);
    p(33, 13, 1, 7, A.amber); p(30, 16, 7, 1, A.amber);
    p(23, 15, 2, 1, A.brass); p(42, 11, 1, 2, A.paper);
  },
  orbit(ctx, p) {
    p(8, 10, 50, 34, '#292e31'); p(8, 10, 50, 1, '#998472');
    for (const [x, y] of [[13, 20], [17, 13], [32, 15], [45, 14], [53, 22], [53, 33], [14, 33], [38, 34]]) p(x, y, 1, 1, '#aaa497');
    p(22, 17, 11, 3, '#7e9ba6'); p(18, 20, 19, 10, '#557789'); p(22, 29, 11, 3, '#446273');
    p(20, 22, 9, 4, '#a1aa87'); p(22, 26, 5, 3, '#829777'); p(31, 22, 3, 3, '#758d76');
    p(42, 26, 6, 13, '#727e82'); p(43, 24, 4, 3, '#c08971'); p(44, 22, 2, 3, '#c08971');
    p(43, 27, 3, 9, '#ded8c5'); p(44, 29, 2, 3, '#5c8294'); p(40, 35, 3, 4, '#a06454');
    p(47, 35, 3, 4, '#a06454'); p(44, 39, 2, 3, '#deae73');
  }
};

G.drawChapterArt = (canvas, kind) => {
  const ctx = canvas.getContext('2d');
  const p = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  chapterArt[kind](ctx, p);
};

const SC = [
  { who: '', text: 'Вечер перед контрольной по физике. Ты — обычный семиклассник, и уже третий час смотришь в учебник.', draw: t => bedroom(t, false) },
  { who: 'Ты', text: '«Трение, гравитация, рычаги… Зачем мне это вообще? Где это пригодится в жизни?»', draw: t => { bedroom(t, false); thought(t); } },
  { who: '', text: 'Ты захлопываешь книгу. И вдруг обложка начинает светиться, а страницы шелестят сами собой…', draw: t => bedroom(t, true, true) },
  { who: '', text: 'Учебник распахивается и затягивает тебя внутрь! Мимо пролетают формулы, стрелки и чертежи.', draw: vortex, cue: 'transform', music: 'dungeon' },
  { who: '', text: 'Ты приходишь в себя на холодном каменном полу. Вокруг подземелье из страниц учебника. По стенам ползут фиолетовые трещины, камни висят в воздухе.', draw: t => dungeon(t, false), music: 'dungeon' },
  { who: 'Учебник', text: 'Ну здравствуй. Я твой учебник. Да, тот самый, который ты захлопнул. Ты так громко спросил «зачем мне это», что все формулы обиделись и сбежали.', draw: t => dungeon(t, true) },
  { who: 'Учебник', text: 'Без законов мой мир рассыпается. Ты же собирался выучить физику? Вот и учи: верни законы на место — и я отпущу тебя домой. Но сначала пара вопросов: что ты знаешь уже сейчас?', draw: t => dungeon(t, true) }
];

const md = G.$('modal');
let S = null;
G.story = {
  play(done, scenes) {
    S = { i: 0, t: 0, n: 0, shown: -1, done, sc: scenes || SC };
    G.S.phase = 'cut'; G.playing = false; G.ui = { t: 'cut' }; G.music.play('story'); document.body.classList.add('incut');
    md.className = 'on dlg';
    md.innerHTML = '<div class="box cut"><button class="skip" id="skipCut">Пропустить &gt;&gt;</button><div class="who"></div><p class="say"></p><span class="next">E — дальше</span></div>';
    G.$('skipCut').onclick = e => { e.stopPropagation(); G.au(); G.story.end(); };
    show();
  },
  next() {
    if (!S) return;
    const full = S.sc[S.i].text.length;
    if (S.n < full) { S.n = full; return; }
    if (S.i >= S.sc.length - 1) return G.story.end();
    S.i++; S.t = 0; S.n = 0; if (!S.sc[S.i].cue) G.sfx.page(); show();
  },
  end() { if (!S) return; const d = S.done; S = null; G.closeUI(); document.body.classList.remove('incut'); d && d(); },
  frame(dt) {
    if (!S) return;
    S.t += dt; S.n = Math.min(S.sc[S.i].text.length, S.n + dt * 42);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = '#211f1b'; cx.fillRect(0, 0, G.CW, G.CH);
    cx.translate(G.OX, G.OY); cx.save(); cx.beginPath(); cx.rect(0, 0, VW, VH); cx.clip();
    S.sc[S.i].draw(S.t);
    const f = Math.max(0, 1 - S.t * 3); if (f) { cx.fillStyle = `rgba(33,31,27,${f})`; cx.fillRect(0, 0, VW, VH); }
    cx.restore(); cx.setTransform(1, 0, 0, 1, 0, 0);
    const n = S.n | 0; if (n !== S.shown) { S.shown = n; const say = md.querySelector('.say'); if (say) say.textContent = S.sc[S.i].text.slice(0, n); }
  }
};
// Концовка: законы вернулись, учебник отпускает героя домой — та же комната, что во вступлении. Можно пропустить.
G.story.ending = [
  { who: 'Учебник', text: 'Все законы снова на своих страницах, и мир больше не рассыпается. Спасибо! Обещал отпустить — отпускаю.', mood: 'joy', draw: t => dungeon(t, true) },
  { who: '', text: 'Страницы шелестят, свет вспыхивает… и ты снова за своим столом. На часах всё те же 23:00.', draw: t => bedroom(t, false, true), cue: 'transform' },
  { who: 'Ты', text: '«Песок на льду, рычаг, магнит на холодильнике, ток в лампе… Вот где это пригодится». Осталась последняя проверка — вопросы на те же темы, что и в начале.', draw: t => bedroom(t, false) }
];

function show() {
  const sc = S.sc[S.i];
  // The last three scenes take place in the academy.
  md.classList.toggle('academy-arrival', S.sc === SC && S.i >= SC.length - 3);
  md.querySelector('.who').textContent = sc.who;
  const box = md.querySelector('.box'), old = box.querySelector('.face'); if (old) old.remove(); box.classList.remove('has-face');
  G.faceBox(box, sc.who, sc.text, sc.mood);
  md.querySelector('.say').textContent = '';
  S.shown = -1;
  if (sc.music) G.music.play(sc.music);
  if (sc.cue) G.sfx[sc.cue]();
}
}
