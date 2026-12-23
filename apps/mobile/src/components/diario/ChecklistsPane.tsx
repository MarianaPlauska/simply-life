import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import {
  adicionarItem,
  alternarItem,
  desmarcarTudo,
  itensDaChecklist,
  progressoDaChecklist,
  removerItem,
} from '@simply-life/shared'
import { EmptyState, Icon, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useNotesStore } from '../../store/notesStore'
import { confirmDestructive } from '../../lib/confirmDestructive'
import type { Anotacao } from '../../lib/sync/notes'
import { DuasColunas, LinhaDeLista, useDuasColunas } from './DuasColunas'

/** Checklists: anotações do tipo lista, marcáveis e reutilizáveis (Desmarcar tudo). */
export function ChecklistsPane({ inicialId }: { inicialId?: number | null })
{
  const { space } = useTheme()
  const duas = useDuasColunas()
  const items = useNotesStore((s) => s.items)
  const create = useNotesStore((s) => s.create)
  const listas = items.filter((n) => n.categoria === 'lista')
  const [selId, setSelId] = useState<number | null>(inicialId ?? null)
  const sel = listas.find((n) => n.id === selId) ?? (duas ? listas[0] ?? null : null)

  useEffect(() =>
  {
    if (inicialId) setSelId(inicialId)
  }, [inicialId])

  const nova = () => void create('lista').then((n) => n && setSelId(n.id))

  const lista = (
    <View style={{ gap: space.sm }}>
      <View style={{ alignSelf: 'flex-start' }}><PrimaryButton label="Nova lista" variant="link" size="sm" icon="add" onPress={nova} /></View>
      {listas.length === 0 ? (
        <EmptyState icon="checkbox-outline" title="Nenhuma lista" body="Mercado, mala de viagem, rotina da casa. Depois é só desmarcar tudo e usar de novo." />
      ) : (
        <View>
          {listas.map((n) =>
          {
            const p = progressoDaChecklist(n.conteudo ?? '')
            return (
              <LinhaDeLista
                key={n.id}
                titulo={n.titulo || 'Lista'}
                ativa={duas && sel?.id === n.id}
                onPress={() => setSelId(n.id)}
                direita={p.total ? <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>{`${p.feitos}/${p.total}`}</Text> : null}
              />
            )
          })}
        </View>
      )}
    </View>
  )

  if (duas) return <DuasColunas lista={lista} detalhe={sel ? <EditorDeLista key={sel.id} nota={sel} onFechar={() => setSelId(null)} /> : null} />
  if (sel) return <EditorDeLista key={sel.id} nota={sel} onFechar={() => setSelId(null)} voltar />
  return lista
}

function EditorDeLista({ nota, onFechar, voltar }: { nota: Anotacao; onFechar: () => void; voltar?: boolean })
{
  const { colors, space } = useTheme()
  const update = useNotesStore((s) => s.update)
  const remove = useNotesStore((s) => s.remove)
  const [titulo, setTitulo] = useState(nota.titulo ?? '')
  const [novo, setNovo] = useState('')
  const conteudo = nota.conteudo ?? ''
  const itens = itensDaChecklist(conteudo)
  const algumFeito = itens.some((i) => i.feito)

  useEffect(() => setTitulo(nota.titulo ?? ''), [nota.titulo])

  const gravar = (next: string) => void update(nota.id, { conteudo: next })
  const acrescentar = () =>
  {
    if (!novo.trim()) return
    gravar(adicionarItem(conteudo, novo))
    setNovo('')
  }
  // marcados descem para o fim, com o texto apagado
  const ordem = [...itens.filter((i) => !i.feito), ...itens.filter((i) => i.feito)]

  return (
    <View style={{ gap: space.sm }}>
      {voltar ? <View style={{ alignSelf: 'flex-start' }}><PrimaryButton label="Todas as listas" variant="link" size="sm" icon="chevron-back" onPress={onFechar} /></View> : null}
      <TextInput
        value={titulo}
        onChangeText={setTitulo}
        onBlur={() => titulo !== nota.titulo && void update(nota.id, { titulo })}
        placeholder="Nome da lista"
        placeholderTextColor={colors.inkFaint}
        accessibilityLabel="Nome da lista"
        style={{ minHeight: 44, color: colors.ink, fontFamily: 'Lexend_600SemiBold', fontSize: 19 }}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          {itens.length ? `${itens.filter((i) => i.feito).length} de ${itens.length} feitos` : 'Sem itens ainda'}
        </Text>
        {algumFeito ? <PrimaryButton label="Desmarcar tudo" variant="link" size="sm" onPress={() => gravar(desmarcarTudo(conteudo))} /> : null}
      </View>
      <View>
        {ordem.map((item) => (
          <View key={item.indice} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: item.feito }}
              accessibilityLabel={item.texto}
              onPress={() => gravar(alternarItem(conteudo, item.indice))}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}
            >
              <Icon name={item.feito ? 'checkbox' : 'square-outline'} size={22} color={item.feito ? colors.inkMuted : colors.ink} />
              <Text variant="body" style={{ flex: 1, color: item.feito ? colors.inkFaint : colors.ink, textDecorationLine: item.feito ? 'line-through' : 'none' }}>
                {item.texto}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Tirar ${item.texto}`}
              onPress={() => gravar(removerItem(conteudo, item.indice))}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="close" size={16} color={colors.inkFaint} />
            </Pressable>
          </View>
        ))}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
          <Icon name="add" size={20} color={colors.inkMuted} />
          <TextInput
            value={novo}
            onChangeText={setNovo}
            onSubmitEditing={acrescentar}
            blurOnSubmit={false}
            returnKeyType="done"
            placeholder="Novo item"
            placeholderTextColor={colors.inkFaint}
            accessibilityLabel="Novo item"
            style={{ flex: 1, minHeight: 44, color: colors.ink, fontFamily: 'Lexend_400Regular', fontSize: 16 }}
          />
          {novo.trim() ? <PrimaryButton label="Pôr" size="sm" variant="link" onPress={acrescentar} /> : null}
        </View>
      </View>
      <View style={{ alignSelf: 'flex-start', marginTop: space.md }}>
        <PrimaryButton
          label="Excluir lista"
          variant="link"
          size="sm"
          onPress={() => confirmDestructive('Excluir lista', `"${nota.titulo || 'Lista'}" sai da sua conta.`, () =>
          {
            void remove(nota.id)
            onFechar()
          }, 'Excluir')}
        />
      </View>
    </View>
  )
}
