import { useWindowDimensions } from 'react-native'
import { BREAKPOINT } from '@simply-life/ui-tokens'
import { layoutDaTela } from '@simply-life/shared'
import { usePrefsStore } from '../store/prefsStore'

const RAIL_ABERTO = 256
const RAIL_FECHADO = 76
const RAIL_FECHADO_RETRATO = 68

export function useWorkspace()
{
  const { width, height } = useWindowDimensions()
  const railFechadoPref = Boolean(usePrefsStore((s) => s.prefs.sidebar_collapsed))
  const isMobile = width < BREAKPOINT.tablet
  const isTablet = width >= BREAKPOINT.tablet && width < BREAKPOINT.desktop
  const isDesktop = width >= BREAKPOINT.desktop
  const isPortrait = height >= width
  const isLandscape = width > height
  const showRail = !isMobile
  // tablet em retrato usa barra recolhida mais enxuta (68dp) para sobrar largura útil
  const rail = !showRail
    ? 0
    : isTablet
      ? (isPortrait ? RAIL_FECHADO_RETRATO : RAIL_FECHADO)
      : railFechadoPref
        ? RAIL_FECHADO
        : RAIL_ABERTO
  const usableWidth = Math.max(0, width - rail)
  const layout = layoutDaTela(width, height, usableWidth)
  const isTabletPortrait = layout.tabletRetrato
  const isTabletLandscape = layout.classe === 'tablet-landscape'

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    isPortrait,
    isLandscape,
    isTabletPortrait,
    isTabletLandscape,
    showRail,
    railWidth: rail,
    usableWidth,
    padH: layout.paddingHorizontal,
    layout,
    contentMaxWidth: isDesktop
      ? undefined
      : layout.classe !== 'compact'
        ? layout.larguraConteudo
        : (undefined as number | undefined),
  }
}
