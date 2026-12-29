const TAU = Math.PI * 2;
const fabrics = {
  linen: '#a9c6ef', seam: '#7796c2', collar: '#e0eafa',
  navy: '#28456d', blue: '#4a729c', dark: '#1f3555',
  jade: '#4c8f85', rib: '#367465', sand: '#ba8e60',
  lapel: '#d4af86', rose: '#a86f91', pale: '#c498ae', metal: '#deb67d',
};

function vertexNormal(a, b, c) {
  const [ux, uy, uz] = b.map((value, i) => value - a[i]);
  const [vx, vy, vz] = c.map((value, i) => value - a[i]);
  const normal = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
  const length = Math.hypot(...normal) || 1;
  return normal.map(value => value / length);
}

function meshBuilder() {
  const positions = [];
  const normals = [];
  const colors = [];
  function triangle(a, b, c, hex) {
    const color = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255);
    const normal = vertexNormal(a, b, c);
    for (const point of [a, b, c]) {
      positions.push(...point);
      normals.push(...normal);
      colors.push(...color);
    }
  }
  function panel(points, color, depth = 0) {
    const vertices = points.map(([x, y, z = depth]) => [x, y, z]);
    for (let i = 1; i < vertices.length - 1; i++) triangle(vertices[0], vertices[i], vertices[i + 1], color);
  }
  // Cross sections are ordered from bottom to top: height, x offset, half width, half depth, z offset.
  function loft(sections, color, sides = 12) {
    const rings = sections.map(([y, x, width, depth, z = 0]) => Array.from({ length: sides }, (_, index) => {
      const t = index * TAU / sides;
      return [x + width * Math.cos(t), y, z + depth * Math.sin(t)];
    }));
    for (let ring = 0; ring < rings.length - 1; ring++) {
      for (let i = 0; i < sides; i++) {
        const next = (i + 1) % sides;
        const a = rings[ring][i], b = rings[ring + 1][i], c = rings[ring + 1][next], d = rings[ring][next];
        triangle(a, b, c, color);
        triangle(a, c, d, color);
      }
    }
    for (const [ring, reverse] of [[0, false], [rings.length - 1, true]]) {
      const [y, x, , , z = 0] = sections[ring];
      for (let i = 0; i < sides; i++) {
        const a = rings[ring][i], b = rings[ring][(i + 1) % sides];
        triangle([x, y, z], reverse ? b : a, reverse ? a : b, color);
      }
    }
  }
  return { positions, normals, colors, panel, loft };
}

function sleeves(mesh, hem, color, cuff, thick = 1) {
  for (const side of [-1, 1]) {
    mesh.loft([[hem, side * 0.69, 0.105 * thick, 0.105 * thick], [hem + 0.16, side * 0.66, 0.13 * thick, 0.13 * thick],
      [0.32, side * 0.53, 0.18 * thick, 0.18 * thick], [0.55, side * 0.36, 0.14 * thick, 0.15 * thick]], color);
    mesh.loft([[hem - 0.035, side * 0.69, 0.10 * thick, 0.10 * thick], [hem + 0.085, side * 0.68, 0.12 * thick, 0.12 * thick]], cuff);
  }
}

function buttons(mesh, points, z, color) {
  for (const [x, y] of points) {
    const loop = Array.from({ length: 10 }, (_, i) => [x + Math.cos(i * TAU / 10) * 0.024, y + Math.sin(i * TAU / 10) * 0.024]);
    mesh.panel(loop, color, z);
  }
}

function shirt(mesh) {
  sleeves(mesh, -0.48, fabrics.linen, fabrics.collar);
  mesh.loft([[-0.56,0,0.33,0.165], [-0.43,0,0.40,0.193], [0.03,0,0.36,0.20],
    [0.42,0,0.44,0.21], [0.57,0,0.37,0.15], [0.63,0,0.14,0.12]], fabrics.linen);
  mesh.panel([[-0.145,0.61,0.135], [-0.20,0.40,0.184], [-0.095,0.30,0.218], [0,0.49,0.211]], fabrics.collar);
  mesh.panel([[0.145,0.61,0.135], [0,0.49,0.211], [0.095,0.30,0.218], [0.20,0.40,0.184]], fabrics.collar);
  mesh.panel([[-0.015,-0.46,0.203], [0.027,-0.46,0.203], [0.027,0.46,0.218], [-0.015,0.46,0.218]], fabrics.seam);
  buttons(mesh, [0.34,0.19,0.04,-0.11,-0.26,-0.41].map(y => [0.003,y]), 0.225, '#f1f9ff');
  mesh.panel([[0.14,0.21],[0.273,0.21],[0.26,0.09],[0.15,0.08]], '#8facd8', 0.181);
}

function trousers(mesh, scale = 1) {
  const color = scale < 1 ? fabrics.navy : '#4d6682';
  const form = (section, x, leg = false) => section.map(([y,w,d]) => [scale < 1 ? y * 0.60 - 0.68 : y, x, w * scale, d * scale, leg ? -0.008 : 0]);
  mesh.loft(form([[0.23,0.29,0.13],[0.48,0.34,0.17],[0.62,0.31,0.157]],0), color);
  mesh.loft(form([[0.53,0.322,0.163],[0.63,0.312,0.16]],0), fabrics.dark);
  for (const side of [-1,1]) {
    mesh.loft(form([[-0.78,0.126,0.10],[-0.42,0.144,0.115],[-0.01,0.161,0.132],[0.37,0.174,0.158]], side * 0.177 * scale, true), color);
  }
}

function knit(mesh) {
  sleeves(mesh, -0.49, fabrics.jade, fabrics.rib, 1.06);
  mesh.loft([[-0.58,0,0.34,0.17],[-0.47,0,0.42,0.20],[0.26,0,0.44,0.223],[0.49,0,0.39,0.18],[0.59,0,0.14,0.13]], fabrics.jade);
  mesh.loft([[-0.6,0,0.35,0.18],[-0.49,0,0.40,0.203]], fabrics.rib);
  mesh.loft([[0.54,0,0.19,0.145],[0.62,0,0.14,0.12]], fabrics.rib);
  for (const x of [-0.21,-0.14,-0.07,0,0.07,0.14,0.21]) {
    const z = 0.223 * Math.sqrt(1 - (x / 0.44) ** 2);
    mesh.panel([[x,-0.28,z-0.015], [x+0.011,-0.28,z-0.015], [x+0.012,0.18,z+0.002], [x,0.18,z+0.002]], '#679d90');
  }
}

function dress(mesh) {
  mesh.loft([[-0.83,0,0.56,0.31],[-0.68,0,0.51,0.29],[-0.29,0,0.39,0.235],[0.03,0,0.25,0.151],
    [0.35,0,0.31,0.193],[0.51,0,0.28,0.145],[0.59,0,0.16,0.11]], fabrics.rose, 16);
  mesh.loft([[-0.035,0,0.265,0.164],[0.052,0,0.254,0.158]], fabrics.pale, 16);
  for (const side of [-1,1]) {
    mesh.loft([[0.35,side*0.32,0.102,0.127],[0.46,side*0.32,0.121,0.128],[0.51,side*0.26,0.101,0.117]], fabrics.pale);
  }
}

function tailored(mesh, tan) {
  const base = tan ? fabrics.sand : fabrics.navy;
  const trim = tan ? fabrics.lapel : fabrics.blue;
  const bottom = tan ? -0.79 : -0.40;
  sleeves(mesh, -0.45, base, trim);
  mesh.loft([[bottom,0,0.42,0.195],[bottom+0.15,0,0.43,0.212],[0.05,0,0.38,0.217],
    [0.42,0,0.46,0.22],[0.58,0,0.40,0.19],[0.64,0,0.15,0.12]], base);
  mesh.panel([[-0.139,0.586,0.165],[0,-0.12,0.242],[0.139,0.586,0.165]], tan ? '#624b3c' : '#c4d6e9');
  for (const side of [-1,1]) {
    mesh.panel([[side*0.13,0.61,0.15],[side*0.26,0.39,0.195],[side*0.17,0.32,0.225],[side*0.236,0.25,0.208],[0,-0.12,0.242]], trim);
    mesh.panel([[side*0.16,bottom+0.27,0.212],[side*0.32,bottom+0.29,0.166],
      [side*0.32,bottom+0.22,0.166],[side*0.16,bottom+0.20,0.212]], trim);
  }
  buttons(mesh, tan ? [-0.16,-0.30,-0.44,-0.58].flatMap(y => [[-0.064,y],[0.064,y]]) : [[0,-0.16],[0,-0.28]], 0.225, fabrics.metal);
}

function puffer(mesh) {
  sleeves(mesh, -0.46, fabrics.blue, fabrics.dark, 1.23);
  for (let index=0; index<5; index++) {
    const y = -0.49 + index * 0.209;
    const width = index === 4 ? 0.41 : 0.43;
    mesh.loft([[y,0,width-0.033,0.213],[y+0.055,0,width,0.263],[y+0.154,0,width,0.267],[y+0.217,0,width-0.03,0.213]],
      index%2 ? fabrics.blue : '#5881a9', 16);
  }
  mesh.loft([[0.47,0,0.25,0.19],[0.61,0,0.235,0.175],[0.68,0,0.17,0.135]], fabrics.dark, 16);
  mesh.panel([[-0.018,-0.46],[0.018,-0.46],[0.018,0.51],[-0.018,0.51]], fabrics.dark, 0.271);
  mesh.panel([[-0.023,0.38],[0.019,0.38],[0.019,0.46],[-0.023,0.46]], '#adbfce', 0.277);
}

const shapes = {
  chemise: shirt, pantalon: trousers, pull: knit, robe: dress,
  costume: mesh => { trousers(mesh, 0.81); tailored(mesh, false); },
  manteau: mesh => tailored(mesh, true), doudoune: puffer,
};

export const garmentIds = Object.keys(shapes);

export function garmentMesh(id) {
  const { positions, normals, colors, ...tools } = meshBuilder();
  (shapes[id] ?? shirt)({ positions, normals, colors, ...tools });
  const ys = positions.filter((_, index) => index % 3 === 1);
  const low = Math.min(...ys), high = Math.max(...ys);
  const center = (low + high) / 2;
  const scale = 1.9 / Math.max(high - low, 1.58);
  const aligned = positions.map((value, index) => (index % 3 === 1 ? value - center : value) * scale);
  return { positions: new Float32Array(aligned), normals: new Float32Array(normals), colors: new Float32Array(colors) };
}
