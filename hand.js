/* 手写引擎：矢量笔画 + 套索 + 多笔型 + 纸张模板（数据挂在 page 对象上） */
(function(){
"use strict";
const DPR=2;
function dimsFor(page){
  if(page&&page.pw&&page.ph)return{W:Math.round(page.pw),H:Math.round(page.ph)};
  if(page&&page.landscape)return{W:1200,H:900};
  return{W:900,H:1200};
}
function isDarkColor(c){
  if(!c||c.charAt(0)!=="#")return false;
  const n=parseInt(c.slice(1),16);if(isNaN(n))return false;
  const r=(n>>16)&255,g=(n>>8)&255,b=n&255;return (r*299+g*587+b*114)/1000<128;
}
const PEN_TYPES={
  fountain:{label:"钢笔", wMul:1,   alpha:1,   comp:"source-over"},
  ballpoint:{label:"圆珠笔",wMul:.75,alpha:.95, comp:"source-over"},
  brush:   {label:"毛笔",  wMul:1.7,alpha:.92, comp:"source-over"},
  pencil:  {label:"铅笔",  wMul:.7, alpha:.65, comp:"source-over"},
  marker:  {label:"荧光笔",wMul:3.2,alpha:.38, comp:"multiply"}
};
let uidC=0;
const uid=()=>"s"+(++uidC)+"_"+Math.random().toString(36).slice(2,8);

class HandEngine{
  constructor(canvas,page,onChange,onSelection){
    this.cv=canvas; this.ctx=canvas.getContext("2d");
    this.page=page; this.onChange=onChange||(()=>{}); this.onSelection=onSelection||(()=>{});
    page.strokes=page.strokes||[]; page.items=page.items||[];
    this.tool="draw"; this.penType="fountain"; this.shape="line";
    this.color="#1a1a1e"; this.width=6;
    this.drawing=false; this.cur=null; this.paper=page.paper||"blank";
    this.txtSize=32; this.txtBold=false; this.txtItalic=false; this.txtUnderline=false; this.txtColor="#1a1a1e";
    this.opacity=1; this.roundness=30; this.smoothOnPause=true;
    this.eraserSize=34; this.eraseWhole=true; this.eraseMarkerOnly=false;
    this.lassoInclude={image:true,text:true,shape:true};
    this.selStrokes=new Set(); this.selItems=new Set();
    this.lassoRect=null; this.draggingSel=null; this.shapePreview=null;
    this.undoStack=[]; this.redoStack=[];
    const d=dimsFor(page); this.W=d.W; this.H=d.H;
    canvas.width=this.W*DPR; canvas.height=this.H*DPR; canvas.style.aspectRatio=this.W+"/"+this.H;
    this.bind(); this.render();
  }
  loadPage(page){
    this.page=page; this.paper=page.paper||"blank";
    const d=dimsFor(page); this.W=d.W; this.H=d.H;
    this.cv.width=this.W*DPR; this.cv.height=this.H*DPR; this.cv.style.aspectRatio=this.W+"/"+this.H;
    this.undoStack=[]; this.redoStack=[]; this._beforeSnap=null;
    this.lassoRect=null; this.draggingSel=null; this.shapePreview=null; this.cur=null; this.drawing=false;
    this.clearSel(); this.render();
  }
  applyTextStyleToSelected(){
    const targets=this.page.items.filter(it=>it.type==="text"&&this.selItems.has(it.id));
    if(!targets.length)return;
    this.beginHistory();
    targets.forEach(it=>{it.bold=this.txtBold;it.italic=this.txtItalic;it.underline=this.txtUnderline;it.size=this.txtSize;it.color=this.txtColor;});
    this.endHistory();this.render();
  }
  snapshot(){return JSON.stringify({s:this.page.strokes,i:this.page.items});}
  commit(){this.undoStack.push(this._lastSnap||this.snapshotBefore());this.redoStack=[];this.snapshotBefore();this.onChange();}
  snapshotBefore(){return this._beforeSnap||this.snapshot();}
  beginHistory(){this._beforeSnap=this.snapshot();}
  endHistory(){this.undoStack.push(this._beforeSnap);if(this.undoStack.length>60)this.undoStack.shift();this.redoStack=[];this._beforeSnap=null;this.onChange();}
  undo(){if(!this.undoStack.length)return;const s=this.undoStack.pop();this.redoStack.push(this.snapshot());const d=JSON.parse(s);this.page.strokes=d.s;this.page.items=d.i;this.clearSel();this.render();this.onChange();}
  redo(){if(!this.redoStack.length)return;const s=this.redoStack.pop();this.undoStack.push(this.snapshot());const d=JSON.parse(s);this.page.strokes=d.s;this.page.items=d.i;this.clearSel();this.render();this.onChange();}
  clearPage(){if(!this.page.strokes.length&&!this.page.items.length)return;this.beginHistory();this.page.strokes=[];this.page.items=[];this.clearSel();this.endHistory();this.render();}
  clearStrokes(){if(!this.page.strokes.length)return;this.beginHistory();this.page.strokes=[];this.clearSel();this.endHistory();this.render();}
  setPaper(p){this.paper=p;this.page.paper=p;this.render();this.onChange();}
  setTool(t){this.tool=t;this.cv.className=t==="lasso"?"lasso":t==="eraser"?"eraser":"";if(t!=="lasso")this.clearSel();this.render();}
  clearSel(){this.selStrokes.clear();this.selItems.clear();this.onSelection(false);}

  /* ---------- 坐标 ---------- */
  pos(e){const r=this.cv.getBoundingClientRect();return{x:(e.clientX-r.left)*this.W/r.width,y:(e.clientY-r.top)*this.H/r.height};}

  bind(){
    const cv=this.cv;
    cv.addEventListener("pointerdown",e=>this.down(e));
    cv.addEventListener("pointermove",e=>this.move(e));
    cv.addEventListener("pointerup",e=>this.up(e));
    cv.addEventListener("pointercancel",e=>this.up(e));
    cv.oncontextmenu=e=>e.preventDefault();
  }
  down(e){
    e.preventDefault(); this.cv.setPointerCapture(e.pointerId);
    const p=this.pos(e); this.beginHistory();
    if(this.tool==="lasso"){
      // 点中已选区域 -> 移动；点中图片/文本 -> 选中它；否则拉新的套索框
      const hitStage=this.hitSelection(p);
      if(hitStage){this.draggingSel={start:p,orig:this.captureSel()};return;}
      const hitItem=this.page.items.find(it=>this.lassoItemOK(it)&&this.itemHit(it,p));
      this.clearSel();
      if(hitItem){this.selItems.add(hitItem.id);this.draggingSel={start:p,orig:this.captureSel()};this.onSelection(true);this.render();return;}
      this.lassoRect={x0:p.x,y0:p.y,x1:p.x,y1:p.y}; this.draggingSel=null; return;
    }
    if(this.tool==="text"){
      const txt=prompt("输入要插入的文字：","");
      if(txt&&txt.trim()){this.page.items.push({id:uid(),type:"text",x:p.x,y:p.y,text:txt.trim(),color:this.txtColor||this.color,size:this.txtSize||32,bold:this.txtBold,italic:this.txtItalic,underline:this.txtUnderline});this.endHistory();}
      else this._beforeSnap=null;
      this.render(); return;
    }
    if(this.tool==="shape"){this.shapePreview={x0:p.x,y0:p.y,x1:p.x,y1:p.y};return;}
    if(this.tool==="eraser"){this.drawing=true;this.eraseAt(p);return;}
    // 书写
    this.drawing=true;
    const t=PEN_TYPES[this.penType]||PEN_TYPES.fountain;
    this.cur={id:uid(),pen:this.penType,color:this.color,width:this.width*t.wMul,alpha:+(t.alpha*(this.opacity==null?1:this.opacity)).toFixed(2),comp:t.comp,round:this.roundness||30,
      points:[[p.x,p.y,e.pressure||0.6]]};
    this.page.strokes.push(this.cur); this.render();
  }
  move(e){
    const p=this.pos(e);
    if(this.tool==="eraser"&&this.drawing){this.eraseAt(p);return;}
    if(this.tool==="lasso"){
      if(this.lassoRect){this.lassoRect.x1=p.x;this.lassoRect.y1=p.y;this.render();return;}
      if(this.draggingSel){const dx=p.x-this.draggingSel.start.x,dy=p.y-this.draggingSel.start.y;this.applySelMove(dx,dy);this.render();return;}
      return;
    }
    if(this.tool==="shape"&&this.shapePreview){this.shapePreview.x1=p.x;this.shapePreview.y1=p.y;this.render();return;}
    if(!this.drawing||!this.cur)return;
    const last=this.cur.points[this.cur.points.length-1];
    const dist=Math.hypot(p.x-last[0],p.y-last[1]);
    if(dist<2.2)return;
    // 变速/压感 -> 存压力值用于钢笔宽度变化
    let pr=e.pressure||0.6; if(!pr||pr===0.5)pr=Math.max(.25,Math.min(1,10/Math.max(dist,4)));
    this.cur.points.push([p.x,p.y,+pr.toFixed(2)]); this.render();
  }
  smoothStroke(st){
    let pts=st.points;
    for(let it=0;it<2;it++){
      const out=[pts[0]];
      for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1];
        out.push([a[0]*0.75+b[0]*0.25,a[1]*0.75+b[1]*0.25,a[2]]);
        out.push([a[0]*0.25+b[0]*0.75,a[1]*0.25+b[1]*0.75,b[2]]);}
      out.push(pts[pts.length-1]);pts=out;
    }
    st.points=pts;
  }
  up(e){
    if(this.tool==="lasso"){
      if(this.lassoRect){this.finishLasso();this._beforeSnap=null;return;}
      if(this.draggingSel){this.endHistory();this.draggingSel=null;this.render();return;}
      return;
    }
    if(this.tool==="shape"&&this.shapePreview){
      const s=this.shapePreview;this.shapePreview=null;
      this.page.items.push({id:uid(),type:"shape",shape:this.shape,x0:s.x0,y0:s.y0,x1:s.x1,y1:s.y1,color:this.color,width:Math.max(2,this.width*.8)});
      this.endHistory();this.render();return;
    }
    if(this.drawing){this.drawing=false;const c=this.cur;this.cur=null;
      if(c&&c.points.length<2)this.page.strokes.pop();
      else if(c&&this.smoothOnPause&&c.points.length>4)this.smoothStroke(c);
      this.endHistory();this.render();}
  }
  eraseAt(p){
    const R=Math.max(8,this.eraserSize||34);
    let changed=false;
    const near=pt=>Math.hypot(pt[0]-p.x,pt[1]-p.y)<R;
    const hitTest=st=>st.points.some(near);
    if(this.eraseWhole){
      this.page.strokes=this.page.strokes.filter(st=>{
        if(this.eraseMarkerOnly&&st.pen!=="marker")return true;
        const hit=hitTest(st);if(hit)changed=true;return !hit;});
    }else{
      const next=[];
      this.page.strokes.forEach(st=>{
        if(this.eraseMarkerOnly&&st.pen!=="marker"){next.push(st);return;}
        if(!hitTest(st)){next.push(st);return;}
        changed=true;
        let run=[];
        const flush=()=>{if(run.length>=2){const c=JSON.parse(JSON.stringify(st));c.id=uid();c.points=run.slice();next.push(c);}run=[];};
        st.points.forEach(pt=>{if(near(pt))flush();else run.push(pt);});
        flush();
      });
      this.page.strokes=next;
    }
    if(changed){this.selStrokes.clear();this.render();}
  }

  /* ---------- 套索 ---------- */
  finishLasso(){
    const r=this.lassoRect;this.lassoRect=null;
    const x0=Math.min(r.x0,r.x1),x1=Math.max(r.x0,r.x1),y0=Math.min(r.y0,r.y1),y1=Math.max(r.y0,r.y1);
    this.clearSel();
    if(x1-x0>6&&y1-y0>6){
      this.page.strokes.forEach(st=>{if(st.points.some(pt=>pt[0]>=x0&&pt[0]<=x1&&pt[1]>=y0&&pt[1]<=y1))this.selStrokes.add(st.id);});
      this.page.items.forEach(it=>{if(this.lassoItemOK(it)&&(this.itemHit(it,{x:(x0+x1)/2,y:(y0+y1)/2},true)||this.itemCenterIn(it,x0,x1,y0,y1)))this.selItems.add(it.id);});
      if(this.selStrokes.size||this.selItems.size)this.onSelection(true);
    }
    this.render();
  }
  lassoItemOK(it){
    const inc=this.lassoInclude||{};
    if(it.type==="text")return inc.text!==false;
    if(it.type==="image")return inc.image!==false;
    if(it.type==="shape")return inc.shape!==false;
    return true;
  }
  itemBBox(it){
    if(it.type==="text"){const lines=String(it.text).split("\n");return{x:it.x,y:it.y-it.size,w:Math.max(...lines.map(l=>l.length))*(it.size*0.62),h:lines.length*it.size*1.25};}
    if(it.type==="image")return{x:it.x,y:it.y,w:it.w||300,h:it.h||200};
    if(it.type==="shape")return{x:Math.min(it.x0,it.x1),y:Math.min(it.y0,it.y1),w:Math.abs(it.x1-it.x0),h:Math.abs(it.y1-it.y0)};
    return{x:0,y:0,w:0,h:0};
  }
  itemHit(it,p,centerOnly){const b=this.itemBBox(it);if(centerOnly)return false;return p.x>=b.x-6&&p.x<=b.x+b.w+6&&p.y>=b.y-6&&p.y<=b.y+b.h+6;}
  itemCenterIn(it,x0,x1,y0,y1){const b=this.itemBBox(it);const cx=b.x+b.w/2,cy=b.y+b.h/2;return cx>=x0&&cx<=x1&&cy>=y0&&cy<=y1;}
  selBBox(){
    let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,has=false;
    this.page.strokes.forEach(st=>{if(!this.selStrokes.has(st.id))return;has=true;st.points.forEach(pt=>{x0=Math.min(x0,pt[0]);y0=Math.min(y0,pt[1]);x1=Math.max(x1,pt[0]);y1=Math.max(y1,pt[1]);});});
    this.page.items.forEach(it=>{if(!this.selItems.has(it.id))return;const b=this.itemBBox(it);has=true;x0=Math.min(x0,b.x);y0=Math.min(y0,b.y);x1=Math.max(x1,b.x+b.w);y1=Math.max(y1,b.y+b.h);});
    return has?{x0,y0,x1,y1}:null;
  }
  hitSelection(p){const b=this.selBBox();return b&&p.x>=b.x0-8&&p.x<=b.x1+8&&p.y>=b.y0-8&&p.y<=b.y1+8;}
  captureSel(){
    const st={},it={};
    this.page.strokes.forEach(s=>{if(this.selStrokes.has(s.id))st[s.id]=s.points.map(pt=>[...pt]);});
    this.page.items.forEach(i=>{if(this.selItems.has(i.id))it[i.id]=JSON.parse(JSON.stringify(i));});
    return{st,it};
  }
  applySelMove(dx,dy){
    const o=this.draggingSel.orig;if(!o)return;
    this.page.strokes.forEach(s=>{if(o.st[s.id])s.points=o.st[s.id].map(pt=>[pt[0]+dx,pt[1]+dy,pt[2]]);});
    this.page.items.forEach(i=>{const src=o.it[i.id];if(!src)return;const ddx=dx,ddy=dy;
      if(i.type==="shape"){i.x0=src.x0+ddx;i.y0=src.y0+ddy;i.x1=src.x1+ddx;i.y1=src.y1+ddy;}
      else{i.x=src.x+ddx;i.y=src.y+ddy;}});
  }
  deleteSelection(){
    if(!this.selStrokes.size&&!this.selItems.size)return;
    this.beginHistory();
    this.page.strokes=this.page.strokes.filter(s=>!this.selStrokes.has(s.id));
    this.page.items=this.page.items.filter(i=>!this.selItems.has(i.id));
    this.clearSel();this.endHistory();this.render();
  }
  copySelection(){
    if(!this.selStrokes.size&&!this.selItems.size)return;
    this.beginHistory();
    const newStrokes=[],newItems=[];
    this.page.strokes.forEach(s=>{if(this.selStrokes.has(s.id)){const c=JSON.parse(JSON.stringify(s));c.id=uid();c.points=c.points.map(pt=>[pt[0]+24,pt[1]+24,pt[2]]);newStrokes.push(c);}});
    this.page.items.forEach(i=>{if(this.selItems.has(i.id)){const c=JSON.parse(JSON.stringify(i));c.id=uid();if(c.type==="shape"){c.x0+=24;c.y0+=24;c.x1+=24;c.y1+=24;}else{c.x+=24;c.y+=24;}newItems.push(c);}});
    this.page.strokes.push(...newStrokes);this.page.items.push(...newItems);
    this.clearSel();newStrokes.forEach(s=>this.selStrokes.add(s.id));newItems.forEach(i=>this.selItems.add(i.id));this.onSelection(true);
    this.endHistory();this.render();
  }
  addImage(dataUrl,atX,atY){
    const img=new Image();
    img.onload=()=>{
      let w=Math.round(this.W*0.82),h=Math.round(w*img.naturalHeight/Math.max(1,img.naturalWidth));
      if(h>this.H*0.86){h=Math.round(this.H*0.86);w=Math.round(h*img.naturalWidth/Math.max(1,img.naturalHeight));}
      this.beginHistory();
      this.page.items.push({id:uid(),type:"image",x:atX!=null?atX:(this.W-w)/2,y:atY!=null?atY:Math.max(30,(this.H-h)/2),w,h,src:dataUrl});
      this.endHistory();this.render();};
    img.src=dataUrl;
  }
  /* ---------- 渲染 ---------- */
  drawPaper(ctx){
    const W=this.W,H=this.H;
    const pc=(this.page.paperColor)||"#FFFFFF";
    ctx.fillStyle=pc;ctx.fillRect(0,0,W,H);
    const dark=isDarkColor(pc);
    const line=dark?"rgba(255,255,255,.32)":"rgba(110,140,190,.38)";
    const faint=dark?"rgba(255,255,255,.18)":"rgba(110,140,190,.22)";
    const red=dark?"rgba(255,130,110,.65)":"rgba(220,90,60,.55)";
    const subInk=dark?"rgba(255,255,255,.55)":"rgba(90,100,120,.6)";
    const p=this.paper||"blank";
    const hlines=(sp,y0,x0,x1)=>{ctx.strokeStyle=line;ctx.lineWidth=1.3;ctx.beginPath();for(let y=y0;y<=H;y+=sp){ctx.moveTo(x0,y);ctx.lineTo(x1,y);}ctx.stroke();};
    const grid=(sp)=>{ctx.strokeStyle=faint;ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=W;x+=sp){ctx.moveTo(x,0);ctx.lineTo(x,H);}for(let y=0;y<=H;y+=sp){ctx.moveTo(0,y);ctx.lineTo(W,y);}ctx.stroke();};
    if(p==="lined-wide")hlines(78);
    else if(p==="lined-narrow")hlines(42);
    else if(p==="lined")hlines(56);
    else if(p==="lined-margin"){hlines(56);ctx.strokeStyle=red;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(96,0);ctx.lineTo(96,H);ctx.stroke();}
    else if(p==="grid-small")grid(28);
    else if(p==="grid-medium")grid(54);
    else if(p==="grid-large")grid(90);
    else if(p==="grid")grid(44);
    else if(p==="dot"){ctx.fillStyle=dark?"rgba(255,255,255,.4)":"rgba(90,110,150,.45)";for(let x=24;x<W;x+=36)for(let y=24;y<H;y+=36){ctx.beginPath();ctx.arc(x,y,2.2,0,7);ctx.fill();}}
    else if(p==="fourline"){
      for(let gy=90;gy<H;gy+=132){ctx.strokeStyle=line;ctx.lineWidth=1.4;ctx.beginPath();[0,26,78,104].forEach(dy=>{ctx.moveTo(0,gy+dy);ctx.lineTo(W,gy+dy);});ctx.stroke();
        ctx.strokeStyle=faint;ctx.setLineDash([8,7]);ctx.beginPath();ctx.moveTo(0,gy+52);ctx.lineTo(W,gy+52);ctx.stroke();ctx.setLineDash([]);}
    }
    else if(p==="tianzige"){
      const s2=150;ctx.strokeStyle=line;ctx.lineWidth=1.6;ctx.strokeRect(20,20,W-40,H-40);ctx.beginPath();
      for(let x=20+s2;x<W-20;x+=s2){ctx.moveTo(x,20);ctx.lineTo(x,H-20);}for(let y=20+s2;y<H-20;y+=s2){ctx.moveTo(20,y);ctx.lineTo(W-20,y);}ctx.stroke();
      ctx.strokeStyle=faint;ctx.setLineDash([7,7]);ctx.beginPath();
      for(let gx=20;gx<W-20-s2+1;gx+=s2){ctx.moveTo(gx+s2/2,20);ctx.lineTo(gx+s2/2,Math.min(H-20,20+s2));}
      for(let gy=20;gy<H-20-s2+1;gy+=s2){ctx.moveTo(20,gy+s2/2);ctx.lineTo(Math.min(W-20,20+s2),gy+s2/2);}ctx.stroke();ctx.setLineDash([]);
    }
    else if(p==="dayplan"){
      ctx.fillStyle=faint;ctx.fillRect(0,0,W,84);ctx.fillStyle=subInk;ctx.font="600 30px sans-serif";ctx.fillText("今日计划",28,54);
      hlines(64,148,130,W);ctx.strokeStyle=line;ctx.beginPath();ctx.moveTo(130,84);ctx.lineTo(130,H);ctx.stroke();
      ctx.font="22px sans-serif";ctx.fillStyle=subInk;let hr=6;for(let y=140;y<H-10;y+=64){ctx.fillText(String(hr).padStart(2,"0")+":00",26,y+8);hr++;}
    }
    else if(p==="weekplan"){
      ctx.fillStyle=faint;ctx.fillRect(0,0,W,70);ctx.fillStyle=subInk;ctx.font="600 26px sans-serif";
      const labels=["一","二","三","四","五","六","日"];const cw=W/7;
      labels.forEach((t,i)=>ctx.fillText("周"+t,i*cw+cw/2-26,46));
      ctx.strokeStyle=line;ctx.lineWidth=1.4;ctx.beginPath();
      for(let i=0;i<=7;i++){ctx.moveTo(Math.round(i*cw),70);ctx.lineTo(Math.round(i*cw),H);}
      for(let y=70;y<=H;y+=110){ctx.moveTo(0,y);ctx.lineTo(W,y);}ctx.stroke();
    }
    else if(p==="checklist"){
      hlines(66);ctx.strokeStyle=line;ctx.lineWidth=1.8;
      for(let y=66;y-30<H;y+=66){ctx.strokeRect(34,y-30,26,26);}
    }
    else if(p==="cornell"){
      hlines(56);ctx.strokeStyle=red;ctx.lineWidth=2;ctx.beginPath();const mx=Math.round(W*0.28);ctx.moveTo(mx,0);ctx.lineTo(mx,H);ctx.stroke();
      ctx.beginPath();ctx.moveTo(0,H-120);ctx.lineTo(W,H-120);ctx.stroke();
    }
  }
  drawStroke(ctx,st){
    const pts=st.points;if(pts.length<2)return;
    ctx.save();ctx.strokeStyle=st.color;ctx.globalAlpha=st.alpha==null?1:st.alpha;
    ctx.globalCompositeOperation=st.comp||"source-over";
    ctx.lineCap="round";ctx.lineJoin="round";
    // 按笔型绘制（钢笔按压感变宽，其余恒宽分段）
    if(st.pen==="fountain"){
      for(let i=1;i<pts.length;i++){
        const pr=pts[i][2]||.6;ctx.lineWidth=Math.max(.8,st.width*(.45+pr*1.1));
        ctx.beginPath();ctx.moveTo(pts[i-1][0],pts[i-1][1]);ctx.lineTo(pts[i][0],pts[i][1]);ctx.stroke();
      }
    }else if(st.pen==="brush"&&(st.round==null?30:st.round)<25){
      ctx.lineWidth=st.width;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);
      ctx.stroke();
    }else{
      ctx.lineWidth=st.width;ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
      for(let i=1;i<pts.length-1;i++){const mx=(pts[i][0]+pts[i+1][0])/2,my=(pts[i][1]+pts[i+1][1])/2;ctx.quadraticCurveTo(pts[i][0],pts[i][1],mx,my);}
      ctx.lineTo(pts[pts.length-1][0],pts[pts.length-1][1]);ctx.stroke();
    }
    ctx.restore();
  }
  drawItem(ctx,it){
    ctx.save();
    if(it.type==="text"){
      const sz=it.size||32;
      ctx.fillStyle=it.color||"#1a1a1e";
      ctx.font=(it.italic?"italic ":"")+(it.bold?"700 ":"600 ")+sz+"px 'PingFang SC','Microsoft YaHei',sans-serif";
      ctx.globalAlpha=.92;
      String(it.text).split("\n").forEach((ln,idx)=>{
        const yy=it.y+idx*sz*1.3;ctx.fillText(ln,it.x,yy);
        if(it.underline){const wdt=ctx.measureText(ln).width;ctx.strokeStyle=it.color;ctx.lineWidth=Math.max(1.5,sz/14);ctx.beginPath();ctx.moveTo(it.x,yy+5);ctx.lineTo(it.x+wdt,yy+5);ctx.stroke();}
      });
    }else if(it.type==="shape"){
      ctx.strokeStyle=it.color;ctx.lineWidth=it.width||3;ctx.globalAlpha=.95;
      ctx.beginPath();
      if(it.shape==="rect")ctx.rect(it.x0,it.y0,it.x1-it.x0,it.y1-it.y0);
      else if(it.shape==="circle"){const rx=Math.abs(it.x1-it.x0)/2,ry=Math.abs(it.y1-it.y0)/2;ctx.ellipse((it.x0+it.x1)/2,(it.y0+it.y1)/2,rx,ry,0,0,7);}
      else{ctx.moveTo(it.x0,it.y0);ctx.lineTo(it.x1,it.y1);}
      ctx.stroke();
    }else if(it.type==="image"&&it._img instanceof HTMLImageElement){
      ctx.drawImage(it._img,it.x,it.y,it.w,it.h);
    }
    ctx.restore();
  }
  render(){
    const ctx=this.ctx;ctx.setTransform(DPR,0,0,DPR,0,0);
    this.drawPaper(ctx);
    const sel=this.selStrokes,selI=this.selItems;
    this.page.strokes.forEach(st=>{this.drawStroke(ctx,st);
      if(sel.has(st.id)){ctx.save();ctx.strokeStyle="rgba(0,125,255,.9)";ctx.lineWidth=2;ctx.setLineDash([8,6]);
        const xs=st.points.map(p=>p[0]),ys=st.points.map(p=>p[1]);
        ctx.strokeRect(Math.min(...xs)-10,Math.min(...ys)-10,Math.max(...xs)-Math.min(...xs)+20,Math.max(...ys)-Math.min(...ys)+20);ctx.restore();}});
    this.page.items.forEach(it=>{
      if(it.type==="image"&&it.src&&!it._img){const im=new Image();im.onload=()=>this.render();im.src=it.src;it._img=im;}
      this.drawItem(ctx,it);
      if(selI.has(it.id)){const b=this.itemBBox(it);ctx.save();ctx.strokeStyle="rgba(0,125,255,.9)";ctx.lineWidth=2.5;ctx.setLineDash([9,7]);ctx.strokeRect(b.x-8,b.y-8,b.w+16,b.h+16);ctx.restore();}
    });
    if(this.shapePreview){const s=this.shapePreview;this.drawItem(ctx,{type:"shape",shape:this.shape,x0:s.x0,y0:s.y0,x1:s.x1,y1:s.y1,color:this.color,width:3});}
    if(this.lassoRect){const r=this.lassoRect;ctx.save();ctx.strokeStyle="#007DFF";ctx.lineWidth=2;ctx.setLineDash([8,6]);
      ctx.strokeRect(Math.min(r.x0,r.x1),Math.min(r.y0,r.y1),Math.abs(r.x1-r.x0),Math.abs(r.y1-r.y0));
      ctx.fillStyle="rgba(0,125,255,.08)";ctx.fillRect(Math.min(r.x0,r.x1),Math.min(r.y0,r.y1),Math.abs(r.x1-r.x0),Math.abs(r.y1-r.y0));ctx.restore();}
    const b=this.selBBox();
    if(b&&(this.selStrokes.size||this.selItems.size)&&this.tool==="lasso"){
      ctx.save();ctx.strokeStyle="#007DFF";ctx.lineWidth=2.5;ctx.setLineDash([10,7]);
      ctx.strokeRect(b.x0-12,b.y0-12,(b.x1-b.x0)+24,(b.y1-b.y0)+24);ctx.restore();
    }
  }
  exportPNG(){
    this.render();
    const a=document.createElement("a");a.download="手写笔记.png";a.href=this.cv.toDataURL("image/png");a.click();
  }
  thumb(){
    try{const t=document.createElement("canvas");t.width=360;t.height=Math.max(200,Math.round(360*this.H/this.W));const c=t.getContext("2d");
      c.fillStyle="#fff";c.fillRect(0,0,t.width,t.height);c.save();c.scale(360/this.W,t.height/this.H);
      // 简化：离屏完整重绘一次（不含选中框）
      const keepS=new Set(this.selStrokes),keepI=new Set(this.selItems);this.selStrokes.clear();this.selItems.clear();
      const main=this.ctx;this.ctx=c;const oldRect=this.lassoRect;this.lassoRect=null;
      this.renderInto(c);this.lassoRect=oldRect;this.ctx=main;this.selStrokes=keepS;this.selItems=keepI;
      c.restore();return t.toDataURL("image/jpeg",.72);}catch(e){return null;}
  }
  renderInto(ctx){
    this.drawPaper(ctx);
    this.page.strokes.forEach(st=>this.drawStroke(ctx,st));
    this.page.items.forEach(it=>this.drawItem(ctx,it));
  }
}
window.HandEngine=HandEngine;window.PEN_TYPES=PEN_TYPES;window.handDimsFor=dimsFor;window.isDarkPaperColor=isDarkColor;
})();
