// 生成 D1 种子 SQL：先在本地临时 SQLite 里应用 migrations/*.sql 并运行 prisma/seed.mjs，
// 再把数据导出成 INSERT OR IGNORE 语句写入 migrations-seed/seed.sql（幂等，可重复执行）。
// 用法：npm run seed:sql
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ff-seed-"));
const db = path.join(tmp, "seed.db");
const py = `
import sqlite3, sys, glob
db, out, migs = sys.argv[1], sys.argv[2], sys.argv[3:]
con = sqlite3.connect(db)
for m in sorted(migs):
    con.executescript(open(m, encoding="utf-8").read())
con.commit()
con.close()
`;
const dump = `
import sqlite3, sys
db, out = sys.argv[1], sys.argv[2]
con = sqlite3.connect(db)
import datetime
def iso(ms):
    # Prisma 经 D1 adapter 写入的 DateTime 是 ISO 文本，种子保持一致
    return datetime.datetime.fromtimestamp(ms / 1000, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.") + f"{int(ms) % 1000:03d}+00:00"
def q(v, col=""):
    if col in ("createdAt", "updatedAt") and isinstance(v, int): return "'" + iso(v) + "'"
    if v is None: return "NULL"
    if isinstance(v, (int, float)): return repr(v)
    return "'" + str(v).replace("'", "''") + "'"
lines = ["-- 由 scripts/gen-seed-sql.mjs 生成，请勿手改。INSERT OR IGNORE：已存在的行不会被覆盖。"]
for t in ["PlayMode", "SubCategory", "StylePreset", "Showcase"]:
    cols = [r[1] for r in con.execute(f'PRAGMA table_info("{t}")')]
    for row in con.execute(f'SELECT * FROM "{t}" ORDER BY rowid'):
        lines.append(f'INSERT OR IGNORE INTO "{t}" (' + ",".join(f'"{c}"' for c in cols) + ") VALUES (" + ",".join(q(v, c) for v, c in zip(row, cols)) + ");")
open(out, "w", encoding="utf-8").write("\\n".join(lines) + "\\n")
`;
const migs = fs.readdirSync(path.join(root, "migrations")).filter((f) => f.endsWith(".sql")).map((f) => path.join(root, "migrations", f));
fs.writeFileSync(path.join(tmp, "init.py"), py);
fs.writeFileSync(path.join(tmp, "dump.py"), dump);
execFileSync("python3", [path.join(tmp, "init.py"), db, "", ...migs], { stdio: "inherit" });
execFileSync("node", ["prisma/seed.mjs"], { cwd: root, stdio: "inherit", env: { ...process.env, DATABASE_URL: `file:${db}` } });
fs.mkdirSync(path.join(root, "migrations-seed"), { recursive: true });
const out = path.join(root, "migrations-seed", "seed.sql");
execFileSync("python3", [path.join(tmp, "dump.py"), db, out], { stdio: "inherit" });
fs.rmSync(tmp, { recursive: true, force: true });
console.log("[seed:sql] 已写入", path.relative(root, out));
