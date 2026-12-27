import { useEffect, useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '../../ui/Icon'
import {
  buildLifeScopeSnapshots,
  buildLooseScopeSnapshot,
  buildUserScopeSnapshots,
  stripTaskDisplayNotes,
  type MobileTask,
  type ScopeSnapshot,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useKanbanListsStore } from '../../store/kanbanListsStore'
import { useWebDesk } from '../dashboard/web/webBox'
import { WebFoldersPane } from './web/WebFoldersPane'

type Props = { tasks: MobileTask[] }

/** Pastas e anotações em linhas planas Android (sem grade em vidro nem cartões 14px). */
export function KanbanFoldersPane({ tasks }: Props)
{
  const desk = useWebDesk()
  return desk ? <WebFoldersPane tasks={tasks} /> : <FoldersPaneStack tasks={tasks} />
}

function LinhaPasta({
  scope,
  subtitulo,
  onPress,
}: {
  scope: ScopeSnapshot
  subtitulo: string
  onPress: () => void
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 52,
        paddingVertical: 8,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Icon name="folder-outline" size={19} color={colors.inkMuted} />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="body" numberOfLines={1}>
          {scope.name}
        </Text>
        <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
          {subtitulo}
        </Text>
      </View>
      <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
    </Pressable>
  )
}

function FoldersPaneStack({ tasks }: Props)
{
  const { colors, chart, space } = useTheme()
  const router = useRouter()
  const lists = useKanbanListsStore((s) => s.lists)
  const hydrate = useKanbanListsStore((s) => s.hydrate)
  const addList = useKanbanListsStore((s) => s.addList)
  const [naming, setNaming] = useState(false)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')

  useEffect(() =>
  {
    hydrate()
  }, [hydrate])

  const userScopes = useMemo(() => buildUserScopeSnapshots(tasks, lists, chart), [tasks, lists, chart])
  const lifeScopes = useMemo(
    () => buildLifeScopeSnapshots(tasks, chart).filter((s) => s.total > 0),
    [tasks, chart],
  )
  const loose = useMemo(
    () => buildLooseScopeSnapshot(tasks, colors.inkFaint),
    [tasks, colors.inkFaint],
  )
  const q = query.trim().toLowerCase()
  const folders = userScopes.filter((s) => !q || s.name.toLowerCase().includes(q))

  const notes = useMemo(
    () =>
      tasks
        .map((t) => ({ task: t, text: stripTaskDisplayNotes(t.anotacao) }))
        .filter((n) => n.text.length > 0),
    [tasks],
  )

  function go(id: string)
  {
    router.push(`/pasta/${id}` as never)
  }

  function create()
  {
    const created = addList(draft)
    setDraft('')
    setNaming(false)
    if (created) go(created.id)
  }

  return (
    <View style={{ gap: space.lg }}>
      {/* Busca plana com linha inferior */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
          minHeight: 44,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairlineStrong,
        }}
      >
        <Icon name="search" size={16} color={colors.inkMuted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar pasta"
          placeholderTextColor={colors.inkFaint}
          style={{ flex: 1, color: colors.ink, fontSize: 16, minHeight: 44 }}
        />
      </View>

      {/* Minhas pastas */}
      <View style={{ gap: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 6 }}>
          <Text variant="section">Pastas</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setNaming((v) => !v)}
            style={{ minHeight: 40, justifyContent: 'center' }}
          >
            <Text variant="label" color={colors.brandInk}>
              {naming ? 'Cancelar' : '+ Nova pasta'}
            </Text>
          </Pressable>
        </View>

        {naming ? (
          <View
            style={{
              flexDirection: 'row',
              gap: 12,
              alignItems: 'center',
              paddingVertical: 8,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
            }}
          >
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Nome da pasta"
              placeholderTextColor={colors.inkFaint}
              autoFocus
              style={{
                flex: 1,
                minHeight: 44,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairlineStrong,
                color: colors.ink,
                fontSize: 16,
              }}
              onSubmitEditing={create}
            />
            <Pressable
              accessibilityRole="button"
              disabled={!draft.trim()}
              onPress={create}
              style={{ minHeight: 44, justifyContent: 'center', opacity: draft.trim() ? 1 : 0.4 }}
            >
              <Text variant="label" color={colors.brandInk}>
                Criar
              </Text>
            </Pressable>
          </View>
        ) : null}

        {folders.length === 0 ? (
          <Text
            variant="body"
            color={colors.inkMuted}
            style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.hairline }}
          >
            Nenhuma pasta criada.
          </Text>
        ) : (
          folders.map((scope) => (
            <LinhaPasta
              key={scope.id}
              scope={scope}
              subtitulo={`${scope.open} aberta${scope.open === 1 ? '' : 's'} · ${scope.total} no total`}
              onPress={() => go(scope.id)}
            />
          ))
        )}

        {loose.total > 0 ? (
          <LinhaPasta
            scope={{ ...loose, name: 'Sem pasta' }}
            subtitulo={`${loose.total} tarefa${loose.total === 1 ? '' : 's'} soltas`}
            onPress={() => go('loose')}
          />
        ) : null}
      </View>

      {/* Pilares */}
      {lifeScopes.length > 0 ? (
        <View style={{ gap: 0 }}>
          <Text variant="section" style={{ paddingBottom: 6 }}>
            Áreas
          </Text>
          {lifeScopes.map((scope) => (
            <LinhaPasta
              key={scope.id}
              scope={scope}
              subtitulo={`${scope.open} aberta${scope.open === 1 ? '' : 's'}`}
              onPress={() => go(scope.id)}
            />
          ))}
        </View>
      ) : null}

      {/* Anotações */}
      <View style={{ gap: 0 }}>
        <Text variant="section" style={{ paddingBottom: 6 }}>
          Anotações em tarefas
        </Text>
        {notes.length === 0 ? (
          <Text
            variant="body"
            color={colors.inkMuted}
            style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.hairline }}
          >
            Nenhuma tarefa com anotação.
          </Text>
        ) : (
          notes.map(({ task, text }) => (
            <Pressable
              key={task.id}
              accessibilityRole="button"
              onPress={() => router.push(`/task/${task.id}` as never)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                paddingVertical: 10,
                borderTopWidth: 1,
                borderTopColor: colors.hairline,
                minHeight: 54,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Icon name="document-text-outline" size={18} color={colors.inkMuted} />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {task.titulo}
                </Text>
                <Text variant="caption" muted numberOfLines={2}>
                  {text}
                </Text>
              </View>
            </Pressable>
          ))
        )}
      </View>
    </View>
  )
}
