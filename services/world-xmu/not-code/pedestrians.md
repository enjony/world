# Walking through Siming

The same 295 people use 36 paths in both graphics modes. Their location, walking speed and response to other people are independent of camera position. These simulated visitors have no connection to actual students.

- `walking-routes.ts` places paired lanes around the gate barriers, buildings, beach promenade and tunnel curbs. Distance along each lane drives a half-circle turn at either end. Pause and restart times vary by visitor.
- `crowd.ts` uses an 8 Hz spatial index and the game's movement steps of at most 1/60 second. Walkers share a short-range correction, anticipate a crossing, check the next foot position against the world and reverse if blocked. The bus service sees the same above-ground pedestrians. People on the beach and below the road stay out of the bus simulation.
- `crowd-contact.ts` checks the full movement of the rounded footprint against a 28 cm pedestrian radius. The first contact shortens travel and slows the player. The walker steps aside and regains their balance. A short cooldown suppresses repeated reactions while the player moves away. This is kinematic contact, with no injury or damage model.
- `pedestrian-gait.ts` plants each foot for 59% of a stride, then solves the thigh and shin angles against the local ground. `pedestrian-shapes.ts` builds original clothing, faces and accessories. `pedestrians.ts` batches the poses. More distant silhouettes keep the same outfit colours and step phase. Drivers still see faces and hands when passing close to someone on a phone.

## Checks

Use an isolated `WORLD_XMU_DATA_DIRECTORY`. Run `bun test source-code/frontend-web-ux/tests/{crowd,distance-detail,baicheng-coast}.test.ts` and `bun run test:e2e pedestrians.e2e.ts play.e2e.ts transit.e2e.ts` from the service. Check both sides of the gate, a phone in landscape and portrait, the beach and the hill above the tunnel. Watch for stepping through fences, sliding feet, repeated stops or people disappearing when switching views.

## Design references

The [reciprocal avoidance study](https://gamma-web.iacs.umd.edu/ORCA/) informed shared steering. The implementation uses a short prediction and local projection, without the full ORCA optimization. The [Box2D collision primer](https://box2d.org/documentation/md_collision.html) describes swept tests. [Gait phases](https://www.kenhub.com/en/library/anatomy/gait-cycle), [foot contact](https://graphics.cs.wisc.edu/Papers/2002/KSG02/) and [two-joint kinematics](https://theorangeduck.com/page/simple-two-joint) informed the stride. The renderer uses [Three.js instancing](https://threejs.org/docs/pages/InstancedMesh.html).
