import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { Object3D } from "three";
import { yieldForInput } from "./download";

// Three normally constructs every instance in a single chain of microtasks.
// Let a running game or sandbox respond to input between groups of meshes.
export function backgroundLoader(nextFrame: () => Promise<unknown> = yieldForInput) {
  return new GLTFLoader().register((parser) => {
    let previous: Promise<Object3D | void> = Promise.resolve();
    let start = performance.now();
    return {
      name: "background-model",
      loadNode(index) {
        // A parent waits on its children. Only serialize independent leaves.
        const node = parser.json.nodes[index];
        if (node.children?.length || node.skin !== undefined) return null;
        const next = previous.then(async () => {
          if (performance.now() - start >= 4) {
            await nextFrame();
            start = performance.now();
          }
          return parser.loadNode(index);
        });
        previous = next;
        return next;
      },
    };
  });
}
