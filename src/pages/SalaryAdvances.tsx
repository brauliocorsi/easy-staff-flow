import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Check, Clock, History, Loader2, Plus, ShieldAlert, Wallet, X } from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/layout/AppLayout";
import { PageHeader } from "@/components/shared/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/shared/StateViews";
import { SalaryAdvanceStatusBadge } from "@/components/salary-advances/SalaryAdvanceShared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { supabase } from "@/integrations/supabase/client";
import {
  formatSalaryAmount,
  parseSalaryAmount,
  payrollMonthForDate,
  sumApprovedAdvances,
  validateSalaryAdvance,
  type SalaryAdvance,
  type SalaryAdvanceStatus,
} from "@/lib/salaryAdvances";

type AdvanceWithEmployee = SalaryAdvance & {
  employees: {
    id: string;
    first_name: string;
    last_name: string;
    email: string;
    user_id: string | null;
  } | null;
};

type Decision = { advance: AdvanceWithEmployee; status: "approved" | "rejected" } | null;

const today = () => format(new Date(), "yyyy-MM-dd");
const currentMonth = () => format(new Date(), "yyyy-MM");

export default function SalaryAdvances() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { data: isAdmin, isLoading: checkingAdmin } = useIsAdmin();
  const [decision, setDecision] = useState<Decision>(null);
  const [decisionNote, setDecisionNote] = useState("");
  const [decisionMonth, setDecisionMonth] = useState(currentMonth());
  const [decisionSaving, setDecisionSaving] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualSaving, setManualSaving] = useState(false);
  const [historyMonth, setHistoryMonth] = useState(currentMonth());
  const [historyEmployee, setHistoryEmployee] = useState("all");
  const [historyStatus, setHistoryStatus] = useState("all");
  const [manualForm, setManualForm] = useState({
    employee_id: "",
    amount: "",
    requested_date: today(),
    payroll_month: currentMonth(),
    reason: "",
    decision_note: "",
  });

  const { data: advances = [], isLoading, error, refetch } = useQuery({
    queryKey: ["salary-advances", "admin"],
    enabled: isAdmin === true,
    queryFn: async (): Promise<AdvanceWithEmployee[]> => {
      const { data, error } = await supabase
        .from("salary_advances")
        .select("*, employees!inner(id, first_name, last_name, email, user_id)")
        .order("requested_at", { ascending: false });
      if (error) throw error;
      return (data || []) as unknown as AdvanceWithEmployee[];
    },
  });

  const { data: employees = [] } = useQuery({
    queryKey: ["salary-advance-employees"],
    enabled: isAdmin === true,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("id, first_name, last_name, email, user_id")
        .order("first_name");
      if (error) throw error;
      return data || [];
    },
  });

  const { data: profiles = [] } = useQuery({
    queryKey: ["salary-advance-profiles"],
    enabled: isAdmin === true,
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, display_name");
      if (error) throw error;
      return data || [];
    },
  });

  const pending = advances.filter((advance) => advance.status === "pending");
  const payrollMonth = `${historyMonth}-01`;
  const monthAdvances = advances.filter((advance) => advance.payroll_month === payrollMonth);
  const monthScopedAdvances = monthAdvances.filter((advance) => historyEmployee === "all" || advance.employee_id === historyEmployee);
  const historyAdvances = monthScopedAdvances.filter((advance) => historyStatus === "all" || advance.status === historyStatus);
  const approvedMonthTotal = sumApprovedAdvances(monthScopedAdvances);

  const totalsByEmployee = useMemo(() => {
    const totals = new Map<string, { name: string; total: number }>();
    monthAdvances.filter((advance) => advance.status === "approved").forEach((advance) => {
      const current = totals.get(advance.employee_id) || {
        name: advance.employees ? `${advance.employees.first_name} ${advance.employees.last_name}` : "Colaborador",
        total: 0,
      };
      current.total += Number(advance.amount);
      totals.set(advance.employee_id, current);
    });
    return Array.from(totals.values()).sort((a, b) => b.total - a.total);
  }, [monthAdvances]);

  const deciderNames = useMemo(() => {
    const names = new Map<string, string>();
    profiles.forEach((profile) => {
      if (profile.display_name) names.set(profile.id, profile.display_name);
    });
    employees.forEach((employee) => {
      if (employee.user_id && !names.has(employee.user_id)) names.set(employee.user_id, employee.email);
    });
    return names;
  }, [profiles, employees]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["salary-advances"] });
    queryClient.invalidateQueries({ queryKey: ["approved-salary-advances"] });
    queryClient.invalidateQueries({ queryKey: ["employee-salary-advances"] });
    queryClient.invalidateQueries({ queryKey: ["admin-notifications"] });
  };

  const openDecision = (advance: AdvanceWithEmployee, status: "approved" | "rejected") => {
    setDecision({ advance, status });
    setDecisionNote("");
    setDecisionMonth((payrollMonthForDate(advance.requested_date) || advance.payroll_month).slice(0, 7));
  };

  const handleDecision = async () => {
    if (!decision || !user) return;
    if (decision.status === "approved" && !/^\d{4}-\d{2}$/.test(decisionMonth)) {
      toast.error("Indique o mês de processamento.");
      return;
    }
    setDecisionSaving(true);
    try {
      const { data, error } = await supabase
        .from("salary_advances")
        .update({
          status: decision.status,
          decided_by: user.id,
          decided_at: new Date().toISOString(),
          decision_note: decisionNote.trim() || null,
          payroll_month: decision.status === "approved" ? `${decisionMonth}-01` : decision.advance.payroll_month,
        })
        .eq("id", decision.advance.id)
        .eq("status", "pending")
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Este pedido já foi decidido. Atualize a página.");

      const { error: notificationError } = await supabase
        .from("admin_notifications")
        .update({ read: true })
        .eq("type", "salary_advance_request")
        .eq("reference_id", decision.advance.id);
      if (notificationError) toast.warning("Pedido decidido, mas o aviso não foi marcado como lido.");

      toast.success(decision.status === "approved" ? "Adiantamento aprovado." : "Adiantamento recusado.");
      setDecision(null);
      invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível decidir o pedido.");
    } finally {
      setDecisionSaving(false);
    }
  };

  const openManual = () => {
    setManualForm({
      employee_id: "",
      amount: "",
      requested_date: today(),
      payroll_month: currentMonth(),
      reason: "",
      decision_note: "",
    });
    setManualOpen(true);
  };

  const handleManual = async () => {
    if (!user) return;
    const amount = parseSalaryAmount(manualForm.amount);
    const validation = validateSalaryAdvance(amount, manualForm.requested_date, 99999999.99);
    if (!manualForm.employee_id) { toast.error("Selecione o colaborador."); return; }
    if (validation) { toast.error(validation); return; }
    if (!/^\d{4}-\d{2}$/.test(manualForm.payroll_month)) { toast.error("Indique o mês de processamento."); return; }

    setManualSaving(true);
    try {
      const { error } = await supabase.from("salary_advances").insert({
        employee_id: manualForm.employee_id,
        amount,
        requested_date: manualForm.requested_date,
        reason: manualForm.reason.trim() || null,
        status: "approved",
        decided_by: user.id,
        decided_at: new Date().toISOString(),
        decision_note: manualForm.decision_note.trim() || null,
        payroll_month: `${manualForm.payroll_month}-01`,
      });
      if (error) throw error;
      toast.success("Adiantamento registado como aprovado.");
      setManualOpen(false);
      invalidate();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível registar o adiantamento.");
    } finally {
      setManualSaving(false);
    }
  };

  if (checkingAdmin) return <AppLayout><LoadingState label="A verificar acessos…" /></AppLayout>;
  if (!isAdmin) return (
    <AppLayout>
      <Card className="mx-auto max-w-lg">
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <ShieldAlert className="h-8 w-8 text-destructive" />
          <h1 className="text-lg font-semibold">Acesso restrito</h1>
          <p className="text-sm text-muted-foreground">Apenas administradores podem gerir adiantamentos de salário.</p>
        </CardContent>
      </Card>
    </AppLayout>
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <PageHeader
          title="Adiantamentos de salário"
          description="Pedidos, aprovações e valores a descontar no processamento salarial"
          icon={<Wallet className="h-5 w-5" />}
          actions={<Button onClick={openManual}><Plus className="mr-2 h-4 w-4" /> Registar adiantamento</Button>}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Pedidos pendentes</CardTitle>
              <Clock className="h-5 w-5 text-warning" />
            </CardHeader>
            <CardContent><p className="text-3xl font-bold">{pending.length}</p></CardContent>
          </Card>
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">Total aprovado no mês filtrado</CardTitle>
              <Wallet className="h-5 w-5 text-success" />
            </CardHeader>
            <CardContent><p className="text-3xl font-bold">{formatSalaryAmount(approvedMonthTotal)}</p></CardContent>
          </Card>
        </div>

        <Tabs defaultValue="pending" className="space-y-4">
          <TabsList>
            <TabsTrigger value="pending" className="gap-2">Pendentes {pending.length > 0 && <Badge variant="secondary">{pending.length}</Badge>}</TabsTrigger>
            <TabsTrigger value="history" className="gap-2"><History className="h-4 w-4" /> Histórico</TabsTrigger>
          </TabsList>

          <TabsContent value="pending">
            <Card>
              <CardHeader><CardTitle className="text-base">Pedidos a aguardar decisão</CardTitle></CardHeader>
              <CardContent className="p-0">
                {isLoading ? <LoadingState /> : error ? <ErrorState description={error.message} onRetry={() => refetch()} /> : pending.length === 0 ? (
                  <EmptyState title="Sem pedidos pendentes" description="Os novos pedidos dos colaboradores aparecem aqui." icon={<Wallet className="h-5 w-5" />} />
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead>Colaborador</TableHead><TableHead>Valor</TableHead><TableHead>Data pretendida</TableHead>
                        <TableHead>Motivo</TableHead><TableHead>Pedido em</TableHead><TableHead className="text-right">Ações</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {pending.map((advance) => (
                          <TableRow key={advance.id}>
                            <TableCell className="font-medium">{advance.employees?.first_name} {advance.employees?.last_name}</TableCell>
                            <TableCell className="font-semibold">{formatSalaryAmount(advance.amount)}</TableCell>
                            <TableCell>{format(new Date(`${advance.requested_date}T12:00:00`), "dd/MM/yyyy")}</TableCell>
                            <TableCell className="max-w-64 truncate" title={advance.reason || ""}>{advance.reason || "—"}</TableCell>
                            <TableCell>{format(new Date(advance.requested_at), "dd/MM/yyyy HH:mm")}</TableCell>
                            <TableCell>
                              <div className="flex justify-end gap-2">
                                <Button size="sm" variant="outline" onClick={() => openDecision(advance, "rejected")}><X className="mr-1 h-4 w-4" /> Recusar</Button>
                                <Button size="sm" onClick={() => openDecision(advance, "approved")}><Check className="mr-1 h-4 w-4" /> Aprovar</Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardContent className="flex flex-wrap items-end gap-4 pt-6">
                <div className="space-y-1.5"><Label>Mês de processamento</Label><Input type="month" value={historyMonth} onChange={(event) => setHistoryMonth(event.target.value)} className="w-44" /></div>
                <div className="space-y-1.5">
                  <Label>Colaborador</Label>
                  <Select value={historyEmployee} onValueChange={setHistoryEmployee}>
                    <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="all">Todos os colaboradores</SelectItem>{employees.map((employee) => <SelectItem key={employee.id} value={employee.id}>{employee.first_name} {employee.last_name}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>Estado</Label>
                  <Select value={historyStatus} onValueChange={setHistoryStatus}>
                    <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="all">Todos</SelectItem><SelectItem value="approved">Aprovado</SelectItem><SelectItem value="pending">Pendente</SelectItem><SelectItem value="rejected">Recusado</SelectItem></SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            {totalsByEmployee.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="text-base">Total aprovado por colaborador neste mês</CardTitle></CardHeader>
                <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {totalsByEmployee.map((item) => <div key={item.name} className="flex items-center justify-between rounded-md border p-3 text-sm"><span>{item.name}</span><strong>{formatSalaryAmount(item.total)}</strong></div>)}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardContent className="p-0">
                {historyAdvances.length === 0 ? <EmptyState title="Sem adiantamentos neste filtro" /> : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader><TableRow>
                        <TableHead>Colaborador</TableHead><TableHead>Valor</TableHead><TableHead>Estado</TableHead><TableHead>Data pretendida</TableHead>
                        <TableHead>Decidido por</TableHead><TableHead>Decidido em</TableHead><TableHead>Nota</TableHead>
                      </TableRow></TableHeader>
                      <TableBody>
                        {historyAdvances.map((advance) => (
                          <TableRow key={advance.id}>
                            <TableCell className="font-medium">{advance.employees?.first_name} {advance.employees?.last_name}</TableCell>
                            <TableCell className="font-semibold">{formatSalaryAmount(advance.amount)}</TableCell>
                            <TableCell><SalaryAdvanceStatusBadge status={advance.status} /></TableCell>
                            <TableCell>{format(new Date(`${advance.requested_date}T12:00:00`), "dd/MM/yyyy")}</TableCell>
                            <TableCell>{advance.decided_by ? deciderNames.get(advance.decided_by) || "—" : "—"}</TableCell>
                            <TableCell>{advance.decided_at ? format(new Date(advance.decided_at), "dd/MM/yyyy HH:mm") : "—"}</TableCell>
                            <TableCell className="max-w-64 truncate" title={advance.decision_note || ""}>{advance.decision_note || "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      <Dialog open={!!decision} onOpenChange={(open) => !open && setDecision(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{decision?.status === "approved" ? "Aprovar adiantamento" : "Recusar adiantamento"}</DialogTitle>
            <DialogDescription>{decision?.advance.employees?.first_name} {decision?.advance.employees?.last_name} · {decision ? formatSalaryAmount(decision.advance.amount) : ""}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {decision?.status === "approved" && <div className="space-y-2"><Label htmlFor="decision-month">Mês de processamento</Label><Input id="decision-month" type="month" value={decisionMonth} onChange={(event) => setDecisionMonth(event.target.value)} /></div>}
            <div className="space-y-2"><Label htmlFor="decision-note">Nota (opcional)</Label><Textarea id="decision-note" value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)} maxLength={1000} rows={3} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDecision(null)}>Cancelar</Button>
            <Button variant={decision?.status === "rejected" ? "destructive" : "default"} onClick={handleDecision} disabled={decisionSaving}>
              {decisionSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Confirmar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={manualOpen} onOpenChange={setManualOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>Registar adiantamento já dado</DialogTitle><DialogDescription>O registo fica imediatamente aprovado e incluído no mês de processamento escolhido.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Colaborador *</Label><Select value={manualForm.employee_id} onValueChange={(value) => setManualForm((form) => ({ ...form, employee_id: value }))}><SelectTrigger><SelectValue placeholder="Selecione..." /></SelectTrigger><SelectContent>{employees.map((employee) => <SelectItem key={employee.id} value={employee.id}>{employee.first_name} {employee.last_name}</SelectItem>)}</SelectContent></Select></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><Label htmlFor="manual-amount">Valor (€) *</Label><Input id="manual-amount" inputMode="decimal" value={manualForm.amount} onChange={(event) => setManualForm((form) => ({ ...form, amount: event.target.value }))} placeholder="0,00" /></div>
              <div className="space-y-2"><Label htmlFor="manual-date">Data do adiantamento *</Label><Input id="manual-date" type="date" value={manualForm.requested_date} onChange={(event) => setManualForm((form) => ({ ...form, requested_date: event.target.value, payroll_month: event.target.value.slice(0, 7) || form.payroll_month }))} /></div>
            </div>
            <div className="space-y-2"><Label htmlFor="manual-month">Mês de processamento *</Label><Input id="manual-month" type="month" value={manualForm.payroll_month} onChange={(event) => setManualForm((form) => ({ ...form, payroll_month: event.target.value }))} /></div>
            <div className="space-y-2"><Label htmlFor="manual-reason">Motivo (opcional)</Label><Textarea id="manual-reason" value={manualForm.reason} onChange={(event) => setManualForm((form) => ({ ...form, reason: event.target.value }))} maxLength={1000} /></div>
            <div className="space-y-2"><Label htmlFor="manual-note">Nota da decisão (opcional)</Label><Textarea id="manual-note" value={manualForm.decision_note} onChange={(event) => setManualForm((form) => ({ ...form, decision_note: event.target.value }))} maxLength={1000} /></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setManualOpen(false)}>Cancelar</Button><Button onClick={handleManual} disabled={manualSaving}>{manualSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Registar como aprovado</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
