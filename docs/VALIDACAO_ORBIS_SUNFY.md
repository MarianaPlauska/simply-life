# Validação da Integração Orbis → SunFy

Auditoria baseada no código real do SunFy em:
- `api/webhooks/[name].js`
- `api/_lib/handlers/webhooks/ingest.js`
- `api/_lib/resolveWebhookAuth.js`
- `api/_lib/webhookSecretHash.js`
- `api/_lib/webhookAuth.js`
- `api/_lib/entradaExterna.js`
- `apps/mobile/app/configuracoes.tsx`
- `supabase/migrations/037_security_hardening.sql`
- `packages/shared/src/meuMundo.ts`

---

## Veredito rápido

| Etapa do fluxo proposto | Status hoje | Resumo |
| --- | --- | --- |
| 1. Gerar segredo único + copiar `user_id` em **Configurações → Apps** | **Funciona** | Implementado em `configuracoes.tsx` via RPC `rotate_webhook_secret()` (migration `037`). |
| 2. Guardar `SUNFY_USER_ID` e `SUNFY_WEBHOOK_SECRET` no backend do Orbis | **Funciona (obrigatório)** | O segredo em claro é enviado no Bearer e usado no HMAC; nunca deve ficar no frontend. |
| 3. `POST https://simply-life.vercel.app/api/webhooks/ingest` com Bearer + HMAC | **Funciona com ressalva no JSON** | A Vercel faz parse de `req.body` antes do handler; o body precisa ser JSON compacto (`JSON.stringify` sem espaços). |
| Criar tarefa nova com `due_at` caindo no Meu Mundo | **Funciona** | Grava em `tarefas_unificadas` com `origem = "orbis"` e `data_vencimento`. |
| **Atualizar tarefa existente** pelo mesmo `external_ref` (upsert) | **NÃO funciona hoje** | O `ingest` hoje só evita duplicar (`duplicate: true`) e retorna o registro antigo sem atualizar campos. |

---

## Auditoria ponto a ponto

### 1. Configurações → Apps (segredo e `user_id`)
- **Funciona exatamente como descrito.**
- A aba **Apps** (`tab === 'webhooks'` em `apps/mobile/app/configuracoes.tsx`) exibe:
  - Endpoint: `POST https://simply-life.vercel.app/api/webhooks/ingest`
  - `user_id`: UUID da conta autenticada
  - Botão **Gerar segredo** / **Gerar novo segredo**, que executa `supabase.rpc('rotate_webhook_secret')`.
- A função SQL `rotate_webhook_secret()` (migration `037_security_hardening.sql`) gera 24 bytes aleatórios em hex (48 caracteres), armazena **somente o hash SHA-256** em `public.user_webhook_secrets.secret_hash` e retorna o segredo em texto plano **uma única vez**. Ao gerar um novo, o anterior é sobrescrito e deixa de valer imediatamente.
- Pré-requisito no banco: a migration `037_security_hardening.sql` precisa estar aplicada no projeto Supabase.

### 2. Backend do Orbis (`SUNFY_USER_ID` e `SUNFY_WEBHOOK_SECRET`)
- **Correto e obrigatório.**
- Nunca envie o segredo a partir do navegador: o backend do Orbis (API route, server action ou serverless function) deve ler `SUNFY_USER_ID` e `SUNFY_WEBHOOK_SECRET` das variáveis de ambiente e fazer o `POST` server-to-server.
- Rate limit do endpoint `ingest`: **60 requisições por minuto** (`route: 'webhook-ingest-parceiro'`), aceitando até **50 itens por requisição** (item único ou `{ user_id, source, items: [...] }`).

### 3. Criar vs. Atualizar (`upsert` por `external_ref`)
- **Hoje, criar funciona e atualizar NÃO funciona.**
- Em `api/_lib/handlers/webhooks/ingest.js` (`gravar`, linhas 32-53):
  - O servidor monta `external_ref` prefixado com a origem: `orbis:<external_ref>` (ex.: `orbis:T-42`, via `referenciaEstavel()`).
  - Antes de inserir, consulta `tarefas_unificadas` filtrando por `user_id`, `external_ref` e `deletado_em IS NULL`.
  - Se já existir, retorna imediatamente `{ data: antes, duplicate: true }` **sem executar `UPDATE`**.
  - Consequência prática: se uma tarefa mudar de título, conteúdo, prazo (`due_at`) ou prioridade no Orbis e o Orbis reenviar o `POST` com o mesmo `external_ref`, o SunFy responde HTTP `200` com `duplicate: true`, mas **mantém os dados antigos intactos**.
- **O que falta ajustar no SunFy para suportar atualização (upsert):**
  - Alterar `gravar()` em `api/_lib/handlers/webhooks/ingest.js` para, quando `antes` existir, executar `update` em `tarefas_unificadas` (atualizando `titulo`, `descricao`, `notas_locais`, `snippet_100_char`, `prioridade`, `score_urgencia`, `data_vencimento` e `estimativa_minutos`, preservando `status` atual se já estiver concluída) e retornar `{ data: updated, duplicate: false, updated: true }`.

### 4. Formatos exatos aceitos pelo servidor

#### `Authorization` e `X-Webhook-Signature` (atenção ao body exato)
- Em `api/_lib/resolveWebhookAuth.js`:
  - Quando existe `user_webhook_secrets.secret_hash` para o `user_id` (caso padrão após gerar segredo em Configurações → Apps), **os dois headers são obrigatórios**:
    1. `Authorization: Bearer <SUNFY_WEBHOOK_SECRET>` — validado por `sha256(bearer) === secret_hash` com `timingSafeEqual`.
    2. `X-Webhook-Signature: sha256=<hex>` — validado por `HMAC-SHA256(bodyRaw, bearer)` em hexadecimal minúsculo (o prefixo `sha256=` é removido com regex case-insensitive antes da comparação).
- **Ponto crítico de atenção sobre o raw body:**
  - Em `api/_lib/handlers/webhooks/ingest.js` (linha 67):
    ```js
    const bodyRaw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    ```
  - Na Vercel, requisições com `Content-Type: application/json` chegam com `req.body` **já parseado como objeto**. Portanto, o servidor recalcula o HMAC sobre `JSON.stringify(req.body)` (JSON minificado, sem espaços após `:` ou `,`, sem quebras de linha).
  - **Regra obrigatória no cliente (Orbis):** serialize o objeto com `const rawBody = JSON.stringify(payload)`, assine **essa string exata** com HMAC-SHA256 e envie **essa mesma string** no `body` da requisição. Se enviar JSON identado/com espaços, o HMAC vai divergir e retornar `401 Assinatura HMAC inválida`.

#### `source` e `external_ref`
- `source` (obrigatório): slug `^[a-z0-9][a-z0-9_-]{1,31}$`. Use `"orbis"`.
- `external_ref` (recomendado): string ou número (até 200 caracteres). Armazenado como `"orbis:<external_ref>"`. Se omitido, o servidor gera um hash determinístico baseado em `titulo|data`.

#### `due_at` (e aparição no Meu Mundo)
Processado por `lerDueAt()` em `api/_lib/entradaExterna.js` (sempre tem precedência sobre datas escritas em `title` ou `content`):
- **`"YYYY-MM-DD"`** (ex.: `"2026-12-20"`): grava `data_vencimento = "2026-12-20"` (sem hora). Aparece no Meu Mundo no dia correspondente como bloco flexível.
- **`"YYYY-MM-DDTHH:MM"` ou `"YYYY-MM-DDTHH:MM:SS"`** (sem fuso): grava `data_vencimento = "YYYY-MM-DDTHH:MM:00"`. Aparece no Meu Mundo no horário exato (bloco fixo).
- **ISO 8601 com fuso/UTC** (ex.: `"2026-12-20T17:00:00Z"` ou `"2026-12-20T14:00:00-03:00"`): convertido para `timezone` do body (padrão `"America/Sao_Paulo"`). Se resultar em `00:00`, grava apenas a data; senão, `"YYYY-MM-DDTHH:MM:00"`.
- **Omitido ou inválido:** cai para o parser de texto em `title + content`. Se não houver data, `data_vencimento` fica `null` (vai para a lista de tarefas, mas **não** entra no calendário do Meu Mundo).

#### `priority`
Processado por `prioridadeNumero()` em `api/_lib/entradaExterna.js`:
- **Alta** (`"1"`, `score_urgencia = 80`): `1`, `"1"`, `"alta"`, `"critica"`, `"crítica"` ou `"urgente"`.
- **Média** (`"2"`, `score_urgencia = 50` — padrão): `2`, `"2"`, `"media"`, `"média"` ou omitido.
- **Baixa** (`"3"`, `score_urgencia = 30`): `3`, `"3"` ou `"baixa"`.
- **Atenção:** valores em inglês (`"high"`, `"medium"`, `"low"`) **não** são mapeados hoje e caem em média (`"2"`). Envie sempre `1`/`2`/`3` ou `"alta"`/`"media"`/`"baixa"`.

#### Campos opcionais adicionais aceitos
- `content` (ou `body`): vai para `descricao` e `notas_locais`.
- `duration_min`: inteiro de `1` a `720` (grava `estimativa_minutos` e `DUR:<min>` nas notas, habilitando o timer na lista).
- `url`: URL `https://...` (vira `LINK:<url>` ou `IMG:<url>` se terminar em `.png/.jpg/.jpeg/.webp/.gif`).
- `timezone`: fuso IANA para converter `due_at` com `Z`/offset e datas relativas (padrão `"America/Sao_Paulo"`).

---

## Exemplos prontos (validados contra o servidor)

### 1. `fetch` em Node.js / TypeScript (backend do Orbis)

```ts
import crypto from 'node:crypto'

type OrbisTaskPayload = {
  id: string
  title: string
  content?: string
  dueAt?: string | null       // "2026-12-20" | "2026-12-20T14:30" | "2026-12-20T17:30:00Z"
  priority?: 'alta' | 'media' | 'baixa' | 1 | 2 | 3
  durationMin?: number
  url?: string
}

export async function enviarTarefaParaSunFy(task: OrbisTaskPayload) {
  const userId = process.env.SUNFY_USER_ID
  const secret = process.env.SUNFY_WEBHOOK_SECRET
  if (!userId || !secret) {
    throw new Error('Configure SUNFY_USER_ID e SUNFY_WEBHOOK_SECRET no servidor.')
  }

  const payload = {
    user_id: userId,
    source: 'orbis',
    external_ref: task.id,
    title: task.title,
    content: task.content ?? '',
    ...(task.dueAt ? { due_at: task.dueAt } : {}),
    priority: task.priority ?? 'media',
    ...(task.durationMin ? { duration_min: task.durationMin } : {}),
    ...(task.url ? { url: task.url } : {}),
  }

  // Obrigatório: JSON compacto (igual ao JSON.stringify que o handler da Vercel gera)
  const rawBody = JSON.stringify(payload)
  const signature = crypto
    .createHmac('sha256', secret)
    .update(rawBody, 'utf8')
    .digest('hex')

  const res = await fetch('https://simply-life.vercel.app/api/webhooks/ingest', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${secret}`,
      'X-Webhook-Signature': `sha256=${signature}`,
    },
    body: rawBody,
  })

  const data = await res.json()
  if (!res.ok) {
    throw new Error(`SunFy ingest ${res.status}: ${data?.error ?? 'erro desconhecido'}`)
  }
  return data
}
```

### 2. `curl` (bash + `openssl`)

```bash
SUNFY_USER_ID="00000000-0000-0000-0000-000000000000"
SUNFY_WEBHOOK_SECRET="seu_segredo_gerado_em_configuracoes_apps"

# JSON compacto (sem espaços após ':' ou ',') para bater com JSON.stringify(req.body)
BODY=$(printf '{"user_id":"%s","source":"orbis","external_ref":"orbis-task-42","title":"Revisar proposta comercial","content":"Validar valores com o cliente","due_at":"2026-12-20T14:30:00-03:00","priority":"alta","duration_min":45}' "$SUNFY_USER_ID")

SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$SUNFY_WEBHOOK_SECRET" | awk '{print $2}')

curl -i -X POST "https://simply-life.vercel.app/api/webhooks/ingest" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer ${SUNFY_WEBHOOK_SECRET}" \
  -H "X-Webhook-Signature: sha256=${SIG}" \
  --data-raw "$BODY"
```

### Resposta esperada (HTTP 200)

```json
{
  "status": "orchestrated",
  "processed": 1,
  "succeeded": 1,
  "results": [
    {
      "success": true,
      "duplicate": false,
      "id": "...",
      "titulo": "Revisar proposta comercial",
      "source": "orbis",
      "external_ref": "orbis:orbis-task-42",
      "prioridade": "1",
      "due_at": "2026-12-20T14:30:00",
      "project_tag": null,
      "rationale": "due_at"
    }
  ]
}
```
