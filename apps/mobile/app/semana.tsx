import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  addDaysIso,
  avisoSemana,
  agendaDoPeriodo,
  mondayOfIso,
  resumoDia,
  todayIso,
} from '@simply-life/shared'
import { Icon, PrimaryButton, Screen, Text } from '../src/ui'
import { StackHeader } from '../src/components/layout/StackHeader'
import { useTheme } from '../src/theme/ThemeProvider'
import { useDataStore } from '../src/store/dataStore'
import { useMeuMundoStore } from '../src/store/meuMundoStore'
import { useMundoEvents } from '../src/hooks/useMundoEvents'
import { useAjeitarAgenda } from '../src/hooks/useAjeitarAgenda'
import { ROUTES } from '../src/lib/routes'
import { useLifePatterns } from '../src/hooks/useLifePatterns'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/** Domingo à noite (ou qualquer dia): como foi a semana e o que vem, com "Ajeitar a semana". */
export default function SemanaScreen()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const tasks = useDataStore((s) => s.tasks)
  const blocos = useMeuMundoStore((s) => s.blocos)
  const marcas = useMeuMundoStore((s) => s.marcas)
  const loaded = useMeuMundoStore((s) => s.loaded)
  const hydrate = useMeuMundoStore((s) => s.hydrate)
  const { ajeitar: ajeitarDias, desfazer, podeDesfazer } = useAjeitarAgenda()
  const events = useMundoEvents()
  const { patterns, loading } = useLifePatterns()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() =>
  {
    if (!loaded) void hydrate()
  }, [loaded, hydrate])

  const hoje = todayIso()
  // domingo olha para a semana que começa amanhã
  const segunda = new Date(`${hoje}T12:00:00`).getDay() === 0 ? addDaysIso(hoje, 1) : mondayOfIso(hoje)
  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysIso(segunda, i)), [segunda])
  const ocorrencias = useMemo(
    () => agendaDoPeriodo(blocos, marcas, tasks ?? [], addDaysIso(segunda, -7), addDaysIso(segunda, 6)),
    [blocos, marcas, tasks, segunda],
  )
  const texto = useMemo(
    () => avisoSemana(segunda, { tarefas: tasks ?? [], ocorrencias, descoberta: loading ? null : patterns[0]?.text ?? null }),
    [segunda, tasks, ocorrencias, loading, patterns],
  )
  const porDia = useMemo(() => dias.map((dia) =>
  {
    const r = resumoDia(dia, ocorrencias.filter((o) => o.dia === dia && o.status !== 'feito'), events)
    return { dia, total: r.total, conflitos: r.conflitos }
  }), [dias, ocorrencias, events])
  const temFlex = ocorrencias.some((o) => o.dia >= hoje && o.status == null && o.bloco.tipo === 'flexivel')

  const ajeitar = async () =>
  {
    setBusy(true)
    const n = await ajeitarDias(dias)
    setBusy(false)
    setNotice(n
      ? `Encaixei ${n} ${n === 1 ? 'coisa' : 'coisas'} nos horários livres da semana.`
      : 'A semana já está em ordem. Nada precisou mudar.')
  }

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader title="Sua semana" subtitle={`${Number(segunda.slice(8))}/${segunda.slice(5, 7)} a ${Number(dias[6].slice(8))}/${dias[6].slice(5, 7)}`} />
      <View style={{ gap: space.lg }}>
        <Text variant="body">{texto ?? 'Semana em branco por enquanto. Dá para começar com uma coisa só.'}</Text>

        <View>
          {porDia.map((d) => (
            <View
              key={d.dia}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                minHeight: 48,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.hairline,
              }}
            >
              <Text variant="bodyStrong" style={{ width: 96 }}>{DIAS[new Date(`${d.dia}T12:00:00`).getDay()]}</Text>
              <Text variant="body" muted style={{ flex: 1 }}>
                {d.total ? `${d.total} ${d.total === 1 ? 'coisa' : 'coisas'}` : 'livre'}
              </Text>
              {d.conflitos ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Icon name="git-compare-outline" size={16} color={colors.inkMuted} />
                  <Text variant="caption" muted>{d.conflitos === 1 ? '1 horário junto' : `${d.conflitos} horários juntos`}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>

        {notice ? <Text variant="caption" muted>{notice}</Text> : null}
        <View style={{ gap: space.sm }}>
          {temFlex ? <PrimaryButton label="Ajeitar a semana" disabled={busy} onPress={() => void ajeitar()} /> : null}
          {podeDesfazer ? (
            <PrimaryButton label="Desfazer" variant="secondary" onPress={() => { void desfazer(); setNotice('') }} />
          ) : null}
          <PrimaryButton
            label="Ver no Meu Mundo"
            variant={temFlex ? 'secondary' : 'primary'}
            onPress={() => router.push(ROUTES.mundo)}
          />
        </View>
      </View>
    </Screen>
  )
}
