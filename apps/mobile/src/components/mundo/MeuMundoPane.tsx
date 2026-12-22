import { useEffect, useMemo, useState } from 'react'
import { Platform, View } from 'react-native'
import {
  addDaysIso,
  agendaDoPeriodo,
  formatDayPt,
  resumoDia,
  mondayOfIso,
  monthNamePt,
  todayIso,
  ymSomar,
  type Bloco,
} from '@simply-life/shared'
import { useRouter } from 'expo-router'
import { Icon, PillTabs, PressableScale, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useMeuMundoStore } from '../../store/meuMundoStore'
import { useDataStore } from '../../store/dataStore'
import { useWorkspace } from '../../layout/useWorkspace'
import { MundoWeekGrid } from './MundoWeekGrid'
import { MundoDayTimeline } from './MundoDayTimeline'
import { MundoMonthGrid, gradeDoMes } from './MundoMonthGrid'
import { MundoBlocoSheet } from './MundoBlocoSheet'
import { MundoRotinaCard, MundoRotinaImportCard } from './MundoRotinaCard'
import { useMundoEvents } from '../../hooks/useMundoEvents'
import { useAgendaActions } from '../../hooks/useAgendaActions'
import { useAjeitarAgenda } from '../../hooks/useAjeitarAgenda'
import { ROUTES } from '../../lib/routes'

type View_ = 'semana' | 'dia' | 'mes'

function shortDay(iso: string): string
{
  return `${Number(iso.slice(8))}/${iso.slice(5, 7)}`
}

/** Meu Mundo: o mês em grade, a semana em grade (planilha) e o dia em linha do tempo, sobre os mesmos blocos. */
export function MeuMundoPane({ initialDia }: { initialDia?: string })
{
  const { colors, space } = useTheme()
  const blocos = useMeuMundoStore((s) => s.blocos)
  const marcas = useMeuMundoStore((s) => s.marcas)
  const loaded = useMeuMundoStore((s) => s.loaded)
  const hydrate = useMeuMundoStore((s) => s.hydrate)
  const error = useMeuMundoStore((s) => s.error)
  const clearError = useMeuMundoStore((s) => s.clearError)
  const phoneLinked = useMeuMundoStore((s) => s.phoneLinked)
  const loadPhoneEvents = useMeuMundoStore((s) => s.loadPhoneEvents)
  const events = useMundoEvents()
  const router = useRouter()
  const tasks = useDataStore((s) => s.tasks)
  // no celular o + central da barra cria o bloco; o daqui some para não ter dois
  const { showRail } = useWorkspace()
  const novoBlocoPedido = useMeuMundoStore((s) => s.novoBlocoPedido)
  const [notice, setNotice] = useState('')
  const [view, setView] = useState<View_>(initialDia ? 'dia' : 'semana')
  const [dia, setDia] = useState(initialDia ?? todayIso())
  const [sheet, setSheet] = useState<{ editing: Bloco | null; dia: string; hora: number | null } | null>(null)
  const acoes = useAgendaActions((o) => setSheet({ editing: o.bloco, dia: o.dia, hora: o.inicio }))
  const { ajeitar: ajeitarDias, desfazer, podeDesfazer } = useAjeitarAgenda()

  useEffect(() =>
  {
    if (!loaded) void hydrate()
  }, [loaded, hydrate])

  useEffect(() =>
  {
    if (novoBlocoPedido) setSheet({ editing: null, dia, hora: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [novoBlocoPedido])

  useEffect(() =>
  {
    if (initialDia)
    {
      setDia(initialDia)
      setView('dia')
    }
  }, [initialDia])

  const monday = mondayOfIso(dia)
  const grade = gradeDoMes(dia)
  const from = view === 'mes' ? grade.from : view === 'semana' ? monday : dia
  const to = view === 'mes' ? grade.to : view === 'semana' ? addDaysIso(monday, 6) : dia
  // a agenda é uma só: blocos e tarefas com data juntos
  const ocorrencias = useMemo(() => agendaDoPeriodo(blocos, marcas, tasks ?? [], from, to), [blocos, marcas, tasks, from, to])

  const step = view === 'semana' ? 7 : 1
  const nomeMes = monthNamePt(dia.slice(0, 7))
  const label = view === 'mes'
    ? `${nomeMes.charAt(0).toUpperCase()}${nomeMes.slice(1)} de ${dia.slice(0, 4)}`
    : view === 'semana' ? `${shortDay(monday)} a ${shortDay(addDaysIso(monday, 6))}` : formatDayPt(dia)
  // no mês as setas andam de mês em mês, sempre para o dia 1
  const andar = (dir: -1 | 1) => setDia(view === 'mes' ? `${ymSomar(dia.slice(0, 7), dir)}-01` : addDaysIso(dia, dir * step))
  const resumoAlvo = view === 'dia' ? dia : todayIso()
  const doAlvo = useMemo(
    () => agendaDoPeriodo(blocos, marcas, tasks ?? [], resumoAlvo, resumoAlvo).filter((o) => o.status !== 'feito'),
    [resumoAlvo, blocos, marcas, tasks],
  )
  const resumo = useMemo(() => resumoDia(resumoAlvo, doAlvo, events), [resumoAlvo, doAlvo, events])
  // tarefas sem hora e blocos flexíveis entram no "Ajeitar"
  const temFlex = resumoAlvo >= todayIso() && doAlvo.some((o) => o.status == null && o.bloco.tipo === 'flexivel')
  const ajeitar = async () =>
  {
    const n = await ajeitarDias([resumoAlvo])
    setNotice(n
      ? `Encaixei ${n} ${n === 1 ? 'coisa' : 'coisas'} nos horários livres.`
      : 'Não achei horário livre para encaixar mais nada.')
  }
  const resumoTexto = `${resumo.total} ${resumo.total === 1 ? 'coisa' : 'coisas'}`

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1 }}>
          <PillTabs
            tabs={[
              { id: 'mes', label: 'Mês' },
              { id: 'semana', label: 'Semana' },
              { id: 'dia', label: 'Dia' },
            ]}
            value={view}
            onChange={setView}
          />
        </View>
        {showRail ? <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Novo bloco"
          onPress={() => setSheet({ editing: null, dia, hora: null })}
          style={{ width: 44, height: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.axel }}
        >
          <Icon name="add" size={24} color={colors.canvas} />
        </PressableScale> : null}
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <PressableScale accessibilityLabel="Anterior" hitSlop={10} onPress={() => andar(-1)}>
          <Icon name="chevron-back" size={22} color={colors.inkMuted} />
        </PressableScale>
        <Text variant="bodyStrong" style={{ flex: 1, textAlign: 'center' }}>{label}</Text>
        <PressableScale accessibilityLabel="Próximo" hitSlop={10} onPress={() => andar(1)}>
          <Icon name="chevron-forward" size={22} color={colors.inkMuted} />
        </PressableScale>
      </View>
      {dia !== todayIso() ? (
        <PrimaryButton label="Voltar para hoje" variant="link" size="sm" onPress={() => setDia(todayIso())} />
      ) : null}

      {error ? <PrimaryButton label={error} variant="link" size="sm" onPress={clearError} /> : null}

      {resumo.total ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Icon
            name={resumo.conflitos ? 'alert-circle-outline' : 'sunny-outline'}
            size={18}
            color={resumo.conflitos ? colors.danger : colors.inkMuted}
          />
          <Text variant="caption" muted style={{ flex: 1 }}>
            {resumoAlvo === todayIso() ? 'Hoje' : formatDayPt(resumoAlvo)}: {resumoTexto}
          </Text>
          {podeDesfazer ? (
            <PrimaryButton label="Desfazer" size="sm" variant="secondary" onPress={() => { void desfazer(); setNotice('') }} />
          ) : temFlex ? <PrimaryButton label="Ajeitar" size="sm" variant="secondary" onPress={() => void ajeitar()} /> : null}
        </View>
      ) : null}
      {[0, 6].includes(new Date().getDay()) ? (
        <PrimaryButton
          label={new Date().getDay() === 0 ? 'Ver como foi a semana e o que vem' : 'Ver o resumo da semana'}
          variant="link"
          size="sm"
          icon="calendar-outline"
          onPress={() => router.push(ROUTES.semana)}
        />
      ) : null}
      <MundoRotinaImportCard />
      <MundoRotinaCard />
      {notice ? <PrimaryButton label={notice} variant="link" size="sm" onPress={() => setNotice('')} /> : null}
      {Platform.OS !== 'web' && !phoneLinked ? (
        <PrimaryButton
          label="Mostrar a agenda do celular aqui"
          variant="link"
          size="sm"
          icon="calendar-outline"
          onPress={() => void loadPhoneEvents(true)}
        />
      ) : null}

      {view === 'mes' ? (
        <MundoMonthGrid
          diaDoMes={dia}
          ocorrencias={ocorrencias}
          events={events}
          onPressDay={(d) =>
          {
            setDia(d)
            setView('dia')
          }}
        />
      ) : view === 'semana' ? (
        <MundoWeekGrid
          monday={monday}
          ocorrencias={ocorrencias}
          events={events}
          onMove={(o, novoDia, hora) => setNotice(acoes.move(o, novoDia, hora) ?? '')}
          onResize={acoes.resize}
          onPressSlot={(d, h) => setSheet({ editing: null, dia: d, hora: h })}
          onPressBloco={acoes.open}
          onPressDay={(d) =>
          {
            setDia(d)
            setView('dia')
          }}
        />
      ) : (
        <MundoDayTimeline dia={dia} ocorrencias={ocorrencias} events={events} onPressBloco={acoes.open} onMark={acoes.setStatus} />
      )}

      <MundoBlocoSheet
        visible={sheet != null}
        editing={sheet?.editing ?? null}
        dia={sheet?.dia ?? dia}
        hora={sheet?.hora ?? null}
        onClose={() => setSheet(null)}
      />
    </View>
  )
}
