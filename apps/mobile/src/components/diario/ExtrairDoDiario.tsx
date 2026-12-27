import { useState } from 'react'
import { View } from 'react-native'
import { cargaDoKanban, localTodayIso, type TriagemDoDiario } from '@simply-life/shared'
import { PrimaryButton, Text } from '../../ui'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { extrairDoDiario } from '../../lib/diarioTriagemApi'
import { TriagemSheet } from './TriagemSheet'

/** Ação manual e opcional: lê o texto do dia e propõe tarefas e gastos para revisar. */
export function ExtrairDoDiario({ dia, texto }: { dia: string; texto: string })
{
  const tasks = useDataStore((s) => s.tasks)
  const isGuest = useAuthStore((s) => s.isGuest)
  const [lendo, setLendo] = useState(false)
  const [aviso, setAviso] = useState('')
  const [triagem, setTriagem] = useState<TriagemDoDiario | null>(null)
  const hoje = localTodayIso()

  const extrair = async () =>
  {
    setLendo(true)
    setAviso('')
    const r = await extrairDoDiario({
      texto,
      dataReferencia: dia,
      cargaKanban: cargaDoKanban(tasks ?? [], hoje),
      isGuest,
    })
    setLendo(false)
    if (r.ok) setTriagem(r.triagem)
    else setAviso(r.aviso)
  }

  return (
    <View style={{ alignItems: 'flex-start' }}>
      <PrimaryButton
        label={lendo ? 'Lendo o texto' : 'Extrair tarefas e gastos'}
        variant="link"
        size="sm"
        disabled={!texto.trim() || lendo}
        onPress={() => void extrair()}
      />
      {aviso ? <Text variant="caption" muted>{aviso}</Text> : null}
      <TriagemSheet
        triagem={triagem}
        hoje={hoje}
        onClose={() => setTriagem(null)}
        onGravado={(n) =>
        {
          setTriagem(null)
          setAviso(`${n} ${n === 1 ? 'item gravado' : 'itens gravados'} em Tarefas e Carteira.`)
        }}
      />
    </View>
  )
}
