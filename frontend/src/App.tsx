
import { useState, useRef, useEffect } from 'react';
import {Activity,ArrowRight,BarChart3,BriefcaseBusiness,Check,CircleHelp,Database,Layers3,Lightbulb,Menu,MessageSquareText,ShieldCheck,Sparkles,Target} from 'lucide-react';

const API=import.meta.env.VITE_API_URL||(import.meta.env.DEV?'http://localhost:8000':'');

export default function App(){
 const [page,setPage]=useState('Inicio'),
 [company,setCompany]=useState('Northwind Retail'),
 [industry,setIndustry]=useState('Retail & commerce'),
 [challenge,setChallenge]=useState('Las ventas están creciendo, pero el margen de rentabilidad viene disminuyendo durante los últimos dos trimestres.'),
 [outcome,setOutcome]=useState('Comprender qué provoca la caída del margen y encontrar oportunidades para recuperarlo.'),
 [loading,setLoading]=useState(false),
 [error,setError]=useState(''),
 [result,setResult]=useState<any>(null),
 [completed,setCompleted]=useState(false);

 const resultRef=useRef<HTMLElement>(null);

 useEffect(()=>{
  if(completed&&result){
   resultRef.current?.scrollIntoView({behavior:'smooth',block:'start'});
   setCompleted(false);
  }
 },[completed,result]);

 async function run(){
  setLoading(true);
  setError('');
  setResult(null);
  setCompleted(false);

  try{
   const r=await fetch(API+'/api/v1/translation',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({
     company_name:company,
     industry,
     challenge,
     desired_outcome:outcome
    })
   });

   const data=await r.json().catch(()=>({}));
   if(!r.ok)throw new Error(data.error||'Error '+r.status);

   setResult(data);
   setCompleted(true);
  }catch(e){
   setError(e instanceof Error?e.message:'Error inesperado');
  }finally{
   setLoading(false);
  }
 }

 const nav=[['Inicio',BarChart3],['Business-to-Technology',Layers3],['Datos y análisis',Database],['Clientes y proyectos',BriefcaseBusiness]] as const;

 return <div className="shell">
  <aside className="sidebar">
   <div className="brand"><b>A</b><span><strong>AURA</strong><small>BUSINESS INTELLIGENCE</small></span></div>
   <label>CONSULTANT WORKSPACE</label>
   {nav.map(([n,I])=><button key={n} className={page===n?'active':''} onClick={()=>setPage(n)}><I size={18}/>{n}</button>)}
   <div className="profile"><ShieldCheck size={15}/> Entorno de desarrollo</div>
  </aside>

  <main>
   <header>
    <span>Workspace / {page}</span>
    <span className="status"><i/> SISTEMA DISPONIBLE</span>
   </header>

   <section className="content">

    {page==='Inicio'&&<>
     <div className="eyebrow">AURA BUSINESS INTELLIGENCE CONSULTANT</div>
     <h1>Convertí desafíos en <em>decisiones.</em></h1>
     <p className="lead">Una plataforma de consultoría que conecta las necesidades del negocio con soluciones basadas en datos y tecnología.</p>

     <div className="hero">
      <div>
       <small><Sparkles size={14}/> BUSINESS-TO-TECHNOLOGY TRANSLATION</small>
       <h2>Del problema empresarial<br/>a una solución concreta.</h2>
       <p>AURA te ayuda a descubrir qué necesita realmente una empresa, traducirlo en requisitos estructurados y diseñar un camino tecnológico fundamentado.</p>
       <button className="primary" onClick={()=>setPage('Business-to-Technology')}>Iniciar un diagnóstico <ArrowRight size={16}/></button>
      </div>
      <div className="bridge">
       <div><BriefcaseBusiness/><small>BUSINESS</small></div>
       <span>━━━━ AURA ━━━━</span>
       <div><Layers3/><small>TECHNOLOGY</small></div>
      </div>
     </div>

     <h2 className="section-title">Una consultoría, cuatro etapas</h2>
     <div className="steps">
      {[[MessageSquareText,'01','Descubrir','Entender el negocio y sus objetivos.'],[Layers3,'02','Traducir','Convertir necesidades en requisitos y métricas.'],[Lightbulb,'03','Resolver','Diseñar y ejecutar análisis controlados.'],[Target,'04','Comunicar','Presentar evidencia y recomendaciones.']].map(([I,n,t,d]:any)=><article key={n}><I/><small>{n}</small><h3>{t}</h3><p>{d}</p></article>)}
     </div>
    </>}

    {page==='Business-to-Technology'&&<>
     <div className="eyebrow">MÓDULO PRINCIPAL · BUSINESS-TO-TECHNOLOGY TRANSLATION</div>
     <h1>Entendamos el <em>desafío.</em></h1>
     <p className="lead">Primero el negocio. Después, la tecnología adecuada.</p>

     <div className="columns">
      <section className="panel">
       <small>ETAPA 01 / DESCUBRIMIENTO</small>
       <h2>Contexto empresarial</h2>
       <p>Registrá lo que conocés del cliente. AURA organizará esta información en un primer borrador técnico.</p>

       <label>Empresa o proyecto<input value={company} onChange={e=>setCompany(e.target.value)}/></label>
       <label>Industria o sector<input value={industry} onChange={e=>setIndustry(e.target.value)}/></label>
       <label>¿Qué problema enfrenta?<textarea rows={4} value={challenge} onChange={e=>setChallenge(e.target.value)}/></label>
       <label>¿Qué resultado busca?<textarea rows={3} value={outcome} onChange={e=>setOutcome(e.target.value)}/></label>

       {error&&<p className="error" role="alert">{error}</p>}

       <button className="primary wide" disabled={loading||challenge.length<20||outcome.length<10} onClick={run}>
        {loading?'Preparando traducción…':'Generar traducción inicial'} <ArrowRight size={16}/>
       </button>

       <p className="hint"><ShieldCheck size={14}/> No incluyas información confidencial en esta versión de desarrollo.</p>
      </section>

      <section className="explain">
       <Layers3/>
       <small>¿QUÉ ES ESTA TRADUCCIÓN?</small>
       <h2>El puente entre lo que el negocio necesita y lo que la tecnología puede resolver.</h2>
       <p>Las empresas describen síntomas, objetivos o frustraciones. La consultoría descubre qué necesitan realmente y convierte eso en un problema abordable con datos y tecnología.</p>

       <div className="example">
        <small>NECESIDAD DEL CLIENTE</small>
        <b>“Vendemos más, pero ganamos menos.”</b>
        <ArrowRight/>
        <small>TRADUCCIÓN AURA</small>
        <b>Investigar margen por producto, canal, cliente y evolución temporal.</b>
       </div>

       <p className="human"><ShieldCheck/> <span><b>Vos dirigís el proceso.</b> AURA propone una estructura; vos la revisás, conversás con el cliente y decidís qué se aprueba.</span></p>
      </section>
     </div>

     {loading&&<div className="panel" role="status" aria-live="polite">
      <b>AURA está analizando el desafío...</b>
      <p>Estamos construyendo la traducción empresarial y técnica.</p>
      <div className="skeleton"/>
      <div className="skeleton"/>
      <div className="skeleton short"/>
     </div>}

     {result&&<section ref={resultRef} className="panel results" aria-label="Resultado del diagnóstico">
      <div role="status" aria-live="polite" className="human">
       <Check size={20}/>
       <span><b>Diagnóstico completado.</b> AURA terminó el análisis. El resultado está disponible para revisar.</span>
      </div>

      <small>BORRADOR GENERADO · REVISIÓN HUMANA PENDIENTE</small>
      <h2>Diagnóstico y traducción empresarial</h2>

      <h3>1. Comprensión del negocio</h3>
      <p>{result.business_summary}</p>

      <h3>2. Problema estructurado</h3>
      <p>{result.problem_statement}</p>

      <h3>3. Objetivos identificados</h3>
      <ul>
       {result.objectives?.map((item:string,i:number)=><li key={i}>{item}</li>)}
      </ul>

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
       <article className="requirement" key={i}>
        <small>ETAPA {i+1}</small>
        <b>{step.title||step.phase||`Etapa ${i+1}`}</b>
        <p>{step.description||step.detail||step.objective||""}</p>
       </article>
      ))}

      <h3>7. Supuestos y brechas</h3>
      <ul>
       {result.assumptions_and_gaps?.map((item:any,i:number)=>(
        <li key={i}>{typeof item==="string"?item:item.description||item.assumption||JSON.stringify(item)}</li>
       ))}
      </ul>

      <h3>8. Requisitos identificados</h3>
      {result.requirements?.map((item:any,i:number)=>(
       <article className="requirement" key={item.id||i}>
        <small>{item.id} · {item.category} · Prioridad: {item.priority||"Por definir"}</small>
        <b>{item.title}</b>
        <p>{item.description}</p>
       </article>
      ))}

      <div className="human">
       <h3>Validación del consultor</h3>
       <p>{result.disclaimer||"Este diagnóstico es una propuesta generada por IA y requiere revisión y aprobación del consultor."}</p>
       <b>Estado: pendiente de aprobación humana.</b>
      </div>
     </section>}
    </>}

    {page==='Datos y análisis'&&<Empty icon={Database} title="El espacio de análisis está preparado" text="La próxima etapa incorporará carga segura de archivos, perfilado, calidad de datos, KPIs y análisis reproducibles."/>}

    {page==='Clientes y proyectos'&&<Empty icon={BriefcaseBusiness} title="Tu cartera de proyectos empieza acá" text="La gestión persistente de clientes, proyectos, usuarios y permisos se incorporará en la siguiente etapa."/>}

    <footer>AURA · BUSINESS INTELLIGENCE CONSULTANT <span>BUILD 0.1.0 · DEVELOPMENT PREVIEW</span></footer>
   </section>
  </main>
 </div>
}

function Empty({icon:Icon,title,text}:any){
 return <div className="empty">
  <Icon/>
  <h2>{title}</h2>
  <p>{text}</p>
  <small>PRÓXIMA ETAPA DE IMPLEMENTACIÓN</small>
 </div>
}
import { useState, useRef, useEffect } from 'react';
import {Activity,ArrowRight,BarChart3,BriefcaseBusiness,Check,CircleHelp,Database,Layers3,Lightbulb,Menu,MessageSquareText,ShieldCheck,Sparkles,Target} from 'lucide-react';
const API=import.meta.env.VITE_API_URL||(import.meta.env.DEV?'http://localhost:8000':'');
export default function App(){
 const [page,setPage]=useState('Inicio'),[company,setCompany]=useState('Northwind Retail'),[industry,setIndustry]=useState('Retail & commerce'),[challenge,setChallenge]=useState('Las ventas están creciendo, pero el margen de rentabilidad viene disminuyendo durante los últimos dos trimestres.'),[outcome,setOutcome]=useState('Comprender qué provoca la caída del margen y encontrar oportunidades para recuperarlo.'),[loading,setLoading]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<any>(null);
 async function run(){setLoading(true);setError('');try{const r=await fetch(API+'/api/v1/translation',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({company_name:company,industry,challenge,desired_outcome:outcome})});const data=await r.json().catch(()=>({}));if(!r.ok)throw new Error(data.error||'Error '+r.status);setResult(data)}catch(e){setError(e instanceof Error?e.message:'Error inesperado')}finally{setLoading(false)}}
 const nav=[['Inicio',BarChart3],['Business-to-Technology',Layers3],['Datos y análisis',Database],['Clientes y proyectos',BriefcaseBusiness]] as const;
 return <div className="shell"><aside className="sidebar"><div className="brand"><b>A</b><span><strong>AURA</strong><small>BUSINESS INTELLIGENCE</small></span></div><label>CONSULTANT WORKSPACE</label>{nav.map(([n,I])=><button className={page===n?'active':''} onClick={()=>setPage(n)}><I size={18}/>{n}</button>)}<div className="profile"><ShieldCheck size={15}/> Entorno de desarrollo</div></aside><main><header><span>Workspace / {page}</span><span className="status"><i/> SISTEMA DISPONIBLE</span></header><section className="content">
 {page==='Inicio'&&<><div className="eyebrow">AURA BUSINESS INTELLIGENCE CONSULTANT</div><h1>Convertí desafíos en <em>decisiones.</em></h1><p className="lead">Una plataforma de consultoría que conecta las necesidades del negocio con soluciones basadas en datos y tecnología.</p><div className="hero"><div><small><Sparkles size={14}/> BUSINESS-TO-TECHNOLOGY TRANSLATION</small><h2>Del problema empresarial<br/>a una solución concreta.</h2><p>AURA te ayuda a descubrir qué necesita realmente una empresa, traducirlo en requisitos estructurados y diseñar un camino tecnológico fundamentado.</p><button className="primary" onClick={()=>setPage('Business-to-Technology')}>Iniciar un diagnóstico <ArrowRight size={16}/></button></div><div className="bridge"><div><BriefcaseBusiness/><small>BUSINESS</small></div><span>━━━━ AURA ━━━━</span><div><Layers3/><small>TECHNOLOGY</small></div></div></div><h2 className="section-title">Una consultoría, cuatro etapas</h2><div className="steps">{[[MessageSquareText,'01','Descubrir','Entender el negocio y sus objetivos.'],[Layers3,'02','Traducir','Convertir necesidades en requisitos y métricas.'],[Lightbulb,'03','Resolver','Diseñar y ejecutar análisis controlados.'],[Target,'04','Comunicar','Presentar evidencia y recomendaciones.']].map(([I,n,t,d]:any)=><article><I/><small>{n}</small><h3>{t}</h3><p>{d}</p></article>)}</div></>}
 {page==='Business-to-Technology'&&<><div className="eyebrow">MÓDULO PRINCIPAL · BUSINESS-TO-TECHNOLOGY TRANSLATION</div><h1>Entendamos el <em>desafío.</em></h1><p className="lead">Primero el negocio. Después, la tecnología adecuada.</p><div className="columns"><section className="panel"><small>ETAPA 01 / DESCUBRIMIENTO</small><h2>Contexto empresarial</h2><p>Registrá lo que conocés del cliente. AURA organizará esta información en un primer borrador técnico.</p><label>Empresa o proyecto<input value={company} onChange={e=>setCompany(e.target.value)}/></label><label>Industria o sector<input value={industry} onChange={e=>setIndustry(e.target.value)}/></label><label>¿Qué problema enfrenta?<textarea rows={4} value={challenge} onChange={e=>setChallenge(e.target.value)}/></label><label>¿Qué resultado busca?<textarea rows={3} value={outcome} onChange={e=>setOutcome(e.target.value)}/></label>{error&&<p className="error" role="alert">{error}</p>}<button className="primary wide" disabled={loading||challenge.length<20||outcome.length<10} onClick={run}>{loading?'Preparando traducción…':'Generar traducción inicial'} <ArrowRight size={16}/></button><p className="hint"><ShieldCheck size={14}/> No incluyas información confidencial en esta versión de desarrollo.</p></section><section className="explain"><Layers3/><small>¿QUÉ ES ESTA TRADUCCIÓN?</small><h2>El puente entre lo que el negocio necesita y lo que la tecnología puede resolver.</h2><p>Las empresas describen síntomas, objetivos o frustraciones. La consultoría descubre qué necesitan realmente y convierte eso en un problema abordable con datos y tecnología.</p><div className="example"><small>NECESIDAD DEL CLIENTE</small><b>“Vendemos más, pero ganamos menos.”</b><ArrowRight/><small>TRADUCCIÓN AURA</small><b>Investigar margen por producto, canal, cliente y evolución temporal.</b></div><p className="human"><ShieldCheck/> <span><b>Vos dirigís el proceso.</b> AURA propone una estructura; vos la revisás, conversás con el cliente y decidís qué se aprueba.</span></p></section></div>{loading&&<div className="panel"><div className="skeleton"/><div className="skeleton"/><div className="skeleton short"/></div>}{result&&<section className="panel results">
  <small>BORRADOR GENERADO · REVISIÓN HUMANA PENDIENTE</small>
  <h2>Diagnóstico y traducción empresarial</h2>

  <h3>1. Comprensión del negocio</h3>
  <p>{result.business_summary}</p>

  <h3>2. Problema estructurado</h3>
  <p>{result.problem_statement}</p>

  <h3>3. Objetivos identificados</h3>
  <ul>
    {result.objectives?.map((item:string,i:number)=><li key={i}>{item}</li>)}
  </ul>

  <div className="columns">
    <div>
      <h3>4. Preguntas analíticas</h3>
      <ul>
        {result.analytical_questions?.map((item:string,i:number)=><li key={i}>{item}</li>)}
      </ul>
    </div>
    <div>
      <h3>5. Datos necesarios</h3>
      <ul>
        {result.data_requirements?.map((item:string,i:number)=><li key={i}>{item}</li>)}
      </ul>
    </div>
  </div>

  <h3>6. Propuesta de trabajo</h3>
  {Array.isArray(result.proposed_approach)&&result.proposed_approach.map((step:any,i:number)=>(
    <article className="requirement" key={i}>
      <small>ETAPA {i+1}</small>
      <b>{step.title||step.phase||`Etapa ${i+1}`}</b>
      <p>{step.description||step.detail||step.objective||""}</p>
    </article>
  ))}

  <h3>7. Supuestos y brechas</h3>
  <ul>
    {result.assumptions_and_gaps?.map((item:any,i:number)=>(
      <li key={i}>{typeof item==="string"?item:item.description||item.assumption||JSON.stringify(item)}</li>
    ))}
  </ul>

  <h3>8. Requisitos identificados</h3>
  {result.requirements?.map((item:any,i:number)=>(
    <article className="requirement" key={item.id||i}>
      <small>{item.id} · {item.category} · Prioridad: {item.priority||"Por definir"}</small>
      <b>{item.title}</b>
      <p>{item.description}</p>
    </article>
  ))}

  <div className="human">
    <h3>Validación del consultor</h3>
    <p>{result.disclaimer||"Este diagnóstico es una propuesta generada por IA y requiere revisión y aprobación del consultor."}</p>
    <b>Estado: pendiente de aprobación humana.</b>
  </div>
</section>}</>}
 {page==='Datos y análisis'&&<Empty icon={Database} title="El espacio de análisis está preparado" text="La próxima etapa incorporará carga segura de archivos, perfilado, calidad de datos, KPIs y análisis reproducibles."/>}
 {page==='Clientes y proyectos'&&<Empty icon={BriefcaseBusiness} title="Tu cartera de proyectos empieza acá" text="La gestión persistente de clientes, proyectos, usuarios y permisos se incorporará en la siguiente etapa."/>}
 <footer>AURA · BUSINESS INTELLIGENCE CONSULTANT <span>BUILD 0.1.0 · DEVELOPMENT PREVIEW</span></footer></section></main></div>
}
function Empty({icon:Icon,title,text}:any){return <div className="empty"><Icon/><h2>{title}</h2><p>{text}</p><small>PRÓXIMA ETAPA DE IMPLEMENTACIÓN</small></div>}
