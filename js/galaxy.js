// Career Galaxy: every career becomes a feature vector, PCA squashes it onto a 2-D map,
// and k-means groups careers into families. Similar careers end up close together.
import { CAREERS, STEPS, RIASEC, RIASEC_NAMES } from "./data.js";
import { bestPath } from "./graph.js";
import { tfidf, zscore, pca, kmeans, silhouette } from "./ml.js";

export const FEATURE_WEIGHTS = { interests: 1.6, text: 1.0, numbers: 0.35 };

export function careerFeatures(graph, careers = CAREERS) {
  const allStreams = ["PCM", "PCB", "PCMB", "COM", "ARTS"];
  const docs = careers.map((c) => [c.name, c.day, ...c.routes.flat().map((s) => STEPS[s].name)].join(" "));
  const text = tfidf(docs);
  const paths = careers.map((c) => bestPath(graph, allStreams, c.id, "cost"));
  const numeric = [
    zscore(paths.map((p) => Math.log1p(p.years))),
    zscore(paths.map((p) => Math.log1p((p.cost[0] + p.cost[1]) / 2))),
    zscore(careers.map((c) => Math.log((c.start[0] + c.start[1]) / 2))),
    zscore(careers.map((c) => c.competition)),
    zscore(careers.map((c) => (c.govt === true ? 1 : c.govt === "mixed" ? 0.5 : 0))),
  ];
  const rows = careers.map((c, i) => [
    ...c.riasec.map((x) => x * FEATURE_WEIGHTS.interests),
    ...text.vectors[i].map((x) => x * FEATURE_WEIGHTS.text),
    ...numeric.map((col) => col[i] * FEATURE_WEIGHTS.numbers),
  ]);
  return { rows, vocabSize: text.vocab.length };
}

let cache = null;
export function buildGalaxy(graph, { kRange = [5, 6, 7, 8, 9] } = {}) {
  if (cache) return cache;
  const { rows, vocabSize } = careerFeatures(graph);
  const map = pca(rows, 2);
  const points = rows.map((r) => map.project(r));

  // Pick the number of families with the best silhouette score.
  let best = null;
  for (const k of kRange) {
    const km = kmeans(rows, k, { seed: 11 });
    const s = silhouette(rows, km.labels);
    if (!best || s > best.silhouette) best = { k, silhouette: s, ...km };
  }

  const clusters = Array.from({ length: best.k }, (_, c) => {
    const members = CAREERS.filter((_, i) => best.labels[i] === c);
    const r = RIASEC.map((_, j) => members.reduce((s, m) => s + m.riasec[j], 0) / members.length);
    const top = RIASEC.map((t, j) => [t, r[j]]).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([t]) => RIASEC_NAMES[t]);
    const xy = [0, 1].map((d) => members.reduce((s, m) => s + points[CAREERS.indexOf(m)][d], 0) / members.length);
    return { id: c, name: top.join(" & "), members: members.map((m) => m.id), xy };
  });
  // Two families can share the same top interests; make the names unique.
  const seen = {};
  clusters.forEach((c) => { seen[c.name] = (seen[c.name] || 0) + 1; if (seen[c.name] > 1) c.name += ` ${["", "", "II", "III", "IV"][seen[c.name]]}`; });

  cache = {
    points: CAREERS.map((c, i) => ({ id: c.id, x: points[i][0], y: points[i][1], cluster: best.labels[i] })),
    clusters,
    k: best.k,
    silhouette: best.silhouette,
    explained: map.explained,
    dims: rows[0].length,
    vocabSize,
    // Place a student on the map from their interest vector (text and numbers left at the average).
    projectStudent: (vec) => {
      const row = map.mean.map((m, j) => (j < RIASEC.length ? vec[j] * FEATURE_WEIGHTS.interests : m));
      return map.project(row);
    },
  };
  return cache;
}
