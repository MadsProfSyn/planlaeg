import { describe, it } from "node:test";
import { strictEqual, deepStrictEqual } from "node:assert";
import { applyAutomaticPlanningTimes, hasPlanningTime, serializePlanningDrafts, successfulDraftIds } from "./planning-drafts";
import type { MondayItem } from "./supabase";

const item = { id: 42 } as MondayItem;
describe("Planlægningskladder", () => {
  it("afviser afsendelse når start eller sluttid mangler", () => {
    strictEqual(hasPlanningTime(undefined), false);
    strictEqual(hasPlanningTime({ start: "10:00", end: "" }), false);
    strictEqual(hasPlanningTime({ start: "", end: "11:00" }), false);
    strictEqual(hasPlanningTime({ start: "10:00", end: "11:00" }), true);
  });
  it("gemmer syn, konsulent og tider uden eksterne statusfelter", () => {
    deepStrictEqual(serializePlanningDrafts(new Map([["konsulent", [item]]]), new Map([[42, { start: "10:00:00", end: "11:00:00" }]])),
      [{ monday_item_id: 42, inspector_id: "konsulent", start_time: "10:00", end_time: "11:00" }]);
  });
  it("kan gemme en tildeling uden tidspunkt", () => {
    strictEqual(serializePlanningDrafts(new Map([["konsulent", [item]]]), new Map())[0].start_time, null);
  });
  it("udelader fjernede tildelinger ved næste gem", () => {
    deepStrictEqual(serializePlanningDrafts(new Map([["konsulent", []]]), new Map([[42, { start: "10:00", end: "11:00" }]])), []);
  });
  it("beskytter indlæste manuelle tider mod automatisk optimering", () => {
    const saved = new Map([[42, { start: "10:00", end: "11:00" }]]);
    const automatic = new Map([[42, { start: "08:00", end: "09:00" }], [43, { start: "12:00", end: "13:00" }]]);
    const next = applyAutomaticPlanningTimes(saved, automatic, new Set([42]));
    deepStrictEqual(next.get(42), { start: "10:00", end: "11:00" });
    strictEqual(next.get(43)?.start, "12:00");
  });
  it("fjerner kun succesfulde eller allerede sendte syns kladder", () => {
    deepStrictEqual(successfulDraftIds([{ monday_item_id: 42, status: "success" }, { monday_item_id: 43, status: "failed" }, { monday_item_id: 44, status: "skipped" }]), [42, 44]);
  });
});
import { orderPlanningItems } from "./planning-drafts";
describe("orderPlanningItems", () => {
  const times = new Map([[1, { start: "13:00", end: "14:00" }], [2, { start: "09:00", end: "10:00" }]]);
  const seq = (id: number) => ({ 1: 1, 2: 2, 3: 4, 4: 3 } as Record<number, number>)[id];
  it("sorts timed items by start time, untimed last by sequence", () => {
    expect(orderPlanningItems([1, 2, 3, 4], times, seq)).toEqual([2, 1, 4, 3]);
  });
  it("manual drag order takes precedence", () => {
    expect(orderPlanningItems([1, 2, 3], times, seq, [3, 1, 2])).toEqual([3, 1, 2]);
  });
});
