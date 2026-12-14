/**
 * Contrato executável do DESIGN.md.
 * Falha se entrar SDK de modelo, ou se as telas novas usarem cor solta ou emoji.
 * A leitura de texto (app e entrada de parceiros) não pode ir à rede nem citar modelo.
 */
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()
const aiImport = /from\s+['"](?:openai|ai|langchain|@anthropic-ai\/[^'"]*|@google\/generative-ai|@langchain\/[^'"]*)['"]/
const hex = /#[0-9A-Fa-f]{3,8}\b/
const rgb = /\brgba?\(/
const emoji = /\p{Extended_Pictographic}/u

const uiRoots = [
  'apps/mobile/src/components/inicio',
  'apps/mobile/src/components/tarefas',
  'apps/mobile/src/components/captura',
]

function walk(dir, out = [])
{
  if (!fs.existsSync(dir)) return out
  for (const name of fs.readdirSync(dir))
  {
    if (name === 'node_modules' || name === '.git' || name === 'dist') continue
    const full = path.join(dir, name)
    const stat = fs.statSync(full)
    if (stat.isDirectory()) walk(full, out)
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(name)) out.push(full)
  }
  return out
}

const errors = []

// leitura determinística: nada de rede nem de modelo nestes arquivos
const localOnly = [
  'packages/shared/src/entryParse.ts',
  'packages/shared/src/taskOccurrence.ts',
  'packages/shared/src/screenLayout.ts',
  'packages/shared/src/integrations/parceiros.ts',
  'api/_lib/entradaExterna.js',
  'api/_lib/handlers/webhooks/ingest.js',
  'api/_lib/projectTag.js',
]
const remote = /\bfetch\s*\(|groq|gemini|openai|anthropic|orchestrateIngestPayload/i

for (const rel of localOnly)
{
  const full = path.join(root, rel)
  if (!fs.existsSync(full))
  {
    errors.push(`${rel}: arquivo esperado não existe`)
    continue
  }
  fs.readFileSync(full, 'utf8').split(/\r?\n/).forEach((line, i) =>
  {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return
    if (remote.test(line)) errors.push(`${rel}:${i + 1} rede ou modelo na leitura local`)
  })
}

// o ingest inteiro, seguindo os imports relativos, não encosta em modelo
const modelo = /groq|gemini|openai|anthropic|orchestrateIngestPayload/i
const fila = [path.join(root, 'api/_lib/handlers/webhooks/ingest.js')]
const visto = new Set()
while (fila.length)
{
  const file = fila.pop()
  if (visto.has(file) || !fs.existsSync(file)) continue
  visto.add(file)
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/))
  {
    const trimmed = line.trim()
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) continue
    if (modelo.test(line)) errors.push(`${path.relative(root, file)}: o ingest depende de modelo (${trimmed.slice(0, 60)})`)
    const dep = line.match(/^\s*(?:import|export)\b[^'"]*from\s+['"](\.[^'"]+)['"]/)
    if (dep) fila.push(path.resolve(path.dirname(file), dep[1]))
  }
}

for (const folder of ['apps', 'packages', 'api', 'scripts'])
{
  for (const file of walk(path.join(root, folder)))
  {
    const text = fs.readFileSync(file, 'utf8')
    if (aiImport.test(text))
    {
      errors.push(`${path.relative(root, file)}: import de SDK de modelo`)
    }
  }
}

for (const rel of uiRoots)
{
  for (const file of walk(path.join(root, rel)))
  {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
    lines.forEach((line, i) =>
    {
      const trimmed = line.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('*')) return
      if (hex.test(line) || rgb.test(line))
      {
        errors.push(`${path.relative(root, file)}:${i + 1} cor fora do token`)
      }
      if (emoji.test(line))
      {
        errors.push(`${path.relative(root, file)}:${i + 1} emoji na interface`)
      }
    })
  }
}

if (errors.length)
{
  console.error(errors.join('\n'))
  process.exit(1)
}

console.log('lint-anti-slop: ok')
