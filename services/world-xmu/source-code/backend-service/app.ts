import { pages } from "./pages";
import { isSaveData } from "./save";
import type { openSaves } from "./store";

type Store = ReturnType<typeof openSaves>;
const profileCookie = "xmu_drive_profile";

async function saves(request: Request, store: Store) {
  const headers = new Headers({ "Cache-Control": "no-store" });
  const reply = (data: unknown, status = 200) => Response.json(data, { headers, status });
  const cookies = new Bun.CookieMap(request.headers.get("cookie") ?? "");
  const profile = cookies.get(profileCookie);
  const valid = profile && /^[0-9a-f-]{36}$/.test(profile) ? profile : null;
  if (request.method === "GET") {
    const id = valid ?? crypto.randomUUID();
    if (!valid) {
      const secure =
        process.env.NODE_ENV === "production" || new URL(request.url).protocol === "https:"
          ? "; Secure"
          : "";
      headers.set(
        "Set-Cookie",
        profileCookie +
          "=" +
          id +
          "; Path=/api; HttpOnly; SameSite=Strict; Max-Age=31536000" +
          secure,
      );
    }
    return reply(store.load(id));
  }
  if (request.method !== "PUT") return reply({ error: "Use GET or PUT" }, 405);
  if (!valid) return reply({ error: "Load your game before saving" }, 401);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return reply({ error: "Expected JSON" }, 415);
  const body = await request.json().catch(() => null);
  if (!body || !Number.isSafeInteger(body.revision) || body.revision < 0 || !isSaveData(body.state))
    return reply({ error: "Invalid game data" }, 400);
  if (!store.save(valid, body.revision, body.state))
    return reply({ error: "Newer game already saved" }, 409);
  return reply({ revision: body.revision + 1 });
}

export function createApp(store: Store, root?: string, version: unknown = null) {
  const frontend = root ? pages(root) : undefined;
  return async (request: Request) => {
    const path = new URL(request.url).pathname;
    const options = { headers: { "Cache-Control": "no-store" } };
    if (path === "/api/save") return saves(request, store);
    if (path === "/api/health")
      return Response.json({ service: "world-xmu", status: "ok" }, options);
    if (path === "/api/version") return Response.json(version, options);
    if (path.startsWith("/api/") || !frontend)
      return Response.json({ error: "Not found" }, { ...options, status: 404 });
    return frontend(request);
  };
}
