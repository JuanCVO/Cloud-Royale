import { MAP_DATA, PLAYER_RADIUS, resolveCircleMapCollision } from '../../shared/mapData';
import {
  WORLD_3D_DIVISOR,
  WORLD_3D_HALF_D,
  WORLD_3D_HALF_W,
  toServer2D,
  toWorld3D,
  toWorld3DLength,
} from '../../shared/world3d';

type RapierApi = (typeof import('@dimforge/rapier3d-compat'))['default'];
type RapierWorld = InstanceType<RapierApi['World']>;
type RapierController = ReturnType<RapierWorld['createCharacterController']>;
type RapierCollider = ReturnType<RapierWorld['createCollider']>;

/**
 * Client-side Rapier3D WASM collision & movement prediction helper.
 *
 * Architectural boundary:
 * - Runs exclusively on the client CPU for silky-smooth local movement sliding
 *   between 20Hz authoritative server updates.
 * - Never acts as combat or position authority: the Node.js server validates all
 *   movement, collisions, duels, and damage using shared/mapData.ts.
 */
export class RapierClientPhysics {
  private static rapierInitPromise: Promise<RapierApi | null> | null = null;

  private world: RapierWorld | null = null;
  private controller: RapierController | null = null;
  private playerCollider: RapierCollider | null = null;
  private ready = false;
  private disposed = false;

  public async init(): Promise<boolean> {
    if (this.ready || this.disposed) return this.ready;
    try {
      if (!RapierClientPhysics.rapierInitPromise) {
        RapierClientPhysics.rapierInitPromise = import('@dimforge/rapier3d-compat')
          .then(async (mod) => {
            const RAPIER = mod.default;
            await RAPIER.init();
            return RAPIER;
          })
          .catch(() => null);
      }

      const RAPIER = await RapierClientPhysics.rapierInitPromise;
      if (!RAPIER || this.disposed) return false;

      this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });

      // Build static 3D cuboid colliders matching MAP_DATA.obstacles exactly
      for (const obs of MAP_DATA.obstacles) {
        const cx2d = obs.x + obs.width / 2;
        const cy2d = obs.y + obs.height / 2;
        const center3d = toWorld3D(cx2d, cy2d);
        const halfW = toWorld3DLength(obs.width) / 2;
        const halfD = toWorld3DLength(obs.height) / 2;

        const desc = RAPIER.ColliderDesc.cuboid(halfW, 2.5, halfD).setTranslation(
          center3d.x,
          2.5,
          center3d.z
        );
        this.world.createCollider(desc);
      }

      // Outer arena boundary walls (120x120 playable bounds inset by 1.6 units = 32px)
      const wallInset = 32 / WORLD_3D_DIVISOR;
      const limitX = WORLD_3D_HALF_W - wallInset;
      const limitZ = WORLD_3D_HALF_D - wallInset;
      const walls: Array<[number, number, number, number]> = [
        [0, -limitZ - 1, WORLD_3D_HALF_W, 1],
        [0, limitZ + 1, WORLD_3D_HALF_W, 1],
        [-limitX - 1, 0, 1, WORLD_3D_HALF_D],
        [limitX + 1, 0, 1, WORLD_3D_HALF_D],
      ];
      for (const [wx, wz, hw, hd] of walls) {
        this.world.createCollider(
          RAPIER.ColliderDesc.cuboid(hw, 3, hd).setTranslation(wx, 3, wz)
        );
      }

      // Local player kinematic probe collider + character controller for smooth wall sliding
      const radius3d = toWorld3DLength(PLAYER_RADIUS);
      const body = this.world.createRigidBody(
        RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 1.0, 0)
      );
      this.playerCollider = this.world.createCollider(
        RAPIER.ColliderDesc.cylinder(0.9, radius3d),
        body
      );
      this.controller = this.world.createCharacterController(0.05);
      this.controller.setSlideEnabled(true);
      this.ready = true;
      return true;
    } catch {
      this.ready = false;
      return false;
    }
  }

  public isReady(): boolean {
    return this.ready;
  }

  /**
   * Predict local XZ slide step using Rapier WASM (or exact shared circle-vs-rect fallback while WASM loads).
   */
  public computePredictedStep(
    currX3d: number,
    currZ3d: number,
    deltaX3d: number,
    deltaZ3d: number
  ): { x: number; z: number } {
    if (this.ready && this.world && this.controller && this.playerCollider) {
      const body = this.playerCollider.parent();
      if (body) {
        body.setTranslation({ x: currX3d, y: 1.0, z: currZ3d }, true);
        this.world.step();
        this.controller.computeColliderMovement(this.playerCollider, {
          x: deltaX3d,
          y: 0,
          z: deltaZ3d,
        });
        const moved = this.controller.computedMovement();
        return {
          x: currX3d + moved.x,
          z: currZ3d + moved.z,
        };
      }
    }

    // Deterministic fallback identical to server geometry while WASM initializes
    const target2d = toServer2D(currX3d + deltaX3d, currZ3d + deltaZ3d);
    const resolved = resolveCircleMapCollision(target2d.x, target2d.y, PLAYER_RADIUS);
    const back3d = toWorld3D(resolved.x, resolved.y);
    return { x: back3d.x, z: back3d.z };
  }

  public dispose() {
    this.disposed = true;
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.controller = null;
    this.playerCollider = null;
    this.ready = false;
  }
}
