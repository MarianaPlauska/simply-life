import { View } from 'react-native'
import { Icon } from '../../../ui/Icon'
import { findHabit, habitPct, aguaMetaMl, aguaMlPorCopo } from '@simply-life/shared'
import { PrimaryButton, PressableScale, ProgressRing, Text } from '../../../ui'
import { useTheme } from '../../../theme/ThemeProvider'
import { useDataStore } from '../../../store/dataStore'
import { useAuthStore } from '../../../store/authStore'
import { SeletorAgua } from '../../inicio/InicioExtras'

export function HydrationPanel()
{
  const { colors } = useTheme()
  const habits = useDataStore((s) => s.habits)
  const addWaterCup = useDataStore((s) => s.addWaterCup)
  const removeWaterCup = useDataStore((s) => s.removeWaterCup)
  const patchAgua = useDataStore((s) => s.patchAguaHabit)
  const isGuest = useAuthStore((s) => s.isGuest)
  const agua = findHabit(habits, 'agua')
  const ml = aguaMlPorCopo(agua)
  const pct = habitPct(agua)
  const atual = agua?.progressoAtual ?? 0
  const meta = agua?.metaDiaria ?? 10
  const exibir = agua?.config?.exibir_agua === 'litros' ? 'litros' : 'copos'
  const progresso = exibir === 'litros'
    ? `${atual * ml} ml / ${(aguaMetaMl(agua) / 1000).toFixed(1).replace('.', ',')} L`
    : `${atual} de ${meta} copos`

  const cups = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {Array.from({ length: meta }).map((_, i) =>
      {
        const filled = i < atual
        return (
          <PressableScale
            key={i}
            accessibilityLabel={filled ? `Remover até o copo ${i + 1}` : `Registrar copo ${i + 1}`}
            onPress={() =>
            {
              if (filled)
              {
                if (i === atual - 1) void removeWaterCup(isGuest)
              }
              else if (i === atual)
              {
                void addWaterCup(isGuest)
              }
            }}
            style={{
              width: 44,
              height: 44,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Icon
              name="water"
              size={22}
              weight={filled ? 'fill' : 'regular'}
              color={filled ? colors.brandInk : colors.hairlineStrong}
            />
          </PressableScale>
        )
      })}
    </View>
  )

  const actions = (
    <PrimaryButton
      label={`+ Copo (${ml} ml)`}
      onPress={() => void addWaterCup(isGuest)}
      style={{ alignSelf: 'flex-start' }}
    />
  )

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <ProgressRing
          progress={pct}
          size={64}
          strokeWidth={7}
          color={colors.health}
          trackColor={colors.fill}
          centerLabel={`${pct}%`}
          labelColor={colors.ink}
        />
        <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
          <Text variant="caption" muted>
            Hidratação
          </Text>
          <Text variant="bodyStrong" style={{ fontSize: 19, lineHeight: 24, fontVariant: ['tabular-nums'] }}>
            {progresso}
          </Text>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            {(['copos', 'litros'] as const).map((id) => (
              <PressableScale
                key={id}
                accessibilityRole="button"
                onPress={() => void patchAgua({ exibir: id }, isGuest)}
                style={{ minHeight: 36, justifyContent: 'center', borderBottomWidth: exibir === id ? 2 : 0, borderBottomColor: colors.brandInk }}
              >
                <Text variant="caption" color={exibir === id ? colors.ink : colors.inkMuted}>
                  {id === 'copos' ? 'Copos' : 'Litros'}
                </Text>
              </PressableScale>
            ))}
          </View>
        </View>
      </View>

      <View
        style={{
          gap: 16,
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
          paddingTop: 16,
        }}
      >
        {cups}
        {actions}
        <SeletorAgua isGuest={isGuest} />
      </View>
    </View>
  )
}
