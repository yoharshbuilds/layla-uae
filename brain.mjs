import { DatabaseSync } from 'node:sqlite';
import { createHmac } from 'node:crypto';
import { mkdirSync } from 'node:fs';

export function createBrain(filename, secret, projects={}) {
  if(filename!==':memory:') mkdirSync('.layla',{recursive:true,mode:0o700});
  const db=new DatabaseSync(filename);
  db.exec(`CREATE TABLE IF NOT EXISTS leads(id TEXT PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS visits(room TEXT, at TEXT, lead TEXT, PRIMARY KEY(room,at), UNIQUE(room,lead));`);
  const get=db.prepare('SELECT data FROM leads WHERE id=?');
  const put=db.prepare('INSERT OR REPLACE INTO leads VALUES(?,?)');
  const booked=db.prepare('SELECT at FROM visits WHERE room=? AND lead=?');
  const occupied=db.prepare('SELECT at FROM visits WHERE room=?');
  const reserve=db.prepare('INSERT INTO visits VALUES(?,?,?)');
  const release=db.prepare('DELETE FROM visits WHERE room=? AND lead=?');
  function slots(room){
    const blocked=new Set(occupied.all(room).map(v=>v.at));
    const now=Date.now()+4*3600000;
    const list=[];
    for(let day=1;day<=7;day++){
      const date=new Date(now+day*86400000).toISOString().slice(0,10);
      for(const hour of ['11','16']){
        const at=date+'T'+hour+':00:00+04:00';
        if(!blocked.has(at))list.push(at);
      }
    }
    return list;
  }
  function handle(b,demo=false){
    const {project,action,channel}=b;
    if(!['read','update','book','cancel','claim','receipt','stop'].includes(action) || !['voice','wa','chat'].includes(channel))return {error:'Invalid action or channel'};
    const listing=Object.hasOwn(projects,project)?projects[project]:null;
    if(typeof project!=='string'||!project.trim()||project.length>160||(!demo&&!listing))return {error:'Unknown project'};
    const identity=demo?b.id:String(b.phone||'').replace(/[ ()-]/g,'').replace(/^\+/,'');
    if(!(demo?/^demo_[a-z0-9]{6,12}$/:/^[1-9]\d{7,14}$/).test(identity))return {error:'Missing verified identity'};
    const scope=demo?'demo:':'live:';
    const id=createHmac('sha256',secret).update(scope+identity).digest('hex');
    const room=scope+project;
    const lead=JSON.parse(get.get(id)?.data||'{"profile":{},"history":[],"messages":{}}');
    const messageKey=JSON.stringify([project,b.kind,b.kind==='confirmation'?b.at:'']);
    const previous=booked.get(room,id)?.at;
    let send=false;
    if(lead.stopped && !['read','stop'].includes(action))return {error:'Contact suppressed'};
    if(action==='book'){
      if(b.confirmed!==true)return {error:'Confirm a specific slot first'};
      if(previous!==b.at){
        if(!slots(room).includes(b.at))return {error:'Slot unavailable',slots:slots(room)};
        if(previous && b.replace!==true)return {error:'Confirm reschedule first',appointment:previous};
        release.run(room,id);
        reserve.run(room,b.at,id);
      }
    }
    if(action==='cancel'){
      if(!previous || b.at!==previous || b.confirmed!==true)return {error:'Confirm existing appointment first'};
      release.run(room,id);
      delete lead.messages[JSON.stringify([project,'confirmation',previous])];
    }
    if(action==='stop')lead.stopped=true;
    if(action==='claim'||action==='receipt'){
      if(!['brochure','details','confirmation'].includes(b.kind))return {error:'Unknown message'};
      if(b.kind==='confirmation'&&(!previous||previous!==b.at))return {error:'Missing booking'};
      if(action==='claim'){
        if(!b.requested || b.requested!==true)return {error:'Explicit request required'};
        if(!lead.messages[messageKey]||lead.messages[messageKey]==='failed'){
          lead.messages[messageKey]='pending';send=true;
        }
      }else{
        if(lead.messages[messageKey]!=='pending'||!['accepted','failed','unknown'].includes(b.status))return {error:'Invalid receipt'};
        lead.messages[messageKey]=b.status;
      }
    }
    if(action!=='read'){
      const patch={};
      for(const k of ['name','language','unit','budget','purpose','finance','source','next_step','mode']){
        const v=b[k];
        if((typeof v==='string'||typeof v==='number')&&String(v).trim())patch[k]=String(v).slice(0,150);
      }
      Object.assign(lead.profile,patch);
      lead.history.push({project,channel,action,patch,note:String(b.note||'').slice(0,1200),kind:b.kind,status:b.status,at:b.at,time:new Date().toISOString()});
      put.run(id,JSON.stringify(lead));
    }
    return {project,listing:demo?undefined:listing,profile:lead.profile,stopped:!!lead.stopped,history:lead.history.slice(-30),messages:lead.messages,send,appointment:booked.get(room,id)?.at||null,slots:slots(room)};
  }
  return {close:()=>db.close(),run(b,demo=false){
    db.exec('BEGIN IMMEDIATE');
    try{const result=handle(b,demo);db.exec('COMMIT');return result;}
    catch(e){db.exec('ROLLBACK');throw e;}
  }};
}
