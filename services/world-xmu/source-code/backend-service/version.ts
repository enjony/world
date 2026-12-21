export async function captureVersion(file = process.env.BACKEND_VERSION_FILE) {
  if (!file) {
    return {
      version: Bun.env.npm_package_version ?? "local",
      commitId: "local",
      githubLink: "",
      buildTime: "local",
    };
  }
  const value = (await Bun.file(file).json()) as Record<string, unknown>;
  for (const field of ["version", "commitId", "githubLink", "buildTime"])
    if (typeof value[field] !== "string" || !value[field])
      throw new Error(`Invalid version: ${field}`);
  return value;
}
