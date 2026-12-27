import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, FolderKanban, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../data/workspace';
import { diagnosisStatus, errorText, formatDate, projectStatusLabel, PROJECT_STATUSES, type Client, type Project } from '../../data/types';
import { useFeedback } from '../../ui/feedback';
import { Badge, Button, EmptyState, PageHeader, Panel, Select, Skeleton, Tone, TextInput } from '../../ui';
import { ClientForm, ProjectForm } from './forms';
import { useI18n } from '../../i18n';

const PROJECT_TONE: Record<string, Tone> = { active: 'info', completed: 'success', archived: 'neutral' };

function useRemove() {
  const { user, projects, reload } = useWorkspace();
  const { confirm, success, failure } = useFeedback();

  async function remove(table: 'clients' | 'projects', item: Client | Project, message: string, title: string) {
    if (!await confirm({ title, message, confirmLabel: 'Eliminar', destructive: true })) return false;
    try {
      const { error } = await supabase.from(table).delete().eq('id', item.id).eq('owner_id', user.id);
      if (error) throw error;
      await reload();
      success(table === 'clients' ? 'Cliente eliminado.' : 'Proyecto eliminado.');
      return true;
    } catch (e) {
      failure('No se pudo eliminar: ' + errorText(e));
      return false;
    }
  }

  return {
    removeClient: (client: Client) => remove('clients', client,
      projects.some(p => p.client_id === client.id)
        ? 'Sus proyectos dejarán de estar asociados a este cliente. Esta acción no se puede deshacer.'
        : 'Esta acción no se puede deshacer.', `Eliminar a ${client.name}`),
    removeProject: (project: Project) => remove('projects', project,
      'Los diagnósticos asociados conservan su información, pero pierden el vínculo con este proyecto.', `Eliminar el proyecto ${project.name}`)
  };
}

function ProjectTable({ items, showClient }: { items: Project[]; showClient?: boolean }) {
  const { tr } = useI18n();
  const { diagnoses, clientName } = useWorkspace();
  const { removeProject } = useRemove();
  const [editing, setEditing] = useState<Project | null>(null);
  return (
    <>
      <table className="table table-stack">
        <thead><tr><th>{tr('Proyecto')}</th>{showClient && <th>{tr('Cliente')}</th>}<th>{tr('Estado')}</th><th>{tr('Diagnósticos')}</th><th><span className="sr-only">{tr('Acciones')}</span></th></tr></thead>
        <tbody>
          {items.map(p => (
            <tr key={p.id}>
              <td data-label={tr("Proyecto")}><b className="cell-title">{p.name}</b>{p.description && <small className="clamp">{p.description}</small>}</td>
              {showClient && <td data-label={tr("Cliente")}>{p.client_id ? <Link className="link" to={`/clientes/${p.client_id}`}>{clientName(p.client_id)}</Link> : tr('Sin cliente')}</td>}
              <td data-label={tr("Estado")}><Badge tone={PROJECT_TONE[p.status]}>{projectStatusLabel(p.status)}</Badge></td>
              <td data-label={tr("Diagnósticos")} className="num">{diagnoses.filter(d => d.project_id === p.id).length}</td>
              <td className="cell-actions">
                <Button variant="tertiary" compact icon={Pencil} aria-label={`${tr('Editar')} ${p.name}`} onClick={() => setEditing(p)} />
                <Button variant="tertiary" compact icon={Trash2} aria-label={`${tr('Eliminar')} ${p.name}`} onClick={() => removeProject(p)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing && <ProjectForm project={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

export function Clients() {
  const { tr } = useI18n();
  const { clients, projects, diagnoses, loading } = useWorkspace();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const items = clients.filter(c => `${c.name} ${c.industry || ''} ${c.email || ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <>
      <PageHeader title="Clientes" description="Empresas y organizaciones de tu cartera."
        actions={<Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>Nuevo cliente</Button>} />
      <div className="filters"><TextInput label="Buscar" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Nombre, industria o correo" /></div>
      <Panel flush>
        {loading ? <Skeleton /> : !items.length
          ? <EmptyState icon={Users} title={clients.length ? 'Sin resultados' : 'Todavía no hay clientes'}
              text={clients.length ? 'Probá con otra búsqueda.' : 'Registrá tu primer cliente para organizar la cartera.'} />
          : <table className="table table-stack">
              <thead><tr><th>{tr('Cliente')}</th><th>{tr('Contacto')}</th><th>{tr('Proyectos')}</th><th>{tr('Diagnósticos')}</th></tr></thead>
              <tbody>{items.map(c => (
                <tr key={c.id}>
                  <td data-label={tr("Cliente")}><Link className="cell-title" to={`/clientes/${c.id}`}>{c.name}</Link><small>{c.industry || tr('Industria sin especificar')}</small></td>
                  <td data-label={tr("Contacto")}>{c.email || tr('Sin correo')}</td>
                  <td data-label={tr('Proyectos')} className="num">{projects.filter(p => p.client_id === c.id).length}</td>
                  <td data-label={tr("Diagnósticos")} className="num">{diagnoses.filter(d => d.client_id === c.id).length}</td>
                </tr>
              ))}</tbody>
            </table>}
      </Panel>
      {creating && <ClientForm onClose={() => setCreating(false)} />}
    </>
  );
}

export function ClientDetail() {
  const { tr, language } = useI18n();
  const { id } = useParams();
  const { clients, projects, diagnoses, loading } = useWorkspace();
  const { removeClient } = useRemove();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<'edit' | 'project' | ''>('');
  const client = clients.find(c => c.id === id);
  if (!client) {
    return loading ? <Skeleton rows={6} /> : <EmptyState icon={Users} title="No encontramos este cliente"
      text="Puede que se haya eliminado." action={<Link className="link" to="/clientes">Volver a clientes</Link>} />;
  }
  const ownProjects = projects.filter(p => p.client_id === client.id);
  const ownDiagnoses = diagnoses.filter(d => d.client_id === client.id);
  return (
    <>
      <PageHeader title={client.name} description={[client.industry, client.email].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
        back={<Link className="link back" to="/clientes"><ArrowLeft size={16} aria-hidden />{tr('Clientes')}</Link>}
        actions={<>
          <Button variant="tertiary" icon={Trash2} onClick={async () => { if (await removeClient(client)) navigate('/clientes'); }}>{tr('Eliminar')}</Button>
          <Button icon={Pencil} onClick={() => setDialog('edit')}>{tr('Editar')}</Button>
          <Button variant="primary" icon={Plus} onClick={() => setDialog('project')}>Nuevo proyecto</Button>
        </>} />
      {client.notes && <Panel title="Notas"><p className="pre">{client.notes}</p></Panel>}
      <Panel flush title="Proyectos">
        {ownProjects.length ? <ProjectTable items={ownProjects} />
          : <EmptyState icon={FolderKanban} title="Sin proyectos" text="Creá el primer proyecto de este cliente." />}
      </Panel>
      <Panel flush title="Diagnósticos">
        {ownDiagnoses.length ? <ul className="list">{ownDiagnoses.map(d => (
          <li key={d.id}><Link className="list-row" to={`/diagnosticos/${d.id}`}>
            <span><b>{d.company_name}</b><small>{formatDate(d.created_at, language === 'en' ? 'en-US' : 'es-AR')}</small></span>
            <Badge tone={diagnosisStatus(d.status).tone}>{diagnosisStatus(d.status).label}</Badge>
          </Link></li>
        ))}</ul> : <p className="panel-note">{tr('Todavía no hay diagnósticos vinculados. Se asocian desde cada diagnóstico.')}</p>}
      </Panel>
      {dialog === 'edit' && <ClientForm client={client} onClose={() => setDialog('')} />}
      {dialog === 'project' && <ProjectForm clientId={client.id} onClose={() => setDialog('')} />}
    </>
  );
}

export function Projects() {
  const { tr } = useI18n();
  const { projects, loading } = useWorkspace();
  const [status, setStatus] = useState('');
  const [creating, setCreating] = useState(false);
  const items = projects.filter(p => !status || p.status === status);
  return (
    <>
      <PageHeader title="Proyectos" description="Seguimiento de los trabajos y sus estados."
        actions={<Button variant="primary" icon={Plus} onClick={() => setCreating(true)}>Nuevo proyecto</Button>} />
      <div className="filters">
        <Select label="Estado" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Todos</option>
          {PROJECT_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
      </div>
      <Panel flush>
        {loading ? <Skeleton /> : items.length ? <ProjectTable items={items} showClient />
          : <EmptyState icon={FolderKanban} title={projects.length ? 'Sin resultados' : 'Todavía no hay proyectos'}
              text={projects.length ? 'No hay proyectos con ese estado.' : 'Creá un proyecto y vinculalo con un cliente si corresponde.'} />}
      </Panel>
      {creating && <ProjectForm onClose={() => setCreating(false)} />}
    </>
  );
}
