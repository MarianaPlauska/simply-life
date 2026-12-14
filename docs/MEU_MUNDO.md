# Meu Mundo

O que a tela faz hoje, com o código que está no repositório. Serve de base para reorganizar depois, sem apagar regra no escuro.

A lógica pura fica em `packages/shared/src/meuMundo.ts`. A tela é `apps/mobile/src/components/mundo/MeuMundoPane.tsx`, dentro de Tarefas, aba Meu Mundo. O estado e a gravação ficam em `apps/mobile/src/store/meuMundoStore.ts` e `apps/mobile/src/lib/sync/blocos.ts`.

## O que entra hoje

Três origens, desenhadas juntas na mesma grade e na mesma linha do tempo.

1. **Blocos nativos.** Compromisso, rotina ou tempo reservado criado no SunFy. Cada um tem título, tipo (`fixo` ou `flexivel`), dia de início, hora opcional, duração, repetição, aviso e cor. Ficam na tabela `blocos`. O que aconteceu num dia (feito, pulado ou hora diferente) fica em `bloco_marcas`, sem reescrever a série inteira.
2. **Tarefas com data.** `agendaDoPeriodo` junta os blocos com as tarefas cuja `dataVencimento` cai no período. `tarefaComoBloco` dá a elas o prefixo `tarefa:`. Sem hora, a tarefa entra como flexível. Com hora, entra como fixa. A duração vem de `minutosDaTarefa`: a estimativa da tarefa, ou 30 minutos quando não há estimativa. Tarefa concluída aparece como feita. A recorrência semanal da tarefa (`RRULE`) não vira série do Meu Mundo: cada ocorrência entra só no dia gravado em `dataVencimento`.
3. **Agendas de fora, só leitura.** Google, arquivo `.ics` e a agenda do celular. `useMundoEvents` junta os eventos e descarta o duplicado (mesmo título, dia e hora), porque o Google também aparece na agenda do aparelho. Eles ocupam horário e entram no conflito. Não são editados nem marcados como feitos aqui.

Hábitos da Rotina antiga podem ser importados uma vez como blocos que repetem (`sugerir` no store). O app também sugere rotina quando o mesmo nome aparece no mesmo dia da semana, perto do mesmo horário, 3 vezes (`sugerirRotinas`).

## Duração, recorrência e aviso

- **Duração.** Em minutos no bloco (`duracaoMinutos`). O fim é início mais duração, no máximo 24h. Na sugestão lida de uma frase, a duração fica entre 5 e 600 minutos.
- **Recorrência.** `nao` (só o dia de início), `diario` ou `semanal`. Na semanal valem os dias (`0` domingo a `6` sábado), o intervalo em semanas e a data `repeteAte`. `blocoOccursOn` é quem decide se aquele dia conta.
- **Aviso (`aviso_minutos`).** Minutos antes do início. `null` não avisa. `0` avisa na hora ("Agora"). `avisoFim` pergunta no fim do bloco se deu para fazer. Não há cron no servidor para isso. Ao abrir o app, `meuMundoStore.hydrate` monta os avisos dos próximos 7 dias e `scheduleBlocoReminders` troca a fila local (`mundo-bloco-`). O aparelho guarda no máximo uns 40 desses avisos futuros. Na web a função é vazia.
- **Conflito.** Dois horários do mesmo dia se cruzam quando um começa antes do fim do outro. Encostar (um termina quando o outro começa) não é conflito. Agenda de fora entra nessa conta. O bloco avisa na hora de salvar e mostra o próximo horário livre (`nextFreeSlot`), das 8h às 22h. O resumo do dia conta os cruzamentos e o maior vão livre entre 8h e 21h.

## O botão Ajeitar

`fitFlexiveis` só mexe no que é flexível e ainda não está feito: sem hora, batendo com outro horário, ou já no passado. Ele encaixa no primeiro vão livre a partir das 8h, até as 22h, respeitando a duração e os compromissos de fora. O que já tem hora e não bate com ninguém fica quieto. `useAjeitarAgenda` grava a hora nova no bloco ou na tarefa e deixa desfazer. O botão aparece no Meu Mundo, no card de amanhã e na tela da semana, e só quando ainda há algo flexível no dia (ou na semana). Conflito entre dois horários fixos não é resolvido por esse botão: a pessoa escolhe na folha do bloco.

## O que está confuso hoje

- **Três relógios.** O dia visual e a carga da agenda usam uma janela. O Ajeitar usa 8h às 22h. O resumo do vão livre usa 8h às 21h. A mesma tarde pode "caber" num lugar e "não caber" no outro.
- **Tarefa recorrente não repete na grade.** A série semanal vive na aba Dia. No Meu Mundo ela aparece uma vez, na data gravada. Quem espera ver a academia toda segunda aqui não vê.
- **Aviso só no aparelho, e curto.** Some se a pessoa não abre o app. Não há fila no servidor. O texto do fim ("E aí, deu para fazer") é o único lembrete que pergunta de volta.
- **Agenda de fora não se edita.** Ocupa o dia e gera conflito, mas não dá para mover, pular ou marcar feito. O mesmo evento pode ainda duplicar se o título ou a hora vierem um pouco diferentes.
- **Dois jeitos de criar.** O `+` da barra, com o Meu Mundo aberto, pede um bloco. A folha do bloco e o estúdio de tarefa são outros caminhos. A duração padrão da tarefa (30 min) e a duração escolhida no bloco não se explicam na tela.
- **Ajeitar não desfaz conflito fixo.** O botão some quando não há flexível, mesmo com dois compromissos no mesmo horário. A frase de ajuda está no card de amanhã, não na grade.
- **Sugestão de rotina é fácil de não ver.** Ela depende de três repetições numa janela de semanas e de uma lista de "agora não". Não fica óbvio o que já virou bloco repetido e o que ainda é solto.
