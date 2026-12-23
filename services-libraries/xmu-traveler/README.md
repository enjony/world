# XMU traveler

These modules adapt the repository’s Zhangzhou player, cycle pose and bicycle to a small read-only journey interface. They accept the supplied Egret and Lanyu rigs. The owning campus selects and streams the model, validates movement, handles cameras and schedules drawing. The renderer faces local −Z. Distances are metres and turns use radians. Pass elapsed seconds to the player. Update the crank and wheel angles from actual travel including reverse. Load the bicycle on demand.

The pedestrian geometry, joint poses and view-dependent batches adapt Siming’s original pedestrian-shapes, pedestrian-gait and pedestrians modules. Supply the campus ground probe and a stable walker ID in the range 0 through count minus one. The campus controls movement, proximity, timing and visibility. No Siming map or gameplay code is required.
