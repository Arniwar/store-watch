# StoreWatch

StoreWatch sigue los cambios de versión de aplicaciones de **Google Play y App Store**. Cuando detecta una versión diferente, registra un aviso por dispositivo y consulta la tienda con más frecuencia durante una hora. Si la versión se mantiene estable, vuelve a comprobarla cada seis horas.

**TypeScript · Next.js 16 · React 19 · Prisma 6 · SQLite · Web Push**

![Panel de StoreWatch con aplicaciones de Google Play y App Store, sus versiones y las próximas consultas](docs/panel.png)

## Ejecutar en local

Necesitas **Node.js 24**, npm y conexión a Internet para consultar las tiendas. Puedes registrarte y seguir aplicaciones sin claves de Google, Apple ni Web Push. Los datos se guardan en SQLite en tu equipo.

### 1. Instala las dependencias

Abre una terminal en la carpeta que contiene `package.json` y ejecuta estos comandos. Funcionan en PowerShell, macOS y Linux.

```sh
npm ci
npx prisma generate
```

### 2. Crea la configuración local

Solo en una instalación nueva, ejecuta el siguiente comando. Copia la plantilla a `.env` y genera un secreto de sesión aleatorio sin mostrarlo en la terminal. Si ya tienes un archivo `.env`, conserva tu configuración y pasa al siguiente paso.

```sh
node -e "const fs=require('node:fs');const key=require('node:crypto').randomBytes(32).toString('hex');fs.writeFileSync('.env',fs.readFileSync('.env.example','utf8').replace(/^NEXTAUTH_SECRET=.*$/m,'NEXTAUTH_SECRET='+key),{flag:'wx'})"
```

### 3. Prepara SQLite y arranca el servidor

El primer comando crea el archivo si falta y conserva su contenido si existe. Evita un error de Prisma en Windows al migrar una base nueva. Si cambiaste `DATABASE_URL`, ajusta la ruta. Si actualizas una instalación anterior, haz una copia de seguridad antes de migrar.

```sh
node -e "require('node:fs').appendFileSync('prisma/local.db', '')"
npx prisma migrate deploy
npm run dev
```

Abre [StoreWatch en localhost:3069](http://localhost:3069). Para detener el servidor pulsa Ctrl+C. En los siguientes arranques basta con ejecutar `npm run dev`.

### 4. Sigue tu primera aplicación

1. Crea una cuenta local con una contraseña de al menos diez caracteres e inicia sesión.
2. Pulsa **Buscar apps** y selecciona Google Play o App Store.
3. Busca por nombre o desarrollador. Para ir directamente a una ficha, elige **Paquete o ID de la app** y prueba con `org.mozilla.firefox` en Google Play o `324684580` en App Store.
4. Pulsa **Seguir**. En **Mis aplicaciones** verás la versión, la fecha de publicación y la programación de consultas.
5. Pulsa **Comprobar ahora** para volver a consultar la tienda.

![Búsqueda de Spotify por nombre en App Store y resultados con el botón Seguir](docs/busqueda.png)

**En desarrollo las consultas son manuales.** El panel muestra la próxima consulta prevista, pero `npm run dev` no ejecuta el planificador. Para automatizar las consultas, configura un `CRON_SECRET` independiente, ejecuta `npm run build` y después `npm start`. Consulta la [guía de operación](COMMANDS.md) antes de activar el servicio. Los avisos Web Push requieren claves VAPID y permiso del navegador.

## Cómo funciona

```mermaid
flowchart LR
  A[Buscar y seguir] --> B[(SQLite)]
  C[Planificador] --> D[Monitor]
  E[Consulta manual] --> D
  D --> F[Adaptador de tienda]
  F --> D
  D -->|Versión y avisos en una transacción| B
  B --> G[Procesador de avisos]
  G --> H[Web Push]
  G -->|Resultado por suscripción| B
```

### Cuándo volver a consultar

La primera versión válida sirve de referencia. El monitor guarda por separado la fecha publicada por la tienda, el momento de detección, el último intento y la última consulta correcta. Si la tienda falla, el tiempo entre reintentos aumenta de cinco minutos a una hora como máximo.

| Hora | Resultado | Próxima consulta |
| --- | --- | --- |
| 10:00 | Se detecta la versión 2.5.0 | 10:05 |
| 10:05 | Sin cambios | 10:10 |
| 10:55 | Sin cambios | 11:00 |
| 11:00 | Termina la hora de seguimiento rápido | 17:00 |

Si llega otra versión a las 10:30, la ventana se prolonga hasta las 11:30. Las consultas intermedias no reinician el plazo. También puedes activar el modo rápido manualmente.

### Cómo se evitan avisos duplicados

El monitor guarda la versión y los avisos pendientes en una única transacción. Una clave única identifica cada combinación de seguimiento, suscripción y versión. Antes de enviar, un proceso reserva el aviso mediante una actualización condicional.

- La aceptación por el proveedor no garantiza la recepción en el dispositivo.
- Ante un HTTP 429 o un error 5xx se permiten dos reintentos, tras cinco y diez minutos respectivamente.
- Una suscripción caducada se elimina junto con sus registros de envío.
- Si falta la respuesta del proveedor o el proceso se interrumpe durante el envío, el resultado queda sin confirmar. Requiere revisión para evitar repetir un aviso que quizá se aceptó.

La deduplicación también se aplica si una tienda vuelve a publicar una versión anterior para la que ya se registró un aviso.

## Pruebas y compilación

```sh
npm run lint
npm test
npm run build
```

Las [pruebas](tests) utilizan el ejecutor de Node, Prisma, SQLite temporal, relojes controlados y respuestas simuladas. El [flujo de integración continua](.github/workflows/checks.yml) reproduce estas comprobaciones sin credenciales de servicios externos.

## Configuración

La [plantilla de entorno](.env.example) incluye los valores locales y deja vacías las credenciales opcionales. Mantén `.env` fuera de Git.

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Archivo SQLite relativo al esquema de Prisma, por ejemplo `file:./local.db` |
| `NEXTAUTH_URL`, `NEXTAUTH_SECRET` | URL de la aplicación y secreto privado de sesión |
| `PORT` | Puerto del servidor. Por defecto, 3069 |
| `CRON_SECRET` | Secreto independiente para autorizar el monitor. Si está vacío, el proceso periódico y su ruta HTTP quedan desactivados |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | Clave pública del navegador necesaria al compilar con avisos activados |
| `VAPID_PRIVATE_KEY`, `VAPID_CONTACT_EMAIL` | Clave privada y correo de contacto para Web Push |
| `SSL_KEY_PATH`, `SSL_CERT_PATH` | Archivos TLS opcionales. Con HTTPS, el monitor interno requiere un certificado de confianza para localhost |

## Alcance y limitaciones

- El planificador revisa las tareas pendientes cada minuto y procesa las aplicaciones en serie. Está pensado para una instancia pequeña.
- Se comparan cadenas de versión de las tiendas españolas. Los despliegues graduales y las reversiones pueden producir diferencias. El filtro por desarrollador se aplica a cada página de resultados.
- Google Play usa [google-play-scraper](https://github.com/facundoolano/google-play-scraper) y una búsqueda web alternativa. Para iOS se utiliza la [API de búsqueda de Apple](https://performance-partners.apple.com/search-api). Las respuestas y los formatos pueden cambiar.
- Los límites de frecuencia de autenticación son locales al proceso. Antes de desplegar un servicio público, revisa las condiciones de los proveedores, la protección de datos, los límites de tráfico y las dependencias.
- El archivo `package.json` fija tres dependencias indirectas mediante `overrides`. Al actualizar Prisma o el adaptador de Google Play, revisa si siguen siendo necesarias y repite las pruebas.
