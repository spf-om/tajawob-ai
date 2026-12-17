const fs = require("node:fs");
const path = require("node:path");
const file = path.join(__dirname, "..", "public", "data", "responses.json");
const rows = JSON.parse(fs.readFileSync(file, "utf8"));
const ids = new Set();
const errors = [];
for (const [i, row] of rows.entries()) {
  if (!Number.isInteger(row.id)) errors.push("Row " + (i + 1) + ": invalid id");
  if (ids.has(row.id)) errors.push("Duplicate id: " + row.id);
  ids.add(row.id);
  for (const key of ["department", "title", "response"]) {
    if (typeof row[key] !== "string" || !row[key].trim()) errors.push("Row " + (i + 1) + ": missing " + key);
  }
}
if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("Validated " + rows.length + " responses across " + new Set(rows.map(x => x.department)).size + " departments.");
