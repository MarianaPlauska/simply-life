import { describe, expect, it } from 'vitest'
import {
  PLANO_VAZIO,
  aplicarMensagem,
  calcularConselho,
  lerMensagem,
  lerValor,
  planoDosLancamentos,
  responderCompra,
  textoDoConselho,
} from '../conselheiroFinanceiro'

describe('conselheiroFinanceiro', () =>
{
  it('lê valores em reais com milhar, centavos e sufixo mil/k', () =>
  {
    expect(lerValor('R$ 1.500,50')).toBe(1500.5)
    expect(lerValor('salário 4 mil')).toBe(4000)
    expect(lerValor('uber 280')).toBe(280)
    expect(lerValor('reserva 1,5k')).toBe(1500)
  })

  it('interpreta mensagem com renda, categorias, reserva e meta', () =>
  {
    const linhas = lerMensagem(
      'ganho 4000\naluguel 1300; mercado 700, ifood 450 e uber 350\ntenho guardado 3000\nquero guardar 500',
    )
    const plano = aplicarMensagem(PLANO_VAZIO, linhas)
    expect(plano.renda).toBe(4000)
    expect(plano.gastos.habitacao).toBe(1300)
    expect(plano.gastos.alimentacao).toBe(700)
    expect(plano.gastos.delivery).toBe(450)
    expect(plano.gastos.transporte).toBe(350)
    expect(plano.reserva).toBe(3000)
    expect(plano.metaGuardar).toBe(500)
  })

  it('aponta onde está o perigo, onde parar e quanto guardar quando há excesso', () =>
  {
    const plano = aplicarMensagem(
      PLANO_VAZIO,
      lerMensagem('salário 3000; aluguel 900; mercado 450; ifood 500; compras 450; netflix 180'),
    )
    const c = calcularConselho(plano, { diasRestantes: 20 })
    expect(c.renda).toBe(3000)
    expect(c.totalGastos).toBe(2480)
    expect(c.sobra).toBe(520)
    expect(c.cortes.length).toBeGreaterThan(0)
    expect(c.cortes.map((x) => x.categoria)).toContain('delivery')
    expect(c.economiaPossivel).toBeGreaterThan(200)
    expect(c.guardarSugerido).toBeGreaterThan(520)
    expect(c.investir.join(' ')).toMatch(/reserva/i)
  })

  it('marca perigo quando sai mais do que entra e bloqueia investimento', () =>
  {
    const plano = aplicarMensagem(
      PLANO_VAZIO,
      lerMensagem('ganho 2500; aluguel 1200; mercado 800; cartão 900'),
    )
    const c = calcularConselho(plano)
    expect(c.tom).toBe('perigo')
    expect(c.sobra).toBe(-400)
    expect(c.perigos[0]).toMatch(/a mais do que entra/i)
    expect(c.investir[0]).toMatch(/Investir agora não é o passo/i)
  })

  it('responde perguntas sobre compra avulsa ("posso comprar 300?")', () =>
  {
    const plano = aplicarMensagem(
      PLANO_VAZIO,
      lerMensagem('ganho 4000; aluguel 1200; mercado 600'),
    )
    const c = calcularConselho(plano)
    expect(responderCompra(c, 300)).toMatch(/^Dá\./)
    expect(responderCompra(c, 3500)).toMatch(/Não cabe neste mês/)
  })

  it('monta plano inicial a partir dos lançamentos e contas fixas do mês', () =>
  {
    const ref = new Date('2026-12-15T12:00:00Z')
    const p = planoDosLancamentos(
      [
        { id: '1', titulo: 'Salário', valor: 5000, categoria: 'outros', data: '2026-12-05', tipo: 'receita' },
        { id: '2', titulo: 'iFood pizza', valor: 120, categoria: 'alimentacao', data: '2026-12-10', tipo: 'despesa' },
        { id: '3', titulo: 'Supermercado', valor: 650, categoria: 'alimentacao', data: '2026-12-11', tipo: 'despesa' },
      ],
      [
        { id: 10, nome: 'Aluguel', valor: 1500, diaVencimento: 20, categoria: 'habitacao', ativa: true },
      ],
      ref,
    )
    expect(p.renda).toBe(5000)
    expect(p.gastos.delivery).toBe(120)
    expect(p.gastos.alimentacao).toBe(650)
    expect(p.gastos.habitacao).toBe(1500)
    const linhas = textoDoConselho(calcularConselho(p), 'resumo')
    expect(linhas.length).toBeGreaterThan(0)
  })
})
