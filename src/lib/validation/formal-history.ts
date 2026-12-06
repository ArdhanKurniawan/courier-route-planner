import { z } from "zod";
import { formalAttemptLimit, formalLabel } from "./formal-benchmark-plan";

export const formalHistoryListLimit = 25;

const count = z.number().int().min(0).max(formalAttemptLimit);
const timestamp = z.iso.datetime({ precision: 3 });
const historyHeader = z.strictObject({
  identity: z.strictObject({
    batchId: formalLabel,
    environmentRef: z.uuidv4().refine((value) => value === value.toLowerCase()),
  }),
  status: z.enum(["complete", "partial", "interrupted"]),
  evidence: z.literal("preliminary"),
  counts: z.strictObject({
    planned: count.min(1),
    actual: count,
    succeeded: count,
    failed: count,
    incomplete: count,
  }),
  startedAt: timestamp,
  completedAt: timestamp.nullable(),
});

export type FormalHistoryHeader = z.infer<typeof historyHeader>;
export const formalHistoryListResponse = z.strictObject({
  data: z.array(historyHeader).max(formalHistoryListLimit),
}).refine(({ data }) =>
  new Set(data.map(({ identity }) => `${identity.batchId}:${identity.environmentRef}`)).size === data.length,
  "Duplicate formal execution identity.",
);
