import { isoDate, clinicNow, slotsFor } from "./salon";
import { busyForDay, type AdminBookingLike } from "./waitlist";

/** Frente 3 — Painel: horários ociosos + previsão do mês. */

/** Duração de referência (min) da grade de ociosos: blocos de 1h. */
export const FORECAST_SLOT_MINUTES = 60;

/** Agendamento com o valor, para a previsão de faturamento. */
export type ForecastBooking = AdminBookingLike & { price: number | string | null };

/** Agendamentos que contam (cancelados e faltas não contam). */
export function isActiveBooking(b: AdminBookingLike) {
  return b.status !== "cancelado" && b.status !== "no_show";
}

/** Dias com agenda: terça a sábado (domingo e segunda o salão fecha). */
export function isOpenDay(d: Date) {
  const wd = d.getDay();
  return wd !== 0 && wd !== 1;
}

/** Segunda-feira da semana da data (a grade da semana começa na segunda). */
export function weekStart(d: Date) {
  const out = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  out.setDate(out.getDate() - (out.getDay() === 0 ? 6 : out.getDay() - 1));
  return out;
}

/** Os 7 dias da semana atual, de segunda a domingo. */
export function currentWeekDays(today: Date = clinicNow()) {
  const start = weekStart(today);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    return d;
  });
}

/** Horários livres de um dia (grade de 30 min, blocos de 1h). Dias fechados ou passados retornam []. */
export function freeTimesForDay(bookings: AdminBookingLike[], day: Date, now: Date = clinicNow()): string[] {
  if (!isOpenDay(day) || isoDate(day) < isoDate(now)) return [];
  return slotsFor(day, busyForDay(bookings, isoDate(day)), FORECAST_SLOT_MINUTES, now)
    .filter((s) => s.free)
    .map((s) => s.time);
}

/** Grade da semana atual: por dia, os horários livres (fechados ou passados vêm vazios). */
export function weekFreeSlots(bookings: AdminBookingLike[], today: Date = clinicNow()) {
  return currentWeekDays(today).map((day) => ({
    date: isoDate(day),
    closed: !isOpenDay(day),
    past: isoDate(day) < isoDate(today),
    free: freeTimesForDay(bookings, day, today),
  }));
}

/** Valor já garantido no mês: soma dos agendamentos do mês (exceto cancelados e faltas). */
export function monthGuaranteed(bookings: ForecastBooking[], year: number, month: number) {
  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  return bookings
    .filter((b) => isActiveBooking(b) && b.booking_date.startsWith(prefix))
    .reduce((sum, b) => sum + (Number(b.price) || 0), 0);
}

/** Receita dos últimos 28 dias (agendamentos ativos). */
export function last28DaysRevenue(bookings: ForecastBooking[], today: Date = clinicNow()) {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(end);
  start.setDate(start.getDate() - 27);
  return bookings
    .filter((b) => {
      if (!isActiveBooking(b)) return false;
      const d = new Date(`${b.booking_date}T12:00:00`);
      return d >= start && d <= end;
    })
    .reduce((sum, b) => sum + (Number(b.price) || 0), 0);
}

/** Dias com agenda restantes no mês, de amanhã até o último dia (ter–sáb). */
export function remainingOpenDaysInMonth(today: Date = clinicNow()) {
  const year = today.getFullYear();
  const month = today.getMonth();
  const last = new Date(year, month + 1, 0).getDate();
  let count = 0;
  for (let day = today.getDate() + 1; day <= last; day++) {
    if (isOpenDay(new Date(year, month, day))) count++;
  }
  return count;
}

/**
 * Previsão do mês.
 * - guaranteed: valor já garantido (soma dos agendamentos marcados no mês).
 * - estimate: ESTIMATIVA = garantido + ritmo médio diário dos últimos 28 dias × dias de agenda restantes.
 * A base do cálculo vem junto, para a tela rotular o número como estimativa.
 */
export function monthForecast(bookings: ForecastBooking[], today: Date = clinicNow()) {
  const guaranteed = monthGuaranteed(bookings, today.getFullYear(), today.getMonth());
  const last28Days = last28DaysRevenue(bookings, today);
  const dailyPace = last28Days / 28;
  const remainingDays = remainingOpenDaysInMonth(today);
  return {
    guaranteed,
    estimate: guaranteed + dailyPace * remainingDays,
    dailyPace,
    remainingDays,
    last28Days,
  };
}
