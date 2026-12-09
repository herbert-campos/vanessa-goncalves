import { describe, expect, it } from "vitest";
import { isoDate } from "../lib/salon";
import {
  currentWeekDays,
  freeTimesForDay,
  isOpenDay,
  last28DaysRevenue,
  monthForecast,
  monthGuaranteed,
  remainingOpenDaysInMonth,
  weekFreeSlots,
  weekStart,
  type ForecastBooking,
} from "../lib/forecast";

// "Hoje" fixo: sexta-feira, 20/11/2026, 10h.
const TODAY = new Date("2026-11-20T10:00:00");

const bookings: ForecastBooking[] = [
  { booking_date: "2026-11-20", booking_time: "09:00", duration_min: 60, status: "confirmado", price: 200 },
  { booking_date: "2026-11-20", booking_time: "10:00", duration_min: 60, status: "confirmado", price: 80 },
  { booking_date: "2026-11-21", booking_time: "08:00", duration_min: 60, status: "pendente", price: 150 },
  { booking_date: "2026-11-18", booking_time: "09:00", duration_min: 60, status: "concluido", price: 200 },
  { booking_date: "2026-11-10", booking_time: "09:00", duration_min: 60, status: "concluido", price: 100 },
  { booking_date: "2026-11-19", booking_time: "09:00", duration_min: 60, status: "cancelado", price: 500 },
  { booking_date: "2026-10-30", booking_time: "09:00", duration_min: 60, status: "concluido", price: 999 },
  { booking_date: "2026-10-15", booking_time: "09:00", duration_min: 60, status: "concluido", price: 777 },
];

describe("semana atual", () => {
  it("começa na segunda-feira 16/11 e tem 7 dias", () => {
    expect(isoDate(weekStart(TODAY))).toBe("2026-11-16");
    const days = currentWeekDays(TODAY);
    expect(days).toHaveLength(7);
    expect(isoDate(days[0])).toBe("2026-11-16");
    expect(isoDate(days[6])).toBe("2026-11-22");
  });

  it("domingo e segunda são fechados; terça a sábado abrem", () => {
    expect(isOpenDay(new Date("2026-11-22T12:00:00"))).toBe(false); // dom
    expect(isOpenDay(new Date("2026-11-16T12:00:00"))).toBe(false); // seg
    expect(isOpenDay(new Date("2026-11-20T12:00:00"))).toBe(true); // sex
    expect(isOpenDay(new Date("2026-11-21T12:00:00"))).toBe(true); // sáb
  });
});

describe("freeTimesForDay", () => {
  it("sexta 20/11: livre só a partir das 11h (09h e 10h ocupadas, 10h30 passa do horário)", () => {
    const free = freeTimesForDay(bookings, new Date("2026-11-20T12:00:00"), TODAY);
    expect(free[0]).toBe("11:00");
    expect(free).toContain("17:30");
    expect(free).not.toContain("09:00");
    expect(free).not.toContain("10:00");
    expect(free).not.toContain("10:30");
  });

  it("sábado 21/11: livre a partir das 09h (08h ocupada)", () => {
    const free = freeTimesForDay(bookings, new Date("2026-11-21T12:00:00"), TODAY);
    expect(free[0]).toBe("09:00");
    expect(free).not.toContain("08:00");
    expect(free).not.toContain("08:30");
  });

  it("domingo fechado e dia passado retornam vazios", () => {
    expect(freeTimesForDay(bookings, new Date("2026-11-22T12:00:00"), TODAY)).toEqual([]);
    expect(freeTimesForDay(bookings, new Date("2026-11-18T12:00:00"), TODAY)).toEqual([]);
  });
});

describe("weekFreeSlots", () => {
  it("marca segunda e domingo como fechados e mostra os livres da sexta", () => {
    const week = weekFreeSlots(bookings, TODAY);
    expect(week).toHaveLength(7);
    expect(week[0]).toMatchObject({ date: "2026-11-16", closed: true, free: [] });
    expect(week[6]).toMatchObject({ date: "2026-11-22", closed: true, free: [] });
    expect(week[4].date).toBe("2026-11-20");
    expect(week[4].free[0]).toBe("11:00");
  });
});

describe("previsão do mês", () => {
  it("garantido de novembro soma só os ativos do mês (730)", () => {
    expect(monthGuaranteed(bookings, 2026, 10)).toBe(730);
  });

  // Janela: 24/10–19/11 (o fim é o início de hoje: hoje 20/11 e o futuro 21/11 ficam fora).
  it("ritmo dos últimos 28 dias inclui 30/10, mas não 15/10, hoje, o futuro nem o cancelado (1299)", () => {
    expect(last28DaysRevenue(bookings, TODAY)).toBe(1299);
  });

  it("restam 6 dias de agenda em novembro (21, 24, 25, 26, 27, 28)", () => {
    expect(remainingOpenDaysInMonth(TODAY)).toBe(6);
  });

  it("estimativa = garantido + ritmo × dias restantes (730 + 1299/28 × 6)", () => {
    const f = monthForecast(bookings, TODAY);
    expect(f.guaranteed).toBe(730);
    expect(f.remainingDays).toBe(6);
    expect(f.dailyPace).toBeCloseTo(1299 / 28, 5);
    expect(f.estimate).toBeCloseTo(730 + (1299 / 28) * 6, 5);
  });
});
