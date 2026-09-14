import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.argv[2]||43817);
const files=new Map([
 ['/', ['second-brain-deep-map.html','text/html; charset=utf-8']],
 ['/second-brain-deep-map.html',['second-brain-deep-map.html','text/html; charset=utf-8']],
 ['/second-brain-deep-map.svg',['second-brain-deep-map.svg','image/svg+xml; charset=utf-8']],
 ['/SOURCES.md',['SOURCES.md','text/plain; charset=utf-8']]
]);
http.createServer((req,res)=>{
 const route=files.get(new URL(req.url,'http://localhost').pathname);
 if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return;}
 if(!route){res.writeHead(404);res.end('Not found');return;}
 res.writeHead(200,{'Content-Type':route[1],'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 if(req.method==='HEAD'){res.end();return;}
 fs.createReadStream(path.join(root,route[0])).pipe(res);
}).listen(port,'127.0.0.1',()=>process.stdout.write(`Algorithm atlas: http://127.0.0.1:${port}\n`));
