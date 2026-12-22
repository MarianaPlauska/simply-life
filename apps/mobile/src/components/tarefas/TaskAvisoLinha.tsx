import { useState } from 'react'
import { View } from 'react-native'
import {
  avisosDaNota,
  localTodayIso,
  marcasDeAviso,
  sugerirAvisos,
  type AvisoOpcaoId,
  type MobileTask,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { ensureAvisoPermission } from '../../lib/pushNotifications'
import { guardarEscolhaAviso } from '../../lib/avisoPreferencias'
import { AvisoPergunta } from '../captura/AvisoPergunta'

/** Aviso da tarefa depois de criada: mostra o que está marcado e deixa trocar ou tirar. */
export function TaskAvisoLinha({ task }: { task: MobileTask })
{
  const { colors } = useTheme()
  const patchTaskNotes = useDataStore((s) => s.patchTaskNotes)
  const [aviso, setAviso] = useState('')

  if (task.status === 'done') return null
  const date = task.dataVencimento?.slice(0, 10) ?? (task.horaMinutos != null ? localTodayIso() : null)
  const sug = sugerirAvisos({ texto: task.titulo, titulo: task.titulo, date, horaMinutos: task.horaMinutos ?? null })
  if (!sug) return null

  const atuais = avisosDaNota(task.anotacao)
  const escolhidas = sug.opcoes.filter((o) => atuais.includes(o.at)).map((o) => o.id)
  // aviso gravado que não é uma das opções de agora (outro horário) continua como está
  const outros = atuais.filter((at) => !sug.opcoes.some((o) => o.at === at))

  const escolher = (ids: AvisoOpcaoId[]) =>
  {
    const ats = sug.opcoes.filter((o) => ids.includes(o.id)).map((o) => o.at)
    const semAviso = (task.anotacao ?? '').split(/\r?\n/).filter((l) => !l.trim().startsWith('AVISO:'))
    patchTaskNotes(task.id, [...semAviso, ...marcasDeAviso([...outros, ...ats])].filter((l) => l.trim()).join('\n'))
    void guardarEscolhaAviso(sug.categoria, ids)
    setAviso('')
    if (ids.length > 0)
    {
      void ensureAvisoPermission().then((ok) =>
      {
        if (!ok) setAviso('Notificações bloqueadas. Libere o SunFy nas configurações do aparelho.')
      })
    }
  }

  return (
    <View style={{ gap: 4 }}>
      <AvisoPergunta sugestao={{ ...sug, sugeridas: escolhidas }} escolhidas={escolhidas} onChange={escolher} />
      {aviso ? <Text variant="micro" color={colors.attention}>{aviso}</Text> : null}
    </View>
  )
}
