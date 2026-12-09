import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarHeart, Check, ChevronDown, HeartHandshake, Instagram, Leaf, MessageCircle, ShieldCheck, Sparkles, X } from "lucide-react";
import { HeroVideo } from "@/components/HeroVideo";
import { BookingWizard } from "@/components/BookingWizard";
import { AiChat } from "@/components/AiChat";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { CLINIC, CRM, INSTAGRAM_HANDLE, PHOTOS, SERVICES, dur, waLink } from "@/lib/salon";
import { track } from "@/lib/track";
import { BiaConsult } from "@/components/BiaConsult";

const TITLE = "Dra. Vanessa Gonçalves | Psiquiatria — Médica · Residente em Psiquiatria (CRM-SP 275.643)";
const DESCRIPTION =
  "Dra. Vanessa Gonçalves, médica residente em Psiquiatria (CRM-SP 275.643): cuidado em saúde mental com escuta, ciência e humanidade. Ansiedade, depressão e escuta terapêutica. Agende sua consulta online ou presencial.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: "pt_BR" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESCRIPTION },
    ],
    links: [{ rel: "canonical", href: "/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "Physician",
          name: "Dra. Vanessa Gonçalves",
          description: DESCRIPTION,
          slogan: CLINIC.concept,
          medicalSpecialty: "Psychiatry",
          employee: { "@type": "Person", name: "Dra. Vanessa Gonçalves", jobTitle: "Médica · Residente em Psiquiatria" },
        }),
      },
    ],
  }),
  component: Index,
});

type Panel = { kind: "ai" } | { kind: "book"; serviceId?: string | undefined } | null;

const WA_TEXT = "Olá, Dra. Vanessa! Vim pelo seu site e gostaria de marcar uma consulta.";

/** Frase de transição que ilumina palavra por palavra ao rolar. */
const ABOUT_ILLUMINATED =
  "Sobre pessoas, histórias e o que permanece em silêncio.";

const MARQUEE_ROW_1 = [
  "Ansiedade que não passa",
  "Preocupação o tempo todo",
  "Dificuldade para dormir",
  "Medo do que pode acontecer",
  "Coração acelerado sem motivo",
  "Dificuldade de concentração",
];
const MARQUEE_ROW_2 = [
  "Tristeza que não vai embora",
  "Falta de vontade de fazer as coisas",
  "Cansaço que não melhora com descanso",
  "Irritabilidade constante",
  "Vontade de se entender melhor",
  "Sensação de estar sobrecarregada",
];

const PILLARS = [
  {
    n: "01",
    title: "Escuta sem julgamento",
    text: "Aqui você pode dizer o que sente sem medo de ser julgada. A consulta é um espaço seguro: o que você traz é recebido com atenção e respeito, no seu tempo.",
  },
  {
    n: "02",
    title: "Cuidado no seu ritmo",
    text: "Nada de pressa nem de fórmulas prontas. O cuidado é construído com você, passo a passo, respeitando a sua história e o momento em que você está.",
  },
  {
    n: "03",
    title: "Ciência e humanidade",
    text: "Psiquiatria com base científica e olhar humano: entender o que acontece com você para cuidar do que está por trás — e não só do sintoma.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Marque sua consulta",
    text: "Escolha primeira consulta ou retorno, online ou presencial, e o dia e o horário que funcionam para você. Em poucos toques, seu horário está reservado.",
  },
  {
    n: "02",
    title: "A primeira conversa",
    text: "Uma conversa sem pressa, de cerca de 50 minutos, para a Dra. Vanessa conhecer você, sua história e o que te traz — com escuta de verdade.",
  },
  {
    n: "03",
    title: "Acompanhamento contínuo",
    text: "Depois da primeira consulta, vocês constroem juntas o acompanhamento: revisões, ajustes e um cuidado que evolui com você.",
  },
];

const FAQ = [
  {
    q: "A consulta pode ser online?",
    a: "Sim. Ao agendar, você escolhe se prefere online ou presencial. A Dra. Vanessa confirma os detalhes com você pelo WhatsApp.",
  },
  {
    q: "Como é a primeira consulta?",
    a: "É uma conversa sem pressa, de cerca de 50 minutos, para a Dra. Vanessa conhecer você, a sua história e o que te traz. Não precisa levar nada preparado — só você.",
  },
  {
    q: "O que eu preciso levar para a consulta?",
    a: "Nada em especial. Se você usa algum medicamento, vale ter a lista em mãos. O resto a gente conversa na consulta.",
  },
  {
    q: "Minhas informações são sigilosas?",
    a: "Sim. Tudo o que é dito em consulta é sigiloso, como em qualquer atendimento médico. O que você conta fica entre você e a Dra. Vanessa.",
  },
  {
    q: "Quanto custa a consulta?",
    a: "Os valores são informados pela Dra. Vanessa pelo WhatsApp — chama ela por lá que ela te passa todos os detalhes.",
  },
  {
    q: "E se eu estiver em crise agora?",
    a: "Se você estiver em risco agora, ligue 188 (CVV — Centro de Valorização da Vida, 24 horas, gratuito e sigiloso) ou 192 (SAMU). Você não precisa passar por isso sozinha.",
  },
];

/**
 * Quantas palavras do texto estão "acesas" para um progresso de 0 a 1.
 * Puro e testável.
 */
export function illuminatedCount(total: number, progress: number) {
  if (total <= 0) return 0;
  const p = Math.min(1, Math.max(0, progress));
  return Math.round(p * total);
}

function ScrollIlluminate({ text }: { text: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [progress, setProgress] = useState(0);
  const words = useMemo(() => text.split(" "), [text]);
  const lit = illuminatedCount(words.length, progress);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const el = ref.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      // 0 quando o texto entra por baixo, 1 quando o centro dele passa do meio da tela.
      const p = (vh * 0.85 - r.top) / (vh * 0.45 + r.height);
      setProgress(Math.min(1, Math.max(0, p)));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <p ref={ref} className="font-display text-4xl leading-[1.15] md:text-6xl" aria-label={text}>
      {words.map((w, i) => (
        <span key={i} className={i < lit ? "text-cream transition-colors duration-300" : "text-cream/25 transition-colors duration-300"}>
          {w}{" "}
        </span>
      ))}
    </p>
  );
}

function MarqueeRow({ items, reverse }: { items: string[]; reverse?: boolean }) {
  const doubled = [...items, ...items];
  return (
    <div className="flex overflow-hidden">
      <div className={`flex shrink-0 items-center gap-8 pr-8 ${reverse ? "animate-marquee-reverse" : "animate-marquee"}`}>
        {doubled.map((t, i) => (
          <span key={i} className="flex shrink-0 items-center gap-8 whitespace-nowrap font-display text-3xl text-cream md:text-4xl">
            {t} <span className="text-gold text-xl" aria-hidden="true">◆</span>
          </span>
        ))}
      </div>
    </div>
  );
}

function Index() {
  const [panel, setPanel] = useState<Panel>(null);

  const book = (where: string, serviceId?: string) => {
    track(`agendar_site:${where}`);
    setPanel({ kind: "book", serviceId });
  };
  const ai = (where: string) => {
    track(`ia:${where}`);
    setPanel({ kind: "ai" });
  };

  return (
    <div className="min-h-screen bg-cream">
      {/* topo */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-5 sm:py-3">
          <a href="#topo" className="flex min-w-0 items-center gap-3 leading-none">
            <img src={PHOTOS.logo} alt="Vanessa Gonçalves — Psiquiatria" className="h-11 w-11 shrink-0 rounded-xl object-cover shadow-card" />
            <span className="min-w-0">
              <span className="block truncate font-display text-lg leading-tight sm:text-2xl">Vanessa Gonçalves</span>
              <span className="hidden text-[9px] uppercase tracking-[0.4em] text-muted-foreground min-[420px]:block">Psiquiatria · {CRM}</span>
            </span>
          </a>
          <nav className="hidden gap-7 text-sm text-muted-foreground lg:flex">
            <a href="#sobre" className="hover:text-foreground">Sobre</a>
            <a href="#como-funciona" className="hover:text-foreground">Como Funciona</a>
            <a href="#duvidas" className="hover:text-foreground">Dúvidas</a>
          </nav>
          <div className="flex items-center gap-2">
            <a href={CLINIC.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram da Dra. Vanessa" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition hover:border-primary hover:text-primary">
              <Instagram className="h-5 w-5" />
            </a>
            <Link to="/admin" className="hidden min-h-8 shrink-0 items-center whitespace-nowrap rounded-full border gold-line px-2.5 py-1.5 text-xs font-medium text-primary transition hover:bg-secondary sm:inline-flex sm:min-h-11 sm:px-4 sm:py-2 sm:text-sm">
              Acesso da Dona
            </Link>
            <button onClick={() => book("topo")} className="shrink-0 whitespace-nowrap rounded-full bg-gold px-3 py-2 text-xs font-semibold text-primary-foreground shadow-gold transition hover:-translate-y-0.5 sm:px-5 sm:py-2.5 sm:text-sm">
              MARCAR CONSULTA
            </button>
          </div>
        </div>
      </header>

      {/* hero cinematográfico */}
      <section id="topo" className="relative overflow-hidden pt-20">
        <HeroVideo poster={PHOTOS.retrato} />
        <div className="absolute inset-0 bg-fade" />
        <div className="relative mx-auto w-full max-w-6xl px-5 pb-16 pt-14 md:pt-24">
          <div className="text-xs uppercase tracking-[0.35em] text-primary-glow animate-rise">Dra. Vanessa Gonçalves · Médica · Residente em Psiquiatria</div>
          <h1 className="mt-4 max-w-3xl text-5xl leading-[1.02] text-cream animate-rise md:text-7xl" style={{ animationDelay: "80ms" }}>
            Você não precisa <em className="text-gold">carregar tudo sozinha</em>.
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-cream/85 animate-rise" style={{ animationDelay: "140ms" }}>
            Psiquiatria com escuta de verdade: um espaço seguro para entender o que você sente e construir, no seu ritmo, uma vida mais leve.
          </p>
          <div className="mt-7 flex flex-wrap gap-2 animate-rise" style={{ animationDelay: "180ms" }}>
            {["Ansiedade", "Depressão", "Escuta terapêutica"].map((t) => (
              <span key={t} className="inline-flex items-center gap-1.5 rounded-full glass px-3 py-1.5 text-xs text-cream sm:text-sm"><Sparkles className="h-4 w-4 text-primary" />{t}</span>
            ))}
          </div>
          <div className="mt-8 grid max-w-2xl gap-3 sm:grid-cols-2 animate-rise" style={{ animationDelay: "220ms" }}>
            <button onClick={() => book("hero")} className="group flex items-center gap-4 rounded-2xl bg-gold p-5 text-left text-primary-foreground shadow-gold transition hover:-translate-y-1">
              <CalendarHeart className="h-7 w-7" />
              <div>
                <div className="font-semibold">Marcar consulta</div>
                <div className="text-sm opacity-80">Online ou presencial · cerca de 50 min</div>
              </div>
            </button>
            <button onClick={() => ai("hero")} className="group flex items-center gap-4 rounded-2xl glass p-5 text-left text-cream transition hover:-translate-y-1 hover:border-primary/50">
              <Sparkles className="h-7 w-7 text-primary transition group-hover:rotate-12" />
              <div>
                <div className="font-semibold">Falar com a Bia</div>
                <div className="text-sm text-cream/70">Nossa assistente te guia em tudo</div>
              </div>
            </button>
          </div>
          <p className="mt-5 flex items-center gap-2 text-sm text-cream/70 animate-rise" style={{ animationDelay: "260ms" }}>
            <Check className="h-4 w-4 text-primary" /> Dra. Vanessa Gonçalves · {CRM}
          </p>
        </div>
      </section>

      {/* sobre a profissional — seção escura */}
      <section id="sobre" className="bg-navy text-cream">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-[0.8fr_1.2fr]">
          <img src={PHOTOS.retrato} alt="Dra. Vanessa Gonçalves, médica residente em Psiquiatria" loading="lazy" className="aspect-[3/4] w-full rounded-[2rem] object-cover object-top shadow-card" />
          <div>
            <div className="text-xs uppercase tracking-[0.4em] text-primary">Sobre mim</div>
            <h2 className="mt-3 text-5xl">Dra. Vanessa Gonçalves</h2>
            <div className="mt-2 text-cream/70">{CLINIC.founderRole}</div>
            <div className="mt-8">
              <ScrollIlluminate text={ABOUT_ILLUMINATED} />
            </div>
            <div className="mt-8 space-y-4 text-lg leading-relaxed text-cream/85">
              <p>A Dra. Vanessa Gonçalves é médica e residente em Psiquiatria. O trabalho dela é escutar pessoas e suas histórias — com atenção ao que permanece em silêncio — e cuidar da saúde mental com ciência e humanidade.</p>
              <p>Ansiedade, depressão, falta de vontade, noites sem dormir: o que você sente tem nome, tem explicação e tem cuidado. A consulta é um espaço seguro para entender tudo isso — sem julgamento e no seu ritmo.</p>
            </div>
            <div className="mt-8 flex flex-wrap gap-3">
              <button onClick={() => book("sobre")} className="rounded-full bg-gold px-7 py-3 text-sm font-semibold text-primary-foreground shadow-gold">Marcar consulta</button>
              <WhatsButton where="sobre">WhatsApp</WhatsButton>
            </div>
          </div>
        </div>
      </section>

      {/* frase de transição */}
      <section className="mx-auto max-w-4xl px-5 py-20 text-center">
        <p className="font-display text-4xl leading-tight md:text-5xl">
          Quando a gente se escuta, <em className="text-gold">tudo começa a fazer mais sentido</em>.
        </p>
      </section>

      {/* quando procurar — marquee escuro */}
      <section className="overflow-hidden bg-navy py-16 text-cream">
        <div className="mx-auto max-w-6xl px-5 pb-10 text-center">
          <div className="text-xs uppercase tracking-[0.4em] text-primary">Quando procurar atendimento?</div>
          <h2 className="mx-auto mt-3 max-w-3xl text-4xl md:text-5xl">Se alguma dessas frases soa familiar, vale conversar</h2>
        </div>
        <div className="space-y-6">
          <MarqueeRow items={MARQUEE_ROW_1} />
          <MarqueeRow items={MARQUEE_ROW_2} reverse />
        </div>
        <p className="mx-auto mt-10 max-w-2xl px-5 text-center text-cream/70">
          Você não precisa esperar “chegar no limite” para buscar ajuda. Quanto antes a gente conversa, mais leve fica o caminho.
        </p>
      </section>

      {/* três pilares */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <SectionTitle eyebrow="O cuidado" title="Como a Dra. Vanessa cuida de você" />
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {PILLARS.map((p) => (
            <article key={p.n} className="rounded-3xl border border-border bg-card p-7 shadow-card transition hover:border-primary/50">
              <div className="font-display text-5xl text-gold">{p.n}</div>
              <h3 className="mt-4 text-3xl leading-tight">{p.title}</h3>
              <p className="mt-3 leading-relaxed text-muted-foreground">{p.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* como funciona — cards empilhados */}
      <section id="como-funciona" className="border-y border-border bg-navy py-20 text-cream">
        <div className="mx-auto max-w-6xl px-5">
          <div className="text-center">
            <div className="text-xs uppercase tracking-[0.4em] text-primary">Como funciona</div>
            <h2 className="mx-auto mt-3 max-w-3xl text-4xl md:text-5xl">Do primeiro oi ao acompanhamento</h2>
            <div className="mx-auto mt-5 h-px w-24 bg-gold" />
          </div>
          <div className="mt-12 space-y-6">
            {STEPS.map((s, i) => (
              <article
                key={s.n}
                className="sticky rounded-3xl border border-cream/15 bg-navy-deep p-8 shadow-card md:p-10"
                style={{ top: `${96 + i * 56}px` }}
              >
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:gap-10">
                  <div className="font-display text-6xl leading-none text-gold md:text-7xl">{s.n}</div>
                  <div>
                    <h3 className="text-3xl md:text-4xl">{s.title}</h3>
                    <p className="mt-3 max-w-2xl leading-relaxed text-cream/75">{s.text}</p>
                    {i === 0 && (
                      <button onClick={() => book("como-funciona")} className="mt-6 rounded-full bg-gold px-7 py-3 text-sm font-semibold text-primary-foreground shadow-gold">Marcar consulta</button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* tipos de consulta */}
      <section id="consultas" className="mx-auto max-w-6xl px-5 py-20">
        <SectionTitle eyebrow="Consultas" title="Escolha o seu primeiro passo" />
        <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">
          Online ou presencial, sempre com o mesmo cuidado. Os valores são informados pela Dra. Vanessa pelo WhatsApp.
        </p>
        <div className="mx-auto mt-10 grid max-w-3xl gap-5 sm:grid-cols-2">
          {SERVICES.map((s) => (
            <article key={s.id} className="group rounded-3xl border border-border bg-card p-7 shadow-card transition hover:border-primary/50">
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-gold/15 text-primary"><CalendarHeart className="h-6 w-6" /></div>
              <h3 className="mt-4 font-display text-3xl leading-tight">{s.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.short}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {s.highlights?.map((h) => (
                  <span key={h} className="rounded-full border gold-line px-3 py-1 text-xs text-primary">{h}</span>
                ))}
              </div>
              <p className="mt-4 text-xs text-muted-foreground">cerca de {dur(s.duration)}</p>
              <button onClick={() => book(`consulta:${s.id}`, s.id)} className="mt-5 w-full rounded-full bg-gold py-3 text-sm font-semibold text-primary-foreground shadow-gold transition hover:-translate-y-0.5">
                Agendar {s.name}
              </button>
            </article>
          ))}
        </div>
      </section>

      {/* consultoria com IA */}
      <section id="consultoria" className="border-t border-border bg-card/40">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <SectionTitle eyebrow="Consultoria com a Bia" title="Com dúvidas? Fale com a Bia." />
          <p className="mx-auto mt-4 max-w-2xl text-center text-muted-foreground">Converse com a assistente da Dra. Vanessa: ela tira suas dúvidas e já deixa sua consulta marcada.</p>
          <div className="mt-10"><BiaConsult onBook={(id) => book("consultoria_ia", id)} /></div>
        </div>
      </section>

      {/* dúvidas frequentes */}
      <section id="duvidas" className="mx-auto max-w-3xl px-5 py-20">
        <SectionTitle eyebrow="Dúvidas frequentes" title="Perguntas que chegam sempre" />
        <Accordion type="multiple" className="mt-10 space-y-3">
          {FAQ.map((f, i) => (
            <AccordionItem key={i} value={`faq-${i}`} className="rounded-2xl border border-border bg-card px-5 shadow-card">
              <AccordionTrigger className="py-5 text-left font-display text-2xl hover:no-underline">
                {f.q}
              </AccordionTrigger>
              <AccordionContent className="pb-5 leading-relaxed text-muted-foreground">{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* CTA final */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="overflow-hidden rounded-[2rem] bg-navy text-cream shadow-card">
          <div className="grid items-center gap-10 p-8 md:grid-cols-[0.9fr_1.1fr] md:p-12">
            <img src={PHOTOS.retrato} alt="Dra. Vanessa Gonçalves" loading="lazy" className="aspect-[4/3] w-full rounded-3xl object-cover object-top" />
            <div>
              <div className="text-xs uppercase tracking-[0.4em] text-primary">Pronta para começar?</div>
              <h2 className="mt-3 text-4xl leading-tight md:text-5xl">O primeiro passo é uma conversa.</h2>
              <p className="mt-4 leading-relaxed text-cream/75">Marque sua consulta ou chama a Dra. Vanessa no WhatsApp. Sem compromisso, sem julgamento — só uma conversa para você se sentir ouvida.</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button onClick={() => book("cta-final")} className="rounded-full bg-gold px-7 py-3 text-sm font-semibold text-primary-foreground shadow-gold">Marcar consulta</button>
                <WhatsButton where="cta-final">WhatsApp</WhatsButton>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* rodapé */}
      <footer className="bg-navy-deep py-12 text-cream">
        <div className="mx-auto max-w-6xl px-5">
          <div className="flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
            <div className="flex items-center gap-3">
              <img src={PHOTOS.logo} alt="Vanessa Gonçalves — Psiquiatria" className="h-14 w-14 rounded-2xl object-cover" />
              <div>
                <div className="font-display text-2xl leading-tight">Vanessa Gonçalves</div>
                <div className="text-xs uppercase tracking-[0.3em] text-cream/60">Psiquiatria · {CRM}</div>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <a href={CLINIC.instagram} target="_blank" rel="noopener noreferrer" onClick={() => track("instagram:rodape")} className="inline-flex items-center gap-2 rounded-full border border-cream/30 px-5 py-2.5 text-sm text-cream transition hover:border-primary hover:text-primary">
                <Instagram className="h-4 w-4" /> @{INSTAGRAM_HANDLE}
              </a>
              <a href={waLink(WA_TEXT)} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp:rodape")} className="inline-flex items-center gap-2 rounded-full border border-cream/30 px-5 py-2.5 text-sm text-cream transition hover:border-primary hover:text-primary">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </div>
          </div>
          <div className="mt-8 rounded-2xl border border-gold/30 bg-gold/10 p-5 text-sm leading-relaxed text-cream/85">
            <b className="text-gold">Se você está em crise agora:</b> ligue 188 (CVV — Centro de Valorização da Vida, 24 horas, gratuito e sigiloso) ou 192 (SAMU). Você não precisa passar por isso sozinha.
          </div>
          <div className="mt-8 flex flex-col gap-2 border-t border-cream/10 pt-6 text-xs text-cream/50 sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} Dra. Vanessa Gonçalves · {CRM} · Todos os direitos reservados.</span>
            <Link to="/admin" className="text-primary hover:underline">Acesso da Dona</Link>
          </div>
        </div>
      </footer>

      {/* botões flutuantes */}
      {!panel && (
        <div className="fixed bottom-5 right-5 z-30 flex flex-col items-end gap-2">
          <a href={waLink(WA_TEXT)} target="_blank" rel="noopener noreferrer" onClick={() => track("whatsapp:flutuante")} aria-label="Falar pelo WhatsApp" className="grid h-14 w-14 place-items-center rounded-full bg-success text-primary-foreground shadow-card transition hover:scale-105">
            <MessageCircle className="h-6 w-6" />
          </a>
          <button onClick={() => ai("flutuante")} className="flex items-center gap-2 rounded-full bg-gold px-5 py-4 font-semibold text-primary-foreground shadow-gold transition hover:scale-105">
            <Sparkles className="h-5 w-5" /> Falar com a Bia
          </button>
        </div>
      )}

      {panel && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-overlay/60 backdrop-blur-sm sm:items-center" onClick={() => setPanel(null)}>
          <div onClick={(e) => e.stopPropagation()} className="relative flex h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-border bg-card shadow-card animate-rise sm:h-[86vh] sm:rounded-3xl">
            <button onClick={() => setPanel(null)} className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full glass" aria-label="Fechar"><X className="h-4 w-4" /></button>
            <div className={panel.kind === "ai" ? "min-h-0 flex-1" : "hidden"}><AiChat /></div>
            {panel.kind === "book" && <BookingWizard initialServiceId={panel.serviceId} onClose={() => setPanel(null)} />}
          </div>
        </div>
      )}
    </div>
  );
}

function SectionTitle({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div className="text-center">
      <div className="text-xs uppercase tracking-[0.4em] text-primary">{eyebrow}</div>
      <h2 className="mx-auto mt-3 max-w-3xl text-4xl md:text-5xl">{title}</h2>
      <div className="mx-auto mt-5 h-px w-24 bg-gold" />
    </div>
  );
}

function WhatsButton({ where, children }: { where: string; children: React.ReactNode }) {
  return (
    <a href={waLink(WA_TEXT)} target="_blank" rel="noopener noreferrer" onClick={() => track(`whatsapp:${where}`)} className="inline-flex items-center gap-2 rounded-full border border-success/50 px-6 py-3 text-sm font-medium text-success transition hover:bg-success hover:text-primary-foreground">
      <MessageCircle className="h-4 w-4" /> {children}
    </a>
  );
}
