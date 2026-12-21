# Verifying a real location in World XMU

## What the current data establishes

OpenStreetMap supplies a street network and building footprints. The plaza uses [node 3196515465](https://www.openstreetmap.org/node/3196515465). The first 19 stops retain their saved IDs. The Water Sports Center follows Haiyun Campus as stop 20. See [slope sources and uncertainties](slopes.md). The tree belt, roadside furniture, weather, surface finishes, elevations inside the playable boundary, people and vehicles are artistic reconstructions. Many smaller buildings share façade details. The city beyond the campus, interior rooms and exact vegetation distribution lack full source coverage.

The 24 default photo-mode cameras use the same scene, lights, meshes and texture stream as gameplay. The tour covers the original 19 stops, Ziqin Hall, the aerial layout, both hill roads and the lake at Siyuan Valley. For the four Water Sports Center views, open **校园取景** and select [情人谷水上训练基地](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=1). The map lists this same site as **20 水上运动中心**. Frame size and route tests catch blank scenes and navigation regressions. Human comparison with dated references is still needed to judge fidelity.

## Capture a site

1. Work with footage that permits 3D reconstruction and redistribution. Use public pedestrian viewpoints and authorized access. Avoid identifiable people and vehicle plates. Record time, focal length, camera height and measured distances. Keep a few independent frames aside to check the result.
2. Photograph continuous overlapping passes on both sides of each street, including oblique views, corners, upper floors, entrances and transition areas. The [COLMAP tutorial](https://colmap.github.io/tutorial.html) recommends capturing each object from at least three different camera positions. A single panorama lacks the parallax needed to measure depth. Prefer consistent lighting and a static scene.
3. Estimate camera positions with structure from motion, register the reconstruction to measured control points and compare distances with the local metre grid. Build the surface using multi-view stereo. Clean up unobserved areas, remove temporary subjects and separate baked lighting from material color. Leave uncertain areas marked in the scene notes.
4. Keep separate collision meshes for roads, stairs, water and obstacles. Test [Gaussian splatting](https://developer.playcanvas.com/user-manual/gaussian-splatting/) on visually complex static surroundings where capture coverage is dense. Check novel views, holes, dynamic lighting, memory and occlusion with moving objects. Buildings and walkable approaches need solid geometry. Water, people and vehicles still need moving meshes and shaders.
5. Use spatial chunks with multiple levels of detail for larger captures. The [3D Tiles specification](https://cesium.com/why-cesium/3d-tiles/) describes progressive geographic streaming. Keep current startup geometry available before downloading detailed assets. The current implementation uses instanced meshes grouped into 190 m cells and optional WebP maps. It contains no trained splat data or 3D Tiles runtime.

## Compare and verify

For every source, record the original date separately from the upload date. Match camera height, horizon, field of view and frame aspect before comparing corners, rooflines, the road edge, horizon, waterline and foreground occlusion. Check at least two additional camera positions during play. Record screen-space discrepancies relative to image width and measured world-space differences independently. A matching perspective at one point can conceal the wrong building depth.

Run the build and browser commands in the README and inspect the JPEGs from the photo tour. Replay the continuous walk after changing obstacles. Check the arrival view on foot and while driving, low tier with no optional files, and high tier during downloads. A smooth frame rate and a complete route cannot establish photographic similarity.
