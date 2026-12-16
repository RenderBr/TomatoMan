import * as T from 'three';
import { surface } from './head.mjs';
import { choreograph } from './dance.mjs';
import { perform } from './moves.mjs';

const { sin, cos, abs, exp, PI } = Math;
const sq = (x) => x * x;
const sat = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
const V = (...v) => new T.Vector3(...v);
function geo(points, indices, uv) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
function fruitGeometry() {
  const points = [],
    indices = [],
    uv = [],
    n = 196,
    m = 136;
  for (let i = 0; i <= m; i++)
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        v = i / m;
      points.push(...surface(u, v));
      uv.push(u, v);
      if (i && j < n) {
        const k = (i - 1) * (n + 1) + j;
        indices.push(k, k + 1, k + n + 1, k + 1, k + n + 2, k + n + 1);
      }
    }
  const g = geo(points, indices, uv);
  const normals = g.attributes.normal;
  for (let i = 0; i <= m; i++) {
    const j = i * (n + 1),
      normal = V()
        .fromBufferAttribute(normals, j)
        .add(V().fromBufferAttribute(normals, j + n))
        .normalize();
    for (const k of [j, j + n]) normals.setXYZ(k, normal.x, normal.y, normal.z);
  }
  return g;
}

// A faceted cut stalk and swept, crinkled sepals growing out of the top dimple.
function crown(parent) {
  const positions = [],
    indices = [],
    colors = [];
  function sprig(rows, palette, flat = false) {
    const spline = new T.CatmullRomCurve3(rows.map(([x, y, z]) => V(x, y, z)));
    const n = flat ? 10 : 14,
      count = (rows.length - 1) * 6;
    let right = V(1, 0, 0);
    for (let j = 0; j <= count; j++) {
      const t = j / count,
        p = spline.getPoint(t),
        along = spline.getTangent(t);
      const a = Math.min(rows.length - 2, Math.floor(j / 6)),
        f = j / 6 - a;
      const r = rows[a][3] * (1 - f) + rows[a + 1][3] * f;
      let up = along.clone().cross(right).normalize();
      right = up.clone().cross(along).normalize();
      for (let i = 0; i < n; i++) {
        const q = (2 * PI * i) / n,
          x = cos(q),
          y = sin(q);
        const offset = r * (flat ? 0.35 : 1) * (y + 0.28 * cos(q * 3 + j * 0.07));
        const pt = p
          .clone()
          .addScaledVector(up, r * x)
          .addScaledVector(right, offset);
        positions.push(...pt.toArray());
        const col = new T.Color(palette[0]).lerp(new T.Color(palette[1]), 0.11 + 0.78 * t * t);
        col.multiplyScalar(0.64 + 0.16 * x + 0.45 * (i % 3 === 0) + 0.75 * (j === count));
        colors.push(...col.toArray());
        if (j) {
          const b = positions.length / 3 - 1,
            c = i === n - 1 ? b - i : b + 1;
          indices.push(b - n, b, c, c, c - n, b - n);
        }
      }
    }
    const k = positions.length / 3 - n;
    for (let i = 1; i < n - 1; i++) indices.push(k, k + i, k + i + 1);
  }
  sprig(
    [
      [0, 0.38, 0.14, 0.07],
      [0, 0.52, 0.22, 0.061],
      [-0.008, 0.576, 0.256, 0.041],
      [-0.032, 0.64, 0.28, 0.032],
      [-0.052, 0.667, 0.29, 0.028],
    ],
    [0x130d15, 0x644937],
  );
  const leaves = [
    [
      [-0.065, 0.569, 0.187],
      [-0.123, 0.69, 0.137],
      [-0.23, 0.742, 0.105],
      [-0.274, 0.791, 0.106],
    ],
    [
      [-0.056, 0.551, 0.244],
      [-0.16, 0.651, 0.262],
      [-0.304, 0.668, 0.246],
      [-0.405, 0.711, 0.209],
    ],
    [
      [-0.012, 0.617, 0.144],
      [-0.028, 0.738, 0.13],
      [-0.006, 0.827, 0.127],
      [-0.039, 0.887, 0.114],
    ],
    [
      [0.068, 0.605, 0.163],
      [0.113, 0.7, 0.159],
      [0.147, 0.737, 0.167],
      [0.14, 0.799, 0.175],
    ],
    [
      [0.085, 0.579, 0.28],
      [0.172, 0.681, 0.268],
      [0.27, 0.692, 0.247],
      [0.351, 0.724, 0.207],
    ],
    [
      [0.095, 0.555, 0.239],
      [0.161, 0.625, 0.332],
      [0.248, 0.629, 0.354],
      [0.318, 0.622, 0.369],
    ],
    [
      [-0.068, 0.59, 0.15],
      [-0.088, 0.679, 0.027],
      [-0.132, 0.713, -0.08],
      [-0.19, 0.75, -0.16],
    ],
  ];
  leaves.forEach(([a, b, c, d], j) =>
    sprig(
      [
        [0, 0.476, 0.214, 0.03],
        [...a, 0.059],
        [...b, 0.041],
        [...c, 0.022],
        [...d, 0.0075],
      ],
      j % 2 ? [0x13171c, 0x4f4032] : [0x111618, 0x425437],
      true,
    ),
  );
  const g = geo(positions, indices);
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mat = new T.MeshPhongMaterial({
    name: 'Calyx',
    color: 0xffffff,
    vertexColors: true,
    shininess: 39,
    specular: 0x785778,
    side: T.DoubleSide,
  });
  const stem = new T.Mesh(g, mat);
  stem.name = 'Calyx';
  stem.scale.set(1.03, 0.95, 0.89);
  stem.position.set(0.003, 0.029, 0.042);
  parent.add(stem);
}

// The body, limbs and digits are one voxel-remeshed Blender sculpt. Weights are
// assigned in the rest pose. Blend through a short band at each joint.
function makeBody(data, material) {
  const buffer = Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer;
  const [nv, nf] = new Uint32Array(buffer, 0, 2);
  const P = new Float32Array(buffer, 8, nv * 3),
    F = new Uint16Array(buffer, 8 + nv * 12, nf * 3);
  const g = geo(P, new T.BufferAttribute(F, 1)),
    uv = [],
    skin = [],
    weights = [],
    colors = [];
  const body = new T.SkinnedMesh(g, material);
  body.name = 'TomatoBody';
  const bones = [];
  function joint(parent, name, x, y, z) {
    const b = new T.Bone();
    b.name = name;
    b.position.set(x, y, z);
    b.userData.slot = bones.length;
    parent.add(b);
    bones.push(b);
    return b;
  }
  const root = joint(body, 'Hip', 0, 2.17, 0),
    spine = joint(root, 'Spine', 0, 0.28, 0);
  const neck = joint(spine, 'Neck', 0, 1.02, 0);
  const head = joint(neck, 'Head', 0, 0.661, 0.025);
  const sides = [-1, 1].map((s, i) => {
    const id = i ? '_L' : '_R';
    const hip = joint(root, 'Thigh' + id, s * 0.198, -0.067, 0);
    const knee = joint(hip, 'Shin' + id, s * 0.002, -0.89, 0.023);
    const ankle = joint(knee, 'Foot' + id, -s * 0.003, -1.061, -0.03);
    const arm = joint(spine, 'Arm' + id, s * 0.38, 0.867, 0);
    const elbow = joint(arm, 'Forearm' + id, s * 0.242, -0.574, 0.005);
    const palm = joint(elbow, 'Hand' + id, s * 0.27, -0.539, 0);
    return { s, hip, knee, ankle, arm, elbow, palm };
  });
  for (let i = 0; i < nv; i++) {
    const x = P[3 * i],
      y = P[3 * i + 1],
      z = P[3 * i + 2],
      d = abs(x);
    const { hip, knee, ankle, arm, elbow, palm } = sides[+(x > 0)];
    const chain = (a, b, t) => {
      skin.push(a.userData.slot, b.userData.slot, 0, 0);
      const w = smooth(t);
      weights.push(1 - w, w, 0, 0);
    };
    const armEdge = 0.284 + 0.099 * smooth((3.32 - y) / 0.21) + 0.23 * Math.max(0, 3.05 - y);
    if (y > 1.56 && d > armEdge) {
      if (y < 2.434) chain(elbow, palm, (2.31 - y) / 0.197);
      else if (y < 3.033) chain(arm, elbow, (2.873 - y + 0.245 * (d - 0.625)) / 0.262);
      else chain(spine, arm, (d - armEdge) / (0.044 + 0.135 * smooth((y - 3.03) / 0.3)));
    } else if (y < 1.64) {
      if (y < 0.652) chain(knee, ankle, (0.289 - y + 0.25 * z) / 0.218);
      else chain(hip, knee, (1.394 - y) / 0.358);
    } else if (y < 2.33) {
      // Fade to the pelvis across the inside of each thigh so the low edge
      // between the legs stays anchored during splits and kicks.
      const band = ((2.305 - y) / 0.49) * smooth((d + 0.016) / 0.211);
      chain(root, hip, band + (1 - band) * smooth((1.873 - y) / 0.208));
    } else if (y < 3.357) chain(root, spine, (y - 2.33) / 0.61);
    else chain(spine, neck, (y - 3.39) / 0.227);
    uv.push((x + 1.2) / 2.4, y / 4);
    const cleft = exp(-sq(x / 0.034) - ((y - 2.065) / 0.204) ** 4) * smooth((-z - 0.1) / 0.083);
    const groove = exp(-sq(x / 0.046) - sq((y - 2.83) / 0.425)) * smooth((-z - 0.055) / 0.075);
    const inner = exp(-sq(x / 0.15) - sq((y - 1.8) / 0.265));
    const occlusion =
      (1 - 0.72 * cleft) *
      (1 - 0.196 * groove) *
      (1 - 0.32 * inner) *
      (1 - 0.49 * smooth((y - 3.31) / 0.239));
    colors.push(occlusion, occlusion, occlusion);
  }
  // Diffuse weights along connected edges. This preserves the space between an
  // arm and the rib cage even when their vertices are close in the rest pose.
  const adjacent = Array.from({ length: nv }, () => []);
  for (let i = 0; i < F.length; i += 3)
    for (let j = 0; j < 3; j++) adjacent[F[i + j]].push(F[i + ((j + 1) % 3)]);
  for (const { s, arm, hip } of sides)
    for (const bone of [arm, hip]) {
      const shoulder = bone === arm,
        child = bone.userData.slot,
        parent = bone.parent.userData.slot;
      const value = new Float32Array(nv),
        next = new Float32Array(nv),
        zone = [];
      for (let i = 0; i < nv; i++) {
        const x = s * P[3 * i],
          y = P[3 * i + 1];
        const inside = shoulder
          ? x > 0.181 && y >= 3.042 && y < 3.468
          : y > 1.649 && y < 2.323 && x > 0.002 && x < 0.52;
        for (let j = i * 4; j < i * 4 + 2; j++) if (skin[j] === child) value[i] = weights[j];
        if (inside) zone.push(i);
      }
      for (let it = 0; it < (shoulder ? 57 : 26); it++) {
        for (const i of zone) {
          let sum = 0;
          for (const j of adjacent[i]) sum += value[j];
          next[i] = 0.34 * value[i] + (0.66 * sum) / adjacent[i].length;
        }
        for (const i of zone) value[i] = next[i];
      }
      for (const i of zone) {
        const v = value[i] * (shoulder ? 1 : smooth((s * P[3 * i]) / 0.069));
        skin[i * 4] = parent;
        skin[i * 4 + 1] = child;
        weights[i * 4] = 1 - v;
        weights[i * 4 + 1] = v;
      }
    }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(skin, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  body.bind(new T.Skeleton(bones));
  body.frustumCulled = false;
  return { body, root, spine, neck, head, sides };
}

export function character(data, load) {
  const voice = { value: 0 };
  const light = { value: 1 },
    expression = { value: 1 },
    mapUp = { value: load('lift') };
  // A red studio key, violet and blue edge lights and two moving softbox reflections.
  // Work in display space for the sampled colors. Lighting follows deformed normals.
  function skin(name) {
    const face = name === 'face';
    const mat = new T.MeshPhongMaterial({ name, map: load(name), vertexColors: !face });
    mat.customProgramCacheKey = () => name;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { liftMap: mapUp, raised: expression, blue: light });
      shader.vertexShader =
        'varying vec3 rest;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nrest=position;',
        );
      if (face) {
        shader.uniforms.voice = voice;
        shader.vertexShader =
          'uniform float voice;\n' +
          shader.vertexShader.replace(
            'rest=position;',
            `
          rest=position;
          float jaw=exp(-pow(abs(position.x)/.169,2.)-pow(abs(position.y+.409)/.118,2.))*smoothstep(.1,.28,position.z);
          float opening=1.-smoothstep(-.397,-.339,position.y);
          transformed.y-=voice*jaw*(.096*opening-.013);
          transformed.z-=voice*jaw*.028;
        `,
          );
      }
      shader.fragmentShader =
        `
      varying vec3 rest;
      uniform float voice;
      uniform float raised;
      uniform float blue;
      uniform sampler2D liftMap;
      float squared(float x){return x*x;}
      float boxShine(vec2 p,vec2 b){
        vec2 q=abs(p)/b;
        return exp(-pow(q.x,3.6)-pow(q.y,3.6));
      }
      ` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec3 n=normalize(normal);
        float nx=n.x, ny=n.y, nz=max(.0,n.z);
        float rim=pow(1.-nz,3.1)*(.20+.80*abs(nx));
        float side=smoothstep(-.88,.48,nx+.27*ny);
        float facing=0.;
        vec3 base=sRGBTransferOETF(diffuseColor).rgb;
        ${
          face
            ? `
          vec3 high=sRGBTransferOETF(texture2D(liftMap,vMapUv)).rgb;
          base=mix(base,high,raised);
          float oral=length(vec2(rest.x/.102,(rest.y+.367)/.032));
          base=mix(base,vec3(.155,.008,.047),smoothstep(.2,.34,rest.z)*smoothstep(.08,.67,voice)*(1.-smoothstep(.57,1.05,oral)));
          facing=smoothstep(.075,.49,rest.z)*smoothstep(-.61,-.46,rest.y);
        `
            : `
          float front=smoothstep(-.045,.119,rest.z);
          base=mix(vec3(.785,.006,.069)*sRGBTransferOETF(vec4(vColor.rgb,1.)).rgb,base,front);
          float armpit=exp(-squared((abs(rest.x)-.321)/.087)-squared((rest.y-3.163)/.194));
          base.r*=1.-.36*armpit;
          float under=smoothstep(3.185,3.56,rest.y);
          base.r*=1.-under*.27;
        `
        }
        float contrast=mix(1.,.51,blue);
        float key=.208+.85*side+.072*ny;
        key=mix(1.01,key,contrast);
        ${face ? 'key=mix(key,1.08,raised*.57);' : 'key=mix(key,1.058,.42*smoothstep(.0,.16,rest.z));'}
        float sculpt=(1.-.91*facing);
        vec3 paint=base*mix(vec3(1.),vec3(key,.83+.5*side,.77+.22*side),sculpt);
        float shade=1.-side;
        paint+=vec3(.012,.002,.089)*shade*sculpt;
        float lite=boxShine(vec2(nx-.477-.11*ny,ny-.312),vec2(.116,.171));
        float haze=exp(-squared((nx-.46)/.275)-squared((ny-.35)/.32));
        float glint=exp(-squared((nx+.37)/.082)-squared((ny-.818)/.046));
        ${
          face
            ? `
          // Wide, warm highlights on soft skin. The glow wraps around
          // the jaw and temples and follows the head through each turn.
          float sheen=exp(-squared((nx-.51)/.34)-squared((ny-.32)/.38));
          paint+=vec3(.133,.147,.142)*(lite*.32+sheen*.62+glint*.29)*sculpt;
          paint+=vec3(.087,.022,.024)*pow(1.-nz,1.4)*sculpt;
        `
            : `
          paint+=vec3(.104,.192,.263)*(lite*.79+haze*.18+glint*.43)*sculpt;
        `
        }
        vec3 neon=mix(vec3(.86,.04,.84),vec3(.91,.064,.98),step(.0,nx));
        neon=mix(neon,mix(vec3(.94,.085,.47),vec3(.48,.61,.95),step(.0,nx)),.67*blue);
        paint=mix(paint,neon,min(.95,1.14*rim*mix(.98,.55,blue)));
        paint+=vec3(.09,.076,.11)*rim;
        outgoingLight=sRGBTransferEOTF(vec4(paint,1.)).rgb;
        #include <opaque_fragment>`,
        );
    };
    return mat;
  }
  const rig = makeBody(data, skin('body'));
  const fruit = new T.Mesh(fruitGeometry(), skin('face'));
  fruit.name = 'Tomato';
  rig.head.add(fruit);
  crown(rig.head);
  const model = new T.Group();
  model.name = 'TomatoMan';
  model.add(rig.body);
  function pose(t, play = true, boost = 0, reduced = false, angle = 0, lane = 0, reactions) {
    voice.value = play && !reduced ? reactions?.mouth || 0 : 0;
    const result = choreograph(
      rig,
      t,
      play,
      reactions ? 0 : boost,
      reduced,
      angle,
      lane,
      reactions?.beat,
      reactions?.rap,
    );
    if (play && !reduced && reactions) perform(rig, reactions.time, reactions.moves);
    expression.value = result.up;
    light.value = result.cool;
    return result;
  }
  return { model, rig, pose };
}

export function create() {
  const renderer = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-2.52, 2.52, 2.7, -2.7, 0.1, 40);
  camera.position.set(0, 2.89, 12);
  camera.lookAt(0, 2.44, 0);
  const pending = [],
    loader = new T.TextureLoader();
  const { model, pose } = character(textureData.mesh, (name) => {
    let map;
    pending.push(
      new Promise((ok, fail) => {
        map = loader.load(textureData[name], ok, undefined, fail);
      }),
    );
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  });
  scene.add(model, new T.HemisphereLight(0xffdbe3, 0xb763ee, 1.61));
  for (const [color, power, x, y, z] of [
    [0xffead2, 2.16, 4, 6, 5],
    [0xff58dc, 3.35, -4, 2, -3],
    [0x62ddff, 2.68, 3, 2, -4],
  ]) {
    let l = new T.DirectionalLight(color, power);
    l.position.set(x, y, z);
    scene.add(l);
  }
  let size = 0;
  function draw(height, t, play, boost, reduced, angle, lane, reactions) {
    const next = Math.min(1320, Math.max(300, Math.round((height * 1.42) / 6) * 6));
    if (size !== next) {
      size = next;
      renderer.setSize(Math.round((next * 14) / 15), next, false);
    }
    pose(t, play, boost, reduced, angle, lane, reactions);
    renderer.render(scene, camera);
    return renderer.domElement;
  }
  return { draw, ready: Promise.all(pending) };
}
