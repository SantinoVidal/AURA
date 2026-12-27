
import { useState, useRef, useEffect } from 'react';
import {
  Activity, ArrowRight, BarChart3, BriefcaseBusiness, Check,
  Database, Layers3, Lightbulb, MessageSquareText, ShieldCheck,
  Sparkles, Target, LogOut, Chrome, AlertCircle, ClipboardList,
  Wrench, PackageCheck, CircleCheck, History, FileText
} from 'lucide-react';
import { supabase } from './lib/supabase';

export default function App() {
 const [user,setUser]=useState<any>(null);
 const [authLoading,setAuthLoading]=useState(true);
 const [loginLoading,setLoginLoading]=useState(false);
 const [page,setPage]=useState('Inicio');

 const [company,setCompany]=useState('Northwind Retail');
 const [industry,setIndustry]=useState('Retail & commerce');
 const [challenge,setChallenge]=useState('Las ventas están creciendo, pero el margen de rentabilidad viene disminuyendo durante los últimos dos trimestres.');
 const [outcome,setOutcome]=useState('Comprender qué provoca la caída del margen y encontrar oportunidades para recuperarlo.');

 const [loading,setLoading]=useState(false);
 const [error,setError]=useState('');
 const [result,setResult]=useState<any>(null);
 const [diagnosisId,setDiagnosisId]=useState<string|null>(null);
 const [reviewStatus,setReviewStatus]=useState('pending');
 const [completed,setCompleted]=useState(false);

 const [diagnoses,setDiagnoses]=useState<any[]>([]);
 const [historyLoading,setHistoryLoading]=useState(false);
 const [selectedDiagnosis,setSelectedDiagnosis]=useState(false);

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
  if(user){
   loadDiagnoses();
  }else{
   setDiagnoses([]);
  }
 },[user]);

 useEffect(()=>{
  if(completed&&result){
   resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
   setCompleted(false);
  }
 },[completed,result]);

 async function loadDiagnoses(){
  if(!user)return;

  setHistoryLoading(true);
  setError('');

  const {data,error}=await supabase
   .from('diagnoses')
   .select('id,company_name,industry,challenge,desired_outcome,result,status,correction_notes,approved_at,created_at,updated_at')
   .eq('owner_id',user.id)
   .order('created_at',{ascending:false});

  if(error){
   setError('No se pudo cargar el historial: '+error.message);
  }else{
   setDiagnoses(data||[]);
  }

  setHistoryLoading(false);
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

  if(error){
   setError(error.message);
  }else{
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
  setCompleted(false);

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

   if(!response.ok){
    throw new Error(data.error||'Error '+response.status);
   }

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

   if(saveError){
    throw new Error('No se pudo guardar el diagnóstico: '+saveError.message);
   }

   setResult(data);
   setDiagnosisId(saved.id);
   setReviewStatus('pending');
   setCompleted(true);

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
    setError('El diagnóstico quedó guardado, pero no se pudo registrar su primera versión.');
   }

   await loadDiagnoses();

  }catch(e){
   setError(e instanceof Error?e.message:'Error inesperado');
  }finally{
   setLoading(false);
  }
 }

 async function changeStatus(status:string){
  if(!diagnosisId||!user)return;

  setError('');

  const {error:updateError}=await supabase
   .from('diagnoses')
   .update({
    status,
    approved_at:status==='approved'?new Date().toISOString():null,
    updated_at:new Date().toISOString()
   })
   .eq('id',diagnosisId)
   .eq('owner_id',user.id);

  if(updateError){
   setError('No se pudo actualizar el estado: '+updateError.message);
   return;
  }

  const {data:versions}=await supabase
   .from('diagnosis_versions')
   .select('version_number')
   .eq('diagnosis_id',diagnosisId)
   .order('version_number',{ascending:false})
   .limit(1);

  const nextVersion=(versions?.[0]?.version_number||1)+1;

  const {error:versionError}=await supabase
   .from('diagnosis_versions')
   .insert({
    diagnosis_id:diagnosisId,
    owner_id:user.id,
    version_number:nextVersion,
    action:status==='approved'?'approved':'corrections_requested',
    snapshot:result,
    notes:status==='approved'
     ?'Aprobado por el consultor'
     :'Correcciones solicitadas por el consultor'
   });

  if(versionError){
   setError('El estado se actualizó, pero no se pudo guardar el historial de versiones.');
  }

  setReviewStatus(status);
  await loadDiagnoses();
 }

 function openDiagnosis(item:any){
  setCompany(item.company_name||'');
  setIndustry(item.industry||'');
  setChallenge(item.challenge||'');
  setOutcome(item.desired_outcome||'');
  setResult(item.result||{});
  setDiagnosisId(item.id);
  setReviewStatus(item.status||'pending');
  setSelectedDiagnosis(true);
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
  setCompany('');
  setIndustry('');
  setChallenge('');
  setOutcome('');
  setError('');
  setPage('Business-to-Technology');
 }

 function statusLabel(status:string){
  if(status==='approved')return 'Aprobado';
  if(status==='corrections_requested')return 'Correcciones solicitadas';
  if(status==='editing')return 'En edición';
  return 'Pendiente';
 }

 if(authLoading){
  return (
   <div className="empty">
    <Activity/>
    <h2>Preparando AURA...</h2>
   </div>
  );
 }

 if(!user){
  return (
   <div style={{
    minHeight:'100vh',display:'grid',placeItems:'center',
    background:'#101820',padding:24,color:'#fff'
   }}>
    <div style={{
     width:'100%',maxWidth:430,background:'#192630',
     border:'1px solid #35434d',borderRadius:18,
     padding:36,boxSizing:'border-box'
    }}>
     <div style={{
      display:'flex',alignItems:'center',gap:12,marginBottom:42
     }}>
      <b style={{
       width:42,height:42,display:'grid',placeItems:'center',
       background:'#d5b77a',color:'#101820',
       fontSize:25,borderRadius:9
      }}>A</b>
      <div>
       <strong style={{fontSize:21,letterSpacing:2}}>AURA</strong>
       <div style={{fontSize:10,letterSpacing:1.5,color:'#aab6bd'}}>
        BUSINESS INTELLIGENCE
       </div>
      </div>
     </div>

     <div style={{fontSize:11,letterSpacing:2,color:'#d5b77a'}}>
      CONSULTANT WORKSPACE
     </div>

     <h1 style={{fontSize:34,lineHeight:1.15,margin:'15px 0'}}>
      Convertí desafíos en decisiones.
     </h1>

     <p style={{color:'#b5c0c7',lineHeight:1.7}}>
      Tu espacio de consultoría para conectar necesidades empresariales con datos y tecnología.
     </p>

     <button onClick={login} disabled={loginLoading} style={{
      width:'100%',padding:15,marginTop:25,border:0,
      borderRadius:8,background:'#d5b77a',color:'#17232b',
      fontWeight:700,cursor:'pointer',display:'flex',
      alignItems:'center',justifyContent:'center',gap:10,fontSize:15
     }}>
      <Chrome size={19}/>
      {loginLoading?'Conectando...':'Continuar con Google'}
     </button>

     {error&&<p role="alert" style={{color:'#ffaaa0',fontSize:13}}>{error}</p>}

     <p style={{
      fontSize:11,color:'#82919a',marginTop:25,lineHeight:1.6
     }}>
      Acceso protegido. Cada usuario tiene sus propios clientes, proyectos y diagnósticos.
     </p>
    </div>
   </div>
  );
 }

 const nav=[
  ['Inicio',BarChart3],
  ['Business-to-Technology',Layers3],
  ['Historial',History],
  ['Datos y análisis',Database],
  ['Clientes y proyectos',BriefcaseBusiness]
 ] as const;

 return (
  <div className="shell">
   <aside className="sidebar">
    <div className="brand">
     <b>A</b>
     <span>
      <strong>AURA</strong>
      <small>BUSINESS INTELLIGENCE</small>
     </span>
    </div>

    <label>CONSULTANT WORKSPACE</label>

    {nav.map(([n,I])=>(
     <button key={n} className={page===n?'active':''} onClick={()=>setPage(n)}>
      <I size={18}/>
      {n}
     </button>
    ))}

    <div className="profile">
     <ShieldCheck size={15}/>
     Entorno privado
    </div>

    <div style={{
     padding:15,borderTop:'1px solid #35434d',marginTop:15
    }}>
     <small style={{display:'block',color:'#9eabb3',marginBottom:8}}>
      SESIÓN ACTIVA
     </small>
     <div style={{
      fontSize:12,overflowWrap:'anywhere',marginBottom:12
     }}>{user.email}</div>
     <button onClick={logout} style={{
      display:'flex',alignItems:'center',gap:8
     }}>
      <LogOut size={15}/>
      Cerrar sesión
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
       <p className="lead">
        Una plataforma de consultoría que conecta las necesidades empresariales con soluciones basadas en datos y tecnología.
       </p>

       <div className="hero">
        <div>
         <small><Sparkles size={14}/> BUSINESS-TO-TECHNOLOGY TRANSLATION</small>
         <h2>Del problema empresarial<br/>a una solución concreta.</h2>
         <p>
          AURA te ayuda a descubrir qué necesita realmente una empresa, traducirlo en requisitos estructurados y diseñar un camino tecnológico fundamentado.
         </p>
         <button className="primary" onClick={()=>setPage('Business-to-Technology')}>
          Iniciar un diagnóstico <ArrowRight size={16}/>
         </button>
        </div>
        <div className="bridge">
         <div><BriefcaseBusiness/><small>BUSINESS</small></div>
         <span>━━━━ AURA ━━━━</span>
         <div><Layers3/><small>TECHNOLOGY</small></div>
        </div>
       </div>

       <h2 className="section-title">Una consultoría, cuatro etapas</h2>

       <div className="steps">
        {[
         [MessageSquareText,'01','Descubrir','Entender el negocio y sus objetivos.'],
         [Layers3,'02','Traducir','Convertir necesidades en requisitos y métricas.'],
         [Lightbulb,'03','Resolver','Diseñar y ejecutar análisis controlados.'],
         [Target,'04','Comunicar','Presentar evidencia y recomendaciones.']
        ].map(([I,n,t,d]:any)=>(
         <article key={n}>
          <I/><small>{n}</small><h3>{t}</h3><p>{d}</p>
         </article>
        ))}
       </div>

       <div className="panel">
        <small>TU ACTIVIDAD</small>
        <h2>{diagnoses.length} diagnósticos registrados</h2>
        <button onClick={()=>setPage('Historial')}>
         Consultar historial <ArrowRight size={16}/>
        </button>
       </div>
      </>
     )}

     {page==='Historial'&&(
      <>
       <div className="eyebrow">GESTIÓN DE CONSULTORÍA</div>
       <h1>Historial de <em>diagnósticos.</em></h1>
       <p className="lead">
        Consultá tus análisis anteriores, revisá sus resultados y conocé el estado de cada diagnóstico.
       </p>

       <div style={{
        display:'flex',alignItems:'center',justifyContent:'space-between',
        flexWrap:'wrap',gap:12,margin:'25px 0'
       }}>
        <div>
         <b>{diagnoses.length} diagnósticos</b>
         <p style={{fontSize:13,color:'#77838a'}}>
          Información guardada en tu espacio privado.
         </p>
        </div>
        <button className="primary" onClick={newDiagnosis}>
         Nuevo diagnóstico <ArrowRight size={16}/>
        </button>
       </div>

       {error&&<p className="error" role="alert">{error}</p>}

       {historyLoading?(
        <div className="panel">
         <div className="skeleton"/>
         <div className="skeleton"/>
         <div className="skeleton short"/>
        </div>
       ):diagnoses.length===0?(
        <div className="empty">
         <FileText/>
         <h2>Tu historial está vacío</h2>
         <p>Cuando generes tu primer diagnóstico, aparecerá acá.</p>
         <button className="primary" onClick={newDiagnosis}>
          Crear primer diagnóstico
         </button>
        </div>
       ):(
        <div style={{display:'grid',gap:14}}>
         {diagnoses.map(item=>(
          <article className="panel" key={item.id}>
           <div style={{
            display:'flex',justifyContent:'space-between',
            alignItems:'flex-start',gap:12,flexWrap:'wrap'
           }}>
            <div>
             <small>{item.industry||'Industria no especificada'}</small>
             <h3 style={{margin:'8px 0'}}>{item.company_name}</h3>
             <p style={{fontSize:13,color:'#77838a'}}>
              {new Date(item.created_at).toLocaleString('es-AR')}
             </p>
            </div>

            <span className="status">
             {statusLabel(item.status)}
            </span>
           </div>

           <p>{item.challenge}</p>

           <button onClick={()=>openDiagnosis(item)}>
            Abrir diagnóstico <ArrowRight size={16}/>
           </button>
          </article>
         ))}
        </div>
       )}
      </>
     )}

     {page==='Business-to-Technology'&&(
      <>
       <div className="eyebrow">MÓDULO PRINCIPAL · BUSINESS-TO-TECHNOLOGY TRANSLATION</div>
       <h1>Entendamos el <em>desafío.</em></h1>
       <p className="lead">Primero el negocio. Después, la tecnología adecuada.</p>

       <div className="columns">
        <section className="panel">
         <small>ETAPA 01 / DESCUBRIMIENTO</small>
         <h2>Contexto empresarial</h2>
         <p>Registrá lo que conocés del cliente. AURA organizará esta información en un primer borrador técnico.</p>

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
          {loading?'Preparando traducción…':'Generar traducción inicial'}
          <ArrowRight size={16}/>
         </button>

         <p className="hint">
          <ShieldCheck size={14}/>
          No incluyas información confidencial en esta versión de desarrollo.
         </p>
        </section>

        <section className="explain">
         <Layers3/>
         <small>¿QUÉ ES ESTA TRADUCCIÓN?</small>
         <h2>El puente entre lo que el negocio necesita y lo que la tecnología puede resolver.</h2>
         <p>
          Las empresas describen síntomas, objetivos o frustraciones. La consultoría descubre qué necesitan realmente y convierte eso en un problema abordable con datos y tecnología.
         </p>

         <div className="example">
          <small>NECESIDAD DEL CLIENTE</small>
          <b>“Vendemos más, pero ganamos menos.”</b>
          <ArrowRight/>
          <small>TRADUCCIÓN AURA</small>
          <b>Investigar margen por producto, canal, cliente y evolución temporal.</b>
         </div>

         <p className="human">
          <ShieldCheck/>
          <span><b>Vos dirigís el proceso.</b> AURA propone una estructura; vos la revisás y decidís qué se aprueba.</span>
         </p>
        </section>
       </div>

       {loading&&(
        <div className="panel" role="status" aria-live="polite">
         <b>AURA está analizando el desafío...</b>
         <p>Estamos construyendo la traducción empresarial y técnica.</p>
         <div className="skeleton"/>
         <div className="skeleton"/>
         <div className="skeleton short"/>
        </div>
       )}

       {result&&(
        <section ref={resultRef} className="panel results" aria-label="Resultado del diagnóstico">
         {reviewStatus==='approved'?(
          <div style={{textAlign:'center',padding:'35px 15px'}}>
           <div style={{
            width:64,height:64,borderRadius:'50%',margin:'0 auto 20px',
            display:'grid',placeItems:'center',background:'#e1f1e8',color:'#24734b'
           }}>
            <Check size={32}/>
           </div>
           <small>VALIDACIÓN COMPLETADA</small>
           <h2>Diagnóstico aprobado</h2>
           <p>El diagnóstico de <b>{company}</b> fue aprobado y quedó registrado en AURA.</p>
           <p style={{fontSize:13,color:'#7a858c'}}>Ya no requiere acciones de revisión.</p>
           <button className="primary" onClick={newDiagnosis}>
            Crear otro diagnóstico <ArrowRight size={16}/>
           </button>
          </div>
         ):(
          <>
           {selectedDiagnosis&&(
            <div className="human">
             <History/>
             <span><b>Diagnóstico recuperado.</b> Estás consultando un registro guardado anteriormente.</span>
            </div>
           )}

           <div className="human">
            <Check size={20}/>
            <span><b>Diagnóstico disponible.</b> El resultado está listo para revisar.</span>
           </div>

           <small>BORRADOR GENERADO · REVISIÓN HUMANA</small>
           <h2>Diagnóstico y traducción empresarial</h2>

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

           <div style={{marginTop:30}}>
            <h3>6. Propuesta de trabajo</h3>
            <p>Plan preliminar de intervención con actividades, entregables y criterios de validación.</p>

            {Array.isArray(result.proposed_approach)&&result.proposed_approach.map((step:any,i:number)=>(
             <article className="requirement" key={i} style={{marginTop:18,marginBottom:22,padding:22,borderRadius:12}}>
              <small style={{color:'#a17d3e'}}>ETAPA {String(i+1).padStart(2,'0')}</small>
              <h3>{step.title||`Etapa ${i+1}`}</h3>

              <h4><Target size={17}/> Objetivo</h4>
              <p>{step.objective||'Pendiente de definición.'}</p>

              <h4><ClipboardList size={17}/> Actividades y tareas</h4>
              <ul>{step.activities?.map((item:string,j:number)=><li key={j}>{item}</li>)}</ul>

              <h4><PackageCheck size={17}/> Entregables</h4>
              <ul>{step.deliverables?.map((item:string,j:number)=><li key={j}>{item}</li>)}</ul>

              <h4><Wrench size={17}/> Herramientas y tecnologías</h4>
              <ul>{step.tools?.map((item:string,j:number)=><li key={j}>{item}</li>)}</ul>

              <h4><Lightbulb size={17}/> Resultado esperado</h4>
              <p>{step.expected_result||'Pendiente de definición.'}</p>

              <h4><CircleCheck size={17}/> Criterio de validación</h4>
              <p>{step.validation_criteria||'Pendiente de definición.'}</p>
             </article>
            ))}
           </div>

           <h3>7. Supuestos y brechas</h3>
           <ul>
            {result.assumptions_and_gaps?.map((item:any,i:number)=>(
             <li key={i}>{typeof item==='string'?item:item.description||item.assumption||JSON.stringify(item)}</li>
            ))}
           </ul>

           <h3>8. Requisitos identificados</h3>
           {result.requirements?.map((item:any,i:number)=>(
            <article className="requirement" key={item.id||i}>
             <small>{item.id} · {item.category} · Prioridad: {item.priority||'Por definir'}</small>
             <b>{item.title}</b>
             <p>{item.description}</p>
            </article>
           ))}

           <div className="panel" style={{marginTop:25}}>
            <small>VALIDACIÓN DEL CONSULTOR</small>
            <h3>Revisión humana</h3>
            <p>{result.disclaimer||'Este diagnóstico requiere revisión y aprobación del consultor.'}</p>

            {reviewStatus==='corrections_requested'&&(
             <p style={{color:'#9a6825'}}>
              <AlertCircle size={16}/> Correcciones solicitadas.
             </p>
            )}

            {reviewStatus==='approved' ? (
             <p>Este diagnóstico ya fue aprobado.</p>
            ):(
             <div style={{display:'flex',gap:10,flexWrap:'wrap',marginTop:20}}>
              <button className="primary" onClick={()=>changeStatus('approved')}>
               <Check size={16}/> Aprobar diagnóstico
              </button>
              <button onClick={()=>changeStatus('corrections_requested')}>
               <AlertCircle size={16}/> Solicitar correcciones
              </button>
             </div>
            )}

            {error&&<p className="error" role="alert">{error}</p>}
           </div>
          </>
         )}
        </section>
       )}
      </>
     )}

     {page==='Datos y análisis'&&(
      <Empty icon={Database} title="El espacio de análisis está preparado"
       text="La próxima etapa incorporará carga segura de archivos, perfilado, calidad de datos, KPIs y análisis reproducibles."/>
     )}

     {page==='Clientes y proyectos'&&(
      <Empty icon={BriefcaseBusiness} title="Tu cartera de proyectos empieza acá"
       text="La gestión persistente de clientes, proyectos, usuarios y permisos se incorporará en la siguiente etapa."/>
     )}

     <footer>
      AURA · BUSINESS INTELLIGENCE CONSULTANT
      <span>BUILD 0.4.0 · DEVELOPMENT PREVIEW</span>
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
