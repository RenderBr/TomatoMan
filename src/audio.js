import { arrangement } from './arrangement.js';
import { TRACK_SECONDS } from './config.js';

// Playback, note timing and the countdown share a single Web Audio clock.
export function createSound(prefs, songs, previewButton) {
  return {
    init() {
      if (!this.ac) {
        this.ac = new AudioContext({ latencyHint: 'interactive' });
        const ctx = this.ac;
        this.music = ctx.createGain();
        this.sfx = ctx.createGain();
        this.instrument = ctx.createGain();
        this.duck = ctx.createGain();
        // Leave the transients alone until a chord would overload the output.
        const mix = ctx.createGain(),
          limit = ctx.createWaveShaper();
        mix.gain.value = 0.25;
        limit.curve = Float32Array.from({ length: 8193 }, (_, i) => {
          const x = (i - 4096) / 1024,
            d = Math.abs(x);
          return d <= 0.74 ? x : Math.sign(x) * (0.74 + 0.247 * Math.tanh((d - 0.74) / 0.247));
        });
        this.music.connect(this.duck).connect(mix);
        this.instrument.connect(mix);
        // Short, dark stereo reflections sit behind the direct pick sound.
        // Both taps are shorter than a sixteenth, so they never suggest a hit.
        const room = ctx.createBiquadFilter();
        room.type = 'lowpass';
        room.frequency.value = 2450;
        room.Q.value = 0.5;
        this.instrument.connect(room);
        for (const [side, delay] of [
          [-1, 0.023],
          [1, 0.037],
        ]) {
          const tap = ctx.createDelay(0.05),
            level = ctx.createGain(),
            pan = ctx.createStereoPanner();
          tap.delayTime.value = delay;
          level.gain.value = 0.123;
          pan.pan.value = side;
          room.connect(tap).connect(level).connect(pan).connect(mix);
        }
        this.sfx.connect(mix);
        mix.connect(limit).connect(ctx.destination);
        this.voices = new Set();
        this.volume();
        this.buffers = [];
        this.pending = [];
      }
      if (this.ac.state === 'suspended') this.ac.resume();
      if (this.patch !== instruments[prefs.song]) this.prepare(prefs.song);
      return this.load(prefs.song);
    },
    prepare(song) {
      if (!this.ac) return;
      this.voices.forEach((s) => s.stop());
      this.patch = instruments[song];
      const country = song === 2;
      const samples = country ? guitarSamples : this.patch.samples;
      const pitches = { F2: 41, C3: 48, E3: 52, G3: 55, B3: 59, E4: 64, G4: 67, C5: 72 };
      this.bank = Object.entries(samples).map(([name, encoded]) => {
        const data = new Int16Array(Uint8Array.from(atob(encoded), (v) => v.charCodeAt(0)).buffer);
        const b = this.ac.createBuffer(1, data.length, country ? 32000 : 24000);
        const out = b.getChannelData(0);
        for (let i = 0; i < data.length; i++) out[i] = data[i] / 32768;
        return [country ? pitches[name] : Number(name), b];
      });
    },
    load(song) {
      if (this.pending[song]) return this.pending[song];
      const bytes = Uint8Array.from(
        atob(song >= 3 ? libraryAudio[song - 3] : song ? remixes[song - 1] : recording),
        (c) => c.charCodeAt(0),
      );
      return (this.pending[song] = this.ac
        .decodeAudioData(bytes.buffer)
        .then((raw) => {
          // Trim codec padding and complete any missing fraction of the last bar.
          const sr = raw.sampleRate,
            frames = Math.round(TRACK_SECONDS * sr);
          const buf = this.ac.createBuffer(raw.numberOfChannels, frames, sr);
          for (let c = 0; c < raw.numberOfChannels; c++)
            buf.copyToChannel(raw.getChannelData(c).subarray(0, frames), c);
          this.buffers[song] = buf;
          // Keep two decoded tracks handy without retaining the whole album in RAM.
          this.recent = [song, ...(this.recent || []).filter((i) => i !== song)];
          if (this.recent.length > 2) {
            const stale = this.recent.splice(
              this.recent.findLastIndex((i) => i !== prefs.song),
              1,
            )[0];
            this.buffers[stale] = this.pending[stale] = null;
          }
          return buf;
        })
        .catch((e) => {
          this.pending[song] = null;
          throw e;
        }));
    },
    cancelPreview() {
      this.request = null;
      if (this.clip) {
        this.clip.stop();
        this.clip.disconnect();
        this.clip = null;
      }
      previewButton.textContent = '▶ Preview';
    },
    async preview() {
      const song = prefs.song;
      this.cancelPreview();
      const request = (this.request = {});
      previewButton.textContent = '■ Stop';
      try {
        const buf = await this.init();
        if (this.request !== request) return;
        const ctx = this.ac,
          clip = (this.clip = ctx.createBufferSource()),
          gain = ctx.createGain(),
          t = ctx.currentTime;
        clip.buffer = buf;
        clip.connect(gain).connect(this.music);
        gain.gain.setValueAtTime(0, t);
        gain.gain.linearRampToValueAtTime(0.87, t + 0.042);
        gain.gain.setValueAtTime(0.87, t + 7.25);
        gain.gain.linearRampToValueAtTime(0, t + 8);
        clip.onended = () => {
          if (this.request === request) this.cancelPreview();
        };
        clip.start(t, songs[song].highlight, 8);
      } catch {
        if (this.request === request) this.cancelPreview();
      }
    },
    volume() {
      if (!this.ac) return;
      const t = this.ac.currentTime;
      this.music.gain.setTargetAtTime(prefs.muted ? 0 : prefs.volume * 0.0094, t, 0.015);
      this.instrument.gain.setTargetAtTime(prefs.muted ? 0 : prefs.guitar * 0.01, t, 0.012);
      this.sfx.gain.setTargetAtTime(prefs.muted ? 0 : prefs.fx * 0.01, t, 0.015);
    },
    makeRoom(hold) {
      if (!this.player || prefs.muted || !prefs.guitar) return;
      const gain = this.duck.gain,
        t = this.ac.currentTime;
      // A second string or fast repeat extends one dip, never stacks two dips.
      gain.cancelScheduledValues(t);
      gain.setTargetAtTime(1 - (0.105 * prefs.guitar) / 100, t, 0.017);
      gain.setTargetAtTime(1, t + 0.089 + hold * 0.64, 0.136);
    },
    tone(hz, length = 0.075, vol = 0.13, delay = 0, end = hz, pan = 0, shape = 'sine') {
      if (!this.ac || prefs.muted || !prefs.fx) return;
      const ctx = this.ac,
        o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime + delay;
      o.type = shape;
      o.frequency.setValueAtTime(hz, t);
      o.frequency.exponentialRampToValueAtTime(end, t + length);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + length);
      o.connect(g);
      if (pan && ctx.createStereoPanner) {
        const p = ctx.createStereoPanner();
        p.pan.value = pan;
        g.connect(p).connect(this.sfx);
      } else g.connect(this.sfx);
      o.start(t);
      o.stop(t + length + 0.01);
    },
    // All playing voices stay in tune, including long notes and releases.
    playNote(midi, amp, length, pan = 0, delay = 0) {
      if (!this.ac || prefs.muted || !prefs.guitar) return;
      const [key, buffer] = this.bank.reduce((a, b) =>
        Math.abs(a[0] - midi) <= Math.abs(b[0] - midi) ? a : b,
      );
      const ctx = this.ac,
        s = ctx.createBufferSource(),
        g = ctx.createGain(),
        p = ctx.createStereoPanner();
      const time = ctx.currentTime + delay,
        rate = 2 ** ((midi - key) / 12);
      length = Math.min(length, 1.21 / rate);
      s.buffer = buffer;
      amp *= this.patch.level;
      s.playbackRate.setValueAtTime(rate, time);
      g.gain.setValueAtTime(0, time);
      g.gain.linearRampToValueAtTime(amp, time + Math.min(0.008, length * 0.12));
      const release = time + length - Math.min(0.15, length * 0.5);
      g.gain.exponentialRampToValueAtTime(amp * 0.46, release);
      g.gain.exponentialRampToValueAtTime(0.0001, time + length);
      p.pan.value = pan;
      s.connect(g).connect(p).connect(this.instrument);
      this.voices.add(s);
      s.onended = () => {
        this.voices.delete(s);
        s.disconnect();
        g.disconnect();
        p.disconnect();
      };
      s.start(time);
      s.stop(time + length + 0.003);
      return s;
    },
    hit(lane, q, part = { key: [53, 56, 60, 65][lane], hold: 0, accent: 1 }) {
      const { key, hold, accent, layer, spacing = 2 } = part,
        p = (lane - 1.5) * 0.084;
      this.makeRoom(hold);
      const amp = accent * [0.67, 0.61, 0.55][q];
      // Let sparse phrases ring out, and damp the strings on quick changes.
      const length = hold
        ? hold + 0.15
        : Math.min(0.565, 0.147 + 0.119 * spacing) * this.patch.gate;
      return this.playNote(key, amp, length, p, layer ? 0.008 : 0);
    },
    streak(g, n) {
      // Accent the same pitch class at the attack. Avoid an extra run of
      // unrelated notes over the next chord, especially on short Expert runs.
      const { key, accent } = arrangement(g, n);
      this.playNote(key <= 60 ? key + 12 : key - 12, 0.204 * accent, 0.302, -0.18, 0.009);
    },
    ui() {
      this.tone(523, 0.078, 0.116, 0, 698);
      this.tone(1046, 0.085, 0.055, 0.027);
    },
    stop() {
      if (this.duck) {
        this.duck.gain.cancelScheduledValues(this.ac.currentTime);
        this.duck.gain.setValueAtTime(1, this.ac.currentTime);
      }
      this.voices?.forEach((s) => s.stop());
      if (this.player) {
        this.player.stop();
        this.player.disconnect();
        this.player = null;
      }
    },
    play(game) {
      this.stop();
      const ctx = this.ac,
        source = (this.player = ctx.createBufferSource());
      source.buffer = this.buffers[game.song];
      source.loop = game.mode === 2;
      source.loopStart = 0;
      source.loopEnd = TRACK_SECONDS;
      const fade = ctx.createGain();
      source.connect(fade).connect(this.music);
      const start = Math.max(ctx.currentTime, game.origin);
      const pos = Math.max(0, start - game.origin);
      // Preserve the exact playback phase after pausing, including a wrap.
      const offset = (game.start + pos) % TRACK_SECONDS;
      if (pos >= game.duration) return;
      if (pos > 0) {
        fade.gain.setValueAtTime(0, start);
        fade.gain.linearRampToValueAtTime(1, start + 0.012);
      }
      source.start(start, offset);
      if (Number.isFinite(game.duration)) {
        const end = game.origin + game.duration;
        fade.gain.setValueAtTime(1, Math.max(start + 0.012, end - 0.081));
        fade.gain.linearRampToValueAtTime(0, end);
        source.stop(end);
      }
    },
  };
}
