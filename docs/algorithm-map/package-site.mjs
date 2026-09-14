// Package the standalone atlas for hosts with a 3 MB per-file upload limit.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const site=path.join(root,'site');
const html=fs.readFileSync(path.join(root,'second-brain-deep-map.html'),'utf8');
const embedded=html.match(/<script type="application\/json" id="atlas-data">([\s\S]*?)<\/script>/);
if(!embedded)throw new Error('The standalone atlas data is missing.');
const raw=embedded[1],data=JSON.parse(raw);
if(data.processOrder?.length!==30||data.metadata?.stepCount!==180)
  throw new Error('The source graph is incomplete.');

const assets=[];
const dataNames=[];
let offset=0;
while(offset<raw.length){
  let length=Math.min(750000,raw.length-offset),script;
  for(;;){
    const literal=JSON.stringify(raw.slice(offset,offset+length))
      .replaceAll('<','\\u003c').replaceAll('\u2028','\\u2028').replaceAll('\u2029','\\u2029');
    script=`(window.__secondBrainAtlasParts??=[]).push(${literal});\n`;
    if(Buffer.byteLength(script,'utf8')<2500000)break;
    length=Math.floor(length/2);
    if(!length)throw new Error('Cannot package a data chunk within the hosting limit.');
  }
  const file=`atlas-data-${String(dataNames.length+1).padStart(2,'0')}.js`;
  dataNames.push(file);assets.push({file,bytes:Buffer.from(script)});offset+=length;
}
const loader=[
  '<script type="application/json" id="atlas-data"></script>',
  ...dataNames.map(file=>`<script src="./${file}"></script>`),
  '<script>if(!window.__secondBrainAtlasParts)throw new Error("Graph data did not load. Please reload.");document.getElementById("atlas-data").textContent=window.__secondBrainAtlasParts.join("");delete window.__secondBrainAtlasParts;</script>'
].join('\n');
assets.unshift({file:'index.html',bytes:Buffer.from(html.replace(embedded[0],()=>loader))});
for(const file of ['second-brain-deep-map.svg','second-brain-deep-map.ro.svg','second-brain-graph.svg','SYSTEM-PROCESSES.md','EXECUTION-PROCESSES.md']){
  let bytes=fs.readFileSync(path.join(root,file));
  if(file.endsWith('.md'))bytes=Buffer.from(bytes.toString('utf8').replaceAll('second-brain-deep-map.html#','index.html#'));
  assets.push({file,bytes});
}
assets.push({file:'vercel.json',bytes:Buffer.from(JSON.stringify({framework:null,buildCommand:'',installCommand:'',outputDirectory:'.',rewrites:[{source:'/second-brain-deep-map.html',destination:'/index.html'}]},null,2))});
if(assets.some(asset=>asset.bytes.length>=3000000))throw new Error('A packaged asset exceeds the upload limit.');

// Reconstruct without a browser and require exact source bytes before publishing.
const reconstructed=assets.filter(asset=>dataNames.includes(asset.file)).map(asset=>{
  const value=asset.bytes.toString('utf8').match(/\.push\(([\s\S]*)\);\n$/)?.[1];
  if(!value)throw new Error('Invalid packaged data chunk.');
  return JSON.parse(value);
}).join('');
if(reconstructed!==raw)throw new Error('Packaged graph data differs from the standalone source.');
fs.mkdirSync(site,{recursive:true});
for(const asset of assets)fs.writeFileSync(path.join(site,asset.file),asset.bytes);
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const manifest={
  packagedAt:new Date().toISOString(),source:'second-brain-deep-map.html',
  sourceHtmlSha256:sha(Buffer.from(html)),sourceDataSha256:sha(Buffer.from(raw)),
  reconstruction:'exact',dataChunks:dataNames.length,
  files:assets.map(({file,bytes})=>({file,bytes:bytes.length,sha256:sha(bytes)}))
};
fs.writeFileSync(path.join(root,'site-package-verification.json'),JSON.stringify(manifest,null,2)+'\n');

// The connector also limits total upload size to 4 MB. Serve the exact same
// resources as precompressed static files, with explicit browser decoding headers.
const upload=path.join(root,'upload');
const compressed=[];
const headers=[],rewrites=[];
for(const asset of assets.filter(asset=>asset.file!=='vercel.json')){
  const bytes=zlib.gzipSync(asset.bytes,{level:9});
  if(!zlib.gunzipSync(bytes).equals(asset.bytes))throw new Error('Compression changed an asset.');
  const file=asset.file+'.gz';
  const mime=asset.file.endsWith('.html')?'text/html; charset=utf-8':asset.file.endsWith('.js')?'application/javascript; charset=utf-8':asset.file.endsWith('.svg')?'image/svg+xml; charset=utf-8':'text/plain; charset=utf-8';
  const routes=['/'+asset.file,'/'+file];
  if(asset.file==='index.html')routes.push('/','/second-brain-deep-map.html');
  for(const source of routes){
    headers.push({source,headers:[{key:'Content-Encoding',value:'gzip'},{key:'Content-Type',value:mime},{key:'Cache-Control',value:'public, max-age=0, must-revalidate, no-transform'}]});
    if(source!=='/'+file)rewrites.push({source,destination:'/'+file});
  }
  compressed.push({file,bytes,uncompressedFile:asset.file,uncompressedSha256:sha(asset.bytes)});
}
compressed.push({file:'vercel.json',bytes:Buffer.from(JSON.stringify({framework:null,buildCommand:'',installCommand:'',outputDirectory:'.',headers,rewrites},null,2))});
const encodedUploadBytes=compressed.reduce((sum,asset)=>sum+4*Math.ceil(asset.bytes.length/3),0);
if(encodedUploadBytes>=4000000)throw new Error('Compressed upload exceeds connector allowance.');
fs.mkdirSync(upload,{recursive:true});
for(const asset of compressed)fs.writeFileSync(path.join(upload,asset.file),asset.bytes);
fs.writeFileSync(path.join(root,'compressed-package-verification.json'),JSON.stringify({
  packagedAt:manifest.packagedAt,sourceDataSha256:manifest.sourceDataSha256,reconstruction:'exact',encodedUploadBytes,
  files:compressed.map(({file,bytes,uncompressedFile,uncompressedSha256})=>({file,bytes:bytes.length,sha256:sha(bytes),uncompressedFile,uncompressedSha256}))
},null,2)+'\n');
console.log(JSON.stringify({assets:assets.length,dataChunks:dataNames.length,largestBytes:Math.max(...assets.map(asset=>asset.bytes.length)),encodedUploadBytes,reconstruction:manifest.reconstruction}));
