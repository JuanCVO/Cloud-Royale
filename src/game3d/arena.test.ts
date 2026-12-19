import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { MAP_DATA, REGIONS, isPointBlockedByObstacles } from '../../shared/mapData';
import { groundHeightAt, toWorld3D } from '../../shared/world3d';
import { useGameStore, toggleCamera } from '../store/gameStore';
import { DEFAULT_PITCH, EYE_HEIGHT, horizontalFov, initialHeading, movement, placeAtVisor, rotateLook, setProjection } from './cameraControls';
import { buildStructure } from './districts';
import { crossingSigns } from './Wayfinding';
import { attachLookInput } from './lookInput';

test('Forward and strafing use the same direction as the visor, independent of pitch and frame aspect', () => {
  const camera = new PerspectiveCamera(38,16/9,0.5,260);
  for (const angle of [0, -Math.PI/2, Math.PI/4, Math.PI, 2.7]) {
    for (const pitch of [-1, DEFAULT_PITCH, 0.8]) {
      placeAtVisor(camera, 15, 0, angle, pitch, 0);
      assert.equal(camera.position.y, groundHeightAt(15,0) + EYE_HEIGHT);
      const f = camera.getWorldDirection(new Vector3());
      f.y = 0;
      f.normalize();
      const { nx, ny } = movement(0, -1, angle, true);
      assert.ok(Math.hypot(nx-f.x, ny-f.z) < 1e-6);
      const strafe = movement(1, 0, angle, true);
      assert.ok(Math.abs(strafe.nx + ny) < 1e-6 && Math.abs(strafe.ny - nx) < 1e-6);
      const diagonal = movement(1, 1, angle, true);
      assert.ok(Math.abs(Math.hypot(diagonal.nx,diagonal.ny) - 1) < 1e-6);
    }
  }
  assert.deepEqual(movement(0,-1,0,true), {nx:1, ny:0});
  assert.deepEqual(movement(0,-1,0,false), {nx:0, ny:-1});
});

test('Switching cameras resets projection. The viewing cone matches portrait and landscape lenses', () => {
  const camera = new PerspectiveCamera(38,16/9,0.5,260);
  setProjection(camera, true, 72);
  assert.equal(camera.fov, 72);
  const wide = horizontalFov(camera);
  camera.aspect = 9/16;
  setProjection(camera, true, 72);
  assert.ok(camera.fov > 72 && horizontalFov(camera) < wide);
  assert.ok(camera.near < 0.1);
  setProjection(camera, false, 90);
  assert.equal(camera.fov,38);
  assert.equal(camera.near,0.5);
  const look = rotateLook(Math.PI-0.1, 0, 100, -5000, 0.01);
  assert.ok(look.pitch < Math.PI/2 && look.pitch > 1);
  assert.ok(look.heading > -Math.PI && look.heading < 0);
});

test('Reloading the renderer after leaving spawn preserves the player heading', () => {
  const { x, y } = MAP_DATA.spawnPoints[0];
  assert.equal(initialHeading({ x: x + 10, y, aimAngle: -1.3 }), -1.3);
});

test('All 30 spawns have 20 m of open ground and a clear initial sightline through the 3D map', () => {
  const buildings = MAP_DATA.obstacles.filter(o => o.id !== 'cn-core').map(obs => {
    const { pos, geometry } = buildStructure(obs);
    const bounds = geometry.boundingBox!;
    assert.ok(Math.max(-bounds.min.x, bounds.max.x) <= obs.width/40 + 0.08, obs.id);
    assert.ok(Math.max(-bounds.min.z, bounds.max.z) <= obs.height/40 + 0.08, obs.id);
    const mesh = new Mesh(geometry, new MeshBasicMaterial());
    mesh.position.set(pos.x,pos.y,pos.z);
    mesh.updateMatrixWorld();
    return mesh;
  });
  const camera = new PerspectiveCamera(72,16/9,0.045,260);
  for (const sp of MAP_DATA.spawnPoints) {
    const pos = toWorld3D(sp.x,sp.y);
    const heading = initialHeading({ ...sp, aimAngle: 0 });
    for (let t=0; t<=400; t+=4) {
      assert.ok(!isPointBlockedByObstacles(sp.x + t*Math.cos(heading),sp.y + t*Math.sin(heading)), String(sp.id));
    }
    placeAtVisor(camera,pos.x,pos.z,heading,DEFAULT_PITCH,0);
    const ray = new Raycaster(camera.position, camera.getWorldDirection(new Vector3()), 0, 20);
    assert.equal(ray.intersectObjects(buildings,false).length, 0, String(sp.id));
  }
  for (const b of buildings) {
    b.geometry.dispose();
    b.material.dispose();
  }
});

test('Each gateway shows the district on the opposite side of the crossing', () => {
  const signs = crossingSigns();
  assert.equal(signs.length,12);
  for (const { x,z,angle,front,back } of signs) {
    for (const [index,sign] of [[front,-1],[back,1]]) {
      const bounds = REGIONS[index].bounds;
      assert.equal(x + sign * Math.round(Math.sin(angle))*20, toWorld3D(bounds.x+400,bounds.y+400).x);
      assert.equal(z + sign * Math.round(Math.cos(angle))*20, toWorld3D(bounds.x+400,bounds.y+400).z);
    }
  }
});

test('Mouse capture releases for answers and menus. Touch drag works without capture of the mouse', () => {
  const original = useGameStore.getState();
  const doc = Object.assign(new EventTarget(), {
    pointerLockElement: null as EventTarget | null,
    exitPointerLock() { doc.pointerLockElement = null; doc.dispatchEvent(new Event('pointerlockchange')); },
  });
  const canvas = Object.assign(new EventTarget(), {
    style: {}, clientWidth: 760, clientHeight: 390,
    hasPointerCapture: () => true, setPointerCapture() {}, releasePointerCapture() {},
    requestPointerLock() { doc.pointerLockElement = canvas; doc.dispatchEvent(new Event('pointerlockchange')); },
  });
  const pointer = (type: string, x: number, pointerType: string) => Object.assign(new Event(type),
    { pointerType, clientX: x, clientY: 150, button: 0, pointerId: 1 });
  Object.assign(globalThis,{document:doc,window:new EventTarget()});
  const heading = {current:0}, pitch = {current:0};
  let cleared = false;
  useGameStore.setState({ screen:'arena' });
  const off = attachLookInput(canvas as unknown as HTMLCanvasElement,heading,pitch,() => { cleared = true; });
  try {
    canvas.dispatchEvent(pointer('pointerdown',0,'mouse'));
    doc.dispatchEvent(Object.assign(new Event('mousemove'), {movementX:10,movementY:3}));
    assert.ok(useGameStore.getState().mouseLocked && heading.current > 0 && pitch.current < 0);
    const before = heading.current;
    useGameStore.getState().setActiveQuestion({
      kind:'chest', attemptId:'one', questionId:'test', category:'math_logic', subcategory:'sumas',
      difficulty:'easy', questionType:'multiple_choice', questionText:'2+2', options:['2','4','6'],
      timeLimit:15, energyReward:0, expiresAt:15000, rare:false, reward:{hp:0,shield:25,energy:15},
    });
    assert.ok(!useGameStore.getState().mouseLocked && cleared);
    assert.equal(doc.pointerLockElement, null);
    canvas.dispatchEvent(pointer('pointerdown',0,'mouse'));
    assert.equal(doc.pointerLockElement, null);
    useGameStore.getState().setActiveQuestion(null);
    canvas.dispatchEvent(pointer('pointerdown',0,'touch'));
    canvas.dispatchEvent(pointer('pointermove',50,'touch'));
    assert.ok(heading.current > before);
    canvas.dispatchEvent(pointer('pointerup',50,'touch'));
    canvas.dispatchEvent(pointer('pointerdown',0,'mouse'));
    useGameStore.getState().setSettingsOpen(true);
    assert.equal(doc.pointerLockElement, null);
    useGameStore.getState().setSettingsOpen(false);
    canvas.dispatchEvent(pointer('pointerdown',0,'mouse'));
    toggleCamera();
    assert.equal(doc.pointerLockElement, null);
    assert.equal(useGameStore.getState().settings.cameraMode, 'tactical');
  } finally {
    off();
    useGameStore.setState(original, true);
    Reflect.deleteProperty(globalThis, 'document');
    Reflect.deleteProperty(globalThis, 'window');
  }
});
