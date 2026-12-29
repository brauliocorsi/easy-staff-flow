import { describe, expect, it } from "vitest";
import { dayOffWork } from "./dayOffWork";

describe("dayOffWork — picagens em dia de folga", () => {
  it("sem picagens devolve null", () => {
    expect(dayOffWork(null)).toBeNull();
    expect(dayOffWork({ clock_in: null, lunch_out: null, lunch_in: null, clock_out: null })).toBeNull();
  });

  it("entrada + saída gravada em lunch_out conta as horas e mostra a saída", () => {
    const r = dayOffWork({
      clock_in: "2026-09-12T08:00:00Z",
      lunch_out: "2026-09-12T11:30:00Z",
      lunch_in: null,
      clock_out: null,
    });
    expect(r?.workedMinutes).toBe(210);
    expect(r?.lunchOut).toBeNull();
    expect(r?.clockOut).toBe("2026-09-12T11:30:00Z");
    expect(r?.complete).toBe(true);
  });

  it("quatro picagens descontam o almoço picado", () => {
    const r = dayOffWork({
      clock_in: "2026-09-12T08:00:00Z",
      lunch_out: "2026-09-12T12:00:00Z",
      lunch_in: "2026-09-12T13:00:00Z",
      clock_out: "2026-09-12T16:00:00Z",
    });
    expect(r?.workedMinutes).toBe(420);
  });

  it("só entrada fica por completar, sem horas", () => {
    const r = dayOffWork({ clock_in: "2026-09-12T08:00:00Z", lunch_out: null, lunch_in: null, clock_out: null });
    expect(r?.workedMinutes).toBe(0);
    expect(r?.complete).toBe(false);
  });
});
