import {pack} from './zip.js';

const $ = id => document.getElementById(id);
const canvas = $('screen'), g = canvas.getContext('2d');
const assets = new Map();
const transforms = ['anchor', 'pivot', 'x', 'y', 'width', 'height'];
const source = await fetch('layout.json');
if (!source.ok) throw new Error($('status').textContent = 'Could not load the default layout.');
const layout = await source.json();
let panel = 'focus', index = 1, drag, nextId = 0;
const layers = () => layout[panel];
const layer = () => layers()[index];
const colors = [
  ['#181420','#181420'], ['#e2e7e9','#838c9b'], ['#f6ce71','#b17938'],
  ['#88fff4','#15999f'], ['#a193aa','#57495e']
];
const offset = (edge, n) => edge === 'c' ? Math.floor(n / 2) : 'br'.includes(edge) ? n : 0;
function position(l) {
  return [l.x + offset(l.anchor[1], canvas.width) - offset(l.pivot[1], l.width),
          l.y + offset(l.anchor[0], canvas.height) - offset(l.pivot[0], l.height)];
}
function rect(x,y,w,h,color) {
  if (w <= 0) return;
  g.fillStyle = color;
  g.fillRect(x,y,w,h);
}
function bar(w,h,f,rank,friend) {
  const shades = friend ? ['#d6f68a','#a4d64a','#71aa39','#487631'] : ['#ffad82','#fa574a','#ce353b','#942739'];
  const mid = Math.floor((h-1)/2), rim = rank ? 3 : 1, mirror = panel === 'mob';
  const fill = Math.max(f > 0 ? 1 : 0, Math.round(f*w));
  for (let j = -rim; j < h+rim; j++) {
    const d = Math.abs(j-mid), tip = Math.max(0,mid+rim-d);
    const left = mirror ? -tip : 0, right = w+tip;
    rect(left-rim,j,right-left+2*rim,1,'#181420');
    if (rank && tip) {
      rect(left-2,j,right-left+4,1,colors[rank][j<mid ? 0 : 1]);
      if (tip>1) rect(left+(mirror ? 1 : -1),j,right-left-(mirror ? 2 : 0),1,'#181420');
      if (rank===4 && d<=1) for (const x of [left-2,right+1]) rect(x,j,1,1,'#f9cc66');
    }
    if (j<0 || j>=h) continue;
    const start = mirror ? d : 0, end = w-d, stop = Math.min(end,fill-d);
    rect(start,j,end-start,1,j===h-1 ? '#39354e' : '#47415f');
    if (stop<=start) continue;
    rect(start,j,stop-start,1,shades[j<mid ? 1 : j===mid ? 2 : 3]);
    if (j<mid) rect(Math.max(start,stop-2),j,Math.min(stop-start,2),1,shades[0]);
    if (j===mid) rect(start,j,Math.max(1,Math.floor(fill*.6)),1,shades[1]);
  }
  if (rank===4) for (const x of [2,w-3]) for (const y of [-2,h+1]) {
    rect(x-2,y,5,1,'#d59a40'); rect(x,y-1,1,3,'#ffe598');
  }
}
function tiles(w,s) {
  for (let i=0; i<4; i++) {
    const n = i%3, bad = i===3, infinite = i===2;
    if (n*(s+1)+s>w) continue;
    const x = panel==='player' ? w-s-n*(s+1) : n*(s+1);
    const y = bad ? (panel==='mob' ? -1 : 1)*(s+1) : 0;
    const tone = ['#c4e67e','#f6ce71','#88fff4','#fa7263'][i];
    const frame = infinite ? ['#005759','#009c9c','#122b2c'] : ['#0b0b0d','#545454','#222222'];
    frame.forEach((color,k) => {
      rect(x+k+1,y+k,s-2*k-2,s-2*k,color);
      rect(x+k,y+k+1,s-2*k,s-2*k-2,color);
    });
    const c = Math.floor(s/2);
    rect(x+c-1,y+3,2,s-6,tone); rect(x+3,y+c-1,s-6,2,tone);
    if (!infinite) {
      rect(x+2,y+s-3,Math.ceil((s-4)*[.6,.3,0,.2][i]),1,bad ? '#ff7766' : '#a4d64a');
      if (s>=18) { g.fillStyle='#fff'; g.fillText(['18s','9s','','6s'][i],x+s-15,y+s-11); }
    }
  }
}
function draw() {
  g.clearRect(0,0,canvas.width,canvas.height);
  g.imageSmoothingEnabled = false;
  g.textBaseline = 'top'; g.font = '8px monospace';
  const f = $('health').value/100, rank = $('rank').selectedIndex, friend = $('target').selectedIndex===1;
  $('percent').value = `${$('health').value}%`;
  for (const l of layers()) {
    g.save();
    g.translate(...position(l));
    const {width:w,height:h} = l;
    if (l.kind==='bar') bar(w,h,f,rank,friend);
    if (l.kind==='effects') tiles(w,h);
    if (l.kind==='label') {
      g.beginPath(); g.rect(0,0,w,h); g.clip();
      g.fillStyle = !rank ? '#fff' : rank===4 ? '#ffdc83' : colors[rank][0];
      const prefix = rank ? `${$('rank').value} · ` : '';
      g.fillText(prefix+(friend ? 'Wolf' : 'Ravager'),0,0,Math.max(0,w-36));
      g.fillStyle='#fff'; g.textAlign='right'; g.fillText(`${Math.ceil(f*100)}/100`,w,0);
    }
    if (l.kind==='texture') {
      if (l.clip) { g.beginPath(); g.rect(0,0,Math.round(w*f),h); g.clip(); }
      g.drawImage(assets.get(l.texture).image,0,0,w,h);
    }
    g.restore();
  }
  if (layer()) {
    const [x,y] = position(layer());
    g.strokeStyle='#b1f7e999'; g.setLineDash([2,2]);
    g.strokeRect(x-.5,y-.5,layer().width+1,layer().height+1);
  }
}
function refresh() {
  $('layers').replaceChildren();
  layers().forEach((l,i) => {
    const b = document.createElement('button');
    b.textContent = `${i+1}  ${l.texture ? assets.get(l.texture).name : l.kind}`;
    b.setAttribute('aria-pressed',i===index);
    b.onclick = () => { index=i; refresh(); };
    $('layers').prepend(b);
  });
  $('props').disabled = !layer();
  $('front').disabled = index>=layers().length-1;
  $('back').disabled = index<=0;
  $('clipLabel').hidden = layer()?.kind!=='texture';
  $('clip').checked = !!layer()?.clip;
  for (const key of transforms) $(key).value = layer()?.[key] ?? '';
  $('hint').textContent = `${canvas.width} × ${canvas.height} GUI pixels · ` +
    ({focus:'Top left, while targeting a creature.',mob:'Bottom center tracks the head. Negative effects stack up.',player:'Top right. Negative effects stack down.'})[panel];
  draw();
}
for (const id of ['anchor','pivot']) {
  for (const v of ['Top','Center','Bottom']) for (const h of ['Left','Center','Right'])
    $(id).add(new Option(`${v} ${h}`,(v[0]+h[0]).toLowerCase()));
}
function selectPanel(button) {
  panel=button.dataset.panel;
  for (const b of $('panels').children) b.setAttribute('aria-pressed',b===button);
  canvas.width=panel==='mob' ? 80 : 160; canvas.height=panel==='mob' ? 48 : 72;
  index=Math.min(1,layers().length-1);
  refresh();
}
for (const button of $('panels').children) button.onclick=()=>selectPanel(button);
for (const id of ['health','rank','target']) $(id).oninput=draw;
for (const id of ['friendly','hostile','damagedOnly']) {
  $(id).checked=layout[id]; $(id).onchange=()=>layout[id]=$(id).checked;
}
const clamp=(n,min,max)=>Math.max(min,Math.min(max,Math.round(n)));
$('range').value=layout.range;
$('range').onchange=()=>{
  if ($('range').value && $('range').validity.valid) layout.range=+$('range').value;
  $('range').value=layout.range;
};
for (const key of transforms) $(key).onchange=()=>{
  const l=layer(), input=$(key);
  if (input.tagName==='SELECT') l[key]=input.value;
  else if (input.value) l[key]=clamp(+input.value,+input.min,+input.max);
  if (l.kind==='bar') l.height=Math.min(l.height,31);
  if (l.kind==='effects') l.height=clamp(l.height,10,64);
  if (['bar','effects'].includes(l.kind)) l.width=Math.max(l.width,l.height);
  refresh();
};
$('clip').onchange=()=>{ layer().clip=$('clip').checked; draw(); };
function add(kind,width,height,texture) {
  if (layers().length>=64) { $('status').textContent='Maximum 64 layers per panel.'; return; }
  layers().push({kind,anchor:'cc',pivot:'cc',x:0,y:0,width,height,texture});
  index=layers().length-1; refresh();
}
$('add').onclick=()=>add($('kind').value,64,({bar:5,label:9,effects:16})[$('kind').value]);
$('remove').onclick=()=>{
  if (layer().texture) assets.delete(layer().texture);
  layers().splice(index,1); index=Math.min(index,layers().length-1); refresh();
};
function move(delta) {
  const list=layers();
  [list[index],list[index+delta]]=[list[index+delta],list[index]];
  index+=delta; refresh();
}
$('front').onclick=()=>move(1); $('back').onclick=()=>move(-1);
$('import').onclick=()=>$('png').click();
$('png').onchange=async()=>{
  const file=$('png').files[0]; $('png').value='';
  if (!file) return;
  try {
    if (file.size>4194304 || layers().length>=64) throw Error('Use a PNG under 4 MiB and at most 64 layers.');
    const data=new Uint8Array(await file.arrayBuffer()), header=new DataView(data.buffer);
    if (data.length<24 || header.getUint32(0)!==0x89504e47 || header.getUint32(4)!==0x0d0a1a0a ||
        header.getUint32(16)>1024 || header.getUint32(20)>1024) throw Error('Choose a PNG up to 1024 × 1024.');
    const image=await createImageBitmap(file);
    const texture=`vitals:textures/layer_${++nextId}.png`;
    assets.set(texture,{image,data,name:file.name});
    add('texture',image.width,image.height,texture);
    $('status').textContent='';
  } catch(error) { $('status').textContent=error.message; }
};
function pointer(e) {
  const box=canvas.getBoundingClientRect();
  return [(e.clientX-box.left)*canvas.width/box.width,(e.clientY-box.top)*canvas.height/box.height];
}
canvas.onpointerdown=e=>{
  const [x,y]=pointer(e);
  const hit=layers().findLastIndex(l=>{
    const [a,b]=position(l);
    return x>=a && x<a+l.width && y>=b && y<b+l.height;
  });
  if (hit<0) return;
  index=hit; drag=[x-layer().x,y-layer().y];
  canvas.setPointerCapture(e.pointerId); refresh();
};
canvas.onpointermove=e=>{
  if (!drag) return;
  const [x,y]=pointer(e);
  $('x').value=layer().x=clamp(x-drag[0],-2048,2048);
  $('y').value=layer().y=clamp(y-drag[1],-2048,2048);
  draw();
};
canvas.onlostpointercapture=()=>drag=null;
function download(name,blob) {
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob); a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
const serialize=()=>JSON.stringify(layout,null,2);
$('json').onclick=()=>download('layout.json',new Blob([serialize()],{type:'application/json'}));
$('zip').onclick=()=>{
  const files=new Map([
    ['pack.mcmeta',JSON.stringify({pack:{description:'Vitals · Custom HUD',min_format:[88,0],max_format:[88,0]}})],
    ['assets/vitals/layout.json',serialize()]
  ]);
  for (const [key,asset] of assets) files.set(key.replace('vitals:','assets/vitals/'),asset.data);
  download('Vitals-HUD.zip',pack(files));
};
selectPanel($('panels').firstElementChild);
