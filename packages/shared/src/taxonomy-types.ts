import { z } from "zod";

export const SeedTaxonomyNode = z.object({
  id: z.string(),
  parentId: z.string().nullable(),
  name: z.string(),
  description: z.string(),
  level: z.enum(["track", "topic", "subtopic"]),
  midExpectation: z.string().nullable(),
  seniorExpectation: z.string().nullable(),
  productionModality: z
    .enum(["system_design", "behavioral", "code_review"])
    .nullable(),
});
export type SeedTaxonomyNode = z.infer<typeof SeedTaxonomyNode>;

export const SeedTaxonomy = z.array(SeedTaxonomyNode);
