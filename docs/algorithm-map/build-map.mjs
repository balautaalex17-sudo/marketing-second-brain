import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.dirname(fileURLToPath(import.meta.url));
const W = 1600, H = 2540;
const c = { bg:'#F8FAFC', ink:'#172A3B', muted:'#4C6071', line:'#8194A5', blue:'#2454B8', blueBg:'#EAF1FF', green:'#16675A', greenBg:'#E8F5F0', orange:'#98550D', orangeBg:'#FFF4E5', border:'#D6E0E8', white:'#FFFFFF' };
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const items=[];
const add=s=>items.push(s);
const text=(x,y,str,size=20,fill=c.ink,weight=400,anchor='start')=>add(`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${esc(str)}</text>`);
const lines=(x,y,arr,size=20,leading=29,fill=c.muted)=>arr.forEach((s,i)=>{if(s)text(x,y+i*leading,s,size,fill);});
const rect=(x,y,w,h,fill=c.white,stroke=c.border,r=14)=>add(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke="${stroke}" stroke-width="1.4"/>`);
const arrow=(d,color=c.line,dashed=false)=>add(`<path d="${d}" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"${dashed?' stroke-dasharray="7 6"':''} marker-end="url(#${color===c.green?'green':color===c.orange?'orange':color===c.blue?'blue':'gray'})"/>`);
const detail=(x,y,w,h,title,body,{fill=c.white,accent=c.blue,size=19,leading=27}={})=>{
  add(`<g data-box="${esc(title)}"><title>${esc([title,...body].join('. '))}</title>`);
  rect(x,y,w,h,fill); text(x+21,y+34,title,23,accent,600); lines(x+21,y+65,body,size,leading); add('</g>');
};
const main=(n,y,h,title,body,{green=false,size=21,leading=29}={})=>{
  const accent=green?c.green:c.blue;
  add(`<g data-box="${n} ${esc(title)}"><title>${esc([title,...body].join('. '))}</title>`);
  rect(510,y,600,h,green?c.greenBg:c.white);
  add(`<circle cx="542" cy="${y+33}" r="18" fill="${accent}"/>`);text(542,y+39,String(n).padStart(2,'0'),17,c.white,600,'middle');
  text(572,y+41,title,26,c.ink,600); lines(534,y+76,body,size,leading);add('</g>');
};

add(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="diagram-title diagram-desc">
<title id="diagram-title">Marketing Second Brain: the complete algorithm structure</title>
<desc id="diagram-desc">Read the numbered center column from top to bottom: objective, context, diagnosis, selection, design, approval, execution, measurement, result review, and learning. Knowledge sources feed context from the left; conditional branches on the right route missing evidence, blocked actions, uncertain delivery, and inconclusive results. The green return arrow sends learning back to the private business brain. Bottom bands show governed knowledge promotion, separately evaluated system changes, shared controls, and current implementation limits.</desc>
<defs>${['gray','blue','green','orange'].map((name)=>`<marker id="${name}" markerWidth="9" markerHeight="9" refX="7.5" refY="4.5" orient="auto" markerUnits="userSpaceOnUse"><path d="M0 0 L9 4.5 L0 9 Z" fill="${name==='gray'?c.line:c[name]}"/></marker>`).join('')}</defs>
<style>text {font-family: 'Segoe UI', Arial, sans-serif;} text {font-variant-numeric: tabular-nums;} </style>`);
rect(0,0,W,H,c.bg,c.bg,0);
text(60,52,'MARKETING SECOND BRAIN  /  ALGORITHM MAP',17,c.blue,600);
text(60,108,'From business evidence to better decisions',44,c.ink,600);
text(60,148,'Understand → choose → prepare → approve → act → measure → learn → repeat',24,c.muted);
rect(60,177,1480,54,c.blueBg,c.blueBg,10);
text(82,212,'ONE GROWTH ORCHESTRATOR',17,c.blue,600);
text(430,212,'The coordinator routes work to research, diagnosis, planning, creative, execution and learning modules.',19,c.ink);
text(60,277,'WHAT IT KNOWS',18,c.blue,600);
text(510,277,'MAIN FLOW  ·  READ TOP TO BOTTOM',18,c.blue,600);
text(1210,277,'DECISIONS + EXCEPTIONS',18,c.orange,600);

// Connectors sit behind every node. The left bus only combines eligible evidence.
for(const y of [370,511,657,815]) arrow(`M405 ${y} H448 V508 H504`,c.blue);
arrow('M405 1058 H464 V523 H504',c.blue,true);
arrow('M510 1006 H480 V1140 H411',c.line,true);
arrow('M510 1540 H480 V1140 H411',c.line,true);
const flow=[[411,450],[565,604],[727,768],[894,935],[1077,1122],[1242,1287],[1437,1482],[1599,1644],[1767,1812]];
flow.forEach(([a,b])=>arrow(`M810 ${a} V${b-6}`,c.blue));
for(const y of [508,665,830,1182,1362,1705]) arrow(`M1110 ${y} H1204`,c.orange);
arrow('M1110 1872 H1204',c.green);
// Feedback returns to local business memory, which feeds the next context build.
arrow('M510 1872 H28 V657 H54',c.green);
text(63,1856,'REUSE THE RESULT IN THE NEXT DECISION',16,c.green,600);
text(63,1899,'Keep its evidence, scope and confidence attached.',18,c.green);

detail(60,306,345,129,'Professional core + playbooks',[
  'Sourced claims + reviewed procedures',
  'Platform rules • science • cases',
  'Rights, conflicts and review dates'
],{size:18});
detail(60,454,345,111,'Industry intelligence',[
  'Category economics + constraints',
  'Audience, channels and context'
],{size:18});
detail(60,584,345,147,'Private business brain',[
  'Product • offers • audience • assets',
  'Goals • economics • history',
  'Facts and hypotheses stay separate',
  'Reviewed learning stays contextual'
],{fill:c.greenBg,accent:c.green,size:18,leading:23});
detail(60,750,345,130,'Research + observations',[
  'Website, customer and market data',
  'Provider events + financial records',
  'Current, traceable source evidence'
],{size:18});
detail(60,936,345,259,'Decision + experiment ledger',[
  'The permanent decision history',
  '',
  'Before: belief, plan, metric, budget',
  'During: exact versions + receipts',
  'After: results, reviews + costs',
  '',
  'Append corrections; keep originals.'
],{size:18,leading:27});
text(60,1227,'Dashed arrows: read / append records.',17,c.muted);

detail(60,1287,345,238,'Current planner ranking',[
  '1. Exclude ineligible candidates.',
  '2. Rank using reviewed bands:',
  '4 × learning + 3 × business value',
  '+ 2 × confidence + (100 − cost)',
  '3. Prefer lower cost on score ties.',
  'Exact ties / mixed currencies block.',
  'A score is priority, not probability.'
],{fill:c.blueBg,size:17.5,leading:25});
detail(60,1562,345,205,'Creative subflow',[
  'Audience + offer → angle / hook',
  '→ script or copy → asset variants',
  'Video: visuals + voice + captions',
  '→ render → claims / rights check',
  '→ save the exact asset version'
],{size:18,leading:27});

main(1,306,105,'Set the objective',[
  'Goal • business • audience • budget • constraints'
]);
main(2,450,115,'Build a trustworthy context',[
  'Retrieve relevant facts, knowledge + measurements.',
  'Check access, rights, freshness, conflicts and quality.'
],{size:20,leading:27});
main(3,604,123,'Diagnose the bottleneck',[
  'Validate tracking → segment funnel → locate losses.',
  'Rank explanations; retain alternatives + evidence gaps.'
],{size:20,leading:29});
main(4,768,126,'Research + select the next move',[
  'Resolve gaps; propose the smallest useful tests.',
  'Check eligibility → rank → select a reviewable draft.'
],{size:20});
main(5,935,142,'Design the work + creative',[
  'Hypothesis • baseline • changed variable • audience',
  'Success metric • window • sample • cost • stop rule',
  'Prepare variants; save the plan and asset versions.'
],{size:20,leading:28});
main(6,1122,120,'Review + authorize this version',[
  'Plan / study • creative • landing page • execution',
  'Budget separately; recheck evidence + permissions.'
],{size:20,leading:29});
main(7,1287,150,'Execute + monitor',[
  'Organic: social, video, website and email.',
  'Paid: audience, creative variants and spend caps.',
  'Schedule → request → confirmed receipt → monitor.'
],{size:20,leading:29});
main(8,1482,117,'Measure what actually happened',[
  'Save events, actual delivery, costs and outcomes.',
  'Check quality, attribution, delays and missing data.'
],{size:20,leading:28});
main(9,1644,123,'Review the result',[
  'Compare against the baseline + stop / harm limits.',
  'Assess uncertainty, confounders and causal support.'
],{size:20,leading:29});
main(10,1812,120,'Save learning + choose the next step',[
  'Reviewed result → candidate learning → Brain review.',
  'Link the next action back to this result and evidence.'
],{green:true,size:20,leading:29});

detail(1210,450,330,115,'Missing / conflicting data',[
  'Repair tracking or research gaps.',
  'Block affected uses; return to 02.'
],{fill:c.orangeBg,accent:c.orange,size:17.5,leading:26});
detail(1210,604,330,123,'Product or economics issue',[
  'Test offer, activation or retention.',
  'Escalate major product changes.',
  'Route to 04; avoid scaling ads yet.'
],{fill:c.orangeBg,accent:c.orange,size:17.5,leading:23});
detail(1210,768,330,126,'No eligible / clear option',[
  'Gather evidence, revise or wait.',
  'Resolve ties and incompatible costs.',
  'Return to 02–04; do not force a pick.'
],{fill:c.orangeBg,accent:c.orange,size:17.5,leading:25});
detail(1210,1122,330,120,'Approval missing / changed',[
  'Pause. Revise → new version.',
  'Request fresh exact-version review.',
  'Return to 05–06.'
],{fill:c.orangeBg,accent:c.orange,size:17.5,leading:22});
detail(1210,1287,330,150,'Uncertain delivery / harm',[
  'Unknown receipt → reconcile first.',
  'A request alone is not execution.',
  'Cap hit / harm → request a stop.',
  'Verify the stop was confirmed.'
],{fill:c.orangeBg,accent:c.orange,size:17.5,leading:25});
detail(1210,1644,330,123,'Inconclusive / invalid result',[
  'Keep an observation, not a winner.',
  'Collect more data or redesign.',
  'Return to 04, 05 or 08 as needed.'
],{fill:c.orangeBg,accent:c.orange,size:17.5,leading:23});
detail(1210,1812,330,120,'Possible next moves',[
  'Continue • revise • replicate • stop',
  'Expand / reduce only with support.',
  'Every new action repeats the gates.'
],{fill:c.greenBg,accent:c.green,size:17.5,leading:22});
text(830,591,'usable evidence',15,c.blue);
text(830,1269,'all required gates pass',15,c.blue);

// Explicitly separate learning promotion and software/policy changes from one ordinary cycle.
text(60,1993,'HOW LEARNING EARNS TRUST',18,c.green,600);
const promotion=[
  ['Observation',['Result + linked evidence']],
  ['Local hypothesis',['A testable explanation']],
  ['Local lesson',['Support + causal review']],
  ['Replicated lesson',['Repeated local support']],
  ['Industry candidate',['Consenting businesses']],
  ['Global lesson',['Cross-business validation']]
];
promotion.forEach(([title,body],i)=>{
  const x=60+i*251;
  detail(x,2015,225,96,title,body,{fill:c.greenBg,accent:c.green,size:16.5,leading:24});
  if(i<5)arrow(`M${x+225} 2064 H${x+245}`,c.green);
});
text(60,2143,'Every promotion needs evidence and review. Shared patterns also need permission + anonymization. Contradictions can weaken or retire a lesson.',18,c.muted);

rect(60,2175,1480,126,c.white);
text(81,2210,'CHANGING THE SYSTEM ITSELF',18,c.blue,600);
text(81,2244,'Propose → historical replay → held-out evaluation → regression checks → shadow mode → limited canary → approve / roll back',21,c.ink,500);
text(81,2277,'Applies to prompts, retrieval, playbooks and decision policy. Passing one experiment does not rewrite production behavior.',19,c.muted);

text(60,2341,'CONTROLS ACROSS EVERY STEP',17,c.blue,600);
text(60,2373,'Privacy • traceable sources • immutable versions • approvals • spend limits • audit trail • stop / rollback',21,c.ink);
text(60,2405,'PostgreSQL holds authoritative records. Search / graphs find and link them. Original events and assets preserve the evidence.',19,c.muted);
add(`<path d="M60 2430 H1540" stroke="${c.border}" stroke-width="1.4"/>`);
text(60,2460,'SCOPE: FULL INTENDED ARCHITECTURE  •  SOURCE SNAPSHOT: 10 SEPTEMBER 2026',16,c.muted,600);
text(60,2489,'Current: reviewed synthetic demo loop + backend source modules. Live generation, publishing, automatic measurement,',19,c.ink);
text(60,2517,'database/runtime verification and validated/global learning promotion remain gated. This map does not imply they are live.',19,c.ink);
add('</svg>');
fs.writeFileSync(path.join(out,'second-brain-algorithm.svg'),items.join('\n'));
console.log(JSON.stringify({svg:path.join(out,'second-brain-algorithm.svg'),width:W,height:H}));
