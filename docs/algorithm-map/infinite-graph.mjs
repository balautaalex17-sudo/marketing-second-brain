// Compose the whole graph once. Navigation changes only camera transforms and visibility.
export function buildInfiniteGraph(data,renderGraphScene){
 const registry={},panels=[],t=data.translate||String;
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const wrap=(s,w,f)=>{const lines=[];let line='';for(const word of String(s).split(/\s+/)){if(line&&(line+' '+word).length>w/(f*.55)){lines.push(line);line=word;}else line+=(line?' ':'')+word;}if(line)lines.push(line);return lines;};
 function centeredText(x,y,lines,size,color){
  return '<text x="'+x+'" y="'+y+'" text-anchor="middle" font-family="Arial,sans-serif" font-size="'+size+'" fill="'+color+'">'+lines.map((line,i)=>'<tspan x="'+x+'" dy="'+(i?size*1.28:0)+'">'+esc(line)+'</tspan>').join('')+'</text>';
 }
 function cardLabel(n){
  let titleSize=n.body?21:22,bodySize=n.body?19:18,title,body,caption,total;
  for(let attempt=0;attempt<32;attempt++){
   title=wrap(t(n.title),n.w-36,titleSize);
   body=n.body?wrap(t(n.body),n.w-40,bodySize):[];
   caption=n.caption?wrap(t(n.caption),n.w-40,bodySize):[];
   total=title.length*titleSize*1.28+body.length*bodySize*1.28+caption.length*bodySize*1.28+(body.length?12:0)+(caption.length?5:0);
   if(total<=n.h-24)break;
   titleSize-=.4;bodySize-=.35;
  }
  const x=n.x+n.w/2;let y=n.y+(n.h-total)/2+titleSize;
  let html=centeredText(x,y,title,titleSize,'#f2f2f2');
  y+=title.length*titleSize*1.28+(body.length?12:0);
  if(body.length){html+=centeredText(x,y,body,bodySize,'#eee');y+=body.length*bodySize*1.28;}
  if(caption.length){y+=5;html+=centeredText(x,y,caption,bodySize,'#dedede');}
  return html;
 }
 function drawScene(id,transform){
  return renderGraphScene(data,id,n=>drawNode(n,id,transform));
 }
 function drawNode(n,parent,transform){
  const source=data.registry[n.target],owned=!!source&&source.parent===(parent||null)&&!registry[n.target];
  const expandable=owned&&(source.level<3||(source.level===3&&source.field==='rule'));
  const box={x:transform.x+n.x*transform.k,y:transform.y+n.y*transform.k,w:n.w*transform.k,h:n.h*transform.k};
  if(owned)registry[n.target]={...source,...box,title:n.title,body:n.body,unitScale:transform.k,children:[],expandable};
  let html='<g class="'+(expandable?'compound':owned?'rule-node':'reference-node')+'" '+(owned?'data-node="'+n.target+'"':'data-ref="'+n.target+'"')+' role="group" aria-label="'+esc(t(n.title))+'">';
  html+='<rect class="node-border" x="'+n.x+'" y="'+n.y+'" width="'+n.w+'" height="'+n.h+'" rx="10" fill="#333333" stroke="#484848" stroke-width="1.3"/>';
  html+='<g class="'+(expandable?'compound-label':'terminal-label')+'">'+cardLabel(n)+'</g>';
  if(expandable){
   const childBounds=renderGraphScene(data,n.target,()=> '').bounds;
   const pad=10,scale=Math.min((n.w-pad*2)/childBounds.w,(n.h-pad*2)/childBounds.h);
   const x=n.x+(n.w-childBounds.w*scale)/2-childBounds.x*scale,y=n.y+(n.h-childBounds.h*scale)/2-childBounds.y*scale;
   const childTransform={x:transform.x+x*transform.k,y:transform.y+y*transform.k,k:transform.k*scale};
   registry[n.target].contentBounds={x:childTransform.x+childBounds.x*childTransform.k,y:childTransform.y+childBounds.y*childTransform.k,w:childBounds.w*childTransform.k,h:childBounds.h*childTransform.k};
   registry[n.target].contentUnitScale=childTransform.k;
   panels.push({id:n.target,...box,parent:parent||null,level:source.level});
   const child=drawScene(n.target,childTransform);
   registry[n.target].children=Object.values(registry).filter(r=>r.parent===n.target).map(r=>r.id);
   // Marker definitions are identical; retain only the root definition.
   html+='<g class="compound-detail" data-content="'+n.target+'" transform="translate('+x+' '+y+') scale('+scale+')" aria-hidden="true" style="display:none;opacity:0;visibility:hidden">'+child.markup.replace(/^<defs>[\s\S]*?<\/defs>/,'')+'</g>';
  }
  return html+'</g>';
 }
 const scene=drawScene(null,{x:0,y:0,k:1});
 const missing=Object.keys(data.registry).filter(id=>!registry[id]);
 if(missing.length)throw new Error('Missing nested graph nodes: '+missing.join(', '));
 return {markup:scene.markup,registry,panels,bounds:scene.bounds};
}
