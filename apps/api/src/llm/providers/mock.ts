import crypto from "node:crypto";
import { env } from "../../env.js";
import type { LlmCompleteRequest, LlmCompleteResult, LlmProvider } from "../types.js";

const STOP = new Set(
  "the a an and or of to in for with on at by is are was be as it this that from vs what which how why when".split(" "),
);

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s.-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}

function overlap(a: string, b: string): number {
  const wa = new Set(words(a));
  const wb = new Set(words(b));
  if (wa.size === 0 || wb.size === 0) return 0;
  let hit = 0;
  for (const w of wa) if (wb.has(w)) hit++;
  return hit / Math.min(wa.size, wb.size);
}

function grab(text: string, tag: string): string {
  const m = text.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  return m?.[1] ?? "";
}

/**
 * Deterministic, heuristic LLM stand-in. Pattern-matches the system prompt to
 * decide which purpose is being served and produces schema-valid JSON that
 * behaves sensibly (keyword-overlap mapping/grading) so the full app works
 * offline and in tests.
 */
export class MockProvider implements LlmProvider {
  async complete(req: LlmCompleteRequest): Promise<LlmCompleteResult> {
    const sys = req.system;
    const user = req.messages.map((m) => m.content).join("\n");
    let out: unknown;

    if (sys.includes("map technical content")) out = this.topicMap(user);
    // gen v2 carries the grounding chunks in the system prompt
    else if (sys.includes("multiple-choice questions")) out = this.genMcq(`${sys}\n${user}`);
    else if (sys.includes("free-recall prompts")) out = this.genRecall(`${sys}\n${user}`);
    else if (sys.includes("system-design exercise prompts")) out = this.genDesign(user);
    else if (sys.includes("behavioral-interview questions") || sys.includes("probe a specific signal"))
      out = this.genBehavioral(user);
    else if (sys.includes("realistic code-review snippet") || sys.includes("seeded issues"))
      out = this.genCodeReview(user);
    else if (sys.includes("check a learner's free-recall")) out = this.gradeRecall(user);
    else if (sys.includes("grade a system-design answer")) out = this.gradeDesign(user);
    else if (sys.includes("grade a behavioral-interview answer")) out = this.gradeBehavioral(user);
    else if (sys.includes("grade a code-review critique")) out = this.gradeCodeReview(user);
    else if (sys.includes("hiring-committee summarizer")) out = this.debrief(user);
    else if (sys.includes("proposes a new taxonomy node") || sys.includes("propose"))
      out = this.proposeNode(user);
    else out = { note: "mock: unrecognized purpose" };

    const text = JSON.stringify(out);
    return {
      text,
      usage: { in: Math.ceil((sys.length + user.length) / 4), out: Math.ceil(text.length / 4) },
      model: "mock",
    };
  }

  // Bag-of-words hashed embedding: similar texts get similar vectors.
  async embed(texts: string[]): Promise<number[][]> {
    const dim = env.EMBEDDING_DIM;
    return texts.map((t) => {
      const v = new Array<number>(dim).fill(0);
      for (const w of words(t)) {
        const h = crypto.createHash("md5").update(w).digest();
        for (let k = 0; k < 4; k++) {
          const idx = h.readUInt16LE(k * 2) % dim;
          const sign = h[8 + k]! % 2 === 0 ? 1 : -1;
          v[idx]! += sign;
        }
      }
      const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0)) || 1;
      return v.map((x) => x / norm);
    });
  }

  private topicMap(user: string) {
    const chunk = grab(user, "chunk");
    const lines = user
      .split("\n")
      .filter((l) => /^[a-z]+\.[a-z0-9-]+\.[a-z0-9-]+ \|/.test(l.trim()));
    const scored = lines
      .map((l) => {
        const [id, name, desc] = l.split("|").map((s) => s.trim());
        return { topicId: id ?? "", score: overlap(chunk, `${name} ${desc}`) };
      })
      .filter((s) => s.score > 0.12)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);
    return {
      mappings: scored.map((s) => ({ topicId: s.topicId, confidence: Math.min(0.95, 0.3 + s.score) })),
    };
  }

  private ctx(user: string) {
    const name = user.match(/Subtopic: (.+?) —/)?.[1] ?? user.match(/exercising: (.+?) —/)?.[1] ?? "the concept";
    const count = Number(user.match(/Write (\d+)/)?.[1] ?? 1);
    const chunkIds = [...user.matchAll(/<chunk id="([^"]+)">/g)].map((m) => m[1]!);
    const seq = Number(user.match(/seq=(\d+)/)?.[1] ?? Date.now() % 100000);
    return { name, count, chunkIds, seq };
  }

  private genMcq(user: string) {
    const { name, count, chunkIds, seq } = this.ctx(user);
    const isCode = user.includes("fenced") && user.includes("code block of 5-25 lines");
    const items = Array.from({ length: count }, (_, i) => {
      const n = seq + i;
      const correct = (["a", "b", "c", "d"] as const)[n % 4]!;
      const stem = isCode
        ? `What does this TypeScript print? (variant ${n})\n\n\`\`\`typescript\nconst xs = [1, 2, 3].map(x => x * ${(n % 5) + 2});\nconsole.log(xs.filter(x => x % 2 === 0).length);\n\`\`\``
        : `[mock ${n}] In the context of ${name}, which statement is most accurate?`;
      return {
        stem,
        options: (["a", "b", "c", "d"] as const).map((id) => ({
          id,
          text:
            id === correct
              ? `The correct principle of ${name} (variant ${n})`
              : `A plausible misconception about ${name} (${id}${n})`,
          rationale:
            id === correct
              ? `This is right: it reflects how ${name} actually behaves.`
              : `Tempting but wrong: engineers often assume this about ${name}.`,
        })),
        correctOption: correct,
        explanation: `Mock explanation for ${name}: the key idea is applying it correctly in practice.`,
        sourceChunkIds: chunkIds.slice(0, 2),
      };
    });
    return { items };
  }

  private genRecall(user: string) {
    const { name, count, chunkIds, seq } = this.ctx(user);
    const items = Array.from({ length: count }, (_, i) => ({
      stem: `[mock ${seq + i}] Explain ${name}: what it is, when to use it, and one failure mode.`,
      modelAnswer: `${name} is a core practical concept. A strong mid-level answer defines it precisely, gives a realistic usage scenario, and names a concrete failure mode with its mitigation.`,
      keyPoints: [
        `defines ${name} accurately`,
        `gives a realistic usage scenario`,
        `names a failure mode and mitigation`,
      ],
      explanation: `Mock explanation: connect the definition of ${name} to a concrete decision.`,
      sourceChunkIds: chunkIds.slice(0, 2),
    }));
    return { items };
  }

  private genDesign(user: string) {
    const { name, count, chunkIds, seq } = this.ctx(user);
    const items = Array.from({ length: count }, (_, i) => ({
      scenario: `[mock ${seq + i}] Design "AcmePulse", a service exercising ${name} at 50k QPS. Cover: requirements, data model, core design, ${name}-specific concerns, failure modes. 300-500 words, bullets fine.`,
      rubric: [
        { criterion: "Requirements clarity", description: "States functional and non-functional requirements with numbers.", maxPoints: 2 },
        { criterion: "Core design", description: "Coherent architecture with justified components.", maxPoints: 2 },
        { criterion: "Data model", description: "Concrete schema/storage choices.", maxPoints: 2 },
        { criterion: `${name} handling`, description: `Applies ${name} concretely to the scenario.`, maxPoints: 2 },
        { criterion: "Failure modes & trade-offs", description: "Names failures and quantified trade-offs.", maxPoints: 2 },
      ],
      referenceNotes: `A 2-point answer per criterion quantifies scale, justifies each component, and applies ${name} with explicit trade-offs.`,
      sourceChunkIds: chunkIds.slice(0, 2),
    }));
    return { items };
  }

  private genBehavioral(user: string) {
    const { name, count, seq } = this.ctx(user);
    const items = Array.from({ length: count }, (_, i) => ({
      question: `[mock ${seq + i}] Tell me about a time that exercised ${name}. What did you do, and what was the outcome?`,
      probesFor: `Evidence of ${name}: personal action, concrete outcome, level-appropriate scope.`,
      sourceChunkIds: [],
    }));
    return { items };
  }

  private genCodeReview(user: string) {
    const { name, count, seq } = this.ctx(user);
    const lang = user.match(/realistic (\w+) snippet/)?.[1]?.toLowerCase() ?? "typescript";
    const items = Array.from({ length: count }, (_, i) => ({
      code: `// order-total.${lang === "c#" ? "cs" : "ts"} (variant ${seq + i})\nfunction orderTotal(items: {price: number; qty: number}[], discountPct: number) {\n  let total = 0;\n  for (let i = 0; i <= items.length; i++) {\n    total += items[i].price * items[i].qty;\n  }\n  const discounted = total - total * discountPct;\n  // TODO: currency rounding\n  return discounted;\n}\n\nexport function formatTotal(t: number) {\n  return "$" + t;\n}`,
      language: lang,
      seededIssues: [
        { line: 4, category: "correctness", description: "Off-by-one: loop uses <= so items[items.length] is undefined and throws." },
        { line: 7, category: "correctness", description: "discountPct is applied as a fraction but callers pass percent (e.g. 10), giving 10x discount." },
        { line: 12, category: "maintainability", description: "formatTotal does no rounding/locale handling; floating-point totals leak to display." },
      ],
      cleanAspects: [
        "Using a plain for loop instead of reduce is a defensible style choice.",
        "Keeping formatTotal separate from orderTotal is good separation.",
      ],
      sourceChunkIds: [],
    }));
    return { items };
  }

  private gradeRecall(user: string) {
    const answer = grab(user, "answer");
    const kpMatch = user.match(/Key points: (\[[\s\S]*?\])\n/);
    let keyPoints: string[] = [];
    try {
      keyPoints = kpMatch ? (JSON.parse(kpMatch[1]!) as string[]) : [];
    } catch {
      keyPoints = [];
    }
    const covered: number[] = [];
    keyPoints.forEach((kp, i) => {
      if (overlap(answer, kp) >= 0.34) covered.push(i);
    });
    const frac = keyPoints.length ? covered.length / keyPoints.length : 0;
    const grade = frac >= 0.999 ? 1 : frac >= 0.5 ? 0.5 : 0;
    const missing = keyPoints.findIndex((_, i) => !covered.includes(i));
    return {
      grade,
      coveredKeyPoints: covered,
      note: missing >= 0 ? `You didn't mention: ${keyPoints[missing]}` : "",
    };
  }

  private gradeDesign(user: string) {
    const answer = grab(user, "answer");
    const rubricMatch = user.match(/Rubric: (\[[\s\S]*?\])\nReference/);
    let rubric: { criterion: string; description: string }[] = [];
    try {
      rubric = rubricMatch ? JSON.parse(rubricMatch[1]!) : [];
    } catch {
      rubric = [];
    }
    const perCriterion = rubric.map((r) => {
      const o = overlap(answer, `${r.criterion} ${r.description}`);
      const lengthOk = words(answer).length > 40;
      const points = o >= 0.3 && lengthOk ? 2 : o >= 0.15 ? 1 : 0;
      return {
        criterion: r.criterion,
        points,
        note:
          points === 2
            ? `Addressed substantively.`
            : points === 1
              ? `Touched on but thin — expand with specifics.`
              : `Not addressed in the answer.`,
      };
    });
    const best = [...perCriterion].sort((a, b) => b.points - a.points)[0];
    const worst = [...perCriterion].sort((a, b) => a.points - b.points)[0];
    return {
      perCriterion,
      strongest: best ? `Strongest: ${best.criterion}.` : "—",
      improvement: worst ? `Highest-leverage improvement: cover ${worst.criterion} concretely.` : "—",
    };
  }

  private gradeBehavioral(user: string) {
    const answer = grab(user, "answer");
    const wc = words(answer);
    const has = (kws: string[]) => kws.some((k) => answer.toLowerCase().includes(k));
    const criteria = [
      { criterion: "Situation", ok: has(["when", "while", "at ", "project", "team", "situation"]) },
      { criterion: "Task", ok: has(["needed", "goal", "responsible", "task", "asked"]) },
      { criterion: "Action", ok: /\bi\b/i.test(answer) && wc.length > 30 },
      { criterion: "Result", ok: has(["result", "outcome", "shipped", "reduced", "improved", "led to"]) },
      { criterion: "Impact-quantification", ok: /\d/.test(answer) },
    ];
    const perCriterion = criteria.map((c) => ({
      criterion: c.criterion,
      points: c.ok ? 2 : 0,
      note: c.ok ? "Present." : `Missing or vague: make the ${c.criterion} explicit.`,
    }));
    const redFlags: string[] = [];
    if (!/\bi\b/i.test(answer) && /\bwe\b/i.test(answer)) redFlags.push('Uses "we" with no personal "I" actions.');
    if (!criteria[3]!.ok) redFlags.push("No stated outcome.");
    const total = perCriterion.reduce((s, c) => s + c.points, 0);
    return {
      perCriterion,
      redFlags,
      scopeRead: total >= 8 ? "senior" : total >= 5 ? "mid" : "junior",
      strongest: "Clear personal narrative.",
      improvement: perCriterion.find((c) => c.points === 0)
        ? `Add a concrete ${perCriterion.find((c) => c.points === 0)!.criterion}.`
        : "Quantify the result even more precisely.",
    };
  }

  private gradeCodeReview(user: string) {
    const answer = grab(user, "answer");
    const issuesMatch = user.match(/Seeded issues: (\[[\s\S]*?\])\nClean/);
    let issues: { line: number; description: string }[] = [];
    try {
      issues = issuesMatch ? JSON.parse(issuesMatch[1]!) : [];
    } catch {
      issues = [];
    }
    const found: { line: number; description: string; quote: string }[] = [];
    const missed: { line: number; description: string }[] = [];
    for (const iss of issues) {
      if (overlap(answer, iss.description) >= 0.25) {
        found.push({ line: iss.line, description: iss.description, quote: answer.slice(0, 80) });
      } else {
        missed.push({ line: iss.line, description: iss.description });
      }
    }
    const tonePoints = /\bconsider\b|\bcould\b|\bsuggest\b|\?|\bnice\b|\bgood\b/i.test(answer) ? 2 : 1;
    const totalPoints = Math.max(0, found.length * 2 + tonePoints);
    return {
      found,
      missed,
      falsePositives: [],
      tonePoints,
      toneNote: tonePoints === 2 ? "Specific and kind." : "Direct; could suggest fixes more collaboratively.",
      totalPoints,
      maxPoints: issues.length * 2 + 2,
    };
  }

  private debrief(user: string) {
    let blocks: { modality: string; grades?: number[] }[] = [];
    const m = user.match(/Blocks: ([\s\S]*?)\n\nJSON:/) ?? user.match(/Blocks: ([\s\S]*)$/);
    try {
      blocks = m ? JSON.parse(m[1]!.trim()) : [];
    } catch {
      blocks = [];
    }
    const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
    const summaries = blocks.map((b) => {
      const a = avg(b.grades ?? []);
      return {
        modality: b.modality,
        summary:
          a >= 0.75
            ? `Solid ${b.modality} performance; an interviewer would flag consistency and depth as positives.`
            : a >= 0.4
              ? `Mixed ${b.modality} signal: some strong answers, but gaps an interviewer would probe further.`
              : `Weak ${b.modality} block: fundamentals gaps a real interviewer would flag as below the bar.`,
      };
    });
    const overallAvg = avg(blocks.flatMap((b) => b.grades ?? []));
    return {
      blocks: summaries,
      overall: {
        signal: overallAvg >= 0.75 ? "strong" : overallAvg >= 0.45 ? "mixed" : "not_yet",
        summary: `Overall hire signal derived from block averages (${overallAvg.toFixed(2)}).`,
        improvements: [
          "Deepen the weakest block identified above with targeted practice.",
          "Quantify results and trade-offs explicitly in open-ended answers.",
        ],
      },
    };
  }

  private proposeNode(user: string) {
    const freq = new Map<string, number>();
    for (const w of words(user)) freq.set(w, (freq.get(w) ?? 0) + 1);
    const top = [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w]) => w);
    const track = user.match(/tracks?: ([a-z]+)/)?.[1] ?? "sd";
    return {
      name: top.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ") || "New topic",
      description: `Content cluster about ${top.join(", ")}.`,
      parentTrack: track,
    };
  }
}
