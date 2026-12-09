import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { GOOGLE_REVIEW_LINK_KEY } from "./review";

/**
 * Configurações do salão (Frente 2): link de avaliação do Google.
 * Leitura e gravação só pela dona (papel admin), no mesmo padrão de
 * admin.functions.ts. O link começa vazio — nenhuma URL é inventada.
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

/** Link de avaliação do Google configurado ("" quando ainda não foi configurado). */
export const getGoogleReviewLink = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context);
    const supabaseAdmin = await adminClient();
    const { data, error } = await supabaseAdmin
      .from("salon_settings")
      .select("value")
      .eq("key", GOOGLE_REVIEW_LINK_KEY)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data?.value as string) ?? "";
  });

/** Salva o link de avaliação do Google. Vazio limpa o link. */
export const setGoogleReviewLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ link: z.string() }))
  .handler(async ({ context, data }) => {
    await assertAdmin(context);
    const link = data.link.trim();
    if (link && !/^https?:\/\//i.test(link)) {
      throw new Error("O link precisa começar com http:// ou https://");
    }
    const supabaseAdmin = await adminClient();
    const { error } = await supabaseAdmin
      .from("salon_settings")
      .upsert(
        { key: GOOGLE_REVIEW_LINK_KEY, value: link, updated_at: new Date().toISOString() },
        { onConflict: "key" },
      );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
