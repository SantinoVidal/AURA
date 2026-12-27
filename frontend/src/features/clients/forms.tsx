import { useState, type FormEvent } from 'react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../data/workspace';
import { errorText, PROJECT_STATUSES, type Client, type Project } from '../../data/types';
import { useFeedback } from '../../ui/feedback';
import Dialog from '../../ui/Dialog';
import { Button, ErrorState, Select, TextArea, TextInput } from '../../ui';

function useSave(table: 'clients' | 'projects', id: string | undefined, onClose: () => void, done: string) {
  const { user, reload } = useWorkspace();
  const { success } = useFeedback();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function save(payload: Record<string, unknown>) {
    setSaving(true);
    setError('');
    try {
      const query = id
        ? supabase.from(table).update(payload).eq('id', id).eq('owner_id', user.id)
        : supabase.from(table).insert({ ...payload, owner_id: user.id });
      const { error } = await query;
      if (error) throw error;
      await reload();
      success(done);
      onClose();
    } catch (e) {
      setError('No se pudo guardar: ' + errorText(e));
      setSaving(false);
    }
  }
  return { save, saving, error };
}

export function ClientForm({ client, onClose }: { client?: Client; onClose: () => void }) {
  const [form, setForm] = useState({
    name: client?.name || '', industry: client?.industry || '', email: client?.email || '', notes: client?.notes || ''
  });
  const { save, saving, error } = useSave('clients', client?.id, onClose, client ? 'Cliente actualizado.' : 'Cliente registrado.');
  const bind = (key: keyof typeof form) => ({
    value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) return;
    save({
      name: form.name.trim(), industry: form.industry.trim() || null,
      email: form.email.trim() || null, notes: form.notes.trim() || null
    });
  }

  return (
    <Dialog side title={client ? 'Editar cliente' : 'Nuevo cliente'} onClose={onClose} busy={saving}>
      <form className="form" onSubmit={submit}>
        <TextInput label="Nombre de la empresa o cliente" required autoFocus {...bind('name')} />
        <TextInput label="Industria o sector" {...bind('industry')} />
        <TextInput label="Correo electrónico" type="email" {...bind('email')} />
        <TextArea label="Notas" rows={4} {...bind('notes')} />
        {error && <ErrorState message={error} />}
        <div className="form-actions">
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving} disabled={!form.name.trim()}>Guardar cliente</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function ProjectForm({ project, clientId = '', onClose }: { project?: Project; clientId?: string; onClose: () => void }) {
  const { clients } = useWorkspace();
  const [form, setForm] = useState({
    name: project?.name || '', description: project?.description || '',
    client_id: project?.client_id || clientId, status: project?.status || 'active'
  });
  const { save, saving, error } = useSave('projects', project?.id, onClose, project ? 'Proyecto actualizado.' : 'Proyecto creado.');
  const bind = (key: keyof typeof form) => ({
    value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) return;
    save({
      name: form.name.trim(), description: form.description.trim() || null,
      client_id: form.client_id || null, status: form.status
    });
  }

  return (
    <Dialog side title={project ? 'Editar proyecto' : 'Nuevo proyecto'} onClose={onClose} busy={saving}>
      <form className="form" onSubmit={submit}>
        <TextInput label="Nombre del proyecto" required autoFocus {...bind('name')} />
        <Select label="Cliente asociado" {...bind('client_id')}>
          <option value="">Sin cliente</option>
          {clients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <TextArea label="Descripción" {...bind('description')} />
        <Select label="Estado" {...bind('status')}>
          {PROJECT_STATUSES.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
        </Select>
        {error && <ErrorState message={error} />}
        <div className="form-actions">
          <Button onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="primary" loading={saving} disabled={!form.name.trim()}>Guardar proyecto</Button>
        </div>
      </form>
    </Dialog>
  );
}
