# Siming architectural details

Run `bun run dev` from `services/world-xmu` and open one of the photo stops. **校园取景** lets you change the angle and lighting. For street level, open a [guided stop](#walk-to-the-buildings) and select **在此步行**.

| Photo stop                                                            | Look for                                                                                          | Source in the R2 study                            |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| [建南大会堂 · 2](http://127.0.0.1:5298/?place=建南大会堂&angle=2)     | Ten painted brackets, a crossbeam and 160 tile ends. The lower runs stop at the recessed gallery. | B006                                              |
| [群贤楼群 · 1](http://127.0.0.1:5298/?place=群贤楼群&angle=1)         | A continuous swept ridge over the roof posts, ten corbels and two dark carved round windows.      | B013                                              |
| [芙蓉宿舍楼群 · 2](http://127.0.0.1:5298/?place=芙蓉宿舍楼群&angle=2) | Brick pier bands, glazed casements and turned green balusters on the first three halls.           | B016, adapted to the three existing bay schedules |
| [颂恩楼 · 3](http://127.0.0.1:5298/?place=颂恩楼&angle=3)             | Eight recessed windows per face, continuous upper glazing and round screens at the crown.         | B001                                              |

## Walk to the buildings

Each guided stop starts at a walkable camera. Select **在此步行** to leave the viewfinder, then use the movement controls to approach the building.

- [Jiannan Auditorium](http://127.0.0.1:5298/?scene=jiannan&angle=1) and [Qunxian Hall](http://127.0.0.1:5298/?scene=qunxian&angle=1)
- [Furong I](http://127.0.0.1:5298/?scene=furong-one&angle=1), [Furong II](http://127.0.0.1:5298/?scene=furong-two&angle=1) and [Furong III](http://127.0.0.1:5298/?scene=furong-three&angle=1)
- [Song’en Tower](http://127.0.0.1:5298/?scene=songen&angle=1)

## Which details fit

The supplied Blender study `XMU-Siming-Refined.blend` (思明 R2, 拱廊与湖光) models 344 building groups. Its origin, terrain and estimates of height and width differ from the game's. Its own source notes describe elevations and finishes inferred from photographs. The [game master](../models/README.md) supplies the campus layout. The game continues to own slopes, steps, doorways, sightlines, collision, roof landing surfaces, lighting and the [film details](film-landmarks.md). The optional meshes are visual.

Compare the [campus reference photographs](../real-world/README.md) under the four place names above. 建南大会堂 01–02 and 群贤楼群 01 and 03 show the column positions and spacing of the main brackets. The curved ridge fills the gaps between the old roof posts. Its backing and the number of tile ends are estimates. The smaller central roof and individual ceramic ribs remain simplified. The first three 芙蓉 halls share a balcony type. The fourth has different finishes. In 颂恩楼 01–03, the principal glass sits behind the piers. The game uses straight window components from beside the study’s projecting bay. The façade repeats on four sides, inferred from the visible faces.

## Game integration

The [extractor](../source-code/blender/siming_details.py) checks the input digest before selecting connected components. It rebases the geometry in metres, corrects the outward faces, fits the trim and encodes colour per vertex. The four [GLBs](../source-code/frontend-web-ux/public/assets/) carry twelve small meshes. They omit the study's terrain, textures, cameras, lights and scripts. The normal game build works from these files without Blender or access to the study.

[Placement](../source-code/frontend-web-ux/src/pages/home/siming-details.ts) shares the meshes across 1,518 instances at six locations. The [distance check](../source-code/frontend-web-ux/src/pages/home/siming-range.ts) uses the camera height as well as the ground position. The game asks for details after the first playable frame, on a nearby approach or a framed visit. Data Saver skips speculative requests. A failed download leaves the original façade visible and can retry on the next visit. All three arcades share a single file. Each building drops the extra geometry independently in the distance.

## Reproduce and test

Use the reviewed input with Blender 5.3.1. Its topology is specific to this version. Set `BLENDER` to the executable and `SIMING_R2` to an accessible copy of the study. The output directory must be new. From the service directory, compare the result before changing the checked-in GLBs.

```sh
work="$(mktemp -d)"
"$BLENDER" --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python source-code/blender/siming_details.py -- "$SIMING_R2" "$work/parts"
for file in "$work"/parts/*.glb; do
  cmp "$file" "source-code/frontend-web-ux/public/assets/$(basename "$file")" || exit 1
done
```

The same script runs with the `bpy==5.3.1` Python wheel. Use `python source-code/blender/siming_details.py -- "$SIMING_R2" "$work/parts"` with a fresh output path.

```sh
export WORLD_XMU_DATA_DIRECTORY="$(mktemp -d)"
bun test source-code/frontend-web-ux/tests/siming-details.test.ts \
  source-code/frontend-web-ux/tests/nearby.test.ts
bun run test:e2e siming-details.e2e.ts landmarks.e2e.ts
```

The packed build verifies the reconstructed model bytes. Run `bun run test:release http://127.0.0.1:5298/` against an isolated local preview to check arrival order, reuse, metered visits and the transition from the overhead map to street level.
