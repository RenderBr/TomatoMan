import { accuracy, multiplier, keyboardDelay, countdown, countdownLead } from './gameplay.js';
import {
  clamp,
  colors,
  accents,
  keyNames,
  modes,
  levels,
  format,
  timeLabel,
  TRACK_SECONDS,
  ROUND_SECONDS,
  FIRST_NOTE,
} from './config.js';
export const board = document.getElementById('board');
const pen = board.getContext('2d');

export function laneAt(x, y) {
  if (!geo || y < geo.top * 0.9) return null;
  const lane = Math.floor((x - geo.x) / geo.lane);
  return lane >= 0 && lane < 4 ? lane : null;
}

// The highway and its effects share the positions used for hit testing.
let geo,
  viewport = '';
function measure() {
  const w = innerWidth,
    h = innerHeight,
    compact = w / h <= 1.1;
  const dpi = Math.min(devicePixelRatio, 2, Math.sqrt(3800000 / (w * h)));
  const key = w + 'x' + h + '/' + dpi;
  if (viewport === key) return;
  viewport = key;
  board.width = Math.round(w * dpi);
  board.height = Math.round(h * dpi);
  board.style.width = w + 'px';
  board.style.height = h + 'px';
  pen.setTransform(dpi, 0, 0, dpi, 0, 0);
  const width = compact ? Math.min(0.936 * w, h * 0.678) : Math.min(w * 0.443, h * 0.805);
  const x = (compact ? 0.5 : 0.287) * w - width / 2;
  const top = (compact ? 0.419 : 0.168) * h,
    target = h * (compact ? 0.847 : 0.811);
  const lane = width / 4,
    unit = Math.min(h / 810, width / (compact ? 390 : 561));
  geo = {
    w,
    h,
    compact,
    width,
    x,
    top,
    target,
    lane,
    unit,
    dpi,
    size: Math.min(lane * 0.604, h * (compact ? 0.079 : 0.108)),
  };
}
const displayFace = '"Outfit","Segoe UI",sans-serif',
  accentFace = '"Barlow","Arial Black",sans-serif';
const neonGold = '#ffdc4e';
const navy = '#17092e';
const TAU_UI = Math.PI * 2;
function type(value, x, y, size, color = '#fff', align = 'center', bold = 850, italic = false) {
  pen.textAlign = align;
  pen.textBaseline = 'middle';
  pen.font = italic
    ? 'italic 900 ' + size + 'px ' + accentFace
    : bold + ' ' + size + 'px ' + displayFace;
  pen.fillStyle = color;
  pen.fillText(value, x, y);
}
function box(x, y, w, h, r, color, border, lineWidth = 1.5) {
  pen.beginPath();
  pen.roundRect(x, y, w, h, r);
  if (color) {
    pen.fillStyle = color;
    pen.fill();
  }
  if (border) {
    pen.strokeStyle = border;
    pen.lineWidth = lineWidth;
    pen.stroke();
  }
}
function gradient(x, y, a, b, stops, c = pen) {
  const g = c.createLinearGradient(x, y, a, b);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
const vertical = (y, end, ...colors) => gradient(0, y, 0, end, colors);
function stroke(x, y, a, b, color, width) {
  pen.beginPath();
  pen.moveTo(x, y);
  pen.lineTo(a, b);
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
}
function arc(x, y, r, start, end, color, width) {
  pen.beginPath();
  pen.arc(x, y, r, start, end);
  pen.strokeStyle = color;
  pen.lineWidth = width;
  pen.stroke();
}
function halo(x, y, r, color, opacity) {
  const p = pen.createRadialGradient(x, y, 0, x, y, r);
  p.addColorStop(0, color + opacity);
  p.addColorStop(1, color + '00');
  pen.fillStyle = p;
  pen.fillRect(x - r, y - r, r * 2, r * 2);
}
const glint = new Path2D('M0 -1 Q.13 -.13 1 0 Q.13 .13 0 1 Q-.13 .13 -1 0 Q-.13 -.13 0 -1Z');
function shine(x, y, r, color) {
  pen.save();
  pen.translate(x, y);
  pen.scale(r, r);
  pen.fillStyle = color;
  pen.fill(glint);
  pen.restore();
}
const arrowOutline = new Path2D(
  'M-3 -48 Q0 -51 3 -48 L46 -5 Q49 -2 46 1 L32 15 Q29 18 26 15 L17 6 L17 39 Q17 44 12 44 L-12 44 Q-17 44 -17 39 L-17 6 L-26 15 Q-29 18 -32 15 L-46 1 Q-49 -2 -46 -5 Z',
);
const depthColors = ['#af155e', '#087ca9', '#e67a0b', '#6744d5'];
const sprites = new Map();
// Cache the highlights, facets and drop shadows on each arrow.
function arrow(x, y, scale, lane, kind = 0) {
  const key = kind * 4 + lane;
  if (!sprites.has(key)) {
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = 264;
    const p = sprite.getContext('2d'),
      c = colors[lane],
      hi = accents[lane],
      lo = depthColors[lane];
    p.translate(132, 132);
    p.scale(1.65, 1.65);
    const theta = ([-1, 2, 0, 1][lane] * Math.PI) / 2;
    p.lineJoin = 'round';
    p.lineCap = 'round';
    const layer = (dy, fill, border, width) => {
      p.save();
      p.translate(0, dy);
      p.rotate(theta);
      p.fillStyle = fill;
      p.fill(arrowOutline);
      p.lineWidth = width;
      p.strokeStyle = border;
      p.stroke(arrowOutline);
      p.restore();
    };
    if (kind !== 1) {
      p.shadowColor = c;
      p.shadowBlur = 26;
    }
    layer(4, navy, '#100821', 9);
    p.shadowBlur = 0;
    const grad = (...stops) => gradient(0, -46, 0, 45, stops, p);
    if (kind === 1) {
      layer(2, '#130c28', lo, 6);
      layer(0, grad('#382652', '#160e30'), c, 4.5);
      layer(0, c + '18', hi + '79', 1.1);
    } else {
      layer(5, lo, lo, 4);
      layer(0, kind === 2 ? '#ffffff' : grad(hi, c, c), kind === 2 ? hi : '#fff6ff', 2.7);
      p.rotate(theta);
      p.clip(arrowOutline);
      p.fillStyle = '#ffffff38';
      p.beginPath();
      p.moveTo(-58, 12);
      p.lineTo(51, -22);
      p.lineTo(20, -65);
      p.lineTo(-68, -21);
      p.fill();
      p.lineWidth = 3.45;
      p.strokeStyle = '#ffffffde';
      p.beginPath();
      p.moveTo(-34, -3);
      p.lineTo(0, -37);
      p.lineTo(34, -3);
      p.stroke();
      p.strokeStyle = kind === 2 ? hi : lo + '94';
      p.lineWidth = 3;
      p.beginPath();
      p.moveTo(-11, 38);
      p.lineTo(11, 38);
      p.stroke();
    }
    sprites.set(key, sprite);
  }
  pen.drawImage(sprites.get(key), x - 0.8 * scale, y - 0.8 * scale, 1.6 * scale, 1.6 * scale);
}
function headerStats(g, t, acc, pop) {
  const { w, h, x, width, unit: u, compact } = geo,
    mid = x + width / 2;
  const sy = h * (compact ? 0.047 : 0.067),
    large = u * (compact ? 20 : 31),
    small = u * (compact ? 10 : 12.8);
  const sx = compact ? w * 0.046 : x + 2 * u,
    ax = compact ? w * 0.345 : mid,
    tx = compact ? w * 0.598 : x + width - 2 * u;
  const labelY = sy - large * 0.56;
  function stat(label, value, at, c, align, stretch = 1) {
    pen.save();
    pen.font = '800 ' + small + 'px ' + displayFace;
    const len = pen.measureText(label).width + small * 1.49;
    const edge = at - (align === 'left' ? 0 : align === 'center' ? len / 2 : len);
    const iconX = edge + small * 0.53;
    pen.lineCap = 'round';
    if (label === 'SCORE') {
      shine(iconX, labelY, small * 0.68, c);
    } else {
      arc(iconX, labelY, small * 0.46, 0, TAU_UI, c, small * 0.13);
      if (label === 'ACCURACY') arc(iconX, labelY, small * 0.16, 0, TAU_UI, c, small * 0.23);
      else {
        stroke(iconX, labelY - small * 0.259, iconX, labelY, c, small * 0.126);
        stroke(iconX, labelY, iconX + small * 0.194, labelY + small * 0.121, c, small * 0.126);
      }
    }
    type(label, edge + small * 1.49, labelY, small, '#e0d5fa', 'left', 800);
    pen.translate(at, sy + large * 0.34);
    pen.scale(stretch, stretch);
    type(value, 0, 0, large, label === 'SCORE' ? '#fff' : c, align, 890);
    pen.restore();
  }
  stat('SCORE', format(g.score), sx, '#ff5aa9', 'left', 1 + 0.058 * pop);
  stat('ACCURACY', acc.toFixed(1) + '%', ax, '#66edff', 'center');
  stat(
    g.mode === 2 ? 'LIVES' : 'TIME',
    g.mode === 2
      ? '♥ ' + Math.max(0, g.lives)
      : timeLabel(Math.max(0, Math.ceil(g.duration - Math.max(0, t)))),
    tx,
    g.mode === 2 ? '#ff6c99' : neonGold,
    compact ? 'center' : 'right',
  );
  const y = h * (compact ? 0.091 : 0.124),
    length = compact ? w * 0.908 : width - 4 * u;
  const progress = clamp(g.mode === 2 ? (t % TRACK_SECONDS) / TRACK_SECONDS : t / g.duration, 0, 1);
  const p = length * progress;
  box(sx, y - 3 * u, length, 6 * u, 3 * u, '#54356c', '#c89afd45', u);
  if (p > 0) {
    box(
      sx,
      y - 3 * u,
      p,
      6 * u,
      3 * u,
      gradient(sx, y, sx + length, y, ['#fd419c', '#ff71a1', '#ffbb52', neonGold]),
    );
    halo(sx + p, y, u * 15, '#ff5cac', 'bd');
  }
  const bars = g.mode === 1 ? 4 : 6;
  for (let i = 1; i < bars; i++)
    box(sx + (length * i) / bars - u, y - 4 * u, 2 * u, 8 * u, u, '#14082c');
  shine(sx + p, y, 7 * u, '#fff');
  if (compact) return;
  const current = Math.floor(Math.max(0, t) / ROUND_SECONDS) + 1;
  const text =
    (g.song ? g.track.name : modes[g.mode].name).toUpperCase() +
    '   /   ' +
    levels[g.level].toUpperCase() +
    (g.mode === 1
      ? ''
      : '   /   ' + (g.mode === 2 ? 'ROUND ' + current : Math.min(6, current) + ' OF 6'));
  const px = 0.746 * w,
    py = 0.951 * h;
  type(text, px, py, 14.5 * u, '#eadfff', 'center', 760);
  const half = pen.measureText(text).width * 0.5 + 14 * u;
  for (const s of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const f = 3 + 4 * Math.abs(Math.sin((g.prefs.motion ? 0 : t * 5.236) + i * 1.41));
      box(px + s * (half + i * 5 * u) - 1.3 * u, py - u * f, 2.6 * u, 2 * u * f, u, '#fe69ae');
    }
}
function highway(g, t, beatPhase) {
  const beat = g.beat;
  const { x, h, top, width, lane, target, size, unit: u, compact } = geo;
  const bottom = target + size * 0.762,
    span = target - top,
    lag = keyboardDelay(g),
    speed = span / g.advance;
  const gold = g.combo >= 30,
    edge = gold ? '#ffbd43' : '#9670e4';
  const lit = [false, false, false, false],
    held = [null, null, null, null];
  for (const v of g.activeKeys.values()) lit[v] = true;
  for (let i = g.from; i < g.notes.length; i++) {
    const n = g.notes[i];
    if (n.time > t + 0.51) break;
    if (n.held) held[n.lane] = n;
  }
  pen.save();
  box(
    x - 4 * u,
    top - 4 * u,
    width + 8 * u,
    bottom - top + 9 * u,
    23 * u,
    '#0c0827c7',
    edge + '54',
    u * 1.5,
  );
  box(
    x,
    top,
    width,
    bottom - top,
    19 * u,
    vertical(top, bottom, '#0f092af7', '#1a0d33f7'),
    edge + 'bd',
    2 * u,
  );
  pen.beginPath();
  pen.roundRect(x, top, width, bottom - top, 19 * u);
  pen.clip();
  for (let i = 0; i < 4; i++) {
    const c = colors[i],
      a = x + lane * i;
    lit[i] = lit[i] || g.press[i] > t || !!held[i];
    pen.fillStyle = vertical(top, bottom, c + '08', c + '0e', c + '26');
    pen.fillRect(a, top, lane, bottom - top);
    if (i) {
      pen.fillStyle = '#dabaff33';
      pen.fillRect(a - u * 0.78, top, u * 1.56, bottom - top);
    }
    if (lit[i]) {
      pen.fillStyle = vertical(target - span * 0.73, bottom, c + '00', c + '3b', c + 'ab');
      pen.fillRect(a, top, lane, bottom - top);
    }
  }
  for (
    let j = Math.ceil((t - FIRST_NOTE - lag) / beat);
    j < (t + g.advance - FIRST_NOTE - lag) / beat;
    j++
  ) {
    const y = target - (FIRST_NOTE + beat * j - t + lag) * speed;
    stroke(
      x,
      y,
      x + width,
      y,
      j % 4 === 0 ? '#ffc7fa36' : '#dbaefe1c',
      (j % 4 === 0 ? 2.2 : 1.4) * u,
    );
    for (const side of [0, 1]) {
      const sx = x + width * side;
      stroke(sx, y, sx + (1 - 2 * side) * u * 9, y, edge + 'ab', 2 * u);
    }
  }
  pen.fillStyle = vertical(target - size * 0.8, target, '#9a72ff00', '#9259ee2f');
  pen.fillRect(x, target - size * 0.8, width, size * 0.8);
  pen.fillStyle = '#0b082451';
  pen.fillRect(x, target, width, bottom - target);
  for (let i = 0; i < 4; i++) {
    const at = x + (i + 0.5) * lane,
      c = colors[i];
    stroke(at - lane * 0.5, target, at + lane * 0.5, target, c + '36', u * 7);
    stroke(at - lane * 0.5, target, at + lane * 0.5, target, accents[i] + 'bd', u * 1.8);
    const lamp = lit[i];
    halo(at, target, size * 0.76, c, lamp ? 'cd' : '34');
    arrow(at, target, size * (lamp ? 0.938 : 0.991 + 0.019 * beatPhase), i, lamp ? 2 : 1);
    if (held[i]) {
      const n = held[i],
        progress = clamp((t - n.time - lag) / (n.end - n.time), 0, 1);
      arc(at, target, size * 0.596, -1.571, -1.571 + TAU_UI * progress, '#fff', u * 4);
    }
  }
  for (let i = g.from; i < g.notes.length; i++) {
    const n = g.notes[i];
    if (n.done) continue;
    const cy = n.held ? target : target - (n.time - t + lag) * speed;
    if (cy < top - size * 0.6) break;
    const at = x + (n.lane + 0.5) * lane,
      c = colors[n.lane];
    if (n.end > n.time) {
      const end = target - (n.end - t + lag) * speed;
      if (end < cy) {
        box(
          at - size * 0.155,
          end,
          size * 0.31,
          cy - end,
          size * 0.128,
          vertical(end, cy, c + 'a8', n.held ? '#fff' : c),
          accents[n.lane],
          u * 2,
        );
        box(
          at - size * 0.038,
          end + size * 0.051,
          size * 0.076,
          Math.max(0.1, cy - end - size * 0.051),
          size * 0.044,
          '#ffffffa3',
        );
        for (let v = end + 0.25 * size; v < cy - size * 0.36; v += 0.24 * size)
          stroke(at - size * 0.124, v, at + size * 0.124, v, '#ffffff95', u * 2);
      }
    } else {
      pen.fillStyle = vertical(cy - size, cy, c + '00', c + '43');
      pen.fillRect(at - size * 0.28, cy - size, 0.56 * size, size);
    }
    if (!n.held) arrow(at, cy, size, n.lane);
  }
  pen.fillStyle = vertical(top, top + 0.084 * span, '#100727ee', '#13092800');
  pen.fillRect(x, top, width, 0.084 * span);
  for (let i = 0; i < 4; i++) {
    const c = colors[i],
      a = x + lane * i;
    box(a + lane * 0.072, top, lane * 0.856, 3 * u, u, c);
    pen.fillStyle = vertical(top, top + size * 0.44, c + '2a', c + '00');
    pen.fillRect(a, top, lane, size * 0.44);
  }
  pen.restore();
  for (let i = 0; i < 4; i++) {
    const at = x + (i + 0.5) * lane,
      c = colors[i],
      hi = accents[i],
      on = lit[i];
    const kw = Math.min(lane * 0.675, (h - bottom) * 1.12),
      kh = Math.min((h - bottom) * 0.525, kw * 0.669);
    const y = bottom + (h - bottom) * 0.479;
    const dy = on ? kh * 0.115 : 0,
      r = kh * 0.239;
    if (on) halo(at, y, kw * 0.8, c, '74');
    box(at - kw / 2, y - kh / 2 + kh * 0.116, kw, kh, r, depthColors[i]);
    box(
      at - kw / 2,
      y - kh / 2 + dy,
      kw,
      kh,
      r,
      on
        ? vertical(y - kh / 2, y + kh / 2, hi, c)
        : vertical(y - kh / 2, y + kh / 2, '#412857', '#211337'),
      on ? 'white' : c,
      1.8 * u,
    );
    box(at - kw * 0.37, y - kh * 0.464 + dy, kw * 0.74, kh * 0.039, 1, '#ffffff4f');
    type(keyNames[i], at, y + dy, kh * 0.688, on ? navy : hi);
  }
  return bottom;
}

function hitBursts(g, t) {
  const { x, lane, target, size, unit: u } = geo;
  g.bursts = g.bursts.filter((b) => t - b.t < 0.44);
  for (const b of g.bursts) {
    const age = t - b.t,
      p = clamp(age / 0.44, 0, 1),
      v = 1 - (1 - p) ** 3;
    const cx = x + (b.lane + 0.5) * lane,
      c = colors[b.lane],
      hi = accents[b.lane];
    pen.save();
    pen.translate(cx, target);
    if (!g.prefs.motion) {
      pen.globalAlpha = (1 - p) ** 1.57;
      arc(0, 0, size * (0.32 + 0.55 * v), 0, TAU_UI, c, 5 * (1 - p) * u);
      arc(0, 0, size * (0.23 + 0.53 * v), 0, TAU_UI, '#fff', 3 * (1 - p) * u);
      pen.lineCap = 'round';
      for (let i = 0; i < b.sparks.length; i++) {
        const part = b.sparks[i],
          px = part.vx * v * size,
          py = part.vy * v * size + p * p * size * 0.52;
        const color = i % 4 === 0 ? neonGold : i % 3 === 0 ? c : i % 2 ? '#fff' : hi;
        if (i % 3 === 0) shine(px, py, part.r * u * 2.23, color);
        else
          stroke(
            px,
            py,
            px - part.vx * size * 0.125 * (1 - p),
            py - part.vy * size * 0.125 * (1 - p),
            color,
            u * part.r * 0.69,
          );
      }
    }
    if (b.points && age > 0.022) {
      pen.globalAlpha = clamp((1 - p) * 2.2, 0, 1);
      const ty = (g.prefs.motion ? 0.628 : 0.69 - 0.084 * v) * size;
      const label = '+' + b.points;
      pen.font = 'italic 900 ' + size * 0.222 + 'px ' + accentFace;
      pen.textAlign = 'center';
      pen.textBaseline = 'middle';
      pen.lineJoin = 'round';
      pen.lineWidth = 4 * u;
      pen.strokeStyle = '#230b38';
      pen.strokeText(label, 0, ty);
      pen.fillStyle = b.quality === 0 ? '#fffacf' : hi;
      pen.fillText(label, 0, ty);
    }
    pen.restore();
  }
}
function medal(g, t, pop, count) {
  const { w, h, x, width, top, unit: u, compact, target } = geo;
  const cx = x + width + u * 66,
    cy = top + (target - top) * 0.36,
    r = 43 * u;
  const mult = multiplier(g),
    full = mult === 4;
  const tint = ['', '#c19bff', '#50eaff', '#ff7fba', neonGold][mult];
  if (compact) {
    type(g.combo + ' COMBO', x, top - 22 * u, 15.5 * u, '#fff', 'left', 900, true);
    box(x + width - u * 49, top - 34 * u, 49 * u, 23 * u, 9 * u, tint);
    type('×' + mult, x + width - 24 * u, top - 22 * u, 18 * u, navy, 'center', 900, true);
    if (!count) return;
  }
  pen.save();
  pen.translate(compact ? w * 0.5 : cx, compact ? top - 42 * u : cy);
  if (count) {
    const r = (compact ? 30 : 44) * u;
    const lead = countdownLead(g, t);
    const f = clamp((lead / g.beat) % 1, 0, 1);
    box(-r, -r, r * 2, r * 2, r, '#22113bf8', '#b282ff', 2 * u);
    arc(0, 0, r, -Math.PI / 2, TAU_UI * f - Math.PI / 2, neonGold, 4 * u);
    type(count, 0, -u, r * (count === 'Go!' ? 0.92 : 1.37), neonGold, 'center', 900, true);
  } else {
    halo(0, 0, r * 1.5, tint, full ? '66' : '32');
    box(-r, -r, 2 * r, 2 * r, r, '#190d33ed', '#160725', 4 * u);
    arc(0, 0, r * 0.9, 0, TAU_UI, '#603c85', u);
    for (let j = 0; j < 10; j++) {
      const lit = full || j < g.combo % 10,
        a = -Math.PI * 0.5 + (j * TAU_UI) / 10;
      arc(
        0,
        0,
        r,
        a + 0.034,
        a + TAU_UI / 10 - 0.034,
        lit ? tint : '#51306c',
        lit ? u * 5.5 : u * 4,
      );
    }
    const digits = String(g.combo).length;
    type(
      g.combo,
      0,
      -u * 2,
      (digits > 3 ? 25 : digits === 3 ? 34 : 42) * u * (1 + 0.145 * pop),
      'white',
      'center',
      900,
      true,
    );
    type('COMBO', 0, -r - 18 * u, 14.6 * u, full ? neonGold : '#dfc8ff', 'center', 830);
    box(
      -u * 26,
      r - u * 10,
      u * 52,
      u * 28,
      11 * u,
      vertical(r - u * 10, r + u * 18, '#fff9db', tint),
      '#1b0b31',
      3 * u,
    );
    type('×' + mult, 0, r + 3 * u, 21 * u, '#240d40', 'center', 900, true);
    if (full) shine(r * 0.66, -r * 0.74, (8 + pop * 4) * u, '#fff5c4');
  }
  pen.restore();
}
function judgement(g, t) {
  const { w, h, unit: u, compact, top } = geo,
    j = g.judge;
  const small = compact,
    cx = small ? w * 0.5 : w * 0.746,
    cy = small ? top - 25 * u : h * 0.853;
  if (j && t - j.time < 0.495) {
    const s = clamp((t - j.time) / 0.495, 0, 1),
      perfect = j.quality === 0;
    const pop = g.prefs.motion ? 1 : 1 + 0.18 * Math.sin(17 * s) * Math.exp(-6 * s);
    const scale = (small ? 28 : perfect ? 54 : 47) * u;
    const color = [neonGold, '#61f0ff', '#e499ff', '#ff7898'][j.quality];
    const shadow = ['#cb4615', '#0477c1', '#832dd5', '#a61f59'][j.quality];
    pen.save();
    pen.globalAlpha = clamp((1 - s) * 4, 0, 1);
    pen.translate(cx, cy + (g.prefs.motion ? 0 : u * (4 - 9 * s)));
    pen.scale(pop, pop);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    pen.font = 'italic 900 ' + scale + 'px ' + accentFace;
    const label = j.word.toUpperCase() + (perfect ? '!' : '');
    pen.lineWidth = scale * 0.19;
    pen.strokeStyle = '#17072d';
    pen.strokeText(label, 0, 2 * u);
    pen.lineWidth = scale * 0.069;
    pen.strokeStyle = shadow;
    pen.strokeText(label, 0, 2.9 * u);
    pen.fillStyle = vertical(-0.31 * scale, 0.32 * scale, '#fff', color, color);
    pen.fillText(label, 0, 0);
    if (!small && perfect) {
      const d = pen.measureText(label).width / 2;
      for (const dir of [-1, 1]) {
        const a = d + scale * 0.28;
        shine(a * dir, -u * 5, scale * 0.218, '#fff19a');
        shine((a + scale * 0.19) * dir, u * 6, scale * 0.106, '#fff');
      }
    }
    if (j.detail) {
      type(
        j.detail.toUpperCase(),
        0,
        (small ? -22 : 38) * u,
        (small ? 11 : 14) * u,
        'white',
        'center',
        820,
      );
    }
    pen.restore();
  }
  const win = g.milestone;
  if (win && t - win.t < 1.14 && !small) {
    const t0 = (t - win.t) / 1.14;
    pen.save();
    pen.translate(cx, h * 0.074);
    pen.globalAlpha = clamp((1 - t0) * 4, 0, 1);
    const text = win.count === 30 ? 'MAX POWER!' : win.count + ' COMBO!';
    pen.transform(1, 0, -0.18, 1, 0, 0);
    box(
      -93 * u,
      -17 * u,
      186 * u,
      34 * u,
      7 * u,
      vertical(-17 * u, 17 * u, '#fff385', '#ffbf34'),
      '#fff39f',
      1.5 * u,
    );
    pen.transform(1, 0, 0.18, 1, 0, 0);
    type(text, 0, 0, 22 * u, navy, 'center', 900, true);
    pen.restore();
  }
}
export function drawBoard(g, t) {
  const beat = g.beat;
  measure();
  const { w, h } = geo;
  const pop = g.prefs.motion ? 0 : Math.exp(-Math.max(0, t - g.glow) * 13);
  const pulse = g.prefs.motion ? 0 : Math.exp(-((t - FIRST_NOTE + beat * 10) % beat) * 10);
  pen.clearRect(0, 0, w, h);
  pen.save();
  headerStats(g, t, accuracy(g), pop);
  highway(g, t, pulse);
  hitBursts(g, t);
  const count = countdown(g, t);
  medal(g, t, pop, count);
  if (!count) judgement(g, t);
  pen.restore();
}
