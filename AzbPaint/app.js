(() => {
const {floodFill,replaceColor,rgba,hex,parseHex,paintPixelStroke,constrainShapeEnd,paintPixelShape} = globalThis.AzbPixels;
const $=id=>document.getElementById(id),canvas=$('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true}),overlay=$('preview'),pc=overlay.getContext('2d'),gridCanvas=$('gridOverlay'),gridCtx=gridCanvas.getContext('2d');
const layer=document.createElement('canvas'),lc=layer.getContext('2d');
let colors=[[99,102,241,255],[255,255,255,255]],selected=0,tool='brush',zoom=1,drawing=null,history=[],future=[],dirty=false;
let selection=null,selectDrag=null,clipboard=null;
let resizeDrag=null;
let floatingSelection=null;
const selectionBounds=document.createElement('div');selectionBounds.className='selection-bounds';selectionBounds.hidden=true;document.querySelector('.canvas-wrap').append(selectionBounds);
const tools=[['select','⬚','Select','S'],['brush','⌁','Brush','B'],['pencil','✎','Pencil','P'],['eraser','▱','Eraser','E'],['fill','◩','Fill','F'],['replace','◉','Replace Color','G'],['picker','⌾','Picker','I'],['line','╱','Line','L'],['rectangle','□','Rectangle','R'],['ellipse','○','Ellipse','O'],['text','T','Text','T']];
for(const [id,icon,name,key]of tools){const b=document.createElement('button');b.innerHTML=`<span>${icon}</span>${name}`;b.title=`${name} (${key})`;b.dataset.tool=id;b.onclick=()=>setTool(id);$('tools').append(b);}
function setTool(t){if(drawing||selectDrag)return;if(t!=='select')deselect();tool=t;$('replaceOptions').hidden=t!=='replace';document.querySelectorAll('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===t);b.setAttribute('aria-pressed',b.dataset.tool===t)});$('status').textContent=`${tools.find(v=>v[0]===t)[2]} · ${t==='select'?'Drag a rectangle; drag inside to move':t==='picker'?'Click to sample RGBA':t==='text'?'Click to place text':t==='fill'?'Click to replace a connected color':t==='replace'?'Click a color to replace it across the image':'Drag to draw'}`;}
function syncColor(){const c=colors[selected];$('color').value=hex(c).slice(0,7);$('hex').value=hex(c);['r','g','b','a'].forEach((id,i)=>$(id).value=c[i]);$('alpha').value=c[3];$('opacityValue').textContent=Math.round(c[3]/255*100)+'%';colors.forEach((c,i)=>{$(i?'secondaryColor':'primaryColor').style.background=`linear-gradient(${rgba(c)},${rgba(c)}), repeating-conic-gradient(#ddd 0% 25%,white 0% 50%) 0/12px 12px`;$(i?'secondaryColor':'primaryColor').classList.toggle('active',selected===i);});}
$('primaryColor').onclick=()=>{selected=0;syncColor()};$('secondaryColor').onclick=()=>{selected=1;syncColor()};$('swap').onclick=()=>{colors.reverse();syncColor()};
$('color').oninput=e=>{colors[selected]=[...parseHex(e.target.value).slice(0,3),colors[selected][3]];syncColor()};
$('hex').onchange=e=>{const c=parseHex(e.target.value);if(c)colors[selected]=c;syncColor()};
['r','g','b','a'].forEach((id,i)=>$(id).onchange=e=>{colors[selected][i]=Math.max(0,Math.min(255,Math.round(Number(e.target.value)||0)));syncColor()});
$('alpha').oninput=e=>{colors[selected][3]=+e.target.value;syncColor()};
for(const value of ['#111827','#64748b','#cbd5e1','#ffffff','#ef4444','#f97316','#f59e0b','#facc15','#84cc16','#22c55e','#14b8a6','#06b6d4','#0ea5e9','#3b82f6','#6366f1','#8b5cf6','#d946ef','#ec4899','#fda4af','#fed7aa','#fef08a','#bbf7d0','#a5f3fc','#c4b5fd']){const b=document.createElement('button');b.style.background=value;b.title=value;b.setAttribute('aria-label',value);b.onclick=()=>{colors[selected]=[...parseHex(value).slice(0,3),colors[selected][3]];syncColor()};$('palette').append(b);}
$('size').oninput=()=>{$('sizeValue').value=$('size').value+' px'};
function snapshot(){return ctx.getImageData(0,0,canvas.width,canvas.height)}
function remember(){history.push(snapshot());while(history.length>20||history.length>1&&history.reduce((s,x)=>s+x.data.byteLength,0)>128*1024*1024)history.shift();future=[];dirty=true;buttons()}
function buttons(){selectionButtons();$('undo').disabled=!history.length;$('redo').disabled=!future.length}
function restore(im){resize(im.width,im.height);ctx.putImageData(im,0,0)}
$('undo').onclick=()=>{if(drawing||selectDrag||!history.length)return;future.push(snapshot());restore(history.pop());dirty=true;buttons()};
$('redo').onclick=()=>{if(drawing||selectDrag||!future.length)return;history.push(snapshot());restore(future.pop());dirty=true;buttons()};
function resize(w,h){stopZoom();deselect();canvas.width=overlay.width=gridCanvas.width=layer.width=w;canvas.height=overlay.height=gridCanvas.height=layer.height=h;setZoom();$('dimensions').textContent=`${w} × ${h} px`}
function setZoom(){renderGrid();const preset=[0.5,0.75,1,1.5,2,4,8,16,32,64].includes(zoom);$('customZoom').hidden=preset;$('customZoom').value=String(zoom);$('customZoom').textContent=(Math.round(zoom*1000)/10)+'%';$('zoom').value=String(zoom);document.querySelector('.canvas-wrap').style.width=canvas.width*zoom+'px';document.querySelector('.canvas-wrap').style.height=canvas.height*zoom+'px'}
let zoomTarget=zoom,zoomFrame=null,zoomAnchor=null,zoomLastTime=0;
function stopZoom(){if(zoomFrame!==null)cancelAnimationFrame(zoomFrame);zoomFrame=null;zoomTarget=zoom;zoomAnchor=null;}
function animateZoom(time){
  zoomFrame=null;
  if(drawing||selectDrag||resizeDrag){stopZoom();return;}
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
  if(drawing||selectDrag||resizeDrag||!e.deltaY)return;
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
  else if(d.pixelArt&&['rectangle','ellipse','line'].includes(d.tool)){const first=d.points[0],last=d.points.at(-1),a={x:Math.floor(first.x),y:Math.floor(first.y)},raw={x:Math.floor(last.x),y:Math.floor(last.y)},b=constrainShapeEnd(a,raw,d.shiftKey&&d.tool!=='line');const image=lc.createImageData(layer.width,layer.height);paintPixelShape(image,a,b,d.tool,d.style,d.size,d.color);lc.putImageData(image,0,0);}
  else if(['brush','pencil','eraser'].includes(d.tool)){const pts=d.points;if(pts.length===1){lc.arc(pts[0].x,pts[0].y,d.size/2,0,Math.PI*2);lc.fill()}else{lc.moveTo(pts[0].x,pts[0].y);for(const p of pts.slice(1))lc.lineTo(p.x,p.y);lc.stroke()}}
  else{const a=d.points[0],b=constrainShapeEnd(a,d.points.at(-1),d.shiftKey&&d.tool!=='line');if(d.tool==='line'){lc.moveTo(a.x,a.y);lc.lineTo(b.x,b.y);lc.stroke()}else{if(d.tool==='rectangle')lc.rect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y));else lc.ellipse((a.x+b.x)/2,(a.y+b.y)/2,Math.abs(b.x-a.x)/2,Math.abs(b.y-a.y)/2,0,0,Math.PI*2);if(d.style!=='stroke')lc.fill();if(d.style!=='fill')lc.stroke();}}
  ctx.putImageData(d.before,0,0);ctx.save();ctx.globalCompositeOperation=d.tool==='eraser'?'destination-out':'source-over';ctx.drawImage(layer,0,0);ctx.restore();
}

function selectionButtons(){for(const id of ['copy','cut','deleteSelection','deselect'])$(id).disabled=!selection||!!selectDrag;}
function outline(){pc.clearRect(0,0,overlay.width,overlay.height);if(selection){pc.save();pc.lineWidth=1/zoom;pc.strokeStyle='white';pc.strokeRect(selection.x+.5/zoom,selection.y+.5/zoom,selection.w-1/zoom,selection.h-1/zoom);pc.setLineDash([5/zoom,4/zoom]);pc.strokeStyle='#4244bb';pc.strokeRect(selection.x+.5/zoom,selection.y+.5/zoom,selection.w-1/zoom,selection.h-1/zoom);pc.restore();}selectionBounds.hidden=!selection;if(selection){selectionBounds.style.left=selection.x*zoom+'px';selectionBounds.style.top=selection.y*zoom+'px';selectionBounds.style.width=selection.w*zoom+'px';selectionBounds.style.height=selection.h*zoom+'px';}selectionButtons();}
function deselect(){if(selectDrag)return;selection=null;floatingSelection=null;outline();}
function selectAll(){if(drawing||selectDrag)return;setTool('select');deselect();selection={x:0,y:0,w:canvas.width,h:canvas.height};outline();}
function deleteSelection(){if(!selection||drawing||selectDrag)return;remember();if(floatingSelection)ctx.putImageData(floatingSelection.background,0,0);else ctx.clearRect(selection.x,selection.y,selection.w,selection.h);deselect();}
async function copySelection(cut=false){if(!selection||drawing||selectDrag)return;const s={...selection};clipboard=floatingSelection?floatingSelection.pixels:ctx.getImageData(s.x,s.y,s.w,s.h);const temp=document.createElement('canvas');temp.width=s.w;temp.height=s.h;temp.getContext('2d').putImageData(clipboard,0,0);const blobPromise=new Promise(resolve=>temp.toBlob(resolve,'image/png'));
  // Capture/cut synchronously so a clipboard permission prompt cannot change the target.
  if(cut)deleteSelection();
  try{if(!navigator.clipboard?.write||!globalThis.ClipboardItem)throw Error();await navigator.clipboard.write([new ClipboardItem({'image/png':blobPromise})]);$('status').textContent=cut?'Selection cut to clipboard':'Selection copied to clipboard';}
  catch{$('status').textContent='Copied inside AzbPaint. System clipboard unavailable in this browser.';}
}

function makeSelectionStamp(pixels){const stamp=document.createElement('canvas');stamp.width=pixels.width;stamp.height=pixels.height;stamp.getContext('2d').putImageData(pixels,0,0);return stamp;}
function blendSelection(pixels,x,y,mode,stamp){
  if(mode==='replace'){ctx.putImageData(pixels,x,y);return;}
  ctx.save();ctx.globalCompositeOperation=mode;ctx.globalAlpha=1;
  ctx.drawImage(stamp||makeSelectionStamp(pixels),x,y);ctx.restore();
}

function pastePixels(im){if(drawing||selectDrag)return;setTool('select');deselect();remember();const w=Math.min(im.width,canvas.width),h=Math.min(im.height,canvas.height);const source=makeSelectionStamp(im);const pixels=source.getContext('2d').getImageData(0,0,w,h);floatingSelection={pixels,stamp:makeSelectionStamp(pixels),background:snapshot()};blendSelection(pixels,0,0,$('selectionBlend').value,floatingSelection.stamp);selection={x:0,y:0,w,h};outline();}
async function pasteBlob(blob){const image=await createImageBitmap(blob);try{if(image.width>4096||image.height>4096)throw Error('Image too large');const temp=document.createElement('canvas');temp.width=image.width;temp.height=image.height;const c=temp.getContext('2d');c.drawImage(image,0,0);pastePixels(c.getImageData(0,0,temp.width,temp.height));}finally{image.close();}}
function pasteClipboard(){if(drawing||selectDrag||resizeDrag)return;if(clipboard){pastePixels(clipboard);$('status').textContent='Pasted AzbPaint selection · For the system clipboard, press Ctrl+V';}else $('status').textContent='Press Ctrl+V to paste an image from your clipboard (no clipboard permission request).';}

function selectionStart(e,p){
  stopZoom();
  if(e.button!==0)return;const x=Math.floor(p.x),y=Math.floor(p.y),s=selection;overlay.setPointerCapture(e.pointerId);
  if(s&&x>=s.x&&x<s.x+s.w&&y>=s.y&&y<s.y+s.h){
    const priorFloating=floatingSelection,before=snapshot();
    if(!floatingSelection){
      const pixels=ctx.getImageData(s.x,s.y,s.w,s.h);
      ctx.clearRect(s.x,s.y,s.w,s.h);const background=snapshot();ctx.putImageData(before,0,0);
      floatingSelection={pixels,background,stamp:makeSelectionStamp(pixels)};
    }
    selectDrag={mode:'move',start:{x,y},original:{...s},before,priorFloating,changed:false,blend:$('selectionBlend').value};
  }else{floatingSelection=null;selection=null;selectDrag={mode:'select',start:{x,y}};}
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
    floatingSelection={pixels,stamp,background:d.source.background};
    ctx.putImageData(d.source.background,0,0);blendSelection(pixels,next.x,next.y,d.blend,stamp);selection=next;
  }
  outline();
}

function selectionMove(p,shiftKey=false){
  if(selectDrag.mode==='resize'){selectionResizeMove(p,shiftKey);return;}
  const d=selectDrag,x=Math.floor(p.x),y=Math.floor(p.y);
  if(d.mode==='select'){selection=x===d.start.x&&y===d.start.y?null:{x:Math.min(x,d.start.x),y:Math.min(y,d.start.y),w:Math.abs(x-d.start.x)+1,h:Math.abs(y-d.start.y)+1};}
  else{const s=d.original,nx=s.x+x-d.start.x,ny=s.y+y-d.start.y;
    if(!d.changed&&(nx!==s.x||ny!==s.y)){remember();d.changed=true;}
    if(d.changed){const f=floatingSelection;ctx.putImageData(f.background,0,0);blendSelection(f.pixels,nx,ny,d.blend,f.stamp);selection={...s,x:nx,y:ny};}
  }outline();
}
function selectionFinish(e,cancel=false){
  if(!selectDrag)return;const d=selectDrag;
  if(cancel){if(d.mode==='move'||d.mode==='resize'){ctx.putImageData(d.before,0,0);selection=d.original;floatingSelection=d.priorFloating;if(d.changed)history.pop();}else{selection=null;floatingSelection=null;}}
  selectDrag=null;if(overlay.hasPointerCapture(e.pointerId))overlay.releasePointerCapture(e.pointerId);outline();buttons();
}
$('copy').onclick=()=>copySelection();$('cut').onclick=()=>copySelection(true);$('paste').onclick=pasteClipboard;$('deleteSelection').onclick=deleteSelection;$('deselect').onclick=deselect;
window.addEventListener('paste',async e=>{
  if(isEditingText(e.target)||$('newDialog').open||$('dimensionsDialog').open||$('selectionSizeDialog').open)return;
  if(drawing||selectDrag||resizeDrag){e.preventDefault();return;}
  const item=Array.from(e.clipboardData?.items||[]).find(i=>i.type.startsWith('image/'));
  if(item){e.preventDefault();try{await pasteBlob(item.getAsFile());}catch{$('status').textContent='Could not paste this image (maximum 4096 × 4096).';}}
  else if(clipboard){e.preventDefault();pastePixels(clipboard);}
  else $('status').textContent='No image found in the clipboard. Copy an image, then press Ctrl+V.';
});

overlay.oncontextmenu=e=>e.preventDefault();
overlay.onpointerdown=e=>{stopZoom();if(drawing||selectDrag||![0,2].includes(e.button))return;e.preventDefault();const p=point(e),color=[...colors[e.button===2?1:0]];
  if(tool==='select'){selectionStart(e,p);return}
  if(tool==='picker'){colors[selected]=Array.from(ctx.getImageData(Math.floor(p.x),Math.floor(p.y),1,1).data);syncColor();return}
  if(tool==='fill'){const im=snapshot();if(floodFill(im,Math.floor(p.x),Math.floor(p.y),color)){remember();ctx.putImageData(im,0,0)}return}
  if(tool==='replace'){const im=snapshot(),target=Array.from(im.data.slice((Math.floor(p.y)*im.width+Math.floor(p.x))*4,(Math.floor(p.y)*im.width+Math.floor(p.x))*4+4));if(replaceColor(im,target,color,+$('replaceTolerance').value)){remember();ctx.putImageData(im,0,0)}return}
  if(tool==='text'){if(!$('text').value)return;remember();ctx.save();ctx.fillStyle=rgba(color);ctx.font=`${Math.max(6,Math.min(300,+$('fontSize').value||36))}px "Segoe UI", sans-serif`;ctx.textBaseline='top';ctx.fillText($('text').value,p.x,p.y);ctx.restore();return}
  remember();drawing={tool,color,shiftKey:e.shiftKey,pixelArt:$('pixelArt').checked,size:tool==='pencil'?1:+$('size').value,style:$('shapeStyle').value,points:[p],before:snapshot()};overlay.setPointerCapture(e.pointerId);renderStroke();
};
overlay.onpointermove=e=>{const p=point(e,selectDrag?.mode==='move'||selectDrag?.mode==='resize');$('position').textContent=`${Math.floor(p.x)}, ${Math.floor(p.y)}`;if(selectDrag){selectionMove(p,e.shiftKey);return}if(!drawing)return;drawing.shiftKey=e.shiftKey;drawing.points.push(p);renderStroke()};
function finish(e){if(!drawing)return;drawing=null;lc.clearRect(0,0,layer.width,layer.height);if(overlay.hasPointerCapture(e.pointerId))overlay.releasePointerCapture(e.pointerId)}
overlay.onpointerup=e=>{if(selectDrag){if(selectDrag.mode==='resize')selectionResizeMove(point(e,true),e.shiftKey);selectionFinish(e);}else{if(drawing&&['rectangle','ellipse','line'].includes(drawing.tool)){drawing.shiftKey=e.shiftKey;drawing.points.push(point(e));renderStroke();}finish(e)}};overlay.onpointercancel=e=>{if(selectDrag){selectionFinish(e,true);return}if(drawing){ctx.putImageData(drawing.before,0,0);history.pop();buttons()}finish(e)};
$('clear').onclick=()=>{if(confirm('Clear the entire canvas? You can undo this.')){deselect();remember();ctx.clearRect(0,0,canvas.width,canvas.height)}};
$('new').onclick=()=>$('newDialog').showModal();$('newDialog').addEventListener('close',()=>{if($('newDialog').returnValue!=='create')return;remember();resize(Math.max(1,Math.min(4096,+$('width').value||960)),Math.max(1,Math.min(4096,+$('height').value||640)));$('filename').textContent='Untitled.png'});
$('open').onclick=()=>$('file').click();$('file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const image=await createImageBitmap(file);if(image.width>4096||image.height>4096){image.close();alert('Please choose an image up to 4096 × 4096 pixels.');return}if(dirty&&!confirm('Replace your current drawing? You can undo this.')){image.close();return}remember();resize(image.width,image.height);ctx.drawImage(image,0,0);image.close();$('filename').textContent=file.name.replace(/\.[^.]+$/,'')+'.png'}catch{alert('This image could not be opened. Try a PNG, JPEG, or WebP image.')}finally{e.target.value=''}};
$('save').onclick=()=>canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=$('filename').textContent;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);dirty=false},'image/png');
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
function isEditingText(target){
  if(target.isContentEditable||target.tagName==='TEXTAREA')return true;
  return target.tagName==='INPUT'&&['text','search','email','url','tel','password','number'].includes((target.type||'text').toLowerCase());
}

window.addEventListener('keydown',e=>{if(!contextMenu.hidden){if(e.ctrlKey||e.metaKey)closeSelectionMenu();else return;}if(e.key==='Shift'&&drawing&&['rectangle','ellipse'].includes(drawing.tool)){drawing.shiftKey=true;renderStroke();}if(isEditingText(e.target)||$('newDialog').open||$('dimensionsDialog').open||$('selectionSizeDialog').open)return;const key=e.key.toLowerCase();if(resizeDrag){e.preventDefault();if(key==='escape')finishCanvasResize(true);return}if(e.ctrlKey||e.metaKey){if(['a','c','x','z','y','s','o'].includes(key))e.preventDefault();if(key==='a')selectAll();if(key==='c')copySelection();if(key==='x'){if(e.shiftKey)cropSelection();else copySelection(true);}if(key==='i'&&e.shiftKey){e.preventDefault();transformSelection('invert');}if(key==='z')$(e.shiftKey?'redo':'undo').click();if(key==='y')$('redo').click();if(key==='s')$('save').click();if(key==='o')$('open').click();return}if(/INPUT|SELECT/.test(e.target.tagName))return;if(key==='delete'||key==='backspace'){e.preventDefault();deleteSelection()}if(key==='escape'){if(selectDrag)selectionFinish({pointerId:selectDrag.pointerId},true);else deselect()}const t=tools.find(t=>t[3].toLowerCase()===key);if(t)setTool(t[0]);if(key==='x')$('swap').click()});

// Preview the new bounds while dragging; commit pixels and one undo state on release.
const canvasWrap=document.querySelector('.canvas-wrap');
const resizeGhost=document.createElement('div');resizeGhost.className='resize-outline';resizeGhost.hidden=true;canvasWrap.append(resizeGhost);
function previewCanvasResize(e){
  const d=resizeDrag;if(!d)return;
  const dx=Math.round((e.clientX-d.startX)/d.zoom),dy=Math.round((e.clientY-d.startY)/d.zoom);
  d.w=Math.max(1,Math.min(4096,d.originalW+(d.west?-dx:dx)));
  d.h=Math.max(1,Math.min(4096,d.originalH+(d.north?-dy:dy)));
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
    ctx.putImageData(pixels,d.west?d.w-d.originalW:0,d.north?d.h-d.originalH:0);
  }
  if(d.handle.hasPointerCapture(d.pointerId))d.handle.releasePointerCapture(d.pointerId);
  $('dimensions').textContent=canvas.width+' × '+canvas.height+' px';
  $('status').textContent=cancel?'Canvas resize canceled':'Canvas · '+canvas.width+' × '+canvas.height+' px';
}
for(const corner of ['nw','ne','sw','se']){
  const handle=document.createElement('button');handle.className='resize-handle '+corner;
  handle.title='Drag to resize canvas';handle.setAttribute('aria-label','Resize canvas from '+({nw:'top left',ne:'top right',sw:'bottom left',se:'bottom right'})[corner]);
  handle.onpointerdown=e=>{
    stopZoom();
    if(e.button!==0||drawing||selectDrag||resizeDrag)return;e.preventDefault();e.stopPropagation();
    resizeDrag={handle,pointerId:e.pointerId,startX:e.clientX,startY:e.clientY,zoom,originalW:canvas.width,originalH:canvas.height,w:canvas.width,h:canvas.height,west:corner.includes('w'),north:corner.includes('n')};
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
  if(drawing||selectDrag||resizeDrag)return;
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
  if(tool!=='select'||drawing||selectDrag||resizeDrag||e.button!==0||e.target===overlay)return;
  const p=point(e,true),s=selection;
  if(s&&p.x>=s.x&&p.x<s.x+s.w&&p.y>=s.y&&p.y<s.y+s.h)selectionStart(e,p);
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
    selectionStart(e,{x:selection.x,y:selection.y});
    selectDrag.mode='resize';selectDrag.corner=corner;selectDrag.start=p;selectDrag.source=floatingSelection;
  };
  selectionBounds.append(handle);
}

function renderGrid(){
  gridCtx.clearRect(0,0,gridCanvas.width,gridCanvas.height);
  if(!$('showGrid').checked)return;
  const step=Number($('gridSize').value)||16;
  gridCtx.save();gridCtx.beginPath();gridCtx.strokeStyle='rgba(110,120,160,.62)';gridCtx.lineWidth=1/zoom;
  for(let x=step;x<gridCanvas.width;x+=step){gridCtx.moveTo(x,0);gridCtx.lineTo(x,gridCanvas.height);}
  for(let y=step;y<gridCanvas.height;y+=step){gridCtx.moveTo(0,y);gridCtx.lineTo(gridCanvas.width,y);}
  gridCtx.stroke();gridCtx.restore();
}
$('showGrid').onchange=()=>{$('gridOverlay').hidden=!$('showGrid').checked;$('gridOptions').hidden=!$('showGrid').checked;renderGrid()};
$('gridSize').oninput=()=>{$('gridSizeValue').value=$('gridSize').value+' px';renderGrid()};
// Display sampling is independent of the drawing mode; existing artwork stays unchanged.
canvas.style.imageRendering='pixelated';
window.addEventListener('keyup',e=>{if(e.key==='Shift'&&drawing&&['rectangle','ellipse'].includes(drawing.tool)){drawing.shiftKey=false;renderStroke();}});

// Selection context actions operate on the floating pixels, never their background.
function liftSelection(){
  if(floatingSelection)return floatingSelection;
  const s=selection,before=snapshot(),pixels=ctx.getImageData(s.x,s.y,s.w,s.h);
  ctx.clearRect(s.x,s.y,s.w,s.h);const background=snapshot();ctx.putImageData(before,0,0);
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
  floatingSelection={pixels,stamp,background:f.background};selection={...s,w,h};
  ctx.putImageData(f.background,0,0);blendSelection(pixels,s.x,s.y,$('selectionBlend').value,stamp);outline();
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
  ['Resize…','',showSelectionSize],['Invert colors','Ctrl+Shift+I',()=>transformSelection('invert')],['Deselect','Esc',deselect]
];
function closeSelectionMenu(focus=false){contextMenu.hidden=true;if(focus)overlay.focus({preventScroll:true});}
for(const [label,shortcut,action]of contextActions){const button=document.createElement('button');button.type='button';button.setAttribute('role','menuitem');const name=document.createElement('span');name.textContent=label;const hint=document.createElement('span');hint.className='menu-shortcut';hint.textContent=shortcut;button.append(name);button.append(hint);button.onclick=()=>{closeSelectionMenu(true);action();};contextMenu.append(button);}
function openSelectionMenu(e){
  e.preventDefault();if(!selection||drawing||selectDrag||resizeDrag)return;
  const p=point(e,true),s=selection;if(p.x<s.x||p.x>=s.x+s.w||p.y<s.y||p.y>=s.y+s.h){closeSelectionMenu();return;}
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
resize(960,640);syncColor();setTool('brush');buttons();

})();
