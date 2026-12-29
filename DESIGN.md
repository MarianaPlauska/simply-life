# DESIGN.md

Contrato visual do Simply Life. Tokens em `packages/ui-tokens/src/colors.ts`.
As telas Início, Tarefas e Nova entrada só consomem esses tokens.

## Proporção

- 60% superfície em verde petróleo, por elevação, sem caixa em volta da tela.
- 30% texto e neutros (off-white no escuro, petróleo no claro).
- 10% coral. Só em três papéis: botão primário, dia ou aba ativos, atraso real.
- Seleção é uma só no app todo (abas, opções, filtros, categorias): traço coral de 2px embaixo, texto em tinta (`ink`) e o resto em `inkMuted`. O texto nunca fica coral, teal ou dourado. Sem cápsula nem caixa: `SubNavTabs` já sai em linha. Em formulário, use `ui/Opcao`. Campo de texto é linha fina embaixo, sem caixa. Atalhos (Data, Horário...) mostram o valor escolhido no lugar do nome. Fechar é só o X (`CloseButton`), sem círculo. Humor: um rosto Phosphor diferente por nível (`mood-1` a `mood-5` no Icon), o escolhido em coral.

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

- Fonte única: Roboto (padrão do Android). Títulos em Bold, texto em Regular, rótulos e botões em Medium. Nada de fonte serifada ou de "startup". Números, horas e valores usam `tabular-nums`.
- Toque mínimo: 44 px. Checkbox e fechar: área de 48 px.
- Folha: no celular abre em 55% da tela e a alça sobe até 92% ou fecha ao descer. No tablet e no computador (768 px ou mais) fica centralizada, no máximo 560 de largura e 90% da altura. Um botão primário (`Salvar`).
- Grade de 8 px. Uma divisória (`hairline`) separa seções. Sem cartão em volta da aba inteira e sem fileira de caixas para número simples.
- Ícones: Phosphor, peso `fill` no estado feito e `regular` no pendente. Sem emoji na interface nova.
- Foco no navegador: o toque não desenha anel. O teclado (`:focus-visible`) mantém um anel em petróleo de link.

## Densidade

- Início: no topo, data, clima, Juntos e a conta. Sem lupa. Depois da saudação, uma linha do AXEL (rosto do dia e uma frase fixa de `falaDoAxel`, sem modelo). Blocos, nesta ordem: Amanhã (a partir das 20h), Atrasado (se houver), Hoje, Check-in (se ainda não houve), Dinheiro e saúde (a próxima conta em até 7 dias e o próximo remédio do dia, uma linha cada), Água (gotas Phosphor clicáveis, sem caixa) e o resumo Elo, Nível e Prêmios (uma faixa, sem caixas, some enquanto tudo for zero). Na lista Hoje, cada linha tem só a caixa circular e, se houver duração, o play; adiar e excluir ficam no detalhe (Atrasado mantém Adiar). Com tudo feito (`estadoDoDia`), o bloco Hoje cai para 0.58 de opacidade e diz "Tudo concluído". Nada de selo, badge ou frase motivacional.
- Tarefas: `+` coral no cabeçalho só em tablet/computador (sem barra inferior); no celular o `+` fica apenas na barra inferior. Seletor de primeiro nível com Dia, Kanban e Meu Mundo; o resto fica em Mais, um ícone de três pontos sem caixa. No Dia, Abertas e Concluídas, régua de dias, a mesma caixa circular na lista e contas do dia marcáveis como pagas (`billsOnIso` + `toggleBillPaid`). Prioridade média não ganha selo. Prioridade alta é um ponto coral. Tarefa com passos mostra `feitos/total` em `tabular-nums`; no Dia, tocar nesse número abre os passos na própria linha.
- Login: marca, uma frase ("Seu dia, suas tarefas e sua rotina num lugar só.") e o formulário. A partir de 768 de largura (tablet em pé ou deitado e computador), painel petróleo ao lado do formulário com a prévia do produto desenhada com tokens: o Hoje no celular, um aviso de remédio e a Carteira do mês. No tablet em pé a prévia empilha. No celular, o painel petróleo fica no topo, com a marca, a frase e o começo da prévia, e o formulário sobe numa folha de cantos arredondados. Em tela baixa e no cadastro, a prévia sai para o botão continuar visível. Texto do campo sempre em `ink`, também no preenchimento automático do navegador.
- Captura: o `+` da barra segue a aba. Início abre Despejar (Dump), Tarefa, Gasto e Nota. Tarefas abre só Tarefa e Despejar. Carteira abre só Gasto. Saúde abre só Nota. Gasto não mostra horário, duração nem repetir de tarefa e permite salvar sem valor. Data, horário, duração, repetir e contexto só existem na Tarefa.
- Tarefas: recorrência semanal aparece em cada dia marcado, a partir da primeira data. Timer só no item que tem duração. Uma nota por dia, na própria lista, com Salvar quando mudou. Meu Mundo tem Mês, Semana e Dia; o Mês é uma grade 6x7 com os nomes em tela larga e só a contagem no celular, e tocar num dia abre o Dia.
- Carteira: o nome é Carteira em todo lugar. Na Visão geral, o bloco Mês traz a troca de mês, A pagar (contas fixas, boletos e faturas pelo ciclo do cartão, marcáveis como pagas até o mês atual), Por categoria (barra contra o teto quando houver) e o link para importar extrato OFX ou CSV. Valores e links em `brandInk`; coral só no botão principal e no sublinhado de seleção.
- Saúde: Remédios de hoje no topo, por horário, com Tomei e (no app) Adiar 30 min, o aviso de remédio acabando com Pôr na lista e as barras dos últimos 7 dias.
- Primeiro uso: boas-vindas, nome, módulos, os passos de cada módulo escolhido, ritmo e resumo. Progresso numa barra de 2px. Escolhas são linhas com fio embaixo, sem caixa.

## Tela grande (Galaxy Tab S10)

A classe de tela sai de `layoutDaTela` em `packages/shared/src/screenLayout.ts`, a partir da largura e da altura em dp. Os testes ficam em `screenLayout.test.ts`.

| Classe | Quando | Tab S10 |
| --- | --- | --- |
| `compact` | largura < 600 | celular |
| `tablet` | 600 ou mais, em retrato ou abaixo de 960 | retrato, de 800 a 920 dp |
| `tablet-landscape` | 960 ou mais, mais largo que alto | paisagem, de 1280 a 1480 dp |

A largura útil desconta a barra lateral: 76 fechada e 256 aberta.

- Navegação: a partir de 768 de largura entra a barra lateral, no lugar da barra inferior. Ela respeita as áreas seguras (câmera, relógio, botões do sistema). No tablet nativo o `+` fica só no cabeçalho de cada aba, nunca na barra.
- Início: com 720 ou mais de largura útil, ganha duas colunas. A principal (3/5) leva Atrasado, Hoje e Check-in. No tablet em pé, as duas colunas entram com 720 de largura útil mesmo sem a classe pedir. A lateral (2/5) leva Semana (Tranquila, Pede atenção ou Pesada), Nota de hoje e De fora (só se algum app parceiro tiver tarefa aberta). O teto é de 1040. Abaixo de 720, a tela fica igual à do celular.
- Tarefas: com 880 ou mais de largura útil, a lista e o detalhe ficam lado a lado (3/5 e 2/5). O detalhe mostra contexto (link ou imagem), passos e nota. Sem escolha, mostra a primeira tarefa do dia. A tarefa escolhida ganha fundo `fill`, nunca coral. A caixa circular, a contagem e o timer são os mesmos do celular.
- Nova entrada: no celular a folha começa em 55% e a alça leva a 92% (a área de texto do despejo cresce) ou fecha. Em tablet e computador, painel centralizado, com no máximo 560 de largura.
- O timer roda só na linha da lista. O painel mostra a duração, para não contar duas vezes.

## Zero IA, zero emoji

- A leitura de texto é determinística: `entryParse.ts` no app e `api/_lib/entradaExterna.js` na entrada dos parceiros. A mesma frase, no mesmo dia, dá o mesmo resultado. Os dois arquivos são comparados frase a frase no teste `entradaExterna.test.ts`.
- Datas lidas: hoje, amanhã, depois de amanhã, ontem, dias da semana, `2026-12-18`, `18/12` e `18/12/2026`. Dia e mês sem ano que caiam mais de 60 dias atrás vão para o ano seguinte.
- Nenhum emoji em texto ou componente.

## Texto mínimo e visual nativo

- Referência de limpeza visual: app nativo de banco (estilo Itaú) — superfície limpa, poucas palavras, dados diretos, quase sem sensação de `div`/container/card envolvendo cada bloco.
- Sem parágrafos explicativos, textos terapêuticos ou frases motivacionais na tela principal (explicações opcionais ficam atrás do botão `?`).
- Títulos de 1 a 3 palavras; números e datas em `tabular-nums`; ações secundárias em texto limpo sem caixa de fundo.
- Fluxos com etapa opcional (ex.: Humor + anotação do dia) nunca desaparecem no primeiro toque: deixam selecionar, opcionalmente anotar e confirmar em `Salvar`.

## Proibido

- Gradiente em botão ou título.
- Sombra pesada em cada cartão.
- Badge pastel sem estado real.
- Frase que ensina o óbvio ("A caixinha conclui...", "Hora (vazio = sem hora)", "só para você").
- Etapa "Revisar" automática rodando modelo de IA em segundo plano (o Dump quebra localmente ao vivo; `Organizar texto` é textual, discreto e só roda ao clicar).
- Botão `+` cortando a barra de abas ou duplicado no cabeçalho quando a barra inferior está visível.
- Cor hexadecimal, `rgb` ou `rgba` nas pastas `inicio`, `tarefas` e `captura`.
- Import de `openai`, `ai`, `langchain`, `@anthropic-ai/*`, `@google/generative-ai`, `@langchain/*`.

`npm run lint:design` aplica as duas últimas regras, barra emoji nas pastas novas e recusa `fetch` ou nome de modelo (Groq, Gemini, OpenAI, Anthropic) no parser e na entrada dos parceiros.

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
- No detalhe da tarefa, o link aparece como o host, em petróleo de link (`brandInk`), e abre ao tocar. A imagem aparece como miniatura de 180 de altura. As linhas de máquina (`RRULE:`, `DUR:`, `LINK:`, `IMG:`) não aparecem na nota e voltam intactas quando ela é salva (`textoSemMarcas` e `comMarcas`).
