import { useCallback, useEffect, useMemo, useState } from "react";
import { BellRing, Check, Loader2, MessageCircle, RefreshCw, Trash2, Undo2 } from "lucide-react";
import { listWaitlist, updateWaitlistStatus } from "@/lib/waitlist.functions";
import {
  WAITLIST_STATUS_LABEL,
  entryFreeSlot,
  waitlistWaLink,
  type AdminBookingLike,
  type WaitlistEntry,
  type WaitlistStatus,
} from "@/lib/waitlist";
import { cn } from "@/lib/utils";

type Props = { bookings: AdminBookingLike[] };

const STATUS_ORDER: WaitlistStatus[] = ["pending", "notified", "booked", "cancelled"];

function fmtDay(iso: string | null): string {
  if (!iso) return "Qualquer dia";
  return new Date(`${iso}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

/**
 * Lista de espera (Frente 1) — Área da Dona.
 * Destaca a entrada quando há horário livre compatível (dia + período +
 * duração do serviço), o que também acontece quando um agendamento é
 * cancelado e o horário volta a ficar livre. "Avisar no WhatsApp" abre
 * o wa.me da cliente com a mensagem pronta — nada é enviado sozinho.
 */
export function WaitlistSection({ bookings }: Props) {
  const [entries, setEntries] = useState<WaitlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setErr("");
    try {
      setEntries(await listWaitlist());
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não consegui carregar a lista de espera.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(
    () =>
      entries
        .map((entry) => ({ entry, free: entry.status === "pending" ? entryFreeSlot(entry, bookings) : null }))
        .sort((a, b) => STATUS_ORDER.indexOf(a.entry.status) - STATUS_ORDER.indexOf(b.entry.status)),
    [entries, bookings],
  );
  const pendingCount = entries.filter((e) => e.status === "pending").length;

  async function setStatus(entry: WaitlistEntry, status: WaitlistStatus) {
    setBusyId(entry.id);
    try {
      await updateWaitlistStatus({ data: { id: entry.id, status } });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Não consegui atualizar a entrada.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-semibold">
            <BellRing className="h-5 w-5 text-primary" /> Lista de espera
            {pendingCount > 0 && <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">{pendingCount} aguardando</span>}
          </h2>
          <p className="text-sm text-muted-foreground">Quando vagar um horário compatível, a entrada é destacada — aí é só tocar em “Avisar no WhatsApp”.</p>
        </div>
        <button type="button" onClick={() => void load()} className="flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm">
          <RefreshCw className="h-4 w-4" /> Atualizar
        </button>
      </div>
      {err && <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">{err}</p>}
      {loading ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando lista de espera…</p>
      ) : rows.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nenhuma cliente na lista de espera por enquanto.</p>
      ) : (
        <div className="space-y-3">
          {rows.map(({ entry, free }) => (
            <article key={entry.id} className={cn("rounded-2xl border p-4", free ? "border-primary bg-primary/5" : "border-border bg-card")}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">
                    {entry.client_name} <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">{WAITLIST_STATUS_LABEL[entry.status]}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">{entry.service}</p>
                  <p className="text-sm text-muted-foreground">Prefere {fmtDay(entry.day_preference)} · {entry.period_preference}</p>
                  <a className="text-sm font-medium text-primary hover:underline" href={`tel:${entry.phone.replace(/\D/g, "")}`}>{entry.phone}</a>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(entry.status === "pending" || entry.status === "notified") && (
                    <>
                      <a
                        href={waitlistWaLink(entry)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => void setStatus(entry, "notified")}
                        className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                      >
                        <MessageCircle className="h-4 w-4" /> Avisar no WhatsApp
                      </a>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void setStatus(entry, "booked")} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-sm">
                        <Check className="h-4 w-4" /> Virou agendamento
                      </button>
                      <button type="button" disabled={busyId === entry.id} onClick={() => void setStatus(entry, "cancelled")} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-sm text-muted-foreground">
                        <Trash2 className="h-4 w-4" /> Remover
                      </button>
                    </>
                  )}
                  {(entry.status === "booked" || entry.status === "cancelled") && (
                    <button type="button" disabled={busyId === entry.id} onClick={() => void setStatus(entry, "pending")} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-sm">
                      <Undo2 className="h-4 w-4" /> Voltar para aguardando
                    </button>
                  )}
                </div>
              </div>
              {free && (
                <p className="mt-3 rounded-xl bg-primary/10 px-3 py-2 text-sm font-medium">✨ Horário livre em {fmtDay(free.day)}: {free.times.slice(0, 5).join(", ")}{free.times.length > 5 ? ` (+${free.times.length - 5})` : ""}</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
