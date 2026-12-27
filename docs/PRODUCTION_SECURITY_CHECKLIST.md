# AURA — configuración de seguridad previa al lanzamiento

## Netlify
1. Mantener `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como variables públicas de configuración. La anon key no es un secreto; nunca usar la service-role key en variables `VITE_*`.
2. Mantener `GEMINI_API_KEY` como variable exclusivamente server-side, sin prefijo `VITE_`.
3. Configurar `SUPABASE_SERVICE_ROLE_KEY` en Netlify como secreto exclusivamente server-side. Nunca usarlo en `VITE_*`, el frontend ni Git. La función de límite por IP solo acepta llamadas con este rol.
4. Crear `IP_RATE_LIMIT_SECRET` con un secreto aleatorio largo (32 bytes o más). Guardarlo en el administrador de variables de Netlify, no en Git ni en el frontend.
5. No configurar `VITE_API_URL` para producción si la API de traducción usa la redirección relativa definida en `netlify.toml`.
6. Verificar en Deploy Preview que CSP, OAuth de Google, Supabase Auth, cargas de archivos y funciones sigan funcionando. La CSP debe ajustarse explícitamente si se agrega un proveedor externo legítimo.

## Supabase — obligatorio antes de publicar
1. Ejecutar `supabase/migrations/202612270001_ip_rate_limit.sql` una sola vez.
2. Ejecutar `supabase/migrations/202612270002_diagnosis_versions_owner_guard.sql` para impedir que una versión quede asociada a un diagnóstico de otro usuario.
3. Ejecutar `supabase/migrations/202612270003_secure_server_side_user_rate_limit.sql` para mover el límite por usuario al backend confiable y reducir permisos directos.
4. Ejecutar `supabase/migrations/202612270004_schedule_rate_limit_cleanup.sql` para purgar metadatos de rate limit con más de 48 horas.
5. Ejecutar `supabase/migrations/202612270005_enforce_related_record_ownership.sql` para impedir asociaciones entre recursos de distintos usuarios.
6. Ejecutar `supabase/migrations/202612270006_cascade_user_data_deletion.sql` para que la eliminación de Auth borre proyectos y diagnósticos relacionados.
7. Ejecutar `docs/SUPABASE_SECURITY_AUDIT.sql` y conservar los resultados.
8. Confirmar que las tablas `clients`, `data_analyses`, `diagnoses`, `diagnosis_versions` y `projects` mantienen RLS y políticas de propietario. Las columnas de propietario conocidas son `owner_id`, salvo `data_analyses.user_id`.
9. Revisar cada bucket de Storage: privado por defecto, acceso limitado al propietario, tipos MIME y tamaño restringidos. No crear políticas amplias con `using (true)`.
10. Revisar cada función `SECURITY DEFINER`: `search_path` fijado, validación de `auth.uid()`, permisos EXECUTE mínimos y ausencia de acceso anónimo salvo necesidad documentada.
11. Deshabilitar el acceso anónimo de Auth si no es parte del producto. Mantener verificación de correo cuando se habiliten cuentas por email.
12. Configurar límites de Auth en el Dashboard y CAPTCHA para los flujos compatibles si se habilita autenticación por email/contraseña o recuperación. La app actual usa Google OAuth; no afirmar que CAPTCHA protege ese flujo si el proveedor/SDK no lo aplica.
13. Probar aislamiento con dos cuentas reales: una no debe poder leer, editar, borrar ni asociar recursos de la otra.

## Auth y contraseñas
1. En Authentication → Settings / Password Security, habilitar leaked password protection si el plan lo permite; configurar longitud mínima robusta (al menos 8, recomendado 12+) y reglas de complejidad.

## Retención y privacidad
1. Completar y publicar política de privacidad y términos con datos del responsable y contacto real.
2. Confirmar términos, regiones, subprocesadores y retención de Supabase, Netlify y Google Gemini.
3. Verificar que el job `aura-rate-limit-cleanup` esté activo y que sus ejecuciones diarias finalicen correctamente.
4. Verificar el flujo implementado de exportación JSON y eliminación de cuenta, incluidas las tablas relacionadas, y documentar el tratamiento de logs/backups de los proveedores.
5. Configurar logs sin prompts, archivos, tokens ni datos de clientes; revisar y limitar la retención del proveedor.

## Validación técnica
- GitHub Actions debe aprobar build frontend, tests serverless y tests FastAPI.
- Netlify Deploy Preview debe procesar una regla de redirección y una regla de headers.
- Verificar 401 sin sesión, 401 con token inválido, 429 por usuario, 429 por IP y 503 si falla el control de límites.
- Confirmar que el intento bloqueado no genera ninguna llamada a Gemini.
- Hacer prueba de carga razonable y revisión de seguridad independiente antes de uso con datos reales.

**No publicar** si falla una migración, faltan variables, falla RLS, se detecta un bucket público no intencional o no se puede demostrar el aislamiento entre usuarios.
