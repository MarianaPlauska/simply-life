import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
  DAY_PLAN_MODE_COPY,
  addDaysIso,
  aguaMetaCopos,
  aguaMetaMl,
  aguaMlPorCopo,
  copoAlvo,
  copoExtra,
  findHabit,
  tarefaNoDia,
  type HabitoDiario,
  type MobileTask,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { DropIcon } from 'phosphor-react-native/src/icons/Drop'
import { PlusIcon } from 'phosphor-react-native/src/icons/Plus'
import { FireIcon } from 'phosphor-react-native/src/icons/Fire'
import { CrownIcon } from 'phosphor-react-native/src/icons/Crown'
import { CoinsIcon } from 'phosphor-react-native/src/icons/Coins'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { usePlanLogStore } from '../../store/planLogStore'
import { gamificationLevel, useGamificationStore } from '../../store/gamificationStore'
import { useModules } from '../../hooks/useModules'
import { useElo } from '../../hooks/useElo'
import { AxelFaceSun } from '../play/AxelFaceSun'

const linha = (cor: string) => ({ gap: 8, borderTopWidth: 1, borderTopColor: cor, paddingTop: 12 })

function exibirDe(agua: HabitoDiario): 'copos' | 'litros'
{
  return agua.config?.exibir_agua === 'litros' ? 'litros' : 'copos'
}

function rotuloAgua(agua: HabitoDiario): string
{
  const ml = aguaMlPorCopo(agua)
  const metaMl = aguaMetaMl(agua)
  if (exibirDe(agua) === 'litros')
  {
    const atualMl = agua.progressoAtual * ml
    const litros = (metaMl / 1000).toFixed(1).replace('.', ',')
    return `${atualMl} ml / ${litros} L`
  }
  return `${agua.progressoAtual}/${agua.metaDiaria}`
}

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
      <AxelFaceSun size={48} />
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
  const setWaterCups = useDataStore((s) => s.setWaterCups)
  const patchAgua = useDataStore((s) => s.patchAguaHabit)
  const [metaAberta, setMetaAberta] = useState(false)
  const [copoMl, setCopoMl] = useState('')
  const [metaTexto, setMetaTexto] = useState('')
  const agua = findHabit(habits, 'agua')
  if (!modules.on('water') || !agua) return null
  const atual = agua.progressoAtual
  const meta = Math.max(1, agua.metaDiaria)
  const exibir = exibirDe(agua)
  const mlCopo = aguaMlPorCopo(agua)

  const abrirMeta = () =>
  {
    setCopoMl(String(mlCopo))
    setMetaTexto(exibir === 'litros' ? (aguaMetaMl(agua) / 1000).toFixed(1).replace('.', ',') : String(meta))
    setMetaAberta((v) => !v)
  }

  const salvarMeta = () =>
  {
    const ml = Math.round(Number(copoMl.replace(',', '.')))
    const mlOk = Number.isFinite(ml) && ml >= 50 && ml <= 1000 ? ml : mlCopo
    if (exibir === 'litros')
    {
      const litros = Number(metaTexto.replace(',', '.'))
      if (!Number.isFinite(litros) || litros <= 0) return
      const metaMl = Math.round(litros * 1000)
      void patchAgua({
        mlPorCopo: mlOk,
        metaMl,
        metaDiaria: aguaMetaCopos(litros, mlOk),
        exibir: 'litros',
      }, isGuest)
    }
    else
    {
      const copos = Math.round(Number(metaTexto.replace(',', '.')))
      if (!Number.isFinite(copos) || copos < 1) return
      void patchAgua({
        mlPorCopo: mlOk,
        metaDiaria: copos,
        metaMl: copos * mlOk,
        exibir: 'copos',
      }, isGuest)
    }
    setMetaAberta(false)
  }

  const marcar = (n: number) =>
  {
    if (atual > meta && n === meta) void setWaterCups(atual - 1, isGuest)
    else void setWaterCups(copoAlvo(atual, n, meta), isGuest)
  }

  return (
    <View style={linha(colors.hairline)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Abrir hidratação"
          onPress={() => router.push('/cuidado/hidratacao' as never)}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="caption" color={colors.inkMuted}>
            Água
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Água ${atual} de ${meta}. Toque para mudar a meta.`}
          onPress={abrirMeta}
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
            {rotuloAgua(agua)}
          </Text>
        </Pressable>
      </View>
      {metaAberta ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            {(['copos', 'litros'] as const).map((id) => (
              <Pressable
                key={id}
                accessibilityRole="button"
                accessibilityState={{ selected: exibir === id }}
                onPress={() => void patchAgua({ exibir: id }, isGuest)}
                style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: exibir === id ? 2 : 0, borderBottomColor: colors.brandInk }}
              >
                <Text variant="caption" color={exibir === id ? colors.ink : colors.inkMuted}>
                  {id === 'copos' ? 'Copos' : 'Litros'}
                </Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={copoMl}
            onChangeText={setCopoMl}
            onBlur={salvarMeta}
            keyboardType="number-pad"
            placeholder="ml do copo"
            placeholderTextColor={colors.inkFaint}
            style={{ minHeight: 44, color: colors.ink, fontSize: 16, fontVariant: ['tabular-nums'] }}
          />
          <TextInput
            value={metaTexto}
            onChangeText={setMetaTexto}
            onBlur={salvarMeta}
            keyboardType="decimal-pad"
            placeholder={exibir === 'litros' ? 'Meta em litros, ex. 2,0' : 'Meta em copos'}
            placeholderTextColor={colors.inkFaint}
            style={{ minHeight: 44, color: colors.ink, fontSize: 16, fontVariant: ['tabular-nums'] }}
          />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
          {Array.from({ length: Math.min(meta, 8) }, (_, i) =>
          {
            const n = i + 1
            const cheio = n <= atual
            return (
              <Pressable
                key={n}
                accessibilityRole="button"
                accessibilityLabel={cheio && atual === n ? `Desfazer, ficar em ${n - 1} de ${meta} copos` : `Marcar ${n} de ${meta} copos de água`}
                onPress={() => marcar(n)}
                hitSlop={4}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
              >
                <DropIcon
                  size={22}
                  weight={cheio ? 'fill' : 'regular'}
                  color={cheio ? colors.brandInk : colors.hairlineStrong}
                />
              </Pressable>
            )
          })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mais um copo"
            onPress={() => void setWaterCups(copoExtra(atual, meta), isGuest)}
            hitSlop={6}
            style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          >
            <PlusIcon size={18} weight="regular" color={colors.inkMuted} />
          </Pressable>
        </View>
      )}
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

  const celulas: { label: string; valor: string; href: string; icone: 'elo' | 'nivel' | 'premios' }[] = [
    { label: 'Elo', valor: `${elo.atual} ${elo.atual === 1 ? 'dia' : 'dias'}`, href: '/ofensiva', icone: 'elo' },
    { label: 'Nível', valor: String(level), href: '/desbloqueios', icone: 'nivel' },
    { label: 'Prêmios', valor: `${gold} moedas`, href: '/colecao', icone: 'premios' },
  ]

  return (
    <View style={[linha(colors.hairline), { flexDirection: 'row', alignItems: 'stretch' }]}>
      {celulas.map((c, i) => (
        <View key={c.label} style={{ flex: 1, flexDirection: 'row', minWidth: 0 }}>
          {i > 0 ? (
            <View style={{ width: 1, height: 24, alignSelf: 'center', backgroundColor: colors.hairline }} />
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${c.label}: ${c.valor}`}
            onPress={() => router.push(c.href as never)}
            style={({ pressed }) => ({
              flex: 1,
              minHeight: 48,
              justifyContent: 'center',
              paddingHorizontal: 8,
              opacity: pressed ? 0.7 : 1,
              transform: [{ scale: pressed ? 0.97 : 1 }],
            })}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {c.icone === 'elo' ? <FireIcon size={18} weight="regular" color={elo.emRisco ? colors.axel : colors.inkMuted} /> : null}
              {c.icone === 'nivel' ? <CrownIcon size={18} weight="regular" color={colors.inkMuted} /> : null}
              {c.icone === 'premios' ? <CoinsIcon size={18} weight="regular" color={colors.inkMuted} /> : null}
              <Text variant="caption" color={colors.inkMuted}>
                {c.label}
              </Text>
            </View>
            <Text variant="body" color={colors.ink} numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
              {c.valor}
            </Text>
          </Pressable>
        </View>
      ))}
    </View>
  )
}
