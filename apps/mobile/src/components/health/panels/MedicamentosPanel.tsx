import { useEffect, useState } from 'react'
import { View } from 'react-native'
import {
  PrimaryButton,
  CheckRow,
  EmptyState,
  Field,
  Text,
} from '../../../ui'
import { useTheme } from '../../../theme/ThemeProvider'
import { useDataStore } from '../../../store/dataStore'
import { useAuthStore } from '../../../store/authStore'
import { useCaptureStore } from '../../../store/captureStore'
import { mergeMedicamentosExtras, useHealthExtrasStore } from '../../../store/healthExtrasStore'
import {
  fixedMeds,
  formatBRL,
  formatMedMinutes,
  localTodayIso,
  medDayState,
  medsRefillAlerts,
  medsTakenCount,
  parseBrlNumber,
  sosMeds,
  sortMedsByTime,
  validateMedDraft,
} from '@simply-life/shared'
import { HealthPanelHero } from '../HealthPanelHero'
import { HealthScreenSection } from '../HealthScreenSection'
import { MedTimeField } from '../MedTimeField'

export function MedicamentosPanel()
{
  const { colors, space } = useTheme()
  const rawMeds = useDataStore((s) => s.medicamentos)
  const toggleMedicamento = useDataStore((s) => s.toggleMedicamento)
  const addMedicamento = useDataStore((s) => s.addMedicamento)
  const removeMedicamento = useDataStore((s) => s.removeMedicamento)
  const addTask = useDataStore((s) => s.addTask)
  const isGuest = useAuthStore((s) => s.isGuest)
  const openCapture = useCaptureStore((s) => s.openCapture)

  const hydrateExtras = useHealthExtrasStore((s) => s.hydrate)
  const medMeta = useHealthExtrasStore((s) => s.medMeta)
  const medLogsByDay = useHealthExtrasStore((s) => s.medLogsByDay)
  const setMedMeta = useHealthExtrasStore((s) => s.setMedMeta)
  const setMedDayStatus = useHealthExtrasStore((s) => s.setMedDayStatus)
  const logSosDose = useHealthExtrasStore((s) => s.logSosDose)

  useEffect(() =>
  {
    void hydrateExtras()
  }, [hydrateExtras])

  const [nome, setNome] = useState('')
  const [horario, setHorario] = useState('08:00')
  const [segundo, setSegundo] = useState(false)
  const [horario2, setHorario2] = useState('')
  const [ehSos, setEhSos] = useState(false)
  const [controlarEstoque, setControlarEstoque] = useState(false)
  const [estoqueTexto, setEstoqueTexto] = useState('')
  const [custoTexto, setCustoTexto] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)

  const pillBtn = { borderRadius: 999 as const }
  const today = localTodayIso()
  const todayLogs = medLogsByDay[today] ?? []
  const merged = mergeMedicamentosExtras(rawMeds, medMeta)
  const fixed = sortMedsByTime(fixedMeds(merged))
  const sos = sosMeds(merged).sort((a, b) => a.nome.localeCompare(b.nome))
  const refillAlerts = medsRefillAlerts(merged)

  const taken = medsTakenCount(merged)
  const totalFixed = fixed.length
  const total = merged.length
  const done = totalFixed > 0 && taken >= totalFixed

  return (
    <View style={{ gap: space.md }}>
      <HealthPanelHero
        icon="medical"
        kicker="Medicamentos"
        headline={totalFixed ? `${taken}/${totalFixed} doses` : total > 0 ? `${sos.length} SOS` : 'Nenhum cadastrado'}
        detail={totalFixed ? 'Doses fixas de hoje' : 'Uso quando necessário'}
        pillLabel={totalFixed ? (done ? 'Tudo tomado' : 'Pendente') : total > 0 ? 'SOS ativo' : 'Nenhum ainda'}
        pillColor={done ? colors.health : colors.axel}
      />

      {total === 0 ? (
        <EmptyState
          title="Nenhum remédio listado"
          body="Cadastre horários fixos ou remédios SOS (se necessário) e controle o estoque da caixa."
          icon="medical-outline"
        />
      ) : (
        <View style={{ gap: space.md }}>
          {fixed.length > 0 ? (
            <View>
              {fixed.map((med, i) =>
              {
                const st = medDayState(med, todayLogs, today)
                const isTaken = st.status === 'tomado'
                const isSkipped = st.status === 'pulado'
                const estoqueInfo = med.estoqueAtual != null ? ` · ${med.estoqueAtual} un.` : ''
                const subtitle = isTaken
                  ? `${st.tomadoEmMinutos != null ? formatMedMinutes(st.tomadoEmMinutos) : med.horario} · tomado${estoqueInfo}`
                  : isSkipped
                    ? `${med.horario} · pulado hoje${estoqueInfo}`
                    : `${med.horario} · dose${estoqueInfo}`

                return (
                  <View key={med.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <CheckRow
                        title={med.nome}
                        subtitle={subtitle}
                        done={isTaken}
                        onToggle={() =>
                        {
                          const next = !med.tomado
                          void toggleMedicamento(med.id, isGuest)
                          setMedDayStatus(med.id, next ? 'tomado' : 'pendente')
                        }}
                        showSeparator={i < fixed.length - 1}
                      />
                    </View>
                    {!editing && !isTaken ? (
                      <PrimaryButton
                        label={isSkipped ? 'Desfazer' : 'Pular'}
                        variant="link"
                        size="sm"
                        onPress={() => setMedDayStatus(med.id, isSkipped ? 'pendente' : 'pulado')}
                      />
                    ) : null}
                    {editing ? (
                      <PrimaryButton
                        label="Remover"
                        variant="link"
                        size="sm"
                        onPress={() => void removeMedicamento(med.id, isGuest)}
                      />
                    ) : null}
                  </View>
                )
              })}
            </View>
          ) : null}

          {sos.length > 0 ? (
            <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
              <Text variant="caption" muted>Se necessário (SOS)</Text>
              {sos.map((med, i) =>
              {
                const logsHoje = todayLogs.filter((l) => l.medId === med.id && l.status === 'tomado')
                const ultima = logsHoje[logsHoje.length - 1]?.tomadoEmMinutos
                const detalhe = logsHoje.length > 0
                  ? `${logsHoje.length}x hoje${ultima != null ? ` · última às ${formatMedMinutes(ultima)}` : ''}`
                  : 'Nenhuma dose hoje'
                return (
                  <View
                    key={med.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 48,
                      borderTopWidth: i > 0 ? 1 : 0,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text variant="body">{med.nome}</Text>
                      <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>{detalhe}</Text>
                    </View>
                    {editing ? (
                      <PrimaryButton
                        label="Remover"
                        variant="link"
                        size="sm"
                        onPress={() => void removeMedicamento(med.id, isGuest)}
                      />
                    ) : (
                      <PrimaryButton
                        label="Tomar agora"
                        variant="link"
                        size="sm"
                        onPress={() => logSosDose(med.id)}
                      />
                    )}
                  </View>
                )
              })}
            </View>
          ) : null}

          {refillAlerts.length > 0 ? (
            <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
              <Text variant="caption" color={colors.axel}>Estoque acabando</Text>
              {refillAlerts.map((a) => (
                <View key={a.med.id} style={{ gap: 4 }}>
                  <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>
                    {a.med.nome}: restam {a.diasRestantes} {a.diasRestantes === 1 ? 'dia' : 'dias'}
                    {a.custoPrevisto > 0 ? ` · ${formatBRL(a.custoPrevisto)}` : ''}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
                    <PrimaryButton
                      label="Criar tarefa de compra"
                      variant="link"
                      size="sm"
                      onPress={() =>
                      {
                        void addTask(a.tarefaTitulo, isGuest, undefined, { dataVencimento: today })
                        setNotice(`Tarefa "${a.tarefaTitulo}" adicionada para hoje.`)
                      }}
                    />
                    <PrimaryButton
                      label="Registrar gasto"
                      variant="link"
                      size="sm"
                      onPress={() => openCapture('expense', null, {
                        studio: true,
                        expenseSeed: {
                          titulo: a.tarefaTitulo,
                          categoria: 'saude',
                          cents: a.custoPrevisto > 0 ? Math.round(a.custoPrevisto * 100) : null,
                        },
                      })}
                    />
                  </View>
                </View>
              ))}
              {notice ? <Text variant="caption" color={colors.health}>{notice}</Text> : null}
            </View>
          ) : null}
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
        {!adding && total > 0 ? (
          <PrimaryButton
            label="Adicionar medicamento"
            variant="secondary"
            size="sm"
            icon="add"
            onPress={() => setAdding(true)}
            style={pillBtn}
          />
        ) : null}
        {total > 0 ? (
          <PrimaryButton
            label={editing ? 'Pronto' : 'Editar lista'}
            variant="link"
            size="sm"
            onPress={() => setEditing((v) => !v)}
          />
        ) : null}
      </View>

      {adding || total === 0 ? (
        <HealthScreenSection dividerTop title="Novo medicamento">
          <Field label="Nome" value={nome} onChangeText={setNome} placeholder="Ex.: Venvanse 30mg" />
          <CheckRow
            title="Só quando necessário (SOS)"
            done={ehSos}
            onPress={() => setEhSos((v) => !v)}
            onToggle={() => setEhSos((v) => !v)}
          />
          {!ehSos ? (
            <>
              <MedTimeField label="Horário" value={horario} onChange={setHorario} />
              <CheckRow
                title="Outro horário no mesmo dia"
                done={segundo}
                onPress={() => setSegundo((v) => !v)}
                onToggle={() => setSegundo((v) => !v)}
              />
              {segundo ? <MedTimeField label="Segundo horário" value={horario2} onChange={setHorario2} /> : null}
            </>
          ) : null}
          <CheckRow
            title="Controlar estoque da caixa"
            done={controlarEstoque}
            onPress={() => setControlarEstoque((v) => !v)}
            onToggle={() => setControlarEstoque((v) => !v)}
          />
          {controlarEstoque ? (
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label="Unidades na caixa"
                  value={estoqueTexto}
                  onChangeText={setEstoqueTexto}
                  placeholder="30"
                  keyboardType="numeric"
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label="Preço da caixa (R$)"
                  value={custoTexto}
                  onChangeText={setCustoTexto}
                  placeholder="120,00"
                  keyboardType="decimal-pad"
                />
              </View>
            </View>
          ) : null}
          {error ? (
            <Text variant="caption" color={colors.danger}>
              {error}
            </Text>
          ) : null}
          <PrimaryButton
            label="Cadastrar"
            style={pillBtn}
            onPress={() =>
            {
              const times = ehSos ? ['00:00'] : [horario, ...(segundo ? [horario2] : [])]
              for (const time of times)
              {
                const err = validateMedDraft({ nome, horario: time, regime: ehSos ? 'sos' : 'fixo' })
                if (err)
                {
                  setError(err)
                  return
                }
              }
              setError('')
              const stockVal = controlarEstoque ? Number(estoqueTexto.replace(/\D+/g, '')) : null
              const custoVal = controlarEstoque ? parseBrlNumber(custoTexto) : null
              void (async () =>
              {
                for (const time of times)
                {
                  const res = await addMedicamento(nome.trim(), time.trim(), isGuest)
                  if (res.id != null)
                  {
                    setMedMeta(res.id, {
                      regime: ehSos ? 'sos' : 'fixo',
                      estoqueAtual: stockVal != null && Number.isFinite(stockVal) && stockVal >= 0 ? stockVal : null,
                      unidadesPorDose: 1,
                      custoCaixa: custoVal != null && custoVal > 0 ? custoVal : null,
                      alertaDias: 5,
                    })
                  }
                }
              })()
              setNome('')
              setHorario2('')
              setSegundo(false)
              setEhSos(false)
              setControlarEstoque(false)
              setEstoqueTexto('')
              setCustoTexto('')
              setAdding(false)
            }}
          />
          {adding ? (
            <PrimaryButton label="Cancelar" variant="ghost" onPress={() => { setAdding(false); setError('') }} style={pillBtn} />
          ) : null}
        </HealthScreenSection>
      ) : null}
    </View>
  )
}

