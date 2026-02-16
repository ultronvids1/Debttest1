const questions=[
  {q:"Roughly how much debt are you dealing with right now?", options:[
    {t:"Under $5,000",type:"snowball"},{t:"$5k–$25k",type:"snowball"},{t:"$25k–$75k",type:"avalanche"},{t:"Over $75k",type:"avalanche"}]},
  {q:"What’s hardest for you?", options:[
    {t:"Staying motivated",type:"snowball"},{t:"Feeling like it never ends",type:"snowball"},{t:"Paying too much interest",type:"avalanche"},{t:"Not having a clear plan",type:"avalanche"}]},
  {q:"Is your income stable right now?", options:[
    {t:"Yes, pretty stable",type:"avalanche"},{t:"Somewhat stable",type:"snowball"},{t:"It changes month to month",type:"snowball"}]},
  {q:"Which sounds more like you?", options:[
    {t:"I need quick wins to stay going",type:"snowball"},{t:"I want to save the most money overall",type:"avalanche"}]},
];
let step=0; let score={snowball:0,avalanche:0}; const card=document.getElementById("quizCard");
function render(){
  const pct=Math.round((step/questions.length)*100);
  if(step>=questions.length){ showEmail(); return; }
  const q=questions[step];
  card.innerHTML=`
    <div class="qProgress"><div style="width:${pct}%"></div></div>
    <h1 class="qTitle">${q.q}</h1>
    <div class="muted small">Tap an option to continue.</div>
    <div style="height:12px"></div>
    <div class="stack"></div>`;
  const stack=card.querySelector(".stack");
  q.options.forEach(o=>{
    const el=document.createElement("div"); el.className="qOption"; el.textContent=o.t;
    el.onclick=()=>{ score[o.type]++; step++; render(); };
    stack.appendChild(el);
  });
}
function showEmail(){
  const final = score.snowball>=score.avalanche ? "snowball" : "avalanche";
  card.innerHTML=`
    <div class="qProgress"><div style="width:100%"></div></div>
    <h1 class="qTitle">Your best-fit method: ${final.toUpperCase()}</h1>
    <div class="muted">Enter your email to unlock your personalized plan.</div>
    <input id="email" type="email" placeholder="you@example.com" />
    <div style="height:12px"></div>
    <button class="btn primary" id="unlock">Unlock my plan</button>
    <div class="muted small" style="margin-top:10px">No spam. Saved locally.</div>`;
  card.querySelector("#unlock").onclick=()=>{
    const email=card.querySelector("#email").value.trim();
    if(!email||!email.includes("@")){ alert("Please enter a valid email."); return; }
    localStorage.setItem("leadEmail", email);
    localStorage.setItem("recommendedMethod", final);
    localStorage.setItem("quizCompleted","true");
    window.location.href="index.html";
  };
}
render();
