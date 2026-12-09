import { supabase } from "@/integrations/supabase/client";

/**
 * Registra apenas QUAL botão foi clicado e quando — sem nome, IP, cookies
 * ou qualquer dado pessoal da visitante.
 */
export function track(button: string) {
  try {
    void supabase.from("cta_clicks").insert({ button: button.slice(0, 60) }).then(() => undefined);
  } catch {
    /* nunca bloquear a navegação por causa da métrica */
  }
}
