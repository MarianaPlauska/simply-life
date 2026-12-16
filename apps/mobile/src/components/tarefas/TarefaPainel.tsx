import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
  applyTaskList,
  comMarcas,
  mergeEvoTags,
  metaDaTarefa,
  stripTaskDisplayNotes,
  taskListId,
  textoSemMarcas,
  type MobileTask,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { ContextoDoItem } from './ContextoDoItem'
import { PassosInline } from './PassosInline'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

function quando(task: MobileTask, duracao: number | null): string | null
{
  const partes: string[] = []
  const due = task.dataVencimento?.slice(0, 10)
  if (due) partes.push(`${Number(due.slice(8, 10))} ${MESES[Number(due.slice(5, 7)) - 1] ?? ''}`)
  if (task.horaMinutos != null)
  {
    partes.push(`${String(Math.floor(task.horaMinutos / 60)).padStart(2, '0')}:${String(task.horaMinutos % 60).padStart(2, '0')}`)
  }
  if (duracao) partes.push(`${duracao} min`)
  return partes.length ? partes.join('  ') : null
}

/** Detalhe ao lado da lista, em tela larga: contexto, passos e nota. */
export function TarefaPainel({ task }: { task: MobileTask })
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const patchTaskNotes = useDataStore((s) => s.patchTaskNotes)
  const [nota, setNota] = useState('')
  const meta = metaDaTarefa(task.anotacao)

  useEffect(() =>
  {
    setNota(textoSemMarcas(stripTaskDisplayNotes(task.anotacao || '')))
  }, [task.id, task.anotacao])

  const salvarNota = () =>
  {
    const atual = textoSemMarcas(stripTaskDisplayNotes(task.anotacao || ''))
    if (nota.trim() === atual) return
    patchTaskNotes(task.id, applyTaskList(mergeEvoTags(comMarcas(nota, task.anotacao), task.anotacao), taskListId(task)))
  }

  // o timer roda na linha da lista; aqui só a duração, para não contar duas vezes
  const quandoTxt = quando(task, meta.durationMin)

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 4 }}>
        <Text variant="section" style={{ fontSize: 22, lineHeight: 28 }}>
          {task.titulo}
        </Text>
        {quandoTxt ? (
          <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
            {quandoTxt}
          </Text>
        ) : null}
      </View>

      <ContextoDoItem anotacao={task.anotacao} />

      <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
        <Text variant="caption" color={colors.inkMuted}>
          Passos
        </Text>
        <PassosInline task={task} />
      </View>

      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
        <Text variant="caption" color={colors.inkMuted}>
          Nota
        </Text>
        <TextInput
          value={nota}
          onChangeText={setNota}
          onBlur={salvarNota}
          multiline
          placeholder="Contexto"
          placeholderTextColor={colors.inkFaint}
          style={{
            minHeight: 96,
            borderRadius: 12,
            paddingHorizontal: 14,
            paddingVertical: 12,
            backgroundColor: colors.fill,
            color: colors.ink,
            fontSize: 16,
            textAlignVertical: 'top',
            borderWidth: 1,
            borderColor: colors.hairlineStrong,
          }}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push(`/task/${task.id}`)}
        style={{ minHeight: 44, justifyContent: 'center' }}
      >
        <Text variant="label" color={colors.brandInk}>
          Abrir tarefa
        </Text>
      </Pressable>
    </View>
  )
}
