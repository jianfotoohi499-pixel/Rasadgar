const $ = id => document.getElementById(id);
const STORE = "rasdgar-power-v1";
const groups = ["خوراکی‌ها و آشامیدنی‌ها","دخانیات","پوشاک و کفش","مسکن، آب، برق، گاز و سوخت","اثاث و لوازم خانگی","بهداشت، درمان و دارو","حمل‌ونقل","ارتباطات","تفریح، فرهنگ و گردشگری","آموزش","رستوران و هتل","کالاها و خدمات متفرقه"];
const cats = {
 asset:["املاک و مستغلات","خودرو و وسایل نقلیه","طلا و فلزات گران‌بها","ارزهای خارجی","سهام و سرمایه‌گذاری","نقدینگی و سپرده‌ها","اندوخته بیمه‌ای قابل بازخرید","مطالبات و طلب‌ها","سهم کسب‌وکار و تجهیزات","موجودی کالا","دارایی دیجیتال","سایر دارایی‌ها"],
 debt:["وام بانکی","وام مسکن یا خودرو","خرید اقساطی","بدهی به اشخاص","بدهی تجاری","مالیات و تعهدات","سایر بدهی‌ها"]
};
const defaults = {income:130000000,expense:0,entries:[],loans:[],expenses:[],fuelLogs:[],vehicleCosts:[],cpiSeries:[],cpiMeta:{},weather:{},rates:{},inflation:{groups:{}},rateHistory:[]};
const VAULT = STORE + "-encrypted";
let data = {...defaults};
let vaultKey = null;
let unlocked = false;
let lockTimer = null;
let appInitialized = false;
function normalizeData(d){
 data={...defaults,...(d||{})}; data.rates ||= {}; data.inflation ||= {groups:{}}; data.inflation.groups ||= {};
 data.entries ||= []; data.loans ||= []; data.expenses ||= []; data.fuelLogs ||= []; data.vehicleCosts ||= []; data.cpiSeries ||= []; data.cpiMeta ||= {}; data.weather ||= {}; data.rateHistory ||= [];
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
 $("dashboardLoansTable").innerHTML=data.loans.length?data.loans.map(x=>{const scheduled=Number(x.payment||0)*Number(x.count||0),settle=Number(x.settlementValue||0),diff=settle?scheduled-settle:null;return '<tr><td>'+esc(x.name)+'</td><td>'+money(x.payment)+'</td><td>'+fmt(x.count)+'</td><td>'+money(scheduled)+'</td><td>'+formatPersianDate(lastInstallmentDate(x))+'</td><td>'+(settle?money(settle):"ثبت نشده")+'</td><td>'+(diff===null?"—":(diff>=0?"صرفه‌جویی ":"هزینه بیشتر ")+money(Math.abs(diff)))+'</td></tr>';}).join(""):'<tr><td colspan="7" class="muted">هنوز قسطی ثبت نشده است.</td></tr>';
 const assetRows=data.entries.filter(x=>x.type==="asset");
 $("dashboardAssetsTable").innerHTML=assetRows.length?assetRows.map(x=>'<tr><td>'+esc(x.category)+'</td><td>'+esc(x.name)+'</td><td>'+money(x.amount)+'</td></tr>').join(""):'<tr><td colspan="3" class="muted">هنوز دارایی ثبت نشده است.</td></tr>';
 $("dashboardAssetsSum").textContent=money(assets);
 const max=Math.max(assets,debts,1);$("assetsBar").style.width=(assets/max*100)+"%";$("debtsBar").style.width=(debts/max*100)+"%";
 $("entriesTable").innerHTML=data.entries.length?data.entries.map((x,i)=>'<tr><td>'+(x.type==="asset"?"دارایی":"بدهی")+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.name)+'</td><td>'+fmt(x.amount)+'</td><td><button class="danger" data-del-entry="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="5" class="muted">هنوز موردی ثبت نشده است.</td></tr>';
 $("loansTable").innerHTML=data.loans.length?data.loans.map((x,i)=>{const scheduled=Number(x.payment||0)*Number(x.count||0),settle=Number(x.settlementValue||0),diff=settle?scheduled-settle:null;return '<tr><td>'+esc(x.name)+'</td><td>'+fmt(x.payment)+'</td><td>'+fmt(x.count)+'</td><td>'+fmt(scheduled)+'</td><td>'+formatPersianDate(x.date)+'</td><td>'+formatPersianDate(lastInstallmentDate(x))+'</td><td>'+(settle?fmt(settle):"ثبت نشده")+'</td><td>'+(diff===null?"—":(diff>=0?"صرفه‌جویی ":"هزینه بیشتر ")+fmt(Math.abs(diff)))+'</td><td><button class="danger" data-del-loan="'+i+'">حذف</button></td></tr>';}).join(""):'<tr><td colspan="9" class="muted">قسطی ثبت نشده است.</td></tr>';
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
 $("loanForm").addEventListener("submit",e=>{e.preventDefault();data.loans.push({name:$("loanName").value.trim(),payment:Number($("loanPayment").value)||0,count:Number($("loanCount").value)||0,date:$("loanDate").value,principal:Number($("loanPrincipal")?.value)||0,settlementValue:Number($("loanSettlement")?.value)||0,settlementDate:$("loanSettlementDate")?.value||""});e.target.reset();save();});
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

/* افزونه هزینه‌ها، خودرو، تورم اینترنتی و آب‌وهوا */
const extraExpenseCats=["خوراک و مواد غذایی","مسکن و قبوض","درمان و بهداشت","حمل‌ونقل عمومی","آموزش","پوشاک","تفریح و سفر","ارتباطات","خدمات و تعمیرات منزل","خرید و کالا","سایر هزینه‌ها"];
const extraVehicleCats=["بیمه شخص ثالث","بیمه بدنه","عوارض جاده‌ای و آزادراه","عوارض سالانه و شهرداری","معاینه فنی","تعمیرات موتور","تعمیرات گیربکس و انتقال قدرت","تعمیرات برق و باتری","لاستیک و جلوبندی","ترمز و ایمنی","بدنه و رنگ","سرویس دوره‌ای و روغن","قطعات و لوازم","کارواش و نظافت","سایر هزینه‌های خودرو"];
function extraDate(v){if(!v)return "ثبت نشده";const d=new Date(v+"T12:00:00");return Number.isNaN(d.getTime())?esc(v):new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"medium"}).format(d);}
function extraMonth(v){const d=new Date((v||"")+"T12:00:00");return Number.isNaN(d.getTime())?"":new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Tehran",year:"numeric",month:"2-digit"}).format(d);}
function extraMonthSum(){const m=extraMonth(new Date().toISOString().slice(0,10));return [...data.expenses,...data.fuelLogs,...data.vehicleCosts].filter(x=>extraMonth(x.date)===m).reduce((s,x)=>s+Number(x.amount||0),0);}
function buildExtraUI(){
 const dash=$("dashboard"),personal=$("personal"),markets=$("markets");
 if(dash&&!$("weatherPanel")){
  const p=document.createElement("article");p.id="weatherPanel";p.className="panel";
  p.innerHTML='<div class="panel-head"><h2>آب‌وهوا و کیفیت هوا · تهران</h2><button class="secondary" id="weatherRefresh" type="button">به‌روزرسانی</button></div><div id="weatherSummary" class="weather-grid"><p class="muted">در حال دریافت داده‌ها…</p></div><small id="weatherUpdated" class="muted"></small>';
  const top=dash.querySelector(".grid.four");if(top)top.after(p);else dash.prepend(p);
  const k=document.createElement("div");k.className="grid four";k.id="expenseKpis";
  k.innerHTML='<article class="metric"><span>هزینه ثبت‌شده ماه جاری</span><strong id="recordedExpenseKpi">۰</strong><small>عمومی + خودرو</small></article><article class="metric"><span>هزینه خودرو ماه جاری</span><strong id="vehicleExpenseKpi">۰</strong><small>سوخت و جانبی</small></article><article class="metric"><span>تعداد ثبت هزینه‌ها</span><strong id="expenseCountKpi">۰</strong><small>همه دوره‌ها</small></article><article class="metric"><span>سوخت مصرفی ماه جاری</span><strong id="fuelLitersKpi">۰</strong><small>لیتر</small></article>';
  p.after(k);
 }
 if(personal&&!$("expenseTools")){
  const w=document.createElement("div");w.id="expenseTools";
  w.innerHTML=[
  '<article class="panel"><h2>ثبت هزینه‌های عمومی</h2><form id="expenseForm" class="form-grid four">',
  '<label>دسته هزینه<select id="expenseCategory">',extraExpenseCats.map(x=>'<option>'+x+'</option>').join(""),'</select></label>',
  '<label>شرح هزینه<input id="expenseName" required maxlength="80"></label><label>مبلغ (تومان)<input id="expenseAmount" type="number" min="0" required></label><label>تاریخ پرداخت<input id="expenseDate" type="date" required></label><button class="primary" type="submit">ثبت هزینه</button></form>',
  '<div class="table-wrap"><table><thead><tr><th>تاریخ</th><th>دسته</th><th>شرح</th><th>مبلغ</th><th></th></tr></thead><tbody id="expensesTable"></tbody></table></div></article>',
  '<article class="panel"><h2>سوخت‌گیری و کارکرد خودرو</h2><form id="fuelForm" class="form-grid four">',
  '<label>تاریخ شارژ بنزین<input id="fuelDate" type="date" required></label><label>تعداد لیتر<input id="fuelLiters" type="number" min="0.01" step="0.01" required></label><label>هزینه سوخت (تومان)<input id="fuelAmount" type="number" min="0" required></label><label>کیلومترشمار خودرو<input id="fuelOdometer" type="number" min="0" required></label><button class="primary" type="submit">ثبت سوخت‌گیری</button></form>',
  '<div class="table-wrap"><table><thead><tr><th>تاریخ</th><th>لیتر</th><th>هزینه</th><th>کیلومترشمار</th><th>فاصله از ثبت قبلی</th><th></th></tr></thead><tbody id="fuelTable"></tbody></table></div></article>',
  '<article class="panel"><h2>بیمه، عوارض و تعمیرات خودرو</h2><form id="vehicleCostForm" class="form-grid four">',
  '<label>دسته تخصصی<select id="vehicleCostCategory">',extraVehicleCats.map(x=>'<option>'+x+'</option>').join(""),'</select></label><label>شرح / محل خدمت<input id="vehicleCostName" required maxlength="80"></label><label>مبلغ (تومان)<input id="vehicleCostAmount" type="number" min="0" required></label><label>تاریخ پرداخت<input id="vehicleCostDate" type="date" required></label><button class="primary" type="submit">ثبت هزینه خودرو</button></form>',
  '<div class="table-wrap"><table><thead><tr><th>تاریخ</th><th>دسته تخصصی</th><th>شرح</th><th>مبلغ</th><th></th></tr></thead><tbody id="vehicleCostsTable"></tbody></table></div></article>'
  ].join("");
  const loan=personal.querySelector("#loanForm")?.closest(".panel");if(loan)personal.insertBefore(w,loan);else personal.append(w);
 }
 if(markets&&!$("cpiAutoPanel")){
  const p=document.createElement("article");p.id="cpiAutoPanel";p.className="panel";
  p.innerHTML='<div class="panel-head"><h2>تاریخچه تورم ماهانه از اینترنت</h2><button class="secondary" id="cpiRefresh" type="button">دریافت داده تورم</button></div><p id="cpiStatus" class="note">داده با منبع و تاریخ آخرین نسخه نمایش داده می‌شود؛ داده قدیمی به‌عنوان نرخ جاری معرفی نخواهد شد.</p><div id="cpiKpis" class="grid four"></div><div class="table-wrap"><table><thead><tr><th>ماه شمسی</th><th>تورم ماهانه</th><th>تورم نقطه‌ای</th><th>تورم سالانه میانگین ۱۲ماهه</th><th>شاخص قیمت</th></tr></thead><tbody id="cpiTable"></tbody></table></div>';
  markets.prepend(p);
 }
 const lf=$("loanForm");
 if(lf&&!$("loanSettlement")){
  const a=document.createElement("label");a.innerHTML='اصل بدهی / مبلغ قرارداد (تومان)<input id="loanPrincipal" type="number" min="0" placeholder="اختیاری">';
  const b=document.createElement("label");b.innerHTML='مبلغ تسویه امروز (تومان)<input id="loanSettlement" type="number" min="0" placeholder="اختیاری">';
  const c=document.createElement("label");c.innerHTML='تاریخ اعتبار مبلغ تسویه<input id="loanSettlementDate" type="date">';
  const btn=lf.querySelector("button");lf.insertBefore(a,btn);lf.insertBefore(b,btn);lf.insertBefore(c,btn);
  const th=lf.parentElement.querySelector("#loansTable")?.closest("table")?.querySelector("thead tr");
  if(th&&!th.dataset.settlement){th.insertAdjacentHTML("beforeend","<th>مبلغ تسویه</th><th>صرفه تسویه</th>");th.dataset.settlement="1";}
 }
 ["expenseDate","fuelDate","vehicleCostDate"].forEach(id=>{if($(id)&&!$(id).value)$(id).value=new Date().toISOString().slice(0,10);});
}
function renderExtra(){
 if(!$("expenseTools"))return;
 const exp=data.expenses||[],fuel=data.fuelLogs||[],vc=data.vehicleCosts||[];
 const month=extraMonth(new Date().toISOString().slice(0,10));
 const general=exp.filter(x=>extraMonth(x.date)===month).reduce((s,x)=>s+Number(x.amount||0),0);
 const fuelNow=fuel.filter(x=>extraMonth(x.date)===month);
 const car= fuelNow.reduce((s,x)=>s+Number(x.amount||0),0)+vc.filter(x=>extraMonth(x.date)===month).reduce((s,x)=>s+Number(x.amount||0),0);
 const all=exp.reduce((s,x)=>s+Number(x.amount||0),0)+fuel.reduce((s,x)=>s+Number(x.amount||0),0)+vc.reduce((s,x)=>s+Number(x.amount||0),0);
 if($("recordedExpenseKpi"))$("recordedExpenseKpi").textContent=money(general+car);
 if($("vehicleExpenseKpi"))$("vehicleExpenseKpi").textContent=money(car);
 if($("expenseCountKpi"))$("expenseCountKpi").textContent=fmt(exp.length+fuel.length+vc.length);
 if($("fuelLitersKpi"))$("fuelLitersKpi").textContent=fmt(fuelNow.reduce((s,x)=>s+Number(x.liters||0),0));
 if($("cashKpi"))$("cashKpi").textContent=fmt(Number(data.income||0)-Number(data.expense||0)-general-car);
 if($("expensesTable"))$("expensesTable").innerHTML=exp.length?exp.map((x,i)=>'<tr><td>'+extraDate(x.date)+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.name)+'</td><td>'+fmt(x.amount)+'</td><td><button class="danger" data-extra-del-exp="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="5" class="muted">هزینه‌ای ثبت نشده است.</td></tr>';
 const ordered=fuel.map((x,i)=>({...x,_i:i})).sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 if($("fuelTable"))$("fuelTable").innerHTML=ordered.length?ordered.slice().reverse().map(x=>{const ix=ordered.findIndex(y=>y._i===x._i),prev=ordered[ix-1],km=prev?Number(x.odometer)-Number(prev.odometer):null;return '<tr><td>'+extraDate(x.date)+'</td><td>'+fmt(x.liters)+'</td><td>'+fmt(x.amount)+'</td><td>'+fmt(x.odometer)+'</td><td>'+(km===null?"—":fmt(km)+" km")+'</td><td><button class="danger" data-extra-del-fuel="'+x._i+'">حذف</button></td></tr>';}).join(""):'<tr><td colspan="6" class="muted">سوخت‌گیری ثبت نشده است.</td></tr>';
 if($("vehicleCostsTable"))$("vehicleCostsTable").innerHTML=vc.length?vc.map((x,i)=>'<tr><td>'+extraDate(x.date)+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.name)+'</td><td>'+fmt(x.amount)+'</td><td><button class="danger" data-extra-del-vc="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="5" class="muted">هزینه جانبی خودرو ثبت نشده است.</td></tr>';
 renderExtraWeather();renderExtraCpi();
}
function renderExtraWeather(){
 const box=$("weatherSummary");if(!box)return;const w=data.weather||{};
 if(!w.current){box.innerHTML='<p class="muted">داده هواشناسی در دسترس نیست.</p>';return;}
 const c=w.current,d=w.daily||{},air=w.air?.current||{};
 const card=(title,vals)=>'<div class="weather-day"><b>'+title+'</b>'+vals.map(v=>'<div class="weather-item"><small>'+v[0]+'</small><strong>'+v[1]+'</strong></div>').join("")+'</div>';
 box.innerHTML=card("امروز",[["دما",fmt(c.temperature_2m)+"°"],["حس‌شده",fmt(c.apparent_temperature)+"°"],["بیشینه / کمینه",fmt(d.temperature_2m_max?.[0])+"° / "+fmt(d.temperature_2m_min?.[0])+"°"],["احتمال بارش",fmt(d.precipitation_probability_max?.[0])+"٪"]])+card("فردا",[["بیشینه / کمینه",fmt(d.temperature_2m_max?.[1])+"° / "+fmt(d.temperature_2m_min?.[1])+"°"],["احتمال بارش",fmt(d.precipitation_probability_max?.[1])+"٪"],["باد",fmt(c.wind_speed_10m)+" km/h"],["رطوبت",fmt(c.relative_humidity_2m)+"٪"]])+card("کیفیت هوا",[["AQI آمریکا",air.us_aqi??"—"],["PM2.5",air.pm2_5??"—"],["PM10",air.pm10??"—"],["ازن",air.ozone??"—"]]);
 if($("weatherUpdated"))$("weatherUpdated").textContent="آخرین دریافت: "+new Date(w.updatedAt).toLocaleString("fa-IR")+" · پیش‌بینی مدل، نه اندازه‌گیری ایستگاه محلی";
}
async function refreshExtraWeather(){
 const b=$("weatherRefresh");if(b){b.disabled=true;b.textContent="در حال دریافت…";}
 try{
  const lat=35.6892,lon=51.3890;
  const u="https://api.open-meteo.com/v1/forecast?latitude="+lat+"&longitude="+lon+"&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&timezone=Asia%2FTehran&forecast_days=2";
  const aq="https://air-quality-api.open-meteo.com/v1/air-quality?latitude="+lat+"&longitude="+lon+"&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide,sulphur_dioxide,carbon_monoxide&timezone=Asia%2FTehran";
  const pair=await Promise.all([fetchJSON(u),fetchJSON(aq)]);
  data.weather={current:pair[0].current,daily:pair[0].daily,air:pair[1],updatedAt:new Date().toISOString(),source:"Open-Meteo"};
  await persistVault();renderExtraWeather();
 }catch(e){if($("weatherSummary"))$("weatherSummary").innerHTML='<p class="muted">دریافت هواشناسی ناموفق بود؛ داده ذخیره‌شده حفظ شد.</p>';}
 finally{if(b){b.disabled=false;b.textContent="به‌روزرسانی";}}
}
async function refreshExtraCpi(){
 const b=$("cpiRefresh");if(b){b.disabled=true;b.textContent="در حال دریافت…";}
 try{
  const root="https://datasets-server.huggingface.co/rows?dataset=Farmaanaa%2Firan_cpi_statistical_center&config=mart&split=train&length=100&offset=";
  let all=[];for(const off of [0,100,200]){const p=await fetchJSON(root+off);const rows=p.rows||[];all=all.concat(rows.map(x=>x.row||x));if(rows.length<100)break;}
  const rows=all.filter(x=>String(x.freq)==="M"&&String(x.source_id)==="sci").sort((a,b)=>String(a.period).localeCompare(String(b.period)));
  if(!rows.length)throw Error("No CPI rows");
  data.cpiSeries=rows.map(x=>({period:x.period,monthly:x.inflation_mom,point:x.inflation_yoy,annual:x.inflation_annual,index:x.cpi_index,vintage:x.vintage}));
  data.cpiMeta={source:"Farmaanaa · داده منتسب به مرکز آمار ایران",vintage:rows[rows.length-1].vintage||"",fetchedAt:new Date().toISOString()};
  await persistVault();renderExtraCpi();
 }catch(e){if($("cpiStatus"))$("cpiStatus").textContent="دریافت شاخص تورم ناموفق بود؛ داده قبلی حفظ شد. منبع جایگزین یا ورود دستی لازم است.";}
 finally{if(b){b.disabled=false;b.textContent="دریافت داده تورم";}}
}
function renderExtraCpi(){
 const rows=(data.cpiSeries||[]).slice().sort((a,b)=>String(a.period).localeCompare(String(b.period)));if(!rows.length)return;
 const x=rows[rows.length-1],v=data.cpiMeta?.vintage||x.vintage||"",nowJ=new Intl.DateTimeFormat("en-CA-u-ca-persian",{year:"numeric",month:"2-digit",timeZone:"Asia/Tehran"}).format(new Date()),parts=nowJ.split("-"),vp=String(v).slice(0,7).split("-"),ageMonths=(Number(parts[0])-Number(vp[0]))*12+(Number(parts[1])-Number(vp[1])),stale=Number.isFinite(ageMonths)&&ageMonths>2;
 if($("cpiStatus"))$("cpiStatus").textContent="منبع: "+(data.cpiMeta?.source||"مجموعه داده بازنشرشده")+" · آخرین دوره: "+x.period+" · نسخه داده: "+v+" · "+(stale?"داده بیش از ۶۰ روز قدیمی است؛ نرخ جاری تلقی نشود.":"تازگی داده در محدوده قابل قبول است.");
 if($("cpiKpis"))$("cpiKpis").innerHTML=[["تورم ماهانه",x.monthly],["تورم نقطه‌ای",x.point],["تورم سالانه ۱۲ماهه",x.annual]].map(a=>'<article class="metric"><span>'+a[0]+'</span><strong>'+(a[1]==null?"—":fmt(a[1])+"٪")+'</strong><small>'+x.period+'</small></article>').join("");
 if($("cpiTable"))$("cpiTable").innerHTML=rows.slice(-24).reverse().map(a=>'<tr><td>'+esc(a.period)+'</td><td>'+(a.monthly==null?"—":fmt(a.monthly)+"٪")+'</td><td>'+(a.point==null?"—":fmt(a.point)+"٪")+'</td><td>'+(a.annual==null?"—":fmt(a.annual)+"٪")+'</td><td>'+(a.index==null?"—":fmt(a.index))+'</td></tr>').join("");
}
function updateExtraClock(){if($("today"))$("today").textContent=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"full",timeStyle:"medium",timeZone:"Asia/Tehran"}).format(new Date());}
const baseExtraRender=render;
render=function(){baseExtraRender();try{renderExtra();}catch(e){console.error(e);}};
const baseExtraInit=init;
init=function(){
 baseExtraInit();buildExtraUI();renderExtra();
 $("expenseForm")?.addEventListener("submit",e=>{e.preventDefault();data.expenses.push({category:$("expenseCategory").value,name:$("expenseName").value.trim(),amount:Number($("expenseAmount").value)||0,date:$("expenseDate").value});e.target.reset();$("expenseDate").value=new Date().toISOString().slice(0,10);save();});
 $("fuelForm")?.addEventListener("submit",e=>{e.preventDefault();data.fuelLogs.push({date:$("fuelDate").value,liters:Number($("fuelLiters").value)||0,amount:Number($("fuelAmount").value)||0,odometer:Number($("fuelOdometer").value)||0});e.target.reset();$("fuelDate").value=new Date().toISOString().slice(0,10);save();});
 $("vehicleCostForm")?.addEventListener("submit",e=>{e.preventDefault();data.vehicleCosts.push({category:$("vehicleCostCategory").value,name:$("vehicleCostName").value.trim(),amount:Number($("vehicleCostAmount").value)||0,date:$("vehicleCostDate").value});e.target.reset();$("vehicleCostDate").value=new Date().toISOString().slice(0,10);save();});
 $("weatherRefresh")?.addEventListener("click",refreshExtraWeather);$("cpiRefresh")?.addEventListener("click",refreshExtraCpi);
 document.addEventListener("click",e=>{if(e.target.dataset.extraDelExp!==undefined){data.expenses.splice(Number(e.target.dataset.extraDelExp),1);save();}if(e.target.dataset.extraDelFuel!==undefined){data.fuelLogs.splice(Number(e.target.dataset.extraDelFuel),1);save();}if(e.target.dataset.extraDelVc!==undefined){data.vehicleCosts.splice(Number(e.target.dataset.extraDelVc),1);save();}});
 updateExtraClock();setInterval(updateExtraClock,1000);
 if(!data.weather?.updatedAt||Date.now()-Date.parse(data.weather.updatedAt)>1800000)refreshExtraWeather();
 if(!data.cpiSeries?.length||Date.now()-Date.parse(data.cpiMeta?.fetchedAt||0)>604800000)refreshExtraCpi();
};
