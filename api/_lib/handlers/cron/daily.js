// Cron diário único da Vercel (plano Hobby: 1x/dia) - Gmail e demo.
// Os avisos com hora (remédio, contas, tarefas, blocos, resumo) saem do tick, a cada 5 min.

import gmailSync from './gmail-sync.js';
import demoReset from './demo-reset.js';

function invokeHandler(handler, req)
{
  return new Promise((resolve, reject) =>
  {
    const res = {
      statusCode: 200,
      status(code)
      {
        this.statusCode = code;
        return this;
      },
      json(data)
      {
        resolve({ status: this.statusCode, data });
      },
      end()
      {
        resolve({ status: this.statusCode, data: null });
      },
    };

    Promise.resolve(handler(req, res)).catch(reject);
  });
}

export default async function handler(req, res)
{
  if (req.method !== 'GET' && req.method !== 'POST')
  {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const cronSecret = process.env.CRON_SECRET;
  const auth = req.headers.authorization || '';
  if (cronSecret && auth !== `Bearer ${cronSecret}`)
  {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const gmail = await invokeHandler(gmailSync, req);
  const demo = await invokeHandler(demoReset, req);

  return res.status(200).json({
    status: 'ok',
    gmail: gmail.data,
    demo: demo.data,
  });
}
