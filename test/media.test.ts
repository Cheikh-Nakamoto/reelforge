import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { addAsset, downloadAsset, fromFreesound, fromPixabayVideo, licenceAllowed, searchFreesound, searchPixabayVideos } from "../src/lib/media.js";

const tmp = () => mkdtempSync(join(tmpdir(), "media-"));
const json = (body: unknown, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status: 200, headers });

const pixHit = {
  id: 186195, pageURL: "https://pixabay.com/videos/id-186195/", user: "NickyPe", duration: 15, tags: "farm, field",
  videos: {
    large: { url: "https://cdn.pixabay.com/l.mp4", width: 3840, height: 2160, size: 9e7 },
    medium: { url: "https://cdn.pixabay.com/m.mp4", width: 2560, height: 1440, size: 5e7 },
    small: { url: "https://cdn.pixabay.com/s.mp4", width: 1920, height: 1080, size: 2e7 },
    tiny: { url: "https://cdn.pixabay.com/t.mp4", width: 1280, height: 720, size: 1e7 },
  },
};

test("licences: CC0 and BY pass, NC, SA and sampling do not; Pixabay's own licence passes", () => {
  assert.ok(licenceAllowed("freesound", "https://creativecommons.org/publicdomain/zero/1.0/"));
  assert.ok(licenceAllowed("freesound", "https://creativecommons.org/licenses/by/4.0/"));
  assert.ok(!licenceAllowed("freesound", "https://creativecommons.org/licenses/by-nc/4.0/"));
  assert.ok(!licenceAllowed("freesound", "https://creativecommons.org/licenses/by-sa/3.0/"));
  assert.ok(!licenceAllowed("freesound", "https://creativecommons.org/licenses/sampling+/1.0/"));
  assert.ok(!licenceAllowed("freesound", undefined));
  assert.ok(licenceAllowed("pixabay", undefined));
});

test("a Pixabay video takes the 1080p rendition, falling back when it is missing", () => {
  const a = fromPixabayVideo(pixHit);
  assert.equal(a.provider, "pixabay");
  assert.equal(a.downloadUrl, "https://cdn.pixabay.com/s.mp4");
  assert.equal(a.creator, "NickyPe");
  assert.equal(a.licence, "Pixabay Content License");
  const noSmall = fromPixabayVideo({ ...pixHit, videos: { ...pixHit.videos, small: { url: "", width: 0, height: 0, size: 0 } } });
  assert.equal(noSmall.downloadUrl, "https://cdn.pixabay.com/m.mp4");
});

test("a Freesound result with a refused licence is dropped, a BY one keeps its attribution", () => {
  const base = { id: 1, name: "Whoosh", username: "bob", duration: 1.2, url: "https://freesound.org/s/1/", previews: { "preview-hq-mp3": "https://cdn.freesound.org/p.mp3" } };
  assert.equal(fromFreesound({ ...base, license: "https://creativecommons.org/licenses/by-nc/4.0/" }), null);
  const a = fromFreesound({ ...base, license: "https://creativecommons.org/licenses/by/4.0/" })!;
  assert.equal(a.downloadUrl, "https://cdn.freesound.org/p.mp3");
  assert.match(a.attribution!, /Whoosh.*bob.*freesound\.org\/s\/1/);
});

test("a search is cached: the second one does not reach the network, and the key never reaches the cache", async () => {
  const dir = tmp();
  let calls = 0;
  const fetchFn = async () => (calls++, json({ hits: [pixHit] }));
  const first = await searchPixabayVideos("farm", { key: "SECRET", fetch: fetchFn as never, cacheDir: dir });
  const second = await searchPixabayVideos("farm", { key: "SECRET", fetch: fetchFn as never, cacheDir: dir });
  assert.equal(calls, 1);
  assert.deepEqual(first, second);
  assert.equal(first.length, 1);
  assert.ok(!JSON.stringify(readdirAll(dir)).includes("SECRET"));
});

test("Freesound search drops refused licences and asks only for what it needs", async () => {
  let url = "";
  const fetchFn = async (u: string) => (url = u, json({ results: [
    { id: 1, name: "a", username: "u", duration: 1, url: "x", license: "https://creativecommons.org/licenses/by-nc/4.0/", previews: { "preview-hq-mp3": "p1" } },
    { id: 2, name: "b", username: "u", duration: 1, url: "y", license: "https://creativecommons.org/publicdomain/zero/1.0/", previews: { "preview-hq-mp3": "p2" } },
  ] }));
  const out = await searchFreesound("whoosh", { key: "K", fetch: fetchFn as never, cacheDir: tmp() });
  assert.deepEqual(out.map((a) => a.id), ["2"]);
  assert.match(url, /fields=/);
});

test("a missing key says so instead of calling the network", async () => {
  await assert.rejects(searchPixabayVideos("x", { key: "", fetch: (async () => { throw new Error("network"); }) as never, cacheDir: tmp() }), /PIXABAY_KEY/);
  await assert.rejects(searchFreesound("x", { key: "", fetch: (async () => { throw new Error("network"); }) as never, cacheDir: tmp() }), /FREESOUND_KEY/);
});

test("assets.json keeps one entry per medium", () => {
  const f = join(tmp(), "assets.json");
  const a = fromPixabayVideo(pixHit);
  addAsset(f, a);
  addAsset(f, { ...a, note: "pour la scène 2" });
  const saved = JSON.parse(readFileSync(f, "utf8"));
  assert.equal(saved.assets.length, 1);
  assert.equal(saved.assets[0].note, "pour la scène 2");
});

test("a medium is downloaded once", async () => {
  const dir = tmp();
  let calls = 0;
  const fetchFn = async () => (calls++, new Response(new Uint8Array([1, 2, 3])));
  const a = fromPixabayVideo(pixHit);
  const p1 = await downloadAsset(a, dir, fetchFn as never);
  const p2 = await downloadAsset(a, dir, fetchFn as never);
  assert.equal(p1, p2);
  assert.equal(calls, 1);
  assert.equal(readFileSync(p1).length, 3);
});

import { readdirSync, statSync } from "node:fs";
function readdirAll(d: string): string[] {
  return readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? readdirAll(join(d, n)) : [n, readFileSync(join(d, n), "utf8")]));
}
