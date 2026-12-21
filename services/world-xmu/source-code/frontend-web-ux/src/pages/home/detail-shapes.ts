import type { BufferGeometry } from "three";

// The scenery modules own the full and reduced shapes. No import from the
// desktop entry back into the (streamed) campus or changes to the GLB.
export const distantShapes = new WeakMap<BufferGeometry, BufferGeometry>();
