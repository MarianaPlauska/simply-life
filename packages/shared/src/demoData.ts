import type { HumorRegistro } from './mood'
import type { MobileTask } from './tasks'
import type { FinanceTx } from './finance'
import { todayIso, isoDaysAgo } from './dates'

/** Dados de demo para UI mobile sem backend: a semana de uma pessoa comum, sempre com datas de agora */
const NOTAS_HUMOR: Record<number, string> = {
  0: 'Caminhada depois do trabalho ajudou.',
  3: 'Reunião longa, fiquei sem energia.',
  6: 'Dormi mal, dia corrido.',
  9: 'Almoço com a família.',
}

export function demoHumor(): HumorRegistro[]
{
  const moods = [4, 4, 3, 2, 3, 4, 2, 3, 4, 5, 4, 3, 4, 3, 4]
  return moods.map((humor, i) =>
  {
    const data = isoDaysAgo(i + 1)
    return {
      id: i + 1,
      data,
      humor,
      nota: NOTAS_HUMOR[i] ?? null,
      created_at: `${data}T12:00:00.000Z`,
    }
  })
}

export function demoTasks(): MobileTask[]
{
  const today = todayIso()
  return [
    {
      id: 't1',
      titulo: 'Academia',
      status: 'done',
      dataVencimento: today,
      horaMinutos: 7 * 60,
      estimativaMinutos: 60,
      progresso: 1,
      checklist: [],
      anotacao: '',
      prioridade: 2,
    },
    {
      id: 't1b',
      titulo: 'Ligar para o plano de saúde',
      status: 'todo',
      dataVencimento: isoDaysAgo(1),
      horaMinutos: null,
      estimativaMinutos: 15,
      progresso: 0,
      checklist: [],
      anotacao: 'Pedir o reembolso da consulta',
      prioridade: 1,
    },
    {
      id: 't2',
      titulo: 'Dentista',
      status: 'todo',
      dataVencimento: today,
      horaMinutos: 14 * 60,
      estimativaMinutos: 60,
      progresso: 0,
      checklist: [
        { id: 'c2', texto: 'Levar a carteirinha', feito: true },
        { id: 'c3', texto: 'Pedir a nota fiscal', feito: false },
      ],
      anotacao: '',
      prioridade: 1,
    },
    {
      id: 't3',
      titulo: 'Responder o e-mail da escola',
      status: 'todo',
      dataVencimento: today,
      horaMinutos: null,
      estimativaMinutos: 10,
      progresso: 0,
      checklist: [],
      anotacao: '',
      prioridade: 2,
    },
    {
      id: 't4',
      titulo: 'Mercado da semana',
      status: 'todo',
      dataVencimento: today,
      horaMinutos: 18 * 60 + 30,
      estimativaMinutos: 45,
      progresso: 0,
      checklist: [
        { id: 'c4', texto: 'Café', feito: false },
        { id: 'c5', texto: 'Frutas', feito: false },
        { id: 'c6', texto: 'Ração do gato', feito: false },
      ],
      anotacao: '',
      prioridade: 3,
    },
  ]
}

export function demoFinance(): FinanceTx[]
{
  const today = todayIso()
  return [
    { id: 'f1', titulo: 'Salário', valor: 4800, categoria: 'outros', data: isoDaysAgo(6), tipo: 'receita' },
    { id: 'f2', titulo: 'Aluguel', valor: 1450, categoria: 'habitacao', data: isoDaysAgo(5), tipo: 'despesa' },
    { id: 'f3', titulo: 'Mercado', valor: 312.4, categoria: 'alimentacao', data: isoDaysAgo(3), tipo: 'despesa' },
    { id: 'f4', titulo: 'Uber', valor: 23.9, categoria: 'transporte', data: isoDaysAgo(1), tipo: 'despesa' },
    { id: 'f5', titulo: 'Padaria', valor: 18.5, categoria: 'alimentacao', data: today, tipo: 'despesa' },
    { id: 'f6', titulo: 'Farmácia', valor: 48.7, categoria: 'saude', data: today, tipo: 'despesa' },
    { id: 'f7', titulo: 'Curso de inglês', valor: 289, categoria: 'educacao', data: isoDaysAgo(4), tipo: 'despesa' },
    { id: 'f8', titulo: 'Presente de aniversário', valor: 89.9, categoria: 'compras', data: isoDaysAgo(2), tipo: 'despesa' },
    {
      id: 'f9',
      titulo: '[Cartão principal] Streaming de música',
      valor: 21.9,
      categoria: 'lazer',
      data: isoDaysAgo(2),
      tipo: 'despesa',
      cardId: 'c1',
    },
    {
      id: 'f10',
      titulo: '[Cartão principal] Restaurante',
      valor: 86,
      categoria: 'alimentacao',
      data: isoDaysAgo(1),
      tipo: 'despesa',
      cardId: 'c1',
    },
    {
      id: 'f11',
      titulo: '[Cartão da casa] Gasolina',
      valor: 180,
      categoria: 'transporte',
      data: isoDaysAgo(3),
      tipo: 'despesa',
      cardId: 'c2',
    },
  ]
}

export interface DashboardGlance
{
  id: string
  label: string
  value: string
  tone: 'axel' | 'health' | 'finance' | 'tasks'
  /** 0-100 para barra/anel de progresso na Home */
  progress: number
  /** Nome Ionicons (ex.: water-outline) */
  icon: string
}
