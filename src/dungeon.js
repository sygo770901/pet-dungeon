// 地城產生：每一層都隨機做房間＋走廊；用 InstancedMesh 畫地板和牆，手機比較順
import * as THREE from 'three';

export const CELL = 4;
export const THEMES = [
  { name: '石磚地窖', floor: 'floor_tile_large', alt: 'floor_tile_large_rocks', wall: 'wall', wall2: 'wall_cracked', banner: 'banner_red', fog: 0x1b1424, light: 0xcfc0ff, ground: 0x4a3326 },
  { name: '泥土洞窟', floor: 'floor_dirt_large', alt: 'floor_dirt_large_rocky', wall: 'wall_broken', wall2: 'wall', banner: 'banner_green', fog: 0x13201a, light: 0xc8ffd8, ground: 0x3a3320 },
  { name: '木造密室', floor: 'floor_wood_large', alt: 'floor_wood_large_dark', wall: 'wall_window_closed', wall2: 'wall_shelves', banner: 'banner_blue', fog: 0x141a2a, light: 0xc0d8ff, ground: 0x2a2a3a },
  { name: '烈焰神殿', floor: 'floor_tile_large_rocks', alt: 'floor_tile_big_grate', wall: 'wall_arched', wall2: 'wall_pillar', banner: 'banner_patternA_yellow', fog: 0x2a1410, light: 0xffd0b0, ground: 0x4a2010 },
];
export function themeFor(floor) { return THEMES[(floor - 1) % THEMES.length]; }

export function mulberry32(a) { return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function generate(floor, seed, isBossFloor) {
  const rnd = mulberry32(seed);
  const W = 17, H = 15;
  const grid = new Uint8Array(W * H); // 0 牆、1 房間、2 走廊
  const rooms = [];
  const want = 5 + Math.min(3, Math.floor(floor / 2));
  for (let tries = 0; tries < 400 && rooms.length < want; tries++) {
    const big = isBossFloor && rooms.length === want - 1;
    const w = big ? 6 : 3 + Math.floor(rnd() * 3), h = big ? 5 : 3 + Math.floor(rnd() * 2);
    const x = 1 + Math.floor(rnd() * (W - w - 2)), y = 1 + Math.floor(rnd() * (H - h - 2));
    if (rooms.some((r) => x < r.x + r.w + 1 && x + w + 1 > r.x && y < r.y + r.h + 1 && y + h + 1 > r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
  }
  for (const r of rooms) for (let i = r.x; i < r.x + r.w; i++) for (let j = r.y; j < r.y + r.h; j++) grid[j * W + i] = 1;
  // 依照距離串起來（最近鄰）＋偶爾多一條迴路
  const order = [0]; const left = rooms.map((_, i) => i).slice(1);
  while (left.length) {
    const last = rooms[order[order.length - 1]];
    left.sort((a, b) => Math.hypot(rooms[a].cx - last.cx, rooms[a].cy - last.cy) - Math.hypot(rooms[b].cx - last.cx, rooms[b].cy - last.cy));
    order.push(left.shift());
  }
  const carve = (a, b) => {
    let x = a.cx, y = a.cy; const horizFirst = rnd() < 0.5;
    const stepX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); if (!grid[y * W + x]) grid[y * W + x] = 2; } };
    const stepY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); if (!grid[y * W + x]) grid[y * W + x] = 2; } };
    if (horizFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
  };
  for (let i = 1; i < order.length; i++) carve(rooms[order[i - 1]], rooms[order[i]]);
  if (rooms.length > 3) carve(rooms[order[0]], rooms[order[2]]);
  const ordered = order.map((i) => rooms[i]);
  // 起點 = 第一個房間；終點（樓梯／魔王）= 離起點最遠（走路距離）的房間
  const start = ordered[0];
  const dist = bfs(grid, W, H, start.cx, start.cy);
  let far = ordered[ordered.length - 1], fd = -1;
  for (const r of ordered) { const d = dist[r.cy * W + r.cx]; if (d > fd && r !== start) { fd = d; far = r; } }
  if (isBossFloor) { const big = rooms[rooms.length - 1]; if (big !== start) far = big; }
  return { W, H, grid, rooms: ordered, start, end: far, seed };
}

export function bfs(grid, W, H, sx, sy) {
  const d = new Int16Array(W * H).fill(-1);
  const q = new Int16Array(W * H * 2); let qh = 0, qt = 0;
  if (!grid[sy * W + sx]) return d;
  d[sy * W + sx] = 0; q[qt++] = sx; q[qt++] = sy;
  while (qh < qt) {
    const x = q[qh++], y = q[qh++], cd = d[y * W + x];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const k = ny * W + nx;
      if (!grid[k] || d[k] >= 0) continue;
      d[k] = cd + 1; q[qt++] = nx; q[qt++] = ny;
    }
  }
  return d;
}

export class Level {
  constructor(map, floor) {
    this.map = map; this.floor = floor; this.theme = themeFor(floor);
    this.W = map.W; this.H = map.H; this.grid = map.grid;
    this.ox = -map.W * CELL / 2; this.oz = -map.H * CELL / 2;
    this.group = new THREE.Group();
    this.colliders = [];
    this.flow = null; this.flowCell = -1;
  }
  cellCenter(cx, cy) { return new THREE.Vector3(this.ox + cx * CELL + CELL / 2, 0, this.oz + cy * CELL + CELL / 2); }
  cellOf(x, z) { return [Math.floor((x - this.ox) / CELL), Math.floor((z - this.oz) / CELL)]; }
  isFloor(x, z) { const [cx, cy] = this.cellOf(x, z); return cx >= 0 && cy >= 0 && cx < this.W && cy < this.H && this.grid[cy * this.W + cx] > 0; }
  isFloorCell(cx, cy) { return cx >= 0 && cy >= 0 && cx < this.W && cy < this.H && this.grid[cy * this.W + cx] > 0; }
  roomPoint(r, rnd = Math.random, margin = 0.8) {
    return new THREE.Vector3(this.ox + (r.x + margin) * CELL + rnd() * (r.w - margin * 2) * CELL, 0, this.oz + (r.y + margin) * CELL + rnd() * (r.h - margin * 2) * CELL);
  }
  // 圓形碰撞：x、z 分開走，碰牆會滑
  move(obj, dx, dz, r = 0.5) {
    const p = obj.position;
    const ok = (x, z) => this.isFloor(x - r, z - r) && this.isFloor(x + r, z - r) && this.isFloor(x - r, z + r) && this.isFloor(x + r, z + r);
    if (ok(p.x + dx, p.z)) p.x += dx;
    if (ok(p.x, p.z + dz)) p.z += dz;
    for (const c of this.colliders) {
      const ddx = p.x - c.x, ddz = p.z - c.z, d = Math.hypot(ddx, ddz), min = c.r + r;
      if (d < min && d > 1e-4) { const nx = c.x + ddx / d * min, nz = c.z + ddz / d * min; if (ok(nx, nz)) { p.x = nx; p.z = nz; } }
    }
  }
  lineClear(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 1.2);
    for (let i = 1; i < n; i++) { const t = i / n; if (!this.isFloor(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; }
    return true;
  }
  updateFlow(target) {
    const [cx, cy] = this.cellOf(target.x, target.z);
    const k = cy * this.W + cx;
    if (k === this.flowCell && this.flow) return;
    this.flowCell = k; this.flow = bfs(this.grid, this.W, this.H, cx, cy);
  }
  // 往目標前進的方向（看得到就直接走，看不到就照 BFS 路線）
  steer(from, target) {
    if (this.lineClear(from, target)) { const dx = target.x - from.x, dz = target.z - from.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; }
    this.updateFlow(target);
    const [cx, cy] = this.cellOf(from.x, from.z);
    let best = null, bd = 1e9;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cx + dx, ny = cy + dy;
      if (!this.isFloorCell(nx, ny)) continue;
      const d = this.flow[ny * this.W + nx];
      if (d >= 0 && d < bd) { bd = d; best = this.cellCenter(nx, ny); }
    }
    if (!best) return [0, 0];
    const dx = best.x - from.x, dz = best.z - from.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l];
  }

  build(models, scene) {
    const T = this.theme, rnd = mulberry32(this.map.seed + 99);
    const inst = {}; // modelKey -> list of matrices
    const add = (key, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { (inst[key] ||= []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(sx, sy, sz))); };
    const { W, H, grid } = this;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (!grid[j * W + i]) continue;
      const c = this.cellCenter(i, j);
      add(rnd() < 0.2 ? T.alt : T.floor, c.x, 0, c.z);
      const wk = () => (rnd() < 0.25 ? T.wall2 : T.wall);
      if (!this.isFloorCell(i, j - 1)) add(wk(), c.x, 0, c.z - CELL / 2, 0);
      if (!this.isFloorCell(i, j + 1)) add(T.wall, c.x, 0, c.z + CELL / 2, Math.PI, 1, 0.22, 1);
      if (!this.isFloorCell(i - 1, j)) add(wk(), c.x - CELL / 2, 0, c.z, Math.PI / 2);
      if (!this.isFloorCell(i + 1, j)) add(wk(), c.x + CELL / 2, 0, c.z, -Math.PI / 2);
    }
    // 房間裝飾
    const deco = ['barrel_large', 'crates_stacked', 'barrel_small_stack', 'box_stacked', 'keg_decorated', 'trunk_large_A', 'rubble_large', 'table_long_decorated_A', 'shelf_small_candles', 'bed_decorated', 'sword_shield_gold', 'coin_stack_large', 'candle_triple', 'rubble_half'];
    const solid = { barrel_large: 0.9, crates_stacked: 1.4, barrel_small_stack: 0.9, box_stacked: 1.2, keg_decorated: 1.0, trunk_large_A: 1.0, table_long_decorated_A: 1.3, bed_decorated: 1.3, shelf_small_candles: 0.8 };
    this.torches = [];
    for (const r of this.map.rooms) {
      const corners = [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]];
      for (const [ci, cj] of corners) {
        if (rnd() < 0.35 || r === this.map.start || r === this.map.end) continue;
        // 角落如果貼著走廊就不放，免得擋路
        if (this.isFloorCell(ci - 1, cj) && ci === r.x || this.isFloorCell(ci + 1, cj) && ci === r.x + r.w - 1 || this.isFloorCell(ci, cj - 1) && cj === r.y || this.isFloorCell(ci, cj + 1) && cj === r.y + r.h - 1) continue;
        const c = this.cellCenter(ci, cj);
        const ox = ci === r.x ? -1 : 1, oz = cj === r.y ? -1 : 1;
        const k = deco[Math.floor(rnd() * deco.length)];
        const x = c.x + ox * 0.6, z = c.z + oz * 0.6;
        add(k, x, 0, z, rnd() * Math.PI * 2);
        if (solid[k]) this.colliders.push({ x, z, r: solid[k] });
      }
      if (r.w >= 4 && r.h >= 4 && r !== this.map.end && rnd() < 0.6) {
        const c = this.cellCenter(r.cx, r.cy);
        add(rnd() < 0.5 ? 'pillar' : 'pillar_decorated', c.x + CELL / 2, 0, c.z);
        this.colliders.push({ x: c.x + CELL / 2, z: c.z, r: 0.9 });
      }
      // 北牆火把＋旗子
      const tc = this.cellCenter(r.cx, r.y);
      if (!this.isFloorCell(r.cx, r.y - 1)) { add('torch_mounted', tc.x, 2.4, tc.z - CELL / 2 + 0.5); this.torches.push(new THREE.Vector3(tc.x, 3, tc.z - CELL / 2 + 1)); }
      const bc = this.cellCenter(r.x, r.y);
      if (r.w >= 4 && !this.isFloorCell(r.x, r.y - 1)) add(T.banner, bc.x, 3.4, bc.z - CELL / 2 + 0.55);
    }
    // 做成 InstancedMesh
    for (const [key, mats] of Object.entries(inst)) {
      const m = models[key];
      if (!m) continue;
      m.scene.updateMatrixWorld(true);
      m.scene.traverse((o) => {
        if (!o.isMesh) return;
        const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
        const local = o.matrixWorld;
        mats.forEach((mm, i) => im.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(mm, local)));
        im.receiveShadow = true;
        im.castShadow = key.startsWith('wall') || key.startsWith('pillar');
        this.group.add(im);
      });
    }
    // 沒素材時的保底地板
    if (!models[T.floor]) {
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (grid[j * W + i]) {
        const c = this.cellCenter(i, j); const g = new THREE.Mesh(new THREE.BoxGeometry(CELL, 0.2, CELL), new THREE.MeshStandardMaterial({ color: 0x6b5a7a })); g.position.set(c.x, -0.1, c.z); this.group.add(g);
      }
    }
    // 火把光暈（不用真的點光源，省效能）
    const glowTex = makeGlowTexture();
    for (const t of this.torches) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffa040, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.position.copy(t); s.scale.set(3, 3, 1); this.group.add(s);
    }
    scene.add(this.group);
  }
  dispose(scene) {
    scene.remove(this.group);
    this.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  }
}

let _glow = null;
export function makeGlowTexture() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _glow = new THREE.CanvasTexture(c); return _glow;
}
