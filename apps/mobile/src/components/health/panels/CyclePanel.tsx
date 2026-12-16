import { useEffect } from 'react'
import { View } from 'react-native'
import { CYCLE_PHASE_LABELS, computeCycleStats, localTodayIso } from '@simply-life/shared'
import { PrimaryButton, Text } from '../../../ui'
import { useTheme } from '../../../theme/ThemeProvider'
import { useHealthExtrasStore } from '../../../store/healthExtrasStore'
import { HealthPanelHero } from '../HealthPanelHero'

function fmtBr(iso: string | null): string
{
  if (!iso) return '--'
  const [y, m, d] = iso.slice(0, 10).split('-')
  return y && m && d ? `${d}/${m}` : iso
}

/** Acompanhamento opt-in de ciclo menstrual (zero anúncio, zero julgamento). */
export function CyclePanel()
{
  const { colors, space } = useTheme()
  const hydrate = useHealthExtrasStore((s) => s.hydrate)
  const enabled = useHealthExtrasStore((s) => s.cycleEnabled)
  const entries = useHealthExtrasStore((s) => s.cycleEntries)
  const setEnabled = useHealthExtrasStore((s) => s.setCycleEnabled)
  const startCycle = useHealthExtrasStore((s) => s.startCycle)
  const endCycle = useHealthExtrasStore((s) => s.endCycle)
  const removeEntry = useHealthExtrasStore((s) => s.removeCycleEntry)

  useEffect(() =>
  {
    void hydrate()
  }, [hydrate])

  const today = localTodayIso()
  const stats = computeCycleStats(entries, today)
  const sorted = [...entries].sort((a, b) => b.inicio.localeCompare(a.inicio))
  const openEntry = sorted[0] && !sorted[0].fim ? sorted[0] : null
  const faseLabel = stats.fase ? CYCLE_PHASE_LABELS[stats.fase] : 'Sem histórico'

  return (
    <View style={{ gap: space.md }}>
      <HealthPanelHero
        icon="calendar-outline"
        iconColor={colors.health}
        kicker="Ciclo"
        headline={stats.diaDoCiclo ? `Dia ${stats.diaDoCiclo}` : 'Sem registro'}
        detail={stats.ultimoInicio ? `${faseLabel} · média ${stats.cicloMedioDias}d` : 'Registre o início para acompanhar fases e energia'}
        pillLabel={stats.janelaSensivel ? 'Janela sensível' : faseLabel}
        pillColor={stats.janelaSensivel ? colors.axel : colors.health}
      />

      {!enabled ? (
        <PrimaryButton label="Ativar acompanhamento de ciclo" onPress={() => setEnabled(true)} />
      ) : (
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            <PrimaryButton
              label="Registrar início hoje"
              onPress={() => startCycle(today)}
              style={{ borderRadius: 999, flex: 1 }}
            />
            {openEntry ? (
              <PrimaryButton
                label="Encerrar fluxo hoje"
                variant="secondary"
                onPress={() => endCycle(today)}
                style={{ borderRadius: 999, flex: 1 }}
              />
            ) : null}
          </View>

          {stats.proximoInicioPrevisto ? (
            <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
              <Text variant="caption" muted>Próxima janela prevista</Text>
              <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
                {fmtBr(stats.proximoInicioPrevisto)}
                {stats.diasParaProximo != null
                  ? (stats.diasParaProximo >= 0
                      ? ` (em ${stats.diasParaProximo} ${stats.diasParaProximo === 1 ? 'dia' : 'dias'})`
                      : ` (${Math.abs(stats.diasParaProximo)}d após previsto)`)
                  : ''}
              </Text>
            </View>
          ) : null}

          {sorted.length > 0 ? (
            <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
              <Text variant="caption" muted>Registros anteriores</Text>
              {sorted.slice(0, 6).map((e) => (
                <View
                  key={e.inicio}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: 44,
                    borderTopWidth: 1,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
                    Início {fmtBr(e.inicio)}{e.fim ? ` · fim ${fmtBr(e.fim)}` : ' · em andamento'}
                  </Text>
                  <PrimaryButton
                    label="Remover"
                    variant="link"
                    size="sm"
                    onPress={() => removeEntry(e.inicio)}
                  />
                </View>
              ))}
            </View>
          ) : null}

          <PrimaryButton
            label="Ocultar módulo Ciclo"
            variant="link"
            size="sm"
            onPress={() => setEnabled(false)}
          />
        </View>
      )}
    </View>
  )
}
