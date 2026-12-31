import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { load } from "cheerio";
import worker from "../../howbig-worker.js";

const root = new URL("../../", import.meta.url);
const read = (name) => readFileSync(new URL(name, root), "utf8");
const game = new URL("dist/howbig/", root);
const manifest = read("scripts/howbig/www.sha256").trim().split("\n");
const paths = [];
for (const line of manifest) {
  const [hash, path] = line.split("  www/");
  const bytes = readFileSync(new URL(path, game));
  assert.equal(createHash("sha256").update(bytes).digest("hex"), hash, path);
  paths.push(path);
}
const built = readdirSync(game, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile());
assert.equal(built.length, paths.length, "Unexpected game assets");

const $ = load(read("dist/howbig/index.html"));
const robots = "noindex, nofollow, noarchive, nosnippet, noimageindex";
assert.equal($('meta[name="robots"]').attr("content"), robots);
assert.ok(read("dist/_headers").includes(`/howbig/*\n  X-Robots-Tag: ${robots}`));
assert.match(read("dist/howbig/config.js"), /playtest:\s*true/);
assert.equal($('[id="close"]').length, 1);
assert.equal($("button#close use").attr("href"), "#closeIcon");
assert.equal($("symbol#closeIcon").length, 1);
assert.doesNotMatch(read("dist/sitemap-0.xml"), /\/howbig[/.<]/);

const config = JSON.parse(read("wrangler.jsonc"));
assert.equal(config.workers_dev, true);
assert.equal(config.assets.binding, "ASSETS");
assert.equal(config.assets.not_found_handling, "404-page");
assert.deepEqual(config.assets.run_worker_first, ["/howbig", "/howbig.html", "/howbig/*"]);

const gameRoutes = ["/howbig", "/howbig.html", "/howbig/", ...paths.map(path => "/howbig/" + path)];
const otherRoutes = ["/", "/f1sd/", "/howbig-unrelated", "/missing"];
for (const host of ["jerrod.ca", "example.workers.dev", "preview.example.workers.dev"]) {
  for (const path of [...gameRoutes, ...otherRoutes]) {
    const request = new Request(`https://${host}${path}?check=1`);
    const blocked = host !== "jerrod.ca" && gameRoutes.includes(path);
    const asset = new Response(null, { status: path === "/missing" ? 404 : 200 });
    const env = {
      ASSETS: {
        fetch(input) {
          assert.equal(blocked, false, request.url);
          assert.equal(input, request);
          return asset;
        },
      },
    };
    const response = await worker.fetch(request, env);
    if (blocked) assert.equal(response.status, 404, request.url);
    else assert.equal(response, asset, request.url);
  }
}
console.log(`Verified ${paths.length} How Big files, playtest settings, indexing and Worker routing.`);
