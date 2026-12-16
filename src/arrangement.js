import music from './music.json' with { type: 'json' };
import { FIRST_NOTE } from './config.js';

// Each melody row covers two beats in sixteenths. The second key of a pair
// uses an inner chord tone. G major resolves to F minor, so keep B natural.
const melody = music.melody.flat();
export const chords = music.chords;

function harmonyFor(lead, chord, hasCustomPart) {
  if (hasCustomPart) {
    return (
      chord.find((pitch) => pitch % 12 !== lead % 12 && Math.abs(pitch - lead) >= 4) ?? lead + 12
    );
  }
  if (lead - chord[0] >= 7) return chord[0];
  return chord[2] === lead ? chord[1] : chord[2];
}

function dynamicsFor(track, slot) {
  if (track.name === 'Dubstep') return 1.11;
  if (track.name === 'Rap') return 0.76;
  if (track.name !== 'Original') return 0.89;

  // Bring the lead back up through the fourth section before the drop.
  const buildup = 0.69 + (0.29 * (slot % 64)) / 64;
  return [1, 1, 0.64, buildup, 1.08, 1.05][Math.floor(slot / 64)];
}

export function arrangement(game, note) {
  const { track } = game;
  const sixteenth = game.beat / 4;
  const slot =
    Math.round((game.start + note.time - FIRST_NOTE) / sixteenth) % (track.chart?.length || 384);
  const index = slot % melody.length;
  const lead = track.part?.[slot] ?? melody[index];
  const chord = chords[Math.floor(index / 8)];
  const emphasis = index % 4 === 0 ? 1 : index % 2 === 0 ? 0.85 : 0.69;
  return {
    key: note.harmony ? harmonyFor(lead, chord, track.part) : lead,
    accent: dynamicsFor(track, slot) * emphasis * (note.harmony ? 0.74 : 1),
    hold: note.end - note.time,
    layer: note.harmony,
    spacing: note.spacing,
  };
}
