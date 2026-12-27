import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, FileText, Plus } from 'lucide-react';
import { useWorkspace } from '../../data/workspace';
import { diagnosisStatus, formatDate } from '../../data/types';
import { Badge, Button, EmptyState, Meter, PageHeader, Panel, Skeleton, Stats } from '../../ui';

export default function Dashboard() {
  const { user, diagnoses, clients, projects, loading, clientName } = useWorkspace();
  const navigate = useNavigate();
  const firstName = user.user_metadata?.full_name?.split(' ')[0];
  const approved = diagnoses.filter(d => d.status === 'approved').length;
  const pending = diagnoses.filter(d => d.status !== 'approved');
  const statuses = ['pending', 'editing', 'corrections_requested', 'approved'];

  return (
    <>
      <PageHeader title={firstName ? `Hola, ${firstName}` : 'Inicio'} description="Lo que necesita tu atención y el estado de tu cartera."
        actions={<Button variant="primary" icon={Plus} onClick={() => navigate('/diagnosticos/nuevo')}>Nuevo diagnóstico</Button>} />

      {loading ? <Skeleton rows={6} /> : <>
        <Stats items={[
          { label: 'Por revisar', value: pending.length, note: 'Sin aprobar' },
          { label: 'Aprobados', value: approved, note: `de ${diagnoses.length} diagnósticos` },
          { label: 'Clientes', value: clients.length },
          { label: 'Proyectos activos', value: projects.filter(p => p.status === 'active').length, note: `de ${projects.length}` }
        ]} />

        <div className="split">
          <Panel flush title="Pendientes de revisión" actions={<Link className="link" to="/diagnosticos">Ver todos <ArrowRight size={16} aria-hidden /></Link>}>
            {pending.length === 0 ? (
              <EmptyState icon={FileText} title={diagnoses.length ? 'Estás al día' : 'Todavía no hay diagnósticos'}
                text={diagnoses.length ? 'No quedan diagnósticos sin aprobar.' : 'Creá el primero a partir de un problema de negocio.'} />
            ) : (
              <ul className="list">
                {pending.slice(0, 6).map(item => {
                  const status = diagnosisStatus(item.status);
                  return (
                    <li key={item.id}>
                      <Link to={`/diagnosticos/${item.id}`} className="list-row">
                        <span><b>{item.company_name}</b><small>{clientName(item.client_id)} · {formatDate(item.created_at)}</small></span>
                        <Badge tone={status.tone}>{status.label}</Badge>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>

          <Panel title="Estado de los diagnósticos">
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
