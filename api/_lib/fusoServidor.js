// A Vercel roda em UTC. Quem usa getHours()/getDate() para regra de horário precisa da hora de São Paulo.

const TZ = 'America/Sao_Paulo';

function partes(now)
{
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now).map((x) => [x.type, x.value]),
  );
  return {
    y: Number(p.year),
    m: Number(p.month),
    d: Number(p.day),
    h: Number(p.hour),
    mi: Number(p.minute),
    s: Number(p.second),
  };
}

/** Hora (0-23) em São Paulo. */
export function horaEmSaoPaulo(now = new Date())
{
  return partes(now).h;
}

/**
 * Date cujos campos locais (getHours, getDate, getDay) são os de São Paulo.
 * Só para cálculo de calendário; não compare com instantes reais (Date.now()).
 */
export function relogioDeSaoPaulo(now = new Date())
{
  const { y, m, d, h, mi, s } = partes(now);
  return new Date(y, m - 1, d, h, mi, s);
}

/** "YYYY-MM-DDTHH:MM" em São Paulo, mesmo formato das linhas AVISO: das tarefas. */
export function minutoEmSaoPaulo(now = new Date())
{
  const { y, m, d, h, mi } = partes(now);
  const pad = (n) => String(n).padStart(2, '0');
  return `${y}-${pad(m)}-${pad(d)}T${pad(h)}:${pad(mi)}`;
}
