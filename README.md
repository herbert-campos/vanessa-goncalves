# Dra. Vanessa Gonçalves — site próprio de psiquiatria

Site contratado da **Dra. Vanessa Gonçalves** (Médica · Residente em Psiquiatria,
CRM-SP 275.643, Instagram @vanessagoncalves.psiq): site + agendamento online +
assistente de IA (Bia) + painel da dona + lista de espera. TanStack Start +
Supabase + Gemini. **Não é prévia nem demonstração.**

- **Visual:** modelo claro da referência (creme/bege + azul-marinho + dourado,
  títulos serifados, botões pill com contorno dourado) — o visual mais caprichado
  até agora, por ordem do Herbert.
- **Hero:** vídeo cinematográfico de atmosfera de psicologia
  (`public/vanessa-psicologia.mp4` — poltrona verde, luz dourada, livros e
  plantas; 1280×720, 10s, mudo, autoplay/loop), com retrato dela por baixo se
  o vídeo falhar.
- **Dona:** Dra. Vanessa Gonçalves (Médica · Residente em Psiquiatria — CRM-SP 275.643)
- **WhatsApp:** +55 37 99801-9906 (wa.me/5537998019906) · **Instagram:** @vanessagoncalves.psiq

## O que o site tem
- Hero cinematográfico + frase forte + CTAs (Marcar consulta / Falar com a Bia).
- Seção "Sobre mim" escura com retrato restaurado e texto que ilumina palavra
  por palavra ao rolar.
- Marquee "Quando procurar atendimento?" (duas fileiras animadas em direções
  opostas, losangos dourados).
- Três pilares numerados + "Como funciona" com três cards grandes em
  sticky-stacking.
- Consultas (Primeira consulta / Consulta de retorno) com agendamento em 4
  passos: consulta → modalidade (Online/Presencial) → data/hora → dados.
  Sem preços — a Dra. Vanessa informa os valores pelo WhatsApp.
- Bia configurada para psiquiatria: escuta primeiro, nunca diagnostica nem
  prescreve; em risco, orienta CVV 188 / SAMU 192. Consulta a agenda antes de
  afirmar disponibilidade.
- FAQ sanfona, CTA final, rodapé com CRM, Instagram, WhatsApp e aviso de crise
  (CVV 188), botão flutuante de WhatsApp.
- **Sem depoimentos:** não há nenhum depoimento real — a seção foi omitida
  (nunca inventar depoimentos de pacientes).

## Dados (fonte — não inventar)
- Fonte: Instagram @vanessagoncalves.psiq (bio, CRM, temas públicos) +
  informações confirmadas pelo Herbert em 09/12/2026.
- Temas do trabalho dela: ansiedade, ansiedade antecipatória, depressão /
  anedonia, escuta terapêutica, autenticidade.
- **NÃO se sabe (não inventar):** cidade do consultório, modalidade
  (online/presencial/both), endereço, horários, valores. Cidade/endereço são
  `null` em `src/lib/salon.ts` (`CLINIC.city`, `CLINIC.address`) — preencher
  quando o Herbert confirmar.
- **Grade de agendamento é PLACEHOLDER:** seg–sex, 9h–18h, consultas de 50 min
  (`OPEN_DAYS`, `OPEN_START_MIN`, `OPEN_END_MIN`, `CONSULT_DURATION_MIN` em
  `src/lib/salon.ts`) — confirmar com a Vanessa/Herbert. A grade precisa
  existir para o agendamento funcionar; não é dado confirmado.

## Rodar local
```bash
bun install
bun run dev        # http://localhost:3000
bun x vitest run   # testes
bun x tsc --noEmit # tipos (baseline: 14 erros pré-existentes, ver AGENTS.md)
bun run build      # build de produção
```

## Deploy (Lovable)
1. Importar o ZIP no Lovable (projeto novo, **sem reutilizar** o de outro
   cliente). Publicar em Lovable → Publicar alterações; nunca gastar créditos
   em edições por IA.
2. Criar o projeto Supabase novo e aplicar o conjunto de migrações em
   `supabase/migrations/` (ver AGENTS.md).
3. Criar a chave Gemini da Bia (ver "Pendências" no AGENTS.md) e salvar o
   segredo `GEMINI_API_KEY_VANESSA` no Lovable.
4. Criar a conta da Dra. Vanessa no Supabase (admin) após o deploy.
5. Desligar o selo "Edit with Lovable" em Settings → Publicação.
6. Testar de ponta a ponta: agendamento pelo wizard, agendamento pela Bia,
   painel da dona, lista de espera — e zerar os dados de teste.
