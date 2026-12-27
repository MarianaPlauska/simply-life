import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { Screen, Text, PrimaryButton } from '../src/ui'
import { useTheme } from '../src/theme/ThemeProvider'
import { StackHeader } from '../src/components/layout/StackHeader'
import { usePlayStore } from '../src/store/playStore'
import { useHomePlay } from '../src/hooks/useHomePlay'
import { safeBack } from '../src/lib/safeBack'

/** Álbum das cartas já reveladas. Nada daqui é apagado quando o dia passa. */
export default function CartasScreen()
{
  const { space, colors } = useTheme()
  const router = useRouter()
  const cards = usePlayStore((s) => s.cards)
  const play = useHomePlay()

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader title="Suas cartas" subtitle="Cada carta revelada fica aqui. O dia em branco não apaga nenhuma." />
      <View style={{ gap: space.md, paddingBottom: 48 }}>
        {!play.revealed ? (
          <PrimaryButton
            label="Revelar a de hoje"
            onPress={() =>
            {
              play.reveal()
              safeBack(router, '/')
            }}
          />
        ) : (
          <View style={{ gap: 4, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.hairline }}>
            <Text variant="caption" muted>Hoje</Text>
            <Text variant="body">{play.card.text}</Text>
          </View>
        )}
        {cards.filter((card) => card.id !== play.card.id).map((card) => (
          <View key={card.id} style={{ gap: 4, paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.hairline }}>
            <Text variant="caption" muted>{card.day}</Text>
            <Text variant="body">{card.text}</Text>
          </View>
        ))}
      </View>
    </Screen>
  )
}
