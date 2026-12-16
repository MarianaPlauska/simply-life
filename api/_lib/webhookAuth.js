import crypto from 'crypto';

/** bodyRaw pode ser um texto ou uma lista (corpo cru e JSON compacto): basta um bater. */
export function verifyWebhookSignature(bodyRaw, signatureHeader, secret)
{
  if (!secret || !signatureHeader) return false;

  const provided = String(signatureHeader).replace(/^sha256=/i, '').trim();
  const corpos = [...new Set([].concat(bodyRaw).filter((b) => typeof b === 'string'))];

  return corpos.some((corpo) =>
  {
    const expected = crypto.createHmac('sha256', secret).update(corpo).digest('hex');
    try
    {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
    }
    catch
    {
      return false;
    }
  });
}
