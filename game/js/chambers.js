// Painted on the existing map canvas. Tile data remains the sole source of geometry.
{
const { brush, masonry, arch, banner, atom, floor } = G.academyArt;
const { cx, hash, RM } = G;
const paint = brush(cx);
const gold = '#e7af61', shadow = '#1b2031';
const palettes = {
  lever: ['#4c302c','#773f31','#814735','#844e38','#704031','#734333'],
  magnet: ['#263c36','#405b47','#486448','#415b41','#385245','#495f42'],
  ohm: ['#253349','#435675','#3e526b','#445d74','#3c5068','#394863'],
  exam: ['#363444','#565364','#615865','#514e5c','#565360','#635962'],
  orbit: ['#192643','#31436b','#354875','#3d507c','#33476d','#38476d']
};

function foliage(p, x, y, width, autumn = false) {
  const leaves = autumn ? ['#693343','#a2453c','#c06140','#ec9456'] : ['#254335','#547143','#839049','#b8ac56'];
  for (let i = 0; i < width; i += 3) {
    const length = 3 + hash(x + i,y) * 18;
    p(x+i,y,1,Math.floor(length),'#493833');
    for (let j = 0; j < length; j += 3) {
      const tone = Math.floor(hash(i,j+y)*3);
      const dx = x + i + (j % 2 ? -2 : 0);
      p(dx,y+j,3,2,leaves[tone]);
      p(dx+1,y+j+2,1,1,leaves[tone+1]);
    }
  }
}

function disk(p,x,y,r,color) {
  for (let j = -r; j <= r; j++) {
    const w = Math.floor(Math.sqrt(r*r-j*j));
    p(x-w,y+j,w*2+1,1,color);
  }
}

function wheel(p,x,y,r,angle) {
  const rim = '#b77841';
  disk(p,x,y,r+1,'#311f22');
  disk(p,x,y,r,rim);
  disk(p,x,y,r-2,'#412d2d');
  for (let i = 0; i < 16; i++) {
    const a = angle + i*Math.PI/8, dx = Math.cos(a), dy = Math.sin(a);
    p(x+dx*(r+1)-1,y+dy*(r+1)-1,3,3,rim);
    if (i%2 === 0) for (let k=2; k<r; k++) p(x+dx*k,y+dy*k,2,2,'#915235');
  }
  disk(p,x,y,3,gold);
  p(x-1,y-1,3,3,'#553431');
}

// Keep the masonry outside the room clipped even at non-tile viewport offsets.
function surround(ctx, p, face) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-G.OX,-G.OY,G.CW,G.CH);
  ctx.rect(0,0,384,224);
  ctx.clip('evenodd');
  for (let y=-G.OY; y<224+G.OY; y+=12) {
    for (let x=-G.OX; x<384+G.OX; x+=24) {
      if (x<0 || x+24>384 || y<0 || y+12>224) masonry(p,x,y,24,12,face);
    }
  }
  p(-G.OX,-G.OY,G.CW,G.CH,'#0b10235c');
  ctx.restore();
}

function observatory(ctx) {
  const p = brush(ctx);
  ctx.save(); ctx.beginPath(); ctx.rect(0,0,384,224); ctx.clip();
  const sky = ctx.createLinearGradient(0,16,0,224);
  sky.addColorStop(0,'#283260'); sky.addColorStop(.4,'#607fc1');
  sky.addColorStop(.73,'#425d91'); sky.addColorStop(1,'#161932');
  p(0,0,384,224,sky);
  for (let i=0;i<105;i++) p(hash(i,7)*380,hash(9,i)*130,1,1,'#cce1ff96');
  const halo = ctx.createRadialGradient(261,54,12,261,54,60);
  halo.addColorStop(0,'#c2d8ff99'); halo.addColorStop(1,'#aec9ff00');
  p(197,0,128,115,halo);
  disk(p,261,54,19,'#ffebcc');
  for (const [x,y] of [[251,47],[272,58],[257,65]]) disk(p,x,y,3,'#f4dabb');
  // A distant skyline behind two successive tiers of broken aqueducts.
  for (let i=0;i<35;i++) {
    const x = i*11, y = 65 + hash(i,17)*90;
    p(x,y,14,155,'#394e82');
    p(x-1,y,16,3,'#354b7d');
    for (let k=0;k<3;k++) p(x+k*5,y-3,3,4,'#394e82');
    p(x+5,y+8,2,6,'#253865');
  }
  for (const [x,y,r,color] of [[60,25,43,'#303d71'],[244,9,58,'#2b396a'],[325,21,36,'#303d71'],[36,120,54,'#26315a'],[146,116,54,'#293965'],[266,147,45,'#28335b']]) {
    for (let i=-r;i<=r;i++) {
      const depth = Math.round(r-Math.sqrt(r*r-i*i));
      p(x+i,y,1,9+depth,color);
    }
    for (const dx of [-r,r]) {
      p(x+dx-5,y,11,224-y,color);
      p(x+dx-7,y+r-7,15,5,color);
      p(x+dx-4,y+r,2,224-y-r,'#17224455');
    }
  }
  const abyss=ctx.createLinearGradient(0,163,0,224);
  abyss.addColorStop(0,'#13183500'); abyss.addColorStop(1,'#11142ef5');
  p(0,163,384,61,abyss);
  for (const x of [0,368]) for (let y=0;y<224;y+=12) masonry(p,x,y,16,12,'#505078');
  for (let x=0;x<384;x+=24) masonry(p,x,0,24,16,'#484869');
  for (const x of [84,190,341]) {
    p(x-8,14,17,37,'#223660');
    p(x-8,14,1,37,gold); p(x+8,14,1,37,gold);
    disk(p,x,36,5,gold); disk(p,x+2,34,5,'#223660');
    p(x-5,47,11,1,gold);
  }
  for (const x of [10,46,306,347]) foliage(p,x,13,27,true);
  foliage(p,2,113,20,true);
  ctx.restore();
  surround(ctx,p,'#34355a');
}

function gravity(R,g) {
  const crystal=R.items[0];
  if (!crystal.taken) {
    const y=crystal.y-8+(RM ? 0 : Math.round(2*Math.sin(G.time*3)));
    for (let j=-7;j<=7;j++) {
      const w=Math.floor((7-Math.abs(j))*.6);
      paint(crystal.x-w,y+j,w+1,1,'#a8eeff');
      paint(crystal.x+1,y+j,w,1,'#658ee9');
      paint(crystal.x,y+j,1,1,'#fffaff');
    }
  }
  if (RM) return;
  for (let i=0;i<14;i++) {
    const age=(G.time*.13+hash(i,31))%1;
    const distance=age*age*Math.min(74,12+g*4);
    paint(23+hash(i,8)*330+Math.sin(i+age*8)*4,17+distance,2,1,'#f2a15e');
  }
}

function decorate(ctx) {
  const p=brush(ctx), law=G.room.law || 'exam';
  const [joint,...faces]=palettes[law];
  // Preserve all equipment tiles, pits, wall props and collision-dependent artwork.
  ctx.save(); ctx.beginPath();
  G.room.map.forEach((row,y)=>[...row].forEach((tile,x)=>{
    if ('.LPAJG'.includes(tile)) ctx.rect(x*16,y*16,16,16);
  }));
  ctx.clip();
  floor(p,faces,joint);
  if (law==='lever') {
    for (let y=72;y<208;y+=8) {
      p(32,y,320,1,'#40262988');
      p(32,y+1,320,1,'#db966431');
      for (let i=0;i<15;i++) p(34+hash(y,i)*304,y+3+i%4,7,1,'#421e2466');
    }
    for (const x of [31,350]) p(x,64,3,144,'#c48152');
  }
  ctx.restore();
  surround(ctx,p,joint);
  G.room.map.forEach((row,y)=>[...row].forEach((tile,x)=>{
    if (!'#TB'.includes(tile)) return;
    const face=faces[(x+y)%faces.length];
    masonry(p,x*16,y*16,16,9,face);
    masonry(p,x*16,y*16+8,16,8,face);
    if (tile==='B') banner(p,x*16+8,1,18);
  }));
  // Recesses behind the wall sconces, under the animated flames.
  for (const y of [0,208]) for (const x of [88,264]) {
    p(x-6,y,12,15,shadow);
    p(x-4,y+1,8,13,'#893f27');
    for (const dy of [1,11]) p(x-5,y+dy,10,2,gold);
    G.academyGlow(ctx,x,y+6,46,.33);
  }
  arch(p,176,16,16);
  for (const x of [8,376]) for (const y of [32,96,160]) masonry(p,x-9,y,18,6,'#847469');
  if (law==='lever') workshop(p);
  if (law==='magnet') foundry(p);
  if (law==='ohm') station(p,ctx);
  if (law==='exam') hall(p);
  if (law==='orbit') launchpad(p);
}

function workshop(p) {
  for (const x of [4,369]) {
    p(x,16,10,192,'#452726'); p(x+2,16,6,192,'#99543b');
    for (let y=21;y<202;y+=32) masonry(p,x-2,y,14,6,'#b97946');
  }
  for (const x of [40,277,333]) {
    p(x,32,2,31,'#a47343');
    for (let i=34;i<61;i+=4) p(x-1,i,4,2,'#62412c');
  }
  for (const x of [51,286]) {
    p(x,180,44,19,'#321e20'); p(x+1,180,42,16,'#925135');
    p(x+1,180,42,2,'#d59056');
    p(x+5,182,21,12,'#e7bd83');
    for (let i=0;i<15;i++) p(x+8+i,191-Math.floor(i/3),1,1,'#734635');
    p(x+15,189,2,4,'#734635');
    for (let i=0;i<3;i++) {
      p(x+30+i*4,186,1,8,'#422522'); p(x+29+i*4,184,3,4,'#bbc0b4');
    }
  }
}

function foundry(p) {
  for (const [x,y,w,h] of [[80,16,32,64],[192,16,16,48],[192,80,16,48],[16,128,80,16],[112,128,256,16]]) {
    p(x+2,y+2,w-4,h-4,'#1d3430');
    for (let i=4;i<w-2;i+=6) p(x+i,y+2,2,h-4,'#647974');
    for (let i=3;i<h-2;i+=7) p(x+2,y+i,w-4,1,'#947354');
    for (let i=2;i<w-1;i+=14) p(x+i,y+1,2,2,gold);
  }
  for (const x of [25,81,188,279,331]) foliage(p,x,13,22);
  foliage(p,248,140,25);
  for (const x of [8,376]) banner(p,x,55,37);
  for (const x of [40,305]) {
    p(x,129,17,11,shadow);
    p(x+1,130,7,9,'#af4241'); p(x+9,130,7,9,'#37679a');
    for (const dx of [2,10]) p(x+dx,131,5,1,'#f8d494');
  }
}

function station(p,ctx) {
  const depth=ctx.createLinearGradient(0,64,0,160);
  depth.addColorStop(0,'#334866'); depth.addColorStop(.55,'#111c34'); depth.addColorStop(1,'#243451');
  p(16,64,352,96,depth);
  for (const x of [8,48,247,305]) {
    p(x+16,64,19,96,'#182539'); p(x+18,64,3,96,'#394358');
    for (let y=0;y<96;y+=14) p(x+16,y+64,19,2,'#0d172b');
  }
  for (const y of [64,156]) {
    p(16,y,352,4,shadow); p(16,y,352,1,'#b68960');
    for (let x=20;x<368;x+=12) p(x,y+2,2,1,'#cb985d');
  }
  for (const x of [32,64,288,320]) {
    p(x-9,30,20,29,'#172438'); p(x-6,28,14,30,'#46556c');
    for (let j=0;j<6;j++) {
      p(x-8,32+j*4,18,3,'#9f5033'); p(x-7,32+j*4,15,1,'#e5a563');
    }
    p(x-4,24,10,5,'#859fb7'); p(x-3,24,4,4,'#d2ebed');
  }
  for (const x of [8,376]) {
    p(x-3,20,6,184,'#8c432d'); p(x-2,20,2,184,'#dd8850');
    for (let y=25;y<204;y+=19) masonry(p,x-6,y,12,6,'#95623f');
  }
}

function hall(p) {
  for (const x of [23,335]) {
    p(x,64,26,144,'#722d40');
    for (const dx of [2,23]) p(x+dx,64,1,144,gold);
    for (const y of [87,132,186]) atom(p,x+13,y,8,'#c58b53');
  }
  for (const x of [9,376,138,213]) banner(p,x,-5,34);
  for (const x of [72,280]) arch(p,x,22,16);
  for (const y of [80,121,154,179]) p(52,y,280,1,'#ddbd844d');
  for (const x of [145,199]) {
    masonry(p,x,1,10,27,'#8e7862'); p(x+4,2,2,22,gold);
  }
  atom(p,177,138,14,'#d6be8c50');
}

function launchpad(p) {
  for (const x of [8,376]) banner(p,x,72,44);
  for (const x of [53,319]) {
    disk(p,x,162,22,'#17243a');
    disk(p,x,162,21,'#b98651');
    disk(p,x,162,20,'#26365b');
    for (let i=0;i<24;i++) {
      const a=i*Math.PI/12;
      p(x+18*Math.cos(a),162+18*Math.sin(a),1,1,gold);
    }
  }
  for (const x of [53,319]) atom(p,x,162,19,'#b1c9e44d');
  for (const x of [104,243]) banner(p,x,2,26);
  p(141,169,55,9,shadow); p(142,169,53,2,gold);
  for (let i=0;i<9;i++) p(143+i*6,173,3,3,'#ae693d');
  p(207,141,20,17,shadow); p(209,143,16,9,'#436688');
  for (let i=0;i<12;i++) p(211+i,147+2*Math.sin(i),1,1,'#97e5fa');
  for (const x of [18,357]) for (let y=34;y<112;y+=15) masonry(p,x,y,10,14,'#af7951');
}

const weightSlots = new WeakMap();
function gears(R) {
  for (const weight of R.w) {
    if (!RM && weight.slot && weightSlots.get(weight) === 0) {
      G.burst(weight.x,weight.y,6,['#e1ae79','#bc8552'],16,35,5);
    }
    weightSlots.set(weight,weight.slot);
  }
  const a=RM ? 0 : R.lift*2;
  wheel(paint,67,46,13,a);
  wheel(paint,91,46,8,-a*1.5);
  wheel(paint,308,47,13,-a);
  for (const x of [152,214]) {
    paint(x+2*Math.cos(a),67+2*Math.sin(a),2,2,gold);
  }
}

function sky(ctx,w,h) {
  const p=brush(ctx);
  const cloud=ctx.createLinearGradient(0,0,w,h);
  ['#101831','#28386c','#524d86','#223866','#121b39'].forEach((color,i)=>cloud.addColorStop(i/4,color));
  p(0,0,w,h,cloud);
  for (let i=0;i<800;i++) {
    const x=hash(i,43)*w, y=h*.5+Math.sin(x/54)*18+(hash(12,i)-.5)*hash(i,21)*62;
    p(x,y,1,1,i%12 ? '#abc8fe42' : '#ffe2b8');
  }
}
G.chambers={ decorate, gravity, observatory, gears, sky };
}
