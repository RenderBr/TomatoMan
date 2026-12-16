import { modes, FIRST_NOTE, ROUND_SECONDS, TRACK_SECONDS } from './config.js';

// Four bars per row, four sixteenths per beat. A digit indicates the first
// difficulty that plays the note. The fourth row leaves space before the drop.
const originalChart = [
  '1.23 1.2. 1.33 1.2. 1.3. 1.23 1.3. 1.2. 1.23 1.23 1.2. 1.2. 1.3. 1.23 1.3. 1.2.',
  '1.23 1.2. 1.2. 1.2. 1.23 1.3. 1.23 1.3. 1.23 1.2. 1.23 1.2. 1.23 1.2. 1.3. 1.2.',
  '1.3. 2.3. 1.2. 2... 1.2. 2.3. 1... 2.3. 1.2. 2.3. 1.3. 2.2. 1... 2.3. 1.2. 1.3.',
  '1.23 1.2. 1.3. 1.2. 1.23 1.2. 1.23 1.3. 1.23 1.2. 1.23 1.2. 1323 1323 1.2. ....',
  '1.23 1.2. 1.33 1.2. 1.3. 1.2. 1.3. 1.2. 1.23 1.23 1.2. 1.2. 1.3. 1.23 1.3. 1.2.',
  '1.23 1.2. 1.2. 1.2. 1.23 1.3. 1.23 1.3. 1.23 1.2. 1.23 1.2. 1.23 1.2. 1.3. 1...',
].map((row) => row.replaceAll(' ', ''));
const lanePatterns = [
  '012321031203213021032130',
  '320123103210230120321203',
  '021312031032103201230132',
  '302132031201320321030213',
  '102302132103012303120231',
  '310201232013201203210320',
];
// Expert chords follow the rhythmic accents of each arrangement.
function isChordStep(track, bar, tick) {
  switch (track.name) {
    case 'Reggae':
      return tick === 6 || tick === 14;
    case 'Rap':
    case 'Rock':
      return tick === 4 || tick === 12;
    case 'Dubstep':
    case 'Trap':
      return tick === 8;
    default:
      return tick === 8 || (tick === 0 && bar % 2 === 0);
  }
}

function riffDifficulty(riff, tick, quiet) {
  if (tick % 4 === 0) return 0;
  if (riff.includes(tick) || (!quiet && tick % 8 === 6)) return 1;
  if (tick % 2 === 0 || (!quiet && [1, 5, 7, 11, 15].includes(tick))) return 2;
  return -1;
}

// The renderer exports either a full chart or eight bars of repeating riffs.
function remixHits(game, cycle, bars, step) {
  const { track } = game;
  const start = cycle * ROUND_SECONDS;
  const initialBar = Math.round(game.start / step / 16);
  const hits = [];
  for (let localBar = 0; localBar < bars; localBar++) {
    const bar = (initialBar + cycle * bars + localBar) % (bars * 6);
    const phrase = bar % 8;
    const quiet = track.name === 'Dubstep' ? bar >= 12 && bar < 16 : bar >= 8 && bar < 12;
    for (let tick = 0; tick < 16; tick++) {
      const slot = localBar * 16 + tick;
      // Leave the final judging window open before the result screen.
      if (start + FIRST_NOTE + slot * step > game.duration - 0.1) continue;
      const difficulty = track.chart
        ? track.chart[bar * 16 + tick]
        : riffDifficulty(track.patterns[phrase], tick, quiet);
      if (difficulty < 0 || difficulty > game.level) continue;
      const pair = track.chart ? isChordStep(track, bar, tick) : tick === 4 || tick === 12;
      hits.push({ slot, tick, phrase, quiet, pair });
    }
  }
  return hits;
}

function leadLane(game, hit, index) {
  const offset = index + hit.phrase;
  if (game.track.chart) {
    const path = lanePatterns[game.song % lanePatterns.length];
    return Number(path[(offset + game.song) % path.length]);
  }
  if (game.track.name === 'Dubstep') return hit.tick === 8 ? 3 : offset % 3;
  return [0, 1, 2, 3, 2, 1, 3, 0][offset % 8];
}

const LANE_COOLDOWN = 0.249;

function remixRound(game) {
  const step = game.beat / 4;
  const bars = Math.round(ROUND_SECONDS / (game.beat * 4));
  const cycle = game.rounds++;
  const hits = remixHits(game, cycle, bars, step);
  const availableAt = (game.busy ??= [-1, -1, -1, -1]);
  const mirror = Math.floor(cycle / 6) % 2;
  hits.forEach((hit, index) => {
    const { slot, quiet, pair } = hit;
    const time = FIRST_NOTE + cycle * ROUND_SECONDS + slot * step;
    const gap = (hits[index + 1]?.slot ?? 16 * bars) - slot;
    const length = game.level && gap >= 4 && !pair ? Math.min(gap - 1, 5) : 0;
    const lead = leadLane(game, hit, index);
    const order = [lead, lead ^ 1, 3 - lead, lead ^ 2]
      .map((lane) => (mirror ? 3 - lane : lane))
      .filter((lane) => availableAt[lane] <= time);
    function put(lane, harmony) {
      const end = time + step * length;
      game.notes.push({ time, lane, end, harmony, spacing: gap, done: false, held: false });
      availableAt[lane] = end + LANE_COOLDOWN;
    }
    put(order[0], false);
    if (pair && !quiet && game.level === 2 && order.length >= 2) put(order.at(-1), true);
  });
}

export function addRound(game) {
  if (game.song) return remixRound(game);
  const cycle = game.rounds++,
    start = cycle * 64 + Math.round(game.start / 0.15);
  const sequence = [];
  for (let i = 0; i < 64; i++) {
    const slot = (start + i) % 384,
      row = Math.floor(slot / 64),
      tick = slot % 64;
    if (+originalChart[row][tick] <= game.level + 1) sequence.push({ i, row, tick });
  }
  const path = lanePatterns[Math.floor(start / 64) % 6];
  const at = (index) => {
    const lane = Number(path[index % path.length]);
    return Math.floor(cycle / 6) % 2 ? 3 - lane : lane;
  };
  const availableAt = [-1, -1, -1, -1];
  sequence.forEach(({ i, row, tick }, index) => {
    // Adjacent sixteenths stay on different keys, including the edges of chords.
    const time = FIRST_NOTE + cycle * ROUND_SECONDS + 0.15 * i;
    const candidates = [at(index), 3 - at(index), at(index) ^ 1, (at(index) + 2) % 4];
    const lane =
      candidates.find((v) => time >= availableAt[v] && v !== at(index + 1)) ??
      candidates.find((v) => time >= availableAt[v]);
    const gap = (sequence[index + 1]?.i ?? 64) - i;
    const hold =
      game.level > 0 &&
      gap >= 4 &&
      ([8, 16, 24, 48, 56].includes(tick) || (row === 2 && tick % 8 === 0));
    const length = hold ? Math.min(gap - 1, 4) : 0;
    game.notes.push({
      time,
      lane,
      end: time + length * 0.15,
      spacing: gap,
      done: false,
      held: false,
    });
    availableAt[lane] = time + LANE_COOLDOWN;
    if (game.level === 2 && row !== 2 && !hold && [0, 12, 20, 28, 44, 52, 60].includes(tick)) {
      const possible = [(lane + 2) % 4, 3 - lane, lane ^ 1].filter((v) => time >= availableAt[v]);
      const other =
        possible.find((v) => v !== at(index + 1) && v !== at(index + path.length - 1)) ??
        possible[0];
      game.notes.push({
        time,
        lane: other,
        end: time,
        spacing: gap,
        done: false,
        held: false,
        harmony: true,
      });
      availableAt[other] = time + LANE_COOLDOWN;
    }
  });
}

export function createSession(prefs, track, sound) {
  const { mode, level, song } = prefs;
  const totalRounds = modes[mode].rounds;
  const game = {
    track,
    sound,
    prefs,
    activeKeys: new Map(),
    mode,
    level,
    song,
    beat: 60 / track.bpm,
    rounds: 0,
    notes: [],
    start: mode === 1 ? track.highlight : 0,
    duration: mode === 0 ? TRACK_SECONDS : totalRounds * ROUND_SECONDS,
    score: 0,
    combo: 0,
    max: 0,
    lives: 5,
    totals: [0, 0, 0, 0],
    extras: 0,
    press: [-5, -5, -5, -5],
    bursts: [],
    judge: null,
    glow: -5,
    milestone: null,
    moves: [],
    steps: [0, 0, 0, 0],
    missRun: 0,
    lastFall: -10,
    advance: [1.95, 1.53, 1.25][level],
    window: [0.195, 0.163, 0.136][level],
    freeze: null,
    rejoin: null,
    lastCount: null,
    from: 0,
  };
  const initialRounds = Number.isFinite(totalRounds) ? totalRounds : 3;
  for (let i = 0; i < initialRounds; i++) addRound(game);
  return game;
}
