import { useState } from 'react';
import { Download, ShieldCheck, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { supabase } from './lib/supabase';
type Props = { user: any; onAccountDeleted: () => Promise<void> };
export default function PrivacySettings({ user, onAccountDeleted }: Props) {
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  async function exportData() {
    setExporting(true); setMessage(''); setError('');
    try {
      const tables = [['clients','owner_id'],['projects','owner_id'],['diagnoses','owner_id'],['diagnosis_versions','owner_id'],['data_analyses','user_id']] as const;
      const records: Record<string, unknown[]> = {};
      for (const [table, ownerColumn] of tables) {
        const allRows: unknown[] = [];
        for (let offset = 0; ; offset += 1000) {
          const { data, error: queryError } = await supabase.from(table).select('*').eq(ownerColumn, user.id).range(offset, offset + 999);
          if (queryError) throw queryError;
          allRows.push(...(data || []));
          if (!data || data.length < 1000) break;
        }
        records[table] = allRows;
      }
      const payload = { application:'AURA', exported_at:new Date().toISOString(), account:{id:user.id,email:user.email||null,created_at:user.created_at||null}, data:records };
      const blob = new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
      const url = URL.createObjectURL(blob); const link = document.createElement('a');
      link.href=url; link.download=`aura-datos-${new Date().toISOString().slice(0,10)}.json`;
      document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
      setMessage('La exportación se generó correctamente.');
    } catch { setError('No se pudieron exportar todos tus datos. Intentá nuevamente.'); }
    finally { setExporting(false); }
  }
  async function deleteAccount() {
    setError(''); setMessage('');
    if(confirmationText!=='ELIMINAR') return;
    setDeleting(true);
    try {
      const {data:sessionData,error:sessionError}=await supabase.auth.getSession();
      if(sessionError||!sessionData.session?.access_token) throw new Error('Tu sesión no está disponible. Volvé a iniciar sesión.');
      const response=await fetch('/.netlify/functions/delete-account',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${sessionData.session.access_token}`},body:JSON.stringify({confirmation:'ELIMINAR'})});
      const result=await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(result.error||'No se pudo eliminar la cuenta.');
      await onAccountDeleted();
    } catch(e) { setError(e instanceof Error?e.message:'No se pudo eliminar la cuenta.'); }
    finally { setDeleting(false); }
  }
  return (
    <section className="aura-settings">
      <div className="aura-settings-heading">
        <div>
          <div className="eyebrow">DATOS PERSONALES Y SEGURIDAD</div>
          <h1>Privacidad y cuenta</h1>
          <p>Tenés el control de tu información. Exportá una copia de tus datos o administrá tu cuenta.</p>
        </div>
        <div className="aura-settings-shield"><ShieldCheck size={30}/><span>CUENTA PROTEGIDA</span></div>
      </div>

      <div className="aura-settings-grid">
        <article className="aura-settings-card">
          <div className="aura-settings-icon"><Download size={23}/></div>
          <div className="aura-settings-copy">
            <span className="aura-settings-kicker">PORTABILIDAD</span>
            <h2>Exportar mis datos</h2>
            <p>Descargá un archivo JSON con tus clientes, proyectos, diagnósticos, versiones e historiales de análisis guardados.</p>
            <ul><li>Información de tu cartera</li><li>Diagnósticos y versiones</li><li>Historial de análisis</li></ul>
            <button className="primary" onClick={exportData} disabled={exporting}>
              <Download size={17}/>{exporting?'Preparando exportación...':'Descargar mis datos'}
            </button>
          </div>
        </article>

        <article className="aura-settings-card aura-settings-account">
          <div className="aura-settings-icon"><ShieldCheck size={23}/></div>
          <div className="aura-settings-copy">
            <span className="aura-settings-kicker">CUENTA Y ACCESO</span>
            <h2>Tu cuenta AURA</h2>
            <p>La cuenta activa y sus datos están asociados a esta dirección:</p>
            <div className="aura-account-identity"><span>{(user.email||'A').slice(0,1).toUpperCase()}</span><div><b>{user.email||'Cuenta activa'}</b><small>Autenticación segura</small></div></div>
            <div className="aura-settings-warning"><AlertTriangle size={18}/><span>La eliminación es permanente. Descargá primero la información que quieras conservar.</span></div>
            <button className="aura-danger-button" onClick={()=>{setConfirmationText('');setDeleteConfirmOpen(true);}} disabled={deleting}>
              <Trash2 size={17}/>Eliminar cuenta y datos
            </button>
          </div>
        </article>
      </div>

      {message&&<div className="aura-settings-message" role="status"><CheckCircle2 size={18}/>{message}</div>}
      {error&&<div className="aura-settings-error" role="alert"><AlertTriangle size={18}/>{error}</div>}

      {deleteConfirmOpen&&(
        <div className="aura-modal-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!deleting)setDeleteConfirmOpen(false);}}>
          <section className="aura-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-account-title">
            <div className="aura-modal-warning"><AlertTriangle size={24}/></div>
            <span className="aura-settings-kicker">ACCIÓN IRREVERSIBLE</span>
            <h2 id="delete-account-title">Eliminar tu cuenta</h2>
            <p>Se eliminarán tu usuario y los datos asociados. Esta acción no se puede deshacer.</p>
            <label htmlFor="delete-confirmation">Escribí ELIMINAR para confirmar</label>
            {error&&<div className="aura-settings-error" role="alert"><AlertTriangle size={17}/>{error}</div>}
            <input id="delete-confirmation" value={confirmationText} onChange={event=>setConfirmationText(event.target.value)} autoComplete="off" placeholder="ELIMINAR"/>
            <div className="aura-modal-actions">
              <button onClick={()=>setDeleteConfirmOpen(false)} disabled={deleting}>Cancelar</button>
              <button className="aura-danger-button" onClick={deleteAccount} disabled={deleting||confirmationText!=='ELIMINAR'}>
                <Trash2 size={16}/>{deleting?'Eliminando...':'Eliminar definitivamente'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}