import { rotateLook } from './cameraControls';
import { useGameStore } from '../store/gameStore';

type Axis = { current: number };

// Capture only the play surface. HUD buttons, the joystick and answers remain independent.
export function attachLookInput(canvas: HTMLCanvasElement, heading: Axis, pitch: Axis, clearMovement: () => void) {
  let drag: { id: number; x: number; y: number } | null = null;
  const playing = () => {
    const s = useGameStore.getState();
    return s.screen === 'arena' && s.hud.alive && !s.activeQuestion && !s.pauseOpen && !s.settingsOpen;
  };
  const active = () => playing() && useGameStore.getState().settings.cameraMode === 'first';
  const rotate = (x: number, y: number, scale: number) => {
    const sensitivity = useGameStore.getState().settings.lookSensitivity;
    const result = rotateLook(heading.current, pitch.current, x, y, scale * sensitivity);
    heading.current = result.heading;
    pitch.current = result.pitch;
  };
  const release = () => {
    if (drag && canvas.hasPointerCapture(drag.id)) canvas.releasePointerCapture(drag.id);
    drag = null;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
  };
  const blur = () => { clearMovement(); release(); };
  const onLock = () => {
    const locked = document.pointerLockElement === canvas;
    if (locked && !active()) return release();
    if (locked) drag = null;
    useGameStore.setState({ mouseLocked: locked });
  };
  const down = (e: PointerEvent) => {
    if (!active() || drag || e.button !== 0 || document.pointerLockElement) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse' && canvas.requestPointerLock) {
      // Dragging remains available in embedded browsers with pointer lock disabled.
      try { canvas.requestPointerLock()?.catch(() => {}); } catch { /* use drag */ }
    }
  };
  const dragMove = (e: PointerEvent) => {
    if (!active() || !drag || e.pointerId !== drag.id || document.pointerLockElement) return;
    const scale = e.pointerType === 'touch' ? 3.5 / Math.max(320, Math.min(canvas.clientHeight, canvas.clientWidth)) : 0.005;
    rotate(e.clientX - drag.x, e.clientY - drag.y, scale);
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const up = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) drag = null;
  };
  const look = (e: MouseEvent) => {
    if (document.pointerLockElement === canvas && active()) rotate(e.movementX, e.movementY, 0.0026);
  };

  // Release before React presents the answers, including questions received mid-drag.
  const unsubscribe = useGameStore.subscribe((s, prev) => {
    if (!playing() || s.settings.cameraMode !== prev.settings.cameraMode) {
      clearMovement();
      if (drag || document.pointerLockElement === canvas) release();
    }
  });
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', dragMove);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('lostpointercapture', up);
  document.addEventListener('mousemove', look);
  document.addEventListener('pointerlockchange', onLock);
  window.addEventListener('blur', blur);
  return () => {
    unsubscribe();
    window.removeEventListener('blur', blur);
    document.removeEventListener('pointerlockchange', onLock);
    document.removeEventListener('mousemove', look);
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', dragMove);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('lostpointercapture', up);
    release();
    useGameStore.setState({ mouseLocked: false });
  };
}
