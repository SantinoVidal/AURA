import { consumeIpRateLimit } from "./security.mjs";
const allowedOrigin = (origin) => origin === "https://aura-bi-consultant.netlify.app" || /^https:\/\/deploy-preview-\d+--aura-bi-consultant\.netlify\.app$/.test(origin || "");
export const handler = async (event) => {
  const origin=event.headers?.origin||event.headers?.Origin||"";
  const cors=allowedOrigin(origin)?{"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"POST, OPTIONS"}:{};
  if(event.httpMethod==="OPTIONS") return {statusCode:204,headers:cors,body:""};
  if(event.httpMethod!=="POST") return response(405,{error:"Método no permitido."},cors);
  if(!allowedOrigin(origin)) return response(403,{error:"Origen no autorizado."});
  const supabaseUrl=process.env.SUPABASE_URL||process.env.VITE_SUPABASE_URL, serviceRoleKey=process.env.SUPABASE_SERVICE_ROLE_KEY, apiKey=process.env.SUPABASE_ANON_KEY||process.env.VITE_SUPABASE_ANON_KEY;
  if(!supabaseUrl||!serviceRoleKey||!apiKey) return response(503,{error:"El servicio de eliminación no está configurado."},cors);
  const authorization=event.headers?.authorization||event.headers?.Authorization||"", match=authorization.match(/^Bearer\s+(.+)$/i);
  if(!match) return response(401,{error:"Sesión no válida."},cors);
  let user,claims;
  try {
    const auth=await fetch(`${supabaseUrl}/auth/v1/user`,{headers:{apikey:apiKey,Authorization:`Bearer ${match[1]}`},signal:AbortSignal.timeout(10000)});
    if(!auth.ok) return response(401,{error:"Tu sesión expiró. Volvé a iniciar sesión."},cors);
    user=await auth.json();
    if(!user||typeof user.id!=="string"||!user.id) return response(401,{error:"No se pudo verificar tu identidad."},cors);
    const parts=match[1].split(".");
    if(parts.length!==3) throw new Error("invalid token");
    claims=JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8"));
  } catch { return response(401,{error:"No se pudo verificar tu sesión."},cors); }
  if(claims.sub!==user.id) return response(401,{error:"La sesión no corresponde a esta cuenta."},cors);
  const authTime=lastLoginTime(claims), now=Math.floor(Date.now()/1000);
  if(!Number.isFinite(authTime)||authTime>now+60||now-authTime>900) return response(403,{error:"Por seguridad, iniciá sesión nuevamente y repetí la solicitud dentro de los próximos 15 minutos."},cors);
  if(Buffer.byteLength(event.body||"","utf8")>2000) return response(413,{error:"La solicitud es demasiado grande."},cors);
  let body; try{body=JSON.parse(event.body||"{}");}catch{return response(400,{error:"Solicitud inválida."},cors);}
  if(body?.confirmation!=="ELIMINAR") return response(400,{error:"Falta la confirmación requerida."},cors);
  const limit=await consumeIpRateLimit({event,supabaseUrl,serviceRoleKey,apiKey,maxRequests:5,windowSeconds:3600});
  if(!limit.ok) return response(limit.statusCode,{error:limit.error},cors);
  if(!limit.allowed) return response(429,{error:"Se alcanzó el límite de solicitudes de eliminación. Probá más tarde."},cors);
  try {
    const deletion=await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(user.id)}`,{method:"DELETE",headers:{apikey:serviceRoleKey,Authorization:`Bearer ${serviceRoleKey}`},signal:AbortSignal.timeout(15000)});
    if(!deletion.ok) return response(502,{error:"No se pudo completar la eliminación. No se confirmó ningún cambio."},cors);
    return response(200,{success:true},cors);
  } catch { return response(503,{error:"El servicio de eliminación no está disponible. No se confirmó ningún cambio."},cors); }
};
// Los tokens de Supabase no traen auth_time: la fecha del ingreso interactivo está en amr.
// Se ignora token_refresh para que renovar la sesión no cuente como un ingreso reciente.
function lastLoginTime(claims){
  if(claims.auth_time!==undefined) return Number(claims.auth_time);
  const times=(Array.isArray(claims.amr)?claims.amr:[]).filter(a=>a&&a.method!=="token_refresh").map(a=>Number(a.timestamp)).filter(Number.isFinite);
  return times.length?Math.max(...times):NaN;
}
function response(statusCode,data,extra={}){return {statusCode,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY","Referrer-Policy":"strict-origin-when-cross-origin",...extra},body:JSON.stringify(data)};}
