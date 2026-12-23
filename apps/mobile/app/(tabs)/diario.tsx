import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { Screen, SubNavTabs } from '../../src/ui'
import { useTheme } from '../../src/theme/ThemeProvider'
import { TabShell } from '../../src/components/dashboard/TabShell'
import { ScreenIntro } from '../../src/components/dashboard/ScreenIntro'
import { DiarioPane } from '../../src/components/diario/DiarioPane'
import { ChecklistsPane } from '../../src/components/diario/ChecklistsPane'
import { AnotacoesPane } from '../../src/components/diario/AnotacoesPane'
import { ExtrairDoDiario } from '../../src/components/diario/ExtrairDoDiario'
import { useNotesStore } from '../../src/store/notesStore'

type Visao = 'diario' | 'checklists' | 'anotacoes'

const VISOES: { id: Visao; label: string }[] = [
  { id: 'diario', label: 'Diário' },
  { id: 'checklists', label: 'Checklists' },
  { id: 'anotacoes', label: 'Anotações' },
]

/** Aba Diário: caderno do dia, listas marcáveis e anotações. Tudo funciona sem internet. */
export default function DiarioScreen()
{
  const { space } = useTheme()
  const params = useLocalSearchParams<{ visao?: string; nota?: string }>()
  const [visao, setVisao] = useState<Visao>('diario')
  const loading = useNotesStore((s) => s.loading)
  const refresh = useNotesStore((s) => s.refresh)
  const notaId = Number(params.nota) || null

  useEffect(() =>
  {
    void refresh()
  }, [refresh])

  useEffect(() =>
  {
    if (params.visao === 'checklists' || params.visao === 'anotacoes' || params.visao === 'diario') setVisao(params.visao)
    else if (notaId) setVisao('anotacoes')
  }, [params.visao, notaId])

  return (
    <Screen wide scroll refreshing={loading} onRefresh={() => void refresh()}>
      <TabShell>
        <ScreenIntro title="Diário" />
        <SubNavTabs variant="line" tabs={VISOES} value={visao} onChange={setVisao} />
        <View style={{ marginTop: space.xs }}>
          {visao === 'diario' ? <DiarioPane acoesDoEditor={(dia, texto) => <ExtrairDoDiario dia={dia} texto={texto} />} /> : null}
          {visao === 'checklists' ? <ChecklistsPane inicialId={notaId} /> : null}
          {visao === 'anotacoes' ? <AnotacoesPane inicialId={notaId} /> : null}
        </View>
      </TabShell>
    </Screen>
  )
}
