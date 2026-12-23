# Mapa de funcionalidades

Inventário do que existe no código do SunFy e onde cada coisa aparece. Serve para nada ficar órfão: se uma função sai de uma tela, ela continua listada aqui com o caminho que sobrou.

Legenda da coluna "Visível":

- **Aba**: está numa das cinco abas (Início, Tarefas, Saúde, Carteira, Diário).
- **Menu**: abre pelo avatar da Início (menu Conta) ou pela barra lateral no computador.
- **Dentro**: só se chega a partir de outra tela (link, botão ou aviso).
- **Escondida**: o código existe, mas nenhuma tela leva até ela hoje.

Rotas são as de `apps/mobile/app`. Componentes ficam em `apps/mobile/src/components`. Lógica pura fica em `packages/shared/src`.

---

## Abas

| Aba | Rota | Componente principal |
| --- | --- | --- |
| Início | `/(tabs)` | `inicio/InicioScreen.tsx` |
| Tarefas | `/(tabs)/kanban` | `app/(tabs)/kanban.tsx` |
| Saúde | `/(tabs)/saude` | `app/(tabs)/saude.tsx` |
| Carteira | `/(tabs)/financeiro` | `app/(tabs)/financeiro.tsx` |
| Diário | `/(tabs)/diario` | `app/(tabs)/diario.tsx` |

Celular: barra inferior com as cinco abas e o `+` no meio, entre Tarefas e Saúde (`TabBarWithFab.tsx`). Tablet e computador: barra lateral (`layout/DesktopSidebar.tsx`). Abaixo das abas, a barra lateral tem as ferramentas do celular sempre à vista, com 44px de toque: Nova entrada (o mesmo + da aba aberta), Despejar (abre a `NovaEntradaSheet` no Dump) e Buscar (`GlobalSearchModal`, também em Ctrl/Cmd+K no navegador). No navegador do computador, o topo é `layout/WebTopNav.tsx`.

---

## Diário

Aba própria, separada da Início (nada do Diário aparece na Início). Três visões numa linha sublinhada (`SubNavTabs` `line`). Com 720 ou mais de largura útil (tablet deitado e computador), lista à esquerda e editor à direita, separados por divisória de 1px, com o editor em no máximo 680 de largura (`diario/DuasColunas.tsx`).

| Função | Onde está no código | Visível |
| --- | --- | --- |
| Diário: um texto por dia, navegação por data, Salvar, dias anteriores | `diario/DiarioPane.tsx`, `lib/diarioLocal.ts` | Aba (Diário) |
| O texto do dia é o mesmo da "Nota deste dia" em Tarefas > Dia, guardado só no aparelho (`sunfy-day-notes`) | `tarefas/DiaExtras.tsx` (`NotaDoDia`) | Aba (Diário e Tarefas) |
| Checklists: listas marcáveis em texto `- [ ]`, progresso `2/5`, marcados descem, Desmarcar tudo para reutilizar, tirar item | `diario/ChecklistsPane.tsx`, `shared/checklistTexto.ts` | Aba (Diário) |
| Anotações: fixar, seções Fixadas e Outras, busca local, Salvar | `diario/AnotacoesPane.tsx`, `shared/notasBusca.ts` | Aba (Diário) |
| Sem internet: anotações e listas ficam no aparelho (`sunfy-notes-cache-v1`) e sobem quando a conexão volta; criada sem conexão ganha id negativo até subir | `store/notesStore.ts` | Aba (Diário) |
| Busca global abre a lista em Checklists e a nota em Anotações | `shared/globalSearch.ts` | Menu (Buscar) |
| Extrair tarefas e gastos (IA opcional, só ao tocar): manda o texto do dia e só a contagem de tarefas abertas por data (`cargaDoKanban`, sem títulos); a folha de revisão deixa marcar, desmarcar, editar título, data, descrição e valor antes de gravar em Tarefas e Carteira. Sem conta, sem internet ou sem IA: aviso curto, nada muda | `diario/ExtrairDoDiario.tsx`, `diario/TriagemSheet.tsx`, `lib/diarioTriagemApi.ts`, `shared/diarioTriagem.ts` (validação: centavos inteiros positivos, datas ISO, descarte de item malformado), `POST /api/axel/diario-extrair` (`api/_lib/diarioTriagemServer.js`, Groq e Gemini como no Dump) | Aba (Diário) |

A tela antiga `/anotacoes` (com o humor de hoje) continua existindo pelo menu Conta da Início.

---

## Início

| Função | Onde | Visível |
| --- | --- | --- |
| Data, clima, Juntos e avatar (menu Conta) | `InicioScreen.tsx`, `HomeWeatherChip` (`naLinha`), `CircleCornerButton` | Aba. Sem lupa. O `+` fica na barra |
| AXEL: rosto do dia e uma fala curta | `inicio/InicioExtras.tsx` (`AxelLinha`), fala em `shared/axelFala.ts` (`falaDoAxel`), rosto em `play/AxelFaceSun.tsx` | Aba. Toque abre `/seu-axel`; na fala "Hora do remédio" abre Medicamentos |
| Planejar amanhã (a partir das 21h) | `InicioExtras.tsx` (`PlanoDaNoite`) | Aba, só depois da hora do lembrete da noite (`planLogStore.reminder.hour`, padrão 21) |
| Atrasado | `InicioScreen.tsx` | Aba, só quando há atraso |
| Hoje `feitas/total` e as 3 próximas | `InicioScreen.tsx` | Aba. Sem tarefa no dia o bloco some (fica só se houver aviso de compra ou de exclusão) |
| Prioridade do dia (escolhida na noite anterior) | `InicioScreen.tsx`, lê `planLogStore` (`priorityId` do plano de hoje) | Aba. Uma linha no topo do Hoje, sem caixa; toque abre a tarefa |
| Check-in de 1 a 5 | `InicioScreen.tsx` | Aba, até registrar o do dia |
| Água: gotas clicáveis do dia | `InicioExtras.tsx` (`AguaRapida`). O rótulo abre `/cuidado/hidratacao` | Aba, com o módulo Água ligado. Sem caixa de `+1 copo` |
| Elo, nível e prêmios | `InicioExtras.tsx` (`EloResumo`) | Aba, faixa com ícone, sem caixa. Abre `/ofensiva`, `/desbloqueios` e `/colecao` |
| Semana (carga), Nota de hoje, De fora | `inicio/LadoDoDia.tsx` | Aba. Tablet deitado: coluna da direita. Tablet em pé: Semana e Nota abaixo do Elo |
| Passos da tarefa no Hoje | Toque no `1/3` abre os passos na linha (`tarefas/PassosInline.tsx`) | Aba |
| Adiar tarefa (Hoje e Atrasado) | `inicio/AdiarSheet.tsx`, regra em `shared/adiarTarefa.ts` | Aba. Ícone de relógio na linha. Motivo obrigatório (atalhos ou texto); data opcional, sem ela volta em 2 dias. O motivo fica na descrição da tarefa |
| Focar na tarefa (Hoje) | Ícone `Play` na linha da tarefa aberta, chama `lib/openFocus.ts` (`openFocusForTask`) | Aba. Abre `/foco?taskId=` |
| Lembrete local do check-in da manhã | `InicioScreen.tsx` chama `syncMorningCheckInReminder` | Sem tela própria |

Menu Conta (avatar): Apoio do dia, Juntos, Perfil, Configurações, Seu AXEL, Mais do dia, Histórico AXEL, Personalizar Início, Preferências, Relatórios, Meu Mundo, Sua semana, Anotações, Elo, Relatório (PDF), Modo foco, Hábitos, Metas importantes, Saúde, Carteira, tema claro ou escuro e sair.

---

## AXEL

| Função | Onde | Visível |
| --- | --- | --- |
| Girassol (formas, humor do rosto, acessório) | `AxelSun.tsx`, `play/AxelFaceSun.tsx` | Início, Saúde, Login (prévia) e Seu AXEL |
| Fala curta da Início | `shared/axelFala.ts` | Aba (Início) |
| Seu AXEL: forma, acessório, como te chama | `/seu-axel` | Menu e toque no AXEL da Início |
| Guarda-roupa do AXEL | `play/AxelWardrobe.tsx` | Dentro de `/seu-axel` |
| Histórico de briefings e decisões | `/axel/historico` | Menu |
| Faixa do AXEL em Saúde | `health/HealthAxelStrip.tsx` | Aba (Saúde) |
| "Ajeitar" do quadro (replanejamento) | `kanban/KanbanOrchestratorBar.tsx`, `shared/boardReplanner.ts` | Tarefas, em Mais |
| Histórico de decisões do quadro | `kanban/KanbanDecisionLogSheet.tsx` | Tarefas, Mais, Relatórios |
| Desfazer replanejamento | `kanban/BoardReplanToast.tsx` | Aviso depois de ajeitar |

O AXEL não usa modelo na Início, na captura nem no `ingest`. Telas antigas que ainda falam com servidor de IA (Gmail, orquestrador do quadro no servidor) ficam fora desse caminho.

---

## Saúde

| Função | Onde | Visível |
| --- | --- | --- |
| Diário, Hoje, Cuidados, Apoio | `health/healthNav.ts`, `app/(tabs)/saude.tsx` | Aba |
| Água: meta, copos, semana | Saúde > Cuidados > Hidratação (`/cuidado/hidratacao` no celular) | Aba e atalho da Início |
| Alimentação, Sono, Academia, Medicamentos | `/cuidado/[tab]`, `/comida`, `/treino`, `/treino/rotina`, `/treino/sessao`, `/treino/historico`, `/academia/sessao` | Dentro de Saúde |
| Acalmar e exercícios | `/calm/box-breathing`, `/calm/grounding` | Dentro de Saúde > Apoio |
| TCC | `/tcc/thought-record`, `/tcc/behavioral-activation`, `/tcc/gradual-exposure` | Dentro de Saúde > Apoio |
| Protocolo de sobrecarga | `/sobrecarga`, `shared/overloadProtocol.ts` | Dentro de `/apoio` |
| Apoio do dia: energia, burnout, lugares | `/apoio`, `care/CareHomeStrip.tsx` | Menu |
| Modo foco | `/foco`: título, passo da vez e relógio; `Próximo passo` marca a subtarefa (`dataStore.toggleTaskCheck`); `Encerrar` ou fim do relógio abre `timer/FocoFimSheet.tsx` (`Concluí`, `Adiar` com `inicio/AdiarSheet.tsx`, `Mais 10 min` com `focusStore.extend`). Próximo bloco, marcos, corpo, foco em silêncio, tempos e ciclos ficam em `Mais`. Regra em `shared/focoSessao.ts` | Menu, `/apoio` e `Play` nas linhas de tarefa |
| Meu jeito (ajustes de neurodivergência) | `/meu-jeito` | Dentro de Saúde (foco) e do dia visual |
| Padrões do humor | `/padroes` | Dentro de `/mais-do-dia` (`dashboard/LifePatternCard.tsx`) |
| Lugares | `/lugares` | Dentro de `/apoio` |
| Aviso de remédio e check-in | `GET /api/cron/push-health` | Push |
| Botões do aviso de remédio: Feito, Adiar 30 min | categoria `axel-med` em `lib/pushNotifications.native.ts`, `api/_lib/expoPush.js`, `public/push-sw-handler.js` | Push. Conta e humor seguem com Feito e Soneca |

---

## Tarefas

Seletor de primeiro nível no celular e no tablet: **Dia**, **Kanban**, **Meu Mundo**. No computador as mesmas vistas são subitens de Tarefas na barra lateral. O resto fica em **Mais** (ícone de três pontos no cabeçalho).

| Função | Onde | Visível |
| --- | --- | --- |
| `+` da barra, conforme a aba | `TabBarWithFab.tsx`, `shared/capturaFolha.ts` (`modosDaAba`) | Entre Tarefas e Saúde. Início: Despejar, Tarefa, Gasto, Nota. Tarefas: Tarefa e Despejar. Carteira: Gasto. Saúde: Nota. No celular a folha começa em 55% e a alça sobe a 92%. Computador: "Nova tarefa" em `kanban/web/WebKanbanHeader.tsx` |
| Dia: régua de dias, Abertas e Concluídas, calendário para ir a uma data (e Hoje para voltar) | `tarefas/TarefasCalma.tsx`, `kanban/KanbanDateStrip.tsx` | Aba (Dia) |
| Contas a vencer no dia (marcar/desmarcar paga) | `TarefasCalma.tsx`, `shared/billsOnIso`, `dataStore.toggleBillPaid` | Aba (Dia — Abertas e Concluídas) |
| Recorrência semanal (`RRULE`) | `shared/taskOccurrence.ts` | Aba (Dia) |
| Timer `mm:ss` (`DUR:`) | `tarefas/DiaExtras.tsx` (`TimerToque`) | Aba (Dia) |
| Nota deste dia | `DiaExtras.tsx` (`NotaDoDia`) | Aba (Dia) |
| Link ou imagem do item | `tarefas/ContextoDoItem.tsx` | Detalhe e painel lateral |
| Checklist: progresso `2/4` | `TarefasCalma.tsx`, `kanban/KanbanTaskRow.tsx`, `kanban/web/WebBoardColumns.tsx` | Aba (Dia e Kanban) |
| Checklist: marcar, criar e remover subtarefas | Toque no `2/4` abre as subtarefas na própria linha. Campo `Adicionar subtarefa` com botão `+` ou Enter, e `x` para remover (`tarefas/PassosInline.tsx`, usado na Início, em `TarefasCalma.tsx`, `TarefaPainel.tsx` e no topo de `app/task/[id].tsx`) | Aba e detalhe |
| Subtarefas na criação | `+ Subtarefa` na aba Tarefa da folha do `+` (`captura/NovaEntradaSheet.tsx`). Enter cria a próxima linha | Folha do + |
| Lista com detalhe ao lado | `TarefaPainel.tsx`, regra em `shared/screenLayout.ts` | Tablet deitado e computador |
| Duas colunas na Carteira e na Saúde | `finance/FinanceHomeTab.tsx` (saldo, lançamentos), `health/diary/HealthDiaryStudio.tsx` (registro, padrões e histórico) | Tablet deitado. A tela gira em tempo real (`app.json` `orientation: default`) |
| Kanban: colunas por prazo, status (A fazer, Fazendo, Feito) ou agenda. No tablet as colunas dividem a largura útil ao lado da barra lateral (mín. 260 cada); só as que não cabem vão para a rolagem lateral | `kanban/DueBucketColumns.tsx`, `kanban/web/WebBoardColumns.tsx` | Aba (Kanban) |
| Carga da agenda no Kanban | `kanban/reports/AgendaLoadPane.tsx`, `shared/workReports.ts` (`agendaLoad`) | Aba (Kanban, modo agenda) |
| Mover de coluna ou de dia | `kanban/MoveStatusSheet.tsx`, `kanban/MoveTaskSheet.tsx` | Toque longo no Kanban |
| Evoluir tarefa (passos, espera, timer, pessoas) | `kanban/TaskEvolveSheet.tsx`, `TaskWaitPanel.tsx`, `TaskTimerPanel.tsx`, `TaskPeopleEditor.tsx` | Toque no cartão do Kanban |
| Focar na tarefa (Kanban) | Ícone `Play` em `kanban/FocarBotao.tsx` (`KanbanTaskRow.tsx`, `KanbanDayTaskCard.tsx`) e em `kanban/web/WebKanbanRow.tsx` (`onFocar`) e `WebBoardColumns.tsx` | Aba (Kanban e Dia), só em tarefa aberta |
| Detalhe da tarefa | `/task/[id]` | Toque no título (celular) |
| Meu Mundo: blocos, rotinas, agendas de fora, conflito, Ajeitar | `mundo/MeuMundoPane.tsx`, `shared/meuMundo.ts` | Aba (Meu Mundo). Rota antiga `/calendario` |
| Concluídas | `TarefasCalma.tsx` (modo concluídas) | Aba (Dia) e Mais |
| Gantt | `kanban/KanbanGanttPane.tsx` | Mais |
| Pastas | `kanban/KanbanFoldersPane.tsx`, `/pasta/[id]` | Mais |
| Filtros | `kanban/KanbanListPane.tsx` | Mais |
| Relatórios: Semana, Esperas, Desempenho, Visão geral, Timeline, Ritmo | `kanban/reports/*`, `KanbanReportsPane.tsx`, `KanbanOverviewPane.tsx`, `KanbanTimelinePane.tsx` | Mais |
| Carga da semana (Tranquila, Pede atenção, Pesada) | `/relatorios`, `shared/integrations/parceiros.ts` (`cargaDaSemana`) | Menu e Início (tela larga) |
| Hábitos | `/habitos` | Menu |
| Ritmo e dia visual | `/ritmo`, `rhythm/VisualDayCard.tsx` | Dentro (plano de hoje) |
| Sua semana | `/semana` | Menu |
| Anotações (busca local, fixar com alfinete, seção Fixadas no topo) | `/anotacoes`, `shared/notasBusca.ts` | Menu |
| Relatório em PDF | `/relatorio` | Menu |

### Duração de tarefa

Toda conta de tempo usa `minutosDaTarefa` (`shared/tasks.ts`): a estimativa da tarefa quando existe e 30 minutos só quando não há estimativa. Isso vale para o Meu Mundo (`tarefaComoBloco`), a carga do dia (`agendaLoad`), o plano da noite (`eveningPlan.ts`), o replanejador (`boardReplanner.ts`), o dia visual (`visualDay.ts`), o orquestrador local (`taskOrchestrator.ts`) e o "De fora" (`parceiros.ts`). Teste em `__tests__/duracaoTarefa.test.ts`.

---

## Planejamento das 21h

| Função | Onde | Visível |
| --- | --- | --- |
| Pergunta "O que entra amanhã?" com quantas já estão marcadas | `InicioExtras.tsx` (`PlanoDaNoite`) | Início, a partir da hora do lembrete (padrão 21h). "Agora não" esconde até o dia seguinte |
| Fechamento do dia em 3 passos | `/planejar-amanha`, `shared/eveningPlan.ts`, teste em `__tests__/fechamentoDoDia.test.ts` | Início (21h) e Mais do dia |
| 1. O que ficou de hoje: `Amanhã`, `Semana` (próxima segunda, `proximaSegundaIso`), `Depois`, `Feito`, `Soltar` e `Tudo para amanhã`. Humor, energia, cabeça e preocupação em `Como estou` (fechado) | `/planejar-amanha` passo 1 | Ações de texto, sem pílulas |
| 2. Gastos de hoje: lista e total em centavos (`shared/finance.ts`, `gastosDoDia`). `Faltou algum?` abre o `+` em Gasto (`captureStore.openCapture('expense')`) | `/planejar-amanha` passo 2 | Sem gasto: "Nenhum gasto hoje." |
| 3. 1 prioridade de amanhã: escolher entre as de amanhã (`candidatosPrioridade`, `escolherPrioridade`) ou escrever uma (cria a tarefa para amanhã). Modo do dia, medidor, "Deixar mais leve", "Se sobrar energia", "Depois", editor de horários, "Mais alguma coisa para amanhã?" e Seu mundo amanhã ficam em `Plano de amanhã` (fechado) | `/planejar-amanha` passo 3, `plan/TomorrowPlanEditor.tsx` | Gravada em `planLogStore` (`PlanRecord.priorityId`, só no aparelho) e primeiro em `essentialIds` (`daily_plans`) |
| Prioridade no aviso das 8:30 | `scheduleMorningFirstStep` com o título e o primeiro passo da prioridade | Só com o lembrete da noite ligado |
| Lembrete da noite no aparelho | `planLogStore.reminder`, `scheduleEveningPlanReminder` em `lib/pushNotifications.native.ts` | Ligado em `/planejar-amanha` |
| Plano de hoje (essenciais e primeiro passo) | `rhythm/DayPlanHomeCard.tsx` | Dentro de `/mais-do-dia` |

---

## ELO, níveis, prêmios, ofensiva e burnout

| Função | Onde | Visível |
| --- | --- | --- |
| Resumo: Elo (dias), Nível, Prêmios (moedas) | `InicioExtras.tsx` (`EloResumo`) | Aba (Início) |
| Elo: semana, histórico, recorde, descanso | `/ofensiva`, `hooks/useElo.ts`, `shared/elo.ts` | Início e Menu |
| Níveis e desbloqueios | `/desbloqueios`, `shared` (`UNLOCKS`, `unlocksAtLevel`) | Início (Nível) |
| Álbum e prêmios | `/colecao` | Início (Prêmios). Cartas abre daqui |
| Cartas | `/cartas` | Dentro de `/colecao` |
| XP e moedas | `store/gamificationStore.ts` | Somam sozinhos ao concluir |
| Recompensa ao concluir | `rewards/TaskRewardToast.tsx` | Aviso |
| Ligas | `/ligas`, `/ligas/[id]`, `/liga/[code]` | Dentro de `/juntos` |
| Metas compartilhadas | `/metas`, `/metas/[id]`, `/metas/nova`, `/meta/[code]` | Dentro de `/ofensiva` e `/juntos` |
| Juntos e amigos | `/juntos`, `/amigos`, `/parceiro/[code]`, `/join/[code]` | Início (atalho ao lado do avatar), menu Conta e `/apoio` |
| Modo burnout (3 ou 7 dias que não quebram o Elo) | `shared/burnoutMode.ts`, `care/CareHomeStrip.tsx`, `store/careExtrasStore.ts` | Dentro de `/apoio` |

---

## Carteira

| Função | Onde | Visível |
| --- | --- | --- |
| Carteira, Extrato, Contas, Análise | `finance/financeNav.ts`, `app/(tabs)/financeiro.tsx` | Aba |
| Extrato: Hoje, Lista, Planilha, Pastas | `MOVIMENTOS_SUB_TABS` | Aba |
| Saldo: Ajustar e Recomeçar o mês | `finance/FinanceBalancePanel.tsx` | Aba (Recomeçar o mês fica dentro de Ajustar) |
| Contas: conta, cartões, a pagar, fixas | `CONTAS_SUB_TABS`, `/financas/[secao]` | Aba |
| Metas de guardar | Análise > Metas | Aba, com o módulo Metas |
| Contas a vencer no dia | Tarefas > Dia, seção Contas | Aba (Tarefas) |
| Aviso de boleto | `GET /api/cron/push-bills` | Push |

---

## Captura (`+`)

| Função | Onde | Visível |
| --- | --- | --- |
| Folha: Despejar, Tarefa, Gasto ou Nota | `captura/NovaEntradaSheet.tsx`, `captura/GastoForm.tsx`, `shared/entryParse.ts`, `shared/capturaFolha.ts` | `+` da Início. Tarefas só Tarefa e Despejar. Carteira e a aba Gasto: valor, categoria, pasta, marcador, limite e, no ícone de opções, Horas extras e próximo salário (janela à parte) |
| Compras do Dump viram subtarefas ("passar no mercado, comprar queijo, banana") | `shared/entryParse.ts` (`parseDespejo`, `montarDespejo`), `captura/NovaEntradaSheet.tsx` | Dump. Setas na linha juntam no item de cima ou soltam |
| Lançamento longo da Carteira | `CaptureSheet.tsx`, `CaptureExpenseFields.tsx` | Continua nos botões de dentro da Carteira que pedem o estúdio. Ordem: tipo, descrição e valor, data, categoria, pagamento, repetir, contas fixas, pasta. Horas extras e próximo salário abrem em janela à parte (`LinhaHorasExtras`) e seguem em Contas > Salário |
| Leitura do texto (hora, data, recorrência, valor, link) | `shared/entryParse.ts` | Sem modelo |
| Estúdio de tarefa (formulário longo) | `CaptureSheet.tsx`, `CaptureTaskForm.tsx` | Botão "Nova tarefa" no computador |
| Lembrete "lembrar às 18h" | `lib/pushNotifications.native.ts` | Aviso local |
| Botões do aviso de tarefa: Feito, Adiar (amanhã, mesma hora) | categoria `tarefa-acoes` em `lib/pushNotifications.native.ts`, `hooks/usePushBootstrap.ts`, `shared/adiarTarefa.ts` (`adiarParaAmanha`) | Aviso local, sem abrir o app. Feito conclui a tarefa; Adiar move o aviso para amanhã e a tarefa que vence até hoje também |

---

## Integrações externas

| Função | Onde | Visível |
| --- | --- | --- |
| Vínculo: status, segredo (aparece uma vez), origens | `/configuracoes`, aba Apps | Menu |
| Entrada de parceiros (Orbis e outros) | `POST /api/webhooks/ingest`, `api/_lib/entradaExterna.js`, `api/_lib/projectTag.js` | Sem tela. Tarefas aparecem no Dia, no Kanban e em De fora |
| Fila sem data | `POST /api/webhooks/m2m` | Sem tela |
| Origens conhecidas e resumo por origem | `shared/integrations/parceiros.ts` | Configurações e Início (tela larga) |
| Gmail | Tarefas > Mais > Relatórios > Sincronizar Gmail | Mais (só com conta) |
| Agendas de fora (Google, iCal, celular) | `/agenda`, `store/calendarStore.ts` | Dentro de Configurações, Kanban (modo agenda), Saúde > Diário e Meu jeito |
| Detalhes do contrato | `O SUNFY-ORBIS.md`, `docs/SISTEMA_E_INTEGRACOES.md` | Documentação |

O `ingest` e tudo o que ele importa não chama modelo. `npm run lint:design` segue os imports do `ingest` e falha se algum arquivo do caminho citar Groq, Gemini, OpenAI ou Anthropic.

## Orquestrador entre áreas (Ondas 1 a 4)

Tudo abaixo é determinístico (sem IA) e fica no aparelho. Regras em `packages/shared/src`.

| Recurso | Onde | Observação |
| --- | --- | --- |
| Capacidade do dia + "Deixar só o essencial / Adiar N" | `evaluateDayCapacity` (`dayCapacity.ts`), Início | Cruza sono, humor, dose pendente e fase do ciclo (se ligada). Adia para amanhã o que não é essencial. |
| Fala do AXEL com dose pendente e capacidade | `axelFala.ts` | Uma frase curta, sem tom de cobrança. |
| Compra concluída → "Registrar valor" | Início e Tarefas (`detectPurchaseTask`) | Abre o Gasto com o texto da tarefa já preenchido. |
| Remédios: SOS, estoque, custo e alerta de reposição | `medicamentos.ts`, `medicamentosSchedule.ts`, `MedicamentosPanel` | Estoque e custo ficam em `healthExtrasStore`. |
| Sinais físicos (dor, energia, sintomas) | `healthSignals.ts`, Saúde > Diário ("No corpo hoje") | Texto que se marca: um toque leve, dois forte, três tira. Cruzam com o sono e o humor em `lifePatterns.ts`. |
| Ciclo (opt-in) | `cycleTracker.ts`, `CyclePanel` | Desligado por padrão. Liga pela linha "Ciclo" no Diário. |
| Relatório para consulta | `healthDoctorReport.ts` | Resumo de remédios, sinais e sono para levar ao médico. |
| Recorrência elástica "a cada N dias" | `taskOccurrence.ts`, marca `INTERVALO_DIAS:` | Próxima ocorrência conta a partir da conclusão. Chip "A cada Nd" na captura. |
| Janela única de agenda | `meuMundo.ts` (`MUNDO_JANELA_PADRAO`) | Usada em Ajeitar agenda e em Sua semana. |
| Contas, VR/VA e transferências | `financeAccounts.ts`, Carteira > Conta | Transferência liga as duas pontas por `transferPairId`. |
| Divisão de gastos ("A receber") | `finance.ts`, `financeExtrasStore` | Campo "Dividir com" no Gasto, 50/50 em um toque, "Marcar recebido". |
| Importar extrato (.OFX, .CSV, Pix) | `ofxParse.ts`, `pixReceiptParse.ts`, `FinanceCsvPanel` | Pix lido de 1 toque no Gasto ("Preencher do comprovante"). |
| Memória de categoria por estabelecimento | `merchantMemory.ts` | Sugere a categoria no Gasto e na importação. |
| Tetos por categoria e despesas anuais | `categoryEnvelopes.ts`, `FinancePlanningPanel` | Provisão mensal das despesas anuais entra na projeção. |
| Projeção do mês e SpendGuard contextual | `financeProjection.ts`, `purchaseCheck.ts`, `SpendGuardHost` | Em dia de pouca reserva sugere guardar por 24h. |
| Busca global | `globalSearch.ts`, `GlobalSearchModal`, Cmd/Ctrl+K e botão na barra web | Tarefas, Carteira, notas e humor. Também no menu Conta do Início. Nota fixada vem primeiro e abre direto em `/anotacoes?nota=ID`. |
| Rotina passo a passo | `/rotina-play`, `playableRoutine.ts`, `/habitos` | Cronômetro por passo, "Termina por volta de HH:MM", pausar, pular, +2 min. |
| Sua semana com Carteira e Saúde | `/semana` | Valor seguro por dia, média de sono, doses de hoje e um padrão detectado. |
| Widget Android | `widget/SunFyWidget.tsx`, `widgetTaskHandler.tsx` | Mostra valor seguro por dia e remédios pendentes. Humor com números, sem emoji. |

---

## Conta e sistema

| Função | Onde | Visível |
| --- | --- | --- |
| Login, cadastro, convidado | `/login`, `auth/LoginForm.tsx`, `auth/LoginBrandPanel.tsx` | Entrada |
| Recuperar senha, MFA | `/reset-password`, `auth/MfaEnrollPanel.tsx` | Dentro do login |
| Primeira configuração | `/setup` | Primeira entrada |
| Perfil | `/perfil` | Menu |
| Preferências (módulos, metas, alertas) | `/preferencias` | Menu |
| Personalizar Início | `/personalizar-inicio` | Menu |
| Privacidade e termos | `/privacidade`, `/termos` | Dentro do login |
| Prévia de tokens | `/tokens-preview` | Escondida (ferramenta de design) |
| Inteligência | `/inteligencia` | Escondida: nenhuma tela leva até ela |

---

## Fora da tela (código guardado)

Componentes que nenhuma rota usa desde que a Início nova entrou. O que faziam foi para outro lugar, conforme a coluna da direita.

| Componente | O que fazia | Onde a função está hoje |
| --- | --- | --- |
| `dashboard/HomeWaterProgressCard.tsx`, `WaterBottleMark.tsx` | Card de água na Home antiga | `AguaRapida` na Início e Saúde > Hidratação |
| `play/HomeXpBar.tsx` | Nível e barra de XP ao lado do avatar | `EloResumo` na Início e `/desbloqueios` |
| `play/HomePlay.tsx` | Gaveta com carta, coleção, missões, baú | `/colecao` (com atalho para `/cartas`) |
| `play/HabitQuest.tsx`, `AdventureHud.tsx`, `AdventureStage.tsx` | Missões e caminho do dia | `/habitos` |
| `dashboard/HomeMorningRitual.tsx` | Ritual da manhã | Check-in da Início e lembrete da manhã |
| `dashboard/HomeNowCard.tsx`, `HomeDayList.tsx`, `HomeTodayDashboard.tsx`, `HomeKpiSquares.tsx` | Agora, lista do dia e números da Home antiga | Hoje `feitas/total` e Atrasado na Início |
| `dashboard/HomeQuickActions.tsx`, `HomeMetricShortcuts.tsx` | Atalhos na Home | Menu Conta |
| `dashboard/HomeSearchBar.tsx` | Campo de busca da Home antiga | Fora da Início. O componente continua no código |
| `dashboard/HomeSearchButton.tsx` | Lupa da Home | Saiu do cabeçalho da Início. Continua só nas telas antigas de `HomeFitnessHero` |
| `dashboard/HomeWeatherChip.tsx` | Clima | Linha da data na Início (`14 dez · 26°`) |
| `dashboard/HomeFitnessHero.tsx`, `HomeDesktopStage.tsx`, `web/WebHomeDash.tsx`, `web/WebHomeBlocks.tsx` | Home antiga no computador | `InicioScreen` em duas colunas |
| `dashboard/MoodWeekReportCard.tsx` | Relatório de humor de domingo | Saúde > Diário |
| `kanban/KanbanDonePane.tsx`, `web/WebDonePane.tsx` | Aba Feitas antiga | Dia > Concluídas |
| `social/CircleCornerButton.tsx` | Atalho Juntos ao lado do perfil | Topo da Início, menu Conta e `/apoio` |

Para conferir de novo: um componente está aqui se nenhum arquivo alcançável a partir de `apps/mobile/app` o importa.
