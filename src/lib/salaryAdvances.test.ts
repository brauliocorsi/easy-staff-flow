import { describe, expect, it } from "vitest";
import {
  isValidSalaryAdvanceDate,
  parseSalaryAmount,
  payrollMonthForDate,
  sumApprovedAdvances,
  validateSalaryAdvance,
} from "./salaryAdvances";

describe("adiantamentos de salário", () => {
  it("aceita valores positivos até 5000 euros", () => {
    expect(validateSalaryAdvance(0.01, "2026-12-15")).toBeNull();
    expect(validateSalaryAdvance(5000, "2026-12-15")).toBeNull();
  });

  it("recusa zero, valores negativos e valores acima de 5000 euros", () => {
    expect(validateSalaryAdvance(0, "2026-12-15")).toBe("Indique um valor superior a 0 €.");
    expect(validateSalaryAdvance(-1, "2026-12-15")).toBe("Indique um valor superior a 0 €.");
    expect(validateSalaryAdvance(5000.01, "2026-12-15")).toBe("O valor não pode exceder 5000,00 €.");
  });

  it("recusa mais de duas casas decimais", () => {
    expect(validateSalaryAdvance(10.001, "2026-12-15")).toBe("Indique no máximo duas casas decimais.");
    expect(validateSalaryAdvance(10.25, "2026-12-15")).toBeNull();
    expect(validateSalaryAdvance(0.29, "2026-12-15")).toBeNull();
  });

  it("valida datas reais no formato ISO", () => {
    expect(isValidSalaryAdvanceDate("2026-02-28")).toBe(true);
    expect(isValidSalaryAdvanceDate("2026-02-30")).toBe(false);
    expect(isValidSalaryAdvanceDate("15/12/2026")).toBe(false);
    expect(validateSalaryAdvance(100, "2026-02-30")).toBe("Indique uma data pretendida válida.");
  });

  it("deriva o primeiro dia do mês de processamento da data pretendida", () => {
    expect(payrollMonthForDate("2026-12-31")).toBe("2026-12-01");
    expect(payrollMonthForDate("31/12/2026")).toBe("");
  });

  it("aceita vírgula decimal introduzida pelo colaborador", () => {
    expect(parseSalaryAmount("125,50")).toBe(125.5);
  });

  it("soma apenas adiantamentos aprovados", () => {
    expect(sumApprovedAdvances([
      { amount: 100, status: "approved" },
      { amount: 50, status: "pending" },
      { amount: 25.5, status: "approved" },
      { amount: 75, status: "rejected" },
    ])).toBe(125.5);
  });
});
