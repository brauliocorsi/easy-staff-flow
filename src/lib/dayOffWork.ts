import { detectExceptionalWork } from "./overtimeApprovals";
import type { TimeClockRecordLike } from "./timeClock";

export interface DayOffWork {
  clockIn: string | null;
  lunchOut: string | null;
  lunchIn: string | null;
  clockOut: string | null;
  /** Minutos trabalhados (0 quando falta a picagem de saída). */
  workedMinutes: number;
  complete: boolean;
}

/**
 * Picagens feitas num dia de folga (ex.: sábado fora do horário).
 * Só para relatórios e exportações: não altera saldos nem aprovações.
 * Devolve null quando não há nenhuma picagem.
 */
export function dayOffWork(record: TimeClockRecordLike | null | undefined): DayOffWork | null {
  if (!record) return null;
  if (!record.clock_in && !record.lunch_out && !record.lunch_in && !record.clock_out) return null;
  // Só entrada + uma saída: o terminal grava a 2.ª picagem em lunch_out.
  const twoPunch = !!record.clock_in && !record.lunch_in && !!record.lunch_out !== !!record.clock_out;
  const workedMinutes = detectExceptionalWork(record, null, false)?.minutes ?? 0;
  return {
    clockIn: record.clock_in ?? null,
    lunchOut: twoPunch ? null : record.lunch_out ?? null,
    lunchIn: record.lunch_in ?? null,
    clockOut: twoPunch ? record.lunch_out ?? record.clock_out ?? null : record.clock_out ?? null,
    workedMinutes,
    complete: workedMinutes > 0,
  };
}
