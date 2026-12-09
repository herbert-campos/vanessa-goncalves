import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BellRing, CalendarHeart, Check, Clock, Loader2, MessageCircle, Sparkles } from "lucide-react";
import { SERVICES, cleanAnswers, dur, isoDate, nextOpenDays, priceFor, slotsFor, visibleQuestions, waLink, type Busy, type Service } from "@/lib/salon";
import { WaitlistForm } from "./WaitlistForm";
import { useClientLookup } from "@/hooks/useClientLookup";
import { track } from "@/lib/track";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

async function fetchBusy(date: string): Promise<Busy[]> {
  const { data, error } = await supabase.rpc("busy_slots", { _date: date });
  if (error) throw error;
  return (data ?? []).map((r) => ({ time: r.booking_time, duration: r.duration_min }));
}

const STEPS = ["Consulta", "Modalidade", "Data e horário", "Seus dados"];

function Chip({ active, children, onClick }: { active: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative rounded-full border px-5 py-2.5 text-sm transition-all duration-300",
        active
          ? "border-primary bg-primary text-primary-foreground shadow-gold animate-ring"
          : "border-border bg-secondary/60 text-foreground hover:border-primary/50 hover:-translate-y-0.5",
      )}
    >
      {active && <Check className="mr-1.5 inline h-3.5 w-3.5" />}
      {children}
    </button>
  );
}

export function BookingWizard({ initialServiceId, onClose }: { initialServiceId?: string | undefined; onClose?: (() => void) | undefined }) {
  const [step, setStep] = useState(initialServiceId ? 1 : 0);
  const [service, setService] = useState<Service | null>(SERVICES.find((s) => s.id === initialServiceId) ?? null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [day, setDay] = useState<Date | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy[] | null>(null);
  const [showWaitlist, setShowWaitlist] = useState(false);
  const { known: knownClient } = useClientLookup(phone, name, setName);

  const days = useMemo(() => nextOpenDays(12), []);
  const p = service ? priceFor(service, answers) : null;
  const shownQs = service ? visibleQuestions(service, answers) : [];
  const questionsDone = shownQs.every((q) => answers[q.id]);

  useEffect(() => {
    if (!day) return;
    let alive = true;
    setBusy(null);
    fetchBusy(isoDate(day))
      .then((b) => alive && setBusy(b))
      .catch(() => alive && setBusy([]));
    return () => { alive = false; };
  }, [day]);

  const slots = day && busy ? slotsFor(day, busy, p?.duration) : [];
  const noFreeSlots = day && busy ? slots.length > 0 && !slots.some((s) => s.free) : false;
  useEffect(() => {
    if (time && busy && !slots.find((s) => s.time === time)?.free) setTime(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [busy, p?.duration]);

  const go = (n: number) => setStep(n);
  const next = () => go(step + 1);
  const back = () => go(Math.max(0, step - 1));

  async function submit() {
    if (!service || !day || !time || !p) return;
    setSaving(true);
    setErr(null);
    try {
      const latest = await fetchBusy(isoDate(day));
      if (!slotsFor(day, latest, p.duration).find((s) => s.time === time)?.free) {
        setBusy(latest);
        setTime(null);
        setStep(2);
        throw new Error("Esse horário acabou de ser reservado. Escolha outro, por favor.");
      }
      const finalAnswers = cleanAnswers(service, answers);
      const { data: newId, error } = await supabase.rpc("create_booking_online", {
        p_client_name: name.trim(),
        p_phone: phone.trim(),
        p_service: service.name,
        p_variant: finalAnswers["modalidade"] ?? null,
        p_price: 0,
        p_duration_min: p.duration,
        p_booking_date: isoDate(day),
        p_booking_time: time,
        p_answers: finalAnswers,
        p_notes: notes.trim() || null,
        p_photo_path: null,
      });
      if (error) throw error;
      if (!newId) throw new Error("Não foi possível concluir. Tente novamente.");
      setDone(true);
    } catch (e) {
      setErr("Não foi possível concluir. Tente novamente.");
    } finally {
      setSaving(false);
    }
  }

  if (done && service && day && p) {
    return (
      <div className="flex flex-col items-center px-6 py-14 text-center animate-rise">
        <div className="grid h-20 w-20 place-items-center rounded-full bg-gold text-primary-foreground shadow-gold animate-ring">
          <Check className="h-9 w-9" />
        </div>
        <h3 className="mt-6 text-4xl">Pedido recebido, {name.split(" ")[0]}!</h3>
        <p className="mt-3 max-w-sm text-muted-foreground">
          {service.name} · {answers["modalidade"] ?? ""} em{" "}
          {day.toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long" })} às {time} · cerca de {dur(p.duration)}.
        </p>
        <p className="mt-5 max-w-sm text-sm text-muted-foreground">
          Seu horário está reservado. A Dra. Vanessa confirma os detalhes com você pelo WhatsApp.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <a
            href={waLink(`Olá, Dra. Vanessa! Acabei de solicitar pelo site: ${service.name} (${answers["modalidade"] ?? ""}) em ${day.toLocaleDateString("pt-BR")} às ${time}. Meu nome é ${name.trim()}.`)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("whatsapp:confirmacao")}
            className="inline-flex items-center gap-2 rounded-full border border-success/50 px-5 py-2.5 text-sm text-success hover:bg-success hover:text-primary-foreground"
          >
            <MessageCircle className="h-4 w-4" /> Falar no WhatsApp
          </a>
        </div>
        <button onClick={onClose} className="mt-8 rounded-full bg-gold px-8 py-3 font-medium text-primary-foreground shadow-gold">
          Fechar
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* progresso */}
      <div className="px-6 pt-6">
        <div className="flex items-center gap-3">
          {step > 0 && (
            <button onClick={back} className="grid h-9 w-9 place-items-center rounded-full border border-border hover:border-primary/60" aria-label="Voltar">
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="text-xs uppercase tracking-[0.25em] text-muted-foreground">
            Passo {step + 1} de {STEPS.length} · <span className="text-primary">{STEPS[step]}</span>
          </div>
        </div>
        <div className="mt-4 flex gap-1.5">
          {STEPS.map((_, i) => (
            <div key={i} className="h-1 flex-1 overflow-hidden rounded-full bg-secondary">
              <div className={cn("h-full bg-gold transition-all duration-700", i <= step ? "w-full" : "w-0")} />
            </div>
          ))}
        </div>
      </div>

      <div key={step} className="flex-1 overflow-y-auto px-6 py-6 animate-rise">
        {step === 0 && (
          <div className="space-y-4">
            <h3 className="text-3xl">Qual consulta você quer marcar?</h3>
            <p className="text-sm text-muted-foreground">Escolha o tipo de consulta — os valores são informados pela Dra. Vanessa pelo WhatsApp.</p>
            <div className="grid gap-4">
              {SERVICES.map((s, i) => (
                <button
                  key={s.id}
                  onClick={() => { setService(s); setAnswers({}); }}
                  style={{ animationDelay: `${i * 60}ms` }}
                  className={cn(
                    "group rounded-3xl border p-5 text-left transition-all duration-300 animate-rise",
                    service?.id === s.id ? "border-primary bg-primary/5 shadow-gold" : "border-border bg-card hover:border-primary/50",
                  )}
                >
                  <div className="flex items-start gap-4">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gold/15 text-primary">
                      <CalendarHeart className="h-6 w-6" />
                    </span>
                    <span>
                      <span className="block font-display text-3xl leading-tight">{s.name}</span>
                      <span className="mt-1 block text-sm text-muted-foreground">{s.short}</span>
                      <span className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground"><Clock className="h-3.5 w-3.5" />cerca de {dur(s.duration)}</span>
                        {s.highlights?.map((h) => (
                          <span key={h} className="rounded-full border gold-line px-2.5 py-0.5 text-[11px] text-primary">{h}</span>
                        ))}
                      </span>
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 1 && service && (
          <div className="space-y-7">
            <div className="flex items-center gap-4">
              <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gold/15 text-primary">
                <CalendarHeart className="h-8 w-8" />
              </span>
              <div>
                <h3 className="text-3xl leading-none">{service.name}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{service.short}</p>
              </div>
            </div>
            {shownQs.map((q, qi) => {
              const visible = qi === 0 || answers[shownQs[qi - 1]!.id];
              if (!visible) return null;
              return (
                <div key={q.id} className="animate-rise">
                  <div className="mb-3 text-sm text-muted-foreground">{q.label}</div>
                  <div className="flex flex-wrap gap-2">
                    {q.options.map((o) => (
                      <Chip key={o} active={answers[q.id] === o} onClick={() => setAnswers((a) => ({ ...a, [q.id]: o }))}>
                        {o}
                      </Chip>
                    ))}
                  </div>
                </div>
              );
            })}
            <p className="rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm text-muted-foreground">
              Online ou presencial, a consulta é sempre um espaço só seu: sigiloso, sem pressa e sem julgamento.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <h3 className="text-3xl">Escolha o dia e o horário</h3>
            <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-2">
              {days.map((d) => {
                const active = day && isoDate(day) === isoDate(d);
                return (
                  <button
                    key={isoDate(d)}
                    onClick={() => { setDay(d); setTime(null); }}
                    className={cn(
                      "flex min-w-[68px] flex-col items-center rounded-2xl border px-3 py-3 transition-all duration-300",
                      active ? "border-primary bg-primary text-primary-foreground shadow-gold -translate-y-1" : "border-border bg-secondary/60 hover:border-primary/50",
                    )}
                  >
                    <span className="text-[10px] uppercase tracking-widest opacity-80">{d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "")}</span>
                    <span className="font-display text-2xl leading-none">{d.getDate()}</span>
                    <span className="text-[10px] opacity-70">{d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span>
                  </button>
                );
              })}
            </div>
            {err && step === 2 && <p className="text-sm text-destructive">{err}</p>}
            {day && (<button type="button" onClick={() => setShowWaitlist(true)} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/50 bg-primary/5 px-4 py-3 text-sm font-medium text-primary"><BellRing className="h-4 w-4" /> {noFreeSlots ? "Esse dia está cheio — entrar na lista de espera" : "Não achou horário? Entrar na lista de espera"}</button>)}
            {day && !busy ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Carregando horários…</div>
            ) : day ? (
              <div key={isoDate(day)} className="grid grid-cols-4 gap-2 animate-rise sm:grid-cols-5">
                {slots.map((s, i) => (
                  <button
                    key={s.time}
                    disabled={!s.free}
                    onClick={() => setTime(s.time)}
                    style={{ animationDelay: `${i * 18}ms` }}
                    className={cn(
                      "rounded-xl border py-2.5 text-sm transition-all animate-rise",
                      !s.free && "cursor-not-allowed border-transparent text-muted-foreground/40 line-through",
                      s.free && time !== s.time && "border-border hover:border-primary/60",
                      time === s.time && "border-primary bg-primary text-primary-foreground shadow-gold",
                    )}
                  >
                    {s.time}
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Escolha um dia para ver os horários.</p>
            )}
          </div>
        )}

        {showWaitlist && service && <WaitlistForm serviceName={service.name} day={day} onClose={() => setShowWaitlist(false)} />}
        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-3xl">Quase lá ✨</h3>
            {knownClient && <p className="mt-2 rounded-2xl bg-primary/10 px-4 py-3 text-sm">Que bom te ver de volta, {knownClient.name.split(" ")[0]}! 💛 Já preenchemos seu nome — é só conferir.</p>}
            {[
              { v: name, s: setName, p: "Seu nome completo", t: "text" },
              { v: phone, s: setPhone, p: "WhatsApp com DDD", t: "tel" },
            ].map((f) => (
              <input
                key={f.p}
                type={f.t}
                value={f.v}
                onChange={(e) => f.s(e.target.value)}
                placeholder={f.p}
                className="w-full rounded-xl border border-input bg-secondary/60 px-4 py-3.5 outline-none transition focus:border-primary focus:shadow-gold"
              />
            ))}
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Motivo da consulta (opcional) — conte em poucas palavras o que te traz, se quiser."
              rows={3}
              className="w-full rounded-xl border border-input bg-secondary/60 px-4 py-3.5 outline-none transition focus:border-primary"
            />
            {err && <p className="text-sm text-destructive">{err}</p>}
          </div>
        )}
      </div>

      {/* resumo fixo */}
      {service && p && (
        <div className="border-t border-border glass px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="truncate text-sm text-muted-foreground">
                {service.name}
                {answers["modalidade"] ? ` · ${answers["modalidade"]}` : ""}
                {day && time ? ` · ${day.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} ${time}` : ""}
              </div>
              <div className="flex items-baseline gap-3">
                <span className="text-xs text-muted-foreground">cerca de {dur(p.duration)}</span>
              </div>
            </div>
            {step < 3 && (
              <button
                onClick={next}
                disabled={(step === 0 && !service) || (step === 1 && !questionsDone) || (step === 2 && !time)}
                className="rounded-full bg-gold px-7 py-3 font-medium text-primary-foreground shadow-gold transition disabled:opacity-30"
              >
                Continuar
              </button>
            )}
            {step === 3 && (
              <button
                onClick={submit}
                disabled={saving || name.trim().length < 3 || phone.replace(/\D/g, "").length < 10}
                className="flex items-center gap-2 rounded-full bg-gold px-7 py-3 font-medium text-primary-foreground shadow-gold transition disabled:opacity-30"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                Confirmar
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
