import { test, expect } from '@playwright/test'

const TELAS = [
  { width: 1152, height: 720 },
  { width: 1280, height: 800 },
  { width: 720, height: 1152 },
  { width: 800, height: 1280 },
]

test.describe('Galaxy Tab S10 em 16:10', () =>
{
  for (const tela of TELAS)
  {
    test(`não estoura a largura em ${tela.width}×${tela.height}`, async ({ page }) =>
    {
      await page.setViewportSize(tela)
      await page.goto('/login')
      const estouro = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(estouro).toBeLessThanOrEqual(1)
    })
  }
})
