type DistrictKey = number | "river" | "bridge" | "market" | "park";
type Load = () => Promise<void>;
export type DistrictTasks = Map<DistrictKey, Load>;

// One walk can cross a second boundary before the previous survey arrives.
// Track each task independently. The shared resource queue still handles
// byte reuse, promotion and network concurrency.
export function districtStream(
  failed: (key: DistrictKey, retryAt: number) => void,
  clock = () => performance.now(),
) {
  const pending = new Set<DistrictKey>();
  const retry = new Map<DistrictKey, number>();
  async function run(key: DistrictKey, load: Load) {
    pending.add(key);
    try {
      await load();
      retry.delete(key);
    } catch {
      const at = clock() + 4500;
      retry.set(key, at);
      failed(key, at);
    } finally {
      pending.delete(key);
    }
  }
  function walk(tasks: DistrictTasks) {
    const now = clock();
    for (const [key, load] of tasks) {
      if (!pending.has(key) && now >= (retry.get(key) ?? 0)) void run(key, load);
    }
    // Don't let speculative reads bypass an outstanding foreground retry.
    return tasks.size > 0;
  }
  return { walk, reconnect: () => retry.clear() };
}
