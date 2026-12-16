import { useEffect, useState, type ReactNode } from 'react'
import { View, Pressable, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import {
  buildHealthConsultationHtml,
  HEALTH_SIGNALS,
  isoDaysAgo,
  localTodayIso,
  moodLabel,
  moodColor,
  formatDayPt,
  type HumorRegistro,
  type MoodDistributionSlice,
  type DiaHumorAgregado,
} from '@simply-life/shared'
import { Text, PrimaryButton, Field, Icon, GroupedList, GroupedRow, RowGlyph, SwipeRow, type IconName } from '../../../ui'
import { MoodFaceRow } from '../../MoodFace'
import { useTheme } from '../../../theme/ThemeProvider'
import { useWorkspace } from '../../../layout/useWorkspace'
import { useDataStore } from '../../../store/dataStore'
import { useBodyWeekStore } from '../../../store/bodyWeekStore'
import { usePrefsStore } from '../../../store/prefsStore'
import { mergeMedicamentosExtras, useHealthExtrasStore } from '../../../store/healthExtrasStore'
import { useLifePatterns } from '../../../hooks/useLifePatterns'
import { shareReportPdf } from '../../../lib/shareReport'
import { DiarySection } from './DiarySection'
import { MoodTrendChart, MoodYearGrid } from './MoodCharts'
import { HomeCollapsible } from '../../dashboard/HomeCollapsible'

const NOTES_PER_PAGE = 10

type DiarySectionId = 'dia' | 'padroes' | 'notas'

function moodIcon(m: number): IconName
{
  if (m <= 2) return 'sad'
  if (m === 3) return 'remove'
  return 'happy'
}

type WeekReview = {
  avg: number
  daysLogged: number
  best: number
  worst: number
  count: number
}

type HabitInsight = {
  sleep: { good: number | null; bad: number | null; goodCount: number; badCount: number }
  water: { good: number | null; bad: number | null; goodCount: number; badCount: number }
}

type Props = {
  last: HumorRegistro | null
  prompt: string
  nota: string
  onNotaChange: (v: string) => void
  onMood: (m: number) => void
  onSaveNote: () => void
  onOpenNotes: () => void
  /** Apaga só o texto escrito. O humor do dia fica. */
  onClearNote?: (id: number) => void
  total: number
  slices: MoodDistributionSlice[]
  /** Humor agregado por dia (todo o histórico) */
  days: DiaHumorAgregado[]
  week: WeekReview
  comNota: HumorRegistro[]
  habits: HabitInsight | null
  alertSlot?: ReactNode
  /** "Seu dia": agenda e o que foi concluído, para o registro ter contexto */
  daySlot?: ReactNode
}

function MoodStackBar({ slices, total }: { slices: MoodDistributionSlice[]; total: number })
{
  const { radius, colors } = useTheme()
  if (total === 0) return null

  return (
    <View style={{ gap: 12 }}>
      <View
        style={{
          height: 12,
          borderRadius: radius.pill,
          flexDirection: 'row',
          overflow: 'hidden',
          backgroundColor: colors.featureTrack,
        }}
      >
        {([1, 2, 3, 4, 5] as const).map((m) =>
        {
          const slice = slices.find((s) => s.mood === m)
          const count = slice?.value ?? 0
          if (count <= 0) return null
          const pct = (count / total) * 100
          return (
            <View
              key={m}
              style={{
                width: `${pct}%`,
                height: '100%',
                backgroundColor: moodColor(m),
              }}
            />
          )
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
        {([1, 2, 3, 4, 5] as const).map((m) =>
        {
          const slice = slices.find((s) => s.mood === m)
          const count = slice?.value ?? 0
          if (count <= 0) return null
          return (
            <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 999,
                  backgroundColor: moodColor(m),
                }}
              />
              <Text variant="micro" style={{ color: colors.featureMuted, fontSize: 12 }}>
                {moodLabel(m)} {Math.round((count / total) * 100)}%
              </Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}

/** Diário unificado: um painel, hierarquia clara (hoje → registrar → padrões → histórico). */
export function HealthDiaryStudio(props: Props)
{
  const {
    last,
    prompt,
    nota,
    onNotaChange,
    onMood,
    onSaveNote,
    onOpenNotes,
    onClearNote,
    total,
    slices,
    days,
    week,
    comNota,
    habits,
    alertSlot,
    daySlot,
  } = props

  const { colors, space } = useTheme()
  const { showRail, layout } = useWorkspace()
  // paisagem larga: registro à esquerda, padrões e histórico à direita
  const duas = showRail && layout.colunasInicio === 2
  const router = useRouter()
  const [page, setPage] = useState(0)
  const [openSection, setOpenSection] = useState<DiarySectionId | null>(null)
  const [pdfMsg, setPdfMsg] = useState('')
  const hydrateExtras = useHealthExtrasStore((s) => s.hydrate)
  const signalsByDay = useHealthExtrasStore((s) => s.signalsByDay)
  const toggleSignal = useHealthExtrasStore((s) => s.toggleSignal)
  const cycleEnabled = useHealthExtrasStore((s) => s.cycleEnabled)
  const setCycleEnabled = useHealthExtrasStore((s) => s.setCycleEnabled)
  const cycleEntries = useHealthExtrasStore((s) => s.cycleEntries)
  const medMeta = useHealthExtrasStore((s) => s.medMeta)
  const medLogsByDay = useHealthExtrasStore((s) => s.medLogsByDay)
  const rawMeds = useDataStore((s) => s.medicamentos)
  const allHumor = useDataStore((s) => s.humor)
  const sleepHours = useBodyWeekStore((s) => s.sleepHours)
  const displayName = usePrefsStore((s) => s.prefs.display_name)
  const { patterns } = useLifePatterns()

  useEffect(() =>
  {
    void hydrateExtras()
  }, [hydrateExtras])

  const todayIso = localTodayIso()
  const todaySignals = signalsByDay[todayIso] ?? {}

  const exportConsultationPdf = async () =>
  {
    const html = buildHealthConsultationHtml({
      fromIso: isoDaysAgo(29),
      toIso: todayIso,
      nome: displayName,
      medicamentos: mergeMedicamentosExtras(rawMeds, medMeta),
      medLogsByDay,
      sleepHours,
      humor: allHumor,
      signalsByDay,
      cycleEnabled,
      cycleEntries,
      patterns,
    })
    const status = await shareReportPdf(html)
    setPdfMsg(status)
  }

  const signalsBlock = (
    <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text variant="caption" muted>Sinais físicos de hoje</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
          {
            if (cycleEnabled) router.push('/cuidado/ciclo' as never)
            else setCycleEnabled(true)
          }}
          style={{ minHeight: 32, justifyContent: 'center' }}
        >
          <Text variant="caption" style={{ color: colors.brandInk }}>
            {cycleEnabled ? 'Ciclo · Abrir' : 'Acompanhar ciclo'}
          </Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {HEALTH_SIGNALS.map((sig) =>
        {
          const lvl = todaySignals[sig.id]
          const active = lvl != null
          const label = lvl === 2 ? `${sig.label} · forte` : lvl === 1 ? `${sig.label} · leve` : sig.label
          return (
            <Pressable
              key={sig.id}
              accessibilityRole="button"
              onPress={() => toggleSignal(sig.id, todayIso)}
              style={{
                minHeight: 36,
                paddingHorizontal: 10,
                justifyContent: 'center',
                borderWidth: 1,
                borderRadius: 8,
                borderColor: lvl === 2 ? colors.axel : active ? colors.brandInk : colors.hairline,
              }}
            >
              <Text
                variant="caption"
                color={lvl === 2 ? colors.axel : active ? colors.ink : colors.inkMuted}
              >
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </View>
  )

  const canSave = Boolean(last && nota.trim())
  const dateLine = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  })

  const weekLine =
    week.count > 0
      ? `Semana: média ${week.avg.toFixed(1)} · ${week.daysLogged} dia(s) com registro`
      : 'Ainda sem registros esta semana'


  const registerBlock = (
    <>
      <MoodFaceRow value={last?.humor} onChange={onMood} onWidget />
      {signalsBlock}
      <Field
        label={prompt}
        value={nota}
        onChangeText={onNotaChange}
        placeholder="Uma frase já vira histórico"
        multiline
        tone="default"
      />
      {/* Botão só quando há texto: sem instrução fixa desabilitada na tela */}
      {nota.trim() ? (
        <PrimaryButton
          label={canSave ? 'Salvar nota' : 'Escolha um humor para salvar a nota'}
          disabled={!canSave}
          onPress={onSaveNote}
        />
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <Pressable
          onPress={onOpenNotes}
          accessibilityRole="button"
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="caption" style={{ color: colors.axel, fontWeight: '600' }}>
            Abrir anotações
          </Text>
        </Pressable>
        <Pressable
          onPress={() => void exportConsultationPdf()}
          accessibilityRole="button"
          style={{ minHeight: 44, justifyContent: 'center' }}
        >
          <Text variant="caption" style={{ color: colors.brandInk, fontWeight: '600' }}>
            Resumo para consulta (PDF)
          </Text>
        </Pressable>
      </View>
      {pdfMsg ? <Text variant="caption" muted>{pdfMsg}</Text> : null}
    </>
  )

  const patternsBlock = (
    <View style={{ gap: space.md }}>
      {total === 0 ? (
        <Text variant="body" style={{ color: colors.featureMuted, lineHeight: 22 }}>
          Depois de alguns check-ins, você vê aqui como o humor se distribui e evolui.
        </Text>
      ) : (
        <>
          <MoodStackBar slices={slices} total={total} />
          <MoodTrendChart days={days} />
          <MoodYearGrid days={days} />
        </>
      )}
      {habits ? (
        <View style={{ gap: 12, paddingTop: 4 }}>
          <Text variant="caption" style={{ color: colors.featureMuted, fontWeight: '600' }}>
            Sono e água
          </Text>
          {habits.sleep.good != null && habits.sleep.bad != null ? (
            <Text variant="caption" style={{ color: colors.featureInk, lineHeight: 20 }}>
              Sono: {moodLabel(habits.sleep.good)} quando dormiu bem · {moodLabel(habits.sleep.bad)} quando não
            </Text>
          ) : null}
          {habits.water.good != null && habits.water.bad != null ? (
            <Text variant="caption" style={{ color: colors.featureInk, lineHeight: 20 }}>
              Água: {moodLabel(habits.water.good)} na meta · {moodLabel(habits.water.bad)} abaixo
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  )

  const moodHeadline = last ? moodLabel(last.humor) : 'Como você está hoje?'

  const pages = Math.max(1, Math.ceil(comNota.length / NOTES_PER_PAGE))
  const pageSafe = Math.min(page, pages - 1)
  const pageNotes = comNota.slice(pageSafe * NOTES_PER_PAGE, (pageSafe + 1) * NOTES_PER_PAGE)

  const notesBlock = comNota.length > 0 ? (
    <View>
      {pageNotes.map((h, i) =>
      {
        const iso = (h.data || '').slice(0, 10)
        if (!iso) return null
        return (
          <View
            key={h.id}
            style={{
              gap: 4,
              paddingVertical: 12,
              borderBottomWidth: i < pageNotes.length - 1 ? StyleSheet.hairlineWidth : 0,
              borderBottomColor: colors.hairline,
            }}
          >
            <Text variant="caption" muted>
              {formatDayPt(iso)} · {moodLabel(h.humor)}
            </Text>
            <Text variant="body" style={{ lineHeight: 22 }}>
              {h.nota}
            </Text>
            {onClearNote ? (
              <Pressable
                onPress={() => onClearNote(h.id)}
                accessibilityRole="button"
                accessibilityLabel="Apagar este texto"
                style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
              >
                <Text variant="caption" style={{ color: colors.danger, fontWeight: '700' }}>
                  Apagar
                </Text>
              </Pressable>
            ) : null}
          </View>
        )
      })}
      {pages > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 12 }}>
          <PrimaryButton
            label="Mais novas"
            variant="ghost"
            size="sm"
            disabled={pageSafe === 0}
            onPress={() => setPage(pageSafe - 1)}
          />
          <Text variant="caption" muted style={{ flex: 1, textAlign: 'center' }}>
            Página {pageSafe + 1} de {pages}
          </Text>
          <PrimaryButton
            label="Mais antigas"
            variant="ghost"
            size="sm"
            disabled={pageSafe >= pages - 1}
            onPress={() => setPage(pageSafe + 1)}
          />
        </View>
      ) : null}
    </View>
  ) : null

  const subTitleFor = [
    daySlot ? 'seu dia' : null,
    !showRail ? 'padrões' : null,
    notesBlock && !duas ? 'notas' : null,
    'relatório',
  ].filter(Boolean).join(', ')

  // celular: registro num cartão, últimas notas como lista e o resto em linhas que abrem
  // (padrão Daylio / How We Feel: check-in em cima, entradas e padrões abaixo)
  if (!showRail)
  {
    const sectionBody =
      openSection === 'dia' ? daySlot
        : openSection === 'padroes' ? patternsBlock
          : openSection === 'notas' ? notesBlock
            : null
    const toggle = (id: DiarySectionId) => setOpenSection((cur) => (cur === id ? null : id))
    const caret = (id: DiarySectionId) => (
      <Icon name={openSection === id ? 'chevron-up' : 'chevron-down'} size={16} color={colors.inkFaint} />
    )

    return (
      <View style={{ gap: space.lg }}>
        {alertSlot}

        <View style={{ gap: space.md }}>
          <Text variant="caption" muted>{dateLine}</Text>
          <Text variant="section" style={{ fontSize: 19, lineHeight: 26 }}>{moodHeadline}</Text>
          <MoodFaceRow value={last?.humor} onChange={onMood} onWidget />
          {signalsBlock}
          <Field
            label={prompt}
            value={nota}
            onChangeText={onNotaChange}
            placeholder="Uma frase já vira histórico"
            multiline
            tone="default"
          />
          {nota.trim() ? (
            <PrimaryButton
              label={canSave ? 'Salvar nota' : 'Escolha um humor para salvar a nota'}
              disabled={!canSave}
              onPress={onSaveNote}
            />
          ) : null}
          {pdfMsg ? <Text variant="caption" muted>{pdfMsg}</Text> : null}
        </View>

        {comNota.length > 0 ? (
          <View style={{ gap: 8 }}>
            <Text variant="caption" muted style={{ marginLeft: 4 }}>Últimas anotações</Text>
            <GroupedList flat dividerLeft={40}>
              {comNota.slice(0, 3).map((h) => (
                onClearNote ? (
                  <SwipeRow
                    key={h.id}
                    bg={colors.canvas}
                    right={{ label: 'Apagar', icon: 'trash-outline', color: colors.danger, onPress: () => onClearNote(h.id) }}
                  >
                    <GroupedRow
                      leading={<RowGlyph plain name={moodIcon(h.humor)} color={colors.inkMuted} />}
                      title={h.nota ?? ''}
                      subtitle={`${formatDayPt((h.data || '').slice(0, 10))} · ${moodLabel(h.humor)}`}
                      onPress={onOpenNotes}
                    />
                  </SwipeRow>
                ) : (
                  <View key={h.id}>
                    <GroupedRow
                      leading={<RowGlyph plain name={moodIcon(h.humor)} color={colors.inkMuted} />}
                      title={h.nota ?? ''}
                      subtitle={`${formatDayPt((h.data || '').slice(0, 10))} · ${moodLabel(h.humor)}`}
                      onPress={onOpenNotes}
                    />
                  </View>
                )
              ))}
              <GroupedRow
                leading={<RowGlyph plain name="document-text" color={colors.inkMuted} />}
                title="Abrir anotações"
                onPress={onOpenNotes}
              />
            </GroupedList>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Text variant="caption" muted style={{ marginLeft: 4 }}>Mais do seu diário</Text>
          <GroupedList flat dividerLeft={40}>
            {daySlot ? (
              <GroupedRow
                leading={<RowGlyph plain name="today" color={colors.inkMuted} />}
                title="Seu dia"
                onPress={() => toggle('dia')}
                chevron={false}
                trailing={caret('dia')}
              />
            ) : null}
            <GroupedRow
              leading={<RowGlyph plain name="stats-chart" color={colors.inkMuted} />}
              title="Padrões"
              value={total > 0 ? String(total) : undefined}
              onPress={() => toggle('padroes')}
              chevron={false}
              trailing={caret('padroes')}
            />
            {notesBlock ? (
              <GroupedRow
                leading={<RowGlyph plain name="book" color={colors.inkMuted} />}
                title="O que você escreveu"
                value={String(comNota.length)}
                onPress={() => toggle('notas')}
                chevron={false}
                trailing={caret('notas')}
              />
            ) : null}
            {comNota.length === 0 ? (
              <GroupedRow
                leading={<RowGlyph plain name="document-text" color={colors.inkMuted} />}
                title="Abrir anotações"
                onPress={onOpenNotes}
              />
            ) : null}
            <GroupedRow
              leading={<RowGlyph plain name="medkit" color={colors.inkMuted} />}
              title="Resumo para consulta (PDF)"
              onPress={() => void exportConsultationPdf()}
            />
            <GroupedRow
              leading={<RowGlyph plain name="download" color={colors.inkMuted} />}
              title="Relatório por período"
              onPress={() => router.push('/relatorio' as never)}
            />
          </GroupedList>
          {sectionBody}
        </View>
      </View>
    )
  }

  return (
    <View style={{ gap: space.lg }}>
      {alertSlot ? <View style={{ gap: space.sm }}>{alertSlot}</View> : null}

      {/* 1. Agora: pergunta + registrar, no mesmo grupo */}
      <View style={{ gap: space.md }}>
        <View style={{ gap: 4 }}>
          <Text variant="caption" muted>
            {dateLine}
          </Text>
          <Text variant="hero" style={{ fontSize: 24, lineHeight: 30, letterSpacing: -0.4 }}>
            {moodHeadline}
          </Text>
          <Text variant="caption" muted>
            {weekLine}
          </Text>
        </View>

        {duas ? (
          <View style={{ flexDirection: 'row', gap: 24, alignItems: 'stretch' }}>
            <View style={{ flex: 1, minWidth: 0, gap: space.md }}>{registerBlock}</View>
            <View
              style={{
                flex: 1,
                minWidth: 0,
                gap: space.md,
                borderLeftWidth: 1,
                borderLeftColor: colors.hairline,
                paddingLeft: 24,
              }}
            >
              <Text variant="caption" muted style={{ fontWeight: '600' }}>
                Padrões
              </Text>
              {patternsBlock}
              {notesBlock ? (
                <View style={{ gap: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
                  <Text variant="caption" muted style={{ fontWeight: '600' }}>
                    O que você escreveu
                  </Text>
                  {notesBlock}
                </View>
              ) : null}
            </View>
          </View>
        ) : (
          <View style={{ gap: space.md }}>
            {registerBlock}
            <View style={{ gap: space.md, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
              <Text variant="caption" muted style={{ fontWeight: '600' }}>
                Padrões
              </Text>
              {patternsBlock}
            </View>
          </View>
        )}
      </View>

      {/* 2. Consulta: tudo num só bloco recolhido */}
      {subTitleFor ? (
        <HomeCollapsible
          title="Mais do seu diário"
          subtitle={subTitleFor.charAt(0).toUpperCase() + subTitleFor.slice(1)}
          pill="abrir"
          pillColor={colors.health}
        >
          <View style={{ gap: space.lg, paddingTop: space.sm }}>
            {daySlot ? (
              <DiarySection title="Seu dia">{daySlot}</DiarySection>
            ) : null}
            {!showRail ? (
              <DiarySection title="Padrões" dividerTop={Boolean(daySlot)}>
                {patternsBlock}
              </DiarySection>
            ) : null}
            {notesBlock && !duas ? (
              <DiarySection title="O que você escreveu" dividerTop>
                {notesBlock}
              </DiarySection>
            ) : null}
            <DiarySection title="Relatório por período" dividerTop>
              <Text variant="caption" muted>
                Humor, gastos, alimentação, água, sono e tarefas das datas que você escolher. Dá para baixar em PDF.
              </Text>
              <PrimaryButton
                label="Gerar relatório"
                variant="secondary"
                size="sm"
                icon="document-text-outline"
                onPress={() => router.push('/relatorio' as never)}
              />
            </DiarySection>
          </View>
        </HomeCollapsible>
      ) : null}
    </View>
  )
}
