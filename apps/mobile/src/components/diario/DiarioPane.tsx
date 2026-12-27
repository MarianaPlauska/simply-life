import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { addDaysIso, formatDayPt, localTodayIso } from '@simply-life/shared'
import { Icon, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { lerDiario, lerDiarioPronto, salvarDiaNoDiario } from '../../lib/diarioLocal'
import { useWorkspace } from '../../layout/useWorkspace'
import { useNotesStore } from '../../store/notesStore'
import { DuasColunas, LinhaDeLista, useDuasColunas } from './DuasColunas'

const ISO_DIA_RE = /^\d{4}-\d{2}-\d{2}$/

/** Diário: um texto por dia, salvo no aparelho e sincronizado com a conta. */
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

  const hoje = localTodayIso()
  const notes = useNotesStore((s) => s.items)
  const createNote = useNotesStore((s) => s.create)
  const updateNote = useNotesStore((s) => s.update)
  const removeNote = useNotesStore((s) => s.remove)

  const [dia, setDia] = useState(hoje)
  const [locais, setLocais] = useState<Record<string, string>>(() => lerDiario())
  const [pronto, setPronto] = useState(false)
  const [texto, setTexto] = useState('')
  const [salvo, setSalvo] = useState('')
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const salvandoRef = useRef(false)
  const textoRef = useRef(texto)
  const salvoRef = useRef(salvo)
  const diaRef = useRef(dia)
  textoRef.current = texto
  salvoRef.current = salvo
  diaRef.current = dia

  // Espera o armazenamento nativo carregar antes de ler os dias salvos
  useEffect(() =>
  {
    let ativo = true
    void lerDiarioPronto().then((mapa) =>
    {
      if (!ativo) return
      setLocais(mapa)
      setPronto(true)
    })
    return () =>
    {
      ativo = false
    }
  }, [])

  // Mapa das notas de diário sincronizadas na conta (categoria === 'diario' e titulo === 'YYYY-MM-DD')
  const notasPorDia = useMemo(() =>
  {
    const map = new Map<string, (typeof notes)[number]>()
    for (const n of notes)
    {
      if (n.categoria === 'diario' && n.titulo && ISO_DIA_RE.test(n.titulo.trim()))
      {
        const key = n.titulo.trim()
        if (!map.has(key)) map.set(key, n)
      }
    }
    return map
  }, [notes])

  // Junta o que está no aparelho com o que veio da conta
  const todos = useMemo(() =>
  {
    const merged: Record<string, string> = { ...locais }
    for (const [key, n] of notasPorDia.entries())
    {
      const remoto = (n.conteudo ?? '').trim()
      if (remoto && !merged[key]) merged[key] = remoto
    }
    return merged
  }, [locais, notasPorDia])

  const dias = useMemo(
    () => [...new Set([hoje, ...Object.keys(todos).filter((k) => ISO_DIA_RE.test(k) && todos[k]?.trim())])]
      .sort((a, b) => b.localeCompare(a)),
    [todos, hoje],
  )

  // Atualiza o campo ao trocar de dia ou terminar a hidratação
  useEffect(() =>
  {
    if (!pronto) return
    const atual = todos[dia] ?? ''
    setTexto(atual)
    setSalvo(atual)
    setStatus('idle')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dia, pronto])

  const persistirDia = useCallback(async (diaAlvo: string, valor: string) =>
  {
    const limpo = valor.trim()
    salvarDiaNoDiario(diaAlvo, limpo)
    setLocais((prev) =>
    {
      const next = { ...prev }
      if (limpo) next[diaAlvo] = limpo
      else delete next[diaAlvo]
      return next
    })

    if (salvandoRef.current) return
    salvandoRef.current = true
    try
    {
      const existente = useNotesStore.getState().items.find(
        (n) => n.categoria === 'diario' && n.titulo?.trim() === diaAlvo,
      )
      if (limpo)
      {
        if (existente)
        {
          if (existente.conteudo !== limpo)
          {
            await updateNote(existente.id, { titulo: diaAlvo, conteudo: limpo })
          }
        }
        else
        {
          const criada = await createNote('diario')
          if (criada)
          {
            await updateNote(criada.id, { titulo: diaAlvo, conteudo: limpo })
          }
        }
      }
      else if (existente)
      {
        await removeNote(existente.id)
      }
    }
    finally
    {
      salvandoRef.current = false
    }
  }, [createNote, updateNote, removeNote])

  const mudou = texto.trim() !== salvo.trim()

  const salvar = useCallback(async () =>
  {
    const d = diaRef.current
    const v = textoRef.current.trim()
    if (v === salvoRef.current.trim()) return
    setStatus('saving')
    setSalvo(v)
    await persistirDia(d, v)
    setStatus('saved')
  }, [persistirDia])

  // Auto-save silencioso após 900ms parado digitando
  useEffect(() =>
  {
    if (!pronto || !mudou) return
    const timer = setTimeout(() =>
    {
      void salvar()
    }, 900)
    return () => clearTimeout(timer)
  }, [pronto, mudou, texto, salvar])

  // Salva ao sair da aba/tela
  useEffect(() =>
  {
    return () =>
    {
      if (textoRef.current.trim() !== salvoRef.current.trim())
      {
        void persistirDia(diaRef.current, textoRef.current)
      }
    }
  }, [persistirDia])

  const irPara = (d: string) =>
  {
    if (textoRef.current.trim() !== salvoRef.current.trim())
    {
      void persistirDia(diaRef.current, textoRef.current)
    }
    setDia(d)
  }

  const editor = (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dia anterior"
          onPress={() => irPara(addDaysIso(dia, -1))}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
        >
          <Icon name="chevron-back" size={20} color={colors.inkMuted} />
        </Pressable>
        <Text variant="bodyStrong" style={{ flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] }}>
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
          setStatus('idle')
        }}
        onBlur={() =>
        {
          if (mudou) void salvar()
        }}
        placeholder="Como foi o dia, o que ficou na cabeça, o que precisa fazer..."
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
          <PrimaryButton label="Salvar" size="sm" onPress={() => void salvar()} />
        ) : status === 'saving' ? (
          <Text variant="caption" color={colors.inkMuted}>Salvando...</Text>
        ) : status === 'saved' ? (
          <Text variant="caption" color={colors.health}>Salvo</Text>
        ) : null}
      </View>

      {dia !== hoje ? (
        <View style={{ alignSelf: 'flex-start' }}>
          <PrimaryButton label="Voltar para hoje" variant="link" size="sm" onPress={() => irPara(hoje)} />
        </View>
      ) : null}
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
