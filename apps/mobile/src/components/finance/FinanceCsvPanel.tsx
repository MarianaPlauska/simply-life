import { useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import {
  learnMerchantCategories,
  mapImportedCategory,
  parseAnyBankImport,
  predictCategoryForTitle,
} from '@simply-life/shared'
import { useCategoryMetaStore } from '../../store/categoryMetaStore'
import { defaultCategoryMeta, visibleCategoryIds } from '../../lib/categoryMeta'
import { Text, PrimaryButton, Field } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { FinanceExportBar } from './FinanceExportBar'

export function FinanceCsvPanel()
{
  const { space, colors } = useTheme()
  const txs = useDataStore((s) => s.finance)
  const importFinanceRows = useDataStore((s) => s.importFinanceRows)
  const isGuest = useAuthStore((s) => s.isGuest)
  const [paste, setPaste] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const catMap = useCategoryMetaStore((s) => s.map)

  const pickFileWeb = () =>
  {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.ofx,.csv,.txt,text/csv,application/x-ofx'
    input.onchange = async () =>
    {
      const file = input.files?.[0]
      if (!file) return
      const content = await file.text()
      setPaste(content)
      setMsg(`Arquivo "${file.name}" carregado. Toque em Importar para confirmar.`)
    }
    input.click()
  }

  const importCsv = async () =>
  {
    const parsed = parseAnyBankImport(paste)
    if (parsed.rows.length === 0)
    {
      setMsg('Nenhuma linha válida encontrada (.OFX, .CSV ou comprovante Pix)')
      return
    }
    const known = visibleCategoryIds(catMap).map((id) => ({ id, label: catMap[id]?.label ?? defaultCategoryMeta(id).label }))
    const mem = learnMerchantCategories(txs)
    const mapped = parsed.rows.map((r) =>
    {
      const categoria = r.categoria
        ? mapImportedCategory(r.categoria, known)
        : (predictCategoryForTitle(r.descricao, mem, known) ?? mapImportedCategory(r.descricao, known))
      return { ...r, categoria }
    })
    setBusy(true)
    const res = await importFinanceRows(mapped, isGuest)
    setBusy(false)
    const kindLabel = parsed.format === 'ofx' ? 'OFX' : parsed.format === 'pix' ? 'Pix' : 'CSV'
    const parts = [`${kindLabel}: ${res.imported} novo(s)`]
    if (res.duplicates) parts.push(`${res.duplicates} já existia(m)`)
    if (res.failed) parts.push(`${res.failed} com erro`)
    setMsg(parts.join(' · '))
    if (!res.failed) setPaste('')
  }

  return (
    <View style={{ gap: space.md, marginTop: space.md }}>
      <FinanceExportBar txs={txs} title="Exportar" />
      <View style={{ gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.hairline }}>
        <Text variant="section">Importar extrato (.OFX, .CSV ou Pix)</Text>
        {Platform.OS === 'web' ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Escolher arquivo OFX ou CSV"
            onPress={pickFileWeb}
            style={({ pressed }) => ({
              minHeight: 44,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: colors.hairlineStrong,
              paddingHorizontal: 14,
              alignItems: 'center',
              justifyContent: 'center',
              alignSelf: 'flex-start',
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Text variant="caption" color={colors.brandInk}>
              Escolher arquivo .OFX / .CSV
            </Text>
          </Pressable>
        ) : null}
        <Field
          label="Colar extrato .OFX, .CSV ou comprovante Pix"
          value={paste}
          onChangeText={setPaste}
          multiline
          placeholder="Cole aqui o conteúdo do .OFX, CSV (;) ou texto de um comprovante Pix"
        />
        <PrimaryButton label="Importar" loading={busy} onPress={() => void importCsv()} />
        {msg ? (
          <Text variant="caption" color={colors.brandInk}>
            {msg}
          </Text>
        ) : null}
      </View>
    </View>
  )
}
