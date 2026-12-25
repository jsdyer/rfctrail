import {mountUpdates} from './updates.mjs';
import {replacementPaths,LABELS,RELATIONS,validateCapture,filterRecords,buildGraph,trail,neighbors,compareCaptures,receipt,csv,rfcUrl,readBounded,fetchBytes} from './model.mjs?v=paths1';
const $=id=>document.getElementById(id),el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const format=n=>n.toLocaleString('en-CA'),stamp=s=>new Date(s).toLocaleString('en-CA',{year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'UTC'})+' UTC',month=s=>new Date(s+'-01T12:00:00Z').toLocaleDateString('en-CA',{year:'numeric',month:'long',timeZone:'UTC'});
let config,index,capture,graph,filtered=[],page=0,focus=null,loading=0;const cache=new Map();
function link(label,url){const a=el('a',label);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;}
function save(text,name,type='application/json'){const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);}
function opts(id,values){const select=$(id);select.replaceChildren(el('option',id==='stream'?'All streams':'All statuses'));select.firstChild.value='';for(const value of values){const o=el('option',value);o.value=value;select.append(o);}}
function controls(){return {query:$('query').value,status:$('status-filter').value,stream:$('stream').value,from:$('from').value,to:$('to').value,sort:$('sort').value};}
const filters = $('filter-fields');
const toggle = $('filter-toggle');
function showFilters(open) {
  filters.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
}
toggle.addEventListener('click', () => showFilters(filters.hidden));
showFilters(window.matchMedia('(min-width: 900px)').matches);
function search() {
  if (!capture) return false;
  const state = controls();
  const changed = [state.from,state.to,state.status,state.stream,state.sort !== 'newest'].filter(Boolean).length;
  toggle.textContent = changed ? 'Filters & sort (' + changed + ')' : 'Filters & sort';
  try {
    filtered = filterRecords(capture.records,state);
    page = 0;
    $('status').textContent = 'Search stays in this tab. Choose a result to follow its trail.';
    $('results').scrollTop = 0;
    renderResults();
    return true;
  } catch (e) {
    $('open-first').disabled = true;
    $('status').textContent = e.message+' Previous results are unchanged.';
    return false;
  }
}
function renderResults(){const size=config.pageSize,items=filtered.slice(page*size,(page+1)*size);$('results').replaceChildren();for(const r of items){const b=el('button',undefined,'result'+(r.id===focus?' selected':''));b.setAttribute('aria-label',`RFC ${r.id}: ${r.title}`);b.setAttribute('aria-pressed',String(r.id===focus));b.append(el('strong',`RFC ${r.id}`),el('span',r.title,'result-title'),el('small',`${month(r.date)} · ${r.status}`));b.addEventListener('click',()=>openResult(r.id));$('results').append(b);}$('result-count').textContent=`${format(filtered.length)} matching RFC${filtered.length===1?'':'s'}`;$('empty').hidden=filtered.length>0;$('page-label').textContent=filtered.length?`${page*size+1}–${Math.min((page+1)*size,filtered.length)} of ${format(filtered.length)}`:'No results';$('prev').disabled=page===0;$('next').disabled=(page+1)*size>=filtered.length;$('export').disabled=!filtered.length;$('open-first').disabled=!filtered.length;}
function openReading(id) {
  if (!graph?.byId.has(id)) return;
  for (const key of ['from','to','status-filter','stream']) $(key).value='';
  $('query').value=String(id);
  search();
  openResult(id);
}
function renderReadingList() {
  $('first-picks').replaceChildren();
  $('other-picks').replaceChildren();
  let groups=0;
  for (const group of config.readingList || []) {
    const cards=el('div',undefined,'reading-grid');
    for (const pick of group.records) {
      const r=graph.byId.get(pick.rfc);
      if (!r) continue;
      const a=el('a');
      a.href='#rfc='+r.id;
      a.append(el('small','RFC '+r.id+' · '+r.date.slice(0,4)),el('strong',pick.title));
      a.addEventListener('click',e=>{
        if (e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
        e.preventDefault();
        history.pushState(null,'',a.href);
        openReading(r.id);
      });
      cards.append(a);
    }
    if (!cards.childElementCount) continue;
    if (groups++) $('other-picks').append(el('h3',group.label),cards);
    else $('first-picks').append(cards);
  }
  $('reading').hidden=!groups;
  $('more-picks').hidden=groups<2;
}
function hashId(){return Number(location.hash.match(/^#rfc=(\d+)$/)?.[1]);}
window.addEventListener('hashchange',()=>{if(hashId())openReading(hashId());});
function select(id){if(!graph.byId.has(id))return;focus=id;history.replaceState(null,'',`#rfc=${id}`);renderResults();renderRecord();}
function showPanel(id) {
  $(id).focus({preventScroll:true});
  $(id).scrollIntoView({block:'start'});
}
function openResult(id) {
  select(id);
  showPanel('record');
}
$('return-search').addEventListener('click', () => showPanel('query'));
$('return-list').addEventListener('click', () => showPanel('matches'));
$('jump-trail').addEventListener('click', () => showPanel('connections'));
function renderPaths(id) {
  const routes = replacementPaths(graph,id);
  $('succession').hidden = !routes.length;
  const paths = $('paths');
  paths.replaceChildren();
  for (const {ids,missing} of routes) {
    const route = el('div',undefined,'path');
    for (const [i,n] of ids.entries()) {
      const record = graph.byId.get(n);
      if (i) route.append(el('span','→','arrow'));
      const step = el(i && record ? 'button' : 'span','RFC '+n,'step');
      if (record) {
        step.title = record.title;
        step.setAttribute('aria-label','RFC '+n+' '+record.title);
        if (i) step.addEventListener('click', () => openResult(n));
      }
      route.append(step);
    }
    const end = graph.byId.get(ids.at(-1));
    route.append(el('p',missing ? 'Referenced document missing from this capture.' : end.title+' · '+month(end.date)));
    paths.append(route);
  }
}
function renderRecord(){const r=graph.byId.get(focus);$('record-number').textContent=`RFC ${r.id}`;$('record-state').textContent=r.status;$('record-title').textContent=r.title;$('record-meta').textContent=`${month(r.date)} · ${r.authors.join(', ')||'Author not recorded'}`;const pick=(config.readingList || []).flatMap(g=>g.records).find(p=>p.rfc===r.id);
 $('reading-note').hidden=!pick;
 if(pick){
   const back=el('a','More starting points');back.href='#reading';
   $('reading-note').replaceChildren(el('strong',pick.title),el('p',pick.note),back);
 }
 renderPaths(r.id);
 $('facts').replaceChildren();for(const [k,v] of [['Publication status',r.publicationStatus],['Current status',r.status],['Stream',r.stream],['Working group',r.group||'Not recorded'],['Area',r.area||'Not recorded'],['Subseries',r.also.join(', ')||'None recorded']]){const d=el('div');d.append(el('dt',k),el('dd',v));$('facts').append(d);}$('links').replaceChildren(link('Read RFC '+r.id,'https://www.rfc-editor.org/rfc/rfc'+r.id+'.html'),link('RFC Editor record',rfcUrl(r.id)),link('Datatracker history',rfcUrl(r.id,'tracker')),link('Errata',rfcUrl(r.id,'errata')));$('draft').replaceChildren(el('strong','ORIGINAL DRAFT'));if(r.draft)$('draft').append(link(r.draft,`https://datatracker.ietf.org/doc/html/${encodeURIComponent(r.draft)}`));else $('draft').append(el('span','No precursor draft recorded in this index.'));
 const related=neighbors(graph,r.id);$('relations').replaceChildren();for(const key of RELATIONS){const box=el('div',undefined,'relation');box.append(el('h4',LABELS[key]));const chips=el('div',undefined,'chips');for(const id of related[key]){const b=el('button',`RFC ${id}`,'chip');if(graph.byId.has(id)){b.title=graph.byId.get(id).title;b.addEventListener('click',()=>openResult(id));}else{b.disabled=true;b.title='Referenced in the index but record is not present.';}chips.append(b);}if(!related[key].length)box.append(el('p','None recorded'));else box.append(chips);$('relations').append(box);}$('save').disabled=false;renderMap(related);renderTrail();}
function renderMap(related){
 const svg=$('relationship-map');svg.replaceChildren();const ns='http://www.w3.org/2000/svg',shape=(tag,attrs,text)=>{const e=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
 const before=[...new Set([...related.obsoletes,...related.updates])],after=[...new Set([...related.obsoletedBy,...related.updatedBy])],count=Math.max(1,Math.min(5,Math.max(before.length,after.length))),height=70+count*46,cy=height/2;svg.setAttribute('viewBox',`0 0 620 ${height}`);
 const defs=shape('defs',{}),marker=shape('marker',{id:'edge-arrow',viewBox:'0 0 10 10',refX:9,refY:5,markerWidth:5,markerHeight:5,orient:'auto-start-reverse'});marker.append(shape('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#697194'}));defs.append(marker);svg.append(defs,shape('text',{x:90,y:20,'text-anchor':'middle',class:'map-label'},'REFERENCED BY THIS RFC'),shape('text',{x:530,y:20,'text-anchor':'middle',class:'map-label'},'REFERENCING THIS RFC'));
 const node=(id,x,y,chosen=false)=>{const group=shape('g',{}),r=graph.byId.get(id);group.append(shape('rect',{x:x-55,y:y-17,width:110,height:34,rx:4,fill:chosen?'#3f2c84':'#e6f7f2',stroke:'#537385'}),shape('text',{x,y:y+5,'text-anchor':'middle',fill:chosen?'#ffffff':'#152b27',class:'map-node'},`RFC ${id}`));if(r){group.setAttribute('role','button');group.setAttribute('tabindex','0');group.setAttribute('aria-label',`Open RFC ${id}: ${r.title}`);group.addEventListener('click',()=>openResult(id));group.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openResult(id);}});}group.append(shape('title',{},r?.title||'Record absent from capture'));svg.append(group);};
 for(const [ids,x,isBefore] of [[before,90,true],[after,530,false]])ids.slice(0,5).forEach((id,i)=>{const y=50+i*46,edges=(graph.adj.get(focus)||[]).filter(e=>e.from===id||e.to===id),onlyUpdates=edges.every(e=>e.type==='updates');svg.append(shape('path',{d:isBefore?`M 255 ${cy} C 205 ${cy},195 ${y},145 ${y}`:`M 475 ${y} C 425 ${y},415 ${cy},365 ${cy}`,fill:'none',stroke:'#697194','stroke-width':1.5,'stroke-dasharray':onlyUpdates?'5 4':'none','marker-end':'url(#edge-arrow)'}));node(id,x,y);});node(focus,310,cy,true);
 $('map-note').textContent=`Here the arrows point to the affected RFC. Solid lines indicate replacements and dashed lines indicate updates.${before.length>5||after.length>5?' The diagram shows up to five on each side. All direct connections are listed below.':''}`;
}
function trailOptions(){return {depth:Number($('depth').value),kind:$('kind').value,limit:config.maximumTrailNodes};}
function renderTrail(){if(!graph||!focus)return;const t=trail(graph,focus,trailOptions());$('trail-status').textContent=`${t.ids.length} connected records · ${t.edges.length} relationships${t.truncated?` · limited to ${config.maximumTrailNodes} records; narrow the relationship or depth`:''}${t.missing.length?` · ${t.missing.length} referenced records absent from this capture`:''}. Dates are publication months, not status-change dates.`;const records=t.ids.map(id=>graph.byId.get(id)).filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id);$('timeline').replaceChildren();for(const r of records){const item=el('div',undefined,'timeline-item'+(r.id===focus?' focus':'')),b=el('button',`RFC ${r.id} · ${r.title}`);b.addEventListener('click',()=>openResult(r.id));item.append(el('time',month(r.date)),b);const edges=t.edges.filter(e=>e.from===r.id).map(e=>`${e.type} RFC ${e.to}`);if(edges.length)item.append(el('p',edges.join(' · '),'edge-text'));$('timeline').append(item);}}
async function getCapture(entry){if(cache.has(entry.id))return cache.get(entry.id);if(!/^captures\/[0-9TZ-]+[a-f0-9]+\.json\.gz$/.test(entry.file))throw Error('Invalid capture path.');if(!globalThis.DecompressionStream)throw Error('This browser cannot open compressed captures. Use a current browser.');const bytes=await fetchBytes('./data/'+entry.file);const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');if(hash!==entry.sha256)throw Error('Capture update is incomplete. Reload in a moment.');const raw=await readBounded(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),30*1024*1024);const data=validateCapture(JSON.parse(new TextDecoder().decode(raw)));if(data.records.length!==entry.recordCount)throw Error('Capture count does not match its index.');cache.set(entry.id,data);return data;}
async function chooseCapture(){const sequence=++loading,entry=index.captures.find(x=>x.id===$('capture').value);$('status').textContent='Opening the selected capture…';try{const next=await getCapture(entry);if(sequence!==loading)return;capture=next;graph=buildGraph(capture.records);opts('status-filter',[...new Set(capture.records.map(r=>r.status))].sort());opts('stream',[...new Set(capture.records.map(r=>r.stream))].sort());$('summary').textContent=`${format(capture.records.length)} RFCs · captured ${stamp(capture.capturedAt)}`;$('capture-note').textContent=`Captured ${stamp(capture.capturedAt)}. Last successful source check: ${stamp(index.checkedAt)}. Checks with unchanged metadata keep the existing capture.`;const hash=location.hash.match(/^#rfc=(\d+)$/),desired=focus||(hash?Number(hash[1]):config.defaultRfc);focus=graph.byId.has(desired)?desired:capture.records.at(-1).id;renderReadingList();
try{
  mountUpdates(graph,capture,openReading);
  if(sequence===1 && ['#updates','#explore'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView();
}catch(error){$('updates').hidden=true;console.warn('Update comparison unavailable',error);}
if(sequence===1 && hashId()===focus)openReading(focus);else{search();renderRecord();}$('changes').replaceChildren();const position=index.captures.indexOf(entry),previous=index.captures[position+1];if(!previous){$('changes').append(el('p','This is the first retained capture. A later changed index will enable comparison.'));return;}const old=await getCapture(previous);if(sequence!==loading)return;const diff=compareCaptures(old,capture);$('changes').append(el('strong',`${diff.added.length} added · ${diff.changed.length} changed · ${diff.removed.length} absent`),el('p',`Compared with ${stamp(old.capturedAt)}.`));const ul=el('ul',undefined,'change-list');for(const change of diff.changed){const li=el('li'),b=el('button',`RFC ${change.id}: ${change.fields.join(', ')}`,'text-button');b.addEventListener('click',()=>openResult(change.id));li.append(b);ul.append(li);}for(const id of diff.added){const li=el('li'),b=el('button',`Added RFC ${id}`,'text-button');b.addEventListener('click',()=>openResult(id));li.append(b);ul.append(li);}for(const id of diff.removed)ul.append(el('li',`Absent from this index: RFC ${id}`));$('changes').append(ul);}catch(e){if(sequence===loading)$('status').textContent=e.message+(capture?' Your previous results remain available.':'');}}
$('filters').addEventListener('submit',event => {
  event.preventDefault();
  if (search() && filtered.length) openResult(filtered[0].id);
});
for (const anchor of document.querySelectorAll('.example a')) {
  anchor.addEventListener('click', event => {
    const id = Number(anchor.hash.slice(5));
    if (!graph?.byId.has(id) || event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    history.pushState(null, '', anchor.href);
    openReading(id);
  });
}
for(const id of ['query','from','to'])$(id).addEventListener('input',search);for(const id of ['status-filter','stream','sort'])$(id).addEventListener('change',search);for(const id of ['depth','kind'])$(id).addEventListener('change',renderTrail);$('capture').addEventListener('change',chooseCapture);$('clear').addEventListener('click',()=>{for(const id of ['query','from','to','status-filter','stream'])$(id).value='';$('sort').value='newest';search();showPanel('query');});$('prev').addEventListener('click',()=>{page--;renderResults();$('results').scrollTop=0;showPanel('matches');});$('next').addEventListener('click',()=>{page++;renderResults();$('results').scrollTop=0;showPanel('matches');});$('save').addEventListener('click',()=>save(JSON.stringify(receipt(capture,graph,focus,trailOptions()),null,2),`rfc-${focus}-trail.json`));$('export').addEventListener('click',()=>save(csv(filtered),'rfc-trail-results.csv','text/csv;charset=utf-8'));
try{const bytes=await Promise.all([fetchBytes('./config.json',256*1024),fetchBytes('./data/index.json',256*1024)]);[config,index]=bytes.map(x=>JSON.parse(new TextDecoder().decode(x)));config.pageSize=Math.min(100,Math.max(1,Number(config.pageSize)||30));config.maximumTrailNodes=Math.min(300,Math.max(1,Number(config.maximumTrailNodes)||80));if(!Array.isArray(index.captures)||!index.captures.length)throw Error('No retained RFC capture is available.');for(const c of index.captures){const o=el('option',`${stamp(c.capturedAt)} · ${format(c.recordCount)} RFCs`);o.value=c.id;$('capture').append(o);}for(const p of config.presets||[]){if(typeof p.label!=='string'||typeof p.query!=='string')continue;const b=el('button',p.label);b.type='button';b.addEventListener('click',()=>{for(const id of ['from','to','status-filter','stream'])$(id).value='';$('query').value=p.query;search();if(p.rfc&&graph?.byId.has(p.rfc))select(p.rfc);});$('presets').append(b);}await chooseCapture();}catch(e){$('status').textContent=`The catalogue could not load: ${e.message}`;}
