import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Modal } from '../../ui/Modal'
import {
  evaluateDayCapacity,
  formatBRL,
  humorDoDia,
  isCycleSensitiveOn,
  localTodayIso,
  monthNamePt,
  SPEND_GUARD_FIRM_SECONDS,
  strongSignalsCount,
} from '@simply-life/shared'
import { Icon, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useBodyWeekStore } from '../../store/bodyWeekStore'
import { useDataStore } from '../../store/dataStore'
import { useHealthExtrasStore } from '../../store/healthExtrasStore'
import { useSpendGuardStore, type SpendGuardHostId } from '../../store/spendGuardStore'
import { hapticLight } from '../../lib/haptics'

/**
 * Aviso "esse gasto aperta o mês". Um host na raiz e um dentro de cada ficha que lança gasto
 * (Modal dentro de Modal abre por cima no iOS e no Android). Mostra a conta do mês que fica pior.
 */
export function SpendGuardHost({ host = 'root' }: { host?: SpendGuardHostId })
{
  const { colors, space, radius, elevation } = useTheme()
  const request = useSpendGuardStore((s) => s.request)
  const answer = useSpendGuardStore((s) => s.answer)
  const humor = useDataStore((s) => s.humor) ?? []
  const sleepHours = useBodyWeekStore((s) => s.sleepHours)
  const signalsByDay = useHealthExtrasStore((s) => s.signalsByDay)
  const cycleEnabled = useHealthExtrasStore((s) => s.cycleEnabled)
  const cycleEntries = useHealthExtrasStore((s) => s.cycleEntries)
  const mine = request?.host === host ? request : null
  const [wait, setWait] = useState(0)

  // modo Firme: "Salvar mesmo assim" libera depois de alguns segundos
  useEffect(() =>
  {
    if (!mine) return
    setWait(mine.firme ? SPEND_GUARD_FIRM_SECONDS : 0)
    if (!mine.firme) return
    const id = setInterval(() => setWait((w) => (w > 0 ? w - 1 : 0)), 1000)
    return () => clearInterval(id)
  }, [mine])

  if (!mine) return null
  const pior = mine.check.pior
  const todayIso = localTodayIso()
  const thisYm = todayIso.slice(0, 7)
  const mes = pior ? (pior.ym === thisYm ? 'Fim deste mês' : `Em ${monthNamePt(pior.ym)}`) : ''
  const cap = evaluateDayCapacity({
    sonoHoras: sleepHours[todayIso] ?? null,
    humor: humorDoDia(humor)?.humor ?? null,
    sinaisFortes: strongSignalsCount(signalsByDay[todayIso]),
    janelaSensivelCiclo: cycleEnabled && isCycleSensitiveOn(cycleEntries, todayIso),
  })

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => answer(false)}>
      <Pressable
        accessibilityLabel="Não gastar agora"
        onPress={() => answer(false)}
        style={{ flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: space.lg }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          accessibilityRole="alert"
          style={{
            width: '100%',
            maxWidth: 380,
            backgroundColor: colors.elevated,
            borderRadius: radius.card,
            borderWidth: 1,
            borderColor: colors.cardRim,
            padding: space.lg,
            gap: space.md,
            ...elevation.fab,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="wallet-outline" size={22} color={colors.attention} weight="regular" />
            <Text variant="section" style={{ flex: 1 }}>{mine.titulo}</Text>
          </View>
          <Text variant="body" muted>{mine.mensagem}</Text>
          {cap.nivel === 'reduzida' && !mine.bloquear ? (
            <Text variant="caption" color={colors.inkMuted}>
              Dia de pouca reserva. Se preferir, guarde por 24h antes de decidir.
            </Text>
          ) : null}
          {pior ? (
            <View style={{ gap: 6, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.hairline }}>
              <Text variant="caption" muted>{mes}</Text>
              <Row label="Sobra prevista" value={formatBRL(pior.sobraAntes)} />
              <Row label="Esse gasto" value={`-${formatBRL(pior.impacto)}`} />
              <Row
                label="Depois dele"
                value={pior.sobraDepois < 0 ? `faltam ${formatBRL(Math.abs(pior.sobraDepois))}` : formatBRL(pior.sobraDepois)}
                strong
                color={pior.sobraDepois < 0 ? colors.attention : undefined}
              />
            </View>
          ) : null}
          <View style={{ gap: space.sm }}>
            <PrimaryButton label={mine.bloquear ? 'Entendi' : 'Não gastar agora'} onPress={() => answer(false)} />
            {mine.bloquear ? null : (
              <PrimaryButton
                label={wait > 0 ? `Salvar mesmo assim (${wait})` : 'Salvar mesmo assim'}
                variant="link"
                disabled={wait > 0}
                onPress={() =>
                {
                  hapticLight()
                  answer(true)
                }}
              />
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function Row({ label, value, strong, color }: { label: string; value: string; strong?: boolean; color?: string })
{
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <Text variant={strong ? 'bodyStrong' : 'body'} style={{ flex: 1, fontSize: 14 }}>{label}</Text>
      <Text variant={strong ? 'bodyStrong' : 'body'} style={{ fontSize: 14, fontVariant: ['tabular-nums'] }} color={color}>{value}</Text>
    </View>
  )
}
