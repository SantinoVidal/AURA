import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Archive, Database, FileText, FolderKanban, House, LogOut, Menu, Settings, Users, X
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useWorkspace } from '../data/workspace';
import { useFeedback } from '../ui/feedback';
import { Button, ErrorState } from '../ui';

const NAV = [
  { group: 'Consultoría', items: [
    { to: '/', label: 'Inicio', icon: House },
    { to: '/diagnosticos', label: 'Diagnósticos', icon: FileText },
    { to: '/aprobados', label: 'Cartera de aprobados', icon: Archive }
  ] },
  { group: 'Cartera', items: [
    { to: '/clientes', label: 'Clientes', icon: Users },
    { to: '/proyectos', label: 'Proyectos', icon: FolderKanban }
  ] },
  { group: 'Inteligencia', items: [{ to: '/analisis', label: 'Datos y análisis', icon: Database }] }
];

export default function Shell() {
  const { user, error, reload } = useWorkspace();
  const { failure } = useFeedback();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [open]);

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) failure(error.message);
  }

  return (
    <div className="shell">
      <a className="skip-link" href="#contenido">Saltar al contenido</a>
      <header className="topbar">
        <Button variant="tertiary" icon={open ? X : Menu} aria-label="Menú" aria-expanded={open}
          aria-controls="menu" onClick={() => setOpen(!open)} />
        <span className="brand"><span className="brand-mark">A</span>AURA</span>
      </header>

      <aside id="menu" className={`sidebar ${open ? 'is-open' : ''}`}>
        <span className="brand"><span className="brand-mark">A</span>AURA</span>
        <nav aria-label="Navegación principal">
          {NAV.map(section => (
            <div key={section.group}>
              <span className="nav-group">{section.group}</span>
              {section.items.map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} end={to === '/'} className="nav-link">
                  <Icon size={19} aria-hidden />{label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <NavLink to="/cuenta" className="nav-link"><Settings size={19} aria-hidden />Privacidad y cuenta</NavLink>
          <span className="sidebar-user" title={user.email}>{user.email}</span>
          <button type="button" className="nav-link" onClick={logout}><LogOut size={19} aria-hidden />Cerrar sesión</button>
        </div>
      </aside>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}

      <main id="contenido" className="content" tabIndex={-1}>
        <div key={pathname} className="page">
          {error && <ErrorState message={error} onRetry={reload} />}
          <Outlet />
        </div>
      </main>
    </div>
  );
}
