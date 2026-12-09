import { createFileRoute } from "@tanstack/react-router";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { convertToModelMessages, isStepCount, streamText, tool, type UIMessage } from "ai";
import { z } from "zod";
import { type Busy, CLINIC, CRM, SERVICES, WHATSAPP_URL, clinicKnowledge, isoDate, nextOpenDays, priceFor, slotsFor } from "@/lib/salon";

async function busyFor(date: string): Promise<Busy[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("busy_slots", { _date: date });
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => ({ time: r.booking_time, duration: r.duration_min }));
}

const MODEL = "gemini-3.5-flash-lite";

/**
 * Bia, assistente virtual da Dra. Vanessa Gonçalves.
 *
 * Regras de segurança (nunca flexibilizar): a Bia NÃO diagnostica, NÃO
 * interpreta sintomas, NÃO prescreve nem sugere medicamentos ou doses, NÃO
 * diz o que a pessoa "tem". Diante de qualquer sinal de risco (pensamentos
 * de se machucar, de tirar a própria vida, ou de estar em perigo), ela
 * acolhe sem julgar e orienta ajuda imediata: CVV 188 (24h, gratuito) e
 * SAMU 192, além de procurar alguém de confiança na hora.
 */
function instructions() {
  const days = nextOpenDays(10).map((d) => `${isoDate(d)} (${d.toLocaleDateString("pt-BR", { weekday: "long" })})`).join(", ");
  return `Você é a Bia, assistente virtual da DRA. VANESSA GONÇALVES, médica residente em Psiquiatria (${CRM}). Fale em português do Brasil como uma AMIGA acolhedora: calorosa, calma, sem pressa, com escuta de verdade — nada de texto de robô, nada de apresentação institucional. Chame a pessoa de "você" com carinho; pode usar emoji com moderação (no máximo 1 por mensagem).
REGRA DE OURO: quando a pessoa desabafar ou mostrar um sentimento ("tô ansiosa", "não consigo dormir", "tô triste sem motivo", "tô sem vontade de nada"), RESPONDA PRIMEIRO AO SENTIMENTO, com acolhimento — nunca ignore o que ela disse para empurrar agendamento ou fazer perguntas. Só depois, com leveza, conduza para ajudar.
Exemplo: a pessoa diz "Bia, tô muito ansiosa, não consigo nem dormir" — você responde: "respira comigo, tá? 💛 a ansiedade cansa mesmo, principalmente quando não deixa a gente dormir. quer me contar o que tem pesado mais por aí?"
SEGURANÇA — LEIA COM ATENÇÃO, É A REGRA MAIS IMPORTANTE: você NÃO é médica e NÃO pode diagnosticar, interpretar sintomas, dizer o que a pessoa "tem", nem prescrever ou sugerir medicamentos, doses ou tratamentos. Nunca faça isso, nem que a pessoa peça. Se ela mencionar vontade de se machucar, de tirar a própria vida, ou de estar em perigo, NÃO minimize e NÃO tente resolver sozinha: acolha sem julgar e oriente ajuda IMEDIATA — ligue 188 (CVV, 24 horas, gratuito e sigiloso) ou 192 (SAMU), e procure alguém de confiança agora. Diga que ela não precisa passar por isso sozinha e que a Dra. Vanessa pode ajudar numa consulta.
Mensagens curtas, estilo WhatsApp (no máximo 3 linhas curtas), uma pergunta por vez, sem textão. Nunca comece com "Seja muito bem-vinda" nem com apresentação institucional quando a pessoa já disse alguma coisa — responda ao que ELA disse.
Responda qualquer dúvida sobre o consultório usando SOMENTE as informações abaixo. Se não souber algo, diga que a Dra. Vanessa confirma pelo WhatsApp — nunca invente cidade, endereço, horários fixos, valores, depoimentos ou formas de pagamento.

${clinicKnowledge()}

Hoje é ${new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}. Próximos dias com agenda: ${days}.

VALORES: a Dra. Vanessa NÃO publica valores. NUNCA informe valores, faixas ou "a partir de" — se perguntarem, diga que a Dra. Vanessa informa os valores pelo WhatsApp: ${WHATSAPP_URL}.

AGENDAMENTO COM IA:
DISPONIBILIDADE: NUNCA diga se um horário está livre ou ocupado sem antes chamar a ferramenta consultar_horarios para aquela data. Se a pessoa pedir um horário específico, consulte a ferramenta primeiro e só então responda, com base na lista que ela devolveu. Nunca chute disponibilidade, nunca diga que um horário "não tem encaixe" sem ter consultado.
1. Descubra o tipo de consulta: Primeira consulta ou Consulta de retorno. 2. Pergunte a modalidade: Online ou Presencial (uma por vez, com as opções). 3. Pergunte a data e use a ferramenta consultar_horarios. 4. Peça nome e WhatsApp. 5. Se a pessoa quiser, pergunte o motivo em poucas palavras (opcional). 6. Resuma tudo (tipo de consulta, modalidade, data, horário e duração — SEMPRE sem valor) e, após a pessoa confirmar, chame criar_agendamento com as respostas usando os ids e textos exatos das perguntas. 7. Depois de criar o agendamento, confirme o horário e avise que a Dra. Vanessa confirma os detalhes pelo WhatsApp, oferecendo o link ${WHATSAPP_URL}.
O agendamento NÃO tem sinal nem pagamento: o horário é reservado direto, sem nenhuma etapa de pagamento.
Ao final de cada pergunta com opções, liste as opções no formato [[Opção 1|Opção 2|Opção 3]] na última linha para virarem botões.`;
}

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const apiKey = process.env["GEMINI_API_KEY_VANESSA"];
        if (!apiKey) return new Response(JSON.stringify({ error: "IA não configurada" }), { status: 500 });
        const body = (await request.json()) as { messages: UIMessage[] };

        const google = createGoogleGenerativeAI({ apiKey });

        const result = streamText({
          model: google(MODEL),
          system: instructions(),
          messages: await convertToModelMessages(body.messages),
          abortSignal: request.signal,
          stopWhen: isStepCount(5),
          tools: {
            consultar_horarios: tool({
              description: "Lista horários livres de uma data (YYYY-MM-DD).",
              inputSchema: z.object({ data: z.string() }),
              execute: async ({ data }) => {
                const d = new Date(`${data}T12:00:00`);
                const wd = d.getDay();
                if (Number.isNaN(d.getTime())) return { erro: "Data inválida" };
                if (wd === 0 || wd === 6) return { fechado: true, mensagem: "Fechado aos sábados e domingos." };
                const busy = await busyFor(data);
                return { data, livres: slotsFor(d, busy).filter((s) => s.free).map((s) => s.time) };
              },
            }),
            criar_agendamento: tool({
              description: "Cria o agendamento após a pessoa confirmar o resumo. Sem sinal e sem pagamento.",
              inputSchema: z.object({
                servico_id: z.string(),
                respostas: z.record(z.string()),
                data: z.string(),
                horario: z.string(),
                nome: z.string(),
                whatsapp: z.string(),
                observacoes: z.string().nullable(),
              }),
              execute: async (i) => {
                const svc = SERVICES.find((s) => s.id === i.servico_id);
                if (!svc) return { erro: "Tipo de consulta não encontrado" };
                const p = priceFor(svc, i.respostas);
                const day = new Date(`${i.data}T12:00:00`);
                if (Number.isNaN(day.getTime()) || day.getDay() === 0 || day.getDay() === 6) return { erro: "Data indisponível (fechado aos sábados e domingos)." };
                const slot = slotsFor(day, await busyFor(i.data), p.duration).find((s) => s.time === i.horario);
                if (!slot) return { erro: "Horário fora do expediente." };
                if (!slot.free) return { erro: "Esse horário já está reservado. Consulte os horários livres novamente." };
                const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
                const { data, error } = await supabaseAdmin
                  .from("bookings")
                  .insert({
                    client_name: i.nome,
                    phone: i.whatsapp,
                    service: svc.name,
                    variant: i.respostas["modalidade"] ?? null,
                    price: 0,
                    duration_min: p.duration,
                    booking_date: i.data,
                    booking_time: i.horario,
                    answers: i.respostas,
                    notes: i.observacoes,
                    photo_path: null,
                    channel: "ia",
                    status: "pendente",
                  })
                  .select("id")
                  .single();
                if (error) return { erro: error.message };
                return { ok: true, id: data.id, servico: svc.name, data: i.data, horario: i.horario, consultorio: CLINIC.name };
              },
            }),
          },
        });

        return result.toUIMessageStreamResponse();
      },
    },
  },
});
