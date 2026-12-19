import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { REGIONS } from '../../shared/mapData';
import { toWorld3D, toWorld3DLength } from '../../shared/world3d';
import type { ObstacleRect } from '../../shared/types';

// One opaque draw per building. Keep each building separate for overhead occlusion.
export class Architecture {
  private parts: THREE.BufferGeometry[] = [];

  add(shape: THREE.BufferGeometry, color: string, x: number, y: number, z: number, intensity = 1) {
    const geo = shape.index ? shape.toNonIndexed() : shape;
    geo.translate(x, y, z);
    geo.deleteAttribute('uv');
    const paint = new THREE.Color(color).multiplyScalar(intensity);
    const colors = new Float32Array(geo.getAttribute('position').count * 3);
    for (let i = 0; i < colors.length; i += 3) paint.toArray(colors, i);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    this.parts.push(geo);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: string, intensity = 1, bevel = 0) {
    const shape = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d);
    this.add(shape, color, x, y, z, intensity);
  }

  drum(x: number, y: number, z: number, radius: number, height: number, color: string, intensity = 1) {
    this.add(new THREE.CylinderGeometry(radius, radius, height, 12), color, x, y, z, intensity);
  }

  finish() {
    const geometry = mergeGeometries(this.parts);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    this.parts = [];
    return geometry;
  }
}

const navy = '#18233d', steel = '#495f82', porcelain = '#b2c8df', glass = '#132340';
const heights = { wall: 1.36, console_block: 2.6, fortress_wall: 3.5, server_rack: 4.2,
  lab_pod: 4.5, tower: 6.3, pillar: 4.4, vault: 3.75 };

export function buildStructure(obs: ObstacleRect) {
  const b = new Architecture();
  const w = toWorld3DLength(obs.width), d = toWorld3DLength(obs.height);
  const pos = toWorld3D(obs.x + obs.width / 2, obs.y + obs.height / 2);
  const region = REGIONS.find(r => r.id === obs.regionId)!;
  const tint = region.colorHex;
  const accent = obs.accentHex;
  const h = heights[obs.kind];
  if (obs.kind === 'wall') {
    // Low guard rails preserve a view of the valley from visor height.
    const horizontal = w > d;
    const rail = (t: number, y: number, width: number, height: number, depth: number, color: string, gain = 1) =>
      b.box(horizontal ? t : 0, y, horizontal ? 0 : t, horizontal ? width : depth,
        height, horizontal ? depth : width, color, gain);
    const length = Math.max(w,d);
    rail(0, 0.48, length, 0.96, 1.6, steel);
    rail(0, 0.83, length, 0.09, 1.61, '#55e8ff', 3);
    rail(0, 1.34, length, 0.12, 0.6, porcelain);
    for (let t = 2 - length / 2; t < length / 2; t += 5) {
      rail(t, 0.76, 0.62, 1.52, 1.62, navy);
      rail(t, 1.5, 0.44, 0.09, 1.4, '#ffe8a1', 3);
    }
    return { geometry: b.finish(), pos, h };
  }

  const half = Math.min(w, d) * 0.5;
  const shell = new THREE.Color(steel).lerp(new THREE.Color(tint), 0.18);
  const paint = '#' + shell.getHexString();
  const low = obs.kind === 'console_block';
  const bunker = obs.kind === 'fortress_wall';
  const lab = obs.kind === 'lab_pod';
  const trim = lab ? '#e2e4ff' : bunker ? '#8196b7' : porcelain;
  b.box(0, h/2, 0, w - 0.16, h, d - 0.16, paint, 1, 0.17);
  b.box(0, 0.24, 0, w, 0.54, d, navy, 1, 0.1);
  b.box(0, 0.49, 0, w - 0.05, 0.06, d - 0.05, tint, 2.8);
  b.box(0, h - 0.7, 0, w - 0.08, 0.86, d - 0.08, glass, 1, 0.11);
  b.box(0, h - 0.1, 0, w, 0.32, d, trim, 1, 0.1);
  b.box(0, h + 0.09, 0, w - 0.28, 0.13, d - 0.28, navy);
  b.box(0, h - 0.31, 0, w - 0.04, 0.075, d - 0.04, accent, 3);

  for (const sign of [-1, 1]) {
    for (const side of [-1, 1]) {
      b.box(sign * (w/2 - 0.22), h/2, side * (d/2 - 0.22), 0.44, h - 0.16, 0.44, trim, 1, 0.07);
      b.box(sign * (w/2 - 0.22), h * 0.32, side * (d/2 - 0.22), 0.46, 0.38, 0.46, tint);
    }
    // Doors, recessed vents, lit glass window bays and structural mullions on all four faces.
    for (const front of [true, false]) {
      const length = front ? w : d;
      const face = (offset: number, y: number, width: number, height: number, depth: number, hex: string, glow = 1) => {
        const edge = sign * ((front ? d : w) / 2 - 0.07);
        b.box(front ? offset : edge, y, front ? edge : offset, front ? width : depth, height, front ? depth : width, hex, glow);
      };
      const count = Math.max(2, Math.floor(length / 0.92));
      const unit = (length - 1) / count;
      for (let i = 0; i < count; i++) {
        const offset = (i + 0.5 - count / 2) * unit;
        face(offset, h - 0.71, unit * 0.85, 0.34, 0.09, i % 3 ? accent : '#8fdaff', (i + sign) % 3 ? 2.7 : 0.55);
      }
      if (front) {
        const gate = Math.min(2.25, length - 1.25);
        const top = Math.min(h - 1.25, 2.75);
        face(0, top/2, gate, top, 0.17, navy);
        for (const side of [-1,1]) {
          face(side * gate * 0.225, top * 0.47, gate * 0.43, top * 0.9, 0.19, steel);
          face(side * gate * 0.34, top * 0.57, 0.058, top * 0.56, 0.21, tint, 3.2);
        }
        face(0, top - 0.05, gate * 0.68, 0.085, 0.22, '#dbfbff', 3);
      } else {
        const panelH = h - 1.85;
        face(0, 0.65 + panelH/2, length - 1.25, panelH, 0.1, glass);
        for (let i = 0; i < 5; i++) face(0, 0.72 + i * panelH/5, length - 1.4, 0.075, 0.17, steel);
        face((length - 1.25) * 0.45, 0.65 + panelH/2, 0.06, panelH, 0.2, accent, 2.3);
      }
    }
  }

  // The roofline of each district doubles as a navigation landmark.
  if (obs.regionId === 'logic_arena') {
    b.drum(0, h+0.23, 0, half * 0.62, 0.18, tint, 2);
    const cube = new THREE.BoxGeometry(half, half, half).rotateZ(Math.PI/4).rotateX(0.6);
    b.add(cube, '#ffad31', 0, h + half + 0.42, 0, 1.5);
    b.add(new THREE.OctahedronGeometry(half * 0.36), '#fff4a2', 0, h + half * 2 + 0.6, 0, 3);
  } else if (obs.regionId === 'devops_factory') {
    for (const sign of [-1,1]) {
      const pipe = sign > 0 ? 2.7 : 1.65;
      b.drum(sign*w*0.22, h+pipe/2, 0, half*0.33, pipe, steel);
      for (let i = 0; i < 3; i++) b.drum(sign*w*0.22, h+pipe-0.32*i, 0, half*0.36, 0.16, i === 0 ? '#ff764d' : porcelain, i ? 1 : 3.5);
    }
  } else if (obs.regionId === 'database_city' || obs.kind === 'vault') {
    const layers = obs.regionId === 'database_city' ? 4 : 2;
    for (let i = 0; i < layers; i++) {
      b.drum(0, h+0.46+i*0.72, 0, half*0.81, 0.64, i % 2 ? steel : trim);
      b.drum(0, h+0.8+i*0.72, 0, half*0.73, 0.11, tint, 3.8);
    }
  } else if (lab) {
    b.drum(0, h+0.23, 0, half*0.9, 0.16, accent, 3);
    const dome = new THREE.SphereGeometry(half*0.82, 16, 8, 0, Math.PI*2, 0, Math.PI/2);
    b.add(dome, '#9261e4', 0, h+0.3, 0, 1.45);
    for (const yaw of [0, Math.PI/3, -Math.PI/3]) {
      b.add(new THREE.TorusGeometry(half*0.84, 0.055, 5, 16, Math.PI).rotateY(yaw), trim, 0, h+0.3, 0);
    }
  } else if (obs.kind === 'tower') {
    b.drum(0, h+1.75, 0, 0.21, 3.5, steel);
    for (let i = 0; i < 3; i++) {
      b.drum(0, h+0.65+i*0.85, 0, half*(0.8-i*0.18), 0.19, trim);
      b.drum(0, h+0.8+i*0.85, 0, half*(0.73-i*0.18), 0.12, accent, 3);
    }
    b.add(new THREE.OctahedronGeometry(0.35), '#ff726d', 0, h+3.6, 0, 4);
  } else if (bunker) {
    const teeth = Math.floor(w / 1.08);
    for (let i = 0; i < teeth; i++) {
      const x = (i + 0.5) * w / teeth - w/2;
      b.box(x, h+0.4, 0, 0.8, 0.6, d*0.82, steel, 1, 0.08);
      b.box(x, h+0.45, 0, 0.5, 0.11, d*0.83, accent, 2);
    }
  } else {
    for (const sign of [-1,1]) {
      const rackHeight = low ? 0.48 : 1.72;
      b.box(sign*w*0.21, h+rackHeight/2, 0, w*0.33, rackHeight, d*0.64, navy, 1, 0.08);
      for (let i=0; i < (low ? 1 : 4); i++) {
        b.box(sign*w*0.21, h+rackHeight-0.15-i*0.36, 0, w*0.29, 0.09, d*0.66, accent, 2.5);
      }
    }
  }
  return { geometry: b.finish(), pos, h };
}
