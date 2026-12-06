# Stream Flow Pro — API para agentes

La cuenta administradora emite claves desde **Tokens y Suscripción → Acceso de agentes por API**. El cliente tiene que haberse registrado antes y tener una suscripción vigente. Cada clave pertenece a una sola cuenta; la cuenta administradora puede emitir una clave ligada a sí misma para sus agentes. No se autentica con ni revela la contraseña de acceso del cliente en Stream Flow Pro.

## Seguridad y alcance

- Copiá la clave al emitirla: se muestra una sola vez; el servidor conserva únicamente su SHA-256. Su vencimiento coincide exactamente con `subscriptionUntil` de la cuenta cliente; no se configura por separado. Si el cliente canjea otro token de suscripción, las claves activas se extienden automáticamente a la nueva fecha. Si vence la suscripción, la clave deja de autenticar, aunque no se haya revocado. El administrador también puede revocarla al instante.
- La clave queda ligada al usuario cliente indicado y no puede leer ni modificar datos de otro usuario. Una cuenta no administradora no puede emitir claves ni generar tokens de suscripción.
- El agente sí puede leer las credenciales de los servicios de streaming guardadas en los registros de cuenta asignados y gestionar los datos de esa cuenta. **No recibe la contraseña de inicio de sesión del cliente, sesiones, datos de administración ni claves/tokens de suscripción.**
- El acceso se bloquea en cuanto vence la suscripción asociada. Guardá la clave en el gestor de secretos del agente y nunca en código público, prompts compartidos o logs.

## Autenticación

En cada solicitud incluí `Authorization: Bearer <CLAVE_API>` y `Content-Type: application/json` cuando mandes JSON. Base URL de producción:

`https://stream-flow-api.tiendasshoficial.workers.dev`

## Endpoints

- `GET /api/agent/v1/data` — inventario completo de la cuenta vinculada (incluye credenciales de servicios), clientes, proveedores, ventas, plantillas, servicios personalizados, configuración y vigencia de suscripción.
- `GET|PUT|POST /api/agent/v1/settings` — consultar o guardar configuración propia.
- `GET /api/agent/v1/notifications/expirations` — resumen de vencimientos próximos.
- `GET /api/agent/v1/agent-keys` — lista solo claves ligadas a la cuenta actual; nunca expone secretos. `DELETE /api/agent/v1/agent-keys/{id}` revoca una clave propia. Solo una clave de la cuenta administradora puede crear otra mediante `POST /api/agent/v1/agent-keys`, y solo para destinos autorizados por el panel.
- Para una clave vinculada a la cuenta administradora: `GET /api/agent/v1/tokens`, `POST /api/agent/v1/tokens/generate` y `GET /api/agent/v1/tokens/audit-logs`. El código de cada token generado se muestra una sola vez; el API no devuelve luego el secreto. Estas operaciones administrativas no están disponibles con claves vinculadas a cuentas cliente.
- `GET|POST /api/agent/v1/providers` y `GET|PUT|DELETE /api/agent/v1/providers/{id}`
- `GET|POST /api/agent/v1/accounts` y `GET|PUT|DELETE /api/agent/v1/accounts/{id}`
- `GET|POST /api/agent/v1/customers` y `GET|PUT|DELETE /api/agent/v1/customers/{id}`
- `GET|POST /api/agent/v1/sales` y `GET|PUT|DELETE /api/agent/v1/sales/{id}`; `POST /api/agent/v1/sales/{id}/renew` renueva una venta según las reglas del panel.
- `GET|POST /api/agent/v1/templates` y `GET|PUT|DELETE /api/agent/v1/templates/{id}`
- `GET|POST /api/agent/v1/custom-services` y `GET|PUT|DELETE /api/agent/v1/custom-services/{id}` — el catálogo permite categorías streaming, TV digital, Internet y otros.

El cuerpo de creación/edición sigue el modelo de datos de la aplicación. El backend fuerza el `userId` de la cuenta vinculada y aplica las validaciones/reservas de inventario de ventas.

Para `platform: "Internet"`, `accounts` conserva los campos `accountEmail` (el username), `accountPassword`, `renewalDate` y `notes`, y además admite `internetDetails`: `customerName`, `username`, `whatsapp`, `expiresAt`, `subscriptionDays`, `appName`, `serverType`, `planType` (`prepago`/`abono`), `company` y `paymentStatus` (`paid`/`owes`/`partial`/`unpaid`). El Worker guarda estos campos dentro del registro de la cuenta, aislados por usuario.

## Ejemplo de lectura

```sh
curl 'https://stream-flow-api.tiendasshoficial.workers.dev/api/agent/v1/data' \
  -H 'Authorization: Bearer <CLAVE_API>'
```

Los endpoints de administración web de emisión/revocación siguen requiriendo sesión administradora; la API de agente solo permite gestionar claves dentro de la cuenta vinculada y aplica su rol.
