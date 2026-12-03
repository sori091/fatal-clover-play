/* Shopkeeper artwork and choreography. Window commands are supplied by the desktop. */
const CloverShopCat = (() => {
  const atlas = new Image();
  atlas.src = 'shop-sprites/cat.png';
  const parts = {
    head:[0,0,90,63], ear:[96,0,29,36], body:[128,0,94,57],
    tail:[0,64,70,53], grip:[72,64,34,30], toe:[112,64,36,20]
  };
  const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
  const mix = (a,b,t) => a+(b-a)*t;
  function ramp(t,a,b) { const v=clamp((t-a)/(b-a)); return v*v*(3-2*v); }

  function stamp(ctx, name, x, y, width, height) {
    if (!atlas.naturalWidth) return;
    const rect = parts[name];
    ctx.drawImage(atlas,...rect,x,y,width ?? rect[2],height ?? rect[3]);
  }

  // Local coordinates are in sprite pixels. (0, 0) is the sign/counter lip.
  function portrait(ctx, eyes, pose) {
    ctx.save();
    ctx.beginPath();ctx.rect(-150,-160,300,162);ctx.clip();
    ctx.save();
    ctx.translate(-29,-3);ctx.rotate(pose.tail);
    stamp(ctx,'tail',-73,-33,82,39);
    ctx.restore();
    ctx.translate(pose.haunch || 0,0);
    ctx.rotate(pose.lean || 0);
    ctx.scale(1,pose.spine ?? 1);
    stamp(ctx,'body',-42,-38,93,56);
    ctx.restore();

    ctx.save();
    ctx.translate(1+(pose.nodX || 0),pose.bob);ctx.rotate(pose.tilt);
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side*27,-41);
      ctx.scale(-side,1);ctx.rotate(side*pose.ear+(side===1 ? pose.earLag || 0 : 0));
      stamp(ctx,'ear',-15,-35,30,39);ctx.restore();
    }
    stamp(ctx,'head',-44,-55,88,60);
    if (eyes?.naturalWidth) ctx.drawImage(eyes,-29,-32,58,12);
    ctx.fillStyle='#43794b';ctx.fillRect(-2,-16,5,2);ctx.fillRect(-1,-14,3,1);
    if (pose.mouth>0) {
      const h=Math.round(2+pose.mouth*7);
      ctx.fillStyle='#20462a';ctx.fillRect(-4,-10,9,h);ctx.fillRect(-2,-9+h,5,1);
      ctx.fillStyle='#020a05';ctx.fillRect(-3,-10,7,h-1);
      ctx.fillStyle='#a4d088';ctx.fillRect(-3,-10,1,2);
      ctx.fillStyle='#668f5a';ctx.fillRect(-1,-12+h,3,1);
    }
    ctx.restore();
    ctx.save();
    ctx.translate(-44,pose.grip);ctx.rotate(-.09+pose.ear*.3);
    stamp(ctx,'grip',-13,-13,27,24);ctx.restore();
  }

  function reach(ctx, originX, originY, tipX, tipY, unit, bend, roll, pressure) {
    const angle=Math.atan2(tipY-originY,tipX-originX)+roll;
    const dx=Math.cos(angle),dy=Math.sin(angle);
    const lengthScale=1-.17*pressure, padScale=1+.13*pressure;
    const wristX=tipX-22*unit*dx*lengthScale-4*unit*dy*padScale;
    const wristY=tipY-22*unit*dy*lengthScale+4*unit*dx*padScale;
    ctx.save();
    ctx.translate(originX,originY);ctx.rotate(Math.atan2(wristY-originY,wristX-originX));ctx.scale(unit,unit);
    const length=Math.hypot(wristX-originX,wristY-originY)/unit;
    // A full upper leg narrows at the wrist, with a slight bend at the elbow.
    ctx.beginPath();ctx.moveTo(0,-13);
    ctx.bezierCurveTo(length*.36,-6+bend,length*.73,-5,length,-7);
    ctx.quadraticCurveTo(length+3,0,length,7);
    ctx.bezierCurveTo(length*.70,8,length*.34,21+bend,0,15);
    ctx.closePath();ctx.fillStyle='#04150b';ctx.fill();
    ctx.strokeStyle='#6cd888';ctx.lineWidth=1.5;ctx.stroke();
    ctx.fillStyle='#245136';
    for (let i=1;i<=6;i++) ctx.fillRect(length*(.31+.021*i),-6+(i%2),2,1);
    ctx.restore();
    ctx.save();
    ctx.translate(tipX,tipY);ctx.rotate(angle);ctx.scale(unit*lengthScale,unit*padScale);
    // The leading toe in the atlas is pixel (34, 5).
    stamp(ctx,'toe',-34,-5);ctx.restore();
  }

  let meowBuffer;
  function soundContext() {
    const hosted=window.parent!==window && typeof window.fcNewGameId==='string';
    if (hosted ? !parent.roomMenu?.effectsGain : !settings.sound) return null;
    const Audio=window.AudioContext || window.webkitAudioContext;
    if (!Audio) return null;
    try {
      const audio=window.gameAudio ??= new Audio();
      if (audio.state==='suspended') audio.resume().catch(()=>{});
      return audio;
    } catch { return null; }
  }
  function warmMeow(audio) {
    if (!audio) return;
    if (!meowBuffer) meowBuffer=fetch('shop-sprites/meow.wav')
      .then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})
      .then(b=>audio.decodeAudioData(b)).catch(()=>{meowBuffer=null;return null});
    return meowBuffer;
  }
  function playMeow(audio,buffer) {
    const node=audio.createBufferSource(),gain=audio.createGain();
    node.buffer=buffer;gain.gain.value=.31;
    node.connect(gain).connect(audio.destination);
    node.onended=()=>{node.disconnect();gain.disconnect()};
    node.start();
    return node;
  }
  function playPurchaseChime(audio) {
    const tone=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
    const second=now+.075,end=now+.29;
    tone.type='square';
    tone.frequency.setValueAtTime(988,now);
    tone.frequency.setValueAtTime(1480,second);
    gain.gain.setValueAtTime(0,now);
    gain.gain.linearRampToValueAtTime(.043,now+.004);
    gain.gain.exponentialRampToValueAtTime(.002,second-.002);
    gain.gain.linearRampToValueAtTime(.036,second+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,end);
    tone.connect(gain).connect(audio.destination);
    tone.onended=()=>{tone.disconnect();gain.disconnect()};
    tone.start(now);tone.stop(end);
    return tone;
  }
  function playClick(audio) {
    if (!audio) return;
    const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
    osc.type='triangle';osc.frequency.setValueAtTime(670,now);
    osc.frequency.exponentialRampToValueAtTime(210,now+.038);
    gain.gain.setValueAtTime(.07,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.045);
    osc.connect(gain).connect(audio.destination);
    osc.onended=()=>{osc.disconnect();gain.disconnect()};
    osc.start(now);osc.stop(now+.05);
  }

  function mount(w) {
    const el=w.el, sign=el.querySelector('.shop-sign'), booth=el.querySelector('.shop-booth');
    const keeper=el.querySelector('.shop-keeper'), eyes=keeper.querySelector('img');
    const overlay=document.createElement('canvas');
    overlay.className='shop-cat-overlay';overlay.hidden=true;overlay.setAttribute('aria-hidden','true');
    el.append(overlay);
    const ctx=overlay.getContext('2d');
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const motion=()=>settings.motion&&!preference.matches;
    const headerEl=el.querySelector('.window-title');
    const pressFrameMs=1000/24, contactMs=800;
    let lastPressFrame=-1,eyeAnimation=null;
    let mode='idle',timer=0,paintFrame=0,started=0,command=null,meowed=false,voice=null;
    let sleeping=false,hostPaused=false,disposed=false;

    let purchases=0, pendingReply=null, replyVoice=null;
    function cancelReply() {
      pendingReply=null;
      if (replyVoice) {replyVoice.stop();replyVoice=null;}
    }
    // The counter belongs to this shop window, including while it is minimized.
    async function purchase() {
      const fourth=++purchases===4;
      const audio=soundContext();
      if (!audio) return;
      try {
        const chime=playPurchaseChime(audio);
        const bufferReady=warmMeow(audio);
        if (!fourth) return;
        pendingReply=chime;
        const ended=new Promise(resolve=>chime.addEventListener('ended',resolve,{once:true}));
        const [buffer]=await Promise.all([bufferReady,ended]);
        if (pendingReply!==chime) return;
        pendingReply=null;
        if (!buffer || disposed || hostPaused || document.hidden || !soundContext()) return;
        replyVoice=playMeow(audio,buffer);
        replyVoice.addEventListener('ended',()=>{replyVoice=null},{once:true});
      } catch {
        // Audio can be unavailable even after a successful purchase.
      }
    }
    function stopVoice() {
      if (voice) {voice.stop();voice=null;}
    }
    function cancel() {
      clearTimeout(timer);cancelAnimationFrame(paintFrame);timer=paintFrame=0;
      stopVoice();
      eyeAnimation?.cancel();eyeAnimation=null;
      command?.button.classList.remove('cat-pressed');command=null;
      mode='idle';overlay.hidden=true;
      el.style.removeProperty('--cat-sign-drop');
      keeper.style.removeProperty('translate');keeper.style.removeProperty('visibility');
      eyes.style.removeProperty('transform');
      keeper.getAnimations().forEach(a=>a.cancel());
    }
    function idle() {
      if (sleeping||disposed||!settings.motion) return;
      timer=setTimeout(()=>{
        if (!settings.motion) return;
        const quiet=preference.matches, choice=Math.random();
        let hold, duration;
        if (choice<.45) {
          hold='scaleY(.1)';duration=175;
        } else if (choice<.72) {
          hold='translateY(1px) scaleY(.48)';duration=650+Math.random()*480;
        } else {
          const distance=quiet?2:4+Math.round(Math.random()*2);
          const x=(Math.random()<.5?-1:1)*distance;
          hold='translate('+x+'px,-1px) scaleY(.93)';duration=760+Math.random()*480;
        }
        eyeAnimation=eyes.animate([
          {transform:'none'}, {transform:hold,offset:.23},
          {transform:hold,offset:.70}, {transform:'none'}
        ],{duration,easing:'steps(9,end)'});
        timer=setTimeout(()=>{eyeAnimation.cancel();eyeAnimation=null;idle()},duration);
      },(preference.matches?2450:950)+Math.random()*2350);
    }
    function sync() {
      if (hostPaused||document.hidden) cancelReply();
      const next=w.minimized||hostPaused||document.hidden||el.dataset.active==='false';
      if (next===sleeping || disposed) return;
      sleeping=next;
      el.classList.toggle('cat-asleep',next);
      cancel();
      if (!next) idle();
    }
    function hostChange(event) {hostPaused=event.detail;sync()}
    window.addEventListener('fc-desktop-paused',hostChange);
    document.addEventListener('visibilitychange',sync);

    function beginPaint() {
      overlay.hidden=false;
      const bounds=overlay.getBoundingClientRect(),density=Math.min(1,660/Math.max(1,bounds.width));
      const width=Math.max(1,Math.round(bounds.width*density)),height=Math.max(1,Math.round(bounds.height*density));
      if (overlay.width!==width||overlay.height!==height) {overlay.width=width;overlay.height=height}
      ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,width,height);
      const sx=width/Math.max(1,bounds.width),sy=height/Math.max(1,bounds.height);
      // Render and measure in the same iframe viewport space, including while dragging.
      ctx.setTransform(sx,0,0,sy,-bounds.left*sx,-bounds.top*sy);
      ctx.imageSmoothingEnabled=false;
    }
    function drawEntry(ms) {
      const stage=booth.getBoundingClientRect(),aperture=el.querySelector('.window-content').getBoundingClientRect();
      if (ms<260 || ms>=1560) {
        overlay.hidden=true;keeper.style.visibility='';
        keeper.style.translate='0 '+Math.round(-5*(ms<260?ramp(ms,0,260):1-ramp(ms,1560,1770)))+'px';
        return;
      }
      const up=ramp(ms,245,710)*(1-ramp(ms,1200,1600));
      const cry=ramp(ms,710,850)*(1-ramp(ms,1050,1220));
      const beat=Math.sin(ms*.019);
      const unit=Math.min(stage.width/190,stage.height/78);
      const x=stage.left+stage.width*.51,y=stage.bottom+(1-up)*12*unit-2;
      const bob=-8*up-cry*4,tilt=-.045-.045*cry;
      keeper.style.translate='0 -5px';
      const idleEyes=eyes.getBoundingClientRect();
      beginPaint();keeper.style.visibility='hidden';
      ctx.save();ctx.beginPath();ctx.rect(aperture.left,aperture.top,aperture.width,aperture.height);ctx.clip();
      ctx.beginPath();ctx.rect(stage.left,stage.top-8*unit,stage.width,stage.height+8*unit+5);ctx.clip();
      ctx.save();ctx.globalAlpha=up;
      ctx.translate(x,y);ctx.scale(unit,unit);
      portrait(ctx,null,{bob,tilt,ear:beat*.14*up,tail:-.08+beat*.055,
        grip:-2-cry*3,mouth:cry});
      ctx.save();ctx.translate(38,-1-cry*10);ctx.rotate(-cry*.45);
      stamp(ctx,'grip',-12,-12,24,23);ctx.restore();ctx.restore();
      // The very same pair of eyes travels from the dark booth onto the face and back.
      if (eyes.naturalWidth) {
        ctx.translate(mix(idleEyes.left+idleEyes.width/2,x+(1+26*Math.sin(tilt))*unit,up),
          mix(idleEyes.top+idleEyes.height/2,y+(bob-26*Math.cos(tilt))*unit,up));
        ctx.rotate(tilt*up);
        const width=mix(idleEyes.width,58*unit,up),height=mix(idleEyes.height,12*unit,up);
        ctx.drawImage(eyes,-width/2,-height/2,width,height);
      }
      ctx.restore();
      if (ms>=710&&!meowed) {
        meowed=true;
        const audio=soundContext();
        if (audio&&meowBuffer) meowBuffer.then(buffer=>{
          if (!buffer||mode!=='entry'||performance.now()-started>1130||sleeping) return;
          const node=playMeow(audio,buffer);
          voice=node;
          node.addEventListener('ended',()=>{if(voice===node)voice=null},{once:true});
        });
      }
    }
    function drawPress(ms) {
      const header=headerEl.getBoundingClientRect();
      const board=sign.getBoundingClientRect(),stall=booth.getBoundingClientRect();
      const button=command.button.getBoundingClientRect();
      const travel=command.travel;
      const gather=ramp(ms,0,110)*(1-ramp(ms,110,265));
      const rise=ramp(ms,72,480), catchRail=ramp(ms,290,430)*(1-ramp(ms,430,580));
      const stretch=ramp(ms,310,695), lift=Math.sin(stretch*Math.PI)*travel;
      const pressDown=ramp(ms,680,contactMs), squeeze=ramp(ms,731,contactMs);
      const shoulder=ramp(ms,285,600), follow=ramp(ms,380,720);
      const tailSwing=ramp(ms,130,375)-1.42*ramp(ms,355,650)+.42*ramp(ms,655,contactMs);
      const drop=Math.round(Math.min(85,stall.height*.50)*rise);
      el.style.setProperty('--cat-sign-drop',drop+'px');
      const lip=clamp(board.top+board.height*.18+drop,header.bottom+30,header.bottom+220);
      const unit=clamp(Math.min(board.width/205,(lip-Math.max(3,header.top-6))/81),.62,2.85);
      const perchX=board.left+board.width*.83;
      const startY=clamp(stall.top+stall.height*.91,header.bottom+48,header.bottom+350);
      const x=perchX+(stall.left+stall.width*.52-perchX)*(1-rise)*travel;
      const y=lip+(startY-lip)*(1-rise)*travel+(4*gather-3*catchRail)*unit;
      const tx=button.left+button.width/2,ty=button.top+button.height/2;
      const hoverX=tx-5*unit, hoverY=button.bottom+5*unit;
      const tipX=mix(mix(x+(38-3*gather)*unit,hoverX,stretch),tx,pressDown);
      const tipY=mix(mix(y+2*unit,hoverY,stretch)-lift*21*unit,ty,pressDown);
      if (ms<42) {
        overlay.hidden=true;keeper.style.translate='2px -2px';return;
      }
      beginPaint();keeper.style.visibility='hidden';
      ctx.save();
      ctx.globalAlpha=ramp(ms,16,155);
      reach(ctx,x+(23+4*shoulder)*unit,y-(17+2*shoulder)*unit,tipX,tipY,unit,
        6*lift-3*follow,-.21*lift+.06*pressDown,squeeze);
      ctx.translate(x,y);ctx.scale(unit,unit);
      portrait(ctx,eyes,{
        nodX:(3*follow-1.8*gather)*travel, bob:(3*gather-3*catchRail-2*follow+1.4*squeeze)*travel,
        tilt:-.09+(.10*gather-.14*follow+.035*squeeze)*travel,
        lean:(.06*gather-.11*shoulder)*travel,haunch:(3*shoulder-2*gather)*travel,
        spine:1+(.05*catchRail-.08*gather-.04*shoulder)*travel,
        ear:.06+(.21*catchRail+.10*follow-.06*pressDown)*travel,
        earLag:(.11*lift-.06*squeeze)*travel,tail:-.07+(.24*tailSwing-.12*follow)*travel,
        grip:1-4*catchRail+1.2*pressDown,mouth:0
      });
      ctx.restore();
      if (ms>=contactMs) {
        ctx.fillStyle='#a5fd53';
        for (const [dx,dy] of [[-5,-11],[3,-13],[10,-9]]) ctx.fillRect(tx+dx,ty+dy,2,4);
      }
    }
    function step() {
      if (sleeping||disposed) return;
      const ms=performance.now()-started;
      if (mode==='entry') {
        if (ms>=1770) {cancel();idle();return}
        drawEntry(ms);
      } else if (mode==='press') {
        // Sample time, not callback count: a slow frame never stretches the gesture.
        const frame=Math.floor(ms/pressFrameMs);
        if (frame!==lastPressFrame || ms>=contactMs) {
          lastPressFrame=frame;
          let poseTime=Math.min(ms,contactMs);
          if (!settings.motion && ms<contactMs) {
            poseTime=0;
            if (ms>=230) poseTime=395;
            if (ms>=520) poseTime=665;
          }
          drawPress(poseTime);
        }
        if (ms>=contactMs) {
          command.button.classList.add('cat-pressed');
          playClick(command.audio);
          // Present the contact frame before close/minimize removes the sprite.
          paintFrame=requestAnimationFrame(()=>{paintFrame=requestAnimationFrame(()=>{
            if (!command||sleeping||disposed) return;
            const perform=command.perform;
            cancel();perform();
            if (!sleeping&&!disposed) idle();
          })});
          return;
        }
        paintFrame=requestAnimationFrame(step);return;
      } else return;
      timer=setTimeout(step,90);
    }
    function press(button, perform) {
      if (sleeping||disposed||command||w.animation) return;
      cancel();mode='press';started=performance.now();
      lastPressFrame=-1;
      command={button,perform,audio:soundContext(),travel:motion()?1:.30};
      step();
    }

    sync();
    if (!sleeping) {
      warmMeow(soundContext());
      mode='entry';started=performance.now();step();
    }
    return {
      press, sync, purchase,
      get busy(){return command!==null},
      destroy(){
        disposed=true;cancelReply();cancel();
        window.removeEventListener('fc-desktop-paused',hostChange);
        document.removeEventListener('visibilitychange',sync);
        // The cached strips outlive this window. Detach them from its DOM and handlers.
        for (const strip of el.querySelectorAll('.shop-film canvas')) strip.remove();
        overlay.remove();
      }
    };
  }
  return {mount};
})();
