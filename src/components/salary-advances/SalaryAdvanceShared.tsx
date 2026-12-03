import { useState } from "react";
import { format } from "date-fns";
import { ChevronDown, Wallet } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useApprovedSalaryAdvances } from "@/hooks/useSalaryAdvances";
import {
  formatSalaryAmount,
  salaryAdvanceStatus,
  sumApprovedAdvances,
  type SalaryAdvance,
} from "@/lib/salaryAdvances";

export function SalaryAdvanceStatusBadge({ status }: { status: SalaryAdvance["status"] }) {
  const config = salaryAdvanceStatus[status] || salaryAdvanceStatus.pending;
  return <StatusBadge tone={config.tone}>{config.label}</StatusBadge>;
}

export function SalaryAdvanceDetails({ advances, showReason = true }: {
  advances: SalaryAdvance[];
  showReason?: boolean;
}) {
  return (
    <div className="space-y-2">
      {advances.map((advance) => (
        <div key={advance.id} className="rounded-md border p-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{format(new Date(`${advance.requested_date}T12:00:00`), "dd/MM/yyyy")}</span>
            <span className="font-semibold">{formatSalaryAmount(advance.amount)}</span>
          </div>
          {showReason && advance.reason && <p className="mt-1 text-xs text-muted-foreground">Motivo: {advance.reason}</p>}
          {advance.decision_note && <p className="mt-1 text-xs text-muted-foreground">Nota: {advance.decision_note}</p>}
        </div>
      ))}
    </div>
  );
}

export function ApprovedAdvancesCard({ employeeId, payrollMonth }: {
  employeeId: string;
  payrollMonth: string;
}) {
  const [open, setOpen] = useState(false);
  const { data: advances = [], isLoading } = useApprovedSalaryAdvances(payrollMonth, employeeId);
  const total = sumApprovedAdvances(advances);

  return (
    <Card>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Wallet className="h-4 w-4" /> Adiantamentos aprovados (mês)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between gap-2">
            <p className="text-2xl font-bold">{isLoading ? "—" : formatSalaryAmount(total)}</p>
            {advances.length > 0 && (
              <CollapsibleTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 gap-1 text-xs" aria-expanded={open}>
                  Detalhes <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
                </Button>
              </CollapsibleTrigger>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {advances.length === 0 ? "Sem adiantamentos aprovados neste mês" : `${advances.length} adiantamento${advances.length === 1 ? "" : "s"}`}
          </p>
          <CollapsibleContent className="mt-3">
            <SalaryAdvanceDetails advances={advances} />
          </CollapsibleContent>
        </CardContent>
      </Collapsible>
    </Card>
  );
}

export function ApprovedAdvancesInline({ advances }: { advances: SalaryAdvance[] }) {
  const total = sumApprovedAdvances(advances);
  if (advances.length === 0) return <span className="text-xs text-muted-foreground">—</span>;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 px-2 font-semibold tabular-nums">
          {formatSalaryAmount(total)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80">
        <p className="mb-3 text-sm font-medium">Adiantamentos aprovados</p>
        <SalaryAdvanceDetails advances={advances} />
      </PopoverContent>
    </Popover>
  );
}
