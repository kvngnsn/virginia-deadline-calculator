import { z } from "zod";

/**
 * Boolean predicates over a case context, used to refine applicability
 * beyond the coarse jurisdiction/document/phase filter.
 *
 * Recursive — `compound_*` kinds wrap children. Zod requires lazy
 * recursion via z.lazy() because the type references itself.
 */
export type RuleCondition =
  | { kind: "fact_present"; factPath: string }
  | {
      kind: "fact_value_match";
      factPath: string;
      expectedValue: string | number | boolean;
      operator: "eq" | "neq" | "gt" | "gte" | "lt" | "lte" | "includes";
    }
  | { kind: "phase"; phase: string }
  | { kind: "compound_and"; children: RuleCondition[] }
  | { kind: "compound_or"; children: RuleCondition[] }
  | { kind: "compound_not"; child: RuleCondition };

export const RuleCondition: z.ZodType<RuleCondition> = z.lazy(() =>
  z.discriminatedUnion("kind", [
    z.object({
      kind: z.literal("fact_present"),
      factPath: z.string().min(1),
    }),
    z.object({
      kind: z.literal("fact_value_match"),
      factPath: z.string().min(1),
      expectedValue: z.union([z.string(), z.number(), z.boolean()]),
      operator: z.enum(["eq", "neq", "gt", "gte", "lt", "lte", "includes"]),
    }),
    z.object({
      kind: z.literal("phase"),
      phase: z.string().min(1),
    }),
    z.object({
      kind: z.literal("compound_and"),
      children: z.array(RuleCondition).min(1),
    }),
    z.object({
      kind: z.literal("compound_or"),
      children: z.array(RuleCondition).min(1),
    }),
    z.object({
      kind: z.literal("compound_not"),
      child: RuleCondition,
    }),
  ]),
);
