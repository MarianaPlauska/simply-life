import { View, StyleSheet, useWindowDimensions } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Stop, Circle, Rect } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BrandMark, SunFyWordmark } from '../BrandMark'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

type Props = {
  welcomeLabel?: string
  compact?: boolean
  width?: number
  contentMaxWidth?: number
}

/**
 * Topo do login mobile e janelas verticais estreitas. Segue o tema: menta clara
 * no modo claro (sem bloco escuro) e petróleo no escuro.
 */
export function AuthHeader({
  welcomeLabel = 'Seu dia, suas tarefas e sua rotina num lugar só.',
  compact,
  width: widthProp,
  contentMaxWidth = 560,
}: Props)
{
  const { colors, space, mode } = useTheme()
  const insets = useSafeAreaInsets()
  const { width: vw } = useWindowDimensions()
  const width = widthProp ?? vw
  const brandH = (compact ? 168 : 188) + insets.top
  const dark = mode === 'dark'
  const titleSize = compact ? 22 : 24

  return (
    <View style={{ height: brandH, backgroundColor: colors.heroBgDeep }}>
      <Svg
        width={width}
        height={brandH}
        viewBox={`0 0 ${width} ${brandH}`}
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id="authWaveBg" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.heroBg} />
            <Stop offset="1" stopColor={colors.heroBgDeep} />
          </LinearGradient>
          <RadialGradient id="authGlow" cx="78%" cy="30%" rx="50%" ry="45%">
            <Stop offset="0" stopColor={colors.axelFill} stopOpacity={dark ? 0.3 : 0.18} />
            <Stop offset="1" stopColor={colors.heroBgDeep} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width={width} height={brandH} fill="url(#authWaveBg)" />
        <Rect width={width} height={brandH} fill="url(#authGlow)" />
        <Circle cx={width * 0.86} cy={brandH * 0.24} r={72} fill={colors.brandInk} fillOpacity={dark ? 0.08 : 0.35} />
      </Svg>

      <View
        style={{
          flex: 1,
          paddingTop: insets.top + space.md,
          paddingBottom: space.xl,
          paddingHorizontal: 22,
          justifyContent: 'flex-end',
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', maxWidth: contentMaxWidth, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <BrandMark size={36} onFill={dark} />
            <SunFyWordmark color={colors.heroInk} style={{ fontSize: 24, lineHeight: 28, letterSpacing: -0.4 }} />
          </View>
          <Text
            variant="hero"
            style={{ color: colors.heroInk, fontSize: titleSize, letterSpacing: -0.5, lineHeight: titleSize + 6 }}
          >
            {welcomeLabel}
          </Text>
        </View>
      </View>
    </View>
  )
}
