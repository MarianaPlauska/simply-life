import { useEffect, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import
{
  isoDaysFromNow,
  parseEntrada,
  todayIso,
  type FinanceCategory,
  type TomLimite,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useCategoryMetaStore } from '../../store/categoryMetaStore'
import { useKanbanListsStore } from '../../store/kanbanListsStore'
import { useDataStore } from '../../store/dataStore'
import { LinhaHorasExtras } from '../finance/FinanceSalaryPane'
import { FinanceIcon, FINANCE_ICON_NAMES } from '../../lib/financeIcons'

export type GastoRascunho = {
  receita: boolean
  cents: number | null
  titulo: string
  categoria: FinanceCategory
  folderId: string | null
  data: string
  cartao: boolean
  cardId: string | null
  parcelas: number
  fixa: boolean
  nota: string
}

export function gastoVazio(hoje: string): GastoRascunho
{
  return {
    receita: false,
    cents: null,
    titulo: '',
    categoria: 'outros',
    folderId: null,
    data: hoje,
    cartao: false,
    cardId: null,
    parcelas: 1,
    fixa: false,
    nota: '',
  }
}

function reais(cents: number | null): string
{
  if (cents == null) return ''
  const reaisInt = Math.floor(cents / 100)
  const cent = String(cents % 100).padStart(2, '0')
  return `${reaisInt},${cent}`
}

function centavosDe(texto: string): number | null
{
  const limpo = texto.replace(/[^\d,]/g, '').replace(',', '.')
  if (!limpo) return null
  const n = Number(limpo)
  if (!Number.isFinite(n) || n <= 0) return null
  return Math.round(n * 100)
}

type Props = {
  value: GastoRascunho
  onChange: (next: GastoRascunho) => void
  mostrarSalario: boolean
  limite: TomLimite
}

/** Gasto sem campos de tarefa: valor, categoria, pasta e o aviso do limite. */
export function GastoForm({ value, onChange, mostrarSalario, limite }: Props)
{
  const { colors } = useTheme()
  const hydrateCat = useCategoryMetaStore((s) => s.hydrate)
  const resolve = useCategoryMetaStore((s) => s.resolve)
  const ids = useCategoryMetaStore((s) => s.ids)
  const criarCat = useCategoryMetaStore((s) => s.create)
  const lists = useKanbanListsStore((s) => s.lists)
  const hydratePastas = useKanbanListsStore((s) => s.hydrate)
  const addList = useKanbanListsStore((s) => s.addList)
  const cards = useDataStore((s) => s.financeCards)
  const finance = useDataStore((s) => s.finance)
  const [mais, setMais] = useState(false)
  const [escolhaConta, setEscolhaConta] = useState(false)
  const [novo, setNovo] = useState(false)
  const [nomeNovo, setNomeNovo] = useState('')
  const [iconeNovo, setIconeNovo] = useState('circle')
  const [valorTexto, setValorTexto] = useState(reais(value.cents))
  const removerCat = useCategoryMetaStore((s) => s.remove)
  const grade = ['home', 'wifi', 'shopping-cart', 'shopping-bag', 'utensils', 'car', 'heart', 'book-open', 'gift', 'zap', 'star', 'briefcase']
    .filter((nome) => (FINANCE_ICON_NAMES as string[]).includes(nome))

  useEffect(() =>
  {
    void hydrateCat()
    hydratePastas()
  }, [hydrateCat, hydratePastas])

  const patch = (parcial: Partial<GastoRascunho>) => onChange({ ...value, ...parcial })

  const estimativa = (() =>
  {
    if (value.cents != null && value.cents > 0) return null
    const q = value.titulo.trim().toLowerCase()
    if (q.length < 3) return null
    const tipoAlvo = value.receita ? 'receita' : 'despesa'
    const match = finance.find((tx) =>
    {
      if (tx.tipo !== tipoAlvo || !(tx.valor > 0)) return false
      const t = tx.titulo.trim().toLowerCase()
      return t.includes(q) || q.includes(t)
    })
    return match ? Math.round(match.valor * 100) : null
  })()

  const rotuloData = value.data === todayIso()
    ? 'Hoje'
    : value.data === isoDaysFromNow(-1)
      ? 'Ontem'
      : value.data === isoDaysFromNow(1)
        ? 'Amanhã'
        : value.data.slice(8, 10) + '/' + value.data.slice(5, 7)

  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', backgroundColor: colors.fill, borderRadius: 10, padding: 4, gap: 4 }}>
        {(['despesa', 'receita'] as const).map((id) =>
        {
          const ativo = (id === 'receita') === value.receita
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
              onPress={() => patch({ receita: id === 'receita', fixa: id === 'receita' ? false : value.fixa })}
              style={{ flex: 1, minHeight: 40, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: ativo ? colors.brand : 'transparent' }}
            >
              <Text variant="caption" color={ativo ? colors.onBrand : colors.inkMuted}>
                {id === 'receita' ? 'Receita' : 'Despesa'}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <TextInput
        value={valorTexto}
        onChangeText={(next) =>
        {
          setValorTexto(next)
          patch({ cents: centavosDe(next) })
        }}
        placeholder="R$ 0,00 (opcional)"
        placeholderTextColor={colors.inkFaint}
        keyboardType="decimal-pad"
        inputMode="decimal"
        style={{
          minHeight: 52,
          color: colors.ink,
          fontSize: 22,
          fontVariant: ['tabular-nums'],
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      />

      <TextInput
        value={value.titulo}
        onChangeText={(next) =>
        {
          const lido = parseEntrada(next)
          patch({
            titulo: lido.amountCents != null ? lido.titulo : next,
            ...(lido.amountCents != null ? { cents: lido.amountCents } : {}),
          })
          if (lido.amountCents != null) setValorTexto(reais(lido.amountCents))
        }}
        placeholder="Ex.: Mercado, Internet"
        placeholderTextColor={colors.inkFaint}
        style={{
          minHeight: 48,
          color: colors.ink,
          fontSize: 16,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      />

      {estimativa != null ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text variant="micro" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
            Último semelhante: R$ {reais(estimativa)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Usar estimativa R$ ${reais(estimativa)}`}
            onPress={() =>
            {
              setValorTexto(reais(estimativa))
              patch({ cents: estimativa })
            }}
            hitSlop={8}
            style={{ minHeight: 32, justifyContent: 'center' }}
          >
            <Text variant="micro" color={colors.brandInk}>
              Usar valor
            </Text>
          </Pressable>
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 4, alignItems: 'center' }}>
        {ids().map((id) =>
        {
          const meta = resolve(id)
          const ativo = value.categoria === id
          return (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityState={{ selected: ativo }}
              onPress={() => patch({ categoria: id as FinanceCategory })}
              style={{
                minHeight: 44,
                paddingHorizontal: 8,
                alignItems: 'center',
                justifyContent: 'center',
                gap: 2,
                borderBottomWidth: ativo ? 2 : 0,
                borderBottomColor: colors.brandInk,
              }}
            >
              <FinanceIcon name={String(meta.icon)} size={18} color={ativo ? colors.brandInk : colors.inkMuted} />
              <Text variant="caption" color={ativo ? colors.ink : colors.inkMuted}>{meta.label}</Text>
            </Pressable>
          )
        })}
        <Pressable accessibilityRole="button" accessibilityLabel="Nova pasta ou marcador" onPress={() => setNovo((v) => !v)} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
          <Text variant="caption" color={colors.inkMuted}>+ Novo</Text>
        </Pressable>
      </ScrollView>

      {value.categoria && resolve(value.categoria).custom ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Apagar marcador" onPress={() => void removerCat(value.categoria)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text variant="caption" color={colors.danger}>Apagar {resolve(value.categoria).label}</Text>
        </Pressable>
      ) : null}

      {lists.length > 0 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
          <Icon name="folder" size={16} color={colors.inkMuted} />
          {lists.map((pasta) =>
          {
            const ativo = value.folderId === pasta.id
            return (
              <Pressable
                key={pasta.id}
                accessibilityRole="button"
                onPress={() => patch({ folderId: ativo ? null : pasta.id })}
                style={{ minHeight: 40, justifyContent: 'center', paddingHorizontal: 4, borderBottomWidth: ativo ? 2 : 0, borderBottomColor: colors.brandInk }}
              >
                <Text variant="caption" color={ativo ? colors.ink : colors.inkMuted}>{pasta.name}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
      ) : null}

      {novo ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
            {grade.map((nome) => (
              <Pressable
                key={nome}
                accessibilityRole="button"
                accessibilityLabel={nome}
                onPress={() => setIconeNovo(nome)}
                style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: iconeNovo === nome ? 2 : 0, borderBottomColor: colors.brandInk }}
              >
                <FinanceIcon name={nome} size={20} color={iconeNovo === nome ? colors.brandInk : colors.inkMuted} />
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              value={nomeNovo}
              onChangeText={setNomeNovo}
              placeholder="Nome"
              placeholderTextColor={colors.inkFaint}
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 44,
                color: colors.ink,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              }}
            />
            <Pressable
              accessibilityRole="button"
              onPress={() =>
              {
                const id = addList(nomeNovo)?.id
                if (!id) return
                patch({ folderId: id })
                setNomeNovo('')
                setNovo(false)
              }}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
            >
              <Text variant="caption">Pasta</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() =>
              {
                void criarCat(nomeNovo, iconeNovo, 'slate').then((id) =>
                {
                  if (!id) return
                  patch({ categoria: id as FinanceCategory })
                  setNomeNovo('')
                  setIconeNovo('circle')
                  setNovo(false)
                })
              }}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
            >
              <Text variant="caption">Marcador</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Data ${rotuloData}`}
          onPress={() =>
          {
            const ordem = [todayIso(), isoDaysFromNow(1), isoDaysFromNow(-1)]
            const i = ordem.indexOf(value.data)
            patch({ data: ordem[(i + 1) % ordem.length] ?? todayIso() })
          }}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 8 }}
        >
          <Icon name="calendar" size={18} color={colors.inkMuted} />
          <Text variant="caption">{rotuloData}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={value.cardId ? `Cartão ${cards.find((c) => c.id === value.cardId)?.nome ?? ''}` : 'Conta'}
          onPress={() => setEscolhaConta((v) => !v)}
          style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 8 }}
        >
          <Icon name="card" size={18} color={colors.inkMuted} />
          <Text variant="caption">
            {value.cardId ? (cards.find((c) => c.id === value.cardId)?.nome ?? 'Cartão') : 'Conta'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mais ? 'Menos opções' : 'Mais opções'}
          accessibilityState={{ expanded: mais }}
          onPress={() => setMais((v) => !v)}
          style={({ pressed }) => ({ width: 44, height: 44, marginLeft: 'auto', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
        >
          <Icon name="options-outline" size={20} color={mais ? colors.ink : colors.inkMuted} />
        </Pressable>
      </View>

      {escolhaConta ? (
        <View style={{ gap: 4 }}>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
            {
              patch({ cartao: false, cardId: null, parcelas: 1 })
              setEscolhaConta(false)
            }}
            style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: value.cardId ? 0 : 2, borderBottomColor: colors.brandInk }}
          >
            <Text variant="body">Conta</Text>
          </Pressable>
          {cards.length === 0 ? (
            <Text variant="caption" color={colors.inkMuted}>Nenhum cartão na Carteira.</Text>
          ) : cards.map((c) => (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              onPress={() =>
              {
                patch({ cartao: true, cardId: c.id })
                setEscolhaConta(false)
              }}
              style={{ minHeight: 44, justifyContent: 'center', borderBottomWidth: value.cardId === c.id ? 2 : 0, borderBottomColor: colors.brandInk }}
            >
              <Text variant="body">{c.nome}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {value.cardId ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="caption" color={colors.inkMuted}>Parcelas</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Menos uma parcela" onPress={() => patch({ parcelas: Math.max(1, (value.parcelas || 1) - 1) })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="body">−</Text>
          </Pressable>
          <Text variant="body" style={{ fontVariant: ['tabular-nums'], minWidth: 36, textAlign: 'center' }}>{value.parcelas || 1}x</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Mais uma parcela" onPress={() => patch({ parcelas: Math.min(24, (value.parcelas || 1) + 1) })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="body">+</Text>
          </Pressable>
        </View>
      ) : null}

      {mais ? (
        <View style={{ gap: 8 }}>
          {value.receita ? null : (
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value.fixa }} onPress={() => patch({ fixa: !value.fixa })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <Text variant="body">{value.fixa ? 'Entra nas contas fixas' : 'Conta fixa mensal'}</Text>
            </Pressable>
          )}
          <TextInput
            value={value.nota}
            onChangeText={(nota) => patch({ nota })}
            placeholder="Observação"
            placeholderTextColor={colors.inkFaint}
            style={{
              minHeight: 44,
              color: colors.ink,
              borderBottomWidth: 1,
              borderBottomColor: colors.hairline,
            }}
          />
          {mostrarSalario ? <LinhaHorasExtras /> : null}
        </View>
      ) : null}

      {!value.receita && limite !== 'ok' ? (
        <Text variant="caption" color={limite === 'estouro' ? colors.danger : colors.attention}>
          {limite === 'estouro' ? 'Passa do que cabe neste mês.' : 'Esse valor chega a 80% do que ainda cabe.'}
        </Text>
      ) : null}
    </View>
  )
}
