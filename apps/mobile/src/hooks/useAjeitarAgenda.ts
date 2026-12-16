import { useState } from 'react'
import { MUNDO_JANELA_PADRAO, agendaDoPeriodo, fitFlexiveis, tarefaIdDe, todayIso } from '@simply-life/shared'
import { useMeuMundoStore } from '../store/meuMundoStore'
import { useDataStore } from '../store/dataStore'
import { useAuthStore } from '../store/authStore'
import { useMundoEvents } from './useMundoEvents'

type Volta = () => Promise<void>

/**
 * "Ajeitar": encaixa nos horários livres os blocos flexíveis e as tarefas do dia sem hora.
 * Guarda o caminho de volta para o "Desfazer".
 */
export function useAjeitarAgenda()
{
  const events = useMundoEvents()
  const [voltas, setVoltas] = useState<Volta[]>([])

  const ajeitar = async (dias: string[]): Promise<number> =>
  {
    const isGuest = useAuthStore.getState().isGuest
    const hoje = todayIso()
    const now = new Date()
    const desdeAgora = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15
    const out: Volta[] = []
    for (const dia of dias)
    {
      if (dia < hoje) continue
      const mundo = useMeuMundoStore.getState()
      const data = useDataStore.getState()
      const occ = agendaDoPeriodo(mundo.blocos, mundo.marcas, data.tasks ?? [], dia, dia)
      const moves = fitFlexiveis(dia, occ, events, {
        ...MUNDO_JANELA_PADRAO,
        from: dia === hoje ? desdeAgora : undefined,
      })
      for (const m of moves)
      {
        const o = occ.find((x) => x.bloco.id === m.blocoId)
        if (!o) continue
        const taskId = tarefaIdDe(o)
        if (taskId)
        {
          const antes = o.inicio
          await data.patchTask(taskId, { horaMinutos: m.horaMinutos }, isGuest)
          out.push(() => data.patchTask(taskId, { horaMinutos: antes }, isGuest))
        }
        else
        {
          const antes = mundo.marcas.find((x) => x.blocoId === m.blocoId && x.dia === dia)?.horaMinutos ?? null
          await mundo.mark(m.blocoId, dia, { horaMinutos: m.horaMinutos })
          out.push(() => mundo.mark(m.blocoId, dia, { horaMinutos: antes }))
        }
      }
    }
    setVoltas(out)
    return out.length
  }

  const desfazer = async () =>
  {
    for (const v of voltas) await v()
    setVoltas([])
  }

  return { ajeitar, desfazer, podeDesfazer: voltas.length > 0 }
}
