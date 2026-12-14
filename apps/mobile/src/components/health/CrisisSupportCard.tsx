import { Linking, Platform, View } from 'react-native'
import { Text, PrimaryButton } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'

const CVV_NUMBER = '188'

/** Apoio em crise — sempre visível em Saúde. Não substitui emergência (192 SAMU). */
export function CrisisSupportCard({ compact = false }: { compact?: boolean })
{
  const { colors, space } = useTheme()

  const callCvv = () =>
  {
    const tel = `tel:${CVV_NUMBER}`
    void Linking.openURL(tel).catch(() =>
    {
      /* web pode bloquear tel: */
    })
  }

  return (
    <View style={{ gap: space.sm, paddingVertical: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Icon name="call" size={20} color={colors.inkMuted} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong">Apoio emocional 24h</Text>
          <Text variant="caption" muted>CVV {CVV_NUMBER}</Text>
        </View>
      </View>
      <Text variant="body" muted>
        Se o momento está difícil, você pode ligar gratuitamente para o CVV ({CVV_NUMBER}).
        O SunFy organiza a rotina; não substitui atendimento profissional nem emergência
        médica (SAMU 192).
      </Text>
      {!compact ? (
        <Text variant="caption" muted>
          Também há chat em cvv.org.br. Em risco imediato à vida, procure o SAMU ou um serviço de
          urgência.
        </Text>
      ) : null}
      <View style={{ flexDirection: compact ? 'row' : 'column', gap: space.sm }}>
        <PrimaryButton
          label={`Ligar ${CVV_NUMBER}`}
          icon="call-outline"
          onPress={callCvv}
          style={compact ? { flex: 1 } : undefined}
        />
        {Platform.OS === 'web' ? (
          <PrimaryButton
            label="Site do CVV"
            variant="secondary"
            icon="globe-outline"
            onPress={() => void Linking.openURL('https://www.cvv.org.br')}
            style={compact ? { flex: 1 } : undefined}
          />
        ) : null}
      </View>
    </View>
  )
}
