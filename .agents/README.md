# Project skills

Start with [`$setup-project`](../services/world-xmu/.agents/skills/setup-project/SKILL.md) to prepare a local checkout for contributions. Invoke it explicitly from the repository or service directory. Its commands run from the repository root.

Invoke [`$create-new-world-service`](skills/create-new-world-service/SKILL.md) to build a new service or improve performance and the accuracy of a playable route. Start with the guide for the affected task.

Use [`$knowledge-world-performance`](skills/knowledge-world-performance/SKILL.md) for high CPU use, heat or fan noise while a page runs. Its [sampling guide](skills/knowledge-world-performance/references/sampling.md) covers idle time, repeated input, backgrounding and recovery.

Use [`$deploy-services`](skills/deploy-services/SKILL.md) for workstation builds, protected Azure CLI releases, production checks and rollback.

Use [`$handoff-world-xmu-xiangan`](../services/world-xmu/.agents/skills/handoff-world-xmu-xiangan/SKILL.md) to plan, build or resume the Xiang’an campus service. It includes a local Blender-to-Three.js check with synthetic geometry.

The [World XMU skills](../services/world-xmu/.agents/README.md) stay with their service.
The shared service guide lives here in the project. Each service-specific shortcut under `skills/` points to its own directory in World XMU.
Run the graphics and playtest commands from `services/world-xmu` so they find the local assets and dependencies.
