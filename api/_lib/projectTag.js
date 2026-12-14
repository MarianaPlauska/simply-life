// Etiqueta de projeto no título ou no conteúdo. Regra fixa, sem modelo.

const PROJECT_TAGS = ['SST', 'FINALLY', 'HUB', 'CORE'];

/**
 * @param {string} title
 * @param {string} content
 */
export function detectProjectTag(title, content)
{
  const text = `${title} ${content}`.toUpperCase();

  for (const tag of PROJECT_TAGS)
  {
    if (text.includes(`[${tag}]`) || text.includes(tag)) return tag;
  }

  const bracket = text.match(/\[(FINALLY|SST|HUB|CORE)\]/);
  return bracket ? bracket[1] : null;
}
