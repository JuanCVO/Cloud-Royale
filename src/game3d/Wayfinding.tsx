import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { REGIONS } from '../../shared/mapData';
import type { RegionDefinition } from '../../shared/types';
import { toWorld3D } from '../../shared/world3d';
import { Architecture } from './districts';

function signTexture(region: RegionDefinition, index: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 128;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#101931';
  c.fillRect(0,0,640,128);
  c.fillStyle = region.colorHex;
  c.fillRect(0,0,122,128);
  c.fillRect(122,122,518,6);
  c.fillStyle = '#0a1229';
  c.font = '800 84px "Barlow Condensed", sans-serif';
  c.textAlign = 'center';
  c.fillText(String(index + 1).padStart(2, '0'),61,94,95);
  c.fillStyle = '#f3fbff';
  c.font = '800 55px "Barlow Condensed", sans-serif';
  c.fillText(region.name,352,81,402);
  c.strokeStyle = region.accentHex;
  c.lineWidth = 8;
  for (const y of [47,74]) {
    c.beginPath(); c.moveTo(573,y+10); c.lineTo(597,y-10); c.lineTo(621,y+10); c.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// At each crossing the two faces point into different districts.
export function crossingSigns() {
  const signs: {x:number; z:number; angle:number; front:number; back:number}[] = [];
  for (const [index, region] of REGIONS.entries()) {
    const { x, y, width, height } = region.bounds;
    if (index % 3 < 2) {
      const p = toWorld3D(x + width, y + height/2);
      signs.push({ x:p.x, z:p.z, angle: Math.PI/2, front:index, back:index+1 });
    }
    if (index < 6) {
      const p = toWorld3D(x + width/2, y + height);
      signs.push({ x:p.x, z:p.z, angle:0, front:index, back:index+3 });
    }
  }
  return signs;
}

function buildSignFrame() {
  const b = new Architecture();
  b.box(0,0,0,7.5,1.58,0.36,'#131d36',1,0.12);
  for (const side of [-1,1]) {
    b.box(side*3.73,0,0,0.44,1.88,0.62,'#d4e4f6',1,0.11);
    b.box(side*3.74,-0.15,0,0.24,0.86,0.66,'#45eeff',3);
    b.drum(side*3.74,-0.96,0,0.29,0.12,'#95ffff',3);
    b.box(side*2.7,0.85,0,1.4,0.13,0.23,'#627498');
  }
  return b.finish();
}

export function Wayfinding({ view }: { view: React.RefObject<{ first: boolean }> }) {
  const group = useRef<THREE.Group>(null);
  useFrame(() => { if (group.current) group.current.visible = view.current.first; });
  const signs = useMemo(crossingSigns, []);
  const textures = useMemo(() => REGIONS.map(signTexture), []);
  const frame = useMemo(buildSignFrame, []);
  useEffect(() => () => { textures.forEach(tex => tex.dispose()); frame.dispose(); }, [textures,frame]);
  return <group ref={group} name="district-crossings">
    {signs.map(({x,z,angle,front,back},i) =>
      <group key={i} position={[x,4.95,z]} rotation={[0,angle,0]}>
        <mesh geometry={frame}>
          <meshStandardMaterial vertexColors roughness={0.5}/>
        </mesh>
        {[front,back].map((index,k) =>
          <mesh key={index} rotation={[0,k*Math.PI,0]} position={[0,0,k ? -0.19 : 0.19]}>
            <planeGeometry args={[7,1.4]}/>
            <meshBasicMaterial map={textures[index]} toneMapped={false}/>
          </mesh>
        )}
      </group>
    )}
  </group>;
}
