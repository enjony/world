# World

[Play World XMU](https://world-xmu.leikunx.com/) · [Send feedback in the game](https://world-xmu.leikunx.com/?feedback=1) · [Read player reports](https://world-issues.leikunx.com/) · [Explore the campus model](https://world-xmu.leikunx.com/campus?mode=sandbox)

World hosts independently built 3D experiences. Its first service, [World XMU](services/world-xmu/README.md), lets you walk, drive, fly and explore Xiamen University's Siming campus and the nearby coast.

Start at the [water training base in 情人谷](https://world-xmu.leikunx.com/?place=情人谷水上训练基地&angle=1) or [view the cove from above](https://world-xmu.leikunx.com/sky-view?mode=sandbox&topic=watersports). Both views default to high quality on computers and lower rendering resolution on phones and tablets.

Open the [Siming whitebox](https://world-xmu.leikunx.com/sky-view) or the [full-color sandbox](https://world-xmu.leikunx.com/sky-view?mode=sandbox). Use the corner controls to find places, share a viewpoint, save a photo, pan and zoom. The [explicit whitebox link](https://world-xmu.leikunx.com/sky-view?mode=whitebox) opens the same view as the default. Existing `/campus` links still work.

[![World XMU from the air](services/world-xmu/artifacts/flight/aerial.jpg)](https://world-xmu.leikunx.com/)

## Run locally

**New contributors** can clone [this repository](https://github.com/leikunx/world) or their fork, open the checkout in Codex and type `$setup-project`. The [setup skill](services/world-xmu/.agents/skills/setup-project/SKILL.md) installs dependencies, verifies the build and checks the local game and API. You can also follow the steps below without Codex. Local development requires no Azure access.

Use [`$create-new-world-service`](.agents/skills/create-new-world-service/SKILL.md) to start a separate playable world or diagnose loading, rendering, movement and save traffic. Its [local benchmark](.agents/skills/create-new-world-service/references/performance.md) exercises the compressed client with desktop and touch controls.

For the Xiang’an campus, invoke [`$handoff-world-xmu-xiangan`](services/world-xmu/.agents/skills/handoff-world-xmu-xiangan/SKILL.md) to work from campus sources through Blender and browser verification. The guide covers building a separate service alongside World XMU.

For model work, follow [Blender setup for Windows and macOS](services/world-xmu/.agents/skills/setup-project/references/blender.md). If Git on Windows checks out a service shortcut as text, open `services/world-xmu` in Codex to use `$setup-project`.

Use Bun 1.4.2. Each service owns its dependencies and lockfile. Run the following from the repository root.

```sh
cd services/world-xmu
bun install --frozen-lockfile
cd ../..
bun run dev
```

Open [the game](http://127.0.0.1:5298/) or [the campus viewer](http://127.0.0.1:5298/sky-view?mode=sandbox) in a WebGL 2 browser. Vite forwards API requests to Bun on port 3022. Click the scene to look around with the mouse. Press **Esc** to release it, then **Esc** again to open the map. Use **WASD** to move, **E** for the electric sports car and **F** to fly or land. Use **B** to switch between the jetpack and the winged motorcycle in flight. The canopy opens automatically during landing.

### Xiamen University Xiang’an

[Walk through Xiang’an](https://world-xmu-xiangan.leikunx.com/), [inspect the white model](https://world-xmu-xiangan.leikunx.com/sky_view) or [open the full-color sandbox](https://world-xmu-xiangan.leikunx.com/sky_view?mode=sandsandbox). The walk starts at the south gate or your last saved position. Use **WASD** to move, **V** to switch between first and third person, **B** to cycle, **E** to drive, **F** to fly and **M** for the map. Press **J** to collect stamps, take a shuttle or start the library time trial. See the [controls and routes](services/world-xmu-xiangan/not-code/play.md).

```sh
bun install --cwd services/world-xmu-xiangan --frozen-lockfile
bun run --cwd services/world-xmu-xiangan dev
```

Open the [local walk](http://127.0.0.1:3023/) or [local map](http://127.0.0.1:3023/sky_view). Saves and postcards stay in the browser. The [release guide](deployment/docs/xiangan.md) covers the dedicated hostname, TLS and API.

### Xiamen University Zhangzhou

[Walk through the gate](https://world-xmu-zhangzhou.leikunx.com/), [inspect the whitebox](https://world-xmu-zhangzhou.leikunx.com/sky-view), [explore the sandbox](https://world-xmu-zhangzhou.leikunx.com/sky-view?mode=sandbox) or [follow the six-bridge trail](https://world-xmu-zhangzhou.leikunx.com/?tour=bridges) on the [Zhangzhou campus](services/world-xmu-zhangzhou/not-code/README.md). The game defaults to 30 fps while moving. To switch to 60 fps, press **H** and choose the higher frame rate in settings. Both modes stop rendering when the view settles.

```sh
bun install --cwd services/world-xmu-zhangzhou --frozen-lockfile
bun run --cwd services/world-xmu-zhangzhou dev
```

Open the [first-person walk](http://127.0.0.1:5300/), the [lotus pond](http://127.0.0.1:5300/?place=lotus) or the [3D map](http://127.0.0.1:5300/sky-view). The map defaults to [whitebox](http://127.0.0.1:5300/sky-view?mode=whitebox). Switching to [sandbox](http://127.0.0.1:5300/sky-view?mode=sandbox) keeps your viewpoint and selection. The [routing inventory](nginx-routing/production.json) routes `world-xmu-zhangzhou.leikunx.com`, with static files served by Nginx and API requests forwarded to port 3024.

### Xiamen University Malaysia

[Start at the campus gate](https://world-xmu-malaysia.leikunx.com/) or [walk to Ling Yun dining hall at dusk](https://world-xmu-malaysia.leikunx.com/?place=LY3&time=dusk). Use the [whitebox](https://world-xmu-malaysia.leikunx.com/sky-view) or [full-color sandbox](https://world-xmu-malaysia.leikunx.com/sky-view?mode=sandbox) to find a landmark and enter the walk there. Press `V` during the walk to switch between first and third person. Cycling and flight show ground speed. The [game guide](services/world-xmu-malaysia/not-code/gameplay.md) covers controls, private feedback and the seven postcards.

```sh
bun install --cwd services/world-xmu-malaysia --frozen-lockfile
bun run --cwd services/world-xmu-malaysia dev
```

Open the [local walk](http://127.0.0.1:5302/) or [3D map](http://127.0.0.1:5302/sky-view). The API listens on port 3026. Each browser origin has its own save.

### Suzhou and Changsha

[Walk along Pingjiang Road](https://world-suzhou.leikunx.com/), [enter the Humble Administrator’s Garden](https://world-suzhou.leikunx.com/?place=garden) or [visit the Suzhou Museum forecourt](https://world-suzhou.leikunx.com/?place=museum). See the [Suzhou guide](services/world-suzhou/not-code/README.md), [map](https://world-suzhou.leikunx.com/map), [white model](https://world-suzhou.leikunx.com/sky-view) and [sandbox](https://world-suzhou.leikunx.com/sky-view?mode=sandbox).

[Start a commute at Yinshan Lake](https://world-suzhou.leikunx.com/?place=yinshanhu). Choose **通勤** to drive through Dushu Lake South Tunnel, enter one of three Microsoft office buildings and complete a task at a desk. See the [driving and building guide](services/world-suzhou/not-code/commute.md).

[Climb Du Fu River Pavilion](https://world-changsha.leikunx.com/), [visit Taiping Old Street](https://world-changsha.leikunx.com/?place=taiping) or [cross the Xiangjiang at Orange Isle](https://world-changsha.leikunx.com/?place=bridge). See the [Changsha guide](services/world-changsha/not-code/README.md), [map](https://world-changsha.leikunx.com/map), [white model](https://world-changsha.leikunx.com/sky-view) and [sandbox](https://world-changsha.leikunx.com/sky-view?mode=sandbox).

Run one city at a time in a terminal. Both can run concurrently with separate browser saves. Nginx serves the static files and forwards only the API to Bun on port 3032 for Suzhou or 3030 for Changsha.

```sh
bun install --cwd services/world-suzhou --frozen-lockfile
bun run --cwd services/world-suzhou dev   # http://127.0.0.1:5308/
```

```sh
bun install --cwd services/world-changsha --frozen-lockfile
bun run --cwd services/world-changsha dev # http://127.0.0.1:5306/
```

## Build and verify

| Command from the repository root | Action |
| --- | --- |
| `bun run build:plan` | List selected services and canonical origins without writing files |
| `bun run build --service world-xmu` | Build the selected service with its public origin |
| `bun run build:dev` | Check the inventory and libraries, type-check, format-check, build, test and verify the release |
| `bun run preview` | Preview the built game and proxied API at [127.0.0.1:5298](http://127.0.0.1:5298/) |
| `bun run start` | Serve only the Bun API on [127.0.0.1:3022](http://127.0.0.1:3022/api/health) |
| `bun run test` | Run deployment, shared library and service unit tests |
| `bun run services:status` | Query local health. Add `--public` to check the HTTPS site |
| `bun run --cwd services/world-xmu test:e2e` | Run the project browser tests using Chrome and a temporary database |

The [local feedback board](http://127.0.0.1:5298/issues.html) and game use the same API. See [feedback storage and endpoints](services/world-xmu/not-code/feedback.md).

Both development and preview start their own API process. Production Nginx serves static files and forwards only `/api/` to Bun. All release builds and model compression run on a workstation. [Release instructions](nginx-routing/README.md) cover the separate deployment step.

## Repository layout

| Path | Purpose |
| --- | --- |
| [services/world-xmu-xiangan](services/world-xmu-xiangan/not-code/README.md) | Xiang’an first- and third-person exploration, white model, sandbox and time trial |
| [services/world-xmu](services/world-xmu/) | Bun package and lockfile, frontend, backend, development scripts, models and survey inputs |
| [services/world-xmu-zhangzhou](services/world-xmu-zhangzhou/not-code/README.md) | Independent Zhangzhou campus walk, atlas, models and tests |
| [services/world-xmu-malaysia](services/world-xmu-malaysia/not-code/README.md) | Malaysia campus walk, whitebox, sandbox and verification tools |
| [services/world-suzhou](services/world-suzhou/not-code/README.md) | Six districts, Pingjiang Road and a drive from Yinshan Lake to the offices |
| [services/world-changsha](services/world-changsha/not-code/README.md) | Xiangjiang waterfront, old streets and Orange Isle |
| [services-libraries](services-libraries/) | Local `@libraries/*` packages shared across services |
| [deployment/scripts](deployment/scripts/) | Build selection, service health, release tooling and their tests |
| [deployment/docs](deployment/docs/azure-vm-dependencies.md) | Host requirements and initial setup |
| [nginx-routing](nginx-routing/) | Production manifest, Nginx routes and systemd units |

See the [game guide](services/world-xmu/not-code/README.md), [Blender source and validation notes](services/world-xmu/models/SANDBOX.md), [visual reference gallery](services/world-xmu/real-world/README.md) and [project skills](.agents/README.md). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0. The scene is an approximation for exploration.

Reference photos belong to their respective creators. Check the [source and rights notes](services/world-xmu/real-world/sources.json) before reuse. Some images have no verified redistribution license.
