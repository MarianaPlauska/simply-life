import { useEffect, useMemo, useState } from 'react'
import { Pressable, TextInput, View, useWindowDimensions } from 'react-native'
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass'
import { PushPinIcon } from 'phosphor-react-native/src/icons/PushPin'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { filtrarNotas, notaFixada } from '@simply-life/shared'
import { EmptyState, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useWorkspace } from '../../layout/useWorkspace'
import { useNotesStore } from '../../store/notesStore'
import { confirmDestructive } from '../../lib/confirmDestructive'
import type { Anotacao } from '../../lib/sync/notes'
import { DuasColunas, LinhaDeLista, useDuasColunas } from './DuasColunas'

/** Anotações de referência: fixadas no topo e busca local, sem servidor. */
export function AnotacoesPane({ inicialId }: { inicialId?: number | null })
{
  const { colors, space } = useTheme()
  const duas = useDuasColunas()
  const items = useNotesStore((s) => s.items)
  const create = useNotesStore((s) => s.create)
  const [busca, setBusca] = useState('')
  const [selId, setSelId] = useState<number | null>(inicialId ?? null)
  const notas = useMemo(
    () => items.filter((n) => n.categoria !== 'lista' && !(n.categoria === 'diario' && /^\d{4}-\d{2}-\d{2}$/.test((n.titulo ?? '').trim()))),
    [items],
  )
  const visiveis = useMemo(() => filtrarNotas(notas, busca), [notas, busca])
  const fixadas = visiveis.filter(notaFixada)
  const outras = visiveis.filter((n) => !notaFixada(n))
  const sel = notas.find((n) => n.id === selId) ?? (duas ? visiveis[0] ?? null : null)

  useEffect(() =>
  {
    if (inicialId) setSelId(inicialId)
  }, [inicialId])

  const secao = (titulo: string | null, lista: Anotacao[]) => lista.length ? (
    <View>
      {titulo ? <Text variant="section" style={{ paddingBottom: space.xs, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>{titulo}</Text> : null}
      {lista.map((n) => (
        <LinhaDeLista
          key={n.id}
          titulo={n.titulo || 'Sem título'}
          apoio={(n.conteudo || '').split('\n')[0]?.slice(0, 80) || undefined}
          ativa={duas && sel?.id === n.id}
          onPress={() => setSelId(n.id)}
          direita={notaFixada(n) ? <PushPinIcon size={16} weight="fill" color={colors.inkMuted} /> : null}
        />
      ))}
    </View>
  ) : null

  const lista = (
    <View style={{ gap: space.md }}>
      <View style={{ alignSelf: 'flex-start' }}><PrimaryButton label="Nova anotação" variant="link" size="sm" icon="add" onPress={() => void create('nota').then((n) => n && setSelId(n.id))} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <MagnifyingGlassIcon size={18} color={colors.inkMuted} />
        <TextInput
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar nas anotações"
          placeholderTextColor={colors.inkFaint}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar nas anotações"
          style={{ flex: 1, minHeight: 44, color: colors.ink, fontFamily: 'Roboto_400Regular', fontSize: 16 }}
        />
        {busca ? (
          <Pressable onPress={() => setBusca('')} accessibilityRole="button" accessibilityLabel="Limpar busca" style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <XIcon size={18} color={colors.inkMuted} />
          </Pressable>
        ) : null}
      </View>
      {notas.length === 0 ? (
        <EmptyState icon="document-text-outline" title="Nenhuma anotação" body="Senha do Wi-Fi, endereço, números que você sempre procura." />
      ) : visiveis.length === 0 ? (
        <Text variant="caption" muted>{`Nada encontrado para "${busca.trim()}".`}</Text>
      ) : null}
      {secao(fixadas.length ? 'Fixadas' : null, fixadas)}
      {secao(fixadas.length && outras.length ? 'Outras' : null, outras)}
    </View>
  )

  if (duas) return <DuasColunas lista={lista} detalhe={sel ? <EditorDeNota key={sel.id} nota={sel} onFechar={() => setSelId(null)} /> : null} />
  if (sel) return <EditorDeNota key={sel.id} nota={sel} onFechar={() => setSelId(null)} voltar />
  return lista
}

function EditorDeNota({ nota, onFechar, voltar }: { nota: Anotacao; onFechar: () => void; voltar?: boolean })
{
  const { colors, space } = useTheme()
  const { isTabletPortrait, layout } = useWorkspace()
  const { height } = useWindowDimensions()
  const minH = isTabletPortrait
    ? Math.max(320, Math.round(height * 0.36))
    : layout.classe !== 'compact'
      ? 260
      : 200
  const update = useNotesStore((s) => s.update)
  const remove = useNotesStore((s) => s.remove)
  const [titulo, setTitulo] = useState(nota.titulo ?? '')
  const [conteudo, setConteudo] = useState(nota.conteudo ?? '')
  const mudou = titulo !== (nota.titulo ?? '') || conteudo !== (nota.conteudo ?? '')
  const salvar = () => void update(nota.id, { titulo, conteudo })
  const fixada = notaFixada(nota)

  return (
    <View style={{ gap: space.sm }}>
      {voltar ? <View style={{ alignSelf: 'flex-start' }}><PrimaryButton label="Todas as anotações" variant="link" size="sm" icon="chevron-back" onPress={() => { if (mudou) salvar(); onFechar() }} /></View> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
        <TextInput
          value={titulo}
          onChangeText={setTitulo}
          placeholder="Título"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel="Título"
          style={{ flex: 1, minHeight: 44, color: colors.ink, fontFamily: 'Roboto_700Bold', fontSize: 19 }}
        />
        <Pressable
          onPress={() => void update(nota.id, { fixado: fixada ? 0 : 1 })}
          accessibilityRole="button"
          accessibilityLabel={fixada ? 'Desafixar' : 'Fixar'}
          accessibilityState={{ selected: fixada }}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
        >
          <PushPinIcon size={22} weight={fixada ? 'fill' : 'regular'} color={fixada ? colors.ink : colors.inkMuted} />
        </Pressable>
      </View>
      <TextInput
        value={conteudo}
        onChangeText={setConteudo}
        placeholder="Escreva"
        placeholderTextColor={colors.inkFaint}
        multiline
        accessibilityLabel="Texto da anotação"
        style={{
          minHeight: minH,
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
      <Text variant="micro" muted>Fica em texto comum, sem criptografia.</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <PrimaryButton
          label="Excluir"
          variant="link"
          size="sm"
          onPress={() => confirmDestructive('Excluir anotação', `"${nota.titulo || 'Sem título'}" sai da sua conta.`, () =>
          {
            void remove(nota.id)
            onFechar()
          }, 'Excluir')}
        />
        {mudou ? <PrimaryButton label="Salvar" size="sm" onPress={salvar} /> : null}
      </View>
    </View>
  )
}
