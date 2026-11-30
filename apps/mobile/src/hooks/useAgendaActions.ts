import { useRouter } from 'expo-router'
import { addDaysIso, minutesToLabel, tarefaIdDe, type Bloco, type BlocoOcorrencia, type BlocoStatus } from '@simply-life/shared'
import { useMeuMundoStore } from '../store/meuMundoStore'
import { useDataStore } from '../store/dataStore'
import { useAuthStore } from '../store/authStore'
import { taskRoute } from '../lib/routes'

/**
 * O que acontece ao mexer num item da agenda única: tarefa vai para o dataStore,
 * bloco vai para o Meu Mundo. Devolve uma frase quando vale avisar a pessoa.
 */
export function useAgendaActions(onEditBloco: (o: BlocoOcorrencia) => void)
{
  const router = useRouter()
  const save = useMeuMundoStore((s) => s.save)
  const mark = useMeuMundoStore((s) => s.mark)
  const patchTask = useDataStore((s) => s.patchTask)
  const isGuest = useAuthStore((s) => s.isGuest)

  const open = (o: BlocoOcorrencia) =>
  {
    const id = tarefaIdDe(o)
    if (id) router.push(taskRoute(id))
    else onEditBloco(o)
  }

  const setStatus = (o: BlocoOcorrencia, status: BlocoStatus | null) =>
  {
    const id = tarefaIdDe(o)
    if (!id) return void mark(o.bloco.id, o.dia, { status })
    // tarefa: "pular hoje" passa para amanhã
    if (status === 'pulado') return void patchTask(id, { dataVencimento: addDaysIso(o.dia, 1) }, isGuest)
    void patchTask(id, { status: status === 'feito' ? 'done' : 'todo' }, isGuest)
  }

  // repetido: mexer na grade muda só aquele dia; avulso: muda o próprio bloco
  const move = (o: BlocoOcorrencia, novoDia: string, hora: number): string | null =>
  {
    const id = tarefaIdDe(o)
    if (id)
    {
      void patchTask(id, { dataVencimento: novoDia, horaMinutos: hora }, isGuest)
      return null
    }
    if (o.bloco.repete === 'nao')
    {
      void save({ ...o.bloco, dataInicio: novoDia, horaMinutos: hora } satisfies Bloco)
      return null
    }
    void mark(o.bloco.id, o.dia, { horaMinutos: hora })
    return novoDia !== o.dia
      ? 'Bloco que se repete muda de hora só naquele dia. Para trocar o dia, toque nele e edite.'
      : `${o.bloco.titulo} foi para ${minutesToLabel(hora)} só neste dia.`
  }

  const resize = (o: BlocoOcorrencia, duracao: number) =>
  {
    const id = tarefaIdDe(o)
    if (id) void patchTask(id, { estimativaMinutos: duracao }, isGuest)
    else void save({ ...o.bloco, duracaoMinutos: duracao })
  }

  return { open, setStatus, move, resize }
}
