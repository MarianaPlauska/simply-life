import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { Screen, SubNavTabs } from '../../src/ui'
import { useDataStore } from '../../src/store/dataStore'
import { useAuthStore } from '../../src/store/authStore'
import { ScreenIntro } from '../../src/components/dashboard/ScreenIntro'
import { HeaderPlus } from '../../src/components/captura/HeaderPlus'
import { TabShell } from '../../src/components/dashboard/TabShell'
import { HealthTodayTab } from '../../src/components/health/HealthTodayTab'
import { HealthCuidadosTab } from '../../src/components/health/HealthCuidadosTab'
import { HealthDiaryTab } from '../../src/components/health/HealthDiaryTab'
import { HealthApoioTab } from '../../src/components/health/HealthApoioTab'
import { RemediosDeHoje } from '../../src/components/health/RemediosDeHoje'
import {
  type HealthSection,
  type CuidadosTab,
} from '../../src/components/health/healthNav'
import { useTheme } from '../../src/theme/ThemeProvider'
import { useModules } from '../../src/hooks/useModules'
import { visibleHealthTabs, visibleCuidadosTabs } from '../../src/components/health/healthNav'
import { useSectionState, usePublishSectionTabs } from '../../src/store/sectionNavStore'
import { useWebDesk } from '../../src/components/dashboard/web/webBox'
import { useHealthExtrasStore } from '../../src/store/healthExtrasStore'

export default function SaudeScreen()
{
  const params = useLocalSearchParams<{ section?: string; care?: string }>()
  const [section, setSection] = useSectionState<HealthSection>('saude', 'diario')
  const [cuidadosTab, setCuidadosTab] = useState<CuidadosTab>('hidratacao')
  const loading = useDataStore((s) => s.loading)
  const refreshAll = useDataStore((s) => s.refreshAll)
  const isGuest = useAuthStore((s) => s.isGuest)
  const cycleEnabled = useHealthExtrasStore((s) => s.cycleEnabled)
  const { space } = useTheme()
  const modules = useModules()
  const mainTabs = visibleHealthTabs(modules.on)
  const careTabs = visibleCuidadosTabs(modules.on, cycleEnabled)
  // computador: as abas principais ficam na barra lateral, como subitens de Saúde
  const desk = useWebDesk()
  const router = useRouter()
  usePublishSectionTabs('saude', mainTabs)

  // aba escolhida que ficou escondida: vai para a primeira que aparece
  useEffect(() =>
  {
    if (mainTabs.length && !mainTabs.some((t) => t.id === section)) setSection(mainTabs[0].id)
    if (careTabs.length && !careTabs.some((t) => t.id === cuidadosTab)) setCuidadosTab(careTabs[0].id)
  }, [mainTabs, careTabs, section, cuidadosTab])

  useEffect(() =>
  {
    if (
      params.section === 'cuidados'
      || params.section === 'hoje'
      || params.section === 'diario'
      || params.section === 'apoio'
    )
    {
      setSection(params.section)
    }
    const care = params.care as CuidadosTab | undefined
    if (care === 'hidratacao' || care === 'alimentacao' || care === 'academia' || care === 'medicamentos' || care === 'sono' || care === 'ciclo')
    {
      setCuidadosTab(care)
      setSection('cuidados')
      if (!desk) router.push(`/cuidado/${care}` as never)
    }
  }, [params.section, params.care])

  const goCuidados = (tab: CuidadosTab) =>
  {
    setCuidadosTab(tab)
    // celular: o cuidado abre em tela propria; no computador fica ao lado da lista
    if (desk) setSection('cuidados')
    else router.push(`/cuidado/${tab}` as never)
  }

  const goApoio = () => setSection('apoio')
  const goDiario = () => setSection('diario')

  return (
    <Screen
      wide
      scroll
      refreshing={loading}
      onRefresh={() => void refreshAll({ isGuest })}
    >
      <TabShell>
        {/* Título fixo "Saúde": a aba interna já diz Diário/Hoje/Cuidados/Apoio. */}
        <ScreenIntro title="Saúde" right={<HeaderPlus kind="note" />} />

        {/* remédio é o que não pode esperar: fica acima das abas, em qualquer uma */}
        {modules.on('meds') ? <RemediosDeHoje /> : null}

        {desk ? null : (
          <SubNavTabs
            accent="health"
            variant="line"
            tabs={mainTabs}
            value={section}
            onChange={setSection}
          />
        )}

        <View style={{ marginTop: space.xs }}>
          {section === 'hoje' && (
            <HealthTodayTab
              onGoCuidados={goCuidados}
              onGoApoio={goApoio}
              onGoDiario={goDiario}
            />
          )}
          {section === 'cuidados' && (
            <HealthCuidadosTab tab={cuidadosTab} onChange={setCuidadosTab} tabs={careTabs} />
          )}
          {section === 'diario' && <HealthDiaryTab />}
          {section === 'apoio' && <HealthApoioTab />}
        </View>
      </TabShell>
    </Screen>
  )
}
