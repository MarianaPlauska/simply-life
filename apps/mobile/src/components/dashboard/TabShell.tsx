import { type ReactNode } from 'react'
import { View } from 'react-native'
import { useWorkspace } from '../../layout/useWorkspace'
import { useTheme } from '../../theme/ThemeProvider'

/** Conteúdo no computador: coluna centralizada com teto, para não esticar em telas largas. */
export const DESKTOP_CONTENT_MAX = 1280
export const DESKTOP_GUTTER = 20
/** margem lateral padrão no computador */
export const DESKTOP_PAD_H = 32

/**
 * Container responsivo.
 * Celular: largura útil total.
 * Tablet em pé: coluna confortável centralizada (ou largura útil toda com fullWidth para Kanban/Meu Mundo).
 * Tablet deitado / Desktop: usa a largura útil com teto DESKTOP_CONTENT_MAX.
 */
export function TabShell({ children, fullWidth = false }: { children: ReactNode; fullWidth?: boolean })
{
  const { contentMaxWidth, showRail, isTabletPortrait, padH, layout } = useWorkspace()
  const { space } = useTheme()
  const maxWidth = fullWidth
    ? (showRail ? DESKTOP_CONTENT_MAX : undefined)
    : isTabletPortrait
      ? layout.larguraConteudo + (showRail ? padH * 2 : 0)
      : showRail
        ? DESKTOP_CONTENT_MAX
        : contentMaxWidth
  const capped = maxWidth != null

  return (
    <View
      style={{
        gap: showRail ? 16 : isTabletPortrait ? space.lg : space.xl,
        paddingTop: showRail ? (isTabletPortrait ? 16 : 24) : space.md,
        paddingBottom: showRail ? space.lg : space.md,
        // Sem rail: o padding lateral já vem do Screen
        paddingHorizontal: showRail ? padH : 0,
        maxWidth,
        alignSelf: capped ? 'center' : 'stretch',
        width: '100%',
      }}
    >
      {children}
    </View>
  )
}
