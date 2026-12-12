(() => {
const {floodFill,replaceColor,rgba,hex,parseHex,paintPixelStroke,constrainShapeEnd,snapLineEnd,paintPixelShape} = globalThis.AzbPixels;
const $=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}),overlay=$('preview'),pc=overlay.getContext('2d');
const layer=document.createElement('canvas'),lc=layer.getContext('2d');
let colors=[[99,102,241,255],[255,255,255,255]],selected=0,tool='brush',zoom=1,drawing=null,history=[],future=[],dirty=false;
let selection=null,selectDrag=null,clipboard=null,clipboardShape=null;
let resizeDrag=null;
let floatingSelection=null;
const selectionBounds=document.createElement('div');selectionBounds.className='selection-bounds';selectionBounds.hidden=true;document.querySelector('.canvas-wrap').append(selectionBounds);
let textObjects=[],activeText=null,textDrag=null,textSeq=0,textEditSaved=false,syncingTextFields=false;
const textFrame=document.createElement('div');textFrame.className='text-bounds';textFrame.hidden=true;textFrame.title='Drag to move this text';
const textBake=document.createElement('button');textBake.type='button';textBake.className='text-bake';textBake.textContent='Bake';textBake.title='Paint this text into the canvas';textFrame.append(textBake);document.querySelector('.canvas-wrap').append(textFrame);
const lassoIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6.5c2.2-2.4 7-2.6 9.2.2 1.8 2.2 2.6 2.4 3.2 4.6.8 2.8-.6 5-2.8 6-2.4 1.1-3.2 3.2-5.8 3.2-2.8 0-4-.8-5.2-2.6-1.4-2 .4-4.4 1.8-6.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="2.2 1.8"/></svg>';
const tools=[['select','⬚','Select','S'],['lasso',lassoIcon,'Lasso','K'],['brush','⌁','Brush','B'],['pencil','✎','Pencil','P'],['eraser','▱','Eraser','E'],['fill','◩','Fill','F'],['replace','◉','Replace Color','G'],['picker','⌾','Picker','I'],['line','╱','Line','L'],['rectangle','□','Rectangle','R'],['ellipse','○','Ellipse','O'],['text','T','Text','T']];
for(const [id,icon,name,key]of tools){const b=document.createElement('button');b.innerHTML=`<span>${icon}</span>${name}`;b.title=id==='picker'?`${name} (${key}) · Hold Ctrl`:`${name} (${key})`;b.dataset.tool=id;b.onclick=()=>setTool(id);$('tools').append(b);}
function setTool(t){if(drawing||selectDrag||textDrag)return;tool=t;$('replaceOptions').hidden=t!=='replace'&&t!=='fill';document.querySelectorAll('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===t);b.setAttribute('aria-pressed',b.dataset.tool===t)});const hint=t==='select'?'Drag a rectangle; drag inside to move':t==='lasso'?'Drag a freeform shape; release to close it':t==='picker'?'Click to sample RGBA':t==='text'?'Click to place text. Drag a text box to move it, edit it, then Bake':t==='fill'?'Click to fill a connected color within the tolerance and any selection':t==='replace'?'Click a color to replace it. A selection limits the change':t==='line'?'Drag to draw. Hold Shift to snap to 45°':'Drag to draw';$('status').textContent=t==='text'&&activeText?'Text · Drag the box to move it · Edit the text, then Bake to paint it in':`${tools.find(v=>v[0]===t)[2]} · ${hint}`;}
function syncColor(){const c=colors[selected];$('color').value=hex(c).slice(0,7);$('hex').value=hex(c);['r','g','b','a'].forEach((id,i)=>$(id).value=c[i]);$('alpha').value=c[3];if(document.activeElement!==$('alphaNumber'))$('alphaNumber').value=c[3];colors.forEach((c,i)=>{$(i?'secondaryColor':'primaryColor').style.background=`linear-gradient(${rgba(c)},${rgba(c)}), repeating-conic-gradient(#ddd 0% 25%,white 0% 50%) 0/12px 12px`;$(i?'secondaryColor':'primaryColor').classList.toggle('active',selected===i);});recolorSelectedText();}
$('primaryColor').onclick=()=>{selected=0;syncColor()};$('secondaryColor').onclick=()=>{selected=1;syncColor()};$('swap').onclick=()=>{colors.reverse();syncColor()};
$('color').oninput=e=>{colors[selected]=[...parseHex(e.target.value).slice(0,3),colors[selected][3]];syncColor()};
$('hex').onchange=e=>{const c=parseHex(e.target.value);if(c)colors[selected]=c;syncColor()};
['r','g','b','a'].forEach((id,i)=>$(id).onchange=e=>{colors[selected][i]=Math.max(0,Math.min(255,Math.round(Number(e.target.value)||0)));syncColor()});
for(const value of ['#111827','#64748b','#cbd5e1','#ffffff','#ef4444','#f97316','#f59e0b','#facc15','#84cc16','#22c55e','#14b8a6','#06b6d4','#0ea5e9','#3b82f6','#6366f1','#8b5cf6','#d946ef','#ec4899','#fda4af','#fed7aa','#fef08a','#bbf7d0','#a5f3fc','#c4b5fd']){const b=document.createElement('button');b.style.background=value;b.title=value;b.setAttribute('aria-label',value);b.onclick=()=>{colors[selected]=[...parseHex(value).slice(0,3),colors[selected][3]];syncColor()};$('palette').append(b);}
function snapshot(){return ctx.getImageData(0,0,canvas.width,canvas.height)}
function cloneTexts(list=textObjects){return list.map(t=>({id:t.id,x:t.x,y:t.y,text:t.text,size:t.size,color:[...t.color]}));}
function historyEntry(image){if(image&&image.image)return {image:image.image,texts:cloneTexts(image.texts||[]),activeText:image.activeText??null};return {image:image&&image.data?image:snapshot(),texts:cloneTexts(),activeText};}
function remember(image){history.push(historyEntry(image));while(history.length>20||history.length>1&&history.reduce((s,x)=>s+x.image.data.byteLength,0)>128*1024*1024)history.shift();future=[];dirty=true;buttons()}
function buttons(){selectionButtons();$('undo').disabled=!history.length;$('redo').disabled=!future.length}
function restore(entry){const image=entry.image||entry;resize(image.width,image.height);ctx.putImageData(image,0,0);textObjects=cloneTexts(entry.texts||[]);textSeq=textObjects.reduce((m,t)=>Math.max(m,t.id),textSeq);activeText=textObjects.some(t=>t.id===entry.activeText)?entry.activeText:null;textEditSaved=false;const obj=textObjects.find(t=>t.id===activeText);if(obj){syncingTextFields=true;$('text').value=obj.text;$('fontSize').value=String(obj.size);syncingTextFields=false;}outline();}
$('undo').onclick=()=>{if(drawing||selectDrag||textDrag||!history.length)return;future.push(historyEntry());restore(history.pop());dirty=true;buttons()};
$('redo').onclick=()=>{if(drawing||selectDrag||textDrag||!future.length)return;history.push(historyEntry());restore(future.pop());dirty=true;buttons()};
function resize(w,h){stopZoom();deselect();canvas.width=overlay.width=layer.width=w;canvas.height=overlay.height=layer.height=h;setZoom();$('dimensions').textContent=`${w} × ${h} px`}
function setZoom(){renderGrid();const preset=[0.5,0.75,1,1.5,2,4,8,16,32,64].includes(zoom);$('customZoom').hidden=preset;$('customZoom').value=String(zoom);$('customZoom').textContent=(Math.round(zoom*1000)/10)+'%';$('zoom').value=String(zoom);document.querySelector('.canvas-wrap').style.width=canvas.width*zoom+'px';document.querySelector('.canvas-wrap').style.height=canvas.height*zoom+'px'}
let zoomTarget=zoom,zoomFrame=null,zoomAnchor=null,zoomLastTime=0;
function stopZoom(){if(zoomFrame!==null)cancelAnimationFrame(zoomFrame);zoomFrame=null;zoomTarget=zoom;zoomAnchor=null;}
function animateZoom(time){
  zoomFrame=null;
  if(drawing||selectDrag||resizeDrag||textDrag){stopZoom();return;}
  const dt=Math.min(50,Math.max(1,time-zoomLastTime));zoomLastTime=time;
  const remaining=zoomTarget-zoom;
  zoom=Math.abs(remaining)<0.0001?zoomTarget:zoom+remaining*(1-Math.exp(-dt/65));
  setZoom();outline();
  if(zoomAnchor){const after=document.querySelector('.canvas-wrap').getBoundingClientRect();workspace.scrollLeft+=after.left+zoomAnchor.x*zoom-zoomAnchor.clientX;workspace.scrollTop+=after.top+zoomAnchor.y*zoom-zoomAnchor.clientY;}
  if(zoom!==zoomTarget)zoomFrame=requestAnimationFrame(animateZoom);else zoomAnchor=null;
}
$('zoom').onchange=e=>{const next=+e.target.value;stopZoom();zoom=zoomTarget=next;setZoom();outline()};
const workspace=document.querySelector('.workspace');
workspace.addEventListener('wheel',e=>{
  if(!e.ctrlKey)return;e.preventDefault();
  if(drawing||selectDrag||resizeDrag||textDrag||!e.deltaY)return;
  const unit=e.deltaMode===1?16:e.deltaMode===2?workspace.clientHeight:1;
  const delta=Math.max(-100,Math.min(100,e.deltaY*unit));
  zoomTarget=Math.max(0.5,Math.min(64,zoomTarget*Math.exp(-delta*0.0008)));
  const before=document.querySelector('.canvas-wrap').getBoundingClientRect();
  zoomAnchor={x:(e.clientX-before.left)/zoom,y:(e.clientY-before.top)/zoom,clientX:e.clientX,clientY:e.clientY};
  if(zoomFrame===null){zoomLastTime=performance.now();zoomFrame=requestAnimationFrame(animateZoom);}
},{passive:false});

function point(e,unclamped=false){const b=overlay.getBoundingClientRect();if(unclamped)return {x:(e.clientX-b.left)*canvas.width/b.width,y:(e.clientY-b.top)*canvas.height/b.height};return {x:Math.max(0,Math.min(canvas.width-1,(e.clientX-b.left)*canvas.width/b.width)),y:Math.max(0,Math.min(canvas.height-1,(e.clientY-b.top)*canvas.height/b.height))}}
function renderStroke(){const d=drawing;lc.clearRect(0,0,layer.width,layer.height);lc.strokeStyle=lc.fillStyle=rgba(d.color);lc.lineWidth=d.size;lc.lineCap=lc.lineJoin='round';lc.beginPath();
  if(d.tool==='pencil'&&d.pixelArt){const image=lc.createImageData(layer.width,layer.height);paintPixelStroke(image,d.points,d.color);lc.putImageData(image,0,0);}
  else if(d.pixelArt&&['rectangle','ellipse','line'].includes(d.tool)){const first=d.points[0],last=d.points.at(-1),a={x:Math.floor(first.x),y:Math.floor(first.y)},raw={x:Math.floor(last.x),y:Math.floor(last.y)};let b=d.tool==='line'?raw:constrainShapeEnd(a,raw,d.shiftKey);if(d.tool==='line'&&d.shiftKey){const s=snapLineEnd(a,raw);b={x:Math.round(s.x),y:Math.round(s.y)};}const image=lc.createImageData(layer.width,layer.height);paintPixelShape(image,a,b,d.tool,d.style,d.size,d.color);lc.putImageData(image,0,0);}
  else if(['brush','pencil','eraser'].includes(d.tool)){const pts=d.points;if(pts.length===1){lc.arc(pts[0].x,pts[0].y,d.size/2,0,Math.PI*2);lc.fill()}else{lc.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))lc.lineTo(p.x,p.y);lc.stroke()}}
  else{const a=d.points[0],raw=d.points.at(-1),b=d.tool==='line'?(d.shiftKey?snapLineEnd(a,raw):raw):constrainShapeEnd(a,raw,d.shiftKey);if(d.tool==='line'){lc.moveTo(a.x,a.y);lc.lineTo(b.x,b.y);lc.stroke()}else{if(d.tool==='rectangle')lc.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));else lc.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,Math.PI*2);if(d.style!=='stroke')lc.fill();if(d.style!=='fill')lc.stroke();}}
  ctx.putImageData(d.before,0,0);ctx.save();ctx.globalCompositeOperation=d.tool==='eraser'?'destination-out':'source-over';ctx.drawImage(layer,0,0);ctx.restore();
}

function selectionContains(s,x,y){
  if(!s)return false;
  const px=Math.floor(x),py=Math.floor(y);
  if(px<s.x||py<s.y||px>=s.x+s.w||py>=s.y+s.h)return false;
  return !s.mask||!!s.mask[(py-s.y)*s.w+(px-s.x)];
}
function applyMaskAlpha(pixels,mask){
  if(!mask)return pixels;
  const data=pixels.data;
  for(let i=0;i<mask.length;i++)if(!mask[i])data[i*4+3]=0;
  return pixels;
}
function punchHole(s){
  if(!s.mask){ctx.clearRect(s.x,s.y,s.w,s.h);return;}
  const img=ctx.getImageData(s.x,s.y,s.w,s.h),data=img.data;
  for(let i=0;i<s.mask.length;i++)if(s.mask[i])data[i*4+3]=0;
  ctx.putImageData(img,s.x,s.y);
}
function makeMaskStamp(mask,w,h){
  const stamp=document.createElement('canvas');stamp.width=w;stamp.height=h;
  const c=stamp.getContext('2d'),img=c.createImageData(w,h);
  for(let i=0;i<mask.length;i++)if(mask[i])img.data[i*4+3]=255;
  c.putImageData(img,0,0);return stamp;
}
function readMask(source){
  const data=source.getContext('2d').getImageData(0,0,source.width,source.height).data,next=new Uint8Array(source.width*source.height);
  let count=0;
  for(let i=0;i<next.length;i++){next[i]=data[i*4+3]>127?1:0;count+=next[i];}
  if(!count)next.fill(1);return next;
}
function transformMask(mask,sw,sh,action,dw,dh){
  if(!mask)return null;
  if(action==='invert')return mask;
  const src=makeMaskStamp(mask,sw,sh),dst=document.createElement('canvas');dst.width=dw;dst.height=dh;
  const c=dst.getContext('2d');c.imageSmoothingEnabled=false;
  if(action==='rotateRight'){c.translate(dw,0);c.rotate(Math.PI/2);}
  else if(action==='rotateLeft'){c.translate(0,dh);c.rotate(-Math.PI/2);}
  else if(action==='flipHorizontal'){c.translate(dw,0);c.scale(-1,1);}
  else if(action==='flipVertical'){c.translate(0,dh);c.scale(1,-1);}
  c.drawImage(src,0,0,action==='resize'?dw:src.width,action==='resize'?dh:src.height);
  return readMask(dst);
}
function scaleMask(mask,sw,sh,dw,dh){
  if(!mask)return null;
  if(sw===dw&&sh===dh)return new Uint8Array(mask);
  return transformMask(mask,sw,sh,'resize',dw,dh);
}
function transformPath(path,sw,sh,action,dw,dh){
  if(!path||action==='invert')return path||null;
  return path.map(p=>action==='rotateRight'?{x:sh-p.y,y:p.x}:action==='rotateLeft'?{x:p.y,y:sw-p.x}:action==='flipHorizontal'?{x:sw-p.x,y:p.y}:action==='flipVertical'?{x:p.x,y:sh-p.y}:{x:p.x*dw/sw,y:p.y*dh/sh});
}
function cloneShape(s){
  if(!s?.mask)return null;
  return {mask:new Uint8Array(s.mask),path:s.path&&s.path.map(p=>({x:p.x,y:p.y}))};
}
function lassoPoint(e){
  const p=point(e,true);
  p.x=Math.max(0,Math.min(canvas.width,p.x));p.y=Math.max(0,Math.min(canvas.height,p.y));
  if($('pixelArt').checked){p.x=Math.round(p.x);p.y=Math.round(p.y);}
  return p;
}
function maskFromPolygon(points){
  if(points.length<3)return null;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const p of points){minX=Math.min(minX,p.x);minY=Math.min(minY,p.y);maxX=Math.max(maxX,p.x);maxY=Math.max(maxY,p.y);}
  const x0=Math.max(0,Math.floor(minX)),y0=Math.max(0,Math.floor(minY));
  const x1=Math.min(canvas.width,Math.ceil(maxX)),y1=Math.min(canvas.height,Math.ceil(maxY));
  const w=x1-x0,h=y1-y0;
  if(w<1||h<1)return null;
  const mask=new Uint8Array(w*h);let count=0,n=points.length;
  for(let py=0;py<h;py++){
    const y=y0+py+0.5,xs=[];
    for(let i=0;i<n;i++){
      const a=points[i],b=points[(i+1)%n];
      if(a.y===b.y)continue;
      const ymin=a.y<b.y?a.y:b.y,ymax=a.y<b.y?b.y:a.y;
      if(y<ymin||y>=ymax)continue;
      xs.push(a.x+(y-a.y)/(b.y-a.y)*(b.x-a.x));
    }
    xs.sort((a,b)=>a-b);
    for(let i=0;i+1<xs.length;i+=2){
      const left=Math.max(0,Math.ceil(xs[i]-x0-0.5-1e-6)),right=Math.min(w-1,Math.floor(xs[i+1]-x0-0.5+1e-6));
      for(let px=left;px<=right;px++){mask[py*w+px]=1;count++;}
    }
  }
  if(!count)return null;
  const path=points.map(p=>({x:p.x-x0,y:p.y-y0}));
  return {x:x0,y:y0,w,h,mask,path,maskStamp:makeMaskStamp(mask,w,h)};
}
function strokeMarch(build){
  pc.save();pc.beginPath();pc.lineWidth=1/zoom;pc.lineJoin='round';pc.lineCap='round';build();
  pc.strokeStyle='white';pc.stroke();pc.setLineDash([5/zoom,4/zoom]);pc.strokeStyle='#4244bb';pc.stroke();pc.restore();
}
function strokeSelectionOutline(s){
  strokeMarch(()=>{
    if(s.path&&s.path.length>1){
      pc.moveTo(s.x+s.path[0].x,s.y+s.path[0].y);
      for(let i=1;i<s.path.length;i++)pc.lineTo(s.x+s.path[i].x,s.y+s.path[i].y);
      pc.closePath();
    }else pc.rect(s.x+.5/zoom,s.y+.5/zoom,Math.max(0,s.w-1/zoom),Math.max(0,s.h-1/zoom));
  });
}
function strokeLassoPreview(pts){
  if(!pts.length)return;
  strokeMarch(()=>{pc.moveTo(pts[0].x,pts[0].y);for(let i=1;i<pts.length;i++)pc.lineTo(pts[i].x,pts[i].y);});
  if(pts.length>1){pc.save();pc.globalAlpha=.5;pc.lineWidth=1/zoom;pc.setLineDash([4/zoom,3/zoom]);pc.strokeStyle='#4244bb';pc.beginPath();pc.moveTo(pts.at(-1).x,pts.at(-1).y);pc.lineTo(pts[0].x,pts[0].y);pc.stroke();pc.restore();}
}
function selectionButtons(){for(const id of ['copy','cut','deleteSelection','deselect'])$(id).disabled=!selection||!!selectDrag;}
function outline(){pc.clearRect(0,0,overlay.width,overlay.height);for(const obj of textObjects)drawTextObject(pc,obj);if(selection)strokeSelectionOutline(selection);if(selectDrag?.mode==='lasso')strokeLassoPreview(selectDrag.points);selectionBounds.hidden=!selection;selectionBounds.classList.toggle('freeform',!!selection?.path);if(selection){selectionBounds.style.left=selection.x*zoom+'px';selectionBounds.style.top=selection.y*zoom+'px';selectionBounds.style.width=selection.w*zoom+'px';selectionBounds.style.height=selection.h*zoom+'px';}layoutTextFrame();selectionButtons();}
function deselect(){if(selectDrag)return;selection=null;floatingSelection=null;outline();}
function selectAll(){if(drawing||selectDrag)return;setTool('select');deselect();selection={x:0,y:0,w:canvas.width,h:canvas.height};outline();}
function deleteSelection(){if(!selection||drawing||selectDrag)return;remember();if(floatingSelection)ctx.putImageData(floatingSelection.background,0,0);else punchHole(selection);deselect();}
async function copySelection(cut=false){if(!selection||drawing||selectDrag)return;const s={...selection};clipboard=floatingSelection?floatingSelection.pixels:applyMaskAlpha(ctx.getImageData(s.x,s.y,s.w,s.h),s.mask);clipboardShape=cloneShape(s);const temp=document.createElement('canvas');temp.width=s.w;temp.height=s.h;temp.getContext('2d').putImageData(clipboard,0,0);const blobPromise=new Promise(resolve=>temp.toBlob(resolve,'image/png'));
  // Capture/cut synchronously so a clipboard permission prompt cannot change the target.
  if(cut)deleteSelection();
  try{if(!navigator.clipboard?.write||!globalThis.ClipboardItem)throw Error();await navigator.clipboard.write([new ClipboardItem({'image/png':blobPromise})]);$('status').textContent=cut?'Selection cut to clipboard':'Selection copied to clipboard';}
  catch{$('status').textContent='Copied inside AzbPaint. System clipboard unavailable in this browser.';}
}

function makeSelectionStamp(pixels){const stamp=document.createElement('canvas');stamp.width=pixels.width;stamp.height=pixels.height;stamp.getContext('2d').putImageData(pixels,0,0);return stamp;}
function blendSelection(pixels,x,y,mode,stamp,mask,maskStamp){
  if(mode==='replace'&&!mask){ctx.putImageData(pixels,x,y);return;}
  const source=stamp||makeSelectionStamp(pixels);
  ctx.save();ctx.globalAlpha=1;
  if(mode==='replace'){ctx.globalCompositeOperation='destination-out';ctx.drawImage(maskStamp||makeMaskStamp(mask,pixels.width,pixels.height),x,y);ctx.globalCompositeOperation='source-over';}
  else ctx.globalCompositeOperation=mode;
  ctx.drawImage(source,x,y);ctx.restore();
}

function pastePixels(im,shape){if(drawing||selectDrag)return;if(im.width>4096||im.height>4096||im.width<1||im.height<1){$('status').textContent='Could not paste this image (maximum 4096 × 4096).';return;}setTool('select');deselect();const existing=snapshot();remember(existing);const grew=im.width>canvas.width||im.height>canvas.height;if(grew){const nextW=Math.max(canvas.width,im.width),nextH=Math.max(canvas.height,im.height);resize(nextW,nextH);ctx.putImageData(existing,0,0);$('status').textContent=`Canvas resized to ${nextW} × ${nextH} px to fit the pasted image`;}const w=im.width,h=im.height;const source=makeSelectionStamp(im);const pixels=source.getContext('2d').getImageData(0,0,w,h);const shaped=shape?.mask&&im.width===w&&im.height===h&&shape.mask.length===w*h?shape:null;const maskStamp=shaped?makeMaskStamp(shaped.mask,w,h):null;floatingSelection={pixels,stamp:makeSelectionStamp(pixels),background:snapshot()};blendSelection(pixels,0,0,$('selectionBlend').value,floatingSelection.stamp,shaped?.mask,maskStamp);selection={x:0,y:0,w,h};if(shaped){selection.mask=new Uint8Array(shaped.mask);selection.path=shaped.path&&shaped.path.map(p=>({x:p.x,y:p.y}));selection.maskStamp=maskStamp;}outline();return grew;}
async function pasteBlob(blob){const image=await createImageBitmap(blob);try{if(image.width>4096||image.height>4096)throw Error('Image too large');const temp=document.createElement('canvas');temp.width=image.width;temp.height=image.height;const c=temp.getContext('2d');c.drawImage(image,0,0);pastePixels(c.getImageData(0,0,temp.width,temp.height));}finally{image.close();}}
function pasteClipboard(){if(drawing||selectDrag||resizeDrag||textDrag)return;if(clipboard){const grew=pastePixels(clipboard,clipboardShape);if(grew===false)$('status').textContent='Pasted AzbPaint selection · For the system clipboard, press Ctrl+V';}else $('status').textContent='Press Ctrl+V to paste an image from your clipboard (no clipboard permission request).';}

function selectionStart(e,p,mode){
  stopZoom();
  if(e.button!==0)return;if(activeText){activeText=null;textEditSaved=false;}const x=Math.floor(p.x),y=Math.floor(p.y),s=selection;overlay.setPointerCapture(e.pointerId);
  if(mode==='resize'||(s&&selectionContains(s,x,y))){
    const priorFloating=floatingSelection,before=snapshot();
    if(!floatingSelection){
      const pixels=applyMaskAlpha(ctx.getImageData(s.x,s.y,s.w,s.h),s.mask);
      punchHole(s);const background=snapshot();ctx.putImageData(before,0,0);
      floatingSelection={pixels,background,stamp:makeSelectionStamp(pixels)};
    }
    selectDrag={mode:mode||'move',start:mode==='resize'?{x:p.x,y:p.y}:{x,y},original:{...s},before,priorFloating,changed:false,blend:$('selectionBlend').value};
    if(mode==='resize')selectDrag.source=floatingSelection;
  }else if(tool==='lasso'){floatingSelection=null;selection=null;selectDrag={mode:'lasso',points:[lassoPoint(e)]};}
  else{floatingSelection=null;selection=null;selectDrag={mode:'select',start:{x,y}};}
  selectDrag.pointerId=e.pointerId;outline();
}

function selectionResizeRect(s,corner,dx,dy,keepRatio){
  const west=corner.includes('w'),north=corner.includes('n');
  let w=s.w+(west?-dx:dx),h=s.h+(north?-dy:dy);
  if(keepRatio){
    const sw=w/s.w,sh=h/s.h;
    let scale=Math.abs(sw-1)>=Math.abs(sh-1)?sw:sh;
    scale=Math.max(Math.max(1/s.w,1/s.h),Math.min(Math.min(4096/s.w,4096/s.h),scale));
    w=Math.round(s.w*scale);h=Math.round(s.h*scale);
  }else{w=Math.max(1,Math.min(4096,Math.round(w)));h=Math.max(1,Math.min(4096,Math.round(h)));}
  return {x:west?s.x+s.w-w:s.x,y:north?s.y+s.h-h:s.y,w,h};
}
function selectionResizeMove(p,shiftKey){
  const d=selectDrag,s=d.original;
  const next=selectionResizeRect(s,d.corner,p.x-d.start.x,p.y-d.start.y,shiftKey);
  if(!d.changed&&(next.w!==s.w||next.h!==s.h)){remember();d.changed=true;}
  if(d.changed){
    const stamp=document.createElement('canvas');stamp.width=next.w;stamp.height=next.h;
    const c=stamp.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(d.source.stamp,0,0,next.w,next.h);
    const pixels=c.getImageData(0,0,next.w,next.h);
    if(s.mask){next.mask=scaleMask(s.mask,s.w,s.h,next.w,next.h);next.path=s.path&&s.path.map(pt=>({x:pt.x*next.w/s.w,y:pt.y*next.h/s.h}));next.maskStamp=makeMaskStamp(next.mask,next.w,next.h);}
    floatingSelection={pixels,stamp,background:d.source.background};
    ctx.putImageData(d.source.background,0,0);blendSelection(pixels,next.x,next.y,d.blend,stamp,next.mask,next.maskStamp);selection=next;
  }
  outline();
}

function selectionMove(p,shiftKey=false,force=false){
  if(selectDrag.mode==='lasso'){
    const pts=selectDrag.points,last=pts.at(-1),dx=p.x-last.x,dy=p.y-last.y,min=force?1e-4:Math.max(0.15,0.75/zoom);
    if(dx*dx+dy*dy>=min*min)pts.push({x:p.x,y:p.y});
    outline();return;
  }
  if(selectDrag.mode==='resize'){selectionResizeMove(p,shiftKey);return;}
  const d=selectDrag,x=Math.floor(p.x),y=Math.floor(p.y);
  if(d.mode==='select'){selection=x===d.start.x&&y===d.start.y?null:{x:Math.min(x,d.start.x),y:Math.min(y,d.start.y),w:Math.abs(x-d.start.x)+1,h:Math.abs(y-d.start.y)+1};}
  else{const s=d.original,nx=s.x+x-d.start.x,ny=s.y+y-d.start.y;
    if(!d.changed&&(nx!==s.x||ny!==s.y)){remember();d.changed=true;}
    if(d.changed){const f=floatingSelection;ctx.putImageData(f.background,0,0);blendSelection(f.pixels,nx,ny,d.blend,f.stamp,s.mask,s.maskStamp);selection={...s,x:nx,y:ny};}
  }outline();
}
function selectionFinish(e,cancel=false){
  if(!selectDrag)return;const d=selectDrag;
  if(cancel){if(d.mode==='move'||d.mode==='resize'){ctx.putImageData(d.before,0,0);selection=d.original;floatingSelection=d.priorFloating;if(d.changed)history.pop();}else{selection=null;floatingSelection=null;}}
  else if(d.mode==='lasso'){selection=maskFromPolygon(d.points);floatingSelection=null;}
  selectDrag=null;if(overlay.hasPointerCapture(e.pointerId))overlay.releasePointerCapture(e.pointerId);outline();buttons();
}
$('copy').onclick=()=>copySelection();$('cut').onclick=()=>copySelection(true);$('paste').onclick=pasteClipboard;$('deleteSelection').onclick=deleteSelection;$('deselect').onclick=deselect;
window.addEventListener('paste',async e=>{
  if(isEditingText(e.target)||dialogOpen())return;
  if(drawing||selectDrag||resizeDrag||textDrag){e.preventDefault();return;}
  const item=Array.from(e.clipboardData?.items||[]).find(i=>i.type.startsWith('image/'));
  if(item){e.preventDefault();try{await pasteBlob(item.getAsFile());}catch{$('status').textContent='Could not paste this image (maximum 4096 × 4096).';}}
  else if(clipboard){e.preventDefault();pastePixels(clipboard,clipboardShape);}
  else $('status').textContent='No image found in the clipboard. Copy an image, then press Ctrl+V.';
});

function editColorRegion(mode,x,y,color){
  const tolerance=+$('replaceTolerance').value;
  if(floatingSelection&&selection){
    const s=selection,im=floatingSelection.pixels;
    const allow=(px,py)=>px>=0&&py>=0&&px<s.w&&py<s.h&&(!s.mask||!!s.mask[py*s.w+px]);
    const changed=mode==='fill'?selectionContains(s,x,y)&&floodFill(im,x-s.x,y-s.y,color,tolerance,allow):replaceColor(im,pixelAt(snapshot(),x,y),color,tolerance,allow);
    if(!changed)return;
    remember();floatingSelection.stamp=makeSelectionStamp(im);
    ctx.putImageData(floatingSelection.background,0,0);
    blendSelection(im,s.x,s.y,$('selectionBlend').value,floatingSelection.stamp,s.mask,s.maskStamp);
    return;
  }
  const im=snapshot(),allow=selection?(px,py)=>selectionContains(selection,px,py):null;
  const changed=mode==='fill'?floodFill(im,x,y,color,tolerance,allow):replaceColor(im,pixelAt(im,x,y),color,tolerance,allow);
  if(changed){remember();ctx.putImageData(im,0,0);}
}
function pixelAt(im,x,y){const i=(y*im.width+x)*4;return Array.from(im.data.slice(i,i+4));}
function selectedText(){return textObjects.find(t=>t.id===activeText)||null;}
function textLines(text){return String(text).replace(/\r\n?/g,'\n').split('\n');}
function textGap(size){return Math.round(size*1.2);}
function textBounds(obj){
  ctx.save();ctx.font=`${obj.size}px "Segoe UI", sans-serif`;
  const lines=textLines(obj.text);let width=0;
  for(const line of lines)width=Math.max(width,ctx.measureText(line).width);
  ctx.restore();
  const pad=4,height=Math.max(obj.size,(lines.length-1)*textGap(obj.size)+obj.size);
  return {x:obj.x-pad,y:obj.y-pad,w:Math.max(12,Math.ceil(width))+pad*2,h:Math.ceil(height)+pad*2};
}
function hitText(x,y){for(let i=textObjects.length-1;i>=0;i--){const b=textBounds(textObjects[i]);if(x>=b.x&&y>=b.y&&x<b.x+b.w&&y<b.y+b.h)return textObjects[i];}return null;}
function drawTextObject(target,obj){const lines=textLines(obj.text),gap=textGap(obj.size);target.save();target.fillStyle=rgba(obj.color);target.font=`${obj.size}px "Segoe UI", sans-serif`;target.textBaseline='top';lines.forEach((line,i)=>target.fillText(line,obj.x,obj.y+i*gap));target.restore();}
function layoutTextFrame(){const obj=selectedText();$('bakeText').hidden=!obj;if(!obj){textFrame.hidden=true;return;}const b=textBounds(obj);textFrame.hidden=false;textFrame.style.left=b.x*zoom+'px';textFrame.style.top=b.y*zoom+'px';textFrame.style.width=Math.max(1,b.w*zoom)+'px';textFrame.style.height=Math.max(1,b.h*zoom)+'px';}
function discardTexts(){textObjects=[];activeText=null;textEditSaved=false;}
function selectTextObject(id){
  const obj=textObjects.find(t=>t.id===id)||null;
  if(activeText!==id)textEditSaved=false;
  if(obj&&selection){selection=null;floatingSelection=null;}
  activeText=obj?obj.id:null;
  if(obj){
    const i=textObjects.indexOf(obj);if(i!==textObjects.length-1){textObjects.splice(i,1);textObjects.push(obj);}
    syncingTextFields=true;$('text').value=obj.text;$('fontSize').value=String(obj.size);syncingTextFields=false;
    if(tool==='text'){colors[selected]=[...obj.color];syncColor();}
    $('status').textContent='Text · Drag the box to move it · Edit the text, then Bake to paint it in';
  }
  outline();
}
function recolorSelectedText(){if(syncingTextFields||tool!=='text')return;const obj=selectedText();if(!obj)return;const c=colors[selected];if(obj.color.every((v,i)=>v===c[i]))return;if(!textEditSaved){remember();textEditSaved=true;}obj.color=[...c];outline();}
function placeText(p,color){
  const text=$('text').value.replace(/\r\n?/g,'\n');
  if(!text.trim()){$('status').textContent='Text · Type something in the text box first';return;}
  const size=Math.max(6,Math.min(300,Math.round(+$('fontSize').value)||36));
  remember();const obj={id:++textSeq,x:p.x,y:p.y,text,size,color:[...color]};
  textObjects.push(obj);selectTextObject(obj.id);
}
function beginTextDrag(e,obj,p){
  selectTextObject(obj.id);
  const active=document.activeElement;
  if(active===$('text')||active===$('fontSize'))active.blur();
  textDrag={id:obj.id,pointerId:e.pointerId,startX:p.x,startY:p.y,originX:obj.x,originY:obj.y,changed:false};
  try{e.currentTarget.setPointerCapture(e.pointerId);}catch(err){}
  e.preventDefault();
}
function moveTextDrag(e){
  const d=textDrag;if(!d||e.pointerId!==d.pointerId)return;
  const obj=textObjects.find(t=>t.id===d.id);if(!obj)return;
  const p=point(e,true),nx=d.originX+p.x-d.startX,ny=d.originY+p.y-d.startY;
  if(!d.changed&&(Math.abs(nx-d.originX)>=0.5||Math.abs(ny-d.originY)>=0.5)){remember();d.changed=true;}
  if(d.changed){obj.x=nx;obj.y=ny;outline();}
}
function finishTextDrag(e,cancel=false){
  const d=textDrag;if(!d||e&&e.pointerId!==undefined&&e.pointerId!==d.pointerId)return;
  const obj=textObjects.find(t=>t.id===d.id);
  if(obj&&(cancel||!d.changed)){obj.x=d.originX;obj.y=d.originY;}
  if(cancel&&d.changed)history.pop();
  textDrag=null;outline();buttons();
}
function bakeActiveText(){
  const obj=selectedText();if(!obj||drawing||selectDrag||textDrag||resizeDrag)return;
  remember();if(obj.text.trim())drawTextObject(ctx,obj);
  textObjects=textObjects.filter(t=>t.id!==obj.id);activeText=null;textEditSaved=false;outline();
  $('status').textContent='Text baked into the canvas · Ctrl+Z to undo';
}
function deleteActiveText(){
  const obj=selectedText();if(!obj||drawing||selectDrag||textDrag)return;
  remember();textObjects=textObjects.filter(t=>t.id!==obj.id);activeText=null;textEditSaved=false;outline();
  $('status').textContent='Text removed · Ctrl+Z to undo';
}
function onTextFieldInput(){
  if(syncingTextFields)return;const obj=selectedText();if(!obj)return;
  const text=$('text').value.replace(/\r\n?/g,'\n'),size=Math.max(6,Math.min(300,Math.round(+$('fontSize').value)||36));
  if(text===obj.text&&size===obj.size)return;
  if(!textEditSaved){remember();textEditSaved=true;}
  obj.text=text;obj.size=size;outline();
}
textFrame.onpointerdown=e=>{if(e.button!==0||e.target===textBake||drawing||selectDrag||resizeDrag||textDrag)return;const obj=selectedText();if(!obj)return;stopZoom();beginTextDrag(e,obj,point(e,true));e.stopPropagation();};
textBake.onpointerdown=e=>{e.stopPropagation();};
textBake.onclick=e=>{e.stopPropagation();bakeActiveText();};
$('bakeText').onclick=()=>bakeActiveText();
$('text').addEventListener('input',onTextFieldInput);
$('fontSize').addEventListener('input',onTextFieldInput);
$('text').addEventListener('blur',()=>{textEditSaved=false;});
$('fontSize').addEventListener('blur',()=>{textEditSaved=false;});
window.addEventListener('pointermove',e=>{if(textDrag)moveTextDrag(e);});
window.addEventListener('pointerup',e=>{if(textDrag)finishTextDrag(e,false);});
window.addEventListener('pointercancel',e=>{if(textDrag)finishTextDrag(e,true);});
overlay.oncontextmenu=e=>e.preventDefault();
overlay.onpointerdown=e=>{if(ctrlPicker&&!ctrlPicker.active)activateCtrlPicker();stopZoom();if(drawing||selectDrag||textDrag||![0,2].includes(e.button))return;e.preventDefault();const p=point(e),color=[...colors[e.button===2?1:0]];
  const hit=hitText(p.x,p.y);
  if(hit&&tool==='picker'){colors[selected]=[...hit.color];syncColor();return}
  if(hit&&e.button===0){beginTextDrag(e,hit,point(e,true));return}
  if(hit)return;
  if(tool==='select'||tool==='lasso'){selectionStart(e,p);return}
  if(tool==='picker'){colors[selected]=Array.from(ctx.getImageData(Math.floor(p.x),Math.floor(p.y),1,1).data);syncColor();return}
  if(tool==='fill'||tool==='replace'){editColorRegion(tool,Math.floor(p.x),Math.floor(p.y),color);return}
  if(tool==='text'){placeText(p,color);return}
  remember();drawing={tool,color,shiftKey:e.shiftKey,pixelArt:$('pixelArt').checked,size:tool==='pencil'?1:+$('size').value,style:$('shapeStyle').value,points:[p],before:snapshot()};overlay.setPointerCapture(e.pointerId);renderStroke();
};
overlay.onpointermove=e=>{const p=selectDrag?.mode==='lasso'?lassoPoint(e):point(e,selectDrag?.mode==='move'||selectDrag?.mode==='resize');$('position').textContent=`${Math.floor(p.x)}, ${Math.floor(p.y)}`;if(textDrag)return;if(selectDrag){selectionMove(p,e.shiftKey);return}if(!drawing)return;drawing.shiftKey=e.shiftKey;drawing.points.push(p);renderStroke()};
function finish(e){if(!drawing)return;drawing=null;lc.clearRect(0,0,layer.width,layer.height);if(overlay.hasPointerCapture(e.pointerId))overlay.releasePointerCapture(e.pointerId)}
overlay.onpointerup=e=>{if(textDrag)return;if(selectDrag){if(selectDrag.mode==='resize')selectionResizeMove(point(e,true),e.shiftKey);else if(selectDrag.mode==='lasso')selectionMove(lassoPoint(e),false,true);selectionFinish(e);}else{if(drawing&&['rectangle','ellipse','line'].includes(drawing.tool)){drawing.shiftKey=e.shiftKey;drawing.points.push(point(e));renderStroke();}finish(e)}};overlay.onpointercancel=e=>{if(textDrag)return;if(selectDrag){selectionFinish(e,true);return}if(drawing){ctx.putImageData(drawing.before,0,0);history.pop();buttons()}finish(e)};
$('clear').onclick=()=>{if(confirm('Clear the entire canvas? You can undo this.')){deselect();remember();discardTexts();ctx.clearRect(0,0,canvas.width,canvas.height);outline();}};
$('new').onclick=()=>$('newDialog').showModal();$('newDialog').addEventListener('close',()=>{if($('newDialog').returnValue!=='create')return;remember();discardTexts();resize(Math.max(1,Math.min(4096,+$('width').value||960)),Math.max(1,Math.min(4096,+$('height').value||640)));$('filename').textContent='Untitled.png'});
$('open').onclick=()=>$('file').click();$('file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const image=await createImageBitmap(file);if(image.width>4096||image.height>4096){image.close();alert('Please choose an image up to 4096 × 4096 pixels.');return}if(dirty&&!confirm('Replace your current drawing? You can undo this.')){image.close();return}remember();discardTexts();resize(image.width,image.height);ctx.drawImage(image,0,0);image.close();$('filename').textContent=file.name.replace(/\.[^.]+$/,'')+'.png'}catch{alert('This image could not be opened. Try a PNG, JPEG, or WebP image.')}finally{e.target.value=''}};
$('save').onclick=()=>{const out=document.createElement('canvas');out.width=canvas.width;out.height=canvas.height;const c=out.getContext('2d');c.drawImage(canvas,0,0);for(const obj of textObjects)drawTextObject(c,obj);out.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=$('filename').textContent;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);dirty=false},'image/png');};
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function isEditingText(target){
  if(target.isContentEditable||target.tagName==='TEXTAREA')return true;
  return target.tagName==='INPUT'&&['text','search','email','url','tel','password','number'].includes((target.type||'text').toLowerCase());
}

let ctrlPicker=null,ctrlHeld=0;
function activateCtrlPicker(){if(!ctrlPicker||ctrlPicker.active)return;ctrlPicker.frame=null;setTool('picker');if(tool!=='picker'){ctrlPicker=null;return;}ctrlPicker.active=true;$('status').textContent='Picker · Click to sample RGBA · Release Ctrl to return';}
function armCtrlPicker(){if(ctrlPicker||drawing||selectDrag||resizeDrag||textDrag)return;ctrlPicker={previous:tool,active:tool==='picker'};if(!ctrlPicker.active)ctrlPicker.frame=requestAnimationFrame(activateCtrlPicker);}
function releaseCtrlPicker(){if(!ctrlPicker)return;if(ctrlPicker.frame)cancelAnimationFrame(ctrlPicker.frame);const previous=ctrlPicker.previous,active=ctrlPicker.active;ctrlPicker=null;if(active&&tool==='picker')setTool(previous);}
window.addEventListener('keydown',e=>{if(!contextMenu.hidden){if(e.ctrlKey||e.metaKey)closeSelectionMenu();else return;}if(e.key==='Shift'&&drawing&&['rectangle','ellipse','line'].includes(drawing.tool)){drawing.shiftKey=true;renderStroke();}if(isEditingText(e.target)||dialogOpen())return;const key=e.key.toLowerCase();if(resizeDrag){e.preventDefault();if(key==='escape')finishCanvasResize(true);return}if(textDrag){e.preventDefault();if(key==='escape')finishTextDrag({pointerId:textDrag.pointerId},true);return}if(key==='control'){if(!e.repeat){ctrlHeld++;if(ctrlHeld===1)armCtrlPicker();}return}if(ctrlPicker&&!ctrlPicker.active){cancelAnimationFrame(ctrlPicker.frame);ctrlPicker=null;}if(e.ctrlKey||e.metaKey){if(['a','c','u','x','z','y','s','o'].includes(key))e.preventDefault();if(key==='a')selectAll();if(key==='c')copySelection();if(key==='x'){if(e.shiftKey)cropSelection();else copySelection(true);}if(key==='i'&&e.shiftKey){e.preventDefault();transformSelection('invert');}if(key==='u')showColorShift();if(key==='z')$(e.shiftKey?'redo':'undo').click();if(key==='y')$('redo').click();if(key==='s')$('save').click();if(key==='o')$('open').click();return}if(/INPUT|SELECT/.test(e.target.tagName))return;if(key==='delete'||key==='backspace'){e.preventDefault();if(selection)deleteSelection();else deleteActiveText()}if(key==='escape'){if(selectDrag)selectionFinish({pointerId:selectDrag.pointerId},true);else if(activeText){activeText=null;textEditSaved=false;outline();setTool(tool);}else deselect()}const t=tools.find(t=>t[3].toLowerCase()===key);if(t)setTool(t[0]);if(key==='x')$('swap').click()});
window.addEventListener('keyup',e=>{if(e.key==='Control'){ctrlHeld=Math.max(0,ctrlHeld-1);if(!ctrlHeld)releaseCtrlPicker();}if(e.key==='Shift'&&drawing&&['rectangle','ellipse','line'].includes(drawing.tool)){drawing.shiftKey=false;renderStroke();}});
window.addEventListener('blur',()=>{ctrlHeld=0;releaseCtrlPicker();});

// Preview the new bounds while dragging; commit pixels and one undo state on release.
const canvasWrap=document.querySelector('.canvas-wrap');
const resizeGhost=document.createElement('div');resizeGhost.className='resize-outline';resizeGhost.hidden=true;canvasWrap.append(resizeGhost);
function previewCanvasResize(e){
  const d=resizeDrag;if(!d)return;
  const dx=Math.round((e.clientX-d.startX)/d.zoom),dy=Math.round((e.clientY-d.startY)/d.zoom);
  if(d.width)d.w=Math.max(1,Math.min(4096,d.originalW+(d.west?-dx:dx)));
  if(d.height)d.h=Math.max(1,Math.min(4096,d.originalH+(d.north?-dy:dy)));
  resizeGhost.style.width=d.w*d.zoom+'px';resizeGhost.style.height=d.h*d.zoom+'px';
  resizeGhost.style.left=(d.west?(d.originalW-d.w)*d.zoom:0)+'px';
  resizeGhost.style.top=(d.north?(d.originalH-d.h)*d.zoom:0)+'px';
  $('dimensions').textContent=d.w+' × '+d.h+' px';
  $('status').textContent='Resize canvas · Release to apply · Escape to cancel';
}
function finishCanvasResize(cancel=false){
  const d=resizeDrag;if(!d)return;resizeDrag=null;resizeGhost.hidden=true;
  if(!cancel&&(d.w!==d.originalW||d.h!==d.originalH)){
    const pixels=snapshot();remember();resize(d.w,d.h);
    const ox=d.west?d.w-d.originalW:0,oy=d.north?d.h-d.originalH:0;
    ctx.putImageData(pixels,ox,oy);
    if(ox||oy){for(const t of textObjects){t.x+=ox;t.y+=oy;}outline();}
  }
  if(d.handle.hasPointerCapture(d.pointerId))d.handle.releasePointerCapture(d.pointerId);
  $('dimensions').textContent=canvas.width+' × '+canvas.height+' px';
  $('status').textContent=cancel?'Canvas resize canceled':'Canvas · '+canvas.width+' × '+canvas.height+' px';
}
for(const edge of ['nw','n','ne','e','se','s','sw','w']){
  const handle=document.createElement('button');handle.className='resize-handle '+edge;
  handle.title='Drag to resize canvas';handle.setAttribute('aria-label','Resize canvas from '+({nw:'top left',n:'top',ne:'top right',e:'right',se:'bottom right',s:'bottom',sw:'bottom left',w:'left'})[edge]);
  handle.onpointerdown=e=>{
    stopZoom();
    if(e.button!==0||drawing||selectDrag||resizeDrag||textDrag)return;e.preventDefault();e.stopPropagation();
    resizeDrag={handle,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,zoom,originalW:canvas.width,originalH:canvas.height,w:canvas.width,h:canvas.height,west:edge.includes('w'),north:edge.includes('n'),width:edge!=='n'&&edge!=='s',height:edge!=='w'&&edge!=='e'};
    handle.setPointerCapture(e.pointerId);resizeGhost.hidden=false;previewCanvasResize(e);
  };
  handle.onpointermove=e=>{if(resizeDrag?.handle===handle)previewCanvasResize(e)};
  handle.onpointerup=e=>{if(resizeDrag?.handle===handle){previewCanvasResize(e);finishCanvasResize()}};
  handle.onpointercancel=()=>{if(resizeDrag?.handle===handle)finishCanvasResize(true)};
  handle.onlostpointercapture=()=>{if(resizeDrag?.handle===handle)finishCanvasResize(true)};
  canvasWrap.append(handle);
}


// Exact canvas dimensions, preserving RGBA pixels at the top-left origin.
$('dimensions').onclick=()=>{
  if(drawing||selectDrag||resizeDrag||textDrag)return;
  $('canvasWidth').value=canvas.width;$('canvasHeight').value=canvas.height;syncSizePreset('canvasSizePreset','canvasWidth','canvasHeight');
  $('dimensionsDialog').returnValue='cancel';$('dimensionsDialog').showModal();
  $('canvasWidth').focus();$('canvasWidth').select();
};
$('dimensionsDialog').addEventListener('close',()=>{
  if($('dimensionsDialog').returnValue!=='apply')return;
  const w=Number($('canvasWidth').value),h=Number($('canvasHeight').value);
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096)return;
  if(w===canvas.width&&h===canvas.height)return;
  const pixels=snapshot();remember();resize(w,h);ctx.putImageData(pixels,0,0);
  $('status').textContent='Canvas resized · '+w+' × '+h+' px · Ctrl+Z to undo';
});

workspace.addEventListener('pointerdown',e=>{
  if((tool!=='select'&&tool!=='lasso')||drawing||selectDrag||resizeDrag||e.button!==0||e.target===overlay)return;
  const p=point(e,true);
  if(selectionContains(selection,p.x,p.y))selectionStart(e,p);
  else if(e.target===workspace)deselect();
});


for(const corner of ['nw','ne','sw','se']){
  const handle=document.createElement('button');handle.className='resize-handle selection-handle '+corner;
  handle.title='Resize selection · Hold Shift to keep aspect ratio';
  handle.setAttribute('aria-label','Resize selection from '+({nw:'top left',ne:'top right',sw:'bottom left',se:'bottom right'})[corner]);
  handle.onpointerdown=e=>{
    stopZoom();
    if(e.button!==0||!selection||drawing||selectDrag||resizeDrag)return;
    e.preventDefault();e.stopPropagation();const p=point(e,true);
    selectionStart(e,p,'resize');
    if(selectDrag)selectDrag.corner=corner;
  };
  selectionBounds.append(handle);
}

function renderGrid(){
  const grid=$('gridOverlay');
  const step=(Number($('gridSize').value)||16)*zoom;
  grid.style.backgroundSize=`${step}px ${step}px`;
}
$('showGrid').onchange=()=>{$('gridOverlay').hidden=!$('showGrid').checked;$('gridOptions').hidden=!$('showGrid').checked;renderGrid()};
// Display sampling is independent of the drawing mode; existing artwork stays unchanged.
canvas.style.imageRendering='pixelated';

// Selection context actions operate on the floating pixels, never their background.
function liftSelection(){
  if(floatingSelection)return floatingSelection;
  const s=selection,before=snapshot(),pixels=applyMaskAlpha(ctx.getImageData(s.x,s.y,s.w,s.h),s.mask);
  punchHole(s);const background=snapshot();ctx.putImageData(before,0,0);
  return floatingSelection={pixels,background,stamp:makeSelectionStamp(pixels)};
}
function transformSelection(action,width,height){
  if(!selection||drawing||selectDrag||resizeDrag)return;stopZoom();
  const f=liftSelection(),s={...selection};
  const turn=action==='rotateLeft'||action==='rotateRight';
  const w=action==='resize'?width:turn?s.h:s.w,h=action==='resize'?height:turn?s.w:s.h;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096)return;
  if(action==='resize'&&w===s.w&&h===s.h)return;
  const stamp=document.createElement('canvas');stamp.width=w;stamp.height=h;
  const c=stamp.getContext('2d');c.imageSmoothingEnabled=false;
  if(action==='rotateRight'){c.translate(w,0);c.rotate(Math.PI/2);}
  if(action==='rotateLeft'){c.translate(0,h);c.rotate(-Math.PI/2);}
  if(action==='flipHorizontal'){c.translate(w,0);c.scale(-1,1);}
  if(action==='flipVertical'){c.translate(0,h);c.scale(1,-1);}
  if(action==='invert'){
    const pixels=c.createImageData(w,h);pixels.data.set(f.pixels.data);
    for(let k=0;k<pixels.data.length;k+=4){pixels.data[k]=255-pixels.data[k];pixels.data[k+1]=255-pixels.data[k+1];pixels.data[k+2]=255-pixels.data[k+2];}
    c.putImageData(pixels,0,0);
  }else if(action==='resize')c.drawImage(f.stamp,0,0,w,h);else c.drawImage(f.stamp,0,0);
  const pixels=c.getImageData(0,0,w,h);remember();
  const mask=transformMask(s.mask,s.w,s.h,action,w,h),path=transformPath(s.path,s.w,s.h,action,w,h);
  const maskStamp=mask&&mask!==s.mask?makeMaskStamp(mask,w,h):s.maskStamp;
  floatingSelection={pixels,stamp,background:f.background};selection={...s,w,h,mask,path,maskStamp};
  ctx.putImageData(f.background,0,0);blendSelection(pixels,s.x,s.y,$('selectionBlend').value,stamp,mask,maskStamp);outline();
}
function dialogOpen(){return $('newDialog').open||$('dimensionsDialog').open||$('selectionSizeDialog').open||$('colorShiftDialog').open}
function shiftSelectionPixels(base,w,h,hue,saturation,brightness,transparency,mask,match){
  const data=new Uint8ClampedArray(base),alphaDelta=Math.round(transparency/100*255),valueDelta=brightness/100,satFactor=1+saturation/100;
  for(let i=0,p=0;p<data.length;i++,p+=4){
    if(mask&&!mask[i])continue;
    if(match&&(!match.color||Math.max(Math.abs(data[p]-match.color[0]),Math.abs(data[p+1]-match.color[1]),Math.abs(data[p+2]-match.color[2]))>match.tolerance))continue;
    let r=data[p]/255,g=data[p+1]/255,b=data[p+2]/255;
    if(saturation){const l=(Math.max(r,g,b)+Math.min(r,g,b))/2;r=Math.max(0,Math.min(1,l+(r-l)*satFactor));g=Math.max(0,Math.min(1,l+(g-l)*satFactor));b=Math.max(0,Math.min(1,l+(b-l)*satFactor));}
    const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min;
    let hv=0;
    if(d){hv=(max===r?(g-b)/d%6:max===g?(b-r)/d+2:(r-g)/d+4)*60;if(hv<0)hv+=360;}
    hv=(hv+hue)%360;if(hv<0)hv+=360;
    const s=max===0?0:d/max,v=Math.max(0,Math.min(1,max+valueDelta)),c=v*s,x=c*(1-Math.abs(hv/60%2-1)),m=v-c;
    const rp=hv<60?c:hv<120?x:hv<180?0:hv<240?0:hv<300?x:c;
    const gp=hv<60?x:hv<120?c:hv<180?c:hv<240?x:hv<300?0:0;
    const bp=hv<60?0:hv<120?0:hv<180?x:hv<240?c:hv<300?c:x;
    data[p]=Math.round((rp+m)*255);data[p+1]=Math.round((gp+m)*255);data[p+2]=Math.round((bp+m)*255);
    data[p+3]=Math.max(0,Math.min(255,data[p+3]-alphaDelta));
  }
  return new ImageData(data,w,h);
}
let colorShift=null,colorShiftFrame=null,colorShiftPos=null,colorShiftDrag=null;
function shiftSourceColor(){const m=$('shiftSourceColor').value.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);return m?[parseInt(m[1],16),parseInt(m[2],16),parseInt(m[3],16)]:null;}
function colorShiftAmounts(){const limit=$('limitShiftColor').checked;return {hue:+$('hueShift').value,saturation:+$('saturationShift').value,brightness:+$('brightnessShift').value,transparency:+$('transparencyShift').value,limit,tolerance:limit?+$('shiftTolerance').value:0,color:limit?shiftSourceColor():null}}
function syncColorShiftLabels(){$('shiftColorMatch').hidden=!$('limitShiftColor').checked;}
function previewColorShift(){
  if(!colorShift||!selection)return;
  const a=colorShiftAmounts(),pixels=shiftSelectionPixels(colorShift.base,colorShift.w,colorShift.h,a.hue,a.saturation,a.brightness,a.transparency,colorShift.mask,a.limit?{color:a.color,tolerance:a.tolerance}:null);
  const stamp=makeSelectionStamp(pixels);
  ctx.putImageData(colorShift.background,0,0);
  blendSelection(pixels,selection.x,selection.y,$('selectionBlend').value,stamp,selection.mask,selection.maskStamp);
  colorShift.preview={pixels,stamp};
}
function queueColorShift(){syncColorShiftLabels();if(colorShiftFrame)return;colorShiftFrame=requestAnimationFrame(()=>{colorShiftFrame=null;previewColorShift();});}
function showColorShift(){
  if(!selection||drawing||selectDrag||resizeDrag||$('colorShiftDialog').open)return;stopZoom();
  const priorFloating=floatingSelection,f=liftSelection(),before=snapshot();
  colorShift={before,base:new Uint8ClampedArray(f.pixels.data),background:f.background,priorFloating,w:selection.w,h:selection.h,mask:selection.mask};
  $('hueShift').value=0;$('saturationShift').value=0;$('brightnessShift').value=0;$('transparencyShift').value=0;for(const id of ['hueShift','saturationShift','brightnessShift','transparencyShift'])$(id+'Number').value=0;syncColorShiftLabels();
  $('colorShiftDialog').returnValue='cancel';$('colorShiftDialog').showModal();placeColorShiftDialog();$('hueShift').focus();previewColorShift();
}
function placeColorShiftDialog(left,top){
  const d=$('colorShiftDialog');
  if(left==null)left=colorShiftPos?colorShiftPos.left:(window.innerWidth-d.offsetWidth)/2;
  if(top==null)top=colorShiftPos?colorShiftPos.top:(window.innerHeight-d.offsetHeight)/2;
  const maxL=Math.max(8,window.innerWidth-d.offsetWidth-8),maxT=Math.max(8,window.innerHeight-d.offsetHeight-8);
  left=Math.max(8,Math.min(left,maxL));top=Math.max(8,Math.min(top,maxT));
  d.style.left=left+'px';d.style.top=top+'px';colorShiftPos={left,top};
}
function finishColorShift(apply){
  if(colorShiftFrame){cancelAnimationFrame(colorShiftFrame);colorShiftFrame=null;}
  const d=colorShift;if(!d)return;
  if(apply)previewColorShift();
  const a=colorShiftAmounts(),changed=a.hue||a.saturation||a.brightness||a.transparency;
  colorShift=null;
  if(!apply||!changed){ctx.putImageData(d.before,0,0);floatingSelection=d.priorFloating;}
  else{remember(d.before);floatingSelection={pixels:d.preview.pixels,stamp:d.preview.stamp,background:d.background};$('status').textContent='Selection color shifted · Ctrl+Z to undo';}
  outline();
}
function cropSelection(){
  if(!selection||drawing||selectDrag||resizeDrag)return;
  const s=selection,x=Math.max(0,s.x),y=Math.max(0,s.y),w=Math.min(canvas.width,s.x+s.w)-x,h=Math.min(canvas.height,s.y+s.h)-y;
  if(w<1||h<1)return;const pixels=ctx.getImageData(x,y,w,h);remember();resize(w,h);ctx.putImageData(pixels,0,0);
}
function showSelectionSize(){if(!selection||drawing||selectDrag||resizeDrag)return;$('selectionWidth').value=selection.w;$('selectionHeight').value=selection.h;syncSizePreset('selectionSizePreset','selectionWidth','selectionHeight');$('selectionSizeDialog').returnValue='cancel';$('selectionSizeDialog').showModal();$('selectionWidth').focus();$('selectionWidth').select();}
$('selectionSizeDialog').addEventListener('close',()=>{if($('selectionSizeDialog').returnValue==='apply')transformSelection('resize',Number($('selectionWidth').value),Number($('selectionHeight').value));});
const contextMenu=$('selectionMenu');contextMenu.hidden=true;
const contextActions=[
  ['Cut','Ctrl+X',()=>copySelection(true)],['Copy','Ctrl+C',()=>copySelection()],['Paste','Ctrl+V',pasteClipboard],
  ['Crop','Ctrl+Shift+X',cropSelection],['Select all','Ctrl+A',selectAll],['Delete','Delete',deleteSelection],
  ['Rotate right 90°','',()=>transformSelection('rotateRight')],['Rotate left 90°','',()=>transformSelection('rotateLeft')],
  ['Flip horizontal','',()=>transformSelection('flipHorizontal')],['Flip vertical','',()=>transformSelection('flipVertical')],
  ['Resize…','',showSelectionSize],['Invert colors','Ctrl+Shift+I',()=>transformSelection('invert')],['Shift color…','Ctrl+U',showColorShift],['Deselect','Esc',deselect]
];
function closeSelectionMenu(focus=false){contextMenu.hidden=true;if(focus)overlay.focus({preventScroll:true});}
for(const [label,shortcut,action]of contextActions){const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');const name=document.createElement('span');name.textContent=label;const hint=document.createElement('span');hint.className='menu-shortcut';hint.textContent=shortcut;button.append(name);button.append(hint);button.onclick=()=>{closeSelectionMenu(true);action();};contextMenu.append(button);}
function openSelectionMenu(e){
  e.preventDefault();if(!selection||drawing||selectDrag||resizeDrag)return;
  const p=point(e,true),s=selection;if(!selectionContains(s,p.x,p.y)){closeSelectionMenu();return;}
  contextMenu.hidden=false;contextMenu.style.left='0px';contextMenu.style.top='0px';
  const bounds=contextMenu.getBoundingClientRect();
  contextMenu.style.left=Math.max(8,Math.min(e.clientX,window.innerWidth-bounds.width-8))+'px';
  contextMenu.style.top=Math.max(8,Math.min(e.clientY,window.innerHeight-bounds.height-8))+'px';
  contextMenu.querySelector('button').focus();
}
document.querySelector('.canvas-wrap').addEventListener('contextmenu',openSelectionMenu);
window.addEventListener('pointerdown',e=>{if(!contextMenu.hidden&&!contextMenu.contains(e.target))closeSelectionMenu();});
window.addEventListener('resize',()=>closeSelectionMenu());
workspace.addEventListener('scroll',()=>closeSelectionMenu());
contextMenu.onkeydown=e=>{
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeSelectionMenu(true);return;}
  if(e.key==='Tab'){closeSelectionMenu();return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
    e.preventDefault();const buttons=Array.from(contextMenu.querySelectorAll('button'));const index=buttons.indexOf(document.activeElement);
    buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
  }
};


function syncSizePreset(presetId,widthId,heightId){const w=Number($(widthId).value),h=Number($(heightId).value);$(presetId).value=w===h&&[8,16,32,64,128,256,512,1024,2048,4096].includes(w)?String(w):'custom';}
for(const [presetId,widthId,heightId]of [['canvasSizePreset','canvasWidth','canvasHeight'],['selectionSizePreset','selectionWidth','selectionHeight']]){
  $(presetId).onchange=()=>{const value=$(presetId).value;if(value==='custom')return;$(widthId).value=value;$(heightId).value=value;};
  $(widthId).oninput=$(heightId).oninput=()=>syncSizePreset(presetId,widthId,heightId);
}

$('canvasResizeCancel').onclick=()=>$('dimensionsDialog').close('cancel');
$('selectionResizeCancel').onclick=()=>$('selectionSizeDialog').close('cancel');
function bindSlider(rangeId,numberId,change){
  const range=$(rangeId),number=$(numberId);
  const limits=()=>{const min=+range.min,max=+range.max,step=+range.step||1;return {min,max,step};};
  range.oninput=()=>{number.value=range.value;if(change)change();};
  number.oninput=()=>{
    if(!/^-?\d+$/.test(number.value))return;
    const {min,max}=limits();let n=+number.value;const clamped=Math.min(max,Math.max(min,n));
    range.value=String(clamped);if(clamped!==n)number.value=String(clamped);if(change)change();
  };
  number.onchange=()=>{
    if(!/^-?\d+$/.test(number.value)){number.value=range.value;return;}
    const {min,max,step}=limits();
    const n=Math.min(max,Math.max(min,step>=1?Math.round(+number.value/step)*step:+number.value));
    range.value=number.value=String(n);if(change)change();
  };
}
bindSlider('size','sizeNumber');
bindSlider('gridSize','gridSizeNumber',renderGrid);
bindSlider('replaceTolerance','replaceToleranceNumber');
bindSlider('alpha','alphaNumber',()=>{colors[selected][3]=+$('alpha').value;syncColor()});
for(const id of ['hueShift','saturationShift','brightnessShift','transparencyShift','shiftTolerance'])bindSlider(id,id+'Number',queueColorShift);
$('shiftSourceColor').oninput=queueColorShift;
$('limitShiftColor').onchange=()=>{const was=$('colorShiftDialog').open;syncColorShiftLabels();if(was)placeColorShiftDialog();queueColorShift();};
$('colorShiftDialog').addEventListener('close',()=>finishColorShift($('colorShiftDialog').returnValue==='apply'));
$('colorShiftCancel').onclick=()=>$('colorShiftDialog').close('cancel');
$('colorShiftDialog').addEventListener('pointerdown',e=>{
  if(e.button||e.target.closest('input,button,label,output'))return;
  const r=$('colorShiftDialog').getBoundingClientRect();
  colorShiftDrag={x:e.clientX-r.left,y:e.clientY-r.top,id:e.pointerId};
  try{$('colorShiftDialog').setPointerCapture(e.pointerId);}catch(err){}
  $('colorShiftDialog').classList.add('dragging');
  e.preventDefault();
});
$('colorShiftDialog').addEventListener('pointermove',e=>{if(!colorShiftDrag||e.pointerId!==colorShiftDrag.id)return;placeColorShiftDialog(e.clientX-colorShiftDrag.x,e.clientY-colorShiftDrag.y);});
function endColorShiftDrag(e){if(!colorShiftDrag||e.pointerId!==colorShiftDrag.id)return;colorShiftDrag=null;$('colorShiftDialog').classList.remove('dragging');}
$('colorShiftDialog').addEventListener('pointerup',endColorShiftDrag);
$('colorShiftDialog').addEventListener('pointercancel',endColorShiftDrag);
resize(960,640);syncColor();setTool('brush');buttons();

})();
