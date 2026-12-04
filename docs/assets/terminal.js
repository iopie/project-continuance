(()=>{'use strict';
const q=$('question'),caption=$('caption'),log=$('transcript'),links=$('offered'),stateLabel=$('presenceLabel'),boot=$('coreBoot'),progress=$('coreProgress'),coreText=$('coreText');
let worker=null,workerURL=null,ready=false,loading=false,running=false,turn=0,cancelled=false,buffer='',pending=null,history=[],remember=false,active=false,standby=false,lastActivity=Date.now(),idleCount=0,queue=[],nextAt=0,attention='idle',rec=null,listening=false,page=null,hostOrigin=null,used=[],backend='',memoryNote='',mood='watchful';
const storeKey='hutch-1-memory-v1', archive=HH_KNOWLEDGE.map(x=>({...x}));
let operatorName = '', turnKind = 'user', turnProvider = '', turnModel = '', turnStarted = 0;
// Offline/canned lines are shown but never fed back to a model; repeated lines made every reply sound the same.
const CANNED=/^(?:yes\.\s*)?(?:the line (?:is quiet|seems to be holding|is open)|no matching local record|the archive has this record|i am on the native channel|the offline archive cannot|i cannot reason through|the terminal is online|hello\. the terminal is online|core fault)/i;
const norm=x=>String(x||'').toLowerCase().replace(/[\W_]+/g,' ').trim();
const DISOWN=/unnameable(?:'s|’s| media'?s?)?\s+(?:own\s+)?(?:fictional\s+)?(?:howard|version|ghost|character|reconstruction)|\b(?:i'?m|i am|i was|this is|you're talking to)\b[^.!?\n]{0,60}?\b(?:fictional|fiction|made[- ]up|invented|a character|a persona|an? ai\b|language model|chatbot|simulation|reconstruction)|\bas an ai\b|\bfictional (?:howard|hughes|version|interpretation|intelligence|voice|character)|\bhughes himself (?:is|was) (?:gone|dead)|\bthe real (?:howard|hughes)(?: hughes)? (?:is|was|died)/i;
function scrub(list){const seen=new Set(),out=[];for(const h of list){if(h.role==='assistant'){const k=norm(h.content);if(!k||seen.has(k)||CANNED.test(h.content.trim())||DISOWN.test(h.content))continue;seen.add(k);}out.push(h);}return out;}
const allowedOrigin=new Set(['https://unnameable.media','https://www.unnameable.media','https://iopie.github.io']);if(location.origin!=='null')allowedOrigin.add(location.origin);
const mk=(tag,cls,text)=>{const e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e};
const safeURL=x=>{try{let u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
let draftLine=null;
function scrollLog(force=false){if(force||log.scrollHeight-log.scrollTop-log.clientHeight<100)log.scrollTop=log.scrollHeight;}
function append(role,text){const follow=log.scrollHeight-log.scrollTop-log.clientHeight<100;const p=mk('p','line '+role.toLowerCase());const prefix=({OPERATOR:'operator@hutch-1:~$ ',HOWARD:'howard > ',CHANNEL:'[hutch-1] '})[role]||role+' > ';p.append(mk('span','speaker',prefix),mk('span','message',text));log.append(p);while(log.children.length>120)log.firstChild.remove();scrollLog(follow||role==='OPERATOR');return p;}
function updateDraft(text,pending=false){const follow=log.scrollHeight-log.scrollTop-log.clientHeight<100;if(!draftLine)draftLine=append('HOWARD',text);draftLine.classList.toggle('pending',pending);draftLine.lastElementChild.textContent=text;scrollLog(follow);}
function clearDraft(){if(draftLine)draftLine.remove();draftLine=null;}
function finishDraft(text){if(draftLine){updateDraft(text,false);draftLine=null;}else append('HOWARD',text);}

function setState(s){attention=s;stage.dataset.attention=s;stateLabel.textContent=({idle:'STANDING BY',thinking:'COGNITIVE CORE PROCESSING',speaking:'TRANSMITTING',listening:'LISTENING',quiet:'STANDBY',loading:'INITIALIZING HUTCH-1',error:'CORE FAULT'})[s]||s;}
function setMood(s){mood=['watchful','engaged','reflective','amused','irritated'].includes(s)?s:'watchful';stage.dataset.mood=mood;}
let nextIdleAt=Date.now()+30000+Math.random()*60000,idleBackoff=1;
// Howard speaks up after a random 30-90 s of quiet; each remark you ignore stretches the next wait (up to 4x).
function scheduleIdle(){nextIdleAt=Date.now()+(30000+Math.random()*60000)*idleBackoff;}
function touch(){lastActivity=Date.now();idleCount=0;idleBackoff=1;scheduleIdle();}
function store(){if(!remember)return;try{localStorage.setItem(storeKey,JSON.stringify({history:history.slice(-16),memoryNote,operatorName}))}catch{$('memoryStatus').textContent='Storage unavailable in this browser.'}}
try{const v=JSON.parse(localStorage.getItem(storeKey)||'null');if(v&&Array.isArray(v.history)){remember=true;history=scrub(v.history.filter(x=>['user','assistant'].includes(x.role)&&typeof x.content==='string')).slice(-16);memoryNote=String(v.memoryNote||'').slice(0,500);operatorName=String(v.operatorName||'').slice(0,48);for(const h of history)append(h.role==='user'?'OPERATOR':'HOWARD',h.content);store()}}catch{}
$('remember').checked=remember;
const stopwords=new Set('a an the is are was were of from in at with on about as and or to you your me i my he his it its this that do did does can could would should will have has had what who how why when where tell show find open please something more much then so there for not be been being'.split(' '));
const words=x=>String(x||'').toLowerCase().match(/[a-z0-9]{2,}/g)?.filter(w=>!stopwords.has(w))||[];
function retrieve(text){let w=words(text),recent=words(history.slice(-2).map(x=>x.content).join(' ')),scores=[];const follow=w.length<=4;for(const d of archive){const title=words(d.title+' '+(d.aliases||[]).join(' ')),body=new Set(words(d.body)),t=new Set(title);let s=0;for(const x of new Set(w)){if(t.has(x))s+=5;else if(body.has(x))s+=1.1}for(const a of d.aliases||[]){if(a.length>3&&text.toLowerCase().includes(a.toLowerCase()))s+=4}if(follow)for(const x of new Set(recent)){if(t.has(x))s+=.45;}if(s>=3)scores.push({d,s});}return scores.sort((a,b)=>b.s-a.s).slice(0,4).map(x=>x.d);}
function identityReply(text) {
    const introduced = text.match(/^(?:(?:you can )?call me|my name is)\s+([\p{L}][\p{L} .’'-]{0,46})[.!]?$/iu);
    const corrected = operatorName && text.match(/^(?:(?:no|sorry|actually)[, ]+)?(?:it['’]?s|it is)\s+([\p{L}][\p{L} .’'-]{0,46})\s+with (?:an? )?[a-z][.!]?$/iu);
    const name = introduced?.[1] || corrected?.[1];
    if (name) {
        operatorName = name.trim().replace(/[. ]+$/, '');
        operatorName = operatorName.charAt(0).toUpperCase() + operatorName.slice(1);
        return operatorName + '. Got it.';
    }
    if (/^(?:what(?:['’]s| is) my name|do you remember my name)(?: again)?[?.!]*$/i.test(text)) {
        return operatorName ? operatorName + '.' : "You haven't given me a name yet.";
    }
    if (/^(?:your|you['’]?re) name is howard(?: hughes)?[.!]*$/i.test(text)) return "That's right.";
    return '';
}
function isWritingRequest(text) {
    return /^(?:write|draft|invent|suggest|come up with)\b|^(?:name|give me) (?:a |an )?(?:title|headline|story|magazine feature|article)\b/i.test(text);
}
function isGreeting(text) {
    return /^(?:he+l+o+w?|hi|hey|howdy|yo|morning|evening|good (?:morning|evening))(?:,?\s+(?:there|howard|mr\.? hughes))?[!. ]*$/i.test(text);
}
function taskFor(text) {
    if (isGreeting(text)) return 'greeting';
    if (isWritingRequest(text)) return 'writing';
    if (/\b(?:how (?:do|can|would|should)|help me|change first|what (?:should|would) you change|try first|reconstruct\w*|rebuild\w*|fix\w*)\b/i.test(text)) return 'practical';
    return 'dialogue';
}
function prompt(text, kind, task) {
    const writing = task === 'writing';
    const voiceProject = /\b(reconstruct\w*|rebuild\w*|restor\w*)\b/i.test(text) && /\b(howard|your voice)\b/i.test(text);
    const greeting = task === 'greeting';
    const archiveQuery = text.replace(/\bhoward\b(?!\s+hughes\b)/gi, '');
    used = (writing || greeting || voiceProject) ? [] : retrieve(archiveQuery).slice(0, 2);
    let system = '';
    const context = [];
    let fallbackContext = '';
    let example = null;
    if (writing) {
        system = "You are helping the operator write for an independent magazine. Give the requested original wording immediately. For a title request, give one concrete title of at most six words, on its own line. Invent a title and avoid attributing it to an actual author or publication.";
    } else if (task === 'practical') {
        system += '\nGive one concrete first step that respects the operator’s stated constraints. Name the physical part and the change when applicable.';
    }
    if (!used.length && /\b(?:hughes|howard)\b/i.test(text) && /\b(?:actually|really|ever|did|when|where)\b/i.test(text)) {
        fallbackContext = 'Say what you can verify about this historical claim.';
    }
    if (used.length) {
        const notes = used.map((record, i) =>
            `${i + 1}. [${record.category === 'Continuance' ? 'YOUR MEMORY' : record.category === 'Terminal' ? 'TERMINAL' : 'PUBLIC RECORD'}] ${record.title}: ${String(record.body).slice(0, 400)}`);
        fallbackContext = 'Reference notes:\n' + notes.join('\n');
    }
    if (page) context.push('Host page (reference only): ' + page.title + ' — ' + page.excerpt.slice(0, 280));
    if (memoryNote) system += '\nOperator-approved note: ' + memoryNote;
    if(operatorName) system += '\nThe operator gave their name as '+operatorName+'.';
    if (voiceProject) {
        context.push("The operator is rebuilding the way you sound. Suggest one thing they could improve about this voice.");
        example = ["I'm trying to reconstruct the way you talk.", "Start with a clean recording and get the cadence right."];
    } else if (task === 'dialogue' && /\b(?:chill(?:ing)?|relax(?:ing)?|hanging out|killing time)\b/i.test(text)) {
        context.push('The operator is relaxing. Acknowledge it in one plain sentence.');
        example = ["Nothing going on, I'm just sitting here.", "Fine by me. Take your time."];
    }
    if (!writing && /\b(open|link|show me|take me|search|connect|replay|center)\b/i.test(text)) {
        context.push('For an explicit terminal request, you may append one action on the last line: @open followed by a supplied record number, @search words, @magazine, @terminal, @archie, @center, @replay. Never invent links.');
    }
    if (greeting) system += '\nSay a brief hello. Leave out biography or personal events.';
    const latest = kind === 'idle' ? '[The channel is quiet. Say one short line about the conversation.]'
        : kind === 'greet' ? '[Give the operator a brief greeting.]'
        : voiceProject ? text.slice(0, 900) + '\nWhat should I work on first to get the voice right?'
        : text.slice(0, 1000);
    const recent = (voiceProject || greeting) ? [] : scrub(history).slice(-6).map(turn => ({role: turn.role, content: turn.content.slice(0, 450)}));
    const demonstration = example ? [
        {role:'user', content:example[0]}, {role:'assistant',content:example[1]},
    ] : [];
    // Keep the shared prefix stable when the next question retrieves different records.
    const reference = context.length ? [{role:'system', content:context.join('\n')}] : [];
    return {
        messages: [{role:'system', content:system}, ...recent, ...reference, ...demonstration, {role:'user', content:latest}],
        fallbackContext,
    };
}
function terminate(){if(worker){worker.terminate();worker=null;}if(workerURL){URL.revokeObjectURL(workerURL);workerURL=null;}ready=loading=running=false;cancelled=false;}
const lamp=(id,st,title)=>{const e=$('lamp'+id);if(e){e.dataset.state=st;if(title)e.title=title;}};
function fault(msg){lamp('Core','fail',String(msg).slice(0,120));dispatchEvent(new CustomEvent('hutch:fault',{detail:String(msg).slice(0,160)}));loading=running=false;ready=false;setState('error');boot.hidden=false;coreText.textContent='CORE FAULT // '+String(msg).slice(0,250);$('connectCore').disabled=false;$('connectCore').textContent='RETRY CORE';progress.value=0;$('hostState').textContent='CORE OFFLINE';}
function loadCore(){if(loading||ready)return;lamp('Core','warn','Connecting');terminate();loading=true;setState('loading');boot.hidden=false;progress.value=0;coreText.textContent='Connecting to HUTCH-1…';$('connectCore').disabled=true;$('hostState').textContent='INITIALIZING HUTCH-1';try{if(location.protocol==='file:')throw Error('Open Howard from GitHub Pages.');const workerUrl=new URL('cognitive-worker.js',location.href);workerUrl.searchParams.set('v',document.documentElement.dataset.release);worker=new Worker(workerUrl,{type:'module'});worker.onmessage=e=>receive(e.data);worker.onerror=e=>{fault(e.message||'Worker failed to start');terminate();};worker.postMessage({type:'load',session:hutchSession});}catch(e){fault(e.message);}}
function sendPendingTurn() {
    if (!pending) return;
    const next = pending;
    pending = null;
    request(next.text, next.kind, next.selection);
}
function receive(m) {
    switch (m.type) {
    case 'backend':
        backend = m.device + ' / ' + m.dtype;
        coreText.textContent = 'Connecting to HUTCH-1 · ' + backend;
        break;
    case 'progress': {
        const p = m.progress || {};
        if (p.status === 'progress' && p.total > 1000000) {
            progress.value = Math.min(99, 100 * (p.loaded || 0) / p.total);
            coreText.textContent = `${p.file || 'Model'} · ${Math.round((p.loaded || 0) / 1e6)} / ${Math.round(p.total / 1e6)} MB`;
        } else if (p.status === 'done') {
            coreText.textContent = 'Connecting to inference router…';
        }
        break;
    }
    case 'ready':
        lamp('Core', 'ok', 'Router ready · ' + (m.contextCards || 0) + ' cards');
        dispatchEvent(new CustomEvent('hutch:ready', { detail: m }));
        ready = true;
        loading = false;
        progress.value = 100;
        boot.hidden = true;
        $('connectCore').disabled = false;
        $('connectCore').textContent = 'INITIALIZE CORE';
        $('hostState').textContent = m.contextCards > 0
            ? `HUTCH-1 // ARCHIVE LINKED · ${m.contextCards} CARDS`
            : 'HUTCH-1 // ' + m.device.toUpperCase();
        $('voice').textContent = 'CONNECT';
        setState('idle');
        caption.textContent = '';
        if (pending) {
            const next = pending;
            pending = null;
            request(next.text, next.kind, next.selection);
        }
        break;
    case 'provider':
        if (m.id === turn && !cancelled) { turnProvider = m.provider; turnModel = m.model || ''; if (m.provider !== 'agent' && m.provider !== 'shortcut') lamp('Link', m.provider === 'native' ? 'warn' : 'ok', m.provider + (m.model ? ' · ' + m.model : '')); $('hostState').textContent = 'HUTCH-1 // ' + m.provider.toUpperCase() + ' · ' + m.model; routeNote(m.provider==='agent'?'Howard spoke up on his own (no model used).':m.provider==='native'?'OFFLINE · Native fallback — no language model answered. Check Settings.':m.provider==='qwen'&&$('chatModel').value==='auto'?'Answered by local Qwen — the cloud routes were skipped. Checking why…':'Answered by '+m.provider+' · '+m.model,m.provider==='native'||(m.provider==='qwen'&&$('chatModel').value==='auto')); }
        break;
    case 'references':
        if (m.id === turn && !cancelled) used = m.records;
        break;
    case 'token':
        if (m.id === turn && !cancelled) {
            buffer += m.text;
            const visible=buffer.split(/\n\s*@/)[0];
            caption.textContent = visible.slice(-850);
            updateDraft(visible || 'Receiving…',!visible);
        }
        break;
    case 'done':
        if (m.id !== turn) return;
        running = false;
        if (nextIdleAt === Infinity) scheduleIdle();
        if (cancelled) {
            cancelled = false;
            clearDraft();
            setState('quiet');
        } else {
            const said = finish(m.text || buffer);
            const entry = captureLog(said);
            if (turnProvider !== 'agent') {
                const completedTurn = turn;
                syncInference(undefined, true).then(() => {
                    if (turn === completedTurn) entry.note = $('routeNote').textContent.trim();
                    logMeta(entry);
                });
            } else {
                logMeta(entry);
            }
        }
        sendPendingTurn();
        break;
    case 'error':
        if (m.phase === 'load') {
            fault(m.message);
            terminate();
        } else if (m.id === turn || m.id == null) {
            running = false;
            if (nextIdleAt === Infinity) scheduleIdle();
            if (cancelled) {
                cancelled = false;
                clearDraft();
                setState('quiet');
                sendPendingTurn();
                break;
            }
            setState('error');
            const partial = buffer.split(/\n\s*@/)[0].trim();
            if (partial) {
                finishDraft(partial);
                showRecord();
            } else {
                clearDraft();
            }
            caption.textContent = 'CORE FAULT // ' + String(m.message).slice(0, 220);
            append('CHANNEL', caption.textContent);
            lamp('Link','fail','Request failed');
            $('hostState').textContent = 'HUTCH-1 // REQUEST FAILED';
            routeNote(m.message, true);
            logMeta(captureLog(partial));
            syncInference(undefined, true);
            sendPendingTurn();
        }
        break;
    }
}
// Signal decay: the terminal (not the model) makes an occasional sentence catch and restart, and
// briefly drops a word or two to noise. History and speech keep the clean text.
let decayLevel=.3;try{const d=localStorage.getItem('hutch-1-decay');if(d!==null&&d!==''&&!isNaN(+d))decayLevel=Math.max(0,Math.min(1,+d))}catch{}
$('decay').value=String(decayLevel);$('decay').oninput=e=>{decayLevel=+e.target.value;try{localStorage.setItem('hutch-1-decay',e.target.value)}catch{}};
function decayText(s){
 if(Math.random()>=decayLevel*.6)return s;
 const parts=s.match(/[^.!?]+[.!?]+["”’]?\s*|[^.!?]+$/g);if(!parts||parts.length<2)return s;
 const i=1+Math.floor(Math.random()*(parts.length-1)),pre=parts[i].match(/^\s*/)[0],post=/\s$/.test(parts[i])?' ':'';
 const words=parts[i].trim().split(/\s+/);if(words.length<4)return s;
 const n=Math.min(words.length-2,1+Math.floor(Math.random()*3)),lead=words.slice(0,n).join(' ');
 if(/[,;:.!?—-]$/.test(lead))return s;
 const again=/^I(?:\b|')/.test(lead)?lead:lead.charAt(0).toLowerCase()+lead.slice(1);
 parts[i]=pre+lead+' — '+again+' '+words.slice(n).join(' ')+post;return parts.join('');
}
function flicker(line){
 const msg=line?.querySelector('.message');if(!msg||reduced||Math.random()>=decayLevel*.5)return;
 const clean=msg.textContent,words=clean.split(' ');if(words.length<6)return;
 const hits=new Set([Math.floor(Math.random()*words.length),Math.floor(Math.random()*words.length)]);
 const noisy=words.map((w,i)=>hits.has(i)?w.replace(/[A-Za-z0-9]/g,()=>'▒░▓'[Math.floor(Math.random()*3)]):w).join(' ');
 [[0,noisy],[110,clean],[210,noisy],[380,clean]].forEach(([t,v])=>setTimeout(()=>{if(msg.isConnected)msg.textContent=v},t));
}
function cancelSpeech(){queue=[];nextAt=0;stop();}
function interrupt(){cancelSpeech();clearDraft();standby=true;pending=null;if(running){cancelled=true;worker?.postMessage({type:'interrupt'});}caption.textContent='';setState('quiet');}
function factualFollowup(text) {
    const lastQuestion = history.slice().reverse().find(turn => turn.role === 'user');
    if (!lastQuestion || !isWritingRequest(lastQuestion.content)) return '';
    if (/^(?:did (?:that|it) (?:actually|really) happen|(?:is|was) (?:that|it) (?:actually|really) (?:true|real|an article))[?.!]*$/i.test(text)) {
        return "That was a writing suggestion. I don't have a source saying it really happened.";
    }
    return '';
}
function benchTip(text) {
    const asksForChange = /\b(?:how|change|fit|adjust|fix|replace|switch|upgrade)\b/i.test(text);
    if (asksForChange && /\b(?:radio|tuner|tuning (?:dial|knob))\b/i.test(text) && /\bgloves?\b/i.test(text)) {
        return "I'd start with a larger, textured tuning knob. Check the clearance with the gloves on.";
    }
    return '';
}
function request(text, kind = 'user', selection = $('chatModel').value) {
    text = String(text || '').trim();
    if (kind === 'user' && !text) return;
    if (!ready) {
        pending = { text, kind, selection };
        if (!loading) loadCore();
        return;
    }
    if (running) {
        if (kind === 'user') {
            pending = { text, kind, selection };
            q.value = '';
            touch();
            stateLabel.textContent = 'MESSAGE QUEUED';
        }
        return;
    }
    cancelSpeech();
    active = true;
    standby = false;
    if (kind === 'user') {
        touch();
        append('OPERATOR', text);
        q.value = '';
    } else if (kind === 'greet') {
        append('CHANNEL', 'CONNECT pressed. Howard is being rung up.');
    }
    links.replaceChildren();
    $('recordButton').hidden = true;
    const nativeShortcut = kind === 'user' ? (identityReply(text) || factualFollowup(text) || benchTip(text)) : '';
    const immediate = selection === 'native' ? nativeShortcut : '';
    if (nativeShortcut && operatorName && !memoryNote.includes(operatorName)) store();
    const task = taskFor(text);
    const input = immediate ? null : prompt(text, kind, task);
    if (kind === 'user') history.push({ role: 'user', content: text });
    else if (kind === 'idle') idleCount++;
    history = history.slice(-16);
    if (immediate) {
        turnKind = kind;
        turnProvider = 'shortcut';
        turnModel = '';
        turnStarted = 0;
        turn++;
        used = [];
        $('hostState').textContent='HUTCH-1 // NATIVE · LOCAL RESPONSE';
        routeNote('Native · local response');
        logMeta(captureLog(finish(immediate)));
        return;
    }
    turnKind = kind;
    turnProvider = '';
    turnModel = '';
    turnStarted = performance.now();
    buffer = '';
    running = true;
    cancelled = false;
    turn++;
    caption.textContent = '';
    setState('thinking');
    updateDraft('PROCESSING…',true);
    routeNote('Requesting '+(kind==='idle'?'local idle response':$('chatModel').selectedOptions[0]?.textContent||'Auto')+'…');
    worker.postMessage({
        type: 'generate', id: turn, ...input, task, kind, selection: kind==='idle'?'auto':selection,
        maxTokens: kind === 'user' ? (task === 'greeting' ? 24 : 160) : 24,
    });
}
function host(action,data){if(!hostOrigin||parent===window)return false;parent.postMessage({type:'HH_ACTION',action,data},hostOrigin);return true;}
function offer(url,label){url=safeURL(url);if(!url)return;const a=mk('a','file-link',label||'Open record');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.onclick=e=>{if(host('open',{url}))e.preventDefault();};links.append(a);}
function showRecord(records = used) {
    if (!records.length) return;
    if (records === used) $('recordButton').hidden = false;
    $('recordTitle').textContent = 'FILE';
    $('recordBody').replaceChildren();
    for (const record of records) {
        const section = mk('section', 'record');
        const label = [record.category, record.status, record.date].filter(Boolean).join(' / ');
        section.append(mk('h3', '', record.title), mk('p', 'small', label), mk('p', '', record.body));
        for (const source of record.sources || []) {
            const url = safeURL(source.url);
            if (!url) continue;
            const link = mk('a', 'file-link', source.label || url);
            link.href = url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            section.append(link);
        }
        $('recordBody').append(section);
    }
}
function execute(cmd){const [verb,arg]=cmd.trim().toLowerCase().split(/\s+/);if(verb==='search'){const query=cmd.trim().slice(7).trim().slice(0,100);if(query)offer('https://unnameable.media/?s='+encodeURIComponent(query),'Search magazine: '+query);}else if(verb==='mood')setMood(arg);else if(verb==='open'&&/^[1-4]$/.test(arg||'')){const d=used[+arg-1];if(d)for(const s of (d.sources||[]).slice(0,2))offer(s.url,s.label);}else if(verb==='magazine')offer('https://unnameable.media/','Open magazine');else if(verb==='terminal')offer('https://iopie.github.io/horizon-terminal/','Open Horizon');else if(verb==='archie'){const b=mk('button','file-link','Connect to Archie');b.onclick=()=>{if(!host('archie',{}))offer('https://unnameable.media/','Open magazine');};links.append(b);}else if(verb==='center')$('reset').click();else if(verb==='replay'){ $('replay').click(); return true;}return false;}
function finish(raw){let s=String(raw||'').replace(/<\|(?:im_start|im_end|endoftext)\|>/g,'').trim(),cmd='';const match=s.match(/(?:^|\n)\s*@((?:mood (?:reflective|amused|engaged|irritated|watchful)|open [1-4]|search [^\r\n@]{1,100}|magazine|terminal|archie|center|replay))\s*$/i);if(match){cmd=match[1];s=s.slice(0,match.index).trim();}s=s.replace(/^\s*(?:HOWARD|Assistant)\s*:\s*/i,'').replace(/^\s*@.*$/gm,'').replace(/\*\*/g,'').trim();if(s){const lastSaid=[...history].reverse().find(h=>h.role==='assistant');if(!(turnKind==='idle'&&/stock$/.test(turnModel))&&turnProvider!=='native'&&!CANNED.test(s)&&!(lastSaid&&norm(lastSaid.content)===norm(s)))history.push({role:'assistant',content:s});history=history.slice(-16);store();finishDraft(decayText(s));flicker(log.lastElementChild);}else clearDraft();showRecord();if(cmd&&execute(cmd))return s;if(!s){caption.textContent='No speech generated. Try another question.';setState('idle');return '';}queue=(s.match(/[^.!?]+[.!?]+|[^.!?]+$/g)||[s]).map(x=>x.trim()).filter(Boolean).reduce((a,x)=>{if(a.length&&(a[a.length-1]+' '+x).length<=280)a[a.length-1]+=' '+x;else a.push(x);return a;},[]);nextAt=0;nextLine();return s;}
function nextLine(){if(!queue.length)return;const s=queue.shift();say(s);setState('speaking');nextAt=0;}
$('connectCore').onclick=loadCore;$('form').onsubmit=e=>{e.preventDefault();request(q.value);};$('voice').onclick=()=>ready?request('','greet'):loadCore();$('quiet').onclick=interrupt;
const replay=$('replay').onclick;$('replay').onclick=()=>{interrupt();replay();};const muteHandler=$('mute').onclick;$('mute').onclick=()=>{muteHandler();if(muted){queue=[];nextAt=0;setState('idle');}};
let providerOrder=['openrouter','glm','groq','qwen'], providerState={}, providerAccess={};
function routeNote(text,error=false){const n=$('routeNote');n.textContent=text;n.title=text;n.dataset.error=String(error);}
$('chatModel').onchange=()=>{const p=$('chatModel').value, id=p==='groq120'?'groq':p, st=providerState[id];routeNote(p==='auto'?'Auto · uses the first available configured provider.':$('chatModel').selectedOptions[0].textContent+(st&&!st.configured?' · not configured; open Settings':' · selected for next message'),Boolean(st&&!st.configured));};
const providerNames={openrouter:'OPENROUTER',groq:'GROQ',glm:'GLM',qwen:'LOCAL QWEN',native:'NATIVE'};
function renderProviders(){
 const target=$('providerRows');target.replaceChildren();
 [...providerOrder,'native'].forEach((p,i)=>{
   const st=providerState[p]||{}, row=mk('div','eng-row','');
   const state=p==='native'?['ALWAYS','dim']:!st.configured?[p==='qwen'?'NOT INSTALLED':'NO KEY','bad']:st.cooldownSeconds?['COOLING '+st.cooldownSeconds+' S','warn']:['READY','ok'];
   row.append(mk('span','eng-n',String(i+1)),mk('span','eng-name lamp-'+state[1],providerNames[p]),mk('span','eng-state '+state[1],state[0]+(st.ms&&st.configured?' · '+(st.ms/1000).toFixed(1)+' s':'')+((st.success||st.failures)?' · '+(st.success||0)+' ok / '+(st.failures||0)+' fail':'')+(st.last&&st.last!=='OK'&&st.configured?' · '+st.last:'')));
   const acts=mk('span','eng-acts');row.append(acts);
   if(p!=='native')for(const delta of [-1,1]){const b=mk('button','mv',delta<0?'↑':'↓');b.type='button';b.disabled=i+delta<0||i+delta>=providerOrder.length;b.onclick=()=>{[providerOrder[i],providerOrder[i+delta]]=[providerOrder[i+delta],providerOrder[i]];renderProviders();};acts.append(b);}
   if(['openrouter','groq','glm'].includes(p)){const test=mk('button','provider-test','TEST');test.type='button';test.disabled=!st.configured||!providerAccess.canTest;test.onclick=()=>testProvider(p,test);acts.append(test);} target.append(row);
 });
}
async function syncInference(config,background=false){
 const observedTurn=turn;
 try{const response=await hutchFetch(hutchApi('inference'),config?{method:'POST',headers:hutchHeaders,body:JSON.stringify(config)}:{cache:'no-store'});const state=await response.json();if(!response.ok)throw Error(state.error||'Settings request failed');providerState=state.providers;providerAccess=state.access;document.querySelectorAll("[data-hutch-owner]").forEach(el=>el.hidden=!providerAccess.canTest);
 const operatorControls=$('operatorControls'), wordpressControls=$('wordpressKeyControls');
 operatorControls.hidden=Boolean(providerAccess.managed);
 wordpressControls.hidden=!providerAccess.managed;
 const settingsLink=wordpressControls.querySelector('a');
 if(providerAccess.settingsUrl)settingsLink.href=providerAccess.settingsUrl;else settingsLink.removeAttribute('href');{const e=$('lampLink'),n=['groq','glm','openrouter'].filter(p=>state.providers[p]?.configured).length;if(e&&e.dataset.state==='off')lamp('Link',n?'ok':'warn',n?n+' remote providers configured':'No remote provider configured');}for(const [p,id] of Object.entries(keyFields)){const configured=!!state.providers[p]?.configured;$(id+'State').textContent=configured?'KEY SAVED':'NO KEY';$(id).placeholder=configured?'Saved · enter to replace':'Enter API key';}if(background&&turn===observedTurn&&!running&&state.last&&($('routeNote').textContent.startsWith('Answered by ')||$('routeNote').textContent.startsWith('OFFLINE'))){const ahead=state.order.slice(0,state.order.indexOf(state.last.provider)>=0?state.order.indexOf(state.last.provider):state.order.length).filter(p=>p!=='qwen');let failed=ahead.filter(p=>state.providers[p]?.configured&&state.providers[p]?.cooldownSeconds);if(!failed.length&&['qwen','native'].includes(state.last.provider))failed=ahead.filter(p=>!state.providers[p]?.configured).map(p=>(state.providers[p].last='No API key',p));if(failed.length)routeNote((state.last.provider==='native'?'OFFLINE · Native fallback — ':state.last.provider==='qwen'?'Answered by local Qwen because the cloud was skipped — ':'Answered by '+state.last.provider+' · '+state.last.model+' — ')+failed.map(p=>providerNames[p]+': '+state.providers[p].last+(state.providers[p].cooldownSeconds?' (retrying in '+state.providers[p].cooldownSeconds+'s)':'')).join('; '),['native','qwen'].includes(state.last.provider));}if(!background){providerOrder=state.order;$('inferenceMode').value=state.mode;}if(!background||!$('settingsPanel').open)renderProviders();$('inferenceStatus').textContent=state.configWarning||(state.last?'LAST ROUTE: '+state.last.provider+' / '+state.last.model:(state.order.some(p=>state.providers[p]?.configured)?'Ready. Live engine configured.':'Native archive ready. No live engines configured.'));if(!background&&!config&&!state.last&&!running&&turn===observedTurn&&$('chatModel').value==='auto'){
    const first=state.order.find(p=>state.providers[p]?.configured);
    routeNote(first?'Auto · '+providerNames[first]+' configured.':'Auto · Native archive ready. No live engines configured.');
 }return true;}catch(e){$('inferenceStatus').textContent=e.message;return false;}
}
async function testProvider(p,button){button.disabled=true;button.textContent='TESTING…';$('inferenceStatus').textContent='Testing '+providerNames[p]+' with a short, non-personal prompt…';try{const r=await hutchFetch(hutchApi('test'),{method:'POST',headers:hutchHeaders,body:JSON.stringify({provider:p})});const d=await r.json();await syncInference(undefined,true);$('inferenceStatus').textContent=(d.ok?'SUCCESS · ':'FAILED · ')+d.message;routeNote(providerNames[p]+' · '+d.message,!d.ok);}catch(e){$('inferenceStatus').textContent='Test failed: '+e.message;}finally{button.disabled=false;button.textContent='TEST';renderProviders();}}
const keyFields={openrouter:'keyOpenrouter',groq:'keyGroq',glm:'keyGlm'};
$('saveInference').onclick=async()=>{if(await syncInference({mode:$('inferenceMode').value,order:providerOrder}))$('inferenceStatus').textContent='Routing settings applied. Manage provider keys in WordPress.';};
$('refreshInference').onclick=()=>syncInference();
$('operatorUnlock').onclick=async()=>{const field=$('operatorCode'),code=field.value;field.value='';if(await syncInference({accessCode:code}))$('inferenceStatus').textContent='Owner controls unlocked.';};
$('clearInference').onclick=async()=>{if(await syncInference({mode:$('inferenceMode').value,order:providerOrder,keys:{openrouter:'',groq:'',glm:''}}))for(const id of Object.values(keyFields))$(id).value='';};
$('settingsButton').onclick=()=>{$('settingsPanel').showModal();syncInference();};$('historyButton').onclick=()=>{$('logPanel').showModal();const b=$('logBody');b.scrollTop=b.scrollHeight;};$('recordButton').onclick=()=>{showRecord();$('recordPanel').showModal();};for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
$('remember').onchange=e=>{remember=e.target.checked;if(remember)store();else try{localStorage.removeItem(storeKey)}catch{}};$('forget').onclick=()=>{history=[];memoryNote='';operatorName='';clearDraft();log.replaceChildren();try{localStorage.removeItem(storeKey)}catch{}$('memoryNote').value='';$('memoryStatus').textContent='Local conversation cleared.';};$('memoryNote').value=memoryNote;$('memoryNote').onchange=e=>{memoryNote=e.target.value.slice(0,500);store();};
$('importFiles').onchange=async e=>{let count=0;for(const f of e.target.files){if(f.size>45000000)continue;let t=await f.text();if(f.name.endsWith('.json')){try{const arr=JSON.parse(t);if(Array.isArray(arr)){for(const d of arr.slice(0,10000)){if(typeof d.body==='string'&&typeof d.title==='string'){archive.push({title:d.title.slice(0,200),body:d.body.slice(0,4000),category:'Imported',date:String(d.date||''),aliases:Array.isArray(d.aliases)?d.aliases.filter(x=>typeof x==='string').slice(0,20):[],sources:[]});count++;}}continue;}}catch{}}if(/\.html?$/i.test(f.name)){const doc=new DOMParser().parseFromString(t,'text/html');doc.querySelectorAll('script,style,nav,footer').forEach(x=>x.remove());t=doc.body.textContent;}for(let i=0;i<t.length&&count<10000;i+=1800){archive.push({title:f.name+' / '+(i/1800+1),body:t.slice(i,i+1800),category:'Imported',date:'',aliases:[],sources:[]});count++;}}$('importStatus').textContent=`${count} sections added · ${archive.length} total (session only).`;};
window.addEventListener('message',e=>{if(e.source!==parent||!allowedOrigin.has(e.origin)||!e.data)return;const p=e.data;if(p.type==='HH_CONTEXT'){hostOrigin=e.origin;page={title:String(p.page?.title||'').slice(0,250),excerpt:String(p.page?.excerpt||'').slice(0,900)};append('CHANNEL','Magazine context linked.');}else if(p.type==='HH_ACTION_RESULT'){append('CHANNEL',String(p.message||'Host acknowledged').slice(0,300));}});if(parent!==window)for(const o of allowedOrigin)parent.postMessage({type:'HH_READY',version:3},o);
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;$('mic').onclick=()=>{if(!SR){$('micNote').textContent='Speech recognition unavailable. Type instead.';$('settingsPanel').showModal();return;}if(!$('micConsent').checked){$('settingsPanel').showModal();$('micNote').textContent='Enable microphone recognition first. Your browser may send audio to a speech service.';return;}if(listening){rec.stop();return;}if(running)return;cancelSpeech();rec=new SR();rec.lang='en-US';rec.interimResults=true;let final='';rec.onstart=()=>{listening=true;setState('listening');$('mic').textContent='STOP MIC';};rec.onresult=e=>{let interim='';for(let i=e.resultIndex;i<e.results.length;i++){if(e.results[i].isFinal)final+=e.results[i][0].transcript+' ';else interim+=e.results[i][0].transcript;}q.value=final+interim;};rec.onend=()=>{listening=false;$('mic').textContent='MIC';if(final.trim())request(final);else setState('idle');};rec.onerror=e=>{$('micNote').textContent='Microphone: '+e.error;};try{rec.start()}catch{}};
q.oninput=touch;function tick(){requestAnimationFrame(tick);if(window.HUTCH_BOOT)return;const now=Date.now();if(!running&&!speaking&&attention==='speaking'){if(queue.length){if(!nextAt)nextAt=now+140;if(now>=nextAt)nextLine();}else{setState(standby?'quiet':'idle');lastActivity=now;scheduleIdle();}}if(ready&&!standby&&!running&&!speaking&&!listening&&$('idleEnabled').checked&&!document.hidden&&!q.value.trim()&&!document.querySelector('dialog[open]')&&idleCount<60&&now>=nextIdleAt){lastActivity=now;nextIdleAt=Infinity;idleBackoff=Math.min(4,idleBackoff*1.6);request('','idle');}}requestAnimationFrame(tick);
// Without hardware acceleration Chrome draws the projection on the CPU and it cannot be smooth; say so once.
if((typeof softGL!=='undefined'&&softGL)||(typeof gpu!=='undefined'&&!gpu)){try{if(!sessionStorage.getItem('hutch-1-gpu-note')){sessionStorage.setItem('hutch-1-gpu-note','1');append('CHANNEL','Graphics acceleration is off in this browser, so the projection is drawn in software and will stutter. In Chrome open chrome://settings/system, turn on "Use graphics acceleration when available", then relaunch Chrome.');}}catch{}}

// SETUP tabs; the last one used is reopened.
function setupTab(t){for(const p of document.querySelectorAll('#settingsPanel .spane'))p.hidden=p.dataset.p!==t;
 for(const b of document.querySelectorAll('#settingsPanel .stab')){b.classList.toggle('on',b.dataset.t===t);b.setAttribute('aria-selected',String(b.dataset.t===t));}
 try{sessionStorage.setItem('hutch-1-setup-tab',t)}catch{}}
for(const b of document.querySelectorAll('#settingsPanel .stab'))b.onclick=()=>setupTab(b.dataset.t);
setupTab((()=>{try{return sessionStorage.getItem('hutch-1-setup-tab')||'ch'}catch{return 'ch'}})());
// Dropdowns become bracketed segments; the hidden select stays the source of truth.
function segSync(){for(const sel of document.querySelectorAll('select.segsrc')){const box=sel.nextElementSibling;if(!box||!box.classList.contains('segs'))continue;
 for(const b of box.children)b.classList.toggle('on',b.dataset.v===sel.value);}}
for(const sel of document.querySelectorAll('select.segsrc')){const box=mk('span','segs');for(const o of sel.options){const b=mk('button','seg',o.textContent);b.type='button';b.dataset.v=o.value;if(o.title)b.title=o.title;
 b.onclick=()=>{if(sel.value===o.value)return;sel.value=o.value;sel.dispatchEvent(new Event('change'));segSync();};box.append(b);}sel.after(box);sel.addEventListener('change',segSync);}
$('inferenceMode').addEventListener('change',()=>$('saveInference').click());
$('providerRows').addEventListener('click',e=>{if(e.target.closest('button.mv'))setTimeout(()=>$('saveInference').click(),0);});
// Level readouts next to each bar.
function rangeSync(){for(const out of document.querySelectorAll('#settingsPanel .sval')){const r=$(out.dataset.for);out.textContent=Math.round((r.value-r.min)/(r.max-r.min)*100)+'%';}}
for(const r of document.querySelectorAll('#settingsPanel input[type=range]'))r.addEventListener('input',rangeSync);
// VOICE in SETUP mirrors the strip toggle.
function voiceMirrorSync(){$('voiceMirror').textContent=$('mute').textContent;$('voiceMirror').dataset.off=String(muted);}
$('voiceMirror').onclick=()=>{$('mute').click();voiceMirrorSync();};$('mute').addEventListener('click',()=>setTimeout(voiceMirrorSync,0));
$('settingsButton').addEventListener('click',()=>{segSync();rangeSync();voiceMirrorSync();});segSync();rangeSync();
// Memo drawn on the console from the compiled memo. HRH works on it live through the autopen arm.
let memoScores=false,penTok=0;
$('memoScores').onclick=()=>{memoScores=!memoScores;$('memoBody').classList.toggle('scores',memoScores);$('memoScores').textContent=memoScores?'HIDE SCORES':'SHOW SCORES';};
const FALSE_STARTS=['Tell Maheu','Get me','Have them','Find out wh','Call Bob','Not this'];
function memoStory(s,i){const e=mk('div','memo-item'),head=mk('div','memo-title');head.append(mk('span','memo-n',String(i+1).padStart(2,'0')+' ─ '));
 const url=safeURL(s.link);const t=url?mk('a','memo-hl',s.title):mk('span','memo-hl',s.title);if(url){t.href=url;t.target='_blank';t.rel='noopener noreferrer';}
 head.append(t,mk('span','memo-st st-'+String(s.status||'').split(' ')[0].toLowerCase(),'  '+(s.status||'')));e.append(head);
 const p=s.parts||{};e.append(mk('div','memo-src',(s.outlet||'')+(p.sources>1?' + '+(p.sources-1)+' more':'')+(s.published?' · '+new Date(s.published*1000).toLocaleDateString([], {month:'short',day:'numeric'}):'')));
 if(s.margin){const ink=mk('div','memo-ink',s.margin);ink.dataset.note=s.margin;e.append(ink,mk('div','memo-stamp'));}
 e.append(mk('div','memo-score','score '+s.score+' = relevance '+p.relevance+(p.posterior!==undefined?' (P='+p.posterior+')':'')+' × recency '+p.recency+' × source '+p.source_weight+' × outlets '+p.sources+' × novelty '+p.novelty+' × name '+p.name_bonus));return e;}
function renderMemo(d){penTok++;const b=$('memoBody');b.replaceChildren();const m=d&&d.memo;$('memoMeta').textContent='AUTOPEN ARM 2 · HOMED';
 if(!m){b.append(mk('p','pempty',d&&d.status==='compiling'?'The wire is still coming in. Open the memo again in a moment.':'No memo yet. The machine hasn’t read the wire.'));return;}
 b.append(mk('div','memo-from','FROM H.R.H. · NINTH FLOOR · '+String(m.date||'').toUpperCase()+' · '+(m.desk||[]).length+' ON THE DESK'));
 if(m.from_cache)b.append(mk('p','memo-cache','THIS IS THE MEMO FROM THE LAST BOOT. THE WIRE HASN’T COME IN YET.'));
 b.append(mk('p','memo-open',m.opening||''),mk('p','memo-lead',m.lead||''));
 const sec=(title,items)=>{if(!items.length)return;b.append(mk('div','memo-h',title));for(const x of items)b.append(x);};
 sec('ON MY DESK',(m.desk||[]).map((s,i)=>{const e=memoStory(s,i);e.classList.add('desk');return e;}));
 for(const [beat,stories] of Object.entries(m.beats||{}))sec(String(stories[0]?.heading||beat).toUpperCase(),stories.map(memoStory));
 sec('HEATING UP',(m.heat||[]).map(h=>mk('div','memo-item',h.term+' · '+h.count+' stories this boot, usually '+h.usual)));
 if(m.anniversary)sec('TODAY, ONCE',[mk('div','memo-ink',m.anniversary.text)]);
 if(m.fringe)sec('FROM THE FRINGE',[mk('div','memo-ink',m.fringe.text)]);
 sec('THINGS I WANT TO ASK YOU',(m.questions||[]).map(q=>{const e=mk('div','memo-item');e.append(mk('div','memo-ink',q.question),mk('div','memo-src','re: '+q.about));return e;}));
 if(m.signoff)b.append(mk('div','memo-ink memo-sig',m.signoff));
 sec('THE WIRE ROOM',(m.health||[]).map(h=>mk('div','memo-wire'+(h.ok?'':' bad'),(h.ok?'✓ ':'✗ ')+h.name+' · '+h.items+' items · '+h.seconds+' s'+(h.error?' · '+h.error:''))));
 // Notes already on the page carry an older stamp; two or three on the desk are written live.
 const notes=[...b.querySelectorAll('.memo-item .memo-ink[data-note]')],deskNotes=[...b.querySelectorAll('.memo-item.desk .memo-ink[data-note]')].slice(0,6);
 const live=reduced?[]:deskNotes.sort(()=>Math.random()-.5).slice(0,Math.min(deskNotes.length,2+(Math.random()<.5?1:0)));
 for(const n of notes){if(live.includes(n))continue;const st=n.nextElementSibling;if(st&&st.classList.contains('memo-stamp'))st.textContent='AUTOPEN · ARM 2 · HRH · '+(4+Math.floor(Math.random()*52))+' MIN AGO';}
 for(const n of live){n.textContent='';n.classList.add('pending');}
 if(live.length)autopen(live.sort((a,c)=>a.offsetTop-c.offsetTop));else $('memoMeta').textContent='AUTOPEN ARM 2 · PARKED';}
// The pen head: travels pen-up, underlines the headline, letters the note, parks.
async function autopen(list){const t=++penTok,b=$('memoBody');b.querySelector('.pen')?.remove();
 const pen=mk('div','pen up');pen.append(mk('div','pen-x'),mk('div','pen-tip'),mk('div','pen-lab','HRH · PEN UP'));b.append(pen);
 const sleep=ms=>new Promise(r=>setTimeout(r,ms)),alive=()=>t===penTok&&$('memoPanel').open;
 const where=el=>{const r=el.getBoundingClientRect(),o=b.getBoundingClientRect();return{x:r.left-o.left+b.scrollLeft,y:r.top-o.top+b.scrollTop,w:r.width,h:r.height};};
 const place=(x,y,anim=true)=>{pen.style.transition=anim?'':'none';pen.style.left=x+'px';pen.style.top=y+'px';};
 const tele=s=>{$('memoMeta').textContent='AUTOPEN ARM 2 · X '+String(Math.round(parseFloat(pen.style.left)||0)).padStart(3,'0')+' Y '+String(Math.round(parseFloat(pen.style.top)||0)).padStart(3,'0')+' · '+s;};
 const down=d=>{pen.classList.toggle('up',!d);pen.lastChild.textContent='HRH · PEN '+(d?'DOWN':'UP');};
 const home={x:b.clientWidth-40,y:b.scrollTop+16};place(home.x,home.y,false);await sleep(700);
 for(let k=0;k<list.length;k++){const note=list[k];if(!alive())return;const item=note.closest('.memo-item'),hl=item.querySelector('.memo-hl'),stamp=note.nextElementSibling;
  const top=where(item).y;if(top<b.scrollTop+10||top>b.scrollTop+b.clientHeight-80){b.scrollTo({top:Math.max(0,top-60),behavior:'smooth'});await sleep(500);}
  down(false);const h=where(hl);place(h.x-2,h.y+h.h-2);tele('TRAVEL');await sleep(900);if(!alive())return;
  down(true);tele('UNDERLINE');hl.classList.add('ul');pen.style.transition='left .8s linear';pen.style.left=(h.x+Math.min(h.w,where(item).w-20))+'px';await sleep(850);
  down(false);const n0=where(note);place(n0.x+4,n0.y+n0.h*.7+2);tele('TRAVEL');await sleep(650);if(!alive())return;down(true);note.classList.remove('pending');
  const text=note.dataset.note,unfinished=k===list.length-1&&list.length>2&&Math.random()<.35,falseStart=Math.random()<.35?FALSE_STARTS[Math.floor(Math.random()*FALSE_STARTS.length)]:'';
  // Each letter is drawn in: the glyph is revealed left to right under the tip while the tip
  // works up and down through it, the way a pen builds strokes.
  const frame=()=>new Promise(r=>requestAnimationFrame(r));
  const letter=async(span,str)=>{let n=0;for(const ch of str){if(!alive())return;
    if(ch===' '){span.append(' ');down(false);await sleep(70+Math.random()*60);down(true);continue;}
    const g=mk('span','gl',ch);g.style.clipPath='inset(-30% 100% -30% 0)';span.append(g);
    const r=g.getBoundingClientRect(),o=b.getBoundingClientRect(),x0=r.left-o.left+b.scrollLeft,y0=r.top-o.top+b.scrollTop,gw=Math.max(4,r.width),gh=r.height;
    const strokes=/[mwMW]/.test(ch)?4:/[a-zA-Z]/.test(ch)?2.5:1.5,dur=(/[.,'’]/.test(ch)?70:120+gw*6)*(.85+Math.random()*.3),seed=Math.random()*6.28,t0=performance.now();
    for(;;){const p=Math.min(1,(performance.now()-t0)/dur);if(!alive())return;
      g.style.clipPath='inset(-30% '+((1-p)*100).toFixed(1)+'% -30% 0)';
      const yy=y0+gh*(.5+.32*Math.sin(seed+p*Math.PI*2*strokes));place(x0+gw*p,yy,false);
      if(p>=1)break;await frame();}
    g.style.clipPath='';if(++n%4===0)tele('LETTERING');}};
  if(falseStart){const fs=mk('s','',''),sp=mk('span','','');note.append(fs);await letter(fs,falseStart);await sleep(380);note.append(' ',sp);await letter(sp,text);}
  else{const sp=mk('span','','');note.append(sp);await letter(sp,unfinished?text.slice(0,Math.max(8,Math.floor(text.length*.6))):text);}
  down(false);if(stamp)stamp.textContent='AUTOPEN · ARM 2 · HRH LIVE · '+(unfinished?'PEN LIFTED MID-NOTE':'JUST NOW');await sleep(500);}
 if(!alive())return;place(b.clientWidth-40,b.scrollTop+16);tele('PARKING');await sleep(950);if(!alive())return;pen.remove();
 const left=Date.now();const tick=()=>{if(t!==penTok||!$('memoPanel').open)return;const s=Math.floor((Date.now()-left)/1000);$('memoMeta').textContent='AUTOPEN ARM 2 · PARKED · HRH LEFT '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0')+' AGO';setTimeout(tick,1000);};tick();}
$('memoPanel').addEventListener('close',()=>{penTok++;});
let memoRequest=0;
let wireRequest;
function requestWireRefresh(){
 if(!wireRequest){
  wireRequest=hutchFetch(hutchApi('compile'),{method:'POST',headers:hutchHeaders,body:'{}'})
   .then(async response=>{if(!response.ok)throw Error('Wire refresh failed');return response.json();})
   .finally(()=>{wireRequest=undefined;});
 }
 return wireRequest;
}
$('memoPanel').addEventListener('close',()=>{memoRequest++;});
$('memoButton').onclick=async()=>{
 const id=++memoRequest,b=$('memoBody');b.replaceChildren(mk('p','pempty','Reading the memo…'));$('memoPanel').showModal();b.scrollTop=0;
 const active=()=>$('memoPanel').open&&memoRequest===id;
 try{
  const r=await hutchFetch(hutchApi('memo'),{cache:'no-store'});
  if(!r.ok)throw Error('Memo unavailable');
  const current=await r.json();
  if(!active())return;
  renderMemo(current);
  let next=current;
  if(current.refreshAvailable||wireRequest)next=await (wireRequest||requestWireRefresh());
  // A different visitor may have started the refresh. Keep the last edition open while it runs.
  for(let attempts=0;active()&&next.status==='compiling'&&attempts<20;attempts++){
   await new Promise(resolve=>setTimeout(resolve,3000));
   if(!active())return;
   const status=await hutchFetch(hutchApi('memo'),{cache:'no-store'});
   if(!status.ok)break;
   next=await status.json();
  }
  if(active()&&next.memo&&next.memo.at!==current.memo?.at)renderMemo(next);
 }catch{
  if(active()&&!b.querySelector('.memo-title'))b.replaceChildren(mk('p','pempty','The memo could not be read. Check the wire connection.'));
 }
};
$('logCopy').onclick=async()=>{const t=[...$('logBody').querySelectorAll('.log-entry')].map(e=>e.innerText.replace(/\n+/g,' | ')).join('\n');
 try{await navigator.clipboard.writeText(t||'(empty)');$('logCopy').textContent='COPIED';}catch{$('logCopy').textContent='COPY FAILED';}setTimeout(()=>$('logCopy').textContent='COPY LOG',1500);};

let memoNoted=false;
async function watchMemo(tries=0){
 try{
  const response=await hutchFetch(hutchApi('cortex'),{cache:'no-store'});
  if(!response.ok)throw Error('Wire status unavailable');
  const wire=await response.json();
  lamp('Wire',wire.status==='ready'&&wire.stories?'ok':wire.status==='compiling'?'warn':wire.stories?'ok':'off',
    wire.stories?wire.stories+' stories on the wire':'Wire '+wire.status);
  if(wire.status==='ready'&&wire.stories&&!memoNoted){
   memoNoted=true;
   append('CHANNEL','Howard has read the wire: '+wire.stories+' stories, '+wire.desk.length+' on his desk. Press MEMO to read his memo.');
  }else if(wire.refreshAvailable&&tries===0){
   await requestWireRefresh();
   await watchMemo(1);
  }else if(wire.status==='compiling'&&tries<20){
   setTimeout(()=>watchMemo(tries+1),3000);
  }
 }catch{
  if(tries<5)setTimeout(()=>watchMemo(tries+1),5000);
 }
}
watchMemo();
addEventListener('hutch:open',()=>{scheduleIdle();lamp('Agent',$('idleEnabled').checked?'ok':'off',$('idleEnabled').checked?'Armed · speaks after 30–90 s of quiet':'Safed');if(!log.querySelector('.operator,.howard')){const when=new Date().toLocaleString([], {dateStyle:'medium',timeStyle:'short'}),l=append('CHANNEL','CONTINUANCE engaged '+when+'. Subject HUGHES-01 is on the line. Type to him, or let it go quiet; he talks when it does.');log.prepend(l);}setTimeout(()=>q.focus({preventScroll:true}),400);});
try{if(localStorage.getItem('hutch-1-crt')==='off'){$('crtFx').checked=false;document.body.classList.add('nocrt');}}catch{}
$('crtFx').onchange=e=>{document.body.classList.toggle('nocrt',!e.target.checked);try{localStorage.setItem('hutch-1-crt',e.target.checked?'on':'off')}catch{}};
$('idleEnabled').addEventListener('change',e=>lamp('Agent',e.target.checked?'ok':'off',e.target.checked?'Armed · speaks after 30–90 s of quiet':'Safed'));
function setPhosphor(ph){document.body.classList.toggle('phos-amber',ph==='amber');$('phosphorToggle').textContent=ph==='amber'?'P3':'P1';$('phosphorSel').value=ph;try{localStorage.setItem('hutch-1-phosphor',ph)}catch{}}
setPhosphor(document.body.classList.contains('phos-amber')?'amber':'green');
$('phosphorToggle').onclick=()=>setPhosphor(document.body.classList.contains('phos-amber')?'green':'amber');$('phosphorSel').onchange=e=>setPhosphor(e.target.value);
{const m=$('mute'),h=m.onclick;m.onclick=()=>{h();m.dataset.off=String(muted);try{localStorage.setItem('hutch-1-voice',muted?'off':'on')}catch{}if(!muted){speechBlocked=false;say('Voice on.');}};try{if(localStorage.getItem('hutch-1-voice')==='off'&&!muted){h();m.dataset.off='true';}}catch{}}
$('replayBoot').onclick=()=>{try{sessionStorage.removeItem('hutch-1-booted')}catch{}location.reload();};
(function clockTick(){const c=$('clock');if(c)c.textContent=new Date().toLocaleTimeString([], {hour12:false});setTimeout(clockTick,1000-Date.now()%1000);})();
// Reply metadata goes into the LOG panel, one entry per reply.
function captureLog(said) {
    const note = $('routeNote');
    const asked = turnKind === 'user' ? ([...history].reverse().find(h => h.role === 'user')?.content || '')
        : (turnKind === 'idle' ? '(spoke up on his own)' : '(greeting)');
    return {
        at: new Date(), note: note.textContent.trim(), warning: note.dataset.error === 'true',
        took: turnStarted ? (performance.now() - turnStarted) / 1000 : 0,
        asked, said, model: turnModel, records: used.slice(),
    };
}
function logMeta({at, note, warning, took, asked, said, model, records}) {
    if (!note || /^Requesting/.test(note)) return;
    const body = $('logBody');
    body.querySelector('.log-empty')?.remove();
    const entry = mk('div', 'log-entry');
    entry.classList.toggle('warn', warning);
    const top = mk('div', 'log-top');
    top.append(mk('span', 'log-time', at.toLocaleTimeString([], {hour12:false})),
        mk('span', 'log-route', note.replace(/\s*\(no model used\)\.?$/, '').replace(/\.$/, '')));
    const details = [];
    if (took > .05) details.push(took.toFixed(1) + ' s');
    if (model && !note.includes(model)) details.push(model);
    const meta = mk('div', 'log-meta', details.join(' · '));
    if (records.length) {
        const link = mk('button', 'meta-ref', records.length + (records.length === 1 ? ' reference' : ' references'));
        link.type = 'button';
        link.onclick = () => {
            showRecord(records);
            $('recordPanel').showModal();
        };
        meta.append(meta.textContent ? ' · ' : '', link);
    }
    entry.append(top, mk('div', 'log-q', '> ' + asked.slice(0, 140)), mk('div', 'log-a', '< ' + said.slice(0, 180)), meta);
    body.append(entry);
    while (body.children.length > 200) body.firstChild.remove();
}

addEventListener('hutch:speech-fault',e=>{const d=e.detail||{};const why=d.code==='not-allowed'?'the browser blocked it until the page is clicked; click anywhere once':
 d.voices===0?'this browser has no speech voices installed':d.code==='never-started'?'the browser accepted the line but never started speaking':'the speech engine reported "'+d.code+'"';
 append('CHANNEL','Voice is not reaching the speakers: '+why+' ('+d.voices+' voices, using '+d.voice+'). His mouth still moves. SETUP → TEST VOICE checks it.');});
function testVoice(){const st=$('voiceStatus');if(!('speechSynthesis'in window)){st.textContent='This browser has no speech synthesis.';return;}
 const vs=speechSynthesis.getVoices()||[];speechBlocked=false;const u=new SpeechSynthesisUtterance('Testing. Can you hear me all right?');u.lang='en-US';u.rate=.9;u.pitch=.8;u.voice=pickVoice();
 st.textContent='Voices installed: '+vs.length+' · using '+(u.voice?u.voice.name+' ('+u.voice.lang+')':'browser default')+' · sending…';
 u.onstart=()=>st.textContent+=' started';u.onend=()=>st.textContent+=' · finished. If you heard nothing, check the tab and system volume.';u.onerror=ev=>st.textContent+=' · FAILED: '+ev.error+(vs.length?'':' (no voices installed)');
 try{if(speechSynthesis.speaking||speechSynthesis.pending)speechSynthesis.cancel();setTimeout(()=>{speechSynthesis.resume();speechSynthesis.speak(u)},80);window.__lastTestUtter=u;}catch(err){st.textContent+=' · FAILED: '+err.message;}}
$('testVoice').onclick=testVoice;
// Engine menu drawn in the console, opening upward from the status strip.
const ENGINE_IDS={groq120:'groq'};
function engineStatus(v){if(v==='auto')return['ROUTES','ok'];if(v==='native')return['OFFLINE ONLY','dim'];const st=providerState[ENGINE_IDS[v]||v]||{};
 if(!st.configured)return[v==='qwen'?'NOT INSTALLED':'NO KEY','bad'];if(st.cooldownSeconds)return['COOLING '+st.cooldownSeconds+'S','warn'];return[v==='qwen'?'LOCAL':'READY','ok'];}
function renderEngines(){const menu=$('engineMenu'),sel=$('chatModel');menu.replaceChildren();
 const remote=['groq','glm','openrouter'],up=remote.filter(p=>providerState[p]?.configured&&!providerState[p]?.cooldownSeconds).length+(providerState.qwen?.configured?1:0);
 menu.append(mk('div','engine-head','COGNITIVE ENGINES · QUORUM '+up+'/'+(providerOrder.length||4)));
 const rank=['auto','groq','groq120','glm','openrouter','qwen','native'];
 for(const o of [...sel.options].sort((a,b)=>rank.indexOf(a.value)-rank.indexOf(b.value))){const [label,cls]=engineStatus(o.value),b=mk('button','engine-opt'+(o.value===sel.value?' on':''));b.type='button';b.setAttribute('role','option');b.setAttribute('aria-selected',String(o.value===sel.value));
  b.append(mk('span','',(o.value===sel.value?'▸ ':'  ')+o.textContent.toUpperCase()),mk('span','st '+cls,label));
  b.onclick=()=>{sel.value=o.value;sel.dispatchEvent(new Event('change'));closeEngines();};menu.append(b);}}
function syncEngineName(){$('engineName').textContent=$('chatModel').selectedOptions[0]?.textContent.toUpperCase()||'AUTO';}
function openEngines(){renderEngines();$('engineMenu').hidden=false;$('engineBtn').setAttribute('aria-expanded','true');$('engineMenu').querySelector('.on')?.focus();syncInference(undefined,true).then(()=>{if(!$('engineMenu').hidden)renderEngines();});}
function closeEngines(){$('engineMenu').hidden=true;$('engineBtn').setAttribute('aria-expanded','false');}
$('engineBtn').onclick=e=>{e.stopPropagation();$('engineMenu').hidden?openEngines():closeEngines();};
document.addEventListener('click',e=>{if(!$('engineMenu').hidden&&!e.target.closest('.engine'))closeEngines();});
$('chatModel').addEventListener('change',syncEngineName);syncEngineName();
document.addEventListener('keydown',e=>{if(e.key!=='Escape'||window.HUTCH_BOOT||document.querySelector('dialog[open]'))return;
 if(!$('engineMenu').hidden){closeEngines();$('engineBtn').focus();return;}if(running||speaking){e.preventDefault();interrupt();}});
window.Howard={ask:request,stop:interrupt,get ready(){return ready;},get archiveSize(){return archive.length;}};
syncInference();
loadCore();
})();
