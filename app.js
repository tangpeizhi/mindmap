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
    locked:false,pin:"",reminderAt:null,createdAt:now,updatedAt:now,pages:[page],activePageId:page.id};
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
  const meet=newNote("text");meet.title="周会记录 · 待办清单";meet.folderId="f_work";meet.tags=["工作"];meet.createdAt=now-86400000;meet.updatedAt=now-3600000;
  meet.pages[0].html="<h2>本周周会</h2><p>结论：先上线核心功能，再迭代手写转文字。</p><p>☐ 整理会议纪要发群里</p><p>☑ 确认下周演示时间</p><p>☐ 准备训练营材料</p>";
  const plan=newNote("mind");plan.title="学习计划";plan.folderId="f_study";plan.tags=["学习"];plan.createdAt=now-2*86400000;plan.updatedAt=now-2*86400000;
  plan.pages[0].data={id:uid("m"),text:"本学期学习计划",children:[
    {id:uid("m"),text:"数学",children:[{id:uid("m"),text:"函数",children:[]},{id:uid("m"),text:"几何",children:[]}]},
    {id:uid("m"),text:"英语",children:[{id:uid("m"),text:"单词 30/天",children:[]}]},
    {id:uid("m"),text:"物理",children:[]} ]};
  return{v:2,folders:[
      {id:"f_study",name:"学习",color:"#007DFF"},{id:"f_work",name:"工作",color:"#FF7A18"},{id:"f_inspire",name:"灵感",color:"#E8A317"}],
    notes:[welcome,meet,plan],
    settings:{theme:"system",defaultPaper:"",viewMode:"grid",sort:"updated"}};
}
let state;
function loadState(){
  try{const raw=localStorage.getItem(LS_KEY);if(raw){const s=JSON.parse(raw);if(s&&Array.isArray(s.notes)){state=s;return;}}}catch(e){}
  state=seedState();saveLocal();
}
function saveLocal(){
  try{localStorage.setItem(LS_KEY,JSON.stringify(state));}
  catch(e){toast("本地保存失败：图片可能过大，存储空间不足");}
}
let saveStatusTimer=null;
function setSaveState(txt){$("#saveState").textContent=txt;}
const dirtyNotes=new Set();let syncTimer=null;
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
  try{await sbClient.from("notes").upsert({id:note.id,user_id:sbUser.id,payload:note,updated_at:new Date().toISOString()});}catch(e){console.warn("sync push",e);}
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
      if(p.id)cloudIds.add(p.id);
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
let handEngine=null;let mindZoom=1;let mindSelId=null;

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
  const s=state.settings.sort||"updated";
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
  $("#newFolderBtn").classList.toggle("hidden",!(view==="all"||view.startsWith("folder:")));
  const grid=$("#notesGrid");
  grid.className="notes-grid"+(state.settings.viewMode==="grid"?" grid2":"");
  const now=Date.now();
  if(!list.length){
    grid.innerHTML="";
    $("#emptyState").innerHTML=`<div class="empty"><div class="e-ico">${ICO.all.replace('width="20" height="20"','width="40" height="40"')}</div>
      <h3>${searchQuery?"没有找到相关笔记":"这里还没有笔记"}</h3><p>${searchQuery?"换个关键词试试，或直接新建一篇。":"点击下方「新建笔记」，可以创建文字、手写或思维导图笔记。"}</p>
      ${searchQuery?"":'<button class="btn orange" id="emptyCreate">＋ 新建笔记</button>'}</div>`;
    const ec=$("#emptyCreate");if(ec)ec.onclick=createSheet;
    return;
  }
  $("#emptyState").innerHTML="";
  const trashDays=n=>n.deletedAt?Math.max(0,30-Math.floor((now-n.deletedAt)/86400000)):null;
  grid.innerHTML=list.map(n=>{
    const f=folderOf(n.folderId);
    const thumb=thumbOf(n);
    const remind=n.reminderAt?`<span class="nc-remind ${n.reminderAt<now&&!n.deletedAt?"overdue":""}">⏰ ${fmtDate(n.reminderAt)}</span>`:"";
    const metaRight=view==="trash"?`<span style="color:var(--red)">${trashDays(n)} 天后彻底删除</span>`:"";
    const check=selectMode?`<span class="nc-check ${selectedIds.has(n.id)?"on":""}">${selectedIds.has(n.id)?"✓":""}</span>`:"";
    const menuBtn=selectMode?"":`<button class="nc-menu" data-menu="${n.id}" title="更多操作">•••</button>`;
    const selCls=selectedIds.has(n.id)&&selectMode?" selected":"";
    return `<article class="note-card${selCls}" data-note="${n.id}" data-id="${n.id}">
      ${n.pinned&&!n.deletedAt?`<span class="nc-pin" title="已置顶">${ICO.pin.replace('width="20" height="20"','width="16" height="16"')}</span>`:""}
      ${check}
      <div class="nc-title">${n.locked&&!unlockedIds.has(n.id)?ICO.lock+" ":""}${esc(n.title||"未命名笔记")}</div>
      <div class="nc-preview">${n.locked&&!unlockedIds.has(n.id)?"已加密锁定":esc(previewOf(n))}</div>
      ${thumb&&!(n.locked&&!unlockedIds.has(n.id))?`<img class="nc-thumb" src="${thumb}" alt="手写页缩略图">`:""}
      <div class="nc-meta"><span>${fmtDate(n.updatedAt)}</span>
      ${f?`<span class="nc-folder"><i style="background:${f.color}"></i>${esc(f.name)}</span>`:`<span class="nc-folder">未分类</span>`}
      ${remind}${(n.tags||[]).slice(0,2).map(t=>`<span>#${esc(t)}</span>`).join("")}<span style="flex:1"></span>${metaRight}</div>
      ${menuBtn}</article>`;}).join("");
  $$("#notesGrid .note-card").forEach(card=>{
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
    items.map((it,i)=>`<button class="sheet-item ${it.danger?"danger":""}" data-sheet="${i}"><span class="sheet-ico">${it.icon||""}</span><span style="flex:1">${esc(it.label)}${it.desc?`<div class="s-desc">${esc(it.desc)}</div>`:""}</span></button>`).join("")+
    `<button class="sheet-item" id="sheetCancel" style="justify-content:center;color:var(--sub)">取消</button>`);
  items.forEach((it,i)=>{card.querySelector(`[data-sheet="${i}"]`).onclick=()=>{closeModal();it.fn&&it.fn();};});
  card.querySelector("#sheetCancel").onclick=closeModal;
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
    items.push({label:"归档",icon:ICO.box,fn:()=>{n.archived=!n.archived;n.pinned=false;persist(n);renderAll();toast(n.archived?"已归档":"已取消归档");}});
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
  else if(kind==="png"){
    const hp=note.pages.find(p=>p.type==="hand");
    toast("已导出手写页图片");
    if(hp&&hp.thumb){const a=document.createElement("a");a.download=base+"-手写页.jpg";a.href=hp.thumb;a.click();}
    else toast("这篇笔记没有手写页");
  }
}
function printNote(note){
  let h=`<h1>${esc(note.title||"未命名笔记")}</h1><p>${esc(fmtFull(note.updatedAt))}</p>`;
  note.pages.forEach(p=>{
    if(p.type==="text")h+=p.html||"";
    if(p.type==="mind")h+="<h3>思维导图</h3><ul>"+flattenMind(p.data).map(t=>`<li>${esc(t.trim()||"·")}</li>`).join("")+"</ul>";
    if(p.type==="hand"){const hp=p;h+="<h3>手写页</h3>"+(hp.thumb?`<img src="${hp.thumb}">`:"<p>（无图片）</p>");}
  });
  $("#printArea").innerHTML=h;setTimeout(()=>window.print(),60);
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
function createSheet(){
  sheet("新建笔记",[
    {label:"文字笔记",desc:"富文本、清单、表格、图片",icon:ICO.text,fn:()=>createNote("text")},
    {label:"手写笔记",desc:"多笔型纸上书写，支持套索",icon:ICO.hand,fn:()=>createNote("hand")},
    {label:"思维导图笔记",desc:"中心主题向外扩散分支",icon:ICO.mind,fn:()=>createNote("mind")},
  ]);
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
function renderPageBar(){
  const n=curNote();if(!n)return;
  $("#pageBar").innerHTML=n.pages.map((p,i)=>`<button class="page-tab ${p.id===n.activePageId?"active":""}" data-page="${p.id}">${PAGE_ICON[p.type]}${PAGE_LABEL[p.type]}<span style="opacity:.65;font-size:11px">${i+1}</span></button>`).join("")+
    `<button class="page-add" id="addPageBtn">＋ 添加页面</button><span class="sp"></span>`+
    (n.pages.length>1?`<span class="page-tools"><button id="pageMoveL" title="左移">◀</button><button id="pageMoveR" title="右移">▶</button><button id="pageDup" title="复制本页">复制页面</button><button id="pageDel" title="删除本页" style="color:var(--red)">删除页面</button></span>`:"");
  $$("#pageBar [data-page]").forEach(b=>b.onclick=()=>switchPage(b.dataset.page));
  $("#addPageBtn").onclick=()=>{
    sheet("添加页面（可与文字/手写混排）",[
      {label:"文字页",desc:"富文本、清单、表格",icon:ICO.text,fn:()=>addPage("text")},
      {label:"手写页",desc:"纸上书写（套索/多笔型）",icon:ICO.hand,fn:()=>addPage("hand")},
      {label:"思维导图页",desc:"结构化扩散思路",icon:ICO.mind,fn:()=>addPage("mind")}]);
  };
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
  const ed=$("#richEditor");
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
  $$("#penGroup [data-pen]").forEach(b=>b.onclick=()=>{$$("#penGroup [data-pen]").forEach(x=>x.classList.toggle("on",x===b));handEngine.penType=b.dataset.pen;setHandTool("draw");});
  $$("#handToolGroup [data-htool]").forEach(b=>b.onclick=()=>setHandTool(b.dataset.htool));
  $$("#shapeGroup [data-shape]").forEach(b=>b.onclick=()=>{$$("#shapeGroup [data-shape]").forEach(x=>x.classList.toggle("on",x===b));handEngine.shape=b.dataset.shape;});
  $("#handWidth").oninput=e=>{handEngine.width=+e.target.value;$("#handWidthVal").textContent=e.target.value;};
  $("#handPaperSel").onchange=e=>{handEngine.setPaper(e.target.value);};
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
  handEngine.color=c;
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
  eng.page=p;eng.paper=p.paper||"blank";eng.undoStack=[];eng.redoStack=[];eng._beforeSnap=null;
  eng.clearSel();$("#lassoBar").classList.add("hidden");
  $("#handPaperSel").value=eng.paper;
  eng.render();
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
  $("#newFolderBtn").onclick=()=>folderModal(null);
  $("#newFolderBtn2").onclick=()=>folderModal(null);
  $("#edBackBtn").onclick=closeEditor;
  $("#noteTitle").addEventListener("input",debounce(e=>{const n=curNote();if(!n)return;n.title=e.target.value;saveTextDebTitle(n);},350));
  function saveTextDebTitle(n){persist(n);renderList();}
  $("#noteFolderSel").onchange=e=>{const n=curNote();if(!n)return;n.folderId=e.target.value;persist(n);renderAll();toast("已移动文件夹");};
  $("#tagAddInput").addEventListener("keydown",e=>{
    if(e.key!=="Enter")return;const n=curNote();if(!n)return;const v=e.target.value.trim().replace(/^#/,"");
    if(!v)return;if(!n.tags.includes(v))n.tags.push(v);e.target.value="";persist(n);renderNoteMeta();renderAll();});
  $("#pinTopBtn").onclick=()=>{const n=curNote();if(!n)return;n.pinned=!n.pinned;persist(n);renderNoteMeta();renderAll();toast(n.pinned?"已置顶":"已取消置顶");};
  $("#remindTopBtn").onclick=()=>{const n=curNote();if(n)reminderModal(n);};
  $("#noteMenuBtn").onclick=e=>{
    const n=curNote();if(!n)return;
    openMenuNear(e.currentTarget,[
      {label:"导出为 PDF（打印）",fn:()=>downloadNote(n,"pdf")},
      {label:"导出文本 .txt",fn:()=>downloadNote(n,"txt")},
      {label:"导出 Markdown .md",fn:()=>downloadNote(n,"md")},
      {label:"导出手写页图片",fn:()=>downloadNote(n,"png")},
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
      state=data;saveLocal();closeSettings();closeEditor();renderAll();applyTheme();state.notes.forEach(sbPushNote);toast("导入成功");
    }catch(err){toast("导入失败："+err.message);}
  });
  $("#clearAllBtn").onclick=async()=>{if(await confirmModal("清空全部数据？","本地全部笔记将被删除，无法恢复。","清空全部")){state.notes=[];state.folders=[];saveLocal();closeSettings();closeEditor();renderAll();toast("已清空");}};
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
  applyTheme();renderAll();sbInit();
  // 桌面端选中第一篇置顶/最新笔记方便预览（仅宽屏）
  if(innerWidth>=1024){const first=filteredNotes()[0];if(first)openNote(first.id);}
});
