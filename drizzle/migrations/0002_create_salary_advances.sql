CREATE TABLE public.salary_advances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.employees(id) ON DELETE CASCADE,
  amount numeric(10,2) NOT NULL CHECK (amount > 0),
  reason text NULL,
  requested_date date NOT NULL DEFAULT current_date,
  requested_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  decided_by uuid NULL,
  decided_at timestamptz NULL,
  decision_note text NULL,
  payroll_month date NOT NULL DEFAULT date_trunc('month', current_date)::date,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.salary_advances TO authenticated;
GRANT ALL ON public.salary_advances TO service_role;

ALTER TABLE public.salary_advances ENABLE ROW LEVEL SECURITY;

CREATE INDEX salary_advances_employee_payroll_month_idx
  ON public.salary_advances (employee_id, payroll_month);

CREATE INDEX salary_advances_status_requested_at_idx
  ON public.salary_advances (status, requested_at DESC);

CREATE POLICY "Admins can manage salary advances"
ON public.salary_advances
FOR ALL
TO authenticated
USING (public.is_admin((SELECT auth.uid())))
WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE POLICY "Employees can view own salary advances"
ON public.salary_advances
FOR SELECT
TO authenticated
USING (employee_id = public.get_employee_id_for_user((SELECT auth.uid())));

CREATE POLICY "Employees can create own pending salary advances"
ON public.salary_advances
FOR INSERT
TO authenticated
WITH CHECK (
  employee_id = public.get_employee_id_for_user((SELECT auth.uid()))
  AND status = 'pending'
  AND decided_by IS NULL
  AND decided_at IS NULL
);

CREATE TRIGGER trg_salary_advances_updated_at
BEFORE UPDATE ON public.salary_advances
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.notify_salary_advance_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  employee_name text;
  formatted_amount text;
  notification_message text;
BEGIN
  SELECT first_name || ' ' || last_name
  INTO employee_name
  FROM public.employees
  WHERE id = NEW.employee_id;

  formatted_amount := replace(to_char(NEW.amount, 'FM99999990D00'), '.', ',');
  notification_message := employee_name || ' pediu um adiantamento de ' || formatted_amount || ' € para ' || to_char(NEW.requested_date, 'DD/MM/YYYY');

  IF NULLIF(btrim(NEW.reason), '') IS NOT NULL THEN
    notification_message := notification_message || '. Motivo: ' || btrim(NEW.reason);
  END IF;

  INSERT INTO public.admin_notifications (type, reference_id, title, message)
  VALUES ('salary_advance_request', NEW.id, 'Novo pedido de adiantamento', notification_message);

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_salary_advance_request() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.notify_salary_advance_request() TO service_role;

CREATE TRIGGER trg_notify_salary_advance
AFTER INSERT ON public.salary_advances
FOR EACH ROW
EXECUTE FUNCTION public.notify_salary_advance_request();