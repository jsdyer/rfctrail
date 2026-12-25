// The index is the source of the relationships. These are only reading prompts.
export const topics = new Map([
  [1149, ['Carrier pigeons','The bird carried a paper message on its leg. One sequel added delivery options. Another adapted the idea for IPv6, the newer internet addressing system.']],
  [5322, ['Email format','This document describes the pieces of an email, including its headers. Its follow-up lets groups appear in the From and Sender fields.']],
  [2324, ['A coffee pot','Another April Fools’ proposal gave a coffee pot web commands. Its follow-up took on the needs of tea drinkers.']],
  [1035, ['Domain names','What happens when you type coolcode.ca? This 1987 document describes how computers look up names. One follow-up even gives them a way to store latitude and longitude.']],
  [1034, ['How DNS works','This companion to RFC 1035 explains the ideas behind the Domain Name System. The two documents can share an update.']],
  [3261, ['Internet calls','This document describes how software can set up a call. Its follow-ups cover topics from identifying a caller to handling messages.']],
  [2026, ['Making standards','Even the process for making internet standards has rules of its own.']],
]);
export const smallSet=[1149,5322,2324];
export function updateIndex(graph) {
  // Count each published updating document once per target, even when
  // both the forward and inverse declarations appear in the source XML.
  const byTarget=new Map();
  for(const {from,to,type} of graph.edges){
    if(type!=='updates'||from===to||!graph.byId.has(from)||!graph.byId.has(to))continue;
    if(!byTarget.has(to))byTarget.set(to,new Set());
    byTarget.get(to).add(from);
  }
  const items=[...graph.byId.values()].map(doc=>({
    doc,
    updates:[...(byTarget.get(doc.id)??[])].map(id=>graph.byId.get(id))
      .sort((a,b)=>a.date.localeCompare(b.date)||a.id-b.id)
  })).sort((a,b)=>b.updates.length-a.updates.length||a.doc.id-b.doc.id);
  return {items,all:new Map(items.map(row=>[row.doc.id,row]))};
}

export function selection(query,index) {
  const params=new URLSearchParams(query);
  const raw=params.get('paper');
  const paper=/^[1-9][0-9]{0,5}$/.test(raw)?Number(raw):0;
  if(index.all.has(paper))return paper;
  return index.all.has(1149)?1149:index.items[0]?.doc.id;
}
