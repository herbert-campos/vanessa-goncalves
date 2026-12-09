import { describe, expect, it } from "vitest";
import { nextOpenDays, slotsFor, isoDate } from "@/lib/salon";

describe("agendamento no mesmo dia", () => {
  const tueMorning = new Date(2026, 10, 10, 10, 15); // terça 10:15
  it("inclui hoje (terça) enquanto há horário", () => {
    expect(isoDate(nextOpenDays(3, tueMorning)[0]!)).toBe("2026-11-10");
  });
  it("não inclui hoje depois do último horário", () => {
    expect(isoDate(nextOpenDays(3, new Date(2026, 10, 10, 19, 45))[0]!)).toBe("2026-11-11");
  });
  it("inclui segunda-feira (dia de atendimento)", () => {
    expect(isoDate(nextOpenDays(1, new Date(2026, 10, 9, 9, 0))[0]!)).toBe("2026-11-09");
  });
  it("não inclui sábado nem domingo", () => {
    expect(isoDate(nextOpenDays(1, new Date(2026, 10, 14, 9, 0))[0]!)).toBe("2026-11-16");
    expect(isoDate(nextOpenDays(1, new Date(2026, 10, 15, 9, 0))[0]!)).toBe("2026-11-16");
  });
  it("bloqueia horários que já passaram hoje e libera os seguintes", () => {
    const s = slotsFor(new Date(2026, 10, 10), [], 30, tueMorning);
    expect(s.find((x) => x.time === "10:00")!.free).toBe(false);
    expect(s.find((x) => x.time === "10:30")!.free).toBe(true);
    expect(s.filter((x) => x.free).length).toBeGreaterThan(10);
  });
  it("dia bloqueado inteiro fica sem horários", () => {
    expect(slotsFor(new Date(2026, 10, 11), [{ time: "00:00", duration: 1440 }], 30, tueMorning).some((x) => x.free)).toBe(false);
  });
});
