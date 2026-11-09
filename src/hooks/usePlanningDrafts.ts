import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { DraftAssignment } from "@/lib/planning-drafts";

export function usePlanningDrafts(date: string | undefined, userId: string | undefined) {
  const query = useQuery({
    queryKey: ["planning-drafts", date, userId],
    enabled: !!date && !!userId,
    queryFn: async () => {
      if (!date) return [];
      const fetchPage = (from: number) => supabase.from("planning_drafts")
        .select("*, monday_items_selected(*), inspectors(*)")
        .eq("date", date).order("monday_item_id").range(from, from + 999);
      const first = await fetchPage(0);
      if (first.error) throw first.error;
      const rows = [...(first.data || [])];
      let page = first.data || [];
      while (page.length === 1000) {
        const next = await fetchPage(rows.length);
        if (next.error) throw next.error;
        page = next.data || [];
        rows.push(...page);
      }
      return rows;
    },
  });

  async function save(dateToSave: string, assignments: DraftAssignment[]) {
    const { error } = await supabase.rpc("save_planning_drafts", {
      p_date: dateToSave,
      p_assignments: assignments,
    });
    if (error) throw error;
  }

  async function removeSent(dateSent: string, ids: number[]) {
    for (let offset = 0; offset < ids.length; offset += 200) {
      const { error } = await supabase.from("planning_drafts").delete()
        .eq("date", dateSent).in("monday_item_id", ids.slice(offset, offset + 200));
      if (error) throw error;
    }
  }

  return { ...query, save, removeSent };
}