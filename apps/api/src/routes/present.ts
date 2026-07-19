import type { Modality, PresentableItem } from "@shipshape/shared";
import { items, topics } from "../db/schema.js";

/** §6.4: strip grader-only fields before sending an item to the client. */
export function presentItem(
  item: typeof items.$inferSelect,
  topicName: string,
): PresentableItem {
  const payload = item.payload as Record<string, unknown>;
  const modality = item.modality as Modality;
  let stripped: Record<string, unknown>;
  switch (modality) {
    case "mcq":
    case "code_reading_mcq":
      stripped = {
        stem: payload.stem,
        options: (payload.options as { id: string; text: string }[]).map((o) => ({
          id: o.id,
          text: o.text,
        })),
      };
      break;
    case "recall":
    case "code_reading_recall":
      stripped = { stem: payload.stem };
      break;
    case "system_design":
      stripped = { scenario: payload.scenario };
      break;
    case "behavioral":
      stripped = { question: payload.question };
      break;
    case "code_review":
      stripped = { code: payload.code, language: payload.language };
      break;
  }
  return {
    id: item.id,
    topicId: item.topicId,
    topicName,
    modality,
    tier: item.tier,
    difficulty: item.difficulty,
    payload: stripped,
  };
}
