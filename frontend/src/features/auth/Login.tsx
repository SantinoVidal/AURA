import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chrome, Database, Eye, EyeOff, FileText, LockKeyhole, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Button, ErrorState } from '../../ui';
import Brand from '../../ui/Brand';

function friendlyError(message: string) {
  const value = message.toLowerCase();
  if (value.includes('password should be') || value.includes('password is too')) return 'La contraseña debe tener al menos 8 caracteres.';
  if (value.includes('rate limit') || value.includes('too many requests')) return 'Hubo demasiados intentos. Esperá unos minutos y volvé a probar.';
  return 'No pudimos completar la solicitud. Intentá nuevamente.';
}

export default function Login({ recovery = false }: { recovery?: boolean }) {
  const navigate = useNavigate();
  const resetRoute = recovery || window.location.pathname === '/reset-password' || new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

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

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut({ scope: 'local' });
      setPassword('');
      setConfirmPassword('');
      setNotice('Tu contraseña se actualizó. El acceso con correo y contraseña está temporalmente deshabilitado; ingresá con Google.');
      navigate('/', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? friendlyError(cause.message) : 'No pudimos actualizar la contraseña.');
    } finally {
      setLoading(false);
    }
  }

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
          <span className="auth-eyebrow">{resetRoute ? 'SEGURIDAD DE LA CUENTA' : 'TU ESPACIO DE TRABAJO'}</span>
          {resetRoute ? (
            <>
              <h2>Actualizá tu contraseña</h2>
              <p>Podés guardar una nueva contraseña para tu cuenta. El acceso con correo y contraseña está temporalmente deshabilitado.</p>
              {error && <ErrorState message={error} />}
              {notice && <div className="auth-notice" role="status" aria-live="polite">{notice}</div>}
              <form className="auth-form" onSubmit={updatePassword}>
                <div className="field">
                  <label htmlFor="auth-password">Nueva contraseña</label>
                  <span className="auth-input-wrap">
                    <LockKeyhole size={18} aria-hidden />
                    <input id="auth-password" className="control" type={showPassword ? 'text' : 'password'} name="password"
                      autoComplete="new-password" placeholder="Al menos 8 caracteres" minLength={8}
                      value={password} onChange={event => setPassword(event.target.value)} required disabled={loading} />
                    <button className="auth-visibility" type="button" onClick={() => setShowPassword(value => !value)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} aria-pressed={showPassword}>
                      {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </span>
                </div>
                <div className="field">
                  <label htmlFor="auth-confirm-password">Repetí la contraseña</label>
                  <span className="auth-input-wrap">
                    <LockKeyhole size={18} aria-hidden />
                    <input id="auth-confirm-password" className="control" type={showPassword ? 'text' : 'password'} name="confirm-password"
                      autoComplete="new-password" placeholder="Volvé a escribirla" minLength={8}
                      value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required disabled={loading} />
                  </span>
                </div>
                <Button variant="primary" type="submit" loading={loading} icon={LockKeyhole}>Guardar contraseña</Button>
              </form>
              <p className="auth-switch">
                <button className="auth-text-link" type="button" onClick={() => navigate('/', { replace: true })}>Volver al inicio de sesión</button>
              </p>
            </>
          ) : (
            <>
              <h2>Ingresá a AURA</h2>
              <p>Accedé a tus diagnósticos, clientes y análisis con tu cuenta de Google.</p>
              {error && <ErrorState message={error} />}
              <Button variant="primary" icon={Chrome} loading={loading} onClick={loginWithGoogle}>Continuar con Google</Button>
              <div className="auth-notice" role="note">
                Por ahora, el acceso está disponible exclusivamente con Google. Estamos preparando otras formas de ingreso.
              </div>
              <small className="auth-footnote">Acceso protegido por Supabase. Tus datos permanecen asociados a tu cuenta.</small>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
