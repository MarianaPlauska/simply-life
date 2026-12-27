import { View, StyleSheet } from 'react-native'
import { BottomTabBarProps } from '@react-navigation/bottom-tabs'
import { Icon } from '../ui/Icon'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { PressableScale, Text } from '../ui'
import { useTheme } from '../theme/ThemeProvider'
import { useWorkspace } from '../layout/useWorkspace'
import { useModules } from '../hooks/useModules'
import { useCaptureStore, type CaptureKind } from '../store/captureStore'
import { hapticLight } from '../lib/haptics'
import type { AppModuleGroup } from '../lib/appModules'

const ICONS: Record<string, keyof typeof Icon.glyphMap> = {
  index: 'home-outline',
  kanban: 'checkbox-outline',
  saude: 'heart-outline',
  financeiro: 'wallet-outline',
  diario: 'book-outline',
}

const LABELS: Record<string, string> = {
  index: 'Início',
  kanban: 'Tarefas',
  saude: 'Saúde',
  financeiro: 'Carteira',
  diario: 'Diário',
}

const ROUTE_GROUP: Record<string, AppModuleGroup | undefined> = {
  kanban: 'tarefas',
  saude: 'saude',
  financeiro: 'carteira',
}

/** Telas das tabs que não ganham botão na barra do celular */
const FORA_DA_BARRA = new Set(['diario'])

function aberturaDaAba(nome: string): { kind: CaptureKind; studio: boolean; label: string }
{
  if (nome === 'kanban') return { kind: 'task', studio: false, label: 'Nova tarefa' }
  if (nome === 'financeiro') return { kind: 'expense', studio: true, label: 'Novo lançamento' }
  if (nome === 'saude') return { kind: 'note', studio: false, label: 'Nova nota' }
  return { kind: 'dump', studio: false, label: 'Nova entrada' }
}

/** Quatro destinos, com o + no vão entre Tarefas e Saúde. */
const BAR_H = 58
const FAB = 52

export function TabBarWithFab({ state, navigation }: BottomTabBarProps)
{
  const { colors } = useTheme()
  const { isTabletPortrait } = useWorkspace()
  const insets = useSafeAreaInsets()
  const modules = useModules()
  const openCapture = useCaptureStore((s) => s.openCapture)
  const activeName = state.routes[Math.max(0, state.index)]?.name ?? 'index'
  // Aba de um grupo que a pessoa não usa não aparece (volta em Preferências).
  // Diário fica fora da barra do celular (5 abas + o + apertavam); abre pelo livro no topo do Início.
  const routes = state.routes.filter((r) =>
  {
    if (FORA_DA_BARRA.has(r.name)) return false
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

  const abertura = aberturaDaAba(activeName)
  const corte = Math.min(2, routes.length)
  const esquerda = routes.slice(0, corte)
  const direita = routes.slice(corte)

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
      <View style={styles.fabLane} pointerEvents="box-none">
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={abertura.label}
          onPress={() =>
          {
            hapticLight()
            openCapture(abertura.kind, null, { studio: abertura.studio })
          }}
          style={{
            width: FAB,
            height: FAB,
            borderRadius: FAB / 2,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.axelFill,
            borderWidth: 4,
            borderColor: barBg,
          }}
        >
          <Icon name="add" size={28} color={colors.axelOnFill} />
        </PressableScale>
      </View>
      <View style={[styles.bar, { height: BAR_H, maxWidth: isTabletPortrait ? 640 : 560, width: '100%', alignSelf: 'center', marginTop: -22 }]}>
        {esquerda.map((route) => renderTab(route, 0))}
        <View style={{ width: FAB }} />
        {direita.map((route) => renderTab(route, 0))}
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
    paddingTop: 8,
    paddingHorizontal: 8,
  },
  fabLane: {
    alignItems: 'center',
    zIndex: 2,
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
