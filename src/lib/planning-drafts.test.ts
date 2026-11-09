import { describe, it, expect } from "bun:test";
import { applyAutomaticPlanningTimes, hasPlanningTime, serializePlanningDrafts, successfulDraftIds } from "./planning-drafts";
import type { MondayItem } from "./supabase";

const item = { id: 42 } as MondayItem;
describe("Planlægningskladder", () => {
  it("afviser afsendelse når start eller sluttid mangler", () => {
    expect(hasPlanningTime(undefined)).toBe(false);
    expect(hasPlanningTime({ start: "10:00", end: "" })).toBe(false);
    expect(hasPlanningTime({ start: "", end: "11:00" })).toBe(false);
    expect(hasPlanningTime({ start: "10:00", end: "11:00" })).toBe(true);
  });
  it("gemmer syn, konsulent og tider uden eksterne statusfelter", () => {
    expect(serializePlanningDrafts(new Map([["konsulent", [item]]]), new Map([[42, { start: "10:00:00", end: "11:00:00" }]])))
      .toEqual([{ monday_item_id: 42, inspector_id: "konsulent", start_time: "10:00", end_time: "11:00" }]);
  });
  it("kan gemme en tildeling uden tidspunkt", () => {
    expect(serializePlanningDrafts(new Map([["konsulent", [item]]]), new Map())[0].start_time).toBeNull();
  });
  it("udelader fjernede tildelinger ved næste gem", () => {
    expect(serializePlanningDrafts(new Map([["konsulent", []]]), new Map([[42, { start: "10:00", end: "11:00" }]]))).toEqual([]);
  });
  it("beskytter indlæste manuelle tider mod automatisk optimering", () => {
    const saved = new Map([[42, { start: "10:00", end: "11:00" }]]);
    const automatic = new Map([[42, { start: "08:00", end: "09:00" }], [43, { start: "12:00", end: "13:00" }]]);
    const next = applyAutomaticPlanningTimes(saved, automatic, new Set([42]));
    expect(next.get(42)).toEqual({ start: "10:00", end: "11:00" });
    expect(next.get(43)?.start).toBe("12:00");
  });
  it("fjerner kun succesfulde eller allerede sendte syns kladder", () => {
    expect(successfulDraftIds([{ monday_item_id: 42, status: "success" }, { monday_item_id: 43, status: "failed" }, { monday_item_id: 44, status: "skipped" }])).toEqual([42, 44]);
  });
});