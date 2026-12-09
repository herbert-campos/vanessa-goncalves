# AGENTS.md — Dra. Vanessa Gonçalves

Site próprio (standalone, contratado) da Dra. Vanessa Gonçalves, copiado do
sistema da Leila Miranda (`~/workspace/leila-system/`) e rebrandeado
completamente. NÃO foi publicado no Lovable nem criado repo no GitHub — a
entrega é o código em `~/workspace/vanessa-system/` + o ZIP
`~/workspace/vanessa-system.zip`, pronto para importação no Lovable.
Publicar em Lovable → Publicar alterações; nunca gastar créditos em edições por IA.

## Dados (fonte — não inventar)
- Fonte de dados: Instagram @vanessagoncalves.psiq (bio, CRM, temas públicos)
  + informações confirmadas pelo Herbert em 09/12/2026.
- Dra. Vanessa Gonçalves, Médica · Residente em Psiquiatria, CRM-SP 275.643.
  WhatsApp +55 37 99801-9906 (wa.me/5537998019906). Instagram
  `vanessagoncalves.psiq` (sem "@"). Indicada pela "Dri".
- Temas do trabalho dela: ansiedade, ansiedade antecipatória, depressão /
  anedonia, escuta terapêutica, autenticidade.
- **NÃO se sabe (não inventar):** cidade do consultório, modalidade
  (online/presencial/both), endereço, horários, valores. Cidade/endereço são
  `null` em `src/lib/salon.ts` (`CLINIC.city`, `CLINIC.address`).
- **Sem preços no site nem na Bia.** Todos os serviços têm `price: 0`;
  `priceFor` sempre devolve 0; a Bia NUNCA informa valores — orienta a falar
  com a Dra. Vanessa pelo WhatsApp.
- **Sem depoimentos:** não há nenhum real — a seção foi omitida.
- Paleta: creme #f7f3ea + azul-marinho #0a1430 + dourado #d9b98a. Modelo
  CLARO (referência Camila Egypto), NÃO o modelo dark dos salões.
- Hero: `public/vanessa-psicologia.mp4` — cópia de
  `~/workspace/your_files/Video-Vanessa-Psicologia.mp4` (1280×720, 10s, h264,
  SEM trilha de áudio; atmosfera de consultório — poltrona verde, luz dourada,
  livros e plantas; NÃO é o vídeo do rosto dela). Autoplay/loop/mudo, com o
  retrato por baixo se o vídeo falhar.
- Fotos: `src/assets/vanessa/` — `retrato.webp` (retrato restaurado: sorriso,
  cabelo escuro ondulado, blazer verde, fundo escuro) e `logo.webp` (monograma
  "VG" entrelaçado branco + dourado sobre azul-marinho).

## Architecture
- Dados da clínica, consultas e perguntas vivem só em `src/lib/salon.ts`
  (`SERVICES`, `VANESSA_QUESTIONS`, `SERVICE_DURATIONS`, `OPEN_DAYS`,
  `OPEN_START_MIN`, `OPEN_END_MIN`, `CONSULT_DURATION_MIN`); o prompt da Bia
  é gerado a partir dele (`clinicKnowledge()`) para site e assistente nunca
  discordarem.
- **Sem preços (diferença da Leila).** Bookings gravam `price: 0`
  (`p_price: 0` no wizard e `price: 0` na Bia). Sem Mercado Pago, sem depósito.
- AI receptionist streams from `src/routes/api/chat.ts` (Google Gemini,
  model `gemini-3.5-flash-lite`, key from `GEMINI_API_KEY_VANESSA` only — never
  fall back to another key; missing key returns "IA não configurada") com
  server tools que leem slots e inserem bookings. **A CHAVE AINDA NÃO EXISTE**
  — será criada depois com o Herbert (verificação em duas etapas, precisa do
  toque dele no celular). Nunca afirmar que a Bia funciona.
- **Regras de segurança da Bia (nunca flexibilizar):** NÃO diagnostica, NÃO
  interpreta sintomas, NÃO prescreve nem sugere medicamentos/doses, NÃO diz o
  que a pessoa "tem". Diante de sinal de risco (vontade de se machucar, de
  tirar a própria vida, ou de estar em perigo), acolhe sem julgar e orienta
  ajuda IMEDIATA: CVV 188 (24h, gratuito) e SAMU 192. O rodapé do site traz o
  mesmo aviso de crise.
- **Sem upload de foto:** a psiquiatria não precisa de foto — `PhotoPicker`,
  `ServiceShowcase`, `PriceNote` e `src/lib/upload.ts` foram removidos. O
  bucket `vanessa-photos` existe só por compatibilidade com o conjunto de
  migrações; o painel mantém a galeria de fotos como estado vazio (nunca
  recebe foto). O wizard tem 4 passos (consulta → modalidade → data/hora →
  dados); o motivo é campo livre opcional ("Motivo da consulta").
- Anamnesis questions use `when` + `visibleQuestions` — nunca hardcode
  perguntas ou regras em componentes.
- Button-click metrics go to `cta_clicks` via `src/lib/track.ts` and store only a
  button id + timestamp (no personal data).
- Admin actions (list, status change, delete, signed photo URLs) are server functions
  in `src/lib/admin.functions.ts` that verify the admin role before using the admin client.
- Availability comes from real bookings + agenda blocks via the `busy_slots(date)`
  DB function (times + durations only, no personal data); `slotsFor(date, busy, duration)`
  blocks overlaps — never fake/random availability. Grade: seg–sex, inícios de
  30 em 30 min das 9h às 17h30 (último início antes do fechamento às 18h).
  **A grade é PLACEHOLDER — confirmar dias/horários com a Vanessa.**
- Client ranking and "away" lists are computed in `src/lib/clients.ts` from bookings
  grouped by normalized phone; keep that logic pure and covered by `src/test/clients.test.ts`.
- Background video keeps a static photo underneath and reveals only decoded frames;
  failure, blocked autoplay and reduced motion must leave the photo visible.
- Background video stays mounted and preloaded; passive capture gesture listeners
  synchronously retry muted inline playback even with pending autoplay, alongside
  visibility return and a bounded timer, to recover mobile playback without controls.
- Interações da referência (Camila Egypto): marquee de duas fileiras em
  direções opostas (`animate-marquee` / `animate-marquee-reverse` em
  `src/styles.css`), cards de "Como funciona" em sticky-stacking
  (`top: 96px + i*56px`), texto do "Sobre mim" que ilumina palavra por palavra
  ao rolar (`ScrollIlluminate` + `illuminatedCount`, testado em
  `src/test/clinic.test.ts`), FAQ sanfona (Radix `Accordion` type multiple),
  botão flutuante de WhatsApp.
- The Supabase migration set in `supabase/migrations/` is COMPLETE for a fresh
  project: `20261209000000_vanessa_baseline.sql` creates all tables, the `app_role`
  enum, `busy_slots`/`has_role`, RLS policies and the `vanessa-photos` bucket; the
  waitlist/salon_settings migrations and the Drizzle RLS-tightening migration apply
  on top. Write new additive SQL migrations on top of this set, never rewrite history.
- Sem dados de teste no banco.
- O selo "Edit with Lovable" é configuração do projeto Lovable, NÃO é código:
  após importar o ZIP, desligar em **Settings → Publicação** (como na Thaís).

## Verificação (09/12/2026)
- Vitest: **57/57** em 8 arquivos (clinic 10, sameday 6, review 5, waitlist 9,
  clients 7, forecast 10, hero-video 9, app-routing 1).
- tsc: **14 erros, conjunto idêntico ao baseline da Leila** (nenhum erro novo).
- Build (`bun run build`): passou.
- Smoke test do dev server: home serve com "Vanessa Gonçalves", hero
  "Você não precisa carregar tudo sozinha", CRM-SP 275.643 e
  `vanessa-psicologia.mp4` (HTTP 200, 2.586.533 bytes).

## Pendências (confirmar com a Vanessa / com o Herbert)
- **Chave da Bia (`GEMINI_API_KEY_VANESSA`) pendente** — criar projeto Google
  Cloud próprio + chave restrita com o Herbert (dois fatores: precisa do toque
  dele no celular); salvar o segredo no Lovable; republicar se preciso; testar
  a Bia ao vivo; zerar o agendamento de teste. Sem ela a Bia responde
  "IA não configurada".
- **Cidade do consultório — PENDENTE.** Preencher `CLINIC.city` em
  `src/lib/salon.ts` e o rodapé/seções quando confirmar.
- **Modalidade (online/presencial/both) — PENDENTE.** Hoje a modalidade é uma
  pergunta do fluxo de agendamento (Online ou Presencial); confirmar com a
  Vanessa e, se for só uma, travar o fluxo.
- **Endereço do consultório — PENDENTE.** Preencher `CLINIC.address` +
  `mapsUrl` quando confirmar.
- **Horários (seg–sex 9h–18h) e duração (50 min) são PLACEHOLDERS** —
  confirmar com a Vanessa e ajustar `OPEN_DAYS`/`OPEN_START_MIN`/
  `OPEN_END_MIN`/`CONSULT_DURATION_MIN` em `src/lib/salon.ts`.
- **Valores — PENDENTE.** A Dra. Vanessa informa pelo WhatsApp; nunca
  publicar valores sem ela confirmar.
- **Senha admin:** não existe usuário/senha embutidos no código; criar a conta
  da Dra. Vanessa no Supabase após o deploy (ver README).
- **Badge Lovable:** desligar em Settings → Publicação após importar.
- **Projeto Supabase novo** ainda não criado; `supabase/config.toml` tem
  `project_id = "vanessa-goncalves"` como placeholder.
