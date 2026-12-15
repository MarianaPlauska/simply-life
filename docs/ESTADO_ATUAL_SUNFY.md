# Estado Atual do SunFy

Documento de referência consolidado a partir do código real do repositório (`apps/mobile`, `packages/shared`, `packages/ui-tokens`, `api/` e `supabase/`), substituindo descrições antigas que já não refletem o produto.

- **Produção Web/PWA:** `https://simply-life.vercel.app`
- **App Mobile / Tablet:** Expo SDK 52 (`apps/mobile`), React Native `0.76.9`, Expo Router 4, EAS Updates (`preview`, runtime `1.2.1`), com adaptação nativa para **Galaxy Tab S10 (16:10)** via `layoutDaTela` (`packages/shared/src/screenLayout.ts`).
- **Banco e Backend:** Supabase (PostgreSQL + Auth + RLS) + rotas serverless Node.js em `api/` na Vercel.

> **O que foi descartado do contexto antigo:** menções a backend Python/FastAPI, *glassmorphism*, sombras pesadas, painéis futuristas de IA, sprints antigos superados e telas da Home antiga hoje fora das rotas (listadas em `docs/MAPA_DE_FUNCIONALIDADES.md` em "Fora da tela").

---

## 1. Identidade Visual e Contrato Técnico (O Que Vale Hoje)

Fonte de verdade: `DESIGN.md`, `packages/ui-tokens/src/colors.ts` e o gate executável `npm run lint:design` (`scripts/lint-anti-slop.mjs`).

- **Paleta:** 60% superfície em verde petróleo (`#081214` / `#0D1B1E` / `#122428` / `#172D32` no escuro; `#F5F7F7` / `#FFFFFF` no claro), 30% texto neutro (`#EFF5F6` / `#A3B7BC`), 10% coral (`#E86A4A` / `#F38D72`) reservado a botão primário, aba/dia ativo e atraso real.
- **Visual nativo (referência: app do Itaú):** superfície plana, divisórias `1px` (`#1E353B`), poucas palavras, dados diretos, sem sensação de caixas/cards cercando cada seção, sem *pill soup*, sem gradientes em botões/títulos, sem sombras pesadas e **zero emojis**.
- **Tipografia e números:** `Lexend` na interface, `tabular-nums` obrigatório em datas, horas, contadores e valores monetários.
- **Ícones:** Phosphor (`phosphor-react-native`), `regular` no estado pendente e `fill` no concluído, monocromáticos (sem fundos coloridos atrás de ícones e sem `duotone`/`sparkles` de IA).
- **Lógica local e determinística:** `packages/shared/src/entryParse.ts` (app) e `api/_lib/entradaExterna.js` (parceiros/Orbis) interpretam texto, datas, horários, períodos explícitos, recorrências e valores em centavos inteiros **sem rede e sem modelo de IA**. IA só entra em ações explícitas e opcionais (ex.: botão discreto `Organizar texto` no Dump, nunca automático).

---

## 2. Visão do Produto (O Que Faz Hoje, Onde Vive e Onde Ainda Diverge)

### 2.1 Início (`/(tabs)` → `apps/mobile/src/components/inicio/InicioScreen.tsx`)
- **O que faz hoje:**
  - Cabeçalho com data civil + clima (`HomeWeatherChip`), atalho Juntos (`CircleCornerButton`) e avatar do menu Conta (sem lupa e sem `+` duplicado no celular).
  - Saudação + linha curta determinística do AXEL (`InicioExtras.tsx` + `shared/axelFala.ts`).
  - `Amanhã` (`PlanoDaNoite`, a partir das 21h) em bloco plano com ações textuais `Planejar amanhã` (coral) e `Agora não`.
  - `Atrasado` (se houver) e `Hoje` (`feitas/total` + até 3 próximas), com checkbox `48×48`, ícone discreto de **excluir tarefa** (`trash`, sem box) + barra plana `Desfazer` por 6s, e link discreto `N próximas` quando `Hoje` está vazio e há tarefas futuras.
  - Check-in de **Humor** em 2 passos: toca na face para selecionar, abre campo opcional `Quer anotar algo? (opcional)` e confirma em `Salvar` (sem sumir no primeiro toque).
  - **Água** (`AguaRapida`): gotas clicáveis, contador com volume real em `tabular-nums` e seletor compacto de meta + **ml por copo** (`200`, `250`, `300`, `500 ml` ou personalizado) sincronizado com Saúde > Hidratação.
  - Faixa plana `Elo · Nível · Prêmios` (`EloResumo`) ligando para `/ofensiva` (já enxuta com abas sublinhadas e `PersonalDivisionCard` plano), `/desbloqueios` e `/colecao`.
  - Em tablet/desktop (`>= 720 dp` úteis): segunda coluna (`LadoDoDia.tsx`) com Carga da semana, Nota de hoje e tarefas `De fora` (apps parceiros).
- **Status visual:** alinhado ao contrato nativo.

### 2.2 Tarefas (`/(tabs)/kanban` → `app/(tabs)/kanban.tsx`)
- **O que faz hoje:**
  - Primeiro nível: **Dia**, **Kanban**, **Meu Mundo**; **Mais** agrupa Gantt, Pastas, Filtros e Relatórios.
  - **Dia (`tarefas/TarefasCalma.tsx`):** Abertas/Concluídas, régua de dias (`KanbanDateStrip`), seção **Contas** com checkbox interativo `48×48` (`billsOnIso` + `toggleBillPaid`, alternando entre aberta e `checkmark-circle` `fill`, registrando pagamento e estornando no extrato/saldo ao desfazer), recorrência semanal (`RRULE` via `taskOccurrence.ts`), timer `mm:ss` (`DUR:`), checklist expansível na linha e `Nota deste dia`.
  - **Kanban (`kanban/DueBucketColumns.tsx`, `web/WebBoardColumns.tsx`):** colunas por prazo, status ou agenda; replanejamento local (`boardReplanner.ts`).
  - **Meu Mundo (`mundo/MeuMundoPane.tsx`, `shared/meuMundo.ts`):** grade unificando blocos (`blocos`/`bloco_marcas`), tarefas com `dataVencimento` e agendas externas só leitura (Google, `.ics`, calendário do aparelho).
  - **Tablet paisagem / desktop (`>= 880 dp`):** lista + detalhe lateral (`TarefaPainel.tsx`).
- **Onde ainda diverge / tem excesso visual:**
  - `MundoBlocoSheet.tsx` usa 12 `<Chip>`s e ícone `sparkles-outline` no botão `Preencher`.
  - `KanbanOrchestratorBar.tsx`, `BoardReplanToast.tsx` e `WebBoardActions.tsx` ainda usam ícones `sparkles`/`sparkles-outline`.
  - `TaskDetailEditor.tsx`, `TaskWaitPanel.tsx` e `TaskPeopleEditor.tsx` ainda concentram vários `<Card>`/`<Chip>`.
  - `TarefasCalma.tsx` ainda usa o seletor segmentado `Abertas | Concluídas` com fundo preenchido (aceitável, mas pode evoluir para abas sublinhadas como `ofensiva.tsx`).

### 2.3 Saúde (`/(tabs)/saude` → `app/(tabs)/saude.tsx`)
- **O que faz hoje:**
  - Sub-abas: **Diário**, **Hoje**, **Cuidados** (Hidratação, Alimentação, Sono, Academia, Medicamentos) e **Apoio**.
  - **Apoio (`HealthApoioTab.tsx`, `HealthApoioDesk.tsx`, `CrisisSupportCard.tsx`, `HealthCalmSection.tsx`, `CalmExerciseList.tsx`, `HealthFocusSection.tsx`, `HealthNeuroFocusPanel.tsx`):** totalmente limpo para layout plano com divisórias `1px`, ícones Phosphor monocromáticos (`regular`), sem cards escuros, sem *pill soup* e sem textos terapêuticos longos (`Ligar 188`, `Site do CVV`, guias curtos, `Vibração no ritmo`, `Sessão de foco`, `Exercícios de TCC`, `Meu jeito de funcionar`, `Apoio para foco / TDAH` e `Como o dia aparece` em abas sublinhadas).
- **Onde ainda diverge / tem excesso visual:**
  - `HealthTodayTab.tsx`: o check-in de humor ainda salva direto no primeiro toque (diferente do fluxo em 2 passos da Início), e o resumo de água mostra apenas `copos` sem o volume em `ml`/`L`.
  - `HealthTodayTab.tsx` / `HealthCuidadosTab.tsx` ainda usam `GroupedList` em algumas seções; `SleepPanel.tsx` e componentes de treino (`WorkoutExerciseCard`, `WorkoutSessionItem`, `ExercisePickerSheet`) ainda mantêm `<Card>`/`<Chip>`.

### 2.4 Carteira (`/(tabs)/financeiro` → `app/(tabs)/financeiro.tsx`)
- **O que faz hoje:**
  - Sub-abas: **Carteira** (`FinanceHomeTab`), **Extrato** (`FinanceMovimentosTab`), **Contas** (`FinanceContasTab`: conta, cartões, a pagar, fixas) e **Análise** (`FinanceAnaliseTab`).
  - **Saldo da conta (`FinanceBalancePanel.tsx`):** bloco plano sobre o fundo petróleo com divisória `1px`, ações textuais sem box `Ajustar` e `Recomeçar o mês` (com confirmação destrutiva), e atalhos planos `Anotar gasto` e `Anotar entrada` em `FinanceHomeTab.tsx`.
  - Suporte a **gasto sem valor definido (`valor = 0`)** na criação, edição (`FinanceTxEditSheet.tsx`) e exibição (`Sem valor` no extrato e últimos lançamentos), além de sugestão opcional por histórico em `GastoForm.tsx`.
- **Onde ainda diverge / tem excesso visual:**
  - `FinanceAnaliseTab.tsx:84` ainda usa ícone `sparkles` em uma sub-aba.
  - `FinanceCardsHub.tsx`, `FinanceContasTab.tsx`, `BudgetRuleCard.tsx`, `FinanceForecastCards.tsx` e `FinanceCoachCards.tsx` ainda têm uso intenso de `<Card>`/`<Chip>` e textos descritivos mais longos.
  - `FinanceHomeTab.tsx` no desktop ainda usa `<Panel>` e botões `PrimaryButton` agrupados no cabeçalho.
  - `CreditCardVisual.tsx` e `FinanceCardForm.tsx` usam `LinearGradient` (estética de cartão físico; verificar se mantém como exceção intencional).

### 2.5 Captura `+` e Dump (`NovaEntradaSheet.tsx`, `GastoForm.tsx`, `CaptureSheet.tsx`)
- **O que faz hoje:**
  - No celular, o `+` vive **apenas** na barra inferior (`TabBarWithFab.tsx`), nunca duplicado nos cabeçalhos; em tablet/desktop (sem barra inferior), fica no cabeçalho.
  - Folha única `NovaEntradaSheet.tsx` com abas contextuais (`Dump`, `Tarefa`, `Gasto`, `Nota`).
  - **Parser local (`packages/shared/src/entryParse.ts`):**
    - Quebra automaticamente por `\n`, `. `, `; ` e listas com vírgulas/`e` (preservando decimais como `8,00` e `1.250,40`).
    - Reconhece intenção de compra/pagamento (`Tarefa + Gasto` no Dump, com campo inline opcional `R$ 0` por linha) sem bloquear salvamento quando não há valor.
    - Nunca inventa horário quando não há hora nem período explícito; reconhece períodos explícitos (`de manhã` 09:00, `à tarde` 15:00, `no fim do dia` 18:00, `à noite` 20:00); horário explícito já passado hoje vai automaticamente para amanhã.
  - Botão textual discreto `Organizar texto` (`lib/dumpOrganizeApi.ts` → `POST /api/axel/classify-dump`) só executa sob clique explícito do usuário.
- **Onde ainda diverge:**
  - `CaptureSheet.tsx` (estúdio legado aberto por botões internos da Carteira e "Nova tarefa" no desktop) e `TaskPromptComposer.tsx` ainda exibem `sparkles-outline` / `sparkles`.

### 2.6 Integração Orbis → SunFy (`POST /api/webhooks/ingest` + `Configurações → Apps`)
- **O que faz hoje:**
  - Em `Configurações → Apps` (`apps/mobile/app/configuracoes.tsx`), a usuária copia o `user_id` e gera o segredo único via RPC `rotate_webhook_secret()` (hash SHA-256 salvo em `user_webhook_secrets`).
  - `POST /api/webhooks/ingest` valida `Authorization: Bearer` + `X-Webhook-Signature` (HMAC-SHA256), normaliza via `api/_lib/entradaExterna.js` (determinístico, sem IA) e grava em `tarefas_unificadas` com `origem = "orbis"` e `external_ref = "orbis:<id>"`.
  - **Limitação real atual:** criar e deduplicar funcionam, mas **atualizar tarefa existente pelo mesmo `external_ref` (upsert) ainda não funciona** (retorna `duplicate: true` sem dar `UPDATE`). Detalhes completos em `docs/VALIDACAO_ORBIS_SUNFY.md`.

---

## 3. Arquitetura Real

```text
apps/mobile (Expo 52 · RN 0.76 · Expo Router 4 · Web/PWA + Android/iOS + Tab S10)
  ├── app/                     Rotas (tabs: index, kanban, saude, financeiro + telas modais/detalhe)
  ├── src/components/          UI por domínio (inicio, tarefas, captura, health, finance, mundo, kanban, streak, rewards)
  ├── src/store/               46 stores Zustand (principal: dataStore.ts; prefsStore, duePaidStore, meuMundoStore, etc.)
  └── src/lib/sync/            Clientes Supabase direto (tasks.ts, finance.ts, blocos.ts, humor.ts, financeMeta.ts)

packages/
  ├── shared/                  Lógica pura 100% testada em Vitest (27 arquivos, 604 testes)
  │   ├── entryParse.ts        Parser local de captura/Dump (datas, horas, períodos, listas, valores)
  │   ├── dates.ts             Datas civis locais + parseTaskDueTimestamp / formatTaskDueTimestamp
  │   ├── dayFocus.ts          Contas do dia (billsOnIso, billsDueOnIso, findBillPaymentTxId)
  │   ├── meuMundo.ts          Blocos, recorrência, conflitos, fitFlexiveis
  │   ├── taskOccurrence.ts    Recorrência semanal RRULE na aba Dia
  │   ├── elo.ts               Ofensiva gentil com 1 descanso semanal
  │   └── finance*.ts          Saldo disponível, cartões, projeção, importação
  └── ui-tokens/               Tokens de cor/espaçamento/tipografia (escuro/claro)

api/ (Vercel Serverless · Node ESM)
  ├── webhooks/[name].js       ingest (Orbis/parceiros), m2m, push-*
  ├── axel/[action].js         classify-dump (opcional sob clique), briefings/legado
  ├── cron/[job].js            daily (único agendado no Hobby: 0 9 * * * UTC) + push-bills, push-health, push-blocos, weekly-digest
  └── integrations/[p]/[a].js  Google Calendar OAuth, iCal (.ics), Gmail sync/IMAP
```

### Fluxo Real de Dados e Persistência
1. **App ↔ Supabase (direto com RLS):** `dataStore.ts` lê e grava `tarefas_unificadas`, `subtarefas`, `despesas`, `contas_fixas`, `contas_a_pagar`, `humor`, `habitos` e `medicamentos`.
2. **Offline-first e proteção contra corrida:** `addTask` faz inserção otimista, persiste no cache offline (`writeOffline`) e enfileira `t.id` em `offlineQueue` **antes** de chamar `createTarefa`, evitando que um `refreshAll` paralelo descarte tarefas recém-criadas.
3. **Datas e horários (`TIMESTAMPTZ`):** `tarefas_unificadas.data_vencimento` é `TIMESTAMPTZ`. `formatTaskDueTimestamp` envia `YYYY-MM-DD` quando sem hora e `YYYY-MM-DDTHH:MM:00±HH:MM` (com offset local) quando há hora; `parseTaskDueTimestamp` trata meia-noite UTC (`00:00:00Z` / `+00:00` / `+00`) como `horaMinutos: null`, eliminando o bug de `21:00` em `UTC-3`.
4. **Parceiros externos → Supabase:** Orbis envia `POST /api/webhooks/ingest` → `resolveWebhookAuth` valida Bearer + HMAC → `entradaExterna.js` normaliza → `supabaseAdmin` grava em `tarefas_unificadas` → aparece no SunFy no próximo `refreshAll`.

---

## 4. Pendências Reais e Próximos Passos

### P1 — Evolução da Integração Orbis → SunFy (base: `docs/VALIDACAO_ORBIS_SUNFY.md`)
1. **Suporte a atualização (`upsert`) por `external_ref`:** alterar `gravar()` em `api/_lib/handlers/webhooks/ingest.js` para executar `UPDATE` em `tarefas_unificadas` quando `external_ref` já existir (atualizando `titulo`, `descricao`, `notas_locais`, `prioridade`, `score_urgencia`, `data_vencimento`, `estimativa_minutos`, preservando `status` se já concluída) e retornar `updated: true`.
2. **Offset de fuso no `data_vencimento` gravado pelo `ingest`:** hoje `api/_lib/entradaExterna.js` grava `"YYYY-MM-DDTHH:MM:00"` sem offset em coluna `TIMESTAMPTZ` (o Postgres assume UTC, deslocando 3h no Brasil ao ler com `new Date`). Incluir o offset do `timezone` informado (ex.: `-03:00` para `America/Sao_Paulo`).
3. **Prioridades em inglês e raw body no HMAC:** aceitar opcionalmente `"high"`/`"medium"`/`"low"` em `prioridadeNumero()`, e avaliar leitura de raw body stream na Vercel para o HMAC não quebrar se o cliente enviar JSON identado.

### P2 — Reorganização do Meu Mundo (base: `docs/MEU_MUNDO.md`)
1. **Unificar as janelas de horário (hoje existem 5 faixas divergentes no código):**
   - `meuMundo.ts` `freeSlots`: `06:00–23:00`
   - `meuMundo.ts` `nextFreeSlot` / `fitFlexiveis`: `08:00–22:00`
   - `meuMundo.ts` `resumoDoDia`: `08:00–21:00`
   - `visualDay.ts`: `08:00–21:30`
   - `workReports.ts` (`agendaLoad`): `08:00–18:00`
   - Definir uma fonte única de janela configurável (ou janela de trabalho vs. janela do dia claramente separadas e coerentes).
2. **Projetar tarefas recorrentes (`RRULE`) na grade do Meu Mundo:** hoje `tarefaComoBloco` / `agendaDoPeriodo` só usa `dataVencimento` única; integrar `taskOccurrence.ts` para a série semanal aparecer na grade da semana.
3. **Resolver conflitos entre horários fixos:** hoje o botão `Ajeitar` some quando não há blocos flexíveis, mesmo havendo choque entre dois blocos fixos; oferecer escolha direta na grade (mover um dos fixos para o próximo vão livre ou manter ambos).
4. **Unificar experiência de criação e clareza de duração:** explicar/mostrar discretamente os 30 min padrão de tarefas sem estimativa e simplificar o excesso de `<Chip>`s em `MundoBlocoSheet.tsx`.

### P3 — Limpeza Visual Final (Restante de Boxes, `sparkles` e `duotone`)
1. **Remover ícones `sparkles` / `sparkles-outline` restantes** em telas ativas: `configuracoes.tsx`, `perfil.tsx` / `perfil.web.tsx`, `ritmo.tsx`, `padroes.tsx`, `FinanceAnaliseTab.tsx`, `MundoBlocoSheet.tsx`, `KanbanOrchestratorBar.tsx`, `BoardReplanToast.tsx`, `WebBoardActions.tsx`, `CaptureSheet.tsx`, `TaskPromptComposer.tsx`.
2. **Trocar `weight="duotone"` por `regular`/`fill`** em `SpendGuardHost.tsx` e `ConfirmDialogHost.tsx`.
3. **Achatar telas secundárias com muitos `<Card>` / `<Chip>`:** `configuracoes.tsx` (7), `FinanceCardsHub.tsx` (7), `FinanceContasTab.tsx` (4), `BudgetRuleCard.tsx` (3), `TaskDetailEditor.tsx` (7), `TaskWaitPanel.tsx` (8), `MundoBlocoSheet.tsx` (12).

### P4 — Bugs Reais e Lacunas Encontradas na Auditoria
1. **Humor e Água em `Saúde > Hoje` (`HealthTodayTab.tsx`):** humor ainda salva no primeiro toque sem campo opcional de anotação (divergindo da Início e da regra do `DESIGN.md`); resumo de água ainda não mostra volume real (`ml`/`L`).
2. **Push de blocos no servidor (`api/_lib/handlers/cron/push-blocos.js`):** o `vercel.json` agenda apenas `GET /api/cron/daily` (`0 9 * * *` UTC, limite do plano Hobby) e `daily.js` não invoca `push-blocos.js`. Hoje, lembretes de blocos do Meu Mundo dependem só de notificações locais no aparelho (`expo-notifications`, janela de 7 dias / ~40 avisos) e não disparam na Web sem cron externo a cada 5 min.
3. **Sincronização de docs legados:** manter `DESIGN.md` e `docs/MAPA_DE_FUNCIONALIDADES.md` alinhados a este documento (ex.: `+` removido do cabeçalho no celular, modo Dump com `Tarefa + Gasto`, `billsOnIso` + `toggleBillPaid` nas Contas do Dia).
