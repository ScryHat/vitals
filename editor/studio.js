import {pack} from './zip.js';

const $ = id => document.getElementById(id);
const canvas = $('screen'), g = canvas.getContext('2d');
const assets = new Map();
const transforms = ['anchor', 'pivot', 'x', 'y', 'width', 'height'];
const {layout,appearance,rules,groups} = JSON.parse($('defaults').textContent);
const labels = rules.map(({id,tag='',types=[],priority=0})=>({id,tag,types,priority,...appearance.labels[id]}));
const picker = $('entityLabel');
const selected = () => labels[picker.selectedIndex-1];
const fields = {labelId:'id',entityTag:'tag',labelText:'text',border:'border',types:'types',
  priority:'priority',labelColor:'color',overhead:'overhead'};
const palettes=appearance.borders;
const presets=new Set(Object.keys(palettes));
let draft=null;
function borderOptions() {
  $('border').replaceChildren(new Option('None','none'));
  for (const [id,palette] of Object.entries(palettes)) $('border').add(new Option(palette.name,id));
}
borderOptions();
for (const l of labels) picker.add(new Option(`${l.text} (${l.id})`));
function labelError() {
  const ids=new Set();
  for (const l of labels) {
    if (!/^[a-z][a-z0-9_-]{0,31}$/.test(l.id) || ids.has(l.id))
      return 'Use a unique identifier starting with a lowercase letter, then lowercase letters, digits, _ or -.';
    if (!l.text.trim() || /[\x00-\x1f\x7f-\x9f]/.test(l.text)) return 'Enter display text.';
    if (!l.tag && !l.types.length) return 'Enter an individual tag, an entity type or a type tag.';
    if (!/^[A-Za-z0-9_.+-]{0,64}$/.test(l.tag)) return 'Tags can contain letters, digits, _, +, . or -.';
    if (l.types.some(s=>!/^#?[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(s))) return 'Use namespace:type or #namespace:group.';
    if (!Number.isInteger(l.priority) || l.priority < -32768 || l.priority > 32767) return 'Enter a priority from -32768 to 32767.';
    ids.add(l.id);
  }
  return '';
}
function updateLabel() {
  const l=selected(), error=labelError();
  $('labelError').textContent=error;
  $('labelFields').hidden=!l;
  picker.disabled=!!error || !!draft;
  $('addLabel').disabled=!!error || !!draft || labels.length>=64;
  for (const id of ['json','zip','dataZip']) $(id).disabled=!!error || !!draft;
  if (l) {
    const users=labels.filter(other=>other.border===l.border && other!==l);
    const none=l.border==='none';
    $('duplicateBorder').disabled=none;
    $('editBorder').disabled=none || users.length>0;
    $('usage').textContent=none ? 'No decorative border.' : users.length
      ? `Shared with ${users.map(other=>other.text).join(', ')}. Duplicate to change this label only.`
      : 'Only this label uses this border.';
    picker.selectedOptions[0].text=`${l.text} (${l.id})`;
    $('command').textContent=error || !l.tag ? '' : `/tag @e[type=villager,limit=1,sort=nearest] add ${l.tag}`;
  }
  draw();
}
function selectLabel() {
  const l=selected();
  if (l) for (const [input,key] of Object.entries(fields)) {
    if (key==='overhead') $(input).checked=l.overhead;
    else $(input).value=key==='types' ? l.types.join(', ') : l[key];
  }
  updateLabel();
}
picker.onchange=selectLabel;
$('addLabel').onclick=()=>{
  let n=1;
  while (labels.some(l=>l.id===`label_${n}`)) n++;
  const priority=Math.min(32767,Math.max(0,...labels.map(l=>l.priority))+1);
  labels.push({id:`label_${n}`,text:'New label',tag:'',types:[],priority,border:'none',color:'#ffffff',overhead:true});
  picker.add(new Option());
  picker.selectedIndex=labels.length;
  selectLabel();
  $('labelId').select();
};
for (const [input,key] of Object.entries(fields)) $(input).oninput=()=>{
  const field=$(input);
  if (key==='types') selected().types=field.value.split(',').map(s=>s.trim()).filter(Boolean);
  else if (key==='priority') selected().priority=field.valueAsNumber;
  else if (key==='overhead') selected().overhead=field.checked;
  else selected()[key]=field.value;
  updateLabel();
};
$('removeLabel').onclick=()=>{
  const i=picker.selectedIndex;
  labels.splice(i-1,1);
  picker.remove(i);
  picker.selectedIndex=Math.min(i,labels.length);
  selectLabel();
};

const frameFields={frameX:'x',frameY:'y',frameWidth:'width',frameHeight:'height'};
function showFrame() {
  const frame=draft.palette[panel+'Frame'];
  $('frameSettings').hidden=!frame;
  if (!frame) return;
  $('frameName').textContent=`${panel==='mob' ? 'On mob' : 'Focus'} · ${assets.get(frame.texture).name}`;
  for (const [id,key] of Object.entries(frameFields)) $(id).value=frame[key];
}
function previewBorder() {
  const id=$('borderId').value, name=$('borderName').value.trim();
  const palette=draft.palette;
  let error='';
  if (!/^[a-z][a-z0-9_-]{0,31}$/.test(id) || id==='none' || (id!==draft.original && Object.hasOwn(palettes,id)))
    error='Choose a unique ID starting with a lowercase letter, then lowercase letters, digits, _ or -.';
  else if (!name || Object.entries(palettes).some(([key,p])=>key!==draft.original && p.name.toLowerCase()===name.toLowerCase()))
    error='Choose a unique border name.';
  $('borderError').textContent=error;
  $('saveBorder').disabled=!!error || draft.loading;
  palette.name=name;
  palette.light=$('light').value;
  palette.dark=$('dark').value;
  $('detailColors').hidden=!$('details').checked;
  if ($('details').checked) {
    palette.accent=$('accent').value;
    palette.highlight=$('highlight').value;
  } else {
    delete palette.accent;
    delete palette.highlight;
  }
  draw();
}
function openBorder(mode) {
  if (panel==='player') selectPanel($('panels').firstElementChild);
  const current=selected().border, edit=mode==='edit';
  let n=1;
  while (Object.hasOwn(palettes,`border_${n}`)) n++;
  const palette=mode==='new' ? {light:'#aaf0cc',dark:'#367861'} : structuredClone(palettes[current]);
  draft={original:edit ? current : null,palette,loading:false};
  $('borderTitle').textContent=edit ? 'Edit border' : mode==='new' ? 'New border' : 'Duplicate border';
  $('assignTo').textContent=`Previewing on ${selected().text}. Save to assign to this label.`;
  $('borderId').value=edit ? current : `border_${n}`;
  $('borderId').readOnly=edit && presets.has(current);
  $('borderName').value=edit ? palette.name : mode==='new' ? `Border ${n}` : `${palette.name} copy`;
  $('light').value=palette.light;
  $('dark').value=palette.dark;
  $('details').checked=!!palette.accent;
  $('accent').value=palette.accent ?? palette.dark;
  $('highlight').value=palette.highlight ?? palette.light;
  $('deleteBorder').hidden=!edit || presets.has(current);
  $('labelFields').disabled=true;
  $('panels').lastElementChild.disabled=true;
  $('layerEditor').hidden=true;
  $('borderEditor').hidden=false;
  showFrame();
  updateLabel();
  previewBorder();
  $('borderName').select();
  $('borderEditor').scrollIntoView({block:'start'});
}
function closeBorder() {
  draft=null;
  const frames=new Set(Object.values(palettes).flatMap(b=>[b.focusFrame?.texture,b.mobFrame?.texture]));
  for (const [key,asset] of assets) {
    if (key.startsWith('vitals:textures/frame_') && !frames.has(key)) {
      asset.image.close();
      assets.delete(key);
    }
  }
  $('labelFields').disabled=false;
  $('panels').lastElementChild.disabled=false;
  $('layerEditor').hidden=false;
  $('borderEditor').hidden=true;
  borderOptions();
  selectLabel();
  $('borderRow').scrollIntoView({block:'nearest'});
}
$('newBorder').onclick=()=>openBorder('new');
$('duplicateBorder').onclick=()=>openBorder('duplicate');
$('editBorder').onclick=()=>openBorder('edit');
for (const id of ['borderId','borderName','light','dark','details','accent','highlight']) $(id).oninput=previewBorder;
$('cancelBorder').onclick=closeBorder;
$('saveBorder').onclick=()=>{
  const id=$('borderId').value;
  if (draft.original && draft.original!==id) delete palettes[draft.original];
  palettes[id]=draft.palette;
  selected().border=id;
  closeBorder();
};
$('deleteBorder').onclick=()=>{
  if (!confirm(`Delete ${palettes[draft.original].name} and remove it from ${selected().text}?`)) return;
  delete palettes[draft.original];
  selected().border='none';
  closeBorder();
};
for (const [id,key] of Object.entries(frameFields)) $(id).onchange=()=>{
  const field=$(id), frame=draft.palette[panel+'Frame'];
  if (field.value) frame[key]=clamp(+field.value,+field.min,+field.max);
  showFrame();
  draw();
};
$('clearFrame').onclick=()=>{
  delete draft.palette.focusFrame;
  delete draft.palette.mobFrame;
  showFrame();
  draw();
};
let panel = 'focus', index = 1, drag, nextId = 0;
const layers = () => layout[panel];
const layer = () => layers()[index];
const offset = (edge, n) => edge === 'c' ? Math.floor(n / 2) : 'br'.includes(edge) ? n : 0;
function position(l,w=canvas.width,h=panel==='mob' ? 48 : 72) {
  return [l.x + offset(l.anchor[1], w) - offset(l.pivot[1], l.width),
          l.y + offset(l.anchor[0], h) - offset(l.pivot[0], l.height)];
}
function rect(x,y,w,h,color) {
  if (w <= 0) return;
  g.fillStyle = color;
  g.fillRect(x,y,w,h);
}
function bar(w,h,f,border,friend) {
  const shades = friend ? ['#d6f68a','#a4d64a','#71aa39','#487631'] : ['#ffad82','#fa574a','#ce353b','#942739'];
  const mid = Math.floor((h-1)/2), rim = border ? 3 : 1, mirror = panel === 'mob';
  const fill = Math.max(f > 0 ? 1 : 0, Math.round(f*w));
  for (let j = -rim; j < h+rim; j++) {
    const d = Math.abs(j-mid), tip = Math.max(0,mid+rim-d);
    const left = mirror ? -tip : 0, right = w+tip;
    rect(left-rim,j,right-left+2*rim,1,'#181420');
    if (border && tip) {
      rect(left-2,j,right-left+4,1,j<mid ? border.light : border.dark);
      if (tip>1) rect(left+(mirror ? 1 : -1),j,right-left-(mirror ? 2 : 0),1,'#181420');
      if (border.accent && d<=1) for (const x of [left-2,right+1]) rect(x,j,1,1,border.accent);
    }
    if (j<0 || j>=h) continue;
    const start = mirror ? d : 0, end = w-d, stop = Math.min(end,fill-d);
    rect(start,j,end-start,1,j===h-1 ? '#39354e' : '#47415f');
    if (stop<=start) continue;
    rect(start,j,stop-start,1,shades[j<mid ? 1 : j===mid ? 2 : 3]);
    if (j<mid) rect(Math.max(start,stop-2),j,Math.min(stop-start,2),1,shades[0]);
    if (j===mid) rect(start,j,Math.max(1,Math.floor(fill*.6)),1,shades[1]);
  }
  if (border?.accent) for (const x of [2,w-3]) for (const y of [-2,h+1]) {
    rect(x-2,y,5,1,border.accent); rect(x,y-1,1,3,border.highlight ?? border.accent);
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
  const t=panel==='player' ? null : selected();
  let caption=t?.overhead && panel==='mob' && !layers().some(l=>l.kind==='label') && layers().some(l=>l.kind==='bar');
  const height=panel==='mob' ? (caption ? 58 : 48) : 72;
  if (canvas.height!==height) canvas.height=height;
  g.clearRect(0,0,canvas.width,canvas.height);
  g.imageSmoothingEnabled = false;
  g.textBaseline = 'top'; g.font = '8px monospace';
  const f = $('health').value/100, border = t && (draft?.palette ?? palettes[t.border]);
  const friend = $('target').selectedIndex===1;
  const color = t?.color ?? '#fff';
  $('percent').value = `${$('health').value}%`;
  for (const l of layers()) {
    g.save();
    g.translate(...position(l));
    const {width:w,height:h} = l;
    if (l.kind==='bar') {
      bar(w,h,f,border,friend);
      const frame=border?.[panel+'Frame'];
      if (frame) g.drawImage(assets.get(frame.texture).image,...position(frame,w,h),frame.width,frame.height);
      if (caption) {
        g.fillStyle=color; g.textAlign='center'; g.fillText(t.text,Math.floor(w/2),h+4);
        caption=false;
      }
    }
    if (l.kind==='effects') tiles(w,h);
    if (l.kind==='label') {
      g.beginPath(); g.rect(0,0,w,h); g.clip();
      g.fillStyle = color;
      const prefix = t ? `${t.text} · ` : '';
      g.fillText(prefix+(friend ? 'Wolf' : 'Ravager'),0,0,Math.max(0,w-36));
      g.fillStyle='#fff'; g.textAlign='right'; g.fillText(`${Math.ceil(f*100)}/100`,w,0);
    }
    if (l.kind==='texture') {
      if (l.clip) { g.beginPath(); g.rect(0,0,Math.round(w*f),h); g.clip(); }
      g.drawImage(assets.get(l.texture).image,0,0,w,h);
    }
    g.restore();
  }
  if (layer() && !draft) {
    const [x,y] = position(layer());
    g.strokeStyle='#b1f7e999'; g.setLineDash([2,2]);
    g.strokeRect(x-.5,y-.5,layer().width+1,layer().height+1);
  }
}
function refresh() {
  $('layers').replaceChildren();
  layers().forEach((l,i) => {
    const b = document.createElement('button');
    b.textContent = `${i+1}  ${l.texture ? assets.get(l.texture).name : l.kind==='label' ? 'name & HP' : l.kind}`;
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
  $('hint').textContent = `${canvas.width} × ${panel==='mob' ? 48 : 72} GUI pixels · ` +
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
  if (draft) showFrame();
  refresh();
}
for (const button of $('panels').children) button.onclick=()=>selectPanel(button);
for (const id of ['health','target']) $(id).oninput=draw;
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
$('importFrame').onclick=()=>$('frameFile').click();
async function importPng(input,owner) {
  const file=input.files[0]; input.value='';
  if (!file) return;
  try {
    if (owner) {
      owner.loading=true;
      $('saveBorder').disabled=true;
      $('importFrame').disabled=true;
    }
    if (file.size>4194304 || (!owner && layers().length>=64)) throw Error('Use a PNG under 4 MiB and at most 64 layers.');
    const data=new Uint8Array(await file.arrayBuffer()), header=new DataView(data.buffer);
    if (data.length<24 || header.getUint32(0)!==0x89504e47 || header.getUint32(4)!==0x0d0a1a0a ||
        header.getUint32(16)>1024 || header.getUint32(20)>1024) throw Error('Choose a PNG up to 1024 × 1024.');
    const image=await createImageBitmap(file);
    if (owner!==draft) { image.close(); return; }
    const texture=`vitals:textures/${owner ? 'frame' : 'layer'}_${++nextId}.png`;
    assets.set(texture,{image,data,name:file.name});
    if (owner) {
      for (const key of ['focus','mob']) {
        const bar=layout[key].find(l=>l.kind==='bar');
        const frame=owner.palette[key+'Frame'] ?? {kind:'texture',anchor:'tl',pivot:'tl',x:-4,y:-4,
          width:bar ? Math.min(1024,bar.width+8) : image.width,height:bar ? bar.height+8 : image.height};
        owner.palette[key+'Frame']={...frame,texture};
      }
      showFrame();
      previewBorder();
    } else add('texture',image.width,image.height,texture);
    $('status').textContent='';
  } catch(error) {
    if (owner===draft) $(owner ? 'borderError' : 'status').textContent=error.message;
  }
  finally {
    if (owner) {
      owner.loading=false;
      $('importFrame').disabled=false;
      if (draft===owner) $('saveBorder').disabled=!!$('borderError').textContent;
    }
  }
}
$('png').onchange=()=>importPng($('png'),null);
$('frameFile').onchange=()=>importPng($('frameFile'),draft);
function pointer(e) {
  const box=canvas.getBoundingClientRect();
  return [(e.clientX-box.left)*canvas.width/box.width,(e.clientY-box.top)*canvas.height/box.height];
}
canvas.onpointerdown=e=>{
  if (draft) return;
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
$('dataZip').onclick=()=>{
  const matches=labels.map(({id,tag,types,priority})=>({id,tag,types,priority}));
  const files=new Map([
    ['pack.mcmeta',JSON.stringify({pack:{description:'Vitals · Entity Labels',min_format:[107,1],max_format:[107,1]}})],
    ['data/vitals/vitals/labels.json',JSON.stringify(matches,null,2)]
  ]);
  for (const [name,group] of Object.entries(groups)) {
    if (matches.some(l=>l.types.includes(`#vitals:${name}`)))
      files.set(`data/vitals/tags/entity_type/${name}.json`,JSON.stringify(group));
  }
  download('Vitals-Labels.zip',pack(files));
};
$('json').onclick=()=>download('layout.json',new Blob([serialize()],{type:'application/json'}));
$('zip').onclick=()=>{
  const styles=Object.fromEntries(labels.map(({id,text,color,border,overhead})=>[id,{text,color,border,overhead}]));
  const borders=Object.fromEntries(Object.entries(appearance.borders).filter(([id])=>labels.some(l=>l.border===id)));
  const files=new Map([
    ['pack.mcmeta',JSON.stringify({pack:{description:'Vitals · Custom HUD',min_format:[88,0],max_format:[88,0]}})],
    ['assets/vitals/layout.json',serialize()],
    ['assets/vitals/labels.json',JSON.stringify({labels:styles,borders},null,2)]
  ]);
  const textures=[...layout.focus,...layout.mob,...layout.player];
  for (const b of Object.values(borders)) textures.push(b.focusFrame,b.mobFrame);
  for (const l of textures) if (l?.texture)
    files.set(l.texture.replace('vitals:','assets/vitals/'),assets.get(l.texture).data);
  download('Vitals-HUD.zip',pack(files));
};
selectPanel($('panels').firstElementChild);
picker.selectedIndex=labels.length ? 1 : 0;
selectLabel();
