import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import type { SaveData, SaveRecord } from "./save";

export function openSaves(directory: string) {
  mkdirSync(directory, { recursive: true });
  const db = new Database(resolve(directory, "game.sqlite"), { create: true, strict: true });
  db.run("PRAGMA journal_mode=WAL");
  db.run("PRAGMA busy_timeout=3000");
  db.run(`CREATE TABLE IF NOT EXISTS saves(
    owner TEXT PRIMARY KEY, revision INTEGER NOT NULL, data TEXT NOT NULL,
    updated_at INTEGER NOT NULL)`);
  const find = db.query<{ revision: number; data: string }, [string]>(
    "SELECT revision,data FROM saves WHERE owner=?",
  );
  const create = db.query("INSERT OR IGNORE INTO saves VALUES (?,1,?,unixepoch())");
  const update = db.query(
    "UPDATE saves SET data=?, revision=revision+1, updated_at=unixepoch() WHERE owner=? AND revision=?",
  );
  return {
    load(owner: string): SaveRecord {
      const row = find.get(owner);
      return row
        ? { revision: row.revision, state: JSON.parse(row.data) }
        : { revision: 0, state: null };
    },
    save(owner: string, revision: number, state: SaveData) {
      const data = JSON.stringify(state);
      const result = revision === 0 ? create.run(owner, data) : update.run(data, owner, revision);
      return result.changes === 1;
    },
    close: () => db.close(),
  };
}
