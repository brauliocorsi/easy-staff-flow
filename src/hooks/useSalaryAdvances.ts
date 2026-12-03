import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { SalaryAdvance } from "@/lib/salaryAdvances";

export function useApprovedSalaryAdvances(
  payrollMonth: string,
  employeeId?: string,
  enabled = true,
) {
  return useQuery({
    queryKey: ["approved-salary-advances", payrollMonth, employeeId || "all"],
    enabled: enabled && /^\d{4}-\d{2}-01$/.test(payrollMonth),
    queryFn: async (): Promise<SalaryAdvance[]> => {
      let query = supabase
        .from("salary_advances")
        .select("*")
        .eq("status", "approved")
        .eq("payroll_month", payrollMonth)
        .order("requested_date", { ascending: true });
      if (employeeId) query = query.eq("employee_id", employeeId);
      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as SalaryAdvance[];
    },
  });
}
