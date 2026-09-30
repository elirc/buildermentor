// Educational model only: no application imports, database, network, or writes.
import assert from 'node:assert/strict';

export function rankCandidates(rows, { topicId, minSim = 0.55, limit = 6 }) {
  return rows.map(row => ({ ...row, adjusted: row.raw + (topicId && row.topicHit ? 0.05 : 0) }))
    .filter(row => row.adjusted >= minSim)
    .sort((a, b) => b.adjusted - a.adjusted || a.id.localeCompare(b.id))
    .slice(0, limit);
}

export function citationMembership(ids, allowed) {
  const valid = new Set(allowed);
  return ids.filter(id => valid.has(id));
}

export function acceptSerial(candidates, initial, similarity, threshold = 0.92) {
  const accepted = [];
  const vectors = [...initial];
  for (const candidate of candidates) {
    if (!candidate.stem) continue;
    if (candidate.vector && vectors.some(old => similarity(old, candidate.vector) >= threshold)) continue;
    if (candidate.vector) vectors.push(candidate.vector);
    accepted.push(candidate.id);
  }
  return { accepted, vectors };
}

export async function retrievalStages(embed, modelName, query) {
  try {
    const [vector] = await embed();
    if (!Array.isArray(vector) || !vector.length || vector.some(n => !Number.isFinite(n))) throw Error('invalid');
    return { kind: 'success', rows: await query(`[${vector.join(',')}]`, modelName()) };
  } catch {
    return { kind: 'unavailable' };
  }
}

const cases = [];
const check = (name, run) => cases.push({ name, run });
check('boost precedes floor and final limit', () => {
  const rows = [
    { id: 'maple', raw: 0.53, topicHit: true },
    { id: 'alder', raw: 0.57, topicHit: false },
    { id: 'birch', raw: 0.57, topicHit: false },
    { id: 'moss', raw: 0.48, topicHit: true },
  ];
  assert.deepEqual(rankCandidates(rows, { topicId: 'trees', limit: 2 }).map(r => r.id), ['maple', 'alder']);
});
check('missing topic does not boost', () => {
  assert.deepEqual(rankCandidates([{ id: 'maple', raw: 0.53, topicHit: true }], {}).map(r => r.id), []);
});
check('zero floor remains zero', () => {
  assert.equal(rankCandidates([{ id: 'low', raw: 0.1, topicHit: false }], { minSim: 0 }).length, 1);
});
check('candidate cutoff can exclude global adjusted winner', () => {
  const first = Array.from({ length: 12 }, (_, i) => ({ id: `plain-${i}`, raw: 0.720 - i * 0.001, topicHit: false }));
  const all = [...first, { id: 'topic', raw: 0.708, topicHit: true }];
  assert.equal(rankCandidates(all.slice(0, 12), { topicId: 'x', limit: 1 })[0].id, 'plain-0');
  assert.equal(rankCandidates(all, { topicId: 'x', limit: 1 })[0].id, 'topic');
});
check('membership preserves valid duplicates', () => {
  assert.deepEqual(citationMembership(['blue', 'green', 'blue', 'red'], ['red', 'blue']), ['blue', 'blue', 'red']);
});
check('serial dedup includes earlier accepted candidates', () => {
  const candidates = ['A', 'B', 'C'].map(id => ({ id, stem: id, vector: id }));
  const similarity = (a, b) => [a, b].sort().join('') === 'AB' ? 0.93 : 0.5;
  assert.deepEqual(acceptSerial(candidates, ['E'], similarity).accepted, ['A', 'C']);
});
check('missing vector is accepted by model of local branch', () => {
  assert.deepEqual(acceptSerial([{ id: 'A', stem: 'A', vector: null }], ['E'], () => 1).accepted, ['A']);
});
check('empty rows are a successful retrieval', async () => {
  assert.deepEqual(await retrievalStages(async () => [[0.1]], () => 'model', async () => []), { kind: 'success', rows: [] });
});
check('invalid vector prevents query', async () => {
  let calls = 0;
  assert.deepEqual(await retrievalStages(async () => [[NaN]], () => 'model', async () => { calls++; return []; }), { kind: 'unavailable' });
  assert.equal(calls, 0);
});
check('model failure prevents query invocation', async () => {
  let calls = 0;
  assert.deepEqual(await retrievalStages(async () => [[0.1]], () => { throw Error('model'); }, async () => { calls++; return []; }), { kind: 'unavailable' });
  assert.equal(calls, 0);
});
check('query failure is unavailable', async () => {
  assert.deepEqual(await retrievalStages(async () => [[0.1]], () => 'model', async () => { throw Error('query'); }), { kind: 'unavailable' });
});

for (const { name, run } of cases) {
  await run();
  process.stdout.write(`PASS ${name}\n`);
}
process.stdout.write(`${cases.length} educational model cases passed; no application integrations exercised.\n`);
