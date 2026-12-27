import { useState } from 'react';
import { Chrome, Database, FileText, ShieldCheck } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Button, ErrorState } from '../../ui';

export default function Login() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function login() {
    setLoading(true);
    setError('');
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) {
      setError(error.message);
      setLoading(false);
    }
  }

  return (
    <main className="login">
      <section className="login-story">
        <span className="brand"><span className="brand-mark">A</span>AURA</span>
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
          <h2>Ingresá a AURA</h2>
          <p>Accedé a tus diagnósticos, clientes y análisis.</p>
          {error && <ErrorState message={error} />}
          <Button variant="primary" icon={Chrome} loading={loading} onClick={login}>
            {loading ? 'Conectando con Google' : 'Continuar con Google'}
          </Button>
          <small>Autenticación mediante Google y Supabase.</small>
        </div>
      </section>
    </main>
  );
}
