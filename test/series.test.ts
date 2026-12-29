import assert from "node:assert/strict";
import { test } from "node:test";
import type { Word } from "../src/lib/words.js";
import { chartForm, findSeries, seriesEnd } from "../src/steps/series.js";

/** One word every 0.4 s, as the transcriber cuts them (on spaces). */
const W = (text: string): Word[] =>
  text.split(" ").map((t, i) => ({ id: `w${i}`, text: t, start: i * 0.4, end: i * 0.4 + 0.35 }));
const read = (text: string) =>
  findSeries(W(text)).map((s) => `${s.form} ${s.unit || "-"} ${s.points.map((p) => `${p.label}=${p.value}`).join(" ")}`);

test("months in order make a line, each point on its spoken number", () => {
  const words = W("en janvier 200, en février 350, en mars 500");
  const [s, ...rest] = findSeries(words);
  assert.equal(rest.length, 0);
  assert.equal(s.form, "line");
  assert.deepEqual(s.points.map((p) => [p.label, p.value, p.wordId]), [["janvier", 200, "w2"], ["février", 350, "w5"], ["mars", 500, "w8"]]);
  for (const p of s.points) assert.equal(p.at, words.find((w) => w.id === p.wordId)!.start);
});

test("the same series, however the speaker or the transcriber punctuates it", () => {
  const want = ["line - janvier=200 février=350 mars=500"];
  assert.deepEqual(read("En janvier, 200. En février, 350. En mars, 500."), want);
  assert.deepEqual(read("en janvier 200 en février 350 et en mars 500"), want);
  assert.deepEqual(read("On a fait 200 en janvier, 350 en février et 500 en mars."), want);
  assert.deepEqual(read("En janvier on a fait 200 ventes, en février 350 et en mars 500."), ["line ventes janvier=200 février=350 mars=500"]);
});

test("years and days are labels, not values", () => {
  assert.deepEqual(read("en 2021 200 clients, en 2022 350 clients, en 2023 500 clients"), ["line clients 2021=200 2022=350 2023=500"]);
  assert.deepEqual(read("lundi 20 euros, mardi 35 euros, mercredi 50 euros"), ["line € lundi=20 mardi=35 mercredi=50"]);
});

test("two points, uneven steps or a disordered calendar are bars: a line would draw a slope nobody spoke", () => {
  assert.deepEqual(read("en janvier 200, en février 350"), ["bar - janvier=200 février=350"]);
  assert.deepEqual(read("en 2019 200 clients, en 2021 350 clients, en 2024 500 clients"), ["bar clients 2019=200 2021=350 2024=500"]);
  assert.deepEqual(read("en mars 500, en janvier 200, en février 350"), ["bar - mars=500 janvier=200 février=350"]);
  assert.deepEqual(read("en novembre 200, en décembre 350, en janvier 500"), ["line - novembre=200 décembre=350 janvier=500"]);
});

test("categories make bars", () => {
  assert.deepEqual(read("Le loyer coûte 800 euros, la nourriture 300 euros et le transport 90 euros."), ["bar € loyer=800 nourriture=300 transport=90"]);
  assert.deepEqual(read("YouTube 300 vues, TikTok 900 vues"), ["bar vues YouTube=300 TikTok=900"]);
  assert.deepEqual(read("Netflix c'est 13 euros, Spotify coûte 11 euros"), ["bar € Netflix=13 Spotify=11"]);
  assert.deepEqual(read("on a 300 clients à Dakar, 120 clients à Thiès"), ["bar clients Dakar=300 Thiès=120"]);
});

test("percentages that total 100 are shares; the rest is never computed", () => {
  assert.deepEqual(read("Paris 40 %, Lyon 35 %, Marseille 25 %."), ["share % Paris=40 Lyon=35 Marseille=25"]);
  assert.deepEqual(read("Paris 40%, Lyon 35%."), ["bar % Paris=40 Lyon=35"]);
  assert.deepEqual(read("en janvier 40 %, en février 60 %"), ["bar % janvier=40 février=60"]);
});

test("grouped thousands and multipliers are one value", () => {
  assert.deepEqual(read("en janvier 1 200 euros, en février 2 500 euros"), ["bar € janvier=1200 février=2500"]);
  assert.deepEqual(read("la France 2 millions, la Belgique 1,5 million"), ["bar - France=2000000 Belgique=1500000"]);
});

test("in doubt, nothing", () => {
  for (const text of [
    "on a fait 200 ventes", // a lone number
    "la marge passe de 10 % à 25 %", // no label
    "Paris 40 %, Lyon 200 euros", // mixed units
    "Paris 40 %, Lyon 35 %, Marseille 200 euros", // one odd unit spoils the series
    "en janvier 200, 350, en mars 500", // a label is missing
    "en janvier 200, en février 350, 500", // idem, at the end
    "en janvier on n'a pas fait 200 ventes, en février 350", // negation
    "on y va le 12 janvier et le 15 février", // dates
    "le 12 mars 2024 et le 15 avril 2025",
    "appelle le 06 12 34 56 78", // a phone number
    "Paris 2 ou 3 clients, Lyon 4 ou 5 clients", // a hesitation
    "entre 10 et 20 euros", // a range
    "à Paris à 8 heures, à Lyon à 20 heures", // times of day
    "j'ai dépensé 200 euros, puis j'ai gagné 500 euros", // clauses, not labels
    "Paris 40 %, Paris 60 %", // the same label twice
    "React 18, Node 22", // versions
    "le chapitre 3, la page 12", // references
    "tu paies 13 euros, Spotify 11 euros, Disney 9 euros", // the first figure would be missing from the chart
    "il faut 3 jours pour apprendre et 10 jours pour maîtriser", // verbs, not categories
    "il a 30 ans, elle a 25 ans", // pronouns name nothing
    "en janvier 200, Paris 350", // a month and a place
    "en janvier deux cents, en février 350", // a number word the transcriber left in letters
  ]) assert.deepEqual(read(text), [], text);
});

test("a series too long to read is left out", () => {
  const months = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre"];
  assert.deepEqual(read(months.slice(0, 8).map((m, i) => `en ${m} ${100 + i}`).join(", ")).length, 1);
  assert.deepEqual(read(months.map((m, i) => `en ${m} ${100 + i}`).join(", ")), []);
});

test("points spoken far apart are not one series", () => {
  const words = W("en janvier 200, en février 350");
  assert.deepEqual(findSeries(words.map((w, i) => (i < 3 ? w : { ...w, start: w.start + 9, end: w.end + 9 }))), []);
});

test("two separate series are both found", () => {
  assert.equal(findSeries(W("en janvier 200, en février 350. Ensuite on regarde les villes : Paris 40 %, Lyon 60 %.")).length, 2);
});

test("chartForm and seriesEnd", () => {
  assert.equal(chartForm(["a", "b"], [50, 50], "%"), "share");
  assert.equal(chartForm(["a", "b"], [50, 40], "%"), "bar");
  const [s] = findSeries(W("en janvier 200, en février 350"));
  assert.ok(seriesEnd(s) >= s.points[1].at + 2.4);
});
