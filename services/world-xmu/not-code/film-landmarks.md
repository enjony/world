# From the XMU film to the playable campus

Start the game with `bun run dev` from `services/world-xmu`. These links use the default development port.

| View                                                                    | What to try                                                                                                                                |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [Library entrance](http://127.0.0.1:5298/?scene=library)                | Select 在此步行 and hold W. Cross the road, climb both flights and walk under the central arch to the glass doors. The interior is closed. |
| [Library inscription](http://127.0.0.1:5298/?scene=library&angle=3)     | Look along the raised Chinese and English lettering. Change the light to see the edges cast shadows.                                       |
| [Jiannan Hall](http://127.0.0.1:5298/?scene=jiannan&angle=4)            | Use the next angle for the inscription at Shangxian Field.                                                                                 |
| [Haiyun residences](http://127.0.0.1:5298/?scene=haiyun-gables&angle=2) | Compare the round louvered vents on the two widths of roof.                                                                                |

## What comes from the film

The film was made in a separate scene, `XMU-FPV.blend`. The game still uses its graded Siming campus and its own lighting, traffic and pedestrians. It can build and run using the three small [GLB files](../source-code/frontend-web-ux/public/assets/) without Blender or the local film package.

| GLB                   | Source geometry                 | Runtime use                                                       |
| --------------------- | ------------------------------- | ----------------------------------------------------------------- |
| `library-letters.glb` | 图书馆 and LIBRARY              | Two extruded lettering meshes anchored at the library sign planes |
| `jiannan-letters.glb` | 建南大会堂 and 上弦场           | Two bronze-backed inscriptions on the existing entrance and dais  |
| `haiyun-gables.glb`   | End walls of residences 2 and 5 | Two instanced meshes cover twelve ends on residences 2 through 7  |

The film used [Ma Shan Zheng](../models/fonts/OFL.txt) for the Chinese lettering. The exporter simplifies the front outlines, closes the caps and retains the depth in metres. The game loads each file after the first playable frame as the camera approaches. Data Saver and slow connections skip advance loading. A failed download leaves the existing text or roof trim visible and can retry on a later visit.

## Terrain and movement

The library forecourt adapts the film's entrance paving, planters, lamps and window divisions to the live slope. The original upper flight has 13 overlapping stone steps. The game adds 12 lower steps, samples the road height across the foot of the stairs and uses the same tread profile for drawing and movement. The recess in the collision outline follows the central arch. The map, building source and original collision files are unchanged.

The lower flight and planting layout are design estimates for this terrain. The library photographs in `real-world/web_images/思明校区图书馆总馆/` and the residence photographs in `real-world/web_images/海韵学生住宿楼群/` provide visual references.

## Rebuild the optional models

From the service directory, set `BLENDER` to the Blender 4.5 executable and use the local film package. The read-only export writes to a fresh temporary directory. Compare the result before updating the game assets.

```sh
out="$(mktemp -d)"
"$BLENDER" --background --factory-startup --disable-autoexec \
  not-code/runtime/world-xmu-cycles-fpv/XMU-FPV.blend \
  --python-exit-code 1 --python source-code/blender/film_details.py -- "$out"
for file in "$out"/*.glb; do
  cmp "$file" "source-code/frontend-web-ux/public/assets/$(basename "$file")" || exit 1
done
```

With Bun 1.4.2, run the geometry checks and the playable route from the service directory. The browser test uses an isolated save directory.

```sh
bun test source-code/frontend-web-ux/tests/landmark-models.test.ts \
  source-code/frontend-web-ux/tests/library-steps.test.ts
bun run test:e2e landmarks.e2e.ts
```

Production packs each GLB as one content-hashed Zstandard file. The build verifier decodes each file and compares it byte for byte with the source. On approach the game can prepare compressed bytes in its nearby cache. It loads the renderer and decodes the model only on arrival or when a photograph frames the location.
