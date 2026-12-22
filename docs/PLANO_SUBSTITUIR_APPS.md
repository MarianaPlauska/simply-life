# Plano: SunFy substituindo outros apps

Base: levantamento do código em 21/12/2026. Cada item diz o que já existe, o que falta e quais arquivos mudam.
Regras do `sunfy.txt` valem para tudo (sem caixas, sem emoji, Phosphor monocromático, `tabular-nums`, centavos inteiros, nada de IA no núcleo).

Legenda de entrega:
- **OTA** = sai por `eas update`, sem APK novo.
- **APK** = precisa de build nativo novo (biblioteca nativa ou mudança no `app.json`).

---

## 1. Notas e listas (Keep / Apple Notes)

### 1a. Listas reutilizáveis com "Desmarcar tudo" - OTA + migração

**Já existe**
- `apps/mobile/app/anotacoes.tsx`: tipo `lista` na tabela `anotacoes`, mas o conteúdo é texto livre, sem itens marcáveis.
- Subtarefas com `checklist: { id, texto, feito }[]` em tarefas (`packages/shared/src/tasks.ts:15`): mesmo formato serve para a lista.

**Falta / o que mudar**
- `supabase/migrations/087_anotacoes_itens.sql`: coluna `itens jsonb` (`[{id, texto, feito}]`) e `modelo boolean` em `anotacoes`.
- `packages/shared/src/listaModelo.ts` (novo): `desmarcarTudo(itens)`, `marcar(itens, id)`, `textoParaItens(texto)` (uma linha = um item). Teste em `packages/shared/src/__tests__/listaModelo.test.ts`.
- `apps/mobile/src/lib/sync/notes.ts` e `apps/mobile/src/store/notesStore.ts`: ler/gravar `itens` e `modelo`.
- `apps/mobile/app/anotacoes.tsx`: quando `tipo = 'lista'`, mostrar linhas marcáveis (check à esquerda, divisória `1px`), adicionar item no fim e a ação de texto `Desmarcar tudo` no topo da lista. Item marcado desce para o fim, com texto em `#A3B7BC`.

### 1b. Cofre rápido (notas fixadas + busca) - OTA

**Já existe**
- Coluna `fixado` e ordenação `fixado desc` (`notes.ts:23`), mas sem botão para fixar; hoje só aparece um rótulo "Pin".

**Falta / o que mudar**
- `apps/mobile/app/anotacoes.tsx`:
  - campo de busca no topo (filtra título + conteúdo + itens, local, sem servidor);
  - ação `Fixar` / `Desafixar` no editor (ícone `PushPin` Phosphor, `fill` quando fixada);
  - seção `Fixadas` acima das demais, sem caixa, só título de seção e divisória;
  - trocar o rótulo "Pin" pelo ícone.
- Botão `Copiar` no conteúdo da nota fixada (`expo-clipboard`, já vem no Expo; confirmar se está no `package.json`, senão vira APK).
- Senha de Wi-Fi e códigos ficam em texto comum: avisar na própria tela que não é cofre criptografado. Se a usuária quiser criptografia, é outro item.

---

## 2. Timer de foco direto na tarefa (Forest / Pomodoro) - OTA

**Já existe**
- `apps/mobile/app/foco.tsx` com `?taskId`, duração vinda de `estimativaMinutos`, botão "Concluir tarefa" e aviso de fim (`scheduleFocusEnd`).
- Entrada só pelo texto "Focar" em `apps/mobile/app/task/[id].tsx:357` e no `TaskEvolveSheet`.
- `AdiarSheet` (`apps/mobile/src/components/inicio/AdiarSheet.tsx`) com motivo e data.

**Falta / o que mudar**
- Ícone `Play` discreto (Phosphor `regular`, área de toque 44px) na linha da tarefa:
  - bloco Hoje em `apps/mobile/src/components/inicio/InicioScreen.tsx`;
  - linhas do Kanban (`apps/mobile/src/components/kanban/`).
  Chama `openFocusForTask()` (`apps/mobile/src/lib/openFocus.ts`).
- `apps/mobile/app/foco.tsx`:
  - tela limpa: título, subtarefa atual e relógio em `tabular-nums`; o resto (próximo, marcos) recolhido;
  - percorrer o `checklist`: ação `Próximo passo` marca a subtarefa atual e mostra a seguinte;
  - ao zerar o relógio (ou ao tocar `Encerrar`), folha com duas ações: `Concluí` (`toggleTaskDone`) e `Adiar` (abre o `AdiarSheet` existente). Uma terceira ação de texto `Mais 10 min`.

---

## 3. Fechamento do dia (Sunsama / Structured) - OTA

**Já existe**
- `apps/mobile/app/planejar-amanha.tsx` com 4 passos (humor, amanhã, plano, pronto), lembrete 20h/21h/22h e `carryOverTasks()` (`packages/shared/src/eveningPlan.ts`) que já empurra tarefas para amanhã/depois.

**Falta / o que mudar**
Não criar tela nova: transformar o fluxo existente em 3 telas planas, mantendo o que já funciona (humor e preocupações continuam, como opção, para não perder funcionalidade).
1. **O que ficou de hoje:** lista das pendentes de hoje com ações de 1 toque `Amanhã` / `Semana` / `Feito` / `Soltar` (já existe `CarryDecision`; falta a opção `Semana` = próxima segunda, em `eveningPlan.ts`) e `Tudo para amanhã`.
2. **Gastos de hoje:** mostrar os lançamentos de hoje e um campo rápido `Faltou algum?` que abre `NovaEntradaSheet` em Gasto (`useCaptureStore.openCapture`). Contagem do dia em `tabular-nums`.
3. **1 prioridade de amanhã:** escolher uma tarefa de amanhã (ou escrever uma). Gravar como prioridade e usá-la no `scheduleMorningFirstStep` das 8:30 e no topo do bloco Hoje.
- Shared: `escolherPrioridade` + campo de prioridade (avaliar coluna `prioridade_dia date` em `tarefas_unificadas` via migração `088`, ou reaproveitar campo existente se houver). Testes em `packages/shared/src/__tests__/`.
- Humor/energia passa para uma ação de texto opcional `Como estou` dentro do passo 1.

---

## 4. Radar de assinaturas (Bobby / planilhas) - OTA + migração

**Já existe**
- Tabela `fin_contas_fixas` (nome, valor, dia de vencimento, categoria, `duracao_meses`, `data_inicio`) e `FinanceFixasSheet`.
- Cron do servidor `api/_lib/handlers/cron/push-bills.js` que já avisa contas com botões Feito/Soneca.

**Falta / o que mudar**
- Migração `089_fin_assinaturas.sql`: em `fin_contas_fixas`, `assinatura boolean default false`, `periodicidade text` (`mensal` | `anual`) e `aviso_dias int default 3`.
- `packages/shared/src/financeAccounts.ts`: tipo `ContaFixa` com os campos novos; `packages/shared/src/assinaturas.ts` (novo) com `totalMensal`, `totalAnual` (anual conta 1x, mensal x12) e `proximaCobranca`. Testes em centavos.
- `FinanceFixasSheet.tsx`: chave `É assinatura` e periodicidade.
- Nova seção `Assinaturas` em `apps/mobile/app/financas/[secao].tsx`: lista plana com nome, próxima cobrança e valor em `tabular-nums`; no topo, total mensal e anual em faixa tipográfica (sem cartões de métrica).
- `push-bills.js`: para `assinatura = true`, avisar `aviso_dias` antes, com o texto `Netflix cobra em 3 dias - R$ 39,90`. Conferir a janela atual do cron antes de mudar.

---

## 5. Experiência nativa

### 5a. Compartilhar para o SunFy (menu Compartilhar do Android) - APK

**Já existe**
- Leitura local do Dump (`readDumpLocally` + `commitDumpItems`), que já funciona até sem abrir o app pelo "Anotar" da notificação fixa.

**Falta / o que mudar**
- Instalar `expo-share-intent` (biblioteca nativa: exige APK novo e versão `1.4.0` no `app.json`, porque o `runtimeVersion` segue a versão).
- `app.json`: plugin do `expo-share-intent` aceitando `text/*` e `image/*`.
- `apps/mobile/src/store/captureStore.ts`: `seedDump` (texto ou imagem) além de `seedLancamento`/`seedExpense`.
- `apps/mobile/app/_layout.tsx`: ao receber conteúdo compartilhado, abrir `NovaEntradaSheet` em Dump já preenchido. Link vira item com link; imagem (comprovante Pix) vira anexo.
- `NovaEntradaSheet.tsx`: ler `seedDump`.
- Comprovante Pix: só anexar e deixar a usuária confirmar valor; ler o valor da imagem exigiria OCR, que fica de fora para manter o núcleo sem IA.

### 5b. Notificações com Feito / Adiar - OTA para tarefa, servidor para remédio

**Já existe**
- Remédios: o servidor já manda Feito/Soneca (`cron/push-health.js`, `kind: 'med'`).
- Categoria `axel-actions` com `done` e `snooze` em `pushNotifications.native.ts`.

**Falta / o que mudar**
- Avisos locais de tarefa (`scheduleTaskReminder` / `syncTaskAvisos` em `apps/mobile/src/lib/pushNotifications.native.ts` e `apps/mobile/src/hooks/useTaskAvisos.ts`) não têm botões. Criar categoria local `tarefa-acoes` com `Feito` e `Adiar`, que age direto no aparelho (sem `actionToken` de servidor):
  - `Feito` -> `toggleTaskDone(taskId)` no handler de `apps/mobile/src/hooks/usePushBootstrap.ts`;
  - `Adiar` -> `adiarTarefa` (`packages/shared/src/adiarTarefa.ts`) sem motivo, padrão de 2 dias, ou mais simples: amanhã no mesmo horário.
- Trocar o rótulo `Soneca` por `Adiar 30 min` nos remédios, para não confundir com adiar a tarefa.
- Smartwatch: os botões da notificação aparecem no relógio sozinhos (Wear OS espelha as ações), sem trabalho extra.

---

## Ordem sugerida

| # | Item | Entrega | Tamanho |
|---|---|---|---|
| 1 | 5b Feito/Adiar na notificação de tarefa | OTA | pequeno |
| 2 | 2 Play na tarefa + fim do foco | OTA | pequeno/médio |
| 3 | 1b Fixar + busca nas notas | OTA | pequeno |
| 4 | 3 Fechamento do dia em 3 telas | OTA (+ migração se precisar de prioridade) | médio |
| 5 | 1a Listas reutilizáveis | OTA + migração | médio |
| 6 | 4 Radar de assinaturas | OTA + migração + servidor | médio |
| 7 | 5a Compartilhar para o SunFy | APK 1.4.0 | médio |

Os itens 1 a 6 chegam nos aparelhos que instalarem o APK 1.3.0 que está sendo gerado agora. O 5a fica por último para juntar com qualquer outra mudança nativa num único APK novo.

Ao concluir cada item: atualizar `docs/MAPA_DE_FUNCIONALIDADES.md` e passar no portão de verificação do `sunfy.txt` (seção 6).

---

## 6. Avisos que funcionam (Mobills, Medisafe, Todoist)

### Fase 1 - feita em 22/12/2026 (APK 1.4.0 + servidor)
- Android com alarme exato (`USE_EXACT_ALARM` no `app.json`; o app é só APK direto, fora da Play). Sem isso o Android segurava os avisos com a tela apagada.
- Todo agendamento local passa por `agendar()` em `apps/mobile/src/lib/pushNotifications.native.ts`: cria o canal antes (aviso em canal inexistente some) e loga a falha como `[avisos]`.
- Preferências > Alertas > Este aparelho: permissão, avisos agendados, `Testar em 1 minuto` (celular) ou `Ligar e testar` (site).
- Toda tarefa com data pergunta se quer aviso (categoria `tarefa`: 30 min antes com hora, 9h do dia sem hora). A tela da tarefa deixa pôr, trocar ou tirar o aviso (`TaskAvisoLinha`).
- Ritmo padrão `once` no app e no servidor. Desligar o ritmo não desliga mais o push (remédio e tarefa continuam).
- Servidor: `/api/cron/tick` a cada 5 min pelo `pg_cron` (`supabase/snippets/agendar_avisos.sql`, rodar uma vez). Manda blocos e tarefas para o site, cada dose de remédio na hora, consulta de dia, contas na janela do ritmo e o resumo da semana depois das 9h. Horário sempre de São Paulo (`api/_lib/fusoServidor.js`). O cron diário da Vercel ficou só com Gmail e demo.

### Fase 2 - finanças
Cada tipo com chave própria em Preferências > Alertas (`prefs.avisos`), às 9h de São Paulo, juntos numa notificação quando houver mais de um.
- Conta a vencer: 3 dias antes, 1 dia antes e no dia, com Paguei / Adiar (hoje é uma janela de 48h em `financeUpcomingBillsServer.js`).
- Fatura do cartão: no fechamento e 2 dias antes do vencimento (`fin_cartoes.dia_fechamento` / `dia_vencimento`).
- Orçamento da categoria em 80% e 100% (`fin_orcamentos`), no máximo 1 aviso por nível por mês.
- Assinaturas: item 4 deste plano.

### Fase 3 - saúde
- Dose na hora com Tomei / Adiar 10 min e um reaviso 30 min depois sem resposta (padrão do Apple Saúde). Remédio ignora o silêncio de 22h a 8h.
- Remédio acabando: `estoque` e `por_dose` em `medicamentos`, aviso com 5 dias de estoque.
- Consulta: 1 dia antes e 2h antes (a régua 7/3/1/0 de renovação continua).
- Check-in de humor opcional, horário escolhido, desligado por padrão.

### Fase 4 - planner e kanban
- Resumo da manhã num horário escolhido: tarefas de hoje, atrasadas, contas e remédios numa notificação só.
- Fechamento do dia (21h) também pelo servidor, para o site.
- Aviso padrão por tarefa configurável (30 min, 1h, na hora, nenhum), como no Todoist.

### Limite
O que a pessoa marcou com hora (tarefa, bloco, remédio) não conta. O que o SunFy decide sozinho (finanças, resumos) é no máximo 2 por dia e respeita 22h a 8h. Referência: com 2 a 5 avisos por semana, 37% das pessoas dizem que desligariam as notificações (Localytics, 2017).
