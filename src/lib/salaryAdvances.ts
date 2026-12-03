export type SalaryAdvanceStatus = "pending" | "approved" | "rejected";

export interface SalaryAdvance {
  id: string;
  employee_id: string;
  amount: number;
  reason: string | null;
  requested_date: string;
  requested_at: string;
  status: SalaryAdvanceStatus;
  decided_by: string | null;
  decided_at: string | null;
  decision_note: string | null;
  payroll_month: string;
  created_at: string;
  updated_at: string;
}

export const salaryAdvanceStatus = {
  pending: { label: "Pendente", tone: "warning" },
  approved: { label: "Aprovado", tone: "success" },
  rejected: { label: "Recusado", tone: "danger" },
} as const;

export function formatSalaryAmount(value: number | string): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function parseSalaryAmount(value: string): number {
  return Number(value.trim().replace(/\s/g, "").replace(",", "."));
}

export function payrollMonthForDate(date: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `${date.slice(0, 7)}-01` : "";
}

export function isValidSalaryAdvanceDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year
    && parsed.getUTCMonth() === month - 1
    && parsed.getUTCDate() === day;
}

export function validateSalaryAdvance(
  amount: number,
  requestedDate: string,
  maximumAmount = 5000,
): string | null {
  if (!Number.isFinite(amount) || amount <= 0) return "Indique um valor superior a 0 €.";
  if (amount > maximumAmount) return `O valor não pode exceder ${formatSalaryAmount(maximumAmount)}.`;
  if (Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-8) return "Indique no máximo duas casas decimais.";
  if (!isValidSalaryAdvanceDate(requestedDate)) return "Indique uma data pretendida válida.";
  return null;
}

export function sumApprovedAdvances(advances: Pick<SalaryAdvance, "amount" | "status">[]): number {
  return advances
    .filter((advance) => advance.status === "approved")
    .reduce((total, advance) => total + Number(advance.amount), 0);
}
