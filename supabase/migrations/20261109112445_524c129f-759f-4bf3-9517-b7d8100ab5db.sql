CREATE TABLE public.planning_drafts (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 monday_item_id bigint NOT NULL UNIQUE REFERENCES public.monday_items_selected(id) ON DELETE CASCADE,
 inspector_id uuid NOT NULL REFERENCES public.inspectors(id),
 date date NOT NULL,
 start_time time,
 end_time time,
 created_by uuid NOT NULL DEFAULT auth.uid(),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.planning_drafts TO authenticated;
GRANT ALL ON public.planning_drafts TO service_role;
ALTER TABLE public.planning_drafts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff manage shared planning drafts" ON public.planning_drafts FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid())) WITH CHECK (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid()));
CREATE INDEX planning_drafts_date_idx ON public.planning_drafts(date);
CREATE TRIGGER planning_drafts_updated_at BEFORE UPDATE ON public.planning_drafts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE FUNCTION public.save_planning_drafts(p_date date, p_assignments jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
BEGIN
 IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid()) THEN
  RAISE EXCEPTION 'Kun indloggede medarbejdere kan gemme planer' USING ERRCODE = '42501';
 END IF;
 IF p_date IS NULL OR jsonb_typeof(p_assignments) IS DISTINCT FROM 'array' THEN
  RAISE EXCEPTION 'Dato og tildelinger skal angives';
 END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('planning_drafts:' || p_date::text, 0));
 DELETE FROM public.planning_drafts WHERE date = p_date AND monday_item_id NOT IN (SELECT (entry->>'monday_item_id')::bigint FROM jsonb_array_elements(p_assignments) entry);
 INSERT INTO public.planning_drafts(monday_item_id, inspector_id, date, start_time, end_time, created_by)
 SELECT (entry->>'monday_item_id')::bigint, (entry->>'inspector_id')::uuid, p_date, nullif(entry->>'start_time','')::time, nullif(entry->>'end_time','')::time, auth.uid()
 FROM jsonb_array_elements(p_assignments) entry
 ON CONFLICT (monday_item_id) DO UPDATE SET inspector_id = EXCLUDED.inspector_id, date = EXCLUDED.date, start_time = EXCLUDED.start_time, end_time = EXCLUDED.end_time;
END;
$$;
REVOKE ALL ON FUNCTION public.save_planning_drafts(date,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_planning_drafts(date,jsonb) TO authenticated;