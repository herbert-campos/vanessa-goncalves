import { SERVICES, isoDate, clinicNow, slotsFor, type Busy } from "./salon";
import { phoneKey } from "./clients";

/**
 * Lista de espera (Frente 1): tipos e funções puras, sem acesso a rede.
 * A identidade da cliente é o WhatsApp: o número normalizado (phoneKey)
 * é a chave que liga uma entrada da lista a agendamentos anteriores.
 */

export type WaitlistPeriod = "Qualquer" | "Manhã" | "Tarde" | "Noite";

export const WAITLIST_PERIODS: WaitlistPeriod[] = ["Qualquer", "Manhã", "Tarde", "Noite"];

export type WaitlistStatus = "pending" | "notified" | "booked" | "cancelled";

export const WAITLIST_STATUS_LABEL: Record<WaitlistStatus, string> = {
  pending: "Aguardando",
  notified: "Avisada",
  booked: "Agendada",
  cancelled: "Removida",
};

export type WaitlistEntry = {
  id: string;
  client_name: string;
  phone: string;
  service: string;
  day_preference: string | null;
  period_preference: string;
  status: WaitlistStatus;
  created_at: string;
};

export type AdminBookingLike = {
  booking_date: string;
  booking_time: string;
  duration_min: number | null;
  status: string;
};

export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "Cliente";
}

/** Dígitos para o link wa.me: só números, com 55 na frente quando for número brasileiro. */
export function waDigits(phone: string): string {
  const d = phone.replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("55") && d.length >= 12) return d;
  return `55${d}`;
}

/**
 * Mensagem pronta para avisar que vagou um horário. Nada é enviado
 * automaticamente: a Dra. Vanessa toca no link e manda pelo WhatsApp dela.
 */
export function waitlistWaLink(entry: Pick<WaitlistEntry, "client_name" | "phone" | "service">): string {
  const msg = `Oi, ${firstName(entry.client_name)}! Vagou um horário pra ${entry.service} aqui no consultório da Dra. Vanessa 💛 Quer que eu reserve pra você?`;
  return `https://wa.me/${waDigits(entry.phone)}?text=${encodeURIComponent(msg)}`;
}

/** Período de um horário ("09:30" vira Manhã). */
export function periodOf(time: string): WaitlistPeriod {
  const h = Number(time.slice(0, 2));
  if (h < 12) return "Manhã";
  if (h < 17) return "Tarde";
  return "Noite";
}

export function periodMatches(period: string, time: string): boolean {
  return period === "Qualquer" || periodOf(time) === period;
}

/** Duração base (min) do serviço, pelo nome (os agendamentos guardam o nome do serviço). */
export function serviceDurationByName(name: string): number {
  return SERVICES.find((s) => s.name === name)?.duration ?? 60;
}

/** Agendamentos que ocupam um dia (cancelados e faltas não ocupam). */
export function busyForDay(bookings: AdminBookingLike[], date: string): Busy[] {
  return bookings
    .filter((b) => b.booking_date === date && b.status !== "cancelado" && b.status !== "no_show")
    .map((b) => ({ time: b.booking_time, duration: Math.max(30, b.duration_min ?? 60) }));
}

/**
 * Horários livres de um dia que cabem no serviço da entrada e no período
 * preferido. Dias passados não têm horário livre.
 */
export function freeTimesForEntry(entry: WaitlistEntry, bookings: AdminBookingLike[], date: string, now: Date = clinicNow()): string[] {
  if (date < isoDate(now)) return [];
  const busy = busyForDay(bookings, date);
  const d = new Date(`${date}T12:00:00`);
  return slotsFor(d, busy, serviceDurationByName(entry.service), now)
    .filter((s) => s.free && periodMatches(entry.period_preference, s.time))
    .map((s) => s.time);
}

/** Dias a considerar para uma entrada: o dia preferido, ou os próximos 7 dias com agenda quando não há preferência. */
export function entryCandidateDays(entry: WaitlistEntry, now: Date = clinicNow()): string[] {
  if (entry.day_preference) return [entry.day_preference];
  const out: string[] = [];
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  for (let i = 0; out.length < 7 && i < 14; i++) {
    const wd = d.getDay();
    if (wd !== 0 && wd !== 1) out.push(isoDate(d));
    d.setDate(d.getDate() + 1);
  }
  return out;
}

/** Primeiro dia (e horários) com vaga compatível com a entrada, ou null. */
export function entryFreeSlot(entry: WaitlistEntry, bookings: AdminBookingLike[], now: Date = clinicNow()): { day: string; times: string[] } | null {
  for (const day of entryCandidateDays(entry, now)) {
    const times = freeTimesForEntry(entry, bookings, day, now);
    if (times.length > 0) return { day, times };
  }
  return null;
}

/** Dois telefones são da mesma cliente? Compara pela chave normalizada (só dígitos, sem 55). */
export function samePhone(a: string, b: string): boolean {
  const ka = phoneKey(a);
  return ka.length >= 10 && ka === phoneKey(b);
}
