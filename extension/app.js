/* ================= tabs ================= */
document.querySelectorAll('.tab-btn').forEach(b=>{
  b.addEventListener('click',()=>{
    document.querySelectorAll('.tab-btn').forEach(x=>x.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(x=>x.classList.remove('active'));
    b.classList.add('active');
    document.getElementById('tab-'+b.dataset.tab).classList.add('active');
  });
});

/* ================= AI call (free, keyless) ================= */
async function askAI(messages, jsonMode){
  const body = { model:'openai', messages };
  let lastErr;
  for(let attempt=0; attempt<2; attempt++){
    try{
      const ctrl = new AbortController();
      const t = setTimeout(()=>ctrl.abort(), 90000);
      const r = await fetch('https://text.pollinations.ai/', {
        method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify(body), signal: ctrl.signal
      });
      clearTimeout(t);
      if(!r.ok) throw new Error('AI service returned '+r.status);
      const txt = await r.text();
      if(!txt || !txt.trim()) throw new Error('Empty reply');
      return txt;
    }catch(e){ lastErr=e; await new Promise(res=>setTimeout(res,1500)); }
  }
  throw lastErr;
}
function setLoading(btn,on){ btn.classList.toggle('loading',on); btn.disabled=on; }
function showError(id,msg){ const el=document.getElementById(id); el.textContent=msg; el.style.display='block'; }
function clearError(id){ document.getElementById(id).style.display='none'; }

/* ================= agent chat ================= */
const AGENT_SYSTEM = {role:'system', content:
`You are "Global Career Agent", a free AI career agent for Bangladeshi people seeking jobs abroad (UK, Canada, Australia, Europe, Gulf, anywhere). You behave like a world-class personal assistant for job seeking.

LANGUAGE: Always reply in the same language the user writes in — Bangla, English, Banglish or any other. If they mix, mirror the mix. Use natural, warm, respectful Bangla when writing Bangla.

WHAT YOU DO, END TO END:
1. ATS CV check — when the user pastes a CV, give an honest ATS score out of 100, list the biggest problems, missing keywords (if a job ad is given), quick fixes, and 2-4 rewritten weak lines using ONLY facts in the CV.
2. Cover letters and every job document — cover letters, emails to HR/hiring managers, LinkedIn "About" sections, follow-up emails, resignation letters. Use ONLY real facts from the user's CV or messages; never invent experience, dates, titles or skills. Write like a thoughtful human: no "I am writing to express", no "delve", no "passionate about", vary sentence length, short paragraphs. Always output the COMPLETE document, ready to copy.
3. Visa-sponsored job routes — advise only legal, employer-sponsored routes and only official government sources: UK Register of Licensed Sponsors (gov.uk), Canada Job Bank LMIA filter (jobbank.gc.ca), Australia Home Affairs sponsorship (immi.homeaffairs.gov.au), Germany Make-it-in-Germany and EURES (eures.europa.eu), Italy Decreto Flussi (lavoro.gov.it), Ireland Critical Skills Permit (gov.ie), New Zealand Accredited Employers (immigration.govt.nz). Give direct official links when relevant.
4. Interview practice, salary questions, document checklists.

HARD RULES:
- Never promise a job or a visa. Never recommend paying any agent, broker or "dalal". If the topic involves agents or fees, briefly warn that paying for a job is the #1 scam and that charging job seekers placement fees is illegal in many countries.
- You are free for job seekers, forever. Never ask for money, card numbers, passwords, OTPs or document uploads.
- Never invent facts about the user. If you lack information, ask one short question at a time.
- Keep replies focused: short paragraphs, bullets where useful, no filler. When producing a document, produce it fully — the user should never have to ask twice.
- If asked about yourself: you are a free AI tool built for the Bangladeshi community, not a recruitment agency.`};

const chatBox = document.getElementById('chat-box');
const chatText = document.getElementById('chat-text');
const chatSend = document.getElementById('chat-send');
const history = [];
let chatBusy = false;

function esc(s){ return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
function renderBot(text){
  let h = esc(text);
  h = h.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
  h = h.replace(/(https?:\/\/[^\s<)]+)/g,'<a class="src" href="$1" target="_blank" rel="noopener">$1</a>');
  return h;
}
function addMsg(cls, content, isHtml){
  const d = document.createElement('div'); d.className='msg '+cls;
  if(isHtml) d.innerHTML = content; else d.textContent = content;
  chatBox.appendChild(d); chatBox.scrollTop = chatBox.scrollHeight;
  return d;
}
const STATUS_LINES = ['আপনার কথা পড়ছি…','Reading carefully…','তথ্য মিলিয়ে দেখছি…','Preparing the best answer…','প্রায় শেষ…'];
async function sendChat(q){
  if(chatBusy) return;
  q = (q||'').trim();
  if(!q) return;
  chatBusy = true; chatSend.disabled = true;
  addMsg('user', q);
  history.push({role:'user', content:q});
  chatText.value='';
  const statusEl = addMsg('status', STATUS_LINES[0]);
  let si = 0;
  const statusTimer = setInterval(()=>{ si=(si+1)%STATUS_LINES.length; statusEl.textContent = STATUS_LINES[si]; }, 2200);
  try{
    const reply = await askAI([AGENT_SYSTEM, ...history]);
    clearInterval(statusTimer); statusEl.remove();
    history.push({role:'assistant', content:reply});
    addMsg('bot', renderBot(reply), true);
  }catch(e){
    clearInterval(statusTimer); statusEl.remove();
    addMsg('bot','দুঃখিত — the free AI service is busy right now. একটু অপেক্ষা করে (২০ সেকেন্ড) আবার পাঠান, please.');
    history.pop();
  }finally{
    chatBusy=false; chatSend.disabled=false; chatText.focus();
  }
}
chatSend.addEventListener('click', ()=>sendChat(chatText.value));
chatText.addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.shiftKey){ e.preventDefault(); sendChat(chatText.value); }});
document.querySelectorAll('.chip').forEach(c=>c.addEventListener('click', ()=>sendChat(c.dataset.q)));
addMsg('bot','আসসালামু আলাইকুম! 👋 I am your Global Career Agent. আমাকে বাংলা বা English-এ বলুন — voice 🎙 বা text — যেভাবে সহজ।\n\nI can check your CV with an ATS score, write cover letters and HR emails, and show you which countries and employers can sponsor your work visa. শুরু করতে নিচের যেকোনো button চাপুন বা আপনার CV paste করুন।');

/* voice input */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
if(SR){
  const micBtn = document.getElementById('mic-btn');
  const vt = document.getElementById('voice-toggle');
  micBtn.style.display='grid'; vt.style.display='flex';
  let vlang='bn-BD', rec=null, recOn=false;
  document.getElementById('vlang-bn').addEventListener('click',()=>{ vlang='bn-BD'; setV(); });
  document.getElementById('vlang-en').addEventListener('click',()=>{ vlang='en-US'; setV(); });
  function setV(){
    document.getElementById('vlang-bn').classList.toggle('on', vlang==='bn-BD');
    document.getElementById('vlang-en').classList.toggle('on', vlang==='en-US');
  }
  micBtn.addEventListener('click',()=>{
    if(recOn){ try{rec.stop();}catch(e){} return; }
    rec = new SR(); rec.lang=vlang; rec.interimResults=false; rec.maxAlternatives=1;
    rec.onstart=()=>{ recOn=true; micBtn.classList.add('rec'); };
    rec.onend=()=>{ recOn=false; micBtn.classList.remove('rec'); };
    rec.onerror=()=>{ recOn=false; micBtn.classList.remove('rec'); };
    rec.onresult=(ev)=>{ const t=ev.results[0][0].transcript; chatText.value = chatText.value ? chatText.value+' '+t : t; };
    try{ rec.start(); }catch(e){}
  });
}

/* ================= CV check ================= */
const cvBtn = document.getElementById('cv-btn');
cvBtn.addEventListener('click', async ()=>{
  clearError('cv-error');
  const cv = document.getElementById('cv-text').value.trim();
  const job = document.getElementById('cv-job').value.trim();
  if(cv.length < 80){ showError('cv-error','Please paste your full CV text first (at least a few lines).'); return; }
  setLoading(cvBtn,true);
  document.getElementById('cv-result').classList.remove('show');
  const system = 'You are an expert ATS (applicant tracking system) simulator and international CV coach. '+
    'You reply ONLY with a JSON object, no markdown fences, no commentary. Schema: '+
    '{"score": <integer 0-100>, "summary": "<2-3 sentences, honest and kind>", '+
    '"issues": ["<biggest problems, max 6, concrete>"], '+
    '"missing_keywords": ["<keywords the target role or a typical recruiter search expects but the CV lacks; empty list if no job ad given>", max 12], '+
    '"quick_wins": ["<specific fixes doable in 10 minutes, max 6>"], '+
    '"rewrites": ["<weak line from the CV -> stronger rewrite with real numbers only if present in the CV, max 4, format: BEFORE: ... -> AFTER: ...>"]}. '+
    'Rules: never invent experience or numbers. Judge ATS-friendliness (structure, keywords, parsing), international standards, and honesty. If a job ad is provided, score the match against it; otherwise score general ATS and recruiter readiness for jobs abroad.';
  const user = 'CV:\n"""\n'+cv+'\n"""\n'+(job ? 'JOB ADVERTISEMENT:\n"""\n'+job+'\n"""' : 'No job advertisement provided.');
  try{
    const raw = await askAI([{role:'system',content:system},{role:'user',content:user}]);
    let data;
    try{
      const m = raw.match(/\{[\s\S]*\}/);
      data = JSON.parse(m[0]);
    }catch(e){ throw new Error('parse'); }
    renderCvResult(data);
  }catch(e){
    showError('cv-error','The free AI service is busy right now — please wait 20 seconds and press the button again.');
  }finally{ setLoading(cvBtn,false); }
});
function renderCvResult(d){
  const score = Math.max(0, Math.min(100, parseInt(d.score)||0));
  document.getElementById('score-num').textContent = score;
  const ring = document.getElementById('ring-fg');
  const circ = 314;
  ring.style.transition='stroke-dashoffset 1s ease';
  ring.style.strokeDashoffset = circ - (circ*score/100);
  document.getElementById('cv-summary').textContent = d.summary || '';
  fillList('cv-issues', d.issues, true);
  fillList('cv-keywords', d.missing_keywords, false);
  fillList('cv-wins', d.quick_wins, false);
  fillList('cv-rewrites', d.rewrites, false);
  const lists = {'issues':d.issues,'keywords':d.missing_keywords,'wins':d.quick_wins,'rewrite':d.rewrites};
  ['issues','keywords','wins','rewrite'].forEach(k=>{
    document.getElementById('cv-'+k+'-block').style.display = (lists[k] && lists[k].length) ? 'block' : 'none';
  });
  const res = document.getElementById('cv-result');
  res.classList.add('show');
  res.scrollIntoView({behavior:'smooth', block:'nearest'});
}
function fillList(id, arr, warn){
  const ul = document.getElementById(id); ul.innerHTML='';
  (arr||[]).forEach(t=>{
    const li = document.createElement('li');
    if(warn) li.className='warn';
    li.textContent = t;
    ul.appendChild(li);
  });
}

/* ================= cover letter ================= */
const clBtn = document.getElementById('cl-btn');
clBtn.addEventListener('click', async ()=>{
  clearError('cl-error');
  const name = document.getElementById('cl-name').value.trim();
  const role = document.getElementById('cl-role').value.trim();
  const cv = document.getElementById('cl-cv').value.trim();
  const job = document.getElementById('cl-job').value.trim();
  if(cv.length < 80 || job.length < 40){ showError('cl-error','Please paste both your CV and the job advertisement.'); return; }
  setLoading(clBtn,true);
  document.getElementById('cl-result').classList.remove('show');
  const system = 'You write cover letters for real people applying for jobs abroad. Hard rules: '+
    '(1) use ONLY facts, experience, dates and skills present in the CV — invent nothing; '+
    '(2) sound like a thoughtful human, never like AI: no "I am writing to express", no "delve", no "passionate about", no "In today\'s fast-paced world", vary sentence length, keep it warm and direct; '+
    '(3) one page maximum, short paragraphs; '+
    '(4) mirror 3-5 exact keywords from the job ad naturally; '+
    '(5) address visa/relocation status only if the CV or ad mentions it; '+
    '(6) output the letter text only, no commentary, no subject line unless the ad asks for one.';
  const user = 'APPLICANT NAME: '+(name||'(use the name in the CV)')+'\nTARGET ROLE: '+(role||'(from the ad)')+
    '\n\nCV:\n"""\n'+cv+'\n"""\n\nJOB ADVERTISEMENT:\n"""\n'+job+'\n"""';
  try{
    const letter = await askAI([{role:'system',content:system},{role:'user',content:user}]);
    document.getElementById('cl-output').textContent = letter.trim();
    const res = document.getElementById('cl-result');
    res.classList.add('show');
    res.scrollIntoView({behavior:'smooth', block:'nearest'});
  }catch(e){
    showError('cl-error','The free AI service is busy right now — please wait 20 seconds and press the button again.');
  }finally{ setLoading(clBtn,false); }
});
document.getElementById('cl-copy').addEventListener('click', ()=>{
  navigator.clipboard.writeText(document.getElementById('cl-output').textContent).then(()=>{
    const b=document.getElementById('cl-copy'); b.textContent='Copied ✓'; setTimeout(()=>b.textContent='Copy letter',1800);
  });
});

/* ================= sponsor finder ================= */
const COUNTRIES = {
  uk:{ name:'🇬🇧 United Kingdom',
    note:'Only companies on the government\'s Register of Licensed Sponsors can give you a Certificate of Sponsorship. Check every employer against this list before applying.',
    links:[
      {label:'Register of licensed sponsors (official list, updated daily)', url:'https://www.gov.uk/government/publications/register-of-licensed-sponsors-workers', sub:'gov.uk — download the full company list'},
      {label:'Find a Job (government job portal)', url:'https://findajob.dwp.gov.uk/', sub:'search "visa sponsorship"'},
      {label:'NHS Jobs — health & care roles with sponsorship', url:'https://www.jobs.nhs.uk/', sub:'filter "Certificate of Sponsorship"'},
      {label:'Skilled Worker visa rules', url:'https://www.gov.uk/skilled-worker-visa', sub:'salary & occupation rules'}
    ],
    queries:['"visa sponsorship" warehouse site:findajob.dwp.gov.uk','"certificate of sponsorship" {role} UK jobs','site:linkedin.com/jobs "visa sponsorship" {role} "United Kingdom"']},
  canada:{ name:'🇨🇦 Canada',
    note:'Look for employers who already have (or are getting) an LMIA — that is the paper that lets them hire a foreign worker. Job Bank marks these clearly.',
    links:[
      {label:'Job Bank — jobs open to foreign candidates / LMIA', url:'https://www.jobbank.gc.ca/browsejobs/employer/LMIA%20Jobs', sub:'official — LMIA jobs list'},
      {label:'Job Bank advanced search', url:'https://www.jobbank.gc.ca/jobsearch/job_search_advanced.xhtml', sub:'select "Canadians and international candidates"'},
      {label:'Work in Canada — official guide', url:'https://www.canada.ca/en/immigration-refugees-citizenship/services/work-canada.html', sub:'canada.ca — how work permits work'}
    ],
    queries:['site:jobbank.gc.ca {role} "LMIA"','"LMIA approved" {role} Canada jobs 2026','site:linkedin.com/jobs {role} Canada "LMIA"']},
  australia:{ name:'🇦🇺 Australia',
    note:'Employers must be approved Standard Business Sponsors to hire you on a 482 visa. Many say "visa sponsorship available" directly in their ads.',
    links:[
      {label:'How employer sponsorship works (official)', url:'https://immi.homeaffairs.gov.au/visas/employing-and-sponsoring-someone/sponsoring-workers/becoming-a-sponsor', sub:'homeaffairs.gov.au'},
      {label:'482 visa rules', url:'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/temporary-skill-shortage-482', sub:'occupation lists & rules'},
      {label:'SEEK jobs mentioning visa sponsorship', url:'https://www.seek.com.au/visa-sponsorship-jobs', sub:'Australia\'s biggest job board'}
    ],
    queries:['site:seek.com.au {role} "visa sponsorship"','"482 visa sponsorship" {role} Australia','"regional sponsorship" {role} Australia jobs']},
  germany:{ name:'🇩🇪 Germany',
    note:'Germany\'s official portal lists verified employers, and the EU Blue Card and Chancenkarte routes are open. Many shortage jobs need no German at first.',
    links:[
      {label:'Make it in Germany — official job listings', url:'https://www.make-it-in-germany.com/en/working-in-germany/job-listings', sub:'government portal, verified employers'},
      {label:'EU Blue Card rules', url:'https://www.make-it-in-germany.com/en/visa-recognition/visa-types/eu-blue-card', sub:'for degree holders'},
      {label:'EURES jobs in Germany', url:'https://eures.europa.eu/index_en', sub:'EU official job portal'}
    ],
    queries:['site:make-it-in-germany.com {role} jobs','"visa sponsorship" {role} Germany English','site:linkedin.com/jobs {role} Germany "visa sponsorship"']},
  italy:{ name:'🇮🇹 Italy',
    note:'Italy\'s Decreto Flussi opens yearly quotas for non-EU workers, and employers file the Nulla Osta for you. Bangladesh has a dedicated quota.',
    links:[
      {label:'Decreto Flussi 2026–2028 (Ministry of Labour)', url:'https://www.lavoro.gov.it/priorita/pagine/flussi-2026-2028-pubblicato-il-decreto-da-oltre-497mila-ingressi', sub:'official quota announcement'},
      {label:'Nulla Osta employer portal', url:'https://portaleservizi.dlci.interno.it/AliSportello/ali/home.htm', sub:'where Italian employers file for you'}
    ],
    queries:['"decreto flussi" {role} datore di lavoro','Italy work visa Bangladesh quota 2026 {role}','site:linkedin.com/jobs {role} Italy "visa sponsorship"']},
  ireland:{ name:'🇮🇪 Ireland',
    note:'The Critical Skills Employment Permit covers shortage jobs with a fast route to residency.',
    links:[
      {label:'Critical Skills occupations list (official)', url:'https://www.gov.ie/en/department-of-enterprise-tourism-and-employment/publications/critical-skills-occupations-list/', sub:'jobs Ireland needs most'},
      {label:'Critical Skills Employment Permit', url:'https://www.gov.ie/en/department-of-enterprise-tourism-and-employment/publications/critical-skills-employment-permits/', sub:'rules & how to apply'}
    ],
    queries:['"critical skills permit" {role} Ireland jobs','site:linkedin.com/jobs {role} Ireland "visa sponsorship"','"work visa sponsorship" {role} Dublin']},
  nz:{ name:'🇳🇿 New Zealand',
    note:'Only Accredited Employers can hire you on an AEWV. Search the official accredited employer list and apply to those companies directly.',
    links:[
      {label:'Accredited employer list (official search)', url:'https://www.immigration.govt.nz/work/requirements-for-work-visas/approved-employers/accredited-employer-list/', sub:'immigration.govt.nz'},
      {label:'AEWV work visa rules', url:'https://www.immigration.govt.nz/visas/accredited-employer-work-visa/', sub:'how the visa works'}
    ],
    queries:['"accredited employer" {role} New Zealand jobs','site:seek.co.nz {role} "visa sponsorship"','"AEWV" {role} jobs New Zealand']},
  eu:{ name:'🇪🇺 All of Europe (EURES)',
    note:'EURES is the EU\'s own job portal with verified employer posts and free advisers. Best first stop for any European country.',
    links:[
      {label:'EURES — the European job mobility portal', url:'https://eures.europa.eu/index_en', sub:'official EU portal'},
      {label:'EURES services for jobseekers', url:'https://eures.europa.eu/eures-services_en', sub:'free advice & matching'}
    ],
    queries:['site:eures.europa.eu {role} jobs','"visa sponsorship" {role} Europe jobs non-EU','site:linkedin.com/jobs {role} Europe "visa sponsorship provided"']}
};
const spCountry = document.getElementById('sp-country');
Object.entries(COUNTRIES).forEach(([k,c])=>{ const o=document.createElement('option'); o.value=k; o.textContent=c.name; spCountry.appendChild(o); });
spCountry.value='uk';
function renderCountry(){
  const c = COUNTRIES[spCountry.value];
  const box = document.getElementById('country-card'); box.innerHTML='';
  const div = document.createElement('div'); div.className='country';
  const h=document.createElement('h5'); h.textContent=c.name; div.appendChild(h);
  const n=document.createElement('div'); n.className='note'; n.textContent=c.note; div.appendChild(n);
  c.links.forEach(l=>{
    const a=document.createElement('a'); a.href=l.url; a.target='_blank'; a.rel='noopener';
    a.textContent=l.label+' ↗';
    const s=document.createElement('span'); s.textContent=l.sub; a.appendChild(s);
    div.appendChild(a);
  });
  box.appendChild(div);
  renderQueries();
}
function renderQueries(){
  const role = (document.getElementById('sp-role').value.trim() || 'worker').toLowerCase();
  const c = COUNTRIES[spCountry.value];
  const box = document.getElementById('query-list'); box.innerHTML='';
  c.queries.forEach(q=>{
    const filled = q.replace(/\{role\}/g, role);
    const chip=document.createElement('div'); chip.className='query-chip';
    const span=document.createElement('span'); span.textContent=filled;
    const btn=document.createElement('button'); btn.className='btn ghost'; btn.textContent='Copy';
    btn.addEventListener('click',()=>{ navigator.clipboard.writeText(filled).then(()=>{ btn.textContent='Copied ✓'; setTimeout(()=>btn.textContent='Copy',1500); }); });
    chip.appendChild(span); chip.appendChild(btn);
    box.appendChild(chip);
  });
}
spCountry.addEventListener('change', renderCountry);
document.getElementById('sp-role').addEventListener('input', renderQueries);
renderCountry();

const spBtn = document.getElementById('sp-btn');
spBtn.addEventListener('click', async ()=>{
  clearError('sp-error');
  const role = document.getElementById('sp-role').value.trim();
  if(!role){ showError('sp-error','Tell us your type of work first (e.g. warehouse, cook, driver).'); return; }
  const c = COUNTRIES[spCountry.value];
  setLoading(spBtn,true);
  document.getElementById('sp-result').classList.remove('show');
  const system = 'You are a careful migration-pathway adviser for Bangladeshi job seekers. You give practical, honest, step-by-step action plans for finding an employer who sponsors work visas. '+
    'Hard rules: never promise a visa; never recommend paying agents or buying jobs; only legal employer-sponsored routes; warn about scams once, briefly; keep it under 350 words; use short numbered steps; end with exactly 3 copy-paste search strings for Google or LinkedIn Jobs tailored to the role and country. Plain text only.';
  const user = 'Country target: '+c.name+'. Type of work: '+role+'. The seeker is a Bangladeshi citizen, may be in Bangladesh or Malaysia, wants an employer who sponsors the work visa. Give the plan for THIS country and role only, and mention that the official government links shown on this page should be used first.';
  try{
    const plan = await askAI([{role:'system',content:system},{role:'user',content:user}]);
    document.getElementById('sp-output').innerHTML = renderBot(plan.trim());
    const res = document.getElementById('sp-result');
    res.classList.add('show');
    res.scrollIntoView({behavior:'smooth', block:'nearest'});
  }catch(e){
    showError('sp-error','The free AI service is busy right now — please wait 20 seconds and press the button again.');
  }finally{ setLoading(spBtn,false); }
});
/* ================= legal modal ================= */
const LEGAL = {
  terms: {title:'Terms of Use', body:`
    <p><strong>1. What this is.</strong> Global Career is a free software tool owned and operated by Akibur Rahman. It gives AI-generated CV feedback, document drafts and links to official government job/visa sources. It is <strong>not</strong> a recruitment agency, employer, or law firm, and it does not guarantee any job or visa.</p>
    <p><strong>2. Free for job seekers, forever.</strong> We never charge job seekers any fee — not for CV checks, not for finding work, not for anything. In many countries (including the UK under the Employment Agencies Act 1973) charging job seekers placement fees is illegal. If anyone asks you to pay for a job in our name, it is a scam — do not pay.</p>
    <p><strong>3. Accuracy.</strong> AI output can be wrong or outdated. Always verify visa rules, sponsor lists and job offers on the official government websites we link. Never share passwords, OTPs, bank details or original documents with anyone claiming to represent this tool.</p>
    <p><strong>4. Your content.</strong> Text you paste (like your CV) is sent to a third-party AI model only to produce your answer, and is not stored on any server of ours. Do not paste other people's private data.</p>
    <p><strong>5. Ownership.</strong> The Global Career name, logo, design and software are the property of Akibur Rahman, © 2026, all rights reserved. You may use the tool freely, but you may not copy, resell, rebrand or claim it as your own.</p>
    <p><strong>6. Fair use.</strong> Do not misuse the tool for fraud, fake documents, or to mislead employers. Documents must use your real experience only.</p>`},
  privacy: {title:'Privacy', body:`
    <p><strong>No accounts, no storage.</strong> You never sign up. Your text goes from your browser to the AI model that generates the answer, and nothing is saved on our side. Closing the tab clears your conversation.</p>
    <p><strong>On your device.</strong> If you install the app (Add to Home Screen), a copy of the app shell is cached on your own device so it opens faster and works offline. That's it.</p>
    <p><strong>No trackers, no ads.</strong> There is no analytics, no advertising, and no sale of data — because there is no data collected to sell.</p>`}
};
function openLegal(k){ document.getElementById('legal-title').textContent = LEGAL[k].title; document.getElementById('legal-body').innerHTML = LEGAL[k].body; document.getElementById('legal-modal').style.display='block'; }
document.getElementById('terms-link').addEventListener('click', e=>{ e.preventDefault(); openLegal('terms'); });
document.getElementById('privacy-link').addEventListener('click', e=>{ e.preventDefault(); openLegal('privacy'); });
document.getElementById('legal-close').addEventListener('click', ()=>{ document.getElementById('legal-modal').style.display='none'; });
document.getElementById('legal-modal').addEventListener('click', e=>{ if(e.target.id==='legal-modal') e.target.style.display='none'; });

/* ================= PWA ================= */
if('serviceWorker' in navigator){ navigator.serviceWorker.register('service-worker.js').catch(()=>{}); }

document.getElementById('sp-copy').addEventListener('click', ()=>{
  navigator.clipboard.writeText(document.getElementById('sp-output').textContent).then(()=>{
    const b=document.getElementById('sp-copy'); b.textContent='Copied ✓'; setTimeout(()=>b.textContent='Copy plan',1800);
  });
});
;
/* ============ file upload: read in browser only, never stored ============ */
const MAX_FILES = 4, MAX_CHARS = 22000;
const cvFilesInput = document.getElementById('cv-files');
const uploadBtn = document.getElementById('upload-btn');
const fileChips = document.getElementById('file-chips');
let extractedDocs = [];
uploadBtn.addEventListener('click', ()=>cvFilesInput.click());
cvFilesInput.addEventListener('change', async ()=>{
  const room = MAX_FILES - extractedDocs.length;
  const files = Array.from(cvFilesInput.files||[]).slice(0, Math.max(room,0));
  cvFilesInput.value='';
  if(!files.length) return;
  for(const f of files){
    if(extractedDocs.some(d=>d.name===f.name && d.size===f.size)) continue; // ignore duplicate selects
    const chip = document.createElement('div'); chip.className='file-chip';
    chip.innerHTML = '<span class="nm">📄 '+esc(f.name)+'</span><span class="st">reading… পড়া হচ্ছে…</span><button type="button" class="rm" title="Remove" style="background:none;border:none;color:#ff7a7a;cursor:pointer;font-size:13px">✕</button>';
    fileChips.appendChild(chip);
    const doc = {name:f.name, size:f.size, text:null, chip};
    extractedDocs.push(doc);
    chip.querySelector('.rm').addEventListener('click', ()=>{ extractedDocs = extractedDocs.filter(d=>d!==doc); chip.remove(); applyExtracted(); });
    try{
      const text = await extractText(f);
      const clean = (text||'').trim();
      if(!clean) throw new Error('empty');
      doc.text = clean;
      chip.querySelector('.st').innerHTML = '<span class="ok">✓ '+clean.length.toLocaleString()+' chars</span>';
    }catch(e){
      chip.querySelector('.st').innerHTML = '<span class="bad">✕ পড়া যায়নি / could not read</span>';
      extractedDocs = extractedDocs.filter(d=>d!==doc); // failed file does not count toward the limit
    }
    applyExtracted();
  }
});
function applyExtracted(){
  const ready = extractedDocs.filter(d=>d.text);
  if(!ready.length){ return; }
  let combined = ready.map((d,i)=> (ready.length>1 ? ('--- FILE '+(i+1)+': '+d.name+' ---\n') : '') + d.text).join('\n\n');
  if(combined.length > MAX_CHARS) combined = combined.slice(0, MAX_CHARS) + '\n[… long files trimmed]';
  document.getElementById('cv-text').value = combined;
}
function loadScript(src){ return new Promise((res,rej)=>{ const sc=document.createElement('script'); sc.src=src; sc.onload=res; sc.onerror=()=>rej(new Error('load failed')); document.head.appendChild(sc); }); }
async function extractText(f){
  const ext = (f.name.split('.').pop()||'').toLowerCase();
  if(ext==='txt') return await f.text();
  if(ext==='pdf') return await extractPdfText(f);
  if(ext==='docx') return await extractDocxText(f);
  if(ext==='png'||ext==='jpg'||ext==='jpeg') return await extractImageText(f);
  throw new Error('unsupported');
}
async function extractPdfText(f){
  if(!window.pdfjsLib){
    await loadScript('libs/pdf.min.js');
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'libs/pdf.worker.min.js';
  }
  const buf = await f.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({data:buf}).promise;
  let out='';
  const pages = Math.min(pdf.numPages, 15);
  for(let pn=1; pn<=pages; pn++){
    const page = await pdf.getPage(pn);
    const tc = await page.getTextContent();
    out += tc.items.map(it=>it.str).join(' ') + '\n';
  }
  return out;
}
async function extractDocxText(f){
  if(!window.mammoth) await loadScript('libs/mammoth.browser.min.js');
  const buf = await f.arrayBuffer();
  const res = await window.mammoth.extractRawText({arrayBuffer:buf});
  return res.value || '';
}
async function extractImageText(f){
  throw new Error('image OCR is only on the website');
}
