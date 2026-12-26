import { useCallback, useEffect, useState } from 'react'
import { View, Linking, Platform } from 'react-native'
import { Redirect, useRouter } from 'expo-router'
import {
  fetchGmailImapStatus,
  saveGmailImapSettings,
  syncGmailImap,
  sendGmailImapTestMail,
  fetchGoogleStatus,
  startGoogleOAuth,
  disconnectGoogle,
  syncGmailNow,
  PARCEIROS,
  localTodayIso,
  resumoPorOrigem,
  type GmailImapStatus,
  type GoogleConnectionStatus,
} from '@simply-life/shared'
import { Screen, Text, Card, PillTabs, PrimaryButton, Field } from '../src/ui'
import { GamificationPanel } from '../src/components/dashboard/GamificationPanel'
import { StackHeader } from '../src/components/layout/StackHeader'
import { SettingsToggleRow } from '../src/components/settings/SettingsToggleRow'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'
import { usePrefsStore } from '../src/store/prefsStore'
import { useDataStore } from '../src/store/dataStore'
import { useCalendarStore } from '../src/store/calendarStore'
import { authedApi } from '../src/lib/integrationsApi'
import { getApiBaseUrl } from '../src/lib/apiBase'
import { supabase } from '../src/lib/supabase'
import Constants from 'expo-constants'
import * as Updates from 'expo-updates'
import { friendlyError } from '../src/lib/friendlyError'

type Tab = 'integracoes' | 'webhooks' | 'sistema' | 'gamificacao'

const STATE_KEY = 'axel-google-oauth-state'

export default function ConfiguracoesScreen()
{
  const { space, colors } = useTheme()
  const router = useRouter()
  const calendarSources = useCalendarStore((s) => s.sources)
  const hydrateCalendar = useCalendarStore((s) => s.hydrate)
  const userId = useAuthStore((s) => s.userId)
  const isGuest = useAuthStore((s) => s.isGuest)
  const hydrate = usePrefsStore((s) => s.hydrate)
  const prefs = usePrefsStore((s) => s.prefs)
  const keywords = usePrefsStore((s) => s.keywords)
  const patch = usePrefsStore((s) => s.patch)
  const addKeyword = usePrefsStore((s) => s.addKeyword)
  const removeKeyword = usePrefsStore((s) => s.removeKeyword)
  const [tab, setTab] = useState<Tab>('integracoes')
  const [imap, setImap] = useState<GmailImapStatus | null>(null)
  const [google, setGoogle] = useState<GoogleConnectionStatus | null>(null)
  const [email, setEmail] = useState('')
  const [appPass, setAppPass] = useState('')
  const [kw, setKw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [hasWebhook, setHasWebhook] = useState(false)
  const [plainSecret, setPlainSecret] = useState<string | null>(null)
  const tasks = useDataStore((s) => s.tasks) ?? []

  const loadIntegrations = useCallback(async () =>
  {
    if (isGuest) return
    try
    {
      const api = await authedApi()
      const [imapStatus, googleStatus] = await Promise.all([
        fetchGmailImapStatus(api),
        fetchGoogleStatus(api),
      ])
      setImap(imapStatus)
      setGoogle(googleStatus)
      if (imapStatus.email) setEmail(imapStatus.email)
    }
    catch (e)
    {
      setMsg(friendlyError(e, 'Falha ao carregar integrações'))
    }
  }, [isGuest])

  useEffect(() =>
  {
    void hydrate()
    void hydrateCalendar()
    void loadIntegrations()
    void (async () =>
    {
      if (isGuest) return
      const { data, error } = await supabase.rpc('webhook_secret_configured')
      if (!error) setHasWebhook(Boolean(data))
    })()
  }, [hydrate, hydrateCalendar, loadIntegrations, isGuest])

  if (!userId) return <Redirect href="/login" />

  const endpoint = `${getApiBaseUrl()}/api/webhooks/ingest`

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader title="Configurações" subtitle="Integrações, apps e sistema" />
      <View style={{ gap: space.lg }}>
        <PillTabs
          tabs={[
            { id: 'integracoes', label: 'Integrações' },
            { id: 'webhooks', label: 'Apps' },
            { id: 'sistema', label: 'Sistema' },
            { id: 'gamificacao', label: 'AXEL' },
          ]}
          value={tab}
          onChange={setTab}
        />

        {msg ? (
          <Text variant="caption" color={colors.axel}>
            {msg}
          </Text>
        ) : null}

        {tab === 'integracoes' ? (
          <View style={{ gap: space.md }}>
            <Card tone="elevated" style={{ gap: space.md, borderRadius: 20 }}>
              <Text variant="section">Minha agenda</Text>
              <Text variant="caption" muted>
                {calendarSources.length > 0
                  ? `${calendarSources.length === 1 ? '1 agenda conectada' : `${calendarSources.length} agendas conectadas`}: ${calendarSources.map((c) => c.label).join(', ')}.`
                  : 'Conecte Google, Teams ou Outlook para o Axel ver seus horários ocupados.'}
              </Text>
              <PrimaryButton
                label={calendarSources.length > 0 ? 'Gerenciar agendas' : 'Conectar agenda'}
                variant={calendarSources.length > 0 ? 'secondary' : 'primary'}
                disabled={isGuest}
                onPress={() => router.push('/agenda')}
              />
            </Card>

            <Card tone="elevated" style={{ gap: space.md, borderRadius: 20 }}>
              <Text variant="section">Gmail com senha de app</Text>
              <Text variant="caption" muted>
                {imap?.configured
                  ? `Configurado: ${imap.email ?? 'conta'}. Último sync: ${imap.last_sync_at ?? 'nunca'}`
                  : 'Email grátis via IMAP. Não exige Google Cloud.'}
              </Text>
              <Field
                label="Email Gmail"
                autoCapitalize="none"
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
              />
              <Field
                label="Senha de app"
                secureTextEntry
                value={appPass}
                onChangeText={setAppPass}
              />
              <PrimaryButton
                label="Salvar IMAP"
                loading={busy}
                disabled={isGuest}
                onPress={() =>
                {
                  void (async () =>
                  {
                    setBusy(true)
                    try
                    {
                      const api = await authedApi()
                      await saveGmailImapSettings(api, email, appPass)
                      setMsg('IMAP salvo')
                      await loadIntegrations()
                    }
                    catch (e)
                    {
                      setMsg(friendlyError(e, 'Falha ao salvar'))
                    }
                    setBusy(false)
                  })()
                }}
              />
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                <PrimaryButton
                  label="Sincronizar IMAP"
                  variant="secondary"
                  disabled={isGuest || !imap?.configured}
                  onPress={() =>
                  {
                    void (async () =>
                    {
                      try
                      {
                        const api = await authedApi()
                        const r = await syncGmailImap(api)
                        setMsg(`${r.tarefas_geradas} tarefa(s) de ${r.emails_lidos} e-mail(s)`)
                      }
                      catch (e)
                      {
                        setMsg(friendlyError(e, 'Erro no sync'))
                      }
                    })()
                  }}
                />
                <PrimaryButton
                  label="Email de teste"
                  variant="ghost"
                  disabled={isGuest}
                  onPress={() =>
                  {
                    void (async () =>
                    {
                      try
                      {
                        const api = await authedApi()
                        await sendGmailImapTestMail(api)
                        setMsg('Email de teste enviado')
                      }
                      catch (e)
                      {
                        setMsg(friendlyError(e, 'Falha no teste'))
                      }
                    })()
                  }}
                />
              </View>
            </Card>

            <Card tone="elevated" style={{ gap: space.md, borderRadius: 20 }}>
              <Text variant="section">Google OAuth (opcional)</Text>
              <Text variant="caption" muted>
                {google?.connected
                  ? 'OAuth ativo. Calendar + Gmail.'
                  : 'Opcional. Exige projeto no Google Cloud.'}
              </Text>
              {google?.connected ? (
                <>
                  <PrimaryButton
                    label="Sincronizar Gmail"
                    onPress={() =>
                    {
                      void (async () =>
                      {
                        try
                        {
                          const api = await authedApi()
                          const r = await syncGmailNow(api)
                          setMsg(`${r.tarefas_geradas} tarefa(s) de ${r.emails_lidos} e-mail(s)`)
                        }
                        catch (e)
                        {
                          setMsg(friendlyError(e, 'Erro no sync Gmail'))
                        }
                      })()
                    }}
                  />
                  <PrimaryButton
                    label="Desconectar"
                    variant="ghost"
                    onPress={() =>
                    {
                      void (async () =>
                      {
                        const api = await authedApi()
                        await disconnectGoogle(api)
                        setMsg('Google desconectado')
                        await loadIntegrations()
                      })()
                    }}
                  />
                </>
              ) : (
                <PrimaryButton
                  label="Conectar Google"
                  disabled={isGuest}
                  onPress={() =>
                  {
                    void (async () =>
                    {
                      try
                      {
                        const api = await authedApi()
                        const started = await startGoogleOAuth(api)
                        if (started.state && Platform.OS === 'web')
                        {
                          sessionStorage.setItem(STATE_KEY, started.state)
                        }
                        await Linking.openURL(started.url)
                      }
                      catch (e)
                      {
                        setMsg(friendlyError(e, 'Erro ao iniciar OAuth'))
                      }
                    })()
                  }}
                />
              )}
            </Card>
          </View>
        ) : null}

        {tab === 'webhooks' ? (
          <View style={{ gap: space.md }}>
          <Card tone="elevated" style={{ gap: space.md, borderRadius: 20 }}>
            <Text variant="section">Vínculo</Text>
            <Text variant="body" color={hasWebhook ? colors.done : colors.inkMuted}>
              {hasWebhook ? 'Ativo' : 'Sem segredo'}
            </Text>
            <Text variant="caption" muted selectable>
              POST {endpoint}
            </Text>
            <Text variant="caption" muted selectable>
              Campos: user_id, source, title, content, external_ref, due_at, priority, url, duration_min
            </Text>
            {userId ? (
              <Text variant="caption" muted selectable style={{ fontVariant: ['tabular-nums'] }}>
                user_id: {userId}
              </Text>
            ) : null}
            {plainSecret ? (
              <Text variant="caption" selectable>{plainSecret}</Text>
            ) : null}
            <PrimaryButton
              label={hasWebhook ? 'Gerar novo segredo' : 'Gerar segredo'}
              disabled={isGuest}
              onPress={() =>
              {
                void (async () =>
                {
                  const { data, error } = await supabase.rpc('rotate_webhook_secret')
                  if (error || typeof data !== 'string')
                  {
                    setMsg(error?.message ?? 'Rode a migration 037 no Supabase.')
                    return
                  }
                  setHasWebhook(true)
                  setPlainSecret(data)
                  setMsg('Copie agora. O segredo não aparece de novo, e o anterior deixa de valer.')
                })()
              }}
            />
          </Card>
          <Card tone="elevated" style={{ gap: space.sm, borderRadius: 20 }}>
            <Text variant="section">Origens</Text>
            {(() =>
            {
              const resumo = resumoPorOrigem(tasks, localTodayIso())
              const linhas = [
                ...resumo,
                ...PARCEIROS
                  .filter((p) => !resumo.some((r) => r.source === p.source))
                  .map((p) => ({ source: p.source, nome: p.nome, abertas: 0, atrasadas: 0, minutosHoje: 0 })),
              ]
              return linhas.map((o) => (
                <View key={o.source} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <Text variant="body">{o.nome}</Text>
                    <Text variant="caption" muted>source: {o.source}</Text>
                  </View>
                  {o.atrasadas > 0 ? (
                    <Text variant="caption" color={colors.axel} style={{ fontVariant: ['tabular-nums'] }}>
                      {o.atrasadas} atrasada{o.atrasadas === 1 ? '' : 's'}
                    </Text>
                  ) : null}
                  <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                    {o.abertas} aberta{o.abertas === 1 ? '' : 's'}
                  </Text>
                </View>
              ))
            })()}
          </Card>
          </View>
        ) : null}

        {tab === 'sistema' ? (
          <View style={{ gap: space.md }}>
            <SettingsToggleRow
              icon="options-outline"
              title="Sugestões no dia a dia"
              subtitle="Dicas curtas sobre tarefas e dinheiro"
              value={prefs.ai_coach_enabled}
              onValueChange={(next) => void patch({ ai_coach_enabled: next })}
            />
            <Card tone="elevated" style={{ gap: space.md, borderRadius: 20 }}>
              <Text variant="section">Palavras-chave de email</Text>
              <Field
                label="Nova palavra"
                value={kw}
                onChangeText={setKw}
                onSubmitEditing={() =>
                {
                  void addKeyword(kw)
                  setKw('')
                }}
              />
              {keywords.map((k) => (
                <PrimaryButton
                  key={k}
                  label={`Remover ${k}`}
                  variant="ghost"
                  size="sm"
                  onPress={() => void removeKeyword(k)}
                />
              ))}
            </Card>
          </View>
        ) : null}

        {tab === 'gamificacao' ? <GamificationPanel /> : null}

        {/* versão sempre à vista: ajuda a saber se o APK precisa ser trocado ou se a atualização chegou */}
        <View style={{ gap: 2, alignItems: 'center', paddingVertical: space.md }}>
          <Text variant="caption" muted>SunFy versão {Constants.expoConfig?.version ?? '-'}</Text>
          <Text variant="micro" muted>
            {Platform.OS === 'web'
              ? 'Versão do site'
              : Updates.isEmbeddedLaunch || !Updates.createdAt
                ? 'Sem atualização baixada, igual ao APK instalado'
                : `Atualização de ${Updates.createdAt.toLocaleDateString('pt-BR')} às ${Updates.createdAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
          </Text>
        </View>
      </View>
    </Screen>
  )
}
