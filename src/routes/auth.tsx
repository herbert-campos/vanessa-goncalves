import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Crown, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Acesso da Dona · Dra. Vanessa Gonçalves" },
      { name: "description", content: "Entrada exclusiva da equipe da Dra. Vanessa Gonçalves." },
      { property: "og:title", content: "Acesso da Dona · Dra. Vanessa Gonçalves" },
      { property: "og:description", content: "Entrada exclusiva da proprietária." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return setErr("E-mail ou senha incorretos.");
    nav({ to: "/admin" });
  }

  return (
    <div className="grid min-h-screen place-items-center px-5">
      <form onSubmit={submit} className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 shadow-card animate-rise">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-gold text-primary-foreground shadow-gold"><Crown className="h-6 w-6" /></div>
        <h1 className="mt-5 text-center text-3xl">Acesso da Dona</h1>
        <p className="mt-1 text-center text-sm text-muted-foreground">Entrada exclusiva da Dra. Vanessa Gonçalves</p>
        <label className="mt-6 block text-xs uppercase tracking-[0.3em] text-muted-foreground">E-mail</label>
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" />
        <label className="mt-4 block text-xs uppercase tracking-[0.3em] text-muted-foreground">Senha</label>
        <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-primary" />
        {err && <p className="mt-3 text-sm text-destructive">{err}</p>}
        <button disabled={loading} className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-gold py-3 font-medium text-primary-foreground shadow-gold transition hover:scale-[1.02] disabled:opacity-60">
          {loading && <Loader2 className="h-4 w-4 animate-spin" />} Entrar
        </button>
        <Link to="/" className="mt-5 block text-center text-sm text-muted-foreground hover:text-foreground">← Voltar ao site</Link>
      </form>
    </div>
  );
}
