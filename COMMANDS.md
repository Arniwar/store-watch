# Operación de StoreWatch

Consulta el [README](README.md) para instalar y ejecutar la aplicación en local.

## Aplicación con integraciones reales

Comprueba la configuración y haz una copia de seguridad de la base de datos antes de aplicar migraciones. El servidor de producción puede contactar con las tiendas y enviar avisos reales.

| Comando | Resultado |
| --- | --- |
| `npm run dev` | Inicia Next.js en local sin consultas periódicas |
| `npx prisma migrate deploy` | Aplica las migraciones a la base configurada |
| `npm run build` | Compila la aplicación |
| `npm start` | Inicia el servidor de producción y activa el monitor si existe `CRON_SECRET` |

Usa un único planificador por base de datos. El planificador interno envía una petición POST autenticada cada minuto a `/api/watchdog`. Omite el ciclo si la petición anterior sigue en curso. El secreto se envía en la cabecera `Authorization` como token Bearer. Evita incluirlo en la URL o en registros.

Revisa los errores HTTP y los envíos sin confirmar antes de intervenir. Reenviar una notificación cuyo resultado se desconoce puede duplicar un aviso.

La [plantilla de systemd](storewatch.service) requiere una cuenta de servicio, la ruta absoluta del proyecto y un archivo de entorno privado. Los scripts de mantenimiento de Linux pueden instalar dependencias, aplicar migraciones y reiniciar el servicio. No son necesarios para trabajar en local.
