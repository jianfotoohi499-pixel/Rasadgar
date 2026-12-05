const $ = id => document.getElementById(id);
const STORE = "rasdgar-power-v1";
const groups = ["خوراکی‌ها و آشامیدنی‌ها","دخانیات","پوشاک و کفش","مسکن، آب، برق، گاز و سوخت","اثاث و لوازم خانگی","بهداشت، درمان و دارو","حمل‌ونقل","ارتباطات","تفریح، فرهنگ و گردشگری","آموزش","رستوران و هتل","کالاها و خدمات متفرقه"];
const cats = {
 asset:["املاک و مستغلات","خودرو و وسایل نقلیه","طلا و فلزات گران‌بها","ارزهای خارجی","سهام و سرمایه‌گذاری","نقدینگی و سپرده‌ها","اندوخته بیمه‌ای قابل بازخرید","مطالبات و طلب‌ها","سهم کسب‌وکار و تجهیزات","موجودی کالا","دارایی دیجیتال","سایر دارایی‌ها"],
 debt:["وام بانکی","وام مسکن یا خودرو","خرید اقساطی","بدهی به اشخاص","بدهی تجاری","مالیات و تعهدات","سایر بدهی‌ها"]
};
const defaults = {income:130000000,expense:0,entries:[],loans:[],rates:{},inflation:{groups:{}},rateHistory:[]};
const VAULT = STORE + "-encrypted";
let data = {...defaults};
let vaultKey = null;
let unlocked = false;
let lockTimer = null;
let appInitialized = false;
function normalizeData(d){
 data={...defaults,...(d||{})}; data.rates ||= {}; data.inflation ||= {groups:{}}; data.inflation.groups ||= {};
 data.entries ||= []; data.loans ||= []; data.rateHistory ||= [];
}
const enc = new TextEncoder(), dec = new TextDecoder();
async function deriveKey(password,salt){
 const material=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},material,{name:"AES-GCM",length:256},false,["encrypt","decrypt"]);
}
async function sealData(d,key){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,enc.encode(JSON.stringify(d)));
 return {version:1,algorithm:"AES-GCM",kdf:"PBKDF2-SHA-256",iterations:310000,salt:Array.from(window.__vaultSalt),iv:Array.from(iv),cipher:Array.from(new Uint8Array(cipher))};
}
async function openVault(blob,password){
 const salt=new Uint8Array(blob.salt),iv=new Uint8Array(blob.iv),cipher=new Uint8Array(blob.cipher);
 const key=await deriveKey(password,salt);
 const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv},key,cipher);
 return {data:JSON.parse(dec.decode(plain)),key,salt};
}
async function persistVault(){
 if(!vaultKey)return;
 const blob=await sealData(data,vaultKey);
 localStorage.setItem(VAULT,JSON.stringify(blob));
}
function resetLockTimer(){
 clearTimeout(lockTimer);
 if(unlocked)lockTimer=setTimeout(()=>lockApp(),5*60*1000);
}
function syncInputs(){
 $("incomeInput").value=data.income;$("expenseInput").value=data.expense;
 $("usdInput").value=data.rates.usd||"";$("chfInput").value=data.rates.chf||"";
 $("goldInput").value=data.rates.gold||"";$("oilInput").value=data.rates.oil||"";
 $("rateDate").value=data.rates.date||"";
 $("cpiMonthly").value=data.inflation.monthly||"";$("cpiPoint").value=data.inflation.point||"";
 $("cpiAnnual").value=data.inflation.annual||"";$("cpiQuarter").value=data.inflation.quarter||"";
 $("cpiYtd").value=data.inflation.ytd||"";
}
function lockApp(){
 if(!unlocked)return;
 unlocked=false;vaultKey=null;clearTimeout(lockTimer);
 data={...defaults}; try{render();}catch{}
 document.querySelectorAll("#appShell input").forEach(el=>{if(el.type!=="file")el.value="";});
 $("appShell").hidden=true;$("lockScreen").hidden=false;
 $("lockMessage").textContent="برای دسترسی دوباره، رمز خود را وارد کنید.";
 $("vaultPassword").value="";$("vaultPassword").focus();
}
async function unlockApp(){
 const password=$("vaultPassword").value;
 if(password.length<8){$("lockMessage").textContent="رمز باید حداقل ۸ نویسه داشته باشد.";return;}
 const raw=localStorage.getItem(VAULT);
 if(!raw && $("vaultConfirm").value!==password){$("lockMessage").textContent="تکرار رمز با رمز اصلی یکسان نیست.";return;}
 try{
  if(raw){
   const opened=await openVault(JSON.parse(raw),password);
   normalizeData(opened.data);vaultKey=opened.key;window.__vaultSalt=opened.salt;
  }else{
   if(!crypto?.subtle)throw Error("مرورگر امن لازم است");
   const legacy=localStorage.getItem(STORE);
   let initial={...defaults};
   if(legacy){try{initial={...defaults,...JSON.parse(legacy)}}catch{}}
   const salt=crypto.getRandomValues(new Uint8Array(16));window.__vaultSalt=salt;
   vaultKey=await deriveKey(password,salt);normalizeData(initial);
   await persistVault();localStorage.removeItem(STORE);
  }
  unlocked=true;syncInputs();$("lockScreen").hidden=true;$("appShell").hidden=false;
  $("lockMessage").textContent="";$("vaultPassword").value="";$("vaultConfirm").value="";$("vaultConfirm").hidden=true;$("vaultConfirmLabel").hidden=true;
  if(!appInitialized){init();appInitialized=true;}else{render();}
  resetLockTimer();
 }catch(e){$("lockMessage").textContent="رمز نادرست است یا فایل اطلاعات قابل بازگشایی نیست.";}
}

const fmt = n => Number(n||0).toLocaleString("fa-IR",{maximumFractionDigits:2});
const money = n => fmt(Math.round(n))+" تومان";
const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const save = async () => { try { await persistVault(); render(); resetLockTimer(); } catch(e) { alert("ذخیره رمزنگاری‌شده انجام نشد. فضای دستگاه را بررسی کنید."); } };
const total = type => data.entries.filter(x=>x.type===type).reduce((s,x)=>s+Number(x.amount||0),0);
function setupDynamicUI(){
 const ratesPanel = $("markets").querySelector(".panel");
 if(ratesPanel && !$("autoRatesBtn")){
   const btn=document.createElement("button"); btn.id="autoRatesBtn"; btn.className="secondary"; btn.type="button"; btn.textContent="دریافت خودکار نرخ‌ها";
   ratesPanel.querySelector("h2").after(btn);
   btn.addEventListener("click",()=>refreshRates(true));
 }
 const ratesStatus=$("ratesStatus");
 if(ratesStatus) ratesStatus.title="منبع: Iran Market Data · به‌روزرسانی تقریبی هر ۳۰ دقیقه";
 document.querySelectorAll(".rate-grid > div").forEach((box,i)=>{if(!box.querySelector(".rate-time")){const t=document.createElement("small");t.className="rate-time";t.dataset.rateTime=["usd","chf","gold","oil"][i];box.appendChild(t);}});
 const groupBody=$("groupsTable");
 if(groupBody) groupBody.innerHTML=groups.map((g,i)=>'<tr><td>'+g+'</td><td><input aria-label="تورم ماهانه '+g+'" data-group="'+i+'" data-field="monthly" type="number" step="0.01" placeholder="—"></td><td><input aria-label="تورم نقطه‌ای '+g+'" data-group="'+i+'" data-field="point" type="number" step="0.01" placeholder="—"></td><td><input aria-label="تورم سالانه '+g+'" data-group="'+i+'" data-field="annual" type="number" step="0.01" placeholder="—"></td></tr>').join("");
 const markets=$("markets");
 if(markets && !$("cpiQuarter")) {
   const form=$("ratesForm");
   const q=document.createElement("label");q.innerHTML='تورم فصلی (%)<input id="cpiQuarter" type="number" step="0.01">';
   const y=document.createElement("label");y.innerHTML='تورم تجمعی از ابتدای سال (%)<input id="cpiYtd" type="number" step="0.01">';
   form.insertBefore(q,form.querySelector("button"));form.insertBefore(y,form.querySelector("button"));
 }
 const dash=$("dashboard");
 if(dash && !$("historyPanel")) {
   const panel=document.createElement("article");panel.id="historyPanel";panel.className="panel";
   panel.innerHTML='<div class="panel-head"><h2>تاریخچه نرخ‌های ثبت‌شده</h2><small>ثبت محلی هنگام دریافت نرخ‌ها</small></div><div id="historyChart" class="history-chart"></div>';
   dash.appendChild(panel);
 }
}
function normalizeItems(payload){
 const d=payload?.data;
 if(Array.isArray(d)) return d;
 if(d?.categories && typeof d.categories==="object") return Object.values(d.categories).flat();
 if(d && typeof d==="object") return Object.values(d).flatMap(v=>Array.isArray(v)?v:[]);
 return [];
}
function isFresh(item, symbol){
 if(!item || item.price==null || !Number.isFinite(Number(item.price)) || item.stale===true) return false;
 const t=Date.parse(item.timestamp_tehran||item.timestamp||"");
 if(!Number.isFinite(t)) return false;
 const age=(Date.now()-t)/3600000;
 const limit=symbol==="BRENT_USD"?96:4;
 return age>=-1 && age<=limit;
}
async function fetchJSON(url,timeout=12000){
 const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
 try { const r=await fetch(url,{cache:"no-store",signal:controller.signal,headers:{"Accept":"application/json"}});if(!r.ok)throw Error("HTTP "+r.status);return await r.json(); }
 finally { clearTimeout(timer); }
}
async function getMarketPayload(){
 const urls=[
  "https://raw.githubusercontent.com/iran-market/iran-market.github.io/main/data/latest-toman.json",
  "https://cdn.jsdelivr.net/gh/iran-market/iran-market.github.io@main/data/latest-toman.json"
 ];
 let last;
 for(const u of urls){try{return {payload:await fetchJSON(u),url:u};}catch(e){last=e;}}
 throw last||Error("منبع بازار در دسترس نیست");
}
function addHistory(){
 const day=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tehran",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 const snap={day,usd:data.rates.usd||null,chf:data.rates.chf||null,gold:data.rates.gold||null,oil:data.rates.oil||null};
 const old=data.rateHistory.findIndex(x=>x.day===day);
 if(old>=0)data.rateHistory[old]=snap;else data.rateHistory.push(snap);
 data.rateHistory=data.rateHistory.slice(-180);
}
async function refreshRates(manual=false){
 const btn=$("autoRatesBtn");if(btn){btn.disabled=true;btn.textContent="در حال دریافت…";}
 try{
  const {payload,url}=await getMarketPayload();
  const items=normalizeItems(payload);
  const wanted={"USD_IRR_FREE":"usd","CHF_IRR_FREE":"chf","GOLD_18K_IRR":"gold","BRENT_USD":"oil"};
  const found={};const problems=[];
  for(const [symbol,key] of Object.entries(wanted)){
   const item=items.find(x=>x.symbol===symbol);
   if(!item){problems.push(symbol+" در منبع نیست");continue;}
   if(!isFresh(item,symbol)){problems.push((item.name_fa||symbol)+" قدیمی یا نامعتبر است");continue;}
   let price=Number(item.price);
   if(key!=="oil"){
    if(item.currency==="IRR")price/=10;
    else if(item.currency!=="IRT"){problems.push(symbol+" واحد نامعتبر");continue;}
   } else if(item.currency!=="USD"){problems.push(symbol+" واحد نفت نامعتبر");continue;}
   found[key]={value:price,asof:item.timestamp_tehran||item.timestamp,source:item.source||"Iran Market Data",stale:false};
  }
  for(const [k,v] of Object.entries(found))data.rates[k]=v.value;
  data.rates.meta={source:"Iran Market Data",url,checkedAt:new Date().toISOString(),publishedAt:payload.meta?.published_at||payload.meta?.tehran_time||null,problems};
  data.rates.date=payload.meta?.tehran_time||new Date().toISOString();
  data.rates.details=Object.fromEntries(Object.entries(found).map(([k,v])=>[k,v]));
  addHistory();await persistVault();render();
  $("ratesStatus").textContent=Object.keys(found).length+" نرخ تازه · "+(problems.length?"برخی نرخ‌ها ناموجود/قدیمی":"همه نرخ‌ها معتبر");
  $("ratesStatus").title="منبع: "+url+" | بررسی: "+new Date().toLocaleString("fa-IR");
  if(manual)alert("دریافت نرخ‌ها انجام شد. موارد قدیمی یا ناموجود جایگزین نشده‌اند.");
 }catch(e){
  $("ratesStatus").textContent="دریافت ناموفق · آخرین داده ذخیره‌شده حفظ شد";
  if(manual)alert("دریافت نرخ‌ها ناموفق بود. اتصال اینترنت را بررسی کنید؛ داده قبلی حفظ شد.");
 }finally{if(btn){btn.disabled=false;btn.textContent="دریافت خودکار نرخ‌ها";}}
}
function lastInstallmentDate(x){
 if(!x.date)return "";
 const d=new Date(x.date+"T12:00:00");
 if(Number.isNaN(d.getTime()))return x.date;
 const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+Math.max(0,Number(x.count||1)-1));
 const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();d.setDate(Math.min(day,last));
 return d.toISOString().slice(0,10);
}
function formatPersianDate(value){
 if(!value)return "ثبت نشده";
 const d=new Date(value+"T12:00:00");
 return Number.isNaN(d.getTime())?esc(value):new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"medium"}).format(d);
}
function render(){
 const assets=total("asset"),debts=total("debt");
 $("incomeKpi").textContent=fmt(data.income);$("expenseKpi").textContent=fmt(data.expense);
 $("assetsTotal").textContent=money(assets);$("debtsTotal").textContent=money(debts);
 $("netKpi").textContent=fmt(assets-debts);$("cashKpi").textContent=fmt(data.income-data.expense);
 $("installmentsTotal").textContent=money(data.loans.reduce((s,x)=>s+Number(x.payment||0),0));
 $("dashboardLoanCount").textContent=fmt(data.loans.filter(x=>Number(x.count)>0).length);
 $("dashboardDebtBalance").textContent=money(data.loans.reduce((s,x)=>s+Number(x.payment||0)*Number(x.count||0),0));
 $("dashboardLoansTable").innerHTML=data.loans.length?data.loans.map(x=>'<tr><td>'+esc(x.name)+'</td><td>'+money(x.payment)+'</td><td>'+fmt(x.count)+'</td><td>'+money(Number(x.payment||0)*Number(x.count||0))+'</td><td>'+formatPersianDate(lastInstallmentDate(x))+'</td></tr>').join(""):'<tr><td colspan="5" class="muted">هنوز قسطی ثبت نشده است.</td></tr>';
 const assetRows=data.entries.filter(x=>x.type==="asset");
 $("dashboardAssetsTable").innerHTML=assetRows.length?assetRows.map(x=>'<tr><td>'+esc(x.category)+'</td><td>'+esc(x.name)+'</td><td>'+money(x.amount)+'</td></tr>').join(""):'<tr><td colspan="3" class="muted">هنوز دارایی ثبت نشده است.</td></tr>';
 $("dashboardAssetsSum").textContent=money(assets);
 const max=Math.max(assets,debts,1);$("assetsBar").style.width=(assets/max*100)+"%";$("debtsBar").style.width=(debts/max*100)+"%";
 $("entriesTable").innerHTML=data.entries.length?data.entries.map((x,i)=>'<tr><td>'+(x.type==="asset"?"دارایی":"بدهی")+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.name)+'</td><td>'+fmt(x.amount)+'</td><td><button class="danger" data-del-entry="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="5" class="muted">هنوز موردی ثبت نشده است.</td></tr>';
 $("loansTable").innerHTML=data.loans.length?data.loans.map((x,i)=>'<tr><td>'+esc(x.name)+'</td><td>'+fmt(x.payment)+'</td><td>'+fmt(x.count)+'</td><td>'+fmt(x.payment*x.count)+'</td><td>'+formatPersianDate(x.date)+'</td><td>'+formatPersianDate(lastInstallmentDate(x))+'</td><td><button class="danger" data-del-loan="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="7" class="muted">قسطی ثبت نشده است.</td></tr>';
 const r=data.rates;
 $("usdRate").textContent=r.usd?fmt(r.usd):"ثبت نشده";$("chfRate").textContent=r.chf?fmt(r.chf):"ثبت نشده";
 $("goldRate").textContent=r.gold?fmt(r.gold):"ثبت نشده";$("oilRate").textContent=r.oil?fmt(r.oil)+" دلار":"ثبت نشده";
 document.querySelectorAll(".rate-time").forEach(el=>{const d=r.details?.[el.dataset.rateTime];el.textContent=d?.asof?"داده بازار: "+new Date(d.asof).toLocaleString("fa-IR"):"زمان داده ثبت نشده";});
 $("lastUpdated").textContent=r.meta?.checkedAt?new Date(r.meta.checkedAt).toLocaleString("fa-IR"):r.date||"ثبت نشده";
 $("ratesStatus").textContent=r.meta?.checkedAt?"آخرین بررسی: "+new Date(r.meta.checkedAt).toLocaleTimeString("fa-IR"):"در انتظار به‌روزرسانی";
 const conversionRows=[];
 const addConv=(label,amount)=>{if(Number.isFinite(amount))conversionRows.push([label,fmt(amount)]);};
 if(r.gold)addConv("گرم طلای ۱۸ عیار",data.income/r.gold);
 if(r.usd)addConv("دلار آمریکا",data.income/r.usd);
 if(r.chf)addConv("فرانک سوئیس",data.income/r.chf);
 if(r.usd&&r.oil)addConv("بشکه نفت برنت",(data.income/r.usd)/r.oil);
 $("purchasingPower").innerHTML=conversionRows.length?conversionRows.map(x=>'<div class="conversion-row"><span>'+x[0]+'</span><b>'+x[1]+'</b></div>').join(""):'<p class="muted">برای محاسبه، نرخ‌های مرجع را دریافت کنید.</p>';
 $("conversions").innerHTML=conversionRows.length?conversionRows.map(x=>'<div><span>'+x[0]+'</span><b>'+x[1]+'</b></div>').join(""):'<p class="muted">نرخ مرجع ثبت نشده است.</p>';
 const infl=data.inflation;
 const inf=[["تورم ماهانه",infl.monthly],["تورم نقطه‌به‌نقطه",infl.point],["تورم سالانه",infl.annual],["تورم فصلی",infl.quarter],["تورم تجمعی سال",infl.ytd]];
 $("inflationSummary").innerHTML=inf.some(x=>x[1]!==undefined&&x[1]!=="")?inf.filter(x=>x[1]!==undefined&&x[1]!=="").map(x=>'<div><span>'+x[0]+'</span><b>'+fmt(x[1])+'٪</b></div>').join(""):'<p class="muted">داده رسمی هنوز وارد نشده است.</p>';
 document.querySelectorAll("[data-group]").forEach(input=>{const g=infl.groups?.[input.dataset.group]||{};input.value=g[input.dataset.field]??"";});
 renderHistory();
}
function renderHistory(){
 const box=$("historyChart");if(!box)return;
 const rows=data.rateHistory.slice(-30);
 if(rows.length<2){box.innerHTML='<p class="muted">پس از دریافت نرخ‌ها در روزهای مختلف، تاریخچه اینجا نمایش داده می‌شود.</p>';return;}
 const series=[["دلار","usd"],["طلا","gold"],["فرانک","chf"]];
 box.innerHTML=series.map(([label,key])=>{
  const vals=rows.filter(x=>x[key]>0);if(vals.length<2)return "";
  const min=Math.min(...vals.map(x=>x[key])),max=Math.max(...vals.map(x=>x[key]));
  const points=vals.map((x,i)=>{const xx=8+i*284/Math.max(vals.length-1,1),yy=78-(x[key]-min)/(max-min||1)*64;return xx+","+yy;}).join(" ");
  return '<div class="history-series"><b>'+label+'</b><svg viewBox="0 0 300 88" role="img" aria-label="روند '+label+'"><polyline points="'+points+'" fill="none" stroke="#2674bd" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg><small>'+fmt(vals[0][key])+' تا '+fmt(vals[vals.length-1][key])+'</small></div>';
 }).join("")||'<p class="muted">داده تاریخی کافی نیست.</p>';
}
function fillCategories(){const type=$("entryType").value;$("entryCategory").innerHTML=cats[type].map(x=>'<option>'+x+'</option>').join("");}
function init(){
 setupDynamicUI();
 document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab,.page").forEach(x=>x.classList.remove("active"));b.classList.add("active");$(b.dataset.tab).classList.add("active");}));
 document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>document.querySelector('[data-tab="'+b.dataset.go+'"]').click()));
 $("cashForm").addEventListener("submit",e=>{e.preventDefault();data.income=Number($("incomeInput").value)||0;data.expense=Number($("expenseInput").value)||0;save();});
 $("entryType").addEventListener("change",fillCategories);fillCategories();
 $("assetForm").addEventListener("submit",e=>{e.preventDefault();data.entries.push({type:$("entryType").value,category:$("entryCategory").value,name:$("entryName").value.trim(),amount:Number($("entryAmount").value)||0});e.target.reset();fillCategories();save();});
 $("loanForm").addEventListener("submit",e=>{e.preventDefault();data.loans.push({name:$("loanName").value.trim(),payment:Number($("loanPayment").value)||0,count:Number($("loanCount").value)||0,date:$("loanDate").value});e.target.reset();save();});
 document.addEventListener("click",e=>{if(e.target.dataset.delEntry!==undefined){data.entries.splice(Number(e.target.dataset.delEntry),1);save();}if(e.target.dataset.delLoan!==undefined){data.loans.splice(Number(e.target.dataset.delLoan),1);save();}});
 $("clearEntries").addEventListener("click",()=>{if(confirm("همه دارایی‌ها و بدهی‌های ثبت‌شده حذف شوند؟")){data.entries=[];save();}});
 $("ratesForm").addEventListener("submit",e=>{e.preventDefault();data.rates={...data.rates,usd:Number($("usdInput").value)||0,chf:Number($("chfInput").value)||0,gold:Number($("goldInput").value)||0,oil:Number($("oilInput").value)||0,date:$("rateDate").value};data.inflation={...data.inflation,monthly:$("cpiMonthly").value,point:$("cpiPoint").value,annual:$("cpiAnnual").value,quarter:$("cpiQuarter").value,ytd:$("cpiYtd").value};save();});
 $("groupsTable").addEventListener("change",e=>{if(e.target.dataset.group!==undefined){const i=e.target.dataset.group,k=e.target.dataset.field;data.inflation.groups[i] ||= {};data.inflation.groups[i][k]=e.target.value;save();}});
 $("exportBtn").addEventListener("click",async()=>{try{await persistVault();const blob=new Blob([localStorage.getItem(VAULT)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="rasdgar-encrypted-backup.json";a.click();URL.revokeObjectURL(a.href);}catch{alert("تهیه نسخه پشتیبان ناموفق بود.");}});
 $("importFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const backup=JSON.parse(await f.text());const password=prompt("رمز پشتیبان رمزنگاری‌شده را وارد کنید:");if(!password)throw Error();const opened=await openVault(backup,password);normalizeData(opened.data);vaultKey=opened.key;window.__vaultSalt=opened.salt;unlocked=true;await persistVault();render();alert("پشتیبان رمزنگاری‌شده بازیابی شد.");}catch{alert("رمز اشتباه است یا فایل پشتیبان معتبر نیست.");}e.target.value="";});
 $("incomeInput").value=data.income;$("expenseInput").value=data.expense;
 $("usdInput").value=data.rates.usd||"";$("chfInput").value=data.rates.chf||"";$("goldInput").value=data.rates.gold||"";$("oilInput").value=data.rates.oil||"";$("rateDate").value=data.rates.date||"";
 $("cpiMonthly").value=data.inflation.monthly||"";$("cpiPoint").value=data.inflation.point||"";$("cpiAnnual").value=data.inflation.annual||"";$("cpiQuarter").value=data.inflation.quarter||"";$("cpiYtd").value=data.inflation.ytd||"";
 $("today").textContent=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"full"}).format(new Date());
 if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").then(()=>$("offlineStatus").textContent="فعال").catch(()=>$("offlineStatus").textContent="غیرفعال");else $("offlineStatus").textContent="پشتیبانی نمی‌شود";
 let installPrompt;$("installBtn").hidden=true;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("installBtn").hidden=false;});$("installBtn").addEventListener("click",async()=>{if(installPrompt){installPrompt.prompt();installPrompt=null;$("installBtn").hidden=true;}});
 render();
 if(!data.rates.meta?.checkedAt || Date.now()-Date.parse(data.rates.meta.checkedAt)>30*60*1000)refreshRates(false);
 setInterval(()=>refreshRates(false),30*60*1000);
}
$("unlockBtn").addEventListener("click",unlockApp);
$("vaultPassword").addEventListener("keydown",e=>{if(e.key==="Enter")unlockApp();});
$("lockBtn")?.addEventListener("click",lockApp);
$("vaultConfirm").hidden=!!localStorage.getItem(VAULT);$("vaultConfirmLabel").hidden=!!localStorage.getItem(VAULT);
document.addEventListener("pointerdown",()=>{if(unlocked)resetLockTimer();},{passive:true});
document.addEventListener("keydown",()=>{if(unlocked)resetLockTimer();});