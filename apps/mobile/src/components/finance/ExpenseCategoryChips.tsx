import { useEffect } from 'react'
import { ScrollView, View } from 'react-native'
import { type FinanceCategory } from '@simply-life/shared'
import { Text, PressableScale, PrimaryButton } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useCategoryMetaStore } from '../../store/categoryMetaStore'
import { FinanceIcon } from '../../lib/financeIcons'
import { useFixaMetaStore } from '../../store/fixaMetaStore'
import { FIXA_URGENCIA_LABELS } from '../../lib/fixaMeta'
import { useCategoriasCurtas } from './useCategoriasCurtas'

export { DEFAULT_CATEGORY_ICONS as EXPENSE_CATEGORY_ICONS } from '../../lib/categoryMeta'

type Props = {
  value: FinanceCategory
  onChange: (cat: FinanceCategory) => void
  onEditCategories?: () => void
}

/** Chips de categoria com ícone personalizável */
export function ExpenseCategoryChips({ value, onChange, onEditCategories }: Props)
{
  const { colors } = useTheme()
  const hydrate = useCategoryMetaStore((s) => s.hydrate)
  const resolve = useCategoryMetaStore((s) => s.resolve)
  const map = useCategoryMetaStore((s) => s.map)
  const listIds = useCategoryMetaStore((s) => s.ids)
  const ids = listIds()
  const cats = useCategoriasCurtas(ids, value)

  useEffect(() =>
  {
    void hydrate()
  }, [hydrate])

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="bodyStrong">Categoria</Text>
        {onEditCategories ? (
          <PrimaryButton
            label="Editar"
            variant="link"
            size="sm"
            onPress={onEditCategories}
          />
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, paddingVertical: 2 }}>
        {cats.visiveis.map((id) =>
        {
          const meta = resolve(id)
          const active = value === id
          void map
          return (
            <PressableScale
              key={id}
              onPress={() => onChange(id)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={meta.label}
              style={{
                minHeight: 44,
                minWidth: 44,
                paddingHorizontal: 4,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderBottomWidth: 2,
                borderBottomColor: active ? colors.axel : 'transparent',
              }}
            >
              <FinanceIcon name={String(meta.icon)} size={18} color={active ? colors.ink : colors.inkMuted} />
              <Text variant="caption" color={active ? colors.ink : colors.inkMuted}>{meta.label}</Text>
            </PressableScale>
          )
        })}
        {cats.escondidas > 0 ? (
          <PressableScale
            onPress={cats.alternar}
            accessibilityRole="button"
            style={{ minHeight: 44, paddingHorizontal: 4, justifyContent: 'center' }}
          >
            <Text variant="caption" color={colors.brandInk}>
              {cats.aberto ? 'Ver menos' : `Ver mais (${cats.escondidas})`}
            </Text>
          </PressableScale>
        ) : null}
      </View>
    </View>
  )
}

type Fixa = {
  id: string
  nome: string
  valor: number
  categoria: string
}

/** Atalhos a partir das contas fixas cadastradas */
export function ExpenseFixasChips({
  fixas,
  onPick,
  onEditFixas,
}: {
  fixas: Fixa[]
  onPick: (fixa: Fixa) => void
  onEditFixas?: () => void
})
{
  const { colors } = useTheme()
  const hydrate = useFixaMetaStore((s) => s.hydrate)
  const resolve = useFixaMetaStore((s) => s.resolve)
  const map = useFixaMetaStore((s) => s.map)

  useEffect(() =>
  {
    void hydrate()
  }, [hydrate])

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text variant="bodyStrong">Contas fixas</Text>
        {onEditFixas ? (
          <PrimaryButton
            label="Editar"
            variant="link"
            size="sm"
            onPress={onEditFixas}
          />
        ) : null}
      </View>
      {fixas.length === 0 ? (
        <Text variant="caption" muted>
          Nenhuma fixa ainda. Toque em Editar para criar.
        </Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingVertical: 2 }}
        >
          {fixas.slice(0, 12).map((f) =>
          {
            const meta = resolve(f.id, f.categoria)
            void map
            return (
              <PressableScale
                key={f.id}
                onPress={() => onPick(f)}
                accessibilityLabel={`Usar ${f.nome}`}
                style={{
                  minHeight: 44,
                  paddingHorizontal: 4,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <FinanceIcon name={meta.icon} size={18} color={meta.urgencia === 1 ? colors.danger : colors.inkMuted} />
                <Text variant="caption" numberOfLines={1}>
                  {f.nome}
                </Text>
                {meta.urgencia === 1 ? (
                  <Text variant="caption" color={colors.danger} style={{ fontWeight: '600' }}>
                    {FIXA_URGENCIA_LABELS[1]}
                  </Text>
                ) : null}
              </PressableScale>
            )
          })}
        </ScrollView>
      )}
    </View>
  )
}
