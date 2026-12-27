import { useEffect, useMemo, useState } from 'react'
import { Platform, Pressable, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  addDaysIso,
  carryOverTasks,
  formatHourPt,
  localTodayIso,
  maskMedTime,
  parseDespejo,
  tarefaNoDia,
} from '@simply-life/shared'
import { Icon, PrimaryButton, Screen, SectionHeader, Text } from '../src/ui'
import { StackHeader } from '../src/components/layout/StackHeader'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'
import { useDataStore } from '../src/store/dataStore'
import { usePlanLogStore } from '../src/store/planLogStore'
import { useActionableTasks } from '../src/hooks/useActionableTasks'
import { scheduleMorningFirstStep } from '../src/lib/pushNotifications'
import { safeBack } from '../src/lib/safeBack'
import { hapticLight } from '../src/lib/haptics'
import { friendlyError } from '../src/lib/friendlyError'

type DecisaoHoje = 'amanha' | 'feito' | 'depois'

type ItemNovo = {
  id: string
  titulo: string
  horaMinutos: number | null
}

type ItemRotina = {
  id: string
  origem: 'existente' | 'hoje' | 'novo'
  taskId?: string
  titulo: string
  horaMinutos: number | null
}

const REMINDER_HOURS = [20, 21, 22] as const

function dataExtensoPt(iso: string): string
{
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0)
  const raw = dt.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

function parseHoraTexto(masked: string): number | null
{
  const m = /^(\d{2}):(\d{2})$/.exec(masked.trim())
  if (!m) return null
  const hh = Number(m[1])
  const mm = Number(m[2])
  if (hh > 23 || mm > 59) return null
  return hh * 60 + mm
}

function CampoHora({
  value,
  onChange,
}: {
  value: number | null
  onChange: (min: number | null) => void
})
{
  const { colors } = useTheme()
  const [texto, setTexto] = useState(value != null ? formatHourPt(value) : '')

  useEffect(() =>
  {
    setTexto(value != null ? formatHourPt(value) : '')
  }, [value])

  return (
    <TextInput
      value={texto}
      keyboardType="number-pad"
      inputMode="numeric"
      maxLength={5}
      placeholder="--:--"
      placeholderTextColor={colors.inkFaint}
      accessibilityLabel="Horário da tarefa"
      onChangeText={(raw) =>
      {
        const limpo = raw.trim()
        if (!limpo)
        {
          setTexto('')
          onChange(null)
          return
        }
        const masked = maskMedTime(limpo)
        setTexto(masked)
        const parsed = parseHoraTexto(masked)
        if (parsed != null) onChange(parsed)
      }}
      style={{
        width: 56,
        minHeight: 40,
        textAlign: 'center',
        fontSize: 14,
        fontFamily: 'Roboto_500Medium',
        color: value != null ? colors.ink : colors.inkMuted,
        fontVariant: ['tabular-nums'],
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
        paddingVertical: 4,
      }}
    />
  )
}

/**
 * Rotina de amanhã: tela única, plana e direta (padrão Android bancário).
 * 1) Decide o que ficou de hoje (Amanhã / Feito / Depois)
 * 2) Adiciona novas tarefas com horário opcional
 * 3) Revisa a lista unificada de amanhã, escolhe 1 foco principal e salva.
 */
export default function PlanTomorrowScreen()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const isGuest = useAuthStore((s) => s.isGuest)

  const tasks = useDataStore((s) => s.tasks) ?? []
  const source = useDataStore((s) => s.source)
  const refreshAll = useDataStore((s) => s.refreshAll)
  const addTask = useDataStore((s) => s.addTask)
  const patchTask = useDataStore((s) => s.patchTask)
  const setTaskStatus = useDataStore((s) => s.setTaskStatus)

  const hydrateLog = usePlanLogStore((s) => s.hydrate)
  const savePlan = usePlanLogStore((s) => s.savePlan)
  const reminder = usePlanLogStore((s) => s.reminder)
  const setReminder = usePlanLogStore((s) => s.setReminder)

  const today = localTodayIso()
  const tomorrow = addDaysIso(today, 1)

  const [decisoesHoje, setDecisoesHoje] = useState<Record<string, DecisaoHoje>>({})
  const [novos, setNovos] = useState<ItemNovo[]>([])
  const [removidosExistentes, setRemovidosExistentes] = useState<string[]>([])
  const [horasEditadas, setHorasEditadas] = useState<Record<string, number | null>>({})
  const [focoId, setFocoId] = useState<string | null>(null)
  const [entrada, setEntrada] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() =>
  {
    void hydrateLog()
    if (source === 'idle') void refreshAll({ isGuest })
  }, [hydrateLog, source, refreshAll, isGuest])

  const actionable = useActionableTasks(tasks)

  // Pendentes de hoje ou atrasadas
  const pendentesHoje = useMemo(() => carryOverTasks(actionable), [actionable])

  // Já marcadas para amanhã
  const existentesAmanha = useMemo(
    () =>
      actionable.filter(
        (t) =>
          t.status !== 'done'
          && !removidosExistentes.includes(t.id)
          && !pendentesHoje.some((p) => p.id === t.id)
          && tarefaNoDia(t, tomorrow, today),
      ),
    [actionable, removidosExistentes, pendentesHoje, tomorrow, today],
  )

  // Lista unificada da rotina de amanhã (horários primeiro, depois sem horário)
  const rotinaAmanha = useMemo<ItemRotina[]>(() =>
  {
    const lista: ItemRotina[] = []

    for (const t of existentesAmanha)
    {
      const hora = Object.prototype.hasOwnProperty.call(horasEditadas, t.id)
        ? horasEditadas[t.id]
        : t.horaMinutos
      lista.push({
        id: t.id,
        origem: 'existente',
        taskId: t.id,
        titulo: t.titulo,
        horaMinutos: hora ?? null,
      })
    }

    for (const t of pendentesHoje)
    {
      if (decisoesHoje[t.id] !== 'amanha') continue
      const hora = Object.prototype.hasOwnProperty.call(horasEditadas, t.id)
        ? horasEditadas[t.id]
        : t.horaMinutos
      lista.push({
        id: t.id,
        origem: 'hoje',
        taskId: t.id,
        titulo: t.titulo,
        horaMinutos: hora ?? null,
      })
    }

    for (const n of novos)
    {
      lista.push({
        id: n.id,
        origem: 'novo',
        titulo: n.titulo,
        horaMinutos: n.horaMinutos,
      })
    }

    return lista.sort((a, b) =>
    {
      if (a.horaMinutos != null && b.horaMinutos != null) return a.horaMinutos - b.horaMinutos
      if (a.horaMinutos != null) return -1
      if (b.horaMinutos != null) return 1
      return 0
    })
  }, [existentesAmanha, pendentesHoje, decisoesHoje, novos, horasEditadas])

  const focoAtivo = rotinaAmanha.find((i) => i.id === focoId) ?? null
  const comHorario = rotinaAmanha.filter((i) => i.horaMinutos != null).length

  const moverTudoParaAmanha = () =>
  {
    const next: Record<string, DecisaoHoje> = { ...decisoesHoje }
    for (const t of pendentesHoje) next[t.id] = 'amanha'
    setDecisoesHoje(next)
    hapticLight()
  }

  const adicionarItens = () =>
  {
    const texto = entrada.trim()
    if (!texto) return
    setErro(null)
    const [y, m, d] = tomorrow.split('-').map(Number)
    const refAmanha = new Date(y, (m ?? 1) - 1, d ?? 1, 8, 0, 0)
    const lidos = parseDespejo(texto, refAmanha)
    const adicionados: ItemNovo[] = (lidos.length > 0 ? lidos : [{ titulo: texto, horaMinutos: null }]).map((item, idx) => ({
      id: `novo-${Date.now()}-${idx}`,
      titulo: (item.titulo || texto).trim(),
      horaMinutos: item.horaMinutos ?? null,
    })).filter((i) => i.titulo.length > 0)

    if (adicionados.length === 0) return
    setNovos((prev) => [...prev, ...adicionados])
    setEntrada('')
    hapticLight()
  }

  const atualizarHora = (item: ItemRotina, min: number | null) =>
  {
    if (item.origem === 'novo')
    {
      setNovos((prev) => prev.map((n) => (n.id === item.id ? { ...n, horaMinutos: min } : n)))
      return
    }
    setHorasEditadas((prev) => ({ ...prev, [item.id]: min }))
  }

  const removerDaRotina = (item: ItemRotina) =>
  {
    if (focoId === item.id) setFocoId(null)
    if (item.origem === 'novo')
    {
      setNovos((prev) => prev.filter((n) => n.id !== item.id))
      return
    }
    if (item.origem === 'hoje')
    {
      setDecisoesHoje((prev) => ({ ...prev, [item.id]: 'depois' }))
      return
    }
    setRemovidosExistentes((prev) => (prev.includes(item.id) ? prev : [...prev, item.id]))
  }

  const salvarRotina = async () =>
  {
    if (salvando) return
    setSalvando(true)
    setErro(null)
    try
    {
      const idsSalvos: string[] = []
      let focoTaskId: string | null = null

      // 1. Aplica decisões do que ficou de hoje
      for (const t of pendentesHoje)
      {
        const dec = decisoesHoje[t.id]
        if (dec === 'feito')
        {
          await setTaskStatus(t.id, 'done', isGuest)
        }
        else if (dec === 'depois')
        {
          await patchTask(t.id, { dataVencimento: null }, isGuest)
        }
        else if (dec === 'amanha')
        {
          const patch: { dataVencimento: string; horaMinutos?: number | null; prioridade?: 1 | 2 | 3 } = {
            dataVencimento: tomorrow,
          }
          if (Object.prototype.hasOwnProperty.call(horasEditadas, t.id))
          {
            patch.horaMinutos = horasEditadas[t.id]
          }
          if (focoId === t.id) patch.prioridade = 1
          await patchTask(t.id, patch, isGuest)
          idsSalvos.push(t.id)
          if (focoId === t.id) focoTaskId = t.id
        }
      }

      // 2. Remove de amanhã os itens existentes que a pessoa tirou com X
      for (const id of removidosExistentes)
      {
        await patchTask(id, { dataVencimento: null }, isGuest)
      }

      // 3. Atualiza horários ou foco dos itens que já estavam em amanhã
      for (const t of existentesAmanha)
      {
        const mudouHora = Object.prototype.hasOwnProperty.call(horasEditadas, t.id)
        const ehFoco = focoId === t.id
        if (mudouHora || ehFoco)
        {
          await patchTask(
            t.id,
            {
              ...(mudouHora ? { horaMinutos: horasEditadas[t.id] } : null),
              ...(ehFoco ? { prioridade: 1 as const } : null),
            },
            isGuest,
          )
        }
        idsSalvos.push(t.id)
        if (ehFoco) focoTaskId = t.id
      }

      // 4. Cria as tarefas novas adicionadas para amanhã
      for (const n of novos)
      {
        const ehFoco = focoId === n.id
        await addTask(n.titulo, isGuest, undefined, {
          dataVencimento: tomorrow,
          horaMinutos: n.horaMinutos,
          prioridade: ehFoco ? 1 : 2,
        })
        const criada = useDataStore.getState().tasks[0]
        if (criada)
        {
          idsSalvos.push(criada.id)
          if (ehFoco) focoTaskId = criada.id
        }
      }

      // 5. Registra que amanhã foi planejado
      await savePlan({
        date: tomorrow,
        mode: 'normal',
        mood: null,
        energy: 'media',
        anxiety: 1,
        essentialIds: focoTaskId ? [focoTaskId] : idsSalvos.slice(0, 1),
        plannedIds: idsSalvos,
        capacityMin: 360,
        plannedMin: idsSalvos.length * 30,
        worriesCount: 0,
        createdAt: new Date().toISOString(),
        priorityId: focoTaskId,
      })

      if (reminder.enabled && Platform.OS !== 'web')
      {
        const primeiro = focoAtivo?.titulo ?? rotinaAmanha[0]?.titulo ?? 'Ver sua rotina de hoje'
        const [y, m, d] = tomorrow.split('-').map(Number)
        void scheduleMorningFirstStep(new Date(y, m - 1, d, 8, 30), primeiro)
      }

      hapticLight()
      safeBack(router, '/(tabs)')
    }
    catch (e)
    {
      setErro(friendlyError(e, 'Não foi possível salvar a rotina. Tente de novo.'))
      setSalvando(false)
    }
  }

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader
        title="Rotina de amanhã"
        subtitle={dataExtensoPt(tomorrow)}
      />

      <View style={{ gap: space.lg, paddingBottom: space.xl }}>
        {/* Resumo numérico enxuto */}
        <View
          style={{
            gap: 4,
            paddingBottom: space.md,
            borderBottomWidth: 1,
            borderBottomColor: colors.hairline,
          }}
        >
          <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
            {rotinaAmanha.length === 0
              ? 'Nenhuma tarefa definida ainda'
              : rotinaAmanha.length === 1
                ? '1 tarefa na rotina'
                : `${rotinaAmanha.length} tarefas na rotina`}
            {comHorario > 0 ? ` · ${comHorario} com horário` : ''}
          </Text>
          {focoAtivo ? (
            <Text variant="caption" color={colors.brandInk} numberOfLines={1}>
              Foco principal: {focoAtivo.titulo}
            </Text>
          ) : null}
        </View>

        {/* 1. O que ficou de hoje */}
        {pendentesHoje.length > 0 ? (
          <View
            style={{
              gap: 4,
              paddingBottom: space.md,
              borderBottomWidth: 1,
              borderBottomColor: colors.hairline,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <Text variant="section">Ficou de hoje ({pendentesHoje.length})</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Mover tudo para amanhã"
                onPress={moverTudoParaAmanha}
                style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
              >
                <Text variant="label" color={colors.brandInk}>
                  Tudo para amanhã
                </Text>
              </Pressable>
            </View>

            {pendentesHoje.map((t, idx) =>
            {
              const dec = decisoesHoje[t.id]
              return (
                <View
                  key={t.id}
                  style={{
                    gap: 4,
                    paddingVertical: 10,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <Text variant="body" numberOfLines={2}>
                    {t.titulo}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20 }}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: dec === 'amanha' }}
                      onPress={() => setDecisoesHoje((p) => ({ ...p, [t.id]: dec === 'amanha' ? 'depois' : 'amanha' }))}
                      style={{ minHeight: 40, justifyContent: 'center' }}
                    >
                      <Text
                        variant="label"
                        color={dec === 'amanha' ? colors.brandInk : colors.inkMuted}
                        style={{ fontFamily: dec === 'amanha' ? 'Roboto_700Bold' : 'Roboto_500Medium' }}
                      >
                        Amanhã
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: dec === 'feito' }}
                      onPress={() => setDecisoesHoje((p) => ({ ...p, [t.id]: 'feito' }))}
                      style={{ minHeight: 40, justifyContent: 'center' }}
                    >
                      <Text
                        variant="label"
                        color={dec === 'feito' ? colors.health : colors.inkMuted}
                        style={{ fontFamily: dec === 'feito' ? 'Roboto_700Bold' : 'Roboto_500Medium' }}
                      >
                        Já fiz
                      </Text>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected: dec === 'depois' }}
                      onPress={() => setDecisoesHoje((p) => ({ ...p, [t.id]: 'depois' }))}
                      style={{ minHeight: 40, justifyContent: 'center' }}
                    >
                      <Text
                        variant="label"
                        color={dec === 'depois' ? colors.ink : colors.inkMuted}
                        style={{ fontFamily: dec === 'depois' ? 'Roboto_700Bold' : 'Roboto_500Medium' }}
                      >
                        Depois
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )
            })}
          </View>
        ) : null}

        {/* 2. Adicionar para amanhã (um único campo limpo) */}
        <View style={{ gap: 8 }}>
          <SectionHeader title="Adicionar para amanhã" />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: 10,
              paddingBottom: 8,
              borderBottomWidth: 2,
              borderBottomColor: colors.hairlineStrong,
            }}
          >
            <TextInput
              value={entrada}
              onChangeText={setEntrada}
              onSubmitEditing={adicionarItens}
              returnKeyType="done"
              placeholder="Ex.: academia 07:30, mercado 18h, médico"
              placeholderTextColor={colors.inkFaint}
              accessibilityLabel="Nova tarefa para amanhã"
              style={{
                flex: 1,
                minHeight: 44,
                paddingVertical: 8,
                color: colors.ink,
                fontFamily: 'Roboto_400Regular',
                fontSize: 16,
                lineHeight: 22,
              }}
            />
            <PrimaryButton
              label="Adicionar"
              size="sm"
              disabled={!entrada.trim()}
              onPress={adicionarItens}
            />
          </View>
        </View>

        {/* 3. Lista unificada da rotina de amanhã */}
        <View style={{ gap: 4 }}>
          <SectionHeader
            title="Lista de amanhã"
            action={
              rotinaAmanha.length > 0 ? (
                <Text variant="micro" muted>Toque na estrela para o foco</Text>
              ) : undefined
            }
          />

          {rotinaAmanha.length === 0 ? (
            <Text variant="body" muted style={{ paddingVertical: 8 }}>
              Adicione acima ou mova itens de hoje para montar sua rotina.
            </Text>
          ) : (
            rotinaAmanha.map((item, idx) =>
            {
              const ehFoco = focoId === item.id
              return (
                <View
                  key={item.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    minHeight: 54,
                    paddingVertical: 8,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={ehFoco ? `Tirar foco de ${item.titulo}` : `Definir ${item.titulo} como foco principal`}
                    accessibilityState={{ selected: ehFoco }}
                    onPress={() =>
                    {
                      setFocoId(ehFoco ? null : item.id)
                      hapticLight()
                    }}
                    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 }}
                  >
                    <Icon
                      name={ehFoco ? 'star' : 'star-outline'}
                      size={20}
                      color={ehFoco ? colors.brandInk : colors.inkFaint}
                    />
                  </Pressable>

                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text
                      variant={ehFoco ? 'bodyStrong' : 'body'}
                      numberOfLines={2}
                    >
                      {item.titulo}
                    </Text>
                    {ehFoco ? (
                      <Text variant="micro" color={colors.brandInk}>
                        Foco principal
                      </Text>
                    ) : null}
                  </View>

                  <CampoHora
                    value={item.horaMinutos}
                    onChange={(min) => atualizarHora(item, min)}
                  />

                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Tirar ${item.titulo} de amanhã`}
                    onPress={() => removerDaRotina(item)}
                    style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 }}
                  >
                    <Icon name="close" size={18} color={colors.inkMuted} />
                  </Pressable>
                </View>
              )
            })
          )}
        </View>

        {/* 4. Lembrete noturno em uma linha limpa (mobile nativo) */}
        {Platform.OS !== 'web' ? (
          <View
            style={{
              gap: 4,
              paddingTop: space.md,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
            }}
          >
            <Text variant="caption" muted>
              Lembrete diário para montar a rotina
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
              {REMINDER_HOURS.map((h) =>
              {
                const ativo = reminder.enabled && reminder.hour === h
                return (
                  <Pressable
                    key={h}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                    onPress={() => void setReminder({ enabled: true, hour: h, minute: 0 })}
                    style={{ minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text
                      variant="label"
                      color={ativo ? colors.brandInk : colors.inkMuted}
                      style={{
                        fontFamily: ativo ? 'Roboto_700Bold' : 'Roboto_500Medium',
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {h}h
                    </Text>
                  </Pressable>
                )
              })}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: !reminder.enabled }}
                onPress={() => void setReminder({ ...reminder, enabled: false })}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text
                  variant="label"
                  color={!reminder.enabled ? colors.ink : colors.inkMuted}
                  style={{ fontFamily: !reminder.enabled ? 'Roboto_700Bold' : 'Roboto_500Medium' }}
                >
                  Desligado
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {erro ? (
          <Text variant="caption" color={colors.danger}>
            {erro}
          </Text>
        ) : null}

        <PrimaryButton
          label="Salvar rotina de amanhã"
          block
          loading={salvando}
          onPress={() => void salvarRotina()}
        />
      </View>
    </Screen>
  )
}
