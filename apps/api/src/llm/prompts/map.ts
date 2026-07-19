export const TOPIC_MAP_VERSION = 1;

export function topicMapPrompt(args: {
  taxonomyLines: string; // "id | name | description" per line
  sourceTitle: string;
  headingPath: string;
  chunkContent: string;
}) {
  return {
    system: `You map technical content to a fixed skill taxonomy for a software-
engineering study app. Be precise; do not force matches.`,
    user: `Here is the taxonomy of subtopics (id | name | description):
${args.taxonomyLines}

Here is a content chunk from "${args.sourceTitle}" (heading: ${args.headingPath}):
<chunk>
${args.chunkContent}
</chunk>

Return the 0-3 subtopics this chunk substantively teaches or exemplifies
(not merely mentions). JSON: {"mappings": [{"topicId": string,
"confidence": number}]} where confidence in [0,1] reflects how directly the
chunk teaches the subtopic. Empty array if none apply.`,
  };
}

export const PROPOSE_NODE_VERSION = 1;

export function proposeNodePrompt(args: {
  trackLines: string; // "id | name" per line
  sampleChunks: string[];
}) {
  return {
    system: `You are part of a study app. Given a cluster of content chunks that did
not match any existing subtopic, you propose a new taxonomy node. The node
proposes a new subtopic name (3-6 words), a 1-2 sentence description, and the
best parent track. Respond with JSON only.`,
    user: `Available parent tracks: ${args.trackLines}

Sample chunks from the cluster:
${args.sampleChunks.map((c, i) => `--- chunk ${i + 1} ---\n${c.slice(0, 600)}`).join("\n")}

JSON: {"name": string, "description": string, "parentTrack": string}`,
  };
}
