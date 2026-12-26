import { useEffect, useMemo, useState } from 'react'
import { View, TextInput } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '../../ui/Icon'
import {
  buildLifeScopeSnapshots,
  buildLooseScopeSnapshot,
  buildUserScopeSnapshots,
  stripTaskDisplayNotes,
  type MobileTask,
} from '@simply-life/shared'
import { Text, EmptyState, PressableScale, PrimaryButton, PaneTitle } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useKanbanListsStore } from '../../store/kanbanListsStore'
import { FolderGlyph } from './FolderGlyph'
import { useWorkspace } from '../../layout/useWorkspace'
import { useWebDesk } from '../dashboard/web/webBox'
import { WebFoldersPane } from './web/WebFoldersPane'

type Props = { tasks: MobileTask[] }

/** Pastas em grade (ícone + contagem) e leitura das anotações de cada tarefa. */
export function KanbanFoldersPane({ tasks }: Props)
{
  // computador: tabela de pastas e anotações lado a lado; celular e tablet usam grade fluida
  const desk = useWebDesk()
  return desk ? <WebFoldersPane tasks={tasks} /> : <FoldersPaneStack tasks={tasks} />
}

function FoldersPaneStack({ tasks }: Props)
{
  const { colors, chart, space } = useTheme()
  const { layout, isTabletPortrait, usableWidth, padH } = useWorkspace()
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
  const availW = Math.min(usableWidth - padH * 2, isTabletPortrait ? layout.larguraConteudo : 960)
  const cols = layout.classe === 'compact' ? 3 : isTabletPortrait ? 4 : 5
  const tile = Math.max(88, Math.min(136, Math.floor((availW - 16 * (cols - 1)) / cols)))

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
    <View style={{ gap: space.md }}>
      <PaneTitle title="Pastas" subtitle="Organize por escopo e leia as anotações de cada tarefa." />

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          minHeight: 44,
          borderRadius: 999,
          paddingHorizontal: 14,
          backgroundColor: colors.surface,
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

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="section">
          Minhas pastas
        </Text>
        <Text variant="caption" muted>
          {folders.length} pasta{folders.length === 1 ? '' : 's'}
        </Text>
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        <PressableScale
          accessibilityLabel="Criar pasta"
          onPress={() => setNaming(true)}
          style={{ width: tile, alignItems: 'center', gap: 12, paddingVertical: 4 }}
        >
          <FolderGlyph color={colors.axel} plus size={tile - 8} />
          <Text variant="bodyStrong" style={{ fontSize: 13 }}>
            Nova pasta
          </Text>
          <Text variant="micro" muted>
            criar
          </Text>
        </PressableScale>
        {folders.map((scope) => (
          <PressableScale
            key={scope.id}
            onPress={() => go(scope.id)}
            style={{ width: tile, alignItems: 'center', gap: 12, paddingVertical: 4 }}
          >
            <FolderGlyph color={scope.color} size={tile - 8} />
            <Text variant="bodyStrong" numberOfLines={1} style={{ fontSize: 13 }}>
              {scope.name}
            </Text>
            <Text variant="micro" muted>
              {scope.total} tarefa{scope.total === 1 ? '' : 's'}
            </Text>
          </PressableScale>
        ))}
      </View>

      {naming ? (
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Nome da pasta"
            placeholderTextColor={colors.inkFaint}
            autoFocus
            style={{
              flex: 1,
              minHeight: 44,
              borderRadius: 14,
              paddingHorizontal: 14,
              color: colors.ink,
              backgroundColor: colors.surface,
              fontSize: 16,
            }}
            onSubmitEditing={create}
          />
          <PrimaryButton label="Criar" size="sm" onPress={create} />
        </View>
      ) : null}

      {lifeScopes.length > 0 ? (
        <View style={{ gap: 12 }}>
          <Text variant="section">
            Pilares
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            {lifeScopes.map((scope) => (
              <PressableScale
                key={scope.id}
                onPress={() => go(scope.id)}
                style={{ width: tile, alignItems: 'center', gap: 12 }}
              >
                <FolderGlyph color={scope.color} size={tile - 8} />
                <Text variant="bodyStrong" numberOfLines={1} style={{ fontSize: 13 }}>
                  {scope.name}
                </Text>
                <Text variant="micro" muted>
                  {scope.open} aberta{scope.open === 1 ? '' : 's'}
                </Text>
              </PressableScale>
            ))}
          </View>
        </View>
      ) : null}

      {loose.total > 0 ? (
        <PressableScale
          onPress={() => go('loose')}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 16,
            padding: 16,
            borderRadius: 14,
            backgroundColor: colors.elevated,
          }}
        >
          <FolderGlyph color={colors.inkMuted} size={48} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">Sem pasta</Text>
            <Text variant="caption" muted>
              {loose.total} tarefa{loose.total === 1 ? '' : 's'} soltas
            </Text>
          </View>
        </PressableScale>
      ) : null}

      <View style={{ gap: 12 }}>
        <Text variant="section">
          Anotações
        </Text>
        {notes.length === 0 ? (
          <EmptyState
            title="Nenhuma anotação ainda"
            body="Na ficha da tarefa, a aba Notas guarda contexto, sem lista de to-dos."
            icon="document-text-outline"
          />
        ) : (
          notes.map(({ task, text }) => (
            <PressableScale
              key={task.id}
              onPress={() => router.push(`/task/${task.id}` as never)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 16,
                padding: 16,
                borderRadius: 14,
                backgroundColor: colors.elevated,
                minHeight: 64,
              }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  backgroundColor: `${colors.axelFill}22`,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon name="document-text-outline" size={18} color={colors.axel} />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {task.titulo}
                </Text>
                <Text variant="caption" muted numberOfLines={2}>
                  {text}
                </Text>
              </View>
            </PressableScale>
          ))
        )}
      </View>
    </View>
  )
}
