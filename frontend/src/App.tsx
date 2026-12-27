
import { useState, useEffect, useRef } from 'react';
import {
 Activity, ArrowRight, BarChart3, BriefcaseBusiness, Check,
 Database, Layers3, Lightbulb, MessageSquareText, ShieldCheck,
 Sparkles, Target, LogOut, Chrome, AlertCircle, ClipboardList,
 Wrench, PackageCheck, CircleCheck, History, FileText, Pencil,
 Save, X, RefreshCw, Archive, CheckCircle2
} from 'lucide-react';
import { supabase } from './lib/supabase';

export default function App() {
 const [user,setUser]=useState<any>(null);
 const [authLoading,setAuthLoading]=useState(true);
 const [loginLoading,setLoginLoading]=useState(false);
 const [page,setPage]=useState('Inicio');

 const [company,setCompany]=useState('');
 const [industry,setIndustry]=useState('');
 const [challenge,setChallenge]=useState('');
 const [outcome,setOutcome]=useState('');

 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [result,setResult]=useState<any>(null);
 const [diagnosisId,setDiagnosisId]=useState<string|null>(null);
 const [reviewStatus,setReviewStatus]=useState('pending');

 const [diagnoses,setDiagnoses]=useState<any[]>([]);
 const [historyLoading,setHistoryLoading]=useState(false);
 const [selectedDiagnosis,setSelectedDiagnosis]=useState(false);

 const [editing,setEditing]=useState(false);
 const [savingEdit,setSavingEdit]=useState(false);
 const [editResult,setEditResult]=useState<any>(null);
 const [editCompany,setEditCompany]=useState('');
 const [editIndustry,setEditIndustry]=useState('');
 const [editChallenge,setEditChallenge]=useState('');
 const [editOutcome,setEditOutcome]=useState('');
 const [editNotes,setEditNotes]=useState('');

 const [showCorrectionForm,setShowCorrectionForm]=useState(false);
 const [correctionNotes,setCorrectionNotes]=useState('');
 const [savingCorrection,setSavingCorrection]=useState(false);

 const [versions,setVersions]=useState<any[]>([]);
 const [versionsLoading,setVersionsLoading]=useState(false);
 const [showVersions,setShowVersions]=useState(false);
 const [restoringVersion,setRestoringVersion]=useState<string|null>(null);

 const resultRef=useRef<HTMLElement>(null);
 const API=import.meta.env.VITE_API_URL||(import.meta.env.DEV?'http://localhost:8000':'');

 useEffect(()=>{
  supabase.auth.getSession().then(({data})=>{
   setUser(data.session?.user??null);
   setAuthLoading(false);
  });

  const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,session)=>{
   setUser(session?.user??null);
   setAuthLoading(false);
  });

  return ()=>subscription.unsubscribe();
 },[]);

 useEffect(()=>{
  if(user)loadDiagnoses();
  else setDiagnoses([]);
 },[user]);

 async function loadDiagnoses(){
  if(!user)return;

  setHistoryLoading(true);

  const {data,error}=await supabase
   .from('diagnoses')
   .select('id,company_name,industry,challenge,desired_outcome,result,status,correction_notes,approved_at,created_at,updated_at')
   .eq('owner_id',user.id)
   .order('created_at',{ascending:false});

  if(error)setError('No se pudo cargar el historial: '+error.message);
  else setDiagnoses(data||[]);

  setHistoryLoading(false);
 }

 async function loadVersions(id:string){
  if(!user)return;

  setVersionsLoading(true);
  setShowVersions(true);

  const {data,error}=await supabase
   .from('diagnosis_versions')
   .select('id,version_number,action,snapshot,notes,created_at')
   .eq('diagnosis_id',id)
   .eq('owner_id',user.id)
   .order('version_number',{ascending:false});

  if(error)setError('No se pudo cargar el historial: '+error.message);
  else setVersions(data||[]);

  setVersionsLoading(false);
 }

 async function login(){
  setLoginLoading(true);
  setError('');

  const {error}=await supabase.auth.signInWithOAuth({
   provider:'google',
   options:{redirectTo:window.location.origin}
  });

  if(error){
   setError(error.message);
   setLoginLoading(false);
  }
 }

 async function logout(){
  const {error}=await supabase.auth.signOut();

  if(error)setError(error.message);
  else{
   setResult(null);
   setDiagnosisId(null);
   setReviewStatus('pending');
   setPage('Inicio');
  }
 }

 async function run(){
  if(!user)return;

  setLoading(true);
  setError('');
  setResult(null);
  setDiagnosisId(null);
  setReviewStatus('pending');
  setSelectedDiagnosis(false);
  setEditing(false);
  setShowVersions(false);

  try{
   const response=await fetch(API+'/api/v1/translation',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
     company_name:company,
     industry,
     challenge,
     desired_outcome:outcome
    })
   });

   const data=await response.json().catch(()=>({}));

   if(!response.ok)throw new Error(data.error||'Error '+response.status);

   const {data:saved,error:saveError}=await supabase
    .from('diagnoses')
    .insert({
     owner_id:user.id,
     company_name:company,
     industry,
     challenge,
     desired_outcome:outcome,
     result:data,
     status:'pending'
    })
    .select('id')
    .single();

   if(saveError)throw new Error('No se pudo guardar: '+saveError.message);

   setResult(data);
   setDiagnosisId(saved.id);
   setReviewStatus('pending');

   const {error:versionError}=await supabase
    .from('diagnosis_versions')
    .insert({
     diagnosis_id:saved.id,
     owner_id:user.id,
     version_number:1,
     action:'created',
     snapshot:data,
     notes:'Diagnóstico inicial generado por AURA'
    });

   if(versionError){
    setError('Diagnóstico guardado, pero no se pudo registrar la versión inicial.');
   }

   await loadDiagnoses();

   setTimeout(()=>{
    resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
   },150);

  }catch(e){
   setError(e instanceof Error?e.message:'Error inesperado');
  }finally{
   setLoading(false);
  }
 }

 function openDiagnosis(item:any){
  setCompany(item.company_name||'');
  setIndustry(item.industry||'');
  setChallenge(item.challenge||'');
  setOutcome(item.desired_outcome||'');
  setResult(item.result||{});
  setDiagnosisId(item.id);
  setReviewStatus(item.status||'pending');
  setCorrectionNotes(item.correction_notes||'');
  setSelectedDiagnosis(true);
  setEditing(false);
  setShowVersions(false);
  setShowCorrectionForm(false);
  setError('');
  setPage('Business-to-Technology');

  setTimeout(()=>{
   resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
  },150);
 }

 function newDiagnosis(){
  setResult(null);
  setDiagnosisId(null);
  setReviewStatus('pending');
  setSelectedDiagnosis(false);
  setEditing(false);
  setShowVersions(false);
  setShowCorrectionForm(false);
  setCompany('');
  setIndustry('');
  setChallenge('');
  setOutcome('');
  setCorrectionNotes('');
  setError('');
  setPage('Business-to-Technology');
 }

 function startEditing(){
  setEditCompany(company);
  setEditIndustry(industry);
  setEditChallenge(challenge);
  setEditOutcome(outcome);
  setEditResult(JSON.parse(JSON.stringify(result)));
  setEditNotes('');
  setEditing(true);
  setError('');
 }

 function cancelEditing(){
  setEditing(false);
  setEditResult(null);
  setError('');
 }

 async function saveEdit(){
  if(!user||!diagnosisId||!editResult)return;

  if(!editCompany.trim()||!editIndustry.trim()||!editChallenge.trim()||!editOutcome.trim()){
   setError('Completá todos los campos antes de guardar.');
   return;
  }

  setSavingEdit(true);
  setError('');

  try{
   const {data:existing,error:versionsError}=await supabase
    .from('diagnosis_versions')
    .select('version_number')
    .eq('diagnosis_id',diagnosisId)
    .eq('owner_id',user.id)
    .order('version_number',{ascending:false})
    .limit(1);

   if(versionsError)throw versionsError;

   const nextVersion=(existing?.[0]?.version_number||1)+1;

   const snapshot={
    company_name:editCompany.trim(),
    industry:editIndustry.trim(),
    challenge:editChallenge.trim(),
    desired_outcome:editOutcome.trim(),
    result:editResult
   };

   const {error:updateError}=await supabase
    .from('diagnoses')
    .update({
     company_name:snapshot.company_name,
     industry:snapshot.industry,
     challenge:snapshot.challenge,
     desired_outcome:snapshot.desired_outcome,
     result:editResult,
     status:'editing',
     correction_notes:null,
     approved_at:null,
     updated_at:new Date().toISOString()
    })
    .eq('id',diagnosisId)
    .eq('owner_id',user.id);

   if(updateError)throw updateError;

   const {error:historyError}=await supabase
    .from('diagnosis_versions')
    .insert({
     diagnosis_id:diagnosisId,
     owner_id:user.id,
     version_number:nextVersion,
     action:'edited',
     snapshot,
     notes:editNotes.trim()||'Edición manual del diagnóstico'
    });

   if(historyError){
    setError('Los cambios se guardaron, pero hubo un problema con el historial: '+historyError.message);
   }

   setCompany(snapshot.company_name);
   setIndustry(snapshot.industry);
   setChallenge(snapshot.challenge);
   setOutcome(snapshot.desired_outcome);
   setResult(editResult);
   setReviewStatus('editing');
   setCorrectionNotes('');
   setEditing(false);
   setShowCorrectionForm(false);

   await loadDiagnoses();
   await loadVersions(diagnosisId);

  }catch(e){
   setError('No se pudieron guardar los cambios: '+(e instanceof Error?e.message:'Error inesperado'));
  }finally{
   setSavingEdit(false);
  }
 }

 async function requestCorrections(){
  if(!user||!diagnosisId)return;

  if(!correctionNotes.trim()){
   setError('Escribí las observaciones antes de solicitar correcciones.');
   return;
  }

  setSavingCorrection(true);
  setError('');

  try{
   const {data:existing,error:versionsError}=await supabase
    .from('diagnosis_versions')
    .select('version_number')
    .eq('diagnosis_id',diagnosisId)
    .eq('owner_id',user.id)
    .order('version_number',{ascending:false})
    .limit(1);

   if(versionsError)throw versionsError;

   const nextVersion=(existing?.[0]?.version_number||1)+1;

   const {error:updateError}=await supabase
    .from('diagnoses')
    .update({
     status:'corrections_requested',
     correction_notes:correctionNotes.trim(),
     approved_at:null,
     updated_at:new Date().toISOString()
    })
    .eq('id',diagnosisId)
    .eq('owner_id',user.id);

   if(updateError)throw updateError;

   const {error:historyError}=await supabase
    .from('diagnosis_versions')
    .insert({
     diagnosis_id:diagnosisId,
     owner_id:user.id,
     version_number:nextVersion,
     action:'corrections_requested',
     snapshot:{
      company_name:company,
      industry,
      challenge,
      desired_outcome:outcome,
      result
     },
     notes:correctionNotes.trim()
    });

   if(historyError){
    setError('La solicitud se guardó, pero no se pudo registrar su versión: '+historyError.message);
   }

   setReviewStatus('corrections_requested');
   setCorrectionNotes(correctionNotes.trim());
   setShowCorrectionForm(false);

   await loadDiagnoses();
   await loadVersions(diagnosisId);

  }catch(e){
   setError('No se pudieron solicitar las correcciones: '+(e instanceof Error?e.message:'Error inesperado'));
  }finally{
   setSavingCorrection(false);
  }
 }

 async function approveDiagnosis(){
  if(!user||!diagnosisId)return;

  setError('');

  try{
   const {data:existing,error:versionsError}=await supabase
    .from('diagnosis_versions')
    .select('version_number')
    .eq('diagnosis_id',diagnosisId)
    .eq('owner_id',user.id)
    .order('version_number',{ascending:false})
    .limit(1);

   if(versionsError)throw versionsError;

   const nextVersion=(existing?.[0]?.version_number||1)+1;

   const {error:updateError}=await supabase
    .from('diagnoses')
    .update({
     status:'approved',
     correction_notes:null,
     approved_at:new Date().toISOString(),
     updated_at:new Date().toISOString()
    })
    .eq('id',diagnosisId)
    .eq('owner_id',user.id);

   if(updateError)throw updateError;

   const {error:historyError}=await supabase
    .from('diagnosis_versions')
    .insert({
     diagnosis_id:diagnosisId,
     owner_id:user.id,
     version_number:nextVersion,
     action:'approved',
     snapshot:{
      company_name:company,
      industry,
      challenge,
      desired_outcome:outcome,
      result
     },
     notes:'Diagnóstico aprobado por el consultor'
    });

   if(historyError){
    setError('El diagnóstico se aprobó, pero no se pudo registrar la versión.');
   }

   setReviewStatus('approved');
   setCorrectionNotes('');

   await loadDiagnoses();
   await loadVersions(diagnosisId);

  }catch(e){
   setError('No se pudo aprobar el diagnóstico: '+(e instanceof Error?e.message:'Error inesperado'));
  }
 }

 async function restoreVersion(version:any){
  if(!user||!diagnosisId||!version)return;

  const confirmed=window.confirm(
   `¿Querés restaurar la versión ${version.version_number}? La versión actual se conservará en el historial y la restauración se registrará como una versión nueva.`
  );

  if(!confirmed)return;

  setRestoringVersion(version.id);
  setError('');

  try{
   const snapshot=version.snapshot||{};

   // Las versiones iniciales guardaban directamente el resultado.
   // Las versiones posteriores guardan los datos generales y el resultado.
   const restoredResult=
    snapshot.result&&typeof snapshot.result==='object'
     ?snapshot.result
     :snapshot;

   const restoredCompany=snapshot.company_name||company;
   const restoredIndustry=snapshot.industry||industry;
   const restoredChallenge=snapshot.challenge||challenge;
   const restoredOutcome=snapshot.desired_outcome||outcome;

   if(!restoredResult||typeof restoredResult!=='object'){
    throw new Error('Esta versión no contiene un diagnóstico recuperable.');
   }

   const {data:existing,error:versionsError}=await supabase
    .from('diagnosis_versions')
    .select('version_number')
    .eq('diagnosis_id',diagnosisId)
    .eq('owner_id',user.id)
    .order('version_number',{ascending:false})
    .limit(1);

   if(versionsError)throw versionsError;

   const nextVersion=(existing?.[0]?.version_number||1)+1;

   const newSnapshot={
    company_name:restoredCompany,
    industry:restoredIndustry,
    challenge:restoredChallenge,
    desired_outcome:restoredOutcome,
    result:restoredResult
   };

   const {error:updateError}=await supabase
    .from('diagnoses')
    .update({
     company_name:restoredCompany,
     industry:restoredIndustry,
     challenge:restoredChallenge,
     desired_outcome:restoredOutcome,
     result:restoredResult,
     status:'editing',
     correction_notes:null,
     approved_at:null,
     updated_at:new Date().toISOString()
    })
    .eq('id',diagnosisId)
    .eq('owner_id',user.id);

   if(updateError)throw updateError;

   const {error:historyError}=await supabase
    .from('diagnosis_versions')
    .insert({
     diagnosis_id:diagnosisId,
     owner_id:user.id,
     version_number:nextVersion,
     action:'edited',
     snapshot:newSnapshot,
     notes:`Restauración de la versión ${version.version_number}. Se creó una nueva versión para conservar el historial.`
    });

   if(historyError){
    throw new Error('El diagnóstico se restauró, pero no se pudo registrar la nueva versión: '+historyError.message);
   }

   setCompany(restoredCompany);
   setIndustry(restoredIndustry);
   setChallenge(restoredChallenge);
   setOutcome(restoredOutcome);
   setResult(restoredResult);
   setReviewStatus('editing');
   setCorrectionNotes('');
   setEditing(false);
   setShowCorrectionForm(false);
   setSelectedDiagnosis(true);

   await loadDiagnoses();
   await loadVersions(diagnosisId);

  }catch(e){
   setError('No se pudo restaurar la versión: '+(e instanceof Error?e.message:'Error inesperado'));
  }finally{
   setRestoringVersion(null);
  }
 }

 function statusLabel(status:string){
  if(status==='approved')return 'Aprobado';
  if(status==='corrections_requested')return 'Correcciones solicitadas';
  if(status==='editing')return 'Editado · Pendiente';
  return 'Pendiente';
 }

 if(authLoading){
  return <div className="empty"><Activity/><h2>Preparando AURA...</h2></div>;
 }

 if(!user){
  return (
   <div style={{minHeight:'100vh',display:'grid',placeItems:'center',background:'#101820',padding:24,color:'#fff'}}>
    <div style={{width:'100%',maxWidth:430,background:'#192630',border:'1px solid #35434d',borderRadius:18,padding:36,boxSizing:'border-box'}}>
     <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:42}}>
      <b style={{width:42,height:42,display:'grid',placeItems:'center',background:'#d5b77a',color:'#101820',fontSize:25,borderRadius:9}}>A</b>
      <div>
       <strong style={{fontSize:21,letterSpacing:2}}>AURA</strong>
       <div style={{fontSize:10,letterSpacing:1.5,color:'#aab6bd'}}>BUSINESS INTELLIGENCE</div>
      </div>
     </div>
     <div style={{fontSize:11,letterSpacing:2,color:'#d5b77a'}}>CONSULTANT WORKSPACE</div>
     <h1 style={{fontSize:34,lineHeight:1.15,margin:'15px 0'}}>Convertí desafíos en decisiones.</h1>
     <p style={{color:'#b5c0c7',lineHeight:1.7}}>Tu espacio de consultoría para conectar necesidades empresariales con datos y tecnología.</p>
     <button onClick={login} disabled={loginLoading} style={{width:'100%',padding:15,marginTop:25,border:0,borderRadius:8,background:'#d5b77a',color:'#17232b',fontWeight:700,cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',gap:10,fontSize:15}}>
      <Chrome size={19}/>{loginLoading?'Conectando...':'Continuar con Google'}
     </button>
     {error&&<p role="alert" style={{color:'#ffaaa0',fontSize:13}}>{error}</p>}
    </div>
   </div>
  );
 }

 const nav=[
  ['Inicio',BarChart3],
  ['Business-to-Technology',Layers3],
  ['Historial',History],
  ['Cartera de aprobados',Archive],
  ['Datos y análisis',Database],
  ['Clientes y proyectos',BriefcaseBusiness]
 ] as const;

 const approved=diagnoses.filter(d=>d.status==='approved');
 const pending=diagnoses.filter(d=>d.status!=='approved');

 return (
  <div className="shell">
   <aside className="sidebar">
    <div className="brand">
     <b>A</b>
     <span><strong>AURA</strong><small>BUSINESS INTELLIGENCE</small></span>
    </div>

    <label>CONSULTANT WORKSPACE</label>

    {nav.map(([n,I])=>(
     <button key={n} className={page===n?'active':''} onClick={()=>setPage(n)}>
      <I size={18}/>{n}
     </button>
    ))}

    <div className="profile"><ShieldCheck size={15}/>Entorno privado</div>

    <div style={{padding:15,borderTop:'1px solid #35434d',marginTop:15}}>
     <small style={{display:'block',color:'#9eabb3',marginBottom:8}}>SESIÓN ACTIVA</small>
     <div style={{fontSize:12,overflowWrap:'anywhere',marginBottom:12}}>{user.email}</div>
     <button onClick={logout} style={{display:'flex',alignItems:'center',gap:8}}>
      <LogOut size={15}/>Cerrar sesión
     </button>
    </div>
   </aside>

   <main>
    <header>
     <span>Workspace / {page}</span>
     <span className="status"><i/>SISTEMA DISPONIBLE</span>
    </header>

    <section className="content">

     {page==='Inicio'&&(
      <>
       <div className="eyebrow">AURA BUSINESS INTELLIGENCE CONSULTANT</div>
       <h1>Convertí desafíos en <em>decisiones.</em></h1>
       <p className="lead">Una plataforma de consultoría que conecta las necesidades empresariales con soluciones basadas en datos y tecnología.</p>

       <div className="hero">
        <div>
         <small><Sparkles size={14}/> BUSINESS-TO-TECHNOLOGY TRANSLATION</small>
         <h2>Del problema empresarial<br/>a una solución concreta.</h2>
         <p>AURA te ayuda a descubrir qué necesita realmente una empresa, traducirlo en requisitos estructurados y diseñar un camino tecnológico fundamentado.</p>
         <button className="primary" onClick={()=>newDiagnosis()}>Iniciar un diagnóstico <ArrowRight size={16}/></button>
        </div>
        <div className="bridge">
         <div><BriefcaseBusiness/><small>BUSINESS</small></div>
         <span>━━━━ AURA ━━━━</span>
         <div><Layers3/><small>TECHNOLOGY</small></div>
        </div>
       </div>

       <h2 className="section-title">Estado de tu consultoría</h2>

       <div className="steps">
        <article><FileText/><small>TOTAL</small><h3>{diagnoses.length}</h3><p>Diagnósticos registrados</p></article>
        <article><Activity/><small>PENDIENTES</small><h3>{pending.length}</h3><p>En revisión o corrección</p></article>
        <article><CheckCircle2/><small>APROBADOS</small><h3>{approved.length}</h3><p>En tu cartera de aprobados</p></article>
       </div>

       <div className="panel">
        <small>ACCESO RÁPIDO</small>
        <h2>Gestioná tus diagnósticos</h2>
        <button onClick={()=>setPage('Historial')}>Abrir historial <ArrowRight size={16}/></button>
       </div>
      </>
     )}

     {page==='Historial'&&(
      <>
       <div className="eyebrow">GESTIÓN DE CONSULTORÍA</div>
       <h1>Historial de <em>diagnósticos.</em></h1>
       <p className="lead">Todos tus diagnósticos, sus estados y las observaciones registradas.</p>

       <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:12,margin:'25px 0'}}>
        <b>{diagnoses.length} diagnósticos registrados</b>
        <button className="primary" onClick={newDiagnosis}>Nuevo diagnóstico <ArrowRight size={16}/></button>
       </div>

       {error&&<p className="error" role="alert">{error}</p>}

       {historyLoading?<div className="panel"><div className="skeleton"/><div className="skeleton"/></div>:
        diagnoses.length===0?<Empty icon={FileText} title="Tu historial está vacío" text="Cuando generes tu primer diagnóstico, aparecerá acá."/>:
        <div style={{display:'grid',gap:14}}>
         {diagnoses.map(item=>(
          <article className="panel" key={item.id}>
           <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
            <div>
             <small>{item.industry||'Industria no especificada'}</small>
             <h3 style={{margin:'8px 0'}}>{item.company_name}</h3>
             <p style={{fontSize:13,color:'#77838a'}}>{new Date(item.created_at).toLocaleString('es-AR')}</p>
            </div>
            <span className="status">{statusLabel(item.status)}</span>
           </div>
           <p>{item.challenge}</p>
           {item.correction_notes&&(
            <div className="human"><AlertCircle/><span><b>Observaciones:</b> {item.correction_notes}</span></div>
           )}
           <button onClick={()=>openDiagnosis(item)}>Abrir diagnóstico <ArrowRight size={16}/></button>
          </article>
         ))}
        </div>
       }
      </>
     )}

     {page==='Cartera de aprobados'&&(
      <>
       <div className="eyebrow">PORTAFOLIO VALIDADO</div>
       <h1>Cartera de <em>aprobados.</em></h1>
       <p className="lead">Diagnósticos que completaron la revisión y fueron aprobados por el consultor.</p>

       <div className="panel" style={{margin:'25px 0'}}>
        <small>PROYECTOS VALIDADOS</small>
        <h2>{approved.length} diagnósticos aprobados</h2>
       </div>

       {historyLoading?<div className="panel"><div className="skeleton"/></div>:
        approved.length===0?<Empty icon={Archive} title="Todavía no hay aprobados" text="Cuando apruebes un diagnóstico, aparecerá en esta cartera."/>:
        <div style={{display:'grid',gap:14}}>
         {approved.map(item=>(
          <article className="panel" key={item.id}>
           <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
            <div>
             <small>{item.industry}</small>
             <h3>{item.company_name}</h3>
            </div>
            <span className="status"><CheckCircle2 size={15}/> Aprobado</span>
           </div>
           <p>{item.challenge}</p>
           <p style={{fontSize:12,color:'#77838a'}}>
            Aprobado: {item.approved_at?new Date(item.approved_at).toLocaleDateString('es-AR'):'Fecha no disponible'}
           </p>
           <button onClick={()=>openDiagnosis(item)}>Consultar diagnóstico <ArrowRight size={16}/></button>
          </article>
         ))}
        </div>
       }
      </>
     )}

     {page==='Business-to-Technology'&&(
      <>
       <div className="eyebrow">MÓDULO PRINCIPAL · BUSINESS-TO-TECHNOLOGY TRANSLATION</div>
       <h1>Entendamos el <em>desafío.</em></h1>
       <p className="lead">Primero el negocio. Después, la tecnología adecuada.</p>

       {!result&&(
        <div className="columns">
         <section className="panel">
          <small>ETAPA 01 / DESCUBRIMIENTO</small>
          <h2>Contexto empresarial</h2>
          <label>Empresa o proyecto
           <input value={company} onChange={e=>setCompany(e.target.value)}/>
          </label>
          <label>Industria o sector
           <input value={industry} onChange={e=>setIndustry(e.target.value)}/>
          </label>
          <label>¿Qué problema enfrenta?
           <textarea rows={4} value={challenge} onChange={e=>setChallenge(e.target.value)}/>
          </label>
          <label>¿Qué resultado busca?
           <textarea rows={3} value={outcome} onChange={e=>setOutcome(e.target.value)}/>
          </label>

          {error&&<p className="error" role="alert">{error}</p>}

          <button className="primary wide"
           disabled={loading||challenge.length<20||outcome.length<10||!company.trim()||!industry.trim()}
           onClick={run}>
           {loading?'Preparando traducción…':'Generar traducción inicial'} <ArrowRight size={16}/>
          </button>
         </section>

         <section className="explain">
          <Layers3/>
          <small>BUSINESS-TO-TECHNOLOGY</small>
          <h2>El puente entre lo que el negocio necesita y lo que la tecnología puede resolver.</h2>
          <p>AURA transforma desafíos empresariales en problemas estructurados, preguntas analíticas y requisitos tecnológicos.</p>
          <div className="example">
           <small>NECESIDAD DEL CLIENTE</small>
           <b>“Vendemos más, pero ganamos menos.”</b>
           <ArrowRight/>
           <small>TRADUCCIÓN AURA</small>
           <b>Investigar margen por producto, canal, cliente y evolución temporal.</b>
          </div>
         </section>
        </div>
       )}

       {loading&&(
        <div className="panel" role="status">
         <b>AURA está analizando el desafío...</b>
         <div className="skeleton"/><div className="skeleton"/><div className="skeleton short"/>
        </div>
       )}

       {result&&(
        <section ref={resultRef} className="panel results">
         {reviewStatus==='approved'&&!editing?(
          <div style={{textAlign:'center',padding:'35px 15px'}}>
           <div style={{width:64,height:64,borderRadius:'50%',margin:'0 auto 20px',display:'grid',placeItems:'center',background:'#e1f1e8',color:'#24734b'}}>
            <Check size={32}/>
           </div>
           <small>VALIDACIÓN COMPLETADA</small>
           <h2>Diagnóstico aprobado</h2>
           <p>El diagnóstico de <b>{company}</b> ya forma parte de tu cartera de aprobados.</p>
           <button className="primary" onClick={()=>setPage('Cartera de aprobados')}>Ir a cartera <ArrowRight size={16}/></button>
           <button onClick={newDiagnosis}>Crear otro diagnóstico</button>
          </div>
         ):(
          <>
           {selectedDiagnosis&&<div className="human"><History/><span><b>Diagnóstico recuperado.</b> Registro guardado en Supabase.</span></div>}

           {reviewStatus==='corrections_requested'&&(
            <div className="human" style={{marginBottom:20}}>
             <AlertCircle/>
             <span><b>Correcciones solicitadas.</b> Revisá las observaciones y realizá los cambios necesarios.</span>
            </div>
           )}

           {correctionNotes&&reviewStatus==='corrections_requested'&&(
            <div className="panel" style={{marginBottom:20}}>
             <small>OBSERVACIONES DEL CONSULTOR</small>
             <p style={{whiteSpace:'pre-wrap'}}>{correctionNotes}</p>
            </div>
           )}

           <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap'}}>
            <div>
             <small>{editing?'MODO DE EDICIÓN':'DIAGNÓSTICO · REVISIÓN HUMANA'}</small>
             <h2>Diagnóstico y traducción empresarial</h2>
            </div>
            {!editing&&(
             <button onClick={startEditing}><Pencil size={16}/> Editar diagnóstico</button>
            )}
           </div>

           {editing?(
            <div style={{marginTop:20}}>
             <div className="human"><Pencil/><span><b>Edición del diagnóstico.</b> Los cambios se guardarán como una nueva versión.</span></div>

             <label>Empresa o proyecto
              <input value={editCompany} onChange={e=>setEditCompany(e.target.value)}/>
             </label>
             <label>Industria
              <input value={editIndustry} onChange={e=>setEditIndustry(e.target.value)}/>
             </label>
             <label>Problema empresarial
              <textarea rows={4} value={editChallenge} onChange={e=>setEditChallenge(e.target.value)}/>
             </label>
             <label>Resultado buscado
              <textarea rows={3} value={editOutcome} onChange={e=>setEditOutcome(e.target.value)}/>
             </label>

             <h3>Contenido del diagnóstico</h3>

             <label>Comprensión del negocio
              <textarea rows={4} value={editResult.business_summary||''} onChange={e=>setEditResult({...editResult,business_summary:e.target.value})}/>
             </label>
             <label>Problema estructurado
              <textarea rows={4} value={editResult.problem_statement||''} onChange={e=>setEditResult({...editResult,problem_statement:e.target.value})}/>
             </label>
             <label>Objetivos (uno por línea)
              <textarea rows={5} value={(editResult.objectives||[]).join('\n')} onChange={e=>setEditResult({...editResult,objectives:e.target.value.split('\n')})}/>
             </label>
             <label>Preguntas analíticas (una por línea)
              <textarea rows={5} value={(editResult.analytical_questions||[]).join('\n')} onChange={e=>setEditResult({...editResult,analytical_questions:e.target.value.split('\n')})}/>
             </label>
             <label>Datos necesarios (uno por línea)
              <textarea rows={5} value={(editResult.data_requirements||[]).join('\n')} onChange={e=>setEditResult({...editResult,data_requirements:e.target.value.split('\n')})}/>
             </label>

             <label>Observaciones de esta edición
              <textarea rows={3} value={editNotes} onChange={e=>setEditNotes(e.target.value)} placeholder="Describí los cambios realizados..."/>
             </label>

             <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:20}}>
              <button className="primary" onClick={saveEdit} disabled={savingEdit}>
               <Save size={16}/>{savingEdit?'Guardando...':'Guardar nueva versión'}
              </button>
              <button onClick={cancelEditing}><X size={16}/> Cancelar</button>
             </div>
            </div>
           ):(
            <>
             <h3>1. Comprensión del negocio</h3>
             <p>{result.business_summary}</p>
             <h3>2. Problema estructurado</h3>
             <p>{result.problem_statement}</p>
             <h3>3. Objetivos identificados</h3>
             <ul>{result.objectives?.map((item:string,i:number)=><li key={i}>{item}</li>)}</ul>

             <div className="columns">
              <div>
               <h3>4. Preguntas analíticas</h3>
               <ul>{result.analytical_questions?.map((item:string,i:number)=><li key={i}>{item}</li>)}</ul>
              </div>
              <div>
               <h3>5. Datos necesarios</h3>
               <ul>{result.data_requirements?.map((item:string,i:number)=><li key={i}>{item}</li>)}</ul>
              </div>
             </div>

             <h3>6. Propuesta de trabajo</h3>
             {Array.isArray(result.proposed_approach)&&result.proposed_approach.map((step:any,i:number)=>(
              <article className="requirement" key={i} style={{marginTop:18,marginBottom:22,padding:22,borderRadius:12}}>
               <small style={{color:'#a17d3e'}}>ETAPA {String(i+1).padStart(2,'0')}</small>
               <h3>{step.title||`Etapa ${i+1}`}</h3>
               <h4><Target size={17}/> Objetivo</h4>
               <p>{step.objective}</p>
               <h4><ClipboardList size={17}/> Actividades y tareas</h4>
               <ul>{step.activities?.map((item:string,j:number)=><li key={j}>{item}</li>)}</ul>
               <h4><PackageCheck size={17}/> Entregables</h4>
               <ul>{step.deliverables?.map((item:string,j:number)=><li key={j}>{item}</li>)}</ul>
               <h4><Wrench size={17}/> Herramientas y tecnologías</h4>
               <ul>{step.tools?.map((item:string,j:number)=><li key={j}>{item}</li>)}</ul>
               <h4><Lightbulb size={17}/> Resultado esperado</h4>
               <p>{step.expected_result}</p>
               <h4><CircleCheck size={17}/> Criterio de validación</h4>
               <p>{step.validation_criteria}</p>
              </article>
             ))}

             <h3>7. Supuestos y brechas</h3>
             <ul>{result.assumptions_and_gaps?.map((item:any,i:number)=><li key={i}>{typeof item==='string'?item:item.description||item.assumption||JSON.stringify(item)}</li>)}</ul>

             <h3>8. Requisitos identificados</h3>
             {result.requirements?.map((item:any,i:number)=>(
              <article className="requirement" key={item.id||i}>
               <small>{item.id} · {item.category} · Prioridad: {item.priority||'Por definir'}</small>
               <b>{item.title}</b><p>{item.description}</p>
              </article>
             ))}

             <div className="panel" style={{marginTop:25}}>
              <small>VALIDACIÓN DEL CONSULTOR</small>
              <h3>Revisión humana</h3>
              <p>{result.disclaimer||'Este diagnóstico requiere revisión y aprobación del consultor.'}</p>

              {reviewStatus!=='approved'&&(
               <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:20}}>
                <button className="primary" onClick={approveDiagnosis}><Check size={16}/> Aprobar diagnóstico</button>
                <button onClick={()=>{setShowCorrectionForm(!showCorrectionForm);setError('');}}>
                 <AlertCircle size={16}/> Solicitar correcciones
                </button>
               </div>
              )}

              {showCorrectionForm&&(
               <div className="panel" style={{marginTop:20}}>
                <small>NUEVA SOLICITUD DE CORRECCIONES</small>
                <h3>¿Qué necesita corregirse?</h3>
                <p>Detallá los puntos que deben revisarse. Estas observaciones quedarán guardadas en el diagnóstico y en su historial.</p>
                <textarea
                 rows={5}
                 value={correctionNotes}
                 onChange={e=>setCorrectionNotes(e.target.value)}
                 placeholder="Ejemplo: revisar los objetivos, ampliar el análisis de rentabilidad y justificar la selección de herramientas..."
                />
                <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:15}}>
                 <button className="primary" onClick={requestCorrections} disabled={savingCorrection||!correctionNotes.trim()}>
                  <AlertCircle size={16}/>{savingCorrection?'Registrando...':'Registrar solicitud'}
                 </button>
                 <button onClick={()=>setShowCorrectionForm(false)}><X size={16}/> Cancelar</button>
                </div>
               </div>
              )}

              {error&&<p className="error" role="alert">{error}</p>}
             </div>

             <div style={{marginTop:20}}>
              <button onClick={()=>loadVersions(diagnosisId!)}><History size={16}/> Consultar historial de versiones</button>
             </div>

             {showVersions&&(
              <div className="panel" style={{marginTop:20}}>
               <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
                <h3><History size={17}/> Historial de versiones</h3>
                <button onClick={()=>setShowVersions(false)}><X size={16}/></button>
               </div>

               {versionsLoading?<p>Cargando versiones...</p>:
                versions.length===0?<p>No hay versiones registradas.</p>:
                <div style={{display:'grid',gap:12}}>
                 {versions.map(v=>(
                  <article className="requirement" key={v.id}>
                   <small>VERSIÓN {v.version_number} · {v.action==='created'?'Creación':v.action==='approved'?'Aprobación':v.action==='corrections_requested'?'Correcciones solicitadas':'Edición o restauración'}</small>
                   <p style={{whiteSpace:'pre-wrap'}}>{v.notes||'Sin observaciones.'}</p>
                   <p style={{fontSize:12,color:'#77838a'}}>{new Date(v.created_at).toLocaleString('es-AR')}</p>

                   <button
                    onClick={()=>restoreVersion(v)}
                    disabled={restoringVersion!==null}
                    style={{marginTop:8}}
                   >
                    {restoringVersion===v.id?<RefreshCw size={15}/> : <History size={15}/>}
                    {restoringVersion===v.id?'Restaurando...':`Restaurar versión ${v.version_number}`}
                   </button>
                  </article>
                 ))}
                </div>
               }
              </div>
             )}
            </>
           )}
          </>
         )}

         {error&&<p className="error" role="alert">{error}</p>}
        </section>
       )}
      </>
     )}

     {page==='Datos y análisis'&&(
      <Empty icon={Database} title="El espacio de análisis está preparado" text="La próxima etapa incorporará carga de archivos, perfilado, calidad de datos, KPIs y análisis reproducibles."/>
     )}

     {page==='Clientes y proyectos'&&(
      <Empty icon={BriefcaseBusiness} title="Tu cartera de proyectos empieza acá" text="La gestión de clientes, proyectos y relaciones se incorporará en una siguiente etapa."/>
     )}

     <footer>
      AURA · BUSINESS INTELLIGENCE CONSULTANT
      <span>BUILD 0.7.0 · DEVELOPMENT PREVIEW</span>
     </footer>
    </section>
   </main>
  </div>
 );
}

function Empty({icon:Icon,title,text}:any){
 return (
  <div className="empty">
   <Icon/>
   <h2>{title}</h2>
   <p>{text}</p>
   <small>PRÓXIMA ETAPA DE IMPLEMENTACIÓN</small>
  </div>
 );
}
