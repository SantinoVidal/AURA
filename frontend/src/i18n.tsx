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

type MessageKey = keyof typeof messages.es;
type I18nValue = { language: Language; setLanguage: (language: Language) => void; t: (key: MessageKey) => string };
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
    language, setLanguage, t: (key) => messages[language][key]
  }), [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
