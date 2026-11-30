# Base de datos (Supabase)

Un solo proyecto de Supabase para la landing y la app de escritorio: la misma cuenta sirve en ambas.

| Objeto | Para qué |
| --- | --- |
| `purchases` | Compra de S/ 39 (una por cuenta). Es la licencia. `provider` = `izipay` (con `payment_id` único) o `simulated` (las antiguas). Sin datos de tarjeta. |
| `devices` | Equipos donde la app activó la licencia (máximo 3). Solo se guarda un hash SHA-256 del equipo. |
| `simulate_purchase()` | Compra simulada antigua. Desde `20261129120000_pagos_izipay.sql` ya no la puede ejecutar `authenticated`. |
| `record_izipay_purchase(user_id, payment_id)` | Solo `service_role`: la llama la Edge Function `izipay-ipn` tras verificar el pago. Idempotente. |
| `activate_device(hash, etiqueta)` | La app la llama al iniciar sesión y, como mucho, cada 30 días. |

## Seguridad

- RLS activado: cada cuenta solo ve sus filas. Nadie escribe directo en las tablas; las funciones
  `SECURITY DEFINER` solo actúan sobre `auth.uid()` (el aviso 0029 del asesor de Supabase es intencional).
- `anon` no puede llamar a las funciones ni leer las tablas.
- La clave `service_role` **no** está en el código, ni en la app, ni en Vercel: solo la usa la Edge
  Function `izipay-ipn`, que la recibe como variable de entorno de Supabase. La landing y la app solo
  usan la clave publicable.

## Pagos con Izipay (modo prueba)

Se usa el SDK web de Izipay («nuevo botón de pagos», https://developers.izipay.pe/web-core/).

1. La landing pide un token de sesión (`/security/v1/Token/Generate`) y muestra el formulario
   embebido con el `user_id` como `merchantBuyerId` y la URL de la IPN como `urlIPN`.
2. Izipay llama a la IPN `functions/izipay-ipn`. La función verifica la `signature`
   (HMAC-SHA256 en base64 de `payloadHttp` con la clave Hash), exige `code = 00`, 39.00 PEN, el
   código de comercio y el `merchantBuyerId`, y llama a `record_izipay_purchase`. Una notificación
   repetida no crea otra compra.
3. Al terminar el formulario, la landing verifica la misma firma en el servidor y, si el pago está
   aprobado, reenvía `payloadHttp` y `signature` a `izipay-ipn` (el sandbox de Izipay no siempre
   envía la IPN). La función vuelve a verificar la firma; la landing no crea la licencia ni tiene la
   `service_role`. Si después llega también la IPN de Izipay, no se crea otra compra.

## Aplicar las migraciones

Ya están aplicadas en el proyecto. En otro proyecto: SQL Editor → pegar cada archivo de
`migrations/` en orden, o `supabase db push` con la CLI.

## El instalador

Pesa unos 125 MB y el plan gratuito de Storage acepta archivos de hasta 50 MB, así que sigue en
GitHub Releases. La landing solo muestra el botón de descarga a cuentas con compra, y la licencia
de verdad la exige la app al iniciar sesión.
