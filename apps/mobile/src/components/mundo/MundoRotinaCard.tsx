import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { rotinaSugestaoTexto, sugerirRotinas, todayIso } from '@simply-life/shared'
import { Icon, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useMeuMundoStore } from '../../store/meuMundoStore'
import { usePrefsStore } from '../../store/prefsStore'
import { useDataStore } from '../../store/dataStore'
import { useRoutineStore } from '../../store/routineStore'

/** "Você colocou Academia às 7h nas últimas 3 segundas. Quer que isso se repita?" */
export function MundoRotinaCard()
{
  const { colors, space } = useTheme()
  const blocos = useMeuMundoStore((s) => s.blocos)
  const rotinasOff = usePrefsStore((s) => s.prefs.mundo_rotinas_off)
  const tarefas = useDataStore((s) => s.tasks)
  const adoptRotina = useMeuMundoStore((s) => s.adoptRotina)
  const dismissRotina = useMeuMundoStore((s) => s.dismissRotina)
  const [busy, setBusy] = useState(false)
  const sug = useMemo(() => sugerirRotinas(blocos, todayIso(), rotinasOff ?? [], tarefas ?? [])[0], [blocos, rotinasOff, tarefas])
  if (!sug) return null

  const { frase, botao } = rotinaSugestaoTexto(sug)
  return (
    <View
      style={{
        gap: space.sm,
        paddingVertical: space.md,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: colors.hairline,
      }}
    >
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Icon name="repeat-outline" size={20} color={colors.axel} />
        <Text variant="body" style={{ flex: 1 }}>{frase}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 28 }}>
        <PrimaryButton
          size="sm"
          label={botao}
          disabled={busy}
          onPress={async () =>
          {
            setBusy(true)
            await adoptRotina(sug)
            setBusy(false)
          }}
        />
        <PrimaryButton size="sm" variant="secondary" label="Agora não" onPress={() => void dismissRotina(sug.chave)} />
      </View>
    </View>
  )
}

/** A aba Rotina saiu: os hábitos de lá viram blocos que repetem, com um toque. */
export function MundoRotinaImportCard()
{
  const { colors, space } = useTheme()
  const habitos = useRoutineStore((s) => s.items)
  const loaded = useRoutineStore((s) => s.loaded)
  const hydrate = useRoutineStore((s) => s.hydrate)
  const importada = usePrefsStore((s) => s.prefs.mundo_rotina_importada)
  const importarRotina = useMeuMundoStore((s) => s.importarRotina)
  const patch = usePrefsStore((s) => s.patch)
  const [busy, setBusy] = useState(false)

  useEffect(() =>
  {
    if (!loaded) void hydrate()
  }, [loaded, hydrate])

  const lista = habitos.filter((h) => !h.isGroup)
  if (importada || !lista.length) return null
  const n = lista.length
  return (
    <View
      style={{
        gap: space.sm,
        paddingVertical: space.md,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: colors.hairline,
      }}
    >
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Icon name="repeat-outline" size={20} color={colors.axel} />
        <Text variant="body" style={{ flex: 1 }}>
          {n === 1
            ? 'A Rotina agora mora aqui. Quer trazer seu hábito como um bloco que se repete? Dá para pôr hora depois.'
            : `A Rotina agora mora aqui. Quer trazer seus ${n} hábitos como blocos que se repetem? Dá para pôr hora depois.`}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingLeft: 28 }}>
        <PrimaryButton
          size="sm"
          label="Trazer para o Meu Mundo"
          disabled={busy}
          onPress={async () =>
          {
            setBusy(true)
            await importarRotina(lista)
            setBusy(false)
          }}
        />
        <PrimaryButton size="sm" variant="secondary" label="Não precisa" onPress={() => void patch({ mundo_rotina_importada: true })} />
      </View>
    </View>
  )
}
