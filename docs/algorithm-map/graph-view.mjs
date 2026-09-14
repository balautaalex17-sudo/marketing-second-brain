export const stages=[
 {id:'flow-goal',number:1,title:'Set the goal',short:'Goal',summary:'Choose the outcome and constraints.',members:['D1'],next:'flow-context'},
 {id:'flow-context',number:2,title:'Build context',short:'Context',summary:'Join facts, knowledge and measurements.',members:['D2','D3'],next:'flow-diagnose'},
 {id:'flow-diagnose',number:3,title:'Diagnose problems and opportunities',short:'Diagnose',summary:'Compare explanations; research gaps.',members:['D4','K5'],next:'flow-select'},
 {id:'flow-select',number:4,title:'Choose useful work',short:'Choose',summary:'Synthesize options; explain the selection.',members:['D5','D6'],next:'flow-prepare'},
 {id:'flow-prepare',number:5,title:'Prepare the work',short:'Prepare',summary:'Design the test and creative variants.',members:['E1','E2'],next:'flow-approve'},
 {id:'flow-approve',number:6,title:'Approve & budget',short:'Approve',summary:'Check the exact version and spending limits.',members:['E3','E4'],next:'flow-execute'},
 {id:'flow-execute',number:7,title:'Execute & monitor',short:'Execute',summary:'Confirm delivery; monitor and verify stops.',members:['E5','E6'],next:'flow-measure'},
 {id:'flow-measure',number:8,title:'Measure outcomes',short:'Measure',summary:'Collect, normalize and check actual data.',members:['L1','L2','L3'],next:'flow-review'},
 {id:'flow-review',number:9,title:'Review the result',short:'Review',summary:'Assess the comparison and uncertainty.',members:['L4'],next:'flow-learn'},
 {id:'flow-learn',number:10,title:'Learn & decide again',short:'Learn',summary:'Review a candidate lesson; choose follow-up work.',members:['L5','L6'],next:'flow-context'},
 {id:'flow-knowledge',title:'Knowledge & history',short:'Evidence',summary:'Sources and private memory feed context.',members:['K1','K2','K3','K4','K6'],next:'flow-context',support:true},
 {id:'flow-governance',title:'Governance',short:'Controls',summary:'Privacy, evidence states and release controls apply throughout.',members:['G1','G2','G3','G4','G5','G6'],next:'system',support:true}
];

export const graphDictionary = {};
const copy=(en,ro)=>(graphDictionary[en]=ro,en);
export const graphCopy={
 coordinator:copy('Coordinator','Coordonator'),
 memory:copy('Retrieve memory','Recuperează memoria'),
 evidence:copy('Evidence bundle','Pachet de dovezi'),
 diagnose:copy('Diagnose','Diagnostichează'),
 research:copy('Research','Cercetează'),
 candidates:copy('Candidate work','Opțiuni de lucru'),
 rank:copy('Select and verify','Selectează și verifică'),
 design:copy('Design the experiment','Proiectează experimentul'),
 creative:copy('Create assets','Creează materialele'),
 approve:copy('Approve the exact version','Aprobă versiunea exactă'),
 budget:copy('Authorize the budget','Autorizează bugetul'),
 dispatch:copy('Dispatch and confirm','Trimite și confirmă'),
 monitor:copy('Monitor and verify stops','Monitorizează și verifică oprirea'),
 collect:copy('Collect measurements','Colectează măsurători'),
 normalize:copy('Normalize events and money','Normalizează evenimentele și banii'),
 freeze:copy('Check quality and freeze','Verifică datele și fixează versiunea'),
 review:copy('Interpret the result','Interpretează rezultatul'),
 lesson:copy('Propose a lesson','Propune o lecție'),
 next:copy('Choose the next cycle','Alege ciclul următor'),
 controls:copy('24–29 · Shared controls','24–29 · Controale comune'),
 knowledge:copy('19–23 · Knowledge and history','19–23 · Cunoștințe și istoric'),
 controlsBody:copy('Access, evidence states, audit and policy','Acces, stările dovezilor, audit și politici'),
 knowledgeBody:copy('Sources, business facts and past work','Surse, fapte despre afacere și istoric'),
 gap:copy('External evidence gap','Lipsesc dovezi externe'),
 sufficient:copy('Sufficient basis for a proposal','Dovezi suficiente pentru o propunere'),
 returned:copy('Findings enter evidence checks','Concluziile trec prin verificarea dovezilor'),
 permissioned:copy('Permitted evidence and reviewed learning','Dovezi permise și învățare verificată'),
 hold:copy('Hold and revise','Oprește și revizuiește'),
 holdBody:copy('Missing approval or invalid limits. Review the new version.','Lipsește aprobarea sau limitele sunt nevalide. Verifică versiunea nouă.'),
 reconcile:copy('Reconcile the original attempt','Clarifică încercarea originală'),
 reconcileBody:copy('Unknown delivery is not failure. Do not submit again without reconciliation.','Livrarea necunoscută nu înseamnă eșec. Nu retrimite înainte de clarificare.'),
 escalate:copy('Escalate an unconfirmed stop','Escaladează oprirea neconfirmată'),
 escalateBody:copy('Keep exposure visible until the provider confirms the actual state.','Păstrează riscul vizibil până când furnizorul confirmă starea reală.'),
 confirmed:copy('Confirmed outcome','Rezultat confirmat'),
 approved:copy('Approved version','Versiune aprobată'),
 notApproved:copy('Not approved','Neaprobat'),
 invalid:copy('Limits invalid','Limite nevalide'),
 unknown:copy('Unknown outcome','Rezultat necunoscut'),
 unconfirmed:copy('Stop unconfirmed','Oprire neconfirmată'),
 legend:copy('Solid: sequence or explicit branch. Dotted: shared evidence or controls.','Linie continuă: succesiune sau ramură explicită. Punctată: dovezi sau controale comune.'),
 proposed:copy('Local AI slice implemented; real model capability pending. Check each module status.','Flux AI local implementat; capabilitatea modelului real așteaptă verificare. Consultă starea fiecărui modul.'),
 steps:copy('Six steps. Zoom into any operation to see who performs it.','Șase pași. Mărește orice operație pentru a vedea cine o execută.'),
 input:copy('Input','Date de intrare'),
 operation:copy('Operation','Operație'),
 check:copy('Decision check','Verificarea condiției'),
 yes:copy('Yes · output','Da · rezultat'),
 no:copy('No · failure route','Nu · tratarea eșecului'),
 recipe:copy('Execution recipe','Pașii de execuție'),
 prepare:copy('Bind inputs and scope','Fixează datele și domeniul'),
 route:copy('Check route and limits','Verifică ruta și limitele'),
 validate:copy('Validate the result','Validează rezultatul'),
 deliver:copy('Return the checked output','Returnează rezultatul verificat'),
 stop:copy('Hold or recover','Oprește sau recuperează'),
 workerA:copy('Weaker agent 1','Agent mai ieftin 1'),
 workerB:copy('Weaker agent 2','Agent mai ieftin 2'),
 workerC:copy('Weaker agent 3','Agent mai ieftin 3'),
 lensA:copy('Evidence lens: propose an idea supported by the pinned sources. Keep assumptions explicit.','Perspectiva dovezilor: propune o idee susținută de sursele fixate. Menționează presupunerile.'),
 lensB:copy('Alternative lens: independently propose a different explanation or useful action.','Perspectiva alternativelor: propune independent o altă explicație sau acțiune utilă.'),
 lensC:copy('Failure lens: independently propose a test that can expose a mistaken assumption.','Perspectiva erorilor: propune independent un test care poate dezvălui o presupunere greșită.'),
 dedupe:copy('Code validates and deduplicates','Codul validează și elimină duplicatele'),
 dedupeBody:copy('Check format, evidence references and constraints. Preserve disagreements. Three similar answers are not three independent sources.','Verifică formatul, referințele și restricțiile. Păstrează dezacordurile. Trei răspunsuri similare nu sunt trei surse independente.'),
 ranker:copy('One stronger ranking agent','Un singur agent mai puternic ordonează'),
 rankerBody:copy('Compare evidence fit, testability, usefulness and risk. Choose a draft recommendation and explain disagreement. D6 still applies its fixed eligibility and scoring rules.','Compară susținerea, testabilitatea, utilitatea și riscul. Alege o recomandare preliminară și explică dezacordul. D6 aplică în continuare regulile fixe de eligibilitate și calcul.'),
 independent:copy('Same evidence. Independent answers.','Aceleași dovezi. Răspunsuri independente.'),
 valid:copy('Checks pass','Verificările trec'),
 failure:copy('Checks fail','Verificările eșuează'),
 finalCheck:copy('Code checks the ranking output','Codul verifică rezultatul ordonării'),
 finalCheckBody:copy('Keep the original candidate IDs, evidence and uncertainty. Reject unsupported changes. A recommendation grants no approval, spending or publishing authority.','Păstrează identificatorii candidaților, dovezile și incertitudinea. Respinge schimbările nesusținute. O recomandare nu acordă drept de aprobare, cheltuire sau publicare.')
};
export const operationParts = mode => mode==='consensus'
 ? ['prepare','route','worker-a','worker-b','worker-c','dedupe','ranker','validate','deliver','hold']
 : ['prepare','route','work','validate','deliver','hold'];

Object.assign(graphDictionary,{
 'YES':'DA','NO':'NU',
 'Second Brain':'Second Brain',
 'Second Brain · AI execution graph':'Second Brain · Graful execuției AI',
 'Execution':'Execuție','Start':'Început','Fit all':'Tot graful',
 '30 modules · 180 steps · 180 execution recipes':'30 de module · 180 de pași · 180 de rețete de execuție',
 'Proposed AI architecture · source status inside each module':'Arhitectură AI propusă · starea surselor în fiecare modul',
 'Who performs this':'Cine execută','Model routing':'Alegerea modelului',
 'Task instructions':'Instrucțiunile sarcinii','Output contract':'Formatul și cerințele rezultatului',
 'Verification':'Verificare','Failure and recovery':'Eșec și recuperare',
 'AI role in this module':'Rolul AI în acest modul','Permitted tools':'Instrumente permise',
 'Authority boundary':'Limitele autorității','Cost and stopping rules':'Costuri și reguli de oprire',
 'AI implementation status':'Starea implementării AI',
 'Proposed execution recipe. This graph does not run agents, publish content or spend money.':'Rețetă de execuție propusă. Acest graf nu rulează agenți, nu publică și nu cheltuie bani.',
 'The whole decision loop':'Întregul ciclu decizional',
 'Scroll or pinch into a box to reveal its graph. Every operation contains an execution recipe. Drag to pan. Use Start for the readable opening view or Fit all for the complete map.':'Mărește o casetă cu rotița sau cu două degete pentru a dezvălui graful. Fiecare operație conține o rețetă de execuție. Trage pentru deplasare. Început arată prima vedere lizibilă; Tot graful arată harta completă.',
 'Proposed AI architecture. Existing source implementation status is preserved in each module.':'Arhitectură AI propusă. Starea implementării existente în surse este păstrată în fiecare modul.',
 'Open the execution recipe':'Deschide rețeta de execuție',
 'See the complete execution recipe':'Vezi rețeta completă de execuție',
 'Operation detail':'Detaliul operației',
 'Blocked before work':'Blocat înainte de execuție',
 'yes · output':'da · rezultat','no · failure route':'nu · tratarea eșecului','operation':'operație'
});

export function renderGraphScene(data,selected,nodeRenderer=null){
 const t=data.translate||String,parts=[],nodes=[],edges=[];
 const moduleMap=new Map(data.modules.map(m=>[m.id,m]));
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const wrap=(s,w,f)=>{const out=[];let line='';for(const word of String(s).split(/\s+/)){if(line&&(line+' '+word).length>w/(f*.54)){out.push(line);line=word;}else line+=(line?' ':'')+word;}if(line)out.push(line);return out;};
 const text=(x,y,s,size=19,w=1000,color='#eee',anchor='middle')=>{
  const lines=wrap(t(s),w,size);
  parts.push('<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" text-anchor="'+anchor+'">'+lines.map((v,i)=>'<tspan x="'+x+'" dy="'+(i?size*1.35:0)+'">'+esc(v)+'</tspan>').join('')+'</text>');
 };
 function edge(from,to,d,kind='flow',label='',at){
  edges.push({from,to,kind});
  parts.push('<g class="graph-edge '+kind+'" data-from="'+from+'" data-to="'+to+'"><path d="'+d+'" fill="none" stroke="#999" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" '+(kind==='support'?'stroke-dasharray="2 4" ':'')+'marker-end="url(#flow-arrow)"/>');
  if(label&&at){parts.push('<g class="edge-label">');const lines=wrap(t(label),at[2]||240,18),ww=at[2]||240;parts.push('<rect x="'+(at[0]-ww/2)+'" y="'+(at[1]-18)+'" width="'+ww+'" height="'+(lines.length*24)+'" fill="#181818"/>');text(at[0],at[1],label,18,ww);parts.push('</g>');}
  parts.push('</g>');
 }
 function node(n){
  nodes.push(n);
  if(nodeRenderer){parts.push(nodeRenderer(n));return;}
  parts.push('<g class="graph-node"><rect x="'+n.x+'" y="'+n.y+'" width="'+n.w+'" height="'+n.h+'" rx="10" fill="#333" stroke="#484848"/>');
  const heading=wrap(t(n.title),n.w-26,20),caption=n.caption?wrap(t(n.caption),n.w-26,18):[];
  const all=heading.length*25+caption.length*23;
  text(n.x+n.w/2,n.y+(n.h-all)/2+20,n.title,20,n.w-26);
  if(n.caption)text(n.x+n.w/2,n.y+(n.h-all)/2+20+heading.length*25,n.caption,18,n.w-26);
  parts.push('</g>');
 }
 parts.push('<defs><marker id="flow-arrow" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L9 4.5 L0 9 Z" fill="#aaa"/></marker></defs>');
 let bounds,kind;
 if(!selected){
  kind='system';bounds={x:0,y:0,w:1240,h:3630};
  const c={D1:[430,30,250,80],D2:[430,185,250,80],D3:[125,345,260,80],D4:[125,490,260,80],K5:[55,700,270,90],D5:[445,700,280,100],D6:[455,920,260,90]};
  const main=['D6','E1','E2','E3','E4','E5','E6','L1','L2','L3','L4','L5','L6'];
  const yy=[920,1110,1310,1520,1720,1940,2170,2420,2610,2800,3000,3200,3400];
  main.forEach((id,i)=>{if(!c[id])c[id]=[455,yy[i],260,90];});
  edge('D1','D2','M555 110 V182');
  edge('D2','D3','M430 245 L255 300 V342');
  edge('D3','D4','M255 425 V487');
  edge('D4','K5','M190 570 L190 697','flow',graphCopy.gap,[158,639,260]);
  edge('D4','D5','M385 553 L585 630 V697','flow',graphCopy.sufficient,[550,625,265]);
  edge('K5','D3','M325 748 L790 650 Q805 648 805 625 V420 Q805 405 790 404 L388 391','flow',graphCopy.returned,[805,527,255]);
  edge('D5','D6','M585 800 V917');
  main.slice(0,-1).forEach((id,i)=>{const a=c[id],b=c[main[i+1]];edge(id,main[i+1],'M585 '+(a[1]+a[3])+' V'+(b[1]-3),'flow',id==='E3'?graphCopy.approved:id==='E5'?graphCopy.confirmed:'',id==='E3'||id==='E5'?[585,(a[1]+a[3]+b[1])/2,230]:undefined);});
  edge('flow-knowledge','D2','M150 1000 H24 V290 Q24 225 90 225 H427','support');
  edge('L6','D2','M715 3445 H870 V300 Q870 290 856 286 L683 225','flow',graphCopy.permissioned,[870,2888,250]);
  edge('flow-governance','D3','M958 245 L390 374','support');
  edge('flow-governance','D6','M1015 275 V863 Q1015 880 998 885 L718 960','support');
  edge('flow-governance','E3','M1070 275 V1545 H718','support');
  edge('flow-governance','E4','M1120 275 V1765 H718','support');
  edge('flow-governance','L5','M1190 275 V3245 H718','support');
  edge('E3','hold-plan','M455 1565 H317','flow',graphCopy.notApproved,[370,1543,165]);
  edge('E4','hold-plan','M455 1765 H335 V1620 H317','flow',graphCopy.invalid,[352,1737,150]);
  edge('hold-plan','E1','M55 1565 H15 V1155 H452','flow');
  edge('E5','reconcile','M715 1985 H928','flow',graphCopy.unknown,[820,1963,190]);
  edge('E6','escalate','M715 2215 H928','flow',graphCopy.unconfirmed,[825,2191,200]);
  for(const [id,[x,y,w,h]]of Object.entries(c)){const m=moduleMap.get(id);node({target:id,x,y,w,h,title:m.label,caption:m.ai.owner});}
  node({target:'flow-governance',x:925,y:160,w:285,h:115,title:graphCopy.controls,caption:graphCopy.controlsBody});
  node({target:'flow-knowledge',x:35,y:1000,w:275,h:125,title:graphCopy.knowledge,caption:graphCopy.knowledgeBody});
  node({target:'hold-plan',x:55,y:1515,w:260,h:110,title:graphCopy.hold,caption:graphCopy.holdBody});
  node({target:'reconcile',x:930,y:1925,w:280,h:140,title:graphCopy.reconcile,caption:graphCopy.reconcileBody});
  node({target:'escalate',x:930,y:2160,w:280,h:130,title:graphCopy.escalate,caption:graphCopy.escalateBody});
  text(620,3565,graphCopy.legend,17,1160,'#bbb');
 }else if(selected==='flow-knowledge'||selected==='flow-governance'){
  kind='stage';const group=data.stages.find(s=>s.id===selected),count=group.members.length;
  bounds={x:0,y:0,w:1040,h:290+count*180};
  const publicGroup=data.processGroups.find(g=>g.id===(selected==='flow-knowledge'?'knowledge':'controls'));
  text(520,70,publicGroup.title,30,960);text(520,125,publicGroup.subtitle,19,960,'#bbb');
  group.members.forEach((id,i)=>{const m=moduleMap.get(id);edge(id,'shared-scope','M185 '+(285+i*180)+' H105','support');node({target:id,x:185,y:220+i*180,w:670,h:130,title:m.label,caption:m.ai.owner});});
  parts.push('<path d="M105 285 V'+(285+(count-1)*180)+'" fill="none" stroke="#999" stroke-width="1.3" stroke-dasharray="2 4"/>');
 }else if(moduleMap.has(selected)){
  kind='module';const m=moduleMap.get(selected);bounds={x:0,y:0,w:1230,h:1570};
  text(615,65,m.label,31,1110);text(615,115,m.purpose,19,1090,'#ccc');
  text(615,172,m.status,17,1090,'#aaa');
  for(let i=0;i<5;i++)edge(m.id+'.'+(i+1),m.id+'.'+(i+2),'M615 '+(260+i*190+130)+' V'+(260+(i+1)*190-3));
  m.steps.forEach((s,i)=>node({target:m.id+'.'+(i+1),x:260,y:260+i*190,w:710,h:130,title:m.number+'.'+(i+1)+' · '+s.title,caption:s.ai.owner}));
  text(615,1460,graphCopy.steps,19,1100,'#bbb');text(615,1520,graphCopy.proposed,16,1100,'#aaa');
 }else{
  const n=data.registry[selected],m=moduleMap.get(n.module),s=m.steps[n.index];
  if(n.level===2){
   kind='step';bounds={x:0,y:0,w:1150,h:1310};
   text(575,55,m.number+'.'+(n.index+1)+' · '+s.title,28,1080);text(575,105,s.ai.owner,20,1080,'#ccc');
   const boxes=[['input',graphCopy.input,390,180,370,185],['rule',graphCopy.operation,390,455,370,255],['check',graphCopy.check,390,800,370,190],['pass',graphCopy.yes,30,1080,500,190],['fail',graphCopy.no,620,1080,500,190]];
   edge(selected+'.input',selected+'.rule','M575 365 V452');
   edge(selected+'.rule',selected+'.check','M575 710 V797');
   edge(selected+'.check',selected+'.pass','M450 990 V1030 H280 V1077','flow','YES',[343,1030,80]);
   edge(selected+'.check',selected+'.fail','M700 990 V1030 H870 V1077','flow','NO',[820,1030,80]);
   boxes.forEach(([field,title,x,y,w,h])=>node({target:selected+'.'+field,x,y,w,h,title,body:s[field],caption:field==='rule'?s.ai.owner:undefined}));
  }else{
   kind='recipe';const a=s.ai,isConsensus=a.mode==='consensus',base=selected;
   bounds={x:0,y:0,w:1540,h:isConsensus?2360:1760};
   text(770,55,graphCopy.recipe+' · '+m.number+'.'+(n.index+1),28,1460);
   text(770,105,s.title,24,1410,'#ddd');text(770,153,graphCopy.proposed,17,1410,'#aaa');
   const add=(id,title,body,x,y,w,h)=>node({target:base+'.'+id,x,y,w,h,title,body});
   add('prepare',graphCopy.prepare,s.input,470,230,600,180);
   add('route',graphCopy.route,a.route,470,500,600,205);
   edge(base+'.prepare',base+'.route','M770 410 V497');
   if(isConsensus){
    text(770,780,graphCopy.independent,20,1450,'#ccc');
    const lenses=[['worker-a',graphCopy.workerA,graphCopy.lensA,35],['worker-b',graphCopy.workerB,graphCopy.lensB,585],['worker-c',graphCopy.workerC,graphCopy.lensC,1135]];
    for(const [id,title,body,x]of lenses){edge(base+'.route',base+'.'+id,'M770 705 V825 H'+(x+185)+' V867');add(id,title,t(s.rule)+' '+t(body),x,870,370,205);edge(base+'.'+id,base+'.dedupe','M'+(x+185)+' 1075 V1130 H770 V1187');}
    add('dedupe',graphCopy.dedupe,graphCopy.dedupeBody,470,1190,600,180);
    edge(base+'.dedupe',base+'.ranker','M770 1370 V1457');
    add('ranker',graphCopy.ranker,graphCopy.rankerBody,470,1460,600,220);
    edge(base+'.ranker',base+'.validate','M770 1680 V1767');
    add('validate',graphCopy.finalCheck,graphCopy.finalCheckBody,470,1770,600,190);
    edge(base+'.validate',base+'.deliver','M600 1960 V2015 H365 V2067','flow',graphCopy.valid,[440,2017,230]);
    edge(base+'.validate',base+'.hold','M930 1960 V2015 H1195 V2067','flow',graphCopy.failure,[1100,2017,230]);
    add('deliver',graphCopy.deliver,s.pass,70,2070,590,190);
    add('hold',graphCopy.stop,t(s.fail)+' '+t(a.recovery),880,2070,590,235);
    edge(base+'.route',base+'.hold','M1070 602 H1515 V2187 H1473','flow','Blocked before work',[1330,600,275]);
    edge(base+'.dedupe',base+'.hold','M1070 1280 H1515 V2165 H1473','support');
   }else{
    add('work',a.owner,s.rule,470,805,600,245);
    edge(base+'.route',base+'.work','M770 705 V802');
    add('validate',graphCopy.validate,s.check,470,1150,600,190);
    edge(base+'.work',base+'.validate','M770 1050 V1147');
    edge(base+'.validate',base+'.deliver','M600 1340 V1400 H365 V1477','flow',graphCopy.valid,[440,1401,230]);
    edge(base+'.validate',base+'.hold','M930 1340 V1400 H1195 V1477','flow',graphCopy.failure,[1100,1401,230]);
    add('deliver',graphCopy.deliver,s.pass,70,1480,590,190);
    add('hold',graphCopy.stop,t(s.fail)+' '+t(a.recovery),880,1480,590,235);
    edge(base+'.route',base+'.hold','M1070 602 H1515 V1597 H1473','flow','Blocked before work',[1330,600,275]);
   }
  }
 }
 return {kind,bounds,nodes,edges,markup:parts.join('\n')};
}
