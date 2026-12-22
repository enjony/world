import { issueApi, type IssueStore } from "./issues";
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
  const raw = await request.text();
  if (Buffer.byteLength(raw) > 8192) return reply({ error: "Save too large" }, 413);
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return reply({ error: "Invalid game data" }, 400);
  }
  if (!body || !Number.isSafeInteger(body.revision) || body.revision < 0 || !isSaveData(body.state))
    return reply({ error: "Invalid game data" }, 400);
  if (!store.save(valid, body.revision, body.state))
    return reply({ error: "Newer game already saved" }, 409);
  return reply({ revision: body.revision + 1 });
}

// The process listening on loopback handles API traffic only.
export function createApp(store: Store, version: unknown = null, issues?: IssueStore) {
  return async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (
      issues &&
      (path === "/api/submit_issue" || path === "/api/issues" || path.startsWith("/api/issues/"))
    ) {
      try {
        return await issueApi(request, issues);
      } catch {
        return Response.json(
          { error: "暂时无法处理反馈，请稍后重试" },
          { status: 503, headers: { "cache-control": "no-store" } },
        );
      }
    }
    if (path === "/api/save") return saves(request, store);
    const headers = new Headers({ "Cache-Control": "no-store" });
    if (path !== "/api/health" && path !== "/api/version")
      return Response.json({ error: "Not found" }, { status: 404, headers });
    if (request.method !== "GET" && request.method !== "HEAD") {
      headers.set("Allow", "GET, HEAD");
      return Response.json({ error: "Use GET or HEAD" }, { status: 405, headers });
    }
    const data = path === "/api/version" ? version : { service: "world-xmu", status: "ok" };
    headers.set("Content-Type", "application/json; charset=utf-8");
    return new Response(request.method === "HEAD" ? null : JSON.stringify(data), { headers });
  };
}
