import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { phoneKey } from "./clients";
import type { WaitlistEntry } from "./waitlist";

/**
 * Lista de espera (Frente 1): server functions.
 * lookupClient é pública (o site usa para reconhecer quem já agendou);
 * listWaitlist / updateWaitlistStatus exigem papel admin, como em admin.functions.ts.
 */

type Ctx = {
  supabase: {
    rpc: (fn: "has_role", args: { _user_id: string; _role: "admin" }) => PromiseLike<{ data: boolean | null }>;
  };
  userId: string;
};

async function assertAdmin(context: Ctx) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Acesso restrito à dona do salão");
}

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/**
 * Reconhece a cliente pelo WhatsApp: devolve nome, nº de visitas e o
 * último serviço/data, ou null quando o número nunca agendou. Devolve
 * só os dados dessa cliente — nunca a lista de clientes.
 */
export const lookupClient = createServerFn({ method: "GET" })
  .inputValidator(z.object({ phone: z.string() }))
  .handler(async ({ data }) => {
    const key = phoneKey(data.phone);
    if (key.length < 10) return null;
    const supabaseAdmin = await adminClient();
    // O telefone pode estar salvo formatado ("(11) 98888-7777"): o filtro por dígitos é feito abaixo, em JS.
    const { data: rows, error } = await supabaseAdmin
      .from("bookings")
      .select("client_name, phone, service, booking_date, status")
      // (sem filtro por texto no banco: o ilike não casa com telefone formatado)
      .order("booking_date", { ascending: false })
            .limit(200);
    if (error) throw new Error(error.message);
    const mine = (rows ?? []).filter((b) => phoneKey(b.phone ?? "") === key);
    if (mine.length === 0) return null;
    const done = mine.filter((b) => b.status === "concluido" || b.status === "confirmado");
    const last = done[0] ?? mine[0];
    return {
      name: mine[0].client_name as string,
      visits: done.length,
      lastService: last.service as string,
      lastDate: last.booking_date as string,
    };
  });

/** Lista de espera completa, mais recentes primeiro (só a dona). */
export const listWaitlist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as unknown as Ctx);
    const supabaseAdmin = await adminClient();
    const { data, error } = await supabaseAdmin.from("waitlist").select("*").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return (data ?? []) as WaitlistEntry[];
  });

/** Muda o status de uma entrada da lista de espera (só a dona). */
export const updateWaitlistStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().uuid(), status: z.enum(["pending", "notified", "booked", "cancelled"]) }))
  .handler(async ({ context, data }) => {
    await assertAdmin(context as unknown as Ctx);
    const supabaseAdmin = await adminClient();
    const { error } = await supabaseAdmin
      .from("waitlist")
      .update({ status: data.status, updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
