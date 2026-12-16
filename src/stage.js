import { create } from './model/model.js';

// The neon set is redrawn at the screen aspect ratio and cached between resizes.
export const Stage = (() => {
  const canvas = document.getElementById('stage');
  const ctx = canvas.getContext('2d', { alpha: false });
  const set = document.createElement('canvas');
  const bg = set.getContext('2d', { alpha: false });
  const reflection = document.createElement('canvas');
  reflection.width = 416;
  reflection.height = 250;
  const mirror = reflection.getContext('2d');

  const model = create();
  const TAU = Math.PI * 2;
  let angle = 0,
    drag = null,
    turnStart = 0,
    shot = 0;
  let w,
    h,
    u,
    cx,
    cy,
    sz,
    horizon,
    rw,
    rh,
    dpr,
    compact,
    scene,
    stars = [],
    cache = '',
    spinAt = -10;
  let seed = 90;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  function grad(g, stops) {
    for (const [p, color] of stops) g.addColorStop(p, color);
    return g;
  }
  function glow(c, x, y, rx, ry, color) {
    c.save();
    c.translate(x, y);
    c.scale(rx, ry);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function line(c, x, y, x2, y2, width, color) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function ring(c, r, color, width, offset = 0, portion = 1) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(cx, cy, rw * r, rh * r, 0, offset, offset + TAU * portion);
    c.stroke();
  }
  function sparkle(c, x, y, r, color) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(x, y - r * 1.2);
    c.quadraticCurveTo(x + r * 0.09, y - r * 0.1, x + r, y);
    c.quadraticCurveTo(x + r * 0.09, y + r * 0.1, x, y + r * 1.2);
    c.quadraticCurveTo(x - r * 0.09, y + r * 0.1, x - r, y);
    c.quadraticCurveTo(x - r * 0.09, y - r * 0.1, x, y - r * 1.2);
    c.fill();
  }
  function pillar(x, top, color) {
    const l = horizon - top;
    glow(bg, x, top + 0.54 * l, sz * 0.163, l * 0.91, color + '32');
    for (const [a, width, k] of [
      ['12', 0.055, 0.03],
      ['30', 0.022, 0.02],
      ['af', 0.008, 0.009],
      ['ff', 0.0031, 0.004],
    ]) {
      const g = grad(bg.createLinearGradient(0, top, 0, horizon), [
        [0, color + '00'],
        [k, color + a],
        [0.92, color + a],
        [1, color + 'd0'],
      ]);
      line(bg, x, top, x, horizon, Math.max(0.8, sz * width), g);
    }
    line(bg, x, top + 0.012 * l, x, horizon, Math.max(1, sz * 0.0021), '#fff4ffdf');
    glow(bg, x, horizon, 0.063 * sz, sz * 0.03, color + 'f0');
    glow(bg, x, horizon, 0.022 * sz, sz * 0.009, '#fffffff5');
    const ref = grad(bg.createLinearGradient(0, horizon, 0, h), [
      [0, color + 'bf'],
      [1, color + '05'],
    ]);
    line(bg, x, horizon, x, h, sz * 0.004, ref);
    glow(bg, x, horizon, sz * 0.019, sz * 0.52, color + '51');
  }
  // The three camera takes in the Short have different light and floor colors.
  function performanceSet() {
    const middle = shot === 1;
    const neon = middle ? '#fc034f' : '#f439ee';
    const blue = middle ? '#538eed' : '#ca68ff';
    const step = Math.min(0.288 * sz, 0.21 * w);
    bg.fillStyle = grad(bg.createLinearGradient(0, 0, 0, horizon), [
      [0, '#12051e'],
      [1, middle ? '#330422' : '#42043b'],
    ]);
    bg.fillRect(0, 0, w, horizon);
    glow(
      bg,
      cx + 0.23 * sz,
      horizon * 0.5,
      0.53 * sz,
      0.89 * sz,
      middle ? '#7d002340' : '#75045854',
    );
    const floor = grad(bg.createLinearGradient(0, horizon, 0, h), [
      [0, middle ? '#2e061f' : '#3c062d'],
      [0.21, '#1f0420'],
      [0.7, '#120417'],
      [1, '#15061e'],
    ]);
    bg.fillStyle = floor;
    bg.fillRect(0, horizon, w, h - horizon);
    for (let i = -20; i <= 20; i++) {
      const x = cx + i * 0.078 * sz;
      const x2 = cx + i * 0.49 * sz;
      if ((x > w && x2 > w) || (x < 0 && x2 < 0)) continue;
      line(bg, x, horizon, x2, h, 3 * u, neon + '14');
      line(bg, x, horizon, x2, h, 1.35 * u, neon + '74');
    }
    for (let j = 0; j < 21; j++) {
      const t = j / 20,
        y = horizon + (h - horizon) * ((0.13 * t) / (1.13 - t));
      line(bg, 0, y, w, y, 5 * u, neon + '17');
      line(bg, 0, y, w, y, (1.1 + t * t) * u, neon + '7b');
    }
    glow(bg, cx, horizon, sz * 1.37, sz * 0.077, neon + '54');
    for (const [v, a] of [
      [23, '15'],
      [10, '3d'],
      [5, '7d'],
      [2.4, 'ff'],
    ])
      line(bg, 0, horizon, w, horizon, u * v, neon + a);
    for (let i = -3; i <= 3; i++) {
      const x = cx + i * step - 0.023 * sz;
      if (x < 0 || x > w) continue;
      pillar(
        x,
        -0.085 * sz,
        middle ? (i % 2 === 0 ? '#39ceff' : '#ff0055') : i % 2 === 0 ? '#ff26df' : '#dc4eff',
      );
    }
    bg.save();
    bg.shadowColor = blue;
    bg.shadowBlur = 11 * u * dpr;
    for (const [s, v, a] of [
      [1.61, 1.8, '83'],
      [1.025, 5, '20'],
      [1, 2.1, 'bf'],
      [0.994, 1, '6f'],
    ])
      ring(bg, s, blue + a, v * u);
    bg.restore();
    bg.beginPath();
    bg.ellipse(cx, cy, rw, rh, 0, 0, TAU);
    bg.fillStyle = '#16031cbb';
    bg.fill();
    glow(bg, cx, cy, rw * 0.61, rh * 0.66, '#090012fd');
    const fade = grad(bg.createLinearGradient(0, 0, w, 0), [
      [0, '#09051ced'],
      [0.31, '#130827cb'],
      [0.54, '#0f071e44'],
      [0.7, '#1f062100'],
      [1, '#15071d33'],
    ]);
    if (!compact) {
      bg.fillStyle = fade;
      bg.fillRect(0, 0, w, h);
    }
    const tint = grad(bg.createLinearGradient(0, 0, 0, h * 0.163), [
      [0, '#0c051dfc'],
      [0.43, '#0c051db8'],
      [1, '#0c051d00'],
    ]);
    bg.fillStyle = tint;
    bg.fillRect(0, 0, w, h * 0.163);
  }
  function rebuild() {
    seed = 68;
    stars = [];
    if (scene === 'game') {
      performanceSet();
      return;
    }
    const g = grad(bg.createLinearGradient(0, 0, 0, horizon), [
      [0, '#0c062a'],
      [0.36, '#251052'],
      [0.71, '#471484'],
      [1, '#a5279c'],
    ]);
    bg.fillStyle = g;
    bg.fillRect(0, 0, w, h);
    glow(bg, cx, horizon * 0.72, Math.max(sz * 0.88, w * 0.44), sz * 1.05, '#9129edc9');
    glow(bg, cx, horizon, 0.67 * sz, 0.58 * sz, '#fc348eab');
    glow(bg, 0.22 * w, 0.2 * h, 0.47 * w, 0.59 * h, '#150935db');
    glow(bg, cx - 0.25 * sz, horizon * 0.61, sz * 0.27, sz * 0.54, '#3e24fbb3');
    glow(bg, cx + 0.32 * sz, horizon * 0.69, sz * 0.2, sz * 0.46, '#ff237d58');
    for (let i = 0; i < 360; i++) {
      const x = rnd() * w,
        y = rnd() * horizon,
        r = Math.max(0.45, (rnd() ** 4 * 1.62 + 0.4) * u);
      const color = ['#ffbbff', '#cfc2ff', '#89d5ff', '#fe83cb', '#ffffff'][i % 5];
      if (i < 80) {
        stars.push({ x, y, r, color, p: rnd() * 6 });
        continue;
      }
      bg.globalAlpha = rnd() * 0.56 + 0.14;
      bg.fillStyle = color;
      bg.beginPath();
      bg.arc(x, y, r, 0, TAU);
      bg.fill();
      if (i % 13 === 0) sparkle(bg, x, y, 4 * r, color);
    }
    bg.globalAlpha = 1;
    // Low equalizer bars, fading toward the vanishing point.
    const dx = Math.max(5, 10 * u);
    for (let x = 0; x <= w; x += dx) {
      let length = (0.016 + 0.09 * rnd() ** 1.4) * sz * (0.77 + 0.32 * Math.sin((x / dx) * 0.38));
      const c = grad(bg.createLinearGradient(0, horizon - length, 0, horizon), [
        [0, '#ff75f13b'],
        [1, '#fa4deb05'],
      ]);
      bg.fillStyle = c;
      bg.fillRect(x, horizon - length, dx * 0.57, length);
    }
    const floor = grad(bg.createLinearGradient(0, horizon, 0, h), [
      [0, '#98167e'],
      [0.09, '#541782'],
      [0.32, '#31115f'],
      [0.68, '#1c104a'],
      [1, '#0d0929'],
    ]);
    bg.fillStyle = floor;
    bg.fillRect(0, horizon, w, h - horizon);
    glow(bg, cx, cy, 0.66 * sz, 0.34 * sz, '#3045c8a1');
    const f = h - horizon;
    const ray = grad(bg.createLinearGradient(0, horizon, 0, h), [
      [0, '#ff77c987'],
      [0.42, '#ff47bfbc'],
      [1, '#c139ff67'],
    ]);
    const transverse = grad(bg.createLinearGradient(0, horizon, 0, h), [
      [0, '#ffacdb9d'],
      [0.53, '#ff51c3de'],
      [1, '#8944e083'],
    ]);
    for (let i = -65; i <= 65; i++) {
      const x0 = cx + i * sz * 0.055,
        x1 = cx + i * sz * 0.39;
      if ((x0 < 0 && x1 < 0) || (x0 > w && x1 > w)) continue;
      line(bg, x0, horizon, x1, h, 1.65 * u, ray);
    }
    for (let d = 0; d < 19; d++) {
      const t = d / 18,
        y = horizon + f * ((0.123 * t) / (1.123 - t));
      line(bg, 0, y, w, y, (0.8 + t * t) * u, transverse);
    }
    glow(bg, cx, horizon, sz * 1.3, sz * 0.16, '#ff429875');
    glow(bg, w * 0.17, horizon, w * 0.48, sz * 0.14, '#be23878a');
    for (const [height, color] of [
      [25, '#ff067020'],
      [12, '#ff297ecd'],
      [6, '#ff75bcff'],
      [2, '#fff6eb'],
    ])
      line(bg, 0, horizon, w, horizon, u * height, color);
    line(bg, 0, horizon + f * 0.033, w, horizon + f * 0.033, 1.6 * u, '#ffa9c7c0');
    const dist = Math.min(0.325 * sz, 0.22 * w);
    const top = cy - sz * 0.953;
    pillar(cx - dist, top + 0.031 * sz, '#ff236d');
    pillar(cx, top - 0.02 * sz, '#28cdff');
    pillar(cx + dist, top + 0.031 * sz, '#ff236d');
    if (!compact) {
      glow(bg, w * 0.17, h * 0.6, w * 0.45, h * 0.71, '#10032d98');
      glow(bg, 0, h, w * 0.44, h * 0.6, '#16073188');
    }
    glow(bg, cx, cy, rw * 1.29, rh * 1.8, '#10c6ff98');
    bg.fillStyle = '#261650a3';
    bg.beginPath();
    bg.ellipse(cx, cy, rw, rh, 0, 0, TAU);
    bg.fill();
    glow(bg, cx, cy, rw, rh, '#211853ca');
    bg.save();
    bg.shadowColor = '#007aff';
    bg.shadowBlur = 24 * u * dpr;
    ring(bg, 1, '#016bff95', 13 * u);
    ring(bg, 1, '#0dcaff', 5 * u);
    bg.shadowColor = '#31ecff';
    bg.shadowBlur = 6 * u * dpr;
    ring(bg, 1, '#e8ffff', 2.6 * u);
    ring(bg, 0.925, '#48e2ffb3', 1.2 * u);
    bg.restore();
    ring(bg, 1.12, '#7859fc83', 1.5 * u);
    glow(bg, cx, cy + rh * 1.05, rw * 0.92, rh * 0.32, '#00aaff65');
    glow(bg, cx, cy, rw * 0.58, rh * 0.45, '#070423fa');
    const shade = bg.createRadialGradient(
      w * 0.53,
      h * 0.5,
      w * 0.29,
      w * 0.53,
      h * 0.5,
      Math.max(w * 0.73, h * 0.85),
    );
    shade.addColorStop(0, '#09032800');
    shade.addColorStop(1, '#090321b0');
    bg.fillStyle = shade;
    bg.fillRect(0, 0, w, h);
  }
  function layout(next) {
    const key = [innerWidth, innerHeight, devicePixelRatio, next, shot].join('/');
    if (cache === key) return;
    cache = key;
    scene = next;
    w = innerWidth;
    h = innerHeight;
    compact = w / h <= 1.1;
    dpr = Math.min(devicePixelRatio, 2, Math.sqrt(3800000 / (w * h)));
    for (const c of [canvas, set]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bg.setTransform(dpr, 0, 0, dpr, 0, 0);
    u = Math.max(0.65, Math.min(w / 1340, h / 760));
    const playing = scene === 'game';
    if (compact) {
      cx = 0.5 * w;
      cy = (playing ? 0.371 : 0.718) * h;
      sz = (playing ? 0.276 : 0.414) * h;
      horizon = cy - 0.22 * sz;
      if (!playing) sz = Math.min(sz, h * 0.698 - Math.min(w * 0.9, h * 0.54) * 0.523 - h * 0.092);
    } else {
      cx = w * (playing ? 0.746 : 0.738);
      cy = (playing ? 0.813 : 0.825) * h;
      sz = Math.min((playing ? 0.747 : 0.749) * h, w * 0.53);
      horizon = cy - 0.233 * sz;
    }
    rw = Math.min(0.465 * sz, w * (compact ? 0.457 : 0.246));
    rh = 0.158 * rw;
    if (playing) {
      horizon = cy - sz * [0.47, 0.35, 0.302][shot];
      rh = 0.245 * rw;
    }
    rebuild();
  }
  function note(x, y, r, angle, color, double) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(r, r);
    ctx.shadowColor = color;
    ctx.shadowBlur = 13 * u * dpr;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 0.115;
    ctx.beginPath();
    ctx.ellipse(-0.13, 0.32, 0.21, 0.15, -0.4, 0, TAU);
    ctx.fill();
    line(ctx, 0, 0.25, 0, -0.41, 0.115, color);
    if (double) {
      line(ctx, 0, -0.38, 0.51, -0.49, 0.15, color);
      line(ctx, 0.46, -0.5, 0.46, 0.17, 0.11, color);
      ctx.beginPath();
      ctx.ellipse(0.335, 0.185, 0.21, 0.15, -0.3, 0, TAU);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(-0.058, -0.48);
      ctx.quadraticCurveTo(0.42, -0.26, 0.29, 0.04);
      ctx.quadraticCurveTo(0.23, -0.13, 0, -0.14);
      ctx.fill();
    }
    ctx.restore();
  }
  function draw(now, options) {
    const { scene: next, reduced, position, hit, combo, started, color } = options;
    const playhead = position % 57.6;
    shot = next === 'game' && !reduced ? (playhead < 18.15 ? 0 : playhead < 37.13 ? 1 : 2) : 0;
    layout(next);
    const running = scene === 'game',
      t = reduced ? 0 : now;
    const pulse = running
      ? Math.exp(-(Math.max(0, position - 0.035) % (options.reactions?.beat || 0.6)) * 9)
      : 0.5 + 0.5 * Math.sin(t * 5.2359);
    ctx.drawImage(set, 0, 0, w, h);
    for (const s of stars) {
      ctx.globalAlpha = 0.59 + 0.37 * Math.cos(t * 1.65 + s.p);
      let y = (s.y - t * (3 + s.r * 2) * u) % horizon;
      if (y < 0) y += horizon;
      if (s.r > 1.27 * u) sparkle(ctx, s.x, y, s.r * 3.15, s.color);
      else {
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, y, s.r, 0, TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    if (!running) {
      const dist = Math.min(0.204 * w, sz * 0.402);
      note(
        cx - dist,
        cy - sz * (0.674 + 0.013 * Math.sin(t * 2.3)),
        sz * 0.082,
        -0.24,
        '#fd69d6',
        true,
      );
      note(
        cx + dist,
        cy - sz * (0.533 + 0.016 * Math.cos(t * 2)),
        sz * 0.082,
        0.32,
        '#6beeff',
        false,
      );
      sparkle(ctx, cx + sz * 0.202, cy - sz * 0.815, 8 * u, '#fff4ed');
      sparkle(ctx, cx - 0.242 * sz, cy - sz * 0.36, 6.2 * u, '#ffeeff');
    }
    const boost = hit * (!reduced ? 1 : 0);
    const power = running && combo >= 30;
    if (!reduced && (power || (next === 'result' && document.body.dataset.clear !== 'normal'))) {
      const celebrate = !running;
      const phase = celebrate ? t : position;
      const inks = celebrate
        ? ['#ffdc57', '#ff659d', '#84e9ff', '#ac8efa']
        : ['#ffda66', '#ffb558', '#fff9ac', '#fff'];
      ctx.save();
      for (let j = 0; j < (celebrate ? 65 : 30); j++) {
        const p0 = (j * 0.61803 + phase * (0.21 + 0.017 * (j % 7))) % 1;
        const dx = Math.sin(j * 21.32) * 0.416 + 0.062 * Math.sin(phase * 2 + j);
        const at = celebrate ? w * (0.5 + dx) : cx + sz * dx;
        const ay = celebrate ? p0 * h : cy - p0 * sz;
        ctx.globalAlpha = Math.min(1, p0 * 6, (1 - p0) * 5) * (0.59 + 0.37 * boost);
        const ink = inks[j % 4],
          r = (2.1 + ((j * 7) % 5)) * u;
        if (!celebrate || j % 3 === 0) sparkle(ctx, at, ay, r, ink);
        else {
          ctx.save();
          ctx.translate(at, ay);
          ctx.rotate(phase * 2.3 + j);
          ctx.fillStyle = ink;
          ctx.fillRect(-r, -r * 0.5, r * 2, Math.sin(j + phase * 3) * r);
          ctx.restore();
        }
      }
      ctx.restore();
      if (power) {
        glow(ctx, cx, cy, rw, rh * 1.3, '#ff9b1236');
        ring(ctx, 1, '#ffe464a1', 2 * u);
      }
    }
    ctx.globalAlpha = (running ? 0.064 : 0.23) + pulse * (running ? 0.05 : 0.18) + boost * 0.27;
    glow(ctx, cx, cy - 0.43 * sz, 0.47 * sz, 0.61 * sz, combo >= 20 ? '#ffb135dd' : '#ff729dbe');
    ctx.globalAlpha = 1;
    const col = power
      ? '#ffe363'
      : boost > 0.04 && color
        ? color
        : combo >= 20
          ? '#ffe93d'
          : '#7ffaff';
    if (!running) {
      ring(ctx, 1.117, col + 'cb', 2.5 * u, t * 0.76, 0.116);
      ring(ctx, 1.117, col + 'cb', 2.5 * u, t * 0.76 + Math.PI, 0.116);
    }
    for (let j = 0; j < (running ? 0 : 3); j++) {
      let angle = t * 0.56 + 2.095 * j;
      const x = cx + rw * Math.cos(angle),
        y = cy + rh * Math.sin(angle);
      glow(ctx, x, y, sz * 0.087, sz * 0.026, '#58ffff85');
      sparkle(ctx, x, y, 6 * u, '#ffffff');
    }
    if (boost > 0.01) {
      ctx.globalAlpha = boost;
      glow(ctx, cx, cy, rw * 1.24, rh * 1.67, col + 'a0');
      for (let i = 0; i < 12; i++) {
        const side = i % 2 ? -1 : 1;
        const t1 = (1 - boost) * 0.18,
          a = i * 5.32;
        const px =
          cx + sz * side * (0.116 + 0.128 * Math.abs(Math.cos(a)) + t1 * Math.abs(Math.sin(a)));
        const py = cy - sz * (0.226 + 0.44 * Math.abs(Math.sin(a)) + t1);
        sparkle(ctx, px, py, (3.6 + 2.9 * Math.sin(i * 7.14)) * u, i % 3 ? col : '#fffadb');
      }
      for (const side of [-1, 1]) {
        const x = cx + side * Math.min(0.288 * sz, 0.21 * w) - 0.023 * sz;
        glow(ctx, x, horizon - sz * 0.27, 0.108 * sz, 0.57 * sz, col + '9b');
        line(ctx, x, horizon, x, cy - sz * 0.92, 3 * u, col);
      }
      ring(ctx, 1 + (1 - boost) * 0.32, col, 2 * u);
      ctx.globalAlpha = 1;
    }

    let dt = Math.min(1, (now - spinAt) / 1.35);
    if (!drag && dt >= 0 && dt <= 1) angle = turnStart * (1 - dt * dt * (3 - 2 * dt));
    const height = sz * 1.057,
      width = (height * 14) / 15;
    const base = cy + 0.012 * sz;
    const footPad = height * 0.049;
    const response = boost * (1 - Math.pow(boost, 8)) * 1.34;
    const avatar = model.draw(
      height * dpr,
      running ? position : now,
      running,
      response,
      reduced,
      angle,
      options.lane,
      options.reactions,
    );
    if (running && !reduced && options.reactions) {
      const { moves, time } = options.reactions;
      const fall = moves.at(-1);
      if (fall?.move === 10) {
        const wave = (time - fall.t - 0.323) / 0.39;
        if (wave >= 0 && wave < 1) {
          ctx.globalAlpha = 1 - wave;
          ring(ctx, 0.21 + wave * 0.67, '#ff9096', u * 4);
          for (let i = 0; i < 12; i++) {
            let side = i % 2 === 0 ? 1 : -1;
            sparkle(
              ctx,
              cx + side * sz * (0.105 + 0.031 * (i % 6) + wave * 0.107),
              cy - sz * (0.02 + wave * 0.4 * (1 - wave) * (1 + (i % 4) * 0.26)),
              (4 + (i % 6)) * u,
              '#ffdf68',
            );
          }
          ctx.globalAlpha = 1;
        }
      }
    }
    mirror.clearRect(0, 0, 416, 250);
    mirror.drawImage(
      avatar,
      0,
      avatar.height * 0.66,
      avatar.width,
      avatar.height * 0.34,
      0,
      0,
      416,
      250,
    );
    mirror.globalCompositeOperation = 'destination-in';
    mirror.fillStyle = grad(mirror.createLinearGradient(0, 0, 0, 250), [
      [0, '#0000'],
      [1, '#000'],
    ]);
    mirror.fillRect(0, 0, 416, 250);
    mirror.globalCompositeOperation = 'source-over';
    ctx.save();
    ctx.translate(cx, base);
    ctx.scale(1, -0.78);
    ctx.globalAlpha = 0.38;
    ctx.drawImage(reflection, -width / 2, -height * 0.34 + footPad, width, height * 0.34);
    ctx.restore();
    ctx.drawImage(avatar, cx - width / 2, base - height + footPad, width, height);
    if (compact && scene !== 'home' && !running) {
      ctx.fillStyle = '#12072e59';
      ctx.fillRect(0, 0, w, h);
    }
  }

  const over = (e) =>
    scene === 'home' &&
    Math.abs(e.clientX - cx) < sz * 0.24 &&
    e.clientY < cy + rh &&
    e.clientY > cy - sz;
  canvas.addEventListener('pointerdown', (e) => {
    if (!over(e)) return;
    drag = { x: e.clientX, start: angle, id: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    canvas.style.cursor = drag ? 'grabbing' : over(e) ? 'grab' : 'default';
    if (drag && drag.id === e.pointerId) angle = drag.start + ((e.clientX - drag.x) * 7) / sz;
  });
  canvas.addEventListener('lostpointercapture', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (Math.abs(angle - drag.start) < 0.05) angle += TAU;
    turnStart = angle;
    spinAt = performance.now() / 1000;
    drag = null;
  });
  return { draw, ready: model.ready };
})();
