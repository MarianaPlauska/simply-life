import { useEffect, useMemo, useRef, useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '../src/ui/Icon'
import {
  ANXIETY_LABELS,
  CARRY_LABELS,
  addDaysIso,
  applyTaskMeta,
  buildTomorrowPlan,
  candidatosPrioridade,
  carryOverTasks,
  defaultCarryDecision,
  describeDayPt,
  escolherPrioridade,
  firstTinyStep,
  formatBRL,
  formatHourPt,
  formatMinutesPt,
  gastosDoDia,
  localTodayIso,
  planModeFor,
  proximaSegundaIso,
  stampTaskSidecar,
  type AnxietyLevel,
  type CarryDecision,
  type EveningCheckin,
  type PlanItem,
  type TaskEnergy,
  type DumpItem,
  type TaskPromptDraft,
  type TomorrowPlan,
} from '@simply-life/shared'
import { Screen, Text, Field, PrimaryButton } from '../src/ui'
import { StackHeader } from '../src/components/layout/StackHeader'
import { MoodFaceRow } from '../src/components/MoodFace'
import { SelectChip } from '../src/components/CaptureTaskForm'
import { CrisisSupportCard } from '../src/components/health/CrisisSupportCard'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'
import { useCaptureStore } from '../src/store/captureStore'
import { useDataStore } from '../src/store/dataStore'
import { usePlanLogStore } from '../src/store/planLogStore'
import { useCalendarStore } from '../src/store/calendarStore'
import { useActionableTasks } from '../src/hooks/useActionableTasks'
import { useOrchestratorContext } from '../src/components/TaskPromptComposer'
import { readDumpLocally, refineDumpWithAi } from '../src/lib/dumpCaptureApi'
import { addPhoneCalendarEvent } from '../src/lib/phoneCalendar'
import { dumpItemsMissingValue, dumpSummary } from '../src/components/DumpReview'
import { TomorrowPlanEditor, type EditableStep } from '../src/components/plan/TomorrowPlanEditor'
import { insertDecisionEvents } from '../src/lib/sync/decisionLog'
import { scheduleMorningFirstStep } from '../src/lib/pushNotifications'
import { safeBack } from '../src/lib/safeBack'
import { hapticLight } from '../src/lib/haptics'
import { friendlyError } from '../src/lib/friendlyError'
import { MundoTomorrowCard } from '../src/components/mundo/MundoTomorrowCard'

const STEPS = ['O que ficou de hoje', 'Gastos de hoje', '1 prioridade de amanhã'] as const
const ENERGY: { id: TaskEnergy; label: string }[] = [
  { id: 'baixa', label: 'Pouca' },
  { id: 'media', label: 'Média' },
  { id: 'alta', label: 'Boa' },
]
const REMINDER_HOURS = [20, 21, 22]
const CARRY_ORDER: CarryDecision[] = ['amanha', 'semana', 'depois', 'feito', 'soltar']
const COLUMN_MAX = 640

/** Fechamento do dia: o que ficou, gastos de hoje e 1 prioridade de amanhã. */
export default function PlanTomorrowScreen()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const isGuest = useAuthStore((s) => s.isGuest)
  const tasks = useDataStore((s) => s.tasks) ?? []
  const humor = useDataStore((s) => s.humor) ?? []
  const finance = useDataStore((s) => s.finance)
  const source = useDataStore((s) => s.source)
  const refreshAll = useDataStore((s) => s.refreshAll)
  const addTask = useDataStore((s) => s.addTask)
  const commitDumpItems = useDataStore((s) => s.commitDumpItems)
  const patchTask = useDataStore((s) => s.patchTask)
  const setTaskStatus = useDataStore((s) => s.setTaskStatus)
  const addHumor = useDataStore((s) => s.addHumor)
  const openCapture = useCaptureStore((s) => s.openCapture)
  const hydrateLog = usePlanLogStore((s) => s.hydrate)
  const savePlan = usePlanLogStore((s) => s.savePlan)
  const parkWorries = usePlanLogStore((s) => s.parkWorries)
  const reminder = usePlanLogStore((s) => s.reminder)
  const setReminder = usePlanLogStore((s) => s.setReminder)
  const ctx = useOrchestratorContext()
  const calendarEvents = useCalendarStore((s) => s.events)

  const today = localTodayIso()
  const tomorrow = addDaysIso(today, 1)
  const moodToday = [...humor].reverse().find((h) => h.data?.slice(0, 10) === today)?.humor ?? null

  const [step, setStep] = useState(0)
  const [comoEstou, setComoEstou] = useState(false)
  const [planoAberto, setPlanoAberto] = useState(false)
  const [checkin, setCheckin] = useState<EveningCheckin>({ mood: moodToday, energia: 'media', ansiedade: 1 })
  const [worriesText, setWorriesText] = useState('')
  const [carry, setCarry] = useState<Record<string, CarryDecision>>({})
  const [prioridadeId, setPrioridadeId] = useState<string | null>(null)
  const [prioridadeTexto, setPrioridadeTexto] = useState('')
  const [criandoPrioridade, setCriandoPrioridade] = useState(false)
  const [promptText, setPromptText] = useState('')
  const [drafts, setDrafts] = useState<TaskPromptDraft[]>([])
  const [refining, setRefining] = useState(false)
  const [addedNote, setAddedNote] = useState('')
  const [hiddenKeys, setHiddenKeys] = useState<string[]>([])
  const [seqTimes, setSeqTimes] = useState<Record<string, number>>({})
  const [seqLabels, setSeqLabels] = useState<Record<string, string>>({})
  const [lighter, setLighter] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [applied, setApplied] = useState<{ plan: TomorrowPlan; prioridade: string | null } | null>(null)
  const alive = useRef(true)

  useEffect(() =>
  {
    void hydrateLog()
    // aberto direto pela notificação: garante os dados carregados
    if (source === 'idle') void refreshAll({ isGuest })
    return () =>
    {
      alive.current = false
    }
  }, [hydrateLog, source, refreshAll, isGuest])

  const mode = planModeFor(checkin)
  // o que está esperando outra pessoa não entra no plano de amanhã
  const actionable = useActionableTasks(tasks)
  const carryList = useMemo(() => carryOverTasks(actionable), [actionable])
  const gastos = useMemo(() => gastosDoDia(finance, today), [finance, today])
  const candidatos = useMemo(() => candidatosPrioridade(actionable, carry, mode), [actionable, carry, mode])
  const prioridade = escolherPrioridade(candidatos, prioridadeId)
  const plan = useMemo(
    () => buildTomorrowPlan({ tasks: actionable, drafts, carry, checkin, ctx, lighter, events: calendarEvents }),
    [actionable, drafts, carry, checkin, ctx, lighter, calendarEvents],
  )
  const sequenceRows = useMemo<EditableStep[]>(() =>
  {
    return plan.sequence.flatMap((s) =>
    {
      const id = s.itemKey ?? `${s.kind}:${s.inicio}`
      if (hiddenKeys.includes(id)) return []
      return [{
        ...s,
        id,
        inicio: seqTimes[id] ?? s.inicio,
        label: seqLabels[id] ?? s.label,
      }]
    })
  }, [plan.sequence, hiddenKeys, seqTimes, seqLabels])

  const hidePlanKey = (id: string) =>
  {
    setHiddenKeys((prev) => (prev.includes(id) ? prev : [...prev, id]))
  }

  const applyRowTime = (id: string, minutes: number) =>
  {
    setSeqTimes((prev) => ({ ...prev, [id]: minutes }))
    const item = [...plan.compromissos, ...plan.essentials, ...plan.ifEnergy].find((i) => i.key === id)
    if (item?.taskId) void patchTask(item.taskId, { horaMinutos: minutes }, isGuest)
    if (item?.draftKey)
    {
      setDrafts((prev) => prev.map((d) => (d.key === item.draftKey ? { ...d, horaMinutos: minutes } : d)))
    }
  }

  const applyRowLabel = (id: string, label: string) =>
  {
    setSeqLabels((prev) => ({ ...prev, [id]: label }))
    const item = [...plan.compromissos, ...plan.essentials, ...plan.ifEnergy].find((i) => i.key === id)
    const titulo = label.trim()
    if (!titulo) return
    if (item?.taskId) void patchTask(item.taskId, { titulo }, isGuest)
    if (item?.draftKey)
    {
      setDrafts((prev) => prev.map((d) => (d.key === item.draftKey ? { ...d, titulo } : d)))
    }
  }

  const tudoParaAmanha = () =>
  {
    setCarry(Object.fromEntries(carryList.map((t) => [t.id, 'amanha' as CarryDecision])))
    hapticLight()
  }

  const criarPrioridade = async () =>
  {
    const titulo = prioridadeTexto.trim()
    if (titulo.length < 2 || criandoPrioridade) return
    setError(null)
    setCriandoPrioridade(true)
    try
    {
      await addTask(titulo, isGuest, undefined, { dataVencimento: tomorrow })
      if (!alive.current) return
      const newest = useDataStore.getState().tasks[0]
      if (newest && newest.titulo === titulo) setPrioridadeId(newest.id)
      setPrioridadeTexto('')
      hapticLight()
    }
    catch (e)
    {
      if (alive.current) setError(friendlyError(e, 'Não consegui criar a tarefa.'))
    }
    finally
    {
      if (alive.current) setCriandoPrioridade(false)
    }
  }

  const stampTomorrow = (item: DumpItem): DumpItem =>
  {
    if ((item.kind === 'tarefa' || item.kind === 'lembrete') && !item.data)
    {
      return { ...item, data: tomorrow }
    }
    return item
  }

  const addFromPrompt = async () =>
  {
    const text = promptText.trim()
    if (text.length < 2 || refining) return
    setError(null)
    setRefining(true)
    try
    {
      // Leitura local na hora. A IA não pode deixar o botão girando se a rede travar.
      const local = readDumpLocally(text).map(stampTomorrow)
      const refined = await Promise.race([
        refineDumpWithAi(local, { isGuest }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
      ])
      if (!alive.current) return
      const items = (refined?.items ?? local).map(stampTomorrow)
      if (dumpItemsMissingValue(items) > 0)
      {
        setError('Falta o valor.')
        return
      }
      const res = await commitDumpItems(items, isGuest)
      if (!alive.current) return
      if (!res.ok)
      {
        setError(res.error ?? 'Não consegui guardar.')
        return
      }
      for (const item of items)
      {
        if (item.kind !== 'tarefa' && item.kind !== 'lembrete') continue
        void addPhoneCalendarEvent({
          title: item.titulo,
          date: item.data ?? tomorrow,
          horaMinutos: item.horaMinutos,
          minutes: 30,
        }).catch(() => undefined)
      }
      setPromptText('')
      setAddedNote(dumpSummary(res.counts, true) || 'Guardado')
      hapticLight()
    }
    catch
    {
      if (alive.current) setError('Não consegui ler isso. Tente de novo.')
    }
    finally
    {
      if (alive.current) setRefining(false)
    }
  }

  const confirm = async () =>
  {
    setSaving(true)
    setError(null)
    try
    {
      const created = new Map<string, string>() // draftKey → taskId
      const createDraft = async (d: TaskPromptDraft, due: string | null) =>
      {
        const notas = applyTaskMeta(
          stampTaskSidecar(d.descricao, { financeiro: d.financeiro, energia: d.energia, prazoRigido: d.prazoRigido }),
          d.listId,
          null,
        )
        await addTask(d.titulo, isGuest, notas, {
          dataVencimento: due,
          horaMinutos: d.horaMinutos,
          estimativaMinutos: d.estimativaMinutos,
          prioridade: d.prioridade,
          checklist: d.checklist,
        })
        const newest = useDataStore.getState().tasks[0]
        if (newest) created.set(d.key, newest.id)
      }
      const draftByKey = new Map(drafts.map((d) => [d.key, d]))
      const placeOnDay = async (item: PlanItem, day: string) =>
      {
        if (item.draftKey)
        {
          const d = draftByKey.get(item.draftKey)
          if (d) await createDraft(d, day)
          return
        }
        const t = tasks.find((x) => x.id === item.taskId)
        if (t && t.dataVencimento?.slice(0, 10) !== day)
        {
          await patchTask(t.id, { dataVencimento: day }, isGuest)
        }
      }

      const visible = (i: PlanItem) => !hiddenKeys.includes(i.key)
      for (const i of [...plan.compromissos, ...plan.essentials, ...plan.ifEnergy].filter(visible)) await placeOnDay(i, tomorrow)
      // a prioridade escolhida fica amanhã, mesmo que o plano a empurrasse para depois
      for (const l of plan.later) if (visible(l.item) && l.item.taskId !== prioridade?.id) await placeOnDay(l.item, l.to)
      for (const row of sequenceRows)
      {
        if (row.itemKey) continue
        const edited = seqTimes[row.id] != null || (seqLabels[row.id] != null && seqLabels[row.id].trim() !== '')
        if (!edited || row.kind === 'pausa') continue
        const titulo = row.label.trim()
        if (!titulo) continue
        await addTask(titulo, isGuest, undefined, {
          dataVencimento: tomorrow,
          horaMinutos: row.inicio,
          estimativaMinutos: row.minutos,
        })
        await addPhoneCalendarEvent({
          title: titulo,
          date: tomorrow,
          horaMinutos: row.inicio,
          minutes: row.minutos,
        })
      }
      // rascunhos com data própria (depois de amanhã) e "quando der"
      const placed = new Set([...plan.compromissos, ...plan.essentials, ...plan.ifEnergy, ...plan.later.map((l) => l.item)]
        .map((i) => i.draftKey).filter(Boolean))
      for (const d of drafts)
      {
        if (!placed.has(d.key)) await createDraft(d, d.dataVencimento)
      }
      // o que ficou de hoje: já fiz / semana / soltar (nada é apagado: soltar vai para Intenções)
      for (const t of carryList)
      {
        const decision = carry[t.id] ?? defaultCarryDecision(t, mode)
        if (decision === 'feito') await setTaskStatus(t.id, 'done', isGuest)
        if (decision === 'soltar') await patchTask(t.id, { dataVencimento: null }, isGuest)
        if (decision === 'semana') await patchTask(t.id, { dataVencimento: proximaSegundaIso(today) }, isGuest)
      }
      if (prioridade)
      {
        const fresh = useDataStore.getState().tasks.find((t) => t.id === prioridade.id)
        if (fresh && fresh.dataVencimento?.slice(0, 10) !== tomorrow)
        {
          await patchTask(prioridade.id, { dataVencimento: tomorrow }, isGuest)
        }
      }

      const idOf = (i: PlanItem) => i.taskId ?? (i.draftKey ? created.get(i.draftKey) ?? null : null)
      const worries = worriesText.split(/\n+/).map((w) => w.trim()).filter(Boolean)
      parkWorries(worries)
      if (checkin.mood != null && moodToday == null) await addHumor(checkin.mood, undefined, isGuest)

      const essentialIds = plan.essentials.map(idOf).filter((x): x is string => Boolean(x))
      await savePlan({
        date: tomorrow,
        mode: plan.mode,
        mood: checkin.mood,
        energy: checkin.energia,
        anxiety: checkin.ansiedade,
        // a prioridade vai primeiro: assim o daily_plans remoto também a carrega
        essentialIds: prioridade ? [prioridade.id, ...essentialIds.filter((id) => id !== prioridade.id)] : essentialIds,
        plannedIds: [...plan.compromissos, ...plan.essentials, ...plan.ifEnergy]
          .map(idOf).filter((x): x is string => Boolean(x)),
        capacityMin: plan.capacity,
        plannedMin: plan.plannedMinutes,
        worriesCount: worries.length,
        createdAt: new Date().toISOString(),
        priorityId: prioridade?.id ?? null,
      })

      if (!isGuest)
      {
        const batchId = crypto_uuid()
        void insertDecisionEvents(plan.later
          .filter((l) => l.item.taskId && l.item.taskId !== prioridade?.id)
          .map((l) => ({
            taskId: l.item.taskId!,
            kind: 'deferred_load' as const,
            rationale: `Plano da noite: ${l.reason}`,
            batchId,
            trigger: 'evening',
            from: tasks.find((t) => t.id === l.item.taskId)?.dataVencimento ?? null,
            to: l.to,
          })))
      }

      const firstItem = firstPlanItem(plan)
      const firstStep = prioridade
        ? `${prioridade.titulo}: ${firstTinyStep(prioridade.titulo, prioridade.checklist)}`
        : firstItem ? `${firstItem.titulo}: ${firstItem.firstStep}` : plan.selfCare
      if (reminder.enabled)
      {
        const [y, m, d] = tomorrow.split('-').map(Number)
        void scheduleMorningFirstStep(new Date(y, m - 1, d, 8, 30), firstStep)
      }
      setApplied({ plan, prioridade: prioridade?.titulo ?? null })
      setStep(3)
    }
    catch (e)
    {
      setError(friendlyError(e, 'Não consegui salvar o plano. Tente de novo.'))
    }
    finally
    {
      setSaving(false)
    }
  }

  const divider = { borderTopWidth: 1, borderTopColor: colors.hairline }

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader title="Planejar amanhã" />
      <View style={{ gap: space.md, width: '100%', maxWidth: COLUMN_MAX, alignSelf: 'center' }}>
        <StepDots step={step} />

        {step === 0 ? (
          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Text variant="section" style={{ flex: 1 }}>O que ficou de hoje</Text>
              {carryList.length > 1 ? <TextAction label="Tudo para amanhã" onPress={tudoParaAmanha} /> : null}
            </View>
            {carryList.length === 0 ? (
              <Text variant="body" color={colors.inkMuted}>Nada pendente de hoje.</Text>
            ) : (
              carryList.map((t) =>
              {
                const decision = carry[t.id] ?? defaultCarryDecision(t, mode)
                return (
                  <View key={t.id} style={{ ...divider, paddingTop: space.sm, gap: 2 }}>
                    <Text variant="bodyStrong" style={{ fontSize: 14 }} numberOfLines={2}>{t.titulo}</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 4 }}>
                      {CARRY_ORDER.map((c) => (
                        <TextAction
                          key={c}
                          label={CARRY_LABELS[c]}
                          active={decision === c}
                          muted
                          accessibilityLabel={`${t.titulo}: ${CARRY_LABELS[c]}`}
                          onPress={() => setCarry({ ...carry, [t.id]: c })}
                        />
                      ))}
                    </View>
                  </View>
                )
              })
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: comoEstou }}
              onPress={() => setComoEstou(!comoEstou)}
              style={{ ...divider, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}
            >
              <Text variant="body" color={colors.inkMuted} style={{ flex: 1 }}>Como estou</Text>
              <Icon name={comoEstou ? 'chevron-up' : 'chevron-down'} size={18} color={colors.inkMuted} />
            </Pressable>
            {comoEstou ? (
              <View style={{ gap: space.md }}>
                <MoodFaceRow value={checkin.mood} onChange={(mood) => setCheckin({ ...checkin, mood })} />
                <View style={{ gap: 6 }}>
                  <Text variant="caption" muted>Energia</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {ENERGY.map((e) => (
                      <SelectChip
                        key={e.id}
                        label={e.label}
                        active={checkin.energia === e.id}
                        onPress={() => setCheckin({ ...checkin, energia: e.id })}
                      />
                    ))}
                  </View>
                </View>
                <View style={{ gap: 6 }}>
                  <Text variant="caption" muted>Cabeça</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {([0, 1, 2, 3] as AnxietyLevel[]).map((a) => (
                      <SelectChip
                        key={a}
                        label={ANXIETY_LABELS[a]}
                        active={checkin.ansiedade === a}
                        onPress={() => setCheckin({ ...checkin, ansiedade: a })}
                      />
                    ))}
                  </View>
                </View>
                <Field
                  tone="sand"
                  label="Preocupação"
                  placeholder="Opcional"
                  multiline
                  value={worriesText}
                  onChangeText={setWorriesText}
                  style={{ minHeight: 90, textAlignVertical: 'top', paddingTop: 14 }}
                />
              </View>
            ) : null}
            <PrimaryButton label="Ver gastos de hoje" onPress={() => setStep(1)} />
          </View>
        ) : null}

        {step === 1 ? (
          <View style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <Text variant="section" style={{ flex: 1 }}>Gastos de hoje</Text>
              {gastos.itens.length ? (
                <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                  {formatBRL(gastos.totalCentavos / 100)}
                </Text>
              ) : null}
            </View>
            {gastos.itens.length === 0 ? (
              <Text variant="body" color={colors.inkMuted}>Nenhum gasto hoje.</Text>
            ) : (
              <>
                <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                  {gastos.itens.length === 1 ? '1 gasto' : `${gastos.itens.length} gastos`}
                </Text>
                {gastos.itens.map((g) => (
                  <View
                    key={g.id}
                    style={{ ...divider, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 }}
                  >
                    <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>{g.titulo}</Text>
                    <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
                      {formatBRL(Math.round((Number(g.valor) || 0) * 100) / 100)}
                    </Text>
                  </View>
                ))}
              </>
            )}
            <View style={{ ...divider, alignItems: 'flex-start' }}>
              <TextAction label="Faltou algum?" onPress={() => openCapture('expense', null, { studio: true })} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PrimaryButton label="Voltar" variant="ghost" onPress={() => setStep(0)} style={{ flex: 1 }} />
              <PrimaryButton label="Escolher prioridade" onPress={() => setStep(2)} style={{ flex: 2 }} />
            </View>
          </View>
        ) : null}

        {step === 2 ? (
          <View style={{ gap: space.sm }}>
            <Text variant="section">1 prioridade de amanhã</Text>
            {candidatos.length === 0 ? (
              <Text variant="body" color={colors.inkMuted}>Nada marcado para amanhã.</Text>
            ) : (
              candidatos.map((t) =>
              {
                const ativa = prioridade?.id === t.id
                return (
                  <Pressable
                    key={t.id}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: ativa }}
                    onPress={() => setPrioridadeId(t.id)}
                    style={{ ...divider, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 }}
                  >
                    <Icon
                      name={ativa ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={ativa ? colors.brandInk : colors.inkMuted}
                    />
                    <Text
                      variant={ativa ? 'bodyStrong' : 'body'}
                      style={{ flex: 1 }}
                      numberOfLines={2}
                    >
                      {t.titulo}
                    </Text>
                    {t.horaMinutos != null ? (
                      <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                        {formatHourPt(t.horaMinutos)}
                      </Text>
                    ) : null}
                  </Pressable>
                )
              })
            )}
            <View style={{ ...divider, paddingTop: space.sm, gap: 4 }}>
              <Field
                tone="sand"
                label="Outra prioridade"
                value={prioridadeTexto}
                onChangeText={setPrioridadeTexto}
                onSubmitEditing={() => void criarPrioridade()}
                returnKeyType="done"
              />
              {prioridadeTexto.trim().length >= 2 ? (
                <View style={{ alignItems: 'flex-start' }}>
                  <TextAction
                    label={criandoPrioridade ? 'Criando...' : 'Criar para amanhã'}
                    onPress={() => void criarPrioridade()}
                  />
                </View>
              ) : null}
            </View>

            {plan.showSupport ? <CrisisSupportCard compact /> : null}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: planoAberto }}
              onPress={() => setPlanoAberto(!planoAberto)}
              style={{ ...divider, flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 }}
            >
              <Text variant="body" color={colors.inkMuted} style={{ flex: 1 }}>Plano de amanhã</Text>
              <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {formatMinutesPt(plan.plannedMinutes)} de {formatMinutesPt(plan.capacity)}
              </Text>
              <Icon name={planoAberto ? 'chevron-up' : 'chevron-down'} size={18} color={colors.inkMuted} />
            </Pressable>
            {planoAberto ? (
              <View style={{ gap: space.md }}>
                <MundoTomorrowCard />
                <CapacityMeter planned={plan.plannedMinutes} capacity={plan.capacity} />

                {plan.essentials.length > 1 ? (
                  <View style={{ alignItems: 'flex-start' }}>
                    <TextAction label="Deixar mais leve" onPress={() => setLighter(lighter + 1)} />
                  </View>
                ) : null}

                {plan.ifEnergy.length ? (
                  <View style={{ gap: 6 }}>
                    <Text variant="caption" muted>Se sobrar energia</Text>
                    {plan.ifEnergy.filter((i) => !hiddenKeys.includes(i.key)).map((i) => (
                      <Text key={i.key} variant="body" style={{ fontSize: 14 }}>· {i.titulo}</Text>
                    ))}
                  </View>
                ) : null}

                {plan.later.length ? (
                  <View style={{ gap: 6 }}>
                    <Text variant="caption" muted>Depois</Text>
                    {plan.later.map((l) => (
                      <Text key={l.item.key} variant="body" style={{ fontSize: 14 }}>
                        · {l.item.titulo} → {describeDayPt(l.to)}
                      </Text>
                    ))}
                  </View>
                ) : null}

                {sequenceRows.length ? (
                  <TomorrowPlanEditor
                    rows={sequenceRows}
                    onTime={applyRowTime}
                    onLabel={applyRowLabel}
                    onRemove={hidePlanKey}
                  />
                ) : null}

                <Field
                  tone="sand"
                  label="Mais alguma coisa para amanhã?"
                  placeholder="Escreva solto: devolver o livro, comprar pão, alongar 10 min..."
                  multiline
                  value={promptText}
                  onChangeText={setPromptText}
                  style={{ minHeight: 80, textAlignVertical: 'top', paddingTop: 14 }}
                />
                <PrimaryButton
                  label={refining ? 'Lendo...' : 'Adicionar ao dia'}
                  variant="secondary"
                  size="sm"
                  loading={refining}
                  disabled={promptText.trim().length < 2}
                  onPress={() => void addFromPrompt()}
                />
                {addedNote ? <Text variant="caption" color={colors.health}>{addedNote}</Text> : null}
                {drafts.map((d) => (
                  <View key={d.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text variant="body" style={{ flex: 1, fontSize: 14 }}>
                      + {d.titulo} · {formatMinutesPt(d.estimativaMinutos)}
                      {d.dataVencimento && d.dataVencimento !== tomorrow ? ` · ${describeDayPt(d.dataVencimento)}` : ''}
                    </Text>
                    <Pressable
                      onPress={() => setDrafts(drafts.filter((x) => x.key !== d.key))}
                      accessibilityLabel={`Remover ${d.titulo}`}
                      hitSlop={10}
                    >
                      <Icon name="close" size={18} color={colors.inkMuted} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}

            {error ? <Text variant="caption" color={colors.danger}>{error}</Text> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <PrimaryButton label="Voltar" variant="ghost" onPress={() => setStep(1)} style={{ flex: 1 }} />
              <PrimaryButton label="Confirmar plano" loading={saving} onPress={() => void confirm()} style={{ flex: 2 }} />
            </View>
          </View>
        ) : null}

        {step === 3 && applied ? (
          <View style={{ gap: space.sm }}>
            <Icon name="moon-outline" size={28} color={colors.axel} />
            <Text variant="section">Amanhã está organizado.</Text>
            {applied.prioridade ? (
              <Text variant="body" color={colors.inkMuted}>Prioridade: {applied.prioridade}</Text>
            ) : null}
            {Platform.OS !== 'web' ? (
              <View style={{ ...divider, paddingTop: space.sm, gap: 6 }}>
                <Text variant="caption" muted>
                  Lembrete diário para planejar {reminder.enabled ? `(ativo às ${reminder.hour}h)` : '(desligado)'}
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {REMINDER_HOURS.map((h) => (
                    <SelectChip
                      key={h}
                      label={`${h}h`}
                      active={reminder.enabled && reminder.hour === h}
                      onPress={() => void setReminder({ enabled: true, hour: h, minute: 0 })}
                    />
                  ))}
                  <SelectChip
                    label="Sem lembrete"
                    active={!reminder.enabled}
                    onPress={() => void setReminder({ ...reminder, enabled: false })}
                  />
                </View>
              </View>
            ) : null}
            <View style={{ ...divider, alignItems: 'flex-start' }}>
              <TextAction label="Respirar 1 minuto antes de dormir" onPress={() => router.push('/calm/box-breathing')} />
              <TextAction label="Ver meu ritmo da semana" onPress={() => router.push('/ritmo')} />
            </View>
            <PrimaryButton label="Fechar" variant="ghost" onPress={() => safeBack(router, '/(tabs)')} />
          </View>
        ) : null}
      </View>
    </Screen>
  )
}

/** O primeiro item da sequência sugerida (a "vitória rápida" nos dias leves). */
function firstPlanItem(plan: TomorrowPlan): PlanItem | null
{
  const firstTask = plan.sequence.find((s) => s.kind === 'tarefa')
  return plan.essentials.find((e) => e.key === firstTask?.itemKey) ?? plan.essentials[0] ?? null
}

function crypto_uuid(): string
{
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) =>
  {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

/** Ação de texto: sem caixa, alvo de 44px. `muted` = opção de uma escolha (ativa em destaque). */
function TextAction({
  label,
  onPress,
  active,
  muted,
  accessibilityLabel,
}: {
  label: string
  onPress: () => void
  active?: boolean
  muted?: boolean
  accessibilityLabel?: string
})
{
  const { colors } = useTheme()
  const color = muted && !active ? colors.inkMuted : colors.brandInk
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={muted ? { selected: Boolean(active) } : undefined}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 6,
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text variant="caption" color={color} style={{ fontWeight: active ? '600' : '500' }}>
        {label}
      </Text>
    </Pressable>
  )
}

function StepDots({ step }: { step: number })
{
  const { colors } = useTheme()
  const atual = Math.min(step, STEPS.length - 1)
  return (
    <View
      style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}
      accessibilityLabel={step >= STEPS.length ? 'Pronto' : `Passo ${atual + 1} de ${STEPS.length}: ${STEPS[atual]}`}
    >
      {STEPS.map((label, i) => (
        <View
          key={label}
          style={{
            height: 6,
            flex: 1,
            borderRadius: 3,
            backgroundColor: i <= step ? colors.axelFill : colors.hairline,
          }}
        />
      ))}
    </View>
  )
}

/** Medidor: quanto do seu tempo livre de amanhã já está ocupado. */
function CapacityMeter({ planned, capacity }: { planned: number; capacity: number })
{
  const { colors } = useTheme()
  const pct = Math.min(1, capacity ? planned / capacity : 0)
  const over = planned > capacity
  return (
    <View style={{ gap: 6 }} accessibilityLabel={`${formatMinutesPt(planned)} planejados de ${formatMinutesPt(capacity)} de tempo livre`}>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.hairline, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round(pct * 100)}%`, height: 8, borderRadius: 4, backgroundColor: over ? colors.attention : colors.axelFill }} />
      </View>
    </View>
  )
}
