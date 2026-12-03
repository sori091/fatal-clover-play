(() => {
  const canvas = document.getElementById('unity-canvas');
  let frame, loading, preparing = false, active = false, receiver, last = '';

  const signal = document.createElement('canvas');
  signal.width = 128;
  signal.height = 64;
  signal.hidden = true;
  signal.setAttribute('role','img');
  signal.style.cssText = 'position:fixed;image-rendering:pixelated;z-index:1;background:#102216';
  document.body.append(signal);
  const ctx = signal.getContext('2d', {alpha:false});
  const pixels = ctx.createImageData(signal.width, signal.height);
  let signalFrame = 0, signalDone = false, desktopReady = false, terminalSignal = false;

  function reveal() {
    if (!active || terminalSignal || !signalDone || !desktopReady) return;
    signal.hidden = true;
    frame.style.pointerEvents='auto';
    frame.inert=false;
    frame.hidden = false;
    frame.contentWindow.pauseDesktop?.(false);
    frame.contentWindow.focus();
  }

  const bootLength = 6000;
  let bootStarted = null;
  const biosLines = [
    [0, 20, 'PIXEL SYSTEMS BIOS v1.04'],
    [110, 38, 'Copyright (C) 1995'],
    [330, 76, 'CPU .............. OK'],
    [480, 94, 'Memory ........... 16384 KB'],
    [670, 112, 'Hard Disk ........ DETECTED'],
    [850, 130, 'System Check ..... OK'],
    [1090, 161, 'USER IDENTIFIED.'],
    [1330, 179, 'ROOM 201 — CONNECTED.'],
    [1660, 211, 'Booting PIXEL 98...']
  ];

  function resizeSignal(width, height) {
    if (signal.width === width && signal.height === height) return;
    signal.width = width;
    signal.height = height;
  }

  function paintNoise(red = false) {
    const band = Math.floor(Math.random()*61);
    for (let y=0; y<64; y++) {
      const slip = y>=band && y<band+3 ? 9 : 0;
      for (let x=0; x<128; x++) {
        let g = 25 + Math.random()*32 + (y%3 ? 7 : -9);
        if (slip && (x+slip)%31<15) g+=14;
        const i=(128*y+x)*4;
        pixels.data[i]=red ? g*1.45 : g*.24; pixels.data[i+1]=red ? g*.22 : g;
        pixels.data[i+2]=red ? g*.16 : g*.46; pixels.data[i+3]=255;
      }
    }
    ctx.putImageData(pixels,0,0);
  }

  function startSignal(red = false) {
    cancelAnimationFrame(signalFrame);
    signalDone = false;
    resizeSignal(128, 64);
    signal.setAttribute('aria-label', 'CRT');
    const start = performance.now();
    function paint(now) {
      if (!active) return;
      paintNoise(red);
      if (now-start < (red ? 300 : 150)) signalFrame=requestAnimationFrame(paint);
      else if (red) blackSignal();
      else {signalDone=true;reveal();}
    }
    paint(start);
  }

  // One notched leaf, reflected around the rosette. The stem grows out behind it.
  function makeClover() {
    const stamp = document.createElement('canvas');
    stamp.width = 36; stamp.height = 36;
    const pen = stamp.getContext('2d');
    pen.fillStyle = '#39764b';
    for (let i=0; i<15; i++) pen.fillRect(16 + Math.floor(i*i/25), 17+i, 3, 2);
    const leaf = [
      '    hhhg   ', '   hlllgg  ', '   hlllmgg ', ' hh mmlmmgg',
      'hllmmmmmmgg', 'hlllmmvmmgg', 'hllmmmmvmgg', 'gmmmmmmmvgg',
      ' gmmmmmmmvx', '  gggggggvx', '    ggggxxx'
    ];
    const colors = {h:'#b1ee95', l:'#90d983', m:'#6db973', g:'#49965e', v:'#559f60', x:'#337949'};
    for (const dx of [-1,1]) for (const dy of [-1,1]) {
      leaf.forEach((line,y)=>{
        for (let x=0; x<line.length; x++) {
          const color = colors[line[x]];
          if (!color) continue;
          pen.fillStyle = color;
          pen.fillRect(17 + dx*(11-x), 14 + dy*(11-y), 1, 1);
        }
      });
    }
    pen.fillStyle = '#80ca79';
    pen.fillRect(16,13,3,3);
    return stamp;
  }

  let clover;
  function paintBios(elapsed) {
    ctx.font = '16px DungGeunMo, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8ad38b';
    let cursorX = 19, cursorY = 20;
    for (const [at,y,line] of biosLines) {
      if (elapsed < at) break;
      const visible = line.slice(0, Math.floor((elapsed-at)/4));
      ctx.fillText(visible,19,y);
      cursorX = 20 + Math.ceil(ctx.measureText(visible).width);
      cursorY = y;
    }
    if (elapsed >= 220) {
      ctx.fillStyle = '#2c5f41';
      ctx.fillRect(19,57,410,1);
    }
    if (Math.floor(elapsed/145)%2 === 0) {
      ctx.fillStyle = '#9cdd97';
      ctx.fillRect(cursorX,cursorY+1,7,2);
    }
  }

  function paintLoader(elapsed) {
    const ready = elapsed >= 5500;
    clover ??= makeClover();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(clover,170,4,108,108);
    ctx.textAlign = 'center';
    ctx.font = '40px DungGeunMo, monospace';
    ctx.fillStyle = '#244d34';
    ctx.fillText('PIXEL 98',226,145);
    ctx.fillStyle = '#a4dfa1';
    ctx.fillText('PIXEL 98',224,143);
    ctx.font = '16px DungGeunMo, monospace';
    ctx.fillStyle = '#81c48a';
    ctx.fillText(ready ? 'SYSTEM READY' : 'LOADING SYSTEM...',224,169);
    const progress = elapsed - 2500;
    const blocks = Math.min(5, Math.floor(progress/85))
      + Math.min(6, Math.floor(Math.max(0,progress-790)/100))
      + Math.min(3, Math.floor(Math.max(0,progress-1680)/100))
      + Math.min(6, Math.floor(Math.max(0,progress-2370)/100));
    ctx.fillStyle = '#3e7150';
    ctx.fillRect(132,178,184,14);
    ctx.fillStyle = '#081910';
    ctx.fillRect(133,179,182,12);
    for (let i=0; i<20; i++) {
      ctx.fillStyle = i < blocks ? '#78bd7b' : '#163222';
      ctx.fillRect(135+9*i,181,7,8);
    }
    ctx.fillStyle = '#699876';
    ctx.font = '16px DungGeunMo, monospace';
    ctx.fillText('PIXEL SYSTEMS © 1995',224,220);
  }

  function startBoot(start) {
    cancelAnimationFrame(signalFrame);
    signalDone = false;
    let lastFrame = -1;
    function paint(now) {
      if (!active || terminalSignal) return;
      const elapsed = now - start;
      if (elapsed >= bootLength) {
        bootStarted = null;
        signalDone = true;
        reveal();
        return;
      }
      signalFrame = requestAnimationFrame(paint);
      const tick = Math.floor(elapsed / 42);
      if (tick === lastFrame) return;
      lastFrame = tick;
      const label = elapsed < 500 ? 'CRT' : elapsed < 2500 ? 'PIXEL SYSTEMS BIOS' :
        elapsed < 5500 ? 'LOADING SYSTEM...' : 'SYSTEM READY';
      if (signal.getAttribute('aria-label') !== label) signal.setAttribute('aria-label',label);
      if (elapsed < 500) {
        resizeSignal(128,64);
        paintNoise();
        return;
      }
      resizeSignal(448,232);
      ctx.fillStyle = '#030b07';
      ctx.fillRect(0,0,448,232);
      if (elapsed < 2500) paintBios(elapsed-500);
      else paintLoader(elapsed);
      ctx.fillStyle = 'rgba(2,14,8,.13)';
      for (let y=2; y<232; y+=3) ctx.fillRect(0,y,448,1);
      if (elapsed >= 2500) {
        ctx.fillStyle = 'rgba(148,204,150,.15)';
        for (let i=0; i<7; i++) ctx.fillRect(Math.random()*448|0,Math.random()*232|0,1,1);
        if (tick%13 === 0) {
          ctx.fillStyle = 'rgba(1,8,3,.035)';
          ctx.fillRect(0,0,448,232);
        }
      }
      if (elapsed > 5910) {
        ctx.fillStyle = 'rgba(0,4,1,' + Math.min(1,(elapsed-5910)/90) + ')';
        ctx.fillRect(0,0,448,232);
      }
    }
    paint(performance.now());
  }

  function blackSignal() {
    cancelAnimationFrame(signalFrame);
    ctx.fillStyle='#000';
    ctx.fillRect(0,0,signal.width,signal.height);
  }

  // Runs in the desktop's own window, before any of its original scripts.
  function installHost(newRunId) {
    window.fcNewGameId = newRunId;
    const later = window.setTimeout.bind(window), cancel = window.clearTimeout.bind(window);
    if (window.AudioNode) {
      const connect = AudioNode.prototype.connect;
      // Music has its own volume control. Only sound effects use the desktop effects bus.
      window.connectDesktopMusic = gain => connect.call(gain,gain.context.destination);
      const buses = new WeakMap();
      AudioNode.prototype.connect = function(target,...ports) {
        if (target === this.context.destination) {
          let bus = buses.get(this.context);
          if (!bus) {
            bus = this.context.createGain();
            connect.call(bus,target);
            buses.set(this.context,bus);
          }
          bus.gain.value = parent.roomMenu.effectsGain;
          target = bus;
        }
        return connect.call(this,target,...ports);
      };
    }
    const timers = new Map();
    let serial = 0, paused = !parent.clover.desktopRunning;
    function arm(t) {
      t.due = performance.now() + t.left;
      t.native = later(() => {
        if (!t.repeat) timers.delete(t.id);
        else { t.left = t.delay; arm(t); }
        t.fn(...t.args);
      }, t.left);
    }
    function schedule(fn, delay, args, repeat) {
      const t = {id: ++serial, fn, delay: Math.max(0, Number(delay) || 0), args, repeat};
      t.left = t.delay;
      timers.set(t.id,t);
      if (!paused) arm(t);
      return t.id;
    }
    window.setTimeout = (fn, ms, ...args) => schedule(fn,ms,args,false);
    window.setInterval = (fn, ms, ...args) => schedule(fn,ms,args,true);
    window.clearTimeout = window.clearInterval = id => {
      const t = timers.get(id);
      if (t) { cancel(t.native); timers.delete(id); }
    };
    window.pauseDesktop = next => {
      if (paused === next) return;
      paused = next;
      for (const t of timers.values()) {
        if (paused) { cancel(t.native); t.left = Math.max(0,t.due-performance.now()); }
        else arm(t);
      }
      window.dispatchEvent(new CustomEvent('fc-desktop-paused',{detail:paused}));
    };
    window.addEventListener('keydown', e => parent.clover.escape(e), true);
  }

  // The poker record owns both the purchase and the delivery stage.
  const saveKey = 'pixel-holdem-desktop-v1';
  function savedRecord(){
    try{return JSON.parse(localStorage.getItem(saveKey))}catch{return null}
  }
  function delivery(){
    const api=frame?.contentWindow?.roomDelivery;
    if(!api)return;
    const saved=savedRecord();
    if(!saved || api.runId===(saved.runId || ''))return api;
  }
  function detachDesktop(){
    const old=frame;
    frame=null; loading=null; desktopReady=false;
    if(old){
      old.contentWindow.pauseDesktop?.(true);
      old.onload=null;
      old.remove();
    }
  }

  function loadDesktop(newRunId=''){
    if(loading) return loading;
    const target=document.createElement('iframe');
    frame=target;
    target.title='PIXEL HOLD’EM';
    target.hidden=true; target.inert=true; target.style.pointerEvents='none';
    document.body.append(target);
    loading=(async()=>{
      const response=await fetch('release/f5b313e251dd/StreamingAssets/PixelHoldem/desktop.html');
      if(!response.ok) throw Error('HTTP '+response.status);
      const html=await response.text();
      if(frame!==target) return;
      await new Promise(resolve=>{
        target.onload=()=>{if(target.contentWindow.location.href==='about:srcdoc')resolve()};
        const base = document.createElement('base');
        base.href = response.url;
        target.srcdoc=html.replace(/<head>/i,()=>'<head>'+base.outerHTML+'<meta charset="utf-8"><script>('+
          installHost.toString()+')('+JSON.stringify(newRunId)+');<\/script>');
      });
      if(frame!==target) return;
      if(!delivery()) throw Error('바탕화면 초기화 실패');
      desktopReady=true;
      reveal();
    })();
    return loading;
  }
  function readStage(){
    if(delivery()) return delivery().stage;
    try {
      const stage = JSON.parse(localStorage.getItem(saveKey))?.roomEscape;
      return [1,2,3].includes(stage) ? stage : 0;
    } catch {return 0;}
  }
  // Bind a pending delivery to the room's run, even before the desktop is opened.
  let noteRun;
  function readDoorNote(){
    const record=savedRecord();
    noteRun=record?.runId || '';
    return delivery()?.doorNoteDelivered ?? (record?.doorNoteDelivered!==false);
  }
  function readDoorWatch(){
    return delivery()?.doorWatchSeen ?? (savedRecord()?.doorWatchSeen===true);
  }
  function commitDoorEvent(field){
    const record=savedRecord();
    if(!record || (record.runId || '')!==noteRun)return false;
    if(frame?.contentWindow?.roomDelivery)return delivery()?.commitDoorEvent(field) ?? false;
    try{
      record[field]=true;
      localStorage.setItem(saveKey,JSON.stringify(record));
      return true;
    }catch{return false}
  }
  function isBankrupt(){
    if (delivery()) return delivery().bankruptcyAnnounced;
    try {
      const s=JSON.parse(localStorage.getItem(saveKey));
      return s?.phase==='bankrupt' && s.chips?.[0]===0 &&
        s.paid?.length===2 && s.paid.every(n=>n===0) &&
        (s.bankruptcyEnding===true || (s.bankruptcyEnding==null && !s.roomEscape));
    } catch {return false;}
  }
  window.addEventListener('message', event=>{
    const data=event.data;
    if(!frame || event.source!==frame.contentWindow || event.origin!==location.origin ||
       !data || preparing || !delivery() || data.runId!==delivery().runId) return;
    if(data.type==='PLAYER_BANKRUPT'){
      if(data.phase==='bankrupt' && isBankrupt())
        host.player?.SendMessage('EndingSequence','OnPlayerBankrupt');
      return;
    }
    if(data.item!=='room_key' || ![0,1,2,3].includes(data.stage) ||
       data.stage!==delivery().stage) return;
    if(data.type==='ROOM_KEY_PURCHASED' && data.stage===1)
      host.player?.SendMessage('RoomEscape','OnRoomKeyPurchased');
    else if(data.type==='ROOM_RECORD_CHANGED')
      host.player?.SendMessage('RoomEscape','RestoreRecord');
  });
  function layout(x,y,w,h) {
    if (!frame || !active || w <= 0 || h <= 0) return;
    const r = canvas.getBoundingClientRect();
    const width = r.width*w, height = r.height*h;
    const key = [r.left+r.width*x,r.top+r.height*y,width,height].join(',');
    if (last === key) return;
    last = key;
    Object.assign(signal.style,{left:r.left+r.width*x+'px',top:r.top+r.height*y+'px',width:width+'px',height:height+'px'});
    signal.hidden = !frame.hidden;
    Object.assign(frame.style,{left:r.left+r.width*x+'px',top:r.top+r.height*y+'px',
      width:'1280px',height:1280*height/width+'px',transform:'scale('+width/1280+')'});
  }

  const host = window.clover = {
    readStage, isBankrupt, readDoorNote, readDoorWatch,
    deliverDoorNote(){return commitDoorEvent('doorNoteDelivered')},
    startDoorWatch(){return commitDoorEvent('doorWatchSeen')},
    startBankruptcySignal(){
      if (!active || terminalSignal || !frame) return;
      terminalSignal=true;
      frame.contentWindow.pauseDesktop?.(true);
      frame.inert=true; frame.style.pointerEvents='none'; frame.hidden=true;
      signal.hidden=false;
      canvas.focus({preventScroll:true});
      startSignal(true);
    },
    blackSignal,
    ownsDesktop(win){return frame?.contentWindow===win},
    hasRecord(){return !!savedRecord() || !!delivery()},
    async newGame(receiverName){
      if(preparing)return;
      preparing=true;
      host.hide();
      detachDesktop();
      const id=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
      let success=false;
      try{
        await loadDesktop(id);
        const api=delivery();
        success=api?.runId===id && api.fresh;
      }catch(err){console.error(err)}
      preparing=false;
      if(success)bootStarted=null;
      else detachDesktop();
      host.player.SendMessage(receiverName,success?'NewGameReady':'NewGameFailed');
      if(!success)window.roomMenu.message('새 게임 기록을 준비하지 못했습니다. 브라우저의 저장 권한과 게임 파일 연결을 확인하세요.');
    },
    advanceStage(next){
      if(frame?.contentWindow?.roomDelivery)return delivery()?.advance(next) ?? false;
      try{
        const record=JSON.parse(localStorage.getItem(saveKey));
        if(![2,3].includes(next)||record?.roomEscape!==next-1)return false;
        record.roomEscape=next;
        localStorage.setItem(saveKey,JSON.stringify(record));
        return true;
      }catch{return false;}
    },
    get active() {return active;},
    get desktopRunning() {return active && !terminalSignal && signalDone && desktopReady;},
    async show(name, firstPowerOn) {
      if(frame && desktopReady && !delivery())detachDesktop();
      receiver = name; active = true;
      last='';
      if (firstPowerOn) bootStarted = performance.now();
      if (bootStarted !== null && performance.now()-bootStarted < bootLength) startBoot(bootStarted);
      else {
        bootStarted = null;
        startSignal();
      }
      try{
        await loadDesktop();
        reveal();
      }catch(err){
        if(!active || !frame)return;
        const target=frame;
        target.onload=()=>{
          if(frame!==target)return;
          target.contentWindow.addEventListener('keydown',host.escape,true);
          desktopReady=true;reveal();
        };
        target.srcdoc='<link rel="stylesheet" href="release/f5b313e251dd/StreamingAssets/PixelHoldem/ui-theme.css"><p lang="ko">게임을 불러오지 못했습니다. ESC로 나간 뒤 다시 시도하세요.</p>';
        console.error(err);
      }
    },
    hide() {
      active = false; terminalSignal=false; last = '';
      cancelAnimationFrame(signalFrame);
      signal.hidden = true;
      if (frame) {frame.contentWindow.pauseDesktop?.(true); frame.inert=true; frame.style.pointerEvents='none'; frame.hidden=true;}
      if(frame && !delivery() && desktopReady)detachDesktop();
      canvas.focus({preventScroll:true});
    },
    align: layout,
    escape(e) {
      if (!active || e.key !== 'Escape') return;
      e.preventDefault(); e.stopImmediatePropagation();
      if(!terminalSignal) host.player.SendMessage(receiver,'LeaveComputer');
    }
  };
  window.addEventListener('keydown',host.escape,true);
})();
