import { type ReactNode } from 'react'
import { View } from 'react-native'
import { Text, PrimaryButton } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

type Props = {
  step: number
  total: number
  kicker?: string
  title: string
  subtitle?: string
  children: ReactNode
  onNext: () => void
  nextLabel?: string
  canNext?: boolean
  loading?: boolean
  onSkip?: () => void
  skipLabel?: string
  onBack?: () => void
  /** Veio do resumo: o botão volta para lá, sem percorrer os outros passos. */
  reviewing?: boolean
}

/**
 * Moldura de cada passo das boas-vindas: progresso fino, título,
 * conteúdo e rodapé fixo (Continuar em coral, Pular e Voltar discretos).
 */
export function OnbStep({
  step,
  total,
  kicker,
  title,
  subtitle,
  children,
  onNext,
  nextLabel = 'Continuar',
  canNext = true,
  loading,
  onSkip,
  skipLabel = 'Pular',
  onBack,
  reviewing,
}: Props)
{
  const { colors, space, mode } = useTheme()
  const done = mode === 'dark' ? colors.brandInk : colors.brand
  const actionLabel = reviewing ? 'Voltar ao resumo' : nextLabel

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ gap: space.sm }}>
        <View
          style={{ height: 2, backgroundColor: colors.hairline }}
          accessibilityRole="progressbar"
          accessibilityValue={{ now: step + 1, min: 1, max: total }}
        >
          <View style={{ height: 2, width: `${Math.round(((step + 1) / total) * 100)}%`, backgroundColor: done }} />
        </View>
        <Text variant="caption" muted>
          {kicker ? `${kicker} · ` : ''}Passo {step + 1} de {total}
        </Text>
      </View>

      <View style={{ gap: space.xs }}>
        <Text variant="hero" style={{ fontSize: 28, lineHeight: 34, letterSpacing: -0.25 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="body" muted>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={{ gap: space.md }}>{children}</View>

      <View style={{ gap: space.sm, marginTop: space.sm }}>
        <PrimaryButton label={actionLabel} disabled={!canNext} loading={loading} onPress={onNext} />
        <View style={{ flexDirection: 'row', justifyContent: onBack ? 'space-between' : 'center', alignItems: 'center' }}>
          {onBack ? <PrimaryButton label="Voltar" variant="link" size="sm" icon="chevron-back" onPress={onBack} /> : null}
          {onSkip ? <PrimaryButton label={skipLabel} variant="link" size="sm" onPress={onSkip} /> : null}
        </View>
      </View>
    </View>
  )
}

/** Bloco dentro de um passo: divisória fina em cima, sem caixa. */
export function OnbBlock({ title, hint, children }: { title: string; hint?: string; children: ReactNode })
{
  const { space, colors } = useTheme()
  return (
    <View style={{ gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <View style={{ gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        {hint ? (
          <Text variant="caption" muted>
            {hint}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  )
}
