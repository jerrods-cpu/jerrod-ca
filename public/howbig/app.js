(() => {
  'use strict';
  const {day, dailyAccess, untilTomorrow, parseGuess, score, result, progress, ranks} = HowBig;
  const sets = HowBigSets;
  const $ = id => document.getElementById(id);
  const icon = (id, cls='') => '<svg aria-hidden="true" class="ico '+cls+'"><use href="#'+id+'"/></svg>';
  const number = n => n.toLocaleString('en-US', {maximumFractionDigits: 6});
  const compact = n => n < 1000000 ? number(n) : n.toLocaleString('en-US', {notation:'compact',maximumFractionDigits:2,compactDisplay:'long'});
  const level = ['Warm-up','Easy','Tricky','Hard','Wild'];
  const memory = new Map();
  const prefix = 'howbig:daily:v1:';
  let persistent = true;
  const today = () => day(new Date(),sets.length);
  const dateLabel = (d, long=false) => new Date(d.id+'T12:00:00').toLocaleDateString('en-US', long ?
    {weekday:'short',month:'short',day:'numeric',year:'numeric'} : {month:'short',day:'numeric'});
  function read(d) {
    let raw = memory.get(d.id);
    try { if (persistent) {
        const json = localStorage.getItem(prefix+d.id);
        try { raw = JSON.parse(json); } catch { raw = null; }
      } }
    catch { persistent = false; }
    return progress(raw);
  }
  function save() {
    if (practice) return;
    const previous = read(active);
    if (previous.guesses.length > state.guesses.length ||
        (previous.guesses.length === state.guesses.length && !previous.revealed && state.revealed)) {
      state = previous;
      return;
    }
    memory.set(active.id,progress(state));
    try { if (persistent) localStorage.setItem(prefix+active.id, JSON.stringify(state)); }
    catch { persistent = false; }
  }
  const playtest = HowBigConfig.playtest === true;
  let practice = false;
  let active = today();
  let state = read(active);
  let hintOpen = false;
  let draft = '';
  const questions = () => sets[active.index];
  const finished = () => state.guesses.length === 5 && !state.revealed;
  const current = () => state.guesses.length - (state.revealed ? 1 : 0);
  const scene = (frame,alt) => `<div class="scene" role="img" aria-label="${alt}"><div style="background-image:url('art/day${active.index+1}.webp');background-position:${frame%2*100}% ${Math.floor(frame/2)*50}%"></div></div>`;
  function meter(i) {
    return `<div class="meter">
      <span class="label">Question ${i+1} of 5</span>
      <div class="segments" aria-hidden="true">${level.map((_,k)=>'<i class="'+(k<state.guesses.length?'done':k===i?'current':'')+'"></i>').join('')}</div>
      <span class="badge diff${i}"><span aria-hidden="true" class="bars">${level.map((_,k)=>'<i class="'+(k<=i?'on':'')+'"></i>').join('')}</span>${level[i]}</span>
    </div>`;
  }
  function render(focus=true) {
    $('date').textContent = practice ? 'Set '+(active.index+1) : dateLabel(active);
    if (!playtest) {
      $('dateStamp').title = dateLabel(active,true);
      $('dateStamp').dateTime = active.id;
    }
    $('notice').innerHTML = persistent?'':'<div>Storage unavailable. Keep this tab open to retain your score.</div>';
    if (practice) $('notice').innerHTML+='<div>Playtest · Set '+(active.index+1)+' <button data-action="today" type="button">Back to daily</button></div>';
    if(finished()) {
      renderFinal();
    } else {
      const i = current();
      const q = questions()[i];
      const answer = state.revealed;
      $('game').className = answer ? 'reveal' : 'asking';
      $('game').innerHTML = scene(i,q.alt)+`<div class="panel">${meter(i)}
          <h2 class="question" tabindex="-1">${q.prompt}</h2>
          ${answer ? solution(q,i) : inputForm(q)}
        </div>`;
      if (answer) {
        $('foot').innerHTML = '';
      } else {
        bindInput();
        $('foot').innerHTML = `<button class="text-button" id="hint" type="button" aria-controls="nudge" aria-expanded="${hintOpen}">${icon('light')}<span>${hintOpen?'Hide hint':'Need a hint?'}</span></button>
          <p id="nudge" ${hintOpen?'':'hidden'}>${HowBigHints[active.index][i]}</p>`;
        $('hint').onclick = () => {
          hintOpen = !hintOpen;
          $('nudge').hidden = !hintOpen;
          $('hint').setAttribute('aria-expanded',String(hintOpen));
          $('hint').querySelector('span').textContent = hintOpen ? 'Hide hint' : 'Need a hint?';
          if (hintOpen) $('nudge').scrollIntoView({block:'nearest'});
        };
      }
    }
    if (focus) {
      const heading = document.querySelector('.compare') || document.querySelector('#game [tabindex="-1"]');
      heading?.focus({preventScroll:true});
      window.scrollTo(0,0);
    }
  }
  function inputForm(q) {
    return `<form id="guessForm" novalidate>
      <label class="field" for="guess">
        <input type="text" inputmode="decimal" enterkeyhint="go" maxlength="25" autocomplete="off" spellcheck="false" id="guess" aria-label="Your guess in ${q.unit}" aria-describedby="feedback" placeholder="Your guess">
        <span>${q.unit}</span>
      </label>
      <button type="submit" class="primary">${icon('lock')} Lock it in</button>
      <div id="feedback" role="status"></div>
    </form>`;
  }
  function bindInput() {
    const box = $('guess');
    box.value = draft;
    const update = (event) => {
      const val = box.value;
      const before = val.slice(0,box.selectionStart).replaceAll(',','').length;
      const ungrouped = val.replaceAll(',','');
      if ((event?.inputType!=='insertFromPaste' || parseGuess(val)!==null) && /^\d+(\.\d*)?$/.test(ungrouped) && ungrouped.length <= 19 && !val.includes(',,')) {
        const [whole, fraction] = ungrouped.split('.');
        const formatted = whole.replace(/\B(?=(\d{3})+(?!\d))/g,',') + (fraction===undefined?'':'.'+fraction);
        if(formatted!==val) {
          box.value = formatted;
          let pos = 0, count = 0;
          while (pos<formatted.length && count<before) if(formatted[pos++]!==',') count++;
          box.setSelectionRange(pos,pos);
        }
      }
      draft = box.value;
      box.removeAttribute('aria-invalid');
      const valNum = parseGuess(draft);
      $('feedback').textContent = valNum >= 1000000 ? compact(valNum)+' '+questions()[current()].unit : '';
      box.classList.toggle('long',draft.length>12);
    };
    box.addEventListener('input',update);
    update();
    $('guessForm').onsubmit = e => {
      e.preventDefault();
      const value = parseGuess(box.value);
      if (value === null) {
        box.setAttribute('aria-invalid','true');
        $('feedback').textContent = 'Enter a number above zero, up to 15 digits and 6 decimal places.';
        box.focus();
        return;
      }
      if (rollover()) return;
      if (!practice && !dailyAccess(new Date(),sets.length,active,current(),read(active))) {
        state = read(active); draft = ''; render(); return;
      }
      state.guesses.push(value);
      state.revealed = true;
      hintOpen = false;
      draft = '';
      save();
      render();
    };
  }
  function comparison(guess,target) {
    const ratio = Math.max(guess/target,target/guess);
    if (guess===target) return 'Right on target!';
    const direction = guess > target ? 'high' : 'low';
    if (Math.abs(guess-target) <= 0.1*target) return 'Within 10%!';
    if (ratio < 2) return Math.round(Math.abs(guess-target)*100/target)+'% '+direction;
    return (ratio>=1000000 ? ratio.toExponential(1) : ratio>=1000 ? compact(Math.round(ratio)) : number(Number(ratio.toFixed(1))))+'× too '+direction;
  }
  function solution(q,i) {
    const g = state.guesses[i];
    const pts = score(g,q.target);
    const valueText = n => n >= 1e9 ? compact(n) : number(n);
    const big = Math.max(valueText(g).length, valueText(q.target).length)>9;
    return `<div class="compare ${big?'huge':''}" role="group" aria-label="You scored ${pts} out of 100. The estimate was ${number(q.target)} ${q.unit}." tabindex="-1">
      <div><span>Your guess</span><strong class="${big?'big':''}">${valueText(g)}</strong></div>
      <div><span>Our estimate</span><strong class="${big?'big':''}">${valueText(q.target)}</strong></div>
      <div><span>${comparison(g,q.target)}</span><strong>${icon('star')} ${pts} / 100</strong></div>
      </div>
      <section class="explain"><h3>${icon('light')} Napkin math</h3><p>${q.tip}</p><b>${q.math}</b></section>
      <button class="primary wide" data-action="next">${i===4?'See my rank':'Next question'}</button>`;
  }
  function renderFinal() {
    const r = result(questions(),state.guesses);
    $('game').className='final';
    $('game').innerHTML=scene(5,'A penguin celebrates the end of the round.')+`
      <div class="panel">
        <div class="result-line">${practice?'Playtest':'Daily'} score · ${r.sum} / 500</div>
        <h2 tabindex="-1">${r.name}</h2>
        <div class="stars" aria-label="Rank ${r.rank} of 5">${level.map((_,i)=>icon('star', i<r.rank?'':'empty')).join('')} <b>${r.rank} / 5</b></div>
        <p class="quip">${r.line}</p>
        <div class="recap">${questions().map((q,i)=>`
           <details><summary><span>${i+1} · ${q.title}</span><strong>${r.points[i]} pts</strong>${icon('chevron','tiny')}</summary>
           <div><b>${q.prompt}</b><p>You guessed ${number(state.guesses[i])}. Our estimate was ${number(q.target)} ${q.unit}.</p>
           <p>${q.tip}</p><b>${q.math}</b></div></details>`).join('')}</div>
        <div class="end-buttons">${practice?'<button class="secondary" data-action="sets">Other sets</button>':'<div class="streak">'+icon('fire')+' '+streak()+'-day streak</div>'}
          <button class="primary" data-action="copy">${icon('copy')} Copy score</button></div>
        <div role="status" id="copied"></div>
      </div>`;
    $('foot').innerHTML=practice?'':('Next set in <span id="countdown" role="timer">'+untilTomorrow()+'</span>'+
       (playtest?'<button class="text-button" data-action="sets"><span>Try another set</span></button>':''));
  }
  function openDialog(title,content) {
    $('dialogTitle').textContent = title;
    $('contents').innerHTML=content;
    if (!$('modal').open) $('modal').showModal();
    $('modal').scrollTop=0;
  }
  function openSets() {
    if (!playtest) return;
    const d=today(), played=read(d);
    openDialog('Playtest sets',`
      <button data-action="today" class="pick main-pick"><strong>${dateLabel(d,true)}</strong><span>${played.guesses.length===5&&!played.revealed?'Results':played.guesses.length?'Resume':'Play daily'}</span></button>
      <h3>Try any set</h3>
      <p>Play as often as you like. Only the daily game counts toward your stats and streak. Switching sets ends a test run.</p>
      <div class="set-list">${sets.map((s,i)=>`<button data-set="${i}" class="pick">
        <span class="thumb" style="background-image:url('art/day${i+1}.webp')"></span>
        <b>Set ${i+1}</b><span>${s[0].title}${i===d.index?' · Today':''}</span></button>`).join('')}</div>`);
  }
  function streak(now=new Date()) {
    let length=0;
    for (let i=0; ;i++) {
      const d=day(new Date(now.getFullYear(),now.getMonth(),now.getDate()-i,12),sets.length);
      const progress=read(d);
      if(progress.guesses.length===5) length++;
      else if(i!==0) break;
    }
    return length;
  }
  function openStats() {
    const now = new Date();
    const recent = Array.from({length:7},(_,i)=>{
      const d=day(new Date(now.getFullYear(),now.getMonth(),now.getDate()-i,12),sets.length);
      const s=read(d);
      const done=s.guesses.length===5;
      return {d, done, points:result(sets[d.index],s.guesses).sum, count:s.guesses.length};
    });
    const completed=recent.filter(r=>r.done);
    const best=completed.length ? Math.max(...completed.map(x=>x.points)) : '–';
    openDialog('Your stats',`<p>You have a ${streak(now)}-day streak. Here’s your last week on this browser.</p>
      <div class="totals"><div><b>${completed.length} / 7</b>Days played</div><div><b>${best} / 500</b>Best score</div></div>
      ${recent.map(({d,done,count,points})=>`<div class="stat"><b>${dateLabel(d)}</b><span>${done?points+' / 500':count?count+' of 5 guessed':'–'}</span></div>`).join('')}`);
  }
  function help() {
    openDialog('How to play',`
      <p>You get <b>one set of five estimates each day</b>. Each guess is final. The questions get trickier as you go. Look for the unit beside each box, type a positive number and lock it in.</p>
      <p>Stuck? Try the free hint. After each guess, see how we estimated the answer. The cartoons are for fun and aren’t drawn to scale.</p>
      <h3>Close counts</h3>
      <p>Each question is worth 100 points. We score by the factor you’re off. If our estimate is 100, then 50 and 200 both earn 85 points.</p>
      <div class="stat"><b>Right on target</b><span>100 points</span></div>
      <div class="stat"><b>10× off</b><span>50 points</span></div>
      <div class="stat"><b>100× off or more</b><span>0 points</span></div>
      <h3>Your rank</h3>
      ${ranks.map((r,i)=>`<div class="stat"><b>${i+1} · ${r.name}</b><span>${r.min}+</span></div>`).join('')}
      <p>Finish all five to keep your streak going. Come back at local midnight for the next set.</p>
      ${playtest?'<p><b>Playtest mode is on.</b> Use the calendar to try all seven sets. These extra runs never affect daily stats.</p>':''}
      <button class="primary wide" data-action="close">Got it</button>`);
  }
  async function copyScore() {
    const r=result(questions(),state.guesses);
    const text=['How Big? · '+(practice?'Playtest set '+(active.index+1):dateLabel(active,true)),
      r.points.map(p=>p>=85?'🟩':p>=65?'🟦':p>=45?'🟨':p>=25?'🟧':'🟥').join(''),
      r.sum+'/500 · '+r.rank+'/5 · '+r.name].join('\n');
    try { await navigator.clipboard.writeText(text); $('copied').textContent='Copied without spoilers!'; }
    catch {
      openDialog('Copy your score','<textarea id="scoreText" readonly rows="4" aria-label="Score to copy"></textarea>');
      $('scoreText').value=text; $('scoreText').select();
    }
  }
  if (playtest) {
    $('dateStamp').outerHTML = '<button type="button" class="mini date" id="sets" aria-haspopup="dialog" aria-label="Choose a playtest set" title="Choose a playtest set">'+icon('calendar')+'<span id="date"></span>'+icon('chevron','tiny')+'</button>';
    $('sets').onclick=openSets;
  }
  $('stats').onclick=openStats;
  $('helpBtn').onclick=help;
  $('close').onclick=()=>$('modal').close();
  $('modal').addEventListener('click',e=>{
    const rect=$('modal').getBoundingClientRect();
    if(e.target===$('modal') && (e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)) $('modal').close();
  });
  document.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action],button[data-set]');
    if (!b || rollover()) return;
    const action=b.dataset.action;
    if(action==='next' && state.revealed) { state.revealed=false; save(); render(); }
    if(action==='close') $('modal').close();
    if(action==='copy') copyScore();
    if(!playtest) return;
    if(action==='sets') openSets();
    if(action==='today'||b.hasAttribute('data-set')) {
      const index=Number(b.dataset.set);
      if(action!=='today' && (!Number.isInteger(index)||!sets[index])) return;
      $('modal').close();
      practice=action!=='today';
      active=today();
      if(practice) active.index=index;
      state=practice?progress(null):read(active);
      hintOpen=false;
      draft='';
      render();
    }
  });
  function rollover() {
    if(practice) return false;
    const d=today();
    if (d.id===active.id) {
      if ($('countdown')) $('countdown').textContent=untilTomorrow();
      return false;
    }
    if ($('modal').open) $('modal').close();
    active=d;
    draft='';
    hintOpen=false;
    state=read(active);
    render(false);
    return true;
  }
  window.addEventListener('storage',event=>{
    if(practice || event.key!==prefix+active.id) return;
    const latest = read(active);
    if (latest.guesses.length > state.guesses.length ||
        (latest.guesses.length === state.guesses.length && !latest.revealed && state.revealed)) {
      draft=''; hintOpen=false; state=latest; render(false);
    }
  });
  window.addEventListener('focus',rollover);
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) rollover(); });
  setInterval(rollover,1000);
  render(false);
})();

