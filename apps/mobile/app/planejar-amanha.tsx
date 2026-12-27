import { useEffect, useMemo, useState } from 'react'
import { Platform, Pressable, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  addDaysIso,
  carryOverTasks,
  formatHourPt,
  localTodayIso,
  maskMedTime,
  montarDespejo,
  parseDespejo,
  tarefaNoDia,
} from '@simply-life/shared'
import { Icon, Screen, Text } from '../src/ui'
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
  passos: string[]
}

type ItemRotina = {
  id: string
  origem: 'existente' | 'hoje' | 'novo'
  titulo: string
  horaMinutos: number | null
  passosCount: number
}

const REMINDER_HOURS = [20, 21, 22] as const

function dataCurtaPt(iso: string): string
{
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, (m ?? 1) - 1, d ?? 1, 12, 0, 0)
  return dt
    .toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })
    .replace(/\./g, '')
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

function lerDumpLocal(texto: string, tomorrowIso: string): ItemNovo[]
{
  const limpo = texto.trim()
  if (!limpo) return []
  const [y, m, d] = tomorrowIso.split('-').map(Number)
  const ref = new Date(y, (m ?? 1) - 1, d ?? 1, 8, 0, 0)
  const lidos = parseDespejo(limpo, ref)
  if (lidos.length === 0)
  {
    return limpo
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((titulo, idx) => ({
        id: `novo-${Date.now()}-${idx}`,
        titulo,
        horaMinutos: null,
        passos: [],
      }))
  }
  const linhas = lidos.map((item, idx) => ({ chave: `d-${idx}`, item }))
  const arvore = montarDespejo(linhas)
  const stamp = Date.now()
  return arvore
    .map(({ linha, filhos }, idx) => ({
      id: `novo-${stamp}-${idx}`,
      titulo: (linha.item.titulo || linha.item.linha).trim(),
      horaMinutos: linha.item.horaMinutos ?? null,
      passos: filhos.map((f) => (f.item.passo || f.item.titulo || f.item.linha).trim()).filter(Boolean),
    }))
    .filter((i) => i.titulo.length > 0)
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
      accessibilityLabel="Horário"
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
        width: 48,
        minHeight: 40,
        fontSize: 14,
        fontFamily: value != null ? 'Roboto_500Medium' : 'Roboto_400Regular',
        color: value != null ? colors.ink : colors.inkFaint,
        fontVariant: ['tabular-nums'],
        paddingVertical: 4,
      }}
    />
  )
}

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

  const [dump, setDump] = useState('')
  const [novos, setNovos] = useState<ItemNovo[]>([])
  const [decisoesHoje, setDecisoesHoje] = useState<Record<string, DecisaoHoje>>({})
  const [removidosExistentes, setRemovidosExistentes] = useState<string[]>([])
  const [horasEditadas, setHorasEditadas] = useState<Record<string, number | null>>({})
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)

  useEffect(() =>
  {
    void hydrateLog()
    if (source === 'idle') void refreshAll({ isGuest })
  }, [hydrateLog, source, refreshAll, isGuest])

  const actionable = useActionableTasks(tasks)
  const pendentesHoje = useMemo(() => carryOverTasks(actionable), [actionable])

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

  const pendentesRestantes = useMemo(
    () => pendentesHoje.filter((t) => decisoesHoje[t.id] !== 'amanha'),
    [pendentesHoje, decisoesHoje],
  )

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
        titulo: t.titulo,
        horaMinutos: hora ?? null,
        passosCount: t.checklist.length,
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
        titulo: t.titulo,
        horaMinutos: hora ?? null,
        passosCount: t.checklist.length,
      })
    }

    for (const n of novos)
    {
      lista.push({
        id: n.id,
        origem: 'novo',
        titulo: n.titulo,
        horaMinutos: n.horaMinutos,
        passosCount: n.passos.length,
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

  const passarDumpParaLista = () =>
  {
    const extraidos = lerDumpLocal(dump, tomorrow)
    if (extraidos.length === 0) return
    setNovos((prev) => [...prev, ...extraidos])
    setDump('')
    setErro(null)
    hapticLight()
  }

  const trazerTudoDeHoje = () =>
  {
    const next: Record<string, DecisaoHoje> = { ...decisoesHoje }
    for (const t of pendentesHoje)
    {
      if (!next[t.id]) next[t.id] = 'amanha'
    }
    setDecisoesHoje(next)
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
    if (item.origem === 'novo')
    {
      setNovos((prev) => prev.filter((n) => n.id !== item.id))
      return
    }
    if (item.origem === 'hoje')
    {
      setDecisoesHoje((prev) =>
      {
        const next = { ...prev }
        delete next[item.id]
        return next
      })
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
      const pendentesNoDump = lerDumpLocal(dump, tomorrow)
      const todosNovos = pendentesNoDump.length > 0 ? [...novos, ...pendentesNoDump] : novos
      const idsSalvos: string[] = []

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
          const patch: { dataVencimento: string; horaMinutos?: number | null } = {
            dataVencimento: tomorrow,
          }
          if (Object.prototype.hasOwnProperty.call(horasEditadas, t.id))
          {
            patch.horaMinutos = horasEditadas[t.id]
          }
          await patchTask(t.id, patch, isGuest)
          idsSalvos.push(t.id)
        }
      }

      for (const id of removidosExistentes)
      {
        await patchTask(id, { dataVencimento: null }, isGuest)
      }

      for (const t of existentesAmanha)
      {
        if (Object.prototype.hasOwnProperty.call(horasEditadas, t.id))
        {
          await patchTask(t.id, { horaMinutos: horasEditadas[t.id] }, isGuest)
        }
        idsSalvos.push(t.id)
      }

      for (const n of todosNovos)
      {
        await addTask(n.titulo, isGuest, undefined, {
          dataVencimento: tomorrow,
          horaMinutos: n.horaMinutos,
          checklist: n.passos.length > 0 ? n.passos : undefined,
        })
        const criada = useDataStore.getState().tasks[0]
        if (criada) idsSalvos.push(criada.id)
      }

      const primeiroId = idsSalvos[0] ?? null
      await savePlan({
        date: tomorrow,
        mode: 'normal',
        mood: null,
        energy: 'media',
        anxiety: 1,
        essentialIds: primeiroId ? [primeiroId] : [],
        plannedIds: idsSalvos,
        capacityMin: 360,
        plannedMin: idsSalvos.length * 30,
        worriesCount: 0,
        createdAt: new Date().toISOString(),
        priorityId: primeiroId,
      })

      if (reminder.enabled && Platform.OS !== 'web')
      {
        const primeiroTitulo =
          rotinaAmanha[0]?.titulo ?? pendentesNoDump[0]?.titulo ?? 'Ver sua lista de hoje'
        const [y, m, d] = tomorrow.split('-').map(Number)
        void scheduleMorningFirstStep(new Date(y, m - 1, d, 8, 30), primeiroTitulo)
      }

      hapticLight()
      safeBack(router, '/(tabs)')
    }
    catch (e)
    {
      setErro(friendlyError(e, 'Não foi possível salvar. Tente de novo.'))
      setSalvando(false)
    }
  }

  return (
    <Screen scroll tabBarInset={false}>
      {/* Barra superior plana: Voltar + Amanhã + Salvar */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: space.sm,
          paddingBottom: space.sm,
          marginBottom: space.md,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            onPress={() => safeBack(router, '/(tabs)')}
            hitSlop={8}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              marginLeft: -10,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name="chevron-back" size={22} color={colors.ink} />
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8, flex: 1, minWidth: 0 }}>
            <Text variant="section">Amanhã</Text>
            <Text variant="caption" color={colors.inkMuted} numberOfLines={1}>
              {dataCurtaPt(tomorrow)}
            </Text>
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Salvar rotina de amanhã"
          disabled={salvando}
          onPress={() => void salvarRotina()}
          hitSlop={8}
          style={({ pressed }) => ({
            minHeight: 44,
            paddingLeft: 12,
            justifyContent: 'center',
            opacity: salvando || pressed ? 0.6 : 1,
          })}
        >
          <Text variant="bodyStrong" color={colors.brandInk}>
            {salvando ? 'Salvando...' : 'Salvar'}
          </Text>
        </Pressable>
      </View>

      <View style={{ gap: space.lg, paddingBottom: space.xl }}>
        {/* 1. Dump de amanhã: texto livre, uma coisa por linha */}
        <View style={{ gap: 4 }}>
          <Text variant="caption" color={colors.inkMuted}>
            Despejar para amanhã
          </Text>
          <TextInput
            value={dump}
            onChangeText={setDump}
            multiline
            textAlignVertical="top"
            placeholder={'Uma por linha\nacademia 7h\nmercado\nligar dentista 14:30'}
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel="Despejar tarefas para amanhã"
            style={{
              minHeight: 92,
              paddingVertical: 8,
              borderBottomWidth: 1,
              borderBottomColor: colors.hairlineStrong,
              color: colors.ink,
              fontFamily: 'Roboto_400Regular',
              fontSize: 16,
              lineHeight: 23,
            }}
          />
          {dump.trim().length > 0 ? (
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
              <Pressable
                accessibilityRole="button"
                onPress={passarDumpParaLista}
                style={({ pressed }) => ({
                  minHeight: 40,
                  justifyContent: 'center',
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <Text variant="label" color={colors.brandInk}>
                  Passar para a lista
                </Text>
              </Pressable>
            </View>
          ) : null}
        </View>

        {/* 2. Lista de amanhã (horário à esquerda, título, X) */}
        <View style={{ gap: 2 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              paddingBottom: 6,
            }}
          >
            <Text variant="caption" color={colors.inkMuted}>
              Lista de amanhã
            </Text>
            {rotinaAmanha.length > 0 ? (
              <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {rotinaAmanha.length}
              </Text>
            ) : null}
          </View>

          {rotinaAmanha.length === 0 ? (
            <Text
              variant="body"
              color={colors.inkMuted}
              style={{
                paddingVertical: 10,
                borderTopWidth: 1,
                borderTopColor: colors.hairline,
              }}
            >
              Nada na lista ainda.
            </Text>
          ) : (
            rotinaAmanha.map((item) => (
              <View
                key={item.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  minHeight: 48,
                  paddingVertical: 4,
                  borderTopWidth: 1,
                  borderTopColor: colors.hairline,
                }}
              >
                <CampoHora
                  value={item.horaMinutos}
                  onChange={(min) => atualizarHora(item, min)}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text variant="body" numberOfLines={2}>
                    {item.titulo}
                  </Text>
                  {item.passosCount > 0 ? (
                    <Text variant="micro" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                      {item.passosCount} {item.passosCount === 1 ? 'item' : 'itens'}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Remover ${item.titulo}`}
                  onPress={() => removerDaRotina(item)}
                  style={({ pressed }) => ({
                    width: 44,
                    height: 44,
                    marginRight: -10,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.6 : 1,
                  })}
                >
                  <Icon name="close" size={17} color={colors.inkMuted} />
                </Pressable>
              </View>
            ))
          )}
        </View>

        {/* 3. O que ficou aberto de hoje */}
        {pendentesRestantes.length > 0 ? (
          <View style={{ gap: 2 }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingBottom: 2,
              }}
            >
              <Text variant="caption" color={colors.inkMuted}>
                Ficou de hoje ({pendentesRestantes.length})
              </Text>
              {pendentesRestantes.some((t) => !decisoesHoje[t.id]) ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={trazerTudoDeHoje}
                  style={({ pressed }) => ({
                    minHeight: 40,
                    justifyContent: 'center',
                    opacity: pressed ? 0.65 : 1,
                  })}
                >
                  <Text variant="caption" color={colors.brandInk}>
                    Trazer tudo
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {pendentesRestantes.map((t) =>
            {
              const dec = decisoesHoje[t.id]
              const resolvida = dec === 'feito' || dec === 'depois'
              return (
                <View
                  key={t.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    minHeight: 48,
                    paddingVertical: 6,
                    borderTopWidth: 1,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <Text
                    variant="body"
                    numberOfLines={2}
                    color={resolvida ? colors.inkMuted : colors.ink}
                    style={{
                      flex: 1,
                      textDecorationLine: dec === 'feito' ? 'line-through' : 'none',
                    }}
                  >
                    {t.titulo}
                  </Text>

                  {resolvida ? (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() =>
                        setDecisoesHoje((prev) =>
                        {
                          const next = { ...prev }
                          delete next[t.id]
                          return next
                        })
                      }
                      style={{ minHeight: 40, justifyContent: 'center' }}
                    >
                      <Text variant="caption" color={colors.inkMuted}>
                        {dec === 'feito' ? 'Feito · desfazer' : 'Solta · desfazer'}
                      </Text>
                    </Pressable>
                  ) : (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() =>
                        {
                          setDecisoesHoje((p) => ({ ...p, [t.id]: 'amanha' }))
                          hapticLight()
                        }}
                        style={{ minHeight: 40, justifyContent: 'center' }}
                      >
                        <Text variant="caption" color={colors.brandInk} style={{ fontFamily: 'Roboto_700Bold' }}>
                          Amanhã
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setDecisoesHoje((p) => ({ ...p, [t.id]: 'feito' }))}
                        style={{ minHeight: 40, justifyContent: 'center' }}
                      >
                        <Text variant="caption" color={colors.inkMuted}>
                          Feito
                        </Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => setDecisoesHoje((p) => ({ ...p, [t.id]: 'depois' }))}
                        style={{ minHeight: 40, justifyContent: 'center' }}
                      >
                        <Text variant="caption" color={colors.inkMuted}>
                          Soltar
                        </Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              )
            })}
          </View>
        ) : null}

        {/* 4. Horário do lembrete das 21h em uma linha plana */}
        {Platform.OS !== 'web' ? (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              paddingTop: space.sm,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
            }}
          >
            <Text variant="caption" color={colors.inkMuted}>
              Aviso à noite
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              {REMINDER_HOURS.map((h) =>
              {
                const ativo = reminder.enabled && reminder.hour === h
                return (
                  <Pressable
                    key={h}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                    onPress={() => void setReminder({ enabled: true, hour: h, minute: 0 })}
                    style={{
                      minHeight: 44,
                      justifyContent: 'center',
                      borderBottomWidth: ativo ? 2 : 0,
                      borderBottomColor: colors.brandInk,
                    }}
                  >
                    <Text
                      variant="caption"
                      color={ativo ? colors.ink : colors.inkMuted}
                      style={{ fontVariant: ['tabular-nums'] }}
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
                style={{
                  minHeight: 44,
                  justifyContent: 'center',
                  borderBottomWidth: !reminder.enabled ? 2 : 0,
                  borderBottomColor: colors.brandInk,
                }}
              >
                <Text variant="caption" color={!reminder.enabled ? colors.ink : colors.inkMuted}>
                  Off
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
      </View>
    </Screen>
  )
}
