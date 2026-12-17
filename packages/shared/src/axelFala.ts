/** Uma linha do AXEL na Início. Regras fixas, na ordem; sem modelo. */
export function falaDoAxel(input: {
  atrasadas: number
  feitas: number
  total: number
  /** check-in de hoje, 1 a 5 */
  humor: number | null
  proxima: { titulo: string; horaMinutos: number | null } | null
  capacidade?: 'normal' | 'atencao' | 'reduzida'
  resumoCapacidade?: string | null
  remedioPendente?: string | null
}): string
{
  const { atrasadas, feitas, total, humor, proxima, capacidade, resumoCapacidade, remedioPendente } = input
  if (atrasadas > 0) return atrasadas === 1 ? '1 atrasada. Começa por ela.' : `${atrasadas} atrasadas. Uma de cada vez.`
  if (estadoDoDia(feitas, total) === 'concluido') return 'Hoje está feito.'
  if (humor != null && humor <= 2) return 'Dia pesado. Só o essencial.'
  if (capacidade === 'reduzida') return resumoCapacidade?.trim() || 'Pouca reserva hoje. Só o essencial.'
  if (proxima && proxima.horaMinutos != null)
  {
    const h = String(Math.floor(proxima.horaMinutos / 60)).padStart(2, '0')
    const m = String(proxima.horaMinutos % 60).padStart(2, '0')
    const titulo = proxima.titulo.length > 40 ? `${proxima.titulo.slice(0, 39).trimEnd()}...` : proxima.titulo
    return `Próxima: ${titulo} às ${h}:${m}.`
  }
  if (remedioPendente) return `Hora do remédio: ${remedioPendente}. Toque para marcar.`
  if (total === 0) return 'Nada marcado para hoje.'
  const faltam = total - feitas
  return faltam === 1 ? 'Falta 1 para hoje.' : `Faltam ${faltam} para hoje.`
}

/** Dia sem tarefa planejada é vazio; com todas feitas, concluído. */
export function estadoDoDia(feitas: number, total: number): 'vazio' | 'aberto' | 'concluido'
{
  if (total === 0) return 'vazio'
  return feitas === total ? 'concluido' : 'aberto'
}
