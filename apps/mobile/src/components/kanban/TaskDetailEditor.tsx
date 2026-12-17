import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { DateField } from '../../ui/DateField'
import {
  applyTaskMeta,
  minutesToLabel,
  mergeEvoTags,
  stripTaskDisplayNotes,
  comMarcas,
  textoSemMarcas,
  taskListId,
  taskDependsOnId,
  type MobileTask,
  type TaskStatus,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useKanbanListsStore } from '../../store/kanbanListsStore'

type Props = {
  task: MobileTask
  isGuest: boolean
  /** No tablet deitado as propriedades vão para a coluna da direita e a descrição fica à esquerda. */
  parte?: 'tudo' | 'propriedades' | 'descricao'
}

const STATUS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'A fazer' },
  { id: 'doing', label: 'Fazendo' },
  { id: 'done', label: 'Feito' },
]

const PRIORIDADE: { id: 1 | 2 | 3; label: string }[] = [
  { id: 1, label: 'Alta' },
  { id: 2, label: 'Média' },
  { id: 3, label: 'Baixa' },
]

function parseHora(raw: string): number | null
{
  const m = /^(\d{1,2}):(\d{2})$/.exec(raw.trim())
  if (!m) return null
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return null
  return h * 60 + min
}

/** Rótulo à esquerda, controle à direita, divisória de 1px em cima. */
function Linha({ rotulo, children }: { rotulo: string; children: ReactNode })
{
  const { colors } = useTheme()
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 44,
        gap: 12,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
      }}
    >
      <Text variant="caption" color={colors.inkMuted} style={{ width: 92 }}>
        {rotulo}
      </Text>
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 }}>{children}</View>
    </View>
  )
}

/** Opção de texto plano: a ativa ganha peso 600 e risco de 2px embaixo, sem caixa. */
function Opcao({ label, ativa, onPress }: { label: string; ativa: boolean; onPress: () => void })
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: ativa }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 8,
        justifyContent: 'center',
        borderBottomWidth: 2,
        borderBottomColor: ativa ? colors.axel : 'transparent',
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Text
        variant="caption"
        color={ativa ? colors.ink : colors.inkMuted}
        numberOfLines={1}
        style={{ maxWidth: 200, fontWeight: ativa ? '600' : '400' }}
      >
        {label}
      </Text>
    </Pressable>
  )
}

function Acao({ label, onPress }: { label: string; onPress: () => void })
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6, opacity: pressed ? 0.6 : 1 })}
    >
      <Text variant="caption" color={colors.inkMuted}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Propriedades da tarefa em linhas compactas, e a descrição embaixo. */
export function TaskDetailEditor({ task, isGuest, parte = 'tudo' }: Props)
{
  const { colors, space } = useTheme()
  const patchTask = useDataStore((s) => s.patchTask)
  const setTaskStatus = useDataStore((s) => s.setTaskStatus)
  const tasks = useDataStore((s) => s.tasks) ?? []
  const lists = useKanbanListsStore((s) => s.lists)
  const hydrateLists = useKanbanListsStore((s) => s.hydrate)
  const addList = useKanbanListsStore((s) => s.addList)

  const [body, setBody] = useState(textoSemMarcas(stripTaskDisplayNotes(task.anotacao)))
  const [alturaBody, setAlturaBody] = useState(72)
  const [due, setDue] = useState(task.dataVencimento ?? '')
  const [hora, setHora] = useState(
    task.horaMinutos != null ? minutesToLabel(task.horaMinutos) : '',
  )
  const [estimativa, setEstimativa] = useState(String(task.estimativaMinutos || 30))
  const [novaLista, setNovaLista] = useState('')
  const [criarPastaOpen, setCriarPastaOpen] = useState(false)

  useEffect(() =>
  {
    hydrateLists()
  }, [hydrateLists])

  useEffect(() =>
  {
    setBody(textoSemMarcas(stripTaskDisplayNotes(task.anotacao)))
    setDue(task.dataVencimento ?? '')
    setHora(task.horaMinutos != null ? minutesToLabel(task.horaMinutos) : '')
    setEstimativa(String(task.estimativaMinutos || 30))
  }, [task.id, task.anotacao, task.dataVencimento, task.horaMinutos, task.estimativaMinutos])

  const listId = taskListId(task)
  const depId = taskDependsOnId(task)
  const dependiveis = tasks.filter((t) => t.id !== task.id && t.status !== 'done')

  function commitNotes(nextBody: string, nextList: string | null, nextDep: string | null = depId)
  {
    void patchTask(
      task.id,
      { anotacao: applyTaskMeta(mergeEvoTags(comMarcas(nextBody, task.anotacao), task.anotacao), nextList, nextDep) },
      isGuest,
    )
  }

  const campo = { flex: 1, minHeight: 44, color: colors.ink, fontSize: 15, fontVariant: ['tabular-nums' as const] }

  return (
    <View style={{ gap: space.md }}>
      {parte !== 'descricao' ? (
      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <Linha rotulo="Status">
          {STATUS.map((s) => (
            <Opcao
              key={s.id}
              label={s.label}
              ativa={task.status === s.id}
              onPress={() => void setTaskStatus(task.id, s.id, isGuest)}
            />
          ))}
        </Linha>

        <Linha rotulo="Prioridade">
          {PRIORIDADE.map((p) => (
            <Opcao
              key={p.id}
              label={p.label}
              ativa={task.prioridade === p.id}
              onPress={() => void patchTask(task.id, { prioridade: p.id }, isGuest)}
            />
          ))}
        </Linha>

        <Linha rotulo="Prazo">
          <View style={{ flex: 1 }}>
            <DateField
              linha
              label="Prazo"
              value={due}
              onChange={(iso) =>
              {
                setDue(iso)
                // na web, data pela metade chega vazia: só salva um dia completo
                if (iso) void patchTask(task.id, { dataVencimento: iso }, isGuest)
              }}
            />
          </View>
          {task.dataVencimento ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Limpar prazo"
              hitSlop={6}
              onPress={() =>
              {
                setDue('')
                void patchTask(task.id, { dataVencimento: null }, isGuest)
              }}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Icon name="trash" size={18} color={colors.inkMuted} />
            </Pressable>
          ) : null}
        </Linha>

        <Linha rotulo="Horário">
          <TextInput
            value={hora}
            onChangeText={setHora}
            placeholder="09:30"
            placeholderTextColor={colors.inkFaint}
            keyboardType="numbers-and-punctuation"
            accessibilityLabel="Horário"
            onBlur={() =>
            {
              const mins = hora.trim() ? parseHora(hora) : null
              void patchTask(task.id, { horaMinutos: mins }, isGuest)
            }}
            style={campo}
          />
        </Linha>

        <Linha rotulo="Duração">
          <TextInput
            value={estimativa}
            onChangeText={setEstimativa}
            keyboardType="number-pad"
            accessibilityLabel="Duração em minutos"
            onBlur={() =>
            {
              const n = Number(estimativa)
              if (!Number.isFinite(n) || n <= 0) return
              void patchTask(task.id, { estimativaMinutos: Math.round(n) }, isGuest)
            }}
            style={campo}
          />
          <Text variant="caption" color={colors.inkMuted}>
            min
          </Text>
        </Linha>

        <Linha rotulo="Pasta">
          <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', gap: 2 }}>
            <Opcao label="Nenhuma" ativa={!listId} onPress={() => commitNotes(body, null)} />
            {lists.map((l) => (
              <Opcao key={l.id} label={l.name} ativa={listId === l.id} onPress={() => commitNotes(body, l.id)} />
            ))}
            <Acao label={criarPastaOpen ? 'Cancelar' : '+ Nova pasta'} onPress={() => setCriarPastaOpen((v) => !v)} />
          </ScrollView>
        </Linha>
        {criarPastaOpen ? (
          <Linha rotulo="Nova pasta">
            <TextInput
              value={novaLista}
              onChangeText={setNovaLista}
              placeholder="Nome e Enter"
              placeholderTextColor={colors.inkFaint}
              autoFocus
              accessibilityLabel="Nome da nova pasta"
              onSubmitEditing={() =>
              {
                const created = addList(novaLista)
                setNovaLista('')
                setCriarPastaOpen(false)
                if (created) commitNotes(body, created.id)
              }}
              style={campo}
            />
          </Linha>
        ) : null}

        {dependiveis.length > 0 || depId ? (
          <Linha rotulo="Depende de">
            <ScrollView horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center', gap: 2 }}>
              <Opcao label="Nenhuma" ativa={!depId} onPress={() => commitNotes(body, listId, null)} />
              {dependiveis.map((t) => (
                <Opcao key={t.id} label={t.titulo} ativa={depId === t.id} onPress={() => commitNotes(body, listId, t.id)} />
              ))}
            </ScrollView>
          </Linha>
        ) : null}
      </View>
      ) : null}

      {parte !== 'propriedades' ? (
      <View style={{ gap: 4 }}>
        <Text variant="caption" color={colors.inkMuted}>
          Descrição
        </Text>
        <TextInput
          value={body}
          onChangeText={setBody}
          onBlur={() => commitNotes(body, listId)}
          onContentSizeChange={(e) => {
            // web: contentSize = scrollHeight (inclui a altura atual); somar padding aqui gerava loop
            const next = Math.max(72, Math.min(320, Math.round(e.nativeEvent.contentSize.height)))
            setAlturaBody((prev) => (Math.abs(next - prev) >= 4 ? next : prev))
          }}
          multiline
          placeholder="Anotações ou links"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel="Descrição"
          style={{
            minHeight: 72,
            height: alturaBody,
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderBottomColor: colors.hairline,
            color: colors.ink,
            fontSize: 15,
            textAlignVertical: 'top',
          }}
        />
      </View>
      ) : null}
    </View>
  )
}
