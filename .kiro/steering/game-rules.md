# Kiro Steering — Gameplay & Engine Conventions

1. **Shared Geometry Truth**: Any change to Sector Zero obstacles, spawn points, chests, or portals MUST happen in `shared/mapData.ts` so Three.js and the Node.js Socket.IO server remain collision-consistent.
2. **React/Three.js Decoupling**: Never call React `setState` at 60Hz inside `useFrame()`. Emit high-frequency updates through `subscribeMatchTicks` and throttle HUD React snapshots.
3. **Training Isolation**: Matches with `mode === 'training'` spawn clearly labeled `[BOT]` architects and MUST NEVER call `persistCompetitiveMatchResult()`.
4. **Testability**: Pure math and game rules belong in `shared/rules.ts` and `shared/mapData.ts` with automated coverage in `shared/rules.test.ts`.
