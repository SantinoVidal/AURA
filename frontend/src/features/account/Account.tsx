import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useWorkspace } from '../../data/workspace';
import { errorText } from '../../data/types';
import { useFeedback } from '../../ui/feedback';
import Dialog from '../../ui/Dialog';
import { Button, ErrorState, PageHeader, Panel, TextInput } from '../../ui';
import { useI18n } from '../../i18n';

export default function Account({ onAccountDeleted }: { onAccountDeleted: () => Promise<void> }) {
  const { user } = useWorkspace();
  const { language } = useI18n();
  const { success, failure } = useFeedback();
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  async function exportData() {
    setExporting(true);
    try {
      const tables = [['clients', 'owner_id'], ['projects', 'owner_id'], ['diagnoses', 'owner_id'], ['diagnosis_versions', 'owner_id'], ['data_analyses', 'user_id']] as const;
      const records: Record<string, unknown[]> = {};
      for (const [table, ownerColumn] of tables) {
        const all: unknown[] = [];
        for (let offset = 0; ; offset += 1000) {
          const { data, error } = await supabase.from(table).select('*').eq(ownerColumn, user.id).range(offset, offset + 999);
          if (error) throw error;
          all.push(...(data || []));
          if (!data || data.length < 1000) break;
        }
        records[table] = all;
      }
      const payload = { application: 'AURA', exported_at: new Date().toISOString(), account: { id: user.id, email: user.email || null, created_at: user.created_at || null }, data: records };
      const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `aura-datos-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      success('La exportación se generó correctamente.');
    } catch {
      failure('No se pudieron exportar todos tus datos. Intentá nuevamente.');
    } finally {
      setExporting(false);
    }
  }

  async function deleteAccount() {
    if (text !== (language === 'en' ? 'DELETE' : 'ELIMINAR')) return;
    setDeleting(true);
    setError('');
    try {
      const { data: session, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session.session?.access_token) throw new Error('Tu sesión no está disponible. Volvé a iniciar sesión.');
      const response = await fetch('/.netlify/functions/delete-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.session.access_token}` },
        body: JSON.stringify({ confirmation: 'ELIMINAR' })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'No se pudo eliminar la cuenta.');
      await onAccountDeleted();
    } catch (e) {
      setError(errorText(e));
      setDeleting(false);
    }
  }

  return (
    <>
      <PageHeader title={language === 'en' ? 'Privacy & account' : 'Privacidad y cuenta'} description={language === 'en' ? 'Export a copy of your information or manage your account.' : 'Exportá una copia de tu información o administrá tu cuenta.'} />
      <Panel title={language === 'en' ? 'Your account' : 'Tu cuenta'}>
        <dl className="facts">
          <dt>{language === 'en' ? 'Email' : 'Correo'}</dt><dd>{user.email || (language === 'en' ? 'No email' : 'Sin correo')}</dd>
          <dt>{language === 'en' ? 'Sign-in' : 'Acceso'}</dt><dd>{language === 'en' ? 'Google via Supabase' : 'Google, mediante Supabase'}</dd>
        </dl>
      </Panel>
      <Panel title={language === 'en' ? 'Export my data' : 'Exportar mis datos'} description={language === 'en' ? 'A JSON file with clients, projects, diagnostics, versions, and saved analyses.' : 'Un archivo JSON con clientes, proyectos, diagnósticos, versiones y análisis guardados.'}>
        <Button variant="primary" icon={Download} onClick={exportData} loading={exporting}>{language === 'en' ? 'Download my data' : 'Descargar mis datos'}</Button>
      </Panel>
      <Panel title={language === 'en' ? 'Delete account' : 'Eliminar cuenta'} className="danger-zone" description={language === 'en' ? 'Deletion is permanent. Download anything you want to keep first.' : 'La eliminación es permanente. Descargá antes lo que quieras conservar.'}>
        <Button variant="danger" icon={Trash2} onClick={() => { setText(''); setError(''); setOpen(true); }}>{language === 'en' ? 'Delete account and data' : 'Eliminar cuenta y datos'}</Button>
      </Panel>
      {open && (
        <Dialog title={language === 'en' ? 'Delete your account' : 'Eliminar tu cuenta'} onClose={() => setOpen(false)} busy={deleting} footer={<>
          <Button onClick={() => setOpen(false)} disabled={deleting}>{language === 'en' ? 'Cancel' : 'Cancelar'}</Button>
          <Button variant="danger" onClick={deleteAccount} loading={deleting} disabled={text !== (language === 'en' ? 'DELETE' : 'ELIMINAR')}>{language === 'en' ? 'Delete permanently' : 'Eliminar definitivamente'}</Button>
        </>}>
          <p>{language === 'en' ? 'Your user account and associated data will be deleted. This cannot be undone.' : 'Se eliminan tu usuario y los datos asociados. No se puede deshacer.'}</p>
          <TextInput label={language === 'en' ? 'Type DELETE to confirm' : 'Escribí ELIMINAR para confirmar'} autoComplete="off" value={text} onChange={e => setText(e.target.value)} />
          {error && <ErrorState message={error} />}
        </Dialog>
      )}
    </>
  );
}
