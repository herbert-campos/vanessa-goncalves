import retrato from "@/assets/vanessa/retrato.webp";
import logo from "@/assets/vanessa/logo.webp";

/**
 * Dados da Dra. Vanessa Gonçalves — fonte: Instagram @vanessagoncalves.psiq
 * e informações confirmadas pelo Herbert em 09/12/2026.
 *
 * NÃO INVENTAR: cidade, endereço do consultório, horários, valores,
 * depoimentos. O que não está confirmado aqui não existe no site nem na Bia.
 */

/** `when`: a pergunta só aparece se outra resposta estiver entre os valores. */
export type Question = { id: string; label: string; options: string[]; when?: Record<string, string[]> };

type Answers = Record<string, string | null | undefined>;

export type Service = {
  id: string;
  name: string;
  category: string;
  short: string;
  highlights?: string[];
  image: string;
  duration: number; // minutos (base) — PLACEHOLDER: confirmar com a Vanessa
  price: number; // sempre 0: a Dra. Vanessa NÃO publica valores — nunca exibir preço
  questions?: Question[];
  askPhoto?: boolean;
  /** Foto obrigatória conforme as respostas. */
  photoRequired?: (a: Answers) => boolean;
};

export const WHATSAPP_NUMBER = "5537998019906";
export const WHATSAPP_URL = `https://wa.me/${WHATSAPP_NUMBER}`;
export const INSTAGRAM_HANDLE = "vanessagoncalves.psiq";
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}`;
export const CRM = "CRM-SP 275.643";

export const CLINIC = {
  name: "Dra. Vanessa Gonçalves",
  concept: "Cuidado em saúde mental com escuta, ciência e humanidade.",
  /** Cidade do consultório — PENDENTE (não inventar). */
  city: null as string | null,
  founder: "Dra. Vanessa Gonçalves",
  founderRole: "Médica · Residente em Psiquiatria — CRM-SP 275.643",
  /** Endereço do consultório — PENDENTE (não inventar). */
  address: null as string | null,
  mapsUrl: null as string | null,
  whatsapp: WHATSAPP_URL,
  instagram: INSTAGRAM_URL,
  team: [{ name: "Dra. Vanessa Gonçalves", role: "Médica · Residente em Psiquiatria — CRM-SP 275.643" }],
};

/**
 * Grade de agendamento — PLACEHOLDER: confirmar dias e horários com a
 * Vanessa/Herbert. A grade precisa existir para o agendamento funcionar;
 * estes valores são uma suposição de consultório (seg–sex, 9h–18h) e NÃO
 * são dados confirmados. Não exibir como fato no site nem na Bia.
 */
export const OPEN_DAYS = [1, 2, 3, 4, 5]; // segunda a sexta
export const OPEN_START_MIN = 9 * 60; // 9h
export const OPEN_END_MIN = 18 * 60; // 18h
/** Duração da consulta (min) — PLACEHOLDER: confirmar com a Vanessa. */
export const CONSULT_DURATION_MIN = 50;

/** Durações por tipo de consulta (min) — PLACEHOLDER: confirmar com a Vanessa. */
export const SERVICE_DURATIONS: Record<string, number> = {
  "primeira-consulta": CONSULT_DURATION_MIN,
  retorno: CONSULT_DURATION_MIN,
};

/* ---------- Perguntas (VANESSA_QUESTIONS) ---------- */
/** Cada pergunta lista os serviços em que aparece. O assistente e o agendamento usam esta lista. */
export type VanessaQuestion = Question & { services: string[] };

export const VANESSA_QUESTIONS: VanessaQuestion[] = [
  {
    id: "modalidade",
    label: "Como você prefere a consulta: online ou presencial?",
    options: ["Online", "Presencial"],
    services: ["primeira-consulta", "retorno"],
  },
];

function questionsFor(serviceId: string): Question[] {
  return VANESSA_QUESTIONS.filter((q) => q.services.includes(serviceId)).map(({ services: _s, ...q }) => q);
}

/** Rótulos legíveis das respostas para a ficha da paciente. */
export const ANSWER_LABELS: Record<string, string> = {
  modalidade: "Modalidade",
};

export const CATEGORIES = ["Consulta"] as const;

export const SERVICES: Service[] = [
  {
    id: "primeira-consulta",
    name: "Primeira consulta",
    category: "Consulta",
    short:
      "O primeiro encontro: uma conversa sem pressa para a Dra. Vanessa conhecer você, a sua história e o que te traz — com escuta de verdade, sem julgamento.",
    highlights: ["Escuta sem julgamento", "Sem pressa", "Sigilo garantido"],
    image: retrato,
    duration: SERVICE_DURATIONS["primeira-consulta"]!,
    price: 0,
    questions: questionsFor("primeira-consulta"),
  },
  {
    id: "retorno",
    name: "Consulta de retorno",
    category: "Consulta",
    short:
      "A continuidade do seu cuidado: revisão do tratamento, ajustes e acompanhamento da sua evolução, no seu ritmo.",
    highlights: ["Continuidade do cuidado", "Revisão e ajustes", "No seu ritmo"],
    image: retrato,
    duration: SERVICE_DURATIONS["retorno"]!,
    price: 0,
    questions: questionsFor("retorno"),
  },
];

/** Perguntas visíveis para as respostas atuais. */
export function visibleQuestions(s: Service, a: Answers) {
  return (s.questions ?? []).filter((q) => !q.when || Object.entries(q.when).every(([k, v]) => v.includes(a[k] ?? "")));
}

/** Mantém só as respostas das perguntas visíveis. */
export function cleanAnswers(s: Service, a: Record<string, string>) {
  const ids = new Set(visibleQuestions(s, a).map((q) => q.id));
  return Object.fromEntries(Object.entries(a).filter(([k]) => ids.has(k)));
}

export const PHOTOS = {
  retrato,
  logo,
  dona: retrato,
};

/** Sugestões iniciais do chat da Bia. */
export const VANESSA_STARTERS = [
  "Quero marcar uma primeira consulta",
  "Quero marcar uma consulta de retorno",
  "A consulta pode ser online?",
  "Falar com a Dra. Vanessa",
];

/** Preço do serviço — sempre 0: a Dra. Vanessa não publica valores. */
export function priceFor(s: Service, _answers?: Answers | string | null) {
  return { price: 0, duration: s.duration };
}

export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
export const dur = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m}min`);

/** Link do WhatsApp da Dra. Vanessa, com mensagem pronta opcional. */
export function waLink(text?: string) {
  return text ? `${WHATSAPP_URL}?text=${encodeURIComponent(text)}` : WHATSAPP_URL;
}

/** Hora atual no fuso do consultório (Brasília), como Date com campos locais. */
export function clinicNow(base = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(base).map((x) => [x.type, x.value]),
  );
  return new Date(Number(p["year"]), Number(p["month"]) - 1, Number(p["day"]), Number(p["hour"]), Number(p["minute"]));
}

/** Próximos dias com agenda (segunda a sexta — PLACEHOLDER). */
export function nextOpenDays(count = 10, now = clinicNow()) {
  const days: Date[] = [];
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  // Hoje entra se for dia de atendimento e ainda houver horário livre.
  if (OPEN_DAYS.includes(d.getDay()) && slotsFor(d, [], 30, now).some((s) => s.free)) days.push(new Date(d));
  while (days.length < count) {
    d.setDate(d.getDate() + 1);
    if (OPEN_DAYS.includes(d.getDay())) days.push(new Date(d));
  }
  return days;
}

/** Horário já reservado (pedido não cancelado). */
export type Busy = { time: string; duration: number };

const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
};

/**
 * Horários do dia (seg–sex, 9h–18h — PLACEHOLDER): inícios de 30 em 30 min,
 * das 9h às 17h30 (último início que cabe antes do fechamento às 18h).
 * Todos ficam livres, exceto os que colidem com um atendimento já reservado
 * (considerando a duração de ambos).
 */
export function slotsFor(date: Date, busy: Busy[] = [], duration = 30, now = clinicNow()) {
  const isToday = isoDate(date) === isoDate(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const out: { time: string; free: boolean }[] = [];
  for (let start = OPEN_START_MIN; start + 30 <= OPEN_END_MIN; start += 30) {
    const time = `${String(Math.floor(start / 60)).padStart(2, "0")}:${start % 60 ? "30" : "00"}`;
    const e = start + Math.max(30, duration);
    const clash = busy.some((b) => {
      const bs = toMin(b.time);
      return start < bs + Math.max(30, b.duration) && bs < e;
    });
    const past = isToday && start <= nowMin;
    out.push({ time, free: !clash && !past });
  }
  return out;
}

export const isoDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function clinicKnowledge() {
  const svc = SERVICES.map((s) => {
    const q = s.questions?.map((x) => `${x.id} — ${x.label}: ${x.options.join(" / ")}`).join("; ");
    return `- [${s.category}] ${s.name} [id: ${s.id}] — ${s.short} Duração ~${dur(s.duration)}. Valor: NÃO PUBLICADO — a Dra. Vanessa informa os valores pelo WhatsApp; nunca informe valores. Perguntas (respostas com estes ids e textos exatos): ${q ?? "nenhuma"}.`;
  }).join("\n");
  return `CONSULTÓRIO: ${CLINIC.name} — ${CLINIC.concept}
Profissional: ${CLINIC.founder}, ${CLINIC.founderRole}.
Instagram: @${INSTAGRAM_HANDLE}. WhatsApp: ${WHATSAPP_NUMBER} (${WHATSAPP_URL}).
Temas do trabalho dela: ansiedade, ansiedade antecipatória, depressão, falta de vontade (anedonia), escuta terapêutica, autenticidade.
Sobre: A Dra. Vanessa Gonçalves é médica e residente em Psiquiatria (${CRM}). O trabalho dela é escutar pessoas e suas histórias — com atenção ao que permanece em silêncio — e cuidar da saúde mental com ciência e humanidade.
CONSULTAS (sem valores publicados — NUNCA informe valores; a Dra. Vanessa informa pelo WhatsApp):
${svc}
Informações que você NÃO tem (não invente): cidade, endereço do consultório, horários fixos, valores, depoimentos, promoções, formas de pagamento. Para isso, oriente a falar com a Dra. Vanessa pelo WhatsApp.`;
}
