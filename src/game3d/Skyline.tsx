import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Architecture } from './districts';

function randomStream(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

// Cylindrical dusk panorama. The sky follows the camera, the city and transit line have parallax.
export function sunsetTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 4096;
  canvas.height = 2048;
  const c = canvas.getContext('2d')!;
  const random = randomStream(719);
  const sky = c.createLinearGradient(0, 0, 0, 1100);
  for (const [stop, hex] of [[0, '#091139'], [0.45, '#203877'], [0.68, '#5e73cb'],
    [0.82, '#da94bd'], [0.92, '#ffbc8f'], [1, '#877ec3']] as const) sky.addColorStop(stop, hex);
  c.fillStyle = sky;
  c.fillRect(0, 0, canvas.width, canvas.height);
  function glow(x: number, y: number, radius: number, color: string) {
    const haze = c.createRadialGradient(x,y,0,x,y,radius);
    haze.addColorStop(0, color);
    haze.addColorStop(1, color.slice(0,7) + '00');
    c.fillStyle = haze;
    c.fillRect(x-radius, y-radius, 2*radius, 2*radius);
  }
  for (let i=0; i<1250; i++) {
    const x = random()*4096, y = 175+random()*640;
    c.fillStyle = i%3 ? '#fff9' : '#c4fdffca';
    const size = 0.65 + random()*1.8;
    c.fillRect(x,y,size,size);
    if (i%45 === 0) glow(x,y,7,'#d9faffbd');
  }
  glow(1510, 913, 605, '#ffab5eff');
  glow(1510, 913, 170, '#fffbacff');
  c.fillStyle = '#fffbd4';
  c.beginPath(); c.arc(1510, 913, 56, 0, Math.PI*2); c.fill();

  // Orbital ice giant with the back and front halves of its rings drawn in depth order.
  c.save();
  c.translate(3310, 790);
  c.rotate(-0.32);
  const rings = (start: number) => {
    for (const r of [204, 213, 222, 237, 247, 261]) {
      c.strokeStyle = r === 222 ? '#fff2e3be' : '#b2e7ff95';
      c.lineWidth = r === 222 ? 9 : 2;
      c.beginPath(); c.ellipse(0,0,r,r*0.19,0,start,start + Math.PI); c.stroke();
    }
  };
  glow(0,0,234,'#abdcffbc');
  rings(Math.PI);
  const planet = c.createRadialGradient(58,47,55,38,35,185);
  planet.addColorStop(0,'#7167b2');
  planet.addColorStop(0.7,'#8c97df');
  planet.addColorStop(0.94,'#96e7ff');
  planet.addColorStop(1,'#fff3d8');
  c.fillStyle = planet;
  c.beginPath(); c.arc(0,0,135,0,2*Math.PI); c.fill();
  rings(0);
  c.restore();

  // Layers of angular, wind-swept cloud banks with a warm rim on the lower edge.
  for (let i=0; i<128; i++) {
    const cx = random()*4096, cy = 635 + random()*378;
    const w = 30+random()*225, h = 4+random()*24;
    const ridges = Array.from({length: 9}, (_, k) => h*(0.12 + random()*0.88)*Math.sin(Math.PI*k/8));
    for (const x of [cx, cx-4096, cx+4096]) {
      if (x+w < 0 || x-w > 4096) continue;
      c.beginPath();
      c.moveTo(x-w,cy);
      ridges.forEach((height,k) => c.lineTo(x-w*0.7+k*w*0.19,cy-height));
      c.lineTo(x+w,cy); c.lineTo(x,cy+h*0.1); c.closePath();
      c.fillStyle = i%3 ? '#645fafa0' : '#ffd9d389';
      c.fill();
      c.fillStyle = '#ffe6b774';
      c.fillRect(x-w*0.42, cy+1, w*1.08, 1.6);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  return texture;
}

export function buildSkyline() {
  const city = new Architecture();
  const random = randomStream(772);
  for (let i=0; i<84; i++) {
    const a = Math.PI*2*i/84;
    const radius = 102 + random()*22;
    const x = radius*Math.cos(a), z = radius*Math.sin(a);
    const width = 4 + 5*random(), height = 13 + random()*21 + (i%9 ? 0 : 15);
    const light = ['#91fcff','#fec799','#bb9aff','#ff909e'][i%4];
    city.box(x,height/2,z,width,height,width*0.91,i%2 ? '#334778' : '#343456');
    city.box(x,height+1,z,width*0.8,2,width*0.67,'#20305b');
    const inwardX = Math.cos(a)>0 ? -1 : 1;
    const inwardZ = Math.sin(a)>0 ? -1 : 1;
    for (let j = 0; j < 8; j++) {
      const y = height-0.75-j*1.3;
      if (y < 6 || random() < 0.18) continue;
      city.box(x, y, z+inwardZ*width*0.456,width*0.78,0.22,0.07,light,1.9);
      city.box(x+inwardX*width*0.5,y,z,0.07,0.22,width*0.64,light,1.9);
    }
    if (i%3 === 0) {
      city.box(x,height+3,z,0.26,8,0.26,'#283968');
      city.box(x,height+7,z,0.32,0.66,0.32,light,5);
      city.box(x, height, z, width+0.1, 0.35, width+0.1,light,2.8);
    }
  }
  // The entire elevated line stays beyond the corners of the playable square.
  const radius = 92;
  city.add(new THREE.TorusGeometry(radius,0.48,6,128).rotateX(Math.PI/2), '#333e65',0,14,0);
  city.add(new THREE.TorusGeometry(radius-0.39,0.09,4,128).rotateX(Math.PI/2), '#59eeff',0,14.24,0,3);
  for (let i = 0; i < 32; i++) {
    const a = i*Math.PI/16;
    city.drum(radius*Math.cos(a),7,radius*Math.sin(a),0.68,14,'#536086');
  }
  return city.finish();
}

export function Skyline() {
  const sky = useRef<THREE.Mesh>(null);
  const trains = useRef<THREE.Group>(null);
  const panorama = useMemo(sunsetTexture, []);
  const city = useMemo(buildSkyline, []);
  useEffect(() => () => { panorama.dispose(); city.dispose(); }, [panorama, city]);
  useFrame(({ camera, clock }) => {
    if (sky.current) sky.current.position.copy(camera.position);
    if (trains.current) trains.current.rotation.y = clock.elapsedTime * 0.135;
  });
  return <>
    <mesh ref={sky} renderOrder={-5} frustumCulled={false}>
      <sphereGeometry args={[230,64,32]}/>
      <meshBasicMaterial map={panorama} side={THREE.BackSide} depthWrite={false} fog={false} toneMapped={false}/>
    </mesh>
    <mesh geometry={city}>
      <meshStandardMaterial vertexColors roughness={0.7}/>
    </mesh>
    <group ref={trains}>
      {[0,1,2].map(i => <group key={i} rotation={[0,i*2*Math.PI/3,0]}>
        {[0,1,2].map(j => <group key={j} rotation={[0,j*0.066,0]}>
          <group position={[92,15.35,0]}>
            <mesh><boxGeometry args={[1.75,1.55,5.8]}/><meshStandardMaterial color="#d7efff"/></mesh>
            <mesh><boxGeometry args={[1.8,0.55,5.86]}/><meshBasicMaterial color={i===1 ? '#ffad66' : '#4de9ff'}/></mesh>
          </group>
        </group>)}
      </group>)}
    </group>
  </>;
}
