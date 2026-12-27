import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, FileText, Plus, Search } from 'lucide-react';
import { useWorkspace } from '../../data/workspace';
import { diagnosisStatus, formatDate, type Diagnosis } from '../../data/types';
import { Badge, Button, EmptyState, PageHeader, Panel, Select, Skeleton, TextInput } from '../../ui';
import { useI18n } from '../../i18n';

function DiagnosisTable({ items, dateLabel, date }: { items: Diagnosis[]; dateLabel: string; date: (d: Diagnosis) => string | null }) {
  const { tr, language } = useI18n();
  const { clientName, projectName } = useWorkspace();
  return (
    <table className="table table-stack">
      <thead><tr><th>{tr('Empresa')}</th><th>{tr('Cliente')}</th><th>{tr('Proyecto')}</th><th>{tr('Estado')}</th><th>{tr(dateLabel)}</th></tr></thead>
      <tbody>
        {items.map(item => {
          const status = diagnosisStatus(item.status);
          return (
            <tr key={item.id}>
              <td data-label={tr("Empresa")}>
                <Link className="cell-title" to={`/diagnosticos/${item.id}`}>{item.company_name}</Link>
                <small>{item.industry || 'Industria sin especificar'}</small>
              </td>
              <td data-label={tr("Cliente")}>{tr(clientName(item.client_id))}</td>
              <td data-label={tr("Proyecto")}>{tr(projectName(item.project_id))}</td>
              <td data-label={tr("Estado")}><Badge tone={status.tone}>{tr(status.label)}</Badge></td>
              <td data-label={tr(dateLabel)} className="num">{formatDate(date(item), language === 'en' ? 'en-US' : 'es-AR')}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const matches = (item: Diagnosis, query: string) =>
  `${item.company_name} ${item.industry || ''} ${item.challenge}`.toLowerCase().includes(query.trim().toLowerCase());

export function DiagnosisHistory() {
  const { tr } = useI18n();
  const { diagnoses, clients, loading } = useWorkspace();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [client, setClient] = useState('');
  const items = diagnoses.filter(d =>
    matches(d, query) && (!status || (d.status || 'pending') === status) && (!client || d.client_id === client));

  return (
    <>
      <PageHeader title="Diagnósticos" description="Historial completo con estado, cliente y proyecto."
        actions={<Button variant="primary" icon={Plus} onClick={() => navigate('/diagnosticos/nuevo')}>Nuevo diagnóstico</Button>} />
      <div className="filters">
        <TextInput label="Buscar" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Empresa, industria o problema" />
        <Select label="Estado" value={status} onChange={e => setStatus(e.target.value)}>
          <option value="">Todos</option>
          {['pending', 'editing', 'corrections_requested', 'approved'].map(s => <option key={s} value={s}>{diagnosisStatus(s).label}</option>)}
        </Select>
        <Select label="Cliente" value={client} onChange={e => setClient(e.target.value)}>
          <option value="">Todos</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </div>
      <Panel flush>
        {loading ? <Skeleton /> : items.length
          ? <DiagnosisTable items={items} dateLabel="Creado" date={d => d.created_at} />
          : <EmptyState icon={diagnoses.length ? Search : FileText}
              title={diagnoses.length ? 'Sin resultados' : 'Tu historial está vacío'}
              text={diagnoses.length ? 'Probá con otra búsqueda o quitá los filtros.' : 'Cuando generes un diagnóstico, aparecerá acá.'} />}
      </Panel>
    </>
  );
}

export function ApprovedPortfolio() {
  const { tr, language } = useI18n();
  const { diagnoses, loading } = useWorkspace();
  const [query, setQuery] = useState('');
  const approved = diagnoses.filter(d => d.status === 'approved');
  const items = approved.filter(d => matches(d, query));

  return (
    <>
      <PageHeader title={tr("Cartera de aprobados")} description={language === "en" ? `${approved.length} ${approved.length === 1 ? "diagnosis" : "diagnoses"} validated by the consultant.` : `${approved.length} ${approved.length === 1 ? "diagnóstico validado" : "diagnósticos validados"} por el consultor.`} />
      <div className="filters">
        <TextInput label="Buscar" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Empresa, industria o problema" />
      </div>
      <Panel flush>
        {loading ? <Skeleton /> : items.length
          ? <DiagnosisTable items={items} dateLabel="Aprobado" date={d => d.approved_at} />
          : <EmptyState icon={Archive} title={approved.length ? 'Sin resultados' : 'Todavía no hay aprobados'}
              text={approved.length ? 'Probá con otra búsqueda.' : 'Cuando apruebes un diagnóstico, aparecerá en esta cartera.'} />}
      </Panel>
    </>
  );
}
