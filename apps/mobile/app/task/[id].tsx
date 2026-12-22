import { useMemo, useState, useEffect, type ReactNode } from 'react'
import { View, Pressable, TextInput, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { confirmDestructive } from '../../src/lib/confirmDestructive'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  minutesToLabel,
  classifyDueBucket,
  applyTaskList,
  mergeEvoTags,
  stripTaskDisplayNotes,
  taskListId,
  taskProgressPct,
  comMarcas,
  textoSemMarcas,
  type DueBucket,
} from '@simply-life/shared'
import { Screen, Text, SubNavTabs } from '../../src/ui'
import { Icon, type IconName } from '../../src/ui/Icon'
import { useTheme } from '../../src/theme/ThemeProvider'
import { useDataStore } from '../../src/store/dataStore'
import { useAuthStore } from '../../src/store/authStore'
import { safeBack } from '../../src/lib/safeBack'
import { MoveTaskSheet } from '../../src/components/kanban/MoveTaskSheet'
import { TaskDetailEditor } from '../../src/components/kanban/TaskDetailEditor'
import { TaskTimerPanel } from '../../src/components/kanban/TaskTimerPanel'
import { TaskClockCard, TaskWaitPanel } from '../../src/components/kanban/TaskWaitPanel'
import { openFocusForTask } from '../../src/lib/openFocus'
import { ContextoDoItem } from '../../src/components/tarefas/ContextoDoItem'
import { PassosInline } from '../../src/components/tarefas/PassosInline'
import { TaskAvisoLinha } from '../../src/components/tarefas/TaskAvisoLinha'

type DetailTab = 'analise' | 'status' | 'detalhes' | 'anotacoes' | 'espera'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']

const BUCKET: Record<DueBucket, string> = {
  vencido: 'Atrasada',
  hoje: 'Hoje',
  esta_semana: 'Esta semana',
  proxima_semana: 'Próxima semana',
  sem_prazo: 'Sem prazo',
  concluido: 'Concluída',
}

/** "16 dez", com o ano só quando não é o atual. */
function diaHumano(iso: string): string
{
  const ano = Number(iso.slice(0, 4))
  const base = `${Number(iso.slice(8, 10))} ${MESES[Number(iso.slice(5, 7)) - 1] ?? ''}`
  return ano === new Date().getFullYear() ? base : `${base} ${ano}`
}

function daysUntil(iso: string | null): number | null
{
  if (!iso) return null
  const due = new Date(`${iso.slice(0, 10)}T12:00:00`)
  if (Number.isNaN(due.getTime())) return null
  const now = new Date()
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const b = new Date(due.getFullYear(), due.getMonth(), due.getDate())
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

function LinhaInfo({ rotulo, valor, cor }: { rotulo: string; valor: string; cor?: string })
{
  const { colors } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12, borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <Text variant="caption" color={colors.inkMuted} style={{ flex: 1 }}>
        {rotulo}
      </Text>
      <Text variant="body" color={cor ?? colors.ink} style={{ fontVariant: ['tabular-nums'] }}>
        {valor}
      </Text>
    </View>
  )
}

function AcaoTexto({ icone, label, cor, onPress }: { icone: IconName; label: string; cor?: string; onPress: () => void })
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start', opacity: pressed ? 0.6 : 1 })}
    >
      <Icon name={icone} size={18} color={cor ?? colors.brandInk} />
      <Text variant="label" color={cor ?? colors.brandInk}>
        {label}
      </Text>
    </Pressable>
  )
}

function Bloco({ titulo, extra, children }: { titulo: string; extra?: string; children: ReactNode })
{
  const { colors } = useTheme()
  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Text variant="caption" color={colors.inkMuted}>
          {titulo}
        </Text>
        {extra ? (
          <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
            {extra}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  )
}

export default function TaskDetailScreen()
{
  const { id, aba } = useLocalSearchParams<{ id: string; aba?: string }>()
  const router = useRouter()
  const { colors, space } = useTheme()
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const duas = width >= 800 && width > height
  const tasks = useDataStore((s) => s.tasks)
  const toggleTaskDone = useDataStore((s) => s.toggleTaskDone)
  const moveTaskBucket = useDataStore((s) => s.moveTaskBucket)
  const patchTaskNotes = useDataStore((s) => s.patchTaskNotes)
  const patchTask = useDataStore((s) => s.patchTask)
  const removeTask = useDataStore((s) => s.removeTask)
  const source = useDataStore((s) => s.source)
  const refreshAll = useDataStore((s) => s.refreshAll)
  const isGuest = useAuthStore((s) => s.isGuest)
  const userId = useAuthStore((s) => s.userId)
  const task = useMemo(() => tasks.find((t) => t.id === id), [tasks, id])
  const [tab, setTab] = useState<DetailTab>(aba === 'espera' ? 'espera' : 'detalhes')
  const [notes, setNotes] = useState('')
  const [titulo, setTitulo] = useState('')
  const [moveOpen, setMoveOpen] = useState(false)

  useEffect(() =>
  {
    if (task) setNotes(textoSemMarcas(stripTaskDisplayNotes(task.anotacao || '')))
  }, [task])

  useEffect(() =>
  {
    if (task) setTitulo(task.titulo)
  }, [task?.id, task?.titulo])

  // aberta direto pela URL (recarregar no navegador): as abas ainda nao carregaram as tarefas
  useEffect(() =>
  {
    if (source === 'idle' && userId) void refreshAll({ isGuest })
  }, [source, userId, isGuest, refreshAll])

  const fechar = (
    <Pressable
      accessibilityRole="button"
      onPress={() => safeBack(router, '/')}
      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' }}
    >
      <Icon name="chevron-back" size={18} color={colors.inkMuted} />
      <Text variant="label" color={colors.inkMuted}>
        Fechar
      </Text>
    </Pressable>
  )

  if (!task)
  {
    // sem sessao (convidado depois de recarregar) as tarefas nunca carregam: nao fica tela vazia
    const carregando = source === 'idle' && Boolean(userId)
    return (
      <Screen tabBarInset={false}>
        <View style={{ gap: space.md, paddingTop: space.sm }}>
          {fechar}
          {carregando ? null : <Text variant="section">Tarefa não encontrada</Text>}
        </View>
      </Screen>
    )
  }

  const checklistDone = task.checklist.filter((c) => c.feito).length
  const checklistTotal = task.checklist.length
  const progress = taskProgressPct(task)
  const remaining = daysUntil(task.dataVencimento)
  const bucket = classifyDueBucket(task.dataVencimento, task.status)
  const resumo = [
    task.horaMinutos != null ? minutesToLabel(task.horaMinutos) : 'Sem horário',
    task.dataVencimento ? diaHumano(task.dataVencimento.slice(0, 10)) : null,
  ].filter(Boolean).join(' · ')

  const salvarTitulo = () =>
  {
    const t = titulo.replace(/\s+/g, ' ').trim()
    if (!t)
    {
      setTitulo(task.titulo)
      return
    }
    if (t !== task.titulo) void patchTask(task.id, { titulo: t }, isGuest)
  }

  const salvarNotas = () =>
    patchTaskNotes(
      task.id,
      applyTaskList(mergeEvoTags(comMarcas(notes, task.anotacao), task.anotacao), taskListId(task)),
    )

  const subtarefas = (
    <Bloco titulo="Subtarefas" extra={checklistTotal > 0 ? `${checklistDone}/${checklistTotal}` : undefined}>
      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <PassosInline task={task} />
      </View>
    </Bloco>
  )

  const excluir = task.status !== 'done' ? (
    <AcaoTexto
      icone="trash"
      label="Excluir tarefa"
      cor={colors.danger}
      onPress={() =>
        confirmDestructive('Excluir tarefa', 'Sai da lista. O histórico de feitas permanece.', () =>
        {
          void removeTask(task.id, isGuest)
          safeBack(router, '/')
        })}
    />
  ) : null

  // /task fica fora das abas: sem barra inferior, a reserva de 104px virava espaço morto
  return (
    <Screen
      scroll
      tabBarInset={false}
      style={{ paddingBottom: Math.max(insets.bottom, 24), ...(duas ? { maxWidth: 1180 } : null) }}
    >
      <View style={{ gap: space.md, paddingTop: space.sm }}>
        {fechar}

        <View style={{ gap: 4 }}>
          <TextInput
            value={titulo}
            onChangeText={setTitulo}
            onBlur={salvarTitulo}
            multiline
            submitBehavior="blurAndSubmit"
            onSubmitEditing={salvarTitulo}
            accessibilityLabel="Título da tarefa"
            style={{
              color: colors.ink,
              fontSize: 23,
              lineHeight: 30,
              fontFamily: 'Lexend_600SemiBold',
              paddingVertical: 0,
              textAlignVertical: 'top',
            }}
          />
          <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
            {resumo}
          </Text>
        </View>

        <SubNavTabs
          accent="axel"
          variant="line"
          tabs={[
            { id: 'detalhes', label: 'Detalhes' },
            { id: 'anotacoes', label: 'Notas' },
            { id: 'espera', label: 'Espera' },
            { id: 'analise', label: 'Análise' },
            { id: 'status', label: 'Tempo' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'detalhes' && duas ? (
          <View style={{ flexDirection: 'row', alignItems: 'stretch', minHeight: height - 260 }}>
            <View style={{ flex: 3, minWidth: 0, gap: space.lg, paddingRight: space.lg }}>
              {subtarefas}
              <ContextoDoItem anotacao={task.anotacao} />
              <TaskDetailEditor task={task} isGuest={isGuest} parte="descricao" />
            </View>
            <View
              style={{
                flex: 2,
                minWidth: 0,
                gap: space.lg,
                paddingLeft: space.lg,
                borderLeftWidth: 1,
                borderLeftColor: colors.hairline,
              }}
            >
              <TaskDetailEditor task={task} isGuest={isGuest} parte="propriedades" />
              <TaskAvisoLinha task={task} />
              <View style={{ marginTop: 'auto' }}>{excluir}</View>
            </View>
          </View>
        ) : null}

        {tab === 'detalhes' && !duas ? (
          <View style={{ gap: space.lg }}>
            {subtarefas}
            <ContextoDoItem anotacao={task.anotacao} />
            <TaskDetailEditor task={task} isGuest={isGuest} />
            <TaskAvisoLinha task={task} />
            {excluir}
          </View>
        ) : null}

        {tab === 'anotacoes' ? (
          <Bloco titulo="Notas">
            <TextInput
              value={notes}
              onChangeText={setNotes}
              onBlur={salvarNotas}
              multiline
              placeholder="Contexto e decisões"
              placeholderTextColor={colors.inkFaint}
              accessibilityLabel="Notas da tarefa"
              style={{
                minHeight: 120,
                paddingVertical: 8,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
                color: colors.ink,
                fontSize: 15,
                textAlignVertical: 'top',
              }}
            />
          </Bloco>
        ) : null}

        {tab === 'espera' ? <TaskWaitPanel task={task} /> : null}

        {tab === 'analise' ? (
          <View style={{ gap: space.md }}>
            <View style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
              <LinhaInfo rotulo="Concluído" valor={`${progress}%`} />
              <LinhaInfo rotulo="Subtarefas" valor={checklistTotal > 0 ? `${checklistDone}/${checklistTotal}` : 'Nenhuma'} />
              <LinhaInfo rotulo="Prazo" valor={task.dataVencimento ? diaHumano(task.dataVencimento.slice(0, 10)) : 'Sem prazo'} />
              <LinhaInfo
                rotulo="Dias restantes"
                valor={remaining == null ? '-' : remaining < 0 ? `${Math.abs(remaining)} de atraso` : String(remaining)}
                cor={remaining != null && remaining < 0 ? colors.attention : undefined}
              />
              <LinhaInfo rotulo="Situação" valor={BUCKET[bucket] ?? bucket} />
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 24 }}>
              <AcaoTexto
                icone={task.status === 'done' ? 'refresh' : 'checkmark-circle'}
                label={task.status === 'done' ? 'Reabrir' : 'Concluir'}
                cor={colors.axel}
                onPress={() => void toggleTaskDone(task.id, isGuest)}
              />
              <AcaoTexto icone="calendar" label="Mover" onPress={() => setMoveOpen(true)} />
              <AcaoTexto icone="timer-outline" label="Focar" onPress={() => openFocusForTask(router, task.id)} />
            </View>
          </View>
        ) : null}

        {tab === 'status' ? (
          <View style={{ gap: space.md }}>
            <TaskClockCard task={task} />
            <TaskTimerPanel taskId={task.id} />
          </View>
        ) : null}
      </View>
      <MoveTaskSheet
        visible={moveOpen}
        onClose={() => setMoveOpen(false)}
        onPick={(bucketPick: DueBucket) =>
        {
          void moveTaskBucket(task.id, bucketPick, isGuest)
        }}
      />
    </Screen>
  )
}
