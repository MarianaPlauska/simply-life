import { useCallback, useEffect, useState } from 'react'
import { Share, View } from 'react-native'
import { Text, SectionHeader, PrimaryButton } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import {
  createPartnerInvite,
  fetchPartnerWorkspace,
  type PartnerWorkspaceState,
} from '../../lib/partnerWorkspace'

export function InvitePartnerCard()
{
  const { colors, space } = useTheme()
  const isGuest = useAuthStore((s) => s.isGuest)
  const [state, setState] = useState<PartnerWorkspaceState | null>(null)
  const [inviteUrl, setInviteUrl] = useState<string | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reload = useCallback(async () =>
  {
    if (isGuest)
    {
      setState(null)
      return
    }
    setState(await fetchPartnerWorkspace())
  }, [isGuest])

  useEffect(() =>
  {
    void reload()
  }, [reload])

  if (isGuest)
  {
    return null
  }

  return (
    <View style={{ gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <SectionHeader title="Parceiro financeiro" />
      {state?.partnerUserId ? (
        <Text variant="body" muted>
          Conectado com {state.partnerDisplayName}.
        </Text>
      ) : (
        <View style={{ gap: space.sm }}>
          <Text variant="caption" muted>
            Gere um convite para compartilhar lançamentos do casal.
          </Text>
          {!inviteUrl ? (
            <PrimaryButton
              label={busy ? 'Gerando…' : 'Gerar convite'}
              variant="link"
              size="sm"
              style={{ alignSelf: 'flex-start' }}
              disabled={busy}
              onPress={() =>
              {
                setBusy(true)
                void createPartnerInvite().then((r) =>
                {
                  setBusy(false)
                  if (!r)
                  {
                    setMsg('Não foi possível gerar o convite agora.')
                    return
                  }
                  setInviteUrl(r.url)
                  setMsg('Link válido por 7 dias')
                  void reload()
                })
              }}
            />
          ) : (
            <>
              <Text variant="caption" style={{ fontFamily: 'monospace' }}>
                {inviteUrl}
              </Text>
              <PrimaryButton
                label="Compartilhar link"
                size="sm"
                onPress={() =>
                {
                  void Share.share({ message: inviteUrl, url: inviteUrl }).then(() =>
                  {
                    setMsg('Link compartilhado')
                  })
                }}
              />
            </>
          )}
          {msg ? (
            <Text variant="caption" muted>
              {msg}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  )
}
