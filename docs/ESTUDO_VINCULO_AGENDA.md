# Estudo: colocar a semana de trabalho na agenda do Sunfy

Documento para estudar o vínculo entre um projeto pessoal (extrair relatórios e juntar o que tem para fazer na semana de trabalho) e o Sunfy. O outro projeto não está nesta pasta. Aqui está só o lado do Sunfy: o que a agenda é, o que já entra nela, e o que ainda não tem porta.

App em produção: `https://simply-life.vercel.app`. Código do app: `apps/mobile`. APIs: `api/`. Banco: Supabase, projeto citado em `docs/SISTEMA_REFERENCIA.md` como `zuxkqmooxvnulgllduhr`.

`docs/SISTEMA_REFERENCIA.md` descreve uma fase antiga (Kanban temporal, frontend Vite). A agenda de hoje é o **Meu Mundo**, dentro de Tarefas. A rota antiga `/calendario` só redireciona para `/(tabs)/kanban?hub=mundo`.

---

## 1. O que a pessoa vê

| Lugar no app | O que é | Dá para gravar a partir de fora hoje? |
|---|---|---|
| **Tarefas** | Lista do que fazer. Sem data, fica em "Intenções". | Sim, pelos webhooks. Cai na lista, **sem dia**. |
| **Meu Mundo** | A semana em grade e o dia em linha do tempo. É a agenda do app. | Só se o item tiver data. Hoje nenhum webhook grava essa data de forma confiável. |
| **Suas agendas** (`/agenda`) | Google, Outlook, Teams, iCloud ou a agenda do celular, só leitura. | Não grava no Sunfy. O Sunfy **lê** e desenha por cima. |

A intenção "enviar a semana de trabalho e colocar na agenda" aponta para o **Meu Mundo**, não para a lista solta e não para "Suas agendas".

---

## 2. Como a semana é montada

A grade junta duas fontes próprias e, por cima, compromissos de fora.

Função: `agendaDoPeriodo` em `packages/shared/src/meuMundo.ts`.

1. **Blocos** (`public.blocos`), expandidos pelo dia com a repetição.
2. **Tarefas com data** (`public.tarefas_unificadas.data_vencimento` dentro do período). Cada uma vira um bloco de um dia só, com id `tarefa:{id}`.
3. **Eventos de fora** (Google, link iCal, agenda do celular) não entram nessa função. `useMundoEvents` junta eles à parte, para desenhar e para avisar conflito. Não viram linha no banco.

Ordem na tela: dia, depois hora. Item sem hora vai para o começo do dia.

Conflito: dois horários que se cruzam. Um terminar quando o outro começa não conta. Evento de fora marcado como ocupado entra nessa conta. Evento "só mostrando que está ocupado" também, se tiver hora.

"Ajeitar" só move bloco **flexível** (sem hora fixa) para o primeiro buraco livre do dia, entre 6h e 23h. Tarefa com data e sem hora é flexível. Tarefa com hora é fixa e o Ajeitar não mexe.

---

## 3. Bloco: o item nativo da agenda

Tabela `public.blocos` (migration `083_meu_mundo.sql`). O id é UUID **gerado pelo app**, para funcionar offline. Apagar é `deletado_em`, não delete físico.

| Campo no banco | No app | Regra |
|---|---|---|
| `titulo` | `titulo` | 1 a 120 caracteres |
| `tipo` | `tipo` | `fixo` ou `flexivel` |
| `data_inicio` | `dataInicio` | `YYYY-MM-DD`, primeiro dia |
| `hora_minutos` | `horaMinutos` | minutos desde 0h (0 a 1439), ou nulo |
| `duracao_minutos` | `duracaoMinutos` | 5 a 1440, padrão 30 |
| `repete` | `repete` | `nao`, `diario`, `semanal` |
| `dias_semana` | `diasSemana` | inteiros, 0 = domingo … 6 = sábado |
| `intervalo_semanas` | `intervaloSemanas` | 1 a 12 |
| `repete_ate` | `repeteAte` | data final ou nulo |
| `aviso_minutos` | `avisoMinutos` | minutos antes do aviso, 0 a 1440, ou nulo |
| `aviso_fim` | `avisoFim` | perguntar no fim se fez |
| `cor` | `cor` | texto ou nulo |
| `categoria` | `categoria` | texto ou nulo |

Repetição (`blocoOccursOn`):

- `nao`: só em `data_inicio`.
- `diario`: todo dia de `data_inicio` até `repete_ate`.
- `semanal`: nos `dias_semana` (se a lista vier vazia, usa o dia da semana de `data_inicio`), a cada `intervalo_semanas`.

O que aconteceu num dia fica em `public.bloco_marcas`: feito, pulado, ou hora diferente naquele dia. Chave `(bloco_id, dia)`.

RLS: só o dono (`user_id = auth.uid()`), e a sessão precisa passar no 2FA (`mfa_session_ok`, migration 075). Não existe rota de API que crie bloco. Quem grava é o app logado, em `apps/mobile/src/lib/sync/blocos.ts` (`upsertBloco`).

Avisos de bloco: o app pede aviso local. No site e no iPhone, um cron no Supabase chama `POST` não, `GET` em `/api/cron/tick` a cada 5 minutos (`supabase/snippets/agendar_avisos.sql`), que também manda tarefas, remédio, contas e resumo. O segredo é `CRON_SECRET` da Vercel, no header `Authorization: Bearer …`. A tabela `bloco_avisos_enviados` só evita repetir o push. Ela não cria compromisso.

---

## 4. Tarefa com data: também aparece na agenda

Tabela `public.tarefas_unificadas`. Id numérico (serial). Campos que a agenda usa:

| Campo | Efeito na agenda |
|---|---|
| `titulo` | nome na grade |
| `data_vencimento` | dia, e a hora se o relógio não for 00:00 |
| `estimativa_minutos` | duração. Padrão 30. Coluna da migration 082. |
| `status` | `concluido` / `done` aparece como feito. `pendente` é a fazer. |
| `deletado_em` | some da lista e da grade |
| `external_ref` | trava de duplicata por usuário (índice único, migration 044) |
| `origem` | de onde veio (`manual`, `mobile`, `webhook`, `email`, …). A grade não filtra por isso. |
| `descricao` / `notas_locais` | texto. Não desenha na grade. |
| `prioridade`, `score_urgencia` | ordenação e triagem da lista. A grade ordena por hora. |

A hora não tem coluna própria. O app grava `YYYY-MM-DDTHH:MM:00` em `data_vencimento` (`dueComHora` em `apps/mobile/src/lib/sync/tasks.ts`). Ao ler, se o horário for meia-noite, trata como **sem hora**.

Sem hora: bloco flexível, o Ajeitar pode encaixar. Com hora: bloco fixo. Sempre um dia só, sem repetição, sem cor, sem aviso do cron de blocos.

Sem `data_vencimento`: a tarefa fica na lista (balde "Intenções") e **não entra** no Meu Mundo.

O app só busca as 200 tarefas mais recentes (`fetchTarefas`). Um lote grande e antigo pode existir no banco e não aparecer.

---

## 5. Agendas de fora: só leitura

Tela **Suas agendas** (`apps/mobile/app/agenda.tsx`). Várias ao mesmo tempo (Gmail e Teams, por exemplo).

- Link secreto iCal (Google, Outlook, Teams publicado, iCloud). No celular o app baixa direto. No site, `POST /api/integrations/calendar/ics` baixa por ele, porque o navegador bloqueia. Hosts permitidos estão no handler. A URL **não** é salva no servidor. Fica no aparelho.
- Login Google: `GET /api/integrations/google/calendar-events`. Escopo `calendar.readonly`. Não cria evento no Google e não copia o evento para `blocos`.
- Agenda do celular, no app nativo.

Esses eventos ocupam horário e aparecem na semana. A pessoa não marca "feito" neles dentro do Sunfy, e o cron de avisos do Meu Mundo não os cobre.

Publicar um ICS no projeto de trabalho e colar o link em Suas agendas **mostra** a semana. Não transforma cada item em tarefa do Sunfy.

---

## 6. Portas que já recebem coisa de fora

Todas gravam **tarefa**, não bloco. Nenhuma delas, do jeito que está, garante o item na grade da semana.

### 6.1 `POST /api/webhooks/ingest`

Arquivo: `api/_lib/handlers/webhooks/ingest.js`. Roteador: `api/webhooks/[name].js` com `name=ingest`.

Corpo aceito:

```json
{ "user_id": "<uuid do usuário Sunfy>", "source": "trabalho", "title": "Fechar relatório", "content": "…", "priority": "alta" }
```

ou lote:

```json
{ "user_id": "<uuid>", "items": [ { "source": "trabalho", "title": "…", "content": "…" } ] }
```

Antes de gravar, o AXEL tenta achar prazo e etiqueta no texto (`urgencyOrchestrator`). Se achar uma data, ela vai para `data_vencimento`. O campo `due_at` do item **não chega** no insert: o normalizador só repassa `source`, `title`, `content` e `priority`.

Grava em `tarefas_unificadas` com `origem` = `source`, `status` = `pendente`. Pode ligar uma etiqueta se o texto tiver `[SST]`, `[FINALLY]`, `[HUB]` ou `[CORE]`.

Resposta: `{ status: "orchestrated", processed, succeeded, results[] }` com `id`, `due_at`, `rationale`.

### 6.2 `POST /api/webhooks/m2m`

Mesmo roteador, `name=m2m`. Nome antigo da rota: `/api/webhook-ingest`.

```json
{
  "user_id": "<uuid>",
  "items": [
    { "subject": "Assunto", "body": "texto", "titulo": "opcional", "sender": "opcional", "external_ref": "id-estavel-no-outro-sistema", "is_urgent": false }
  ]
}
```

Calcula score e grava a tarefa. **Não preenche `data_vencimento`.** O item não entra no Meu Mundo.

`external_ref` (ou `message_id`) evita duplicar: se já existir tarefa viva com o mesmo par `(user_id, external_ref)`, devolve a existente.

Limite: 60 pedidos por minuto.

### 6.3 `POST /api/axel/ingest-tasks`

Exige JWT do usuário (`Authorization: Bearer <access_token>`). O `user_id` sai do token, não do corpo. Feito para e-mail e triagem com Gemini. Também não grava prazo. Não serve como contrato do outro projeto sem a pessoa logada na hora.

### 6.4 O que as três têm em comum

- Insert com a service role, então passam do RLS.
- Não criam linha em `blocos`.
- Não mandam `estimativa_minutos` (fica 30 se a coluna tiver default).
- Não criam aviso.
- Título vem cortado pelo que o score devolve. A coluna aceita 200 caracteres.

---

## 7. Como o webhook prova quem é

`api/_lib/resolveWebhookAuth.js`.

1. O corpo traz `user_id` (UUID da conta Sunfy).
2. Header `Authorization: Bearer <segredo em texto puro>`.
3. Header `X-Webhook-Signature`: HMAC-SHA256 do **corpo cru** (a string JSON exata), em hex. Pode vir com prefixo `sha256=`.
4. O banco guarda só o hash do segredo, em `user_webhook_secrets.secret_hash` (migration 010, endurecida na 037). O texto puro não é lido de volta.
5. Se o usuário não tiver segredo, existe um fallback de ambiente `WEBHOOK_INGEST_SECRET`. Não usar isso como desenho do vínculo.

Quem gera o segredo é a própria conta, nas configurações de webhook do app. O outro projeto precisa desse segredo e do UUID. Os dois são credencial: não vão para o git.

O cron de avisos (`CRON_SECRET`) é outra chave. Ela dispara push. Ela não autoriza criar tarefa nem bloco.

---

## 8. O que falta para o item cair na agenda

Hoje o caminho "projeto de trabalho → webhook → tarefa" para na lista, sem dia, salvo quando a IA do `/api/webhooks/ingest` acerta uma data no texto. Isso não é um contrato.

Para aparecer no Meu Mundo, cada item precisa de pelo menos:

| Precisa | Onde mora | Exemplo |
|---|---|---|
| Título | `titulo` | "Entregar folha de ponto" |
| Dia | `data_vencimento` (parte da data) ou `blocos.data_inicio` | `2026-12-02` |
| Hora, se for compromisso | dentro de `data_vencimento` (`T09:00:00`) ou `hora_minutos` = 540 | 9h = 540 |
| Duração | `estimativa_minutos` ou `duracao_minutos` | 45 |
| Dono | `user_id` | UUID da conta |
| Id estável do outro sistema | `external_ref` na tarefa | para não duplicar ao reenviar a semana |

Bloco ainda pede, se a semana tiver rotina: `repete`, `dias_semana`, `aviso_minutos`.

O outro projeto, no estudo, precisa responder:

- Cada linha da semana é um **compromisso com hora** ou uma **tarefa do dia**?
- A mesma linha pode ser reenviada (atualizar) ou só criada uma vez?
- Tem repetição (toda terça) ou é só esta semana?
- O título sozinho basta, ou o relatório traz prazo, hora e duração já separados?

---

## 9. Três jeitos de vincular (ainda sem construir)

### A. Tarefa com data

Estender o ingest para gravar `data_vencimento`, `estimativa_minutos` e `external_ref`, sem depender da IA achar a data no texto.

Encaixa se o relatório é uma lista de coisas para um dia, com ou sem hora. Aparece na grade e na lista de Tarefas. Dá para concluir. Não repete. Não dispara o aviso do Meu Mundo. Reenviar com o mesmo `external_ref` não cria outra (hoje o duplicado é ignorado, não atualizado).

### B. Bloco do Meu Mundo

Nova escrita em `blocos`, com UUID estável (o id do outro sistema, se for UUID, ou um UUID derivado). Encaixa se o item é horário na semana, com duração, aviso e talvez repetição. É o modelo da agenda. Não existe endpoint. RLS e 2FA impedem o outro projeto de inserir direto com a chave anônima. Teria que ser uma rota no servidor, com o mesmo tipo de prova do webhook, gravando com service role e `user_id` explícito. Conflito de horário hoje é calculado no app, não no insert.

### C. Link iCal, sem gravar no Sunfy

O projeto de trabalho publica um calendário ICS. A pessoa cola o endereço em Suas agendas. A semana aparece e bloqueia horário. Nada vira tarefa, nada se conclui no Sunfy, e some se o link cair. Já funciona, sem mudança de código.

A e B são "enviar para o Sunfy". C é "o Sunfy olhar o outro calendário".

---

## 10. Mapa para não pular arquivo

| Assunto | Arquivo |
|---|---|
| Grade da semana | `apps/mobile/src/components/mundo/MeuMundoPane.tsx` |
| Regras de dia, hora, conflito, tarefa virando bloco | `packages/shared/src/meuMundo.ts` |
| Gravar e ler bloco | `apps/mobile/src/lib/sync/blocos.ts` |
| Gravar prazo com hora | `apps/mobile/src/lib/sync/tasks.ts` (`dueComHora`, `parseHoraMinutos`) |
| Tipo da tarefa no app | `packages/shared/src/tasks.ts` |
| Schema do bloco | `supabase/migrations/083_meu_mundo.sql` |
| Avisos do bloco | `supabase/migrations/084_meu_mundo_avisos.sql`, `api/_lib/handlers/cron/push-blocos.js`, `supabase/snippets/agendar_avisos.sql` |
| Duração da tarefa | `supabase/migrations/082_pendencias_banco.sql` |
| Dedup `external_ref` | `supabase/migrations/044_tarefa_horizon_override.sql` |
| Insert da tarefa vinda de fora | `api/_lib/insertTriagedTask.js` |
| Webhook com tentativa de prazo | `api/_lib/handlers/webhooks/ingest.js` |
| Webhook sem prazo | `api/_lib/handlers/webhooks/m2m-ingest.js` |
| Prova do segredo | `api/_lib/resolveWebhookAuth.js`, `api/_lib/webhookAuth.js` |
| Segredo por usuário | `supabase/migrations/010_user_webhook_secrets.sql`, `037_security_hardening.sql` |
| iCal só leitura | `api/_lib/handlers/integrations/calendar-ics.js`, `apps/mobile/app/agenda.tsx` |
| Google só leitura | `api/_lib/handlers/integrations/google-calendar-events.js` |
| Eventos de fora na semana | `apps/mobile/src/hooks/useMundoEvents.ts`, `apps/mobile/src/store/calendarStore.ts` |
| Rota do Meu Mundo | `apps/mobile/src/lib/routes.ts` (`mundo`), `apps/mobile/app/calendario.tsx` |

---

## 11. O que este estudo não cobre

O formato do relatório do outro projeto (campos, ids, se já tem dia e hora). Sem isso não dá para escolher entre tarefa com data e bloco. Quando esse projeto estiver aberto aqui, o próximo passo é encaixar cada campo dele na tabela da seção 8.
