import { useEffect } from 'react'
import { avisosDaNota, dataDoAviso, isQuietNotifyHour, textoDoAviso } from '@simply-life/shared'
import { useDataStore } from '../store/dataStore'
import { syncTaskAvisos, type TaskAviso } from '../lib/pushNotifications'

/**
 * Agenda no celular os avisos guardados nas tarefas (linhas AVISO: da anotação).
 * Roda ao abrir e a cada mudança nas tarefas: tarefa concluída perde o aviso,
 * tarefa que ganhou id do banco troca o aviso do id local pelo definitivo.
 */
export function useTaskAvisos(): void
{
  const tasks = useDataStore((s) => s.tasks)

  useEffect(() =>
  {
    const timer = setTimeout(() =>
    {
      const items: TaskAviso[] = []
      for (const t of tasks ?? [])
      {
        if (t.status === 'done') continue
        for (const at of avisosDaNota(t.anotacao))
        {
          const when = dataDoAviso(at)
          if (!when) continue
          const { title, body } = textoDoAviso({
            at,
            titulo: t.titulo,
            date: t.dataVencimento?.slice(0, 10) ?? null,
            horaMinutos: t.horaMinutos ?? null,
          })
          items.push({
            key: `${t.id}-${at}`,
            at: when,
            title,
            body,
            url: `/task/${t.id}`,
            quiet: isQuietNotifyHour(when.getHours()),
            taskId: t.id,
            avisoAt: at,
          })
        }
      }
      void syncTaskAvisos(items).catch(() => undefined)
    }, 1500)
    return () => clearTimeout(timer)
  }, [tasks])
}
