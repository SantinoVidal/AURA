import { lazy, Suspense, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { Navigate, Route, Routes } from 'react-router-dom';
import { supabase } from './lib/supabase';
import { WorkspaceProvider } from './data/workspace';
import Shell from './layout/Shell';
import Login from './features/auth/Login';
import Dashboard from './features/dashboard/Dashboard';
import { ApprovedPortfolio, DiagnosisHistory } from './features/diagnoses/Lists';
import NewDiagnosis from './features/diagnoses/NewDiagnosis';
import DiagnosisDetail from './features/diagnoses/DiagnosisDetail';
import { ClientDetail, Clients, Projects } from './features/clients/Portfolio';
import Account from './features/account/Account';
import { Skeleton } from './ui';
import Brand from './ui/Brand';

const DataAnalysis = lazy(() => import('./features/analysis/DataAnalysis'));

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [recovering, setRecovering] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('type') === 'recovery');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      if (event === 'SIGNED_OUT') setRecovering(false);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return <main className="boot"><Brand size="large" tone="light" className="boot-brand" /><Skeleton rows={3} /></main>;
  }
  // El enlace de recuperación vuelve a una pantalla pública, fuera del shell autenticado.
  if (recovering || window.location.pathname === '/reset-password') return <Login recovery />;
  if (!user) return <Login />;

  return (
    <WorkspaceProvider user={user} key={user.id}>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="diagnosticos" element={<DiagnosisHistory />} />
          <Route path="diagnosticos/nuevo" element={<NewDiagnosis />} />
          <Route path="diagnosticos/:id" element={<DiagnosisDetail />} />
          <Route path="aprobados" element={<ApprovedPortfolio />} />
          <Route path="clientes" element={<Clients />} />
          <Route path="clientes/:id" element={<ClientDetail />} />
          <Route path="proyectos" element={<Projects />} />
          <Route path="analisis" element={<Suspense fallback={<Skeleton rows={5} />}><DataAnalysis /></Suspense>} />
          <Route path="cuenta" element={<Account onAccountDeleted={async () => {
            await supabase.auth.signOut({ scope: 'local' });
            setUser(null);
          }} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </WorkspaceProvider>
  );
}
