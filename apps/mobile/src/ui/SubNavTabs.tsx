import { Pressable, ScrollView, View } from 'react-native'
import { useWebDesk } from '../components/dashboard/web/webBox'
import { useRipple } from './ripple'
import { Text } from './Text'
import { PressableScale } from './PressableScale'
import { Icon, type IconName } from './Icon'
import { useTheme } from '../theme/ThemeProvider'
import { hapticSelect } from '../lib/haptics'

export type SubNavTab<T extends string> = {
  id: T
  label: string
  count?: number
  icon?: IconName
}

/** Sub-navegação com divisória fina - padrão web AXEL */
export function SubNavTabs<T extends string>({
  tabs,
  value,
  onChange,
  accent = 'health',
  variant = 'line',
}: {
  tabs: SubNavTab<T>[]
  value: T
  onChange: (id: T) => void
  accent?: 'health' | 'finance' | 'axel'
  /** segment = cápsula; line = texto com risco embaixo, sem pílula */
  variant?: 'segment' | 'line'
})
{
  const { colors } = useTheme()
  const ripple = useRipple()
  const accentColor =
    accent === 'finance' ? colors.finance : accent === 'axel' ? colors.axel : colors.health
  const desk = useWebDesk()

  // poucas abas sem ícone: controle segmentado, no celular e no computador
  if (variant !== 'line' && !tabs.some((tab) => tab.icon) && tabs.length <= 4)
  {
    return (
      <View
        style={{
          flexDirection: 'row',
          padding: 3,
          borderRadius: 999,
          backgroundColor: colors.fill,
          gap: 2,
        }}
      >
        {tabs.map((tab) =>
        {
          const active = tab.id === value
          return (
            <PressableScale
              key={tab.id}
              onPress={() =>
              {
                hapticSelect()
                onChange(tab.id)
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={{
                flex: 1,
                minHeight: 44,
                borderRadius: 999,
                alignItems: 'center',
                justifyContent: 'center',
                paddingHorizontal: 6,
                backgroundColor: active ? colors.elevated : 'transparent',
              }}
            >
              <Text
                variant="label"
                numberOfLines={1}
                color={active ? colors.ink : colors.inkMuted}
                style={{ fontWeight: active ? '600' : '500', fontSize: 13, textAlign: 'center' }}
              >
                {tab.count ? `${tab.label} · ${tab.count}` : tab.label}
              </Text>
            </PressableScale>
          )
        })}
      </View>
    )
  }

  // celular com ícone: fileira de toque, sem sublinhado de site
  if (!desk && tabs.some((tab) => tab.icon))
  {
    return (
      <View style={{ flexDirection: 'row', gap: 4 }}>
        {tabs.map((tab) =>
        {
          const active = tab.id === value
          return (
            <Pressable
              key={tab.id}
              onPress={() =>
              {
                hapticSelect()
                onChange(tab.id)
              }}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={tab.count ? `${tab.label}, ${tab.count}` : tab.label}
              android_ripple={ripple}
              style={{
                flex: 1,
                minHeight: 64,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                borderRadius: 16,
                backgroundColor: active ? colors.fill : 'transparent',
              }}
            >
              <View style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}>
                {tab.icon ? (
                  <Icon name={tab.icon} size={22} color={active ? accentColor : colors.inkMuted} />
                ) : null}
                {tab.count ? (
                  <View
                    style={{
                      position: 'absolute',
                      top: -4,
                      right: -8,
                      minWidth: 16,
                      height: 16,
                      paddingHorizontal: 3,
                      borderRadius: 999,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: active ? accentColor : colors.elevated,
                    }}
                  >
                    <Text variant="micro" color={active ? colors.axelOnFill : colors.ink} style={{ fontSize: 12, lineHeight: 16 }}>
                      {tab.count}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                variant="label"
                numberOfLines={1}
                color={active ? colors.ink : colors.inkMuted}
                style={{ fontSize: 12, lineHeight: 14, fontWeight: active ? '600' : '500', textAlign: 'center' }}
              >
                {tab.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    )
  }

  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {tabs.map((tab) =>
          {
            const active = tab.id === value
            const label = tab.count ? `${tab.label} · ${tab.count}` : tab.label
            return (
              <PressableScale
                key={tab.id}
                onPress={() =>
                {
                  hapticSelect()
                  onChange(tab.id)
                }}
                style={{
                  minHeight: 48,
                  paddingHorizontal: 12,
                  paddingVertical: 12,
                  justifyContent: 'center',
                  borderBottomWidth: 2,
                  // seleção no app todo: traço coral, texto em tinta
                  borderBottomColor: active ? colors.axel : 'transparent',
                  marginBottom: -1,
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
      </ScrollView>
    </View>
  )
}
