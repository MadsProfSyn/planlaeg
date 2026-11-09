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