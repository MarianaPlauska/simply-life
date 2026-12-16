import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { useState } from 'react'
import { todayIso, isoDaysFromNow, type FinanceCategory, type FinanceEscopo } from '@simply-life/shared'
import { Field, Text } from '../ui'
import { Icon } from '../ui/Icon'
import { DateField } from '../ui/DateField'
import { useTheme } from '../theme/ThemeProvider'
import { ExpenseCategoryChips, ExpenseFixasChips } from './finance/ExpenseCategoryChips'
import { ProximoSalario } from './finance/FinanceSalaryPane'
import type { PartnerWorkspaceState } from '../lib/partnerWorkspace'

type Pagamento = 'conta' | 'cartao' | 'boleto'

const PARCELAS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 18, 24] as const
type Recorrencia = 'nenhuma' | 'mensal' | 'semanal'

function ChoiceChip({
  label,
  active,
  onPress,
}: {
  label: string
  active: boolean
  onPress: () => void
})
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={{
        minHeight: 44,
        paddingHorizontal: 4,
        justifyContent: 'center',
        borderBottomWidth: 2,
        borderBottomColor: active ? colors.brandInk : 'transparent',
      }}
    >
      <Text variant="caption" color={active ? colors.ink : colors.inkMuted}>{label}</Text>
    </Pressable>
  )
}

export type CaptureExpenseModel = {
  lancamento: 'despesa' | 'receita'
  categoria: FinanceCategory
  pagamento: Pagamento
  cardId: string | null
  folderId: string | null
  salvarFixa: boolean
  recorrencia: Recorrencia
  expenseDate: string
  parcelas: number
  /** o valor digitado é de cada parcela (não o total) */
  porParcela: boolean
  /** compra em andamento: parcelas que já foram pagas antes de cadastrar */
  parcelasPagas: number
  text: string
  escopo: FinanceEscopo
  pagoContaCasal: boolean
}

type FixaChip = { id: string; nome: string; valor: number; categoria: string }
type CardChip = { id: string; nome: string }
type FolderChip = { id: string; nome: string; color?: string }

type Props = {
  model: CaptureExpenseModel
  patch: (partial: Partial<CaptureExpenseModel>) => void
  fixas: FixaChip[]
  cards: CardChip[]
  folders: FolderChip[]
  onCreateFolder?: (nome: string) => string | null
  partnerWs: PartnerWorkspaceState | null
  onEditCategories: () => void
  onEditFixas: () => void
  /** "cabem até R$ X" ou o resultado da conta com o valor digitado */
  spendHint?: { text: string; tone: 'ok' | 'atencao' | 'apertado' } | null
}

/** Campos de gasto — usados na captura rápida e no studio da Carteira. */
export function CaptureExpenseFields({
  model,
  patch,
  fixas,
  cards,
  folders,
  onCreateFolder,
  partnerWs,
  onEditCategories,
  onEditFixas,
  spendHint,
}: Props)
{
  const { colors, space } = useTheme()
  const [novaPasta, setNovaPasta] = useState('')
  const { lancamento, categoria, pagamento, cardId, folderId, salvarFixa, recorrencia, expenseDate, parcelas, porParcela, parcelasPagas, text, escopo, pagoContaCasal } = model
  const isReceita = lancamento === 'receita'

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: 12 }}>
        <Text variant="caption" muted>
          Tipo
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <ChoiceChip
            label="Gasto"
            active={!isReceita}
            onPress={() => patch({ lancamento: 'despesa' })}
          />
          <ChoiceChip
            label="Receita"
            active={isReceita}
            onPress={() => patch({ lancamento: 'receita', pagamento: 'conta', parcelas: 1, parcelasPagas: 0 })}
          />
        </View>
      </View>

      <View style={{ gap: 12 }}>
        <Text variant="caption" muted>
          Pasta
        </Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <ChoiceChip
              label="Sem pasta"
              active={!folderId}
              onPress={() => patch({ folderId: null })}
            />
            {folders.map((f) => (
              <ChoiceChip
                key={f.id}
                label={f.nome}
                active={folderId === f.id}
                onPress={() => patch({ folderId: f.id })}
              />
            ))}
          </View>
        </ScrollView>
        {onCreateFolder ? (
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
            <TextInput
              value={novaPasta}
              onChangeText={setNovaPasta}
              placeholder="Nome da pasta"
              placeholderTextColor={colors.inkFaint}
              accessibilityLabel="Nome da pasta"
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 44,
                color: colors.ink,
                fontSize: 15,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Criar pasta"
              disabled={!novaPasta.trim()}
              onPress={() =>
              {
                const id = onCreateFolder(novaPasta)
                if (id)
                {
                  patch({ folderId: id })
                  setNovaPasta('')
                }
              }}
              style={{
                minWidth: 44,
                minHeight: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text variant="caption" color={novaPasta.trim() ? colors.brandInk : colors.inkMuted}>Criar</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {!isReceita ? (
      <>
      <ExpenseCategoryChips
        value={categoria}
        onChange={(next) => patch({ categoria: next })}
        onEditCategories={onEditCategories}
      />
      <ExpenseFixasChips
        fixas={fixas}
        onEditFixas={onEditFixas}
        onPick={(fixa) =>
        {
          const valorStr = Number(fixa.valor).toFixed(2).replace('.', ',')
          const cat = String(fixa.categoria || '').toLowerCase()
          patch({
            text: `${fixa.nome} ${valorStr}`,
            salvarFixa: false,
            recorrencia: 'mensal',
            ...(cat ? { categoria: cat as FinanceCategory } : {}),
          })
        }}
      />

      <View style={{ gap: 12 }}>
        <Text variant="caption" muted>
          Forma de pagamento
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <ChoiceChip
            label="Conta"
            active={pagamento === 'conta'}
            onPress={() => patch({ pagamento: 'conta', parcelas: 1, parcelasPagas: 0 })}
          />
          <ChoiceChip
            label="Cartão de crédito"
            active={pagamento === 'cartao'}
            onPress={() => patch({ pagamento: 'cartao' })}
          />
          <ChoiceChip
            label="Boleto ou carnê"
            active={pagamento === 'boleto'}
            onPress={() => patch({ pagamento: 'boleto' })}
          />
        </View>
      </View>

      {pagamento === 'cartao' ? (
        <View style={{ gap: 12 }}>
          <Text variant="caption" muted>
            Cartão
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {cards.length === 0 ? (
                <Text variant="caption" muted>
                  Cadastre um cartão em Contas → Cartões.
                </Text>
              ) : (
                cards.map((c) => (
                  <ChoiceChip
                    key={c.id}
                    label={c.nome}
                    active={cardId === c.id}
                    onPress={() => patch({ cardId: c.id })}
                  />
                ))
              )}
            </View>
          </ScrollView>
        </View>
      ) : null}

      {pagamento === 'cartao' || pagamento === 'boleto' ? (
        <InstallmentFields
          parcelas={parcelas}
          porParcela={porParcela}
          parcelasPagas={parcelasPagas}
          boleto={pagamento === 'boleto'}
          patch={patch}
        />
      ) : null}

      <View style={{ gap: 12 }}>
        <Text variant="caption" muted>
          Recorrência
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <ChoiceChip
            label="Única"
            active={recorrencia === 'nenhuma'}
            onPress={() => patch({ recorrencia: 'nenhuma' })}
          />
          <ChoiceChip
            label="Mensal"
            active={recorrencia === 'mensal'}
            onPress={() => patch({ recorrencia: 'mensal', salvarFixa: true })}
          />
          <ChoiceChip
            label="Semanal"
            active={recorrencia === 'semanal'}
            onPress={() => patch({ recorrencia: 'semanal' })}
          />
        </View>
      </View>
      </>
      ) : null}

      <View style={{ gap: 12 }}>
        <Text variant="caption" muted>
          Quando aconteceu (ou vai acontecer)
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          <ChoiceChip
            label="Hoje"
            active={expenseDate === todayIso()}
            onPress={() => patch({ expenseDate: todayIso() })}
          />
          <ChoiceChip
            label="Ontem"
            active={expenseDate === isoDaysFromNow(-1)}
            onPress={() => patch({ expenseDate: isoDaysFromNow(-1) })}
          />
          <ChoiceChip
            label="Amanhã"
            active={expenseDate === isoDaysFromNow(1)}
            onPress={() => patch({ expenseDate: isoDaysFromNow(1) })}
          />
        </View>
        <DateField
          tone="sand"
          label="Data"
          value={expenseDate}
          onChange={(expenseDate) => patch({ expenseDate })}
        />
      </View>

      {!isReceita ? (
      <Pressable
        onPress={() => patch({ salvarFixa: !salvarFixa })}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: salvarFixa }}
        style={{
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 12,
          minHeight: 48,
          paddingVertical: 8,
          paddingHorizontal: 12,
          borderRadius: 14,
          borderWidth: 1,
          borderColor: colors.hairline,
        }}
      >
        <View
          style={{
            width: 20,
            height: 20,
            marginTop: 2,
            borderRadius: 4,
            borderWidth: salvarFixa ? 0 : 1.5,
            borderColor: colors.ink,
            backgroundColor: salvarFixa ? colors.axelFill : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {salvarFixa ? (
            <Text variant="micro" style={{ color: colors.axelOnFill }}>
              ✓
            </Text>
          ) : null}
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="bodyStrong" style={{ fontSize: 13 }}>
            Adicionar em Contas fixas
          </Text>
          <Text variant="caption" muted>
            Cria ou reforça o item em Contas → Fixas para o próximo mês.
          </Text>
        </View>
      </Pressable>
      ) : null}

      <Field
        tone="sand"
        label={isReceita ? 'O que entrou e o valor' : 'Descrição e valor'}
        placeholder={isReceita ? 'Ex: reembolso 75' : 'Ex: lanche 8,00'}
        multiline
        value={text}
        onChangeText={(next) => patch({ text: next })}
        style={{ minHeight: 88, textAlignVertical: 'top', paddingTop: 14 }}
      />
      {!isReceita && spendHint ? (
        <View
          accessibilityLiveRegion="polite"
          style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: -4 }}
        >
          <Icon
            name="wallet-outline"
            size={16}
            color={spendHint.tone === 'apertado' ? colors.attention : spendHint.tone === 'atencao' ? colors.finance : colors.inkMuted}
          />
          <Text
            variant="caption"
            style={{ flex: 1 }}
            color={spendHint.tone === 'apertado' ? colors.attention : colors.inkMuted}
          >
            {spendHint.text}
          </Text>
        </View>
      ) : null}

      <ProximoSalario />

      {partnerWs?.partnerUserId ? (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" muted>
            Escopo do gasto
          </Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {([
              { id: 'pessoal' as const, label: 'Pessoal', hint: 'Só você.' },
              {
                id: 'casal' as const,
                label: 'Casal',
                hint: partnerWs.partnerDisplayName ?? 'Parceiro',
              },
            ]).map((opt) => (
              <Pressable
                key={opt.id}
                onPress={() =>
                  patch({
                    escopo: opt.id,
                    ...(opt.id === 'casal' ? { pagoContaCasal: false } : {}),
                  })
                }
                style={{
                  flex: 1,
                  minHeight: 48,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: escopo === opt.id ? colors.axel : colors.hairline,
                  backgroundColor: escopo === opt.id ? colors.axelMuted : colors.fill,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  justifyContent: 'center',
                }}
              >
                <Text variant="bodyStrong" style={{ fontSize: 13 }}>
                  {opt.label}
                </Text>
                <Text variant="caption" muted numberOfLines={1}>
                  {opt.hint}
                </Text>
              </Pressable>
            ))}
          </View>
          {escopo === 'pessoal' ? (
            <Pressable
              onPress={() => patch({ pagoContaCasal: !pagoContaCasal })}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: pagoContaCasal }}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: 12,
                minHeight: 48,
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: colors.hairline,
              }}
            >
              <View
                style={{
                  width: 20,
                  height: 20,
                  marginTop: 2,
                  borderRadius: 4,
                  borderWidth: pagoContaCasal ? 0 : 1.5,
                  borderColor: colors.ink,
                  backgroundColor: pagoContaCasal ? colors.axelFill : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {pagoContaCasal ? (
                  <Text variant="micro" style={{ color: colors.axelOnFill }}>
                    ✓
                  </Text>
                ) : null}
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text variant="bodyStrong" style={{ fontSize: 13 }}>
                  Pago na conta do casal
                </Text>
                <Text variant="caption" muted>
                  Continua pessoal, mas marca que o valor saiu da conta compartilhada.
                </Text>
              </View>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  )
}

/** Parcelas: quantas, se o valor é total ou de cada uma, e quantas já foram pagas (compra em andamento). */
function InstallmentFields({
  parcelas,
  porParcela,
  parcelasPagas,
  boleto,
  patch,
}: {
  parcelas: number
  porParcela: boolean
  parcelasPagas: number
  boleto: boolean
  patch: (partial: Partial<CaptureExpenseModel>) => void
})
{
  const [pagasText, setPagasText] = useState(parcelasPagas ? String(parcelasPagas) : '')
  const restantes = Math.max(1, parcelas - parcelasPagas)
  const mensal = boleto ? 'boletos mensais' : 'parcelas mensais'

  return (
    <View style={{ gap: 12 }}>
      <Text variant="caption" muted>
        Parcelar
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          {PARCELAS.map((n) => (
            <ChoiceChip
              key={n}
              label={n === 1 ? (boleto ? 'Um só' : 'À vista') : `${n}x`}
              active={parcelas === n}
              onPress={() =>
              {
                const pagas = Math.min(parcelasPagas, n - 1)
                setPagasText(pagas ? String(pagas) : '')
                patch({ parcelas: n, parcelasPagas: pagas, ...(n === 1 ? { porParcela: false } : {}) })
              }}
            />
          ))}
        </View>
      </ScrollView>
      {parcelas > 1 ? (
        <>
          <Text variant="caption" muted>
            O valor que você digitou é
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <ChoiceChip label="Total da compra" active={!porParcela} onPress={() => patch({ porParcela: false })} />
            <ChoiceChip label="De cada parcela" active={porParcela} onPress={() => patch({ porParcela: true })} />
          </View>
          <Field
            tone="sand"
            label="Parcelas que você já pagou (compra em andamento)"
            keyboardType="number-pad"
            placeholder="0"
            value={pagasText}
            onChangeText={(t) =>
            {
              const digits = t.replace(/\D/g, '').slice(0, 2)
              setPagasText(digits)
              patch({ parcelasPagas: Math.min(parcelas - 1, Number(digits) || 0) })
            }}
          />
          <Text variant="caption" muted>
            {parcelasPagas > 0
              ? `Entram as parcelas ${parcelasPagas + 1} a ${parcelas}: ${restantes} ${mensal}, a primeira na data abaixo.`
              : `${parcelas} ${mensal} a partir da data abaixo.`}
          </Text>
        </>
      ) : null}
    </View>
  )
}
