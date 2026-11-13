DROP POLICY IF EXISTS "Authenticated can view schedules" ON public.employee_schedules;
CREATE POLICY "Scoped view schedules" ON public.employee_schedules FOR SELECT TO authenticated
USING (public.can_access_employee(auth.uid(), employee_id));

DROP POLICY IF EXISTS "Authenticated can view vehicle_documents" ON public.vehicle_documents;
CREATE POLICY "Managers view vehicle_documents" ON public.vehicle_documents FOR SELECT TO authenticated
USING (public.is_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated can view vehicle_maintenances" ON public.vehicle_maintenances;
CREATE POLICY "Managers view vehicle_maintenances" ON public.vehicle_maintenances FOR SELECT TO authenticated
USING (public.is_manager_or_admin(auth.uid()));

DROP POLICY IF EXISTS "Authenticated can view vehicles" ON public.vehicles;
CREATE POLICY "Scoped view vehicles" ON public.vehicles FOR SELECT TO authenticated
USING (public.is_manager_or_admin(auth.uid())
  OR assigned_employee_id = public.get_employee_id_for_user(auth.uid()));

DROP POLICY IF EXISTS "Authenticated can view template days" ON public.schedule_template_days;
CREATE POLICY "Staff view template days" ON public.schedule_template_days FOR SELECT TO authenticated
USING (public.is_manager_or_admin(auth.uid())
  OR public.get_employee_id_for_user(auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Authenticated can view alarms" ON public.time_clock_alarms;
CREATE POLICY "Staff view alarms" ON public.time_clock_alarms FOR SELECT TO authenticated
USING (public.is_manager_or_admin(auth.uid())
  OR public.get_employee_id_for_user(auth.uid()) IS NOT NULL);