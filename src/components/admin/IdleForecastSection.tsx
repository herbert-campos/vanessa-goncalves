import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Megaphone, TrendingUp } from "lucide-react";
import { brl, isoDate, clinicNow } from "@/lib/salon";
import { entryFreeSlot, type WaitlistEntry } from "@/lib/waitlist";
import { listWaitlist } from "@/lib/waitlist.functions";
import {
  currentWeekDays,
  freeTimesForDay,
  isOpenDay,
  monthForecast,
  type ForecastBooking,
} from "@/lib/forecast";

type Props = { bookings: ForecastBooking[]; onOfferWaitlist: () => void };

function fmtDay(d: Date) {
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

/**
 * Frente 3 — Painel: grade da semana atual com os horários livres por dia
 * e a previsão de faturamento do mês (garantido + projeção rotulada como estimativa).
 */
export function IdleForecastSection({ bookings, onOfferWaitlist }: Props) {
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);

  const loadWaitlist = useCallback(async () => {
    try {
      const rows = await listWaitlist();
      setWaitlist(rows.filter((r) => r.status === "pending"));
    } catch {
      // Sem a lista, a grade e a previsão continuam funcionando.
      setWaitlist([]);
    }
  }, []);

  useEffect(() => {
    void loadWaitlist();
  }, [loadWaitlist]);

  const today = useMemo(() => clinicNow(), []);
  const days = useMemo(() => currentWeekDays(today), [today]);
  const forecast = useMemo(() => monthForecast(bookings, today), [bookings, today]);
  const freeByDay = useMemo(
    () => days.map((day) => ({ day, free: freeTimesForDay(bookings, day, today) })),
    [bookings, days, today],
  );

  const hasCompatibleWaitlist = useMemo(
    () => waitlist.some((entry) => entryFreeSlot(entry, bookings, today) !== null),
    [waitlist, bookings, today],
  );

  const weekLabel = days.length > 0 ? `${fmtDay(days[0])} a ${fmtDay(days[days.length - 1])}` : "";

  return (
    <section className="space-y-4 rounded-2xl border p-4">
      <h2 className="flex items-center gap-2 text-xl font-semibold">
        <Clock className="h-5 w-5" /> Horários ociosos da semana
      </h2>
      <p className="text-sm text-muted-foreground">
        Semana de {weekLabel} · blocos livres de 1h, a partir dos agendamentos e dos horários de funcionamento.
      </p>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {freeByDay.map(({ day, free }) => {
          const iso = isoDate(day);
          const closed = !isOpenDay(day);
          const past = iso < isoDate(today);
          return (
            <article key={iso} className="rounded-2xl border p-3">
              <p className="font-semibold capitalize">{fmtDay(day)}</p>
              {closed ? (
                <p className="mt-1 text-sm text-muted-foreground">Fechado</p>
              ) : past ? (
                <p className="mt-1 text-sm text-muted-foreground">Dia passado</p>
              ) : free.length === 0 ? (
                <p className="mt-1 text-sm text-muted-foreground">Sem horários livres</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {free.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {hasCompatibleWaitlist && (
        <button
          type="button"
          onClick={onOfferWaitlist}
          className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
        >
          <Megaphone className="h-4 w-4" /> Tem horário livre pra lista de espera — oferecer
        </button>
      )}

      <div className="rounded-2xl border p-4">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <TrendingUp className="h-5 w-5" /> Previsão do mês
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <p className="text-sm text-muted-foreground">Já garantido no mês</p>
            <p className="text-2xl font-bold">{brl(forecast.guaranteed)}</p>
            <p className="text-xs text-muted-foreground">Soma dos agendamentos marcados neste mês.</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Projeção do mês (estimativa)</p>
            <p className="text-2xl font-bold">{brl(forecast.estimate)}</p>
            <p className="text-xs text-muted-foreground">
              Estimativa: garantido + ritmo médio de {brl(forecast.dailyPace)}/dia (últimos 28 dias:{" "}
              {brl(forecast.last28Days)}) × {forecast.remainingDays}{" "}
              {forecast.remainingDays === 1 ? "dia" : "dias"} de agenda restantes no mês.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
