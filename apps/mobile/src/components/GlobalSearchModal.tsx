import { useEffect, useMemo, useState } from 'react'
import { Platform, Pressable, ScrollView, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
  searchEverything,
  type GlobalSearchHit,
  type GlobalSearchKind,
  type GlobalSearchNote,
} from '@simply-life/shared'
import { CloseButton, Text } from '../ui'
import { Icon } from '../ui/Icon'
import { Modal } from '../ui/Modal'
import { useTheme } from '../theme/ThemeProvider'
import { useDataStore } from '../store/dataStore'
import { applyFinanceExtras, useFinanceExtrasStore } from '../store/financeExtrasStore'
import { useGlobalSearchStore } from '../store/globalSearchStore'
import { useNotesStore } from '../store/notesStore'

const KIND_LABELS: Record<GlobalSearchKind, string> = {
  task: 'Tarefa',
  finance: 'Carteira',
  note: 'Nota',
  health: 'Saúde',
}

/** Busca global unificada (Tarefas, Carteira, Anotações e Saúde), com atalho Cmd+K / Ctrl+K na web. */
export function GlobalSearchModal()
{
  const { colors, space, radius, elevation } = useTheme()
  const router = useRouter()
  const open = useGlobalSearchStore((s) => s.open)
  const closeSearch = useGlobalSearchStore((s) => s.closeSearch)
  const toggleSearch = useGlobalSearchStore((s) => s.toggleSearch)
  const tasks = useDataStore((s) => s.tasks) ?? []
  const rawFinance = useDataStore((s) => s.finance) ?? []
  const humor = useDataStore((s) => s.humor) ?? []
  const finExtras = useFinanceExtrasStore()
  const noteItems = useNotesStore((s) => s.items) ?? []
  const refreshNotes = useNotesStore((s) => s.refresh)
  const [query, setQuery] = useState('')

  useEffect(() =>
  {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return
    const onKey = (e: KeyboardEvent) =>
    {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')
      {
        e.preventDefault()
        toggleSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggleSearch])

  useEffect(() =>
  {
    if (!open)
    {
      setQuery('')
      return
    }
    void refreshNotes()
    void finExtras.hydrate()
  }, [open, refreshNotes, finExtras])

  const hits = useMemo<GlobalSearchHit[]>(() =>
  {
    if (!open) return []
    const finance = applyFinanceExtras(rawFinance, finExtras)
    const notes: GlobalSearchNote[] = noteItems.map((n) => ({
      id: String(n.id),
      titulo: n.titulo,
      conteudo: n.conteudo,
      fixado: Boolean(n.fixado),
      categoria: n.categoria,
    }))
    return searchEverything(query, { tasks, finance, notes, humor }, 20)
  }, [open, query, tasks, rawFinance, finExtras, noteItems, humor])

  const openHit = (hit: GlobalSearchHit) =>
  {
    closeSearch()
    router.push(hit.route as never)
  }

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={closeSearch}>
      <Pressable
        accessibilityLabel="Fechar busca"
        onPress={closeSearch}
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: 'flex-start',
          alignItems: 'center',
          paddingTop: 64,
          paddingHorizontal: space.md,
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            width: '100%',
            maxWidth: 560,
            maxHeight: '76%',
            backgroundColor: colors.elevated,
            borderRadius: radius.card,
            borderWidth: 1,
            borderColor: colors.cardRim,
            padding: space.md,
            gap: space.sm,
            ...elevation.fab,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              borderBottomWidth: 1,
              borderBottomColor: colors.hairlineStrong,
              paddingBottom: 8,
            }}
          >
            <Icon name="search-outline" size={20} color={colors.inkMuted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar em tarefas, gastos, notas e humor"
              placeholderTextColor={colors.inkFaint}
              autoFocus
              returnKeyType="search"
              style={{
                flex: 1,
                minHeight: 44,
                color: colors.ink,
                fontSize: 16,
              }}
            />
            <CloseButton onPress={closeSearch} label="Fechar busca" />
          </View>

          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 2 }}>
            {query.trim().length === 0 ? (
              <Text variant="caption" color={colors.inkMuted} style={{ paddingVertical: space.md }}>
                Digite uma palavra, valor ou assunto. Na web você também pode abrir com Cmd+K ou Ctrl+K.
              </Text>
            ) : hits.length === 0 ? (
              <Text variant="caption" color={colors.inkMuted} style={{ paddingVertical: space.md }}>
                Nada encontrado para "{query.trim()}".
              </Text>
            ) : hits.map((hit, idx) => (
              <Pressable
                key={`${hit.kind}-${hit.id}`}
                accessibilityRole="button"
                onPress={() => openHit(hit)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 52,
                  paddingVertical: 8,
                  borderTopWidth: idx > 0 ? 1 : 0,
                  borderTopColor: colors.hairline,
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <Text variant="micro" color={colors.brandInk} style={{ width: 60 }}>
                  {KIND_LABELS[hit.kind]}
                </Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="body" numberOfLines={1}>{hit.title}</Text>
                  <Text variant="caption" color={colors.inkMuted} numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                    {hit.subtitle}
                  </Text>
                </View>
                <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
              </Pressable>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}
