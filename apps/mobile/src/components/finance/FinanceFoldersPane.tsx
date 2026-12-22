import { useEffect, useMemo } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  formatBRL,
  monthExpenseTotal,
  monthIncomeTotal,
  txsForFolder,
} from '@simply-life/shared'
import { Text, EmptyState, Icon } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useKanbanListsStore } from '../../store/kanbanListsStore'

/** Mesmas pastas das tarefas — gastos relacionados compartilham histórico. */
export function FinanceFoldersPane()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const txs = useDataStore((s) => s.finance)
  const lists = useKanbanListsStore((s) => s.lists)
  const hydrate = useKanbanListsStore((s) => s.hydrate)
  const addList = useKanbanListsStore((s) => s.addList)

  useEffect(() =>
  {
    hydrate()
  }, [hydrate])

  const loose = useMemo(() => txsForFolder(txs, 'loose'), [txs])
  const rows = useMemo(
    () =>
      lists.map((list) =>
      {
        const items = txsForFolder(txs, list.id)
        return {
          list,
          items,
          gasto: monthExpenseTotal(items),
          receita: monthIncomeTotal(items),
        }
      }),
    [lists, txs],
  )

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Nova pasta"
          onPress={() =>
          {
            const created = addList('Nova pasta')
            if (created) router.push(`/pasta/${created.id}` as never)
          }}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            minHeight: 44,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="add" size={16} weight="regular" color={colors.brandInk} />
          <Text variant="label" color={colors.brandInk} style={{ fontFamily: 'Lexend_500Medium' }}>
            Nova pasta
          </Text>
        </Pressable>
      </View>

      {rows.map((row, idx) => (
        <Pressable
          key={row.list.id}
          accessibilityRole="button"
          accessibilityLabel={row.list.name}
          onPress={() => router.push(`/pasta/${row.list.id}` as never)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 56,
            paddingVertical: 10,
            borderTopWidth: idx > 0 ? 1 : 0,
            borderTopColor: colors.hairline,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="folder" size={20} weight="regular" color={colors.inkMuted} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Lexend_500Medium' }}>
              {row.list.name}
            </Text>
            <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
              {row.items.length} lançamento{row.items.length === 1 ? '' : 's'}
              {row.gasto > 0 ? ` · ${formatBRL(row.gasto)}` : ''}
              {row.receita > 0 ? ` · +${formatBRL(row.receita)}` : ''}
            </Text>
          </View>
          <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
        </Pressable>
      ))}

      {loose.length > 0 ? (
        <View
          style={{
            gap: 2,
            paddingVertical: 12,
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
          }}
        >
          <Text variant="bodyStrong">Sem pasta</Text>
          <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
            {loose.length} lançamento{loose.length === 1 ? '' : 's'} · {formatBRL(monthExpenseTotal(loose))}
          </Text>
        </View>
      ) : null}

      {lists.length === 0 ? (
        <EmptyState
          title="Nenhuma pasta"
          body="Crie uma pasta para agrupar gastos por projeto ou viagem."
          icon="folder-outline"
        />
      ) : null}
    </View>
  )
}
