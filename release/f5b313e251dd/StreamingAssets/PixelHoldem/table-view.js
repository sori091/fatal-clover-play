/* Presentation shared by the live table and Byron's training table. */
const CloverTable = (() => {
  const icons = {
    menu:'M4 5h16v3H4zm0 6h16v3H4zm0 6h16v3H4z',
    bag:'M7 3h3V1h5v2h2v3h3v2h2v13h-3v2H5v-2H2V9h2V6h3zm3 1v2h4V4zm-4 5v5h4v-2h5v2h3V9zm0 7v4h12v-4h-4v2h-4v-2z',
    shop:'M11 1h3v3h5v2h2v3h-4V7h-7v3h6v2h4v2h2v4h-2v2h-6v3h-3v-3H6v-2H3v-3h4v2h9v-3h-7v-2H5v-2H3V7h2V5h6z',
    chip:'M6 4h12v2h3v2h2v8h-2v2h-3v2H6v-2H3v-2H1V8h2V6h3zm1 3v2H5v5h2v2h10v-2h2V9h-2V7z',
    revolver:'M13 2h9v3h-2v2h-2v2h-3v3h-2v2h-2v3H9l-2 5H3l-2-3 4-8H3V8h4l3-4h3zm-4 8v3h3v-3zm-2-3v2h2V7z',
    joker:'M4 2h16v20H4zm2 2v16h12V4zm2 7 2-4 2 2 2-3 2 6-2-1v4h-4v-4z',
    focus:'M11 1h3l-3 8h7L8 23l3-10H5z'
  };
  function icon(name) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="${icons[name]}"/></svg>`;
  }
  function chips() {
    return `<svg class="chip-piles" viewBox="0 0 68 29" shape-rendering="crispEdges" aria-hidden="true">${[[2,12,2],[45,9,3],[21,4,5]].map(([x,y,n])=>Array.from({length:n},(_,i)=>`<g transform="translate(${x} ${y+(n-i-1)*3})"><path fill="#031e14" d="M3 0h12v1h3v2h2v5h-2v2h-3v1H4v-1H1V8H0V3h2V1h1z"/><path fill="#69c888" d="M4 1h10v1h3v2h-2v1H4V4H2V3h2zM2 6h2v2H2zm4 2h5v1H6zm8-2h3v2h-3z"/><path fill="#bef3b6" d="M5 2h8v1H5z"/></g>`).join('')).join('')}</svg>`;
  }
  const lamp='<div class="lamp" aria-hidden="true"><i></i><b></b></div>';
  function cardFace(c) {
    if (!c || c==='?') return '';
    const rank=c[0]==='T'?'10':c[0],suit=c[1];
    return `<b class="corner">${rank}<small>${suit}</small></b><span class="pip">${suit}</span><b class="tail" aria-hidden="true">${rank}</b>`;
  }
  function face(c,hidden=false) {
    const back=!c||hidden, label=back?'카드 뒷면':c==='?'?'조커':c;
    return `<span role="img" aria-label="${label}" class="card ${back?'back':c==='?'?'wild':'♥♦'.includes(c[1])?'red':''}">${back?'':c==='?'?'<b class="corner">JK</b><span class="pip">★</span>':cardFace(c)}</span>`;
  }
  const felt='<div class="felt" aria-hidden="true"></div>';
  const dealer='<div class="dealer"><span id="dealer-name" class="plaque"></span><i class="byron" role="img" aria-label="상대 딜러"></i></div>';
  function frameButton(action,name,img){
    return `<button class="frame shortcut ${action}" data-table="${action}" aria-label="${name}">${icon(img)}<span>${name}</span></button>`;
  }
  const stylesheet='<link rel="stylesheet" href="table-view.css">';
  function gameMarkup(){
    return stylesheet+`<main class="app">
    <section class="scene" aria-label="홀덤 테이블">${felt}${lamp}
      <div class="top"><button class="frame menu-toggle" data-table="menu" aria-label="게임 메뉴" aria-expanded="false">${icon('menu')}</button><div class="menu-list frame" data-pop="menu" hidden><button data-table="pause">일시 정지</button><button data-table="settings">설정</button><button data-table="tutorial">튜토리얼</button></div></div>
      ${dealer}
      <div class="wallet frame"><div><span>POT</span><b id="pot"></b></div><div><span>내 칩</span><b id="balance"></b></div></div>
      <aside class="info frame"><section><h3>족보 확률</h3><div id="odds"></div></section><hr><b id="myRank"></b><div class="round">제 <b id="matchNo"></b>판 · <b id="roundNo"></b> / 5</div><div id="roundDots"></div>
      <details><summary>대결 정보</summary><div class="sub"></div><b id="campaign-tier"></b><div id="campaign-wins"></div><div class="meter"><i id="campaign-progress"></i></div><small id="campaign-next"></small><div>상대 <b id="matchAi"></b></div><div>승 <b id="matchMine"></b> · 패 <b id="matchTheirs"></b> · 무 <b id="matchTies"></b></div><div>누적 <b id="matchesDone"></b>판 · <b id="matchStreak"></b>연승</div></details></aside>
      <aside class="special frame"><h3>특수 카드</h3><button data-table="skills" class="skill"><i>${icon('revolver')}</i><span>행운의 리볼버 <b id="loaded-count"></b></span></button><button data-table="skills" class="skill"><i>${icon('joker')}</i><span>조커 <b id="joker-count"></b></span></button><small id="special-note"></small><hr><small>상대 스킬</small><b id="enemy-skill-name"></b><small id="enemy-skill-state"></small><small id="enemy-skill-event"></small><details class="enemy-skill-log"><summary>발동 기록</summary><ol id="enemy-skill-log"></ol></details></aside>
      <div class="middle"><div class="rival"><span id="aiName"></span><span id="aiChips"></span><span id="aiStatus"></span><div id="aiHand" class="cards"></div></div>
      <div class="pot-art">${chips()}<span id="street"></span></div><div id="board" class="cards" aria-label="공용 카드"></div>
      <div id="notice" role="status"></div><div id="myHand" class="cards" aria-label="내 손패"></div><small class="my-bet"><span id="myStatus"></span> <span id="buttonMarker"></span></small></div>
      ${frameButton('inventory','인벤토리','bag')}${frameButton('shop','상점','shop')}
      <section class="float frame inventory-box" data-pop="inventory" aria-label="인벤토리" hidden><header><h3>인벤토리</h3><button data-table="close" aria-label="인벤토리 닫기">×</button></header><div id="inventory-list"></div></section>
    </section>
    <section class="controls"><div class="state-line"><b id="turn"></b><span id="call"></span></div><div class="actions"><button id="fold">FOLD</button><button id="check">CHECK</button><button id="raise">RAISE</button><button id="allin">ALL-IN</button></div><label class="slider">RAISE TO <input id="amount" type="range" step="1" value="60"><output id="amountText"></output></label></section>
    <section id="pick" class="float frame pick" aria-label="쇼다운 카드 선택"><h3>승부에 사용할 다섯 장을 선택하세요</h3><div id="pickCards" class="cards"></div><p id="pickRank"></p><button id="pickBest">최선의 5장 선택</button> <button id="pickConfirm">이 패로 승부!</button></section>
    <div id="round-result" class="result-backdrop" hidden>
      <section class="result-dialog frame" role="dialog" aria-labelledby="result-title">
        <p id="result-round"></p><h2 id="result-title"></h2>
        <p id="chip-change"></p>
        <div class="scoreboard">${['내 승리','상대 승리'].map((label,i)=>`<div><span>${label} <b id="score-${i}"></b></span><div class="pips" aria-hidden="true"><i></i><i></i><i></i></div></div>`).join('')}</div>
        <div class="result-actions"><button id="result-shop" data-table="shop" hidden>상점</button><button id="next-round"></button></div>
      </section>
    </div>
    <section id="bankruptcy-notice" class="float frame" hidden><h3>파산 · 게임 종료</h3><p>보유 칩이 0입니다.</p><button data-table="settings">설정 열기</button></section></main>`;
  }
  function renderResult(root,s){
    const q=id=>root.getElementById(id), overlay=q('round-result');
    const final=s.phase==='shopping', visible=final||s.phase==='roundOver';
    const entering=visible && overlay.hidden;
    overlay.hidden=!visible;
    for(const node of root.querySelectorAll('.scene,.controls,#pick'))node.inert=visible;
    if(!visible)return;
    const last=s.roundResults.at(-1);
    const winner=final?(s.matchWins[0]>=3?0:s.matchWins[1]>=3?1:-1):last;
    const word=w=>w===0?'승리':w===1?'패배':'무승부';
    q('result-round').textContent='제 '+s.match+'판 · 라운드 '+s.round+(final?' · '+word(last):'');
    q('result-title').textContent=(final?'최종 ':'')+word(winner);
    q('result-title').dataset.outcome=winner===0?'win':winner===1?'lose':'draw';
    const delta=s.lastChipDelta;
    q('chip-change').textContent=Number.isSafeInteger(delta)?
      '이번 라운드 손익  '+(delta>0?'+':'')+delta.toLocaleString('ko-KR')+' 칩':'이번 라운드 손익 · 이전 기록 없음';
    root.querySelectorAll('.pips').forEach((row,side)=>{
      q('score-'+side).textContent=s.matchWins[side];
      [...row.children].forEach((pip,index)=>pip.classList.toggle('filled',index<s.matchWins[side]));
    });
    q('result-shop').hidden=!final;
    const next=q('next-round');
    next.textContent=final?(winner===0?'다음 상대 →':'다음 대결 →'):'다음 라운드 →';
    if(entering)next.focus({preventScroll:true});
  }
  function extras(root,game,can,names) {
    const s=game.s, q=id=>root.getElementById(id);
    const settled=['shopping','bankrupt','roundOver'].includes(s.phase), winner=s.roundResults.at(-1);
    const expression=settled?(winner===1?'win':winner===0?'lose':'idle'):s.turn===1&&s.phase==='betting'?'think':'idle';
    root.querySelector('.byron').dataset.face=expression;
    q('dealer-name').textContent=s.aiName;
    renderResult(root,s);
    q('loaded-count').textContent=`${s.loaded} / ${game.magazine}`;
    q('joker-count').textContent=game.jokerCount+'장';
    const inv=q('inventory-list');
    if (!inv.children.length) {
      names.forEach((name,i)=>{
        const row=document.createElement('div'), use=document.createElement('button');
        row.innerHTML=CloverShop.itemIcon(i);row.append(document.createElement('span'),use);use.dataset.use=i;use.textContent='사용';use.setAttribute('aria-label',name+' 사용');inv.append(row);
      });
      const key=document.createElement('p');inv.append(key);
    }
    names.forEach((name,i)=>{
      const row=inv.children[i];row.children[1].textContent=`${name} × ${s.inventory[i]}`;
      row.lastChild.disabled=!can||!s.inventory[i]||s.itemUsed[i];
    });
    inv.lastChild.textContent=['','열쇠 · 배송 완료','열쇠 · 획득 완료','열쇠 · 문 잠금 해제'][s.roomEscape]||'';
  }
  const portrait='<img class="portrait" src="byron-portrait.png" alt="">';
  function lesson(t) {
    if(t.step===11)return `<main class="lesson lesson-finish" data-step="11">
      <div class="lesson-table" aria-hidden="true">${felt}${lamp}</div>
      ${portrait}<section class="lesson-clear frame" aria-labelledby="clear-title">
        <h2 id="clear-title">✦ 튜토리얼 완료 ✦</h2>
        <strong lang="en">TUTORIAL CLEAR</strong>
        <p>이제 모든 준비가 끝났습니다.<br>당신의 행운을 시험해 보세요.</p>
        <button type="button" data-action>바탕화면으로 돌아가기</button>
      </section></main>`;
    const p=t.step,s=t.state,visible=t.visible,[lead,speech]=t.speech;
    const show=(name,yes)=>yes?' data-highlight="'+name+'"':'';
    const pick=p===9?`<section class="exercise frame" data-highlight="pick"><b>사용할 다섯 장 · ${s.selected.length} / 5</b><div class="selection-cards cards">${[...t.hand,...t.board].map((c,i)=>t.card(c,{index:i,picked:s.selected.includes(i)})).join('')}</div><small>${s.selected.length===5?'선택한 패 · '+rankNames[five(s.selected.map(i=>[...t.hand,...t.board][i]))[0]]:'손패와 공용 카드에서 고르세요.'}</small> <button data-hint>조합 힌트</button></section>`:'';
    return `<main class="lesson" data-step="${p}"><section class="lesson-table">
      ${felt}${lamp}<div class="lesson-side left frame"><h3>테이블</h3><span>공용 카드</span><b>${visible} / 5</b>${t.options.completed?'<button data-replay>다시 배우기</button>':''}</div>
      <div class="lesson-step plaque">✦ 튜토리얼 ${Math.min(p+1,12)} / 12 ✦</div>
      <div class="lesson-side right frame"${show('pot',[3,5,7].includes(p))}><h3>연습 칩</h3><span>POT</span><b>${s.outcome?0:t.paid*2}</b><span>내 칩</span><b>${(s.outcome?1620:1500-t.paid).toLocaleString('ko-KR')}</b>${[3,5,7].includes(p)?`<span>이번 배팅</span><b>+${{3:20,5:40,7:60}[p]}</b>`:''}</div>
      <div class="lesson-center">${p>0?`<div class="rival tutorial-rival"><span>???</span><div class="cards">${['9♣','9♦'].map(c=>t.card(c,{hidden:!s.outcome,small:true})).join('')}</div></div>`:''}
      <div class="lesson-pot" aria-hidden="true">${chips()}</div><div class="cards lesson-board" aria-label="공용 카드"${show('board',[1,6,8].includes(p))}>${t.board.map((c,i)=>t.card(c,{hidden:i>=visible})).join('')}</div>
      ${t.dealt||p===4?`<div class="cards lesson-hand" aria-label="당신의 손패"${show('hand',p===4)}>${t.hand.map(c=>t.card(c,{hidden:!t.dealt})).join('')}</div>`:''}</div>
      ${p===2?'<section class="exercise frame" data-highlight="ranks">'+t.ranks()+'</section>':''}${pick}${p===10&&s.outcome?'<section class="exercise frame">'+t.outcome()+'</section>':''}</section>
      <section class="dialogue frame" aria-label="???의 설명"><b class="speaker plaque">✦ ??? ✦</b>${portrait}<div class="dialogue-copy"><h2>${lead}</h2><p>${speech}</p><div role="status">${t.feedback}</div></div><button class="lesson-primary" data-action ${p===9&&s.selected.length!==5?'disabled':''}>${t.primary} ▾</button></section></main>`;
  }
  return {gameMarkup,extras,lesson,face,cardFace};
})();

