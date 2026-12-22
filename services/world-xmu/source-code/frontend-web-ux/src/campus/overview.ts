import * as T from "three";

// The overview shares its geometry with the exact white-model pick layer.
// Roof and wall colors disappear as soon as the painted façades arrive.
export function buildingPreview(site: T.Group, buildings: T.Mesh[]) {
  const group = new T.Group();
  const paint = new T.MeshLambertMaterial({ vertexColors: true });
  for (const batch of [...site.children]) {
    if (!(batch instanceof T.InstancedMesh)) continue;
    batch.castShadow = batch.receiveShadow = true;
    batch.material = paint;
    group.add(batch);
  }
  const stone = new T.MeshLambertMaterial({ color: 0xe5d6bf });
  for (const building of buildings) {
    const block = building.clone();
    block.material = stone;
    group.add(block);
  }
  return group;
}

const palette: Record<string, number> = {
  厦门湾: 0x33748a,
  "思明校区 · 陆地": 0xa0b783,
  湖泊与水库: 0x41968f,
  运动场: 0x519245,
  沙滩: 0xe6ca96,
  山体: 0x70955f,
  路网: 0x7c8082,
};

export function landscapePreview(site: T.Group) {
  site.traverse((node) => {
    if (!(node instanceof T.Mesh)) return;
    if (!node.geometry.hasAttribute("normal")) node.geometry.computeVertexNormals();
    const color = palette[node.userData.name ?? node.name];
    if (node.name === "山体") {
      const ground = new T.Color(palette["思明校区 · 陆地"]);
      const trees = new T.Color(palette.山体);
      const point = new T.Color();
      const positions = node.geometry.getAttribute("position");
      const colors = new T.BufferAttribute(new Uint8Array(positions.count * 3), 3, true);
      for (let i = 0; i < positions.count; i++) {
        point.lerpColors(ground, trees, T.MathUtils.smoothstep(positions.getY(i), 0, 60));
        colors.setXYZ(i, point.r, point.g, point.b);
      }
      node.geometry.setAttribute("color", colors);
      node.material = new T.MeshLambertMaterial({ vertexColors: true });
    } else if (color !== undefined) node.material = new T.MeshLambertMaterial({ color });
    node.receiveShadow = true;
  });

  const positions: number[] = site.userData.trees ?? [];
  if (!positions.length) return;
  const count = positions.length / 3;
  const canopy = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshLambertMaterial({ color: 0x527635 }),
    count,
  );
  canopy.name = "canopy-overview";
  let flat = 0,
    hill = count;
  const matrix = new T.Matrix4();
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]! / 2,
      y = positions[i + 1]! / 2,
      z = positions[i + 2]! / 2;
    const radius = 3.3 + (i % 7) * 0.23;
    const slope = y > 0.5;
    matrix.makeScale(radius, slope ? 5.3 : 4, radius).setPosition(x, y + 5, z);
    canopy.setMatrixAt(slope ? --hill : flat++, matrix);
  }
  canopy.userData.flat = flat;
  canopy.computeBoundingSphere();
  site.add(canopy);
}
