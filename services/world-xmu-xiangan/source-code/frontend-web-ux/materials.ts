import * as T from "three";
const types = [
  ["xa_granite", 1.6, "ccc7b9 eae4d6 bcb4a6"],
  ["leafy_grass", 5, "bfd593"],
  ["granite_tile", 4, "e9dabc fbebbf d1c4aa d9d1bc"],
  ["clay_roof_tiles", 3, "ab482f bc5030 b35033 b45031 90432f 993d28"],
  [
    "white_plaster_02",
    5,
    "d4c6aa faf1da efe1c2 fff3db fff7e8 f2e4c7 e2d2b5 fbf2df f3e6c8 f8e8cb f9e6c1 f6e4be",
  ],
  ["aerial_asphalt_01", 9, "97a4a2 899b9e 839294 737978"],
  ["rectangular_paving", 5, "eee5ce d8d3c7"],
  ["bark_brown_02", 2, "73583e"],
] as const;
export async function finish(
  model: T.Group,
  loader: { loadAsync(path: string): Promise<T.Texture | null> } = new T.TextureLoader(),
) {
  await Promise.all(
    types.map(async ([name, size, colors]) => {
      const [map, normalMap] = await Promise.all(
        ["diff", "nor_gl"].map(async (k) => {
          if (name === "xa_granite" && k === "nor_gl") return null;
          const t = await loader.loadAsync("/materials/" + name + "_" + k + "_1k.jpg");
          if (!t) return null;
          t.name = name;
          t.wrapS = t.wrapT = T.RepeatWrapping;
          t.anisotropy = 4;
          if (k === "diff") t.colorSpace = T.SRGBColorSpace;
          return t;
        }),
      );
      const material = new T.MeshStandardMaterial({
        map,
        normalMap,
        roughness: 0.85,
        normalScale: new T.Vector2(0.65, 0.65),
      });
      material.name = name;
      if (name === "granite_tile") material.color.setScalar(3.15);
      if (name === "white_plaster_02") material.color.setScalar(1.55);
      if (name === "clay_roof_tiles") material.color.setHex(0xffded1);
      if (name === "leafy_grass") material.color.setHex(0x55bd62);
      if (name === "clay_roof_tiles") material.color.multiplyScalar(1.65);
      model.traverse((o: T.Mesh) => {
        if (!o.isMesh || !(o.material instanceof T.MeshStandardMaterial)) return;
        if (name === "xa_granite" && !o.name.startsWith("XA02_")) return;
        if (o.name.startsWith("XA01") && name === "bark_brown_02") return;
        if (o.name !== "CampusTerrain" && !colors.split(" ").includes(o.material.name)) return;
        if (o.name === "CampusTerrain" && name !== "leafy_grass") return;
        const g = o.geometry,
          p = g.attributes.position,
          n = g.attributes.normal;
        const uv = new T.BufferAttribute(new Float32Array(p.count * 2), 2);
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i);
          const up = Math.abs(n.getY(i)) > 0.55;
          uv.setXY(i, (up || Math.abs(n.getZ(i)) > 0.65 ? x : z) / size, (up ? -z : y) / size);
        }
        g.setAttribute("uv", uv);
        if (o.name === "CampusTerrain")
          Object.assign(o.material, {
            map,
            normalMap,
            color: material.color,
            normalScale: material.normalScale,
          });
        else o.material = material;
      });
    }),
  );
  model.traverse((o: T.Mesh) => {
    if (!o.isMesh || !(o.material instanceof T.MeshStandardMaterial)) return;
    if (o.material.name === "51baba") {
      o.material.color.setHex(0x338c9e);
      o.material.roughness = 0.19;
      o.material.metalness = 0.12;
      o.material.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 waterPoint;\n" +
          shader.vertexShader.replace(
            "#include <begin_vertex>",
            "#include <begin_vertex>\n waterPoint=position;",
          );
        shader.fragmentShader =
          "varying vec3 waterPoint;\n" +
          shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            `
 vec2 p=waterPoint.xz;
 float wave=sin(p.x*4.2+p.y*7.1+sin(p.y*3.5))+sin(p.x*1.75-p.y*13.7)+sin(p.y*26.+p.x*8.7);
 float f=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
 float footprint=max(length(dFdx(p)),length(dFdy(p)));
 wave*=1.-smoothstep(.04,.28,footprint);
 float shallows=.5+.25*sin(p.x*.043+p.y*.038)+.25*cos(p.y*.051-p.x*.02);
 vec3 lakeTint=mix(vec3(.009,.107,.153),vec3(.034,.369,.492),shallows);
 outgoingLight=mix(mix(outgoingLight,lakeTint,.73)*(1.+wave*.045),vec3(.46,.69,.79),clamp(f+wave*.025,0.,.88));
 #include <opaque_fragment>`,
          );
      };
    }
    if (o.material.name === "486578") {
      o.material.color.setHex(0x375365);
      o.material.roughness = 0.25;
    }
  });
}
