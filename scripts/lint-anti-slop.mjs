/**
 * Contrato executável do DESIGN.md.
 * Falha se entrar SDK de modelo, ou se as telas novas usarem cor solta ou emoji.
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
