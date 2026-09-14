// Exercise the shipped gesture handlers with pointer data, without a browser or network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync(new URL('./deep-map.template.html',import.meta.url),'utf8');
const gestureSource=source.slice(source.indexOf('const pointers=new Map();'),source.indexOf("svg.addEventListener('wheel'"));
assert.ok(gestureSource.includes('pinchCamera'));

function gesture(){
 const handlers=new Map(),captures=new Set(),classes=new Set();
 const camera={x:10,y:-20,k:3};
 const scope={camera,canvasLeft:0,canvasTop:0,width:390,height:715,maximumZoom:20,minimumZoom:()=>.1,focusPoint:null,stopAnimation(){},requestPaint(){},svg:{
  addEventListener:(name,fn)=>handlers.set(name,fn),setPointerCapture:id=>captures.add(id),hasPointerCapture:id=>captures.has(id),releasePointerCapture:id=>captures.delete(id),
  classList:{add:name=>classes.add(name),remove:name=>classes.delete(name)}
 }};
 vm.runInNewContext(gestureSource,scope);
 return{camera,classes,captures,event:(type,id,x,y)=>handlers.get(type)({pointerId:id,clientX:x,clientY:y,pointerType:'touch',button:0})};
}
function close(actual,expected){for(const key of Object.keys(expected))assert.ok(Math.abs(actual[key]-expected[key])<1e-9,`${key}: expected ${expected[key]}, got ${actual[key]}`);}
function start(g){g.event('pointerdown',1,100,200);g.event('pointerdown',2,200,200);}

const g=gesture();start(g);
g.event('pointermove',1,50,200);g.event('pointermove',2,250,200);
close(g.camera,{k:12,x:-410,y:-680}); // Twice the spread now gives 4× zoom, centered on the same content.
g.event('pointermove',1,100,200);g.event('pointermove',2,200,200);
close(g.camera,{k:3,x:10,y:-20}); // Returning fingers restores the original view exactly.
g.event('pointermove',1,140,215);g.event('pointermove',2,240,215);
close(g.camera,{k:3,x:50,y:-5}); // Equal finger movement pans, without zooming.
g.event('pointerup',2,240,215);g.event('pointermove',1,160,225);
close(g.camera,{k:3,x:70,y:5}); // Lifting one finger continues as a drag, without a jump.
g.event('pointerdown',2,260,225);g.event('pointermove',1,110,225);g.event('pointermove',2,310,225);
close(g.camera,{k:12,x:-350,y:-655}); // A second pinch starts from the new camera.
g.event('pointercancel',2,310,225);g.event('lostpointercapture',1,110,225);
assert.equal(g.classes.has('dragging'),false);assert.equal(g.captures.size,0);

const reverse=gesture();start(reverse);
reverse.event('pointermove',2,250,200);reverse.event('pointermove',1,50,200);
close(reverse.camera,{k:12,x:-410,y:-680}); // Final camera does not depend on which finger reports first.
const snapshot={...reverse.camera};
reverse.event('pointerdown',3,300,300);reverse.event('pointermove',3,350,350);
close(reverse.camera,snapshot);assert.equal(reverse.captures.has(3),false);
reverse.event('pointermove',1,-2000,200);reverse.event('pointermove',2,2300,200);
assert.equal(reverse.camera.k,20);
reverse.event('pointermove',1,150,200);reverse.event('pointermove',2,150,200);
assert.equal(reverse.camera.k,.1);assert.ok(Object.values(reverse.camera).every(Number.isFinite));
reverse.event('pointermove',1,100,200);reverse.event('pointermove',2,200,200);
close(reverse.camera,{k:3,x:10,y:-20});

console.log('Passed: 4× pinch, stable midpoint, reversible zoom, two-finger pan, finger release/restart, event order, cancellation, third-pointer isolation, limits and finite coordinates.');
