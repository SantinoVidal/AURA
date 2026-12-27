import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Check, FileText, History, MessageSquareWarning, Pencil, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../../data/workspace';
import * as api from '../../data/diagnoses';
import { diagnosisStatus, errorText, formatDate, type Diagnosis, type Version } from '../../data/types';
import { useFeedback } from '../../ui/feedback';
import Dialog from '../../ui/Dialog';
import { Badge, Button, EmptyState, ErrorState, PageHeader, Panel, Select, Skeleton, TextArea, TextInput } from '../../ui';
import Report, { SECTIONS } from './Report';
import { useI18n } from '../../i18n';

const ACTIONS: Record<string, string> = {
  created: 'Creación', approved: 'Aprobación', corrections_requested: 'Correcciones solicitadas'
};

export default function DiagnosisDetail() {
  const { id } = useParams();
  const { diagnoses, loading } = useWorkspace();
  const diagnosis = diagnoses.find(d => d.id === id);

  if (!diagnosis) {
    return loading ? <Skeleton rows={6} /> : (
      <EmptyState icon={FileText} title="No encontramos este diagnóstico" text="Puede que se haya eliminado o que pertenezca a otra cuenta."
        action={<Link className="link" to="/diagnosticos">Volver a diagnósticos</Link>} />
    );
  }
  return <Detail key={diagnosis.id} diagnosis={diagnosis} />;
}

function Detail({ diagnosis }: { diagnosis: Diagnosis }) {
  const { tr, language } = useI18n();
  const { user, reload } = useWorkspace();
  const { success, failure, confirm } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [notes, setNotes] = useState('');
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [versionError, setVersionError] = useState('');
  const [busy, setBusy] = useState('');
  const status = diagnosisStatus(diagnosis.status);
  const approved = diagnosis.status === 'approved';
  const result = diagnosis.result || {};

  async function refreshVersions() {
    setVersionError('');
    try { setVersions(await api.loadVersions(user.id, diagnosis.id)); }
    catch (e) { setVersionError('No se pudo cargar el historial: ' + errorText(e)); }
  }

  /** Ejecuta una operación, refresca los datos y avisa el resultado. */
  async function act(key: string, work: () => Promise<string>, done: string) {
    setBusy(key);
    try {
      const warning = await work();
      await reload();
      if (showVersions) await refreshVersions();
      if (warning) failure(warning); else success(done);
      return true;
    } catch (e) {
      failure(errorText(e));
      return false;
    } finally {
      setBusy('');
    }
  }

  async function startEditing() {
    if (approved && !await confirm({ title: 'Editar un diagnóstico aprobado', confirmLabel: 'Editar',
      message: 'Al guardar cambios vuelve a quedar pendiente y sale de la cartera de aprobados.' })) return;
    setEditing(true);
  }

  async function restoreVersion(version: Version) {
    if (!await confirm({ title: `Restaurar la versión ${version.version_number}`, confirmLabel: 'Restaurar',
      message: 'La versión actual se conserva en el historial y la restauración se registra como una versión nueva. El diagnóstico queda pendiente.' })) return;
    if (await act('restore', () => api.restore(user.id, diagnosis, version), 'Versión restaurada.')) setShowVersions(false);
  }

  if (editing) {
    return <Editor diagnosis={diagnosis} onClose={() => setEditing(false)} />;
  }

  return (
    <>
      <PageHeader title={diagnosis.company_name}
        back={<Link className="link back" to="/diagnosticos"><ArrowLeft size={16} aria-hidden />{tr('Diagnósticos')}</Link>}
        description={<><Badge tone={status.tone}>{status.label}</Badge> {diagnosis.industry} · {language === 'en' ? 'Created on' : 'Creado el'} {formatDate(diagnosis.created_at, language === 'en' ? 'en-US' : 'es-AR')}
          {approved && ` · ${language === 'en' ? 'Approved on' : 'Aprobado el'} ${formatDate(diagnosis.approved_at, language === 'en' ? 'en-US' : 'es-AR')}`}</>}
        actions={<>
          <Button variant="tertiary" icon={History} onClick={() => { setShowVersions(true); refreshVersions(); }}>{tr('Versiones')}</Button>
          <Button icon={Pencil} onClick={startEditing}>{tr('Editar')}</Button>
          {!approved && <>
            <Button icon={MessageSquareWarning} onClick={() => { setNotes(diagnosis.correction_notes || ''); setCorrecting(true); }}>{tr('Pedir correcciones')}</Button>
            <Button variant="primary" icon={Check} loading={busy === 'approve'}
              onClick={() => act('approve', () => api.approve(user.id, diagnosis), 'Diagnóstico aprobado.')}>{tr('Aprobar')}</Button>
          </>}
        </>} />

      {diagnosis.status === 'corrections_requested' && diagnosis.correction_notes && (
        <div className="alert alert-warning"><MessageSquareWarning size={20} aria-hidden />
          <span className="pre"><b>{tr('Observaciones del consultor:')}</b> {diagnosis.correction_notes}</span></div>
      )}

      <div className="detail">
        <div>
          <Report result={result} />
          <p className="muted">{result.disclaimer || (language === 'en' ? 'This diagnosis requires review and approval by the consultant.' : 'Este diagnóstico requiere revisión y aprobación del consultor.')}</p>
        </div>
        <aside>
          <nav className="toc" aria-label={tr("Secciones del diagnóstico")}>
            {SECTIONS.map(([anchor, label]) => <a key={anchor} href={`#${anchor}`}>{label}</a>)}
          </nav>
          <Association key={`${diagnosis.client_id}-${diagnosis.project_id}`} diagnosis={diagnosis} />
          <Panel title={tr("Pedido original")}>
            <h3>{tr('Problema')}</h3><p className="pre">{diagnosis.challenge}</p>
            <h3>{tr('Resultado buscado')}</h3><p className="pre">{diagnosis.desired_outcome}</p>
          </Panel>
        </aside>
      </div>

      {correcting && (
        <Dialog title="Pedir correcciones" onClose={() => setCorrecting(false)} busy={busy === 'correct'} footer={<>
          <Button onClick={() => setCorrecting(false)}>{tr('Cancelar')}</Button>
          <Button variant="primary" loading={busy === 'correct'} disabled={!notes.trim()} onClick={async () => {
            if (await act('correct', () => api.requestCorrections(user.id, diagnosis, notes), 'Solicitud registrada.')) setCorrecting(false);
          }}>{tr('Registrar solicitud')}</Button>
        </>}>
          <TextArea label="¿Qué necesita corregirse?" autoFocus rows={6} value={notes} onChange={e => setNotes(e.target.value)}
            hint="Queda guardado en el diagnóstico y en su historial." />
        </Dialog>
      )}

      {showVersions && (
        <Dialog side title="Historial de versiones" onClose={() => setShowVersions(false)} busy={busy === 'restore'}>
          {versionError ? <ErrorState message={versionError} onRetry={refreshVersions} />
            : !versions ? <Skeleton />
            : !versions.length ? <p>{tr('No hay versiones registradas.')}</p>
            : <ol className="timeline">{versions.map(v => (
              <li key={v.id}>
                <b>{language === 'en' ? 'Version' : 'Versión'} {v.version_number}: {tr(ACTIONS[v.action] || 'Edición o restauración')}</b>
                <small>{new Date(v.created_at).toLocaleString(language === 'en' ? 'en-US' : 'es-AR')}</small>
                <p className="pre">{v.notes || tr('Sin observaciones.')}</p>
                <Button compact icon={RotateCcw} disabled={!!busy} onClick={() => restoreVersion(v)}>{tr('Restaurar')}</Button>
              </li>
            ))}</ol>}
        </Dialog>
      )}
    </>
  );
}

function Association({ diagnosis }: { diagnosis: Diagnosis }) {
  const { tr } = useI18n();
  const { user, clients, projects, reload } = useWorkspace();
  const { success, failure } = useFeedback();
  const [clientId, setClientId] = useState(diagnosis.client_id || '');
  const [projectId, setProjectId] = useState(diagnosis.project_id || '');
  const [saving, setSaving] = useState(false);
  const changed = clientId !== (diagnosis.client_id || '') || projectId !== (diagnosis.project_id || '');

  async function save() {
    const project = projects.find(p => p.id === projectId);
    if (projectId && !project) return failure('El proyecto seleccionado ya no existe.');
    if (project?.client_id && project.client_id !== clientId) return failure('El proyecto seleccionado pertenece a otro cliente.');
    setSaving(true);
    try {
      await api.linkDiagnosis(user.id, diagnosis.id, clientId, projectId);
      await reload();
      success('Asociación guardada.');
    } catch (e) {
      failure('No se pudo vincular el diagnóstico: ' + errorText(e));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Panel title={tr("Cliente y proyecto")}>
      <div className="form">
        <Select label="Cliente" value={clientId} onChange={e => { setClientId(e.target.value); setProjectId(''); }}>
          <option value="">{tr('Sin cliente')}</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select label="Proyecto" value={projectId} disabled={!clientId} onChange={e => setProjectId(e.target.value)}>
          <option value="">{tr('Sin proyecto')}</option>
          {projects.filter(p => p.client_id === clientId).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
        <Button onClick={save} loading={saving} disabled={!changed}>{tr('Guardar asociación')}</Button>
      </div>
    </Panel>
  );
}

function Editor({ diagnosis, onClose }: { diagnosis: Diagnosis; onClose: () => void }) {
  const { tr, language } = useI18n();
  const { user, reload } = useWorkspace();
  const { success, failure, confirm } = useFeedback();
  const navigate = useNavigate();
  const [input, setInput] = useState({
    company_name: diagnosis.company_name, industry: diagnosis.industry || '',
    challenge: diagnosis.challenge, desired_outcome: diagnosis.desired_outcome
  });
  const [result, setResult] = useState<any>(() => JSON.parse(JSON.stringify(diagnosis.result || {})));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  const bindInput = (key: keyof typeof input) => ({
    value: input[key],
    onChange: (e: { target: { value: string } }) => { setInput({ ...input, [key]: e.target.value }); setDirty(true); }
  });
  const set = (key: string, value: unknown) => { setResult({ ...result, [key]: value }); setDirty(true); };

  async function cancel() {
    if (dirty && !await confirm({ title: 'Descartar cambios', message: 'Los cambios sin guardar se pierden.', confirmLabel: 'Descartar', destructive: true })) return;
    onClose();
  }

  async function save() {
    if (Object.values(input).some(value => !value.trim())) return failure('Completá todos los campos antes de guardar.');
    setSaving(true);
    try {
      const trimmed = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, v.trim()])) as typeof input;
      const warning = await api.saveEdit(user.id, diagnosis.id, trimmed, result, notes);
      await reload();
      if (warning) failure(warning); else success('Nueva versión guardada.');
      onClose();
      navigate(`/diagnosticos/${diagnosis.id}`, { replace: true });
    } catch (e) {
      failure('No se pudieron guardar los cambios: ' + errorText(e));
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader title={`Editar: ${diagnosis.company_name}`} description={tr("Los cambios se guardan como una versión nueva.")}
        actions={<>
          <Button onClick={cancel} disabled={saving}>{tr('Cancelar')}</Button>
          <Button variant="primary" onClick={save} loading={saving}>{tr('Guardar nueva versión')}</Button>
        </>} />
      <Panel title="Contexto">
        <div className="form">
          <div className="form-grid">
            <TextInput label="Empresa o proyecto" {...bindInput('company_name')} />
            <TextInput label="Industria" {...bindInput('industry')} />
          </div>
          <TextArea label="Problema empresarial" {...bindInput('challenge')} />
          <TextArea label="Resultado buscado" rows={3} {...bindInput('desired_outcome')} />
        </div>
      </Panel>
      <Panel title="Contenido del diagnóstico">
        <div className="form">
          <TextArea label="Comprensión del negocio" value={result.business_summary || ''} onChange={e => set('business_summary', e.target.value)} />
          <TextArea label="Problema estructurado" value={result.problem_statement || ''} onChange={e => set('problem_statement', e.target.value)} />
          {([['objectives', 'Objetivos'], ['analytical_questions', 'Preguntas analíticas'], ['data_requirements', 'Datos necesarios']] as const).map(([key, label]) => (
            <TextArea key={key} label={label} hint={tr("Uno por línea.")} rows={5}
              value={(result[key] || []).join('\n')} onChange={e => set(key, e.target.value.split('\n'))} />
          ))}
          <TextArea label="Observaciones de esta edición" rows={3} value={notes} onChange={e => setNotes(e.target.value)} />
        </div>
      </Panel>
    </>
  );
}
