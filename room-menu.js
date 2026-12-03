(() => {
  const canvas=document.getElementById('unity-canvas');
  const root=document.createElement('section');
  root.id='room-menu';root.hidden=true;
  root.innerHTML='<div id="room-home"><h1 class="title-art"><button class="title-hit" type="button" aria-label="Fatal Clover"><span class="title-word">Fatal<i aria-hidden="true"></i></span> <span class="title-word">Clover<i aria-hidden="true"></i></span></button></h1><nav><button id="begin-room" title="새 게임 시작">시작</button><button id="continue-room" hidden>이어하기</button><button id="open-options">설정</button></nav></div>'+
    '<section id="room-options" hidden aria-labelledby="settings-title"><h1 id="settings-title">설정</h1><div id="room-sliders"></div><label>그래픽 품질<select name="quality"><option>낮음</option><option>중간</option><option>높음</option></select></label><label>전체 화면<input name="fullscreen" type="checkbox"></label><button type="button" id="restart-bankrupt" hidden>새 게임 · 홀덤 기록 초기화</button><footer><button id="defaults">기본값 복원</button><button id="back-room">뒤로 가기</button></footer></section>';
  const restart = document.createElement('button');
  restart.id = 'ending-restart';
  restart.type = 'button';
  restart.textContent = '재시작';
  restart.hidden = true;
  document.body.append(root, restart);
  let restartTarget = '';
  restart.onclick = event => {
    if (!ready || !restartTarget) return;
    const receiver = restartTarget;
    restartTarget = '';
    restart.hidden = true;
    window.roomInput.start(event, false);
    window.clover.player.SendMessage(receiver, 'RestartBankruptcy');
  };
  const $=s=>root.querySelector(s),options=$('#room-options');
  const showTitle = createTitleEffects($('.title-art'), root, () => window.roomMenu.effectsGain);
  const defs=[['master','전체 볼륨',0,1],['music','배경음 볼륨',0,1],['effects','효과음 볼륨',0,1],['sensitivity','마우스 감도',.03,.4],['brightness','화면 밝기',.65,1.55]];
  $('#room-sliders').innerHTML=defs.map(([k,n,l,h])=>'<label>'+n+'<output id="out-'+k+'"></output><input name="'+k+'" type="range" min="'+l+'" max="'+h+'" step=".01"></label>').join('');
  let prefs={},state='',ready=false;
  const send=(m,v)=>{if(ready)window.clover.player.SendMessage('RoomOpening',m,...(v===undefined?[]:[v]));};
  const save=()=>send('SetPreferences',JSON.stringify(prefs));
  function paint(k){$('#out-'+k).textContent=k==='sensitivity'?prefs[k].toFixed(2):Math.round(prefs[k]*100)+'%';}
  function screenMode(on){
    if(!document.fullscreenEnabled)return;
    if(on&&!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>{});
    if(!on&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  }
  options.addEventListener('input',e=>{
    const k=e.target.name;
    if(k==='fullscreen'){screenMode(e.target.checked);return;}
    if(k==='quality')prefs.quality=e.target.selectedIndex;
    else {prefs[k]=Number(e.target.value);paint(k);}
  });
  options.addEventListener('change',e=>{if(e.target.name!=='fullscreen')save();});
  document.addEventListener('fullscreenchange',()=>{prefs.fullscreen=!!document.fullscreenElement;options.querySelector('[name=fullscreen]').checked=prefs.fullscreen;if(state==='Settings')save();});
  const dialog = document.getElementById('fc-dialog');
  const cancel = dialog.querySelector('[data-cancel]');
  const ok = dialog.querySelector('[data-ok]');
  function message(text, confirm) {
    dialog.querySelector('p').textContent = text;
    cancel.hidden = !confirm;
    ok.onclick = event => {
      dialog.close();
      if (confirm) confirm(event);
    };
    if (!dialog.open) dialog.showModal();
    (confirm ? cancel : ok).focus();
  }
  cancel.onclick = () => dialog.close();
  $('#restart-bankrupt').onclick = () => {
    message('칩, 전적, 아이템, 스킬과 열쇠 진행을 초기화하고 새로 시작하시겠습니까?', event => {
      send('Back');
      startRoom(event,'BeginGame');
    });
  };
  $('#open-options').onclick=()=>send('OpenSettings');
  $('#back-room').onclick=()=>send('Back');
  $('#defaults').onclick=()=>{screenMode(false);send('ResetSettings');};
  function startRoom(event,method){
    if(!ready || $('#begin-room').disabled)return;
    $('#begin-room').disabled=$('#continue-room').disabled=$('#open-options').disabled=true;
    showTitle(false);
    const goingFullscreen=prefs.fullscreen&&document.fullscreenEnabled&&!document.fullscreenElement;
    window.roomInput.start(event,goingFullscreen);
    if(goingFullscreen)screenMode(true);
    send(method);
  }
  $('#begin-room').onclick=e=>startRoom(e,'BeginGame');
  $('#continue-room').onclick=e=>startRoom(e,'ContinueGame');
  root.addEventListener('keydown',e=>{if(state==='Settings'&&e.key==='Escape')send('Back');});
  window.roomMenu={
    message,
    setRestartTarget(receiver) {
      restartTarget = receiver;
      restart.hidden = !receiver;
      if (receiver) restart.focus({preventScroll:true});
    },
    ready(){
      ready=true;root.hidden=!['MainMenu','Settings'].includes(state);
      showTitle(state==='MainMenu');
    },
    get musicGain(){return (prefs.master??1)*(prefs.music??1);},
    get effectsGain(){return (prefs.master??1)*(prefs.effects??1);},
    update(next,settings){
      const changed=state!==next;state=next;prefs=settings;
      canvas.style.filter=prefs.brightness===1?'':'brightness('+prefs.brightness+')';
      root.hidden=!ready||!['MainMenu','Settings'].includes(state);
      $('#room-home').hidden=state!=='MainMenu';options.hidden=state!=='Settings';
      showTitle(ready && state==='MainMenu');
      if(state==='MainMenu'){
        $('#begin-room').disabled=$('#continue-room').disabled=$('#open-options').disabled=false;
        $('#continue-room').hidden=!window.clover.hasRecord();
      }
      if(state==='Settings'){
        $('#restart-bankrupt').hidden=!window.clover.isBankrupt();
        for(const [k] of defs){options.querySelector('[name='+k+']').value=prefs[k];paint(k);}
        options.querySelector('select').selectedIndex=prefs.quality;
        const full=options.querySelector('[name=fullscreen]');full.disabled=!document.fullscreenEnabled;full.checked=!!document.fullscreenElement;
        if(changed)options.querySelector('input').focus({preventScroll:true});
      }
    }
  };

  function createTitleEffects(title, menu, effectsGain) {
    const hit = title.querySelector('.title-hit');
    const words = [...hit.querySelectorAll('.title-word')];
    const layer = document.createElement('canvas');
    layer.className = 'title-particles';
    layer.setAttribute('aria-hidden', 'true');
    layer.hidden = true;
    menu.append(layer);
    const ctx = layer.getContext('2d');
    const pool = Array.from({length: 64}, () => ({life: 0}));
    const roll = new Uint32Array(1);
    let active = false, visit = 0, frame = 0, formedAt = null;
    let letters, bounce, audio, voices = 0;

    // Sample the shipped 16-pixel typeface. The zero-height inline anchors
    // place each transparent canvas on the very same baseline as its word.
    function sampleWord(word) {
      const text = word.firstChild.data, pad = 13;
      const mask = document.createElement('canvas');
      const ink = mask.getContext('2d');
      const font = '16px DungGeunMo';
      ink.font = font;
      const advance = ink.measureText(text).width;
      mask.width = Math.ceil(advance);
      mask.height = 20;
      ink.font = font;
      ink.fillText(text, 0, 16);
      const alpha = ink.getImageData(0, 0, mask.width, mask.height).data;
      const plane = document.createElement('canvas');
      plane.width = mask.width + 2 * pad;
      plane.height = mask.height + 2 * pad;
      plane.style.width = plane.width / 16 + 'em';
      plane.style.height = plane.height / 16 + 'em';
      plane.style.left = -(advance + pad) / 16 + 'em';
      plane.style.top = -(16 + pad) / 16 + 'em';
      word.lastElementChild.append(plane);
      const brush = plane.getContext('2d');
      brush.fillStyle = getComputedStyle(title).color;
      const cells = [];
      for (let i = 0; i < alpha.length; i += 4) {
        if (alpha[i + 3] >= 128) cells.push({x: pad + (i / 4) % mask.width, y: pad + Math.floor(i / 4 / mask.width)});
      }
      return {plane, brush, cells};
    }

    function formTitle(now) {
      const elapsed = (now - formedAt) / 1200;
      if (elapsed >= 1) {
        formedAt = null;
        title.classList.remove('forming');
        return;
      }
      for (const {plane, brush, cells} of letters) {
        brush.clearRect(0, 0, plane.width, plane.height);
        for (const c of cells) {
          const progress = Math.max(0, (elapsed - c.delay) / (1 - c.delay));
          const scatter = (1 - progress) ** 2;
          brush.globalAlpha = 1 - 0.48 * scatter;
          brush.fillRect(Math.round(c.x + c.dx * scatter), Math.round(c.y + c.dy * scatter), 1, 1);
        }
      }
    }

    function sprite(rows, palette) {
      const image = document.createElement('canvas');
      image.width = rows[0].length;
      image.height = rows.length;
      const pen = image.getContext('2d');
      rows.forEach((row, y) => [...row].forEach((pixel, x) => {
        if (pixel === '.') return;
        pen.fillStyle = palette[Number(pixel)];
        pen.fillRect(x, y, 1, 1);
      }));
      return image;
    }
    const coin = sprite([
      '...0000...', '.00133200.', '0123332210', '0231212120', '0231312120',
      '0231332120', '0231112120', '0122222110', '.00111100.', '...0000...'
    ], ['#365220','#658b32','#a5d654','#d6f48a']);
    const clover = sprite([
      '..011...011..', '.12331.12331.', '0123320123320', '0122320223220',
      '.01222122220.', '..001222100..', '..012322210..', '.12222022321.',
      '0123320123320', '012320.012320', '.0110.1.0110.', '.....12......', '....12.......'
    ], ['#385d28','#78ad43','#b9eb70','#e1ffab']);

    function sizeLayer() {
      const scale = Math.min(1, 1024 / innerWidth, 640 / innerHeight);
      const width = Math.max(1, Math.round(innerWidth * scale));
      const height = Math.max(1, Math.round(innerHeight * scale));
      if (layer.width !== width || layer.height !== height) {
        layer.width = width; layer.height = height;
      }
      ctx.setTransform(width / innerWidth, 0, 0, height / innerHeight, 0, 0);
      ctx.imageSmoothingEnabled = false;
    }
    function drawParticles(now) {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      let live = false;
      for (const p of pool) {
        if (!p.life) continue;
        const age = (now - p.born) / 1000;
        if (age >= p.life) { p.life = 0; continue; }
        live = true;
        const x = p.x + p.vx * age, y = p.y + p.vy * age + p.gravity * age * age / 2;
        const art = p.rare ? clover : coin;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (p.life - age) / 0.25);
        ctx.translate(Math.round(x), Math.round(y));
        ctx.rotate(Math.round((p.angle + p.spin * age) * 12 / Math.PI) * Math.PI / 12);
        const width = art.width * p.unit * (p.rare ? 1 : 0.45 + 0.55 * Math.abs(Math.cos(p.spin * age)));
        const height = art.height * p.unit;
        ctx.drawImage(art, -width / 2, -height / 2, width, height);
        if (p.rare) {
          ctx.globalAlpha *= Math.max(0, Math.sin(11 * age));
          ctx.fillStyle = '#dfffac';
          ctx.fillRect(width / 2, -height / 2, 3 * p.unit, p.unit);
          ctx.fillRect(width / 2 + p.unit, -height / 2 - p.unit, p.unit, 3 * p.unit);
        }
        ctx.restore();
      }
      layer.hidden = !live;
    }
    function tick(now) {
      frame = 0;
      if (formedAt !== null) formTitle(now);
      if (!layer.hidden) drawParticles(now);
      if (formedAt !== null || !layer.hidden) schedule();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(tick);
    }

    function rareClick() {
      // Reject the incomplete bucket so all 10,000 outcomes are equiprobable.
      const limit = 0x100000000 - 0x100000000 % 10000;
      do { crypto.getRandomValues(roll); } while (roll[0] >= limit);
      return roll[0] % 10000 === 0;
    }
    function freeParticle() {
      const free = pool.find(p => !p.life);
      if (free) return free;
      return pool.reduce((old, p) => {
        if (old.rare !== p.rare) return old.rare ? p : old;
        return p.born < old.born ? p : old;
      });
    }
    function chime() {
      const volume = effectsGain();
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio || volume <= 0 || voices >= 4) return;
      if (!audio) audio = new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const context = audio, t = context.currentTime;
      const tone = context.createOscillator(), gain = context.createGain();
      tone.type = 'square';
      tone.frequency.setValueAtTime(784, t);
      tone.frequency.setValueAtTime(1175, t + 0.045);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.035 * volume, t + 0.005);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.000001, 0.0001 * volume), t + 0.13);
      tone.connect(gain).connect(context.destination);
      voices++;
      tone.onended = () => {
        tone.disconnect(); gain.disconnect();
        if (audio === context) voices--;
      };
      tone.start(t); tone.stop(t + 0.135);
    }

    hit.addEventListener('click', event => {
      if (!active) return;
      const rect = words[0].getBoundingClientRect();
      const x = event.detail ? event.clientX : rect.left + rect.width / 2;
      const y = event.detail ? event.clientY : rect.top + rect.height / 2;
      const count = 8 + Math.floor(Math.random() * 5);
      const lucky = rareClick() ? Math.floor(Math.random() * count) : -1;
      const now = performance.now(), offset = Math.random() * Math.PI * 2;
      const unit = Math.min(2.4, Math.max(1, rect.height / 65));
      if (layer.hidden) sizeLayer();
      layer.hidden = false;
      for (let i = 0; i < count; i++) {
        const p = freeParticle();
        const angle = offset + (i + Math.random() * 0.6) * 2 * Math.PI / count;
        const speed = (45 + Math.random() * 45) * unit;
        p.x = x; p.y = y; p.born = now; p.rare = i === lucky;
        p.unit = unit * (0.8 + Math.random() * 0.3);
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed - 40 * unit;
        p.gravity = (160 + Math.random() * 35) * unit;
        p.angle = (Math.random() - 0.5) * 0.75;
        p.spin = (Math.random() < 0.5 ? -1 : 1) * (p.rare ? 1.4 : 3 + Math.random() * 5);
        p.life = p.rare ? 1.5 : 0.8 + Math.random() * 0.4;
      }
      schedule();
      if (hit.animate) {
        const start = bounce ? getComputedStyle(hit).transform : 'none';
        bounce?.cancel();
        bounce = hit.animate([{transform:start}, {transform:'scale(1.05)', offset:0.3}, {transform:'none'}],
          {duration:180, easing:'ease-out'});
      }
      chime();
    });
    window.addEventListener('resize', () => { if (!layer.hidden) sizeLayer(); });

    return function showTitle(show) {
      if (active === show) return;
      active = show;
      const token = ++visit;
      if (show) {
        title.classList.add('forming');
        document.fonts.load('16px DungGeunMo', 'Fatal Clover').then(faces => {
          if (!active || token !== visit) return;
          if (!faces.length) { title.classList.remove('forming'); return; }
          if (!letters) letters = words.map(sampleWord);
          for (const {cells} of letters) for (const c of cells) {
            const angle = Math.random() * 2 * Math.PI, distance = 4 + 8 * Math.random();
            c.dx = Math.cos(angle) * distance; c.dy = Math.sin(angle) * distance;
            c.delay = Math.random() * 0.32;
          }
          formedAt = performance.now();
          formTitle(formedAt);
          schedule();
        }).catch(() => { if (token === visit) title.classList.remove('forming'); });
      } else {
        cancelAnimationFrame(frame); frame = 0; formedAt = null;
        title.classList.remove('forming');
        for (const {plane, brush} of letters || []) brush.clearRect(0, 0, plane.width, plane.height);
        bounce?.cancel(); bounce = null;
        for (const p of pool) p.life = 0;
        layer.hidden = true;
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        if (audio) { audio.close().catch(() => {}); audio = null; voices = 0; }
      }
    };
  }
})();
