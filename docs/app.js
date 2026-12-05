const $=id=>document.getElementById(id);
const groups=["خوراکی‌ها و آشامیدنی‌ها","دخانیات","پوشاک و کفش","مسکن، آب، برق، گاز و سوخت","اثاث و لوازم خانگی","بهداشت، درمان و دارو","حمل‌ونقل","ارتباطات","تفریح، فرهنگ و گردشگری","آموزش","رستوران و هتل","کالاها و خدمات متفرقه"];
const cats={asset:["املاک و مستغلات","خودرو و وسایل نقلیه","طلا و فلزات گران‌بها","ارزهای خارجی","سهام و سرمایه‌گذاری","نقدینگی و سپرده‌ها","اندوخته بیمه‌ای قابل بازخرید","مطالبات و طلب‌ها","سهم کسب‌وکار و تجهیزات","موجودی کالا","دارایی دیجیتال","سایر دارایی‌ها"],debt:["وام بانکی","وام مسکن یا خودرو","خرید اقساطی","بدهی به اشخاص","بدهی تجاری","مالیات و تعهدات","سایر بدهی‌ها"]};
const defaults={income:130000000,expense:0,entries:[],loans:[],rates:{},inflation:{}};
let data={...defaults,...JSON.parse(localStorage.getItem("rasdgar-power-v1")||"{}")};
const fmt=n=>Number(n||0).toLocaleString("fa-IR",{maximumFractionDigits:2});
const money=n=>fmt(Math.round(n))+" تومان";
const save=()=>{localStorage.setItem("rasdgar-power-v1",JSON.stringify(data));render()};
function render(){
$("incomeKpi").textContent=fmt(data.income);$("expenseKpi").textContent=fmt(data.expense);
const assets=data.entries.filter(x=>x.type==="asset").reduce((s,x)=>s+x.amount,0),debts=data.entries.filter(x=>x.type==="debt").reduce((s,x)=>s+x.amount,0);
$("assetsTotal").textContent=money(assets);$("debtsTotal").textContent=money(debts);$("netKpi").textContent=fmt(assets-debts);
$("cashKpi").textContent=fmt(data.income-data.expense);$("installmentsTotal").textContent=money(data.loans.reduce((s,x)=>s+x.payment,0));
const max=Math.max(assets,debts,1);$("assetsBar").style.width=(assets/max*100)+"%";$("debtsBar").style.width=(debts/max*100)+"%";
$("entriesTable").innerHTML=data.entries.length?data.entries.map((x,i)=>'<tr><td>'+ (x.type==="asset"?"دارایی":"بدهی")+'</td><td>'+x.category+'</td><td>'+esc(x.name)+'</td><td>'+fmt(x.amount)+'</td><td><button class="danger" data-del-entry="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="5" class="muted">هنوز موردی ثبت نشده است.</td></tr>';
$("loansTable").innerHTML=data.loans.length?data.loans.map((x,i)=>'<tr><td>'+esc(x.name)+'</td><td>'+fmt(x.payment)+'</td><td>'+fmt(x.count)+'</td><td>'+fmt(x.payment*x.count)+'</td><td>'+(x.date||"—")+'</td><td><button class="danger" data-del-loan="'+i+'">حذف</button></td></tr>').join(""):'<tr><td colspan="6" class="muted">قسطی ثبت نشده است.</td></tr>';
for(const [id,key] of [["usdRate","usd"],["chfRate","chf"],["goldRate","gold"],["oilRate","oil"]])$(id).textContent=data.rates[key]?fmt(data.rates[key])+(key==="oil"?" دلار":" تومان"):"ثبت نشده";
$("lastUpdated").textContent=data.rates.date||"ثبت نشده";$("ratesStatus").textContent=data.rates.date?"مرجع: "+data.rates.date:"نرخ ثبت نشده";
const conversions=[];if(data.rates.gold)conversions.push(["معادل گرم طلای ۱۸ عیار",fmt(data.income/data.rates.gold)+" گرم"]);if(data.rates.usd)conversions.push(["معادل دلار آمریکا",fmt(data.income/data.rates.usd)+" دلار"]);if(data.rates.chf)conversions.push(["معادل فرانک سوئیس",fmt(data.income/data.rates.chf)+" فرانک"]);if(data.rates.usd&&data.rates.oil)conversions.push(["معادل بشکه نفت برنت",fmt((data.income/data.rates.usd)/data.rates.oil)+" بشکه"]);
$("purchasingPower").innerHTML=conversions.length?conversions.map(x=>'<div class="conversion-list"><div><span>'+x[0]+'</span><b>'+x[1]+'</b></div></div>').join(""):'<p class="muted">برای محاسبه، نرخ‌های مرجع را وارد کنید.</p>';
$("conversions").innerHTML=conversions.length?conversions.map(x=>'<div><span>'+x[0]+'</span><b>'+x[1]+'</b></div>').join(""):'<p class="muted">نرخ مرجع ثبت نشده است.</p>';
const inf=[["تورم ماهانه",data.inflation.monthly],["تورم نقطه‌به‌نقطه",data.inflation.point],["تورم سالانه",data.inflation.annual]];
$("inflationSummary").innerHTML=inf.some(x=>x[1]!==undefined&&x[1]!=="")?inf.filter(x=>x[1]!==undefined&&x[1]!=="").map(x=>'<div><span>'+x[0]+'</span><b>'+fmt(x[1])+'٪</b></div>').join(""):'<p class="muted">داده رسمی هنوز وارد نشده است.</p>';
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function fillCategories(){const type=$("entryType").value;$("entryCategory").innerHTML=cats[type].map(x=>'<option>'+x+'</option>').join("")}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".tab,.page").forEach(x=>x.classList.remove("active"));b.classList.add("active");$(b.dataset.tab).classList.add("active")}));
document.querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>document.querySelector('[data-tab="'+b.dataset.go+'"]').click()));
$("cashForm").addEventListener("submit",e=>{e.preventDefault();data.income=Number($("incomeInput").value)||0;data.expense=Number($("expenseInput").value)||0;save()});
$("entryType").addEventListener("change",fillCategories);fillCategories();
$("assetForm").addEventListener("submit",e=>{e.preventDefault();data.entries.push({type:$("entryType").value,category:$("entryCategory").value,name:$("entryName").value.trim(),amount:Number($("entryAmount").value)||0});e.target.reset();fillCategories();save()});
$("loanForm").addEventListener("submit",e=>{e.preventDefault();data.loans.push({name:$("loanName").value.trim(),payment:Number($("loanPayment").value)||0,count:Number($("loanCount").value)||0,date:$("loanDate").value});e.target.reset();save()});
document.addEventListener("click",e=>{if(e.target.dataset.delEntry!==undefined){data.entries.splice(Number(e.target.dataset.delEntry),1);save()}if(e.target.dataset.delLoan!==undefined){data.loans.splice(Number(e.target.dataset.delLoan),1);save()}});
$("clearEntries").addEventListener("click",()=>{if(confirm("همه دارایی‌ها و بدهی‌های ثبت‌شده حذف شوند؟")){data.entries=[];save()}});
$("ratesForm").addEventListener("submit",e=>{e.preventDefault();data.rates={usd:Number($("usdInput").value)||0,chf:Number($("chfInput").value)||0,gold:Number($("goldInput").value)||0,oil:Number($("oilInput").value)||0,date:$("rateDate").value};data.inflation={monthly:$("cpiMonthly").value,point:$("cpiPoint").value,annual:$("cpiAnnual").value};save()});
$("exportBtn").addEventListener("click",()=>{const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="rasdgar-power-backup.json";a.click();URL.revokeObjectURL(a.href)});
$("importFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{const d=JSON.parse(await f.text());if(!d||!Array.isArray(d.entries)||!Array.isArray(d.loans))throw Error();data={...defaults,...d};save();alert("پشتیبان بازیابی شد.")}catch{alert("فایل پشتیبان معتبر نیست.")}e.target.value=""});
const date=new Intl.DateTimeFormat("fa-IR-u-ca-persian",{dateStyle:"full"});$("today").textContent=date.format(new Date());
$("incomeInput").value=data.income;$("expenseInput").value=data.expense;
$("usdInput").value=data.rates.usd||"";$("chfInput").value=data.rates.chf||"";$("goldInput").value=data.rates.gold||"";$("oilInput").value=data.rates.oil||"";$("rateDate").value=data.rates.date||"";
$("cpiMonthly").value=data.inflation.monthly||"";$("cpiPoint").value=data.inflation.point||"";$("cpiAnnual").value=data.inflation.annual||"";
$("groupsTable").innerHTML=groups.map(g=>'<tr><td>'+g+'</td><td>—</td><td>—</td><td>—</td></tr>').join("");
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").then(()=>$("offlineStatus").textContent="فعال").catch(()=>$("offlineStatus").textContent="غیرفعال");else $("offlineStatus").textContent="پشتیبانی نمی‌شود";
let installPrompt;$("installBtn").hidden=true;window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("installBtn").hidden=false});$("installBtn").addEventListener("click",async()=>{if(installPrompt){installPrompt.prompt();installPrompt=null;$("installBtn").hidden=true}});
render();