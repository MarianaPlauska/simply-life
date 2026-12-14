import { View } from 'react-native'
import { Text } from '../../ui'
import { AxelFaceSun } from '../play/AxelFaceSun'
import { useTheme } from '../../theme/ThemeProvider'

/** Fala curta do AXEL, sem faixa e sem caixa. */
export function HealthAxelStrip({ message }: { message: string })
{
  const { colors } = useTheme()

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
      <AxelFaceSun size={48} />
      <Text variant="body" style={{ flex: 1 }} color={colors.ink}>
        {message}
      </Text>
    </View>
  )
}
