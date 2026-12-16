// Revolved, lobed tomato with a sculpted facial surface. Coordinates are in
// head-local space. The seam runs down the back and both poles close at one point.
const { sin, cos, PI, abs, exp, sqrt, pow } = Math;
const sq = (x) => x * x;
const bump = (u, v) => exp(-u * u - v * v);
function ease(t) {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
}

// Forehead, orbit, jaw and underside measured independently of the highlights.
// Each knot specifies height, forward depth and the power of the cross-section.
const profile = [
  [-0.608, 0, 2],
  [-0.594, 0.241, 2],
  [-0.578, 0.314, 2.08],
  [-0.54, 0.392, 2.16],
  [-0.496, 0.463, 2.28],
  [-0.441, 0.5, 2.33],
  [-0.378, 0.526, 2.34],
  [-0.314, 0.546, 2.34],
  [-0.244, 0.566, 2.33],
  [-0.171, 0.575, 2.36],
  [-0.102, 0.577, 2.33],
  [-0.032, 0.568, 2.19],
  [0.064, 0.563, 2.1],
  [0.141, 0.576, 2.19],
  [0.207, 0.579, 2.32],
  [0.29, 0.557, 2.39],
  [0.373, 0.515, 2.33],
  [0.464, 0.427, 2.2],
  [0.535, 0.316, 2.13],
  [0.59, 0.158, 2.1],
  [0.608, 0, 2],
];
function section(y, k) {
  let i = 1;
  while (i < profile.length - 1 && profile[i][0] < y) i++;
  const a = profile[i - 1],
    b = profile[i],
    p = profile[Math.max(0, i - 2)],
    q = profile[Math.min(i + 1, profile.length - 1)];
  const d = b[0] - a[0],
    t = (y - a[0]) / d;
  const left = (b[k] - p[k]) / (b[0] - p[0]),
    right = (q[k] - a[k]) / (q[0] - a[0]);
  return a[k] + (b[k] - a[k]) * ease(t) + t * (1 - t) * d * ((1 - t) * left - t * right);
}

export function surface(u, v) {
  const a = (u - 0.5) * PI * 2,
    b = (v - 0.5) * PI,
    h = sin(b),
    r = cos(b);
  const groove = 0.56 * cos(5 * a + 1.56) + 0.26 * cos(3 * a + 0.71) - 0.24 * cos(6 * a - 0.24);
  const lobe = 1 + groove * (0.017 + 0.069 * h * h) + 0.077 * h * h;
  const x = 0.621 * r * sin(a) * lobe;
  let z = 0.611 * r * cos(a) * lobe;
  let y =
    0.608 * h +
    (0.059 * groove * ease(r / 0.22) - 0.123) * Math.max(h, 0) ** 4 * exp(-7 * sq(r - 0.07));
  y += 0.023 * sq(h) * Math.max(0, h) + 0.022 * exp(-sq((r - 0.42) / 0.19)) * Math.max(0, h);
  y -= 0.015 * exp(-sq((r - 0.29) / 0.21)) * (h < 0 ? 1 : 0);
  y += 0.033 * exp(-sq(r / 0.315)) * (h < 0 ? 1 : 0);
  if (h > 0.45) y -= 0.053 * bump(x / 0.143, (z - 0.29) / 0.157);
  if (z > 0) {
    const d = abs(x),
      s = abs(sin(a)),
      elevation = 0.608 * h;
    const power = section(elevation, 2);
    const depth = section(elevation, 1) * pow(Math.max(0, 1 - pow(s, power)), 1 / power);
    const blend = ease(cos(a) / 0.56) * ease((0.608 - abs(elevation)) / 0.019);
    z += (depth - z) * blend;
    const G = (cx, cy, w, l) => bump((d - cx) / w, (y - cy) / l);
    // Each eye sits on its own convex cap inside a shallow orbital rim.
    const eyeY = 0.072 + 0.1 * (d - 0.242);
    const radius = sqrt(sq((d - 0.258) / 0.185) + sq((y - eyeY) / 0.116));
    const lid = exp(-sq((radius - 1.075) / 0.184));
    const relief =
      0.033 * G(0.265, 0.222 + 0.29 * (d - 0.26), 0.2, 0.084) -
      0.028 * G(0.238, eyeY, 0.18, 0.14) +
      0.059 * G(0.268, eyeY, 0.15, 0.131) +
      0.011 * lid +
      0.035 * G(0.296, -0.117, 0.184, 0.151) +
      0.028 * G(0.01, -0.009, 0.063, 0.147) + // bridge
      0.076 * G(0, -0.105, 0.077, 0.061) +
      0.032 * G(0.071, -0.129, 0.047, 0.041) -
      0.015 * G(0.049, -0.141, 0.024, 0.018) +
      0.009 * G(0.03, -0.192, 0.022, 0.05) +
      0.033 * G(0, -0.3, 0.188, 0.15) +
      0.021 * G(0.035, -0.286 - 0.364 * d, 0.078, 0.036) -
      0.012 * G(0, -0.353, 0.11, 0.02) +
      0.03 * G(0, -0.394, 0.106, 0.032) +
      0.022 * G(0, -0.487, 0.152, 0.06);
    z += relief * ease(z / 0.2);
  }
  return [x, y, z];
}
