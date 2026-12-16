# O SUNFY-ORBIS

Como o SunFy organiza o dia, avisa a pessoa, e como um site de tarefas de trabalho (aqui chamado Orbis) entra na mesma conta sem virar um segundo app.

O SunFy em produção é `https://simply-life.vercel.app`. O código do app fica em `apps/mobile`. As rotas de servidor ficam em `api/`. O banco é o Supabase da conta. Este arquivo descreve o que o código faz hoje. Não guarda segredo, senha nem o texto puro do webhook.

O outro site não está neste repositório. O vínculo é o SunFy receber o trabalho de fora e cruzar isso com o resto da vida: humor, atraso, contas, blocos do dia e o tempo livre.

---

## 1. O que o SunFy é

Quatro abas: Início, Tarefas, Saúde e Carteira.

O Início mostra a data, a saudação, uma linha do AXEL, o que atrasou, o progresso de hoje (`feitas/total`), o check-in de 1 a 5, a água do dia e o resumo de Elo, nível e prêmios. A partir das 21h, pergunta o que entra amanhã. O restante abre no avatar. O inventário completo está em `docs/MAPA_DE_FUNCIONALIDADES.md`.

Tarefas abre em Dia, Kanban ou Meu Mundo. O Dia lista o dia escolhido (abertas e concluídas) e as contas a vencer. Em Mais ficam Gantt, pastas, filtros e relatórios.

A captura do `+` é uma folha só: Tarefa, Gasto ou Nota. O texto é lido no aparelho, sem modelo. `academia seg qua sex 7h` vira hora e recorrência. `lanche 8,00` vira gasto em centavos. Um link `https://` vira contexto do item. Se o caminho termina em png, jpg, webp ou gif, o chip é Imagem.

Saúde guarda humor, água, sono, remédio, treino e os guias curtos de acalmar. Carteira guarda saldo, movimentos, cartões, a pagar e fixas.

---

## 2. Como as notificações saem

Há dois caminhos. Os dois só disparam para quem se inscreveu.

### No aparelho

O app nativo usa `expo-notifications` (`apps/mobile/src/lib/pushNotifications.native.ts`). Um lembrete pedido na captura ("lembrar às 18h") é local: uma vez, na hora dita. O Meu Mundo também pede aviso local antes do bloco, quando o bloco tem `aviso_minutos`.

### No site e pelo servidor

O navegador se inscreve em web push. A inscrição fica em `push_subscriptions`. O envio passa por `api/_lib/sendPushFanout.js` e `api/_lib/webPush.js`.

Quem dispara no horário é o cron, com `Authorization: Bearer` igual a `CRON_SECRET` da Vercel. Essa chave não cria tarefa. Ela só autoriza o aviso.

| Cron | O que avisa |
| --- | --- |
| `GET /api/cron/push-bills` | Conta ou boleto na janela de vencimento (cerca de 48 horas). |
| `GET /api/cron/push-health` | Dose de remédio do dia e lembrete de check-in. Consulta para renovar receita em 7, 3, 1 e 0 dias. |
| `GET /api/cron/push-blocos` | Bloco do Meu Mundo com hora, a cada cerca de 5 minutos. Abre em `/kanban?hub=mundo&dia=...`. A tabela `bloco_avisos_enviados` impede o mesmo aviso duas vezes. |
| Resumo semanal | `api/_lib/handlers/cron/weekly-digest.js` |

A pessoa pode adiar um aviso (`pushSnooze`). A cadência de finanças respeita a preferência (`notifyCadence`): nem todo boleto sai se a pessoa pediu menos aviso.

Aviso de amigo, liga e meta compartilhada também usa o mesmo fanout, quando alguém age na conta.

O SunFy não manda e-mail de "você está sobrecarregada" como push próprio. A leitura de carga fica nas telas de Relatórios e no replanejamento do quadro, descritas na seção 6.

---

## 3. Meu Mundo

É a agenda do SunFy, dentro de Tarefas, vista Mais, Meu Mundo. A rota antiga `/calendario` abre essa vista.

A semana junta três coisas (`agendaDoPeriodo` em `packages/shared/src/meuMundo.ts`):

1. **Blocos** da tabela `public.blocos`. São o item nativo da agenda: título, dia, hora, duração, repetição (`nao`, `diario`, `semanal`), dias da semana, aviso antes e cor. Apagar marca `deletado_em`. O que aconteceu num dia fica em `bloco_marcas` (feito, pulado ou hora diferente).
2. **Tarefas com data** em `tarefas_unificadas.data_vencimento`. Cada uma vira um bloco de um dia, com id `tarefa:{id}`.
3. **Agendas de fora**, só leitura: Google Agenda, link iCal (Google, Outlook, Teams publicado, iCloud) e a agenda do celular. Elas ocupam horário e entram no conflito. Não viram linha no banco e não recebem o aviso do cron do Meu Mundo.

Conflito é dois horários que se cruzam. Um terminar quando o outro começa não conta.

"Ajeitar" só move bloco flexível, sem hora fixa, para o primeiro buraco entre 6h e 23h. Tarefa com hora marcada não se move.

Não existe rota pública que crie bloco. Quem grava bloco é o app logado (`apps/mobile/src/lib/sync/blocos.ts`). O Orbis, hoje, não cria bloco. Cria tarefa. A tarefa só aparece no Meu Mundo se tiver dia.

---

## 4. Tarefas e o checklist

### A lista do dia

A tela Tarefas mostra Abertas e Concluídas no dia da régua. O dia ativo fica em coral. A mesma caixa circular conclui ou reabre.

Entra no dia:

- tarefa cuja data é aquele dia
- tarefa sem data, só em hoje, se ainda estiver aberta
- tarefa com recorrência semanal (`RRULE:FREQ=WEEKLY;BYDAY=...` na anotação), nos dias marcados, a partir da primeira data, enquanto estiver aberta

Contas a vencer aparecem na seção Contas do mesmo dia. Prioridade alta é um ponto coral. Prioridade média não ganha selo.

Se a anotação tem `DUR:45`, a linha mostra um timer `mm:ss`. Ele usa a sessão de foco do app. Um timer de cada vez. Coral só enquanto corre.

`Nota deste dia` é uma linha salva no aparelho, ligada à data da régua. Não é a anotação da tarefa.

Abrir a tarefa (`/task/{id}`) é o detalhe: título, data, hora, estimativa, prioridade, anotação e o checklist.

### O checklist

Cada tarefa tem uma lista de passos. No modelo (`packages/shared/src/tasks.ts`):

```text
checklist: { id, texto, feito }[]
```

No detalhe da tarefa a pessoa adiciona uma linha e marca feito. É o "to-do" de dentro da tarefa, não uma lista solta. Concluir a tarefa inteira é a caixa da lista do dia. Concluir um passo é a caixa do passo.

O webhook do Orbis grava a tarefa. Ele não cria os passos do checklist. O texto longo pode ir no campo `content` da tarefa. Os passos continuam sendo editados no SunFy, na tarefa aberta.

Kanban e Meu Mundo ficam ao lado do Dia, no primeiro nível. Pastas, Gantt e relatórios continuam em Mais.

---

## 5. Juntar o SunFy com o site de trabalho

O Orbis continua sendo o lugar que descreve o trabalho. O SunFy continua sendo o lugar que vê o dia inteiro: trabalho, casa, corpo, dinheiro e humor.

O vínculo que já existe é o webhook. O Orbis envia. O SunFy grava tarefa na conta da pessoa. Os dois não compartilham senha. O Orbis guarda o UUID da conta SunFy e o segredo do webhook. O banco do SunFy guarda só o hash (`user_webhook_secrets`). O texto puro se gera em Configurações, ação `rotate_webhook_secret`, e não volta do banco.

Prova de cada pedido (`api/_lib/resolveWebhookAuth.js`):

1. `user_id` no JSON, o UUID da conta.
2. Header `Authorization: Bearer` com o segredo em texto puro.
3. Header `X-Webhook-Signature`: HMAC-SHA256 em hex de `JSON.stringify(body)` compacto, ou do corpo cru quando o servidor o recebe como texto. Pode vir com o prefixo `sha256=`.

Limite das duas rotas: cerca de 60 pedidos por minuto. A rota `ingest` aceita até 50 itens por pedido.

### Porta recomendada para o Orbis e outros apps

O contrato é o mesmo para qualquer app parceiro. O que muda é o `source`: `orbis` ou o identificador do outro app (letras minúsculas, números, `-` ou `_`, de 2 a 32 caracteres). O tipo está em `packages/shared/src/integrations/parceiros.ts` (`EntradaExterna`). A leitura fica em `api/_lib/entradaExterna.js`, sem modelo e sem rede.

`POST https://simply-life.vercel.app/api/webhooks/ingest`

Um item:

```json
{
  "user_id": "<uuid da conta SunFy>",
  "source": "orbis",
  "title": "Fechar o relatório da semana",
  "content": "Entregar sexta. Estimativa 90 min.",
  "priority": "alta",
  "external_ref": "T-1042",
  "url": "https://orbis.app/t/1042"
}
```

Vários de uma vez:

```json
{
  "user_id": "<uuid>",
  "items": [
    { "source": "orbis", "title": "Reunião de alinhamento", "content": "amanhã 10:00" },
    { "source": "orbis", "title": "Revisar contrato", "content": "" }
  ]
}
```

| Campo | Obrigatório | O que faz |
| --- | --- | --- |
| `user_id` | sim | UUID da conta SunFy |
| `source` | sim | App de origem. Vai para `origem` da tarefa. Num lote pode vir uma vez, no topo. |
| `title` | sim | Título, até 200 caracteres |
| `content` | não | Texto livre. Vira a nota da tarefa. |
| `external_ref` | não | Id estável no app de origem. Repetido, atualiza a tarefa existente (`updated: true`), sem duplicar. Detalhes em `docs/VALIDACAO_ORBIS_SUNFY.md`. |
| `due_at` | não | `YYYY-MM-DD`, `YYYY-MM-DDTHH:MM` ou ISO com fuso. Vence a data escrita no texto. Com fuso (`Z`, `-03:00`), vira a hora local da pessoa. |
| `priority` | não | `alta`, `media`, `baixa`, `high`, `medium`, `low` ou 1, 2, 3. Alta aparece como o ponto coral. |
| `status` | não | Só no reenvio. Um valor aberto (`aberta`, `open`, `reopen`...) reabre a tarefa concluída. Sem ele, concluída fica concluída. |
| `url` | não | Só `https://`. Vira o link da tarefa. Se terminar em png, jpg, webp ou gif, vira imagem. |
| `duration_min` | não | Minutos. Vira o timer na lista do dia e entra na conta do dia. |
| `timezone` | não | No topo do corpo. Padrão `America/Sao_Paulo`. |

Sem `due_at`, o servidor procura a data no título e no conteúdo, com as mesmas regras da captura do app: `hoje`, `amanhã`, `depois de amanhã`, `sexta` (a próxima sexta, sem virar repetição), `2026-12-18`, `18/12` e a hora `10:00` ou `10h`. "90 min" no texto vira duração, e um link no texto vira o link da tarefa. Nada disso passa por modelo: a mesma frase, no mesmo dia, grava sempre a mesma coisa. Antes, esta rota chamava Groq ou Gemini quando havia chave, e isso saiu.

Idempotência: o servidor grava `external_ref` como `{source}:{external_ref}`, e assim dois apps com o mesmo id não colidem. Sem `external_ref`, a referência é `{source}:t:{hash do título e do dia}`: o mesmo título no mesmo dia não duplica. Com um item só, o topo da resposta também traz `ok`, `id` e `created` ou `updated`.

Resposta: `status: orchestrated`, com `processed`, `succeeded` e `results` (`ok`, `id`, `created` ou `updated` e `changed`, `duplicate: false`, `source`, `external_ref`, `due_at`, `prioridade`, `rationale`). `rationale` diz de onde veio a data: `due_at`, `texto: amanhã`, `texto: dia da semana` ou `sem data`.

A outra porta, `POST /api/webhooks/m2m` (nome antigo `/api/webhook-ingest`), grava tarefa sem preencher o dia. Serve para fila. Não serve para a semana. Ela aceita `external_ref`: se o mesmo id do Orbis já virou tarefa viva, devolve a existente e não duplica.

`POST /api/axel/ingest-tasks` exige a pessoa logada na hora. Não é o contrato do site.

### O que colocar no texto para o dia ficar certo

| O Orbis quer | O que mandar em `content` ou no título |
| --- | --- |
| Cair na lista, sem dia | Título só. Usa `m2m` ou `ingest` sem data no texto. |
| Aparecer num dia do Meu Mundo | Uma data que o texto deixe óbvia: `2026-12-18` ou `amanhã 10:00`. |
| Não duplicar | `external_ref` estável. Sem ele, o mesmo título no mesmo dia já não duplica. |
| Hora e duração certas | `due_at` com hora e `duration_min`. |
| Etiqueta de projeto | O texto pode trazer `[SST]`, `[FINALLY]`, `[HUB]` ou `[CORE]`. O servidor liga a etiqueta se reconhecer. |

O que o vínculo ainda não faz, e o Orbis não deve assumir:

- Não cria bloco com duração, repetição e aviso. Isso continua manual no Meu Mundo, ou tarefa com data.
- Não marca checklist.
- Não escreve na agenda Google.
- Não avisa sozinho "veio tarefa do Orbis". A tarefa aparece na lista. O aviso segue as regras da seção 2 (hora, boleto, remédio, bloco).

Publicar um ICS do trabalho e colar em Suas agendas mostra a semana por cima. Não transforma cada compromisso em tarefa.

### Onde a pessoa vê o vínculo

Em Configurações, aba Apps:

- O status: Ativo ou Sem segredo.
- O endereço, os campos e o `user_id`.
- O botão Gerar novo segredo. O segredo aparece uma vez só, e o anterior deixa de valer.
- As origens: cada app com o número de tarefas abertas e atrasadas.

Em tablet, a Início mostra De fora na coluna lateral, com os minutos que cada app pôs no dia de hoje.

---

## 6. Quando o SunFy diz que está pesado

O SunFy não diagnostica. Ele soma sinais que já estão na conta. Tarefa vinda do Orbis entra nessa soma como qualquer outra tarefa aberta.

### Carga da semana

Tela Relatórios (`apps/mobile/app/relatorios.tsx`). Três pontos, no máximo:

| Sinal | Conta 1 ponto |
| --- | --- |
| Atrasadas abertas | 3 ou mais |
| Humor médio | 2 ou menos, na escala de 1 a 5, se houver check-in |
| Tarefas abertas | mais de 12 |

Zero pontos: Tranquila. Um: Pede atenção. Dois ou três: Pesada, com o caminho para planejar um amanhã mais curto.

Se o Orbis despejar muita tarefa aberta, ou se elas ficarem atrasadas, esse cartão sobe. O check-in do Início é o que diz se o humor está baixo. Sem check-in, o humor não entra na conta.

### O dia não cabe

`agendaLoad` em `packages/shared/src/workReports.ts`. Janela de trabalho: 8h às 18h. Tarefa sem estimativa conta 30 minutos. O dia fica `overloaded` quando os minutos das tarefas daquele dia passam do tempo livre depois dos compromissos. Dia inteiro ocupado (viagem, folga marcada como ocupada) zera o livre.

### O quadro pede para aliviar

O replanejador (`packages/shared/src/boardReplanner.ts`) olha cerca de 6 dias à frente. Se o dia está acima do tempo livre, propõe adiar o que é flexível. Compromisso com hora não se move. Prazo firme não vai para depois do prazo. A pessoa desfaz se não quiser. Os dias que continuam cheios voltam em `overloadedDays`.

### Modo burnout

`packages/shared/src/burnoutMode.ts` é um intervalo de 3 ou 7 dias em que falhar a sequência do Elo não quebra a ofensiva. Não é o aviso de "você pode ficar mal". É proteção da sequência.

### Protocolo de sobrecarga

`packages/shared/src/overloadProtocol.ts` é um roteiro curto na tela de apoio: sair do lugar, água, diminuir o som, voltar a um lugar conhecido. Não dá ponto e não lê o Orbis. O CVV continua em outro card da mesma área.

### O que isso significa para o Orbis

Se o site de trabalho mandar as tarefas de verdade, com dia no texto, o SunFy passa a ver o trabalho dentro do mesmo dia da casa, do corpo e do dinheiro. A frase que a pessoa lê hoje é a da Carga da semana (Tranquila, Pede atenção, Pesada) e, no quadro, o dia que não cabe. Não há ainda uma frase automática do tipo "o Orbis te mandou trabalho demais e o humor está baixo". Essa frase sairia da mesma conta: abertas, atrasadas, minutos do dia e check-in. Os números já estão. A frase única, num aviso, ainda não é um push.

Enquanto o dia não vier no texto, o trabalho cai na lista e aumenta o "mais de 12 abertas" e o atraso, mas não enche a grade do Meu Mundo. Para o SunFy dizer se o dia de trabalho cabe, o Orbis precisa mandar o dia.
