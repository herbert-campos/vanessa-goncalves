import { useState } from "react";
import { queryOptions, useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Ban, Loader2, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { isoDate, slotsFor } from "@/lib/salon";
import { cn } from "@/lib/utils";

const blocksQ = queryOptions({
  queryKey: ["agenda_blocks"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("agenda_blocks")
      .select("id, block_date, block_time, reason")
      .gte("block_date", isoDate(new Date()))
      .order("block_date")
      .order("block_time", { nullsFirst: true });
    if (error) throw error;
    return data ?? [];
  },
});

const fmt = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });

export function AgendaBlocks() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useQuery(blocksQ);
  const [date, setDate] = useState(isoDate(new Date()));
  const [whole, setWhole] = useState(true);
  const [times, setTimes] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const d = new Date(`${date}T12:00:00`);
  const closed = d.getDay() === 0 || d.getDay() === 1;
  const allTimes = slotsFor(d, [], 30, new Date(2000, 0, 1)).map((s) => s.time);
  const taken = new Set(data.filter((b) => b.block_date === date).map((b) => b.block_time ?? "dia"));

  const add = useMutation({
    mutationFn: async () => {
      const rows: { block_date: string; block_time: string | null; reason: string | null }[] = whole
        ? [{ block_date: date, block_time: null, reason: reason.trim() || null }]
        : times.filter((t) => !taken.has(t)).map((t) => ({ block_date: date, block_time: t, reason: reason.trim() || null }));
      if (rows.length === 0) throw new Error("Escolha ao menos um horário.");
      const { error } = await supabase.from("agenda_blocks").insert(rows);
      if (error) throw error;
    },
    onSuccess: () => { setTimes([]); setReason(""); setErr(null); qc.invalidateQueries({ queryKey: ["agenda_blocks"] }); },
    onError: (e) => setErr(e instanceof Error ? e.message : "Não foi possível bloquear."),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("agenda_blocks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda_blocks"] }),
  });

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="text-2xl">Bloquear agenda</h2>
        <p className="mt-1 text-sm text-muted-foreground">Folga, feriado ou compromisso. As clientes deixam de ver esses horários na hora.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input type="date" value={date} min={isoDate(new Date())} onChange={(e) => { setDate(e.target.value); setTimes([]); }} className="rounded-xl border border-input bg-secondary/60 px-3 py-2.5 text-sm" />
          <div className="flex overflow-hidden rounded-full border border-border text-sm">
            <button onClick={() => setWhole(true)} className={cn("px-4 py-2", whole && "bg-primary text-primary-foreground")}>Dia inteiro</button>
            <button onClick={() => setWhole(false)} className={cn("px-4 py-2", !whole && "bg-primary text-primary-foreground")}>Horários</button>
          </div>
        </div>
        {closed && <p className="mt-3 text-sm text-muted-foreground">Domingo e segunda o salão já fica fechado.</p>}
        {!whole && !closed && (
          <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-6">
            {allTimes.map((t) => {
              const on = times.includes(t);
              const done = taken.has(t) || taken.has("dia");
              return (
                <button key={t} disabled={done} onClick={() => setTimes((x) => (on ? x.filter((y) => y !== t) : [...x, t]))}
                  className={cn("rounded-xl border py-2 text-sm", done && "cursor-not-allowed text-muted-foreground/40 line-through", on ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                  {t}
                </button>
              );
            })}
          </div>
        )}
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (opcional) — ex.: feriado" className="mt-4 w-full rounded-xl border border-input bg-secondary/60 px-4 py-2.5 text-sm" />
        {err && <p className="mt-2 text-sm text-destructive">{err}</p>}
        <button onClick={() => add.mutate()} disabled={add.isPending || closed || (!whole && times.length === 0) || (whole && taken.has("dia"))}
          className="mt-4 flex items-center gap-2 rounded-full bg-gold px-6 py-2.5 text-sm font-medium text-primary-foreground shadow-gold disabled:opacity-30">
          {add.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
          {whole ? "Bloquear dia" : `Bloquear ${times.length || ""} horário(s)`}
        </button>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
        <h2 className="text-2xl">Bloqueios ativos</h2>
        {isLoading ? <Loader2 className="mt-4 h-5 w-5 animate-spin" /> : data.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">Nenhum bloqueio. Toda a agenda está aberta.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {data.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div>
                  <span className="font-medium capitalize">{fmt(b.block_date)}</span> · {b.block_time ?? "dia inteiro"}
                  {b.reason && <span className="text-muted-foreground"> — {b.reason}</span>}
                </div>
                <button onClick={() => remove.mutate(b.id)} aria-label="Desbloquear" className="grid h-8 w-8 place-items-center rounded-full border border-border hover:border-destructive hover:text-destructive">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
