import { View, StyleSheet } from 'react-native'
import { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { Icon } from '../ui/Icon'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale, Text } from '../ui'
import { useTheme } from '../theme/ThemeProvider'
import { useModules } from '../hooks/useModules'
import type { AppModuleGroup } from '../lib/appModules'

const ICONS: Record<string, keyof typeof Icon.glyphMap> = {
  index: 'home-outline',
  kanban: 'checkbox-outline',
  saude: 'heart-outline',
  financeiro: 'wallet-outline',
}

const LABELS: Record<string, string> = {
  index: 'Início',
  kanban: 'Tarefas',
  saude: 'Saúde',
  financeiro: 'Carteira',
}

const ROUTE_GROUP: Record<string, AppModuleGroup | undefined> = {
  kanban: 'tarefas',
  saude: 'saude',
  financeiro: 'carteira',
}

/** Quatro destinos. A ação nova fica no cabeçalho de cada tela. */
const BAR_H = 58

export function TabBarWithFab({ state, navigation }: BottomTabBarProps)
{
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const modules = useModules()
  const activeName = state.routes[Math.max(0, state.index)]?.name ?? 'index'
  // Aba de um grupo que a pessoa não usa não aparece (volta em Preferências)
  const routes = state.routes.filter((r) =>
  {
    const g = ROUTE_GROUP[r.name]
    return !g || modules.group(g) || r.name === activeName
  })
  // Coral só na aba ativa. O + não corta a barra.
  const barBg = colors.navBg
  const idleFg = colors.navInk
  const activeBg = colors.navActiveBg
  const activeFg = colors.navActiveInk

  const renderTab = (route: (typeof routes)[number], i: number) =>
  {
    const focused = route.name === activeName
    const outline = ICONS[route.name] ?? 'ellipse-outline'
    const filled = outline.replace('-outline', '') as keyof typeof Icon.glyphMap
    const label = LABELS[route.name] ?? route.name

    return (
      <PressableScale
        key={route.key}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected: focused }}
        onPress={() => navigation.navigate(route.name)}
        style={styles.slot}
      >
        <View
          style={[
            styles.tabInner,
            focused
              ? {
                  backgroundColor: activeBg,
                  borderRadius: 14,
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                }
              : null,
          ]}
        >
          <Icon
            name={focused ? filled : outline}
            size={20}
            color={focused ? activeFg : idleFg}
          />
          <Text
            variant="micro"
            style={{
              color: focused ? activeFg : idleFg,
              fontWeight: focused ? '700' : '600',
              fontSize: 12,
              lineHeight: 16,
              marginTop: 2,
            }}
          >
            {label}
          </Text>
        </View>
      </PressableScale>
    )
  }

  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: barBg,
          borderTopWidth: 1,
          borderTopColor: colors.navBorder,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      <View style={[styles.bar, { height: BAR_H, maxWidth: 560, width: '100%', alignSelf: 'center' }]}>
        {routes.map((route) => renderTab(route, 0))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 4,
    paddingHorizontal: 8,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  slot: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
})
