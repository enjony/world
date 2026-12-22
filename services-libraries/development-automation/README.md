# @libraries/development-automation

`compressAssets(directory)` writes gzip and Brotli versions of the top-level JS, CSS, HTML, SVG, GLB and binary assets. The original files remain available to browsers without compression support. Run `bun test tests` here to check both encodings.

The package is a service development dependency. After editing it, run `bun install --frozen-lockfile` in the consumer to refresh Bun's local copy.
