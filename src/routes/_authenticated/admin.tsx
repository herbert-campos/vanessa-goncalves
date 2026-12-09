import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CalendarDays,
  CalendarHeart,
  Check,
  ChevronDown,
  Clock,
  Download,
  FileDown,
  ImageIcon,
  KeyRound,
  LayoutList, ListChecks,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Sparkles, Star,
  Phone,
  Plus,
  Trash2,
  UserPlus,
  Trophy,
  UserX,
  Users,
  X,
  Ban,
} from "lucide-react";
import { AgendaBlocks } from "@/components/AgendaBlocks";
import { supabase } from "@/integrations/supabase/client";
import { BOOKING_STATUSES, clickStats, createManualBooking, deleteBooking, listBookings, updateBookingStatus, type BookingStatus } from "@/lib/admin.functions";
import { ANSWER_LABELS, SERVICES, brl, dur, isoDate } from "@/lib/salon";
import { cn } from "@/lib/utils";
import { awayClients, clientInsights, rankClients, type ClientInsight } from "@/lib/clients";
import { NewBookingAlert } from "@/components/NewBookingAlert"; import { WaitlistSection } from "@/components/admin/WaitlistSection"; import { FollowUpSection } from "@/components/admin/FollowUpSection"; import { IdleForecastSection } from "@/components/admin/IdleForecastSection";
import donaFoto from "@/assets/vanessa/retrato.webp";

const bookingsQ = queryOptions({ queryKey: ["bookings"], queryFn: () => listBookings(), refetchInterval: 15000, refetchIntervalInBackground: true });
const clicksQ = queryOptions({ queryKey: ["clicks"], queryFn: () => clickStats(), refetchInterval: 60000 });

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Painel · Dra. Vanessa Gonçalves" },
      { name: "description", content: "Painel da Dra. Vanessa Gonçalves: agenda, pedidos e status." },
      { property: "og:title", content: "Painel · Dra. Vanessa Gonçalves" },
      { property: "og:description", content: "Painel administrativo da Dra. Vanessa Gonçalves." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: ({ context }) => Promise.all([context.queryClient.ensureQueryData(bookingsQ), context.queryClient.ensureQueryData(clicksQ)]),
  component: Admin,
});

type Booking = Awaited<ReturnType<typeof listBookings>>[number];

const STATUS: Record<BookingStatus, { label: string; cls: string }> = {
  pendente: { label: "Pendente", cls: "bg-accent text-accent-foreground border-primary/30" },
  confirmado: { label: "Confirmado", cls: "bg-success/15 text-success border-success/40" },
  concluido: { label: "Concluído", cls: "bg-secondary text-secondary-foreground border-border" },
  cancelado: { label: "Cancelado", cls: "bg-destructive/10 text-destructive border-destructive/30" },
};
const st = (s: string) => STATUS[(s as BookingStatus) in STATUS ? (s as BookingStatus) : "pendente"];

const today = isoDate(new Date());
const plusDays = (n: number) => isoDate(new Date(Date.now() + n * 864e5));
const fmtDate = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });

function clientWa(b: Booking) {
  const digits = waDigits(b.phone);
  const msg = `Olá, ${b.client_name.split(" ")[0]}! Aqui é a Dra. Vanessa 💛 Sua consulta de ${b.service} está ${b.status === "confirmado" ? "confirmada" : "reservada"} para ${b.booking_date.split("-").reverse().join("/")} às ${b.booking_time}. Até lá!`
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
}

function toCsv(rows: Booking[]) {
  const head = ["Data", "Hora", "Cliente", "WhatsApp", "Serviço", "Variação", "Valor", "Status", "Canal", "Observações", "Respostas"];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const body = rows.map((b) =>
    [b.booking_date, b.booking_time, b.client_name, b.phone, b.service, b.variant, b.price, b.status, b.channel, b.notes, Object.entries((b.answers ?? {}) as Record<string, string>).map(([k, v]) => `${k}: ${v}`).join("; ")].map(esc).join(";"),
  );
  return "\uFEFF" + [head.map(esc).join(";"), ...body].join("\n");
}

function downloadCsv(rows: Booking[]) {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `agendamentos-vanessa-goncalves-${today}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

type Tab = "agenda" | "lista" | "pos" | "pedidos" | "fotos" | "clientes" | "metricas" | "bloqueios";
type Period = "proximos" | "hoje" | "semana" | "passados" | "todos";

function Admin() {
  const { data } = useSuspenseQuery(bookingsQ);
  const { data: clicks } = useSuspenseQuery(clicksQ);
  const nav = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("agenda");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<"todos" | BookingStatus>("todos");
  const [channel, setChannel] = useState<"todos" | "online" | "ia" | "manual">("todos");
  const [period, setPeriod] = useState<Period>("proximos");
  const [photo, setPhoto] = useState<Booking | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  async function sair() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    nav({ to: "/auth", replace: true });
  }
  async function refresh() {
    setRefreshing(true);
    await Promise.all([qc.invalidateQueries({ queryKey: ["bookings"] }), qc.invalidateQueries({ queryKey: ["clicks"] })]);
    setRefreshing(false);
  }

  const stats = useMemo(() => {
    const active = data.filter((b) => b.status !== "cancelado");
    const week = active.filter((b) => b.booking_date >= today && b.booking_date <= plusDays(7));
    return {
      hoje: active.filter((b) => b.booking_date === today).length,
      semana: week.length,
      pendentes: data.filter((b) => b.status === "pendente" && b.booking_date >= today).length,
      previsto: week.reduce((s, b) => s + Number(b.price), 0),
      fotos: data.filter((b) => b.photo_path).length,
      whats: clicks.filter((c) => c.button.startsWith("whatsapp")).reduce((s, c) => s + c.total, 0),
    };
  }, [data, clicks]);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return data.filter((b) => {
      if (status !== "todos" && b.status !== status) return false;
      if (channel !== "todos" && b.channel !== channel) return false;
      if (period === "proximos" && b.booking_date < today) return false;
      if (period === "hoje" && b.booking_date !== today) return false;
      if (period === "semana" && (b.booking_date < today || b.booking_date > plusDays(7))) return false;
      if (period === "passados" && b.booking_date >= today) return false;
      if (term && ![b.client_name, b.phone, b.service, b.notes ?? ""].some((v) => v.toLowerCase().includes(term))) return false;
      return true;
    });
  }, [data, q, status, channel, period]);

  const byDay = useMemo(() => {
    const m = new Map<string, Booking[]>();
    for (const b of filtered) m.set(b.booking_date, [...(m.get(b.booking_date) ?? []), b]);
    return [...m.entries()];
  }, [filtered]);

  const recent = useMemo(() => [...filtered].sort((a, b) => b.created_at.localeCompare(a.created_at)), [filtered]);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3">
          <div>
            <div className="font-display text-xl tracking-[0.18em]">VANESSA <span className="text-gold">GONÇALVES</span></div>
            <div className="text-[10px] uppercase tracking-[0.35em] text-muted-foreground">Painel da Dona</div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setAdding(true)} className="flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 text-sm font-medium text-primary-foreground shadow-gold"><UserPlus className="h-4 w-4" /> <span className="hidden sm:inline">Adicionar cliente</span><span className="sm:hidden">Adicionar</span></button>
            <NewBookingAlert bookings={data} />
            <IconBtn onClick={refresh} label="Atualizar"><RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} /></IconBtn>
            <IconBtn onClick={() => downloadCsv(filtered)} label="Exportar planilha"><FileDown className="h-4 w-4" /></IconBtn>
            <Link to="/" className="hidden rounded-full border border-border px-4 py-2 text-sm text-muted-foreground hover:text-foreground sm:block">Ver site</Link>
            <button onClick={() => setChangingPw(true)} aria-label="Trocar senha" className="flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-sm hover:border-primary"><KeyRound className="h-4 w-4" /> Senha</button>
            <button onClick={sair} className="flex items-center gap-1.5 rounded-full border border-border px-4 py-2 text-sm hover:border-primary"><LogOut className="h-4 w-4" /> Sair</button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8">
        <div className="flex items-center gap-4">
          <img src={donaFoto} alt="Dra. Vanessa Gonçalves" className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-primary/60 shadow-gold" />
          <div>
            <h1 className="text-4xl">Olá, Vanessa 💛</h1>
            <p className="mt-1 text-sm text-muted-foreground">{new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
          <Kpi label="Hoje" value={stats.hoje} />
          <Kpi label="Próximos 7 dias" value={stats.semana} />
          <Kpi label="Aguardando confirmação" value={stats.pendentes} highlight={stats.pendentes > 0} />
          <Kpi label="Valor previsto · 7 dias" value={brl(stats.previsto)} hint="só agendamentos com valor" />
          <Kpi label="Pedidos com foto" value={stats.fotos} />
          <Kpi label="Cliques WhatsApp (30d)" value={stats.whats} />
        </div>

        <nav className="sticky top-[57px] z-10 mt-8 flex gap-1 overflow-x-auto whitespace-nowrap rounded-2xl border border-border bg-card p-1.5 shadow-card [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {([["agenda", "Agenda", CalendarDays], ["lista", "Lista de espera", ListChecks], ["pos", "Pós-atendimento", Star], ["pedidos", "Pedidos recentes", LayoutList], ["fotos", `Fotos (${stats.fotos})`, ImageIcon], ["clientes", "Clientes", Users], ["metricas", "Métricas", BarChart3], ["bloqueios", "Bloquear agenda", Ban]] as const).map(([k, l, I]) => (
            <button key={k} onClick={() => setTab(k)} className={cn("flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm transition", tab === k ? "bg-gold font-medium text-primary-foreground shadow-gold" : "text-muted-foreground hover:bg-secondary hover:text-foreground")}>
              <I className="h-4 w-4" /> {l}
            </button>
          ))}
        </nav>

        {(tab === "agenda" || tab === "pedidos") && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <div className="relative min-w-[220px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente, telefone ou serviço" className="w-full rounded-full border border-input bg-card py-2.5 pl-9 pr-4 text-sm outline-none focus:border-primary" />
            </div>
            <Select value={period} onChange={(v) => setPeriod(v as Period)} options={[["proximos", "Próximos"], ["hoje", "Hoje"], ["semana", "Próximos 7 dias"], ["passados", "Passados"], ["todos", "Todo período"]]} />
            <Select value={status} onChange={(v) => setStatus(v as typeof status)} options={[["todos", "Todos os status"], ...BOOKING_STATUSES.map((s) => [s, STATUS[s].label] as [string, string])]} />
            <Select value={channel} onChange={(v) => setChannel(v as typeof channel)} options={[["todos", "Todos os canais"], ["online", "Site"], ["ia", "Bia (IA)"], ["manual", "Por fora"]]} />
            <span className="text-xs text-muted-foreground">{filtered.length} resultado(s)</span>
          </div>
        )}

        {tab === "agenda" && (
          <div className="mt-6 space-y-8"><IdleForecastSection bookings={data} onOfferWaitlist={() => setTab("lista")} />
            {byDay.length === 0 && <Empty />}
            {byDay.length > 1 && (
              <div className="flex gap-2 overflow-x-auto whitespace-nowrap pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {byDay.map(([day, list]) => (
                  <button key={day} onClick={() => document.getElementById(`dia-${day}`)?.scrollIntoView({ behavior: "smooth", block: "start" })} className={cn("flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs", day === today ? "border-primary bg-gold font-medium text-primary-foreground shadow-gold" : "border-border bg-card text-muted-foreground hover:text-foreground")}>
                    <CalendarDays className="h-3.5 w-3.5" /> <span className="capitalize">{fmtDate(day)}</span>
                    <span className={cn("rounded-full px-1.5 py-0.5 text-[10px] font-semibold", day === today ? "bg-primary-foreground/20 text-primary-foreground" : "bg-secondary text-foreground")}>{list.length}</span>
                  </button>
                ))}
              </div>
            )}
            {byDay.map(([day, list]) => {
              const times = list.map((x) => x.booking_time).sort();
              return (
                <section key={day} id={`dia-${day}`} className="scroll-mt-36">
                  <div className="mb-4 flex flex-wrap items-center gap-3">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold font-display text-xl text-primary-foreground shadow-gold">{day.split("-")[2]}</div>
                    <div>
                      <h2 className="font-display text-2xl capitalize leading-none">{fmtDate(day)}</h2>
                      <p className="mt-1 text-xs text-muted-foreground">{list.length} atendimento(s) · {times[0]}–{times[times.length - 1]}</p>
                    </div>
                    {day === today && <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-primary-foreground">hoje</span>}
                  </div>
                  <div className="relative space-y-3 before:absolute before:bottom-3 before:left-[22px] before:top-3 before:w-px before:bg-primary/25">
                    {list.map((b) => <TimelineItem key={b.id} b={b} onPhoto={setPhoto} />)}
                  </div>
                </section>
              );
            })}
          </div>
        )}

        {tab === "pedidos" && (
          <div className="mt-6 space-y-2">
            {recent.length === 0 && <Empty />}
            {recent.map((b) => <BookingRow key={b.id} b={b} onPhoto={setPhoto} showCreated />)}
          </div>
        )}

        {tab === "fotos" && <Photos data={data} onPhoto={setPhoto} />}
        {tab === "clientes" && <Clients data={data} />}
        {tab === "metricas" && <Metrics data={data} clicks={clicks} />}
        {tab === "bloqueios" && <AgendaBlocks />}{tab === "lista" && <WaitlistSection bookings={data} />} {tab === "pos" && <FollowUpSection bookings={data} />}
      </main>

      {adding && <AddClient onClose={() => setAdding(false)} />}
      {changingPw && <ChangePassword onClose={() => setChangingPw(false)} />}

      {photo?.photoUrl && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-overlay/90 p-4" onClick={() => setPhoto(null)}>
          <div className="relative max-w-3xl" onClick={(e) => e.stopPropagation()}>
            <img src={photo.photoUrl} alt={`Foto de ${photo.client_name}`} className="max-h-[80vh] rounded-2xl object-contain" />
            <div className="mt-3 flex items-center justify-between gap-3 text-primary-foreground">
              <div className="text-sm">
                <div className="text-base font-medium">{photo.client_name}</div>
                <div className="opacity-90">{photo.phone} · {photo.service}</div>
              </div>
              <div className="flex gap-2">
                {photo.photoDownloadUrl && (
                  <a href={photo.photoDownloadUrl} className="flex items-center gap-2 rounded-full bg-gold px-4 py-2 text-sm font-medium text-primary-foreground"><Download className="h-4 w-4" /> Baixar foto</a>
                )}
                <button onClick={() => setPhoto(null)} className="grid h-9 w-9 place-items-center rounded-full bg-card text-foreground" aria-label="Fechar"><X className="h-4 w-4" /></button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TimelineItem({ b, onPhoto }: { b: Booking; onPhoto: (b: Booking) => void }) {
  const dot = b.status === "confirmado" ? "bg-success" : b.status === "concluido" ? "bg-primary/50" : b.status === "cancelado" ? "bg-destructive" : "bg-gold";
  return (
    <div className="relative pl-11">
      <span className={cn("absolute left-[15px] top-7 z-10 h-3.5 w-3.5 rounded-full ring-4 ring-background", dot)} />
      <BookingRow b={b} onPhoto={onPhoto} />
    </div>
  );
}

function BookingRow({ b, onPhoto, showCreated }: { b: Booking; onPhoto: (b: Booking) => void; showCreated?: boolean }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const setStatus = useMutation({
    mutationFn: (status: BookingStatus) => updateBookingStatus({ data: { id: b.id, status } }),
    onMutate: async (status) => {
      await qc.cancelQueries({ queryKey: ["bookings"] });
      const prev = qc.getQueryData<Booking[]>(["bookings"]);
      qc.setQueryData<Booking[]>(["bookings"], (old) => old?.map((x) => (x.id === b.id ? { ...x, status } : x)));
      return { prev };
    },
    onError: (_e, _s, ctx) => ctx?.prev && qc.setQueryData(["bookings"], ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: ["bookings"] }),
  });
  const remove = useMutation({
    mutationFn: () => deleteBooking({ data: { id: b.id } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["bookings"] }),
  });
  const s = st(b.status);
  const accent = b.status === "confirmado" ? "border-l-success" : b.status === "concluido" ? "border-l-primary/40" : b.status === "cancelado" ? "border-l-destructive" : "border-l-gold";

  return (
    <div className={cn("rounded-2xl border border-border border-l-4 bg-card shadow-card transition hover:border-primary/40", accent, b.status === "cancelado" && "opacity-60")}>
      <div className="flex items-center gap-4 p-4">
        <div className="w-16 shrink-0 text-center">
          <div className="font-display text-2xl leading-none text-gold">{b.booking_time}</div>
          <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">{dur(b.duration_min)}</div>
        </div>
        {b.photoUrl ? (
          <button onClick={() => onPhoto(b)} className="shrink-0" aria-label="Ver foto">
            <img src={b.photoUrl} alt="" className="h-14 w-14 rounded-xl object-cover ring-1 ring-primary/40" />
          </button>
        ) : (
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-secondary text-muted-foreground"><ImageIcon className="h-5 w-5" /></div>
        )}
        <button onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{b.client_name}</span>
            <span className="flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 text-[10px] text-muted-foreground">
              {b.channel === "ia" ? <><Sparkles className="h-3 w-3" /> Bia</> : b.channel === "manual" ? <><Plus className="h-3 w-3" /> Por fora</> : <><CalendarHeart className="h-3 w-3" /> Site</>}
            </span>
            {b.photoUrl && <span className="flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] text-accent-foreground"><ImageIcon className="h-3 w-3" /> com foto</span>}
          </div>
          <div className="flex items-center gap-1 text-sm text-foreground"><Phone className="h-3.5 w-3.5 text-muted-foreground" /> {b.phone}</div>
          <div className="truncate text-sm text-muted-foreground">
            {b.service}{b.variant ? ` · ${b.variant}` : ""} · <span className="text-foreground">{Number(b.price) > 0 ? brl(Number(b.price)) : "Consultar valor"}</span>
            {showCreated && <> · {fmtDate(b.booking_date)}</>}
          </div>
        </button>
        <div className="relative">
          <button onClick={() => setMenu((m) => !m)} className={cn("flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium", s.cls)}>
            {s.label} <ChevronDown className="h-3 w-3" />
          </button>
          {menu && (
            <div className="absolute right-0 top-full z-10 mt-1 w-40 overflow-hidden rounded-xl border border-border bg-popover shadow-card">
              {BOOKING_STATUSES.map((k) => (
                <button key={k} onClick={() => { setMenu(false); setStatus.mutate(k); }} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-secondary">
                  {STATUS[k].label} {b.status === k && <Check className="h-3.5 w-3.5 text-primary" />}
                </button>
              ))}
            </div>
          )}
        </div>
        <a href={clientWa(b)} target="_blank" rel="noopener noreferrer" className="hidden h-9 w-9 shrink-0 place-items-center rounded-full border border-success/40 text-success hover:bg-success hover:text-primary-foreground sm:grid" aria-label="Chamar cliente no WhatsApp">
          <MessageCircle className="h-4 w-4" />
        </a>
        <button onClick={() => setOpen((o) => !o)} className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-border" aria-label="Detalhes">
          <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} />
        </button>
      </div>

      {open && (
        <div className="grid gap-4 border-t border-border p-4 text-sm animate-rise md:grid-cols-[1fr_auto]">
          <div className="space-y-2">
            <div><span className="text-muted-foreground">WhatsApp:</span> {b.phone}</div>
            <div><span className="text-muted-foreground">Data:</span> {fmtDate(b.booking_date)} às {b.booking_time} ({dur(b.duration_min)})</div>
            <div className="flex items-center gap-1 text-muted-foreground"><Clock className="h-3.5 w-3.5" /> Pedido feito em {new Date(b.created_at).toLocaleString("pt-BR")}</div>
            <Ficha b={b} />
            {b.notes && <div className="rounded-xl bg-secondary p-3 italic">“{b.notes}”</div>}
          </div>
          <div className="flex flex-wrap items-start gap-2 md:flex-col">
            <a href={clientWa(b)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 rounded-full bg-success px-4 py-2 text-xs font-medium text-primary-foreground"><MessageCircle className="h-4 w-4" /> Confirmar no WhatsApp</a>
            {b.photoUrl && <button onClick={() => onPhoto(b)} className="flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs"><ImageIcon className="h-4 w-4" /> Ver foto</button>}
            {b.photoDownloadUrl && <a href={b.photoDownloadUrl} className="flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs"><Download className="h-4 w-4" /> Baixar foto</a>}
            <button
              onClick={() => { if (confirm(`Excluir o pedido de ${b.client_name}? Esta ação não pode ser desfeita.`)) remove.mutate(); }}
              disabled={remove.isPending}
              className="flex items-center gap-2 rounded-full border border-destructive/40 px-4 py-2 text-xs text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </button>
          </div>
        </div>
      )}
      {(setStatus.isError || remove.isError) && <div className="px-4 pb-3 text-xs text-destructive">Não foi possível salvar. Tente novamente.</div>}
    </div>
  );
}

function waDigits(phone: string) {
  let d = phone.replace(/\D/g, "");
  if (d.length <= 11) d = `55${d}`;
  return d;
}

function missYouWa(c: ClientInsight) {
  const msg = `Oi, ${c.name.split(" ")[0]}! Aqui é a Dra. Vanessa 💛 Faz um tempinho que você não vem e senti sua falta! Que tal agendar um retorno para continuarmos cuidando de você? Tenho horários disponíveis esta semana.`;
  return `https://wa.me/${waDigits(c.phone)}?text=${encodeURIComponent(msg)}`;
}

const lastSeen = (c: ClientInsight) => (c.daysAway === null ? "—" : c.daysAway === 0 ? "hoje" : c.daysAway === 1 ? "ontem" : `há ${c.daysAway} dias`);

function Clients({ data }: { data: Booking[] }) {
  const [minDays, setMinDays] = useState(45);
  const [q, setQ] = useState("");
  const all = useMemo(() => clientInsights(data, today), [data]);
  const term = q.trim().toLowerCase();
  const match = (c: ClientInsight) => !term || c.name.toLowerCase().includes(term) || c.phone.includes(term);
  const ranking = useMemo(() => rankClients(all), [all]);
  const away = useMemo(() => awayClients(all, minDays), [all, minDays]);
  const regulars = ranking.filter((c) => c.visits >= 2).length;
  const newOnes = all.filter((c) => c.visits === 0 && c.nextBooking).length;

  return (
    <div className="mt-6 space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Clientes cadastradas" value={all.length} />
        <Kpi label="Já atendidas" value={ranking.length} />
        <Kpi label="Frequentes (2+ visitas)" value={regulars} />
        <Kpi label={`Sumidas (${minDays}+ dias)`} value={away.length} highlight={away.length > 0} />
      </div>
      <p className="text-xs text-muted-foreground">
        Contam como visita os atendimentos com data passada marcados como <b>Confirmado</b> ou <b>Concluído</b>. Clientes com o mesmo WhatsApp são somadas juntas.
        {newOnes > 0 && <> · {newOnes} cliente(s) nova(s) com primeiro horário marcado.</>}
      </p>
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar cliente ou telefone" className="w-full rounded-full border border-input bg-card py-2.5 pl-9 pr-4 text-sm outline-none focus:border-primary" />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-primary"><Trophy className="h-4 w-4" /> Ranking · quem mais frequenta</div>
          <div className="mt-4 space-y-2">
            {ranking.filter(match).length === 0 && <p className="text-sm text-muted-foreground">Ainda não há atendimentos realizados. O ranking aparece conforme você marca os horários como confirmados ou concluídos.</p>}
            {ranking.filter(match).slice(0, 30).map((c) => {
              const pos = ranking.indexOf(c) + 1;
              return (
                <div key={c.key} className="flex items-center gap-3 rounded-xl border border-border p-3">
                  <div className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full font-display text-lg", pos <= 3 ? "bg-gold text-primary-foreground" : "bg-secondary text-muted-foreground")}>{pos}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{c.name}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {c.visits} visita(s) · {brl(c.spent)} · última {lastSeen(c)}{c.favoriteService ? ` · ${c.favoriteService}` : ""}
                    </div>
                  </div>
                  {c.nextBooking ? (
                    <span className="hidden shrink-0 rounded-full bg-success/15 px-2.5 py-0.5 text-[10px] text-success sm:block">volta {fmtDate(c.nextBooking)}</span>
                  ) : null}
                  <a href={`https://wa.me/${waDigits(c.phone)}`} target="_blank" rel="noopener noreferrer" className="grid h-9 w-9 shrink-0 place-items-center rounded-full border border-success/40 text-success hover:bg-success hover:text-primary-foreground" aria-label={`Chamar ${c.name} no WhatsApp`}>
                    <MessageCircle className="h-4 w-4" />
                  </a>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.3em] text-primary"><UserX className="h-4 w-4" /> Sumidas · sem horário marcado</div>
            <Select value={String(minDays)} onChange={(v) => setMinDays(Number(v))} options={[["30", "30+ dias"], ["45", "45+ dias"], ["60", "60+ dias"], ["90", "90+ dias"], ["180", "6+ meses"]]} />
          </div>
          <div className="mt-4 space-y-2">
            {away.filter(match).length === 0 && <p className="text-sm text-muted-foreground">Nenhuma cliente sumida nesse período. 💛</p>}
            {away.filter(match).map((c) => (
              <div key={c.key} className="flex items-center gap-3 rounded-xl border border-border p-3">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{c.name}</div>
                  <div className="truncate text-xs text-muted-foreground">
                    Última visita {lastSeen(c)} ({c.lastVisit ? fmtDate(c.lastVisit) : "—"}) · {c.visits} visita(s){c.favoriteService ? ` · ${c.favoriteService}` : ""}
                  </div>
                </div>
                <a href={missYouWa(c)} target="_blank" rel="noopener noreferrer" className="flex shrink-0 items-center gap-1.5 rounded-full bg-success px-3 py-2 text-xs font-medium text-primary-foreground">
                  <MessageCircle className="h-3.5 w-3.5" /> Chamar de volta
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

const CLICK_LABEL: Record<string, string> = { whatsapp: "WhatsApp", agendar_site: "Agendar pelo site", ia: "Bia (IA)", mapa: "Como chegar" };

function Metrics({ data, clicks }: { data: Booking[]; clicks: { button: string; total: number }[] }) {
  const bySvc = Object.entries(data.reduce<Record<string, number>>((m, b) => ({ ...m, [b.service]: (m[b.service] ?? 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const byStatus = BOOKING_STATUSES.map((s) => [STATUS[s].label, data.filter((b) => b.status === s).length] as const);
  const byChannel = [["Site", data.filter((b) => b.channel !== "ia").length], ["Bia (IA)", data.filter((b) => b.channel === "ia").length]] as const;
  const clickGroups = Object.entries(clicks.reduce<Record<string, number>>((m, c) => {
    const k = CLICK_LABEL[c.button.split(":")[0] ?? ""] ?? c.button;
    return { ...m, [k]: (m[k] ?? 0) + c.total };
  }, {})).sort((a, b) => b[1] - a[1]);
  return (
    <div className="mt-6 grid gap-4 md:grid-cols-2">
      <Bars title="Serviços mais pedidos" rows={bySvc} />
      <Bars title="Status dos pedidos" rows={byStatus} />
      <Bars title="Canal de agendamento" rows={byChannel} />
      <Bars title="Cliques nos botões (30 dias)" rows={clickGroups} note="Contamos só qual botão foi clicado — nenhum dado pessoal da visitante." />
      <Bars title="Cliques por local da página (30 dias)" rows={clicks.slice(0, 12).map((c) => [c.button.replace(":", " · "), c.total] as const)} />
    </div>
  );
}

function Bars({ title, rows, note }: { title: string; rows: ReadonlyArray<readonly [string, number]>; note?: string }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="text-xs uppercase tracking-[0.3em] text-primary">{title}</div>
      <div className="mt-4 space-y-2.5">
        {rows.length === 0 && <p className="text-sm text-muted-foreground">Sem dados ainda.</p>}
        {rows.map(([l, v]) => (
          <div key={l}>
            <div className="flex justify-between text-sm"><span className="truncate">{l}</span><span className="text-muted-foreground">{v}</span></div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-gold" style={{ width: `${(v / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>
      {note && <p className="mt-4 text-xs text-muted-foreground">{note}</p>}
    </div>
  );
}

function Kpi({ label, value, hint, highlight }: { label: string; value: React.ReactNode; hint?: string; highlight?: boolean }) {
  return (
    <div className={cn("rounded-2xl border bg-card p-4 shadow-card", highlight ? "border-primary/60" : "border-border")}>
      <div className="text-[11px] text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-3xl text-gold">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: ReadonlyArray<readonly [string, string]> }) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)} className="rounded-full border border-input bg-card px-4 py-2.5 text-sm outline-none focus:border-primary">
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

function IconBtn({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} title={label} aria-label={label} className="grid h-9 w-9 place-items-center rounded-full border border-border hover:border-primary">
      {children}
    </button>
  );
}

function Ficha({ b, compact }: { b: Booking; compact?: boolean }) {
  const answers = Object.entries((b.answers ?? {}) as Record<string, string>);
  if (answers.length === 0) return compact ? null : <div className="text-xs text-muted-foreground">Sem ficha (agendamento por fora).</div>;
  return (
    <div className="rounded-xl border border-border bg-secondary/40 p-3">
      <div className="mb-2 text-[10px] uppercase tracking-[0.25em] text-primary">Ficha da paciente</div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        {answers.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted-foreground">{ANSWER_LABELS[k] ?? k}</dt>
            <dd className="font-medium">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Photos({ data, onPhoto }: { data: Booking[]; onPhoto: (b: Booking) => void }) {
  const list = useMemo(() => data.filter((b) => b.photoUrl).sort((a, b) => b.created_at.localeCompare(a.created_at)), [data]);
  if (list.length === 0)
    return <div className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">Nenhuma foto recebida ainda.</div>;
  return (
    <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((b) => (
        <article key={b.id} className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
          <button onClick={() => onPhoto(b)} className="block w-full" aria-label={`Ampliar foto de ${b.client_name}`}>
            <img src={b.photoUrl!} alt={`Foto de ${b.client_name}`} className="aspect-[4/5] w-full object-cover" />
          </button>
          <div className="space-y-2 p-4">
            <div className="text-lg font-medium leading-tight">{b.client_name}</div>
            <div className="flex items-center gap-1.5 text-sm"><Phone className="h-4 w-4 text-primary" /> {b.phone}</div>
            <div className="text-sm text-muted-foreground">{b.service}{b.variant ? ` · ${b.variant}` : ""}</div>
            <div className="text-xs text-muted-foreground">Horário: {fmtDate(b.booking_date)} às {b.booking_time} · <span className={cn("rounded-full border px-2 py-0.5", st(b.status).cls)}>{st(b.status).label}</span></div>
            <Ficha b={b} compact />
            {b.notes && <div className="rounded-xl bg-secondary p-2 text-xs italic">“{b.notes}”</div>}
            <div className="flex flex-wrap gap-2 pt-1">
              <a href={clientWa(b)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-full bg-success px-3 py-2 text-xs font-medium text-primary-foreground"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
              {b.photoDownloadUrl && <a href={b.photoDownloadUrl} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs"><Download className="h-3.5 w-3.5" /> Baixar foto</a>}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function AddClient({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ client_name: "", phone: "", service: SERVICES[0]?.name ?? "", other: "", price: String(SERVICES[0]?.price ?? ""), duration_min: String(SERVICES[0]?.duration ?? 60), booking_date: today, booking_time: "09:00", status: "concluido" as BookingStatus, notes: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const v = e.target.value;
    setF((o) => {
      const n = { ...o, [k]: v };
      if (k === "service") {
        const s = SERVICES.find((x) => x.name === v);
        if (s) { n.price = String(s.price); n.duration_min = String(s.duration); }
      }
      return n;
    });
  };
  const save = useMutation({
    mutationFn: () =>
      createManualBooking({
        data: {
          client_name: f.client_name.trim(),
          phone: f.phone.trim(),
          service: f.service === "__outro" ? f.other.trim() : f.service,
          price: Number(f.price.replace(",", ".")) || 0,
          duration_min: Number(f.duration_min) || 60,
          booking_date: f.booking_date,
          booking_time: f.booking_time,
          status: f.status,
          notes: f.notes.trim() || null,
        },
      }),
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["bookings"] }); onClose(); },
  });
  const field = "mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary";
  const label = "block text-xs text-muted-foreground";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-overlay/70 p-4" onClick={onClose}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); save.mutate(); }}
        className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-card animate-rise"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-2xl">Adicionar cliente</h2>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-border" aria-label="Fechar"><X className="h-4 w-4" /></button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Para atendimentos marcados por fora (WhatsApp, telefone, presencial). Entra na agenda, no ranking e no faturamento.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="sm:col-span-2"><span className={label}>Nome da cliente</span><input required minLength={2} value={f.client_name} onChange={set("client_name")} className={field} /></label>
          <label className="sm:col-span-2"><span className={label}>WhatsApp</span><input required minLength={8} inputMode="tel" placeholder="(11) 99999-9999" value={f.phone} onChange={set("phone")} className={field} /></label>
          <label className="sm:col-span-2"><span className={label}>Serviço</span>
            <select value={f.service} onChange={set("service")} className={field}>
              {SERVICES.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
              <option value="__outro">Outro serviço…</option>
            </select>
          </label>
          {f.service === "__outro" && <label className="sm:col-span-2"><span className={label}>Qual serviço?</span><input required minLength={2} value={f.other} onChange={set("other")} className={field} /></label>}
          <label><span className={label}>Valor (R$) — 0 = a combinar</span><input required inputMode="decimal" placeholder="0,00" value={f.price} onChange={set("price")} className={field} /></label>
          <label><span className={label}>Duração (min)</span><input required type="number" min={15} step={15} value={f.duration_min} onChange={set("duration_min")} className={field} /></label>
          <label><span className={label}>Data</span><input required type="date" value={f.booking_date} onChange={set("booking_date")} className={field} /></label>
          <label><span className={label}>Horário</span><input required type="time" value={f.booking_time} onChange={set("booking_time")} className={field} /></label>
          <label className="sm:col-span-2"><span className={label}>Status</span>
            <select value={f.status} onChange={set("status")} className={field}>
              {BOOKING_STATUSES.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
            </select>
          </label>
          <label className="sm:col-span-2"><span className={label}>Observações (opcional)</span><textarea rows={2} value={f.notes} onChange={set("notes")} className={field} /></label>
        </div>
        {save.isError && <p className="mt-3 text-sm text-destructive">Não foi possível salvar. Confira os dados e tente novamente.</p>}
        <button disabled={save.isPending} className="mt-5 w-full rounded-full bg-gold py-3 font-medium text-primary-foreground shadow-gold disabled:opacity-60">{save.isPending ? "Salvando…" : "Salvar cliente"}</button>
      </form>
    </div>
  );
}

function ChangePassword({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (next.length < 8) return setErr("A nova senha precisa ter pelo menos 8 caracteres.");
    if (next !== confirm) return setErr("As duas senhas novas não são iguais.");
    if (next === current) return setErr("A nova senha precisa ser diferente da atual.");
    setBusy(true);
    const { data: u } = await supabase.auth.getUser();
    const email = u.user?.email;
    if (!email) { setBusy(false); return setErr("Sessão expirada. Entre novamente."); }
    const check = await supabase.auth.signInWithPassword({ email, password: current });
    if (check.error) { setBusy(false); return setErr("Senha atual incorreta."); }
    const { error } = await supabase.auth.updateUser({ password: next, current_password: current });
    setBusy(false);
    if (error) return setErr("Não foi possível trocar a senha. Tente outra senha mais forte.");
    setDone(true);
  }

  const field = "mt-1 w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none focus:border-primary";
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-overlay/70 p-4" onClick={onClose}>
      <form onClick={(e) => e.stopPropagation()} onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-border bg-card p-6 shadow-card animate-rise">
        <div className="flex items-center justify-between">
          <h2 className="text-2xl">Trocar senha</h2>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-full border border-border" aria-label="Fechar"><X className="h-4 w-4" /></button>
        </div>
        {done ? (
          <>
            <p className="mt-4 text-sm">Senha trocada com sucesso! Use a nova senha no próximo acesso.</p>
            <button type="button" onClick={onClose} className="mt-5 w-full rounded-full bg-gold py-3 font-medium text-primary-foreground shadow-gold">Fechar</button>
          </>
        ) : (
          <>
            <label className="mt-4 block"><span className="block text-xs text-muted-foreground">Senha atual</span><input type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={field} /></label>
            <label className="mt-3 block"><span className="block text-xs text-muted-foreground">Nova senha (mínimo 8 caracteres)</span><input type="password" required minLength={8} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={field} /></label>
            <label className="mt-3 block"><span className="block text-xs text-muted-foreground">Repita a nova senha</span><input type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={field} /></label>
            {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
            <button disabled={busy} className="mt-5 w-full rounded-full bg-gold py-3 font-medium text-primary-foreground shadow-gold disabled:opacity-60">{busy ? "Salvando…" : "Salvar nova senha"}</button>
          </>
        )}
      </form>
    </div>
  );
}

function Empty() {
  return <div className="rounded-2xl border border-dashed border-border p-10 text-center text-muted-foreground">Nenhum agendamento com esses filtros.</div>;
}
