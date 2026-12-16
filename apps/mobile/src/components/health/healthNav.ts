export type HealthSection = 'hoje' | 'cuidados' | 'diario' | 'apoio'

export type CuidadosTab = 'hidratacao' | 'alimentacao' | 'academia' | 'medicamentos' | 'sono' | 'ciclo'

export const HEALTH_MAIN_TABS = [
  { id: 'diario' as const, label: 'Diário' },
  { id: 'hoje' as const, label: 'Hoje' },
  { id: 'cuidados' as const, label: 'Cuidados' },
  { id: 'apoio' as const, label: 'Apoio' },
]

export const CUIDADOS_SUB_TABS = [
  { id: 'hidratacao' as const, label: 'Hidratação' },
  { id: 'alimentacao' as const, label: 'Alimentação' },
  { id: 'sono' as const, label: 'Sono' },
  { id: 'academia' as const, label: 'Academia' },
  { id: 'medicamentos' as const, label: 'Medicamentos' },
  { id: 'ciclo' as const, label: 'Ciclo' },
]

import type { AppModuleId } from '../../lib/appModules'

export const CARE_MODULE: Record<CuidadosTab, AppModuleId> = {
  hidratacao: 'water',
  alimentacao: 'food',
  sono: 'sleep',
  academia: 'gym',
  medicamentos: 'meds',
  ciclo: 'mood',
}

/** Abas de Saúde que aparecem: Hoje sempre; as outras dependem do módulo. */
export function visibleHealthTabs(on: (id: AppModuleId) => boolean)
{
  const anyCare = CUIDADOS_SUB_TABS.some((t) => t.id !== 'ciclo' && on(CARE_MODULE[t.id]))
  return HEALTH_MAIN_TABS.filter((t) =>
    t.id === 'diario' ? on('mood')
      : t.id === 'cuidados' ? anyCare
        : t.id === 'apoio' ? on('support')
          : true)
}

export function visibleCuidadosTabs(on: (id: AppModuleId) => boolean, cycleEnabled = false)
{
  return CUIDADOS_SUB_TABS.filter((t) => (t.id === 'ciclo' ? cycleEnabled : on(CARE_MODULE[t.id])))
}

export const HEALTH_SECTION_INTRO: Record<HealthSection, { title: string; subtitle: string }> = {
  diario: {
    title: 'Diário',
    subtitle: '',
  },
  hoje: {
    title: 'Hoje',
    subtitle: 'O que falta agora.',
  },
  cuidados: {
    title: 'Cuidados',
    subtitle: 'Água, comida, sono, treino e remédio.',
  },
  apoio: {
    title: 'Apoio',
    subtitle: 'Se estiver intenso, o CVV fica no topo.',
  },
}

