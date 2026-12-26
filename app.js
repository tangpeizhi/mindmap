/* 纸间笔记：华为笔记式三栏应用（文字/手写/思维导图页）+ 本地保存 + Supabase 可选同步 */
"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=(p="n")=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const debounce=(fn,ms)=>{let t;return(...a)=>{clearTimeout(t);t=setTimeout(()=>fn(...a),ms);};};
function fmtDate(ts){const d=new Date(ts),now=new Date();const pad=n=>String(n).padStart(2,"0");
  if(d.toDateString()===now.toDateString())return pad(d.getHours())+":"+pad(d.getMinutes());
  if(d.getFullYear()===now.getFullYear())return (d.getMonth()+1)+"月"+d.getDate()+"日";
  return d.getFullYear()+"年"+(d.getMonth()+1)+"月"+d.getDate()+"日";}
function fmtFull(ts){const d=new Date(ts),p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+" "+p(d.getHours())+":"+p(d.getMinutes());}
function stripHtml(html){const d=document.createElement("div");d.innerHTML=html||"";d.querySelectorAll("br,p,div,h1,h2,h3,li,tr").forEach(el=>el.appendChild(document.createTextNode("\n")));return (d.textContent||"").replace(/\n{3,}/g,"\n\n").trim();}
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove("show"),2200);}
function download(name,blob){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),2000);}
function loadScript(src){return new Promise((res,rej)=>{const sc=document.createElement("script");sc.src=src;sc.onload=res;sc.onerror=()=>rej(new Error("脚本加载失败 "+src));document.head.appendChild(sc);});}
function readAsDataURL(f){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f);});}

/* ---------------- 数据模型与种子 ---------------- */
const LS_KEY="zhijian_notes_v2";
const FOLDER_COLORS=["#FF7A18","#007DFF","#18A058","#8B5CF6","#E84026","#12B5A5","#E8A317","#5B6B82"];
const MIND_THEMES=[
  ["#FF7A18","#007DFF","#18A058","#8B5CF6","#E84026","#12B5A5"],
  ["#007DFF","#FF7A18","#12B5A5","#E8A317","#8B5CF6","#E84026"],
  ["#18A058","#E84026","#007DFF","#FF7A18","#5B6B82","#8B5CF6"]
];
function newTextPage(paper){return{id:uid("p"),type:"text",html:"",paper:paper||""};}
function newHandPage(paper){return{id:uid("p"),type:"hand",paper:paper||"blank",strokes:[],items:[],thumb:null};}
function newMindPage(data){const root=data||{id:uid("m"),text:"中心主题",children:[{id:uid("m"),text:"分支一",children:[]},{id:uid("m"),text:"分支二",children:[]}]};return{id:uid("p"),type:"mind",data:root,theme:0};}
function newNote(type){
  const now=Date.now();const dp=(state&&state.settings&&state.settings.defaultPaper)||"";
  const textPaper=dp==="lined"?"paper-lined":dp==="grid"?"paper-grid":dp==="dot"?"paper-dot":"";
  const handPaper=dp||"blank";
  const page=type==="hand"?newHandPage(handPaper):type==="mind"?(function(){const p=newMindPage();p.data.text="";return p;})():newTextPage(textPaper);
  return{id:uid(),title:"",folderId:"",tags:[],pinned:false,archived:false,deletedAt:null,
    locked:false,pin:"",reminderAt:null,coverId:"triangles",createdAt:now,updatedAt:now,pages:[page],activePageId:page.id};
}
function seedState(){
  const now=Date.now();
  const welcome=newNote("text");welcome.title="欢迎使用纸间笔记";welcome.pinned=true;welcome.folderId="f_study";welcome.tags=["上手指南"];
  welcome.pages[0].html="<h2>像华为笔记一样用它</h2><p>这是一款仿华为笔记（HarmonyOS 版）的网页笔记应用，包含：文件夹、置顶、标签、提醒、归档、回收站、富文本、手写和思维导图。</p><h3>试试这三件事</h3><p>① 点上方「＋ 添加页面」，新建一页<strong>手写页</strong>，用鼠标或手指写字，再用<strong>套索工具</strong>框选笔画拖动。</p><p>② 在文字页点「☑ 清单」插入待办，点击 ☐ 可以打勾。</p><p>③ 点「＋ 添加页面 → 思维导图页」，点中心节点旁的按钮扩散你的思路。</p><blockquote>所有页面（文字 / 手写 / 思维导图）可以混在同一本笔记里，就像华为笔记的多页涂鸦本。</blockquote><p>数据自动保存在本机浏览器；在「设置」里填入你的 Supabase 项目信息即可开启账号云同步。</p>";
  const handPage=newHandPage("lined");handPage.items.push({id:uid("s"),type:"text",x:70,y:150,text:"在纸上写字试试 ✍",color:"#1a1a1e",size:34});
  handPage.strokes.push({id:uid("s"),pen:"fountain",color:"#E84026",width:5,alpha:1,comp:"source-over",points:[[70,175],[300,172],[560,178],[820,170]]});
  welcome.pages.push(handPage);welcome.activePageId=welcome.pages[0].id;
  const mindPage=newMindPage({id:uid("m"),text:"我的笔记应用",children:[
    {id:uid("m"),text:"文字笔记",children:[{id:uid("m"),text:"富文本",children:[]},{id:uid("m"),text:"待办清单",children:[]}]},
    {id:uid("m"),text:"手写笔记",children:[{id:uid("m"),text:"多笔型",children:[]},{id:uid("m"),text:"套索编辑",children:[]}]},
    {id:uid("m"),text:"思维导图",children:[{id:uid("m"),text:"节点增删",children:[]}]},
    {id:uid("m"),text:"云同步",children:[{id:uid("m"),text:"Supabase",children:[]}]}]});
  welcome.pages.push(mindPage);
  const meet=newNote("text");meet.title="周会记录 · 待办清单";meet.folderId="f_work";meet.tags=["工作"];meet.coverId="spiral";meet.createdAt=now-86400000;meet.updatedAt=now-3600000;
  meet.pages[0].html="<h2>本周周会</h2><p>结论：先上线核心功能，再迭代手写转文字。</p><p>☐ 整理会议纪要发群里</p><p>☑ 确认下周演示时间</p><p>☐ 准备训练营材料</p>";
  const plan=newNote("mind");plan.title="学习计划";plan.folderId="f_study";plan.tags=["学习"];plan.coverId="dots";plan.createdAt=now-2*86400000;plan.updatedAt=now-2*86400000;
  plan.pages[0].data={id:uid("m"),text:"本学期学习计划",children:[
    {id:uid("m"),text:"数学",children:[{id:uid("m"),text:"函数",children:[]},{id:uid("m"),text:"几何",children:[]}]},
    {id:uid("m"),text:"英语",children:[{id:uid("m"),text:"单词 30/天",children:[]}]},
    {id:uid("m"),text:"物理",children:[]} ]};
  return{v:2,folders:[
      {id:"f_study",name:"学习",color:"#007DFF"},{id:"f_work",name:"工作",color:"#FF7A18"},{id:"f_inspire",name:"灵感",color:"#E8A317"}],
    notes:[welcome,meet,plan],
    settings:{theme:"system",defaultPaper:"",viewMode:"grid",sort:"updated",handPrefs:{opacity:1,opacityByPen:{},roundness:30,smoothOnPause:true,eraserSize:34,eraseWhole:true,eraseMarkerOnly:false,lassoInclude:{image:true,text:true,shape:true},favoritePens:["fountain"],favBar:false,toolbarRail:false}}};
}
let state;
function normalizeState(){
  if(!state||typeof state!=="object")state={};
  if(!Array.isArray(state.folders))state.folders=[];
  if(!Array.isArray(state.notes))state.notes=[];
  state.settings=Object.assign({theme:"system",defaultPaper:"",viewMode:"grid",sort:"updated"},state.settings||{});
}
function loadState(){
  try{const raw=localStorage.getItem(LS_KEY);if(raw){const s=JSON.parse(raw);if(s&&Array.isArray(s.notes)){state=s;normalizeState();return;}}}catch(e){}
  state=seedState();saveLocal();
}
function saveLocal(){
  try{localStorage.setItem(LS_KEY,JSON.stringify(state));}
  catch(e){toast("本地保存失败：图片可能过大，存储空间不足");}
}
let saveStatusTimer=null;
function setSaveState(txt){$("#saveState").textContent=txt;}
const dirtyNotes=new Set();let syncTimer=null;const syncedNoteIds=new Set();
function persist(note){
  if(note){note.updatedAt=Date.now();dirtyNotes.add(note.id);}
  setSaveState("保存中…");saveLocal();
  clearTimeout(saveStatusTimer);saveStatusTimer=setTimeout(()=>setSaveState("已保存 "+fmtDate(Date.now())),450);
  if(note)scheduleSync();
}
/* ---------------- Supabase 同步层（可选） ---------------- */
const SB_CFG_KEY="zhijian_sb_cfg_v1";
let sbCfg={url:"",key:""};try{sbCfg=JSON.parse(localStorage.getItem(SB_CFG_KEY)||"{}");}catch(e){}
let sbClient=null,sbUser=null,sbReady=false;
function sbInit(){
  sbClient=null;sbReady=false;
  if(sbCfg.url&&sbCfg.key&&window.supabase){
    try{sbClient=window.supabase.createClient(sbCfg.url,sbCfg.key);sbReady=true;}catch(e){console.warn(e);}
  }
  updateSyncUI();
  if(sbClient){
    sbClient.auth.getSession().then(({data})=>{sbUser=data&&data.session?data.session.user:null;updateSyncUI();if(sbUser)pullAll();});
    sbClient.auth.onAuthStateChange((_ev,session)=>{sbUser=session?session.user:null;updateSyncUI();if(sbUser)pullAll();});
  }
  return sbReady;
}
async function sbPushNote(note){
  if(!sbClient||!sbUser)return;
  try{await sbClient.from("notes").upsert({id:note.id,user_id:sbUser.id,payload:note,updated_at:new Date().toISOString()});syncedNoteIds.add(note.id);}catch(e){console.warn("sync push",e);}
}
async function sbPushFolders(){
  if(!sbClient||!sbUser)return;
  try{await sbClient.from("notes").upsert({id:"__folders__",user_id:sbUser.id,payload:{folders:state.folders},updated_at:new Date().toISOString()});}catch(e){}
}
function scheduleSync(){
  if(!sbClient||!sbUser)return;
  clearTimeout(syncTimer);syncTimer=setTimeout(async()=>{
    for(const id of [...dirtyNotes]){const n=state.notes.find(x=>x.id===id);if(n)await sbPushNote(n);dirtyNotes.delete(id);}
    await sbPushFolders();updateSyncUI("云端已同步 "+fmtDate(Date.now()));
  },900);
}
async function pullAll(){
  if(!sbClient||!sbUser)return;
  try{
    const {data,error}=await sbClient.from("notes").select("payload,updated_at").eq("user_id",sbUser.id);
    if(error)throw error;
    let changed=false;const cloudIds=new Set();
    (data||[]).forEach(row=>{
      const p=row.payload;if(!p)return;
      if(p.folders&&!p.title){state.folders=p.folders;changed=true;return;}
      if(p.id){cloudIds.add(p.id);syncedNoteIds.add(p.id);}
      const local=state.notes.find(n=>n.id===p.id);
      if(!local){state.notes.push(p);changed=true;}
      else if((p.updatedAt||0)>(local.updatedAt||0)){Object.assign(local,p);changed=true;}
    });
    // 本地有、云端没有的推上去
    for(const n of state.notes)if(!cloudIds.has(n.id)){sbPushNote(n);}
    if(changed){saveLocal();renderAll();}
    updateSyncUI("云端已同步 "+fmtDate(Date.now()));
  }catch(e){console.warn(e);updateSyncUI("同步失败，请检查表是否已建（见 schema.sql）");}
}
function updateSyncUI(extra){
  const name=$("#syncName"),st=$("#syncState"),av=$("#syncAvatar"),lab=$("#sbUserLab"),status=$("#sbStatus"),lo=$("#sbLogoutBtn"),li=$("#sbLoginBtn"),su=$("#sbSignupBtn");
  if(!sbReady){name.textContent="本地笔记";st.textContent="● 自动保存到本设备";st.classList.add("ok");av.textContent="纸";
    if(status)status.textContent="未配置（在上方填 URL / anon key）";return;}
  if(sbUser){name.textContent=sbUser.email||"已登录";av.textContent=(sbUser.email||"纸")[0].toUpperCase();
    st.textContent="● "+(extra||"云同步已开启");st.classList.add("ok");
    if(status)status.textContent="已登录："+sbUser.email;
    if(lab)lab.textContent="当前账号 "+sbUser.email+"，登录后自动同步";
    if(lo){lo.classList.remove("hidden");li.classList.add("hidden");su.classList.add("hidden");}
  }else{name.textContent="未登录";av.textContent="?";st.textContent="● 点设置登录云同步";
    if(status)status.textContent="已配置项目，等待登录";
    if(lo){lo.classList.add("hidden");li.classList.remove("hidden");su.classList.remove("hidden");}
  }
}

/* ---------------- 导航 / 视图状态 ---------------- */
let view="all"; /* all|pinned|reminders|archive|trash|folder:ID|tag:NAME */
let searchQuery="";let selectMode=false;const selectedIds=new Set();
let currentNoteId=null;const unlockedIds=new Set();
let handEngine=null;let handZoomIdx=1;let mindZoom=1;let mindSelId=null;

const ICO={
  all:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="3" width="16" height="18" rx="2.5"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  pin:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 4h6l-1 6 4 4H6l4-4zM12 14v6"/></svg>',
  bell:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15zM10 21a2 2 0 0 0 4 0"/></svg>',
  box:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v11h14V9M10 13h4"/></svg>',
  trash:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2m3 0-1 13H7L6 7"/></svg>',
  folder:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  gear:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M18.5 5.5l-2.1 2.1M7.6 16.4l-2.1 2.1"/></svg>',
  text:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M5 5h14M12 5v14"/></svg>',
  hand:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M4 20c4-1 12-6 13-12l-3-2c-2 5-6 8-9 8-2 0-2 4-1 6zM14 4l6 6"/></svg>',
  mind:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="5" r="2.4"/><circle cx="18" cy="19" r="2.4"/><path d="M8.3 10.8 15.8 6.2M8.3 13.2l7.5 4.6"/></svg>',
  pic:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/></svg>',
  layers:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/></svg>',
  file:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/></svg>',
  lock:'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>'
};
function folderOf(id){return state.folders.find(f=>f.id===id)||null;}
function liveNotes(){return state.notes.filter(n=>!n.deletedAt&&!n.archived);}
function plainOf(note){
  let out=(note.title||"")+" "+(note.tags||[]).join(" ")+" ";
  note.pages.forEach(p=>{
    if(p.type==="text")out+=stripHtml(p.html||"")+" ";
    if(p.type==="mind")out+=flattenMind(p.data).join(" ")+" ";
    if(p.type==="hand")out+=(p.items||[]).filter(i=>i.type==="text").map(i=>i.text).join(" ")+" ";
  });return out;
}
function flattenMind(node,depth,out){out=out||[];depth=depth||0;if(!node)return out;out.push("　".repeat(depth)+(node.text||""));(node.children||[]).forEach(c=>flattenMind(c,depth+1,out));return out;}
function previewOf(note){
  for(const p of note.pages){if(p.type==="text"){const t=stripHtml(p.html||"");if(t)return t;}
    if(p.type==="mind"){const t=flattenMind(p.data).join(" · ");if(t.trim())return t;}
    if(p.type==="hand"){const t=(p.items||[]).filter(i=>i.type==="text").map(i=>i.text).join(" ");if(t)return t;}}
  return "（空笔记）";
}
function thumbOf(note){const hp=note.pages.find(p=>p.type==="hand"&&p.thumb);return hp?hp.thumb:null;}
function hasHand(note){return note.pages.some(p=>p.type==="hand");}
function filteredNotes(){
  let list;
  if(view==="trash")list=state.notes.filter(n=>n.deletedAt);
  else if(view==="archive")list=state.notes.filter(n=>n.archived&&!n.deletedAt);
  else{list=liveNotes();
    if(view==="pinned")list=list.filter(n=>n.pinned);
    else if(view==="reminders")list=list.filter(n=>n.reminderAt);
    else if(view.startsWith("folder:"))list=list.filter(n=>n.folderId===view.slice(7));
    else if(view==="uncategorized")list=list.filter(n=>!n.folderId);
    else if(view.startsWith("tag:")){const t=view.slice(4);list=list.filter(n=>(n.tags||[]).includes(t));}
  }
  if(searchQuery){const q=searchQuery.toLowerCase();list=list.filter(n=>plainOf(n).toLowerCase().includes(q));}
  const s=(state.settings&&state.settings.sort)||"updated";
  list.sort((a,b)=>{
    if(view!=="reminders"){if(a.pinned!==b.pinned)return a.pinned?-1:1;}
    if(s==="created")return b.createdAt-a.createdAt;
    if(s==="title")return (a.title||"未命名").localeCompare(b.title||"未命名","zh");
    if(view==="reminders")return (a.reminderAt||0)-(b.reminderAt||0);
    return b.updatedAt-a.updatedAt;});
  return list;
}
function viewTitle(){
  if(view==="all")return"全部笔记";if(view==="pinned")return"置顶";if(view==="reminders")return"提醒";
  if(view==="archive")return"归档";if(view==="trash")return"回收站";if(view==="uncategorized")return"未分类";
  if(view.startsWith("folder:")){const f=folderOf(view.slice(7));return f?f.name:"文件夹";}
  if(view.startsWith("tag:"))return"# "+view.slice(4);
  return"笔记";
}
function renderSidebar(){
  const live=liveNotes();
  const item=(v,ico,label,count)=>`<button class="nav-item ${view===v?"active":""}" data-view="${v}"><span class="nav-ico">${ico}</span>${esc(label)}${count!=null?`<span class="count">${count}</span>`:""}</button>`;
  $("#mainNav").innerHTML=
    item("all",ICO.all,"全部笔记",live.length)+
    item("pinned",ICO.pin,"置顶",live.filter(n=>n.pinned).length)+
    item("reminders",ICO.bell,"提醒",live.filter(n=>n.reminderAt).length);
  const uncat=live.filter(n=>!n.folderId).length;
  $("#folderNav").innerHTML=
    item("uncategorized",ICO.folder,"未分类",uncat)+
    state.folders.map(f=>{const c=live.filter(n=>n.folderId===f.id).length;
      return `<button class="nav-item ${view==="folder:"+f.id?"active":""}" data-view="folder:${f.id}"><span class="folder-dot" style="background:${f.color}">${esc((f.name||"?")[0])}</span><span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.name)}</span>${c?`<span class="count">${c}</span>`:""}<span data-folder-edit="${f.id}" title="编辑文件夹" style="color:var(--sub);padding:2px 4px">•••</span></button>`;}).join("")+
    item("archive",ICO.box,"归档",state.notes.filter(n=>n.archived&&!n.deletedAt).length)+
    item("trash",ICO.trash,"回收站",state.notes.filter(n=>n.deletedAt).length)+
    `<button class="nav-item" id="settingsEntry"><span class="nav-ico">${ICO.gear}</span>设置</button>`;
  const tagCounts={};live.forEach(n=>(n.tags||[]).forEach(t=>tagCounts[t]=(tagCounts[t]||0)+1));
  const tags=Object.keys(tagCounts).sort((a,b)=>tagCounts[b]-tagCounts[a]);
  $("#tagNav").innerHTML=tags.length?tags.map(t=>`<button class="tag-chip ${view==="tag:"+t?"active":""}" data-tag="${esc(t)}"># ${esc(t)} · ${tagCounts[t]}</button>`).join(""):'<span style="font-size:12px;color:var(--sub)">暂无标签，去笔记里添加吧</span>';
  $("#settingsEntry").onclick=openSettings;
  $$("#mainNav [data-view],#folderNav [data-view]").forEach(b=>b.onclick=e=>{
    if(e.target.closest("[data-folder-edit]"))return;
    selectView(b.dataset.view);closeSidebarMobile();});
  $$("#folderNav [data-folder-edit]").forEach(el=>el.onclick=e=>{e.stopPropagation();folderModal(el.dataset.folderEdit);});
  $$("#tagNav [data-tag]").forEach(b=>b.onclick=()=>{selectView("tag:"+b.dataset.tag);closeSidebarMobile();});
}
function selectView(v){view=v;exitSelectMode();renderAll();}
function renderList(){
  $("#listTitle").textContent=viewTitle();
  const list=filteredNotes();
  $("#listCount").textContent=searchQuery?`找到 ${list.length} 条结果`:`共 ${list.length} 条`;
  const nf=$("#newFolderBtn");if(nf)nf.classList.toggle("hidden",!(view==="all"||view.startsWith("folder:")));
  const mode=((state.settings&&state.settings.viewMode)||"grid")==="grid"?"grid":"list";
  const vt=$("#viewToggleBtn");
  if(vt)vt.innerHTML=mode==="grid"
    ?'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M8.5 6h12M8.5 12h12M8.5 18h12"/><circle cx="4" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.4" fill="currentColor" stroke="none"/></svg>'
    :'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/></svg>';
  const dot=$("#moreTopDot");if(dot)dot.classList.toggle("hidden",!state.notes.some(n=>n.reminderAt&&n.reminderAt<Date.now()&&!n.deletedAt));
  const grid=$("#notesGrid");const now=Date.now();
  const showNewTile=mode==="grid"&&!searchQuery&&!selectMode&&(view==="all"||view==="pinned"||view==="uncategorized"||view.startsWith("folder:")||view.startsWith("tag:"));
  if(!list.length&&!showNewTile){
    grid.innerHTML="";
    $("#emptyState").innerHTML=`<div class="empty"><div class="e-ico">${ICO.all.replace('width="20" height="20"','width="40" height="40"')}</div>
      <h3>${searchQuery?"没有找到相关笔记":"这里还没有笔记"}</h3><p>${searchQuery?"换个关键词试试，或直接新建一篇。":"点击下方「新建笔记」，可以创建文字、手写或思维导图笔记。"}</p>
      ${searchQuery?"":'<button class="btn orange" id="emptyCreate">＋ 新建笔记</button>'}</div>`;
    const ec=$("#emptyCreate");if(ec)ec.onclick=createSheet;
    return;
  }
  $("#emptyState").innerHTML="";
  const trashLeft=n=>Math.max(0,30-Math.floor((now-n.deletedAt)/86400000));
  if(mode!=="grid"){
    grid.className="notes-grid";
    grid.innerHTML=list.map(n=>{
      const f=folderOf(n.folderId);const thumb=thumbOf(n);
      const lockedView=n.locked&&!unlockedIds.has(n.id);
      const remind=n.reminderAt?`<span class="nc-remind ${n.reminderAt<now&&!n.deletedAt?"overdue":""}">⏰ ${fmtDate(n.reminderAt)}</span>`:"";
      const metaRight=view==="trash"?`<span style="color:var(--red)">${trashLeft(n)} 天后彻底删除</span>`:"";
      const check=selectMode?`<span class="nc-check ${selectedIds.has(n.id)?"on":""}">${selectedIds.has(n.id)?"✓":""}</span>`:"";
      const menuBtn=selectMode?"":`<button class="nc-menu" data-menu="${n.id}" title="更多操作">•••</button>`;
      const selCls=selectedIds.has(n.id)&&selectMode?" selected":"";
      return `<article class="note-card${selCls}" data-note="${n.id}" data-id="${n.id}">
        ${n.pinned&&!n.deletedAt?`<span class="nc-pin" title="已置顶">${ICO.pin.replace('width="20" height="20"','width="16" height="16"')}</span>`:""}
        ${check}
        <div class="nc-title">${lockedView?ICO.lock+" ":""}${esc(n.title||"未命名笔记")}</div>
        <div class="nc-preview">${lockedView?"已加密锁定":esc(previewOf(n))}</div>
        ${thumb&&!lockedView?`<img class="nc-thumb" src="${thumb}" alt="手写页缩略图">`:""}
        <div class="nc-meta"><span>${fmtDate(n.updatedAt)}</span>
        ${f?`<span class="nc-folder"><i style="background:${f.color}"></i>${esc(f.name)}</span>`:`<span class="nc-folder">未分类</span>`}
        ${remind}${(n.tags||[]).slice(0,2).map(t=>`<span>#${esc(t)}</span>`).join("")}<span style="flex:1"></span>${metaRight}</div>
        ${menuBtn}</article>`;}).join("");
  }else{
    grid.className="notes-grid book-grid";
    const newTile=showNewTile?`<div class="note-book" id="newBookTile" title="新建笔记（双击快速新建文字笔记）"><div class="book-cover book-new"><svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg></div><div class="book-title">新建笔记</div><div class="book-date">文字 · 手写 · 导图</div></div>`:"";
    grid.innerHTML=newTile+list.map(n=>{
      const lockedView=n.locked&&!unlockedIds.has(n.id);
      const thumb=lockedView?null:thumbOf(n);
      const remind=n.reminderAt?`<span class="nc-remind ${n.reminderAt<now&&!n.deletedAt?"overdue":""}">⏰ ${fmtDate(n.reminderAt)}</span>`:"";
      const sync=sbUser?((dirtyNotes.has(n.id)||!syncedNoteIds.has(n.id))?'<span>☁ 正在同步</span>':'<span>☁ 已同步</span>'):"";
      const dateLine=view==="trash"?`<span style="color:var(--red)">${trashLeft(n)} 天后彻底删除</span>`:`<span>${fmtDate(n.updatedAt)}</span>${remind}${sync}${(n.tags||[]).slice(0,1).map(t=>`<span>#${esc(t)}</span>`).join("")}`;
      return `<div class="note-book ${selectMode&&selectedIds.has(n.id)?"selected":""}" data-note="${n.id}">
        <div class="book-cover">${thumb?`<img src="${thumb}" alt="手写页">`:coverSVG(n.coverId||"triangles")}${selectMode?`<span class="book-check ${selectedIds.has(n.id)?"on":""}">${selectedIds.has(n.id)?"✓":""}</span>`:""}</div>
        <div class="book-title">${lockedView?ICO.lock+" ":""}${esc(n.title||"未命名笔记")}${selectMode?"":`<button class="book-menu" data-menu="${n.id}" title="更多操作"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="12" cy="19" r="1.9"/></svg></button>`}</div>
        <div class="book-date">${dateLine}</div></div>`;}).join("");
    const nt=$("#newBookTile");
    if(nt){nt.onclick=()=>openTemplatePicker();nt.ondblclick=e=>{e.stopPropagation();quickCreateNote();};}
  }
  $$("#notesGrid .note-card, #notesGrid .note-book[data-note]").forEach(card=>{
    card.onclick=e=>{
      if(e.target.closest("[data-menu]"))return;
      const id=card.dataset.note;
      if(selectMode){selectedIds.has(id)?selectedIds.delete(id):selectedIds.add(id);renderList();updateSelectBar();return;}
      openNote(id);};
  });
  $$("#notesGrid [data-menu]").forEach(b=>b.onclick=e=>{e.stopPropagation();noteActionSheet(b.dataset.menu);});
}

function exitSelectMode(){selectMode=false;selectedIds.clear();$("#selectBar").classList.add("hidden");$("#selectModeBtn").classList.remove("on");}
function updateSelectBar(){$("#selectBar").classList.toggle("hidden",!selectMode);$("#selectModeBtn").classList.toggle("on",selectMode);}
function renderAll(){renderSidebar();renderList();}

/* ---------------- 弹层工具 ---------------- */
function closeModal(){$("#modalRoot").innerHTML="";}
function openModal(html){
  $("#modalRoot").innerHTML=`<div class="scrim" id="scrim"><div class="modal-card">${html}</div></div>`;
  $("#scrim").addEventListener("mousedown",e=>{if(e.target.id==="scrim")closeModal();});
  return $("#scrim .modal-card");
}
function confirmModal(title,msg,dangerLabel){
  return new Promise(res=>{
    const card=openModal(`<h3>${esc(title)}</h3><div class="m-sub">${esc(msg)}</div>
      <div class="m-actions"><button class="btn" id="cfNo">取消</button><button class="btn ${dangerLabel?"danger":"primary"}" id="cfYes">${esc(dangerLabel||"确定")}</button></div>`);
    card.querySelector("#cfNo").onclick=()=>{closeModal();res(false);};
    card.querySelector("#cfYes").onclick=()=>{closeModal();res(true);};
  });
}
async function promptModal({title,label,type="text",placeholder="",value="",ok="确定"}){
  return new Promise(res=>{
    const card=openModal(`<h3>${esc(title)}</h3>${label?`<div class="m-sub">${esc(label)}</div>`:""}
      <div class="m-field"><input type="${type}" id="pmInput" placeholder="${esc(placeholder)}" value="${esc(value)}"></div>
      <div class="m-actions"><button class="btn" id="pmNo">取消</button><button class="btn primary" id="pmOk">${esc(ok)}</button></div>`);
    const inp=card.querySelector("#pmInput");inp.focus();inp.select();
    const done=v=>{closeModal();res(v);};
    card.querySelector("#pmNo").onclick=()=>done(null);
    card.querySelector("#pmOk").onclick=()=>done(inp.value);
    inp.onkeydown=e=>{if(e.key==="Enter")done(inp.value);};
  });
}
function sheet(title,items){
  const card=openModal(`<h3 style="margin-bottom:12px">${esc(title)}</h3>`+
    items.map((it,i)=>it.sep?'<div style="height:1px;background:var(--line);margin:8px 4px"></div>':`<button class="sheet-item ${it.danger?"danger":""}" data-sheet="${i}"><span class="sheet-ico">${it.icon||""}</span><span style="flex:1">${esc(it.label)}${it.desc?`<div class="s-desc">${esc(it.desc)}</div>`:""}</span></button>`).join("")+
    `<button class="sheet-item" id="sheetCancel" style="justify-content:center;color:var(--sub)">取消</button>`);
  items.forEach((it,i)=>{if(it.sep)return;const b=card.querySelector(`[data-sheet="${i}"]`);if(b)b.onclick=()=>{closeModal();it.fn&&it.fn();};});
  card.querySelector("#sheetCancel").onclick=closeModal;
  return card;
}

function openMenuNear(btn,items){
  closeMenu();
  const r=btn.getBoundingClientRect();
  const div=document.createElement("div");div.className="menu-pop";div.id="popMenu";
  div.innerHTML=items.map((it,i)=>it.sep?'<div class="sep"></div>':`<button class="${it.danger?"danger":""}" data-mi="${i}">${it.icon||""}<span>${esc(it.label)}</span></button>`).join("");
  document.body.appendChild(div);
  const w=div.offsetWidth,h=div.offsetHeight;
  div.style.left=Math.min(r.left,innerWidth-w-10)+"px";
  div.style.top=(r.bottom+6+h>innerHeight?Math.max(8,r.top-h-6):r.bottom+6)+"px";
  items.forEach((it,i)=>{if(it.sep)return;div.querySelector(`[data-mi="${i}"]`).onclick=()=>{closeMenu();it.fn&&it.fn();};});
  setTimeout(()=>document.addEventListener("mousedown",popOutside),0);
}
function popOutside(e){const m=$("#popMenu");if(m&&!m.contains(e.target)){closeMenu();}}
function closeMenu(){const m=$("#popMenu");if(m)m.remove();document.removeEventListener("mousedown",popOutside);}

/* ---------------- 文件夹 ---------------- */
function folderModal(id){
  const isNew=!id;const f=isNew?{name:"",color:FOLDER_COLORS[Math.floor(Math.random()*FOLDER_COLORS.length)]}:folderOf(id);
  if(!f)return;let color=f.color;
  const card=openModal(`<h3>${isNew?"新建文件夹":"编辑文件夹"}</h3><div class="m-sub">文件夹用来归类笔记，可随时改名或删除（删除后笔记回到「未分类」）。</div>
    <div class="m-field"><label>文件夹名称</label><input type="text" id="foName" maxlength="16" value="${esc(f.name)}" placeholder="例如：学习"></div>
    <div class="m-field"><label>颜色</label><div class="color-pick" id="foColors">${FOLDER_COLORS.map(c=>`<button data-c="${c}" class="${c===color?"on":""}" style="background:${c}">${c===color?"✓":""}</button>`).join("")}</div></div>
    <div class="m-actions">${isNew?"":'<button class="btn danger" id="foDel" style="margin-right:auto;max-width:none">删除</button>'}<button class="btn" id="foNo">取消</button><button class="btn primary" id="foOk">保存</button></div>`);
  card.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{color=b.dataset.c;card.querySelectorAll("[data-c]").forEach(x=>{x.classList.toggle("on",x.dataset.c===color);x.textContent=x.dataset.c===color?"✓":"";});});
  card.querySelector("#foNo").onclick=closeModal;
  card.querySelector("#foName").focus();
  if(!isNew)card.querySelector("#foDel").onclick=async()=>{
    if(!await confirmModal("删除文件夹？","文件夹中的笔记将移到「未分类」，不会被删除。","删除"))return;
    state.notes.forEach(n=>{if(n.folderId===id){n.folderId="";persist(n);}});
    state.folders=state.folders.filter(x=>x.id!==id);
    if(view==="folder:"+id)view="all";
    saveLocal();sbPushFolders();closeModal();renderAll();if(currentNoteId)fillFolderSelect();toast("文件夹已删除");};
  card.querySelector("#foOk").onclick=()=>{
    const name=card.querySelector("#foName").value.trim();if(!name){toast("请输入文件夹名称");return;}
    if(isNew){const nf={id:uid("f"),name,color};state.folders.push(nf);view="folder:"+nf.id;}
    else{f.name=name;f.color=color;}
    saveLocal();sbPushFolders();closeModal();renderAll();if(currentNoteId)fillFolderSelect();toast(isNew?"文件夹已创建":"已保存");};
}

/* ---------------- 笔记动作 ---------------- */
function getNote(id){return state.notes.find(n=>n.id===id);}
function softDelete(note){note.deletedAt=Date.now();note.pinned=false;persist(note);renderAll();toast("已移到回收站");}
function restoreNote(note){note.deletedAt=null;persist(note);renderAll();toast("已恢复");}
function noteActionSheet(id){
  const n=getNote(id);if(!n)return;
  const items=[];
  if(n.deletedAt){
    items.push({label:"恢复笔记",icon:ICO.all,fn:()=>restoreNote(n)});
    items.push({label:"彻底删除",icon:ICO.trash,danger:true,fn:async()=>{if(await confirmModal("彻底删除？","该笔记将被永久删除，无法恢复。","彻底删除")){state.notes=state.notes.filter(x=>x.id!==n.id);saveLocal();renderAll();toast("已彻底删除");}}});
  }else{
    items.push({label:n.pinned?"取消置顶":"置顶到列表顶部",icon:ICO.pin,fn:()=>{n.pinned=!n.pinned;persist(n);renderAll();}});
    items.push({label:"移动到文件夹",icon:ICO.folder,fn:()=>folderPickSheet(n)});
    items.push({label:"设置提醒",icon:ICO.bell,desc:n.reminderAt?fmtFull(n.reminderAt):"到期后在提醒页显示",fn:()=>reminderModal(n)});
    items.push({label:n.locked?"锁定笔记":"加密上锁",icon:ICO.lock,desc:n.locked?"打开时需要密码":"用 4 位数字密码保护",fn:()=>lockToggle(n)});
    items.push({label:"复制全文",icon:ICO.text,fn:()=>{navigator.clipboard&&navigator.clipboard.writeText(noteToText(n)).then(()=>toast("全文已复制")).catch(()=>toast("复制失败，请用导出"));}});
    items.push({label:n.archived?"取消归档":"归档",icon:ICO.box,fn:()=>{n.archived=!n.archived;n.pinned=false;persist(n);renderAll();toast(n.archived?"已归档":"已取消归档");}});
    items.push({label:"删除（进回收站）",icon:ICO.trash,danger:true,fn:()=>softDelete(n)});
  }
  sheet(n.title||"未命名笔记",items);
}
function folderPickSheet(note){
  const items=[{label:"未分类",icon:'<span class="folder-dot" style="background:#8A8D93">?</span>',fn:()=>{note.folderId="";persist(note);renderAll();if(currentNoteId===note.id)fillFolderSelect();toast("已移到未分类");}},
    ...state.folders.map(f=>({label:f.name,icon:`<span class="folder-dot" style="background:${f.color}">${esc(f.name[0]||"?")}</span>`,fn:()=>{note.folderId=f.id;persist(note);renderAll();if(currentNoteId===note.id)fillFolderSelect();toast("已移动到「"+f.name+"」");}}))];
  sheet("移动到文件夹",items);
}
function noteToText(note){
  let out=(note.title||"未命名笔记")+"\n"+fmtFull(note.updatedAt)+"\n";
  note.pages.forEach((p,idx)=>{
    out+="\n—— 第 "+(idx+1)+" 页"+(p.type==="text"?"（文字）":p.type==="hand"?"（手写，请导出图片查看）":"（思维导图）")+" ——\n";
    if(p.type==="text")out+=stripHtml(p.html||"")+"\n";
    if(p.type==="mind")out+=flattenMind(p.data).join("\n")+"\n";
    if(p.type==="hand")out+=(p.items||[]).filter(i=>i.type==="text").map(i=>i.text).join("\n")+"\n";
  });return out;
}
function downloadNote(note,kind){
  const base=(note.title||"未命名笔记").replace(/[\\/:*?"<>|]/g,"_");
  if(kind==="txt")download(base+".txt",new Blob([noteToText(note)],{type:"text/plain;charset=utf-8"}));
  else if(kind==="md")download(base+".md",new Blob([noteToText(note)],{type:"text/markdown;charset=utf-8"}));
  else if(kind==="pdf"){printNote(note);}
}
async function printNote(note){
  let h=`<h1>${esc(note.title||"未命名笔记")}</h1><p>${esc(fmtFull(note.updatedAt))}</p>`;
  for(const p of note.pages){
    if(p.type==="text")h+=p.html||"";
    else if(p.type==="mind"){try{const cv=mindPageCanvas(p);h+="<h3>思维导图页</h3>"+(cv?`<img src="${cv.toDataURL("image/png")}">`:"");}catch(e){h+="<h3>思维导图页</h3><ul>"+flattenMind(p.data).map(t=>`<li>${esc(t.trim()||"·")}</li>`).join("")+"</ul>";}}
    else if(p.type==="hand"){let url=p.thumb;try{const cv=handPageCanvas(p,1200);if(cv)url=cv.toDataURL("image/jpeg",.88);}catch(e){}h+="<h3>手写页</h3>"+(url?`<img src="${url}">`:"<p>（无图片）</p>");}
  }
  $("#printArea").innerHTML=h;setTimeout(()=>window.print(),60);
}
function exportSheet(n){
  const ap=activePage();const idx=ap?n.pages.indexOf(ap):0;
  sheet("导出笔记",[
    {label:"当前页面图片",desc:"PNG · 第 "+(idx>=0?idx+1:1)+" 页",icon:ICO.pic,fn:()=>exportNoteImage(n,"page")},
    {label:"全部页面长图",desc:"PNG · "+n.pages.length+" 页拼接成一张",icon:ICO.layers,fn:()=>exportNoteImage(n,"all")},
    {label:"PDF 文档",desc:"打开打印，选择“另存为 PDF”",icon:ICO.file,fn:()=>downloadNote(n,"pdf")},
    {label:"文本文件 .txt",icon:ICO.text,fn:()=>downloadNote(n,"txt")},
    {label:"Markdown .md",icon:ICO.text,fn:()=>downloadNote(n,"md")}
  ]);
}
function handPageCanvas(pg,targetW){
  targetW=targetW||1600;
  const cv=document.createElement("canvas");
  const eng=new HandEngine(cv,pg,()=>{});
  const W=eng.W,H=eng.H;
  const out=document.createElement("canvas");
  out.width=targetW;out.height=Math.max(1,Math.round(targetW*H/W));
  const ctx=out.getContext("2d");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,out.width,out.height);
  ctx.save();ctx.scale(out.width/W,out.height/H);
  eng.renderInto(ctx);ctx.restore();
  return out;
}
function mindPageCanvas(pg){
  const data=pg.data||{text:"思维导图",children:[]};
  const FS=17,PAD=16,GAPX=56,GAPY=14,NODEH=38;
  const mctx=document.createElement("canvas").getContext("2d");
  const tw=t=>{try{mctx.font="17px sans-serif";const w=mctx.measureText(t||"").width;if(typeof w==="number"&&w>0)return w;}catch(e){}return (t||"").length*FS*0.62;};
  const nw=t=>Math.max(64,Math.round(tw(t)+PAD*2));
  function subH(n){const k=n.collapsed?[]:(n.children||[]);if(!k.length)return NODEH;return k.reduce((a,c)=>a+subH(c)+GAPY,0)-GAPY;}
  const levelW=[],recs=[];
  function place(n,depth,yTop){
    const rec={text:n.text||"",depth,w:nw(n.text),h:NODEH,y:yTop,parent:null};
    recs.push(rec);levelW[depth]=Math.max(levelW[depth]||0,rec.w);
    const kids=n.collapsed?[]:(n.children||[]);
    let y=yTop+Math.max(0,(subH(n)-(kids.reduce((a,c)=>a+subH(c)+GAPY,0)-GAPY))/2);
    kids.forEach(c=>{const ch=subH(c);const cr=place(c,depth+1,y);cr.parent=rec;y+=ch+GAPY;});
    return rec;
  }
  place(data,0,0);
  const xs=[];let xx=16;levelW.forEach(w=>{xs.push(xx);xx+=w+GAPX;});
  const totalW=Math.max(320,xx-GAPX+16),totalH=subH(data)+32;
  recs.forEach(r=>{r.x=xs[r.depth];r.cy=r.y+16+r.h/2;});
  const cv=document.createElement("canvas");cv.width=totalW;cv.height=totalH;
  const ctx=cv.getContext("2d");
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,cv.width,cv.height);
  const palette=["#5470C6","#91CC75","#FAC858","#EE6666","#73C0DE","#3BA272","#FC8452","#9A60B4"];
  ctx.font=FS+"px sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";
  recs.forEach(r=>{
    if(!r.parent)return;const p=r.parent;
    ctx.beginPath();ctx.strokeStyle=palette[Math.min(r.depth,7)];ctx.lineWidth=r.depth<=1?3:2;
    ctx.moveTo(p.x+p.w,p.cy);ctx.bezierCurveTo(p.x+p.w+GAPX/2,p.cy,r.x-GAPX/2,r.cy,r.x,r.cy);ctx.stroke();
  });
  recs.forEach(r=>{
    const col=palette[Math.min(r.depth,7)];
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(r.x,r.y+16,r.w,r.h,10);else ctx.rect(r.x,r.y+16,r.w,r.h);
    ctx.fillStyle=r.depth===0?col:"#ffffff";ctx.fill();
    if(r.depth>0){ctx.strokeStyle=col;ctx.lineWidth=2;ctx.stroke();}
    ctx.fillStyle=r.depth===0?"#ffffff":"#26292e";
    ctx.fillText(r.text||"",r.x+r.w/2,r.y+16+r.h/2+1);
  });
  return cv;
}
function drawTextPageCanvas(pg,targetW){
  const W=targetW||1200,PAD=56,LH=1.65;
  const holder=document.createElement("div");holder.innerHTML=pg.html||"";
  const lines=[];
  const blockSize={H1:27,H2:22,H3:18,H4:17};
  function sizeGap(tag){return tag==="H1"?18:tag==="H2"?15:12;}
  function push(text,size,bold,indent,mt,color){lines.push({text,size,bold,indent:indent||0,mt:mt||size*0.45,color:color||"#26292e"});}
  function collect(node,depth){
    if(node.nodeType===3){const t=node.textContent.replace(/\s+/g," ").trim();if(t)push(t,17,false,depth*18);return;}
    if(node.nodeType!==1)return;
    const tag=node.tagName.toUpperCase();
    if(tag==="TABLE"){node.querySelectorAll("tr").forEach(tr=>{const t=[...tr.querySelectorAll("td,th")].map(td=>td.textContent.trim()).join("  ·  ");if(t)push(t,15,false,depth*18);});return;}
    const isBlock=["P","DIV","LI","BLOCKQUOTE","UL","OL","H1","H2","H3","H4","SECTION","ARTICLE","HEADER","FOOTER","PRE"].includes(tag);
    if(!isBlock){node.childNodes.forEach(ch=>collect(ch,depth));return;}
    let own="";const subs=[];
    node.childNodes.forEach(ch=>{
      if(ch.nodeType===3)own+=ch.textContent;
      else if(ch.tagName==="BR")own+=" ";
      else if(["B","STRONG","I","EM","SPAN","A","U","S","SMALL","SUB","SUP","CODE"].includes(ch.tagName))own+=ch.textContent;
      else subs.push(ch);
    });
    const t=((tag==="LI"?"• ":"")+own).replace(/\s+/g," ").trim();
    if(t)push(t,blockSize[tag]||17,!!blockSize[tag],depth*18,tag[0]==="H"?sizeGap(tag):undefined,tag==="BLOCKQUOTE"?"#6a6f76":undefined);
    subs.forEach(ch=>collect(ch,depth+1));
  }
  [...holder.childNodes].forEach(n=>collect(n,0));
  if(!lines.length)push("（空白页）",17,false,0,0,"#9aa0a6");
  const mctx=document.createElement("canvas").getContext("2d");
  const mw=(t,size,bold)=>{try{mctx.font=(bold?"bold ":"")+size+"px sans-serif";const w=mctx.measureText(t).width;if(typeof w==="number"&&w>0)return w;}catch(e){}return t.length*size*0.62;};
  function wrap(text,size,bold,maxW){
    const words=text.split(/\s+/).filter(Boolean);const out=[];let line="";
    for(const wd of words){const test=line?line+" "+wd:wd;if(mw(test,size,bold)>maxW&&line){out.push(line);line=wd;}else line=test;}
    if(line||!out.length)out.push(line);return out;
  }
  let totalH=PAD;
  const laid=lines.map(L=>{const wl=wrap(L.text,L.size,L.bold,Math.max(120,W-PAD*2-L.indent));totalH+=L.mt+wl.length*L.size*LH;return{L,wl};});
  totalH+=PAD;
  const cv=document.createElement("canvas");cv.width=W;cv.height=Math.max(160,Math.round(totalH));
  const ctx=cv.getContext("2d");
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,cv.width,cv.height);
  ctx.textBaseline="top";ctx.textAlign="left";
  let y=PAD;
  laid.forEach(o=>{
    const L=o.L;y+=L.mt;ctx.font=(L.bold?"bold ":"")+L.size+"px sans-serif";ctx.fillStyle=L.color;
    o.wl.forEach(tx=>{ctx.fillText(tx,PAD+L.indent,y);y+=L.size*LH;});
  });
  return cv;
}
function textPageCanvasForeign(pg,targetW){
  return new Promise(resolve=>{
    let done=false;const fin=v=>{if(!done){done=true;resolve(v);}};
    try{
      const W=targetW,PAD=56;
      const holder=document.createElement("div");
      holder.innerHTML=pg.html||"";
      holder.style.cssText="position:absolute;left:-99999px;top:0;width:"+(W-PAD*2)+"px;font-family:-apple-system,'PingFang SC','Microsoft YaHei',sans-serif;font-size:17px;line-height:1.65;color:#26292e;background:#fff;";
      document.body.appendChild(holder);
      const H=Math.max(200,holder.scrollHeight||0)+PAD*2;
      const css="h1{font-size:27px;margin:.55em 0 .35em}h2{font-size:21px;margin:.55em 0 .3em}h3{font-size:17px;margin:.5em 0 .3em}p{margin:.45em 0}ul,ol{margin:.45em 0;padding-left:1.5em}blockquote{border-left:4px solid #c9ccd1;margin:.6em 0;padding:.15em .8em;color:#656a71}table{border-collapse:collapse}td,th{border:1px solid #cfd3d8;padding:4px 9px}img{max-width:100%}a{color:#3a6fd8}";
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+W+'" height="'+H+'"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml" style="width:'+(W-PAD*2)+'px;margin:0 auto;padding:'+PAD+'px;font-family:-apple-system,\'PingFang SC\',\'Microsoft YaHei\',sans-serif;font-size:17px;line-height:1.65;color:#26292e;background:#fff"><style>'+css+'</style>'+holder.innerHTML+'</div></foreignObject></svg>';
      holder.remove();
      const img=new Image();
      const timer=setTimeout(()=>fin(null),1500);
      img.onload=()=>{try{const cv=document.createElement("canvas");cv.width=W;cv.height=H;const ctx2=cv.getContext("2d");ctx2.fillStyle="#fff";ctx2.fillRect(0,0,W,H);ctx2.drawImage(img,0,0,W,H);cv.toDataURL("image/png");clearTimeout(timer);fin(cv);}catch(e){clearTimeout(timer);fin(null);}};
      img.onerror=()=>{clearTimeout(timer);fin(null);};
      img.src="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg);
    }catch(e){fin(null);}
  });
}
async function textPageCanvas(pg,targetW){
  targetW=targetW||1200;
  try{const cv=await textPageCanvasForeign(pg,targetW);if(cv)return cv;}catch(e){}
  return drawTextPageCanvas(pg,targetW);
}
async function exportPageCanvas(pg,targetW){
  targetW=targetW||1200;
  if(pg.type==="hand")return handPageCanvas(pg,targetW);
  if(pg.type==="mind")return mindPageCanvas(pg);
  return textPageCanvas(pg,targetW);
}
async function exportNoteImage(note,mode){
  try{
    const base=(note.title||"未命名笔记").replace(/[\\/:*?"<>|]/g,"_");
    const curPg=note.pages.find(p=>p.id===note.activePageId)||note.pages[0];
    const list=mode==="all"?note.pages:[curPg];
    const W=1200,GAP=28;
    const cvs=[];
    for(const pg of list){const cv=await exportPageCanvas(pg,W);if(cv)cvs.push(cv);}
    if(!cvs.length){toast("没有可导出的页面");return null;}
    const hs=cvs.map(c=>Math.round(c.height*W/c.width));
    const out=document.createElement("canvas");
    out.width=W;out.height=hs.reduce((a,h)=>a+h+GAP,GAP);
    const ctx=out.getContext("2d");
    ctx.fillStyle="#E8EAED";ctx.fillRect(0,0,out.width,out.height);
    let y=GAP;cvs.forEach((c,idx)=>{ctx.drawImage(c,0,y,W,hs[idx]);y+=hs[idx]+GAP;});
    const fname=base+(mode==="all"?"-全部页面.png":"-第"+(note.pages.indexOf(curPg)+1)+"页.png");
    let blob=null;try{if(out.toBlob)blob=await Promise.race([new Promise(r=>out.toBlob(r,"image/png")),new Promise(r=>setTimeout(()=>r(null),800))]);}catch(e){}
    if(blob){download(fname,blob);}
    else{const a=document.createElement("a");a.download=fname;a.href=out.toDataURL("image/png");document.body.appendChild(a);a.click();a.remove();}
    toast("图片已导出");
    return out;
  }catch(e){console.error(e);toast("导出失败");return null;}
}
async function reminderModal(note){
  const cur=note.reminderAt?new Date(note.reminderAt):null;
  const toLocal=d=>{const p=n=>String(n).padStart(2,"0");return d.getFullYear()+"-"+p(d.getMonth()+1)+"-"+p(d.getDate())+"T"+p(d.getHours())+":"+p(d.getMinutes());};
  const card=openModal(`<h3>设置提醒</h3><div class="m-sub">到期后笔记会出现在「提醒」页（网页打开时也会在首页提示）。</div>
    <div class="m-field"><label>提醒时间</label><input type="datetime-local" id="rmTime" value="${cur?toLocal(cur):""}"></div>
    <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" data-quick="3600">1小时后</button><button class="btn" data-quick="86400">明天</button><button class="btn" data-quick="604800">下周</button></div>
    <div class="m-actions"><button class="btn danger" id="rmClear">清除提醒</button><button class="btn" id="rmNo">取消</button><button class="btn primary" id="rmOk">保存</button></div>`);
  let chosen=cur?cur.getTime():null;
  const inp=card.querySelector("#rmTime");
  card.querySelectorAll("[data-quick]").forEach(b=>b.onclick=()=>{chosen=Date.now()+ (+b.dataset.quick)*1000;inp.value=toLocal(new Date(chosen));});
  card.querySelector("#rmNo").onclick=closeModal;
  card.querySelector("#rmClear").onclick=()=>{note.reminderAt=null;persist(note);renderAll();if(currentNoteId===note.id)renderNoteMeta();closeModal();};
  card.querySelector("#rmOk").onclick=()=>{const v=inp.value?new Date(inp.value).getTime():chosen;if(!v){toast("请选择提醒时间");return;}note.reminderAt=v;persist(note);renderAll();if(currentNoteId===note.id)renderNoteMeta();closeModal();toast("提醒已设置："+fmtFull(v));};
}
async function lockToggle(note){
  if(note.locked){
    unlockedIds.delete(note.id);if(currentNoteId===note.id)closeEditor();renderList();toast("笔记已锁定");return;
  }
  const pin=await promptModal({title:"设置笔记密码",label:"4 位以上数字密码，忘记后将无法打开此笔记（请妥善保管）。",type:"password",placeholder:"输入密码（至少 4 位）",ok:"上锁"});
  if(pin==null)return;
  if(!/^\d{4,}$/.test(pin)){toast("密码至少 4 位数字");return;}
  note.pin=btoa(unescape(encodeURIComponent(pin)));note.locked=true;unlockedIds.delete(note.id);
  persist(note);renderAll();if(currentNoteId===note.id)closeEditor();toast("已加密上锁");
}
async function unlockNote(note){
  const pin=await promptModal({title:"解锁笔记",label:"「"+(note.title||"未命名笔记")+"」已加密，请输入密码。",type:"password",placeholder:"输入密码",ok:"解锁"});
  if(pin==null)return false;
  if(btoa(unescape(encodeURIComponent(pin)))===note.pin){unlockedIds.add(note.id);return true;}
  toast("密码不正确");return false;
}

/* ---------------- 创建 / 打开笔记 ---------------- */
function createSheet(){createTopMenu();}
function quickCreateNote(){closeModal();createNote("text");}
function createTopMenu(){
  const imgIco='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m5 17 4.5-4.5 3 3L17 11l2 2"/></svg>';
  const docIco='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/><text x="8.2" y="17" font-size="5.2" fill="currentColor" stroke="none" font-weight="700">PDF</text></svg>';
  sheet("新建",[
    {label:"新建笔记",desc:"选封面与纸张：手写 / 文字 / 思维导图",icon:ICO.text,fn:()=>openTemplatePicker()},
    {label:"新建文件夹",icon:ICO.folder,fn:()=>folderModal(null)},
    {label:"导入图片",desc:"生成一页手写笔记，在图片上批注",icon:imgIco,fn:()=>$("#importImageFile").click()},
    {label:"导入 PDF",desc:"PDF 每页生成一页手写纸，可批注",icon:docIco,fn:()=>$("#pdfFile").click()},
    {label:"导入 hinote",desc:"导入华为笔记导出文件 / 备份 JSON / 文本",icon:ICO.hand,fn:()=>$("#hinoteFile").click()},
    {sep:true},
    {label:"排序方式",desc:"更新时间 / 创建时间 / 标题",icon:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M7 4v13m0 0-3-3m3 3 3-3M17 20V7m0 0 3 3m-3-3-3 3"/></svg>',fn:()=>{const b=$("#sortBtn");if(b)b.click();}},
    {label:"多选整理",desc:"批量置顶 / 归档 / 移动 / 删除",icon:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="m8.8 12.3 2.2 2.2 4.2-4.5"/></svg>',fn:()=>{const b=$("#selectModeBtn");if(b)b.click();}},
  ]);
  const card=document.querySelector('#modalRoot .modal-card');
  if(card)card.insertAdjacentHTML('beforeend','<div style="text-align:center;color:var(--sub);font-size:12.5px;padding:10px 0 2px">双击 “+” 快速新建笔记</div>');
}
/* ---- 书封（自创生成的几何封面，非华为素材） ---- */
const COVER_DEFS=[["triangles","几何三角"],["spiral","线圈手册"],["dots","薄荷圆点"],["sunset","落日"],["stripes","彩条"],["plain","纯白"]];
let coverSeq=0;
function coverSVG(id){
  const u="cv"+(++coverSeq);
  const label=`<rect x="92" y="176" width="116" height="38" rx="3" fill="rgba(255,255,255,.94)"/><text x="150" y="200" text-anchor="middle" font-size="12.5" letter-spacing="3" fill="#5A6B7A" font-family="sans-serif">NOTEBOOK</text>`;
  const rndSeed=seed=>()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  if(id==="spiral"){
    return `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="#FAF3DE"/><defs><pattern id="${u}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="rgba(150,130,80,.30)" stroke-width="1"/></pattern></defs><rect width="300" height="400" fill="url(#${u})"/>${[32,88,144,200,256,312,368].map(y=>`<circle cx="12" cy="${y}" r="7" fill="#fff" stroke="#B9A77E" stroke-width="2"/>`).join("")}${label}</svg>`;
  }
  if(id==="dots"){
    const rnd=rndSeed(777);const cols=["#8FC7BB","#5E93A8","#BFE0D2","#3E6B7E","#DCEDE4"];let c="";
    for(let i=0;i<34;i++){const r=8+rnd()*26;c+=`<circle cx="${rnd()*300}" cy="${rnd()*400}" r="${r}" fill="${cols[i%cols.length]}" opacity="${0.5+rnd()*0.4}"/>`;}
    return `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="#F2F8F4"/>${c}${label}</svg>`;
  }
  if(id==="sunset"){
    return `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="${u}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFE3B3"/><stop offset=".52" stop-color="#FF9E7A"/><stop offset="1" stop-color="#8E6FB8"/></linearGradient></defs><rect width="300" height="400" fill="url(#${u})"/><circle cx="205" cy="128" r="52" fill="#FFF3D6" opacity=".92"/><path d="M0 300 Q150 240 300 300 V400 H0Z" fill="rgba(60,40,90,.28)"/><path d="M0 338 Q150 288 300 338 V400 H0Z" fill="rgba(60,40,90,.35)"/>${label}</svg>`;
  }
  if(id==="stripes"){
    const cols=["#F49B42","#E8573A","#F7C948","#2E8B8B","#3E6FB8","#8E6FB8"];let rects="";
    for(let i=0;i<9;i++)rects+=`<rect x="${-80+i*52}" y="-60" width="34" height="540" fill="${cols[i%cols.length]}" opacity="${i%2?0.85:1}"/>`;
    return `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="#FFF8EC"/><g transform="rotate(-18 150 200)">${rects}</g>${label}</svg>`;
  }
  if(id==="plain"){
    return `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="#FFFFFF"/><circle cx="150" cy="168" r="58" fill="none" stroke="#E3DCCB" stroke-width="3"/><circle cx="150" cy="168" r="40" fill="none" stroke="#EFE8D6" stroke-width="2"/>${label}</svg>`;
  }
  /* triangles（默认） */
  const rnd=rndSeed(4242);const cols=["#7FB3B0","#4E7FA6","#A8CFC8","#33526B","#E8F1EE","#9DB8C4"];let polys="";
  for(let i=0;i<28;i++){const cx=rnd()*300,cy=rnd()*400,r=16+rnd()*58,a=rnd()*6.28;
    const pts=[0,1,2].map(k=>{const t=a+k*2.09+(rnd()-0.5)*0.7;return (cx+Math.cos(t)*r).toFixed(0)+","+(cy+Math.sin(t)*r).toFixed(0);}).join(" ");
    polys+=`<polygon points="${pts}" fill="${cols[i%cols.length]}" opacity="${0.55+rnd()*0.4}"/>`;}
  return `<svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="#E1EFE9"/>${polys}${label}</svg>`;
}
/* ---- 纸张模板 ---- */
const PAPER_TPLS=[
  {cat:"基础",items:[["blank","空白"],["lined-wide","宽横格"],["lined-narrow","窄横格"],["dot","点阵"],["grid-small","小格纹"],["grid-medium","中格纹"],["grid-large","大格纹"]]},
  {cat:"书写",items:[["lined-margin","红边横线"],["fourline","四线格"],["tianzige","田字格"],["cornell","康奈尔"]]},
  {cat:"计划",items:[["dayplan","日计划"],["weekplan","周计划"],["checklist","清单纸"]]},
];
const PAPER_COLORS=[["#FFFFFF","纯白"],["#FBF6E9","奶油"],["#F3EBD3","米黄"],["#E9EDF5","浅灰蓝"],["#1E1E24","墨黑"]];
function paperThumbStyle(key,color){
  const dark=window.isDarkPaperColor?window.isDarkPaperColor(color):false;
  const ln=dark?"rgba(255,255,255,.38)":"rgba(110,140,190,.5)";
  const b=`background-color:${color};`;
  const rep=(img,size)=>b+`background-image:${img};background-size:${size};`;
  switch(key){
    case "lined-wide":return rep(`repeating-linear-gradient(transparent,transparent 17px,${ln} 17.5px,${ln} 18.5px)`,"100% 18px");
    case "lined-narrow":return rep(`repeating-linear-gradient(transparent,transparent 9px,${ln} 9.5px,${ln} 10.2px)`,"100% 10px");
    case "lined":return rep(`repeating-linear-gradient(transparent,transparent 13px,${ln} 13.5px,${ln} 14.3px)`,"100% 14px");
    case "dot":return rep(`radial-gradient(${ln} 1.3px,transparent 1.5px)`,"11px 11px");
    case "grid-small":return rep(`repeating-linear-gradient(90deg,transparent,transparent 7px,${ln} 7.5px,${ln} 8px),repeating-linear-gradient(transparent,transparent 7px,${ln} 7.5px,${ln} 8px)`,"8px 8px");
    case "grid-medium":return rep(`repeating-linear-gradient(90deg,transparent,transparent 12px,${ln} 12.5px,${ln} 13px),repeating-linear-gradient(transparent,transparent 12px,${ln} 12.5px,${ln} 13px)`,"13px 13px");
    case "grid-large":return rep(`repeating-linear-gradient(90deg,transparent,transparent 20px,${ln} 20.8px,${ln} 21.5px),repeating-linear-gradient(transparent,transparent 20px,${ln} 20.8px,${ln} 21.5px)`,"21px 21px");
    case "lined-margin":return b+`background-image:linear-gradient(90deg,transparent 17%,rgba(220,90,60,.65) 17%,rgba(220,90,60,.65) 18%,transparent 18%),repeating-linear-gradient(transparent,transparent 13px,${ln} 13.5px,${ln} 14.3px);background-size:100% 100%,100% 14px;`;
    case "fourline":return rep(`repeating-linear-gradient(transparent,transparent 5px,${ln} 5.5px,${ln} 6px,transparent 6px,transparent 12px,${ln} 12.5px,${ln} 13px,transparent 13px,transparent 19px,${ln} 19.5px,${ln} 20px)`,"100% 26px");
    case "tianzige":return rep(`repeating-linear-gradient(90deg,transparent,transparent 25px,${ln} 25.6px,${ln} 26.5px),repeating-linear-gradient(transparent,transparent 25px,${ln} 25.6px,${ln} 26.5px)`,"26px 26px");
    case "dayplan":return b+`background-image:linear-gradient(rgba(110,140,190,.30),rgba(110,140,190,.30)),linear-gradient(90deg,transparent 22%,${ln} 22%,${ln} 23%,transparent 23%),repeating-linear-gradient(transparent,transparent 15px,${ln} 15.5px,${ln} 16.3px);background-size:100% 16%,100% 100%,100% 16px;background-repeat:no-repeat,no-repeat,repeat;`;
    case "weekplan":return rep(`repeating-linear-gradient(90deg,transparent,transparent 14%,${ln} 14.4%,${ln} 15%,transparent 15%)`,"100% 100%");
    case "checklist":return rep(`repeating-linear-gradient(transparent,transparent 15px,${ln} 15.5px,${ln} 16.3px)`,"100% 16px");
    case "cornell":return b+`background-image:linear-gradient(90deg,transparent 27%,rgba(220,90,60,.6) 27%,rgba(220,90,60,.6) 28%,transparent 28%),repeating-linear-gradient(transparent,transparent 13px,${ln} 13.5px,${ln} 14.3px);background-size:100% 100%,100% 14px;`;
    default:return b;
  }
}
function tplCardsHtml(cat,sel,color){
  const spec=PAPER_TPLS.find(t=>t.cat===cat);
  if(!spec)return `<div style="grid-column:1/-1;text-align:center;color:var(--sub);padding:28px 0;font-size:13px">暂无下载模板<br><span style="font-size:12px">去「纸张模板」页面选用基础/书写/计划模板即可</span></div>`;
  return spec.items.map(([k,name])=>`<button class="tpl-card ${k===sel?"sel":""}" data-tpl="${k}"><div class="tpl-thumb" style="${paperThumbStyle(k,color)}">${k===sel?'<span class="tpl-check">✓</span>':''}</div><div class="tpl-name">${name}</div></button>`).join("");
}
function bindTplCards(container,onPick){container.querySelectorAll("[data-tpl]").forEach(bb=>bb.onclick=()=>onPick(bb.dataset.tpl));}
function paperCatsHtml(sel){return ["我的下载",...PAPER_TPLS.map(t=>t.cat)].map(c=>`<button type="button" data-pcat="${c}" class="${c===sel?"on":""}">${c}</button>`).join("");}
function paperColorButtonsHtml(sel){
  return `<button type="button" class="rainbow ${(sel&&sel!=="#FFFFFF"&&!PAPER_COLORS.some(x=>x[0]===sel))?"on":""}" data-pcolor="custom" title="自定义纸色"></button>`+
    PAPER_COLORS.map(([c,n])=>`<button type="button" data-pcolor="${c}" title="${n}" class="${c===sel?"on":""}" style="background:${c}"></button>`).join("")+
    `<input type="color" id="ppCustomX" class="hidden" value="${sel&&sel.startsWith("#")?sel:"#FBF6E9"}">`;
}
function bindPaperColors(container,onColor){
  const inp=container.querySelector("input[type=color]");
  container.querySelectorAll("[data-pcolor]").forEach(bb=>bb.onclick=()=>{
    if(bb.dataset.pcolor==="custom"){if(inp)inp.click();return;}
    onColor(bb.dataset.pcolor);
  });
  if(inp)inp.addEventListener("input",e=>onColor(e.target.value,true));
}
function handDimsFromPicker(orient,sizeKey){
  const ratios={phone:[10,19],a4:[210,297],a5:[148,210],square:[1,1]};
  let[rw,rh]=ratios[sizeKey]||[10,19];
  if(orient==="landscape")[rw,rh]=[rh,rw];
  if(rw>=rh)return{W:1200,H:Math.round(1200*rh/rw)};
  return{W:Math.round(1200*rw/rh),H:1200};
}
function textPaperClassFor(key){
  if(key==="dot")return"paper-dot";
  if(key&&key.startsWith("grid"))return"paper-grid";
  if(key&&key!=="blank")return"paper-lined";
  return"";
}
function openTemplatePicker(){
  const st={type:"hand",coverId:"triangles",orient:"portrait",size:"phone",color:"#FBF6E9",cat:"基础",tpl:"grid-small"};
  const card=openModal(`<div class="picker-head">
      <button class="pk-circle" id="pkClose" title="取消">✕</button>
      <div class="pk-title"><input id="pkName" placeholder="请输入笔记名称" maxlength="30"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 19.5 6 15 16.5 4.5a2.1 2.1 0 0 1 3 0l.5.5a2.1 2.1 0 0 1 0 3L9.5 18.5zM14.5 6.5l3 3"/></svg></div>
      <button class="pk-circle ok" id="pkOk" title="创建笔记">✓</button></div>
    <div class="pk-seg" id="pkTypeSeg">
      <button type="button" data-ptype="hand" class="on">✍ 手写笔记</button><button type="button" data-ptype="text">T 文字笔记</button><button type="button" data-ptype="mind">思维导图</button></div>
    <div class="pk-preview-row"><div class="pk-cover-prev" id="pkCoverPrev"></div><div class="pk-paper-prev" id="pkPaperPrev"></div></div>
    <div class="pk-covers" id="pkCovers">${COVER_DEFS.map(([id,nm])=>`<button type="button" data-cover="${id}" title="${nm}" class="${id===st.coverId?"on":""}">${coverSVG(id)}</button>`).join("")}</div>
    <div class="pk-ctl-row">
      <span class="pk-ctl"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 9h14"/></svg><select id="pkOrient"><option value="portrait">纵向</option><option value="landscape">横向</option></select></span>
      <span class="pk-ctl"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/></svg><select id="pkSize"><option value="phone">手机 (10:19)</option><option value="a4">A4 (210×297)</option><option value="a5">A5 (148×210)</option><option value="square">方形 (1:1)</option></select></span>
    </div>
    <div class="pk-colors" id="pkColors">${paperColorButtonsHtml(st.color)}</div>
    <div class="pk-chips" id="pkCats">${paperCatsHtml(st.cat)}</div>
    <div class="tpl-grid" id="pkTplGrid"></div>`);
  card.classList.add("picker-card");
  const prevCover=card.querySelector("#pkCoverPrev"),prevPaper=card.querySelector("#pkPaperPrev"),grid=card.querySelector("#pkTplGrid");
  function drawPreviews(){
    prevCover.innerHTML=coverSVG(st.coverId);
    prevPaper.style.cssText=paperThumbStyle(st.tpl,st.color)+`;aspect-ratio:${st.orient==="landscape"?"4/3":"3/4.2"}`;
  }
  function drawGrid(){
    grid.innerHTML=tplCardsHtml(st.cat,st.tpl,st.color);
    bindTplCards(grid,k=>{st.tpl=k;drawGrid();drawPreviews();});
  }
  function markColors(){
    card.querySelectorAll("#pkColors [data-pcolor]").forEach(bb=>bb.classList.toggle("on",bb.dataset.pcolor===st.color||(bb.dataset.pcolor==="custom"&&!PAPER_COLORS.some(x=>x[0]===st.color))));
  }
  card.querySelector("#pkClose").onclick=closeModal;
  card.querySelectorAll("#pkTypeSeg [data-ptype]").forEach(bb=>bb.onclick=()=>{st.type=bb.dataset.ptype;card.querySelectorAll("#pkTypeSeg [data-ptype]").forEach(x=>x.classList.toggle("on",x===bb));});
  card.querySelectorAll("#pkCovers [data-cover]").forEach(bb=>bb.onclick=()=>{st.coverId=bb.dataset.cover;card.querySelectorAll("#pkCovers [data-cover]").forEach(x=>x.classList.toggle("on",x===bb));drawPreviews();});
  card.querySelector("#pkOrient").onchange=e=>{st.orient=e.target.value;drawPreviews();};
  card.querySelector("#pkSize").onchange=e=>{st.size=e.target.value;};
  bindPaperColors(card.querySelector("#pkColors"),c=>{st.color=c;markColors();drawGrid();drawPreviews();});
  card.querySelectorAll("#pkCats [data-pcat]").forEach(bb=>bb.onclick=()=>{st.cat=bb.dataset.pcat;card.querySelectorAll("#pkCats [data-pcat]").forEach(x=>x.classList.toggle("on",x===bb));drawGrid();});
  card.querySelector("#pkOk").onclick=()=>{
    const name=card.querySelector("#pkName").value.trim();
    let page;
    if(st.type==="hand"){page=newHandPage(st.tpl);page.paperColor=st.color;page.landscape=st.orient==="landscape";const d=handDimsFromPicker(st.orient,st.size);page.pw=d.W;page.ph=d.H;}
    else if(st.type==="mind"){page=newMindPage();}
    else{page=newTextPage(textPaperClassFor(st.tpl));}
    const n=newNote(st.type);n.pages=[page];n.activePageId=page.id;n.coverId=st.coverId;if(name)n.title=name;
    if(view.startsWith("folder:"))n.folderId=view.slice(7);
    if(view.startsWith("tag:"))n.tags=[view.slice(4)];
    state.notes.unshift(n);saveLocal();sbPushNote(n);
    closeModal();renderAll();openNote(n.id);
    toast("笔记已创建");
  };
  drawPreviews();drawGrid();
  setTimeout(()=>card.querySelector("#pkName").focus(),60);
}
function openPaperSheetForPage(){
  const page=activePage();const eng=handEngine;if(!page||page.type!=="hand"||!eng)return;
  let color=page.paperColor||"#FBF6E9";let cat="基础";
  const card=openModal(`<h3>纸张模板</h3><div class="m-sub">选择模板与纸色，立即应用到当前页。</div>
    <div class="pk-colors" id="ppColors">${paperColorButtonsHtml(color)}</div>
    <div class="pk-chips" id="ppCats">${paperCatsHtml(cat)}</div>
    <div class="tpl-grid" id="ppGrid"></div>
    <div class="m-actions"><button class="btn" id="ppClose">关闭</button></div>`);
  card.classList.add("picker-card");
  const grid=card.querySelector("#ppGrid");
  function drawGrid(){
    grid.innerHTML=tplCardsHtml(cat,page.paper,color);
    bindTplCards(grid,k=>{page.paper=k;page.paperColor=color;eng.paper=k;eng.render();persist(curNote());const sel=$("#handPaperSel");if(sel)sel.value=k;closeModal();toast("纸张已更换");});
  }
  card.querySelector("#ppClose").onclick=closeModal;
  bindPaperColors(card.querySelector("#ppColors"),c=>{color=c;page.paperColor=c;eng.render();persist(curNote());card.querySelectorAll("#ppColors [data-pcolor]").forEach(bb=>bb.classList.toggle("on",bb.dataset.pcolor===c||(bb.dataset.pcolor==="custom"&&!PAPER_COLORS.some(x=>x[0]===c))));drawGrid();});
  card.querySelectorAll("#ppCats [data-pcat]").forEach(bb=>bb.onclick=()=>{cat=bb.dataset.pcat;card.querySelectorAll("#ppCats [data-pcat]").forEach(x=>x.classList.toggle("on",x===bb));drawGrid();});
  drawGrid();
}
/* ---- 导入 ---- */
function createNoteSilent(type){
  const n=newNote(type);
  if(view.startsWith("folder:"))n.folderId=view.slice(7);
  state.notes.unshift(n);saveLocal();sbPushNote(n);return n;
}
async function importImageFile(file){
  try{
    const dataUrl=await readAsDataURL(file);
    const n=createNoteSilent("hand");n.title=file.name.replace(/\.[^.]+$/,"")||"导入图片";
    renderAll();await openNote(n.id);
    setTimeout(()=>{if(handEngine&&activePage()&&activePage().type==="hand")handEngine.addImage(dataUrl);},150);
    toast("图片已导入为手写页");
  }catch(e){toast("图片导入失败");}
}
async function importPDFFile(file){
  toast("正在导入 PDF，请稍候…");
  let pagesImgs=null;
  try{
    if(!window.pdfjsLib)await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
    window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    const buf=await file.arrayBuffer();
    const pdf=await window.pdfjsLib.getDocument({data:buf}).promise;
    pagesImgs=[];
    const total=Math.min(pdf.numPages,12);
    for(let i=1;i<=total;i++){
      const pg=await pdf.getPage(i);const vp=pg.getViewport({scale:1.4});
      const cv=document.createElement("canvas");cv.width=Math.floor(vp.width);cv.height=Math.floor(vp.height);
      await pg.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
      pagesImgs.push({img:cv.toDataURL("image/jpeg",0.82),w:vp.width,h:vp.height});
    }
    if(pdf.numPages>12)toast("PDF 页数较多，仅导入前 12 页");
  }catch(e){console.warn(e);}
  const n=createNoteSilent("text");n.title=file.name.replace(/\.pdf$/i,"")||"导入的PDF";
  if(pagesImgs&&pagesImgs.length){
    n.pages=pagesImgs.map(pg=>{
      const landscape=pg.w>pg.h;const long=1200;
      const pw=landscape?long:Math.round(long*pg.w/pg.h),ph=landscape?Math.round(long*pg.h/pg.w):long;
      const hp=newHandPage("blank");hp.landscape=landscape;hp.pw=pw;hp.ph=ph;
      hp.items.push({id:uid("s"),type:"image",x:16,y:16,w:pw-32,h:ph-32,src:pg.img});
      return hp;
    });
    n.activePageId=n.pages[0].id;
  }else{
    const dataUrl=await readAsDataURL(file);
    n.pages[0].html=`<h2>${esc(n.title)}</h2><p>PDF 已导入为附件（当前浏览器未能渲染页面，可能是网络原因）：</p><p><a href="${dataUrl}" download="${esc(file.name)}">📎 下载 ${esc(file.name)}</a></p><p>也可以把 PDF 导出为图片后用「导入图片」在上面批注。</p>`;
  }
  saveLocal();sbPushNote(n);renderAll();openNote(n.id);toast("PDF 导入完成");
}
function createNoteFromTextFile(fname,text){
  const n=createNoteSilent("text");n.title=fname.replace(/\.[^.]+$/,"")||"导入的笔记";
  if(/\.html?$/i.test(fname)){n.pages[0].html=String(text).replace(/<script[\s\S]*?<\/script>/gi,"");}
  else{n.pages[0].html=String(text).split(/\n{2,}/).map(par=>`<p>${esc(par).replace(/\n/g,"<br>")}</p>`).join("");}
  saveLocal();sbPushNote(n);renderAll();openNote(n.id);toast("导入成功");
}
async function importHinoteFile(file){
  const name=file.name.toLowerCase();
  try{
    if(name.endsWith(".zip")||name.endsWith(".hinote")){
      if(!window.JSZip)await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js");
      const zip=await window.JSZip.loadAsync(file);
      const entries=Object.values(zip.files).filter(f=>!f.dir&&/\.(html?|txt|md)$/i.test(f.name));
      if(!entries.length)throw new Error("压缩包里没有可读取的笔记正文（html/txt/md）");
      const text=await entries[0].async("string");
      createNoteFromTextFile(entries[0].name,text);
    }else if(name.endsWith(".json")){
      const data=JSON.parse(await file.text());
      if(data&&Array.isArray(data.notes)){
        if(!await confirmModal("导入备份？","将导入 "+data.notes.length+" 篇笔记（与当前笔记合并，同 id 覆盖）。","导入"))return;
        data.notes.forEach(nn=>{const i=state.notes.findIndex(x=>x.id===nn.id);if(i>=0)state.notes[i]=nn;else state.notes.push(nn);});
        if(data.folders)state.folders=data.folders;
        saveLocal();renderAll();toast("导入成功");
      }else if(data&&data.pages){
        data.id=uid();state.notes.unshift(data);saveLocal();renderAll();openNote(data.id);toast("导入成功");
      }else throw new Error("JSON 不是纸间笔记备份格式");
    }else{
      createNoteFromTextFile(file.name,await file.text());
    }
  }catch(e){console.warn(e);toast("导入失败："+e.message);}
}

function createNote(type){
  const n=newNote(type);
  if(view.startsWith("folder:"))n.folderId=view.slice(7);
  if(view.startsWith("tag:"))n.tags=[view.slice(4)];
  state.notes.unshift(n);saveLocal();sbPushNote(n);
  renderAll();openNote(n.id,type==="text");
}
async function openNote(id,focusTitle){
  const n=getNote(id);if(!n)return;
  if(n.deletedAt){toast("回收站中的笔记请先恢复再编辑");return;}
  if(n.locked&&!unlockedIds.has(n.id)){if(!await unlockNote(n))return;}
  currentNoteId=id;
  if(!n.pages.length)n.pages=[newTextPage("")];
  if(!n.activePageId||!n.pages.some(p=>p.id===n.activePageId))n.activePageId=n.pages[0].id;
  $("#editorPlaceholder").classList.add("hidden");
  $("#editorMain").classList.remove("hidden");
  $("#editorPane").classList.add("open");
  $("#noteTitle").value=n.title||"";
  setSaveState("已保存 "+fmtDate(n.updatedAt||Date.now()));
  fillFolderSelect();renderNoteMeta();renderPageBar();showActivePage();
  if(focusTitle)setTimeout(()=>$("#noteTitle").focus(),80);
}
function closeEditor(){
  const n=curNote();if(n)persist(n);
  currentNoteId=null;mindSelId=null;
  $("#editorPane").classList.remove("open");
  $("#editorMain").classList.add("hidden");
  $("#editorPlaceholder").classList.remove("hidden");
  renderAll();
}
function fillFolderSelect(){
  const n=getNote(currentNoteId);const sel=$("#noteFolderSel");if(!n)return;
  sel.innerHTML=`<option value="">未分类</option>`+state.folders.map(f=>`<option value="${f.id}">${esc(f.name)}</option>`).join("");
  sel.value=n.folderId||"";
}
function renderNoteMeta(){
  const n=getNote(currentNoteId);if(!n)return;
  const _lbl=$("#edTitleLabel");if(_lbl)_lbl.textContent=(n.title||"未命名笔记")+" ("+n.pages.length+")";
  const _dot=$("#noteMenuDot");if(_dot)_dot.classList.toggle("hidden",!(n.locked||n.reminderAt));
  $("#noteDate").textContent="创建 "+fmtFull(n.createdAt)+" · 更新 "+fmtFull(n.updatedAt);
  $("#pinTopBtn").classList.toggle("on",!!n.pinned);
  $("#noteTags").innerHTML=(n.tags||[]).map(t=>`<span class="note-tag">#${esc(t)}<button data-rmtag="${esc(t)}" title="移除标签">×</button></span>`).join("");
  $$("#noteTags [data-rmtag]").forEach(b=>b.onclick=()=>{n.tags=n.tags.filter(x=>x!==b.dataset.rmtag);persist(n);renderNoteMeta();renderAll();});
  $("#noteRemindChip").innerHTML=n.reminderAt?`<span class="remind-chip">⏰ ${fmtFull(n.reminderAt)}<button id="rmChipX" style="font-weight:700">✕</button></span>`:"";
  const x=$("#rmChipX");if(x)x.onclick=()=>{n.reminderAt=null;persist(n);renderNoteMeta();renderAll();};
}

/* ---------------- 页面（文字/手写/思维导图） ---------------- */
const PAGE_LABEL={text:"文字页",hand:"手写页",mind:"思维导图页"};
const PAGE_ICON={text:ICO.text,hand:ICO.hand,mind:ICO.mind};
function curNote(){return getNote(currentNoteId);}
function activePage(){const n=curNote();return n?n.pages.find(p=>p.id===n.activePageId):null;}
function addPageSheet(){
  sheet("添加页面（可与文字/手写混排）",[
    {label:"文字页",desc:"富文本、清单、表格",icon:ICO.text,fn:()=>addPage("text")},
    {label:"手写页",desc:"纸上书写（套索/多笔型）",icon:ICO.hand,fn:()=>addPage("hand")},
    {label:"思维导图页",desc:"结构化扩散思路",icon:ICO.mind,fn:()=>addPage("mind")}]);
}
function findInNoteModal(){
  const n=curNote();if(!n)return;
  const card=openModal(`<h3>页内搜索</h3><div class="m-sub">在当前笔记的全部页面中查找文字（手写笔画本身无法搜索，文字框可以）。</div><div class="m-field"><input type="text" id="findKw" placeholder="输入关键词"></div><div id="findRes"></div><div class="m-actions"><button class="btn" id="findClose">关闭</button></div>`);
  const kw=card.querySelector("#findKw"),res=card.querySelector("#findRes");kw.focus();
  const run=()=>{
    const q=kw.value.trim().toLowerCase();if(!q){res.innerHTML="";return;}
    const hits=[];
    n.pages.forEach((pg,i)=>{
      let txt="";
      if(pg.type==="text")txt=stripHtml(pg.html||"");
      else if(pg.type==="mind")txt=flattenMind(pg.data).join(" ");
      else txt=(pg.items||[]).filter(x=>x.type==="text").map(x=>x.text).join(" ");
      const idx=txt.toLowerCase().indexOf(q);
      if(idx>=0)hits.push({pg,i,snip:txt.slice(Math.max(0,idx-12),idx+32)});
    });
    res.innerHTML=hits.length?hits.map((h,hi)=>`<button class="sheet-item" data-hit="${hi}"><span class="sheet-ico">${PAGE_ICON[h.pg.type]}</span><span style="flex:1;text-align:left">第 ${h.i+1} 页 · ${PAGE_LABEL[h.pg.type]}<div class="s-desc">…${esc(h.snip)}…</div></span></button>`).join("")
      :'<div class="m-sub">没有找到「'+esc(kw.value)+'」</div>';
    hits.forEach((h,hi)=>{const b=res.querySelector(`[data-hit="${hi}"]`);if(b)b.onclick=()=>{closeModal();switchPage(h.pg.id);toast("已跳转到第 "+(h.i+1)+" 页");};});
  };
  kw.oninput=run;card.querySelector("#findClose").onclick=closeModal;
}
function pagesOverviewModal(){
  const n=curNote();if(!n)return;
  const card=openModal(`<h3>页面总览 · 共 ${n.pages.length} 页</h3><div class="m-sub">点击页面进行跳转。</div><div class="ov-grid">${n.pages.map((pg,i)=>{
    let inner="";
    if(pg.type==="hand")inner=pg.thumb?`<img src="${pg.thumb}" alt="">`:`<div class="ov-text">✍ 手写页<br>${(pg.items||[]).filter(x=>x.type==="text").map(x=>esc(x.text)).join("<br>")}</div>`;
    else if(pg.type==="text")inner=`<div class="ov-text">${esc(stripHtml(pg.html||"（空白页）"))}</div>`;
    else inner=`<div class="ov-text"><b>${esc(pg.data&&pg.data.text||"")}</b><br>${((pg.data&&pg.data.children)||[]).map(c=>"• "+esc(c.text||"")).join("<br>")}</div>`;
    return `<div class="ov-card ${pg.id===n.activePageId?"active":""}" data-ov="${pg.id}"><div class="ov-thumb">${inner}</div><div class="ov-lab">第 ${i+1} 页 · ${PAGE_LABEL[pg.type]}</div></div>`;
  }).join("")}<div class="ov-card" id="ovAdd"><div class="ov-thumb" style="display:flex;align-items:center;justify-content:center;font-size:34px;color:var(--sub)">＋</div><div class="ov-lab">添加页面</div></div></div><div class="m-actions"><button class="btn" id="ovClose">关闭</button></div>`);
  card.querySelectorAll("[data-ov]").forEach(el=>el.onclick=()=>{closeModal();switchPage(el.dataset.ov);});
  card.querySelector("#ovAdd").onclick=()=>{closeModal();addPageSheet();};
  card.querySelector("#ovClose").onclick=closeModal;
}
function renderPageBar(){
  const n=curNote();if(!n)return;
  const _lbl=$("#edTitleLabel");if(_lbl)_lbl.textContent=(n.title||"未命名笔记")+" ("+n.pages.length+")";
  $("#pageBar").innerHTML=n.pages.map((p,i)=>`<button class="page-tab ${p.id===n.activePageId?"active":""}" data-page="${p.id}">${PAGE_ICON[p.type]}${PAGE_LABEL[p.type]}<span style="opacity:.65;font-size:11px">${i+1}</span></button>`).join("")+
    `<button class="page-add" id="addPageBtn">＋ 添加页面</button><span class="sp"></span>`+
    (n.pages.length>1?`<span class="page-tools"><button id="pageMoveL" title="左移">◀</button><button id="pageMoveR" title="右移">▶</button><button id="pageDup" title="复制本页">复制页面</button><button id="pageDel" title="删除本页" style="color:var(--red)">删除页面</button></span>`:"");
  $$("#pageBar [data-page]").forEach(b=>b.onclick=()=>switchPage(b.dataset.page));
  $("#addPageBtn").onclick=()=>addPageSheet();
  const mvL=$("#pageMoveL");if(mvL){
    mvL.onclick=()=>movePage(-1);$("#pageMoveR").onclick=()=>movePage(1);
    $("#pageDup").onclick=()=>{const p=activePage();const c=JSON.parse(JSON.stringify(p));c.id=uid("p");if(c.type==="mind")reMindIds(c.data);const idx=n.pages.indexOf(p);n.pages.splice(idx+1,0,c);n.activePageId=c.id;persist(n);renderPageBar();showActivePage();toast("页面已复制");};
    $("#pageDel").onclick=async()=>{if(!await confirmModal("删除本页？","本页内容将被永久删除（整篇笔记不受影响）。","删除页面"))return;const idx=n.pages.findIndex(p=>p.id===n.activePageId);n.pages.splice(idx,1);n.activePageId=n.pages[Math.max(0,idx-1)].id;persist(n);renderPageBar();showActivePage();renderAll();};
  }
}
function reMindIds(node){node.id=uid("m");(node.children||[]).forEach(reMindIds);}
function movePage(dir){const n=curNote();const i=n.pages.findIndex(p=>p.id===n.activePageId);const j=i+dir;if(j<0||j>=n.pages.length)return;[n.pages[i],n.pages[j]]=[n.pages[j],n.pages[i]];persist(n);renderPageBar();}
function addPage(type){
  const n=curNote();if(!n)return;
  const dp=state.settings.defaultPaper||"";
  const p=type==="hand"?newHandPage(dp||"blank"):type==="mind"?newMindPage():newTextPage(dp==="lined"?"paper-lined":dp==="grid"?"paper-grid":dp==="dot"?"paper-dot":"");
  n.pages.push(p);n.activePageId=p.id;persist(n);renderPageBar();showActivePage();
}
function switchPage(pid){const n=curNote();if(!n)return;saveCurrentText();n.activePageId=pid;renderPageBar();showActivePage();}
function saveCurrentText(){
  const n=curNote();if(!n)return;
  const tp=n.pages.find(p=>p.type==="text"&&p.id===n.activePageId&&!$("#pageText").classList.contains("hidden"));
  if(tp&&document.activeElement!==$("#noteTitle")){/* html 已在输入时保存 */}
}
function showActivePage(){
  const p=activePage();if(!p)return;
  $("#editorPane").dataset.pagetype=p.type;
  $("#pageText").classList.toggle("hidden",p.type!=="text");
  $("#pageHand").classList.toggle("hidden",p.type!=="hand");
  $("#pageMind").classList.toggle("hidden",p.type!=="mind");
  if(p.type==="text")showTextPage(p);
  if(p.type==="hand")showHandPage(p);
  if(p.type==="mind"){mindSelId=p.data.id;renderMind(p);}
}
/* ---- 文字页 ---- */
function showTextPage(p){
  const ed=$("#richEditor");
  if(ed._pageId!==p.id){ed.innerHTML=p.html||"";ed._pageId=p.id;}
  ed.className="rich-editor "+(p.paper||"");
  $("#textPaperSel").value=p.paper||"";
}
const saveTextDeb=debounce(()=>{const n=curNote(),p=activePage();if(n&&p&&p.type==="text")persist(n);renderList();},500);
function bindTextEditor(){
  const ed=$("#richEditor");if(!ed||ed._bound)return;ed._bound=true;
  ed.addEventListener("input",()=>{const n=curNote(),p=activePage();if(!n||!p||p.type!=="text")return;p.html=ed.innerHTML;saveTextDeb();});
  ed.addEventListener("click",e=>{
    const t=e.target;if(!t||!t.textContent)return;
    if(/^[☑☐]/.test(t.textContent.trimStart())){
      const node=[...t.childNodes].find(x=>x.nodeType===3&&/[☑☐]/.test(x.textContent));
      if(node){node.textContent=node.textContent.replace(/[☑☐]/,m=>m==="☐"?"☑":"☐");
        t.style.textDecoration=node.textContent.includes("☑")?"line-through":"";t.style.opacity=node.textContent.includes("☑")?.55:"1";
        const n=curNote(),p=activePage();if(n&&p){p.html=ed.innerHTML;persist(n);renderList();}}
    }});
  $("#textPaperSel").onchange=e=>{const n=curNote(),p=activePage();if(!n||!p)return;p.paper=e.target.value;ed.className="rich-editor "+(p.paper||"");persist(n);};
  const cmd=(c,v)=>{ed.focus();document.execCommand(c,false,v||null);ed.dispatchEvent(new Event("input"));};
  $$("#rtToolbar [data-cmd]").forEach(b=>b.addEventListener("mousedown",e=>e.preventDefault()));
  $$("#rtToolbar [data-cmd]").forEach(b=>b.onclick=()=>cmd(b.dataset.cmd));
  $$("#rtToolbar [data-block]").forEach(b=>b.addEventListener("mousedown",e=>e.preventDefault()));
  $$("#rtToolbar [data-block]").forEach(b=>b.onclick=()=>cmd("formatBlock",b.dataset.block));
  $("#rtColor").oninput=e=>cmd("foreColor",e.target.value);
  $("#rtHilite").oninput=e=>cmd("hiliteColor",e.target.value);
  $("#rtClearColor").onclick=()=>{cmd("foreColor","#191919");cmd("hiliteColor","transparent");};
  $("#rtChecklist").onclick=()=>{ed.focus();document.execCommand("insertHTML",false,"<div contenteditable='true'>☐ 待办事项（点击方框打勾）</div><p></p>");ed.dispatchEvent(new Event("input"));};
  $("#rtQuote").onclick=()=>cmd("formatBlock","BLOCKQUOTE");
  $("#rtDivider").onclick=()=>{ed.focus();document.execCommand("insertHTML",false,"<hr><p></p>");ed.dispatchEvent(new Event("input"));};
  $("#rtTable").onclick=()=>{ed.focus();let h="<table>";for(let r=0;r<3;r++){h+="<tr>";for(let c=0;c<3;c++)h+=`<td>${r===0&&c===0?"标题":r===0?"列"+c:"内容"}</td>`;h+="</tr>";}h+="</table><p></p>";document.execCommand("insertHTML",false,h);ed.dispatchEvent(new Event("input"));};
  $("#rtImage").onclick=()=>{filePurpose="text";$("#genericFile").click();};
  $("#rtLink").onclick=async()=>{const url=await promptModal({title:"插入链接",label:"输入网址（将选中文字变为链接）",placeholder:"https://…",ok:"插入"});if(url)cmd("createLink",url);};
}
/* ---- 手写页 ---- */
let filePurpose="text";const HAND_COLORS=["#1a1a1e","#E84026","#007DFF","#18A058","#8B5CF6","#FF7A18","#0EA5C6","#B25E09"];
async function handOcr(){
  if(!handEngine)return;
  toast("正在加载 OCR 引擎…首次需要下载中文语言包，网络慢时可能要等一两分钟");
  try{
    if(!window.Tesseract)await loadScript("https://cdn.jsdelivr.net/npm/tesseract.js@5.0.5/dist/tesseract.min.js");
    toast("识别中，请稍候…");
    const res=await window.Tesseract.recognize($("#handCanvas").toDataURL("image/png"),"chi_sim+eng",{logger:()=>{}});
    const text=((res.data&&res.data.text)||"").trim();
    if(!text){toast("没有识别到文字，试试把字写大一点、间距拉开再试");return;}
    ocrResultModal(text);
  }catch(e){console.warn(e);toast("OCR 加载失败，请检查网络（需访问 jsdelivr CDN）"); }
}
function ocrResultModal(text){
  const card=openModal(`<h3>手写转文字</h3><div class="m-sub">识别结果可编辑修改。</div><div class="m-field"><textarea id="ocrText" rows="7">${esc(text)}</textarea></div><div class="m-actions"><button class="btn" id="ocrAsPage">存为文字页</button><button class="btn primary" id="ocrInsert">插入文本框</button></div>`);
  card.querySelector("#ocrInsert").onclick=()=>{
    const v=card.querySelector("#ocrText").value.trim();closeModal();if(!v||!handEngine)return;
    handEngine.beginHistory();
    handEngine.page.items.push({id:uid("s"),type:"text",x:60,y:100,text:v,color:handEngine.txtColor||"#1a1a1e",size:28});
    handEngine.endHistory();handEngine.render();
  };
  card.querySelector("#ocrAsPage").onclick=()=>{
    const v=card.querySelector("#ocrText").value;closeModal();
    const n=curNote();if(!n)return;
    const pg=newTextPage("");pg.html=v.split(/\n+/).filter(Boolean).map(t=>`<p>${esc(t)}</p>`).join("")||"<p></p>";
    n.pages.push(pg);n.activePageId=pg.id;persist(n);renderPageBar();showActivePage();toast("已生成新的文字页");
  };
}
let voiceRec=null;
function handVoiceInput(){
  const btn=$("#handMicBtn");if(!btn)return;
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(voiceRec){try{voiceRec.stop();}catch(e){}voiceRec=null;btn.classList.remove("on");return;}
  if(!SR){toast("当前浏览器不支持语音识别，可用手机键盘自带的语音输入");return;}
  const r=new SR();r.lang="zh-CN";r.interimResults=false;r.continuous=false;
  r.onresult=e=>{
    const txt=[...e.results].map(x=>x[0].transcript).join("");
    if(txt&&handEngine){
      handEngine.beginHistory();
      handEngine.page.items.push({id:uid("s"),type:"text",x:60,y:Math.round(handEngine.H/2),text:txt,color:handEngine.txtColor||"#1a1a1e",size:handEngine.txtSize||32,bold:handEngine.txtBold,italic:handEngine.txtItalic,underline:handEngine.txtUnderline});
      handEngine.endHistory();handEngine.render();toast("语音已转为文字");
    }};
  r.onend=()=>{voiceRec=null;btn.classList.remove("on");};
  r.onerror=()=>{voiceRec=null;btn.classList.remove("on");toast("语音识别失败，请重试");};
  voiceRec=r;btn.classList.add("on");r.start();toast("正在聆听，请说话…");
}
function applyHandZoom(){
  const scales=[0.6,0.85,1.05,1.45];
  const cv=$("#handCanvas");if(!cv)return;
  const sc=scales[handZoomIdx]||1;
  cv.style.width=Math.round(540*sc)+"px";
  cv.style.maxWidth=sc>1?"none":"100%";
}
const PEN_PALETTE=["#E84026","#F5C400","#3FA34D","#2FA3E0","#5B4BD6","#1A1A1E"];
const PEN_NAMES={fountain:"钢笔",ballpoint:"圆珠笔",brush:"秀丽笔",pencil:"HB 铅笔",marker:"荧光笔"};
const PEN_SVGS={
  fountain:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M12 2.5 17 14l-5 7-5-7z"/><circle cx="12" cy="13" r="1.5"/><path d="M12 14.5V21"/></svg>',
  ballpoint:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 20l1.2-3.8L16.5 4.9a2 2 0 0 1 2.9 0l.7.7a2 2 0 0 1 0 2.9L8.8 19.8z"/><path d="M14.5 6.9l2.6 2.6"/></svg>',
  pencil:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M4 20l4.2-1L20 7.2 16.8 4 5 15.8z"/><path d="M13.8 7l3.2 3.2M4 20l3-3"/></svg>',
  brush:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M14.5 3.5c2.8.8 4.7 3.2 4.3 6l-8.2 2.2c.8-3.8 2.1-6.5 3.9-8.2z"/><path d="M10.6 11.7 4 20.5c2.8.2 5.8-1.2 7.4-4.1.5-1 0-3-.8-4.7z"/></svg>',
  marker:'<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><rect x="8" y="2.8" width="6.5" height="11" rx="1.2"/><path d="M8.6 13.8 6.8 20h9l-1.8-6.2"/><circle cx="11.2" cy="9" r="1.4"/></svg>'
};
function handPrefs(){
  const d={opacity:1,opacityByPen:{},roundness:30,smoothOnPause:true,eraserSize:34,eraseWhole:true,eraseMarkerOnly:false,lassoInclude:{image:true,text:true,shape:true},favoritePens:["fountain"],favBar:false,toolbarRail:false};
  state.settings.handPrefs=Object.assign(d,state.settings.handPrefs||{});
  if(!state.settings.handPrefs.opacityByPen)state.settings.handPrefs.opacityByPen={};
  state.settings.handPrefs.lassoInclude=Object.assign({image:true,text:true,shape:true},state.settings.handPrefs.lassoInclude||{});
  if(!Array.isArray(state.settings.handPrefs.favoritePens))state.settings.handPrefs.favoritePens=["fountain"];
  return state.settings.handPrefs;
}
function saveHandPrefs(){
  const hp=handPrefs();const e=handEngine;
  if(e){hp.opacity=e.opacity;hp.opacityByPen[e.penType]=e.opacity;hp.roundness=e.roundness;hp.smoothOnPause=e.smoothOnPause;hp.eraserSize=e.eraserSize;hp.eraseWhole=e.eraseWhole;hp.eraseMarkerOnly=e.eraseMarkerOnly;hp.lassoInclude=JSON.parse(JSON.stringify(e.lassoInclude));}
  saveLocal();
}
function applyHandPrefsToEngine(){
  const eng=handEngine;if(!eng)return;const hp=handPrefs();
  eng.opacity=(hp.opacityByPen&&hp.opacityByPen[eng.penType]!=null)?hp.opacityByPen[eng.penType]:(hp.opacity==null?1:hp.opacity);
  eng.roundness=hp.roundness;eng.smoothOnPause=hp.smoothOnPause;eng.eraserSize=hp.eraserSize;eng.eraseWhole=hp.eraseWhole;eng.eraseMarkerOnly=hp.eraseMarkerOnly;eng.lassoInclude=hp.lassoInclude;
  const wrap=document.querySelector(".hand-wrap");if(wrap)wrap.classList.toggle("rail-left",!!hp.toolbarRail);
  renderFavRail();
}
function switchHtml(id,on,label){
  return `<div class="set-row" style="border-top:1px solid var(--line);padding:13px 2px"><span class="lab" style="font-size:15px;flex:1">${esc(label)}</span><button type="button" class="switch ${on?"on":""}" id="${id}" aria-pressed="${on}"></button></div>`;
}
function bindSwitch(card,id,onChange){
  const el=card.querySelector("#"+id);if(!el)return;
  el.onclick=()=>{const v=!el.classList.contains("on");el.classList.toggle("on",v);el.setAttribute("aria-pressed",v);onChange(v);};
}
function taperedSliderHtml(id,min,max,val){
  return `<div class="wedge-wrap"><div class="wedge-track"></div><input type="range" class="wedge-input" id="${id}" min="${min}" max="${max}" step="1" value="${val}"></div>`;
}
function hexToRgba(hex,a){
  const n=parseInt(String(hex||"#000000").replace("#",""),16);
  if(isNaN(n))return "rgba(0,0,0,"+a+")";
  return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`;
}
function opacitySliderHtml(id,val01,color){
  return `<div class="op-wrap" style="background-image:linear-gradient(90deg,${hexToRgba(color,0)},${hexToRgba(color,1)}),repeating-conic-gradient(#cfcfcf 0% 25%,#ffffff 0% 50%);background-size:100% 100%,14px 14px"><input type="range" class="wedge-input" id="${id}" min="5" max="100" step="1" value="${Math.round((val01==null?1:val01)*100)}"></div>`;
}
function hexToHsv(hex){
  const n=parseInt(String(hex||"#1A1A1E").replace("#",""),16)||0;
  const r=(n>>16&255)/255,g=(n>>8&255)/255,b=(n&255)/255;
  const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;
  if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360;}
  return{h,s:mx?d/mx:0,v:mx};
}
function hsvToHex(h,s,v){
  const c=v*s,x=c*(1-Math.abs(h/60%2-1)),m=v-c;let r=0,g=0,b=0;
  if(h<60)[r,g,b]=[c,x,0];else if(h<120)[r,g,b]=[x,c,0];else if(h<180)[r,g,b]=[0,c,x];else if(h<240)[r,g,b]=[0,x,c];else if(h<300)[r,g,b]=[x,0,c];else[r,g,b]=[c,0,x];
  const to=n=>Math.round((n+m)*255).toString(16).padStart(2,"0");
  return("#"+to(r)+to(g)+to(b)).toUpperCase();
}
function openCustomColorPicker(initial,onPick,onBack){
  let{h,s,v}=hexToHsv(initial);
  const card=openModal(`<button class="pk-circle" id="hsvBack" title="返回" style="margin-bottom:12px;font-size:22px">‹</button>
    <div class="hsv-wrap"><div class="hsv-sv" id="hsvSv"><div class="hsv-thumb" id="hsvSvThumb"></div></div><div class="hsv-hue" id="hsvHue"><div class="hsv-thumb" id="hsvHueThumb"></div></div></div>
    <div class="hsv-foot"><div class="hsv-prev" id="hsvPrev"></div><input class="hsv-hex" id="hsvHex" maxlength="7" spellcheck="false"></div>`);
  const sv=card.querySelector("#hsvSv"),svT=card.querySelector("#hsvSvThumb"),hue=card.querySelector("#hsvHue"),hueT=card.querySelector("#hsvHueThumb"),prev=card.querySelector("#hsvPrev"),hexInp=card.querySelector("#hsvHex");
  const clamp01=x=>Math.max(0,Math.min(1,x));
  function render(){
    const hex=hsvToHex(h,s,v);
    sv.style.background=`linear-gradient(to bottom,transparent,#000),linear-gradient(90deg,#fff,hsl(${h},100%,50%))`;
    svT.style.left=(s*100)+"%";svT.style.top=((1-v)*100)+"%";
    hueT.style.top=(h/360*100)+"%";prev.style.background=hex;
    if(document.activeElement!==hexInp)hexInp.value=hex;
    onPick(hex);
  }
  function drag(el,fn){
    let down=false;
    el.addEventListener("pointerdown",e=>{down=true;try{el.setPointerCapture(e.pointerId);}catch(_){}fn(e);});
    el.addEventListener("pointermove",e=>{if(down)fn(e);});
    el.addEventListener("pointerup",()=>{down=false;});
    el.addEventListener("pointercancel",()=>{down=false;});
  }
  drag(sv,e=>{const r=sv.getBoundingClientRect();s=clamp01((e.clientX-r.left)/r.width);v=1-clamp01((e.clientY-r.top)/r.height);render();});
  drag(hue,e=>{const r=hue.getBoundingClientRect();h=clamp01((e.clientY-r.top)/r.height)*360;render();});
  hexInp.addEventListener("change",()=>{
    const m=hexInp.value.trim().match(/^#?[0-9a-fA-F]{6}$/);
    if(m){const o=hexToHsv(m[0].startsWith("#")?m[0]:"#"+m[0]);h=o.h;s=o.s;v=o.v;render();}
    else hexInp.value=hsvToHex(h,s,v);
  });
  card.querySelector("#hsvBack").onclick=()=>{if(onBack)onBack();else closeModal();};
  render();
}
function starSvg(fav){
  return `<svg width="23" height="23" viewBox="0 0 24 24" fill="${fav?"#F5B90D":"none"}" stroke="${fav?"#F5B90D":"currentColor"}" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3.2 2.7 5.4 6 .9-4.3 4.2 1 5.9-5.4-2.8-5.4 2.8 1-5.9L3.3 9.5l6-.9z"/></svg>`;
}
function openPenSettings(penType){
  const eng=handEngine;if(!eng)return;
  const hp=handPrefs();
  let curPen=penType||eng.penType;
  const NIBS=[["ballpoint","圆珠笔尖"],["fountain","钢笔尖"],["marker","勾线笔"],["brush","秀丽笔尖"]];
  const card=openModal(`<div class="pen-set-head"><span style="width:42px"></span><h3 style="flex:1;text-align:center;margin:0" id="penSetTitle"></h3><button type="button" class="pk-circle star-btn" id="penFavBtn" title="收藏这支笔到工具栏"></button></div>
    <div class="nib-row" id="nibRow">${NIBS.map(([k,nm])=>`<button type="button" data-nib="${k}" class="nib-btn" title="${nm}">${PEN_SVGS[k]}<span>${nm}</span></button>`).join("")}</div>
    <div class="pen-row"><span class="pen-val" id="penWidthVal"></span>${taperedSliderHtml("penWidth",1,26,eng.width)}</div>
    <div class="pen-row"><span class="pen-val" id="penOpacityVal"></span><span id="penOpacityWrap" style="flex:1;display:flex">${opacitySliderHtml("penOpacity",eng.opacity,eng.color)}</span></div>
    <div id="penRoundBox"></div>
    <div class="pen-colors" id="penColors"></div>
    <div id="penSwitches"></div>`);
  card.classList.add("picker-card");
  function drawStar(){
    const fav=(hp.favoritePens||[]).includes(curPen);
    const b=card.querySelector("#penFavBtn");b.innerHTML=starSvg(fav);b.classList.toggle("fav",fav);
  }
  function drawNibs(){
    card.querySelectorAll("[data-nib]").forEach(bb=>bb.classList.toggle("on",bb.dataset.nib===curPen));
    card.querySelector("#penSetTitle").textContent=PEN_NAMES[curPen]||"钢笔";
  }
  function refreshOpacity(){
    const w=card.querySelector("#penOpacityWrap");
    if(w)w.innerHTML=opacitySliderHtml("penOpacity",eng.opacity,eng.color);
    const inp=card.querySelector("#penOpacity"),lab=card.querySelector("#penOpacityVal");
    if(lab)lab.textContent=Math.round(eng.opacity*100)+"%";
    if(inp)inp.oninput=e=>{eng.opacity=+e.target.value/100;if(lab)lab.textContent=e.target.value+"%";saveHandPrefs();};
  }
  function renderColors(){
    const wrap=card.querySelector("#penColors");
    const sel=String(eng.color).toLowerCase();
    wrap.innerHTML=`<button type="button" class="pen-cdot rainbow" data-ccolor="custom" title="自定义颜色"></button>`+
      PEN_PALETTE.map(c=>{
        const on=c.toLowerCase()===sel;
        return `<button type="button" class="pen-cdot" data-ccolor="${c}" title="${c}" style="${on?`border:5px solid ${c};background:var(--card)`:`background:${c}`}"></button>`;
      }).join("");
    wrap.querySelectorAll("[data-ccolor]").forEach(bb=>bb.onclick=()=>{
      if(bb.dataset.ccolor==="custom"){
        openCustomColorPicker(eng.color,hex=>{setHandColor(hex);renderColors();refreshOpacity();},()=>openPenSettings(curPen));
      }else{setHandColor(bb.dataset.ccolor);renderColors();refreshOpacity();}
    });
  }
  function drawRound(){
    const box=card.querySelector("#penRoundBox");
    if(curPen!=="brush"){box.innerHTML="";return;}
    box.innerHTML=`<div class="pen-row"><span class="pen-lab">圆润度</span><span class="pen-val" style="margin-left:auto" id="penRoundVal">${Math.round(eng.roundness)}%</span></div><input type="range" id="penRound" min="0" max="100" value="${Math.round(eng.roundness)}" style="width:100%;accent-color:var(--accent)">`;
    const inp=box.querySelector("#penRound"),lab=box.querySelector("#penRoundVal");
    inp.oninput=e=>{eng.roundness=+e.target.value;lab.textContent=e.target.value+"%";saveHandPrefs();};
  }
  function drawSwitches(){
    const box=card.querySelector("#penSwitches");
    let html="";
    if(curPen!=="pencil")html+=switchHtml("penSmooth",eng.smoothOnPause,"一笔停顿成形");
    html+=switchHtml("penFavBar",hp.favBar,"显示收藏工具栏");
    box.innerHTML=html;
    bindSwitch(card,"penSmooth",v=>{eng.smoothOnPause=v;saveHandPrefs();});
    bindSwitch(card,"penFavBar",v=>{hp.favBar=v;saveLocal();renderFavRail();});
  }
  function switchPen(k){
    curPen=k;eng.penType=k;
    eng.opacity=(hp.opacityByPen&&hp.opacityByPen[k]!=null)?hp.opacityByPen[k]:1;
    $$("#penGroup [data-pen]").forEach(x=>x.classList.toggle("on",x.dataset.pen===k));
    drawNibs();drawStar();drawRound();drawSwitches();refreshOpacity();
  }
  card.querySelectorAll("[data-nib]").forEach(bb=>bb.onclick=()=>switchPen(bb.dataset.nib));
  card.querySelector("#penFavBtn").onclick=()=>{
    const i=hp.favoritePens.indexOf(curPen);
    if(i>=0)hp.favoritePens.splice(i,1);else hp.favoritePens.push(curPen);
    saveLocal();drawStar();renderFavRail();
    toast(i>=0?"已取消收藏":"已收藏到工具栏");
  };
  const wInp=card.querySelector("#penWidth"),wLab=card.querySelector("#penWidthVal");
  wLab.textContent=eng.width;
  wInp.oninput=e=>{eng.width=+e.target.value;wLab.textContent=e.target.value;const tw=$("#handWidth");if(tw)tw.value=e.target.value;const tv=$("#handWidthVal");if(tv)tv.textContent=e.target.value;};
  drawNibs();drawStar();drawRound();drawSwitches();renderColors();refreshOpacity();
}
function openEraserSettings(){
  const eng=handEngine;if(!eng)return;
  const card=openModal(`<div class="pen-set-head"><span style="width:42px"></span><h3 style="flex:1;text-align:center;margin:0">橡皮擦</h3><span style="width:42px"></span></div>
    <div class="pen-row"><span class="pen-val" id="erSizeVal">${eng.eraserSize}</span>${taperedSliderHtml("erSize",10,90,eng.eraserSize)}</div>
    <div>${switchHtml("erWhole",eng.eraseWhole,"擦除整个笔划")}${switchHtml("erMarker",eng.eraseMarkerOnly,"仅擦除荧光笔")}</div>
    <button class="btn" id="erClear" style="width:100%;color:var(--accent);margin-top:16px;background:var(--card2);border-style:none">清空笔划</button>`);
  card.classList.add("picker-card");
  const inp=card.querySelector("#erSize"),lab=card.querySelector("#erSizeVal");
  inp.oninput=e=>{eng.eraserSize=+e.target.value;lab.textContent=e.target.value;saveHandPrefs();};
  bindSwitch(card,"erWhole",v=>{eng.eraseWhole=v;saveHandPrefs();});
  bindSwitch(card,"erMarker",v=>{eng.eraseMarkerOnly=v;saveHandPrefs();});
  card.querySelector("#erClear").onclick=async()=>{
    closeModal();
    if(await confirmModal("清空笔划？","将删除本页所有手写笔划（文字框与图片保留），可用撤销恢复。","清空笔划"))eng.clearStrokes();
  };
}
function openLassoSettings(){
  const eng=handEngine;if(!eng)return;const inc=eng.lassoInclude;
  const card=openModal(`<div class="pen-set-head"><span style="width:42px"></span><h3 style="flex:1;text-align:center;margin:0">套索</h3><span style="width:42px"></span></div>
    <div class="m-sub" style="text-align:center">关闭后，套索框选将忽略对应内容</div>
    <div>${switchHtml("lsImage",inc.image!==false,"图像")}${switchHtml("lsText",inc.text!==false,"文本框")}${switchHtml("lsShape",inc.shape!==false,"附件")}</div>`);
  card.classList.add("picker-card");
  bindSwitch(card,"lsImage",v=>{eng.lassoInclude.image=v;saveHandPrefs();});
  bindSwitch(card,"lsText",v=>{eng.lassoInclude.text=v;saveHandPrefs();});
  bindSwitch(card,"lsShape",v=>{eng.lassoInclude.shape=v;saveHandPrefs();});
}
function renderFavRail(){
  const rail=$("#favRail");if(!rail)return;
  const hp=handPrefs();
  const show=!!hp.favBar&&!hp.toolbarRail;
  rail.classList.toggle("hidden",!show);
  if(!show)return;
  const pens=(hp.favoritePens||[]).filter(pt=>PEN_SVGS[pt]);
  rail.innerHTML=(pens.length?pens.map(pt=>`<button class="fav-pen ${handEngine&&handEngine.penType===pt?"on":""}" data-favpen="${pt}" title="切换为${PEN_NAMES[pt]||pt}">${PEN_SVGS[pt]}</button>`).join(""):"")+
    (pens.length?'<div class="fav-sep"></div>':"")+
    PEN_PALETTE.map(c=>`<button class="fav-cdot" data-favcolor="${c}" title="${c}" style="background:${c}"></button>`).join("");
}
function ensureHandEngine(){
  if(handEngine)return handEngine;
  const cv=$("#handCanvas");
  handEngine=new HandEngine(cv,{strokes:[],items:[],paper:"blank"},
    debounce(()=>{const n=curNote(),p=activePage();if(!n||!p||p.type!=="hand")return;
      // 保存缩略图供列表卡片展示
      let t=null;try{t=handEngine.thumb();}catch(e){} if(t)p.thumb=t;
      persist(n);renderList();},400),
    has=>{const bar=$("#lassoBar");bar.classList.toggle("hidden",!has);});
  $("#handColorGroup").innerHTML=HAND_COLORS.map((c,i)=>`<button class="color-dot ${i===0?"on":""}" data-hc="${c}" style="background:${c}" title="${c}"></button>`).join("")+`<input type="color" id="handCustomColor" value="#1a1a1e" title="自定义颜色">`;
  $$("#handColorGroup [data-hc]").forEach(b=>b.onclick=()=>setHandColor(b.dataset.hc,b));
  $("#handCustomColor").addEventListener("input",e=>setHandColor(e.target.value,null));
  $$("#penGroup [data-pen]").forEach(b=>b.onclick=()=>{
    if(b.classList.contains("on")){openPenSettings(b.dataset.pen);return;}
    $$("#penGroup [data-pen]").forEach(x=>x.classList.toggle("on",x===b));
    handEngine.penType=b.dataset.pen;
    const _hp=handPrefs();handEngine.opacity=(_hp.opacityByPen&&_hp.opacityByPen[b.dataset.pen]!=null)?_hp.opacityByPen[b.dataset.pen]:1;
    setHandTool("draw");renderFavRail();
  });
  $$("#handToolGroup [data-htool]").forEach(b=>b.onclick=()=>{
    const t=b.dataset.htool;
    if(b.classList.contains("on")&&t==="eraser"){openEraserSettings();return;}
    if(b.classList.contains("on")&&t==="lasso"){openLassoSettings();return;}
    if(b.classList.contains("on")&&t==="draw"){openPenSettings(handEngine.penType);return;}
    setHandTool(t);
  });
  $$("#shapeGroup [data-shape]").forEach(b=>b.onclick=()=>{$$("#shapeGroup [data-shape]").forEach(x=>x.classList.toggle("on",x===b));handEngine.shape=b.dataset.shape;});
  $("#handWidth").oninput=e=>{handEngine.width=+e.target.value;$("#handWidthVal").textContent=e.target.value;};
  $("#handPaperSel").onchange=e=>{handEngine.setPaper(e.target.value);};
  $("#handColorBtn").onclick=()=>openPenSettings(handEngine.penType);
  $("#handPatternBtn").onclick=()=>openPaperSheetForPage();
  $("#handRailBtn").onclick=()=>{const hp=handPrefs();hp.toolbarRail=!hp.toolbarRail;saveLocal();applyHandPrefsToEngine();toast(hp.toolbarRail?"工具栏已移到左侧竖排":"工具栏已移到顶部");};
  $("#favRail").addEventListener("click",e=>{
    const pb=e.target.closest("[data-favpen]");
    if(pb){const t=pb.dataset.favpen;handEngine.penType=t;const _hp=handPrefs();handEngine.opacity=(_hp.opacityByPen&&_hp.opacityByPen[t]!=null)?_hp.opacityByPen[t]:1;$$("#penGroup [data-pen]").forEach(x=>x.classList.toggle("on",x.dataset.pen===t));setHandTool("draw");renderFavRail();return;}
    const cb=e.target.closest("[data-favcolor]");if(cb)setHandColor(cb.dataset.favcolor);
  });
  $("#handOcrBtn").onclick=()=>handOcr();
  $("#handMicBtn").onclick=()=>handVoiceInput();
  $("#handZoomBtn").onclick=e=>{
    openMenuNear(e.currentTarget,[
      {label:(handZoomIdx===1?"✓ ":"")+"适应页面",fn:()=>{handZoomIdx=1;applyHandZoom();}},
      {label:(handZoomIdx===0?"✓ ":"")+"小",fn:()=>{handZoomIdx=0;applyHandZoom();}},
      {label:(handZoomIdx===2?"✓ ":"")+"大",fn:()=>{handZoomIdx=2;applyHandZoom();}},
      {label:(handZoomIdx===3?"✓ ":"")+"特大",fn:()=>{handZoomIdx=3;applyHandZoom();}}]);
  };
  const _hts=$("#handTextSize");if(_hts)_hts.onchange=e=>{handEngine.txtSize=+e.target.value;handEngine.applyTextStyleToSelected();};
  const _htb=$("#handTxtBold"),_hti=$("#handTxtItalic"),_htu=$("#handTxtUnderline");
  if(_htb)_htb.onclick=()=>{handEngine.txtBold=!handEngine.txtBold;_htb.classList.toggle("on",handEngine.txtBold);handEngine.applyTextStyleToSelected();};
  if(_hti)_hti.onclick=()=>{handEngine.txtItalic=!handEngine.txtItalic;_hti.classList.toggle("on",handEngine.txtItalic);handEngine.applyTextStyleToSelected();};
  if(_htu)_htu.onclick=()=>{handEngine.txtUnderline=!handEngine.txtUnderline;_htu.classList.toggle("on",handEngine.txtUnderline);handEngine.applyTextStyleToSelected();};
  $("#handImageBtn").onclick=()=>{filePurpose="hand";$("#genericFile").click();};
  $("#handUndo").onclick=()=>handEngine.undo();
  $("#handRedo").onclick=()=>handEngine.redo();
  $("#handClear").onclick=async()=>{if(await confirmModal("清空本页？","本页所有手写与图片将被清空（可用撤销恢复）。","清空"))handEngine.clearPage();};
  $("#handExport").onclick=()=>{handEngine.exportPNG();toast("手写页已导出为 PNG");};
  $("#lassoCopy").onclick=()=>handEngine.copySelection();
  $("#lassoDelete").onclick=()=>handEngine.deleteSelection();
  $("#lassoCancel").onclick=()=>{handEngine.clearSel();handEngine.render();};
  return handEngine;
}
function setHandColor(c,btn){
  handEngine.color=c;handEngine.txtColor=c;
  const _d=$("#handColorDot");if(_d)_d.style.background=c;
  $$("#handColorGroup [data-hc]").forEach(x=>x.classList.toggle("on",btn?x===btn:x.dataset.hc===c));
}
const HAND_HINTS={draw:"✍ 用鼠标/手指/手写笔在纸上写字；套索可以框选笔画后移动、复制、删除。",eraser:"🧽 橡皮擦：划过笔画即可整笔擦除。",lasso:"🔲 套索：拖一个框圈住笔画/文字/图片，然后拖动移动，或点上方「复制 / 删除」。",text:"T 点击纸面插入文字框。",shape:"◇ 按住拖动画直线/矩形/圆形。"};
function setHandTool(t){
  handEngine.setTool(t);
  $$("#handToolGroup [data-htool]").forEach(x=>x.classList.toggle("on",x.dataset.htool===t));
  $("#shapeGroup").classList.toggle("hidden",t!=="shape");
  $("#penGroup").classList.toggle("hidden",t!=="draw");
  $("#handHint").textContent=HAND_HINTS[t]||HAND_HINTS.draw;
  if(t!=="lasso")$("#lassoBar").classList.add("hidden");
}
function showHandPage(p){
  const eng=ensureHandEngine();
  eng.loadPage(p);
  applyHandPrefsToEngine();
  $("#handPaperSel").value=p.paper||"blank";
  applyHandZoom();
  if(!p.thumb&&(p.strokes.length||p.items.length)){try{p.thumb=eng.thumb();}catch(e){}}
}
/* ---- 思维导图页 ---- */
function findMindNode(root,id,parent){if(root.id===id)return{node:root,parent:parent||null};for(const c of (root.children||[])){const r=findMindNode(c,id,root);if(r)return r;}return null;}
function mindLayout(root){
  const pos=new Map();let row=0,maxDepth=0;const RH=68,CW=258;
  function assign(node,depth){
    maxDepth=Math.max(maxDepth,depth);
    if(node.collapsed||!node.children||!node.children.length){pos.set(node.id,{x:depth*CW,y:row*RH,depth});row++;return;}
    const ys=[];node.children.forEach(c=>{assign(c,depth+1);ys.push(pos.get(c.id).y);});
    pos.set(node.id,{x:depth*CW,y:(ys[0]+ys[ys.length-1])/2,depth});
  }
  assign(root,0);
  return{pos,w:(maxDepth+1)*CW+30,h:Math.max(row*RH,180)};
}
function mindNodeW(node,isRoot){
  const len=(node.text||"").length;
  return Math.min(240,Math.max(isRoot?120:84,len*17+40));
}
function renderMind(p){
  const stage=$("#mindStage");if(!p.data)return;
  const theme=MIND_THEMES[p.theme||0];
  const {pos,w,h}=mindLayout(p.data);
  stage.style.width=w+"px";stage.style.height=h+"px";
  stage.style.transform="scale("+mindZoom+")";
  $("#mindZoomLab").textContent=Math.round(mindZoom*100)+"%";
  let paths="";
  (function walk(node,parent,bIdx){
    const pp=pos.get(node.id);if(!pp)return;
    const myIdx=parent?(parent.children.indexOf(node)):0;
    const color=parent===null?theme[0]:(parent===p.data?theme[1+((myIdx)%(theme.length-1))]:bIdx);
    if(parent){
      const par=pos.get(parent.id);const x0=par.x+mindNodeW(parent,parent===p.data)+4,x1=pp.x-4;
      paths+=`<path d="M${x0} ${par.y} C ${x0+46} ${par.y}, ${x1-46} ${pp.y}, ${x1} ${pp.y}" fill="none" stroke="${color}" stroke-width="${pp.depth<=1?4:3}" stroke-linecap="round"/>`;
    }
    if(!node.collapsed)(node.children||[]).forEach(c=>walk(c,node,color));
  })(p.data,null,theme[0]);
  stage.innerHTML=`<svg width="${w}" height="${h}" style="position:absolute;left:0;top:26px">${paths}</svg>`+
    (function nodes(node,parent,bIdx){
      const pp=pos.get(node.id);if(!pp)return"";
      const isRoot=parent===null;
      const myIdx=parent?parent.children.indexOf(node):0;
      const color=isRoot?theme[0]:(parent===p.data?theme[1+((myIdx)%(theme.length-1))]:bIdx);
      const sel=mindSelId===node.id;
      const toggle=(!isRoot||true)&&(node.children&&node.children.length)?`<button class="mind-toggle" data-toggle="${node.id}" title="${node.collapsed?"展开":"折叠"}">${node.collapsed?"+":"−"}</button>`:"";
      let htmls=`<div class="mind-node ${isRoot?"root":""} ${sel?"selected":""}" data-mnode="${node.id}" contenteditable="true" spellcheck="false"
        style="left:${pp.x+10}px;top:${pp.y+26}px;${isRoot?`background:${theme[0]};border-color:${theme[0]}`:`border-color:${color};${pp.depth===1?`box-shadow:inset 4px 0 0 ${color}`:""}`}">${esc(node.text||"")}${toggle}</div>`;
      if(!node.collapsed)(node.children||[]).forEach(c=>{htmls+=nodes(c,node,color);});
      return htmls;
    })(p.data,null,theme[0]);
  $$("#mindStage .mind-node").forEach(el=>{
    el.addEventListener("click",ev=>{
      if(ev.target.closest(".mind-toggle"))return;
      mindSelId=el.dataset.mnode;
      $$("#mindStage .mind-node").forEach(x=>x.classList.toggle("selected",x.dataset.mnode===mindSelId));
    });
    el.addEventListener("input",()=>{
      const f=findMindNode(p.data,el.dataset.mnode);if(!f)return;
      f.node.text=el.innerText.replace(/\n+$/,"");
      const n=curNote();if(n){setSaveState("保存中…");saveLocal();debouncedMindSave();}
    });
    el.addEventListener("blur",()=>{const n=curNote();if(n){persist(n);renderList();const p2=activePage();if(p2&&p2.type==="mind")renderMind(p2);}});
    el.addEventListener("keydown",ev=>{
      if(ev.key==="Enter"){ev.preventDefault();mindAddChild();}
    });
  });
  $$("#mindStage [data-toggle]").forEach(b=>b.addEventListener("click",ev=>{
    ev.stopPropagation();const f=findMindNode(p.data,b.dataset.toggle);if(!f)return;
    f.node.collapsed=!f.node.collapsed;persist(curNote());renderMind(p);
  }));
}
const debouncedMindSave=debounce(()=>{const n=curNote();if(n){dirtyNotes.add(n.id);scheduleSync();setSaveState("已保存 "+fmtDate(Date.now()));}},600);
function mindAddChild(){
  const p=activePage();if(!p||p.type!=="mind")return;
  const f=findMindNode(p.data,mindSelId||p.data.id);if(!f)return;
  f.node.collapsed=false;f.node.children=f.node.children||[];
  const nn={id:uid("m"),text:"新节点",children:[]};f.node.children.push(nn);mindSelId=nn.id;
  persist(curNote());renderMind(p);focusMindNode(nn.id);
}
function mindAddSibling(){
  const p=activePage();if(!p||p.type!=="mind")return;
  const f=findMindNode(p.data,mindSelId||p.data.id);if(!f||!f.parent){toast("根节点不能添加同级节点，请用「子节点」");return;}
  const nn={id:uid("m"),text:"新节点",children:[]};const idx=f.parent.children.indexOf(f.node);f.parent.children.splice(idx+1,0,nn);mindSelId=nn.id;
  persist(curNote());renderMind(p);focusMindNode(nn.id);
}
function focusMindNode(id){
  const el=document.querySelector(`#mindStage [data-mnode="${id}"]`);if(!el)return;
  el.focus();const r=document.createRange();r.selectNodeContents(el);const s=getSelection();s.removeAllRanges();s.addRange(r);
  el.scrollIntoView({block:"nearest",inline:"nearest"});
}
function bindMind(){
  $("#mindAddChild").onclick=mindAddChild;
  $("#mindAddSibling").onclick=mindAddSibling;
  $("#mindDelete").onclick=()=>{
    const p=activePage();if(!p||p.type!=="mind")return;
    const f=findMindNode(p.data,mindSelId);if(!f)return;
    if(!f.parent){toast("根节点不能删除");return;}
    f.parent.children=f.parent.children.filter(c=>c.id!==f.node.id);mindSelId=f.parent.id;
    persist(curNote());renderMind(p);toast("节点已删除");
  };
  const tg=$("#mindThemeGroup");
  tg.innerHTML=MIND_THEMES.map((th,i)=>`<button class="color-dot" data-mtheme="${i}" title="主题${i+1}" style="background:linear-gradient(90deg,${th[0]} 50%,${th[1]} 50%)"></button>`).join("");
  $$("#mindThemeGroup [data-mtheme]").forEach(b=>b.onclick=()=>{const p=activePage();if(!p)return;p.theme=+b.dataset.mtheme;persist(curNote());renderMind(p);});
  $("#mindZoomIn").onclick=()=>{mindZoom=Math.min(1.8,+(mindZoom+.12).toFixed(2));const p=activePage();if(p)renderMind(p);};
  $("#mindZoomOut").onclick=()=>{mindZoom=Math.max(.35,+(mindZoom-.12).toFixed(2));const p=activePage();if(p)renderMind(p);};
  $("#mindFit").onclick=()=>{const p=activePage();if(!p)return;const{ w,h}=mindLayout(p.data);const wrap=$("#mindWrap");mindZoom=Math.max(.3,Math.min(1.2,(wrap.clientWidth-30)/(w+20),(wrap.clientHeight-30)/(h+60)));renderMind(p);};
  $("#mindExpand").onclick=()=>{const p=activePage();if(!p)return;(function ex(n){n.collapsed=false;(n.children||[]).forEach(ex);})(p.data);persist(curNote());renderMind(p);};
}

/* ---------------- 设置 ---------------- */
function applyTheme(){
  const t=state.settings.theme||"system";
  const dark=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme=dark?"dark":"light";
  $("#themeLightBtn").classList.toggle("on",!dark);$("#themeDarkBtn").classList.toggle("on",dark);
  $$("#themeSeg [data-theme-val]").forEach(b=>b.classList.toggle("on",b.dataset.themeVal===t));
  $$("#defaultPaperSeg [data-paper-val]").forEach(b=>b.classList.toggle("on",b.dataset.paperVal===(state.settings.defaultPaper||"")));
  $$("#viewSeg [data-view-val]").forEach(b=>b.classList.toggle("on",b.dataset.viewVal===state.settings.viewMode));
}
function openSettings(){
  $("#settingsView").classList.remove("hidden");
  $("#sbUrl").value=sbCfg.url||"";$("#sbKey").value=sbCfg.key||"";
  applyTheme();updateSyncUI();
}
function closeSettings(){$("#settingsView").classList.add("hidden");}

/* ---------------- 事件绑定与初始化 ---------------- */
function bindGlobal(){
  $("#menuBtn").onclick=()=>{$("#sidebar").classList.add("open");$("#sideScrim").classList.remove("hidden");};
  $("#sideScrim").onclick=closeSidebarMobile;
  $("#searchInput").addEventListener("input",debounce(e=>{searchQuery=e.target.value.trim();$("#clearSearchBtn").classList.toggle("hidden",!searchQuery);renderList();},180));
  $("#clearSearchBtn").onclick=()=>{$("#searchInput").value="";searchQuery="";$("#clearSearchBtn").classList.add("hidden");renderList();};
  $("#moreTopBtn").onclick=()=>createTopMenu();
  $("#searchToggleBtn").onclick=()=>{const b=$("#searchBar");b.classList.toggle("hidden");if(!b.classList.contains("hidden"))$("#searchInput").focus();};
  $("#viewToggleBtn").onclick=()=>{state.settings.viewMode=state.settings.viewMode==="grid"?"list":"grid";saveLocal();applyTheme();renderList();};
  $("#sortBtn").onclick=e=>{
    const cur=state.settings.sort||"updated";
    openMenuNear(e.currentTarget,[
      {label:(cur==="updated"?"✓ ":"")+"按更新时间",fn:()=>{state.settings.sort="updated";saveLocal();renderList();}},
      {label:(cur==="created"?"✓ ":"")+"按创建时间",fn:()=>{state.settings.sort="created";saveLocal();renderList();}},
      {label:(cur==="title"?"✓ ":"")+"按标题",fn:()=>{state.settings.sort="title";saveLocal();renderList();}}]);
  };
  $("#selectModeBtn").onclick=()=>{selectMode=!selectMode;selectedIds.clear();updateSelectBar();renderList();};
  $("#selectBar").addEventListener("click",async e=>{
    const b=e.target.closest("[data-sel]");if(!b)return;const act=b.dataset.sel;
    if(act==="cancel"){exitSelectMode();renderList();return;}
    const notes=[...selectedIds].map(getNote).filter(Boolean);
    if(!notes.length){toast("请先选择笔记");return;}
    if(act==="pin"){notes.forEach(n=>n.pinned=true);notes.forEach(persist);toast("已置顶 "+notes.length+" 条");}
    else if(act==="archive"){notes.forEach(n=>{n.archived=true;n.pinned=false;persist(n);});toast("已归档 "+notes.length+" 条");}
    else if(act==="delete"){
      if(view==="trash"){if(await confirmModal("彻底删除？","选中的笔记将被永久删除，无法恢复。","彻底删除")){state.notes=state.notes.filter(n=>!selectedIds.has(n.id));saveLocal();toast("已彻底删除");}}
      else{notes.forEach(softDeleteSilent);toast("已移到回收站 "+notes.length+" 条");}}
    else if(act==="folder"){
      sheet("移动到文件夹",[{label:"未分类",icon:'<span class="folder-dot" style="background:#8A8D93">?</span>',fn:applyFolder},...state.folders.map(f=>({label:f.name,icon:`<span class="folder-dot" style="background:${f.color}">${esc(f.name[0]||"?")}</span>`,fn:()=>applyFolder(f.id)}))]);
      function applyFolder(fid){notes.forEach(n=>{n.folderId=fid==="undefined"?"":fid||"";persist(n);});toast("已移动 "+notes.length+" 条");exitSelectMode();renderAll();}
      return;
    }
    exitSelectMode();renderAll();
  });
  function softDeleteSilent(n){n.deletedAt=Date.now();n.pinned=false;persist(n);}
  $("#fabCreate").onclick=createSheet;
  $("#placeholderCreate").onclick=createSheet;
  $("#fabCreate").addEventListener("dblclick",()=>quickCreateNote());
  $("#newFolderBtn").onclick=()=>folderModal(null);
  $("#newFolderBtn2").onclick=()=>folderModal(null);
  $("#edBackBtn").onclick=closeEditor;
  $("#addPageQuickBtn").onclick=()=>addPageSheet();
  $("#findInNoteBtn").onclick=()=>findInNoteModal();
  $("#pagesOverviewBtn").onclick=()=>pagesOverviewModal();
  $("#noteTitle").addEventListener("input",debounce(e=>{const n=curNote();if(!n)return;n.title=e.target.value;saveTextDebTitle(n);},350));
  function saveTextDebTitle(n){persist(n);renderList();}
  $("#noteFolderSel").onchange=e=>{const n=curNote();if(!n)return;n.folderId=e.target.value;persist(n);renderAll();toast("已移动文件夹");};
  $("#tagAddInput").addEventListener("keydown",e=>{
    if(e.key!=="Enter")return;const n=curNote();if(!n)return;const v=e.target.value.trim().replace(/^#/,"");
    if(!v)return;if(!n.tags.includes(v))n.tags.push(v);e.target.value="";persist(n);renderNoteMeta();renderAll();});
  $("#edTitleLabel").onclick=async()=>{const n=curNote();if(!n)return;const v=await promptModal({title:"笔记名称",label:"留空则显示「未命名笔记」",value:n.title||"",placeholder:"未命名笔记"});if(v==null)return;n.title=v.trim();$("#noteTitle").value=n.title;persist(n);renderNoteMeta();renderAll();};
  $("#pinTopBtn").onclick=()=>{const n=curNote();if(!n)return;n.pinned=!n.pinned;persist(n);renderNoteMeta();renderAll();toast(n.pinned?"已置顶":"已取消置顶");};
  $("#remindTopBtn").onclick=()=>{const n=curNote();if(n)reminderModal(n);};
  $("#noteMenuBtn").onclick=e=>{
    const n=curNote();if(!n)return;
    openMenuNear(e.currentTarget,[
      {label:n.pinned?"取消置顶":"置顶笔记",fn:()=>{n.pinned=!n.pinned;persist(n);renderNoteMeta();renderAll();}},
      {label:"设置提醒",desc:n.reminderAt?fmtFull(n.reminderAt):"",fn:()=>reminderModal(n)},
      {label:"导出",desc:"图片 / PDF / 文本",fn:()=>exportSheet(n)},
      {sep:true},
      {label:"移动到文件夹",fn:()=>folderPickSheet(n)},
      {label:n.locked?"锁定":"加密上锁",fn:()=>lockToggle(n)},
      {label:n.archived?"取消归档":"归档",fn:()=>{n.archived=!n.archived;persist(n);renderAll();}},
      {sep:true},
      {label:"删除（进回收站）",danger:true,fn:async()=>{if(await confirmModal("删除这篇笔记？","将移到回收站，30 天内可恢复。","删除")){const id=n.id;softDelete(n);if(currentNoteId===id)closeEditor();}}}
    ]);
  };
  $("#syncBtn").onclick=openSettings;
  $("#themeLightBtn").onclick=()=>{state.settings.theme="light";saveLocal();applyTheme();};
  $("#themeDarkBtn").onclick=()=>{state.settings.theme="dark";saveLocal();applyTheme();};
  $$("#themeSeg [data-theme-val]").forEach(b=>b.onclick=()=>{state.settings.theme=b.dataset.themeVal;saveLocal();applyTheme();});
  $$("#defaultPaperSeg [data-paper-val]").forEach(b=>b.onclick=()=>{state.settings.defaultPaper=b.dataset.paperVal;saveLocal();applyTheme();});
  $$("#viewSeg [data-view-val]").forEach(b=>b.onclick=()=>{state.settings.viewMode=b.dataset.viewVal;saveLocal();applyTheme();renderList();});
  $("#settingsBack").onclick=closeSettings;
  /* Supabase 设置 */
  $("#sbSaveBtn").onclick=()=>{sbCfg={url:$("#sbUrl").value.trim().replace(/\/$/,""),key:$("#sbKey").value.trim()};localStorage.setItem(SB_CFG_KEY,JSON.stringify(sbCfg));const ok=sbInit();toast(ok?"Supabase 配置已保存":"配置不完整或 SDK 未加载");};
  $("#sbSyncBtn").onclick=async()=>{if(!sbClient){toast("请先填写并保存 URL 与 anon key");return;}if(!sbUser){toast("请先登录账号再同步");return;}for(const n of state.notes)await sbPushNote(n);await sbPushFolders();pullAll();toast("同步完成");};
  $("#sbLoginBtn").onclick=async()=>{if(!sbClient){toast("请先保存 Supabase 配置");return;}
    const email=$("#sbEmail").value.trim(),pw=$("#sbPassword").value;
    if(!email||pw.length<6){toast("请输入邮箱和至少 6 位密码");return;}
    const {error}=await sbClient.auth.signInWithPassword({email,password:pw});
    toast(error?"登录失败："+error.message:"登录成功，正在同步…");};
  $("#sbSignupBtn").onclick=async()=>{if(!sbClient){toast("请先保存 Supabase 配置");return;}
    const email=$("#sbEmail").value.trim(),pw=$("#sbPassword").value;
    if(!email||pw.length<6){toast("请输入邮箱和至少 6 位密码");return;}
    const {data,error}=await sbClient.auth.signUp({email,password:pw});
    if(error)toast("注册失败："+error.message);
    else toast(data.session?"注册并登录成功":"已注册，请到邮箱确认后登录（或在 Supabase 关闭邮箱确认）");};
  $("#sbLogoutBtn").onclick=async()=>{if(sbClient)await sbClient.auth.signOut();sbUser=null;updateSyncUI();toast("已退出登录，本地笔记保留");};
  $("#exportAllBtn").onclick=()=>download("纸间笔记备份-"+new Date().toISOString().slice(0,10)+".json",new Blob([JSON.stringify(state,null,2)],{type:"application/json"}));
  $("#importAllBtn").onclick=()=>$("#importFile").click();
  $("#importFile").addEventListener("change",async e=>{
    const f=e.target.files[0];e.target.value="";if(!f)return;
    try{const data=JSON.parse(await f.text());if(!data||!Array.isArray(data.notes))throw new Error("格式不对");
      if(!await confirmModal("导入备份？","导入将覆盖当前全部本地笔记。","覆盖导入"))return;
      state=data;normalizeState();saveLocal();closeSettings();closeEditor();renderAll();applyTheme();state.notes.forEach(sbPushNote);toast("导入成功");
    }catch(err){toast("导入失败："+err.message);}
  });
  $("#clearAllBtn").onclick=async()=>{if(await confirmModal("清空全部数据？","本地全部笔记将被删除，无法恢复。","清空全部")){state.notes=[];state.folders=[];saveLocal();closeSettings();closeEditor();renderAll();toast("已清空");}};
  $("#importImageFile").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)importImageFile(f);});
  $("#pdfFile").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)importPDFFile(f);});
  $("#hinoteFile").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)importHinoteFile(f);});
  $("#genericFile").addEventListener("change",e=>{
    const f=e.target.files[0];e.target.value="";if(!f)return;
    const r=new FileReader();r.onload=()=>{
      const n=curNote(),p=activePage();if(!n||!p)return;
      if(filePurpose==="hand"&&p.type==="hand"){ensureHandEngine();handEngine.addImage(r.result);}
      else if(p.type==="text"){const ed=$("#richEditor");ed.focus();document.execCommand("insertHTML",false,`<img src="${r.result}" style="max-width:100%;border-radius:12px"><p></p>`);p.html=ed.innerHTML;persist(n);renderList();}
      else toast("请先切到文字页或手写页再插入图片");
    };r.readAsDataURL(f);
  });
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){closeModal();closeMenu();if(!$("#settingsView").classList.contains("hidden"))closeSettings();}
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{if(state.settings.theme==="system")applyTheme();});
}
function closeSidebarMobile(){$("#sidebar").classList.remove("open");$("#sideScrim").classList.add("hidden");}
document.addEventListener("DOMContentLoaded",()=>{
  loadState();
  bindGlobal();bindTextEditor();bindMind();
  applyTheme();renderAll();sbInit();if(innerWidth>=1024)$("#searchBar").classList.remove("hidden");
  // 桌面端选中第一篇置顶/最新笔记方便预览（仅宽屏）
  if(innerWidth>=1024){const first=filteredNotes()[0];if(first)openNote(first.id);}
});
