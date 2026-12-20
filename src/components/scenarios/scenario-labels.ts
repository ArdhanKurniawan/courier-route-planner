import type { ScenarioInput } from "@/lib/validation/scenario";

export const patternLabels: Record<
  ScenarioInput["distributionPattern"],
  string
> = {
  random: "Acak",
  clustered: "Berkelompok",
  circular: "Melingkar",
  directional: "Searah",
};
