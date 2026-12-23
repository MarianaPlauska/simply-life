import type { ReactNode } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useWorkspace } from '../../layout/useWorkspace'
import { DESKTOP_SIDEBAR_COLLAPSED } from '../layout/DesktopSidebar'
import { DESKTOP_PAD_H } from '../dashboard/TabShell'

/** Lista e editor lado a lado quando sobram 720 de largura útil (tablet deitado e computador). */
export function useDuasColunas(): boolean
{
  const { width, showRail } = useWorkspace()
  const util = showRail ? width - DESKTOP_SIDEBAR_COLLAPSED - DESKTOP_PAD_H * 2 : width
  return util >= 720
}

export function DuasColunas({ lista, detalhe }: { lista: ReactNode; detalhe: ReactNode })
{
  const { colors, space } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'stretch', width: '100%' }}>
      <View style={{ flex: 2, minWidth: 260, maxWidth: 380, paddingRight: space.lg }}>{lista}</View>
      <View style={{ flex: 3, minWidth: 0, borderLeftWidth: 1, borderLeftColor: colors.hairline, paddingLeft: space.xl }}>
        {/* largura de leitura confortável */}
        <View style={{ width: '100%', maxWidth: 680 }}>{detalhe}</View>
      </View>
    </View>
  )
}

/** Linha de lista: título, uma linha de apoio e, à direita, um número ou marca. */
export function LinhaDeLista({
  titulo,
  apoio,
  direita,
  ativa,
  onPress,
}: {
  titulo: string
  apoio?: string
  direita?: ReactNode
  ativa?: boolean
  onPress: () => void
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(ativa) }}
      accessibilityLabel={titulo}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 56,
        paddingVertical: 10,
        paddingHorizontal: 8,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
        backgroundColor: ativa ? colors.fill : 'transparent',
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Lexend_500Medium' }}>{titulo}</Text>
        {apoio ? <Text variant="caption" muted numberOfLines={1}>{apoio}</Text> : null}
      </View>
      {direita}
    </Pressable>
  )
}
