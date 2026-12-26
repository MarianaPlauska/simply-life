import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { addDaysIso, formatDayPt, todayIso } from '@simply-life/shared'
import { Icon, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { lerDiario, salvarDiaNoDiario } from '../../lib/diarioLocal'
import { useWorkspace } from '../../layout/useWorkspace'
import { DuasColunas, LinhaDeLista, useDuasColunas } from './DuasColunas'

/** Diário: um texto por dia, gravado no aparelho. Funciona sem internet. */
export function DiarioPane({ acoesDoEditor }: { acoesDoEditor?: (dia: string, texto: string) => ReactNode })
{
  const { colors, space } = useTheme()
  const { layout, isTabletPortrait, height } = useWorkspace()
  const duas = useDuasColunas()
  const editorMinH = isTabletPortrait
    ? Math.max(360, Math.round(height * 0.42))
    : layout.classe !== 'compact'
      ? 300
      : 240
  const hoje = todayIso()
  const [dia, setDia] = useState(hoje)
  const [versao, setVersao] = useState(0)
  const [texto, setTexto] = useState('')
  const [salvo, setSalvo] = useState('')
  const [acabou, setAcabou] = useState(false)

  const todos = useMemo(() => lerDiario(), [versao])
  const dias = useMemo(
    () => [...new Set([hoje, ...Object.keys(todos)])].sort((a, b) => b.localeCompare(a)),
    [todos, hoje],
  )

  useEffect(() =>
  {
    const atual = lerDiario()[dia] ?? ''
    setTexto(atual)
    setSalvo(atual)
    setAcabou(false)
  }, [dia])

  const mudou = texto.trim() !== salvo.trim()
  const salvar = () =>
  {
    salvarDiaNoDiario(dia, texto)
    setSalvo(texto.trim())
    setTexto(texto.trim())
    setAcabou(true)
    setVersao((v) => v + 1)
  }
  const irPara = (d: string) =>
  {
    if (mudou) salvarDiaNoDiario(dia, texto)
    setVersao((v) => v + 1)
    setDia(d)
  }

  const editor = (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dia anterior" onPress={() => irPara(addDaysIso(dia, -1))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="chevron-back" size={20} color={colors.inkMuted} />
        </Pressable>
        <Text variant="bodyStrong" style={{ flex: 1, textAlign: 'center' }}>
          {dia === hoje ? `Hoje, ${formatDayPt(dia)}` : formatDayPt(dia)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Próximo dia"
          disabled={dia >= hoje}
          onPress={() => irPara(addDaysIso(dia, 1))}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: dia >= hoje ? 0.3 : 1 }}
        >
          <Icon name="chevron-forward" size={20} color={colors.inkMuted} />
        </Pressable>
      </View>
      <TextInput
        value={texto}
        onChangeText={(t) =>
        {
          setTexto(t)
          setAcabou(false)
        }}
        placeholder="Como foi o dia, o que ficou na cabeça, o que precisa fazer."
        placeholderTextColor={colors.inkFaint}
        multiline
        accessibilityLabel="Texto do diário"
        style={{
          minHeight: editorMinH,
          textAlignVertical: 'top',
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairlineStrong,
          color: colors.ink,
          fontFamily: 'Roboto_400Regular',
          fontSize: 16,
          lineHeight: 24,
        }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 44 }}>
        <View style={{ flex: 1 }}>{acoesDoEditor ? acoesDoEditor(dia, texto) : null}</View>
        {mudou ? (
          <PrimaryButton label="Salvar" size="sm" onPress={salvar} />
        ) : acabou ? (
          <Text variant="caption" color={colors.inkMuted}>Salvo</Text>
        ) : null}
      </View>
      {dia !== hoje ? <View style={{ alignSelf: 'flex-start' }}><PrimaryButton label="Voltar para hoje" variant="link" size="sm" onPress={() => irPara(hoje)} /></View> : null}
    </View>
  )

  const lista = (
    <View>
      {dias.map((d) => (
        <LinhaDeLista
          key={d}
          titulo={d === hoje ? 'Hoje' : formatDayPt(d)}
          apoio={(todos[d] ?? '').split('\n')[0] || 'Em branco'}
          ativa={duas && d === dia}
          onPress={() => irPara(d)}
        />
      ))}
    </View>
  )

  if (duas) return <DuasColunas lista={lista} detalhe={editor} />

  return (
    <View style={{ gap: space.lg }}>
      {editor}
      {dias.length > 1 ? (
        <View style={{ gap: space.xs }}>
          <Text variant="section">Dias anteriores</Text>
          {lista}
        </View>
      ) : null}
    </View>
  )
}
