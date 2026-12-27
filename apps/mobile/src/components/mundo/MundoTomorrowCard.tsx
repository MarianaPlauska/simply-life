import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { addDaysIso, agendaDoPeriodo, minutesToLabel, resumoDia, todayIso } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useMeuMundoStore } from '../../store/meuMundoStore'
import { useDataStore } from '../../store/dataStore'
import { useMundoEvents } from '../../hooks/useMundoEvents'
import { useAjeitarAgenda } from '../../hooks/useAjeitarAgenda'
import { mundoDiaRoute } from '../../lib/routes'

/** Resumo plano da agenda de amanhã, sem caixa elevada nem botões preenchidos. */
export function MundoTomorrowCard()
{
  const { colors } = useTheme()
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
    <View
      style={{
        gap: 6,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
      }}
    >
      <Text variant="caption" color={colors.inkMuted}>
        Agenda de amanhã
      </Text>
      <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
        {primeiro
          ? `${primeiro.bloco.titulo}${primeiro.inicio != null ? ` · ${minutesToLabel(primeiro.inicio)}` : ''}`
          : `${r.total} ${r.total === 1 ? 'item' : 'itens'}`}
      </Text>
      {msg ? <Text variant="caption" muted>{msg}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
        {r.conflitos || occ.some((o) => o.bloco.tipo === 'flexivel') ? (
          <Pressable
            accessibilityRole="button"
            onPress={async () =>
            {
              const n = await ajeitar([amanha])
              setMsg(n
                ? `${n} ${n === 1 ? 'item encaixado' : 'itens encaixados'} nos horários livres.`
                : r.conflitos ? 'Conflito entre horários fixos. Abra o Meu Mundo para ajustar.' : 'Tudo encaixado.')
            }}
            style={{ minHeight: 40, justifyContent: 'center' }}
          >
            <Text variant="label" color={colors.brandInk}>Ajeitar</Text>
          </Pressable>
        ) : null}
        {podeDesfazer ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => { void desfazer(); setMsg('') }}
            style={{ minHeight: 40, justifyContent: 'center' }}
          >
            <Text variant="label" color={colors.inkMuted}>Desfazer</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(mundoDiaRoute(amanha))}
          style={{ minHeight: 40, justifyContent: 'center' }}
        >
          <Text variant="label" color={colors.inkMuted}>Ver no Meu Mundo</Text>
        </Pressable>
      </View>
    </View>
  )
}
