import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, X } from "lucide-react";

type B = { id: string; client_name: string; service: string; booking_date: string; booking_time: string; channel: string | null };

let ctx: AudioContext | null = null;
/**
 * Sininho gerado no navegador (sem arquivo de áudio).
 * No iPhone o AudioContext nasce suspenso: é preciso ESPERAR o resume()
 * terminar antes de agendar as notas, senão o sino toca no vazio.
 */
export async function ringBell() {
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") await ctx.resume();
    const t0 = ctx.currentTime + 0.05;
    [0, 0.35].forEach((delay) => {
      [1318.5, 1975.5, 2637].forEach((f, i) => {
        const o = ctx!.createOscillator();
        const g = ctx!.createGain();
        o.type = "sine";
        o.frequency.value = f;
        const s = t0 + delay;
        g.gain.setValueAtTime(0.0001, s);
        g.gain.exponentialRampToValueAtTime(0.25 / (i + 1), s + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, s + 1.4);
        o.connect(g).connect(ctx!.destination);
        o.start(s);
        o.stop(s + 1.5);
      });
    });
  } catch {
    /* sem áudio disponível */
  }
}

export function NewBookingAlert({ bookings }: { bookings: B[] }) {
  const known = useRef<Set<string> | null>(null);
  const [alerts, setAlerts] = useState<B[]>([]);
  const [sound, setSound] = useState<boolean>(() => {
    try {
      return localStorage.getItem("vanessa-sound") === "1";
    } catch {
      return false;
    }
  });
  const soundRef = useRef(sound);
  soundRef.current = sound;

  useEffect(() => {
    if (!known.current) {
      known.current = new Set(bookings.map((b) => b.id));
      return;
    }
    const fresh = bookings.filter((b) => !known.current!.has(b.id) && b.channel !== "manual");
    bookings.forEach((b) => known.current!.add(b.id));
    if (!fresh.length) return;
    setAlerts((a) => [...fresh, ...a].slice(0, 5));
    if (soundRef.current) void ringBell();
    if ("Notification" in window && Notification.permission === "granted") {
      fresh.forEach((b) => new Notification("Novo agendamento 🔔", { body: `${b.client_name} · ${b.service} · ${b.booking_date.split("-").reverse().join("/")} às ${b.booking_time.slice(0, 5)}` }));
    }
  }, [bookings]);

  async function toggleSound() {
    if (sound) {
      setSound(false);
      try {
        localStorage.setItem("vanessa-sound", "0");
      } catch {
        /* sem armazenamento disponível */
      }
      return;
    }
    await ringBell();
    setSound(true);
    try {
      localStorage.setItem("vanessa-sound", "1");
    } catch {
      /* sem armazenamento disponível */
    }
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
  }

  return (
    <>
      <button
        onClick={() => void toggleSound()}
        aria-label="Ativar som de aviso"
        className={`flex items-center gap-1.5 rounded-full border px-3 py-2 text-sm ${sound ? "border-primary text-primary" : "border-border animate-pulse"}`}
      >
        {sound ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
        <span className="hidden sm:inline">{sound ? "Aviso ativo" : "Ativar aviso"}</span>
      </button>
      {alerts.length > 0 && (
        <div className="fixed right-4 top-20 z-50 w-80 space-y-2">
          {alerts.map((b) => (
            <div key={b.id} className="animate-rise rounded-2xl border border-primary/50 bg-card p-4 shadow-gold">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 font-medium text-primary"><Bell className="h-4 w-4" /> Novo agendamento!</div>
                <button aria-label="Fechar aviso" onClick={() => setAlerts((a) => a.filter((x) => x.id !== b.id))}><X className="h-4 w-4 text-muted-foreground" /></button>
              </div>
              <div className="mt-1 text-sm font-medium">{b.client_name}</div>
              <div className="text-sm text-muted-foreground">{b.service} · {b.booking_date.split("-").reverse().join("/")} às {b.booking_time.slice(0, 5)}</div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
