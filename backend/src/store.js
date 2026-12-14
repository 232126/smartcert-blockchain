const fs = require("fs");
const os = require("os");
const path = require("path");

const defaultFile = path.join(__dirname, "..", "data", "certificates.json");
const tmpFile = path.join(os.tmpdir(), "smartcert-certificates.json");
let activeFile = process.env.DATA_FILE || defaultFile;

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

function readAll() {
  const target = fs.existsSync(activeFile) ? activeFile : defaultFile;
  if (!fs.existsSync(target)) return [];
  return JSON.parse(fs.readFileSync(target, "utf8"));
}
function writeAll(items) {
  const payload = JSON.stringify(items, null, 2);
  const target = ensureWritableFile();
  try {
    fs.writeFileSync(target, payload);
  } catch {
    activeFile = tmpFile;
    fs.writeFileSync(tmpFile, payload);
  }
}
function findById(id) {
  return readAll().find((item) => item.id === id);
}
function findByHash(hash) {
  return readAll().find((item) => item.hash.toLowerCase() === hash.toLowerCase());
}
function save(record) {
  const items = readAll();
  const index = items.findIndex((item) => item.id === record.id);
  if (index >= 0) items[index] = record;
  else items.push(record);
  writeAll(items);
  return record;
}
module.exports = { readAll, findById, findByHash, save };
