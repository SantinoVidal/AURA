# AURA — privacidad, seguridad y retención de datos

## Alcance y estado
Este documento define una política técnica inicial para AURA. No sustituye una política legal publicada ni una revisión profesional conforme a la Ley 25.326 de Argentina y las normas aplicables. Antes de abrir el servicio a terceros, completar la identidad del responsable, domicilio/canal de contacto, proveedores, transferencias internacionales y mecanismo de ejercicio de derechos.

## Datos tratados
AURA puede procesar:
- Datos de cuenta administrados por Supabase Auth.
- Datos de clientes, proyectos, diagnósticos, versiones e historial que el usuario decide guardar.
- Archivos o muestras que el usuario carga para análisis.
- Contenido enviado a Google Gemini para generar resultados, únicamente cuando el usuario ejecuta una función de IA y confirma previamente el aviso de transferencia mostrado en el módulo de análisis. Se envían como máximo las primeras 100 filas y los perfiles de columnas; no se envía el archivo completo.
- Metadatos técnicos mínimos de seguridad (identificador de usuario, hash HMAC de IP, contador y ventana de rate limit).

No enviar contraseñas, claves API ni secretos en formularios o archivos. No utilizar datos personales sensibles salvo que exista una necesidad legítima, base legal y controles específicos.

## Finalidad y minimización
Los datos se usan para autenticar al usuario, prestar las funciones de AURA, guardar el trabajo solicitado, prevenir abuso, mantener la seguridad y diagnosticar fallos. Enviar a proveedores externos solamente el contenido necesario para completar la operación solicitada. No incluir tokens de sesión ni claves secretas en prompts.

## Proveedores y transferencias
- Supabase: autenticación, base de datos y persistencia.
- Netlify: alojamiento y ejecución de funciones.
- Google Gemini: procesamiento de texto/datos enviado para las funciones de IA.
Verificar y documentar las condiciones contractuales, regiones de procesamiento, retención, subprocesadores y transferencias internacionales de cada proveedor antes de comercializar AURA.

## Retención propuesta
La retención debe configurarse y comunicarse antes del lanzamiento:
- Datos operativos guardados por el usuario (clientes, proyectos, diagnósticos y análisis): mientras la cuenta esté activa o hasta que el usuario los elimine; establecer un período de eliminación posterior al cierre de cuenta.
- Metadatos de límites por usuario y hashes HMAC de IP: purga automática diaria de registros con más de 48 horas (pg_cron, 03:17 UTC).
- Logs técnicos: evitar contenido de archivos, prompts, tokens o respuestas completas; definir un máximo de 30 días en el proveedor.
- Backups: sujetarse al ciclo de expiración del proveedor y documentarse.
Al guardar un análisis, la aplicación conserva en Supabase el resultado, los perfiles y una muestra de hasta 100 filas. El usuario puede revisar y eliminar cada elemento desde su historial. La sección «Privacidad y cuenta» permite exportar en JSON, con paginación, los registros propios de clientes, proyectos, diagnósticos, versiones y análisis. También permite solicitar el cierre de cuenta con confirmación explícita y autenticación reciente; el borrado de Auth elimina en cascada los registros relacionados. No hay buckets de Storage configurados. El job programado purga hashes HMAC de IP y contadores de rate limit antiguos; no elimina datos empresariales por antigüedad.

## Derechos y solicitudes
La sección de privacidad permite acceso mediante exportación y eliminación de cuenta/datos asociados. La rectificación y actualización se realizan desde las funciones de gestión disponibles en la aplicación. Las solicitudes relativas a logs y backups del proveedor deben tramitarse según sus políticas y condiciones contractuales.

## Seguridad
- HTTPS y cabeceras de seguridad en el sitio.
- Claves Gemini solo en variables de entorno del backend.
- Supabase anon key solo en frontend; su seguridad depende de RLS.
- Verificación de sesión en las funciones de IA.
- Límites por usuario y por IP antes de llamar a Gemini. El RPC nuevo de usuario acepta únicamente llamadas del rol de servicio; una función de compatibilidad temporal conserva el límite fijo 10/600 para la versión de producción anterior.
- No almacenar direcciones IP sin procesar: se guarda HMAC-SHA256 con secreto del servidor.
- La eliminación de cuenta requiere sesión autenticada recientemente, confirmación explícita y límite de cinco solicitudes por IP/hora.
- La eliminación de Auth invalida la renovación de sesión; los JWT ya emitidos pueden permanecer válidos hasta su vencimiento, según el modelo de sesiones de Supabase.
- Respuestas de IA y datos privados con Cache-Control: no-store.
- Revisar periódicamente RLS, grants, RPC SECURITY DEFINER y políticas de Storage con el script de auditoría.

## Incidentes
Ante sospecha de exposición: revocar/rotar secretos afectados, bloquear la ruta o función comprometida, preservar logs mínimos, evaluar alcance y obligaciones de notificación, informar a usuarios afectados cuando corresponda y documentar medidas correctivas.

## Pendientes antes de lanzamiento público
1. Completar los datos legales del responsable y publicar política/terminos.
2. Confirmar regiones, acuerdos y retención de Supabase, Netlify y Google.
3. Ejecutar el SQL de auditoría y revisar buckets/policies/grants.
4. Verificar el flujo de exportación y eliminación en un entorno de prueba, incluyendo la autenticación reciente y la cascada.
5. Verificar periódicamente la ejecución del job de limpieza de metadatos de rate limit (48 h).
6. Realizar prueba de aislamiento entre dos usuarios y revisión de seguridad independiente.
