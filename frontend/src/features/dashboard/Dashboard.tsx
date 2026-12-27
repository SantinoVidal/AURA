import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, FileText, Plus } from 'lucide-react';
import { useWorkspace } from '../../data/workspace';
import { diagnosisStatus, formatDate } from '../../data/types';
import { Badge, Button, EmptyState, Meter, Panel, Skeleton, Stats } from '../../ui';
import { useI18n } from '../../i18n';

export default function Dashboard() {
  const { user, diagnoses, clients, projects, loading, clientName } = useWorkspace();
  const { language } = useI18n();
  const navigate = useNavigate();
  const firstName = user.user_metadata?.full_name?.split(' ')[0];
  const approved = diagnoses.filter(d => d.status === 'approved').length;
  const pending = diagnoses.filter(d => d.status !== 'approved');
  const statuses = ['pending', 'editing', 'corrections_requested', 'approved'];

  return (
    <>
      <header className="dashboard-hero">
        <div className="dashboard-hero-copy">
          <span className="dashboard-eyebrow">AURA · BUSINESS INTELLIGENCE</span>
          <h1>{firstName ? (language === 'en' ? `Hello, ${firstName}` : `Hola, ${firstName}`) : (language === 'en' ? 'Welcome to AURA' : 'Bienvenido a AURA')}</h1>
          <p>{language === 'en' ? 'A clear view of your activity, clients, and the decisions that need attention.' : 'Una visión clara de tu actividad, tus clientes y las decisiones que necesitan atención.'}</p>
        </div>
        <div className="dashboard-hero-actions">
          <span className="dashboard-live"><span />{language === 'en' ? 'Your workspace' : 'Tu espacio de trabajo'}</span>
          <Button variant="primary" icon={Plus} onClick={() => navigate('/diagnosticos/nuevo')}>Nuevo diagnóstico</Button>
        </div>
        <div className="dashboard-orbit" aria-hidden="true"><img src="/aura-mark-dark.svg" alt="" /></div>
      </header>

      {loading ? <Skeleton rows={6} /> : <>
        <Stats items={[
          { label: language === 'en' ? 'Needs review' : 'Por revisar', value: pending.length, note: language === 'en' ? 'Not approved' : 'Sin aprobar' },
          { label: language === 'en' ? 'Approved' : 'Aprobados', value: approved, note: language === 'en' ? `of ${diagnoses.length} diagnostics` : `de ${diagnoses.length} diagnósticos` },
          { label: language === 'en' ? 'Clients' : 'Clientes', value: clients.length },
          { label: language === 'en' ? 'Active projects' : 'Proyectos activos', value: projects.filter(p => p.status === 'active').length, note: language === 'en' ? `of ${projects.length}` : `de ${projects.length}` }
        ]} />

        <div className="split">
          <Panel flush title={language === 'en' ? 'Pending review' : 'Pendientes de revisión'} actions={<Link className="link" to="/diagnosticos">{language === 'en' ? 'View all' : 'Ver todos'} <ArrowRight size={16} aria-hidden /></Link>}>
            {pending.length === 0 ? (
              <EmptyState icon={FileText} title={diagnoses.length ? (language === 'en' ? 'You are up to date' : 'Estás al día') : (language === 'en' ? 'No diagnostics yet' : 'Todavía no hay diagnósticos')}
                text={diagnoses.length ? (language === 'en' ? 'There are no diagnostics awaiting approval.' : 'No quedan diagnósticos sin aprobar.') : (language === 'en' ? 'Create the first one from a business problem.' : 'Creá el primero a partir de un problema de negocio.')} />
            ) : (
              <ul className="list">
                {pending.slice(0, 6).map(item => {
                  const status = diagnosisStatus(item.status);
                  return (
                    <li key={item.id}>
                      <Link to={`/diagnosticos/${item.id}`} className="list-row">
                        <span><b>{item.company_name}</b><small>{clientName(item.client_id)} · {formatDate(item.created_at, language === 'en' ? 'en-US' : 'es-AR')}</small></span>
                        <Badge tone={status.tone}>{status.label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title={language === 'en' ? 'Diagnostic status' : 'Estado de los diagnósticos'}>
            {statuses.map(key => {
              const count = diagnoses.filter(d => (d.status || 'pending') === key).length;
              return <Meter key={key} label={diagnosisStatus(key).label} value={count} max={diagnoses.length} detail={String(count)} />;
            })}
          </Panel>
        </div>
      </>}
    </>
  );
}
