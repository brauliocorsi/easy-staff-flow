\set ON_ERROR_STOP on
BEGIN;

SELECT 'Testes de adiantamentos: fixtures isoladas em transação revertida' AS teste;

DO $$
DECLARE
  policy_count integer;
BEGIN
  SELECT count(*) INTO policy_count
  FROM pg_policies
  WHERE schemaname = 'public' AND tablename = 'salary_advances';
  IF policy_count <> 3 THEN
    RAISE EXCEPTION 'São esperadas 3 políticas RLS; encontradas %', policy_count;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'salary_advances'
      AND policyname = 'Admins can manage salary advances'
      AND cmd = 'ALL'
      AND qual LIKE '%is_admin%'
      AND with_check LIKE '%is_admin%'
  ) THEN
    RAISE EXCEPTION 'A política de administração está incorreta';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'salary_advances'
      AND policyname = 'Employees can view own salary advances'
      AND cmd = 'SELECT'
      AND qual LIKE '%get_employee_id_for_user%'
  ) THEN
    RAISE EXCEPTION 'A política de leitura do próprio colaborador está incorreta';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'salary_advances'
      AND policyname = 'Employees can create own pending salary advances'
      AND cmd = 'INSERT'
      AND with_check LIKE '%get_employee_id_for_user%'
      AND with_check LIKE '%pending%'
      AND with_check LIKE '%decided_by IS NULL%'
      AND with_check LIKE '%decided_at IS NULL%'
  ) THEN
    RAISE EXCEPTION 'A política de criação pendente está incorreta';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'salary_advances'
      AND cmd = 'UPDATE' AND policyname <> 'Admins can manage salary advances'
  ) THEN
    RAISE EXCEPTION 'Existe uma política UPDATE indevida para não administradores';
  END IF;
END $$;

INSERT INTO public.employees (id, first_name, last_name, email)
VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 'Teste', 'Adiantamento', 'salary-employee@test.invalid');

INSERT INTO public.salary_advances (
  id, employee_id, amount, reason, requested_date, status,
  decided_by, decided_at, decision_note, payroll_month
) VALUES (
  'dddddddd-dddd-4ddd-8ddd-ddddddddddd1',
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2',
  125.50,
  'Teste',
  '2026-12-15',
  'approved',
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1',
  now(),
  'Aprovado no teste',
  '2026-12-01'
);

DO $$
BEGIN
  BEGIN
    INSERT INTO public.salary_advances (employee_id, amount, requested_date)
    VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 0, '2026-12-15');
    RAISE EXCEPTION 'FALHOU: valor zero foi aceite';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  BEGIN
    INSERT INTO public.salary_advances (employee_id, amount, requested_date, status)
    VALUES ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', 10, '2026-12-15', 'invalid');
    RAISE EXCEPTION 'FALHOU: estado inválido foi aceite';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END $$;

DO $$
DECLARE
  advance_record public.salary_advances%ROWTYPE;
  notification_record public.admin_notifications%ROWTYPE;
BEGIN
  SELECT * INTO advance_record FROM public.salary_advances WHERE id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
  IF advance_record.status <> 'approved'
    OR advance_record.decided_by <> 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
    OR advance_record.decided_at IS NULL
    OR advance_record.payroll_month <> '2026-12-01' THEN
    RAISE EXCEPTION 'A decisão administrativa não foi gravada corretamente';
  END IF;
  IF advance_record.updated_at < advance_record.requested_at THEN
    RAISE EXCEPTION 'As datas de auditoria estão incorretas';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgrelid = 'public.salary_advances'::regclass
      AND tgname = 'trg_salary_advances_updated_at'
      AND NOT tgisinternal
  ) THEN
    RAISE EXCEPTION 'O trigger de updated_at não existe';
  END IF;

  SELECT * INTO notification_record
  FROM public.admin_notifications
  WHERE type = 'salary_advance_request'
    AND reference_id = 'dddddddd-dddd-4ddd-8ddd-ddddddddddd1';
  IF notification_record.title <> 'Novo pedido de adiantamento'
    OR notification_record.message <> 'Teste Adiantamento pediu um adiantamento de 125,50 € para 15/12/2026. Motivo: Teste' THEN
    RAISE EXCEPTION 'O aviso administrativo tem conteúdo incorreto: %', notification_record.message;
  END IF;
END $$;

SELECT 'Todos os testes SQL de adiantamentos passaram' AS resultado;
ROLLBACK;
