/* Premium UI controller + payoff math (client-only) */
const STORAGE_KEY = "dp_premium_v1";
const defaultState = {
  currency: "USD",
  method: "snowball",
  extra: 200,
  debts: [
    { id: 1, name: "Credit Card", type: "credit-card", balance: 18300, rate: 22.9, min: 320 },
    { id: 2, name: "Car Loan", type: "auto-loan", balance: 20500, rate: 7.2, min: 410 },
    { id: 3, name: "Student Loan", type: "student-loan", balance: 6500, rate: 5.1, min: 95 },
  ],
  ui: { page: "dashboard", theme: "dark" }
};
function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return structuredClone(defaultState);
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      ui: { ...structuredClone(defaultState.ui), ...(parsed.ui || {}) },
      debts: Array.isArray(parsed.debts) ? parsed.debts : structuredClone(defaultState.debts),
    };
  }catch(e){ return structuredClone(defaultState); }
}
function saveState(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
let state = loadState();
const $ = (s)=>document.querySelector(s);
const $all = (s)=>Array.from(document.querySelectorAll(s));
const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
function fmtMoney(n){
  const cur = state.currency || "USD";
  const locale = cur === "KES" ? "en-KE" : "en-US";
  try{ return new Intl.NumberFormat(locale,{style:"currency",currency:cur,maximumFractionDigits:0}).format(n); }
  catch{ return (cur==="KES"?"KSh ":"$")+Math.round(n).toLocaleString(); }
}
function fmtMonthYear(d){ return d.toLocaleDateString("en-US",{month:"short",year:"numeric"}); }
function escapeHtml(s){
  return String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;");
}
function prettyType(t){
  const map={ "credit-card":"Credit Card","student-loan":"Student Loan","auto-loan":"Auto Loan","mortgage":"Mortgage","personal-loan":"Personal Loan","medical":"Medical","other":"Other" };
  return map[t]||"Other";
}
function calcPayoff(debts, extra, method){
  const sorted = debts.filter(d=>d.balance>0).slice().sort((a,b)=>{
    if(method==="avalanche") return (b.rate-a.rate)||(a.balance-b.balance);
    return (a.balance-b.balance)||(b.rate-a.rate);
  });
  if(sorted.length===0) return {months:0,totalInt:0,debtFreeDate:new Date(),dates:{}};
  const balances={}; sorted.forEach(d=>balances[d.id]=Number(d.balance)||0);
  let months=0, totalInt=0, extraPay=Number(extra)||0; const dates={};
  while(Object.values(balances).some(b=>b>0) && months<600){
    months++;
    sorted.forEach(d=>{ if(balances[d.id]>0){ const i=(balances[d.id]*(d.rate/100))/12; balances[d.id]+=i; totalInt+=i; }});
    sorted.forEach(d=>{ if(balances[d.id]>0){ const pay=Math.min(d.min,balances[d.id]); balances[d.id]-=pay; if(balances[d.id]<=0.01){balances[d.id]=0; dates[d.id]=months;} }});
    const target = sorted.find(d=>balances[d.id]>0);
    if(target){
      const pay=Math.min(extraPay,balances[target.id]); balances[target.id]-=pay;
      if(balances[target.id]<=0.01){balances[target.id]=0; dates[target.id]=months; extraPay += target.min;}
    }
  }
  const debtFreeDate=new Date(); debtFreeDate.setMonth(debtFreeDate.getMonth()+months);
  return {months,totalInt,debtFreeDate,dates};
}
function toast(title, sub=""){
  const wrap=$("#toasts"); const el=document.createElement("div");
  el.className="toast card";
  el.innerHTML=`<div class="toastTitle">${escapeHtml(title)}</div>${sub?`<div class="toastSub">${escapeHtml(sub)}</div>`:""}`;
  wrap.appendChild(el);
  setTimeout(()=>{el.style.opacity="0"; el.style.transform="translateY(4px)";},2400);
  setTimeout(()=>el.remove(),2800);
}
function applyTheme(theme){
  state.ui.theme=theme; document.documentElement.setAttribute("data-theme", theme); saveState();
  $all(".segBtn").forEach(b=>b.classList.toggle("active", b.dataset.theme===theme));
}
function toggleTheme(){ applyTheme(state.ui.theme==="dark"?"light":"dark"); toast("Theme updated",`Now using ${state.ui.theme}`); }
function setPage(page){
  state.ui.page=page; saveState();
  $all(".navItem").forEach(b=>b.classList.toggle("active", b.dataset.page===page));
  $all(".page").forEach(p=>p.classList.toggle("active", p.dataset.page===page));
  closeCmdk();
}
function wireNav(){
  $("#navList").addEventListener("click",(e)=>{
    const btn=e.target.closest(".navItem"); if(!btn||!btn.dataset.page) return; setPage(btn.dataset.page);
  });
  $all("[data-nav]").forEach(el=>el.addEventListener("click",()=>setPage(el.dataset.nav)));
}
const commands=[
  {label:"Go to Dashboard", action:()=>setPage("dashboard")},
  {label:"Go to Planning", action:()=>setPage("planning")},
  {label:"Go to Timeline", action:()=>setPage("timeline")},
  {label:"Go to Analytics", action:()=>setPage("analytics")},
  {label:"Go to Insights", action:()=>setPage("insights")},
  {label:"Toggle theme", action:()=>toggleTheme()},
  {label:"Add a debt", action:()=>{setPage("planning"); openDebtEditor();}},
  {label:"Reset demo", action:()=>resetDemo()},
];
function openCmdk(){ $("#cmdBackdrop").hidden=false; $("#cmdModal").hidden=false; $("#cmdInput").value=""; renderCmdList(commands); $("#cmdInput").focus(); }
function closeCmdk(){ $("#cmdBackdrop").hidden=true; $("#cmdModal").hidden=true; }
function renderCmdList(list){
  const box=$("#cmdList"); box.innerHTML="";
  list.forEach(c=>{
    const item=document.createElement("div");
    item.className="cmdItem";
    item.innerHTML=`<span>${escapeHtml(c.label)}</span><span class="muted small">Enter</span>`;
    item.onclick=()=>{c.action(); closeCmdk(); toast("Done", c.label);};
    box.appendChild(item);
  });
}
function openSettings(){ $("#drawerBackdrop").hidden=false; $("#settingsDrawer").hidden=false; $("#currencySelect").value=state.currency; }
function closeSettings(){ $("#drawerBackdrop").hidden=true; $("#settingsDrawer").hidden=true; }
function nextDebtId(){ return (state.debts.reduce((m,d)=>Math.max(m,d.id),0)||0)+1; }
function openDebtEditor(seed){
  const name=prompt("Debt name:", seed?.name ?? "New debt"); if(!name) return;
  const type=prompt("Debt type (credit-card, student-loan, auto-loan, mortgage, personal-loan, medical, other):", seed?.type ?? "credit-card") || "other";
  const balance=Number(prompt("Balance:", seed?.balance ?? 0) || 0);
  const rate=Number(prompt("APR %:", seed?.rate ?? 0) || 0);
  const min=Number(prompt("Minimum payment:", seed?.min ?? 0) || 0);
  const debt={ id: seed?.id ?? nextDebtId(), name, type, balance:Math.max(0,balance), rate:Math.max(0,rate), min:Math.max(0,min) };
  state.debts = seed?.id ? state.debts.map(d=>d.id===seed.id?debt:d) : state.debts.concat(debt);
  saveState(); toast(seed?.id?"Debt updated":"Debt added", debt.name); renderAll();
}
function deleteDebt(id){
  const d=state.debts.find(x=>x.id===id);
  state.debts=state.debts.filter(x=>x.id!==id);
  saveState(); toast("Deleted", d?.name||"Debt"); renderAll();
}
function renderStats(calc){
  const totalDebt=state.debts.reduce((s,d)=>s+(Number(d.balance)||0),0);
  $("#statDebtFree").textContent=calc.months?fmtMonthYear(calc.debtFreeDate):"—";
  $("#statInterest").textContent=calc.months?fmtMoney(calc.totalInt):"—";
  $("#statTotalDebt").textContent=totalDebt?fmtMoney(totalDebt):"—";
  $("#statExtra").textContent=fmtMoney(Number(state.extra)||0)+"/mo";
  $("#methodPill").textContent=`Method: ${state.method==="snowball"?"Snowball":"Avalanche"}`;
}
function renderPreview(calc){
  const box=$("#previewList"); box.innerHTML="";
  if(state.debts.length===0){ $("#dashboardCallout").textContent="Add at least one debt to see your payoff timeline."; return; }
  $("#dashboardCallout").textContent=`🎉 Estimated debt‑free in ${calc.months} months. Estimated interest: ${fmtMoney(calc.totalInt)}.`;
  const maxMonths=Math.max(calc.months,1);
  state.debts.slice(0,3).forEach(d=>{
    const payoffMonth=calc.dates[d.id]||maxMonths;
    const pct=clamp((payoffMonth/maxMonths)*100,6,100);
    const hot=(Number(d.rate)||0)>15;
    const row=document.createElement("div");
    row.className="debtCard";
    row.innerHTML=`
      <div><div style="font-weight:900">${escapeHtml(d.name)}</div><div class="muted small">${fmtMoney(d.balance)} • ${Number(d.rate||0).toFixed(1)}% APR</div></div>
      <div><span class="debtChip ${hot?"hot":""}">${hot?"High APR":"On track"}</span></div>
      <div class="mono">${payoffMonth} mo</div>
      <div class="debtProg"><div style="width:${pct.toFixed(0)}%"></div></div>
    `;
    row.style.gridTemplateColumns="1fr 140px 90px 1fr";
    box.appendChild(row);
  });
}
function renderPlanning(calc){
  $("#methodSelect").value=state.method;
  $("#extraInput").value=state.extra;
  $("#debtsCountPill").textContent=`${state.debts.length} debt${state.debts.length===1?"":"s"}`;
  if(state.debts.length===0){
    $("#sumDebtFree").textContent="—"; $("#sumMonths").textContent="—"; $("#sumInterest").textContent="—";
    $("#planningCallout").textContent="Add your debts below to generate your payoff roadmap.";
  }else{
    $("#sumDebtFree").textContent=fmtMonthYear(calc.debtFreeDate);
    $("#sumMonths").textContent=`${calc.months} months`;
    $("#sumInterest").textContent=fmtMoney(calc.totalInt);
    $("#planningCallout").textContent=`Plan updated: ${state.method==="snowball"?"Snowball":"Avalanche"} with ${fmtMoney(state.extra)}/mo extra.`;
  }
  const list=$("#debtList"); list.innerHTML="";
  state.debts.forEach(d=>{
    const hot=(Number(d.rate)||0)>15;
    const payoffMonth=calc.dates[d.id] || (calc.months||1);
    const pct=clamp((payoffMonth/(calc.months||1))*100,6,100);
    const row=document.createElement("div");
    row.className="debtCard";
    row.innerHTML=`
      <div><div style="font-weight:900">${escapeHtml(d.name)}</div><div class="muted small">${fmtMoney(d.balance)} • ${Number(d.rate||0).toFixed(1)}% APR</div></div>
      <div><span class="debtChip ${hot?"hot":""}">${prettyType(d.type)}</span></div>
      <div class="mono">${fmtMoney(d.balance)}</div>
      <div class="mono">${Number(d.rate||0).toFixed(1)}%</div>
      <div class="mono">${fmtMoney(d.min)}</div>
      <div class="debtActions">
        <button class="iconBtn" aria-label="Edit">✎</button>
        <button class="iconBtn" aria-label="Delete">🗑️</button>
      </div>
      <div class="debtProg"><div style="width:${pct.toFixed(0)}%"></div></div>
    `;
    const [editBtn, delBtn]=row.querySelectorAll(".iconBtn");
    editBtn.onclick=()=>openDebtEditor(d);
    delBtn.onclick=()=>{ if(confirm(`Delete "${d.name}"?`)) deleteDebt(d.id); };
    list.appendChild(row);
  });
}
function renderTimeline(calc){
  const track=$("#timelineTrack"); track.innerHTML="";
  if(state.debts.length===0){ track.innerHTML=`<div class="muted">Add debts in Planning to see timeline.</div>`; return; }
  const maxMonths=Math.max(calc.months,1);
  const sorted=state.debts.slice().sort((a,b)=>(calc.dates[a.id]||maxMonths)-(calc.dates[b.id]||maxMonths));
  sorted.forEach((d,idx)=>{
    const m=calc.dates[d.id]||maxMonths; const date=new Date(); date.setMonth(date.getMonth()+m);
    const el=document.createElement("div");
    el.className="milestone "+(idx===0?"done":"");
    el.innerHTML=`<div class="dot"></div><div style="font-weight:900">${escapeHtml(d.name)}</div><div class="muted small">${fmtMonthYear(date)} • ${m} months</div>`;
    track.appendChild(el);
  });
  const final=document.createElement("div");
  final.className="milestone done";
  final.innerHTML=`<div class="dot"></div><div style="font-weight:900">🎉 Freedom</div><div class="muted small">${fmtMonthYear(calc.debtFreeDate)} • ${calc.months} months</div>`;
  track.appendChild(final);
}
function renderAnalytics(){
  const snow=calcPayoff(state.debts, state.extra, "snowball");
  const ava=calcPayoff(state.debts, state.extra, "avalanche");
  $("#cmpSnowMonths").textContent=snow.months?`${snow.months} mo`:"—";
  $("#cmpSnowInt").textContent=snow.months?`${fmtMoney(snow.totalInt)} interest`:"—";
  $("#cmpAvaMonths").textContent=ava.months?`${ava.months} mo`:"—";
  $("#cmpAvaInt").textContent=ava.months?`${fmtMoney(ava.totalInt)} interest`:"—";
  if(state.debts.length){
    const delta=snow.totalInt-ava.totalInt;
    $("#cmpDelta").textContent=`${delta>0?"Avalanche":"Snowball"} saves about ${fmtMoney(Math.abs(delta))} in interest (estimate).`;
  }else $("#cmpDelta").textContent="Add debts to compare.";
  const total=state.debts.length||1;
  const hot=state.debts.filter(d=>Number(d.rate||0)>15).length;
  const pct=hot/total, circumference=276, offset=circumference*(1-pct);
  $("#donutFg").style.strokeDashoffset=String(offset);
  $("#donutTotal").textContent=String(state.debts.length);
}
function renderInsights(){
  const list=$("#insightList"); list.innerHTML="";
  if(state.debts.length===0){ list.innerHTML=`<div class="muted">Add debts in Planning to unlock insights.</div>`; return; }
  const highest=state.debts.slice().sort((a,b)=>(b.rate||0)-(a.rate||0))[0];
  const suggestions=[
    {title:`Attack "${highest.name}" first`, body:`It has your highest APR (${Number(highest.rate).toFixed(1)}%). Switching to Avalanche could reduce interest.`, action:()=>{state.method="avalanche"; saveState(); renderAll(); toast("Method updated","Avalanche applied");}},
    {title:"Add even $50/mo extra", body:"Small increases compound. Bump extra payment slightly and watch the date move up.", action:()=>{state.extra=(Number(state.extra)||0)+50; saveState(); renderAll(); toast("Extra updated", fmtMoney(state.extra)+"/mo");}},
  ];
  suggestions.forEach(s=>{
    const el=document.createElement("div");
    el.className="insight";
    el.innerHTML=`<div class="insightTop"><div style="font-weight:900">💡 ${escapeHtml(s.title)}</div><button class="btn primary">Apply</button></div><div class="muted small" style="margin-top:8px">${escapeHtml(s.body)}</div>`;
    el.querySelector("button").onclick=s.action;
    list.appendChild(el);
  });
  $("#clearDataBtn").onclick=()=>{ if(confirm("Reset app data?")){ localStorage.removeItem(STORAGE_KEY); state=loadState(); applyTheme(state.ui.theme); renderAll(); toast("Reset complete","Demo restored"); } };
}
function renderGoals(){
  const calc=calcPayoff(state.debts, state.extra, state.method);
  const pct = state.debts.length ? clamp(1 - (clamp(calc.months,0,120)/120),0,1) : 0;
  const circumference=276;
  $("#ringFg").style.strokeDashoffset=String(circumference*(1-pct));
  $("#ringPct").textContent=`${Math.round(pct*100)}%`;
  const badges=[
    {n:"First Step",s:"You started the plan."},{n:"Momentum",s:"You added debts."},{n:"Strategist",s:"You compared methods."},
    {n:"Closer",s:"You refined payments."},{n:"Finisher",s:"Freedom date set."},{n:"Consistency",s:"Keep showing up."},
  ];
  const grid=$("#badgeGrid"); grid.innerHTML="";
  badges.forEach(b=>{
    const el=document.createElement("div"); el.className="badgeCard";
    el.innerHTML=`<div style="font-weight:900">🏅 ${escapeHtml(b.n)}</div><div class="muted small" style="margin-top:4px">${escapeHtml(b.s)}</div>`;
    grid.appendChild(el);
  });
}
function renderCalendar(){
  const grid=$("#calendarGrid"); grid.innerHTML="";
  const now=new Date(); const y=now.getFullYear(); const m=now.getMonth();
  const first=new Date(y,m,1); const start=first.getDay(); const days=new Date(y,m+1,0).getDate();
  const totalCells=Math.ceil((start+days)/7)*7;
  for(let i=0;i<totalCells;i++){
    const day=i-start+1;
    const cell=document.createElement("div"); cell.className="dayCell";
    if(day<1||day>days){ cell.style.opacity=".35"; cell.innerHTML=`<div class="muted">—</div>`; }
    else cell.innerHTML=`<div style="font-weight:900">${day}</div><div class="muted small" style="margin-top:10px">${day%7===0?"Payment due":""}</div>`;
    grid.appendChild(cell);
  }
}
function downloadText(filename, text, mime){
  const blob=new Blob([text],{type:mime}); const url=URL.createObjectURL(blob);
  const a=document.createElement("a"); a.href=url; a.download=filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
function renderReports(){
  $("#downloadCsvBtn").onclick=()=>{
    const rows=[["name","type","balance","apr","min"], ...state.debts.map(d=>[d.name,d.type,d.balance,d.rate,d.min])];
    const csv=rows.map(r=>r.map(v=>String(v).replaceAll('"','""')).map(v=>`"${v}"`).join(",")).join("\n");
    downloadText("debts.csv", csv, "text/csv"); toast("Downloaded","debts.csv");
  };
  $("#downloadPdfBtn").onclick=()=>toast("Demo","PDF export is a Pro feature in this prototype.");
}
function renderAll(){
  const calc=calcPayoff(state.debts, state.extra, state.method);
  renderStats(calc); renderPreview(calc); renderPlanning(calc); renderTimeline(calc);
  renderAnalytics(); renderInsights(); renderGoals(); renderCalendar(); renderReports();
}
function resetDemo(){
  state=structuredClone(defaultState); saveState(); applyTheme(state.ui.theme); renderAll(); toast("Demo reset","Default data restored");
}
function hydrateFromQuiz(){
  const method=localStorage.getItem("recommendedMethod");
  const email=localStorage.getItem("leadEmail");
  const done=localStorage.getItem("quizCompleted");
  if(done==="true"){
    if(method){ state.method=method; saveState(); }
    localStorage.removeItem("quizCompleted");
    toast("Unlocked", email?`Welcome, ${email}`:"Welcome back");
    setPage("planning");
  }
}
function wireEvents(){
  $("#themeBtn").onclick=toggleTheme;
  $("#openSettings").onclick=openSettings;
  $("#closeSettings").onclick=closeSettings;
  $("#drawerBackdrop").onclick=closeSettings;
  $all(".segBtn").forEach(b=>b.onclick=()=>applyTheme(b.dataset.theme));
  $("#currencySelect").onchange=(e)=>{ state.currency=e.target.value; saveState(); renderAll(); toast("Currency updated", state.currency); };
  $("#resetAllBtn").onclick=()=>{ if(confirm("Reset everything (local data)?")){ localStorage.removeItem(STORAGE_KEY); state=loadState(); applyTheme(state.ui.theme); renderAll(); toast("Reset complete","Demo restored"); closeSettings(); } };
  $("#exportJsonBtn").onclick=()=>{ downloadText("debt-payoff-data.json", JSON.stringify(state,null,2), "application/json"); toast("Exported","debt-payoff-data.json"); };
  $("#importJsonBtn").onclick=()=>alert("Demo: Import requires selecting a file (not implemented).");
  $("#openCmdk").onclick=openCmdk;
  $("#cmdClose").onclick=closeCmdk;
  $("#cmdBackdrop").onclick=closeCmdk;
  $("#cmdInput").oninput=(e)=>{
    const q=e.target.value.toLowerCase().trim();
    const filtered=q?commands.filter(c=>c.label.toLowerCase().includes(q)):commands;
    renderCmdList(filtered);
  };
  document.addEventListener("keydown",(e)=>{
    const isCmdK=(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k";
    if(isCmdK){ e.preventDefault(); ($("#cmdModal").hidden?openCmdk():closeCmdk()); }
    if(e.key==="Escape"){ closeCmdk(); closeSettings(); }
  });
  $("#methodSelect").onchange=(e)=>{ state.method=e.target.value; saveState(); renderAll(); toast("Method updated", state.method==="snowball"?"Snowball":"Avalanche"); };
  $("#extraInput").onchange=(e)=>{ state.extra=Math.max(0, Number(e.target.value)||0); saveState(); renderAll(); toast("Extra payment updated", fmtMoney(state.extra)+"/mo"); };
  $("#addDebtBtn").onclick=()=>openDebtEditor();
  $("#resetDemo").onclick=resetDemo;
  $("#notifBtn").onclick=()=>toast("Notifications","You're all caught up.");
  $("#exportBtn").onclick=()=>toast("Pro feature","Export is available in Reports.");
}
function renderCmdList(list){
  const box=$("#cmdList"); box.innerHTML="";
  list.forEach(c=>{
    const item=document.createElement("div"); item.className="cmdItem";
    item.innerHTML=`<span>${escapeHtml(c.label)}</span><span class="muted small">Enter</span>`;
    item.onclick=()=>{ c.action(); closeCmdk(); toast("Done", c.label); };
    box.appendChild(item);
  });
}
function openCmdk(){ $("#cmdBackdrop").hidden=false; $("#cmdModal").hidden=false; $("#cmdInput").value=""; renderCmdList(commands); $("#cmdInput").focus(); }
function closeCmdk(){ $("#cmdBackdrop").hidden=true; $("#cmdModal").hidden=true; }
function openSettings(){ $("#drawerBackdrop").hidden=false; $("#settingsDrawer").hidden=false; $("#currencySelect").value=state.currency; $all(".segBtn").forEach(b=>b.classList.toggle("active", b.dataset.theme===state.ui.theme)); }
function closeSettings(){ $("#drawerBackdrop").hidden=true; $("#settingsDrawer").hidden=true; }
(function init(){
  applyTheme(state.ui.theme||"dark");
  wireNav(); wireEvents();
  setPage(state.ui.page||"dashboard");
  hydrateFromQuiz();
  renderAll();
})();
