import { useQuery } from "@tanstack/react-query";
import { Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingState } from "@/components/shared/StateViews";
import { SalaryAdvanceStatusBadge } from "./SalaryAdvanceShared";
import { formatSalaryAmount, type SalaryAdvance } from "@/lib/salaryAdvances";
import { format } from "date-fns";

export function EmployeeSalaryAdvanceHistory({ employeeId }: { employeeId: string }) {
  const { data: advances = [], isLoading } = useQuery({
    queryKey: ["employee-salary-advances", employeeId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("salary_advances")
        .select("*")
        .eq("employee_id", employeeId)
        .order("requested_at", { ascending: false });
      if (error) throw error;
      return (data || []) as SalaryAdvance[];
    },
  });

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Wallet className="h-4 w-4 text-primary" /> Adiantamentos
          <Badge variant="secondary" className="ml-auto text-xs">{advances.length} total</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <LoadingState className="py-6" /> : advances.length === 0 ? (
          <p className="text-sm text-muted-foreground">Sem adiantamentos registados.</p>
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {advances.map((advance) => (
              <div key={advance.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">{formatSalaryAmount(advance.amount)}</p>
                    <p className="text-xs text-muted-foreground">
                      Pedido em {format(new Date(advance.requested_at), "dd/MM/yyyy")} · Data pretendida {format(new Date(`${advance.requested_date}T12:00:00`), "dd/MM/yyyy")}
                    </p>
                  </div>
                  <SalaryAdvanceStatusBadge status={advance.status} />
                </div>
                {advance.reason && <p className="mt-2 text-xs text-muted-foreground">Motivo: {advance.reason}</p>}
                {advance.decision_note && <p className="mt-1 text-xs text-muted-foreground">Nota: {advance.decision_note}</p>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
