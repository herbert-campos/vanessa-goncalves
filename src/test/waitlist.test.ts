import { describe, expect, it } from "vitest";
import {
  entryCandidateDays,
  entryFreeSlot,
  periodMatches,
  periodOf,
  samePhone,
  waDigits,
  waitlistWaLink,
  type AdminBookingLike,
  type WaitlistEntry,
} from "@/lib/waitlist";

// Sexta-feira 20/11/2026, 10h — o "hoje" fixo dos testes.
const NOW = new Date("2026-11-20T10:00:00");

function entry(over: Partial<WaitlistEntry> = {}): WaitlistEntry {
  return {
    id: "1",
    client_name: "Ana Souza",
    phone: "(11) 99999-0000",
    service: "Corte",
    day_preference: "2026-11-24",
    period_preference: "Manhã",
    status: "pending",
    created_at: "2026-11-20T10:00:00",
    ...over,
  };
}

function booking(over: Partial<AdminBookingLike> = {}): AdminBookingLike {
  return { booking_date: "2026-11-24", booking_time: "09:00", duration_min: 60, status: "confirmado", ...over };
}

describe("waDigits", () => {
  it("normaliza telefone com DDD para o wa.me", () => {
    expect(waDigits("(11) 99999-0000")).toBe("5511999990000");
    expect(waDigits("+55 11 99999-0000")).toBe("5511999990000");
    expect(waDigits("")).toBe("");
  });
});

describe("waitlistWaLink", () => {
  it("monta o link wa.me com a mensagem pronta", () => {
    const link = waitlistWaLink(entry());
    const url = new URL(link);
    expect(url.origin + url.pathname).toBe("https://wa.me/5511999990000");
    const text = decodeURIComponent(url.searchParams.get("text") ?? "");
    expect(text).toBe("Oi, Ana! Vagou um horário pra Corte aqui no consultório da Dra. Vanessa 💛 Quer que eu reserve pra você?");
  });
});

describe("períodos", () => {
  it("classifica o horário e casa com a preferência", () => {
    expect(periodOf("09:30")).toBe("Manhã");
    expect(periodOf("12:00")).toBe("Tarde");
    expect(periodOf("18:30")).toBe("Noite");
    expect(periodMatches("Qualquer", "09:00")).toBe(true);
    expect(periodMatches("Manhã", "14:00")).toBe(false);
    expect(periodMatches("Tarde", "14:00")).toBe(true);
  });
});

describe("samePhone", () => {
  it("reconhece o mesmo número em formatos diferentes", () => {
    expect(samePhone("(11) 99999-0000", "+55 11 99999-0000")).toBe(true);
    expect(samePhone("(11) 99999-0000", "(21) 99999-0000")).toBe(false);
  });
});

describe("entryCandidateDays", () => {
  it("sem preferência, considera os próximos 7 dias com agenda (sem dom/seg)", () => {
    const days = entryCandidateDays(entry({ day_preference: null }), NOW);
    expect(days).toHaveLength(7);
    expect(days[0]).toBe("2026-11-20");
    expect(days).not.toContain("2026-11-22");
    expect(days).not.toContain("2026-11-23");
    expect(days).toContain("2026-11-24");
  });
});

describe("entryFreeSlot", () => {
  it("acha horário livre no dia preferido e no período", () => {
    const free = entryFreeSlot(entry(), [], NOW);
    expect(free?.day).toBe("2026-11-24");
    expect(free?.times).toContain("09:00");
  });

  it("não destaca quando a manhã está toda ocupada", () => {
    const busy = [booking({ booking_time: "09:00" }), booking({ booking_time: "10:00" }), booking({ booking_time: "11:00" })];
    expect(entryFreeSlot(entry(), busy, NOW)).toBeNull();
  });

  it("cancelamento libera o horário de novo", () => {
    const busy = [
      booking({ booking_time: "09:00", status: "cancelado" }),
      booking({ booking_time: "10:00" }),
      booking({ booking_time: "11:00" }),
    ];
    const free = entryFreeSlot(entry(), busy, NOW);
    expect(free?.times).toContain("09:00");
  });

  it("dia passado não tem horário livre", () => {
    expect(entryFreeSlot(entry({ day_preference: "2026-11-19" }), [], NOW)).toBeNull();
  });
});
