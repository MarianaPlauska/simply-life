import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { addDaysIso, agendaDoPeriodo, minutesToLabel, resumoDia, todayIso } from '@simply-life/shared'
import { Card, Icon, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useMeuMundoStore } from '../../store/meuMundoStore'
import { useDataStore } from '../../store/dataStore'
import { useMundoEvents } from '../../hooks/useMundoEvents'
import { useAjeitarAgenda } from '../../hooks/useAjeitarAgenda'
import { mundoDiaRoute } from '../../lib/routes'

/** Ritual da noite: "Amanhã: 6 coisas, 2 conflitos, livre das 15h às 17h", com botão para ajeitar. */
export function MundoTomorrowCard()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const blocos = useMeuMundoStore((s) => s.blocos)
  const marcas = useMeuMundoStore((s) => s.marcas)
  const tasks = useDataStore((s) => s.tasks)
  const events = useMundoEvents()
  const { ajeitar, desfazer, podeDesfazer } = useAjeitarAgenda()
  const [msg, setMsg] = useState('')
  const amanha = addDaysIso(todayIso(), 1)
  const occ = useMemo(() => agendaDoPeriodo(blocos, marcas, tasks ?? [], amanha, amanha), [blocos, marcas, tasks, amanha])
  const r = useMemo(() => resumoDia(amanha, occ, events), [amanha, occ, events])
  if (!r.total) return null

  const primeiro = occ.find((o) => o.inicio != null)
  return (
    <Card tone="elevated" style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="globe-outline" size={20} color={colors.axel} />
        <Text variant="bodyStrong" style={{ flex: 1 }}>Seu mundo amanhã</Text>
      </View>
      <Text variant="body">
        {r.total} {r.total === 1 ? 'coisa marcada' : 'coisas marcadas'}
        {r.conflitos ? `, ${r.conflitos} ${r.conflitos === 1 ? 'conflito' : 'conflitos'}` : ''}
        {r.livre ? `, livre das ${minutesToLabel(r.livre.inicio)} às ${minutesToLabel(r.livre.fim)}` : ''}.
      </Text>
      {primeiro ? (
        <Text variant="caption" muted>Começa com {primeiro.bloco.titulo} às {minutesToLabel(primeiro.inicio!)}.</Text>
      ) : null}
      {msg ? <Text variant="caption" muted>{msg}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {r.conflitos || occ.some((o) => o.bloco.tipo === 'flexivel') ? (
          <PrimaryButton
            size="sm"
            label="Ajeitar"
            onPress={async () =>
            {
              const n = await ajeitar([amanha])
              setMsg(n
                ? `Encaixei ${n} ${n === 1 ? 'coisa' : 'coisas'} nos horários livres.`
                : r.conflitos ? 'Os conflitos são entre horários fixos. Abra o Meu Mundo para escolher.' : 'Já está tudo encaixado.')
            }}
          />
        ) : null}
        {podeDesfazer ? (
          <PrimaryButton size="sm" variant="secondary" label="Desfazer" onPress={() => { void desfazer(); setMsg('') }} />
        ) : null}
        <PrimaryButton size="sm" variant="secondary" label="Ver no Meu Mundo" onPress={() => router.push(mundoDiaRoute(amanha))} />
      </View>
    </Card>
  )
}
