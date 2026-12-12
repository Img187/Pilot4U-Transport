'use strict';
const byId=id=>document.getElementById(id);
const form=byId('rit'),message=byId('status'),go=form.querySelector('button[type=submit]');
const fields=[0,1].map(i=>({input:byId('adres'+i),list:byId('opt'+i),selected:null,options:[],index:-1,rev:0}));
const cache=new Map();
let rev=0,geometry=null,nextRoute=0;
function notify(s='',error=false){
 message.textContent=s;
 message.classList.toggle('error',error);
}
async function json(url){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),11000);
 try{
  const response=await fetch(url,{signal:controller.signal,credentials:'omit'});
  if(!response.ok)throw Error('Service '+response.status);
  return await response.json();
 }finally{clearTimeout(timer)}
}
function labelOf(p){
 const street=[p.street||'',p.housenumber||''].join(' ').trim();
 const city=[p.postcode||'',p.city||p.locality||''].join(' ').trim();
 return [...new Set([p.name===p.street||p.name===p.city?'':p.name,street,city,p.country].filter(Boolean))].join(', ');
}
async function find(q){
 const key=q.toLowerCase().trim();
 if(cache.has(key))return cache.get(key);
 const params=new URLSearchParams({q,limit:6,lat:'51.92',lon:'4.48', 'location_bias_scale':'0.2'});
 const data=await json('https://photon.komoot.io/api/?'+params);
 const points=data.features.map(x=>({label:labelOf(x.properties),coords:x.geometry.coordinates,kind:x.properties.type,name:x.properties.name}))
 .filter(x=>x.label&&x.coords.length===2&&x.coords.every(Number.isFinite));
 points.sort((a,b)=>Number(b.kind==='city'&&b.name?.toLowerCase()===key)-Number(a.kind==='city'&&a.name?.toLowerCase()===key));
 const arr=points.filter((p,i)=>points.findIndex(x=>x.label===p.label)===i);
 if(cache.size>35)cache.clear();
 cache.set(key,arr);
 return arr;
}
function hide(f){
 clearTimeout(f.timer);
 f.rev++;
 f.index=-1;
 f.list.hidden=true;
 f.input.setAttribute('aria-expanded','false');
 f.input.removeAttribute('aria-activedescendant');
}
function reset(){
 rev++;geometry=null;go.disabled=false;
 byId('result').hidden=byId('maps').hidden=true;
 byId('map').replaceChildren();notify();
}
function choose(f,p){
 f.selected=p;f.input.value=p.label;
 hide(f);reset();
}
function show(f,arr){
 f.options=arr;f.index=-1;
 f.list.replaceChildren(...arr.map((p,i)=>{
  const li=document.createElement('li');
  li.textContent=p.label;
  li.id=f.list.id+'-'+i;li.setAttribute('role','option');
  li.onmousedown=e=>e.preventDefault();
  li.onclick=()=>choose(f,p);
  return li;
 }));
 f.list.hidden=!arr.length;f.input.setAttribute('aria-expanded',String(!!arr.length));
}
fields.forEach(f=>{
 const {input,list}=f;
 input.oninput=()=>{
  reset();hide(f);f.selected=null;
  const q=input.value.trim(),v=f.rev;
  if(q.length<3)return;
  f.timer=setTimeout(async()=>{
   try{
    const arr=await find(q);
    if(v===f.rev&&document.activeElement===input)show(f,arr);
   }catch{ /* Bij verzenden volgt een nieuwe poging. */ }
  },480);
 };
 input.onblur=()=>setTimeout(()=>{if(document.activeElement!==input)hide(f)},180);
 input.onkeydown=e=>{
  if(list.hidden)return;
  if(e.key==='Escape'){hide(f);return}
  if(e.key==='Enter'&&f.index>=0){e.preventDefault();choose(f,f.options[f.index]);return}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;
  e.preventDefault();
  f.index=e.key==='ArrowDown'?(f.index+1)%f.options.length:f.index<=0?f.options.length-1:f.index-1;
  Array.from(list.children).forEach((el,i)=>el.setAttribute('aria-selected',String(i===f.index)));
  const item=list.children[f.index];input.setAttribute('aria-activedescendant',item.id);item.scrollIntoView({block:'nearest'});
 };
});
byId('swap').onclick=()=>{
 fields.forEach(hide);
 const [a,b]=fields;
 [a.input.value,b.input.value]=[b.input.value,a.input.value];
 [a.selected,b.selected]=[b.selected,a.selected];
 reset();
};
function maps(a,b){
 byId('maps').href='https://www.google.com/maps/dir/?'+new URLSearchParams({api:1,origin:a,destination:b,travelmode:'driving'});
 byId('maps').hidden=false;
}
const duration=seconds=>{
 const m=Math.max(1,Math.round(seconds/60));
 return (m>=60?Math.floor(m/60)+' uur ':'')+(m%60?m%60+' min':'');
};
form.onsubmit=async e=>{
 e.preventDefault();
 fields.forEach(hide);reset();
 const queries=fields.map(f=>f.input.value.trim());
 if(queries.some(q=>q.length<2)){notify('Vul beide adressen in.',true);return}
 if(queries[0].toLowerCase()===queries[1].toLowerCase()){notify('Kies twee verschillende adressen.',true);return}
 const run=rev;
 go.disabled=true;notify('Adressen zoeken…');
 let locating=true;
 try{
  const matches=await Promise.all(fields.map((f,i)=>f.selected?[f.selected]:find(queries[i])));
  if(run!==rev)return;
  const missing=matches.findIndex(a=>!a.length);
  if(missing!==-1){
   notify((missing?'Losadres':'Laadadres')+' niet gevonden. Vul de straat, het huisnummer en de plaats in.',true);
   fields[missing].input.focus();maps(...queries);return;
  }
  for(const [i,arr] of matches.entries()){
   const q=queries[i].toLowerCase();
   if(arr.length>1&&!fields[i].selected&&!['city','town','village'].includes(arr[0].kind)&&arr[0].label.toLowerCase()!==q){
    const f=fields[i];notify('Kies het juiste '+(i?'losadres':'laadadres')+' uit de lijst.');
    f.input.focus();show(f,arr);return;
   }
  }
  const points=matches.map(arr=>arr[0]);
  const coords=points.map(p=>p.coords.join(','));
  if(coords[0]===coords[1]){notify('Het laadadres en het losadres zijn gelijk. Kies twee verschillende adressen.',true);return}
  fields.forEach((f,i)=>{f.selected=points[i];f.input.value=points[i].label});
  locating=false;notify('Route berekenen…');
  if(nextRoute>Date.now())await new Promise(resolve=>setTimeout(resolve,nextRoute-Date.now()));
  if(run!==rev)return;
  nextRoute=Date.now()+1100;
  const data=await json('https://routing.openstreetmap.de/routed-car/route/v1/driving/'+coords.join(';')+'?overview=simplified&geometries=geojson&steps=false');
  if(run!==rev)return;
  const route=data.routes?.[0];
  if(!route||!route.distance||!Number.isFinite(route.duration)||data.waypoints?.some(w=>w.distance>1500)){
   notify('We kunnen geen route vinden. Controleer de adressen of vul alleen de plaatsnamen in.',true);maps(...queries);return;
  }
  const dist=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:1}).format(Math.max(.1,route.distance/1000))+' km';
  const time=duration(route.duration).trim();
  byId('distance').textContent=dist;byId('time').textContent=time;
  const [a,b]=points.map(p=>p.label);
  const body=[
   'Goedendag,','',
   'Graag ontvang ik een offerte voor het vervoer van mijn zending.','',
   'Laadadres: '+a,'Losadres: '+b,'Geschatte afstand en rijtijd: '+dist+' in '+time,'',
   'Bedrijfsnaam: ','Gewenste ophaaldatum en tijd: ','Gewenste leverdatum en tijd: ',
   'Omschrijving en aantal stuks: ','Afmetingen en gewicht per stuk: ','Laadklep nodig: ',
   'Eventuele vaste leverdagen en extra adressen: ','','Met vriendelijke groet,',''
  ].join('\r\n');
  byId('quote').href='mailto:planning@pilot4u-transport.com?subject=Offerteaanvraag%20transport&body='+encodeURIComponent(body);
  byId('result').hidden=false;
  notify('A · '+a+' → B · '+b);
  maps(...points.map(p=>[p.coords[1],p.coords[0]].join(',')));
  geometry=route.geometry.coordinates;draw();
  if(innerWidth<820)message.scrollIntoView({block:'start'});
 }catch{
  if(run!==rev)return;
  notify((locating?'We kunnen de adressen nu niet opzoeken.':'We kunnen de route nu niet berekenen.')+' Probeer het opnieuw of open de route in Google Maps.',true);
  maps(...queries);
 }finally{if(run===rev)go.disabled=false}
};
// Projecteer de route in Web Mercator en vraag alleen zichtbare tegels op.
function draw(){
 if(!geometry)return;
 const map=byId('map'),w=map.clientWidth,h=map.clientHeight;
 const path=geometry.map(([lon,lat])=>[(lon+180)/360,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2]);
 const xs=path.map(p=>p[0]),ys=path.map(p=>p[1]);
 const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
 const z=Math.max(0,Math.min(16,Math.floor(Math.log2(Math.min((w-68)/(x1-x0),(h-80)/(y1-y0))/256))));
 const scale=256*2**z,left=Math.round(scale*(x0+x1)/2-w/2),top=Math.round(scale*(y0+y1)/2-h/2);
 map.replaceChildren();
 for(let x=Math.floor(left/256);x*256<left+w;x++){
  for(let y=Math.floor(top/256);y*256<top+h;y++){
   const img=new Image();img.alt='';img.style.left=x*256-left+'px';img.style.top=y*256-top+'px';
   img.src='https://tile.openstreetmap.org/'+z+'/'+x+'/'+y+'.png';img.onerror=()=>img.remove();map.append(img);
  }
 }
 const pts=path.map(([x,y])=>[Math.round(x*scale-left),Math.round(y*scale-top)]);
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 function shape(tag,attrs){
  const el=document.createElementNS(svg.namespaceURI,tag);
  Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,v));svg.append(el);return el;
 }
 for(const [stroke,width] of [['white',8],['#da4d09',4]])shape('polyline',{points:pts.join(' '),fill:'none',stroke,'stroke-width':width,'stroke-linejoin':'round'});
 [pts[0],pts.at(-1)].forEach(([x,y],i)=>{
  shape('circle',{cx:x,cy:y,r:13,stroke:'white','stroke-width':2,fill:'#0b1c34'});
  shape('text',{x,y:y+5,'text-anchor':'middle',fill:'white','font-size':14,'font-weight':700}).textContent=i?'B':'A';
 });
 const link=document.createElement('a');link.textContent='© OpenStreetMap';link.href='https://www.openstreetmap.org/copyright';
 map.append(svg,link);
}
let resized;
window.addEventListener('resize',()=>{clearTimeout(resized);resized=setTimeout(draw,220)});
