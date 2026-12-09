/** Visão por cliente, calculada a partir dos agendamentos. */

export type BookingLike = {
  client_name: string;
  phone: string;
  service: string;
  price: number | string;
  booking_date: string; // YYYY-MM-DD
  status: string;
};

export type ClientInsight = {
  key: string;
  name: string;
  phone: string;
  /** Atendimentos realizados (data já passou ou é hoje, status confirmado/concluído). */
  visits: number;
  /** Soma dos valores iniciais dos atendimentos realizados. */
  spent: number;
  lastVisit: string | null;
  nextBooking: string | null;
  daysAway: number | null;
  cancellations: number;
  favoriteService: string | null;
  totalRequests: number;
};

/** Mesma cliente com ou sem +55, espaços ou traços. */
export function phoneKey(phone: string) {
  let d = phone.replace(/\D/g, "");
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  return d;
}

const dayMs = 864e5;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / dayMs);

export function clientInsights(bookings: BookingLike[], today: string): ClientInsight[] {
  const groups = new Map<string, BookingLike[]>();
  for (const b of bookings) {
    const k = phoneKey(b.phone) || b.client_name.trim().toLowerCase();
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  const out: ClientInsight[] = [];
  for (const [key, list] of groups) {
    const sorted = [...list].sort((a, b) => a.booking_date.localeCompare(b.booking_date));
    const done = sorted.filter((b) => b.booking_date <= today && (b.status === "concluido" || b.status === "confirmado"));
    const future = sorted.filter((b) => b.booking_date > today && b.status !== "cancelado");
    const lastVisit = done.at(-1)?.booking_date ?? null;
    const svcCount = new Map<string, number>();
    for (const b of done.length ? done : sorted.filter((b) => b.status !== "cancelado")) svcCount.set(b.service, (svcCount.get(b.service) ?? 0) + 1);
    const favoriteService = [...svcCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const latest = sorted.at(-1)!;
    out.push({
      key,
      name: latest.client_name.trim(),
      phone: latest.phone,
      visits: done.length,
      spent: done.reduce((s, b) => s + Number(b.price), 0),
      lastVisit,
      nextBooking: future[0]?.booking_date ?? null,
      daysAway: lastVisit ? daysBetween(lastVisit, today) : null,
      cancellations: sorted.filter((b) => b.status === "cancelado").length,
      favoriteService,
      totalRequests: sorted.length,
    });
  }
  return out;
}

/** Ranking: mais atendimentos primeiro; empate decide pelo valor e pela visita mais recente. */
export function rankClients(list: ClientInsight[]) {
  return list
    .filter((c) => c.visits > 0)
    .sort((a, b) => b.visits - a.visits || b.spent - a.spent || (b.lastVisit ?? "").localeCompare(a.lastVisit ?? ""));
}

/** Clientes que já vieram, estão há `minDays` dias ou mais sem vir e não têm horário marcado. */
export function awayClients(list: ClientInsight[], minDays: number) {
  return list
    .filter((c) => c.daysAway !== null && c.daysAway >= minDays && !c.nextBooking)
    .sort((a, b) => (b.daysAway ?? 0) - (a.daysAway ?? 0));
}
