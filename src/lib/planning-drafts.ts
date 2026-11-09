import type { MondayItem } from "@/lib/supabase";

export type PlanningTime = { start: string; end: string };
export type DraftAssignment = {
  monday_item_id: number;
  inspector_id: string;
  start_time: string | null;
  end_time: string | null;
};

export function hasPlanningTime(time: PlanningTime | undefined): boolean {
  return !!time?.start?.trim() && !!time?.end?.trim();
}

export function serializePlanningDrafts(
  assignments: Map<string, MondayItem[]>,
  times: Map<number, PlanningTime>,
): DraftAssignment[] {
  return Array.from(assignments).flatMap(([inspector_id, items]) =>
    items.map((item) => ({
      monday_item_id: item.id,
      inspector_id,
      start_time: times.get(item.id)?.start?.slice(0, 5) || null,
      end_time: times.get(item.id)?.end?.slice(0, 5) || null,
    })),
  ).sort((a, b) => a.monday_item_id - b.monday_item_id);
}

export function applyAutomaticPlanningTimes(
  current: Map<number, PlanningTime>,
  incoming: Map<number, PlanningTime>,
  manualIds: Set<number>,
  forceIds: number[] = [],
): Map<number, PlanningTime> {
  const next = new Map(current);
  incoming.forEach((time, id) => {
    if (forceIds.includes(id) || !manualIds.has(id)) next.set(id, time);
  });
  return next;
}

export function successfulDraftIds(results: unknown): number[] {
  if (!Array.isArray(results)) return [];
  return results.flatMap((result) =>
    result && (result.status === "success" || result.status === "skipped") &&
    typeof result.monday_item_id === "number" ? [result.monday_item_id] : [],
  );
}
/**
 * Orders stop ids for display: manual drag order wins; otherwise items with a
 * start time come first ascending, then untimed items by optimizer sequence.
 */
export function orderPlanningItems(
  ids: number[],
  times: Map<number, PlanningTime>,
  sequence: (id: number) => number,
  manualOrder?: number[] | null,
): number[] {
  if (manualOrder) {
    const idx = (id: number) => { const i = manualOrder.indexOf(id); return i === -1 ? 999 : i; };
    return [...ids].sort((a, b) => idx(a) - idx(b));
  }
  const start = (id: number) => times.get(id)?.start?.trim().slice(0, 5) || "";
  return [...ids].sort((a, b) => {
    const sa = start(a), sb = start(b);
    if (sa && sb && sa !== sb) return sa < sb ? -1 : 1;
    if (sa && !sb) return -1;
    if (!sa && sb) return 1;
    return sequence(a) - sequence(b);
  });
}
