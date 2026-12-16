import { Stage } from './stage.js';
import { board, drawBoard, laneAt } from './playfield.js';
import { clock, accuracy, pressKey, releaseKey, update } from './gameplay.js';
import { createSession } from './charts.js';
import { createSound } from './audio.js';
import {
  modes,
  levels,
  format,
  recordKey,
  clamp,
  createCatalog,
  FIRST_NOTE,
  TRACK_SECONDS,
} from './config.js';

// The audio packs are classic scripts so that the game also runs from file://.
const songs = createCatalog({ dubstep, genres, remixPatterns });
const $ = (id) => document.getElementById(id);
const defaults = {
  mode: 0,
  level: 1,
  muted: false,
  volume: 80,
  guitar: 88,
  fx: 58,
  offset: 0,
  motion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  scores: {},
};
let prefs = { ...defaults, song: 0 };
try {
  prefs = { ...prefs, ...JSON.parse(localStorage.getItem('tomato-man/short-v2')) };
} catch {}
function save() {
  try {
    localStorage.setItem('tomato-man/short-v2', JSON.stringify(prefs));
  } catch {}
}

const selectedRecord = () => recordKey(prefs.mode, prefs.level, prefs.song);
const bestScore = () => prefs.scores[selectedRecord()] || 0;
const sound = createSound(prefs, songs, $('preview'));
const newSession = () => createSession(prefs, songs[prefs.song], sound);
let scene = 'home',
  modal = '',
  session = null;
const codes = ['KeyD', 'KeyF', 'KeyJ', 'KeyK', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight'];
function showScene(nextScene) {
  sound.cancelPreview();
  scene = nextScene;
  document.body.dataset.scene = nextScene;
  for (const name of ['home', 'choice', 'result']) $(name).hidden = name !== nextScene;
  board.hidden = nextScene !== 'game';
  $('best').textContent = format(Math.max(0, ...Object.values(prefs.scores)));
  $('records').hidden = nextScene !== 'home';
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  if (nextScene === 'choice') updateChoice();
}
function updateChoice() {
  const m = modes[prefs.mode];
  $('instrumentName').textContent = instruments[prefs.song].name;
  $('timbre').textContent = '▶  ' + instruments[prefs.song].name;
  $('nowTrack').textContent = '♫  ' + songs[prefs.song].name;
  $('mode').textContent = m.name;
  $('length').textContent = m.length + '   •   ' + songs[prefs.song].bpm + ' BPM';
  Array.from($('songs').children).forEach((b, i) =>
    b.setAttribute('aria-pressed', String(prefs.song === i)),
  );
  $('desc').textContent = m.text;
  $('modeBest').textContent = 'Best  ' + format(bestScore());
  $('noteCount').textContent = prefs.mode === 2 ? '5 lives' : newSession().notes.length + ' notes';
  Array.from($('difficulty').children).forEach((b, i) =>
    b.setAttribute('aria-pressed', String(prefs.level === i)),
  );
  save();
}
function shift(step) {
  prefs.mode = (prefs.mode + step + modes.length) % modes.length;
  updateChoice();
}
function showModal(kind) {
  sound.cancelPreview();
  modal = kind;
  for (const elem of document.querySelectorAll('dialog>div')) elem.hidden = elem.id !== kind;
  if (kind === 'scores') {
    $('scoreSong').value = String(prefs.song);
    paintScores();
  }
  if (kind === 'library')
    Array.from($('trackGrid').children).forEach((b, i) =>
      b.setAttribute('aria-pressed', String(prefs.song === i)),
    );
  if (!$('modal').open) $('modal').showModal();
  $('modal').scrollTop = 0;
  if (kind === 'paused') $('resume').focus();
}
function hideModal() {
  if ($('modal').open) $('modal').close();
  modal = '';
}
function closeModal() {
  if (modal === 'paused') {
    resume();
    return;
  }
  if (scene === 'game' && modal === 'options') {
    showModal('paused');
    return;
  }
  hideModal();
}
function menu() {
  sound.stop();
  session = null;
  hideModal();
  showScene('home');
}
let launching = false;
async function start() {
  if (launching) return;
  launching = true;
  sound.cancelPreview();
  $('choice').inert = true;
  try {
    await Promise.all([sound.init(), Stage.ready]);
    if (sound.ac.state === 'suspended') await sound.ac.resume();
    hideModal();
    const game = (session = newSession());
    game.origin = sound.ac.currentTime + 4 * game.beat - FIRST_NOTE;
    showScene('game');
    sound.play(game);
  } catch (err) {
    menu();
    console.error(err);
    showScene('choice');
    $('desc').textContent = 'Could not load the recording. Reopen the game in Chrome or Edge.';
  } finally {
    launching = false;
    $('choice').inert = false;
  }
}
function pause() {
  const game = session;
  if (!game || game.freeze !== null || scene !== 'game') return;
  game.freeze = clock(game);
  game.rejoin = null;
  sound.stop();
  game.activeKeys.clear();
  $('pauseSummary').textContent =
    songs[game.song].name +
    ' • ' +
    modes[game.mode].name +
    ' • ' +
    levels[game.level] +
    ' • ' +
    format(game.score);
  showModal('paused');
}
function resume() {
  const game = session;
  if (!game || game.freeze === null) return;
  hideModal();
  sound.init();
  game.lastCount = null;
  if (game.freeze < 0) {
    game.origin = sound.ac.currentTime + 4 * game.beat - FIRST_NOTE;
  } else {
    game.rejoin = game.freeze;
    game.origin = sound.ac.currentTime + game.beat * 3 - game.freeze;
  }
  game.freeze = null;
  sound.play(game);
}
function finish(game) {
  sound.stop();
  session = null;
  const acc = accuracy(game);
  const full = !game.totals[3] && !game.extras && game.combo > 0;
  const high = game.score > bestScore();
  if (high) {
    prefs.scores[selectedRecord()] = game.score;
    save();
  }
  $('rank').textContent =
    acc >= 97 ? 'S' : acc >= 90 ? 'A' : acc >= 80 ? 'B' : acc >= 65 ? 'C' : 'D';
  $('score').textContent = format(game.score);
  $('played').textContent =
    songs[game.song].name + ' • ' + modes[game.mode].name + ' • ' + levels[game.level];
  $('headline').textContent =
    game.mode === 2 ? 'Game over' : full ? 'Full combo!' : acc >= 65 ? 'Stage clear!' : 'Try again';
  $('recordLine').textContent = high ? 'New best score!' : 'Best ' + format(bestScore());
  const rows = [
    ['Accuracy', acc.toFixed(1) + '%'],
    ['Max combo', game.max],
    ['Perfect', game.totals[0]],
    ['Great', game.totals[1]],
    ['Good', game.totals[2]],
    ['Miss / Extra', game.totals[3] + ' / ' + game.extras],
  ];
  $('stats').innerHTML = rows
    .map(([name, val]) => '<div><strong>' + val + '</strong>' + name + '</div>')
    .join('');
  if (game.score > 0)
    (full ? [41, 48, 53, 56, 60, 65, 72] : [41, 48, 53, 60, 65]).forEach((key, i) =>
      sound.playNote(key, 0.35, 0.96, -0.27 + i * 0.09, i * 0.061),
    );
  document.body.dataset.clear = full ? 'full' : high ? 'best' : 'normal';
  showScene('result');
}

function syncSettings() {
  $('instrumentName').textContent = instruments[prefs.song].name;
  document.body.classList.toggle('reduced', prefs.motion);
  for (const [id, out] of [
    ['volume', 'vol'],
    ['guitar', 'guitarVal'],
    ['fx', 'fxVal'],
    ['offset', 'delay'],
  ]) {
    $(id).value = prefs[id];
    $(out).textContent =
      (id === 'offset' && prefs[id] > 0 ? '+' : '') + prefs[id] + (id === 'offset' ? ' ms' : '%');
  }
  $('motion').checked = prefs.motion;
  $('sound')
    .querySelector('use')
    .setAttribute('href', prefs.muted ? '#i-muted' : '#i-volume');
  const label = prefs.muted ? 'Unmute' : 'Mute';
  $('sound').title = label + ' (M)';
  $('sound').setAttribute('aria-label', label);
  sound.volume();
  save();
}
for (const id of ['volume', 'guitar', 'fx', 'offset', 'motion'])
  $(id).oninput = () => {
    prefs[id] = id === 'motion' ? $(id).checked : Number($(id).value);
    if (['volume', 'guitar', 'fx'].includes(id)) prefs.muted = false;
    syncSettings();
  };
$('fx').onchange = () => sound.ui();
$('guitar').onchange = () => sound.hit(2, 0);
$('sound').onclick = () => {
  sound.init();
  prefs.muted = !prefs.muted;
  syncSettings();
  sound.ui();
};
$('settings').onclick = $('pauseSettings').onclick = () => showModal('options');
$('records').onclick = () => showModal('scores');
$('help').onclick = () => showModal('instructions');
$('modal').oncancel = (e) => {
  e.preventDefault();
  closeModal();
};
for (const id of ['close', 'done', 'got', 'ok']) $(id).onclick = closeModal;
$('play').onclick = $('change').onclick = () => showScene('choice');
$('prev').onclick = () => shift(-1);
$('next').onclick = () => shift(1);
function paintScores() {
  const k = Number($('scoreSong').value);
  const data = modes
    .map(
      (m, i) =>
        '<tr><th>' +
        m.name +
        '</th>' +
        levels
          .map((v, j) => '<td>' + format(prefs.scores[recordKey(i, j, k)] || 0) + '</td>')
          .join('') +
        '</tr>',
    )
    .join('');
  $('scoresList').innerHTML =
    '<table><thead><tr><th>Mode</th><th>Easy</th><th>Normal</th><th>Expert</th></tr></thead><tbody>' +
    data +
    '</tbody></table>';
}
songs.forEach(({ name }, i) => {
  const b = document.createElement('button');
  b.innerHTML = '<strong>' + name + '</strong><small>' + instruments[i].name + '</small>';
  b.onclick = () => {
    hideModal();
    pickSong(i);
    $('browse').focus();
  };
  $('trackGrid').append(b);
  $('scoreSong').add(new Option(name, i));
});
$('browse').onclick = () => showModal('library');
$('scoreSong').onchange = paintScores;
function pickSong(i) {
  if (launching) return;
  sound.cancelPreview();
  prefs.song = i;
  sound.prepare(i);
  updateChoice();
}
Array.from($('songs').children).forEach((el, i) => (el.onclick = () => pickSong(i)));
$('audition').onclick = () => {
  sound.init();
  sound.voices.forEach((s) => s.stop());
  [60, 56, 65, 63].forEach((key, i) =>
    sound.playNote(key, 0.65, 0.32, 0, (i * 30) / songs[prefs.song].bpm),
  );
};
$('preview').onclick = () => (sound.request ? sound.cancelPreview() : sound.preview());
Array.from($('difficulty').children).forEach(
  (el, i) =>
    (el.onclick = () => {
      prefs.level = i;
      updateChoice();
    }),
);
$('start').onclick = $('again').onclick = $('retry').onclick = start;
$('pause').onclick = pause;
$('resume').onclick = resume;
document.querySelectorAll('[data-home]').forEach((b) => (b.onclick = menu));
$('full').hidden = !document.fullscreenEnabled;
$('full').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    $('full').hidden = true;
  }
};
document.addEventListener('fullscreenchange', () => {
  $('full')
    .querySelector('use')
    .setAttribute('href', document.fullscreenElement ? '#i-shrink' : '#i-expand');
  $('full').title = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  $('full').setAttribute('aria-label', $('full').title);
});
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && b.id !== 'audition' && b.id !== 'sound' && !b.closest('#demo')) {
    sound.init();
    sound.ui();
  }
});
function tryLane(lane) {
  const b = $('demo').children[lane];
  sound.init();
  sound.hit(lane, 0);
  clearTimeout(b.timer);
  b.classList.add('lit');
  b.timer = setTimeout(() => b.classList.remove('lit'), 163);
}
Array.from($('demo').children).forEach((b, i) => (b.onclick = () => tryLane(i)));
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.code === 'KeyM' && !e.repeat) {
    $('sound').click();
    return;
  }
  if (modal === 'instructions' && codes.includes(e.code)) {
    e.preventDefault();
    if (!e.repeat) tryLane(codes.indexOf(e.code) % 4);
    return;
  }
  if (modal) return;
  if (scene === 'game') {
    if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) pause();
      return;
    }
    const i = codes.indexOf(e.code);
    if (i !== -1) {
      e.preventDefault();
      if (!e.repeat) pressKey(session, e.code, i % 4);
    }
    return;
  }
  if (e.repeat) return;
  if (scene === 'choice' && codes.slice(0, 4).includes(e.code)) {
    e.preventDefault();
    sound.init();
    sound.hit(codes.indexOf(e.code), 0);
    return;
  }
  if (scene === 'choice' && /^Digit[1234]$/.test(e.code)) {
    pickSong(Number(e.code.at(-1)) - 1);
    return;
  }
  if (e.code === 'Escape' && scene !== 'home') {
    menu();
    return;
  }
  if (scene === 'choice' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
    e.preventDefault();
    shift(e.code === 'ArrowLeft' ? -1 : 1);
    return;
  }
  if (scene === 'choice' && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
    e.preventDefault();
    prefs.level = (prefs.level + (e.code === 'ArrowUp' ? 1 : 2)) % 3;
    updateChoice();
    return;
  }
  if ((e.code === 'Enter' || e.code === 'Space') && document.activeElement.tagName !== 'BUTTON') {
    e.preventDefault();
    $({ home: 'play', choice: 'start', result: 'again' }[scene]).click();
  }
});
document.addEventListener('keyup', (e) => releaseKey(session, e.code));
board.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  const lane = laneAt(e.clientX, e.clientY);
  if (lane === null) return;
  e.preventDefault();
  board.setPointerCapture(e.pointerId);
  pressKey(session, 'p' + e.pointerId, lane);
});
for (const ev of ['pointercancel', 'lostpointercapture', 'pointerup'])
  board.addEventListener(ev, (e) => releaseKey(session, 'p' + e.pointerId));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('blur', pause);

let lastDraw = -1;
function loop(ms) {
  requestAnimationFrame(loop);
  if (document.hidden) return;
  const game = session;
  if (!game && ms - lastDraw < 30) return;
  lastDraw = ms;
  const t = game ? clock(game) : 0;
  if (game && update(game, t)) finish(game);
  const hit = game ? clamp(1 - (t - game.glow) / 0.28, 0, 1) : 0;
  const position = Math.max(0, t) + (game?.start || 0);
  const lips = game && t >= 0 ? songs[game.song].lips : null;
  const syllable = (position % TRACK_SECONDS) * 40,
    frame = Math.floor(syllable);
  const mouth = lips
    ? (lips[frame] * (1 - syllable + frame) +
        lips[(frame + 1) % lips.length] * (syllable - frame)) /
      255
    : 0;
  Stage.draw(ms / 1000, {
    scene,
    reduced: prefs.motion,
    position,
    hit,
    lane: game?.lane,
    color: game?.color,
    combo: game?.combo || 0,
    started: !!game,
    reactions: game ? { time: t, moves: game.moves, beat: game.beat, rap: !!lips, mouth } : null,
  });
  if (session) drawBoard(game, t);
}
syncSettings();
showScene('home');
requestAnimationFrame(loop);
