import { useCallback, useEffect, useState } from 'react'
import { Linking, Platform, View } from 'react-native'
import { Text, PrimaryButton } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { contarAvisosAgendados, testarAvisoEmUmMinuto, type AvisosAgendados } from '../../lib/pushNotifications'
import { getSavedExpoPushToken, registerExpoPushAsync, sendPushTestAsync } from '../../lib/pushRegister'

const PERMISSAO: Record<string, string> = {
  granted: 'Liberada',
  denied: 'Bloqueada',
  undetermined: 'Ainda não pedida',
}

function Linha({ rotulo, valor, cor }: { rotulo: string; valor: string; cor?: string })
{
  const { colors } = useTheme()
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, minHeight: 32, alignItems: 'center' }}>
      <Text variant="body" muted>{rotulo}</Text>
      <Text variant="bodyStrong" color={cor ?? colors.ink} style={{ fontVariant: ['tabular-nums'] }}>{valor}</Text>
    </View>
  )
}

/** Mostra se os avisos estão de pé neste aparelho e testa pelo mesmo caminho dos avisos reais. */
export function AvisosDiagnostico()
{
  const { colors } = useTheme()
  const web = Platform.OS === 'web'
  const [estado, setEstado] = useState<AvisosAgendados | null>(null)
  const [servidor, setServidor] = useState(false)
  const [msg, setMsg] = useState('')

  const ler = useCallback(() =>
  {
    void contarAvisosAgendados().then(setEstado)
    void getSavedExpoPushToken().then((t) => setServidor(Boolean(t)))
  }, [])

  useEffect(ler, [ler])

  const testar = () =>
  {
    setMsg('')
    if (web)
    {
      // o pedido de permissão precisa sair deste toque (Safari no iPhone)
      void registerExpoPushAsync(true).then(async (reg) =>
      {
        if (!reg.ok)
        {
          setMsg(reg.error || 'Permita as notificações para o site.')
          ler()
          return
        }
        const res = await sendPushTestAsync()
        setMsg(res.ok ? 'Enviado. Deve chegar em alguns segundos.' : (res.error || 'Não foi possível enviar.'))
        ler()
      })
      return
    }
    void testarAvisoEmUmMinuto().then((ok) =>
    {
      setMsg(ok
        ? 'Agendado para daqui a 1 minuto. Pode apagar a tela e esperar.'
        : 'O celular não autorizou avisos. Libere o SunFy nas notificações do aparelho.')
      ler()
    })
  }

  const bloqueada = estado?.permissao === 'denied'

  return (
    <View style={{ gap: 4 }}>
      <Linha
        rotulo="Notificações"
        valor={estado ? PERMISSAO[estado.permissao] ?? estado.permissao : '...'}
        cor={bloqueada ? colors.danger : undefined}
      />
      {web ? (
        <Linha rotulo="Avisos neste navegador" valor={servidor ? 'Ligados' : 'Desligados'} />
      ) : (
        <>
          <Linha rotulo="Avisos agendados no celular" valor={String(estado?.total ?? 0)} />
          <Linha rotulo="Tarefas · blocos · ritmo" valor={`${estado?.tarefas ?? 0} · ${estado?.blocos ?? 0} · ${estado?.ritmo ?? 0}`} />
          <Linha rotulo="Remédio e contas pelo servidor" valor={servidor ? 'Ligado' : 'Desligado'} />
        </>
      )}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
        <PrimaryButton label={web ? 'Ligar e testar' : 'Testar em 1 minuto'} variant="secondary" onPress={testar} />
        {bloqueada || Platform.OS === 'android' ? (
          <PrimaryButton label="Abrir ajustes do app" variant="ghost" onPress={() => void Linking.openSettings()} />
        ) : null}
      </View>
      {msg ? <Text variant="caption">{msg}</Text> : null}
      {Platform.OS === 'android' ? (
        <Text variant="caption" muted>
          Se o teste atrasar com a tela apagada, em Bateria deixe o SunFy como Sem restrições.
        </Text>
      ) : null}
      {web ? (
        <Text variant="caption" muted>
          No iPhone, os avisos só chegam com o SunFy adicionado à Tela de Início.
        </Text>
      ) : null}
    </View>
  )
}
