import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chrome, Database, Eye, EyeOff, FileText, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Button, ErrorState } from '../../ui';
import Brand from '../../ui/Brand';

type Mode = 'login' | 'register' | 'forgot' | 'reset';

function friendlyError(message: string) {
  const value = message.toLowerCase();
  if (value.includes('invalid login credentials')) return 'El correo o la contraseña no son correctos.';
  if (value.includes('email not confirmed')) return 'Tu correo todavía no está confirmado. Podés solicitar otro mensaje de confirmación.';
  if (value.includes('password should be') || value.includes('password is too')) return 'La contraseña debe tener al menos 8 caracteres.';
  if (value.includes('rate limit') || value.includes('too many requests')) return 'Hubo demasiados intentos. Esperá unos minutos y volvé a probar.';
  if (value.includes('user already registered')) return 'No se pudo crear la cuenta con esos datos. Probá iniciar sesión o recuperar tu contraseña.';
  return 'No pudimos completar la solicitud. Revisá los datos e intentá nuevamente.';
}

export default function Login({ recovery = false }: { recovery?: boolean }) {
  const navigate = useNavigate();
  const resetRoute = recovery || window.location.pathname === '/reset-password' || new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';
  const [mode, setMode] = useState<Mode>(resetRoute ? 'reset' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function changeMode(next: Mode) {
    setMode(next);
    setError('');
    setNotice('');
    setNeedsConfirmation(false);
    setPassword('');
    setConfirmPassword('');
    if (next === 'reset') navigate('/reset-password');
    else if (mode === 'reset') {
      await supabase.auth.signOut({ scope: 'local' });
      navigate('/', { replace: true });
    }
  }

  async function resendConfirmation() {
    if (!email.trim()) return;
    setResendLoading(true);
    setError('');
    setNotice('');
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) throw error;
      setNotice('Si la cuenta está pendiente de confirmación, enviaremos un nuevo correo. Revisá también la carpeta de spam.');
    } catch (cause) {
      setError(cause instanceof Error ? friendlyError(cause.message) : 'No pudimos reenviar el correo. Intentá nuevamente.');
    } finally {
      setResendLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setNeedsConfirmation(false);
    setLoading(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else if (mode === 'register') {
        if (password.length < 8) throw new Error('password should be at least 8 characters');
        if (password !== confirmPassword) {
          setError('Las contraseñas no coinciden.');
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: window.location.origin }
        });
        if (error) throw error;
        if (!data.session) {
          setNeedsConfirmation(true);
          setNotice('Si el correo puede registrarse, te enviaremos un mensaje para confirmar la cuenta. Revisá también la carpeta de spam.');
        }
      } else if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin
        });
        if (error) throw error;
        setNotice('Si existe una cuenta asociada a ese correo, vas a recibir un enlace para crear una contraseña nueva.');
      } else {
        if (password.length < 8) throw new Error('password should be at least 8 characters');
        if (password !== confirmPassword) {
          setError('Las contraseñas no coinciden.');
          return;
        }
        const { error } = await supabase.auth.updateUser({ password });
        if (error) throw error;
        await supabase.auth.signOut({ scope: 'local' });
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        navigate('/', { replace: true });
        setNotice('Tu contraseña se actualizó. Ya podés ingresar con ella.');
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '';
      if (message.toLowerCase().includes('email not confirmed')) setNeedsConfirmation(true);
      setError(message ? friendlyError(message) : 'Ocurrió un error inesperado.');
    } finally {
      setLoading(false);
    }
  }

  async function loginWithGoogle() {
    setLoading(true);
    setError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin }
      });
      if (error) throw error;
    } catch (cause) {
      setError(cause instanceof Error ? friendlyError(cause.message) : 'No pudimos iniciar sesión con Google.');
      setLoading(false);
    }
  }

  const titles: Record<Mode, string> = {
    login: 'Ingresá a AURA',
    register: 'Creá tu cuenta',
    forgot: 'Recuperá tu acceso',
    reset: 'Elegí una contraseña nueva'
  };
  const descriptions: Record<Mode, string> = {
    login: 'Accedé a tus diagnósticos, clientes y análisis.',
    register: 'Empezá a trabajar con tus diagnósticos y análisis en un espacio privado.',
    forgot: 'Te enviaremos un enlace seguro para restablecer tu contraseña.',
    reset: 'Usá una contraseña segura de al menos 8 caracteres.'
  };

  return (
    <main className="login">
      <section className="login-story">
        <Brand size="large" />
        <div>
          <h1>Del problema de negocio a una decisión con fundamento.</h1>
          <ul>
            <li><FileText size={20} aria-hidden />Diagnósticos con revisión y aprobación del consultor</li>
            <li><Database size={20} aria-hidden />Calidad y exploración de archivos CSV y Excel</li>
            <li><ShieldCheck size={20} aria-hidden />Tus datos asociados a tu propia cuenta</li>
          </ul>
        </div>
        <small>Business Intelligence para consultores</small>
      </section>
      <section className="login-panel">
        <div>
          <span className="auth-eyebrow">{mode === 'reset' ? 'SEGURIDAD DE LA CUENTA' : 'TU ESPACIO DE TRABAJO'}</span>
          <h2>{titles[mode]}</h2>
          <p>{descriptions[mode]}</p>
          {error && <ErrorState message={error} />}
          {notice && <div className="auth-notice" role="status" aria-live="polite">{notice}</div>}
          {needsConfirmation && (
            <button className="auth-text-link auth-resend" type="button" onClick={resendConfirmation} disabled={resendLoading || loading}>
              {resendLoading ? 'Enviando…' : 'Reenviar correo de confirmación'}
            </button>
          )}

          <form className="auth-form" onSubmit={submit}>
            {mode !== 'reset' && (
              <div className="field">
                <label htmlFor="auth-email">Correo electrónico</label>
                <span className="auth-input-wrap">
                  <Mail size={18} aria-hidden />
                  <input id="auth-email" className="control" type="email" name="email" autoComplete="email" placeholder="nombre@empresa.com"
                    value={email} onChange={event => setEmail(event.target.value)} required disabled={loading} />
                </span>
              </div>
            )}
            {(mode === 'login' || mode === 'register' || mode === 'reset') && (
              <div className="field">
                <label htmlFor="auth-password">{mode === 'reset' ? 'Nueva contraseña' : 'Contraseña'}</label>
                <span className="auth-input-wrap">
                  <LockKeyhole size={18} aria-hidden />
                  <input id="auth-password" className="control" type={showPassword ? 'text' : 'password'} name="password"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="Al menos 8 caracteres" minLength={8}
                    value={password} onChange={event => setPassword(event.target.value)} required disabled={loading} />
                  <button className="auth-visibility" type="button" onClick={() => setShowPassword(value => !value)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword}>
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </span>
              </div>
            )}
            {(mode === 'register' || mode === 'reset') && (
              <div className="field">
                <label htmlFor="auth-confirm-password">Repetí la contraseña</label>
                <span className="auth-input-wrap">
                  <LockKeyhole size={18} aria-hidden />
                  <input id="auth-confirm-password" className="control" type={showPassword ? 'text' : 'password'} name="confirm-password"
                    autoComplete="new-password" placeholder="Volvé a escribirla" minLength={8}
                    value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required disabled={loading} />
                </span>
              </div>
            )}
            <Button variant="primary" type="submit" loading={loading} icon={mode === 'forgot' ? Mail : LockKeyhole}>
              {mode === 'login' ? 'Ingresar con correo' : mode === 'register' ? 'Crear cuenta' : mode === 'forgot' ? 'Enviar enlace' : 'Guardar contraseña'}
            </Button>
          </form>

          {mode === 'login' && (
            <>
              <button className="auth-text-link auth-forgot" type="button" onClick={() => changeMode('forgot')}>¿Olvidaste tu contraseña?</button>
              <div className="auth-divider"><span>o también podés</span></div>
              <Button variant="secondary" icon={Chrome} loading={loading} onClick={loginWithGoogle}>Continuar con Google</Button>
              <p className="auth-switch">¿Todavía no tenés cuenta? <button className="auth-text-link" type="button" onClick={() => changeMode('register')}>Crear cuenta</button></p>
            </>
          )}
          {mode === 'register' && <p className="auth-switch">¿Ya tenés cuenta? <button className="auth-text-link" type="button" onClick={() => changeMode('login')}>Iniciar sesión</button></p>}
          {mode === 'forgot' && <p className="auth-switch"><button className="auth-text-link" type="button" onClick={() => changeMode('login')}>Volver al inicio de sesión</button></p>}
          {mode === 'reset' && <p className="auth-switch"><button className="auth-text-link" type="button" onClick={() => changeMode('login')}>Volver al inicio de sesión</button></p>}
          <small className="auth-footnote">Acceso protegido por Supabase. Tus datos permanecen asociados a tu cuenta.</small>
        </div>
      </section>
    </main>
  );
}
