import { test, expect } from "bun:test";
import { Color, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Vector3 } from "three";
import { groveLevels, shadeTree } from "../src/shade-trees";

for (const small of [false, true])
  test(
    "a mixed grove changes detail one tree at a time on " + (small ? "touch" : "desktop"),
    () => {
      const root = new Group();
      const levels = [shadeTree(1699, 0), shadeTree(1699, 1), shadeTree(1699, 2)] as const;
      const grove = new InstancedMesh(levels[1], new MeshBasicMaterial(), 3);
      root.add(grove);
      const matrix = new Matrix4(),
        tint = new Color(),
        eye = new Vector3();
      const scale = small ? 0.71 : 1;
      const positions = [0, 60, 190].map((x) => x * scale);
      for (const [i, x] of positions.entries()) {
        grove.setMatrixAt(i, matrix.makeScale(5, 10, 5).setPosition(x, 0, 0));
        grove.setColorAt(i, tint.setRGB(0.5 + 0.25 * i, 0, 1));
      }
      grove.computeBoundingSphere();
      const update = groveLevels(grove, levels[2], levels[1], levels[0], small);
      function move(x: number, expected: number[]) {
        update(eye.set(x * scale, 5.8, 0), false);
        const found: number[] = [];
        for (const mesh of root.children as InstancedMesh[]) {
          if (!mesh.visible) continue;
          expect(mesh.material).toBe(grove.material);
          for (let i = 0; i < mesh.count; i++) {
            mesh.getColorAt(i, tint);
            const id = (tint.r - 0.5) * 4;
            expect(found[id]).toBeUndefined();
            mesh.getMatrixAt(i, matrix);
            expect(matrix.elements[12]).toBeCloseTo(positions[id]!, 4);
            found[id] = levels.indexOf(mesh.geometry);
          }
        }
        expect(found).toEqual(expected);
      }
      move(0, [2, 1, 0]);
      const uploads = () => root.children.map((o) => (o as InstancedMesh).instanceMatrix.version);
      const before = uploads();
      move(1, [2, 1, 0]);
      expect(uploads()).toEqual(before);
      move(-44, [2, 1, 0]); // Retreat into the hysteresis band.
      move(-52, [1, 1, 0]);
      move(-44, [1, 1, 0]);
      move(-35, [2, 1, 0]);
      move(-135, [1, 0, 0]);
      move(-150, [0, 0, 0]);
      expect(grove.visible).toBe(true);
      move(190, [0, 1, 2]);
      update(eye, true);
      expect(root.children.filter((m) => m.visible)).toEqual([grove]);
      expect(grove.count).toBe(3);
      // A map visit clears walking history before the next teleport.
      move(-44, [1, 1, 0]);
      move(0, [2, 1, 0]);
      expect(root.children).toHaveLength(4);
    },
  );
