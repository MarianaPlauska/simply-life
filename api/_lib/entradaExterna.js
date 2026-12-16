// Leitura de item vindo de app parceiro (Orbis e outros). Sem rede, sem modelo, sem process.env.
// Espelha parseEntrada (packages/shared/src/entryParse.ts) na data, hora, duração e link.
// Diferença: dia da semana aqui é "a próxima sexta", não recorrência.
// Testado em packages/shared/src/__tests__/entradaExterna.test.ts.

const SLUG = /^[a-z0-9][a-z0-9_-]{1,31}$/;

const DIAS = [
  { re: /\b(?:segunda(?:-feira)?|seg)\b/i, dow: 1 },
  { re: /\b(?:ter[cç]a(?:-feira)?|terca(?:-feira)?|ter)\b/i, dow: 2 },
  { re: /\b(?:quarta(?:-feira)?|qua)\b/i, dow: 3 },
  { re: /\b(?:quinta(?:-feira)?|qui)\b/i, dow: 4 },
  { re: /\b(?:sexta(?:-feira)?|sex)\b/i, dow: 5 },
  { re: /\bs[aá]bado\b|\bs[aá]b\b/i, dow: 6 },
  { re: /\b(?:domingo|dom)\b/i, dow: 0 },
];

const RELATIVOS = [
  { re: /(?:^|\s)depois de amanh[aã](?=\s|$|[,.])/i, dias: 2, rotulo: 'depois de amanhã' },
  { re: /(?:^|\s)amanh[aã](?=\s|$|[,.])/i, dias: 1, rotulo: 'amanhã' },
  { re: /(?:^|\s)hoje(?=\s|$|[,.])/i, dias: 0, rotulo: 'hoje' },
  { re: /(?:^|\s)ontem(?=\s|$|[,.])/i, dias: -1, rotulo: 'ontem' },
];

const PERIODOS = [
  { re: /(?:^|\s)(?:no\s+)?(?:fim|final)\s+do\s+dia(?=\s|$|[,.])/i, time: '18:00' },
  { re: /(?:^|\s)(?:de|pela|na)\s+manh[aã](?=\s|$|[,.])/i, time: '09:00' },
  { re: /(?:^|\s)(?:[àa]|de|pela)\s+tarde(?=\s|$|[,.])/i, time: '15:00' },
  { re: /(?:^|\s)(?:[àa]|de|pela)\s+noite(?=\s|$|[,.])/i, time: '20:00' },
];

function pad(n)
{
  return String(n).padStart(2, '0');
}

function somarDias(iso, dias)
{
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + dias));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function diaDaSemana(iso)
{
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function isoValido(y, m, d)
{
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

function tirar(texto, re)
{
  const hit = re.exec(texto);
  if (!hit) return { hit: null, resto: texto };
  return { hit, resto: `${texto.slice(0, hit.index)} ${texto.slice(hit.index + hit[0].length)}` };
}

/** Data civil e hora no fuso da pessoa. */
export function agoraNoFuso(now, timeZone = 'America/Sao_Paulo')
{
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type)?.value ?? '00';
  return { hoje: `${get('year')}-${get('month')}-${get('day')}`, hora: `${get('hour')}:${get('minute')}` };
}

export function slugOrigem(raw)
{
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase().replace(/\s+/g, '-');
  return SLUG.test(s) ? s : null;
}

/** Data, hora, duração e link de um texto livre. `hoje` em YYYY-MM-DD. */
export function lerTexto(texto, hoje)
{
  let resto = String(texto || '').replace(/\s+/g, ' ').trim();
  let link = null;
  let linkKind = null;
  const url = tirar(resto, /https?:\/\/[^\s]+/i);
  if (url.hit)
  {
    link = url.hit[0].replace(/[),.;]+$/g, '');
    linkKind = /\.(png|jpe?g|webp|gif)(\?|$)/i.test(link) ? 'image' : 'link';
    resto = url.resto;
  }

  // valor em reais sai antes, para "10,30" não virar hora
  resto = tirar(resto, /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})\b/i).resto;

  let durationMin = null;
  const dur = tirar(resto, /\b(\d{1,3})\s*min\b/i);
  if (dur.hit && Number(dur.hit[1]) > 0 && Number(dur.hit[1]) <= 720)
  {
    durationMin = Number(dur.hit[1]);
    resto = dur.resto;
  }

  let time = null;
  const hm = tirar(resto, /\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const hSo = hm.hit ? null : tirar(resto, /\b([01]?\d|2[0-3])\s*h(?:\s*([0-5]\d))?\b/i);
  const horaHit = hm.hit ?? hSo?.hit ?? null;
  if (horaHit)
  {
    time = `${pad(Number(horaHit[1]))}:${pad(Number(horaHit[2] ?? 0))}`;
    resto = hm.hit ? hm.resto : hSo.resto;
  }
  if (!time)
  {
    for (const p of PERIODOS)
    {
      const found = tirar(resto, p.re);
      if (!found.hit) continue;
      time = p.time;
      resto = found.resto;
      break;
    }
  }

  let date = null;
  let como = null;
  const iso = tirar(resto, /\b(\d{4})-(\d{2})-(\d{2})\b/);
  const br = iso.hit ? null : tirar(resto, /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/);
  if (iso.hit)
  {
    date = isoValido(Number(iso.hit[1]), Number(iso.hit[2]), Number(iso.hit[3]));
    resto = iso.resto;
  }
  else if (br?.hit)
  {
    const d = Number(br.hit[1]);
    const m = Number(br.hit[2]);
    const ano = Number(hoje.slice(0, 4));
    if (br.hit[3]) date = isoValido(Number(br.hit[3]), m, d);
    else
    {
      date = isoValido(ano, m, d);
      if (date && date < somarDias(hoje, -60)) date = isoValido(ano + 1, m, d);
    }
    resto = br.resto;
  }
  if (date) como = date;

  if (!date)
  {
    for (const rel of RELATIVOS)
    {
      const found = tirar(resto, rel.re);
      if (!found.hit) continue;
      date = somarDias(hoje, rel.dias);
      como = rel.rotulo;
      resto = found.resto;
      break;
    }
  }

  if (!date)
  {
    const hojeDow = diaDaSemana(hoje);
    let melhor = 7;
    for (const dia of DIAS)
    {
      if (!dia.re.test(resto)) continue;
      const delta = (dia.dow - hojeDow + 7) % 7;
      if (delta < melhor) melhor = delta;
    }
    if (melhor < 7)
    {
      date = somarDias(hoje, melhor);
      como = 'dia da semana';
    }
  }

  let intervalDays = null;
  if (!DIAS.some((dia) => dia.re.test(resto)))
  {
    const cadaDias = tirar(resto, /(?:^|\s)a cada\s+(\d{1,3})\s*dias?(?=\s|$|[,.])/i);
    const deEmDias = cadaDias.hit ? null : tirar(resto, /(?:^|\s)de\s+(\d{1,3})\s+em\s+\1\s*dias?(?=\s|$|[,.])/i);
    const cadaSemanas = cadaDias.hit || deEmDias?.hit ? null : tirar(resto, /(?:^|\s)a cada\s+(\d{1,2})\s*semanas?(?=\s|$|[,.])/i);
    if (cadaDias.hit)
    {
      const n = Number(cadaDias.hit[1]);
      if (n >= 1 && n <= 365) intervalDays = n;
    }
    else if (deEmDias?.hit)
    {
      const n = Number(deEmDias.hit[1]);
      if (n >= 1 && n <= 365) intervalDays = n;
    }
    else if (cadaSemanas?.hit)
    {
      const w = Number(cadaSemanas.hit[1]);
      if (w >= 1 && w <= 52) intervalDays = w * 7;
    }
  }

  return { date, time, durationMin, link, linkKind, intervalDays, como };
}

/** due_at explícito: YYYY-MM-DD ou ISO com hora (convertido para o fuso da pessoa). */
export function lerDueAt(raw, timeZone = 'America/Sao_Paulo')
{
  if (typeof raw !== 'string' || !raw.trim()) return null;
  const s = raw.trim();
  const soData = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (soData)
  {
    const date = isoValido(Number(soData[1]), Number(soData[2]), Number(soData[3]));
    return date ? { date, time: null } : null;
  }
  const utcMeiaNoite = /^(\d{4}-\d{2}-\d{2})[T ]00:00(?::00(?:\.0+)?)?(?:Z|[+-]00(?::?00)?)$/i.exec(s);
  if (utcMeiaNoite) return { date: utcMeiaNoite[1], time: null };
  const semFuso = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(s);
  if (semFuso) return { date: semFuso[1], time: `${semFuso[2]}:${semFuso[3]}` === '00:00' ? null : `${semFuso[2]}:${semFuso[3]}` };
  const dt = new Date(s);
  if (Number.isNaN(dt.getTime())) return null;
  const local = agoraNoFuso(dt, timeZone);
  return { date: local.hoje, time: local.hora === '00:00' ? null : local.hora };
}

export function prioridadeNumero(raw)
{
  const n = Number(raw);
  if (n === 1 || n === 2 || n === 3) return n;
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'alta' || s === 'critica' || s === 'crítica' || s === 'urgente' || s === 'high' || s === 'urgent') return 1;
  if (s === 'baixa' || s === 'low') return 3;
  return 2;
}

const ABERTA = new Set(['aberta', 'aberto', 'pendente', 'reaberta', 'reaberto', 'open', 'reopen', 'reopened', 'todo']);

/** Só um status aberto explícito reabre a tarefa no upsert. Qualquer outro valor é ignorado. */
export function reabreTarefa(raw)
{
  return ABERTA.has(String(raw ?? '').trim().toLowerCase());
}

/** FNV-1a 32 bits, em hex. Estável entre execuções. */
export function hashCurto(texto)
{
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++)
  {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/**
 * Referência de idempotência, sempre com o source na frente para dois apps não colidirem.
 * Sem external_ref: mesmo título no mesmo dia é a mesma tarefa.
 */
export function referenciaEstavel(source, externalRef, titulo, date)
{
  const ref = typeof externalRef === 'string' || typeof externalRef === 'number' ? String(externalRef).trim() : '';
  if (ref) return `${source}:${ref.slice(0, 200)}`;
  const chave = `${String(titulo).trim().toLowerCase().replace(/\s+/g, ' ')}|${date ?? ''}`;
  return `${source}:t:${hashCurto(chave)}`;
}

/**
 * Item do contrato -> linha de tarefas_unificadas.
 * Devolve { ok: false, error } quando falta o essencial.
 */
export function normalizarEntradaExterna(item, { hoje, timeZone = 'America/Sao_Paulo' })
{
  const source = slugOrigem(item?.source ?? item?.origem);
  if (!source) return { ok: false, error: 'source inválido: use letras minúsculas, números, - ou _' };
  const titulo = String(item.title ?? item.titulo ?? '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!titulo) return { ok: false, error: 'title obrigatório' };
  const content = String(item.content ?? item.body ?? '').trim();

  const lido = lerTexto(`${titulo} ${content}`, hoje);
  const explicito = lerDueAt(item.due_at, timeZone);
  const date = explicito?.date ?? lido.date;
  const time = explicito ? explicito.time : lido.time;
  const duracao = Number.isFinite(Number(item.duration_min)) && Number(item.duration_min) > 0
    ? Math.min(720, Math.round(Number(item.duration_min)))
    : lido.durationMin;
  const url = typeof item.url === 'string' && /^https:\/\//i.test(item.url.trim()) ? item.url.trim() : lido.link;
  const imagem = url ? /\.(png|jpe?g|webp|gif)(\?|$)/i.test(url) : false;
  const prioridade = prioridadeNumero(item.priority ?? item.prioridade);

  const notas = [
    content,
    duracao ? `DUR:${duracao}` : '',
    url ? `${imagem ? 'IMG' : 'LINK'}:${url}` : '',
    lido.intervalDays ? `INTERVALO_DIAS:${lido.intervalDays}` : '',
  ].filter(Boolean).join('\n');

  return {
    ok: true,
    source,
    externalRef: referenciaEstavel(source, item.external_ref, titulo, date),
    row: {
      titulo,
      descricao: content || null,
      notas_locais: notas || null,
      snippet_100_char: (content || titulo).slice(0, 100),
      status: 'pendente',
      origem: source,
      prioridade: String(prioridade),
      score_urgencia: prioridade === 1 ? 80 : prioridade === 3 ? 30 : 50,
      data_vencimento: date ? (time ? `${date}T${time}:00` : date) : null,
      ...(duracao ? { estimativa_minutos: duracao } : {}),
    },
    porque: explicito ? 'due_at' : lido.como ? `texto: ${lido.como}` : 'sem data',
    // "amanhã" reenviado outro dia mudaria a data: no upsert só vale due_at ou data escrita por extenso
    dataFixa: Boolean(explicito) || /^\d{4}-\d{2}-\d{2}$/.test(lido.como ?? ''),
    reabrir: reabreTarefa(item.status),
  };
}

/** Um item ({ user_id, source, title, ... }) ou lote ({ user_id, source?, items[] }). */
export function itensDoCorpo(body)
{
  if (!body || typeof body !== 'object') return null;
  if (Array.isArray(body.items))
  {
    return body.items.map((item) => ({ ...item, source: item?.source ?? item?.origem ?? body.source }));
  }
  if (body.title || body.titulo) return [body];
  return null;
}
