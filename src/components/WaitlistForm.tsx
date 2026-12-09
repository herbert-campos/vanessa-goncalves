import { useMemo, useState } from "react";
import { BellRing, Check, Loader2, X } from "lucide-react";
import { SERVICES, isoDate, nextOpenDays } from "@/lib/salon";
import { WAITLIST_PERIODS, firstName, type WaitlistPeriod } from "@/lib/waitlist";
import { useClientLookup } from "@/hooks/useClientLookup";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type Props = {
  serviceName?: string;
  day?: Date | null;
  onClose: () => void;
};

const inputCls = "w-full rounded-2xl border border-border bg-background px-4 py-3 text-base outline-none focus:border-primary";
const labelCls = "mb-1 block text-sm font-medium";

/**
 * Lista de espera (Frente 1): formulário que a cliente preenche quando o
 * dia/horário desejado não está livre (ou quando ela prefere aguardar).
 * O nome é preenchido sozinho quando o WhatsApp já agendou antes.
 */
export function WaitlistForm({ serviceName, day, onClose }: Props) {
  const days = useMemo(() => nextOpenDays(14), []);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [service, setService] = useState(serviceName ?? SERVICES[0].name);
  const [dayPref, setDayPref] = useState(day ? isoDate(day) : "");
  const [period, setPeriod] = useState<WaitlistPeriod>("Qualquer");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState(false);
  const { known } = useClientLookup(phone, name, setName);

  const canSave = name.trim().length >= 3 && phone.replace(/\D/g, "").length >= 10 && !saving;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setErr("");
    const { error } = await supabase.from("waitlist").insert({
      client_name: name.trim(),
      phone: phone.trim(),
      service,
      day_preference: dayPref || null,
      period_preference: period,
      status: "pending",
    });
    setSaving(false);
    if (error) {
      setErr("Não consegui salvar agora. Tenta de novo ou fala com a Dra. Vanessa no WhatsApp.");
      return;
    }
    setDone(true);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog" aria-modal="true" aria-label="Lista de espera">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">
              <BellRing className="h-5 w-5" />
            </span>
            <div>
              <h3 className="text-xl font-semibold">Lista de espera</h3>
              <p className="text-sm text-muted-foreground">A gente te chama assim que vagar um horário.</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full p-2 text-muted-foreground hover:bg-muted">
            <X className="h-5 w-5" />
          </button>
        </div>
        {done ? (
          <div className="mt-6 space-y-3 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-primary/10 text-primary">
              <Check className="h-6 w-6" />
            </span>
            <p className="text-lg font-semibold">Você entrou na lista, {firstName(name)}! 💛</p>
            <p className="text-sm text-muted-foreground">Assim que vagar um horário pra {service}, a Dra. Vanessa te chama no WhatsApp.</p>
            <button type="button" onClick={onClose} className="mt-2 w-full rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground">
              Fechar
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            {known && (
              <p className="rounded-2xl bg-primary/10 px-4 py-3 text-sm">Que bom te ver de volta, {firstName(known.name)}! 💛 Já preenchemos seu nome — é só conferir.</p>
            )}
            <div>
              <label className={labelCls} htmlFor="wl-name">Seu nome</label>
              <input id="wl-name" className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Como a Dra. Vanessa te chama?" autoComplete="name" />
            </div>
            <div>
              <label className={labelCls} htmlFor="wl-phone">WhatsApp com DDD</label>
              <input id="wl-phone" className={inputCls} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" inputMode="tel" autoComplete="tel" />
            </div>
            <div>
              <label className={labelCls} htmlFor="wl-service">Serviço desejado</label>
              <select id="wl-service" className={inputCls} value={service} onChange={(e) => setService(e.target.value)}>
                {SERVICES.map((s) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls} htmlFor="wl-day">Dia preferido</label>
                <select id="wl-day" className={inputCls} value={dayPref} onChange={(e) => setDayPref(e.target.value)}>
                  <option value="">Qualquer dia</option>
                  {days.map((d) => (
                    <option key={isoDate(d)} value={isoDate(d)}>
                      {d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="wl-period">Período</label>
                <select id="wl-period" className={inputCls} value={period} onChange={(e) => setPeriod(e.target.value as WaitlistPeriod)}>
                  {WAITLIST_PERIODS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
            </div>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <button type="button" onClick={save} disabled={!canSave} className={cn("w-full rounded-full bg-primary px-5 py-3 font-semibold text-primary-foreground", !canSave && "opacity-50")}>
              {saving ? <Loader2 className="mx-auto h-5 w-5 animate-spin" /> : "Entrar na lista de espera"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
