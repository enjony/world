import { prepareImages, readForm, submissionBytes, type Attachment } from "./issue-images";
import { Database } from "bun:sqlite";
import { mkdirSync, statfsSync } from "node:fs";
import { resolve } from "node:path";
import {
  categories,
  statuses,
  reportError,
  imageBytes,
  type Report,
  type Issue,
  type IssuePage,
} from "./issue-types";

// Keep player saves independent. A retry identifier belongs to one report.
// It is never returned, reused as a player ID or stored in the browser.
export function openIssues(directory: string) {
  mkdirSync(directory, { recursive: true });
  const db = new Database(resolve(directory, "issues.sqlite"), { create: true, strict: true });
  db.run("PRAGMA journal_mode=WAL");
  db.run("PRAGMA busy_timeout=3000");
  db.run("PRAGMA foreign_keys=ON");
  db.run(`CREATE TABLE IF NOT EXISTS issues (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    receipt TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    message TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    scene TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK(status IN ('open','progress','resolved')),
    created_at INTEGER NOT NULL DEFAULT(unixepoch()),
    updated_at INTEGER NOT NULL DEFAULT(unixepoch()),
    hidden INTEGER NOT NULL DEFAULT 0 CHECK(hidden IN (0,1))
  ) STRICT`);
  // Older releases specify columns on insert, so rolling back still permits anonymous feedback.
  if (!db.query("SELECT 1 FROM pragma_table_info('issues') WHERE name='name'").get())
    db.run("ALTER TABLE issues ADD COLUMN name TEXT NOT NULL DEFAULT ''");
  db.run(`CREATE TABLE IF NOT EXISTS issue_images (
    issue_id INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    digest TEXT NOT NULL,
    full BLOB NOT NULL,
    thumb BLOB NOT NULL,
    PRIMARY KEY(issue_id,position)
  ) STRICT`);
  db.run("CREATE INDEX IF NOT EXISTS visible_issues ON issues(hidden, status, category, id DESC)");
  const projection =
    "id, category, message, scene, name, status, created_at AS createdAt, updated_at AS updatedAt, " +
    "(SELECT count(*) FROM issue_images WHERE issue_id=issues.id) AS imageCount";
  const read = db.query<Issue, [number]>(
    `SELECT ${projection} FROM issues WHERE hidden=0 AND id=?`,
  );
  const prior = db.query<Issue, [string]>(
    `SELECT ${projection} FROM issues WHERE hidden=0 AND receipt=?`,
  );
  const put = db.query(
    "INSERT INTO issues (receipt,category,message,scene,name) VALUES (?,?,?,?,?) ON CONFLICT(receipt) DO NOTHING",
  );
  const insertImage = db.query(
    "INSERT INTO issue_images (issue_id,position,digest,full,thumb) VALUES (?,?,?,?,?)",
  );
  const fingerprints = db.query<{ digest: string }, [number]>(
    "SELECT digest FROM issue_images WHERE issue_id=? ORDER BY position",
  );
  const imageQuery = (column: "full" | "thumb") =>
    db.query<{ bytes: Uint8Array<ArrayBuffer> }, [number, number]>(
      "SELECT " +
        column +
        " AS bytes FROM issue_images JOIN issues ON issue_id=issues.id WHERE hidden=0 AND issue_id=? AND position=?",
    );
  const full = imageQuery("full"),
    thumbnail = imageQuery("thumb");
  const create = db.transaction((receipt: string, report: Report, images: Attachment[]) => {
    const { category, message, scene, name = "" } = report;
    const result = put.run(receipt, category, message, scene, name);
    const created = result.changes === 1;
    if (created) {
      images.forEach((image, i) =>
        insertImage.run(result.lastInsertRowid, i + 1, image.digest, image.full, image.thumb),
      );
    }
    const issue = prior.get(receipt);
    if (
      !issue ||
      issue.category !== category ||
      issue.message !== message ||
      issue.scene !== scene ||
      issue.name !== name ||
      issue.imageCount !== images.length ||
      (!created &&
        images.length &&
        fingerprints.all(issue.id).some((row, i) => row.digest !== images[i]!.digest))
    )
      return null;
    return { issue, created };
  });
  const filter =
    "hidden=0 AND (?1='' OR category=?1) AND (?2='' OR instr(lower(message),lower(?2)) OR instr(lower(scene),lower(?2)) OR instr(lower(name),lower(?2)) OR CAST(id AS TEXT)=?2)";
  const totals = db.query<{ status: Issue["status"]; n: number }, [string, string]>(
    `SELECT status, count(*) AS n FROM issues WHERE ${filter} GROUP BY status`,
  );
  const page = db.query<Issue, [string, string, string, number, number]>(
    `SELECT ${projection} FROM issues WHERE ${filter} AND (?3='' OR status=?3) AND id < ?4 ORDER BY id DESC LIMIT ?5`,
  );

  return {
    get: (id: number) => read.get(id),
    create,
    // Leave room for SQLite WAL, player saves and future deployments.
    canStorePhotos() {
      const { bavail, bsize } = statfsSync(directory);
      return bavail * bsize >= 1024 ** 3;
    },
    image: (id: number, position: number, thumb: boolean) =>
      (thumb ? thumbnail : full).get(id, position)?.bytes,
    list(category: string, q: string, status: string, cursor: number, limit: number): IssuePage {
      const counts = { open: 0, progress: 0, resolved: 0 };
      // A #number is a permalink-style lookup. Bare digits still match text.
      if (/^#\d+$/.test(q)) {
        const row = read.get(positive(q.slice(1)));
        if (!row || (category && row.category !== category))
          return { items: [], counts, nextCursor: null };
        counts[row.status] = 1;
        const show = row.id < cursor && (!status || row.status === status);
        return { items: show ? [row] : [], counts, nextCursor: null };
      }
      for (const row of totals.all(category, q)) counts[row.status] = row.n;
      const items = page.all(category, q, status, cursor, limit + 1);
      const more = items.length > limit;
      if (more) items.pop();
      return { items, counts, nextCursor: more ? items.at(-1)!.id : null };
    },
    close: () => db.close(),
  };
}

export type IssueStore = ReturnType<typeof openIssues>;

function positive(s: string | null, fallback = 0) {
  if (s === null) return fallback;
  const i = Number(s);
  return /^[1-9]\d*$/.test(s) && Number.isSafeInteger(i) ? i : 0;
}

const receipt = /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i;
function canSubmit(request: Request) {
  const from = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  // Vite preview uses production mode on a loopback origin. Require its
  // exact host and port. Production Nginx always forwards the public Host.
  const target = new URL(request.url);
  return (
    !from ||
    from === "https://world-xmu.leikunx.com" ||
    (from === target.origin && ["127.0.0.1", "localhost", "[::1]"].includes(target.hostname))
  );
}

// Limit concurrent decoding independently of the per-client Nginx limit.
// Plain text submissions, reads and health checks do not enter this queue.
let activeUploads = 0;
export async function issueApi(request: Request, store: IssueStore) {
  const { pathname, searchParams: p } = new URL(request.url);
  const headers = new Headers({
    "cache-control": "no-store",
    "content-type": "application/json; charset=utf-8",
    "x-content-type-options": "nosniff",
  });
  const reply = (data: unknown, status = 200) =>
    new Response(request.method === "HEAD" ? null : JSON.stringify(data), { status, headers });
  const fail = (error: string, status = 400) => reply({ error }, status);
  const missing = () => fail("没有找到这条反馈", 404);
  const submit = pathname === "/api/submit_issue";
  const match = pathname.match(/^\/api\/issues\/([1-9]\d*)(?:\/images\/([1-6])(\/thumb)?)?$/);
  const id = positive(match?.[1] ?? null);
  if (!submit && pathname !== "/api/issues" && !id) return missing();
  if (submit ? request.method !== "POST" : request.method !== "GET" && request.method !== "HEAD") {
    headers.set("Allow", submit ? "POST" : "GET, HEAD");
    return fail("不支持此请求方式", 405);
  }
  if (!submit) {
    if (id && match?.[2]) {
      const bytes = store.image(id, Number(match[2]), !!match[3]);
      if (!bytes) return missing();
      headers.set("Content-Type", "image/jpeg");
      headers.set("Content-Length", String(bytes.byteLength));
      headers.set("Cross-Origin-Resource-Policy", "same-origin");
      return new Response(request.method === "HEAD" ? null : bytes, { headers });
    }
    if (id) {
      const issue = store.get(id);
      return issue ? reply({ issue }) : missing();
    }
    const category = p.get("category") ?? "",
      status = p.get("status") ?? "",
      q = (p.get("q") ?? "").trim();
    const limit = positive(p.get("limit"), 20),
      cursor = positive(p.get("cursor"), Number.MAX_SAFE_INTEGER);
    if (
      (category && !Object.hasOwn(categories, category)) ||
      (status && !Object.hasOwn(statuses, status)) ||
      !limit ||
      limit > 50 ||
      !cursor ||
      q.length > 80 ||
      [...p.keys()].some(
        (k) =>
          !["category", "status", "q", "limit", "cursor"].includes(k) || p.getAll(k).length !== 1,
      )
    )
      return fail("筛选条件不正确");
    return reply(store.list(category, q, status, cursor, limit));
  }
  if (!canSubmit(request)) return fail("请在厦大漫游中提交反馈", 403);
  if (p.size) return fail("提交地址不正确");
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  let body;
  let files: File[] = [];
  if (type === "application/json") {
    const raw = await request.text();
    if (Buffer.byteLength(raw) > 8192) return fail("反馈内容过长", 413);
    try {
      body = JSON.parse(raw);
    } catch {
      return fail("反馈格式不正确");
    }
  } else if (type === "multipart/form-data") {
    if (Number(request.headers.get("content-length")) > submissionBytes)
      return fail("附件过大", 413);
    const form = await readForm(request);
    if (!form) return fail("请检查图片数量和反馈格式");
    if (form.files.some((file) => file.size > imageBytes))
      return fail("图片过大，请缩小后重试", 413);
    body = form.fields;
    files = form.files;
  } else return fail("需要 JSON 或表单格式", 415);
  if (
    !body ||
    typeof body.receipt !== "string" ||
    !receipt.test(body.receipt) ||
    typeof body.category !== "string" ||
    typeof body.message !== "string" ||
    typeof body.scene !== "string" ||
    (body.name !== undefined && typeof body.name !== "string") ||
    Object.keys(body).some((k) => !["category", "message", "scene", "name", "receipt"].includes(k))
  )
    return fail("请检查反馈内容");
  const report: Report = {
    category: body.category,
    message: body.message.trim().replace(/\r\n?/g, "\n"),
    scene: body.scene.trim(),
    name: body.name?.trim() ?? "",
  };
  const error = reportError(report);
  if (error) return fail(error);
  let images: Attachment[] = [];
  if (files.length) {
    if (activeUploads >= 2) return fail("图片处理中，请稍后重试", 429);
    if (!store.canStorePhotos()) return fail("图片存储空间不足，请稍后重试或移除图片", 507);
    activeUploads++;
    try {
      const ready = await prepareImages(files).catch(() => null);
      if (!ready) return fail("图片无法读取，请更换图片后重试");
      images = ready;
    } finally {
      activeUploads--;
    }
  }
  const saved = store.create(body.receipt, report, images);
  if (!saved) return fail("这次提交已处理，请重新打开反馈窗口", 409);
  headers.set("Location", "/api/issues/" + saved.issue.id);
  return reply({ issue: saved.issue }, saved.created ? 201 : 200);
}
