import { arrangement, chords } from './arrangement.js';
import { addRound } from './charts.js';
import { colors, FIRST_NOTE, ROUND_SECONDS } from './config.js';

export function accuracy(game) {
  const [p, great, ok, miss] = game.totals;
  const count = p + great + ok + miss + game.extras;
  return count ? (100 * (p + great * 0.8 + ok * 0.5)) / count : 100;
}

export function clock(game) {
  if (game.freeze !== null) return game.freeze;
  const t = game.sound.ac.currentTime - game.origin;
  return game.rejoin === null ? t : Math.max(t, game.rejoin);
}
export const keyboardDelay = (game) => game.prefs.offset * 0.001;

export function multiplier(game) {
  return Math.min(4, 1 + Math.floor(game.combo / 10));
}

function danceCue(game, note, quality, t, hold = 0) {
  game.moves = game.moves.filter((m) => m.t + m.length > t);
  const previous = game.moves.at(-1);
  const lane = note?.lane ?? game.lane ?? 0;
  if (quality === 3) {
    if (previous?.move === 10 && t - previous.t < 1.06) return;
    if (previous?.move === 9 && t - previous.t < 0.115) return;
    game.missRun++;
    const falls = t - game.lastFall > 2.35 && (game.missRun > 1 || Math.random() < 0.31);
    if (falls) {
      game.lastFall = t;
      game.missRun = 0;
    }
    game.moves.push({
      t,
      move: falls ? 10 : 9,
      dir: lane < 2 ? -1 : 1,
      length: falls ? 1.22 : 0.41,
      strength: 1,
    });
    return;
  }
  game.missRun = 0;
  if (previous && previous.beat === note.time && previous.move < 9) {
    previous.move = 8;
    previous.strength = 1;
    return;
  }
  const variant = game.steps[lane]++ % 2;
  const move = lane + variant * 4;
  const dir = lane === 0 || lane === 1 ? -1 : 1;
  const strength = [1, 0.81, 0.47][quality];
  game.moves.push({
    t,
    beat: note.time,
    move,
    dir,
    length: 0.473 + hold,
    strength,
    recover: previous?.move === 10,
  });
}

function judge(game, note, quality, delta = 0) {
  if (note) {
    if (note.done) return;
    note.done = true;
    note.held = false;
    game.totals[quality]++;
  } else game.extras++;
  const t = clock(game);
  if (quality === 3 || note.end === note.time) danceCue(game, note, quality, t);
  let word = ['Perfect', 'Great', 'Good', 'Miss'][quality];
  let points = 0;
  if (quality === 3) {
    game.milestone = null;
    game.combo = 0;
    if (game.mode === 2) game.lives--;
    note?.voice?.stop();
    // Short palm mute on the current root.
    const bar = Math.floor((game.start + Math.max(0, t)) / (2 * game.beat)) % chords.length;
    game.sound.playNote(chords[bar][0], 0.13, 0.056);
    if (!note) word = 'Extra';
  } else {
    game.combo++;
    game.max = Math.max(game.max, game.combo);
    points = [1000, 800, 500][quality] * multiplier(game);
    game.score += points;
    if (game.mode === 2 && game.combo % 20 === 0) game.lives = Math.min(5, game.lives + 1);
    flash(game, note.lane, t, quality, points);
    if (game.combo % 10 === 0) {
      game.milestone = { t, count: game.combo };
      if (note.end === note.time) game.sound.streak(game, note);
    }
  }
  game.judge = {
    word,
    time: t,
    quality,
    points,
    delta,
    detail: quality === 1 || quality === 2 ? (delta > 0 ? 'Late' : 'Early') : '',
  };
}

function flash(game, lane, t, quality = 0, points = 0) {
  game.glow = t;
  game.lane = lane;
  game.color = colors[lane];
  game.press[lane] = t + 0.15;
  const sparks = [];
  if (!game.prefs.motion)
    for (let i = 0; i < (quality === 0 ? 19 : 10); i++) {
      const a = Math.random() * Math.PI * 2,
        velocity = 0.4 + Math.random() * 0.86;
      sparks.push({
        vx: Math.cos(a) * velocity,
        vy: Math.sin(a) * velocity - 0.53,
        r: 1.9 + Math.random() * 4.1,
        a,
      });
    }
  game.bursts.push({ lane, t, quality, points, sparks });
}

export function pressKey(game, key, lane) {
  if (!game || game.freeze !== null || game.activeKeys.has(key)) return;
  const already = [...game.activeKeys.values()].includes(lane);
  game.activeKeys.set(key, lane);
  const t = clock(game);
  game.press[lane] = t + 0.1;
  if (already || game.rejoin !== null) return;
  const when = t - keyboardDelay(game);
  if (when < FIRST_NOTE - game.window || when > game.duration - 0.1) return;
  let closest = null,
    distance = game.window;
  for (let i = game.from; i < game.notes.length; i++) {
    const note = game.notes[i];
    if (note.time > when + game.window) break;
    if (note.done || note.held || note.lane !== lane) continue;
    if (Math.abs(when - note.time) <= distance) {
      closest = note;
      distance = Math.abs(when - note.time);
    }
  }
  if (!closest) {
    if (game.notes.some((note) => note.held && note.lane === lane)) return;
    if (game.from < game.notes.length) judge(game, null, 3);
    return;
  }
  const quality = distance <= 0.063 ? 0 : distance <= 0.112 ? 1 : 2;
  const note = closest;
  const voice = game.sound.hit(lane, quality, arrangement(game, note));
  if (note.end > note.time) {
    danceCue(game, note, quality, t, note.end - note.time);
    note.held = true;
    note.quality = quality;
    note.delta = when - note.time;
    note.voice = voice;
    game.judge = { word: 'Hold', quality: 1, time: t, detail: '' };
    flash(game, lane, t, quality);
  } else judge(game, note, quality, when - note.time);
}

export function releaseKey(game, key) {
  if (!game) return;
  const lane = game.activeKeys.get(key);
  game.activeKeys.delete(key);
  if (
    lane == null ||
    game.freeze !== null ||
    game.rejoin !== null ||
    [...game.activeKeys.values()].includes(lane)
  )
    return;
  for (const note of game.notes)
    if (note.held && note.lane === lane) {
      judge(
        game,
        note,
        clock(game) - keyboardDelay(game) >= note.end - 0.105 ? note.quality : 3,
        note.delta,
      );
    }
}
// Return true once the results screen should replace gameplay.

export function update(game, t) {
  if (game.freeze !== null) return false;
  if (game.rejoin !== null && game.sound.ac.currentTime >= game.origin + game.rejoin)
    game.rejoin = null;
  const count = countdown(game, t);
  if (count !== game.lastCount && count) {
    game.sound.tone(count === 'Go!' ? 1047 : 698, 0.11, 0.16);
    game.lastCount = count;
  }
  if (game.rejoin !== null) return false;
  if (game.mode === 2 && game.rounds * ROUND_SECONDS - t < 4) {
    addRound(game);
    game.notes.splice(0, game.from);
    game.from = 0;
  }
  const now = t - keyboardDelay(game);
  for (let i = game.from; i < game.notes.length; i++) {
    const note = game.notes[i];
    if (note.time > now) break;
    if (note.done) continue;
    if (note.held && now >= note.end - 0.04) judge(game, note, note.quality, note.delta);
    else if (!note.held && now > note.time + game.window) judge(game, note, 3);
  }
  while (game.notes[game.from]?.done) game.from++;
  return t > game.duration + 0.12 || game.lives <= 0;
}

export function countdown(game, t) {
  const beat = game.beat;
  const lead = countdownLead(game, t);
  if (lead <= 0 || lead > beat * 4 + 0.05) return '';
  const count = Math.min(4, Math.ceil(lead / beat));
  return count === 1 ? 'Go!' : String(count - 1);
}

export function countdownLead(game, t) {
  return game.rejoin === null
    ? FIRST_NOTE - t
    : game.origin + game.rejoin - game.sound.ac.currentTime;
}
