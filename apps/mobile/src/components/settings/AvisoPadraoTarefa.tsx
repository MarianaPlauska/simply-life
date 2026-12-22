import { useEffect, useState } from 'react'
import type { AvisoOpcaoId } from '@simply-life/shared'
import { OnbChoice } from '../onboarding/OnbChoice'
import { guardarEscolhaAviso, lerPreferenciasAviso } from '../../lib/avisoPreferencias'

const OPCOES: { id: AvisoOpcaoId | 'nenhum'; title: string }[] = [
  { id: '30min', title: '30 min antes' },
  { id: '1h', title: '1 hora antes' },
  { id: 'na-hora', title: 'Na hora' },
  { id: 'nenhum', title: 'Sem aviso' },
]

/** Aviso que já vem marcado em tarefa com hora. Usa a mesma memória da pergunta "Quer que eu te lembre?". */
export function AvisoPadraoTarefa()
{
  const [atual, setAtual] = useState<string | null>(null)

  useEffect(() =>
  {
    void lerPreferenciasAviso().then((p) =>
    {
      const ids = p.tarefa
      setAtual(ids == null ? '30min' : ids.length === 0 ? 'nenhum' : ids[0]!)
    })
  }, [])

  return (
    <>
      {OPCOES.map((o) => (
        <OnbChoice
          key={o.id}
          kind="radio"
          title={o.title}
          selected={atual === o.id}
          onPress={() =>
          {
            setAtual(o.id)
            void guardarEscolhaAviso('tarefa', o.id === 'nenhum' ? [] : [o.id])
          }}
        />
      ))}
    </>
  )
}
