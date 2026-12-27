{
const CATS={in:["مبيعات الكافتريا","كيترنك","ماكنة القهوة","أخرى"],out:["صرفيات متغيرة (مسواك/جملة)","ماكنة القهوة","صرفيات ثابتة (رواتب/إيجار)","تصليح وصيانة","صرفيات أخرى"]};
const MONTHS=["كانون الثاني","شباط","آذار","نيسان","أيار","حزيران","تموز","آب","أيلول","تشرين الأول","تشرين الثاني","كانون الأول"];
const $=i=>document.getElementById(i);
const pad=n=>String(n).padStart(2,"0");
const today=()=>{const d=new Date();return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())};
const fmt=n=>Math.round(n).toLocaleString("en-US");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toNum=s=>{s=String(s).replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/[^\d.]/g,"");return parseFloat(s)||0};
const isFixed=c=>/ثابتة/.test(c);

let db=null,col=null,rows=[],type="in",editId=null,busy=false,backTo="";
$("fDate").value=today();
$("mon").value=today().slice(0,7);

function setType(t,keepCat){type=t;$("tIn").setAttribute("aria-pressed",t==="in");$("tOut").setAttribute("aria-pressed",t==="out");
  const cur=$("fCat").value;$("fCat").innerHTML=CATS[t].map(c=>`<option>${esc(c)}</option>`).join("");
  if(keepCat&&CATS[t].includes(keepCat))$("fCat").value=keepCat; else if(CATS[t].includes(cur))$("fCat").value=cur;}
setType("in");
$("tIn").addEventListener("click",()=>setType("in"));
$("tOut").addEventListener("click",()=>setType("out"));
$("fAmt").addEventListener("input",e=>{const n=toNum(e.target.value);e.target.value=n?fmt(n):""});

function say(t,bad){$("dupEdit").hidden=true;$("msg").textContent=t;$("msg").style.color=bad?"var(--out)":"var(--in)"}

$("f").addEventListener("submit",async e=>{
  e.preventDefault();if(busy)return;
  const amt=toNum($("fAmt").value),date=$("fDate").value;
  if(!date){say("اختر التاريخ",1);return}
  if(!amt){say("اكتب المبلغ",1);$("fAmt").focus();return}
  if(!col){say("الحفظ غير متاح الآن، جرّب بعد قليل",1);return}
  const cat=$("fCat").value;
  // الوارد: ينقبل أكثر من وارد بنفس اليوم إذا اختلف التصنيف. الصرفيات: وحدة لكل يوم.
  const dup=rows.find(r=>r.type===type&&r.date===date&&r.id!==editId&&(type!=="in"||r.cat===cat));
  if(dup){say(type==="in"?"بتاريخ "+date+" أكو وارد «"+cat+"» مسجّل ("+fmt(dup.amount)+"). ما ينقبل نفس التصنيف مرتين بنفس اليوم، عدّل الموجود أو اختار تصنيف ثاني.":"بتاريخ "+date+" أكو صرفيات مسجّلة ("+fmt(dup.amount)+"). ما ينقبل إدخال ثاني بنفس التاريخ، عدّل الموجود.",1);$("dupEdit").hidden=false;$("dupEdit").dataset.id=dup.id;return}
  const data={type,date,amount:amt,cat,note:$("fNote").value.trim().slice(0,200),at:Date.now()};
  busy=true;$("save").disabled=true;$("save").textContent="جاري الحفظ…";
  try{
    if(editId){await col.doc(editId).set(data);say("تم تعديل الإدخال");if(backTo&&$("eMsg"))$("eMsg").textContent="تم تعديل الإدخال ✓"}
    else{await col.add(data);say((type==="in"?"وارد ":"صرفيات ")+fmt(amt)+" بتاريخ "+date+" — تم الحفظ")}
    $("fAmt").value="";$("fNote").value="";endEdit();
    if(date.slice(0,7)!==$("mon").value){$("mon").value=date.slice(0,7);render()}
    $("fAmt").focus();
  }catch(err){say("تعذّر الحفظ، تأكد من الإنترنت وحاول مرة ثانية",1)}
  finally{busy=false;$("save").disabled=false;$("save").textContent=editId?"حفظ التعديل":"حفظ"}
});
function endEdit(){editId=null;$("save").textContent="حفظ";$("cancel").hidden=true;if(backTo){const b=backTo;backTo="";location.hash=b}}
function fillEMon(mon){const set=new Set(rows.map(r=>r.date.slice(0,7)));set.add(mon);const ms=[...set].sort().reverse(),key=ms.join(",");
  for(const id of ["eMon","hMon"]){const s=$(id);if(!s)continue;if(s.dataset.k!==key){s.innerHTML=ms.map(m=>`<option value="${m}">${MONTHS[+m.slice(5)-1]} ${m.slice(0,4)}</option>`).join("");s.dataset.k=key}s.value=mon}
  if($("lt"))$("lt").textContent="إدخالات "+MONTHS[+mon.slice(5)-1]+" "+mon.slice(0,4)}
const onEl=(id,ev,f)=>{const el=$(id);if(el)el.addEventListener(ev,f)};
const pickMon=e=>{if($("eMsg"))$("eMsg").textContent="";$("mon").value=e.target.value;render()};
onEl("eMon","change",pickMon);onEl("hMon","change",pickMon);
onEl("ePrev","click",()=>{if($("eMsg"))$("eMsg").textContent="";shift(-1)});
onEl("eNext","click",()=>{if($("eMsg"))$("eMsg").textContent="";shift(1)});
$("cancel").addEventListener("click",()=>{endEdit();$("fAmt").value="";$("fNote").value="";say("")});

function shift(d){let [y,m]=$("mon").value.split("-").map(Number);m+=d;if(m<1){m=12;y--}if(m>12){m=1;y++}$("mon").value=y+"-"+pad(m);render()}
$("prev").addEventListener("click",()=>shift(-1));
$("next").addEventListener("click",()=>shift(1));
$("mon").addEventListener("change",render);
$("flt").addEventListener("change",render);
$("incF").addEventListener("change",render);
const pickInc=e=>{const d=e.target.closest("[data-c]");if(!d)return;$("incF").value=$("incF").value===d.dataset.c?"all":d.dataset.c;render()};
$("incBy").addEventListener("click",pickInc);
$("incBy").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();pickInc(e)}});

function sums(list){let i=0,f=0,v=0;for(const r of list){if(r.type==="in")i+=r.amount;else if(isFixed(r.cat))f+=r.amount;else v+=r.amount}return{i,f,v,n:i-f-v}}

function render(){
  const mon=$("mon").value||today().slice(0,7);fillEMon(mon);
  const mrows=rows.filter(r=>r.date.slice(0,7)===mon).sort((a,b)=>b.date.localeCompare(a.date)||b.at-a.at);
  const s=sums(mrows);
  const incCats=[...new Set([...CATS.in,...rows.filter(r=>r.type==="in").map(r=>r.cat)])].filter(Boolean);
  const curF=$("incF").value;
  if($("incF").options.length!==incCats.length+1){$("incF").innerHTML='<option value="all">كل الوارد</option>'+incCats.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join("");$("incF").value=incCats.includes(curF)?curF:"all"}
  const incF=$("incF").value;
  const fIn=mrows.filter(r=>r.type==="in"&&(incF==="all"||r.cat===incF)).reduce((a,r)=>a+r.amount,0);
  $("kInL").textContent=incF==="all"?"الوارد":"الوارد: "+incF;$("lgIn").textContent=incF==="all"?"وارد":"وارد ("+incF+")";
  const by={};for(const r of mrows)if(r.type==="in")by[r.cat||"بدون تصنيف"]=(by[r.cat||"بدون تصنيف"]||0)+r.amount;
  const bl=Object.entries(by).sort((a,b)=>b[1]-a[1]),bmx=Math.max(1,...bl.map(x=>x[1]));
  $("incBy").innerHTML=bl.length?bl.map(([c,v])=>`<div class="yr click${incF===c?" on":""}" data-c="${esc(c)}" role="button" tabindex="0"><span>${esc(c)}</span><div class="bar"><i style="width:${v/bmx*100}%;background:var(--in)"></i></div><b>${fmt(v)} <small style="color:var(--mute);font-weight:400">${Math.round(v/s.i*100)}%</small></b></div>`).join(""):`<p class="empty" style="padding:6px 0">ماكو وارد بهذا الشهر.</p>`;
  $("kIn").textContent=fmt(fIn);$("kFix").textContent=fmt(s.f);$("kVar").textContent=fmt(s.v);
  $("kNet").textContent=fmt(s.n);$("kNet").className=s.n<0?"neg":"pos";
  drawChart(mon,mrows.filter(r=>r.type!=="in"||incF==="all"||r.cat===incF));
  const fl=$("flt").value,shown=mrows.filter(r=>fl==="all"||r.type===fl);
  $("list").innerHTML=shown.length?`<div class="scroll"><table class="stack"><thead><tr><th>التاريخ</th><th>النوع</th><th>المبلغ</th><th>التصنيف</th><th>ملاحظات</th><th></th></tr></thead><tbody>${shown.map(r=>`<tr><td class="num">${esc(r.date)}</td><td><span class="tag ${r.type==="in"?"pos":"neg"}">${r.type==="in"?"وارد":"صرفيات"}</span></td><td class="num"><b>${fmt(r.amount)}</b></td><td>${esc(r.cat)}</td><td>${esc(r.note)}</td><td class="ops"><button type="button" data-e="${esc(r.id)}" aria-label="تعديل">تعديل</button> <button type="button" data-d="${esc(r.id)}" aria-label="حذف">حذف</button></td></tr>`).join("")}</tbody></table></div>`:`<p class="empty">ماكو إدخالات بهذا الشهر بعد. سجّل أول وارد أو مصروف من النموذج.</p>`;
  const y=mon.slice(0,4);const ms=MONTHS.map((_,k)=>sums(rows.filter(r=>r.date.slice(0,7)===y+"-"+pad(k+1))));
  const mx=Math.max(1,...ms.map(m=>Math.abs(m.n)));const tot=ms.reduce((a,m)=>a+m.n,0);
  $("yTot").textContent="مجموع "+y+": "+fmt(tot);$("yTot").className=tot<0?"neg":"pos";
  $("year").innerHTML=ms.map((m,k)=>`<div class="yr"><span>${MONTHS[k]}</span><div class="bar"><i style="width:${Math.abs(m.n)/mx*100}%;background:${m.n<0?"var(--out)":"var(--in)"}"></i></div><b class="${m.n<0?"neg":""}">${m.i||m.f||m.v?fmt(m.n):"—"}</b></div>`).join("");
}

function startEdit(id){const r=rows.find(x=>x.id===id);if(!r)return;backTo=location.hash==="#entries"?"#entries":"";if(location.hash!=="#home"&&location.hash!=="")location.hash="#home";editId=r.id;setType(r.type,r.cat);$("fDate").value=r.date;$("fAmt").value=fmt(r.amount);$("fNote").value=r.note||"";$("save").textContent="حفظ التعديل";$("cancel").hidden=false;say("تعدّل الإدخال الآن");$("fAmt").focus();window.scrollTo({top:0,behavior:"smooth"})}
$("dupEdit").addEventListener("click",e=>startEdit(e.target.dataset.id));
$("list").addEventListener("click",async e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.dataset.e)startEdit(b.dataset.e);
  if(b.dataset.d){
    if(b.dataset.sure!=="1"){b.dataset.sure="1";b.textContent="متأكد؟";setTimeout(()=>{if(b.isConnected){b.dataset.sure="";b.textContent="حذف"}},4000);return}
    b.disabled=true;try{await col.doc(b.dataset.d).delete();say("تم الحذف");if($("eMsg"))$("eMsg").textContent="تم الحذف ✓"}catch{say("تعذّر الحذف",1);b.disabled=false}
  }
});

$("copy").addEventListener("click",async()=>{
  const mon=$("mon").value;const m=rows.filter(r=>r.date.slice(0,7)===mon).sort((a,b)=>a.date.localeCompare(b.date));
  const txt=["تاريخ\tالوارد\tصرفيات\tالتصنيف\tملاحظات",...m.map(r=>[r.date,r.type==="in"?r.amount:"",r.type==="out"?r.amount:"",r.cat,r.note||""].join("\t"))].join("\n");
  try{await navigator.clipboard.writeText(txt);say("تم النسخ، الصقه في Excel")}catch{say("النسخ غير مسموح بهذا المتصفح",1)}
});

const svg=$("chart");
function drawChart(mon,mrows){
  const W=svg.clientWidth||600,H=170,[y,m]=mon.split("-").map(Number),days=new Date(y,m,0).getDate();
  const inn=Array(days).fill(0),out=Array(days).fill(0);
  for(const r of mrows){const d=+r.date.slice(8)-1;(r.type==="in"?inn:out)[d]+=r.amount}
  const mx=Math.max(1,...inn,...out),bw=W/days,h=H-22;
  let s="";for(let d=0;d<days;d++){const x=W-(d+1)*bw;
    const hi=inn[d]/mx*h,ho=out[d]/mx*h,w=Math.max(1,bw/2-1.5);
    if(inn[d])s+=`<rect x="${x+bw/2}" y="${h-hi}" width="${w}" height="${hi}" fill="var(--in)" rx="1"><title>${d+1}: وارد ${fmt(inn[d])}</title></rect>`;
    if(out[d])s+=`<rect x="${x+1}" y="${h-ho}" width="${w}" height="${ho}" fill="var(--out)" rx="1"><title>${d+1}: صرفيات ${fmt(out[d])}</title></rect>`;
    if((d+1)%5===0||d===0)s+=`<text x="${x+bw/2}" y="${H-5}" font-size="12" text-anchor="middle" fill="var(--mute)">${d+1}</text>`}
  s+=`<line x1="0" x2="${W}" y1="${h}" y2="${h}" stroke="var(--line)"/>`;
  svg.setAttribute("viewBox",`0 0 ${W} ${H}`);svg.innerHTML=s;
}
const ro=new ResizeObserver(()=>{if(!$("app").hidden)render()});ro.observe(svg);

function updNotes(){const set=[...new Set(rows.map(r=>r.note).filter(Boolean))].slice(0,40);$("notes").innerHTML=set.map(n=>`<option value="${esc(n)}">`).join("")}

// ---- summary & debts
let debts=[],dcol=null,dBusy=false;
$("dDate").value=today();
$("dAmt").addEventListener("input",e=>{const n=toNum(e.target.value);e.target.value=n?fmt(n):""});
function years(){return [...new Set(rows.map(r=>r.date.slice(0,4)))].sort()}
function fillPer(){const cur=$("per").value;$("per").innerHTML='<option value="all">كل الفترة</option>'+years().map(y=>`<option value="${esc(y)}">سنة ${esc(y)}</option>`).join("");if([...$("per").options].some(o=>o.value===cur))$("per").value=cur}
$("per").addEventListener("change",renderSum);
function renderSum(){
  const p=$("per").value,inP=d=>p==="all"||String(d).slice(0,4)===p;
  let i=0,o=0;for(const r of rows)if(inP(r.date)){r.type==="in"?i+=r.amount:o+=r.amount}
  const open=debts.filter(d=>!d.paid&&(p==="all"||(d.date&&inP(d.date))));
  const on=open.filter(d=>d.kind==="on").reduce((a,d)=>a+d.amount,0),fr=open.filter(d=>d.kind==="for").reduce((a,d)=>a+d.amount,0);
  const n=i-o;
  $("sIn").textContent=fmt(i);$("sOut").textContent=fmt(o);
  $("sNet").textContent=fmt(n);$("sNet").className=n<0?"neg":"pos";
  $("sDebt").textContent=fmt(on);$("sDebt").className=on?"neg":"";
  $("sAfter").textContent=fmt(n-on);$("sAfter").className=n-on<0?"neg":"pos";
  $("sNote").textContent=(fr?"ديون إلنا عند الزبائن (غير محسوبة بالصافي): "+fmt(fr)+". ":"")+"الصرفيات تشمل الثابتة والمتغيرة."+(p!=="all"?" الديون اللي بدون تاريخ تنحسب بس بـ«كل الفترة».":"");
  $("dTot").textContent="علينا "+fmt(debts.filter(d=>!d.paid&&d.kind==="on").reduce((a,d)=>a+d.amount,0))+" · إلنا "+fmt(debts.filter(d=>!d.paid&&d.kind==="for").reduce((a,d)=>a+d.amount,0));
  const ds=debts.slice().sort((a,b)=>(a.paid-b.paid)||String(b.date).localeCompare(String(a.date)));
  $("dList").innerHTML=ds.length?`<div class="scroll"><table class="stack"><thead><tr><th>النوع</th><th>التاريخ</th><th>المبلغ</th><th>الوصف</th><th>الحالة</th><th></th></tr></thead><tbody>${ds.map(d=>`<tr class="${d.paid?"paid":""}"><td>${d.kind==="on"?"علينا":"إلنا"}</td><td class="num">${esc(d.date||"—")}</td><td class="num"><b>${fmt(d.amount)}</b></td><td>${esc(d.desc)}</td><td>${d.paid?"مسدد":"غير مسدد"}</td><td class="ops"><button type="button" data-p="${esc(d.id)}">${d.paid?"إرجاع":"تسديد"}</button> <button type="button" data-x="${esc(d.id)}">حذف</button></td></tr>`).join("")}</tbody></table></div>`:`<p class="empty">ماكو ديون مسجلة.</p>`;
}
$("df").addEventListener("submit",async e=>{e.preventDefault();if(dBusy)return;
  const amt=toNum($("dAmt").value);if(!amt){$("dMsg").textContent="اكتب المبلغ";return}
  if(!dcol){$("dMsg").textContent="الحفظ غير متاح الآن";return}
  dBusy=true;$("dSave").disabled=true;
  try{await dcol.add({kind:$("dKind").value,date:$("dDate").value,amount:amt,desc:$("dDesc").value.trim().slice(0,200),paid:false,at:Date.now()});$("dAmt").value="";$("dDesc").value="";$("dMsg").textContent="تمت إضافة الدين"}
  catch{$("dMsg").textContent="تعذّر الحفظ"}finally{dBusy=false;$("dSave").disabled=false}});
$("dList").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b||!dcol)return;
  if(b.dataset.p){const d=debts.find(x=>x.id===b.dataset.p);if(!d)return;b.disabled=true;try{await dcol.doc(d.id).update({paid:!d.paid})}catch{$("dMsg").textContent="تعذّر التحديث";b.disabled=false}}
  if(b.dataset.x){if(b.dataset.sure!=="1"){b.dataset.sure="1";b.textContent="متأكد؟";setTimeout(()=>{if(b.isConnected){b.dataset.sure="";b.textContent="حذف"}},4000);return}
    b.disabled=true;try{await dcol.doc(b.dataset.x).delete()}catch{$("dMsg").textContent="تعذّر الحذف";b.disabled=false}}});

function route(){const v=(location.hash||"#home").slice(1);const ok=["home","entries","debts","year"].includes(v)?v:"home";
  document.querySelectorAll("[data-view]").forEach(el=>{el.hidden=!el.dataset.view.split(" ").includes(ok)});
  document.querySelectorAll(".tabs a").forEach(a=>a.dataset.v===ok?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  if(!$("app").hidden&&(ok==="home"||ok==="entries"))render();}
addEventListener("hashchange",route);
route();

// ---- الدخول والربط بالشيت
const S=window.AhlnaStore;
function showLogin(msg){$("app").hidden=true;$("login").hidden=false;$("status").textContent="سجّل الدخول";
  const c=S.cfg();$("apiWrap").hidden=!!(window.AHLNA&&window.AHLNA.api);$("lApi").value=c.api;$("lMsg").textContent=msg||"";$("lKey").focus()}
$("lf").addEventListener("submit",async e=>{e.preventDefault();
  const api=($("lApi").value||(window.AHLNA&&window.AHLNA.api)||"").trim(),key=$("lKey").value.trim();
  if(!api){$("lMsg").textContent="اكتب رابط السكربت";return}
  if(!key){$("lMsg").textContent="اكتب الرمز السري";return}
  $("lMsg").textContent="جاري التحقق…";
  try{await S.login(api,key);$("lKey").value="";start()}
  catch(err){$("lMsg").textContent=err.code==="bad_key"?"الرمز غلط":"تعذّر الاتصال بالشيت، تأكد من الرابط والإنترنت"}});
$("logout").addEventListener("click",()=>{S.logout();location.reload()});

let started=false;
function start(){
  const c=S.cfg();if(!c.api||!c.key){showLogin();return}
  $("login").hidden=true;$("app").hidden=false;route();
  if(started){db.pull().catch(()=>{});return}
  started=true;db=S.open(c.api,c.key);
  col=db.collection("entries");dcol=db.collection("debts");
  dcol.onSnapshot(snap=>{debts=snap.docs.map(d=>{const x=d.data()||{};return{id:d.id,kind:x.kind==="for"?"for":"on",date:String(x.date||"").slice(0,10),amount:+x.amount||0,desc:String(x.desc||""),paid:!!x.paid}});renderSum()},()=>{});
  col.onSnapshot(snap=>{
    rows=snap.docs.map(d=>{const x=d.data()||{};return{id:d.id,type:x.type==="out"?"out":"in",date:String(x.date||"").slice(0,10),amount:+x.amount||0,cat:String(x.cat||""),note:String(x.note||""),at:+x.at||0}}).filter(r=>/^\d{4}-\d{2}-\d{2}$/.test(r.date));
    $("status").textContent="متصل بالشيت ✓ "+rows.length+" إدخال";
    updNotes();render();fillPer();renderSum();
  },err=>{if(err&&err.code==="bad_key"){S.logout();showLogin("الرمز تغيّر، اكتبه مرة ثانية")}else $("status").textContent="تعذّر الاتصال بالشيت، راح أحاول مرة ثانية"});
  $("status").textContent="جاري تحميل البيانات من الشيت…";
  db.pull().catch(()=>{});
}
start();
}
