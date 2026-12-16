// Input choreography in body space. Arm angles are measured outwards from
// hanging straight down. Foot goals are local to the dance floor, in Y-up units.
import { Vector3, Quaternion, Euler } from 'three';
const { sin, cos, PI, max, min, sqrt, atan2 } = Math;
const rad = PI / 180,
  V = (...p) => new Vector3(...p),
  Q = () => new Quaternion();
const limit = (t, a = 0, b = 1) => min(b, max(a, t));
const ease = (x) => limit(x) ** 2 * (3 - 2 * limit(x));
const between = (a, b, t) => a + (b - a) * t;
const axes = (x, y, z) => Q().setFromEuler(new Euler(x * rad, y * rad, z * rad, 'YXZ'));
const up = V(0, 1, 0),
  side = V(1, 0, 0),
  toward = V(0, 0, 1);
const turn = (axis, angle) => Q().setFromAxisAngle(axis, angle);
const legLengths = [Math.hypot(0.89, 0.023, 0.002), Math.hypot(1.061, 0.053, 0.003)];
const legAxis = [V(0.002, -0.89, 0.023).normalize(), V(-0.003, -1.061, -0.053).normalize()];

// A cue describes pelvis height and lateral shift, twist, spine and head angles,
// then elbow/wrist directions and the two ankle positions. The same stance can
// lead with either side without flipping the mesh or any texture.
function cue(height, shift, twist, torso, head, arms, feet) {
  return { height, shift, twist, torso, head, arms, feet };
}
function strike(move, p) {
  const snap = sin(Math.PI * limit((p - 0.045) / 0.23)),
    drop = sin(Math.PI * limit(p / 0.4));
  switch (move) {
    case 0: // Disco point
      return cue(
        1.997,
        -0.093,
        10,
        [-6, 13, -9],
        [2, 12, -14],
        [
          [130, 9, 141 + 6 * snap, 4, -7],
          [70, 5, -43, 16, 6],
        ],
        [
          [0.923, 0.161, 0.075, 0, 26],
          [-0.36, 0.16, -0.13, 0, 9],
        ],
      );
    case 1: // Deep side lunge, sweeping the floor
      return cue(
        1.19,
        -0.37,
        -15,
        [19, 18, 26],
        [-12, 10, -19],
        [
          [105, 0, 121 + 9 * snap, -7, 4],
          [30, 20, 5, 12, 6],
        ],
        [
          [1.37, 0.182, 0.16, -9, 45],
          [-0.994, 0.16, 0.045, 0, 36],
        ],
      );
    case 2: // Star jump
      return cue(
        2.18 + 0.068 * snap,
        0,
        3,
        [-7, -5, 3],
        [-6, 14, 5],
        [
          [117, 8, 136, -2, 5],
          [117, 8, 136, -2, 5],
        ],
        [
          [1.22, 0.73, -0.32, 21, 26],
          [-1.22, 0.73, -0.32, 21, 26],
        ],
      );
    case 3: // Dab into the opposite elbow
      return cue(
        1.895,
        -0.09,
        2,
        [13, -20, 14],
        [23, -19, 17],
        [
          [102, -3, 115, -6, 4],
          [103, 39, -74, 25, -18],
        ],
        [
          [0.963, 0.159, 0.056, 0, 18],
          [-0.63, 0.16, -0.13, 0, 16],
        ],
      );
    case 4: // High side kick
      return cue(
        2.052,
        -0.15,
        -17,
        [-7, 19, 17],
        [6, 25, -14],
        [
          [52, 26, -39, 41, 3],
          [105, 10, 148, 14, 6],
        ],
        [
          [1.716, 1.92 + 0.28 * snap, 0.26, -45, 64],
          [-0.465, 0.16, -0.01, 0, 12],
        ],
      );
    case 5: // Rock slide, the forward hand holds the neck and the other strums
      return cue(
        1.156,
        -0.07,
        23,
        [-25, -20, -10],
        [3, -18, 9],
        [
          [35, 24, 100, 16, 25],
          [32, 23, -55 - 36 * drop, 18, -15],
        ],
        [
          [0.86, 0.345, -0.82, 23, 10],
          [-0.85, 0.16, 0.71, 0, 32],
        ],
      );
    case 6: // Running leap
      return cue(
        2.183 + 0.087 * snap,
        0,
        13,
        [9, 10, 6],
        [-9, -26, -8],
        [
          [61, -40, 38, -50, 7],
          [98, 45, 159, 17, 13],
        ],
        [
          [0.575, 0.995, 1.035, 0, 8],
          [-0.506, 0.889, -1.25, 49, 11],
        ],
      );
    case 7: // Archer
      return cue(
        1.686,
        0.183,
        12,
        [3, 18, -8],
        [-5, 16, 0],
        [
          [96, 4, 91, 5, -8],
          [94, 21, -119, 25, 3],
        ],
        [
          [1.18, 0.16, 0.31, 0, 26],
          [-0.793, 0.16, -0.24, 0, 14],
        ],
      );
    case 8: // Double hit
      return cue(
        2.11 + 0.12 * snap,
        0,
        0,
        [-8, 0, -3],
        [-5, 5, 4],
        [
          [87, 5, 166, 14, 20],
          [87, 5, 166, 14, 20],
        ],
        [
          [0.81, 0.485, -0.59, 23, 12],
          [-0.81, 0.485, -0.59, 23, 12],
        ],
      );
    default: // Off-balance step
      return cue(
        1.788,
        0.166,
        -19,
        [25, 12, -23],
        [7, -16, 15],
        [
          [72, -24, 107, -20, -12],
          [114, 27, 161, -11, 18],
        ],
        [
          [0.7, 0.16, -0.22, 0, 16],
          [-0.55, 0.48, 0.909, -26, 32],
        ],
      );
  }
}

// The heels slide forward, the hips land and rebound, then both legs tuck for
// the push back to standing. The timing is on the same pausable clock as notes.
const fallKeys = [
  [0, 2.1, 0, 1, 0, 0.16, 0.02, 38, 29, 0],
  [0.12, 1.862, 20, -21, 14, 0.36, 0.83, 88, 134, 17],
  [0.235, 1.204, 32, -37, 22, 0.61, 1.5, 129, 153, 34],
  [0.338, 0.341, 40, -45, 35, 0.29, 1.86, 106, 76, 38],
  [0.437, 0.473, 41, -32, 25, 0.55, 1.83, 73, 20, 35],
  [0.546, 0.341, 41, -19, 18, 0.205, 1.832, 33, 42, 20],
  [0.66, 0.341, 39, -10, 11, 0.196, 1.736, 27, 34, 24],
  [0.81, 0.67, 30, 37, -23, 0.161, 0.73, 36, 27, 63],
  [0.93, 1.268, 19, 26, -18, 0.16, 0.145, 66, 65, 48],
  [1.08, 2.035, 0, -6, 4, 0.16, 0, 39, 42, 16],
  [1.22, 2.15, 0, 0, 0, 0.16, 0, 24, 21, 0],
];
function slip(t) {
  const idx = max(
    1,
    fallKeys.findIndex((row) => row[0] >= t),
  );
  const a = fallKeys[idx - 1],
    b = fallKeys[idx];
  const t0 = limit((t - a[0]) / (b[0] - a[0]));
  const k = idx === 3 ? t0 * t0 : idx === 4 ? 1 - (1 - t0) ** 2 : ease(t0);
  const [, h, twist, pitch, nod, height, z, arm, fore, back] = a.map((val, i) =>
    between(val, b[i], k),
  );
  const landing = ease((0.68 - t) / 0.14) * ease((t - 0.217) / 0.12);
  return cue(
    h,
    0,
    twist,
    [pitch, 0, 3],
    [nod, -twist * 0.6, -7],
    [
      [arm, -back, fore, -back, 5],
      [arm + 10, -back, fore + 8, -back, -4],
    ],
    [
      [0.625, height, z, -69 * landing, 23],
      [-0.55, height + 0.21 * landing, z * 0.92, -57 * landing, 18],
    ],
  );
}

// Solve each leg from the ankle goal and bend the knee towards a forward pole.
function solveLeg(limb, goal, hipHeight, shift, w) {
  const { s, hip, knee, ankle } = limb;
  const [x, y, z, pitch, yaw] = goal;
  const reach = V(x - shift - 0.198 * s, y - hipHeight + 0.067, z);
  const [a, b] = legLengths,
    dist = limit(reach.length(), b - a + 0.005, a + b - 0.002);
  const axis = reach.normalize(),
    pole = V(s * 0.4, 0.22, 1);
  pole.addScaledVector(axis, -axis.dot(pole)).normalize();
  const along = (dist * dist + a * a - b * b) / (2 * dist);
  const thigh = axis
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole, sqrt(max(0, a * a - along * along)));
  const shin = axis.multiplyScalar(dist).sub(thigh);
  const bind = legAxis.map((v) => V(v.x * s, v.y, v.z));
  const upper = Q().setFromUnitVectors(bind[0], thigh.normalize());
  const lower = Q().setFromUnitVectors(bind[1], shin.normalize());
  hip.quaternion.slerp(upper, w);
  knee.quaternion.slerp(upper.clone().invert().multiply(lower), w);
  ankle.quaternion.slerp(lower.invert().multiply(axes(pitch, s * yaw, 0)), w);
}
function solveArm(limb, targets, w) {
  const { s, arm, elbow, palm } = limb;
  const direction = (a, depth, bind) =>
    turn(toward, s * a * rad)
      .multiply(turn(side, -depth * rad))
      .multiply(turn(toward, -s * bind));
  const upper = direction(targets[0], targets[1], atan2(0.242, 0.574));
  const lower = direction(targets[2], targets[3], atan2(0.27, 0.539));
  arm.quaternion.slerp(upper, w);
  elbow.quaternion.slerp(upper.invert().multiply(lower), w);
  palm.quaternion.slerp(axes(-6, s * 18, s * targets[4]), w);
}

// Layer a short list of timed gestures over the track dance. The previous pose
// stays visible through the attack of the next one even on rapid sixteenths.
export function perform(rig, time, actions) {
  if (!actions?.length) return;
  const { root, spine, head, sides } = rig,
    baseYaw = root.rotation.y;
  let lateral = 0,
    influence = 0;
  const goals = sides.map(({ s, hip, knee, ankle }) => {
    const foot = ankle.position
      .clone()
      .applyQuaternion(knee.quaternion)
      .add(knee.position)
      .applyQuaternion(hip.quaternion)
      .add(hip.position);
    return [foot.x, root.position.y + foot.y, foot.z, 0, 5];
  });
  for (const event of actions) {
    const age = time - event.t;
    if (age < 0 || age >= event.length) continue;
    const fall = event.move === 10,
      trip = event.move === 9;
    const attack = event.recover ? 0.18 : fall ? 0.117 : trip ? 0.088 : 0.096;
    const release = fall ? 0.23 : trip ? 0.217 : 0.242;
    const w = ease(age / attack) * ease((event.length - age) / release) * event.strength;
    if (w < 0.0001) continue;
    const p = fall ? slip(age) : strike(event.move, age);
    const sign = event.dir,
      shift = p.shift * sign,
      yaw = baseYaw + sign * p.twist * rad;
    lateral = between(lateral, shift, w);
    influence += w * (1 - influence);
    const [x, y, z] = p.torso,
      [a, b, c] = p.head;
    root.position.lerp(V(shift * cos(yaw), p.height, -shift * sin(yaw)), w);
    root.quaternion.slerp(turn(up, yaw), w);
    spine.quaternion.slerp(axes(x, y * sign, z * sign), w);
    head.quaternion.slerp(axes(a, b * sign, c * sign), w);
    for (const limb of sides) {
      const i = limb.s === sign ? 0 : 1;
      solveArm(limb, p.arms[i], w);
      const goal = goals[+(limb.s > 0)];
      p.feet[i].forEach((v, j) => {
        goal[j] = between(goal[j], j === 0 ? v * sign : v, w);
      });
    }
  }
  // Solve after blending ankle positions so a planted foot stays at floor level
  // throughout a transition, even when the body drops into a deep lunge.
  if (influence > 0)
    sides.forEach((limb, i) =>
      solveLeg(limb, goals[i], root.position.y, lateral, ease(influence / 0.095)),
    );
}
