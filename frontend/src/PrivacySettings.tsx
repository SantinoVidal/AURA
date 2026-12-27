import { useState } from 'react';
import { Download, ShieldCheck, Trash2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { supabase } from './lib/supabase';
type Props = { user: any; onAccountDeleted: () => Promise<void> };
export default function PrivacySettings({ user, onAccountDeleted }: Props) {
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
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
    const confirmation=window.prompt('Esta acción es irreversible. Para confirmar, escribí ELIMINAR en mayúsculas.');
    if(confirmation!=='ELIMINAR') return;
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
  return <section style={{maxWidth:850}}>
    <div className="eyebrow">DATOS PERSONALES Y SEGURIDAD</div><h1>Privacidad y cuenta</h1>
    <p style={{color:'#9eabb3',lineHeight:1.7}}>Administrá una copia de tus datos o solicitá la eliminación permanente de tu cuenta y de la información asociada.</p>
    <div style={{background:'#202d36',border:'1px solid #35434d',borderRadius:12,padding:22,marginTop:24}}>
      <h2 style={{display:'flex',alignItems:'center',gap:10,fontSize:18}}><Download size={19}/> Exportar mis datos</h2>
      <p style={{color:'#b5c0c7',lineHeight:1.6}}>Descargá un archivo JSON con tus clientes, proyectos, diagnósticos, versiones e historiales de análisis guardados.</p>
      <button className="primary" onClick={exportData} disabled={exporting}>{exporting?'Preparando exportación...':'Descargar mis datos'}</button>
    </div>
    <div style={{background:'#202d36',border:'1px solid #35434d',borderRadius:12,padding:22,marginTop:18}}>
      <h2 style={{display:'flex',alignItems:'center',gap:10,fontSize:18}}><ShieldCheck size={19}/> Tu cuenta</h2>
      <p style={{color:'#b5c0c7',lineHeight:1.6}}>Cuenta activa: {user.email||user.id}. La eliminación borra tus registros asociados y tu usuario de acceso. Esta acción no se puede deshacer.</p>
      <div style={{display:'flex',gap:10,alignItems:'flex-start',color:'#e7c98f',fontSize:13,lineHeight:1.5,margin:'16px 0'}}><AlertTriangle size={18}/> Antes de eliminar la cuenta, descargá la información que quieras conservar.</div>
      <button onClick={deleteAccount} disabled={deleting} style={{background:'#7f3434',color:'#fff',border:0,borderRadius:8,padding:'12px 16px',display:'inline-flex',alignItems:'center',gap:8,cursor:deleting?'wait':'pointer'}}><Trash2 size={16}/>{deleting?'Eliminando cuenta...':'Eliminar cuenta y datos'}</button>
    </div>
    {message&&<p role="status" style={{color:'#9dd6b1',display:'flex',gap:8,alignItems:'center'}}><CheckCircle2 size={17}/>{message}</p>}
    {error&&<p role="alert" style={{color:'#ffaaa0'}}>{error}</p>}
  </section>;
}