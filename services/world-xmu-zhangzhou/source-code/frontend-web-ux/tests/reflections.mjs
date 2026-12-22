// Observe actual renderer targets in a disposable inspection tab. A timestamp
// alone cannot detect an accidental second render from inside a glass pass.
export async function verifyReflections(page, poses) {
  return page.evaluate(
    ({ mirror, lotus }) => {
      const world = window.tourWorld;
      const { scene, renderer } = world;
      const water = scene.getObjectByName("礼仪广场镜池");
      const lake = scene.getObjectByName("栖霞湖与翠湖");
      const targets = new Map([
        [water.getRenderTarget(), "basin"],
        [lake.getRenderTarget(), "lake"],
      ]);
      const original = renderer.setRenderTarget;
      const results = {};
      let writes = [];
      renderer.setRenderTarget = function (target, ...rest) {
        if (targets.has(target)) writes.push(targets.get(target));
        return original.call(this, target, ...rest);
      };
      function verify(id, frame, t, dusk, expected) {
        writes = [];
        world.draw(frame, t, dusk);
        results[id] = writes;
        if (writes.join(",") !== expected)
          throw Error(id + " expected [" + expected + "] but drew [" + writes.join(",") + "]");
      }
      try {
        verify("arrival", mirror, 12, 0, "basin");
        verify("reuse", mirror, 12.015, 0, "");
        verify("lens", { ...mirror, fov: mirror.fov - 5 }, 12.02, 0, "basin");
        verify("turn", { ...mirror, yaw: Math.PI }, 12.3, 0, "");
        verify("relight", mirror, 12.33, 1, "basin");
        verify("translate", { ...mirror, x: mirror.x + 1 }, 12.345, 1, "basin");
        verify("shore", lotus, 13, 0, "lake");
        verify("flyover", { ...lotus, y: 95, pitch: -0.93 }, 14, 0, "");
        verify("restore", lotus, 2, 0, "lake");
      } finally {
        renderer.setRenderTarget = original;
      }
      return results;
    },
    { mirror: poses.mirror, lotus: poses.lotus },
  );
}
