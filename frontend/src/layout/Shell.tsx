import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Archive, Database, FileText, FolderKanban, House, LogOut, Menu, Settings, Users, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useWorkspace } from '../data/workspace';
import { useFeedback } from '../ui/feedback';
import { Button, ErrorState } from '../ui';
import Brand from '../ui/Brand';
import { useI18n } from '../i18n';
import LanguageSwitcher from '../ui/LanguageSwitcher';

export default function Shell() {
  const { user, error, reload } = useWorkspace();
  const { failure } = useFeedback();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const nav = [
    { group: t('nav.consulting'), items: [
      { to: '/', label: t('nav.home'), icon: House },
      { to: '/diagnosticos', label: t('nav.diagnostics'), icon: FileText },
      { to: '/aprobados', label: t('nav.approved'), icon: Archive }
    ] },
    { group: t('nav.portfolio'), items: [
      { to: '/clientes', label: t('nav.clients'), icon: Users },
      { to: '/proyectos', label: t('nav.projects'), icon: FolderKanban }
    ] },
    { group: t('nav.intelligence'), items: [{ to: '/analisis', label: t('nav.analysis'), icon: Database }] }
  ];

  useEffect(() => { setOpen(false); window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const scrollY = window.scrollY;
    const previous = { position: document.body.style.position, top: document.body.style.top, width: document.body.style.width, overflow: document.body.style.overflow };
    document.body.style.position = 'fixed';
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('keydown', close);
      Object.assign(document.body.style, previous);
      window.scrollTo(0, scrollY);
    };
  }, [open]);

  async function logout() {
    const { error } = await supabase.auth.signOut();
    if (error) failure(error.message);
  }

  return (
    <div className="shell">
      <a className="skip-link" href="#contenido">{t('nav.skip')}</a>
      <header className="topbar">
        <Button variant="tertiary" icon={open ? X : Menu} aria-label={open ? t('nav.closeMenu') : t('nav.openMenu')}
          aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)} />
        <Link to="/" className="brand-home" aria-label={t('nav.goHome')} onClick={() => setOpen(false)}><Brand size="compact" /></Link>
        <LanguageSwitcher />
      </header>
      <aside id="menu" className={`sidebar ${open ? 'is-open' : ''}`}>
        <Link to="/" className="brand-home sidebar-brand" aria-label={t('nav.goHome')} onClick={() => setOpen(false)}><Brand /></Link>
        <nav aria-label={t('nav.main')}>
          {nav.map(section => <div key={section.group}>
            <span className="nav-group">{section.group}</span>
            {section.items.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} end={to === '/'} className="nav-link" onClick={() => setOpen(false)}>
                <Icon size={19} aria-hidden />{label}
              </NavLink>
            ))}
          </div>)}
        </nav>
        <div className="sidebar-foot">
          <LanguageSwitcher />
          <NavLink to="/cuenta" className="nav-link" onClick={() => setOpen(false)}><Settings size={19} aria-hidden />{t('nav.account')}</NavLink>
          <span className="sidebar-user" title={user.email}>{user.email}</span>
          <button type="button" className="nav-link" onClick={logout}><LogOut size={19} aria-hidden />{t('nav.signOut')}</button>
          <div className="sidebar-credit"><span>{t('app.developedBy')}</span><strong>Santino Vidal Gallea</strong></div>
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
