import {topics,smallSet,updateIndex,selection} from './updates-model.mjs';
const $=id=>document.getElementById(id);
const name=doc=>topics.get(doc.id)?.[0]??doc.title;
const url=id=>'https://www.rfc-editor.org/rfc/rfc'+id+'.html';
const format=n=>n.toLocaleString('en-CA');
const make=(tag,text)=>{
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=text;
  return e;
};

export function mountUpdates(graph,capture,inspect){
  const index=updateIndex(graph);
  const samples=smallSet.filter(id=>index.all.get(id)?.updates.length);
  const top=index.items.filter(r=>r.updates.length).slice(0,4).map(r=>r.doc.id);
  const first=selection(location.search,index);
  if(!top.length){$('updates').hidden=true;return;}
  $('oddities').disabled=!samples.length;
  $('edition-date').textContent=capture.capturedAt.slice(0,10)+' UTC';
  let selected,mode;
  function describe(id,requested){
    selected=id;
    const {doc,updates}=index.all.get(id);
    for(const item of $('post-list').children)item.setAttribute('aria-pressed',item.dataset.paper===String(id));
    $('post-title').textContent=doc.title;
    $('post-label').textContent='RFC '+doc.id+' · '+doc.date+' · '+doc.status;
    $('post-blurb').textContent=topics.get(id)?.[1]??'Choose a follow-up below to explore the changes made to this document.';
    $('post-original').href=url(id);
    $('post-open').textContent='Inspect RFC '+id;
    $('post-open').onclick=()=>inspect(id);
    const picker=$('sequel');
    picker.replaceChildren(...updates.map(r=>new Option(r.date+' · RFC '+r.id,r.id)));
    const focus=updates.find(r=>r.id===requested)??updates.find(r=>r.id===1876)??updates[0];
    picker.value=String(focus.id);
    const read=()=>{
      const item=updates.find(r=>r.id===Number(picker.value));
      $('sequel-note').textContent=item.title;
      $('sequel-open').textContent='Inspect RFC '+item.id;
      $('sequel-open').onclick=()=>inspect(item.id);
      $('sequel-text').href=url(item.id);
      $('post-share').href='?paper='+selected+'&update='+item.id+'#updates';
    };
    picker.onchange=read;
    read();
  }
  function switchTo(ids,id,requested){
    mode=ids===top?'leaders':'oddities';
    $('updates-title').textContent=mode==='leaders'?'Which rule got the most updates?':'Pigeon post got a sequel?';
    $('post-intro').textContent=mode==='leaders'?'The internet’s rules have a paper trail. Pick a document to see who added to it.':'In 1990, someone proposed sending internet packets by bird. The proposal was an April Fools’ joke. Its paper trail is real.';
    $('oddities').setAttribute('aria-pressed',mode==='oddities');
    $('leaders').setAttribute('aria-pressed',mode==='leaders');
    $('post-caption').textContent=mode==='leaders'?'Top four across '+format(index.items.length)+' RFCs · direct updates':'How many other documents directly updated each one?';
    const max=Math.max(...ids.map(n=>index.all.get(n).updates.length));
    const list=$('post-list');
    list.replaceChildren();
    for(const n of ids){
      const {doc,updates}=index.all.get(n);
      const button=make('button');
      button.type='button';
      button.dataset.paper=n;
      const track=make('span');
      track.className='post-track';
      const bar=make('i');
      bar.style.width=100*updates.length/max+'%';
      track.append(bar);
      const label=make('span',name(doc));
      label.append(make('small','RFC '+n+' · '+doc.date.slice(0,4)));
      button.append(label,make('strong',updates.length+' update'+(updates.length===1?'':'s')),track);
      button.onclick=()=>describe(n);
      list.append(button);
    }
    $('post-note').textContent=mode==='leaders'?'Explore the documents with the most update links in this edition. A replacement counts separately.':'The email row covers one document about formatting messages. It leaves out other rules for email delivery.';
    describe(ids.includes(id)?id:ids[0],requested);
  }
  $('oddities').onclick=()=>switchTo(samples);
  $('leaders').onclick=()=>switchTo(top);
  switchTo(top.includes(first)||!samples.length?top:samples,first,Number(new URLSearchParams(location.search).get('update')));
  $('updates').hidden=false;
}
