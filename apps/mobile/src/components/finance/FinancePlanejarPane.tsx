import { useEffect, useMemo, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import {
  PLANO_VAZIO,
  aplicarMensagem,
  calcularConselho,
  formatBRL,
  lerMensagem,
  planoDosLancamentos,
  responderCompra,
  textoDoConselho,
  type CategoriaPlano,
  type PlanoMes,
} from '@simply-life/shared'
import { Icon, PrimaryButton, SectionHeader, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { useSalaryStore } from '../../store/salaryStore'
import { persistStorage, whenPersistReady } from '../../lib/persistStorage'
import { consultarPlanoRemoto, type FinancePlanPatch } from '../../lib/financePlanApi'
import { useMonthProjection } from './FinanceForecastCards'

const STORAGE_KEY = 'simply-life-finance-plan-v1'

type MensagemConversa = {
  id: string
  autor: 'voce' | 'sunfy'
  hora: string
  linhas: string[]
}

type EstadoSalvo = {
  plano: PlanoMes
  mensagens: MensagemConversa[]
}

function horaAgora(): string
{
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

function mesclarPatch(plano: PlanoMes, patch: FinancePlanPatch | null): PlanoMes
{
  if (!patch) return plano
  const gastos = { ...plano.gastos }
  if (patch.gastos)
  {
    for (const [k, v] of Object.entries(patch.gastos))
    {
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0)
      {
        gastos[k as CategoriaPlano] = v
      }
    }
  }
  return {
    renda: typeof patch.renda === 'number' && patch.renda > 0 ? patch.renda : plano.renda,
    reserva: typeof patch.reserva === 'number' && patch.reserva >= 0 ? patch.reserva : plano.reserva,
    metaGuardar: typeof patch.metaGuardar === 'number' && patch.metaGuardar >= 0 ? patch.metaGuardar : plano.metaGuardar,
    gastos,
  }
}

const ATALHOS: { rotulo: string; texto: string }[] = [
  { rotulo: 'Onde está o perigo', texto: 'Onde está o perigo no meu mês?' },
  { rotulo: 'Onde parar', texto: 'Onde eu devo parar de gastar?' },
  { rotulo: 'Quanto guardar', texto: 'Quanto consigo guardar neste mês?' },
  { rotulo: 'Onde investir', texto: 'Onde posso investir o que sobrar?' },
]

/**
 * Planejamento financeiro conversacional da Carteira.
 * Visual plano de app Android bancário: linhas separadas por 1px, Roboto, tabular-nums,
 * sem balões arredondados, sem avatares e sem efeitos visuais de IA.
 */
export function FinancePlanejarPane()
{
  const { colors, space } = useTheme()
  const txs = useDataStore((s) => s.finance)
  const fixas = useDataStore((s) => s.contasFixas)
  const contasAPagar = useDataStore((s) => s.contasAPagar)
  const tasks = useDataStore((s) => s.tasks)
  const isGuest = useAuthStore((s) => s.isGuest)
  const salaryForecast = useSalaryStore((s) => s.forecast)
  const projection = useMonthProjection()

  const [plano, setPlano] = useState<PlanoMes>(PLANO_VAZIO)
  const [mensagens, setMensagens] = useState<MensagemConversa[]>([])
  const [entrada, setEntrada] = useState('')
  const [carregando, setCarregando] = useState(false)
  const [hidratado, setHidratado] = useState(false)
  const [mostrarTabela, setMostrarTabela] = useState(true)

  const planoDoExtrato = (): PlanoMes =>
  {
    const base = planoDosLancamentos(txs, fixas)
    if (!base.renda)
    {
      const prev = salaryForecast()?.liquido
      if (prev && prev > 0) base.renda = Math.round(prev * 100) / 100
    }
    return base
  }

  useEffect(() =>
  {
    let cancelado = false
    void whenPersistReady().then(() =>
    {
      if (cancelado) return
      try
      {
        const raw = persistStorage.getItem(STORAGE_KEY)
        if (raw)
        {
          const parsed = JSON.parse(raw) as Partial<EstadoSalvo>
          if (parsed?.plano && typeof parsed.plano === 'object')
          {
            setPlano({
              renda: typeof parsed.plano.renda === 'number' ? parsed.plano.renda : null,
              reserva: typeof parsed.plano.reserva === 'number' ? parsed.plano.reserva : null,
              metaGuardar: typeof parsed.plano.metaGuardar === 'number' ? parsed.plano.metaGuardar : null,
              gastos: parsed.plano.gastos ?? {},
            })
            if (Array.isArray(parsed.mensagens)) setMensagens(parsed.mensagens.slice(-20))
            setHidratado(true)
            return
          }
        }
      }
      catch
      {
        // segue com extrato atual
      }
      const inicial = planoDoExtrato()
      setPlano(inicial)
      const c = calcularConselho(inicial, { diasRestantes: projection.diasRestantes })
      setMensagens([
        {
          id: 'boas-vindas',
          autor: 'sunfy',
          hora: horaAgora(),
          linhas:
            c.categorias.length > 0 || c.renda != null
              ? [
                  'Puxei seus números atuais do mês. Você pode completar ou corrigir escrevendo abaixo (ex.: "ganho 4000, aluguel 1300, ifood 350") e dizer o que precisa comprar ou resolver.',
                  ...textoDoConselho(c, 'resumo'),
                ]
              : [
                  'Escreva quanto entra no mês, seus gastos por categoria e o que você precisa gastar ou resolver.',
                  'Exemplo: ganho 3500, aluguel 1200, mercado 800, ifood 300, preciso comprar óculos 450',
                ],
        },
      ])
      setHidratado(true)
    })
    return () =>
    {
      cancelado = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() =>
  {
    if (!hidratado) return
    try
    {
      const payload: EstadoSalvo = { plano, mensagens: mensagens.slice(-20) }
      persistStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    }
    catch
    {
      // ignora erro de disco
    }
  }, [hidratado, plano, mensagens])

  const conselho = useMemo(
    () => calcularConselho(plano, { diasRestantes: projection.diasRestantes }),
    [plano, projection.diasRestantes],
  )

  const puxarDoExtrato = () =>
  {
    const novo = {
      ...planoDoExtrato(),
      reserva: plano.reserva,
      metaGuardar: plano.metaGuardar,
    }
    setPlano(novo)
    const c = calcularConselho(novo, { diasRestantes: projection.diasRestantes })
    setMensagens((ant) => [
      ...ant.slice(-18),
      {
        id: `ext-${Date.now()}`,
        autor: 'sunfy',
        hora: horaAgora(),
        linhas: ['Atualizei com os lançamentos e contas fixas do mês.', ...textoDoConselho(c, 'resumo')],
      },
    ])
  }

  const zerarPlano = () =>
  {
    const limpo: PlanoMes = { ...PLANO_VAZIO, gastos: {} }
    setPlano(limpo)
    setMensagens([
      {
        id: `zero-${Date.now()}`,
        autor: 'sunfy',
        hora: horaAgora(),
        linhas: [
          'Plano zerado. Digite sua renda e seus gastos por categoria para simular.',
        ],
      },
    ])
  }

  const enviar = async (textoCru?: string) =>
  {
    const msg = (textoCru ?? entrada).trim()
    if (!msg || carregando) return
    if (textoCru == null) setEntrada('')

    const hora = horaAgora()
    const turnoPessoa: MensagemConversa = {
      id: `u-${Date.now()}`,
      autor: 'voce',
      hora,
      linhas: [msg],
    }

    const intencoes = lerMensagem(msg)
    const novoPlano = intencoes.length > 0 ? aplicarMensagem(plano, intencoes) : plano
    setPlano(novoPlano)

    const novoConselho = calcularConselho(novoPlano, { diasRestantes: projection.diasRestantes })
    const compras = intencoes.filter((i): i is Extract<typeof i, { tipo: 'compra' }> => i.tipo === 'compra')
    const pergunta = intencoes.find((i): i is Extract<typeof i, { tipo: 'pergunta' }> => i.tipo === 'pergunta')

    let respostaLocal: string[]
    if (intencoes.some((i) => i.tipo === 'limpar'))
    {
      respostaLocal = ['Plano zerado. Escreva sua renda e seus gastos por categoria para recomeçar.']
    }
    else if (compras.length > 0)
    {
      respostaLocal = compras.map((k) => responderCompra(novoConselho, k.valor))
    }
    else
    {
      respostaLocal = textoDoConselho(novoConselho, pergunta?.assunto ?? 'resumo')
    }

    const idResposta = `s-${Date.now() + 1}`
    const turnoLocal: MensagemConversa = {
      id: idResposta,
      autor: 'sunfy',
      hora,
      linhas: respostaLocal,
    }

    const historicoParaApi = [...mensagens.slice(-5), turnoPessoa].map((m) => ({
      autor: m.autor,
      texto: m.linhas.join(' '),
    }))

    setMensagens((ant) => [...ant.slice(-18), turnoPessoa, turnoLocal])

    if (intencoes.some((i) => i.tipo === 'limpar')) return

    setCarregando(true)
    const tarefasAbertas = (tasks ?? [])
      .filter((t) => t.status !== 'done')
      .slice(0, 10)
      .map((t) => ({ titulo: t.titulo, prazo: t.dataVencimento, prioridade: t.prioridade }))
    const abertas = (contasAPagar ?? [])
      .filter((b) => b.status === 'aberta')
      .slice(0, 10)
      .map((b) => ({ titulo: b.titulo, valor: b.valor, vencimento: b.vencimento }))

    const remoto = await consultarPlanoRemoto({
      isGuest,
      mensagem: msg,
      plano: novoPlano,
      conselho: novoConselho,
      tarefas: tarefasAbertas,
      contasAbertas: abertas,
      historico: historicoParaApi,
    })
    setCarregando(false)

    if (remoto.patchPlano)
    {
      setPlano((atual) => mesclarPatch(atual, remoto.patchPlano))
    }
    if (remoto.iaDisponivel && remoto.respostas.length > 0)
    {
      setMensagens((ant) =>
        ant.map((m) => (m.id === idResposta ? { ...m, linhas: remoto.respostas } : m)),
      )
    }
  }

  const corSobra =
    conselho.sobra == null
      ? colors.inkMuted
      : conselho.sobra < 0
        ? colors.danger
        : conselho.tom === 'atencao'
          ? colors.finance
          : colors.health

  return (
    <View style={{ gap: space.md }}>
      {/* Resumo plano no topo: padrão extrato Android */}
      <View
        style={{
          gap: 12,
          paddingBottom: space.md,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <Text variant="section">Planejamento do mês</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Puxar valores do extrato"
              onPress={puxarDoExtrato}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
            >
              <Text variant="label" color={colors.brandInk}>
                Puxar do extrato
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Zerar planejamento"
              onPress={zerarPlano}
              style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
            >
              <Text variant="label" muted>
                Zerar
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <View style={{ flex: 1, minWidth: 96, gap: 2 }}>
            <Text variant="micro" muted>Entra</Text>
            <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
              {conselho.renda != null ? formatBRL(conselho.renda) : 'Não informado'}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 96, gap: 2 }}>
            <Text variant="micro" muted>Planejado</Text>
            <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
              {formatBRL(conselho.totalGastos)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 96, gap: 2 }}>
            <Text variant="micro" muted>{conselho.sobra != null && conselho.sobra < 0 ? 'Falta' : 'Sobra'}</Text>
            <Text variant="bodyStrong" color={corSobra} style={{ fontVariant: ['tabular-nums'] }}>
              {conselho.sobra != null
                ? conselho.sobra >= 0
                  ? formatBRL(conselho.sobra)
                  : `-${formatBRL(Math.abs(conselho.sobra))}`
                : 'Informe a renda'}
            </Text>
          </View>
        </View>
      </View>

      {/* Tabela plana por categoria */}
      {conselho.categorias.length > 0 ? (
        <View
          style={{
            gap: 4,
            paddingBottom: space.md,
            borderBottomWidth: 1,
            borderBottomColor: colors.hairline,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="bodyStrong">Gastos por categoria</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={mostrarTabela ? 'Ocultar categorias' : 'Mostrar categorias'}
              onPress={() => setMostrarTabela((v) => !v)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="label" muted>{mostrarTabela ? 'Ocultar' : 'Mostrar'}</Text>
            </Pressable>
          </View>

          {mostrarTabela ? (
            <View>
              {conselho.categorias.map((cat, idx) => (
                <View
                  key={cat.categoria}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    minHeight: 44,
                    paddingVertical: 8,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="body" numberOfLines={1}>{cat.label}</Text>
                    <Text
                      variant="micro"
                      color={cat.acimaDoTeto ? colors.danger : colors.inkMuted}
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      {cat.pct != null ? `${Math.round(cat.pct * 100)}% da renda` : (cat.essencial ? 'Essencial' : 'Flexível')}
                      {cat.acimaDoTeto && cat.teto != null ? ` · teto ${formatBRL(cat.teto)}` : ''}
                    </Text>
                  </View>
                  <Text
                    variant="bodyStrong"
                    color={cat.acimaDoTeto ? colors.danger : colors.ink}
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {formatBRL(cat.valor)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {/* Conversa linear sem balões */}
      <View style={{ gap: 8 }}>
        <SectionHeader title="Orientação e escolhas" />

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 0 }}>
          {ATALHOS.map((at) => (
            <Pressable
              key={at.rotulo}
              accessibilityRole="button"
              accessibilityLabel={at.rotulo}
              onPress={() => void enviar(at.texto)}
              style={({ pressed }) => ({
                minHeight: 44,
                justifyContent: 'center',
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Text variant="label" color={colors.brandInk}>
                {at.rotulo}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Campo de entrada estilo Android nativo (linha inferior, sem caixa pesada) */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'flex-end',
            gap: 10,
            paddingTop: 4,
            paddingBottom: 8,
            borderBottomWidth: 2,
            borderBottomColor: colors.hairlineStrong,
          }}
        >
          <TextInput
            value={entrada}
            onChangeText={setEntrada}
            placeholder="Diga seus gastos, renda ou o que precisa comprar/fazer..."
            placeholderTextColor={colors.inkFaint}
            multiline
            accessibilityLabel="Escrever gastos ou dúvida financeira"
            style={{
              flex: 1,
              minHeight: 44,
              maxHeight: 120,
              paddingVertical: 8,
              color: colors.ink,
              fontFamily: 'Roboto_400Regular',
              fontSize: 16,
              lineHeight: 22,
            }}
          />
          <PrimaryButton
            label={carregando ? 'Lendo...' : 'Enviar'}
            size="sm"
            disabled={!entrada.trim() || carregando}
            onPress={() => void enviar()}
          />
        </View>

        {/* Histórico em linhas planas (mais recente embaixo, leitura direta) */}
        <View style={{ marginTop: 4 }}>
          {mensagens.map((m, idx) => (
            <View
              key={m.id}
              style={{
                gap: 4,
                paddingVertical: 12,
                borderTopWidth: idx > 0 ? 1 : 0,
                borderTopColor: colors.hairline,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Icon
                    name={m.autor === 'voce' ? 'person-outline' : 'wallet-outline'}
                    size={14}
                    color={m.autor === 'voce' ? colors.inkMuted : colors.brandInk}
                  />
                  <Text
                    variant="micro"
                    color={m.autor === 'voce' ? colors.inkMuted : colors.brandInk}
                    style={{ fontFamily: 'Roboto_500Medium' }}
                  >
                    {m.autor === 'voce' ? 'Você' : 'SunFy'}
                  </Text>
                </View>
                <Text variant="micro" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {m.hora}
                </Text>
              </View>
              {m.linhas.map((linha, i) => (
                <Text
                  key={`${m.id}-${i}`}
                  variant="body"
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {linha}
                </Text>
              ))}
            </View>
          ))}
          {carregando ? (
            <Text variant="caption" muted style={{ paddingVertical: 8 }}>
              Analisando seus números...
            </Text>
          ) : null}
        </View>
      </View>
    </View>
  )
}
