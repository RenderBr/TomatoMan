import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { arrangement } from '../src/arrangement.js';
import { createSession, addRound } from '../src/charts.js';
import { createCatalog, recordKey, levels, modes } from '../src/config.js';
import { accuracy, clock, pressKey, releaseKey, update } from '../src/gameplay.js';

// The Python renderer writes one JSON declaration per line before the audio.
// Read only the metadata, without running generated scripts in the test process.
function metadata(file, name) {
  const source = readFileSync(file, 'utf8');
  const prefix = 'const ' + name + '=';
  const start = source.indexOf(prefix);
  assert.notEqual(start, -1, 'Missing ' + name);
  return JSON.parse(source.slice(start + prefix.length, source.indexOf(';', start)));
}
const tracks = createCatalog({
  genres: metadata('assets/library.js', 'genres'),
  dubstep: metadata('assets/remixes.js', 'dubstep'),
  remixPatterns: metadata('assets/remixes.js', 'remixPatterns'),
});

function session(song = 0, mode = 0, level = 0) {
  const sound = { ac: { currentTime: 0 }, hit() {}, playNote() {}, streak() {}, tone() {} };
  const game = createSession({ song, mode, level, motion: true, offset: 0 }, tracks[song], sound);
  game.origin = 0;
  return game;
}

function playPerfectly(game) {
  // Include both mirror transitions in Endless.
  if (game.mode === 2) while (game.rounds < 13) addRound(game);
  const releases = [-1, -1, -1, -1];
  const input = [];
  const count = game.notes.length;
  for (const note of game.notes) {
    const { lane, time, end } = note;
    const part = arrangement(game, note);
    assert.ok(Number.isInteger(lane) && lane >= 0 && lane < 4);
    assert.ok(time - releases[lane] >= 0.243, 'Notes overlap in lane ' + lane);
    assert.ok(Number.isFinite(part.key) && part.accent > 0);
    assert.ok(end >= time && end < game.duration && time <= game.duration - 0.1);
    releases[lane] = end;
    input.push(
      { time, lane, press: true },
      { time: Math.max(time + 0.045, end), lane, press: false },
    );
  }
  for (const { time, lane, press } of input.sort((a, b) => a.time - b.time)) {
    game.sound.ac.currentTime = time;
    update(game, time);
    if (press) pressKey(game, lane, lane);
    else releaseKey(game, lane);
  }
  assert.equal(game.activeKeys.size, 0);
  assert.equal(game.combo, count);
  assert.deepEqual(game.totals, [count, 0, 0, 0]);
  assert.equal(accuracy(game), 100);
  return count;
}

test('Every chart is playable and has an independent high score', (t) => {
  const records = new Set();
  let total = 0;
  for (const [song, track] of tracks.entries()) {
    for (const mode of modes.keys()) {
      let previous = 0;
      for (const level of levels.keys()) {
        const game = session(song, mode, level);
        records.add(recordKey(mode, level, song));
        const count = playPerfectly(game);
        assert.ok(count > previous, track.name + ' ' + modes[mode].name + ' ' + levels[level]);
        previous = count;
        total += count;
        if (!song && !mode && level === 2) assert.equal(game.score, 951000);
      }
    }
  }
  assert.equal(records.size, 216);
  assert.equal(total, 56322);
  t.diagnostic(tracks.length + ' songs, ' + records.size + ' charts, ' + total + ' perfect notes');
});

test('Early and late hits respect the configured input offset', () => {
  for (const [delta, quality, points] of [
    [-0.08, 'Great', 800],
    [0.13, 'Good', 500],
    [0, 'Perfect', 1000],
  ]) {
    const game = session();
    game.prefs.offset = 75;
    const note = game.notes[0];
    game.sound.ac.currentTime = note.time + 0.075 + delta;
    pressKey(game, 'key', note.lane);
    assert.equal(game.judge.word, quality);
    assert.equal(game.score, points);
    assert.equal(accuracy(game), points / 10);
  }
});

test('A second binding keeps a hold alive until the last key is released', () => {
  const game = session(0, 0, 1);
  const note = game.notes.find((n) => n.end > n.time);
  game.sound.ac.currentTime = note.time;
  pressKey(game, 'key', note.lane);
  pressKey(game, 'touch', note.lane);
  releaseKey(game, 'key');
  assert.ok(note.held);
  releaseKey(game, 'touch');
  assert.equal(game.judge.word, 'Miss');
  assert.equal(game.extras, 0);
});

test('Endless deducts lives for extra taps, restores a life at 20 and ends on a miss', () => {
  const game = session(0, 2);
  game.sound.ac.currentTime = game.notes[0].time;
  pressKey(game, 'extra', (game.notes[0].lane + 1) % 4);
  releaseKey(game, 'extra');
  assert.equal(game.lives, 4);
  assert.equal(game.extras, 1);
  for (const note of game.notes.slice(0, 20)) {
    game.sound.ac.currentTime = note.time;
    pressKey(game, 'key', note.lane);
    releaseKey(game, 'key');
  }
  assert.equal(game.lives, 5);
  assert.equal(game.combo, 20);
  assert.equal(update(game, game.notes[24].time + 0.2), true);
  assert.equal(game.lives, 0);
  assert.equal(game.combo, 0);
});

test('Paused and rejoining sessions ignore input and keep the clock frozen', () => {
  const game = session();
  game.freeze = 1;
  game.sound.ac.currentTime = 4;
  pressKey(game, 'key', 0);
  assert.equal(clock(game), 1);
  assert.equal(game.activeKeys.size, 0);
  game.rejoin = game.freeze;
  game.freeze = null;
  game.origin = 6;
  pressKey(game, 'key', 0);
  releaseKey(game, 'key');
  assert.equal(clock(game), 1);
  assert.equal(game.extras, 0);
  game.sound.ac.currentTime = 7;
  update(game, clock(game));
  assert.equal(game.rejoin, null);
});
