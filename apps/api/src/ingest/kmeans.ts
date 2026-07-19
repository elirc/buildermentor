// Minimal k-means for embedding clustering (§4.1 step 6).

export function kmeans(vectors: number[][], k: number, iterations = 20): number[] {
  const n = vectors.length;
  if (n === 0) return [];
  k = Math.max(1, Math.min(k, n));
  const dim = vectors[0]!.length;

  // deterministic init: evenly spaced points
  const centroids: number[][] = [];
  for (let c = 0; c < k; c++) {
    centroids.push([...vectors[Math.floor((c * n) / k)]!]);
  }

  const assign = new Array<number>(n).fill(0);
  for (let iter = 0; iter < iterations; iter++) {
    let changed = false;
    for (let i = 0; i < n; i++) {
      let best = 0;
      let bestDist = Infinity;
      for (let c = 0; c < k; c++) {
        let d = 0;
        for (let j = 0; j < dim; j++) {
          const diff = vectors[i]![j]! - centroids[c]![j]!;
          d += diff * diff;
        }
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
      if (assign[i] !== best) {
        assign[i] = best;
        changed = true;
      }
    }
    if (!changed) break;
    for (let c = 0; c < k; c++) {
      const members = vectors.filter((_, i) => assign[i] === c);
      if (members.length === 0) continue;
      for (let j = 0; j < dim; j++) {
        centroids[c]![j] = members.reduce((s, v) => s + v[j]!, 0) / members.length;
      }
    }
  }
  return assign;
}
