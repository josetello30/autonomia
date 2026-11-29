-- Pagos con Izipay (modo prueba): reemplaza la compra simulada (P3-63).
--
-- La licencia (fila en purchases) ya no la crea la landing: la crea la Edge Function izipay-ipn
-- cuando Izipay notifica un pago PAID con firma válida. La función usa la clave service_role, que
-- solo existe como secreto dentro de la Edge Function (nunca en Next.js ni en Vercel).
--
-- No cambia activate_device ni las políticas RLS: la app de escritorio sigue igual.

-- ---------------------------------------------------------------------------------------------
-- purchases: compras no simuladas, proveedor e identificador del pago
-- ---------------------------------------------------------------------------------------------
alter table public.purchases drop constraint if exists purchases_simulated_check;
alter table public.purchases alter column simulated set default false;

-- Las compras simuladas que ya existen quedan con provider = 'simulated'.
alter table public.purchases
  add column provider text not null default 'simulated'
    check (provider in ('simulated', 'izipay'));
alter table public.purchases alter column provider drop default;

-- Identificador de la transacción de Izipay. UNIQUE: una notificación repetida no crea otra compra.
alter table public.purchases add column payment_id text unique
  check (payment_id is null or char_length(payment_id) between 1 and 64);

alter table public.purchases add constraint purchases_provider_consistente check (
  (provider = 'simulated' and simulated and payment_id is null)
  or (provider = 'izipay' and not simulated and payment_id is not null)
);

comment on table public.purchases is
  'Licencia de GestIA: S/ 39, una por cuenta. provider = izipay (pago) o simulated (antiguas). Sin datos de tarjeta.';
comment on column public.purchases.payment_id is
  'transactionId de Izipay (SDK web, viene firmado en payloadHttp). Único: hace idempotente la IPN.';

-- ---------------------------------------------------------------------------------------------
-- Registro del pago (solo la Edge Function, con service_role)
-- ---------------------------------------------------------------------------------------------
create function public.record_izipay_purchase(p_user_id uuid, p_payment_id text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  inserted integer;
begin
  if p_user_id is null or p_payment_id is null or p_payment_id = '' then
    raise exception 'Faltan datos del pago' using errcode = '22023';
  end if;
  if not exists (select 1 from auth.users where id = p_user_id) then
    return 'cuenta_inexistente';
  end if;

  -- Sin destino en ON CONFLICT: ignora tanto el pago repetido (payment_id) como la cuenta que ya
  -- tiene licencia (user_id). Nunca crea dos compras.
  insert into public.purchases (user_id, simulated, provider, payment_id)
  values (p_user_id, false, 'izipay', p_payment_id)
  on conflict do nothing;
  get diagnostics inserted = row_count;

  if inserted = 1 then
    return 'creada';
  elsif exists (select 1 from public.purchases where payment_id = p_payment_id) then
    return 'repetida';
  else
    return 'ya_tenia_licencia';
  end if;
end;
$$;

comment on function public.record_izipay_purchase(uuid, text) is
  'Crea la licencia de un pago Izipay verificado por la IPN. Idempotente. Solo service_role.';

revoke all on function public.record_izipay_purchase(uuid, text) from public, anon, authenticated;
grant execute on function public.record_izipay_purchase(uuid, text) to service_role;

-- ---------------------------------------------------------------------------------------------
-- La compra simulada deja de estar disponible para las cuentas
-- ---------------------------------------------------------------------------------------------
revoke execute on function public.simulate_purchase() from authenticated;
