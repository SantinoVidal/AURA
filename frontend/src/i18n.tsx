import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Language = 'es' | 'en';

const messages = {
  es: {
    'language.label': 'Idioma de la aplicación',
    'language.spanish': 'Español',
    'language.english': 'Inglés',
    'nav.consulting': 'Consultoría', 'nav.home': 'Inicio', 'nav.diagnostics': 'Diagnósticos',
    'nav.approved': 'Cartera de aprobados', 'nav.portfolio': 'Cartera', 'nav.clients': 'Clientes',
    'nav.projects': 'Proyectos', 'nav.intelligence': 'Inteligencia', 'nav.analysis': 'Datos y análisis',
    'nav.account': 'Privacidad y cuenta', 'nav.signOut': 'Cerrar sesión', 'nav.main': 'Navegación principal',
    'nav.skip': 'Saltar al contenido', 'nav.openMenu': 'Abrir menú', 'nav.closeMenu': 'Cerrar menú',
    'nav.goHome': 'Ir al inicio de AURA',
    'login.security': 'SEGURIDAD DE LA CUENTA', 'login.workspace': 'TU ESPACIO DE TRABAJO',
    'login.title': 'Ingresá a AURA', 'login.description': 'Accedé a tus diagnósticos, clientes y análisis con tu cuenta de Google.',
    'login.google': 'Continuar con Google', 'login.notice': 'Por ahora, el acceso está disponible exclusivamente con Google. Estamos preparando otras formas de ingreso.',
    'login.footnote': 'Acceso protegido por Supabase. Tus datos permanecen asociados a tu cuenta.',
    'login.story': 'Del problema de negocio a una decisión con fundamento.',
    'login.diagnostics': 'Diagnósticos con revisión y aprobación del consultor',
    'login.files': 'Calidad y exploración de archivos CSV y Excel',
    'login.privacy': 'Tus datos asociados a tu propia cuenta',
    'login.tagline': 'Business Intelligence para consultores',
    'login.resetTitle': 'Actualizá tu contraseña',
    'login.resetDescription': 'Podés guardar una nueva contraseña para tu cuenta. El acceso con correo y contraseña está temporalmente deshabilitado.',
    'login.newPassword': 'Nueva contraseña', 'login.repeatPassword': 'Repetí la contraseña',
    'login.passwordPlaceholder': 'Al menos 8 caracteres', 'login.repeatPlaceholder': 'Volvé a escribirla',
    'login.savePassword': 'Guardar contraseña', 'login.back': 'Volver al inicio de sesión',
    'login.passwordLength': 'La contraseña debe tener al menos 8 caracteres.',
    'login.passwordMismatch': 'Las contraseñas no coinciden.',
    'login.passwordUpdated': 'Tu contraseña se actualizó. El acceso con correo y contraseña está temporalmente deshabilitado; ingresá con Google.',
    'login.passwordHidden': 'Ocultar contraseña', 'login.passwordShown': 'Mostrar contraseña',
    'login.genericError': 'No pudimos completar la solicitud. Intentá nuevamente.',
    'login.googleError': 'No pudimos iniciar sesión con Google.', 'login.passwordError': 'No pudimos actualizar la contraseña.'
  },
  en: {
    'language.label': 'Application language',
    'language.spanish': 'Spanish',
    'language.english': 'English',
    'nav.consulting': 'Consulting', 'nav.home': 'Home', 'nav.diagnostics': 'Diagnostics',
    'nav.approved': 'Approved portfolio', 'nav.portfolio': 'Portfolio', 'nav.clients': 'Clients',
    'nav.projects': 'Projects', 'nav.intelligence': 'Intelligence', 'nav.analysis': 'Data & analysis',
    'nav.account': 'Privacy & account', 'nav.signOut': 'Sign out', 'nav.main': 'Main navigation',
    'nav.skip': 'Skip to content', 'nav.openMenu': 'Open menu', 'nav.closeMenu': 'Close menu',
    'nav.goHome': 'Go to AURA home',
    'login.security': 'ACCOUNT SECURITY', 'login.workspace': 'YOUR WORKSPACE',
    'login.title': 'Sign in to AURA', 'login.description': 'Access your diagnostics, clients, and analysis with your Google account.',
    'login.google': 'Continue with Google', 'login.notice': 'For now, access is available exclusively through Google. We are preparing other sign-in options.',
    'login.footnote': 'Access protected by Supabase. Your data remains associated with your account.',
    'login.story': 'From a business problem to an evidence-based decision.',
    'login.diagnostics': 'Diagnostics reviewed and approved by the consultant',
    'login.files': 'CSV and Excel file quality checks and exploration',
    'login.privacy': 'Your data associated with your own account',
    'login.tagline': 'Business Intelligence for consultants',
    'login.resetTitle': 'Update your password',
    'login.resetDescription': 'You can save a new password for your account. Email and password sign-in is temporarily disabled.',
    'login.newPassword': 'New password', 'login.repeatPassword': 'Confirm password',
    'login.passwordPlaceholder': 'At least 8 characters', 'login.repeatPlaceholder': 'Enter it again',
    'login.savePassword': 'Save password', 'login.back': 'Back to sign in',
    'login.passwordLength': 'Your password must contain at least 8 characters.',
    'login.passwordMismatch': 'The passwords do not match.',
    'login.passwordUpdated': 'Your password was updated. Email and password sign-in is temporarily disabled; sign in with Google.',
    'login.passwordHidden': 'Hide password', 'login.passwordShown': 'Show password',
    'login.genericError': 'We could not complete the request. Please try again.',
    'login.googleError': 'We could not sign in with Google.', 'login.passwordError': 'We could not update your password.'
  }
} as const;

const englishText: Record<string, string> = {
  'Clientes':'Clients','Proyectos':'Projects','Diagnósticos':'Diagnostics','Cartera de aprobados':'Approved portfolio',
  'Datos y análisis':'Data & analysis','Privacidad y cuenta':'Privacy & account','Nuevo diagnóstico':'New diagnosis',
  'Nuevo cliente':'New client','Nuevo proyecto':'New project','Buscar':'Search','Estado':'Status','Todos':'All',
  'Cliente':'Client','Proyecto':'Project','Empresa':'Company','Contacto':'Contact','Acciones':'Actions',
  'Sin cliente':'No client','Sin proyecto':'No project','Sin correo':'No email','Sin fecha':'No date',
  'Sin resultados':'No results','Cancelar':'Cancel','Guardar':'Save','Eliminar':'Delete','Editar':'Edit',
  'Aprobar':'Approve','Pendiente':'Pending','Aprobado':'Approved','Correcciones solicitadas':'Corrections requested',
  'Editado, pendiente':'Edited, pending','Activo':'Active','Finalizado':'Completed','Archivado':'Archived',
  'Cargando':'Loading','Reintentar':'Try again','Notas':'Notes','Descripción':'Description',
  'Vista previa':'Preview','Calidad':'Quality','Estadísticas':'Statistics','Análisis IA':'AI analysis',
  'Archivo actual':'Current file','Historial':'History','Cargar otro archivo':'Upload another file',
  'Historial de análisis':'Analysis history','Actualizar':'Refresh','Abrir':'Open',
  'Seleccioná o arrastrá un archivo':'Select or drag a file','Quitar':'Remove','Explorador de datos':'Data explorer',
  'Fila':'Row','Vacío':'Empty','Análisis asistido por Gemini':'Gemini-assisted analysis',
  'Ejecutar análisis':'Run analysis','Analizando':'Analyzing','Guardar en el historial':'Save to history',
  'Nombre del análisis':'Analysis name','Informe':'Report','Filas':'Rows','Columnas':'Columns',
  'Valores faltantes':'Missing values','Duplicados exactos':'Exact duplicates',
  'Completitud por columna':'Completeness by column','Hallazgos y validación automática':'Findings and automatic validation',
  'Resumen ejecutivo':'Executive summary','Hallazgos principales':'Key findings','Recomendaciones':'Recommendations',
  'Patrones identificados':'Identified patterns','Anomalías detectadas':'Detected anomalies',
  'Calidad de los datos':'Data quality','Oportunidades':'Opportunities','Limitaciones':'Limitations',
  'Próximos pasos':'Next steps','Prioridad alta':'High priority','Revisar':'Review','Informativo':'Informational',
  'Filas afectadas':'Affected rows','No identificadas':'Not identified','Evidencia':'Evidence',
  'Impacto':'Impact','Acción recomendada':'Recommended action','Mínimo':'Minimum','Máximo':'Maximum',
  'Promedio':'Average','Mediana':'Median','Suma':'Sum','Reintentar':'Try again',
  'Nuevo cliente':'New client','Nuevo proyecto':'New project','Editar cliente':'Edit client','Editar proyecto':'Edit project',
  'Nombre de la empresa o cliente':'Company or client name','Industria o sector':'Industry or sector',
  'Correo electrónico':'Email address','Guardar cliente':'Save client','Nombre del proyecto':'Project name',
  'Cliente asociado':'Associated client','Guardar proyecto':'Save project','Contexto empresarial':'Business context',
  'Empresa o proyecto':'Company or project','¿Qué problema enfrenta?':'What problem are you facing?',
  '¿Qué resultado busca?':'What outcome are you looking for?','Generar diagnóstico':'Generate diagnosis',
  'Qué vas a recibir':'What you will receive','Problema estructurado':'Structured problem',
  'Preguntas y datos':'Questions and data','Propuesta por etapas':'Phased proposal','Revisión humana':'Human review',
  'Cancelar':'Cancel','Guardar':'Save','Eliminar definitivamente':'Delete permanently',
  'Exportar mis datos':'Export my data','Descargar mis datos':'Download my data','Eliminar cuenta y datos':'Delete account and data'
};
type MessageKey = keyof typeof messages.es;
type I18nValue = { language: Language; setLanguage: (language: Language) => void; t: (key: MessageKey) => string; tr: (text: string) => string };
const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    try { return localStorage.getItem('aura-language') === 'en' ? 'en' : 'es'; }
    catch { return 'es'; }
  });
  const setLanguage = (next: Language) => setLanguageState(next);
  useEffect(() => {
    try { localStorage.setItem('aura-language', language); } catch { /* Storage may be unavailable. */ }
    document.documentElement.lang = language;
  }, [language]);
  const value = useMemo<I18nValue>(() => ({
    language, setLanguage, t: (key) => messages[language][key], tr: (value) => language === 'en' ? (englishText[value] || value) : value
  }), [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
