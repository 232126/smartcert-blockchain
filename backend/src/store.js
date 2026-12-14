const fs = require("fs");
const os = require("os");
const path = require("path");
const { Pool } = require("pg");

const defaultFile = path.join(__dirname, "..", "data", "certificates.json");
const tmpFile = path.join(os.tmpdir(), "smartcert-certificates.json");
let activeFile = process.env.DATA_FILE || defaultFile;

const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
let pool = null;
let initPromise = null;

function getPool() {
  if (!pool) {
    pool = new Pool({
      connectionString,
      ssl: /localhost|127\.0\.0\.1/.test(connectionString) ? false : { rejectUnauthorized: false }
    });
  }
  return pool;
}

async function ensureTable() {
  if (!initPromise) {
    initPromise = getPool().query(`
      CREATE TABLE IF NOT EXISTS certificates (
        id TEXT PRIMARY KEY,
        student_name TEXT NOT NULL,
        course TEXT NOT NULL,
        institution TEXT NOT NULL,
        issue_date TEXT NOT NULL,
        hash TEXT UNIQUE NOT NULL,
        status TEXT NOT NULL,
        tx_hash TEXT,
        issued_at TEXT,
        created_at TEXT NOT NULL
      );
    `);
  }
  return initPromise;
}

function rowToRecord(row) {
  if (!row) return null;
  return {
    id: row.id,
    studentName: row.student_name,
    course: row.course,
    institution: row.institution,
    issueDate: row.issue_date,
    hash: row.hash,
    status: row.status,
    txHash: row.tx_hash || null,
    issuedAt: row.issued_at || null,
    createdAt: row.created_at
  };
}

function ensureWritableFile() {
  try {
    fs.mkdirSync(path.dirname(activeFile), { recursive: true });
    fs.accessSync(path.dirname(activeFile), fs.constants.W_OK);
    return activeFile;
  } catch {
    if (!fs.existsSync(tmpFile) && fs.existsSync(defaultFile)) {
      fs.copyFileSync(defaultFile, tmpFile);
    }
    activeFile = tmpFile;
    return activeFile;
  }
}

function readAllLocal() {
  const target = fs.existsSync(activeFile) ? activeFile : defaultFile;
  if (!fs.existsSync(target)) return [];
  return JSON.parse(fs.readFileSync(target, "utf8"));
}

function writeAllLocal(items) {
  const payload = JSON.stringify(items, null, 2);
  const target = ensureWritableFile();
  try {
    fs.writeFileSync(target, payload);
  } catch {
    activeFile = tmpFile;
    fs.writeFileSync(tmpFile, payload);
  }
}

async function readAll() {
  if (connectionString) {
    await ensureTable();
    const { rows } = await getPool().query("SELECT * FROM certificates");
    return rows.map(rowToRecord);
  }
  return readAllLocal();
}

async function findById(id) {
  if (connectionString) {
    await ensureTable();
    const { rows } = await getPool().query("SELECT * FROM certificates WHERE id = $1 LIMIT 1", [id]);
    return rowToRecord(rows[0]);
  }
  return readAllLocal().find((item) => item.id === id) || null;
}

async function findByHash(hash) {
  if (connectionString) {
    await ensureTable();
    const { rows } = await getPool().query("SELECT * FROM certificates WHERE LOWER(hash) = LOWER($1) LIMIT 1", [hash]);
    return rowToRecord(rows[0]);
  }
  return readAllLocal().find((item) => item.hash.toLowerCase() === hash.toLowerCase()) || null;
}

async function save(record) {
  if (connectionString) {
    await ensureTable();
    await getPool().query(
      `INSERT INTO certificates (id, student_name, course, institution, issue_date, hash, status, tx_hash, issued_at, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         student_name = EXCLUDED.student_name,
         course = EXCLUDED.course,
         institution = EXCLUDED.institution,
         issue_date = EXCLUDED.issue_date,
         hash = EXCLUDED.hash,
         status = EXCLUDED.status,
         tx_hash = EXCLUDED.tx_hash,
         issued_at = EXCLUDED.issued_at`,
      [
        record.id,
        record.studentName,
        record.course,
        record.institution,
        record.issueDate,
        record.hash,
        record.status,
        record.txHash || null,
        record.issuedAt || null,
        record.createdAt || new Date().toISOString()
      ]
    );
    return record;
  }
  const items = readAllLocal();
  const index = items.findIndex((item) => item.id === record.id);
  if (index >= 0) items[index] = record;
  else items.push(record);
  writeAllLocal(items);
  return record;
}

module.exports = { readAll, findById, findByHash, save };
