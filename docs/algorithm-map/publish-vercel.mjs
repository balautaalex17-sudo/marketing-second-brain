// Publish only the generated graph artifacts. The access token is read from the
// current process environment and is never written to the site or deployment record.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const site=path.join(root,'site');
const token=process.env.SECOND_BRAIN_DEPLOY_TOKEN;
const teamId='team_EHpyc3l1lFc3onfRiBCuYjyC';
const projectName='second-brain-graph';
const recordPath=path.join(root,'vercel-publication.json');
const names=['second-brain-deep-map.svg','second-brain-deep-map.ro.svg','second-brain-graph.svg','SYSTEM-PROCESSES.md','EXECUTION-PROCESSES.md'];
const config={framework:null,buildCommand:'',installCommand:'',outputDirectory:'.',rewrites:[{source:'/second-brain-deep-map.html',destination:'/index.html'}]};

async function api(route,{method='GET',body,headers={},allowMissing=false}={}){
 const url=new URL(route,'https://api.vercel.com');url.searchParams.set('teamId',teamId);
 const response=await fetch(url,{method,headers:{Authorization:'Bearer '+token,...headers},body,signal:AbortSignal.timeout(60000)});
 const raw=await response.text();let result={};try{result=raw?JSON.parse(raw):{};}catch{}
 if(allowMissing&&response.status===404)return null;
 if(!response.ok)throw new Error(method+' '+url.pathname+' returned '+response.status+': '+(result.error?.message||response.statusText));
 return result;
}
function save(record){fs.writeFileSync(recordPath,JSON.stringify(record,null,2)+'\n');}

async function main(){
 if(!token)throw new Error('Set SECOND_BRAIN_DEPLOY_TOKEN for this process before publishing.');
 const html=fs.readFileSync(path.join(root,'second-brain-deep-map.html'),'utf8');
 const data=JSON.parse(html.match(/<script type="application\/json" id="atlas-data">([\s\S]*?)<\/script>/)[1]);
 if(data.processOrder?.length!==30||data.metadata.stepCount!==180||data.processOrder[0].number!==0)throw new Error('The numbered graph is incomplete.');
 const assets=[{file:'index.html',bytes:Buffer.from(html)},...names.map(file=>({file,bytes:fs.readFileSync(path.join(root,file))})),{file:'vercel.json',bytes:Buffer.from(JSON.stringify(config,null,2))}];
 for(const asset of assets){const text=asset.bytes.toString('utf8');if(text.includes(token)||/vcp_[A-Za-z0-9]{20,}/.test(text))throw new Error('Credential detected in '+asset.file);asset.sha=crypto.createHash('sha1').update(asset.bytes).digest('hex');}
 fs.mkdirSync(site,{recursive:true});for(const asset of assets)fs.writeFileSync(path.join(site,asset.file),asset.bytes);
 const teams=await api('/v2/teams');if(!teams.teams?.some(team=>team.id===teamId))throw new Error('The token cannot access the selected Nexus team.');
 console.log('Confirmed Nexus account. Prepared '+assets.length+' static files.');
 let project=await api('/v9/projects/'+projectName,{allowMissing:true});
 if(project){
  const prior=fs.existsSync(recordPath)?JSON.parse(fs.readFileSync(recordPath,'utf8')):null;
  if(!prior||prior.projectId!==project.id)throw new Error('A project with this name already exists without a matching local publication record.');
 }else{
  project=await api('/v11/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:projectName,framework:null,buildCommand:'',installCommand:'',outputDirectory:'.'})});
 }
 const record={teamId,projectId:project.id,projectName,createdAt:new Date().toISOString(),state:'PREPARED',files:assets.map(({file,bytes,sha})=>({file,sha,size:bytes.length}))};save(record);
 fs.mkdirSync(path.join(site,'.vercel'),{recursive:true});fs.writeFileSync(path.join(site,'.vercel','project.json'),JSON.stringify({projectId:project.id,orgId:teamId,projectName},null,2));
 for(const asset of assets){await api('/v2/files',{method:'POST',headers:{'Content-Type':'application/octet-stream','x-vercel-digest':asset.sha,'Content-Length':String(asset.bytes.length)},body:asset.bytes});console.log('Uploaded '+asset.file);}
 record.state='SUBMITTING';save(record);
 const deployment=await api('/v13/deployments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:projectName,project:project.id,target:'production',files:record.files,projectSettings:{framework:null,buildCommand:'',installCommand:'',outputDirectory:'.'},meta:{artifact:'numbered-second-brain-graph',artifactSha:assets[0].sha}})});
 record.deploymentId=deployment.id;record.url='https://'+deployment.url;record.state=deployment.readyState;save(record);
 console.log('Deployment submitted: '+record.url);
 let status=deployment;
 for(let poll=0;poll<40&&!['READY','ERROR','CANCELED'].includes(status.readyState);poll++){await new Promise(resolve=>setTimeout(resolve,3000));status=await api('/v13/deployments/'+deployment.id);}
 record.state=status.readyState;record.aliases=status.alias||[];record.checkedAt=new Date().toISOString();save(record);
 if(status.readyState!=='READY')throw new Error('Deployment state: '+status.readyState+(status.errorMessage?' · '+status.errorMessage:''));
 console.log(JSON.stringify({state:record.state,url:record.url,aliases:record.aliases,projectId:project.id,deploymentId:deployment.id}));
}
main().catch(error=>{console.error(String(error.message).replaceAll(token||'__no_token__','[redacted]'));process.exitCode=1;});
