import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {modules as originalModules,lanes,glossary} from './deep-data.mjs';
import {stages,renderGraphScene,graphDictionary,operationParts} from './graph-view.mjs';
import {buildInfiniteGraph} from './infinite-graph.mjs';
import {getRomanianDictionary,translateText} from './romanian.mjs';
import {attachAiPolicy,aiDictionary} from './ai-policy.mjs';
import {updateJudgmentPolicy,judgmentDictionary} from './judgment-update.mjs';
import {processOrder,processGroups,orderDictionary,presentText,publicNodeId} from './system-order.mjs';
const dir=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(dir,'../..');
const modules=updateJudgmentPolicy(attachAiPolicy(originalModules)),registry={};
if(processOrder.length!==30||new Set(processOrder.map(p=>p.id)).size!==30||processOrder.some((p,i)=>p.number!==i||!modules.some(m=>m.id===p.id)))throw new Error('Process numbering must cover every source module exactly once');
for(const m of modules){const p=processOrder.find(p=>p.id===m.id);m.number=p.number;m.displayTitle=p.title;m.label=p.number+' · '+p.title;}
const fields={input:'Input',rule:'Operation',check:'Decision check',pass:'Yes · output',fail:'No · failure route'};
const sourceFiles=[...new Set(modules.flatMap(m=>m.sources))];
for(const source of sourceFiles)if(!fs.existsSync(path.join(repo,source)))throw new Error('Missing source: '+source);
for(const stage of stages.filter(s=>s.support))registry[stage.id]={...stage,level:0,kind:'stage',parent:null};
for(const m of modules){
 const support=stages.find(s=>s.support&&s.members.includes(m.id));
 registry[m.id]={id:m.id,title:m.title,module:m.id,level:1,parent:support?.id||null};
 m.steps.forEach((s,index)=>{
  const id=m.id+'.'+(index+1);
  registry[id]={id,title:s.title,module:m.id,index,level:2,parent:m.id};
  for(const [field,title]of Object.entries(fields)){
   const fieldId=id+'.'+field;
   registry[fieldId]={id:fieldId,title,field,module:m.id,index,level:3,parent:id};
   if(field==='rule')for(const part of operationParts(s.ai.mode)){
    const partId=fieldId+'.'+part;
    registry[partId]={id:partId,title:part,module:m.id,index,field,part,level:4,parent:fieldId};
   }
  }
 });
}
const navigationAliases=Object.fromEntries(stages.filter(s=>!s.support).map(s=>[s.id,s.members[0]]));
const publicIds=Object.fromEntries(Object.keys(registry).map(id=>[id,publicNodeId(id,processOrder)]));
if(new Set(Object.values(publicIds)).size!==Object.keys(registry).length)throw new Error('Public node IDs must be unique');
for(const [id,publicId]of Object.entries(publicIds))navigationAliases[publicId]=id;
const metadata={moduleCount:modules.length,stepCount:modules.reduce((n,m)=>n+m.steps.length,0),leafCount:Object.values(registry).filter(n=>n.level===3).length,recipeCount:180,recipeNodeCount:Object.values(registry).filter(n=>n.level===4).length,consensusStepCount:modules.flatMap(m=>m.steps).filter(s=>s.ai.mode==='consensus').length};
if(metadata.moduleCount!==30||metadata.stepCount!==180||metadata.leafCount!==900)throw new Error('Original coverage changed');
for(let i=0;i<modules.length;i++)for(let j=0;j<6;j++)for(const key of ['title','input','rule','check','pass','fail'])if(modules[i].steps[j][key]!==originalModules[i].steps[j][key])throw new Error('Authored field changed');
const data={modules,lanes,glossary,registry,metadata,stages,navigationAliases,processOrder,processGroups,publicIds};
const baseDictionary=getRomanianDictionary(data);
const romanian={...baseDictionary,...graphDictionary,...aiDictionary,...orderDictionary,...judgmentDictionary};
const englishData={...data,translate:value=>presentText(value,processOrder)};
const english=buildInfiniteGraph(englishData,renderGraphScene);
const ro=buildInfiniteGraph({...data,translate:value=>presentText(translateText(value,romanian),processOrder,'ro')},renderGraphScene);
// Only composed bodies differ in the registry. Ordinary bodies already have dictionary entries.
for(const [id,n]of Object.entries(english.registry))if(n.body&&ro.registry[id]?.body&&n.body!==ro.registry[id].body)romanian[n.body]=ro.registry[id].body;
if(JSON.stringify(english.panels)!==JSON.stringify(ro.panels))throw new Error('Language camera coordinates differ');
const allowedTargets=new Set([...Object.keys(registry),'hold-plan','reconcile','escalate','shared-scope']);
for(const id of [null,...english.panels.map(p=>p.id)]){const scene=renderGraphScene(englishData,id);for(const edge of scene.edges)for(const end of [edge.from,edge.to])if(!allowedTargets.has(end))throw new Error('Broken graph connection: '+end);}
for(const m of modules)for(const id of m.links)if(!modules.some(target=>target.id===id))throw new Error('Broken related-process link: '+id);
const manifest={...metadata,width:english.bounds.w,height:english.bounds.h,graphCount:english.panels.length+1,nodeCount:Object.keys(english.registry).length,processOrder,sourceFiles,aiStatus:'LOCAL_SLICE_IMPLEMENTED_LIVE_MODEL_PENDING',designDecision:'design-proposals/decision.md',generatedAt:new Date().toISOString()};
const result={...data,romanian,romanianScene:ro.markup,registry:english.registry,panels:english.panels,bounds:english.bounds,metadata:manifest};
const styles='text{font-family:Arial,sans-serif}.compound-label{display:none}.compound>.node-border{fill:none;stroke:none}.compound-detail{display:inline!important;opacity:1!important;visibility:visible!important}';
function vector(markup,lang,full=true){
 return '<svg xmlns="http://www.w3.org/2000/svg" lang="'+lang+'" viewBox="0 0 '+english.bounds.w+' '+english.bounds.h+'" width="'+english.bounds.w+'" height="'+english.bounds.h+'" role="img" aria-label="Second Brain AI responsibility graph"><style>'+ (full?styles:'text{font-family:Arial,sans-serif}')+'</style><rect width="100%" height="100%" fill="#181818"/>'+markup+'</svg>';
}
fs.writeFileSync(path.join(dir,'second-brain-deep-map.svg'),vector(english.markup,'en'));
fs.writeFileSync(path.join(dir,'second-brain-deep-map.ro.svg'),vector(ro.markup,'ro'));
const overview=buildInfiniteGraph({...englishData,registry:{}},renderGraphScene);
fs.writeFileSync(path.join(dir,'second-brain-graph.svg'),vector(overview.markup,'en',false));
const template=fs.readFileSync(path.join(dir,'deep-map.template.html'),'utf8');
fs.writeFileSync(path.join(dir,'second-brain-deep-map.html'),template.replace('__ATLAS_SCENE__',english.markup).replace('__ATLAS_DATA__',JSON.stringify(result).replaceAll('<','\\u003c')).replace('__TRANSLATE_TEXT__',translateText.toString()).replace('__PRESENT_TEXT__',presentText.toString()));
fs.writeFileSync(path.join(dir,'deep-map-manifest.json'),JSON.stringify(manifest,null,2));
const lines=['# Execution processes','','The six execution modules contain 36 steps. AI assignments and implementation limits are shown per module; model and hosted runtime verification remain separate.',''];
for(const m of modules.filter(m=>m.id.startsWith('E'))){lines.push('## '+m.label,'',m.purpose,'','Source status: '+m.status,'','| Step | Process | Proposed performer |','| --- | --- | --- |');m.steps.forEach((s,i)=>lines.push('| '+m.number+'.'+(i+1)+' | '+s.title+' | '+s.ai.owner+' |'));lines.push('');}
fs.writeFileSync(path.join(dir,'EXECUTION-PROCESSES.md'),lines.join('\n'));
const systemLines=['# The whole system, from 0','','Numbers identify processes. Follow the graph arrows for sequence and conditions. Process 4 is conditional research. Processes 19–29 provide knowledge and controls throughout the cycle.','','AI responsibility and implementation status are shown per module. The local judgment slice has passed software and disposable database checks; real model capability remains pending.',''];
for(const group of processGroups){systemLines.push('## '+group.title,'',group.subtitle,'');for(const id of group.members){const m=modules.find(m=>m.id===id);systemLines.push('### '+m.label,'',m.purpose,'','[Open this process](second-brain-deep-map.html#'+m.number+')','','Source status: '+m.status,'','| Step | Process | Proposed performer |','| --- | --- | --- |');m.steps.forEach((s,i)=>systemLines.push('| '+m.number+'.'+(i+1)+' | '+s.title+' | '+s.ai.owner+' |'));systemLines.push('');}}
fs.writeFileSync(path.join(dir,'SYSTEM-PROCESSES.md'),systemLines.join('\n'));
console.log(JSON.stringify(manifest));
