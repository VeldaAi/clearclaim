import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, "../..");

export function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), "utf8"));
}

export function writeJson(relPath, data) {
  const abs = path.join(ROOT, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, `${JSON.stringify(data, null, 2)}\n`);
}

export function loadVendorFiles(dir = path.join(ROOT, "data/vendors")) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((name) => name.endsWith(".yml") || name.endsWith(".yaml"))
    .sort()
    .map((name) => {
      const filePath = path.join(dir, name);
      const raw = fs.readFileSync(filePath, "utf8");
      const data = yaml.load(raw, { schema: yaml.JSON_SCHEMA });
      return { file: name, path: filePath, data };
    });
}

export function ensureDir(relPath) {
  fs.mkdirSync(path.join(ROOT, relPath), { recursive: true });
}

export function copyDir(srcRel, destRel) {
  const src = path.join(ROOT, srcRel);
  const dest = path.join(ROOT, destRel);
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(path.relative(ROOT, from), path.relative(ROOT, to));
    } else {
      fs.copyFileSync(from, to);
    }
  }
}

export function rmDirContents(relPath) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) return;
  for (const entry of fs.readdirSync(abs)) {
    fs.rmSync(path.join(abs, entry), { recursive: true, force: true });
  }
}
