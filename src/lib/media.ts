import { createHash } from "node:crypto";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { extname, join } from "node:path";
import { readJson, writeJson } from "./project.js";

/**
 * Media search (decision 25): Pixabay for videos (human B-roll for the motion graphics) and Freesound for sounds. Only
 * the search words leave the machine; a medium is downloaded once; the agent's pick lands in an editable assets.json.
 * Every network call goes through an injectable `fetch`, so the tests never touch the network.
 */
export interface Asset {
  provider: "pixabay" | "freesound";
  kind: "video" | "sound";
  id: string;
  title: string;
  creator: string;
  pageUrl: string;
  licence: string;
  attribution?: string;
  duration?: number;
  width?: number;
  height?: number;
  downloadUrl: string;
  /** Free text from the agent: where the medium is used. */
  note?: string;
  /** Local file once downloaded. */
  file?: string;
}

export interface SearchOptions {
  key: string | undefined;
  fetch?: typeof fetch;
  cacheDir?: string;
  perPage?: number;
}

const DAY = 24 * 3600 * 1000;
const PIXABAY_LICENCE = "Pixabay Content License";
export const defaultCacheDir = () => process.env.STUDIO_MEDIA_CACHE ?? join(homedir(), ".cache", "studio", "media");

/** Freesound: CC0 and BY only (NC closes commercial use, SA forces share-alike, sampling+ is legacy). Pixabay has one licence. */
export function licenceAllowed(provider: Asset["provider"], licenceUrl: string | undefined): boolean {
  if (provider === "pixabay") return true;
  if (!licenceUrl) return false;
  return /\/publicdomain\/zero\/|\/licenses\/by\/\d/.test(licenceUrl);
}

interface PixabayRendition { url: string; width: number; height: number; size: number }

/** 1080p when it exists (the cut is 1080 wide): small, then medium, large, tiny. */
export function fromPixabayVideo(hit: any): Asset {
  const v: Record<string, PixabayRendition> = hit.videos ?? {};
  const pick = ["small", "medium", "large", "tiny"].map((k) => v[k]).find((r) => r?.url);
  if (!pick) throw new Error(`pixabay ${hit.id}: aucune version téléchargeable`);
  return {
    provider: "pixabay", kind: "video", id: String(hit.id), title: String(hit.tags ?? hit.id), creator: String(hit.user ?? ""),
    pageUrl: hit.pageURL, licence: PIXABAY_LICENCE, duration: hit.duration, width: pick.width, height: pick.height,
    downloadUrl: pick.url, attribution: `Vidéo de ${hit.user} sur Pixabay (${hit.pageURL})`,
  };
}

export function fromFreesound(r: any): Asset | null {
  if (!licenceAllowed("freesound", r.license)) return null;
  const url = r.previews?.["preview-hq-mp3"];
  if (!url) return null;
  return {
    provider: "freesound", kind: "sound", id: String(r.id), title: r.name, creator: r.username, pageUrl: r.url,
    licence: r.license, duration: r.duration, downloadUrl: url,
    attribution: `« ${r.name} » par ${r.username}, ${r.url} (${r.license})`,
  };
}

/** A GET cached for 24 h (Pixabay requires it), keyed without the API key so the key never reaches the disk. */
async function cachedJson(url: string, secret: string, opts: SearchOptions, init?: RequestInit): Promise<any> {
  const dir = opts.cacheDir ?? defaultCacheDir();
  mkdirSync(dir, { recursive: true });
  const file = join(dir, createHash("sha1").update(url.split(secret).join("")).digest("hex") + ".json");
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < DAY) return readJson(file);
  const res = await (opts.fetch ?? fetch)(url, init);
  if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status}`);
  const body = await res.json();
  writeJson(file, body);
  return body;
}

export async function searchPixabayVideos(query: string, opts: SearchOptions): Promise<Asset[]> {
  if (!opts.key) throw new Error("PIXABAY_KEY absente de l'environnement (clé gratuite sur pixabay.com/api/docs)");
  const url = `https://pixabay.com/api/videos/?key=${encodeURIComponent(opts.key)}&q=${encodeURIComponent(query)}` +
    `&per_page=${opts.perPage ?? 10}&safesearch=true`;
  const body = await cachedJson(url, encodeURIComponent(opts.key), opts);
  return (body.hits ?? []).flatMap((h: any) => {
    try {
      return [fromPixabayVideo(h)];
    } catch {
      return [];
    }
  });
}

export async function searchFreesound(query: string, opts: SearchOptions): Promise<Asset[]> {
  if (!opts.key) throw new Error("FREESOUND_KEY absente de l'environnement (clé gratuite sur freesound.org/apiv2/apply)");
  const fields = "id,name,username,url,license,duration,previews";
  const url = `https://freesound.org/apiv2/search/text/?query=${encodeURIComponent(query)}&fields=${fields}` +
    `&page_size=${opts.perPage ?? 15}&token=${encodeURIComponent(opts.key)}`;
  const body = await cachedJson(url, encodeURIComponent(opts.key), opts);
  return (body.results ?? []).map(fromFreesound).filter((a: Asset | null): a is Asset => !!a);
}

/** assets.json: one entry per medium, kept in the project for the agent to read and edit (decision 2). */
export function addAsset(file: string, asset: Asset): void {
  const saved: { assets: Asset[] } = existsSync(file) ? readJson(file) : { assets: [] };
  const i = saved.assets.findIndex((a) => a.provider === asset.provider && a.id === asset.id);
  if (i >= 0) saved.assets[i] = { ...saved.assets[i], ...asset };
  else saved.assets.push(asset);
  writeJson(file, saved);
}

/** Downloads a medium once into `dir`; a second call returns the same file. */
export async function downloadAsset(asset: Asset, dir: string, fetchFn: typeof fetch = fetch): Promise<string> {
  mkdirSync(dir, { recursive: true });
  const ext = extname(new URL(asset.downloadUrl).pathname) || (asset.kind === "video" ? ".mp4" : ".mp3");
  const file = join(dir, `${asset.provider}-${asset.id}${ext}`);
  if (existsSync(file)) return file;
  const res = await fetchFn(asset.downloadUrl);
  if (!res.ok) throw new Error(`${new URL(asset.downloadUrl).host}: HTTP ${res.status}`);
  writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}
