import { endsSentence, NEGATIONS, norm, numericValue, STOPWORDS, type Word } from "../lib/words.js";

/**
 * Spoken series: several figures of the same unit, each with its own label ("en janvier 200, en février 350"). They
 * become one chart instead of a row of counters. The rule throughout: a chart states facts, so a doubt gives nothing
 * (the counters stay), and no value is ever computed that was not spoken.
 */
export interface SeriesPoint {
  label: string;
  value: number;
  /** When the number is spoken: the point appears then. */
  at: number;
  wordId: string;
}
export type ChartForm = "line" | "bar" | "share";
export interface Series {
  form: ChartForm;
  /** "%", "€", "$", a noun ("clients"), or "" when none was spoken. */
  unit: string;
  points: SeriesPoint[];
  /** Every number word it covers: none of them raises a counter. */
  wordIds: string[];
}

export const MAX_POINTS = 8;
/** Beyond this, two figures are two remarks, not one enumeration. */
const MAX_GAP_WORDS = 8, MAX_GAP_SECONDS = 6;
/** After the last figure: the time to compare it with the others. */
const READING = 2.6;

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const JOINERS = new Set(["et", "puis", "ensuite", "enfin", "contre", "mais"]);
// Compared unnormalized: `norm` turns the preposition "à" into the verb "a".
const PREPOSITIONS = new Set(["à", "au", "aux", "chez", "sur", "en", "dans"]);
/** Between a name and its figure these only say "equals": "Netflix c'est 13 euros". Normalized. */
const COPULAS = new Set(["c'est", "est", "coute", "coutent", "fait", "font", "vaut", "valent", "represente", "representent", "pese", "pesent"]);
const ARTICLES = new Set(["le", "la", "les", "un", "une"]);
const NUMBER_WORDS = new Set(["cent", "cents", "mille", "million", "millions", "milliard", "milliards"]);

type Kind = "month" | "day" | "year" | "category";
interface Label { text: string; kind: Kind; order: number; dated: boolean }
/** A number and the words that belong to it: `from`..`to` in the transcript (grouped digits, multiplier, unit). */
interface Figure { from: number; to: number; value: number; unit: string; valid: boolean }

const bare = (w: Word) => w.text.toLowerCase().replace(/^["«“(]+|["»”).,;:!?…]+$/g, "");
const shown = (text: string) => text.replace(/^["«“(]+|["»”).,;:!?…]+$/g, "").replace(/^[lLdD]['’]/, "");
const pauses = (w: Word) => /[.,;:!?…]["»”]?$/.test(w.text);
const isYear = (w: Word | undefined) => !!w && /^(19|20)\d\d[.,;:]?$/.test(w.text);
const isDigits = (w: Word | undefined) => !!w && /^\d/.test(w.text);

/** Every number of the transcript that is a value (years after "en" and dates are labels, not values). */
function figures(words: Word[]): Figure[] {
  const out: Figure[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const digits = isDigits(w);
    if (!digits && !NUMBER_WORDS.has(norm(w.text))) continue;
    if (isYear(w) && i > 0) {
      const before = norm(words[i - 1].text);
      if (["en", "annee", "depuis"].includes(before) || MONTHS.includes(before) || isDigits(words[i + 1])) continue;
    }
    // A run of numbers with nothing between them is a phone number, a code or a score.
    let run = i;
    while (isDigits(words[run + 1]) && !pauses(words[run])) run++;
    const grouped = /^\d{1,3}$/.test(w.text) && words.slice(i + 1, run + 1).every((x) => /^\d{3}(?!\d)/.test(x.text));
    if (run > i && !grouped) {
      out.push({ from: i, to: run, value: NaN, unit: "", valid: false });
      i = run;
      continue;
    }
    let to = run;
    let value = numericValue(words.slice(i, run + 1).map((x) => x.text).join("").replace(/[;:…]$/, ""));
    // Letters ("deux cents") lose their multiplicand in `numericValue`: such a number is not trusted.
    let valid = digits && value !== null && !/^0\d/.test(w.text);
    const glyph = /[%€$]/.exec(words[to].text)?.[0];
    let unit = glyph ?? "";
    const next = () => (pauses(words[to]) ? undefined : words[to + 1]);
    const scale = next() && { mille: 1e3, million: 1e6, millions: 1e6, milliard: 1e9, milliards: 1e9 }[norm(next()!.text)];
    if (scale && value !== null) {
      value = Math.round(value * scale);
      to++;
    }
    const n = next();
    if (n && !unit) {
      const noun = norm(n.text);
      if (/^%/.test(n.text) || noun.startsWith("pourcent")) (unit = "%"), to++;
      else if (/^€/.test(n.text) || noun === "euros" || noun === "euro") (unit = "€"), to++;
      else if (/^\$/.test(n.text) || noun === "dollars") (unit = "$"), to++;
      else if (noun === "pour" && norm(words[to + 2]?.text ?? "") === "cent") (unit = "%"), (to += 2);
      else if (MONTHS.includes(noun)) valid &&= (value ?? 0) > 31; // "12 janvier" is a date
      // An hour is a moment, not a quantity to compare.
      else if (["heure", "heures", "h"].includes(noun)) (valid = false), to++;
      else if (noun && !STOPWORDS.has(noun) && !DAYS.includes(noun) && !isDigits(n)) (unit = shown(n.text)), to++;
    }
    out.push({ from: i, to, value: value ?? NaN, unit, valid });
    i = to;
  }
  // "2 ou 3", "10 à 20": one hesitation or one range, not two points.
  for (let k = 1; k < out.length; k++) {
    const mid = words.slice(out[k - 1].to + 1, out[k].from);
    if (mid.length === 1 && ["ou", "à", "a"].includes(bare(mid[0]))) out[k - 1].valid = out[k].valid = false;
  }
  for (const f of out) if (f.from > 0 && norm(words[f.from - 1].text) === "entre") f.valid = false;
  return out;
}

/** The one month, day or year named in these words (null: none, or several). */
function timeLabel(words: Word[]): Label | null {
  const found: Label[] = [];
  words.forEach((w, i) => {
    const n = norm(w.text);
    const month = MONTHS.indexOf(n), day = DAYS.indexOf(n);
    if (month >= 0) {
      const year = isYear(words[i + 1]) ? shown(words[i + 1].text) : "";
      found.push({ text: `${shown(w.text)}${year && ` ${year}`}`, kind: "month", order: month + 12 * Number(year || 0), dated: !!year });
    } else if (day >= 0) found.push({ text: shown(w.text), kind: "day", order: day, dated: false });
    else if (isYear(w) && MONTHS.indexOf(norm(words[i - 1]?.text ?? "")) < 0) {
      found.push({ text: shown(w.text), kind: "year", order: Number(shown(w.text)), dated: true });
    }
  });
  return found.length === 1 ? found[0] : null;
}

/** "le loyer coûte" → loyer, "à Dakar" → Dakar, "YouTube" → YouTube; a clause ("j'ai dépensé") names nothing. */
function categoryLabel(words: Word[], after: boolean): Label | null {
  const chunk = words.filter((w) => bare(w));
  while (chunk.length && JOINERS.has(norm(chunk[0].text))) chunk.shift();
  while (!after && chunk.length > 1 && COPULAS.has(norm(chunk[chunk.length - 1].text))) chunk.pop();
  if (!chunk.length) return null;
  const content = (w: Word) => !STOPWORDS.has(norm(w.text)) && !norm(w.text).includes("'") && !isDigits(w);
  const label = (ws: Word[]): Label | null =>
    ws.length > 0 && ws.length <= 3 && ws.every(content)
      ? { text: ws.map((w) => shown(w.text)).join(" "), kind: "category", order: 0, dated: false }
      : null;
  const elided = /^[lL]['’](.+)/.exec(chunk[0].text);
  if (elided) return { text: shown(chunk[0].text), kind: "category", order: 0, dated: false };
  if (PREPOSITIONS.has(bare(chunk[0]))) {
    const rest = chunk.slice(1);
    if (rest.length > 1 && ARTICLES.has(bare(rest[0]))) rest.shift();
    return label(rest);
  }
  // The noun right after the article; what follows it is the verb ("coûte", "c'est").
  if (ARTICLES.has(bare(chunk[0]))) return label(after ? chunk.slice(1) : chunk.slice(1, 2));
  return after ? null : label(chunk);
}

/** Labels said before their number ("en janvier 200"), or after it ("200 en janvier"). */
function labelsOf(words: Word[], figs: Figure[], side: "before" | "after"): (Label | null)[] {
  const breaks = (w: Word) => pauses(w) || JOINERS.has(norm(w.text));
  return figs.map((f, k) => {
    if (side === "after") {
      if (pauses(words[f.to])) return null;
      const limit = figs[k + 1]?.from ?? words.length;
      const region: Word[] = [];
      for (let i = f.to + 1; i < limit && region.length < MAX_GAP_WORDS; i++) {
        if (JOINERS.has(norm(words[i].text))) break;
        region.push(words[i]);
        if (pauses(words[i])) break;
      }
      return timeLabel(region) ?? categoryLabel(region, true);
    }
    const prev = figs[k - 1];
    let from = prev ? prev.to + 1 : 0;
    // The first label is in its number's sentence, or alone in the one before ("En janvier. 200.").
    if (!prev) for (let i = f.from - 2; i >= 0; i--) if (endsSentence(words[i].text)) { from = i + 1; break; }
    let region = words.slice(Math.max(from, f.from - MAX_GAP_WORDS), f.from);
    // "200 en janvier, 350": what follows a number up to the next pause belongs to that number.
    if (prev && !pauses(words[prev.to])) {
      const cut = region.findIndex(breaks);
      if (cut >= 0) region = region.slice(cut + 1);
    }
    const time = timeLabel(region);
    if (time) return time;
    // The last group of words before the number: "les villes : Paris 40" is about Paris.
    let start = region.length - 1;
    while (start > 0 && !pauses(region[start - 1])) start--;
    return region.length ? categoryLabel(region.slice(start), false) : null;
  });
}

/** One step between neighbours, all the same: only then is a line's slope true. */
function regular(labels: Label[]): boolean {
  const kind = labels[0].kind;
  if (kind === "category") return false;
  const wrap = kind === "day" ? 7 : kind === "month" && !labels.every((l) => l.dated) ? 12 : 0;
  const steps = labels.slice(1).map((l, i) => {
    const d = l.order - labels[i].order;
    return wrap ? (d + wrap) % wrap : d;
  });
  return steps.every((s) => s === steps[0] && s > 0 && (kind === "year" || s <= 3));
}

/** Shares need categories that total 100 %; a "rest" nobody spoke is never added to get there. */
export function chartForm(labels: string[], values: number[], unit: string, ordered = false): ChartForm {
  if (ordered) return labels.length >= 3 ? "line" : "bar";
  return unit === "%" && Math.abs(values.reduce((a, v) => a + v, 0) - 100) < 0.5 ? "share" : "bar";
}

export function findSeries(words: Word[]): Series[] {
  const figs = figures(words);
  const best: { score: number; found: Series[] } = { score: 0, found: [] };
  for (const side of ["before", "after"] as const) {
    const labels = labelsOf(words, figs, side);
    const found = chains(words, figs, labels, side);
    const score = found.reduce((a, s) => a + s.points.length, 0);
    // Both readings equally good ("en janvier 200 en février 350 en mars"): nobody can tell whose label it is.
    if (score === best.score && score > 0) best.found = [];
    else if (score > best.score) Object.assign(best, { score, found });
  }
  return best.found;
}

function chains(words: Word[], figs: Figure[], labels: (Label | null)[], side: "before" | "after"): Series[] {
  const out: Series[] = [];
  const near = (a: number, b: number) => {
    const A = figs[a], B = figs[b];
    return B !== undefined && A !== undefined && B.from - A.to - 1 <= MAX_GAP_WORDS && words[B.from].start - words[A.to].end <= MAX_GAP_SECONDS;
  };
  const usable = (k: number) => figs[k]?.valid && labels[k] !== null;
  const sameUnit = (a: Figure, b: Figure) => a.unit !== "" && norm(a.unit) === norm(b.unit);
  for (let k = 0; k < figs.length; k++) {
    if (!usable(k)) continue;
    const from = k;
    while (near(k, k + 1) && usable(k + 1)) {
      const sentence = words.slice(figs[k].to, figs[k + 1].from).some((w) => endsSentence(w.text));
      const unitA = figs[k].unit, unitB = figs[k + 1].unit;
      if (sentence && (labels[k]!.kind !== labels[k + 1]!.kind || (unitA && unitB && unitA !== unitB))) break;
      k++;
    }
    const s = series(words, figs.slice(from, k + 1), labels.slice(from, k + 1) as Label[], side);
    // A number stuck to the series that could not be read as a point is a missing point: the chart would omit it.
    const orphan = (a: number, b: number, n: number) => near(a, b) && !usable(n) &&
      (labels[n] !== null || sameUnit(figs[a], figs[b]) || words.slice(figs[a].to + 1, figs[b].from).every((w) => !norm(w.text) || STOPWORDS.has(norm(w.text))));
    if (s && !orphan(from - 1, from, from - 1) && !orphan(k, k + 1, k + 1)) out.push(s);
  }
  return out;
}

function series(words: Word[], figs: Figure[], labels: Label[], side: "before" | "after"): Series | null {
  if (figs.length < 2 || figs.length > MAX_POINTS) return null;
  if (new Set(labels.map((l) => l.kind)).size > 1 || new Set(labels.map((l) => norm(l.text))).size < labels.length) return null;
  const units = new Map(figs.filter((f) => f.unit).map((f) => [norm(f.unit).replace(/s$/, "") || f.unit, f.unit]));
  if (units.size > 1) return null;
  // The clause of the first figure counts too: "on n'a pas fait 200 en janvier, 350 en février".
  let from = figs[0].from;
  while (from > 0 && !endsSentence(words[from - 1].text) && figs[0].from - from < MAX_GAP_WORDS) from--;
  const to = side === "after" ? figs[figs.length - 1].to + 3 : figs[figs.length - 1].to;
  if (words.slice(from, to + 1).some((w) => NEGATIONS.has(norm(w.text)))) return null;
  const unit = [...units.values()][0] ?? "";
  const values = figs.map((f) => f.value);
  // "React 18, Node 22", "le chapitre 3, la page 12": a name with a bare small number is a reference, not a quantity.
  if (labels[0].kind === "category" && !unit && values.some((v) => v < 1000)) return null;
  const ordered = labels[0].kind !== "category";
  return {
    form: ordered ? (regular(labels) ? chartForm(labels.map((l) => l.text), values, unit, true) : "bar") : chartForm(labels.map((l) => l.text), values, unit),
    unit,
    points: figs.map((f, i) => ({ label: labels[i].text, value: f.value, at: words[f.from].start, wordId: words[f.from].id })),
    wordIds: figs.flatMap((f) => words.slice(f.from, f.to + 1).map((w) => w.id)),
  };
}

/** The chart stays until its last figure has been compared with the others. */
export const seriesEnd = (s: Pick<Series, "points">): number => s.points[s.points.length - 1].at + READING;
