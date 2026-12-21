import { useEffect, useMemo, useState } from 'react'
import { Pressable, View, TextInput } from 'react-native'
import { Redirect, useLocalSearchParams } from 'expo-router'
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass'
import { PushPinIcon } from 'phosphor-react-native/src/icons/PushPin'
import { XIcon } from 'phosphor-react-native/src/icons/X'
import { filtrarNotas, moodLabel, notaFixada, todayIso } from '@simply-life/shared'
import { Screen, Text, Card, PrimaryButton, EmptyState, ListRow, Icon } from '../src/ui'
import { confirmDestructive } from '../src/lib/confirmDestructive'
import { StackHeader } from '../src/components/layout/StackHeader'
import { MoodFaceRow } from '../src/components/MoodFace'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'
import { useDataStore } from '../src/store/dataStore'
import { useNotesStore } from '../src/store/notesStore'
import type { Anotacao } from '../src/lib/sync/notes'

export default function AnotacoesScreen()
{
  const userId = useAuthStore((s) => s.userId)
  const isGuest = useAuthStore((s) => s.isGuest)
  const humor = useDataStore((s) => s.humor)
  const addHumor = useDataStore((s) => s.addHumor)
  const { colors, space, radius } = useTheme()
  const hoje = todayIso()
  const humorHoje = humor.find((h) => (h.data || '').slice(0, 10) === hoje)?.humor ?? null
  const items = useNotesStore((s) => s.items)
  const loading = useNotesStore((s) => s.loading)
  const refresh = useNotesStore((s) => s.refresh)
  const create = useNotesStore((s) => s.create)
  const update = useNotesStore((s) => s.update)
  const remove = useNotesStore((s) => s.remove)
  const { nota } = useLocalSearchParams<{ nota?: string }>()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const [busca, setBusca] = useState('')
  const selected = items.find((n) => n.id === selectedId) ?? null
  const buscando = busca.trim().length > 0

  const visiveis = useMemo(() => filtrarNotas(items, busca), [items, busca])
  const fixadas = visiveis.filter(notaFixada)
  const outras = visiveis.filter((n) => !notaFixada(n))

  // vindo da busca global: abre a nota escolhida
  useEffect(() =>
  {
    const id = Number(nota)
    if (Number.isFinite(id) && id > 0) setSelectedId(id)
  }, [nota])

  const askRemove = (id: number, titulo: string | null) =>
  {
    confirmDestructive(
      'Excluir anotação',
      `“${titulo || 'Sem título'}” sai da sua conta. Não dá para desfazer.`,
      () =>
      {
        void remove(id)
          .then(() =>
          {
            setErro(null)
            if (selectedId === id) setSelectedId(null)
          })
          .catch(() => setErro('Não consegui excluir. Tente de novo.'))
      },
      'Excluir',
    )
  }

  const alternarFixada = (n: Anotacao) =>
  {
    void update(n.id, { fixado: notaFixada(n) ? 0 : 1 })
      .then(() => setErro(null))
      .catch(() => setErro('Não consegui fixar. Tente de novo.'))
  }

  useEffect(() =>
  {
    if (!isGuest) void refresh()
  }, [refresh, isGuest])

  if (!userId) return <Redirect href="/login" />

  const linha = (n: Anotacao, i: number, total: number) => (
    <View
      key={n.id}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        borderBottomWidth: i < total - 1 ? 1 : 0,
        borderBottomColor: colors.hairline,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <ListRow
          title={n.titulo || 'Sem título'}
          subtitle={(n.conteudo || '').slice(0, 80) || n.categoria}
          showSeparator={false}
          onPress={() => setSelectedId(n.id)}
        />
      </View>
      {notaFixada(n) ? (
        <View accessibilityLabel="Fixada" style={{ width: 24, alignItems: 'center' }}>
          <PushPinIcon size={16} weight="fill" color={colors.inkMuted} />
        </View>
      ) : null}
      <Pressable
        onPress={() => askRemove(n.id, n.titulo)}
        accessibilityRole="button"
        accessibilityLabel={`Excluir ${n.titulo || 'anotação'}`}
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="trash-outline" size={20} color={colors.danger} />
      </Pressable>
    </View>
  )

  return (
    <Screen scroll tabBarInset={false} refreshing={loading} onRefresh={() => void refresh()}>
      <StackHeader title="Anotações" subtitle="Diário, lembretes e listas" />
      <View style={{ gap: space.lg, width: '100%', maxWidth: 720, alignSelf: 'center' }}>
        <Card tone="elevated" style={{ gap: space.sm }}>
          <Text variant="section">Humor de hoje</Text>
          <Text variant="caption" muted>
            {humorHoje ? `Registrado: ${moodLabel(humorHoje)}` : 'Como você está agora?'}
          </Text>
          <MoodFaceRow
            value={humorHoje}
            onChange={(m) => void addHumor(m, undefined, isGuest)}
          />
        </Card>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <PrimaryButton label="+ Diário" size="sm" onPress={() => void create('diario').then((n) => n && setSelectedId(n.id))} />
          </View>
          <View style={{ flex: 1 }}>
            <PrimaryButton label="+ Lista" variant="secondary" size="sm" onPress={() => void create('lista').then((n) => n && setSelectedId(n.id))} />
          </View>
        </View>

        {isGuest ? (
          <Card tone="elevated">
            <EmptyState title="Entre na conta" body="Anotações sincronizam com o mesmo banco do PWA." />
          </Card>
        ) : items.length === 0 ? (
          <Card tone="elevated">
            <EmptyState title="Nenhuma nota" body="Crie um diário ou uma lista para começar." />
          </Card>
        ) : (
          <View style={{ gap: space.md }}>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                minHeight: 44,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              }}
            >
              <MagnifyingGlassIcon size={18} color={colors.inkMuted} />
              <TextInput
                value={busca}
                onChangeText={setBusca}
                placeholder="Buscar nas notas"
                placeholderTextColor={colors.inkFaint}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                accessibilityLabel="Buscar nas notas"
                style={{
                  flex: 1,
                  minHeight: 44,
                  color: colors.ink,
                  fontFamily: 'Lexend_400Regular',
                  fontSize: 16,
                }}
              />
              {buscando ? (
                <Pressable
                  onPress={() => setBusca('')}
                  accessibilityRole="button"
                  accessibilityLabel="Limpar busca"
                  style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
                >
                  <XIcon size={18} color={colors.inkMuted} />
                </Pressable>
              ) : null}
            </View>

            {visiveis.length === 0 ? (
              <Text variant="caption" muted>
                {`Nada encontrado para "${busca.trim()}".`}
              </Text>
            ) : null}

            {fixadas.length > 0 ? (
              <View>
                <Text
                  variant="section"
                  style={{ paddingBottom: space.xs, borderBottomWidth: 1, borderBottomColor: colors.hairline }}
                >
                  Fixadas
                </Text>
                {fixadas.map((n, i) => linha(n, i, fixadas.length))}
              </View>
            ) : null}

            {outras.length > 0 ? (
              <View>
                {fixadas.length > 0 ? (
                  <Text
                    variant="section"
                    style={{ paddingBottom: space.xs, borderBottomWidth: 1, borderBottomColor: colors.hairline }}
                  >
                    Outras
                  </Text>
                ) : null}
                {outras.map((n, i) => linha(n, i, outras.length))}
              </View>
            ) : null}
          </View>
        )}

        {selected ? (
          <Card tone="elevated" style={{ gap: space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
              <TextInput
                value={selected.titulo ?? ''}
                onChangeText={(t) => void update(selected.id, { titulo: t })}
                placeholder="Título"
                placeholderTextColor={colors.inkFaint}
                style={{
                  flex: 1,
                  minHeight: 44,
                  color: colors.ink,
                  fontFamily: 'Lexend_600SemiBold',
                  fontSize: 19,
                }}
              />
              <Pressable
                onPress={() => alternarFixada(selected)}
                accessibilityRole="button"
                accessibilityLabel={notaFixada(selected) ? 'Desafixar' : 'Fixar'}
                accessibilityState={{ selected: notaFixada(selected) }}
                style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
              >
                <PushPinIcon
                  size={22}
                  weight={notaFixada(selected) ? 'fill' : 'regular'}
                  color={notaFixada(selected) ? colors.ink : colors.inkMuted}
                />
              </Pressable>
            </View>
            <TextInput
              value={selected.conteudo}
              onChangeText={(t) => void update(selected.id, { conteudo: t })}
              placeholder="Escreva…"
              placeholderTextColor={colors.inkFaint}
              multiline
              style={{
                minHeight: 160,
                textAlignVertical: 'top',
                color: colors.ink,
                fontFamily: 'Lexend_400Regular',
                fontSize: 16,
                borderRadius: radius.control,
                backgroundColor: colors.surface,
                padding: 12,
              }}
            />
            <PrimaryButton
              label="Excluir"
              variant="danger"
              onPress={() => askRemove(selected.id, selected.titulo)}
            />
          </Card>
        ) : null}
        {erro ? (
          <Text variant="caption" style={{ color: colors.danger }}>
            {erro}
          </Text>
        ) : null}
      </View>
    </Screen>
  )
}
