import { resolve } from "node:path";
import { services } from "../../nginx-routing/production.json";

export const root = resolve(import.meta.dir, "../..");

export function buildPlan(selection?: string) {
  const plan = Object.entries(services)
    .filter(([name]) => selection === undefined || name === selection)
    .map(([name, service]) => ({
      name,
      directory: resolve(root, "services", name),
      origin: "https://" + service.hostname,
      ...service,
    }));
  if (!plan.length) throw new Error("Unknown service: " + selection);
  return plan;
}
