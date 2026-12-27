import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Chrome, Database, Eye, EyeOff, FileText, LockKeyhole, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Button, ErrorState } from '../../ui';
import Brand from '../../ui/Brand';
import LanguageSwitcher from '../../ui/LanguageSwitcher';
import { useI18n } from '../../i18n';

export default function Login({ recovery = false }: { recovery?: boolean }) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const resetRoute = recovery || window.location.pathname === '/reset-password' || new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  function friendlyError(message: string) {
    const value = message.toLowerCase();
    if (value.includes('password should be') || value.includes('password is too')) return t('login.passwordLength');
    return t('login.genericError');
  }
  async function loginWithGoogle() {
    setLoading(true); setError('');
    try {
      const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
      if (error) throw error;
    } catch (cause) {
      setError(cause instanceof Error ? friendlyError(cause.message) : t('login.googleError'));
      setLoading(false);
    }
  }
  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setNotice('');
    if (password.length < 8) { setError(t('login.passwordLength')); return; }
    if (password !== confirmPassword) { setError(t('login.passwordMismatch')); return; }
    setLoading(true);
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      await supabase.auth.signOut({ scope: 'local' });
      setPassword(''); setConfirmPassword(''); setNotice(t('login.passwordUpdated'));
      navigate('/', { replace: true });
    } catch (cause) {
      setError(cause instanceof Error ? friendlyError(cause.message) : t('login.passwordError'));
    } finally { setLoading(false); }
  }
  return (
    <main className="login">
      <div className="login-language"><LanguageSwitcher /></div>
      <section className="login-story">
        <Link to="/" className="brand-home" aria-label={t('nav.goHome')}><Brand size="large" /></Link>
        <div>
          <h1>{t('login.story')}</h1>
          <ul>
            <li><FileText size={20} aria-hidden />{t('login.diagnostics')}</li>
            <li><Database size={20} aria-hidden />{t('login.files')}</li>
            <li><ShieldCheck size={20} aria-hidden />{t('login.privacy')}</li>
          </ul>
        </div>
        <small>{t('login.tagline')}</small>
      </section>
      <section className="login-panel"><div>
        <span className="auth-eyebrow">{resetRoute ? t('login.security') : t('login.workspace')}</span>
        {resetRoute ? <>
          <h2>{t('login.resetTitle')}</h2><p>{t('login.resetDescription')}</p>
          {error && <ErrorState message={error} />}
          {notice && <div className="auth-notice" role="status" aria-live="polite">{notice}</div>}
          <form className="auth-form" onSubmit={updatePassword}>
            <div className="field"><label htmlFor="auth-password">{t('login.newPassword')}</label>
              <span className="auth-input-wrap"><LockKeyhole size={18} aria-hidden />
                <input id="auth-password" className="control" type={showPassword ? 'text' : 'password'} name="password" autoComplete="new-password"
                  placeholder={t('login.passwordPlaceholder')} minLength={8} value={password}
                  onChange={event => setPassword(event.target.value)} required disabled={loading} />
                <button className="auth-visibility" type="button" onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? t('login.passwordHidden') : t('login.passwordShown')} aria-pressed={showPassword}>
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
            </div>
            <div className="field"><label htmlFor="auth-confirm-password">{t('login.repeatPassword')}</label>
              <span className="auth-input-wrap"><LockKeyhole size={18} aria-hidden />
                <input id="auth-confirm-password" className="control" type={showPassword ? 'text' : 'password'} name="confirm-password"
                  autoComplete="new-password" placeholder={t('login.repeatPlaceholder')} minLength={8} value={confirmPassword}
                  onChange={event => setConfirmPassword(event.target.value)} required disabled={loading} />
              </span>
            </div>
            <Button variant="primary" type="submit" loading={loading} icon={LockKeyhole}>{t('login.savePassword')}</Button>
          </form>
          <p className="auth-switch"><button className="auth-text-link" type="button" onClick={() => navigate('/', { replace: true })}>{t('login.back')}</button></p>
        </> : <>
          <h2>{t('login.title')}</h2><p>{t('login.description')}</p>
          {error && <ErrorState message={error} />}
          <Button variant="primary" icon={Chrome} loading={loading} onClick={loginWithGoogle}>{t('login.google')}</Button>
          <div className="auth-notice" role="note">{t('login.notice')}</div>
          <small className="auth-footnote">{t('login.footnote')}</small>
        </>}
      </div></section>
    </main>
  );
}
