import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { SyncHint } from '../SyncHint'
import { useWorkspace } from '../../layout/useWorkspace'
import { WEB_DISPLAY_FONT } from './web/webTypography'

/**
 * Título de tela — build web. Só troca a fonte do título para a serifada
 * quando há espaço de desktop (showRail); em largura estreita (o mesmo
 * corte usado pelo app nativo) fica idêntico ao ScreenIntro.tsx original,
 * porque isso é o que roda quando alguém abre a build web num celular.
 */
export function ScreenIntro({
  title,
  subtitle,
  right,
}: {
  title: string
  subtitle?: string
  /** ícones de ação na linha do título */
  right?: ReactNode
})
{
  const { space } = useTheme()
  const { showRail } = useWorkspace()

  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 }}>
        {showRail ? (
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: WEB_DISPLAY_FONT, fontSize: 28, lineHeight: 38, letterSpacing: -0.4 }}>
            {title}
          </Text>
        ) : (
          <Text variant="section" numberOfLines={1} style={{ flex: 1, fontSize: 28, lineHeight: 34 }}>
            {title}
          </Text>
        )}
        {right}
      </View>
      {subtitle ? (
        <Text variant="caption" muted style={{ maxWidth: 600 }}>
          {subtitle}
        </Text>
      ) : null}
      <View style={{ marginTop: space.xs }}>
        <SyncHint />
      </View>
    </View>
  )
}
