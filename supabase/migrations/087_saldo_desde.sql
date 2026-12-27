-- Saldo da conta corrente ancorado numa data.
-- saldo_inicial passa a valer "no começo de saldo_desde": o saldo mostrado é ele mais os
-- lançamentos de saldo_desde até hoje. Antes o app somava só os últimos 240 lançamentos
-- baixados, e cada gasto novo empurrava um antigo para fora da conta (o saldo subia sozinho).
ALTER TABLE public.fin_conta_corrente
  ADD COLUMN IF NOT EXISTS saldo_desde DATE;
