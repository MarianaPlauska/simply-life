import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Icon } from '../../ui/Icon'
import {
  describeDayPt,
  formatBRL,
  formatMinutesPt,
  localTodayIso,
  nextMonthYm,
  parseBrlNumber,
  parseOvertimeText,
  projectNextMonthPay,
  weeklyHoursFromSchedule,
  type OvertimeKind,
} from '@simply-life/shared'
import { CloseButton, Text, Field, PrimaryButton, SectionHeader } from '../../ui'
import { Modal } from '../../ui/Modal'
import { useTheme } from '../../theme/ThemeProvider'
import { SelectChip } from '../CaptureTaskForm'
import { competenciaLabel, emptySalary, scheduleSummary, useSalaryStore } from '../../store/salaryStore'
import type { StoredSalary } from '../../lib/sync/salary'
import { useDataStore } from '../../store/dataStore'
import { useDeskMicro } from './desk/deskLayout'

const KIND_LABEL: Record<OvertimeKind, string> = {
  util: 'Dia útil',
  folga: 'Domingo/feriado',
  noturno: 'Noturna',
}

/** Modo simples: só o valor que cai e o dia, sem horas extras (desconto zero, base = líquido). */
const isSimpleSalary = (s: StoredSalary) => s.taxaDesconto === 0

const num = (t: string) => parseBrlNumber(t) ?? (Number(t.replace(',', '.')) || 0)

function parsePlanHours(text: string): number | null
{
  const t = text.trim().toLowerCase().replace(',', '.')
  if (!t) return null
  const hm = t.match(/^(\d+)\s*h\s*(\d{1,2})?$/)
  if (hm)
  {
    const min = Number(hm[2] ?? 0)
    if (min > 59) return null
    return Number(hm[1]) * 60 + min
  }
  const n = Number(t)
  if (!Number.isFinite(n) || n < 0) return null
  return Math.round(n * 60)
}

type Escala = '5x2' | '6x1' | 'outra'

function escalaDe(s: { diasSemana: number; entrada: string; saida: string; intervaloMin: number; horasSemanais: number }): Escala
{
  const h = weeklyHoursFromSchedule(s) ?? s.horasSemanais
  if (s.diasSemana === 5 && h != null && Math.abs(h - 40) < 0.25) return '5x2'
  if (s.diasSemana === 6 && h != null && Math.abs(h - 44) < 0.35) return '6x1'
  return 'outra'
}

const ESCALA_HORARIO: Record<Exclude<Escala, 'outra'>, { entrada: string; saida: string; intervalo: string; dias: string }> = {
  '5x2': { entrada: '08:00', saida: '17:00', intervalo: '60', dias: '5' },
  '6x1': { entrada: '08:00', saida: '16:20', intervalo: '60', dias: '6' },
}

export function ProximoSalario()
{
  const salary = useSalaryStore((s) => s.salary)
  const setPlan = useSalaryStore((s) => s.setPlan)
  const finance = useDataStore((s) => s.finance)
  const fixas = useDataStore((s) => s.contasFixas)
  const [he, setHe] = useState('')
  const [ready, setReady] = useState(false)

  useEffect(() =>
  {
    if (!salary || ready) return
    const mins = salary.hePlanejadaMin ?? 0
    if (mins > 0)
    {
      const h = Math.floor(mins / 60)
      const m = mins % 60
      setHe(m ? `${h}h${String(m).padStart(2, '0')}` : String(h))
    }
    setReady(true)
  }, [salary, ready])

  // fechar a janela com o campo em foco também guarda as horas
  const guardar = useRef(() => {})
  guardar.current = () =>
  {
    const min = parsePlanHours(he)
    if (ready && (min ?? 0) !== (salary?.hePlanejadaMin ?? 0)) setPlan({ hePlanejadaMin: min })
  }
  useEffect(() => () => guardar.current(), [])

  if (!salary || !(salary.base > 0)) return null

  const ym = nextMonthYm(localTodayIso())
  const mins = parsePlanHours(he) ?? 0
  const pay = projectNextMonthPay(salary, mins / 60, ym)
  const contas = fixas.filter((f) => f.ativa).reduce((a, f) => a + (Number(f.valor) || 0), 0)
  const lancados = finance
    .filter((t) => t.tipo === 'despesa' && !t.fixaId && String(t.data).slice(0, 7) === ym)
    .reduce((a, t) => a + (Number(t.valor) || 0), 0)
  const gastos = Math.round((contas + lancados) * 100) / 100
  const sobra = Math.round((pay.ganhos - gastos) * 100) / 100

  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" muted>Próximo mês · {competenciaLabel(ym)}</Text>
      <Field
        label="Horas extras"
        placeholder="2h30"
        value={he}
        onChangeText={setHe}
        onBlur={() => guardar.current()}
      />
      <Row label="Salário cadastrado" value={formatBRL(pay.salario)} />
      <Row label="Hora extra" value={formatBRL(pay.horaExtra)} />
      <Row label="Ganhos" value={formatBRL(pay.ganhos)} strong />
      <Row label="Contas fixas" value={formatBRL(contas)} />
      <Row label="Já lançado para o mês" value={formatBRL(lancados)} />
      <Row label="Sobra prevista" value={formatBRL(sobra)} strong />
    </View>
  )
}

/** Linha do formulário de gasto que abre as horas extras à parte. Sem salário cadastrado, não aparece. */
export function LinhaHorasExtras()
{
  const { colors, space } = useTheme()
  const temSalario = useSalaryStore((s) => (s.salary?.base ?? 0) > 0)
  const [aberto, setAberto] = useState(false)
  const fechar = () => setAberto(false)

  if (!temSalario) return null

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setAberto(true)}
        style={({ pressed }) => ({
          minHeight: 48,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Icon name="time-outline" size={18} color={colors.inkMuted} />
        <Text variant="body" style={{ flex: 1, fontSize: 15 }}>Horas extras e próximo salário</Text>
        <Icon name="chevron-forward" size={16} color={colors.inkMuted} />
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={fechar}>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }}>
          <Pressable
            accessibilityLabel="Fechar horas extras"
            onPress={fechar}
            style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
          />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{
              flexGrow: 0,
              width: '100%',
              maxWidth: 560,
              maxHeight: '85%',
              alignSelf: 'center',
              backgroundColor: colors.elevated,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
            }}
            contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl, gap: space.sm }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text variant="section" style={{ flex: 1 }}>Horas extras</Text>
              <CloseButton onPress={fechar} label="Fechar" />
            </View>
            <ProximoSalario />
          </ScrollView>
        </View>
      </Modal>
    </>
  )
}

/**
 * Contas → Salário: salário base + horário (o divisor sai do horário),
 * horas extras do período, previsão aberta e histórico do que caiu de verdade.
 */
export function FinanceSalaryPane()
{
  const { colors } = useTheme()
  const micro = useDeskMicro()
  // computador: campo no tom da página para aparecer dentro do cartão
  const fieldStyle = micro === 'label' ? { backgroundColor: colors.canvas } : undefined
  const salary = useSalaryStore((s) => s.salary)
  const entries = useSalaryStore((s) => s.entries)
  const confirmations = useSalaryStore((s) => s.confirmations)
  const hydrate = useSalaryStore((s) => s.hydrate)
  const forecastFn = useSalaryStore((s) => s.forecast)
  const addOvertime = useSalaryStore((s) => s.addOvertime)
  const removeOvertime = useSalaryStore((s) => s.removeOvertime)
  const error = useSalaryStore((s) => s.error)
  const [editing, setEditing] = useState(false)
  const [heText, setHeText] = useState('')
  const [heMsg, setHeMsg] = useState<string | null>(null)

  useEffect(() =>
  {
    void hydrate()
  }, [hydrate])

  const forecast = useMemo(() => forecastFn(), [forecastFn, salary, entries])
  const periodEntries = useMemo(
    () => (forecast ? entries.filter((e) => e.data >= forecast.periodo.inicio && e.data <= forecast.periodo.fim) : []),
    [entries, forecast],
  )

  if (!salary || editing)
  {
    return <SalaryForm initial={salary ?? emptySalary()} onDone={() => setEditing(false)} canCancel={Boolean(salary)} />
  }

  const addFromText = async () =>
  {
    const e = parseOvertimeText(heText)
    if (!e) return setHeMsg('Use 2h30 ontem, 3h domingo ou 1h noturna.')
    const ok = await addOvertime(e)
    if (ok)
    {
      setHeText('')
      setHeMsg(`${formatMinutesPt(e.minutos)} em ${describeDayPt(e.data).toLowerCase()} (${KIND_LABEL[e.tipo].toLowerCase()}) anotadas.`)
    }
  }

  const sched = scheduleSummary(salary)
  const escala = escalaDe(salary)
  const regime = escala === '5x2' ? 'CLT · 5x2 · 40h' : escala === '6x1' ? 'CLT · 6x1 · 44h' : `CLT · ${sched.semanais ?? salary.horasSemanais}h`
  const horaExtra = sched.valorHora != null ? Math.round(sched.valorHora * (1 + salary.heUtilPct / 100) * 100) / 100 : null

  return (
    <View>
      <SalaryBlock first>
        <SectionHeader
          title={salary.titulo}
          subtitle={`${regime} · ${formatBRL(salary.base)} bruto`}
          action={<PrimaryButton label="Editar" variant="link" size="sm" onPress={() => setEditing(true)} />}
        />
        {sched.valorHora != null ? (
          <Row label="Sua hora" value={horaExtra != null ? `${formatBRL(sched.valorHora)} · extra ${formatBRL(horaExtra)}` : formatBRL(sched.valorHora)} />
        ) : null}
        <ProximoSalario />
      </SalaryBlock>

      {forecast ? (
        <SalaryBlock>
          <Text variant="section">{competenciaLabel(forecast.competencia)}</Text>
          <Row label="Salário" value={formatBRL(salary.base)} />
          {forecast.horas.util ? <Row label={`HE dia útil · ${forecast.horas.util}h`} value={formatBRL(forecast.valores.heUtil)} /> : null}
          {forecast.horas.folga ? <Row label={`HE domingo/feriado · ${forecast.horas.folga}h`} value={formatBRL(forecast.valores.heFolga)} /> : null}
          {forecast.horas.noturno ? <Row label={`Adicional noturno · ${forecast.horas.noturno}h`} value={formatBRL(forecast.valores.noturno)} /> : null}
          {forecast.valores.dsr ? (
            <Row label="DSR" value={formatBRL(forecast.valores.dsr)} />
          ) : null}
          <Row label="Bruto previsto" value={formatBRL(forecast.bruto)} strong />
          {forecast.liquido != null ? <Row label="Líquido" value={formatBRL(forecast.liquido)} strong /> : null}
        </SalaryBlock>
      ) : null}

      <SalaryBlock>
        <Text variant="section">Horas extras</Text>
        <Field
          style={fieldStyle}
          tone="sand"
          label="Anotar horas"
          placeholder="2h30 ontem"
          value={heText}
          onChangeText={setHeText}
          onSubmitEditing={() => void addFromText()}
        />
        <PrimaryButton label="Anotar" size="sm" disabled={heText.trim().length < 2} onPress={() => void addFromText()} />
        {heMsg ? <Text variant="caption" muted>{heMsg}</Text> : null}
        {error ? <Text variant="caption" color={colors.danger}>{error}</Text> : null}
        {periodEntries.length === 0 ? (
          <Text variant="caption" muted>Nenhuma hora extra neste período.</Text>
        ) : (
          periodEntries.map((e) => (
            <View key={String(e.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text variant="body" style={{ flex: 1, fontSize: 14 }}>
                {describeDayPt(e.data)} · {formatMinutesPt(e.minutos)} · {KIND_LABEL[e.tipo]}
              </Text>
              <Pressable onPress={() => void removeOvertime(e.id!)} accessibilityRole="button" accessibilityLabel="Remover hora extra" hitSlop={8}>
                <Icon name="close" size={18} color={colors.inkMuted} />
              </Pressable>
            </View>
          ))
        )}
      </SalaryBlock>

      {confirmations.length ? (
        <SalaryBlock>
          <Text variant="section">O que caiu</Text>
          {confirmations.slice(0, 6).map((c) => (
            <Row
              key={c.competencia}
              label={`${competenciaLabel(c.competencia)} · previsto ${formatBRL(c.valorPrevisto)}`}
              value={c.valorReal != null ? formatBRL(c.valorReal) : '--'}
            />
          ))}
        </SalaryBlock>
      ) : null}
    </View>
  )
}

/** Bloco plano com divisória 1px. */
function SalaryBlock({ children, first }: { children: ReactNode; first?: boolean })
{
  const { colors, space } = useTheme()
  return (
    <View
      style={{
        gap: space.sm,
        paddingTop: first ? 4 : space.md,
        marginTop: first ? 0 : space.sm,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.hairline,
      }}
    >
      {children}
    </View>
  )
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean })
{
  return (
    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
      <Text variant={strong ? 'bodyStrong' : 'body'} style={{ flex: 1, fontSize: 14 }}>{label}</Text>
      <Text variant={strong ? 'bodyStrong' : 'body'} style={{ fontSize: 14, fontVariant: ['tabular-nums'] }}>{value}</Text>
    </View>
  )
}

function SalaryForm({ initial, onDone, canCancel }: { initial: StoredSalary; onDone: () => void; canCancel: boolean })
{
  const { colors, space } = useTheme()
  const save = useSalaryStore((s) => s.save)
  const saving = useSalaryStore((s) => s.saving)
  const error = useSalaryStore((s) => s.error)
  const [simples, setSimples] = useState(false)
  const [mais, setMais] = useState(false)
  const [escala, setEscala] = useState<Escala>(() => (initial.base ? escalaDe(initial) : '5x2'))
  const inicio = !initial.base ? ESCALA_HORARIO['5x2'] : null
  const [f, setF] = useState(() => ({
    titulo: initial.titulo,
    base: initial.base ? String(initial.base).replace('.', ',') : '',
    entrada: inicio?.entrada ?? initial.entrada,
    saida: inicio?.saida ?? initial.saida,
    intervalo: inicio?.intervalo ?? String(initial.intervaloMin),
    dias: inicio?.dias ?? String(initial.diasSemana),
    heUtil: initial.heUtilPct,
    heFolga: initial.heFolgaPct,
    noturno: initial.noturnoPct,
    dsr: initial.dsrSobreHe,
    quinto: initial.quintoDiaUtil,
    diaPag: String(initial.diaRecebimento),
    fechamento: initial.diaFechamento ? String(initial.diaFechamento) : '',
    liquido: '',
  }))
  const patch = (p: Partial<typeof f>) => setF({ ...f, ...p })
  const escolherEscala = (id: Escala) =>
  {
    setEscala(id)
    setSimples(false)
    if (id === 'outra') return
    patch(ESCALA_HORARIO[id])
  }

  const draft: StoredSalary = {
    ...initial,
    titulo: f.titulo.trim() || 'Salário',
    base: num(f.base),
    entrada: f.entrada.trim(),
    saida: f.saida.trim(),
    intervaloMin: Math.max(0, Math.round(num(f.intervalo))),
    diasSemana: Math.min(7, Math.max(1, Math.round(num(f.dias)) || 5)),
    heUtilPct: f.heUtil,
    heFolgaPct: f.heFolga,
    noturnoPct: f.noturno,
    dsrSobreHe: f.dsr,
    quintoDiaUtil: f.quinto,
    diaRecebimento: Math.min(31, Math.max(1, Math.round(num(f.diaPag)) || 5)),
    diaFechamento: f.fechamento.trim() ? Math.min(31, Math.max(1, Math.round(num(f.fechamento)))) : null,
    // líquido de um mês sem HE → taxa de desconto (substitui a aprendida só se preenchido)
    taxaDesconto: f.liquido.trim() && num(f.base) > 0
      ? Math.max(0, Math.min(0.6, 1 - num(f.liquido) / num(f.base)))
      : isSimpleSalary(initial) ? null : initial.taxaDesconto,
  }
  const sched = scheduleSummary(draft)
  // simples: o valor digitado já é o que cai na conta
  const simpleDraft: StoredSalary = { ...draft, taxaDesconto: 0, heUtilPct: initial.heUtilPct, noturnoPct: initial.noturnoPct, diaFechamento: null }

  const horaCheia = sched.valorHora != null
    ? Math.round(sched.valorHora * (1 + f.heUtil / 100) * 100) / 100
    : null

  return (
    <View style={{ gap: space.sm }}>
      <Text variant="section">Seu trabalho</Text>
      <Field
        label="Bruto"
        placeholder="2500"
        keyboardType="decimal-pad"
        value={f.base}
        onChangeText={(v) => patch({ base: v })}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <SelectChip label="CLT 5x2 · 40h" active={!simples && escala === '5x2'} onPress={() => escolherEscala('5x2')} />
        <SelectChip label="CLT 6x1 · 44h" active={!simples && escala === '6x1'} onPress={() => escolherEscala('6x1')} />
        <SelectChip label="Outro horário" active={!simples && escala === 'outra'} onPress={() => escolherEscala('outra')} />
      </View>
      {!simples && escala === 'outra' ? (
        <>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Field label="Entrada" placeholder="08:00" value={f.entrada} onChangeText={(v) => patch({ entrada: v })} /></View>
            <View style={{ flex: 1 }}><Field label="Saída" placeholder="17:00" value={f.saida} onChangeText={(v) => patch({ saida: v })} /></View>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Field label="Almoço (min)" keyboardType="number-pad" value={f.intervalo} onChangeText={(v) => patch({ intervalo: v })} /></View>
            <View style={{ flex: 1 }}><Field label="Dias" keyboardType="number-pad" value={f.dias} onChangeText={(v) => patch({ dias: v })} /></View>
          </View>
        </>
      ) : null}
      {sched.valorHora != null ? (
        <Row
          label="Sua hora"
          value={horaCheia != null ? `${formatBRL(sched.valorHora)} · extra ${formatBRL(horaCheia)}` : formatBRL(sched.valorHora)}
        />
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <SelectChip label="5º dia útil" active={f.quinto} onPress={() => patch({ quinto: true })} />
        <SelectChip label="Dia fixo" active={!f.quinto} onPress={() => patch({ quinto: false })} />
      </View>
      {!f.quinto ? <Field label="Dia do mês" keyboardType="number-pad" value={f.diaPag} onChangeText={(v) => patch({ diaPag: v })} /> : null}
      <Pressable onPress={() => setMais(!mais)} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
        <Text variant="label" color={colors.inkMuted}>{mais ? 'Menos' : 'Adicionais e desconto'}</Text>
      </Pressable>
      {mais ? (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            <SelectChip label="Só o valor que cai" active={simples} onPress={() => setSimples(true)} />
            {[50, 60, 70, 100].map((p) => <SelectChip key={p} label={`Útil ${p}%`} active={!simples && f.heUtil === p} onPress={() => { setSimples(false); patch({ heUtil: p }) }} />)}
            {[100, 150].map((p) => <SelectChip key={`f${p}`} label={`Folga ${p}%`} active={!simples && f.heFolga === p} onPress={() => { setSimples(false); patch({ heFolga: p }) }} />)}
            <SelectChip label={f.noturno ? 'Noturno 20%' : 'Sem noturno'} active={Boolean(f.noturno)} onPress={() => patch({ noturno: f.noturno ? null : 20 })} />
            <SelectChip label={f.dsr ? 'Com DSR' : 'Sem DSR'} active={f.dsr} onPress={() => patch({ dsr: !f.dsr })} />
          </View>
          <Field label="Fechamento do ponto" placeholder="Dia, ou vazio" keyboardType="number-pad" value={f.fechamento} onChangeText={(v) => patch({ fechamento: v })} />
          <Field label="Líquido sem hora extra" placeholder="Opcional" keyboardType="decimal-pad" value={f.liquido} onChangeText={(v) => patch({ liquido: v })} />
        </>
      ) : null}
      {error ? <Text variant="caption" color={colors.danger}>{error}</Text> : null}
      <PrimaryButton
        label="Salvar"
        loading={saving}
        onPress={() => void save(simples ? simpleDraft : draft).then((ok) => ok && onDone())}
      />
      {canCancel ? <PrimaryButton label="Cancelar" variant="link" onPress={onDone} /> : null}
    </View>
  )
}
