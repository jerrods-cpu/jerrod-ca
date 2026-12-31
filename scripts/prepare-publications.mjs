import { createHash } from "node:crypto";
import { existsSync, linkSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const manifest = readFileSync(join(root, "scripts/publications.sha256"), "utf8");
const source = process.env.PUBLICATIONS_DIR;

async function loadCopy(name) {
  if (source) return readFileSync(join(source, name));
  const response = await fetch(`https://jerrod.ca/${name}`, {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    throw new Error(`${name}: HTTP ${response.status}. Set PUBLICATIONS_DIR to a verified backup.`);
  }
  return Buffer.from(await response.arrayBuffer());
}

for (const line of manifest.trim().split(/\r?\n/)) {
  const entry = /^([a-f0-9]{64})  public\/([a-zA-Z0-9_.-]+\.pdf)$/.exec(line);
  if (!entry) throw new Error(`Invalid publication entry: ${line}`);
  const [, digest, name] = entry;
  const destination = join(root, "public", name);
  const present = existsSync(destination);
  const bytes = present ? readFileSync(destination) : await loadCopy(name);
  if (createHash("sha256").update(bytes).digest("hex") !== digest) {
    throw new Error(`Publication checksum mismatch for ${name}. Check the copy and manifest.`);
  }
  if (present) continue;

  // Publish only verified, complete files. A concurrent build may have finished first.
  const staging = mkdtempSync(join(root, ".publication-"));
  try {
    const file = join(staging, name);
    writeFileSync(file, bytes);
    try {
      linkSync(file, destination);
    } catch (error) {
      if (error.code !== "EEXIST" || !readFileSync(destination).equals(bytes)) throw error;
    }
  } finally {
    rmSync(staging, { recursive: true });
  }
}
