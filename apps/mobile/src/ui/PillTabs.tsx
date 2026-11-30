import { View } from 'react-native'
import { COMPONENT_SPEC } from '@simply-life/ui-tokens'
import { Text } from './Text'
import { PressableScale } from './PressableScale'
import { useTheme } from '../theme/ThemeProvider'
import { hapticSelect } from '../lib/haptics'

export type PillTab<T extends string> = {
  id: T
  label: string
  count?: number
}

/** Trilha única: Dump, Tarefa, Gasto e Nota no mesmo controle. */
export function PillTabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: PillTab<T>[]
  value: T
  onChange: (id: T) => void
})
{
  const { colors, radius } = useTheme()
  const spec = COMPONENT_SPEC.PillTabs

  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
        padding: 3,
        borderRadius: radius.pill,
        backgroundColor: colors.fill,
      }}
    >
      {tabs.map((tab) =>
      {
        const active = tab.id === value
        const label =
          typeof tab.count === 'number'
            ? `${tab.label} · ${tab.count}`
            : tab.label
        return (
          <PressableScale
            key={tab.id}
            onPress={() =>
            {
              hapticSelect()
              onChange(tab.id)
            }}
            style={{
              flex: 1,
              minHeight: spec.height,
              paddingHorizontal: 8,
              borderRadius: radius.pill,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: active ? colors.elevated : 'transparent',
            }}
          >
            <Text
              variant="label"
              color={active ? colors.ink : colors.inkMuted}
            >
              {label}
            </Text>
          </PressableScale>
        )
      })}
    </View>
  )
}
