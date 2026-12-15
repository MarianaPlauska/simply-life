import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { Modal } from '../src/ui/Modal'
import { Redirect, useRouter } from 'expo-router'
import { Icon } from '../src/ui/Icon'
import {
  buildStreakWeek,
  ELO_ACAO_LABEL,
  isEloAcao,
} from '@simply-life/shared'
import { Screen, Text, PrimaryButton } from '../src/ui'
import { safeBack } from '../src/lib/safeBack'
import { StreakWeekRow } from '../src/components/streak/StreakWeekRow'
import { EloHeatmap } from '../src/components/streak/EloHeatmap'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAccents } from '../src/theme/useAccents'
import { useAuthStore } from '../src/store/authStore'
import { actionIsos, openIsos, useActivityStore } from '../src/store/activityStore'
import { useElo } from '../src/hooks/useElo'
import { METAS_HREF } from '../src/lib/sharedGoalRoutes'
import { PersonalDivisionCard } from '../src/components/rewards/TrilhaCards'

type Tab = 'semana' | 'historico'

export default function OfensivaScreen()
{
  const { colors, space } = useTheme()
  const accents = useAccents()
  const router = useRouter()
  const userId = useAuthStore((s) => s.userId)
  const days = useActivityStore((s) => s.days)
  const hydrate = useActivityStore((s) => s.hydrate)
  const markOpen = useActivityStore((s) => s.markOpen)
  const elo = useElo()

  const [tab, setTab] = useState<Tab>('semana')
  const [help, setHelp] = useState(false)

  useEffect(() =>
  {
    hydrate()
    markOpen()
  }, [hydrate, markOpen])

  // Tarefas entram pelo dia local da conclusão (useEloSync), nunca pelo vencimento.

  const actions = useMemo(() => actionIsos(days), [days])
  const opens = useMemo(() => openIsos(days), [days])
  const rests = useMemo(
    () => Object.keys(elo.dias).filter((iso) => elo.dias[iso] === 'descanso'),
    [elo.dias],
  )
  const week = useMemo(() => buildStreakWeek(actions, opens, new Date(), rests), [actions, opens, rests])

  const recent = useMemo(() =>
  {
    return [...actions]
      .sort((a, b) => b.localeCompare(a))
      .slice(0, 14)
      .map((iso) => ({ iso, kinds: (days[iso]?.actions ?? []).filter(isEloAcao) }))
  }, [actions, days])

  const semana = elo.cumpridosNaSemana

  if (!userId) return <Redirect href="/login" />

  const row = (pressed: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: 14,
    minHeight: 56,
    paddingVertical: 12,
    backgroundColor: pressed ? colors.fill : 'transparent',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.hairline,
  })

  return (
    <Screen scroll tabBarInset={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8, marginHorizontal: -10 }}>
        <Pressable
          onPress={() => safeBack(router, '/(tabs)')}
          accessibilityLabel="Voltar"
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <View style={{ flex: 1 }} />
        <Pressable
          onPress={() => setHelp(true)}
          accessibilityLabel="Como funciona"
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="help-circle" size={22} color={colors.inkMuted} />
        </Pressable>
      </View>
      <Text variant="hero" style={{ fontSize: 28, letterSpacing: -0.6, marginBottom: 12 }}>
        Seus dias
      </Text>

      <View
        style={{
          flexDirection: 'row',
          gap: 24,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.hairline,
          marginBottom: 8,
        }}
      >
        {([
          { id: 'semana', label: 'Semana' },
          { id: 'historico', label: 'Histórico' },
        ] as const).map((item) =>
        {
          const ativo = tab === item.id
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
              onPress={() => setTab(item.id)}
              style={{
                minHeight: 44,
                justifyContent: 'center',
                borderBottomWidth: ativo ? 2 : 0,
                borderBottomColor: colors.brandInk,
                marginBottom: -StyleSheet.hairlineWidth,
              }}
            >
              <Text variant="label" color={ativo ? colors.ink : colors.inkMuted}>
                {item.label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      {tab === 'semana' ? (
        <View style={{ gap: 20, paddingTop: 12 }}>
          <StreakWeekRow cells={week} />

          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
            <Text variant="hero" style={{ fontSize: 40, letterSpacing: -1.2, lineHeight: 46, fontVariant: ['tabular-nums'] }}>
              {semana}
            </Text>
            <Text variant="body" muted>
              {semana === 1 ? 'dia nesta semana' : 'dias nesta semana'}
            </Text>
          </View>

          <EloHeatmap semanas={26} />
        </View>
      ) : (
        <View style={{ paddingTop: 12 }}>
          {recent.length === 0 ? (
            <Text variant="body" muted>
              Nenhum dia registrado.
            </Text>
          ) : (
            recent.map((r) => (
              <View key={r.iso} style={row(false)}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 999,
                    backgroundColor: `${accents.data}26`,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon name="leaf" size={16} color={accents.data} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text variant="bodyStrong">
                    {new Date(`${r.iso}T12:00:00`).toLocaleDateString('pt-BR', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </Text>
                  <Text variant="caption" muted numberOfLines={1}>
                    {r.kinds.map((k) => ELO_ACAO_LABEL[k]).join(' · ')}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      )}

      <View style={{ marginTop: space.lg }}>
        <PersonalDivisionCard />
      </View>

      <View style={{ marginTop: space.md }}>
        <Pressable
          onPress={() => router.push('/colecao' as never)}
          accessibilityRole="button"
          accessibilityLabel="Álbum e prêmios"
          style={({ pressed }) => row(pressed)}
        >
          <Icon name="gift" size={20} color={colors.ink} />
          <Text variant="body" style={{ flex: 1 }}>Álbum e prêmios</Text>
          <Icon name="chevron-forward" size={18} color={colors.inkMuted} />
        </Pressable>

        <Pressable
          onPress={() => router.push(METAS_HREF)}
          accessibilityRole="button"
          accessibilityLabel="Metas juntos"
          style={({ pressed }) => ({ ...row(pressed), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.hairline })}
        >
          <Icon name="people" size={20} color={colors.ink} />
          <Text variant="body" style={{ flex: 1 }}>Metas juntos</Text>
          <Icon name="chevron-forward" size={18} color={colors.inkMuted} />
        </Pressable>
      </View>

      <Modal visible={help} transparent animationType="fade" onRequestClose={() => setHelp(false)}>
        <Pressable
          onPress={() => setHelp(false)}
          style={{
            flex: 1,
            backgroundColor: colors.overlay,
            justifyContent: 'center',
            padding: space.lg,
          }}
        >
          <Pressable
            onPress={() => undefined}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 16,
              padding: space.lg,
              gap: 12,
            }}
          >
            <Text variant="section">Como funciona</Text>
            <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ gap: 10 }}>
              <Text variant="body" muted>
                Qualquer registro conta no dia: tarefa, foco, humor, água, refeição, gasto ou nota.
              </Text>
              <Text variant="body" muted>
                A cor no mapa indica o volume do dia; o ponto marca descanso.
              </Text>
              <Text variant="body" muted>
                Pausas não apagam seu histórico.
              </Text>
            </ScrollView>
            <PrimaryButton label="Entendi" onPress={() => setHelp(false)} />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  )
}
