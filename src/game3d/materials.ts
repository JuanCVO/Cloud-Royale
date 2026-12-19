import * as THREE from 'three';
import { MAP_DATA, REGIONS } from '../../shared/mapData';

/**
 * Procedural CanvasTextures & shared low-poly PBR material helpers.
 * Zero external image/model fetches -> zero 404 risk, fast load, crisp anisotropy.
 */

// The canvas uses server coordinates so road crossings, light pools and contact
// shadows line up with the minimap and the actual interactive objects.
export function createArenaFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = MAP_DATA.worldWidth;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = color;
    c.fillRect(x,y,w,h);
  };
  const ring = (x: number, y: number, r: number, tint: string, width: number) => {
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.strokeStyle = tint;
    c.lineWidth = width;
    c.stroke();
  };
  for (const [i,r] of REGIONS.entries()) {
    const {x,y,width,height} = r.bounds;
    rect('#263450',x,y,width,height);
    rect(r.colorHex + '35',x,y,width,height);
    for (let row = 0; row < 10; row++) for (let col = 0; col < 10; col++) {
      const tx = x + col*80, ty = y + row*80;
      rect('#10172f88',tx,ty,80,80);
      rect((row*5+col*3)%7 < 3 ? '#5a678b77' : '#69779977',tx+1,ty+1,78,78);
      rect('#c4ddff45',tx+2,ty+1,75,1);
      rect('#b0c5ec23',tx+1,ty+2,1,74);
      rect('#152a46',tx+5,ty+6,3,3);
      rect('#152a46',tx+71,ty+71,3,3);
      if ((row+3*col+i)%7 === 0) {
        for (let n = 0; n < 7; n++) rect('#14254490',tx+9,ty+13+4*n,5,2);
        rect(r.accentHex+'ab',tx+9,ty+44,5,2);
      }
    }
    c.save();
    c.translate(x+400, y+400);
    for (let side = 0; side < 4; side++) {
      // Rails are flush with the floor and leave the entire width of the route traversable.
      rect('#18233b',-64,0,128,400);
      rect('#394866',-55,0,110,400);
      rect('#435675',-43,0,86,400);
      for (let t=1; t<400; t+=40) rect('#23324c',-53,t,106,1);
      for (const dir of [-1,1]) {
        rect('#9ab3db',dir*51,0,2,400);
        rect(r.colorHex,dir*60,0,2,400);
        for (let t=78; t<395; t+=54) {
          rect('#18253b',dir*44,t,2,28);
          rect(r.accentHex,dir*44,t,2,14);
        }
      }
      for (const t of [127, 270]) {
        c.strokeStyle = '#bbdff8b0';
        c.lineWidth = 3;
        for (const offset of [0,11]) {
          c.beginPath();
          c.moveTo(-15,t+offset); c.lineTo(0,t+offset+9); c.lineTo(15,t+offset); c.stroke();
        }
      }
      for (let n = -4; n <= 4; n++) rect('#d7e4ff70',n*11-3,372,6,15);
      c.rotate(Math.PI/2);
    }
    rect('#425174',-58,-58,116,116);
    ring(0,0,51,'#202c47',9);
    ring(0,0,51,r.accentHex,3);
    c.setLineDash([3,7]);
    ring(0,0,40,'#adcaeb',2);
    c.setLineDash([]);
    c.font = '800 44px "Barlow Condensed", sans-serif';
    c.fillStyle = '#f4faffb8'; c.textAlign = 'center';
    c.fillText(String(i+1).padStart(2,'0'),0,15);
    c.restore();
    // Inlaid transit lettering at both entrances of the sector.
    for (const side of [-1,1]) {
      c.save(); c.translate(x+400+side*89,y+400+side*96); c.rotate(side*Math.PI/2);
      rect(r.colorHex,-28,-15,6,33);
      c.font = '800 26px "Barlow Condensed", sans-serif';
      c.fillStyle = '#dae8ffc4'; c.fillText(r.name,-16,11,204);
      c.restore();
    }
  }
  for (const o of MAP_DATA.obstacles) {
    c.save();
    c.shadowBlur = 32; c.shadowColor = '#050e2e';
    for (let n = 0; n < 2; n++) rect('#10152c',o.x-2,o.y-2,o.width+4,o.height+4);
    c.restore();
    if (o.kind === 'wall') continue;
    c.strokeStyle = o.accentHex+'bc'; c.lineWidth = 2;
    c.setLineDash([10,6]); c.strokeRect(o.x-8,o.y-8,o.width+16,o.height+16); c.setLineDash([]);
  }
  for (const item of [...MAP_DATA.portals, ...MAP_DATA.healingStations]) {
    const tint = 'colorHex' in item ? item.colorHex : '#4dffa7';
    const light = c.createRadialGradient(item.x,item.y,0,item.x,item.y,74);
    light.addColorStop(0,tint+'b0'); light.addColorStop(1,tint+'00');
    c.fillStyle=light; c.fillRect(item.x-74,item.y-74,148,148);
    c.setLineDash([8,5]); ring(item.x,item.y,36,tint,2); c.setLineDash([]);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1,maxAnisotropy));
  return tex;
}

// Repeat a small embossed panel texture instead of enlarging the entire map texture.
export function deckBump() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#ababab'; c.fillRect(0,0,256,256);
  c.strokeStyle = '#343434';
  c.lineWidth = 3;
  c.strokeRect(0,0,256,256);
  c.lineWidth = 1;
  c.strokeRect(6,6,244,244);
  for (const x of [15,241]) for (const y of [15,241]) {
    c.beginPath(); c.arc(x,y,4,0,Math.PI*2); c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30,30);
  tex.anisotropy = 4;
  return tex;
}

export function chestMarker(rare: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.translate(64,64);
  c.save(); c.rotate(Math.PI/4);
  c.shadowColor = rare ? '#db8aff' : '#ffad27'; c.shadowBlur = 12;
  c.fillStyle = '#171936'; c.fillRect(-33,-33,66,66);
  c.lineWidth = 6; c.strokeStyle = rare ? '#e39cff' : '#ffcb54'; c.strokeRect(-32,-32,64,64);
  c.restore();
  c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = '900 60px sans-serif';
  c.fillText('?',0,21);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(4, 8, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(4, 8, 18, 0.34)');
  grad.addColorStop(1, 'rgba(4, 8, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createNameplateTexture(
  name: string,
  hpRatio: number,
  shieldRatio: number,
  accentHex: string,
  isLocal: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 72;
  const ctx = canvas.getContext('2d')!;
  drawNameplateCanvas(ctx, name, hpRatio, shieldRatio, accentHex, isLocal);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function drawNameplateCanvas(
  ctx: CanvasRenderingContext2D,
  name: string,
  hpRatio: number,
  shieldRatio: number,
  accentHex: string,
  isLocal: boolean
) {
  ctx.clearRect(0, 0, 256, 72);

  // Subtle dark rounded nameplate pill
  ctx.fillStyle = 'rgba(8, 13, 25, 0.84)';
  ctx.beginPath();
  ctx.roundRect(18, 6, 220, 56, 10);
  ctx.fill();

  ctx.strokeStyle = isLocal ? '#FF9900' : 'rgba(203, 213, 225, 0.25)';
  ctx.lineWidth = isLocal ? 2.5 : 1.5;
  ctx.stroke();

  // Player name
  ctx.font = '700 23px "Barlow Condensed", "Inter Variable", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = isLocal ? '#F8FAFC' : '#CBD5E1';
  ctx.fillText(isLocal ? "TÚ" : name, 128, 30, 194);

  // HP bar track
  const bx = 34;
  const by = 40;
  const bw = 188;
  const bh = 10;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(bx, by, bw, bh);

  const clampedHp = Math.max(0, Math.min(1, hpRatio));
  ctx.fillStyle = clampedHp > 0.5 ? '#22C55E' : clampedHp > 0.25 ? '#FF9900' : '#EF4444';
  ctx.fillRect(bx, by, bw * clampedHp, bh);

  // Optional shield overlay bar
  if (shieldRatio > 0.01) {
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(bx, by - 4, bw * Math.min(1, shieldRatio), 3);
  }

  // Small team/skin accent bar on left edge of HP track
  ctx.fillStyle = accentHex;
  ctx.fillRect(bx - 6, by, 4, bh);
}
