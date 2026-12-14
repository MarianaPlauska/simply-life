# DESIGN.md

Contrato visual do Simply Life. Tokens em `packages/ui-tokens/src/colors.ts`.
As telas Início, Tarefas e Nova entrada só consomem esses tokens.

## Proporção

- 60% superfície em verde petróleo, por elevação, sem caixa em volta da tela.
- 30% texto e neutros (off-white no escuro, petróleo no claro).
- 10% coral. Só em três papéis: botão primário, dia ou aba ativos, atraso real.

## Tokens

| Papel | Escuro | Claro |
| --- | --- | --- |
| Fundo | `#081214` | `#F5F7F7` |
| Barra | `#0D1B1E` | `#FFFFFF` |
| Cartão | `#122428` | `#FFFFFF` |
| Folha | `#172D32` | `#FFFFFF` |
| Controle | `#1E383E` | `#E8EFEF` |
| Divisória | `#1E353B` | `#D7E2E4` |
| Borda de controle | `#5B7A82` | `#6A848A` |
| Texto | `#EFF5F6` | `#0B252A` |
| Texto secundário | `#A3B7BC` | `#425E64` |
| Texto terciário | `#7F979D` | `#6A848A` |
| Petróleo ativo | `#1B5E68` | `#114B54` |
| Petróleo de link | `#5EC2CE` | `#114B54` |
| Coral de preenchimento | `#E86A4A` | `#C44528` |
| Coral de texto | `#F38D72` | `#C44528` |
| Tinta no coral | `#081214` | `#FFFFFF` |
| Sucesso | `#62BD91` | verde escuro já calibrado no token `done` |
| Aviso | `#DFA953` | âmbar escuro já calibrado no token `attention` |
| Erro | `#F06B6B` | vermelho escuro já calibrado no token `danger` |

No escuro, texto branco sobre coral fica abaixo de 4,5:1. O botão usa tinta `#081214`.
No claro, o coral de botão é `#C44528` com texto branco.

## Tipo, toque e forma

- Família já carregada no app (Lexend na interface). Números, horas e valores usam `tabular-nums`.
- Toque mínimo: 44 px. Checkbox e fechar: área de 48 px.
- Folha: canto superior 28 px, alça de 36×4, um botão primário (`Salvar`).
- Grade de 8 px. Uma divisória (`hairline`) separa seções. Sem cartão em volta da aba inteira.
- Ícones: Phosphor, um peso por estado. Sem emoji na interface nova.

## Densidade

- Início: no máximo data, conta e `+` no topo. No máximo três blocos: Atrasado (se houver), Hoje, Check-in (se ainda não houve).
- Tarefas: Abertas e Concluídas, régua de dias, a mesma caixa circular na lista. Prioridade média não ganha selo. Prioridade alta é um ponto coral.
- Captura: Tarefa, Gasto, Nota. Um campo. Chips do que o parser leu (data, hora, repetição, valor, link ou imagem). Data, horário, duração, repetir e contexto só abrem quando tocados.
- Tarefas: recorrência semanal aparece em cada dia marcado, a partir da primeira data. Timer só no item que tem duração. Uma nota por dia, na própria lista.

## Proibido

- Gradiente em botão ou título.
- Sombra pesada em cada cartão.
- Badge pastel sem estado real.
- Frase que ensina o óbvio ("A caixinha conclui...", "Hora (vazio = sem hora)", "só para você").
- "Dump" e etapa "Revisar" como se um modelo fosse conferir o texto.
- Botão `+` cortando a barra de abas.
- Cor hexadecimal, `rgb` ou `rgba` nas pastas `inicio`, `tarefas` e `captura`.
- Import de `openai`, `ai`, `langchain`, `@anthropic-ai/*`, `@google/generative-ai`, `@langchain/*`.

`npm run lint:design` aplica as duas últimas regras.

## Captura

O texto livre é lido em `packages/shared/src/entryParse.ts`, no aparelho.
Dinheiro entra em centavos inteiros. Recorrência semanal vira `RRULE:FREQ=WEEKLY;BYDAY=...` nas notas da tarefa.
Um segundo toque igual, em menos de 4 segundos, não grava de novo.

Gasto com cartão, parcela e conta fixa continua na folha detalhada da Carteira (botões que abrem o estúdio). O `+` do cabeçalho usa a folha única.

Um endereço `https://` vira chip de link. Se o caminho termina em png, jpg, webp ou gif, o chip é Imagem. Os dois entram na anotação da tarefa (`LINK:` ou `IMG:`). A duração escolhida entra como `DUR:` e só então a lista mostra o timer.

## O que entra de fora, sem a cara de fora

- Contexto no mesmo item: texto, link ou imagem no campo único, mais uma nota curta em Contexto. A lista mostra o host em texto secundário, sem cartão.
- A nota do dia fica na lista do dia escolhido, uma linha, no aparelho.
- Rotina semanal segue a régua de dias. O timer é o horário tabulado do bloco, em coral só enquanto corre.
