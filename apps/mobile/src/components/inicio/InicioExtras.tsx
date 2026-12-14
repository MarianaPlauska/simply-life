import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
  DAY_PLAN_MODE_COPY,
  addDaysIso,
  findHabit,
  tarefaNoDia,
  type MobileTask,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { usePlanLogStore } from '../../store/planLogStore'
import { gamificationLevel, useGamificationStore } from '../../store/gamificationStore'
import { useModules } from '../../hooks/useModules'
import { useElo } from '../../hooks/useElo'
import { AxelFaceSun } from '../play/AxelFaceSun'

const linha = (cor: string) => ({ gap: 8, borderTopWidth: 1, borderTopColor: cor, paddingTop: 12 })

export function AxelLinha({ fala }: { fala: string })
{
  const router = useRouter()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`AXEL: ${fala}`}
      onPress={() => router.push('/seu-axel')}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}
    >
      <AxelFaceSun size={40} />
      <Text variant="body" style={{ flex: 1 }}>
        {fala}
      </Text>
    </Pressable>
  )
}

export function AguaRapida()
{
  const { colors } = useTheme()
  const router = useRouter()
  const modules = useModules()
  const isGuest = useAuthStore((s) => s.isGuest)
  const habits = useDataStore((s) => s.habits) ?? []
  const addWaterCup = useDataStore((s) => s.addWaterCup)
  const agua = findHabit(habits, 'agua')
  if (!modules.on('water') || !agua) return null
  const cheio = agua.progressoAtual >= agua.metaDiaria

  return (
    <View style={[linha(colors.hairline), { flexDirection: 'row', alignItems: 'center' }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Abrir Saúde"
        onPress={() => router.push('/(tabs)/saude')}
        style={{ flex: 1, minHeight: 48, justifyContent: 'center' }}
      >
        <Text variant="caption" color={colors.inkMuted}>
          Água
        </Text>
        <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
          {agua.progressoAtual}/{agua.metaDiaria} copos
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Somar um copo"
        onPress={() => void addWaterCup(isGuest)}
        style={{
          minHeight: 44,
          paddingHorizontal: 16,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.fill,
        }}
      >
        <Text variant="label" color={cheio ? colors.inkMuted : colors.ink}>
          +1 copo
        </Text>
      </Pressable>
    </View>
  )
}

/** A partir da hora do lembrete da noite (21h por padrão): pergunta e leva ao roteiro de amanhã. */
export function PlanoDaNoite({ tasks, hoje }: { tasks: MobileTask[]; hoje: string })
{
  const { colors } = useTheme()
  const router = useRouter()
  const hydrate = usePlanLogStore((s) => s.hydrate)
  const plans = usePlanLogStore((s) => s.plans)
  const hora = usePlanLogStore((s) => s.reminder.hour)
  const dispensado = usePlanLogStore((s) => s.eveningDismissed)
  const dispensar = usePlanLogStore((s) => s.dismissEvening)

  useEffect(() =>
  {
    void hydrate()
  }, [hydrate])

  if (new Date().getHours() < hora) return null
  const amanha = addDaysIso(hoje, 1)
  const plano = plans.find((p) => p.date === amanha)

  if (plano)
  {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/planejar-amanha')}
        style={[linha(colors.hairline), { minHeight: 48 }]}
      >
        <Text variant="caption" color={colors.inkMuted}>
          Amanhã
        </Text>
        <Text variant="body">Planejado: {DAY_PLAN_MODE_COPY[plano.mode].label}</Text>
      </Pressable>
    )
  }
  if (dispensado === hoje) return null

  const marcadas = tasks.filter((t) => t.status !== 'done' && tarefaNoDia(t, amanha, hoje)).length

  return (
    <View style={linha(colors.hairline)}>
      <Text variant="caption" color={colors.inkMuted}>
        Amanhã
      </Text>
      <Text variant="body">O que entra amanhã?</Text>
      <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
        {marcadas === 0 ? 'Nada marcado ainda.' : marcadas === 1 ? '1 já marcada.' : `${marcadas} já marcadas.`}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/planejar-amanha')}
          style={{
            minHeight: 44,
            paddingHorizontal: 20,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: colors.axelFill,
          }}
        >
          <Text variant="label" color={colors.axelOnFill}>
            Planejar amanhã
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => dispensar(hoje)}
          style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: 'center' }}
        >
          <Text variant="label" color={colors.inkMuted}>
            Agora não
          </Text>
        </Pressable>
      </View>
    </View>
  )
}

export function EloResumo()
{
  const { colors } = useTheme()
  const router = useRouter()
  const elo = useElo()
  const totalXp = useGamificationStore((s) => s.totalXp)
  const gold = useGamificationStore((s) => s.gold)
  const { level } = gamificationLevel(totalXp)

  const celulas: { label: string; valor: string; href: string; cor?: string }[] = [
    { label: 'Elo', valor: `${elo.atual} ${elo.atual === 1 ? 'dia' : 'dias'}`, href: '/ofensiva', cor: elo.emRisco ? colors.axel : undefined },
    { label: 'Nível', valor: String(level), href: '/desbloqueios' },
    { label: 'Prêmios', valor: `${gold} moedas`, href: '/colecao' },
  ]

  return (
    <View style={[linha(colors.hairline), { flexDirection: 'row', gap: 8 }]}>
      {celulas.map((c) => (
        <Pressable
          key={c.label}
          accessibilityRole="button"
          accessibilityLabel={`${c.label}: ${c.valor}`}
          onPress={() => router.push(c.href as never)}
          style={{
            flex: 1,
            minHeight: 56,
            borderRadius: 12,
            paddingHorizontal: 12,
            justifyContent: 'center',
            backgroundColor: colors.fill,
          }}
        >
          <Text variant="caption" color={colors.inkMuted}>
            {c.label}
          </Text>
          <Text variant="body" color={c.cor ?? colors.ink} numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
            {c.valor}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}
