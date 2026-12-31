'use strict';
const $=i=>document.getElementById(i),col=b=>b>90?'#1f6fd6':b>70?'#65cbf3':b>50?'#ffdb13':'#ff7d45';
const API='https://alphafold.ebi.ac.uk',MAXB=30e6;
const UNIPROT=/^([OPQ]\d[A-Z\d]{3}\d|[A-NR-Z]\d([A-Z][A-Z\d]{2}\d){1,2})(-\d{1,3})?$/;
let viewer=null,turn=0; // turn: solo cuenta la última carga pedida
try{viewer=window.$3Dmol&&$3Dmol.createViewer('v',{backgroundColor:'black'})}catch{}
function clear(){viewer?.clear();viewer?.render();$('g').replaceChildren();$('r').textContent='';}
function show(text,fmt,name){
  if(!viewer){$('st').textContent='No se pudo iniciar el visor 3D (hace falta WebGL).';return;}
  clear();let m;
  try{m=viewer.addModel(text,fmt)}catch{}
  const ca=m?m.selectedAtoms({atom:'CA'}).filter(a=>Number.isFinite(a.b)):[];
  if(!ca.length){clear();$('st').textContent='No encontré una proteína en ese archivo.';return;}
  viewer.setStyle({},{cartoon:{colorfunc:a=>col(a.b)}});viewer.zoomTo();viewer.render();
  const v=ca.map(a=>a.b),n=v.length;
  $('st').textContent=name;
  // en un archivo que no es de AlphaFold esa columna guarda otra cosa (factor B)
  if(v.some(x=>x<0||x>100)){$('r').textContent=`${n} residuos. Este archivo no trae pLDDT (hay valores fuera de 0 a 100), así que los colores no indican confianza.`;return;}
  const avg=v.reduce((s,x)=>s+x,0)/n,pc=f=>Math.round(v.filter(f).length/n*100),g=$('g');
  g.setAttribute('viewBox',`0 0 ${n} 100`);
  g.replaceChildren(...v.map((x,i)=>{const r=document.createElementNS('http://www.w3.org/2000/svg','rect');
    for(const[k,w]of Object.entries({x:i,y:100-x,width:1,height:x,fill:col(x)}))r.setAttribute(k,w);return r;}));
  $('r').textContent=`${n} residuos · pLDDT medio ${avg.toFixed(1)} · muy alta ${pc(x=>x>90)}% · alta ${pc(x=>x>70&&x<=90)}% · baja ${pc(x=>x>50&&x<=70)}% · muy baja ${pc(x=>x<=50)}%`;
}
async function get(url){
  const r=await fetch(url,{signal:AbortSignal.timeout(30000)});
  if(!r.ok)throw Error(r.status);if(+r.headers.get('content-length')>MAXB)throw Error('grande');return r;
}
async function load(e){
  e?.preventDefault();const id=$('id').value.trim().toUpperCase(),mine=++turn;
  if(!UNIPROT.test(id)){$('st').textContent='Ese no parece un código UniProt. Ejemplo: P01308.';return;}
  $('st').textContent='Cargando…';
  try{
    const d=(await (await get(API+'/api/prediction/'+encodeURIComponent(id))).json())[0];
    // la dirección viene de la respuesta: solo se acepta el mismo sitio
    const u=new URL(d.pdbUrl);if(u.origin!==API)throw Error('origen');
    const text=await (await get(u.href)).text();
    if(mine===turn)show(text,'pdb',`${String(d.uniprotDescription||id).slice(0,200)} (${id})`);
  }catch{if(mine===turn){clear();$('st').textContent='No se pudo descargar. Revisa el código o abre un archivo.';}}
}
$('f').onsubmit=load;
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;const mine=++turn;
  if(f.size>MAXB){$('st').textContent='El archivo es muy grande (máximo 30 MB).';return;}
  const text=await f.text();
  if(mine===turn)show(text,f.name.toLowerCase().endsWith('.cif')?'cif':'pdb',f.name+' · los colores son pLDDT solo si el modelo es de AlphaFold');
};
load();
