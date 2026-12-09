import { useCallback, useEffect, useState } from "react";
import { Loader2, MessageCircle, Save, Star } from "lucide-react";
import { getGoogleReviewLink, setGoogleReviewLink } from "@/lib/settings.functions";
import { reviewWaLink } from "@/lib/review";
import type { AdminBookingLike } from "@/lib/waitlist";

/** Agendamento como vem do listBookings: precisa de nome, telefone, serviço e data. */
export type FollowUpBooking = AdminBookingLike & {
  client_name: string;
  phone: string;
  service: string;
};

type Props = { bookings: FollowUpBooking[] };

function fmtDay(iso: string) {
  const d = new Date(`${iso}T12:00:00`);
  return d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "2-digit" });
}

/** Atendimentos realizados nos últimos 7 dias, do mais recente ao mais antigo. */
function recentDone(bookings: FollowUpBooking[], today = new Date()) {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(end);
  start.setDate(start.getDate() - 6);
  return bookings
    .filter((b) => {
      if (b.status !== "concluido") return false;
      const d = new Date(`${b.booking_date}T12:00:00`);
      return d >= start && d <= end;
    })
    .sort((a, b) =>
      a.booking_date < b.booking_date
        ? 1
        : a.booking_date > b.booking_date
          ? -1
          : a.booking_time < b.booking_time
            ? 1
            : -1,
    );
}

/**
 * Frente 2 — Pós-atendimento: campo do link de avaliação do Google e lista
 * de atendimentos concluídos nos últimos 7 dias, cada um com o botão
 * "Pedir avaliação" (link wa.me com a mensagem pronta).
 */
export function FollowUpSection({ bookings }: Props) {
  const [link, setLink] = useState("");
  const [linkLoaded, setLinkLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadLink = useCallback(async () => {
    setError(null);
    try {
      const value = await getGoogleReviewLink();
      setLink(value);
    } catch {
      setError("Não consegui carregar o link de avaliação. Tenta atualizar a página.");
    } finally {
      setLinkLoaded(true);
    }
  }, []);

  useEffect(() => {
    void loadLink();
  }, [loadLink]);

  const done = recentDone(bookings);

  async function saveLink() {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      await setGoogleReviewLink({ data: { link } });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não consegui salvar o link.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xl font-semibold">
          <Star className="h-5 w-5" /> Pós-atendimento
        </h2>
      </div>

      <div className="rounded-2xl border p-4">
        <label htmlFor="google-review-link" className="text-sm font-semibold">
          Link de avaliação do Google
        </label>
        <p className="mt-1 text-sm text-muted-foreground">
          Cole aqui o link da avaliação do salão no Google. Ele vai na mensagem do botão "Pedir avaliação" abaixo.
        </p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input
            id="google-review-link"
            type="url"
            inputMode="url"
            placeholder="https://g.page/..."
            value={link}
            onChange={(e) => {
              setLink(e.target.value);
              setSaved(false);
            }}
            disabled={!linkLoaded}
            className="min-w-0 flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void saveLink()}
            disabled={!linkLoaded || saving}
            className="flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar
          </button>
        </div>
        {saved && <p className="mt-2 text-sm text-emerald-600">Link salvo 💛</p>}
        {!linkLoaded && (
          <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando link...
          </p>
        )}
        {linkLoaded && !link.trim() && (
          <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            ⚠️ Falta configurar o link de avaliação do Google — a mensagem sai sem o link.
          </p>
        )}
      </div>

      {error && (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <p className="text-sm text-muted-foreground">
        Atendimentos realizados nos últimos 7 dias ({done.length}).
      </p>

      {done.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Nenhum atendimento concluído nos últimos 7 dias.
        </p>
      ) : (
        <ul className="space-y-3">
          {done.map((b) => (
            <li key={`${b.booking_date}-${b.booking_time}-${b.phone}`}>
              <article className="rounded-2xl border p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{b.client_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {b.service} · {fmtDay(b.booking_date)} às {b.booking_time}
                    </p>
                  </div>
                  <a
                    href={reviewWaLink(b.client_name, b.phone, link)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground"
                  >
                    <MessageCircle className="h-4 w-4" /> Pedir avaliação
                  </a>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
