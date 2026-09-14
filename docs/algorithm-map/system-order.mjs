// Public names and numbers are shared by the viewer, diagrams and process lists.
// Source IDs stay stable so authored content, policies and old bookmarks still match.
export const processOrder = [
 ['D1','Set the goal','Stabilește obiectivul'],
 ['D2','Find relevant knowledge','Găsește cunoștințele relevante'],
 ['D3','Build the evidence bundle','Construiește pachetul de dovezi'],
 ['D4','Diagnose problems and opportunities','Diagnostichează probleme și oportunități'],
 ['K5','Research missing evidence','Cercetează dovezile lipsă'],
 ['D5','Synthesize candidate work','Construiește opțiuni de lucru'],
 ['D6','Select strategically and verify','Selectează strategic și verifică'],
 ['E1','Design the experiment','Proiectează experimentul'],
 ['E2','Create the assets','Creează materialele'],
 ['E3','Approve the exact version','Aprobă versiunea exactă'],
 ['E4','Authorize the budget','Autorizează bugetul'],
 ['E5','Dispatch and confirm','Trimite și confirmă'],
 ['E6','Monitor and verify stops','Monitorizează și verifică oprirea'],
 ['L1','Collect measurements','Colectează măsurătorile'],
 ['L2','Normalize events and money','Normalizează evenimentele și banii'],
 ['L3','Check and freeze the evidence','Verifică și fixează dovezile'],
 ['L4','Interpret the results','Interpretează rezultatele'],
 ['L5','Propose a lesson','Propune o lecție'],
 ['L6','Choose the next cycle','Alege ciclul următor'],
 ['K1','Collect source material','Colectează materialele sursă'],
 ['K2','Build reusable playbooks','Construiește proceduri reutilizabile'],
 ['K3','Add industry context','Adaugă contextul industriei'],
 ['K4','Maintain business knowledge','Menține cunoștințele afacerii'],
 ['K6','Keep decision and test history','Păstrează istoricul deciziilor și testelor'],
 ['G1','Verify business facts','Verifică faptele afacerii'],
 ['G2','Validate local lessons','Validează lecțiile locale'],
 ['G3','Share approved learning','Distribuie învățarea aprobată'],
 ['G4','Resolve conflicts and stale knowledge','Rezolvă contradicțiile și informațiile depășite'],
 ['G5','Evaluate system changes','Evaluează schimbările sistemului'],
 ['G6','Control access and keep an audit trail','Controlează accesul și păstrează istoricul verificabil']
].map(([id,title,romanian],number)=>({id,title,romanian,number}));

export const processGroups = [
 {id:'choose',title:'0–6 · Understand and choose',subtitle:'Start at 0. Research at 4 is used only when evidence is missing.',members:processOrder.slice(0,7).map(p=>p.id)},
 {id:'execute',title:'7–12 · Prepare and execute',subtitle:'Prepare the exact work, obtain authority, then execute and monitor.',members:processOrder.slice(7,13).map(p=>p.id)},
 {id:'learn',title:'13–18 · Measure and learn',subtitle:'Check results, propose learning and choose the next cycle.',members:processOrder.slice(13,19).map(p=>p.id)},
 {id:'knowledge',title:'19–23 · Knowledge and history',subtitle:'Shared support used throughout the cycle, not a later execution phase.',members:processOrder.slice(19,24).map(p=>p.id)},
 {id:'controls',title:'24–29 · Shared controls',subtitle:'Checks that apply throughout the cycle, not a sequence after step 23.',members:processOrder.slice(24).map(p=>p.id)}
];

export const orderDictionary = Object.fromEntries(processOrder.map(p=>[p.title,p.romanian]));
Object.assign(orderDictionary,{
 '0–6 · Understand and choose':'0–6 · Înțelege și alege',
 '7–12 · Prepare and execute':'7–12 · Pregătește și execută',
 '13–18 · Measure and learn':'13–18 · Măsoară și învață',
 '19–23 · Knowledge and history':'19–23 · Cunoștințe și istoric',
 '24–29 · Shared controls':'24–29 · Controale comune',
 'Start at 0. Research at 4 is used only when evidence is missing.':'Începe de la 0. Cercetarea de la 4 este folosită doar când lipsesc dovezi.',
 'Prepare the exact work, obtain authority, then execute and monitor.':'Pregătește versiunea exactă, obține autorizarea, apoi execută și monitorizează.',
 'Check results, propose learning and choose the next cycle.':'Verifică rezultatele, propune lecții și alege ciclul următor.',
 'Shared support used throughout the cycle, not a later execution phase.':'Sprijin comun folosit pe tot parcursul ciclului, nu o fază ulterioară de execuție.',
 'Checks that apply throughout the cycle, not a sequence after step 23.':'Verificări aplicate pe tot parcursul ciclului, nu o succesiune după pasul 23.',
 'Numbers identify processes. Follow the arrows for sequence and conditions.':'Numerele identifică procesele. Urmează săgețile pentru succesiune și condiții.',
 'process ':'proces '
});

// Self-contained so the downloaded HTML uses the same presentation as the build.
export function presentText(value,order,language='en'){
 const numbers=Object.fromEntries(order.map(p=>[p.id,p.number]));
 return String(value).replace(/\b([DKELG][1-6])\b/g,(id,code,offset,text)=>{
  const prefix=text===id||text.slice(offset+id.length).startsWith(' · ');
  const nested=/^\.[1-6](?:\b|\.)/.test(text.slice(offset+id.length));
  const word=language==='ro'?'procesul ':'process ',sentenceStart=offset===0||/[.!?]\s+$/.test(text.slice(0,offset));
  return (prefix||nested?'':sentenceStart?word[0].toUpperCase()+word.slice(1):word)+numbers[code];
 });
}

export function publicNodeId(id,order){
 if(id==='flow-knowledge')return 'knowledge';
 if(id==='flow-governance')return 'controls';
 const process=order.find(p=>id===p.id||id.startsWith(p.id+'.'));
 return process?String(process.number)+id.slice(process.id.length):id;
}
