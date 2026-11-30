
// Datas locais (elo, teto de XP) são testadas no fuso do Brasil (UTC-3),
// em qualquer máquina ou CI.
process.env.TZ = 'America/Sao_Paulo'

export default {
  test: {
    globals: true,
    include: ['src/**/__tests__/**/*.test.ts'],
    environment: 'node',
  },
}
