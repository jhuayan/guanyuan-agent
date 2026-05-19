import assert from "node:assert/strict";
import test from "node:test";
import { staticCacheControl, staticMimeType, staticResponseHeaders } from "../src/server/static-assets.js";

test("detects static mime types", () => {
  assert.equal(staticMimeType("/tmp/index.html"), "text/html; charset=utf-8");
  assert.equal(staticMimeType("/tmp/app.js"), "text/javascript; charset=utf-8");
  assert.equal(staticMimeType("/tmp/styles.css"), "text/css; charset=utf-8");
  assert.equal(staticMimeType("/tmp/unknown.bin"), "application/octet-stream");
});

test("assigns lighter cache policy to html and short cache to assets", () => {
  assert.equal(staticCacheControl("/tmp/index.html"), "no-cache");
  assert.equal(staticCacheControl("/tmp/app.js"), "public, max-age=300");
  assert.equal(staticCacheControl("/tmp/styles.css"), "public, max-age=300");
  assert.equal(staticCacheControl("/tmp/logo.svg"), "public, max-age=300");
  assert.equal(staticCacheControl("/tmp/data.txt"), "public, max-age=60");
});

test("builds static response headers with nosniff", () => {
  assert.deepEqual(staticResponseHeaders("/tmp/app.js"), {
    "Content-Type": "text/javascript; charset=utf-8",
    "Cache-Control": "public, max-age=300",
    "X-Content-Type-Options": "nosniff",
  });
});
