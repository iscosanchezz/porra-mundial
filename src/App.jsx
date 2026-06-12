import { useState, useEffect, useCallback } from "react";

const ADMIN_PASS = "mundial2026admin";
const USER_PASS  = "mundial2026";
const API_BASE   = "https://worldcup26.ir/get";
const CACHE_TTL  = 5 * 60 * 1000; // refresca cada 5 min

// ── Banderas ──────────────────────────────────────────────────────────────────
const ISO = {
  "México":"mx","Sudáfrica":"za","Corea del Sur":"kr","Rep. Checa":"cz",
  "Canadá":"ca","Suiza":"ch","Catar":"qa","Bosnia":"ba",
  "Brasil":"br","Marruecos":"ma","Escocia":"gb-sct","Haití":"ht",
  "Estados Unidos":"us","Australia":"au","Paraguay":"py","Turquía":"tr",
  "Alemania":"de","Ecuador":"ec","Costa de Marfil":"ci","Curazao":"cw",
  "Países Bajos":"nl","Japón":"jp","Túnez":"tn",
  "Bélgica":"be","Irán":"ir","Egipto":"eg","Nueva Zelanda":"nz",
  "España":"es","Uruguay":"uy","Arabia Saudí":"sa","Cabo Verde":"cv",
  "Francia":"fr","Senegal":"sn","Noruega":"no",
  "Argentina":"ar","Austria":"at","Argelia":"dz","Jordania":"jo",
  "Portugal":"pt","Colombia":"co","Uzbekistán":"uz",
  "Inglaterra":"gb-eng","Croacia":"hr","Panamá":"pa","Ghana":"gh",
  "Irak":"iq","R.D. Congo":"cd","Jamaica":"jm","Nueva Caledonia":"nc",
  "Bolivia":"bo","Surinam":"sr","Suecia":"se","Polonia":"pl","Albania":"al",
  "Ucrania":"ua","Dinamarca":"dk","Irlanda":"ie","Macedonia del Norte":"mk",
};
const Flag = ({team, size=20}) => {
  const code = ISO[team];
  if (!code) return <span style={{display:"inline-block",width:size,height:Math.round(size*0.67),background:"rgba(255,255,255,0.15)",borderRadius:2,verticalAlign:"middle"}} />;
  return <img src={`https://flagcdn.com/w${size}/${code}.png`} width={size} height={Math.round(size*0.67)} style={{objectFit:"cover",borderRadius:2,verticalAlign:"middle",display:"inline-block",flexShrink:0}} alt={team} onError={e=>{e.target.style.display="none"}} />;
};

// ── Conversión nombre API → nombre interno ─────────────────────────────────
// La API puede devolver nombres en inglés; mapeamos a los nuestros
const API_NAME_MAP = {
  "Mexico":"México","South Africa":"Sudáfrica","South Korea":"Corea del Sur",
  "Czech Republic":"Rep. Checa","Republic of Ireland":"Irlanda",
  "Canada":"Canadá","Switzerland":"Suiza","Qatar":"Catar","Bosnia and Herzegovina":"Bosnia",
  "Brazil":"Brasil","Morocco":"Marruecos","Scotland":"Escocia","Haiti":"Haití",
  "United States":"Estados Unidos","USA":"Estados Unidos","Australia":"Australia",
  "Paraguay":"Paraguay","Turkey":"Turquía","Germany":"Alemania","Ecuador":"Ecuador",
  "Ivory Coast":"Costa de Marfil","Cote d'Ivoire":"Costa de Marfil","Curacao":"Curazao",
  "Netherlands":"Países Bajos","Japan":"Japón","Tunisia":"Túnez",
  "Belgium":"Bélgica","Iran":"Irán","Egypt":"Egipto","New Zealand":"Nueva Zelanda",
  "Spain":"España","Uruguay":"Uruguay","Saudi Arabia":"Arabia Saudí","Cape Verde":"Cabo Verde",
  "France":"Francia","Senegal":"Senegal","Norway":"Noruega","Iraq":"Irak",
  "Argentina":"Argentina","Austria":"Austria","Algeria":"Argelia","Jordan":"Jordania",
  "Portugal":"Portugal","Colombia":"Colombia","Uzbekistan":"Uzbekistán",
  "DR Congo":"R.D. Congo","Jamaica":"Jamaica","New Caledonia":"Nueva Caledonia",
  "Bolivia":"Bolivia","Suriname":"Surinam","Sweden":"Suecia","Poland":"Polonia",
  "Albania":"Albania","Ukraine":"Ucrania","Denmark":"Dinamarca","Ireland":"Irlanda",
  "North Macedonia":"Macedonia del Norte","England":"Inglaterra","Croatia":"Croacia",
  "Panama":"Panamá","Ghana":"Ghana","Kosovo":"Kosovo","Romania":"Rumanía",
  "Slovakia":"Eslovaquia","Wales":"Gales","Italy":"Italia","Bosnia":"Bosnia",
  "Northern Ireland":"Irlanda del Norte",
};
const norm = name => API_NAME_MAP[name] || name;

// ── Partidos internos (fase de grupos) con su hora UTC para bloqueo ──────────
function toUTC(esp) {
  const [date,time]=esp.split("T"); const [y,mo,d]=date.split("-").map(Number); const [h,m]=time.split(":").map(Number);
  return Date.UTC(y,mo-1,d,h-2,m);
}
function fmtHora(esp) {
  const [date,time]=esp.split("T"); const [,mo,d]=date.split("-").map(Number);
  const M=["","ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  return `${d} ${M[mo]} · ${time}h`;
}

const PARTIDOS_BASE = [
  {id:1,g:"A",j:1,local:"México",vis:"Sudáfrica",esp:"2026-06-11T21:00",jugado:true},
  {id:2,g:"A",j:1,local:"Corea del Sur",vis:"Rep. Checa",esp:"2026-06-12T04:00",jugado:true},
  {id:7,g:"B",j:1,local:"Canadá",vis:"Bosnia",esp:"2026-06-12T21:00"},
  {id:19,g:"D",j:1,local:"Estados Unidos",vis:"Paraguay",esp:"2026-06-13T03:00"},
  {id:20,g:"D",j:1,local:"Australia",vis:"Turquía",esp:"2026-06-13T06:00"},
  {id:8,g:"B",j:1,local:"Catar",vis:"Suiza",esp:"2026-06-13T21:00"},
  {id:13,g:"C",j:1,local:"Brasil",vis:"Marruecos",esp:"2026-06-14T00:00"},
  {id:14,g:"C",j:1,local:"Haití",vis:"Escocia",esp:"2026-06-14T03:00"},
  {id:25,g:"E",j:1,local:"Alemania",vis:"Curazao",esp:"2026-06-14T19:00"},
  {id:31,g:"F",j:1,local:"Países Bajos",vis:"Japón",esp:"2026-06-14T21:00"},
  {id:26,g:"E",j:1,local:"Costa de Marfil",vis:"Ecuador",esp:"2026-06-15T01:00"},
  {id:32,g:"F",j:1,local:"Túnez",vis:"Rep. Europea C",esp:"2026-06-15T02:00"},
  {id:43,g:"H",j:1,local:"España",vis:"Cabo Verde",esp:"2026-06-15T18:00"},
  {id:37,g:"G",j:1,local:"Bélgica",vis:"Irán",esp:"2026-06-16T00:00"},
  {id:55,g:"J",j:1,local:"Argentina",vis:"Argelia",esp:"2026-06-16T18:00"},
  {id:49,g:"I",j:1,local:"Francia",vis:"Senegal",esp:"2026-06-16T21:00"},
  {id:38,g:"G",j:1,local:"Egipto",vis:"Nueva Zelanda",esp:"2026-06-16T21:00"},
  {id:44,g:"H",j:1,local:"Arabia Saudí",vis:"Uruguay",esp:"2026-06-16T03:00"},
  {id:56,g:"J",j:1,local:"Austria",vis:"Jordania",esp:"2026-06-17T00:00"},
  {id:50,g:"I",j:1,local:"Rep. Intercont. 2",vis:"Noruega",esp:"2026-06-17T03:00"},
  {id:61,g:"K",j:1,local:"Portugal",vis:"Rep. Intercont. 1",esp:"2026-06-17T21:00"},
  {id:62,g:"K",j:1,local:"Uzbekistán",vis:"Colombia",esp:"2026-06-18T03:00"},
  {id:67,g:"L",j:1,local:"Inglaterra",vis:"Croacia",esp:"2026-06-18T00:00"},
  {id:68,g:"L",j:1,local:"Panamá",vis:"Ghana",esp:"2026-06-18T03:00"},
  {id:3,g:"A",j:2,local:"Rep. Checa",vis:"Sudáfrica",esp:"2026-06-18T18:00"},
  {id:9,g:"B",j:2,local:"Suiza",vis:"Bosnia",esp:"2026-06-18T21:00"},
  {id:4,g:"A",j:2,local:"México",vis:"Corea del Sur",esp:"2026-06-19T03:00"},
  {id:10,g:"B",j:2,local:"Canadá",vis:"Catar",esp:"2026-06-19T00:00"},
  {id:21,g:"D",j:2,local:"Turquía",vis:"Paraguay",esp:"2026-06-19T06:00"},
  {id:22,g:"D",j:2,local:"Estados Unidos",vis:"Australia",esp:"2026-06-19T21:00"},
  {id:15,g:"C",j:2,local:"Brasil",vis:"Haití",esp:"2026-06-20T00:00"},
  {id:16,g:"C",j:2,local:"Escocia",vis:"Marruecos",esp:"2026-06-20T03:00"},
  {id:27,g:"E",j:2,local:"Alemania",vis:"Costa de Marfil",esp:"2026-06-21T00:00"},
  {id:28,g:"E",j:2,local:"Ecuador",vis:"Curazao",esp:"2026-06-21T02:00"},
  {id:45,g:"H",j:2,local:"España",vis:"Arabia Saudí",esp:"2026-06-21T18:00"},
  {id:33,g:"F",j:2,local:"Países Bajos",vis:"Túnez",esp:"2026-06-21T00:00"},
  {id:34,g:"F",j:2,local:"Japón",vis:"Rep. Europea C",esp:"2026-06-21T03:00"},
  {id:39,g:"G",j:2,local:"Bélgica",vis:"Egipto",esp:"2026-06-22T00:00"},
  {id:40,g:"G",j:2,local:"Nueva Zelanda",vis:"Irán",esp:"2026-06-22T03:00"},
  {id:57,g:"J",j:2,local:"Argentina",vis:"Austria",esp:"2026-06-22T18:00"},
  {id:51,g:"I",j:2,local:"Francia",vis:"Rep. Intercont. 2",esp:"2026-06-22T21:00"},
  {id:46,g:"H",j:2,local:"Uruguay",vis:"Cabo Verde",esp:"2026-06-22T21:00"},
  {id:52,g:"I",j:2,local:"Noruega",vis:"Senegal",esp:"2026-06-23T00:00"},
  {id:58,g:"J",j:2,local:"Jordania",vis:"Argelia",esp:"2026-06-23T03:00"},
  {id:63,g:"K",j:2,local:"Portugal",vis:"Uzbekistán",esp:"2026-06-23T21:00"},
  {id:64,g:"K",j:2,local:"Colombia",vis:"Rep. Intercont. 1",esp:"2026-06-24T00:00"},
  {id:70,g:"L",j:2,local:"Croacia",vis:"Ghana",esp:"2026-06-24T00:00"},
  {id:69,g:"L",j:2,local:"Inglaterra",vis:"Panamá",esp:"2026-06-24T03:00"},
  {id:11,g:"B",j:3,local:"Suiza",vis:"Canadá",esp:"2026-06-24T21:00"},
  {id:12,g:"B",j:3,local:"Bosnia",vis:"Catar",esp:"2026-06-24T21:00"},
  {id:17,g:"C",j:3,local:"Escocia",vis:"Brasil",esp:"2026-06-25T00:00"},
  {id:18,g:"C",j:3,local:"Marruecos",vis:"Haití",esp:"2026-06-25T00:00"},
  {id:5,g:"A",j:3,local:"Rep. Checa",vis:"México",esp:"2026-06-25T03:00"},
  {id:6,g:"A",j:3,local:"Sudáfrica",vis:"Corea del Sur",esp:"2026-06-25T03:00"},
  {id:29,g:"E",j:3,local:"Ecuador",vis:"Alemania",esp:"2026-06-26T00:00"},
  {id:30,g:"E",j:3,local:"Curazao",vis:"Costa de Marfil",esp:"2026-06-26T00:00"},
  {id:47,g:"H",j:3,local:"España",vis:"Uruguay",esp:"2026-06-26T03:00"},
  {id:48,g:"H",j:3,local:"Arabia Saudí",vis:"Cabo Verde",esp:"2026-06-26T03:00"},
  {id:23,g:"D",j:3,local:"Turquía",vis:"Estados Unidos",esp:"2026-06-26T04:00"},
  {id:24,g:"D",j:3,local:"Paraguay",vis:"Australia",esp:"2026-06-26T04:00"},
  {id:35,g:"F",j:3,local:"Japón",vis:"Países Bajos",esp:"2026-06-26T21:00"},
  {id:36,g:"F",j:3,local:"Rep. Europea C",vis:"Túnez",esp:"2026-06-26T21:00"},
  {id:41,g:"G",j:3,local:"Nueva Zelanda",vis:"Bélgica",esp:"2026-06-27T00:00"},
  {id:42,g:"G",j:3,local:"Irán",vis:"Egipto",esp:"2026-06-27T00:00"},
  {id:59,g:"J",j:3,local:"Jordania",vis:"Argentina",esp:"2026-06-27T03:00"},
  {id:60,g:"J",j:3,local:"Argelia",vis:"Austria",esp:"2026-06-27T03:00"},
  {id:53,g:"I",j:3,local:"Noruega",vis:"Francia",esp:"2026-06-27T21:00"},
  {id:54,g:"I",j:3,local:"Senegal",vis:"Rep. Intercont. 2",esp:"2026-06-27T21:00"},
  {id:65,g:"K",j:3,local:"Colombia",vis:"Portugal",esp:"2026-06-28T00:00"},
  {id:66,g:"K",j:3,local:"Rep. Intercont. 1",vis:"Uzbekistán",esp:"2026-06-28T00:00"},
  {id:71,g:"L",j:3,local:"Croacia",vis:"Inglaterra",esp:"2026-06-28T03:00"},
  {id:72,g:"L",j:3,local:"Ghana",vis:"Panamá",esp:"2026-06-28T03:00"},
];

const FASES_ELIM = [
  {fase:"16avos",label:"16avos",n:16},
  {fase:"octavos",label:"Octavos",n:8},
  {fase:"cuartos",label:"Cuartos",n:4},
  {fase:"semis",label:"Semis",n:2},
  {fase:"final",label:"Final",n:1},
];
const ROUND_MAP = {
  "Round of 16":"16avos","16avos":"16avos",
  "Quarter-finals":"cuartos","Quarter Finals":"cuartos","Quarterfinals":"cuartos",
  "Semi-finals":"semis","Semi Finals":"semis","Semifinals":"semis",
  "Final":"final",
  "Round of 32":"16avos",
};

function calcPts(pred,real){
  if(!real||pred?.local===""||pred?.local===undefined) return 0;
  if(Number(pred.local)===real.local&&Number(pred.vis)===real.vis) return 3;
  const gr=real.local>real.vis?"L":real.local<real.vis?"V":"E";
  const gp=Number(pred.local)>Number(pred.vis)?"L":Number(pred.local)<Number(pred.vis)?"V":"E";
  return gr===gp?1:0;
}

// ── Estilos ──────────────────────────────────────────────────────────────────
const GRAD="linear-gradient(135deg,#1a3a5c 0%,#0d2137 100%)";
const ACCENT="#4f9cf9"; const GOLD="#f5a623",SILVER="#b0b0b0",BRONZE="#cd7f32";
const pill=(a,s={})=>({padding:"5px 12px",fontSize:12,cursor:"pointer",borderRadius:20,background:a?ACCENT:"rgba(255,255,255,0.08)",border:a?`1px solid ${ACCENT}`:"1px solid rgba(255,255,255,0.15)",color:a?"#fff":"rgba(255,255,255,0.75)",fontWeight:a?600:400,...s});
const card=(s={})=>({background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",borderRadius:12,padding:"10px 14px",...s});
const numIn=(dis)=>({width:36,textAlign:"center",padding:"4px 2px",border:dis?"1px solid rgba(255,255,255,0.1)":`1px solid rgba(79,156,249,0.5)`,borderRadius:8,fontSize:14,fontWeight:600,background:dis?"rgba(255,255,255,0.04)":"rgba(79,156,249,0.1)",color:dis?"rgba(255,255,255,0.3)":"#fff",cursor:dis?"not-allowed":"text"});

export default function App() {
  const [user,setUser]=useState(null);
  const [isAdmin,setIsAdmin]=useState(false);
  const [nombre,setNombre]=useState(""); const [pass,setPass]=useState(""); const [loginErr,setLoginErr]=useState("");
  const [vista,setVista]=useState("tabla"); const [tab,setTab]=useState(1);
  const [resultados,setResultados]=useState({});   // {id: {local,vis,tipo?,ganador?}}
  const [preds,setPreds]=useState({});
  const [elimData,setElimData]=useState({});        // datos eliminatoria de API
  const [tempP,setTempP]=useState({}); const [tempR,setTempR]=useState({});
  const [loading,setLoading]=useState(false); const [saving,setSaving]=useState(false);
  const [apiStatus,setApiStatus]=useState("idle"); // idle|loading|ok|error
  const [lastSync,setLastSync]=useState(null);
  const [msg,setMsg]=useState(""); const [now,setNow]=useState(Date.now());

  useEffect(()=>{loadStorage();},[]);
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(t);},[]);

  // Auto-sync cada 5 min si hay usuario logueado
  useEffect(()=>{
    if(!user) return;
    syncAPI();
    const t=setInterval(syncAPI, CACHE_TTL);
    return()=>clearInterval(t);
  },[user]);

  async function loadStorage(){
    setLoading(true);
    try{
      const [r,p,e,ls]=await Promise.all([
        window.storage.get("res_m26d"),
        window.storage.get("pred_m26d"),
        window.storage.get("elim_m26d"),
        window.storage.get("lastsync_m26"),
      ]);
      if(r) setResultados(JSON.parse(r.value));
      if(p) setPreds(JSON.parse(p.value));
      if(e) setElimData(JSON.parse(e.value));
      if(ls) setLastSync(Number(ls.value));
    }catch(e){}
    setLoading(false);
  }

  // ── Sync con API ────────────────────────────────────────────────────────────
  const syncAPI = useCallback(async()=>{
    // Comprobar TTL
    try {
      const ls = await window.storage.get("lastsync_m26");
      if(ls && Date.now()-Number(ls.value) < CACHE_TTL) return;
    } catch(e){}

    setApiStatus("loading");
    try {
      const res = await fetch(`${API_BASE}/games`, {headers:{"Accept":"application/json"}});
      if(!res.ok) throw new Error("API error "+res.status);
      const data = await res.json();
      const games = Array.isArray(data) ? data : (data.games||data.matches||data.data||[]);

      const newRes = {};
      const newElim = {};

      games.forEach(g=>{
        const home = norm(g.home_team?.name||g.home||g.team1||"");
        const away = norm(g.away_team?.name||g.away||g.team2||"");
        const hs = g.home_score??g.score?.home??g.score?.ft?.[0]??null;
        const as_ = g.away_score??g.score?.away??g.score?.ft?.[1]??null;
        if(hs===null||as_===null) return;

        const round = g.round||g.stage||g.phase||"";
        const isGroup = /group/i.test(round)||/grupo/i.test(round)||/jornada/i.test(round);

        if(isGroup){
          // Buscar partido interno por equipos
          const p = PARTIDOS_BASE.find(p=>
            (p.local===home&&p.vis===away)||(p.local===away&&p.vis===home)
          );
          if(p){
            const flipped = p.local===away;
            newRes[p.id]={
              local: flipped?Number(as_):Number(hs),
              vis:   flipped?Number(hs):Number(as_),
            };
            // Penaltis
            const pen = g.score?.p||g.penalty_score;
            if(pen){
              const ph=pen[0]??pen.home; const pa=pen[1]??pen.away;
              if(ph!==null&&pa!==null){
                newRes[p.id].tipo="pp";
                newRes[p.id].ganador=ph>pa?(flipped?"vis":"local"):(flipped?"local":"vis");
              }
            }
          }
        } else {
          // Eliminatoria
          const fase = ROUND_MAP[round]||null;
          if(fase){
            const key=`${fase}_${home}_${away}`;
            newElim[key]={fase,localN:home,visN:away,local:Number(hs),vis:Number(as_),id:g.id||key};
            const pen=g.score?.p||g.penalty_score;
            if(pen){const ph=pen[0]??pen.home;const pa=pen[1]??pen.away;
              if(ph!==null&&pa!==null){newElim[key].tipo="pp";newElim[key].ganador=ph>pa?home:away;}}
          }
        }
      });

      // Merge con resultados manuales existentes (manual gana si está puesto)
      const mergedRes = {...newRes};
      const storedRes = {};
      try{const r=await window.storage.get("res_m26d");if(r)Object.assign(storedRes,JSON.parse(r.value));}catch(e){}
      Object.keys(storedRes).forEach(k=>{if(storedRes[k]?.manual) mergedRes[k]=storedRes[k];});

      await Promise.all([
        window.storage.set("res_m26d",JSON.stringify(mergedRes),true),
        window.storage.set("elim_m26d",JSON.stringify(newElim),true),
        window.storage.set("lastsync_m26",String(Date.now()),true),
      ]);
      setResultados(mergedRes);
      setElimData(newElim);
      setLastSync(Date.now());
      setApiStatus("ok");
    } catch(err){
      setApiStatus("error");
    }
  },[]);

  function login(){
    const n=nombre.trim();
    if(!n){setLoginErr("Escribe tu nombre");return;}
    if(pass===ADMIN_PASS){setIsAdmin(true);setUser(n);return;}
    if(pass===USER_PASS){setUser(n);return;}
    setLoginErr("Contraseña incorrecta");
  }

  async function savePreds(){
    setSaving(true);
    const n={...preds,[user]:{...(preds[user]||{}),...tempP}};
    try{await window.storage.set("pred_m26d",JSON.stringify(n),true);setPreds(n);setTempP({});flash("✓ Guardado");}
    catch(e){flash("Error");}
    setSaving(false);
  }
  async function saveResManual(){
    setSaving(true);
    const extra={};
    Object.keys(tempR).forEach(k=>{extra[k]={...tempR[k],manual:true};});
    const n={...resultados,...extra};
    try{await window.storage.set("res_m26d",JSON.stringify(n),true);setResultados(n);setTempR({});flash("✓ Guardado");}
    catch(e){flash("Error");}
    setSaving(false);
  }

  function flash(t){setMsg(t);setTimeout(()=>setMsg(""),2500);}

  function userPts(u){
    let pts=0,ex=0,gn=0;
    PARTIDOS_BASE.forEach(p=>{
      const r=resultados[p.id],pred=(preds[u]||{})[p.id];
      if(r&&pred){const v=calcPts(pred,r);pts+=v;if(v===3)ex++;if(v===1)gn++;}
    });
    return{pts,ex,gn};
  }

  const participantes=Object.keys(preds);
  const rank=[...participantes].sort((a,b)=>userPts(b).pts-userPts(a).pts);

  function syncBadge(){
    if(apiStatus==="loading") return <span style={{fontSize:10,color:"#eab308"}}>⟳ Sync…</span>;
    if(apiStatus==="error")   return <span style={{fontSize:10,color:"#f87171"}}>✗ API no disponible</span>;
    if(lastSync) return <span style={{fontSize:10,color:"rgba(255,255,255,0.35)"}}>✓ {new Date(lastSync).toLocaleTimeString("es",{hour:"2-digit",minute:"2-digit"})}</span>;
    return null;
  }

  // ── PredCard ──────────────────────────────────────────────────────────────
  function PredCard({p}){
    const blocked=p.jugado||(now>=toUTC(p.esp));
    const saved=(preds[user]||{})[p.id]||{};
    const curr=tempP[p.id]!==undefined?tempP[p.id]:saved;
    const real=resultados[p.id];
    const pts=real&&curr.local!==undefined&&curr.local!==""?calcPts(curr,real):null;
    const set=(f,v)=>{if(blocked)return;setTempP(t=>({...t,[p.id]:{...curr,[f]:v}}));};
    let bc="rgba(255,255,255,0.08)";
    if(pts===3)bc="rgba(34,197,94,0.4)";else if(pts===1)bc="rgba(234,179,8,0.4)";else if(pts===0&&real)bc="rgba(239,68,68,0.3)";
    return(
      <div style={{...card({marginBottom:6}),border:`1px solid ${bc}`,opacity:blocked&&!real&&!saved.local?0.6:1}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}>
          <span style={{fontSize:10,color:"rgba(255,255,255,0.4)"}}>{fmtHora(p.esp)} · G.{p.g}</span>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            {blocked&&<span style={{fontSize:10,color:"rgba(239,68,68,0.7)"}}>🔒</span>}
            {pts===3&&<span style={{fontSize:11,fontWeight:700,color:"#22c55e"}}>+3</span>}
            {pts===1&&<span style={{fontSize:11,fontWeight:700,color:"#eab308"}}>+1</span>}
            {pts===0&&real&&<span style={{fontSize:11,color:"rgba(239,68,68,0.6)"}}>✗</span>}
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:6}}>
          <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"flex-end",gap:5}}>
            <span style={{fontSize:13,fontWeight:500}}>{p.local}</span>
            <Flag team={p.local}/>
          </div>
          <input type="number" min="0" max="20" disabled={blocked} value={curr.local??""} onChange={e=>set("local",e.target.value===""?"":parseInt(e.target.value))} style={numIn(blocked)}/>
          <span style={{color:"rgba(255,255,255,0.35)",fontSize:14}}>–</span>
          <input type="number" min="0" max="20" disabled={blocked} value={curr.vis??""} onChange={e=>set("vis",e.target.value===""?"":parseInt(e.target.value))} style={numIn(blocked)}/>
          <div style={{flex:1,display:"flex",alignItems:"center",gap:5}}>
            <Flag team={p.vis}/>
            <span style={{fontSize:13,fontWeight:500}}>{p.vis}</span>
          </div>
        </div>
        {real&&<div style={{marginTop:4,textAlign:"center",fontSize:11,color:"rgba(255,255,255,0.35)"}}>
          Real: <strong style={{color:"rgba(255,255,255,0.55)"}}>{real.local}–{real.vis}</strong>{real.tipo==="pp"?" (P/P)":""}
          {real.manual&&<span style={{marginLeft:4,fontSize:10,color:"rgba(255,255,255,0.2)"}}>✎</span>}
        </div>}
      </div>
    );
  }

  // ── Login ─────────────────────────────────────────────────────────────────
  if(!user) return(
    <div style={{minHeight:"100vh",background:GRAD,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem",fontFamily:"system-ui,sans-serif"}}>
      <div style={{width:"100%",maxWidth:360,textAlign:"center"}}>
        <div style={{fontSize:56,marginBottom:8}}>⚽</div>
        <h1 style={{color:"#fff",fontWeight:700,fontSize:24,margin:"0 0 4px"}}>Porra Mundial 2026</h1>
        <p style={{color:"rgba(255,255,255,0.5)",fontSize:13,marginBottom:24}}>Entra para participar</p>
        <div style={{display:"flex",flexDirection:"column",gap:10,textAlign:"left"}}>
          <input value={nombre} onChange={e=>setNombre(e.target.value)} onKeyDown={e=>e.key==="Enter"&&login()} placeholder="Tu nombre..." style={{padding:"11px 14px",fontSize:15,borderRadius:10,border:"1px solid rgba(255,255,255,0.2)",background:"rgba(255,255,255,0.08)",color:"#fff",outline:"none"}}/>
          <input type="password" value={pass} onChange={e=>setPass(e.target.value)} onKeyDown={e=>e.key==="Enter"&&login()} placeholder="Contraseña" style={{padding:"11px 14px",fontSize:14,borderRadius:10,border:"1px solid rgba(255,255,255,0.2)",background:"rgba(255,255,255,0.08)",color:"#fff",outline:"none"}}/>
          {loginErr&&<p style={{color:"#f87171",fontSize:12,margin:0}}>{loginErr}</p>}
          <button onClick={login} style={{padding:"12px",fontSize:15,cursor:"pointer",fontWeight:700,borderRadius:10,border:"none",background:ACCENT,color:"#fff",marginTop:4}}>Entrar →</button>
        </div>
        <p style={{color:"rgba(255,255,255,0.3)",fontSize:11,marginTop:16}}>Usa la contraseña que te ha dado el organizador.</p>
      </div>
    </div>
  );

  const elimFase = FASES_ELIM.find(f=>f.fase===tab);
  const elimPartidos = elimFase ? Object.values(elimData).filter(d=>d.fase===tab) : [];

  return(
    <div style={{minHeight:"100vh",background:GRAD,fontFamily:"system-ui,sans-serif",color:"#fff"}}>
      {/* Topbar */}
      <div style={{background:"rgba(0,0,0,0.35)",backdropFilter:"blur(8px)",padding:"10px 14px",display:"flex",alignItems:"center",justifyContent:"space-between",position:"sticky",top:0,zIndex:10,flexWrap:"wrap",gap:6}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontWeight:700,fontSize:15}}>⚽ Mundial 2026</span>
          {syncBadge()}
        </div>
        <div style={{display:"flex",gap:5,flexWrap:"wrap",alignItems:"center"}}>
          {["tabla","jornadas","elim",...(isAdmin?["admin"]:[])].map(v=>(
            <button key={v} onClick={()=>{setVista(v);if(v==="jornadas")setTab(1);if(v==="elim")setTab("16avos");}} style={pill(vista===v)}>
              {v==="tabla"?"🏆":v==="jornadas"?"📅":v==="elim"?"⚡":"🔧"} {v==="tabla"?"Tabla":v==="jornadas"?"Partidos":v==="elim"?"Eliminatoria":"Admin"}
            </button>
          ))}
          <button onClick={syncAPI} title="Actualizar resultados" style={{...pill(false,{padding:"5px 8px"}),fontSize:14}}>↺</button>
          <button onClick={()=>{setUser(null);setIsAdmin(false);}} style={{...pill(false),color:"rgba(255,255,255,0.4)"}}>Salir</button>
        </div>
      </div>

      <div style={{padding:"12px 14px",maxWidth:680,margin:"0 auto"}}>
        {msg&&<div style={{background:"rgba(34,197,94,0.2)",border:"1px solid rgba(34,197,94,0.4)",borderRadius:8,padding:"8px 14px",fontSize:13,marginBottom:10,textAlign:"center"}}>{msg}</div>}
        {loading&&<p style={{color:"rgba(255,255,255,0.4)",fontSize:13,textAlign:"center"}}>Cargando…</p>}

        {/* ── TABLA ── */}
        {vista==="tabla"&&!loading&&(
          <div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
              <h2 style={{fontWeight:700,fontSize:18,margin:0}}>Clasificación</h2>
              <span style={{fontSize:11,color:"rgba(255,255,255,0.35)"}}>Resultados automáticos vía API</span>
            </div>
            {rank.length===0
              ?<p style={{color:"rgba(255,255,255,0.4)",fontSize:13}}>Nadie ha enviado predicciones aún.</p>
              :rank.map((p,i)=>{
                const{pts,ex,gn}=userPts(p);
                const medal=i===0?GOLD:i===1?SILVER:i===2?BRONZE:null;
                return(
                  <div key={p} style={{...card({marginBottom:8}),display:"flex",alignItems:"center",gap:12,
                    background:i===0?"rgba(245,166,35,0.12)":i<3?"rgba(255,255,255,0.07)":"rgba(255,255,255,0.04)",
                    border:`1px solid ${i===0?"rgba(245,166,35,0.3)":i===1?"rgba(176,176,176,0.2)":i===2?"rgba(205,127,50,0.2)":"rgba(255,255,255,0.08)"}`}}>
                    <span style={{fontSize:20,minWidth:28,textAlign:"center",color:medal||"rgba(255,255,255,0.4)"}}>{medal?"●":i+1}</span>
                    <div style={{width:36,height:36,borderRadius:"50%",background:ACCENT,display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:14,flexShrink:0}}>{p[0].toUpperCase()}</div>
                    <div style={{flex:1}}>
                      <p style={{margin:0,fontWeight:600,fontSize:14}}>{p}{p===user&&<span style={{fontSize:11,color:"rgba(255,255,255,0.4)",marginLeft:6}}>(tú)</span>}</p>
                      <p style={{margin:0,fontSize:11,color:"rgba(255,255,255,0.4)"}}>{ex} exactos · {gn} ganador</p>
                    </div>
                    <div style={{textAlign:"right"}}><span style={{fontSize:22,fontWeight:700,color:medal||"#fff"}}>{pts}</span><span style={{fontSize:11,color:"rgba(255,255,255,0.4)"}}> pts</span></div>
                  </div>
                );
              })
            }
          </div>
        )}

        {/* ── JORNADAS ── */}
        {vista==="jornadas"&&!loading&&(
          <div>
            <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
              {[{j:1,l:"Jornada 1",r:"11–17 jun"},{j:2,l:"Jornada 2",r:"18–24 jun"},{j:3,l:"Jornada 3",r:"24–28 jun"}].map(j=>(
                <button key={j.j} onClick={()=>setTab(j.j)} style={pill(tab===j.j)}>{j.l} <span style={{opacity:.6,fontSize:10,marginLeft:3}}>{j.r}</span></button>
              ))}
            </div>
            {PARTIDOS_BASE.filter(p=>p.j===tab).map(p=><PredCard key={p.id} p={p}/>)}
            <button onClick={savePreds} disabled={saving} style={{marginTop:10,padding:"10px",width:"100%",cursor:"pointer",fontWeight:700,borderRadius:10,border:"none",background:ACCENT,color:"#fff",fontSize:14}}>
              {saving?"Guardando…":"💾 Guardar mis predicciones"}
            </button>
            <p style={{fontSize:11,color:"rgba(255,255,255,0.3)",textAlign:"center",marginTop:6}}>🔒 Se bloquean al inicio · ↺ resultados automáticos cada 5 min</p>
          </div>
        )}

        {/* ── ELIMINATORIA ── */}
        {vista==="elim"&&!loading&&(
          <div>
            <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
              {FASES_ELIM.map(f=><button key={f.fase} onClick={()=>setTab(f.fase)} style={pill(tab===f.fase)}>{f.label}</button>)}
            </div>
            {elimPartidos.length===0&&(
              <div style={{textAlign:"center",padding:"2rem",color:"rgba(255,255,255,0.4)"}}>
                <p style={{fontSize:14}}>Aún no hay partidos de {elimFase?.label} disputados.</p>
                <p style={{fontSize:12}}>Los resultados se cargarán automáticamente cuando la API los publique.</p>
              </div>
            )}
            {elimPartidos.map((d,i)=>{
              const up=(preds[user]||{})[`elim_${d.fase}_${i}`]||{};
              const curr=tempP[`elim_${d.fase}_${i}`]!==undefined?tempP[`elim_${d.fase}_${i}`]:up;
              const empate=curr.local!==undefined&&curr.local!==""&&curr.vis!==undefined&&curr.vis!==""&&Number(curr.local)===Number(curr.vis);
              const predKey=`elim_${d.fase}_${i}`;
              return(
                <div key={i} style={{...card({marginBottom:8})}}>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:6}}>
                    <span style={{fontSize:11,color:"rgba(255,255,255,0.4)",flex:1}}>{elimFase?.label}</span>
                    <span style={{fontSize:11,fontWeight:600,color:"#22c55e"}}>{d.local}–{d.vis}{d.tipo==="pp"?" (P/P)":""}</span>
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"flex-end",gap:5}}>
                      <span style={{fontSize:13,fontWeight:500}}>{d.localN}</span><Flag team={d.localN}/>
                    </div>
                    <input type="number" min="0" max="20" value={curr.local??""} onChange={e=>setTempP(t=>({...t,[predKey]:{...curr,local:e.target.value===""?"":parseInt(e.target.value)}}))} style={numIn(false)}/>
                    <span style={{color:"rgba(255,255,255,0.35)"}}>–</span>
                    <input type="number" min="0" max="20" value={curr.vis??""} onChange={e=>setTempP(t=>({...t,[predKey]:{...curr,vis:e.target.value===""?"":parseInt(e.target.value)}}))} style={numIn(false)}/>
                    <div style={{flex:1,display:"flex",alignItems:"center",gap:5}}>
                      <Flag team={d.visN}/><span style={{fontSize:13,fontWeight:500}}>{d.visN}</span>
                    </div>
                  </div>
                  {empate&&(
                    <div style={{display:"flex",alignItems:"center",gap:6,marginTop:6,justifyContent:"center"}}>
                      <span style={{fontSize:11,color:"rgba(255,255,255,0.5)"}}>Gana P/P:</span>
                      <button onClick={()=>setTempP(t=>({...t,[predKey]:{...curr,ganador:"local"}}))} style={pill(curr.ganador==="local",{fontSize:11,padding:"3px 10px"})}>{d.localN}</button>
                      <button onClick={()=>setTempP(t=>({...t,[predKey]:{...curr,ganador:"vis"}}))} style={pill(curr.ganador==="vis",{fontSize:11,padding:"3px 10px"})}>{d.visN}</button>
                    </div>
                  )}
                </div>
              );
            })}
            {elimPartidos.length>0&&(
              <button onClick={savePreds} disabled={saving} style={{marginTop:10,padding:"10px",width:"100%",cursor:"pointer",fontWeight:700,borderRadius:10,border:"none",background:ACCENT,color:"#fff",fontSize:14}}>
                {saving?"Guardando…":"💾 Guardar predicciones"}
              </button>
            )}
          </div>
        )}

        {/* ── ADMIN ── */}
        {vista==="admin"&&isAdmin&&!loading&&(
          <div>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
              <h2 style={{fontWeight:700,fontSize:18,margin:0}}>🔧 Admin</h2>
              <button onClick={syncAPI} style={{...pill(false,{fontSize:12})}}>↺ Sync API ahora</button>
            </div>
            <div style={{...card({marginBottom:14}),background:"rgba(79,156,249,0.08)",border:"1px solid rgba(79,156,249,0.2)"}}>
              <p style={{margin:0,fontSize:12,color:"rgba(255,255,255,0.7)"}}>
                Los resultados de <strong>fase de grupos</strong> y <strong>eliminatoria</strong> se sincronizan automáticamente desde <code style={{fontSize:11}}>worldcup26.ir</code> cada 5 minutos. Solo necesitas usar el panel manual si la API tiene algún fallo.
              </p>
              {lastSync&&<p style={{margin:"6px 0 0",fontSize:11,color:"rgba(255,255,255,0.4)"}}>Última sync: {new Date(lastSync).toLocaleString("es-ES")}</p>}
            </div>
            <p style={{fontSize:13,fontWeight:600,marginBottom:8,color:"rgba(255,255,255,0.7)"}}>Corrección manual (anula API para ese partido)</p>
            <div style={{display:"flex",gap:6,marginBottom:12,flexWrap:"wrap"}}>
              {[1,2,3].map(j=><button key={j} onClick={()=>setTab(j)} style={pill(tab===j)}>Jornada {j}</button>)}
            </div>
            {typeof tab==="number"&&PARTIDOS_BASE.filter(p=>p.j===tab).map(p=>{
              const saved=resultados[p.id]||{};
              const curr=tempR[p.id]!==undefined?tempR[p.id]:saved;
              const set=(f,v)=>setTempR(t=>({...t,[p.id]:{...curr,[f]:v}}));
              const empate=curr.local!==undefined&&curr.local!==""&&curr.vis!==undefined&&curr.vis!==""&&Number(curr.local)===Number(curr.vis);
              return(
                <div key={p.id} style={{...card({marginBottom:6}),border:`1px solid ${saved.manual?"rgba(234,179,8,0.3)":"rgba(255,255,255,0.08)"}`}}>
                  <div style={{display:"flex",alignItems:"center",gap:6,marginBottom:4}}>
                    <span style={{fontSize:10,color:"rgba(255,255,255,0.4)"}}>{fmtHora(p.esp)} · G.{p.g}</span>
                    {saved.manual&&<span style={{fontSize:10,color:"#eab308"}}>✎ manual</span>}
                    {saved.local!==undefined&&!saved.manual&&<span style={{fontSize:10,color:"#22c55e"}}>✓ API</span>}
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <div style={{flex:1,display:"flex",alignItems:"center",justifyContent:"flex-end",gap:5}}>
                      <span style={{fontSize:13,fontWeight:500}}>{p.local}</span><Flag team={p.local}/>
                    </div>
                    <input type="number" min="0" max="20" value={curr.local??""} onChange={e=>set("local",e.target.value===""?"":parseInt(e.target.value))} style={numIn(false)}/>
                    <span style={{color:"rgba(255,255,255,0.35)"}}>–</span>
                    <input type="number" min="0" max="20" value={curr.vis??""} onChange={e=>set("vis",e.target.value===""?"":parseInt(e.target.value))} style={numIn(false)}/>
                    <div style={{flex:1,display:"flex",alignItems:"center",gap:5}}>
                      <Flag team={p.vis}/><span style={{fontSize:13,fontWeight:500}}>{p.vis}</span>
                    </div>
                  </div>
                  {empate&&(
                    <div style={{display:"flex",alignItems:"center",gap:6,marginTop:6,justifyContent:"center"}}>
                      <span style={{fontSize:11,color:"rgba(255,255,255,0.5)"}}>Gana P/P:</span>
                      <button onClick={()=>set("ganador","local")} style={pill(curr.ganador==="local",{fontSize:11,padding:"3px 10px"})}>{p.local}</button>
                      <button onClick={()=>set("ganador","vis")} style={pill(curr.ganador==="vis",{fontSize:11,padding:"3px 10px"})}>{p.vis}</button>
                    </div>
                  )}
                </div>
              );
            })}
            {typeof tab==="number"&&(
              <button onClick={saveResManual} disabled={saving} style={{marginTop:10,padding:"10px",width:"100%",cursor:"pointer",fontWeight:700,borderRadius:10,border:"none",background:"#22c55e",color:"#fff",fontSize:14}}>
                {saving?"Guardando…":"💾 Guardar correcciones manuales"}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}