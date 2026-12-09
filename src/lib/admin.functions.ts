import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const BOOKING_STATUSES = ["pendente", "confirmado", "concluido", "cancelado"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

type Ctx = { supabase: { rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null }> }; userId: string };

async function assertAdmin(context: Ctx) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Acesso restrito à dona do salão");
}

export const listBookings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as unknown as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("bookings")
      .select("*")
      .order("booking_date", { ascending: true })
      .order("booking_time", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return Promise.all(
      (data ?? []).map(async (b) => {
        let photoUrl: string | null = null;
        let photoDownloadUrl: string | null = null;
        if (b.photo_path) {
          const safe = b.client_name.replace(/[^\p{L}\p{N}]+/gu, "-").toLowerCase() || "cliente";
          const [view, dl] = await Promise.all([
            supabaseAdmin.storage.from("vanessa-photos").createSignedUrl(b.photo_path, 3600),
            supabaseAdmin.storage.from("vanessa-photos").createSignedUrl(b.photo_path, 3600, { download: `${safe}-foto.jpg` }),
          ]);
          photoUrl = view.data?.signedUrl ?? null;
          photoDownloadUrl = dl.data?.signedUrl ?? null;
        }
        return { ...b, photoUrl, photoDownloadUrl };
      }),
    );
  });

export const updateBookingStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(BOOKING_STATUSES) }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context as unknown as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("bookings").update({ status: data.status }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context as unknown as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("bookings").select("photo_path").eq("id", data.id).maybeSingle();
    const { error } = await supabaseAdmin.from("bookings").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    if (row?.photo_path) await supabaseAdmin.storage.from("vanessa-photos").remove([row.photo_path]);
    return { ok: true };
  });

export const clickStats = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as unknown as Ctx);
    const since = new Date(Date.now() - 30 * 864e5).toISOString();
    const { data, error } = await context.supabase.from("cta_clicks").select("button, created_at").gte("created_at", since).limit(5000);
    if (error) throw new Error(error.message);
    const counts: Record<string, number> = {};
    for (const r of data ?? []) counts[r.button] = (counts[r.button] ?? 0) + 1;
    return Object.entries(counts).map(([button, total]) => ({ button, total })).sort((a, b) => b.total - a.total);
  });

const manualSchema = z.object({
  client_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(30),
  service: z.string().trim().min(2).max(120),
  price: z.number().min(0).max(100000),
  duration_min: z.number().int().min(15).max(720),
  booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  booking_time: z.string().regex(/^\d{2}:\d{2}$/),
  status: z.enum(BOOKING_STATUSES),
  notes: z.string().trim().max(1000).optional().nullable(),
});
export type ManualBooking = z.infer<typeof manualSchema>;

/** Atendimento marcado por fora (WhatsApp, telefone, balcão) — entra na agenda e no faturamento. */
export const createManualBooking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => manualSchema.parse(d))
  .handler(async ({ context, data }) => {
    await assertAdmin(context as unknown as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("bookings").insert({ ...data, notes: data.notes || null, channel: "manual", answers: {} });
    if (error) throw new Error(error.message);
    return { ok: true };
  });
