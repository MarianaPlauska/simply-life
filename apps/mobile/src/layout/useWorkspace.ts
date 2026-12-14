import { useWindowDimensions } from 'react-native'
import { BREAKPOINT } from '@simply-life/ui-tokens'
import { layoutDaTela } from '@simply-life/shared'
import { usePrefsStore } from '../store/prefsStore'

const RAIL_ABERTO = 256
const RAIL_FECHADO = 76

export function useWorkspace()
{
  const { width, height } = useWindowDimensions()
  const railFechadoPref = Boolean(usePrefsStore((s) => s.prefs.sidebar_collapsed))
  const isMobile = width < BREAKPOINT.tablet
  const isTablet = width >= BREAKPOINT.tablet && width < BREAKPOINT.desktop
  const isDesktop = width >= BREAKPOINT.desktop
  const showRail = !isMobile
  // tablet em retrato começa com a barra fechada (DesktopSidebar)
  const rail = !showRail ? 0 : isTablet || railFechadoPref ? RAIL_FECHADO : RAIL_ABERTO
  const layout = layoutDaTela(width, height, width - rail)

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    showRail,
    layout,
    contentMaxWidth: isDesktop ? undefined : isTablet ? 720 : undefined as number | undefined,
  }
}
