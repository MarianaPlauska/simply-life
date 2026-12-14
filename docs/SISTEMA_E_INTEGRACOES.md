# O que o Simply Life faz, e como outros apps entram

Mapa do produto que está no repositório hoje. O contrato visual está em `DESIGN.md`.
O detalhe de agenda e webhook está em `docs/ESTUDO_VINCULO_AGENDA.md`.
`docs/SISTEMA_REFERENCIA.md` descreve uma fase anterior (fundo preto e acento roxo) e não é a interface atual.

## Produto

O Simply Life (AXEL) é um app de vida diária: o que fazer hoje, como a pessoa está, e o dinheiro do mês.
Roda no celular com Expo (React Native) e no navegador com a mesma base. A conta fica no Supabase. As rotas de servidor ficam em `api/`, publicadas na Vercel.

Quatro abas:

| Aba | O que a pessoa faz |
| --- | --- |
| Início | Data, saudação, AXEL, atrasados, o dia (`feitas/total`), check-in de 1 a 5, água, Elo/nível/prêmios e, a partir das 21h, o plano de amanhã. O restante abre no avatar. |
| Tarefas | Dia, Kanban e Meu Mundo no primeiro nível. No Dia, abertas e concluídas, contas a vencer e o progresso dos passos. Em Mais: Gantt, pastas, filtros e relatórios. |
| Saúde | Hoje, cuidados (hidratação, alimentação, academia, medicamentos), diário e apoio, inclusive os guias de acalmar. |
| Carteira | Saldo, movimentos, contas, cartões, a pagar e fixas. |

O `+` fica no cabeçalho, não no meio da barra. Ele abre uma folha só: Tarefa, Gasto ou Nota. O texto é lido no aparelho (`packages/shared/src/entryParse.ts`). Não há chamada de modelo nesse passo.

Fora das abas, continuam acessíveis pelo menu da conta: apoio, perfil, configurações, AXEL, mais do dia, histórico, personalização, preferências, relatórios, Meu Mundo, semana, anotações, elo, PDF, foco, hábitos e metas.

## O que cada área guarda

- **Tarefas.** Título, status, data, hora em minutos desde meia-noite, estimativa, prioridade, checklist e anotação. A recorrência lida na captura (`seg qua sex`) entra na anotação como `RRULE:...`.
- **Contas.** Lançamentos, cartões, contas fixas e a pagar. Valor de gasto rápido vai em reais a partir de centavos inteiros (`800` = R$ 8,00). Cartão, parcela e conta fixa seguem na folha detalhada da Carteira.
- **Saúde.** Humor do dia, água, sono, medicamentos, treino, comida e os exercícios curtos de respiração e chão. O check-in do Início grava o humor e some depois de registrado.
- **Meu Mundo.** Blocos da semana e do dia, rotinas, o que já tem data. O atalho "Novo bloco" continua dentro dessa vista.
- **Notas.** A folha, no tipo Nota, cria uma anotação de diário.
- **Convidado.** Dá para usar sem conta. Tarefa e gasto ficam no aparelho. Nota depende da conta.

Há também metas compartilhadas, ligas, parceiro, lugares, modo foco, relatório em PDF e o jogo (elo, desbloqueios). Eles não ocupam a primeira tela. Estão no menu ou nas rotas próprias.

## Leitura de texto, sem modelo

Estas frases, no dia 13 dez 2026, saem assim:

| Frase | Resultado |
| --- | --- |
| `academia seg qua sex 7h` | Tarefa "academia", 07:00, `FREQ=WEEKLY;BYDAY=MO,WE,FR` |
| `devolver o livro amanhã 16h` | Tarefa, dia seguinte, 16:00 |
| `lanche 8,00` | Gasto, 800 centavos |
| `lembrar de levar a garrafa` | Tarefa de hoje, sem hora |
| `Ir na loja da claro 21:00` | Tarefa, 21:00 |

`depois de amanhã` é dois dias, não um. A mesma frase no mesmo dia devolve o mesmo resultado.
Um segundo salvamento igual em menos de 4 segundos é recusado.

`refineDumpWithAi` não chama mais `/api/axel/classify-dump`. Devolve a leitura local. O planejar amanhã usa esse caminho.

Outras rotas de servidor com modelo (resumo de e-mail, briefing, estimativa) continuam no código de `api/_lib/handlers/axel/`. A folha de captura não as usa.

## Integrações: o que entra de outros apps

Nada disso grava a senha do outro serviço no git. Segredos ficam na conta, com hash, ou só no aparelho.

### Google Agenda, só leitura

- A pessoa conecta em Configurações.
- `GET /api/integrations/google/url` abre o OAuth.
- `POST /api/integrations/google/callback` conclui.
- `GET /api/integrations/google/status` diz se está ligado.
- `DELETE /api/integrations/google/disconnect` desliga.
- `GET /api/integrations/google/calendar-events` lê eventos. Escopo `calendar.readonly`.
- O app não cria evento no Google e não copia o evento para os blocos do Meu Mundo.

### Link iCal (Google, Outlook, Teams publicado, iCloud)

- A URL fica no aparelho, não no servidor.
- No celular o app baixa direto.
- No site, `POST /api/integrations/calendar/ics` baixa por ele, porque o navegador bloqueia. Só hosts permitidos no handler.

### Gmail

Dois caminhos, os dois geram tarefas a partir de e-mail:

- OAuth: `POST /api/integrations/gmail/sync`.
- IMAP (e-mail e senha de app): salvar, testar e sincronizar em `/api/integrations/gmail/imap-settings`, `imap-test-mail`, `imap-sync`, `imap-status`.
- Um cron (`api/_lib/handlers/cron/gmail-sync.js`) pode repetir o sync.

A tarefa que nasce do e-mail cai na lista. Sem data confiável, ela não entra sozinha na grade do Meu Mundo.

### Webhooks, para outro sistema criar tarefa

Dois nomes, o mesmo tipo de prova:

| Rota | Arquivo | Uso |
| --- | --- | --- |
| `POST /api/webhooks/ingest` | `api/_lib/handlers/webhooks/ingest.js` | Contrato de apps parceiros: `source`, `external_ref`, `due_at`, `url`, `duration_min`. Lê a data no texto, sem modelo. |
| `POST /api/webhooks/m2m` | `api/_lib/handlers/webhooks/m2m-ingest.js` | Entrada sem prazo. Nome antigo: `/api/webhook-ingest` |

Quem chama precisa do UUID da conta e do segredo. O banco guarda só o hash (`user_webhook_secrets`). A pessoa gera o segredo em Configurações, ação que chama `rotate_webhook_secret`. O texto puro não volta do banco.

O outro projeto manda o trabalho. O Simply Life cria a tarefa na lista, com `origem` igual ao `source`. A tarefa ganha dia quando vem `due_at` ou quando o texto traz uma data que `api/_lib/entradaExterna.js` reconhece. Essas tarefas entram na mesma conta de carga (`cargaDaSemana`, `resumoPorOrigem` em `packages/shared/src/integrations/parceiros.ts`). O contrato completo está em `O SUNFY-ORBIS.md`, seção 5. Não existe endpoint para inserir bloco de agenda (horário, duração, repetição) a partir de outro app. Conflito de horário é calculado no app, não no insert.

Credencial não vai para o git.

### Avisos no celular

- Inscrição: `POST` em `api/_lib/handlers/push/subscribe.js`.
- Ação a partir do aviso: `api/_lib/handlers/push/action.js`.
- Crons: saúde, contas a vencer, blocos, resumo semanal (`api/_lib/handlers/cron/`).
- No app nativo, `expo-notifications`. No site, web push.

### O que este app não faz com os outros

- Não escreve na agenda Google.
- Não publica sozinho na App Store um site embrulhado sem recurso nativo.
- Não recebe, por webhook, um bloco completo de Meu Mundo com hora e repetição. Isso ainda é lançamento manual, ou tarefa sem dia.

## Onde mexer

| Assunto | Lugar |
| --- | --- |
| Cores | `packages/ui-tokens/src/colors.ts` |
| Frase livre | `packages/shared/src/entryParse.ts` |
| Frase de app parceiro | `api/_lib/entradaExterna.js` (espelho testado do parser) |
| Classe de tela e colunas | `packages/shared/src/screenLayout.ts`, `apps/mobile/src/layout/useWorkspace.ts` |
| Coluna lateral da Início | `apps/mobile/src/components/inicio/LadoDoDia.tsx` |
| Detalhe ao lado da lista | `apps/mobile/src/components/tarefas/TarefaPainel.tsx` |
| Link e imagem da tarefa | `apps/mobile/src/components/tarefas/ContextoDoItem.tsx` |
| Início | `apps/mobile/src/components/inicio/InicioScreen.tsx` |
| Lista do dia | `apps/mobile/src/components/tarefas/TarefasCalma.tsx` |
| Folha do `+` | `apps/mobile/src/components/captura/NovaEntradaSheet.tsx` |
| Gasto com cartão e parcela | `apps/mobile/src/components/CaptureSheet.tsx` |
| Prova do webhook | `api/_lib/resolveWebhookAuth.js`, `api/_lib/webhookAuth.js` |
| Google e Gmail | `api/_lib/handlers/integrations/` |
| Cliente dessas rotas | `packages/shared/src/integrations/index.ts` |
