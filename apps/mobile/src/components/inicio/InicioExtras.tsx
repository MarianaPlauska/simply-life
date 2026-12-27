import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import
{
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

const COPOS_ML = [200, 250, 300, 500] as const
const METAS_COPOS = [4, 6, 8, 10, 12] as const
const METAS_LITROS = [1.5, 2, 2.5, 3] as const

export function formatarVolumeAgua(ml: number): string
{
  const limpo = Math.max(0, Math.round(ml))
  if (limpo >= 1000)
  {
    const litros = Number((limpo / 1000).toFixed(2))
    return `${String(litros).replace('.', ',')} L`
  }
  return `${limpo} ml`
}

function Opcao({
  label,
  ativo,
  onPress,
}: {
  label: string
  ativo: boolean
  onPress: () => void
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      onPress={onPress}
      style={{
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 8,
        borderBottomWidth: ativo ? 2 : 0,
        borderBottomColor: colors.axel,
      }}
    >
      <Text variant="caption" color={ativo ? colors.ink : colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
    </Pressable>
  )
}
function exibirDe(agua: HabitoDiario): 'copos' | 'litros'
{
  return agua.config?.exibir_agua === 'litros' ? 'litros' : 'copos'
}

export function SeletorAgua({ isGuest }: { isGuest?: boolean })
{
  const { colors } = useTheme()
  const agua = findHabit(useDataStore((s) => s.habits) ?? [], 'agua')
  const patchAgua = useDataStore((s) => s.patchAguaHabit)
  const [editandoOutro, setEditandoOutro] = useState(false)
  const [outroMl, setOutroMl] = useState('')
  if (!agua) return null
  const meta = Math.max(1, agua.metaDiaria)
  const exibir = exibirDe(agua)
  const mlCopo = aguaMlPorCopo(agua)
  const ehPersonalizado = !(COPOS_ML as readonly number[]).includes(mlCopo)

  const aplicarMlCopo = (ml: number) =>
  {
    const valido = Math.max(50, Math.min(2000, Math.round(ml)))
    if (exibir === 'litros')
    {
      const metaMlAtual = aguaMetaMl(agua)
      void patchAgua({
        mlPorCopo: valido,
        metaMl: metaMlAtual,
        metaDiaria: aguaMetaCopos(metaMlAtual / 1000, valido),
      }, isGuest)
    }
    else
    {
      void patchAgua({ mlPorCopo: valido, metaMl: meta * valido }, isGuest)
    }
    setEditandoOutro(false)
  }

  const salvarOutro = () =>
  {
    const n = Number(outroMl.replace(/\D+/g, ''))
    if (!Number.isFinite(n) || n < 50 || n > 2000) return
    aplicarMlCopo(n)
  }

  return (
    <View style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        <Opcao label="Copos" ativo={exibir === 'copos'} onPress={() => void patchAgua({ exibir: 'copos' }, isGuest)} />
        <Opcao label="Litros" ativo={exibir === 'litros'} onPress={() => void patchAgua({ exibir: 'litros' }, isGuest)} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' }}>
        {COPOS_ML.map((ml) => (
          <Opcao
            key={ml}
            label={`${ml} ml`}
            ativo={mlCopo === ml && !editandoOutro}
            onPress={() => aplicarMlCopo(ml)}
          />
        ))}
        <Opcao
          label={ehPersonalizado && !editandoOutro ? `${mlCopo} ml` : 'Outro'}
          ativo={ehPersonalizado || editandoOutro}
          onPress={() =>
          {
            setOutroMl(String(mlCopo))
            setEditandoOutro((v) => !v)
          }}
        />
      </View>
      {editandoOutro ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
          <TextInput
            value={outroMl}
            onChangeText={(next) => setOutroMl(next.replace(/\D+/g, '').slice(0, 4))}
            onSubmitEditing={salvarOutro}
            keyboardType="number-pad"
            placeholder="350"
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel="Volume do copo em ml"
            autoFocus
            style={{
              width: 88,
              minHeight: 44,
              borderBottomWidth: 1,
              borderBottomColor: colors.hairlineStrong,
              color: colors.ink,
              fontSize: 15,
              paddingHorizontal: 4,
              fontVariant: ['tabular-nums'],
            }}
          />
          <Text variant="caption" color={colors.inkMuted}>ml</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aplicar volume do copo"
            onPress={salvarOutro}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
          >
            <Text variant="caption" color={colors.brandInk}>Aplicar</Text>
          </Pressable>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {exibir === 'litros'
          ? METAS_LITROS.map((l) => (
            <Opcao
              key={l}
              label={`${String(l).replace('.', ',')} L`}
              ativo={Math.abs(aguaMetaMl(agua) / 1000 - l) < 0.05}
              onPress={() => void patchAgua({
                exibir: 'litros',
                metaMl: Math.round(l * 1000),
                metaDiaria: aguaMetaCopos(l, mlCopo),
              }, isGuest)}
            />
          ))
          : METAS_COPOS.map((n) => (
            <Opcao
              key={n}
              label={`${n} copos`}
              ativo={meta === n}
              onPress={() => void patchAgua({
                exibir: 'copos',
                metaDiaria: n,
                metaMl: n * mlCopo,
              }, isGuest)}
            />
          ))}
      </View>
    </View>
  )
}
export function rotuloAgua(agua: HabitoDiario): string
{
  const ml = aguaMlPorCopo(agua)
  const atualMl = agua.progressoAtual * ml
  const metaMl = aguaMetaMl(agua)
  if (exibirDe(agua) === 'litros')
  {
    return `${formatarVolumeAgua(atualMl)} / ${formatarVolumeAgua(metaMl)}`
  }
  return `${agua.progressoAtual}/${agua.metaDiaria} · ${formatarVolumeAgua(atualMl)}`
}

export function AxelLinha({ fala, href }: { fala: string; href?: string })
{
  const router = useRouter()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`AXEL: ${fala}`}
      onPress={() => router.push((href ?? '/seu-axel') as never)}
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
  const [metaAberta, setMetaAberta] = useState(false)
  const agua = findHabit(habits, 'agua')
  if (!modules.on('water') || !agua) return null
  const atual = agua.progressoAtual
  const meta = Math.max(1, agua.metaDiaria)

  const abrirMeta = () => setMetaAberta((v) => !v)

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
      {metaAberta ? <SeletorAgua isGuest={isGuest} /> : (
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

/** A partir das 20h (ou do lembrete da noite, se for antes): pergunta e leva ao roteiro de amanhã. */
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

  if (new Date().getHours() < Math.min(hora, 20)) return null
  const amanha = addDaysIso(hoje, 1)
  const plano = plans.find((p) => p.date === amanha)

  if (plano)
  {
    const qtd = plano.plannedIds?.length ?? 0
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/planejar-amanha')}
        style={[linha(colors.hairline), { minHeight: 48 }]}
      >
        <Text variant="caption" color={colors.inkMuted}>
          Rotina de amanhã
        </Text>
        <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
          {qtd > 0 ? `${qtd} ${qtd === 1 ? 'tarefa organizada' : 'tarefas organizadas'} · Editar` : 'Pronta · Editar'}
        </Text>
      </Pressable>
    )
  }
  if (dispensado === hoje) return null

  const marcadas = tasks.filter((t) => t.status !== 'done' && tarefaNoDia(t, amanha, hoje)).length

  const resumo = marcadas === 0
    ? 'O que entra amanhã?'
    : marcadas === 1
      ? 'O que entra amanhã? 1 já marcada.'
      : `O que entra amanhã? ${marcadas} já marcadas.`

  return (
    <View style={linha(colors.hairline)}>
      <Text variant="caption" color={colors.inkMuted}>
        Amanhã
      </Text>
      <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
        {resumo}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/planejar-amanha')}
          style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
        >
          <Text variant="label" color={colors.axel}>
            Planejar amanhã
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => dispensar(hoje)}
          style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}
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

  // conta nova: três zeros não dizem nada; a faixa aparece quando houver o que mostrar
  if (elo.atual === 0 && totalXp === 0 && gold === 0) return null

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
