// Timing is measured from the first picture of the supplied 57.6 second Short.
// The walk into each turn has its own foot phase, independent of scoring.
const { PI, sin, cos, min, max, abs } = Math;
const sat = (x) => min(1, max(0, x)),
  ease = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
const ramp = (x, a, b) => ease((x - a) / (b - a));
const span = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
const TAU = PI * 2;
const turns = [
  [0, -2.03],
  [0.48, -1.29],
  [1.03, -0.53],
  [1.52, -0.13],
  [2.56, 0.26],
  [3.83, 0.033],
  [4.75, -0.09],
  [5.57, 0.126],
  [6.92, -0.23],
  [7.58, -0.19],
  [9.52, -0.586],
  [10.38, -0.29],
  [11.16, -0.475],
  [12.48, -0.36],
  [13.48, -0.716],
  [14.45, -0.55],
  [15.33, -0.427],
  [16.6, -0.717],
  [16.85, -0.44],
  [17.08, 0.411],
  [17.25, 1.53],
  [18.57, 1.23],
  [19.32, 0.56],
  [20.7, -0.23],
  [21.64, -0.464],
  [22.15, -0.185],
  [23.64, -0.23],
  [24.59, 0.13],
  [25.52, -0.161],
  [26.43, 0.204],
  [27.66, 0.55],
  [30, 0.37],
  [31.37, 0.57],
  [32.59, 0.4],
  [33.36, 0.597],
  [34.24, 0.476],
  [35.27, 0.537],
  [36.06, 0.715],
  [36.54, 0.184],
  [36.95, -0.35],
  [37.26, -0.89],
  [37.57, -1.44],
  [37.94, -2.12],
  [38.55, -3.22],
  [39.12, -4.51],
  [39.46, -4.79],
  [40.46, -5.61],
  [41.47, -5.923],
  [42.18, -6.23],
  [43.17, -6.03],
  [44.57, -6.31],
  [45.52, -6.18],
  [46.58, -6.555],
  [47.9, -6.51],
  [49.36, -6.86],
  [50.76, -6.57],
  [51.76, -6.76],
  [52.8, -6.49],
  [53.8, -6.97],
  [54.49, -7.12],
  [55.58, -7.81],
  [56.75, -7.9],
  [57.6, -2.03 - TAU],
];
function yaw(t) {
  const i = turns.findIndex((e) => e[0] > t);
  if (i < 1) return turns.at(-1)[1];
  const a = turns[i - 1],
    b = turns[i],
    p = turns[max(0, i - 2)],
    q = turns[min(i + 1, turns.length - 1)];
  const dt = b[0] - a[0],
    u = (t - a[0]) / dt;
  const m0 = (b[1] - p[1]) / (b[0] - p[0]),
    m1 = (q[1] - a[1]) / (q[0] - a[0]);
  return a[1] + (b[1] - a[1]) * ease(u) + dt * u * (1 - u) * (m0 * (1 - u) - m1 * u);
}
export function choreograph(
  { root, spine, neck, head, sides },
  seconds,
  play,
  hit,
  reduced,
  angle = 0,
  lane = 0,
  beat = 0.6,
  rap = false,
) {
  const t = (reduced ? 0 : seconds) % 57.6;
  const active = play && !reduced,
    phase = ((t - 0.035) * TAU) / beat;
  const cool = active ? span(t, 17.8, 18.6, 36.95, 37.41) : 1;
  const up = active ? span(t, 32.8, 34.95, 37.62, 38.21) : 1;
  const walk1 = span(t, 16.82, 17.41, 18.53, 19.39),
    walk2 = span(t, 36.36, 36.99, 37.69, 38.21);
  const walk = active ? walk1 + walk2 : 0;
  const step = walk * cos(((t - (walk1 > 0 ? 17.46 : 37.41)) * TAU) / 1.037);
  const energy = active
    ? 1 - 0.69 * span(t, 19.05, 19.55, 28.65, 32.43) + 0.18 * span(t, 33.1, 33.7, 36.1, 36.69)
    : 0.16;
  const wave = sin(phase / 2),
    sway = wave * energy * (1 - walk),
    pulse = 0.5 + 0.5 * cos(phase);
  const bodyYaw = active
    ? rap
      ? 0.32 * sin(phase / 8) + 0.12 * sin(phase / 2)
      : yaw(t)
    : 0.557 + 0.028 * sin(1.71 * t);
  const dir = lane < 2 ? -1 : 1;
  const bend = 0.051 + (0.11 + 0.21 * pulse) * energy * (1 - walk) + hit * 0.09;
  const forward = 0.83 * (1 - cos(0.555 * step)) + 0.91 * (1 - cos(0.54 * step));
  root.position.set(0.043 * sway, 2.17 - 1.925 * (1 - cos(0.5 * bend)) - forward, 0);
  root.rotation.set(0, bodyYaw + angle, 0.019 * sway, 'YXZ');
  spine.rotation.set(
    -0.018 - 0.128 * up - 0.061 * walk,
    0.045 * sway - 0.084 * step,
    -0.074 * sway - 0.031 * hit * dir + 0.053 * up,
    'YXZ',
  );
  neck.rotation.set(
    0.022 - 0.012 * energy,
    0.025 * sin(phase * 0.25) * energy,
    0.016 * sway,
    'YXZ',
  );
  head.rotation.set(
    0.09 - 0.195 * up + 0.055 * energy * sin(phase - 0.79) + 0.014 * sin(2.53 * t) + 0.061 * walk2,
    -0.023 + 0.054 * energy * sin(t * 2.55) + 0.034 * hit * dir,
    0.032 * sway - 0.126 * up + 0.013 * cos(t * 2.2),
    'YXZ',
  );
  head.scale.y = 0.997 - 0.024 * up;
  for (const { s, hip, knee, ankle, arm, elbow, palm } of sides) {
    const swing = step * s;
    const stride = walk * max(0, -sin(((t - (walk1 > 0 ? 17.46 : 37.41)) * TAU) / 1.037) * s);
    const lifted = active && dir === s ? hit : 0;
    const out = lane === 0 || lane === 3;
    const high = 0.047 * energy * sin(phase + 0.53) + 0.009 * sin(t * 2.1);
    arm.rotation.set(
      0.086 * s * sway + 0.24 * swing + 0.04 - (out ? 0.06 : 0.299) * lifted - 0.158 * up,
      -0.07 * s,
      s *
        (high +
          (out ? 0.449 : 0.189) * lifted -
          0.215 * walk -
          0.033 +
          0.083 * up +
          0.029 * sin(phase * 0.51) * energy),
      'ZXY',
    );
    elbow.rotation.set(
      -0.106 - (out ? 0.16 : 0.49) * lifted - 0.087 * walk,
      0.022 * s,
      s * (0.077 * energy * sin(phase - 0.43) + 0.065 * lifted),
      'ZXY',
    );
    palm.rotation.set(
      0.018 * wave * energy,
      s * 0.23,
      -s * (0.027 + 0.089 * sway + 0.049 * lifted),
    );
    hip.rotation.set(
      -bend / 2 - 0.54 * swing - 0.269 * stride + 0.032 * s * up,
      0,
      -0.022 * sway + 0.004 * s,
    );
    // Clear lateral rotation from the previous frame's kick or landing.
    knee.rotation.set(bend + 0.493 * stride, 0, 0);
    ankle.rotation.set(
      -bend / 2 + 0.54 * swing - 0.208 * stride + max(0, -swing) * 0.43 - 0.032 * s * up,
      s * 0.064 + 0.157 * up,
      -0.006 * s,
    );
  }
  return { up, cool };
}
