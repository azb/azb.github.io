(() => {
function floodFill(image, x, y, color, tolerance=0, allow=null) {
  const {width:w,height:h,data:d}=image;
  if(x<0||y<0||x>=w||y>=h||allow&&!allow(x,y))return false;
  const start=(y*w+x)*4, target=Array.from(d.slice(start,start+4));
  if(target.every((v,i)=>v===color[i]))return false;
  const seen=new Uint8Array(w*h),stack=[y*w+x];
  const matches=k=>Math.max(Math.abs(d[k]-target[0]),Math.abs(d[k+1]-target[1]),Math.abs(d[k+2]-target[2]),Math.abs(d[k+3]-target[3]))<=tolerance;
  while(stack.length){const p=stack.pop();if(seen[p])continue;seen[p]=1;const px=p%w,py=Math.floor(p/w),k=p*4;
    if(allow&&!allow(px,py)||!matches(k))continue;
    d.set(color,k);
    if(px>0)stack.push(p-1);if(px<w-1)stack.push(p+1);if(py>0)stack.push(p-w);if(py<h-1)stack.push(p+w);
  }return true;
}
const rgba=c=>`rgba(${c[0]},${c[1]},${c[2]},${c[3]/255})`;
const hex=c=>'#'+c.map(v=>v.toString(16).padStart(2,'0')).join('');
function parseHex(s){if(!/^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(s))return null;return (s.length===7?s+'ff':s).slice(1).match(/../g).map(v=>parseInt(v,16));}

function paintPixelStroke(image,points,color){
  const {width,height,data}=image;
  function dot(x,y){if(x>=0&&x<width&&y>=0&&y<height)data.set(color,(y*width+x)*4);}
  if(!points.length)return;
  let x0=Math.floor(points[0].x),y0=Math.floor(points[0].y);dot(x0,y0);
  for(const p of points.slice(1)){
    const x1=Math.floor(p.x),y1=Math.floor(p.y),dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;
    let error=dx+dy;
    while(true){dot(x0,y0);if(x0===x1&&y0===y1)break;const twice=2*error;if(twice>=dy){error+=dy;x0+=sx;}if(twice<=dx){error+=dx;y0+=sy;}}
  }
}

function constrainShapeEnd(a,b,shift){
  if(!shift)return b;const dx=b.x-a.x,dy=b.y-a.y,side=Math.max(Math.abs(dx),Math.abs(dy));
  return {x:a.x+(dx<0?-side:side),y:a.y+(dy<0?-side:side)};
}
function snapLineEnd(a,b){
  const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
  if(!len)return {x:b.x,y:b.y};
  const oct=((Math.round(Math.atan2(dy,dx)/(Math.PI/4))%8)+8)%8;
  const dir=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]][oct];
  const scale=dir[0]&&dir[1]?len/Math.SQRT2:len;
  return {x:a.x+dir[0]*scale,y:a.y+dir[1]*scale};
}
function paintPixelShape(image,a,b,tool,style,size,color){
  const {width,height,data}=image;
  const x0=Math.floor(a.x),y0=Math.floor(a.y),x1=Math.floor(b.x),y1=Math.floor(b.y);
  const left=Math.min(x0,x1),top=Math.min(y0,y1),right=Math.max(x0,x1),bottom=Math.max(y0,y1);
  size=Math.max(1,Math.round(size));
  function dot(x,y){if(x>=0&&x<width&&y>=0&&y<height)data.set(color,(y*width+x)*4);}
  if(tool==='line'){
    let x=x0,y=y0;const dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1;let error=dx+dy;
    const offset=Math.floor(size/2);
    while(true){for(let j=0;j<size;j++)for(let i=0;i<size;i++)dot(x+i-offset,y+j-offset);if(x===x1&&y===y1)break;const twice=2*error;if(twice>=dy){error+=dy;x+=sx;}if(twice<=dx){error+=dx;y+=sy;}}
    return;
  }
  const rx=(right-left+1)/2,ry=(bottom-top+1)/2,cx=left+rx,cy=top+ry;
  for(let y=Math.max(0,top);y<=Math.min(height-1,bottom);y++)for(let x=Math.max(0,left);x<=Math.min(width-1,right);x++){
    let outer=true,inner;
    if(tool==='ellipse'){
      const nx=x+.5-cx,ny=y+.5-cy;outer=nx*nx/(rx*rx)+ny*ny/(ry*ry)<=1;
      const ix=rx-size,iy=ry-size;inner=ix>0&&iy>0&&nx*nx/(ix*ix)+ny*ny/(iy*iy)<1;
    }else inner=x>=left+size&&x<=right-size&&y>=top+size&&y<=bottom-size;
    if(outer&&(style!=='stroke'||!inner))dot(x,y);
  }
}

function replaceColor(image,target,replacement,tolerance=0,allow=null){
  const data=image.data,w=image.width;let changed=0;
  for(let i=0,p=0;p<data.length;i++,p+=4){
    if(allow&&!allow(i%w,Math.floor(i/w)))continue;
    if(Math.max(Math.abs(data[p]-target[0]),Math.abs(data[p+1]-target[1]),Math.abs(data[p+2]-target[2]),Math.abs(data[p+3]-target[3]))>tolerance)continue;
    if(data[p]===replacement[0]&&data[p+1]===replacement[1]&&data[p+2]===replacement[2]&&data[p+3]===replacement[3])continue;
    data[p]=replacement[0];data[p+1]=replacement[1];data[p+2]=replacement[2];data[p+3]=replacement[3];changed++;
  }
  return changed;
}
globalThis.AzbPixels = { floodFill, rgba, hex, parseHex, paintPixelStroke, constrainShapeEnd, snapLineEnd, paintPixelShape, replaceColor };
})();
