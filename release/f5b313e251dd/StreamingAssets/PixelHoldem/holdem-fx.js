// Presentation consumes public, committed table events. It never sees either hand.
const HoldemFX = (() => {
  const gestures={check:1,call:1,raise:1,allin:2};
  const faces={idle:0,think:1,win:2,lose:3};
  const tracks={
    game:new DesktopAudio.Loop('holdem-theme.wav',.46),
    shop:new DesktopAudio.Loop('shop-theme.wav',.58)
  };
  let musicId='',volumeTimer,atlas,seed=0x93ac75;
  function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
  function warm(id){
    tracks[id]?.warm();
    if(id==='game'&&!atlas){atlas=new Image();atlas.src='dealer-poses.png'}
  }
  function music(id){
    if(id===musicId)return;
    tracks[musicId]?.pause();clearInterval(volumeTimer);musicId=id;
    if(tracks[id]){
      tracks[id].start();
      volumeTimer=setInterval(()=>tracks[id].volume(),300);
    }
  }

  // Short mono samples are synthesized once per cue, including the chip transients.
  const sounds=new Map();
  function sample(a,kind){
    if(sounds.has(kind))return sounds.get(kind);
    const sr=22050;
    const length={check:.18,call:.20,raise:.31,allin:.57,fold:.22,reveal:.17,win:.48,lose:.44,draw:.31}[kind];
    const buffer=a.createBuffer(1,Math.ceil(length*sr),sr),pcm=buffer.getChannelData(0);
    function hit(at,duration,hz,level,style){
      const start=Math.round(at*sr),count=Math.min(Math.round(duration*sr),pcm.length-start);
      let smooth=0;
      for(let i=0;i<count;i++){
        const t=i/sr,r=i/count,phase=2*Math.PI*hz*t;
        smooth=.66*smooth+.34*(random()*2-1);
        let v;
        if(style==='chip')v=.48*Math.sin(phase)+.32*Math.sin(phase*1.53)+smooth*.75;
        else if(style==='tap')v=.8*Math.sin(phase*(1.12-.28*r))+smooth*.6;
        else if(style==='paper')v=smooth*(.7+.3*Math.sin(t*148));
        else v=Math.sin(phase)+.15*Math.sin(3*phase);
        pcm[start+i]+=v*level*Math.min(1,i/(sr*.003))*Math.exp(-(style==='note'?3:6)*r)*(1-r);
      }
    }
    if(kind==='check'){hit(0,.09,152,.27,'tap');hit(.086,.09,131,.19,'tap')}
    if(kind==='call'||kind==='raise'||kind==='allin'){
      const count=kind==='call'?2:kind==='raise'?4:9;
      for(let i=0;i<count;i++)hit(i*(kind==='allin'?.049:.055),.12,790+(i*173)%550,.20,'chip');
      if(kind==='allin')hit(.26,.30,91,.36,'tap');
    }
    if(kind==='fold'||kind==='reveal'){
      hit(0,length,0,kind==='fold'?.45:.32,'paper');
      hit(length*.48,.08,kind==='fold'?180:340,.14,'tap');
    }
    const tune={win:[392,494,587,740],lose:[294,247,196],draw:[349,392]}[kind];
    tune?.forEach((hz,i)=>hit(i*.078,.23,hz,.18,'note'));
    sounds.set(kind,buffer);return buffer;
  }
  class Table {
    constructor(root){
      this.root=root;this.app=root.querySelector('.app');
      this.layer=document.createElement('div');this.layer.className='table-effects';
      this.layer.setAttribute('aria-hidden','true');this.app.append(this.layer);
      this.free=[];this.animations=new Set();this.voices=new Set();
      this.dealer=root.querySelector('.byron');
      this.canvas=document.createElement('canvas');this.canvas.width=80;this.canvas.height=72;
      this.ctx=this.canvas.getContext('2d');this.ctx.imageSmoothingEnabled=false;
      this.dealer.append(this.canvas);
      this.elapsed=0;this.blinkAt=3+4*random();this.gestureAt=-10;
    }
    sync(active,motion){
      this.motion=motion;
      this.app.classList.toggle('table-live',active);
      if(active===this.active)return;
      this.active=active;
      if(!active){clearInterval(this.frameTimer);this.clear();return}
      this.lastFrame=performance.now();
      this.drawDealer();
      this.frameTimer=setInterval(()=>{
        const now=performance.now();this.elapsed+=Math.min(.25,(now-this.lastFrame)/1000);this.lastFrame=now;
        this.drawDealer();
      },1000/12);
    }
    drawDealer(){
      if(!atlas?.naturalWidth)return;
      const age=this.elapsed-this.gestureAt, duration=this.gesture===2?.72:.35;
      const gesture=this.motion && age<duration?this.gesture:0;
      const f=this.motion?(gesture?Math.min(7,Math.floor(age/duration*8)):Math.floor(this.elapsed*4)%8):0;
      const blink=this.motion && this.elapsed>=this.blinkAt && this.elapsed<this.blinkAt+.17;
      if(this.elapsed>=this.blinkAt+.17)this.blinkAt=this.elapsed+3+4*random();
      const face=faces[this.dealer.dataset.face]??0;
      const row=(face*3+gesture)*2+Number(blink);
      if(this.lastTile===row*8+f)return;
      this.lastTile=row*8+f;
      this.ctx.clearRect(0,0,80,72);this.ctx.drawImage(atlas,f*80,row*72,80,72,0,0,80,72);
      this.dealer.classList.add('animated-dealer');
    }
    sound(kind,delay=0){
      const a=window.gameAudio;
      if(!this.active || !a || a.state!=='running' || !DesktopAudio.effectsOn() || this.voices.size>=8)return;
      const src=a.createBufferSource();src.buffer=sample(a,kind);
      src.connect(a.destination);this.voices.add(src);
      src.onended=()=>{this.voices.delete(src);src.disconnect()};
      src.start(a.currentTime+delay/1000);
    }
    clear(){
      for(const a of this.animations)a.cancel();
      this.animations.clear();
      for(const s of this.voices){s.stop();s.disconnect()}this.voices.clear();
      this.gestureAt=-10;
    }
    animate(el,frames,timing,done){
      const a=el.animate(frames,timing);this.animations.add(a);
      a.onfinish=a.oncancel=()=>{
        this.animations.delete(a);if(done)done();
        a.onfinish=a.oncancel=null;a.cancel();
      };
    }
    // Convert viewport pixels back into the desktop's own coordinates when the CRT is scaled.
    rect(node){
      const layer=this.layer.getBoundingClientRect(),box=node.getBoundingClientRect();
      const sx=this.layer.clientWidth/(layer.width||1),sy=this.layer.clientHeight/(layer.height||1);
      return {x:(box.x-layer.x+box.width/2)*sx,y:(box.y-layer.y+box.height/2)*sy,w:box.width*sx,h:box.height*sy};
    }
    hand(side){return this.root.getElementById(side===0?'myHand':'aiHand')}
    chips(side,amount,blind,kind,award=false,delay=0){
      if(!(amount>0) || !this.motion)return;
      const hand=this.rect(this.hand(side)),pot=this.rect(this.root.querySelector('.pot-art .chip-piles'));
      const from=award?pot:hand,to=award?hand:pot;
      const intensity=Math.min(7,Math.ceil(Math.log2(1+amount/Math.max(1,blind))));
      const count=kind==='allin'?9+intensity:kind==='raise'?3+intensity:award?2+intensity:1+Math.min(4,intensity);
      const total=kind==='allin'?690:award?390:kind==='raise'?365:290;
      const span=total*.38;
      for(let i=0;i<count;i++){
        if(this.layer.childElementCount>=36)break;
        const chip=this.free.pop()||document.createElement('i');
        chip.className='flying-chip';this.layer.append(chip);
        const x=from.x+(random()-.5)*12, y=from.y;
        const tx=to.x+(i%3-1)*6,ty=to.y-Math.floor(i/3)*2;
        const arc=(random()-.5)*(kind==='allin'?49:24);
        const at=(a,b)=>'translate('+Math.round(a)+'px,'+Math.round(b)+'px)';
        this.animate(chip,[{transform:at(x,y),opacity:0},{offset:.08,transform:at(x,y),opacity:1},
          {offset:.54,transform:at((x+tx)/2+arc,(y+ty)/2-14),opacity:1},{offset:.9,transform:at(tx,ty),opacity:1},
          {transform:at(tx,ty),opacity:0}],{duration:total-span,delay:delay+i*span/Math.max(1,count-1),fill:'both',easing:'ease-in-out'},
          ()=>{chip.remove();if(this.free.length<36)this.free.push(chip)});
      }
    }
    fold(side){
      const hand=this.hand(side);this.app.dataset.fold=String(side);
      if(!this.motion)return;
      for(const card of hand.children){
        const r=this.rect(card),ghost=card.cloneNode(true);ghost.classList.add('mucked-card');
        Object.assign(ghost.style,{left:(r.x-r.w/2)+'px',top:(r.y-r.h/2)+'px',width:r.w+'px',height:r.h+'px',fontSize:getComputedStyle(hand).fontSize});
        this.layer.append(ghost);
        const back=document.createElement('i');back.className='turn-back back';back.style.animation='none';ghost.append(back);
        this.animate(back,[{opacity:0,offset:0},{opacity:0,offset:.45},{opacity:1,offset:.5},{opacity:1}],{duration:325,fill:'both'});
        this.animate(ghost,[{transform:'scaleX(1)'},{offset:.46,transform:'translateY(-3px) scaleX(.08)'},
          {offset:.67,transform:'translateY(1px) scaleX(.83)',opacity:1},{transform:'translateY(8px) scaleX(.85)',opacity:0}],
          {duration:325,easing:'steps(12,end)',fill:'both'},()=>ghost.remove());
      }
    }
    reveal(start,end){
      if(end<=start)return;
      this.sound('reveal');
      if(!this.motion)return;
      const cards=this.root.getElementById('board').children;
      for(let i=start;i<end;i++){
        const card=cards[i],back=document.createElement('i');
        back.className='turn-back back';back.style.animation='none';card.append(back);
        const timing={duration:285,delay:(i-start)*48,fill:'both',easing:'steps(6,end)'};
        this.animate(card,[{transform:'scaleX(1)'},{offset:.5,transform:'scaleX(.08)'},{transform:'scaleX(1)'}],timing);
        this.animate(back,[{opacity:1,offset:0},{opacity:1,offset:.49},{opacity:0,offset:.5},{opacity:0}],timing,()=>back.remove());
      }
    }
    present(events,blind){
      let delay=0;
      for(const event of events){
        if(event.kind==='deal'){this.clear();delete this.app.dataset.fold;continue}
        if(!this.active)continue;
        if(event.kind==='reveal'){this.reveal(event.from,event.to);continue}
        if(event.kind==='award'){
          this.sound(['win','lose'][event.winner]||'draw',delay);
          event.shares.forEach((n,side)=>this.chips(side,n,blind,'award',true,delay));continue;
        }
        const {kind,side,amount}=event;
        this.sound(kind);
        if(side===1){this.gesture=gestures[kind]||0;this.gestureAt=this.elapsed;this.drawDealer()}
        if(kind==='fold'){this.fold(side);delay=190}
        else if(kind==='check'){
          if(this.motion)this.animate(this.hand(side),[{translate:'0 0'},{translate:'0 2px'},{translate:'0 0'},{translate:'0 1px'},{translate:'0 0'}],{duration:245,easing:'steps(3,end)'});
        }else this.chips(side,amount,blind,kind);
      }
    }
  }
  return {Table,tracks,warm,music};
})();
