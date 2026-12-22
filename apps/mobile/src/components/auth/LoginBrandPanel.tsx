import { View } from 'react-native'
import { BrandMark, SunFyWordmark } from '../BrandMark'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { LoginProductPreview } from './LoginProductPreview'

type Props = {
  /** Notebook (altura menor): prévia e tipo menores */
  compact?: boolean
  /** Tablet em pé: painel estreito e alto */
  narrow?: boolean
}

/** Painel lateral do tablet e do computador: petróleo liso, marca, uma frase e a prévia do produto. */
export function LoginBrandPanel({ compact = false, narrow = false }: Props)
{
  const { space, colors } = useTheme()
  const padX = narrow ? 36 : compact ? 48 : 72

  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.brand,
        justifyContent: 'space-between',
        paddingHorizontal: padX,
        paddingVertical: compact ? 32 : 48,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <BrandMark size={28} onFill />
        <SunFyWordmark color={colors.onBrand} style={{ fontSize: 20, lineHeight: 24, letterSpacing: -0.3 }} />
      </View>

      <View style={{ gap: compact ? space.lg : space.xl, maxWidth: 480, width: '100%' }}>
        <Text
          variant="hero"
          style={{
            color: colors.onBrand,
            fontSize: compact || narrow ? 26 : 30,
            lineHeight: compact || narrow ? 32 : 37,
            letterSpacing: -0.6,
          }}
        >
          Seu dia, suas tarefas e sua rotina num lugar só.
        </Text>
        <LoginProductPreview maxScale={compact ? 0.8 : 1} alta={narrow && !compact} />
      </View>

      <View />
    </View>
  )
}
