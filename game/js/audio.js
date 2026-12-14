/* Recorded sound with a shared mixer and continuous cues driven by the room state. */
{
const assets = new URL('../assets/audio/', document.currentScript.src);
const tracks = {
  menu: ['music/menu.mp3', .57],
  story: ['music/story.ogg', .82],
  dungeon: ['music/dungeon.ogg', .22],
  space: ['music/space.ogg', 1]
};
const beds = {
  fire: ['ambience/fire.wav', .78],
  air: ['ambience/dungeon.ogg', .32]
};
const samples = {
  'ui-tick': .35, 'ui-click': .55, 'paper-1': .32, 'paper-2': .50, 'paper-3': .50,
  cloth: .55, 'stone-impact': .83, creak: .53, wood: .60, metal: .56, lock: .66, spring: .60,
  'stone-1': .45, 'stone-2': .45, 'stone-3': .45, 'sand-1': .48, 'sand-2': .48, 'sand-3': .48
};
const levels = { music: .32, ambience: .14, world: .56, ui: .39 };
const M = G.music = { on: true, track: null };
try { M.on = localStorage.getItem('paragraf-music') !== 'off'; } catch {}
let ac, buses, noiseBuffer, unlocked = false;
let seed = 248527;
const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
const unit = n => Math.min(1, Math.max(0, n));
const ready = () => ac && ac.state === 'running' && !document.hidden;
const decoded = new Map(), pending = new Map(), layers = new Map(), tails = new Map();
const shortVoices = new Set();

async function decode(file) {
  const packed = G.SFX_DATA && G.SFX_DATA[file];
  if (packed) { const bin = atob(packed), bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); return ac.decodeAudioData(bytes.buffer); }
  const response = await fetch(new URL(file, assets));
  if (!response.ok) throw new Error(file + ' · ' + response.status);
  return ac.decodeAudioData(await response.arrayBuffer());
}
function ramp(param, value, speed = .06) {
  param.setTargetAtTime(value, ac.currentTime, speed);
}
function output(bus, value) {
  const node = ac.createGain();
  node.gain.value = value;
  node.connect(buses[bus]);
  return node;
}
function makeMixer() {
  ac = new (window.AudioContext || window.webkitAudioContext)();
  const master = ac.createGain(), limiter = ac.createDynamicsCompressor();
  master.gain.value = .88;
  limiter.threshold.value = -13; limiter.knee.value = 12; limiter.ratio.value = 4;
  limiter.attack.value = .006; limiter.release.value = .22;
  master.connect(limiter).connect(ac.destination);
  buses = {};
  for (const [name, level] of Object.entries(levels)) {
    const node = buses[name] = ac.createGain();
    node.gain.value = name === 'music' && !M.on ? 0 : level;
    node.connect(master);
  }
  noiseBuffer = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = random() * 2 - 1;
  for (const name of Object.keys(samples)) {
    decode('sfx/' + name + '.ogg').then(buffer => decoded.set(name, buffer)).catch(() => {});
  }
}
let resume;
G.au = () => {
  if (!unlocked || document.hidden) return null;
  if (!ac) {
    try { makeMixer(); } catch { return null; }
  }
  if (ac.state !== 'running' && !resume) {
    resume = ac.resume().catch(() => {}).finally(() => { resume = null; });
  }
  return ac;
};
function unlock(event) {
  if (!event.isTrusted || event.metaKey || event.ctrlKey || event.altKey) return;
  // Touch activation arrives on release. A premature resume can stay pending.
  if (navigator.userActivation?.isActive === false || (event.type === 'pointerdown' && event.pointerType === 'touch')) return;
  unlocked = true;
  G.au();
}
document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
document.addEventListener('pointerup', unlock, { capture: true, passive: true });
document.addEventListener('touchend', unlock, { capture: true, passive: true });
document.addEventListener('keydown', unlock, true);
document.addEventListener('click', unlock, true);
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) {
    for (const voice of shortVoices) voice.stop();
    stopMechanisms(true);
    ac.suspend().catch(() => {});
  } else G.au();
});

function oneShot(source, last, start, stop, ...nodes) {
  if (shortVoices.size >= 16) {
    const oldest = shortVoices.values().next().value;
    shortVoices.delete(oldest);
    oldest.stop();
  }
  shortVoices.add(source);
  source.onended = () => {
    shortVoices.delete(source);
    source.disconnect();
    last.disconnect();
    for (const node of nodes) node.disconnect();
  };
  source.start(start);
  source.stop(stop);
}
function tone(hz, length, level, end = hz, delay = 0, bus = 'world', shape = 'sine') {
  if (!ready()) return;
  const start = ac.currentTime + delay, endTime = start + length;
  const source = ac.createOscillator(), gain = output(bus, .0001);
  source.type = shape;
  source.frequency.setValueAtTime(hz, start);
  source.frequency.exponentialRampToValueAtTime(end, endTime);
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.linearRampToValueAtTime(level, start + Math.min(.026, length * .23));
  gain.gain.exponentialRampToValueAtTime(.0001, endTime);
  source.connect(gain);
  oneShot(source, gain, start, endTime);
}
function noise(length, level, hz, bus = 'world', type = 'bandpass', delay = 0) {
  if (!ready()) return;
  const source = ac.createBufferSource(), filter = ac.createBiquadFilter(), gain = output(bus, .0001);
  source.buffer = noiseBuffer;
  filter.type = type; filter.frequency.value = hz;
  const start = ac.currentTime + delay;
  gain.gain.setValueAtTime(.0001, start);
  gain.gain.linearRampToValueAtTime(level, start + Math.min(.023, length * .2));
  gain.gain.exponentialRampToValueAtTime(.0001, start + length);
  source.connect(filter).connect(gain);
  oneShot(source, gain, start, start + length, filter);
}
function sample(name, amount = 1, rate = 1, bus = 'world', limit = Infinity, delay = 0) {
  if (!ready()) return false;
  const buffer = decoded.get(name);
  if (!buffer) return false;
  const source = ac.createBufferSource(), gain = output(bus, samples[name] * amount * (.93 + random() * .14));
  const start = ac.currentTime + delay, end = start + Math.min(limit, buffer.duration / rate);
  source.buffer = buffer;
  source.playbackRate.value = rate;
  gain.gain.setValueAtTime(gain.gain.value, start);
  gain.gain.setValueAtTime(gain.gain.value, Math.max(start, end - .02));
  gain.gain.linearRampToValueAtTime(0, end);
  source.connect(gain);
  oneShot(source, gain, start, end);
  return true;
}

const variation = (name, count) => {
  let last = -1;
  return () => {
    last = (last + 1 + Math.floor(random() * (count - 1))) % count;
    return name + '-' + (last + 1);
  };
};
const nextPaper = variation('paper', 3), nextStone = variation('stone', 3), nextSand = variation('sand', 3);
let lastPaper = -Infinity, lastClick = -Infinity;
function click() {
  if (resume && !ready() && !document.hidden) { resume.then(click); return; }
  if (!ready() || ac.currentTime - lastClick < .085) return;
  lastClick = ac.currentTime;
  if (!sample('ui-click', .55, .92, 'ui', .105)) noise(.085, .20, 690, 'ui');
  tone(320, .097, .052, 240, .012, 'ui');
}
function paper(delay = 0) {
  if (!ready()) return;
  const start = ac.currentTime + delay;
  if (start - lastPaper < .18) return;
  lastPaper = start;
  if (!sample(nextPaper(), .8, .96 + random() * .1, 'ui', .42, delay)) noise(.26, .27, 1900, 'ui', 'bandpass', delay);
}
function material(name, amount, hz, length = .30) {
  if (!sample(name, amount, .93 + random() * .14, 'world', length)) noise(length * .72, amount * .30, hz);
}
function chord(notes, length, level, gap, bus = 'world', start = 0) {
  notes.forEach((hz, i) => tone(hz, length, level, hz, start + i * gap, bus, i === 0 ? 'triangle' : 'sine'));
}
G.sfx = {
  blip: click,
  page: paper,
  pick: (kind) => material(kind === 'sand' ? 'cloth' : 'metal', .55, kind === 'sand' ? 950 : 600, .22),
  place: (mass = 1) => material('metal', .55 + .25 * unit(mass / 4), 520 - 75 * unit(mass / 4)),
  pour: () => { if (!sample(nextSand(), .72, .73, 'world', .25)) noise(.22, .24, 1100); },
  step: (surface = 'stone', amount = 1) => {
    const next = surface === 'sand' ? nextSand : nextStone;
    const gain = (G.P?.running ? .60 : .46) * amount;
    if (!sample(next(), gain, .92 + random() * .16, 'world', .25)) noise(.09, gain * .29, 430);
  },
  land: speed => material('stone-impact', .36 + .50 * unit(speed / 12), 410),
  pebble: proximity => material('stone-impact', .17 * proximity, 500, .14),
  run: () => material('spring', .72, 540),
  plate: () => material('metal', .72, 490, .35),
  door: () => material('lock', .78, 390, .46),
  roll: () => material('metal', .27, 380, .15),
  creak: () => material('creak', .57, 410, .52),
  snap: () => material('wood', .63, 680, .2),
  crash: () => { material('stone-impact', 1, 280, .48); tone(68, .31, .20, 40); },
  fail: () => chord([220, 196], .24, .085, .075),
  win: () => chord([392, 523.25, 659.25], .39, .102, .115),
  chime: () => chord([587.33, 783.99], .44, .095, .085),
  assessment: () => chord([392, 523.25, 659.25], .36, .083, .11, 'ui', .12),
  rise: () => { material('wood', .75, 430); tone(110, .24, .11, 84); },
  ignition: () => { noise(.22, .33, 430); tone(66, .38, .16, 42, 0, 'world', 'triangle'); },
  zap: () => { noise(.23, .39, 1900); tone(350, .19, .14, 72, 0, 'world', 'triangle'); G.shake(4, .4); },
  gravity: up => { tone(up ? 493.88 : 659.25, .35, .11, up ? 659.25 : 493.88); tone(987.77, .23, .055, 783.99, .065); },
  jump: () => { noise(.16, .16, 1150); tone(145, .18, .066, 220); },
  polarity: north => chord(north ? [277.18, 415.3] : [415.3, 277.18], .21, .088, .09),
  magnet: on => tone(on ? 112 : 156, .22, .092, on ? 156 : 106, 0, 'world', 'triangle'),
  switch: () => material('wood', .57, 660, .16),
  lamp: () => { noise(.12, .15, 1800); tone(330, .26, .082, 440); },
  heat: () => tone(293.66, .42, .09, 246.94, 0, 'world', 'triangle'),
  transform: () => { noise(.72, .24, 1200, 'ui'); tone(147, .93, .11, 587.33, 0, 'ui'); tone(440, .69, .075, 880, .14, 'ui'); },
  formula: () => {
    material('lock', .70, 430, .29);
    tone(146.83, .73, .15, 440, .17);
    chord([392, 523.25, 659.25, 783.99], .56, .13, .14, 'world', .49);
    paper(1.12);
  }
};

const fallbackChords = {
  menu: [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]],
  story: [[41, 53, 57, 60], [38, 53, 57, 62], [46, 53, 58, 62], [48, 55, 60, 64]],
  dungeon: [[45, 57, 60, 64], [41, 53, 57, 64], [38, 50, 57, 60], [40, 52, 56, 62]],
  space: [[48, 60, 64, 71], [45, 57, 64, 67], [41, 57, 60, 64], [43, 55, 62, 67]]
};
function fallbackTrack(name) {
  const rate = 22050, bar = 3.4, chords = fallbackChords[name];
  const buffer = ac.createBuffer(1, Math.round(rate * bar * chords.length), rate);
  const data = buffer.getChannelData(0);
  chords.forEach((notes, i) => notes.forEach((midi, voice) => {
    const hz = 440 * 2 ** ((midi - 69) / 12), start = i * bar + voice * .33;
    const length = voice ? 2.6 : 3.2;
    for (let k = 0; k < rate * length; k++) {
      const t = k / rate, phase = 2 * Math.PI * hz * t;
      const swell = Math.min(1, t / (voice ? .045 : .43)) * (1 - t / length) ** 2;
      data[(Math.round(rate * start) + k) % data.length] += (Math.sin(phase) + .12 * Math.sin(2 * phase)) * swell * (voice ? .095 : .14);
    }
  }));
  return buffer;
}
function stopLayer(key, fade = 1.1) {
  const voice = layers.get(key);
  pending.delete(key);
  if (!voice) return;
  layers.delete(key);
  if (!voice.source) return;
  const older = tails.get(key);
  if (older) older.source.stop(ac.currentTime);
  tails.set(key, voice);
  voice.gain.gain.cancelScheduledValues(ac.currentTime);
  ramp(voice.gain.gain, 0, fade / 5);
  voice.source.stop(ac.currentTime + fade);
}
function layer(key, desired, files, bus) {
  if (!desired) { stopLayer(key); return; }
  if (layers.get(key)?.name === desired) { pending.delete(key); return; }
  if (pending.get(key)?.name === desired) return;
  const request = { name: desired };
  pending.set(key, request);
  const [file, gain] = files[desired];
  decode(file).catch(() => null).then(recording => {
    if (pending.get(key) !== request) return;
    const buffer = recording || (bus === 'music' ? fallbackTrack(desired) : null);
    stopLayer(key);
    if (!buffer) {
      layers.set(key, { name: desired });
      return;
    }
    const source = ac.createBufferSource(), fader = output(bus, 0);
    source.buffer = buffer; source.loop = true;
    if (recording && desired === 'menu') {
      source.loopStart = .12;
      const first = Math.round(recording.sampleRate * source.loopStart);
      const edge = Math.round(recording.sampleRate * .015);
      for (let channel = 0; channel < recording.numberOfChannels; channel++) {
        const pcm = recording.getChannelData(channel);
        for (let i = 0; i < edge; i++) {
          pcm[first + i] *= i / edge;
          pcm[pcm.length - 1 - i] *= i / edge;
        }
      }
    }
    source.connect(fader);
    source.onended = () => {
      if (tails.get(key)?.source === source) tails.delete(key);
      source.disconnect(); fader.disconnect();
    };
    layers.set(key, { name: desired, source, gain: fader });
    ramp(fader.gain, recording ? gain : .72, .23);
    source.start(0, source.loopStart);
  });
}
M.play = name => { M.track = name; };
M.toggle = () => {
  click();
  M.on = !M.on;
  try { localStorage.setItem('paragraf-music', M.on ? 'on' : 'off'); } catch {}
  if (buses) ramp(buses.music.gain, M.on ? levels.music : 0, .10);
  return M.on;
};

const mechanisms = {
  roll: ['noise', 'lowpass', 260],
  lever: ['noise', 'bandpass', 190],
  field: ['sine', 'lowpass', 260],
  scrape: ['noise', 'bandpass', 590],
  motor: ['triangle', 'lowpass', 340],
  rocket: ['noise', 'lowpass', 150]
};
const voices = new Map();
function mechanism(name, gain = 0, hz, color) {
  let voice = voices.get(name);
  if (!voice && !gain) return;
  if (!voice) {
    const [shape, type, cutoff] = mechanisms[name];
    const filter = ac.createBiquadFilter(), out = output('world', 0);
    filter.type = type; filter.frequency.value = cutoff; filter.Q.value = .65;
    const source = shape === 'noise' ? ac.createBufferSource() : ac.createOscillator();
    if (shape === 'noise') { source.buffer = noiseBuffer; source.loop = true; }
    else { source.type = shape; source.frequency.value = hz; }
    source.connect(filter).connect(out);
    source.start();
    voice = { source, filter, out, gain: 0 };
    voices.set(name, voice);
  }
  if (!gain && !voice.gain) return;
  if (hz && voice.source.frequency) ramp(voice.source.frequency, hz);
  if (color) ramp(voice.filter.frequency, color);
  ramp(voice.out.gain, gain, gain ? .055 : .09);
  voice.gain = gain;
}
function stopMechanisms(immediately = false) {
  for (const voice of voices.values()) {
    if (!immediately && !voice.gain) continue;
    voice.out.gain.cancelScheduledValues(ac.currentTime);
    if (immediately) voice.out.gain.setValueAtTime(0, ac.currentTime);
    else ramp(voice.out.gain, 0, .074);
    voice.gain = 0;
  }
}
let previousRoom, leverAngle, lightOn, wasHot, plate, nextUpdate = 0;
const silence = () => { if (ac) stopMechanisms(); nextUpdate = 0; };
G.audio = { silence, frame(dt) {
  if (!ready()) return;
  if (M.track) layer('music', M.track, tracks, 'music');
  const dungeon = M.track === 'dungeon';
  const torch = dungeon || M.track === 'menu' || (M.track === 'story' && G.S.phase === 'cut');
  layer('air', dungeon && 'air', beds, 'ambience');
  layer('fire', torch && 'fire', beds, 'ambience');
  const flame = layers.get('fire')?.gain;
  if (flame && (flame.inDungeon !== dungeon)) {
    flame.inDungeon = dungeon;
    ramp(flame.gain, dungeon ? beds.fire[1] : beds.fire[1] * .48, .24);
  }

  const R = G.R, law = G.room?.law, game = G.S.phase === 'play' && !G.fading;
  const active = game && G.playing && !G.ui && !G.book.isOpen() && !R?.solved;
  const demo = game && G.cine && G.ui?.t === 'cine';
  if (previousRoom !== R) {
    previousRoom = R;
    leverAngle = R?.ang; lightOn = false; wasHot = false; plate = false;
    silence();
  }
  if (!R || (!active && !demo)) { silence(); return; }
  nextUpdate += dt;
  if (nextUpdate < .033) return;
  const elapsed = nextUpdate;
  nextUpdate = 0;

  const ball = R.ball;
  if (ball && (R.sim || demo) && ball.phase === 'roll') {
    const speed = unit(Math.sqrt(Math.max(0, ball.v2)) / 5.5);
    const cell = Math.floor(ball.x);
    const roughness = unit((ball.cost(cell) - 1) / 5);
    mechanism('roll', speed * (.22 + roughness * .20), null, 180 + speed * 240 + roughness * (320 + speed * 240));
    plate = false;
  } else {
    mechanism('roll');
    if (active && !plate && law === 'friction' && R.sim && ball?.phase === 'rest' && ball.stop >= 15 && ball.stop < 17) {
      plate = true;
      G.sfx.plate();
    }
  }
  if (law === 'lever') {
    const motion = unit(Math.abs(R.ang - leverAngle) / elapsed * .4);
    leverAngle = R.ang;
    mechanism('lever', motion * .38, null, 150 + motion * 190);
  }
  if (law === 'magnet') {
    let strength = 0, speed = 0;
    if (R.on) for (const obj of R.objs) {
      if (obj.gone) continue;
      strength = Math.max(strength, obj.F || 0);
      speed = Math.max(speed, Math.hypot(obj.vx, obj.vy));
    }
    mechanism('field', R.on ? .10 + unit(strength) * .09 : 0, 64 + unit(strength) * 28 + (R.pole === 'N' ? 4 : 0));
    mechanism('scrape', unit(speed / 5) * .29, null, 440 + 60 * speed);
  }
  if (law === 'ohm') {
    const circuit = ['off', 'lamp', 'plat', 'gate'][R.sw];
    const powered = R.sw && R.trip[circuit] <= 0;
    const motor = (powered && R.sw === 2) || (powered && R.sw === 3 && !R.latched);
    const speed = R.sw === 2 ? unit(R.pv / 2.6) : unit((R.gI - 1.1) / 1.5);
    mechanism('motor', motor ? .064 + speed * .11 : 0, 46 + speed * 87 + unit(R.gI / 3) * 22);
    const lamp = powered && circuit === 'lamp' && R.lampB > .04;
    const hot = powered && R.heat[circuit] >= .60;
    if (lamp && !lightOn) G.sfx.lamp();
    if (hot && !wasHot) G.sfx.heat();
    lightOn = lamp; wasHot = hot;
  } else if (!law) {
    const motor = R.sim && R.c?.out === 1 && !R.c.fin;
    mechanism('motor', motor ? .15 : 0, 45 + (motor ? R.c.I * 55 : 0));
  }
  if (law === 'orbit') {
    const lift = R.sim && R.orb?.phase === 'lift';
    mechanism('rocket', lift ? .75 * Math.sin(Math.PI * unit(R.orb.t / 1.05)) : 0, null, lift ? 125 + R.orb.t * 90 : 125);
  }
} };

const nav = '.front-screen .front-button, .front-screen .chapter-card';
let selected = null, lastHover = -Infinity;
function select(event) {
  const button = event.target.closest?.(nav);
  if (!button || button === selected || button.disabled) return;
  selected = button;
  if (!ready() || ac.currentTime - lastHover < .075) return;
  lastHover = ac.currentTime;
  if (!sample('ui-tick', .40, 1.05, 'ui', .070)) noise(.042, .12, 1100, 'ui');
}
document.addEventListener('pointerover', event => { if (event.pointerType !== 'touch') select(event); });
document.addEventListener('focusin', event => { if (event.target.matches(':focus-visible')) select(event); });
document.addEventListener('click', event => {
  const button = event.target.closest?.('button');
  if (button?.matches(nav + ', #frontHelp button, #fsBtn, #juryBtn, #closeBook, #skipCut, #skipScene') && !button.disabled) click();
}, true);
}
