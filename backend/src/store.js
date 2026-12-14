const fs = require("fs");
const path = require("path");

const file = path.join(__dirname, "..", "data", "certificates.json");

function readAll() {
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function writeAll(items) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(items, null, 2));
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
