import { Text as RNText, type TextProps, type TextStyle } from 'react-native'
import { type TypeRole } from '@simply-life/ui-tokens'
import { useTheme } from '../theme/ThemeProvider'

/** Famílias nomeadas - sem fontWeight extra (quebra o face no RN/web) */
const WEIGHT_TO_ROBOTO: Record<string, string> = {
  '400': 'Roboto_400Regular',
  '500': 'Roboto_500Medium',
  '600': 'Roboto_700Bold',
  '700': 'Roboto_700Bold',
}

type Props = Omit<TextProps, 'role'> & {
  variant?: TypeRole
  muted?: boolean
  color?: string
}

export function Text({ variant = 'body', muted, color, style, ...rest }: Props)
{
  const { colors, type } = useTheme()
  const spec = type[variant]
  const base: TextStyle = {
    fontSize: spec.size,
    lineHeight: spec.lineHeight,
    fontFamily: WEIGHT_TO_ROBOTO[String(spec.weight)] ?? 'Roboto_400Regular',
    ...(spec.letterSpacing != null ? { letterSpacing: spec.letterSpacing } : null),
    color: color ?? (muted ? colors.inkMuted : colors.ink),
    fontVariant: ['tabular-nums'],
  }

  return <RNText style={[base, style]} {...rest} />
}
