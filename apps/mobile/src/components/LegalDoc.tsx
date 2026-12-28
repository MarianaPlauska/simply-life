import type { ReactNode } from 'react'
import { View } from 'react-native'
import { Screen, Text } from '../ui'
import { useTheme } from '../theme/ThemeProvider'

type Props = {
  titulo: string
  atualizado: string
  secoes: { titulo: string; itens: string[] }[]
  children?: ReactNode
}

/** Texto longo (Termos e Privacidade): letra maior, cor cheia e linha curta para ler sem esforço. */
export function LegalDoc({ titulo, atualizado, secoes, children }: Props)
{
  const { space } = useTheme()
  return (
    <Screen scroll>
      <View style={{ gap: 36, paddingVertical: space.xl, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
        <View style={{ gap: space.sm }}>
          <Text variant="title" accessibilityRole="header" style={{ fontSize: 32, lineHeight: 40, letterSpacing: -0.4 }}>
            {titulo}
          </Text>
          <Text variant="body" muted>{atualizado}</Text>
        </View>
        {secoes.map((s) => (
          <View key={s.titulo} style={{ gap: 12 }}>
            <Text variant="section" accessibilityRole="header" style={{ fontSize: 22, lineHeight: 30 }}>{s.titulo}</Text>
            {s.itens.map((t) => (
              <Text key={t} style={{ fontSize: 17, lineHeight: 28, fontVariant: [] }}>{t}</Text>
            ))}
          </View>
        ))}
        {children}
      </View>
    </Screen>
  )
}
