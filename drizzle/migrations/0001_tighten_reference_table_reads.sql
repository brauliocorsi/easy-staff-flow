DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    ('departments','Everyone can view departments'),
    ('holidays','Everyone authenticated can view holidays'),
    ('machines','Authenticated can view machines'),
    ('meeting_types','Authenticated can view meeting types'),
    ('schedule_templates','Authenticated can view schedule templates'),
    ('vacation_settings','Authenticated can view vacation settings')) AS v(tbl,pol)
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t.pol, t.tbl);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((select public.is_manager_or_admin((select auth.uid()))) OR (select public.get_employee_id_for_user((select auth.uid()))) IS NOT NULL)', t.pol, t.tbl);
  END LOOP;
END $$;

DROP POLICY IF EXISTS "Authenticated users can upload documents" ON storage.objects;
CREATE POLICY "Authenticated users can upload documents" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'documents' AND (
  public.is_admin(auth.uid())
  OR public.can_access_employee(auth.uid(), ((storage.foldername(name))[1])::uuid)
));