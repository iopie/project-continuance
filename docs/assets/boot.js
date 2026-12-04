(()=>{'use strict';
// Start-up screen. Every figure printed here comes from what the page and the router actually loaded.
const screen=document.getElementById('bootScreen');if(!screen)return;
const out=document.getElementById('bootLog'),promptEl=document.getElementById('bootPrompt');
window.HUTCH_BOOT=true;
const stamp=(d=new Date())=>d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')+' '+d.toTimeString().slice(0,5);
const THEMES={
 continuance:{
  banner:[" \u2588\u2588\u2588\u2588   \u2588\u2588\u2588   \u2588   \u2588  \u2588\u2588\u2588\u2588\u2588  \u2588\u2588\u2588  \u2588   \u2588  \u2588   \u2588   \u2588\u2588\u2588   \u2588   \u2588   \u2588\u2588\u2588\u2588  \u2588\u2588\u2588\u2588\u2588", "\u2588      \u2588   \u2588  \u2588\u2588  \u2588    \u2588     \u2588   \u2588\u2588  \u2588  \u2588   \u2588  \u2588   \u2588  \u2588\u2588  \u2588  \u2588      \u2588    ", "\u2588      \u2588   \u2588  \u2588 \u2588 \u2588    \u2588     \u2588   \u2588 \u2588 \u2588  \u2588   \u2588  \u2588\u2588\u2588\u2588\u2588  \u2588 \u2588 \u2588  \u2588      \u2588\u2588\u2588\u2588 ", "\u2588      \u2588   \u2588  \u2588  \u2588\u2588    \u2588     \u2588   \u2588  \u2588\u2588  \u2588   \u2588  \u2588   \u2588  \u2588  \u2588\u2588  \u2588      \u2588    ", " \u2588\u2588\u2588\u2588   \u2588\u2588\u2588   \u2588   \u2588    \u2588    \u2588\u2588\u2588  \u2588   \u2588   \u2588\u2588\u2588   \u2588   \u2588  \u2588   \u2588   \u2588\u2588\u2588\u2588  \u2588\u2588\u2588\u2588\u2588"].join('\n'),
  sub:'PROGRAM BUILD 0.47-PROTO · SPECIMEN INSTANCE · CONSOLE HH-01',
  head:[['HUTCH-1 FRAMEWORK r'+document.documentElement.dataset.release+' PHP · COLD START '+stamp()+' LOCAL','dim'],['LOADING PROGRAM: CONTINUANCE 0.47-PROTO','hi'],['COMPARTMENTED · NOT FOR DISTRIBUTION','amber']],
  mod:true,
  labels:{tube:'VOLUMETRIC PROJECTION',line:'CARRIER',orders:'IDENTITY TEMPLATE REF-47',files:'MEMORY ARCHIVE',voice:'VOICEPRINT',wire:'FRONTAL CORTEX',route:'COGNITIVE ENGINES',agent:'AGENTIC FUNCTION',open:'NEURAL LINK'},
  tags:{ok:'LOADED',warn:'DEGRADED',fail:'OFFLINE'},
  prompt:'▸ ENGAGE · PRESS ANY KEY',fault:'▸ PRESS ANY KEY TO ENGAGE ON LOCAL MODULES',
  fine:'CONTRACT AF-33(600)-████ · PROPERTY OF UNNAMEABLE MEDIA · DO NOT REMOVE'}};
const T=THEMES.continuance,L=T.labels;let modN=0;
document.getElementById('bootBanner').textContent=T.banner;document.getElementById('bootSub').textContent=T.sub;{const f=document.getElementById('bootFine');if(f)f.textContent=T.fine;}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
const quick=false;
let pace=reducedMotion?0:1.6,rushing=false,finished=false,opened=false,core=null,coreDetail=null,autoTimer=0;
addEventListener('hutch:ready',e=>{core='ready';coreDetail=e.detail||{};});
addEventListener('hutch:fault',e=>{core='fault';coreDetail=e.detail||'';});
const wait=ms=>(rushing||!pace)?Promise.resolve():new Promise(r=>setTimeout(r,ms*pace));
const n=x=>Number(x||0).toLocaleString('en-US');
function line(text='',cls=''){const d=document.createElement('div');d.className='bl '+cls;d.textContent=text;out.append(d);while(out.scrollHeight>out.clientHeight&&out.children.length>4)out.firstChild.remove();return d;}
async function typed(text,cls=''){const d=line('',cls);if(rushing||!pace){d.textContent=text;return d;}for(let i=0;i<=text.length;i+=2){d.textContent=text.slice(0,i);await wait(9);}d.textContent=text;return d;}
const NARROW=innerWidth<640,W=T.mod?27:30,dots=label=>(T.mod?'[0x'+String(++modN).padStart(2,'0')+'] ':'')+(NARROW?label+' › ':(label+' ').padEnd(W,'.')+' ');
const TOUCH=matchMedia('(pointer: coarse)').matches&&!matchMedia('(pointer: fine)').matches;
if(TOUCH){THEMES.continuance.prompt='▸ ENGAGE · TAP THE SCREEN';THEMES.continuance.fault='▸ TAP TO ENGAGE ON LOCAL MODULES';}
const TAGS={ok:'  '+T.tags.ok,warn:'  '+T.tags.warn,fail:'  '+T.tags.fail,info:''};
async function row(label,work){
  const d=line(dots(label),''),v=document.createElement('span'),b=document.createElement('b');v.className='val';d.append(v,b);
  let spin=0;const spinner=setInterval(()=>{b.className='spin';b.textContent='  '+'|/-\\'[spin++%4];},90);
  let r;try{r=await work(v);}catch(e){r={text:'NO CARRIER',st:'fail'};}
  clearInterval(spinner);r=r||{};if(r.text!==undefined)v.textContent=r.text;b.className=r.st||'ok';b.textContent=r.tag?'  '+r.tag:TAGS[r.st||'ok'];
  await wait(110);return r;
}
async function countUp(v,total,suffix){if(rushing||!pace){v.textContent=n(total)+suffix;return;}const steps=22;for(let i=1;i<=steps;i++){v.textContent=n(Math.round(total*i/steps))+suffix;await wait(26);}}
async function fetchJSON(url,ms=2500){const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await hutchFetch(url,{cache:'no-store',signal:c.signal});if(!r.ok)throw Error(r.status);return await r.json();}finally{clearTimeout(t);}}
function since(iso){const ms=Date.now()-Date.parse(iso);if(!(ms>0))return'PENDING';const d=Math.floor(ms/864e5),h=Math.floor(ms%864e5/36e5),m=Math.floor(ms%36e5/6e4);return`T+${d}d ${String(h).padStart(2,'0')}h ${String(m).padStart(2,'0')}m`;}
const NAMES={groq:'GROQ',glm:'GLM',openrouter:'OPENROUTER',qwen:'QWEN'};
const LANES={archive:'RECORD',lore:'CLAIM',fiction:'MEMORY'};

async function run(){
  const report=fetchJSON(hutchApi('boot')).catch(()=>null);
  await wait(900);
  for(const [t,c] of T.head)await typed(t,c);
  line();
  if(L.mem){const cells=(typeof face!=='undefined'?face.length/8:0)+(typeof rear!=='undefined'?rear.length/8:0);
    await row(L.mem,async v=>{await countUp(v,cells,' CELLS');return{st:'ok'};});}
  await row(L.tube,async()=>{const pts=(typeof face!=='undefined')?Math.floor((face.length+rear.length+cloud.length)/8):0;
    const hw=typeof gpu!=='undefined'&&gpu,soft=typeof softGL!=='undefined'&&softGL;
    return{text:T.mod?n(pts)+' POINTS'+(hw&&!soft?'':' · SOFTWARE'):n(pts)+' PTS · '+(hw?(soft?'SOFTWARE GL':'GPU'):'CPU RASTER'),st:hw&&!soft?'ok':'warn'};});
  await row(L.line,async()=>location.protocol==='file:'?{text:'NO CARRIER · serve this terminal through PHP',st:'fail'}:{text:location.host.toUpperCase()});
  const b=await report;
  if(b){
    const lanes=b.lanes||{},lib=b.library||{},banks=b.banks||{},wire=b.wire||{},route=b.route||{},ag=b.agent||{};
    const passages=(lib['PUBLIC RECORD']||0)+(lib['PUBLISHED CLAIM']||0)+(lib['FROM THE LIBRARY']||0);
    if(T.mod)await row(L.orders,async()=>({text:'MAPPED'}));
    await row(L.files,async()=>T.mod?{text:n(b.cards+passages)+' RECORDS'}
      :{text:n(b.cards)+' LOADED · '+Object.entries(lanes).sort((x,y)=>y[1]-x[1]).map(([k,c])=>c+' '+(LANES[k]||(k||'misc').toUpperCase())).join(' · ')});
    if(!T.mod)await row('REFERENCE LIBRARY',async()=>({text:n(lib['PUBLIC RECORD'])+' RECORD · '+n(lib['PUBLISHED CLAIM'])+' CLAIM · '+n(b.sources)+' SOURCES'}));
    await row(L.voice,async()=>({text:T.mod?n(lib['VOICE SAMPLE'])+' SAMPLES':n(lib['VOICE SAMPLE'])+' VOICE · '+n(Object.values(banks).reduce((a,c)=>a+c,0))+' STOCK'}));
    if(!T.mod)await row(L.orders,async()=>({text:n(b.personaWords)+' WORDS · LOADED'}));
    await row(L.wire,async()=>{const head=n(wire.feeds)+' FEEDS · '+(T.mod?'':n(wire.beats)+' BEATS · ');
      if(wire.stories)return{text:head+n(wire.stories)+' STORIES'+(wire.fromCache&&!T.mod?' (CACHED)':''),st:'ok'};
      if(wire.status==='compiling')return{text:head+(T.mod?'INGESTING':'READING THE WIRE'),st:'warn',tag:T.mod?'COMPILING':undefined};
      return{text:head+String(wire.status||'off').toUpperCase(),st:wire.status==='off'?'fail':'warn'};});
    await row(L.route,async()=>{const order=(route.order||[]).map(p=>NAMES[p]||p.toUpperCase()).concat(T.mod?[]:['NATIVE']).join(' › ');
      const hot=(route.hot||[]).length,k=(route.configured||[]).filter(p=>p!=='qwen').length;
      if(T.mod){const up=hot+((route.configured||[]).includes('qwen')?1:0),all=(route.order||[]).length||4;
        return{text:'QUORUM '+up+'/'+all+' · ROUTING AUTONOMOUS',st:hot>=2?'ok':'warn',tag:hot>=2?'HOT':hot===1?'THIN':'COLD'};}
      return{text:order+' · '+k+' KEY'+(k===1?'':'S'),st:k?'ok':'warn'};});
    if(L.agent){const on=document.getElementById('idleEnabled')?.checked!==false;
      await row(L.agent,async()=>({text:'AUTONOMOUS',st:ag.armed&&on?'ok':'warn',tag:ag.armed&&on?'ARMED':'SAFED'}));}
  }else{
    await row(L.files,async()=>({text:'NO ANSWER FROM ROUTER',st:'fail'}));
  }
  line();
  if(T.mod){
    await typed('SUBJECT HUGHES-01 · TEMPLATE REF-47 · WITHDRAWN 1966.11.27 · END 1976.04.05','hi');
    await typed('REACTIVATED 2026.11.27 · '+since('2026-11-27T00:00:00'),'hi');
  }else{
    await typed('SUBJECT .............. HUGHES-01','hi');
    await typed('REF TEMPLATE ......... REF-47','hi');
    await typed('WITHDRAWAL ........... 1966.11.27','hi');
    await typed('BIOLOGICAL END ....... 1976.04.05','hi');
    await typed('REACTIVATION ......... 2026.11.27 · '+since('2026-11-27T00:00:00'),'hi');
  }
  const cont=await typed(T.mod?'CONTINUITY ':'CONTINUITY ........... ','hi');const u=document.createElement('span');u.className='amber';u.textContent='UNVERIFIED';cont.append(u);
  line();
  const r=await row(L.open,async v=>{
    const bar=document.createElement('span');bar.className='bootbar';v.append(bar);
    const start=Date.now();let i=0;
    while(!core&&Date.now()-start<20000){if(rushing)break;bar.textContent='▒'.repeat(i%14+1);i++;await new Promise(r=>setTimeout(r,90));}
    bar.remove();
    if(core==='ready')return T.mod?{text:'SYNCHRONIZED',tag:'ESTABLISHED'}:{text:'HUTCH-1 ROUTER · '+n(coreDetail.contextCards)+' CARDS LINKED',st:'ok'};
    if(core==='fault')return{text:String(coreDetail).toUpperCase().slice(0,70),st:'fail'};
    return{text:rushing?'STILL DIALING':'NO ANSWER YET',st:'warn'};});
  finished=true;
  promptEl.hidden=false;promptEl.replaceChildren();const s=document.createElement('span');s.className='blinkon';
  s.textContent=r.st==='fail'?T.fault:T.prompt;promptEl.append(s);
}
function open(){
  if(opened)return;opened=true;clearTimeout(autoTimer);
  try{sessionStorage.setItem('hutch-1-booted','1')}catch{}
  window.HUTCH_BOOT=false;
  try{started=performance.now();}catch{}
  try{if(!quick)hum();}catch{}
  screen.classList.add('closing');
  dispatchEvent(new Event('hutch:open'));
  setTimeout(()=>screen.remove(),reducedMotion?0:1150);
}
function poke(e){
  if(opened)return;
  if(e.type==='keydown'&&['Shift','Control','Alt','Meta','Tab'].includes(e.key))return;
  if(e.key==='Escape'||finished){e.preventDefault?.();open();return;}
  rushing=true;   // first press fast-forwards; the next one opens
}
document.getElementById('bootSkip').onclick=e=>{e.stopPropagation();open();};
addEventListener('keydown',poke,true);screen.addEventListener('pointerdown',poke);
run().catch(()=>open());
})();
