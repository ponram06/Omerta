// pnpm zip: a clean handover zip of the project WITHOUT secrets or build output.
// Excludes .env (and any .env.* except .env.example), node_modules, out, cache, .next, data,
// dist and any .git. Pure Node (zlib), so it works on Windows, macOS and Linux.
import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const EXCLUDE_DIRS = new Set(["node_modules", "out", "cache", ".next", "data", "dist", ".git", "broadcast", ".turbo"]);
const isSecret = (name: string) => (name === ".env" || name.startsWith(".env.")) && name !== ".env.example";

const files: string[] = [];
function walk(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (!EXCLUDE_DIRS.has(e.name)) walk(join(dir, e.name));
    } else if (e.isFile() && !isSecret(e.name) && !e.name.endsWith(".zip") && e.name !== "tsconfig.tsbuildinfo") {
      files.push(join(dir, e.name));
    }
  }
}
walk(root);

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Buffer) => {
  let c = 0xffffffff;
  for (const x of b) c = crcTable[(c ^ x) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const parts: Buffer[] = [];
const central: Buffer[] = [];
let offset = 0;
const names: string[] = [];
for (const f of files) {
  const name = `omerta/${relative(root, f).split("\\").join("/")}`;
  names.push(name);
  const data = readFileSync(f);
  const comp = deflateRawSync(data, { level: 9 });
  const crc = crc32(data);
  const t = statSync(f).mtime;
  const dosTime = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1);
  const dosDate = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
  const nameBuf = Buffer.from(name, "utf8");
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(20, 4);
  local.writeUInt16LE(0x0800, 6); // UTF-8 names
  local.writeUInt16LE(8, 8);
  local.writeUInt16LE(dosTime, 10);
  local.writeUInt16LE(dosDate, 12);
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(comp.length, 18);
  local.writeUInt32LE(data.length, 22);
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28);
  parts.push(local, nameBuf, comp);
  const cen = Buffer.alloc(46);
  cen.writeUInt32LE(0x02014b50, 0);
  cen.writeUInt16LE(20, 4);
  cen.writeUInt16LE(20, 6);
  cen.writeUInt16LE(0x0800, 8);
  cen.writeUInt16LE(8, 10);
  cen.writeUInt16LE(dosTime, 12);
  cen.writeUInt16LE(dosDate, 14);
  cen.writeUInt32LE(crc, 16);
  cen.writeUInt32LE(comp.length, 20);
  cen.writeUInt32LE(data.length, 24);
  cen.writeUInt16LE(nameBuf.length, 28);
  cen.writeUInt32LE(offset, 42);
  central.push(cen, nameBuf);
  offset += 30 + nameBuf.length + comp.length;
}
const cdir = Buffer.concat(central);
const end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0);
end.writeUInt16LE(files.length, 8);
end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(cdir.length, 12);
end.writeUInt32LE(offset, 16);

if (names.some((n) => isSecret(n.split("/").pop()!))) throw new Error("refusing: a .env file slipped into the zip");
mkdirSync(join(root, "dist"), { recursive: true });
const out = join(root, "dist", "omerta-handover.zip");
writeFileSync(out, Buffer.concat([...parts, cdir, end]));
console.log(`wrote ${out}: ${files.length} files, ${(statSync(out).size / 1e6).toFixed(1)} MB (no .env, node_modules, out, cache, .next, data)`);
