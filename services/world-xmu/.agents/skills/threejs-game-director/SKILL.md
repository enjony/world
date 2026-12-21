---
name: threejs-game-director
description: "Plan and verify a broad Three.js browser game upgrade within World XMU. Route gameplay, driving, art direction, reference matching, performance and local browser checks to the relevant project skills."
---

<!-- Adapted for World XMU. See ../../README.md for upstream revision and changes. -->

# Three.js Game Director

Own the end-to-end game outcome: a playable loop first, then the visual and interface depth the request actually asked for, then browser evidence that it works.

## Scope

The user's own words set the bar. "Make a small arcade game" is not a request for the full premium pipeline — build the good version of what was asked and stop. "Premium", "AAA", "polished", "high-fidelity", "showcase", "release-ready", or "less basic" *is* that request, and at that bar a first playable slice is not done. "Less basic" specifically means the current visual level was rejected; treat it as the premium bar.

The user's scope, art style, constraints, and prior decisions override skill defaults. A narrow edit to a premium game remains a narrow edit. Make routine implementation calls yourself and complete authorized work before seeking a decision that only affects a later step. Ask only when a missing choice materially changes the requested result; continue independent work meanwhile. Until the requested bar is met, don't end a turn with a summary that announces the next step, an offer to continue, or a list of decisions that don't block the work; take the next step instead. End the turn when the work is done, or when only the user can unblock it.

## World XMU project skills

Work inside the existing Bun and Vite project. Keep gameplay, renderer and tests aligned with the installed Three.js version. Use the smallest relevant set of sibling directories under `.agents/skills/`. For each selected skill read its SKILL.md and follow links relative to its own directory.

| Task | Local skills |
| --- | --- |
| Controls, vehicles, walking, collision and animation | `threejs-gameplay-systems`, `threejs-animation` |
| Reading reference photos and modeling individual objects | `threejs-reference-reading`, `img2threejs` |
| Building shapes and close-up surfaces | `threejs-procedural-architecture`, `3d-high-resolution-textures` |
| Terrain, trees and environmental lighting | `threejs-terrain-and-landscapes`, `threejs-procedural-vegetation`, `3d-kasumidera-ultra-realism` |
| Lakes and coastal water | `threejs-water-optics`, `3d-ultra-realistic-water` |
| Scene quality and performance | `threejs-aaa-graphics-builder`, `threejs-asset-pipeline`, `threejs-performance` |
| Playtest and compare camera-matched renders | `web-game-playtest`, `threejs-visual-validation` |

For a broad upgrade, test the playable loop, identify a concrete visual gap, change the relevant system and check the result at player height. Limit a narrow edit to the affected systems. Preserve the user’s chosen scope, local review and save data.

## Continuity and early quality

Start broad builds with the gameplay design brief, core-loop contract, and level plan. Define art direction, camera scale, and hero/readability targets early. Launch useful asset jobs while implementing the loop, then assess a representative playable scene with the real assets before multiplying levels, waves, or enemy variants. Inspect concepts and generated model previews before their dependent generation or rigging stages.

For substantial tasks maintain `artifacts/game-progress.md`: current intent and constraints, decisions, completed work, pending jobs with task IDs/checkpoint paths, remaining defects, and next actions. Re-read it after an interruption. A correction updates affected work; a status question does not replace the build objective. Preserve completed assets and mark obsolete pending outputs instead of accidentally spending again.

Use available background tool sessions or submit/status/download commands to keep independent work moving.

## The bar for premium work

Every visible surface that exists in the design is authored, not just the hero: player, obstacles and enemies, interactables, ground and world kit, HUD and menu states, lighting and materials, feel, and target-device performance. Unrefined primitives, empty arenas, box skylines, generic stat-card HUDs, and glow-or-fog-only detail are prototype placeholders unless the user explicitly chose that style. Interpret the scorecard through the genre rather than adding unrelated content.

Score the result with the 10-category scorecard in `threejs-aaa-graphics-builder/references/visual-scorecard.md`, using its anchors and the inspector's measured metrics rather than a personal rubric. Premium means no category below 2 and an average of at least 2.3.

## Asset sourcing

Use original geometry, licensed project assets and the authorized reference material. For a procedural model of an individual object use the local `img2threejs` workflow. Record uncertainty when a view provides only one side of an object. Implicit skill selection grants no permission to use paid services, upload inputs or publish builds.

## Verification ownership

The lead consolidates specialist results into one check set appropriate to the change. Full games need production build, real-input progression and retry, target-viewport captures, renderer diagnostics, and the premium scorecard when requested. Small edits need affected behavior/layout checks. Repeat checks only after relevant changes, failures, or unresolved concerns. For animated models or signature multi-phase VFX, include unpaused motion captures covering anticipation, transitions, impact/contact timing, and aftermath — not only stills.

## Checking World XMU

Run the relevant project tests from the game root. Use `bun run build:dev` for a release build and unit checks and `bun run test:e2e --grep-invert 'mobile|two-finger'` for the desktop suite. Use fresh Playwright contexts and an isolated test database. For a full visual pass capture the same views at the same exposure before and after. The optional evidence checker in `scripts/check_evidence.py` uses the format in `references/evidence-manifest.md`.

## Final response

Lead with what was built, whether it works, the local URL and controls, and remaining limitations. For substantial builds put the design artifacts, asset task IDs/paths, captures and motion evidence, renderer/physics metrics, tests, and scorecard in `artifacts/final-evidence.md` and link it. For narrow edits report only affected behavior and checks. Describe what ran and was observed; do not substitute a completion claim for missing evidence.
