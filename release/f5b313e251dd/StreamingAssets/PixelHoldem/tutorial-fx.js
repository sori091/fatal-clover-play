// The tutorial owns presentation time only. Practice and poker state stay with their windows.
window.TutorialFX = (() => {
  const FRAME_MS = 1000 / 12;
  const WIDTH = 116, HEIGHT = 100, FRAMES = 16;
  const pose = {idle:0, speech:1, nod:2, consider:3, delight:4,'nod-talk':5,'consider-talk':6,'delight-talk':7};
  const {hosted,effectsOn}=DesktopAudio;
  let atlas;
  function prepare() {
    if (!atlas) {atlas=new Image();atlas.src='byron-lesson.png';}
    const audio=DesktopAudio.unlock();
    if(audio)DesktopAudio.load(audio,'tutorial-theme.wav');
  }

  class Sound extends DesktopAudio.Loop {
    constructor(){super('tutorial-theme.wav',.40);}
    voice(index) {
      const a = window.gameAudio;
      if (!a || a.state !== 'running' || !effectsOn()) return;
      const t = a.currentTime;
      if (t < (this.nextVoice || 0)) return;
      this.nextVoice = t + .11;
      const osc = a.createOscillator(), env = a.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime([148,165,156,131,175][index % 5],t);
      osc.frequency.exponentialRampToValueAtTime(116,t+.052);
      env.gain.setValueAtTime(.0001,t);
      env.gain.exponentialRampToValueAtTime(.043,t+.006);
      env.gain.exponentialRampToValueAtTime(.0001,t+.057);
      osc.connect(env).connect(a.destination);
      osc.onended=()=>{osc.disconnect();env.disconnect()};
      osc.start(t);osc.stop(t+.06);
    }
  }

  // Keep the unspoken text in the flow, including the original emphasis and wrapping.
  function scriptRuns(copy) {
    const runs = [];
    if (!copy) return runs;
    for (const line of copy.querySelectorAll('h2,p')) {
      line.setAttribute('aria-label',line.textContent);
      const walker = document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
      const nodes = [];
      while (walker.nextNode()) nodes.push(walker.currentNode);
      for (const node of nodes) {
        const text = node.data, tail = document.createElement('span');
        tail.className = 'unspoken';
        tail.setAttribute('aria-hidden','true');
        node.after(tail);
        runs.push({text,node,tail,shown:-1});
      }
    }
    return runs;
  }

  return class TutorialFX {
    static prepare() { prepare(); }
    constructor(lesson) {
      this.lesson = lesson;
      this.sound = new Sound();
      this.canvas = document.createElement('canvas');
      this.canvas.width = WIDTH;this.canvas.height = HEIGHT;
      this.canvas.className = 'portrait';
      this.canvas.setAttribute('aria-hidden','true');
      this.ctx = this.canvas.getContext('2d');
      this.ctx.imageSmoothingEnabled = false;
      this.elapsed = 0;
      this.nextBlink = 2.2 + Math.random()*2;
      this.hostPaused = hosted() && !parent.clover.desktopRunning;
      this.hostChange = event => {this.hostPaused=event.detail;this.sync()};
      this.sync = this.sync.bind(this);
      window.addEventListener('fc-desktop-paused',this.hostChange);
      document.addEventListener('visibilitychange',this.sync);
    }
    bind() {
      const t = this.lesson, root = t.page, s = t.state, prev = this.previous;
      this.scene = root.querySelector('.lesson');
      this.reduced = !settings.motion;
      this.scene.classList.toggle('lesson-still',this.reduced);
      const changed = !prev || prev.step !== t.step;
      if (changed) this.cursor = 0;
      this.runs = scriptRuns(root.querySelector('.dialogue-copy'));
      this.length = this.runs.reduce((n,r)=>n+r.text.length,0);
      this.setCursor(this.reduced ? this.length : this.cursor);
      const dialogue = root.querySelector('.dialogue');
      if (dialogue) dialogue.onclick = e => {
        if (!e.target.closest('button')) this.setCursor(this.length);
      };
      this.slot = root.querySelector('.portrait');
      if (prev) {
        const flip = (selector,from,to) => {
          const cards = root.querySelectorAll(selector);
          for (let i=from;i<to && i<cards.length;i++) {
            const back = document.createElement('i');
            back.className = 'turn-back back';
            back.setAttribute('aria-hidden','true');
            cards[i].style.setProperty('--deal-delay',((i-from)*85)+'ms');
            cards[i].classList.add('turn-card');
            cards[i].append(back);
          }
        };
        if (t.visible>prev.visible) flip('.lesson-board .training-card',prev.visible,t.visible);
        if (t.dealt && !prev.dealt) flip('.lesson-hand .training-card',0,2);
        if (s.outcome && !prev.outcome) flip('.tutorial-rival .training-card',0,2);
        if (t.paid>prev.paid || (s.outcome && !prev.outcome))
          root.querySelector('.lesson-pot')?.classList.add(s.outcome?'award':'bet');
        if ((t.feedback && t.feedback!==prev.feedback) || (t.hint && !prev.hint)) this.react('consider');
        else if (s.outcome && !prev.outcome || t.step===10 && changed) this.react('delight');
        else if (changed || prev.visible!==t.visible || prev.dealt!==t.dealt) this.react('nod');
        else if (prev.rank!==s.rank || prev.selected!==s.selected.join(',')) this.react('consider');
      }
      this.previous = {step:t.step,visible:t.visible,dealt:t.dealt,paid:t.paid,
        outcome:s.outcome,feedback:t.feedback,hint:t.hint,rank:s.rank,selected:s.selected.join(',')};
      this.paint();
      this.startLetters();
    }
    react(expression) {
      this.expression=expression;
      this.reactAt=this.elapsed;
    }
    setCursor(n) {
      this.cursor = n;
      for (const run of this.runs) {
        const count = Math.max(0,Math.min(n,run.text.length));
        if (count!==run.shown) {
          run.node.data = run.text.slice(0,count);
          run.tail.textContent = run.text.slice(count);
          run.shown=count;
        }
        n-=run.text.length;
      }
    }
    type() {
      if (this.cursor>=this.length) return;
      this.setCursor(this.cursor+1);
      // Whitespace and punctuation are silent.
      if (this.runs.some(run=>run.shown>0 && run.shown<run.text.length && /[가-힣A-Za-z0-9]/.test(run.text[run.shown-1])))
        this.sound.voice(this.cursor);
    }
    paint() {
      if (!atlas?.complete || !atlas.naturalWidth) return;
      const age=this.elapsed-(this.reactAt ?? -10), reacting=age<.83;
      const talking=this.cursor<this.length;
      const expression=this.lesson.step===11?'delight':reacting?this.expression:talking?'speech':'idle';
      const acting=reacting && talking ? expression+'-talk' : expression;
      const clock=reacting && expression==='nod'?age*1.65:this.elapsed;
      const frame=this.reduced?0:Math.floor(clock*12)%FRAMES;
      const blinkAge=this.elapsed-this.nextBlink;
      const blink=this.reduced || blinkAge<0 || blinkAge>=.25?0:blinkAge<.075 || blinkAge>=.18?1:2;
      if (blinkAge>=.25) this.nextBlink=this.elapsed+2.2+Math.random()*3.8;
      const ctx=this.ctx;
      ctx.clearRect(0,0,WIDTH,HEIGHT);
      ctx.drawImage(atlas,frame*WIDTH,(pose[acting]*3+blink)*HEIGHT,WIDTH,HEIGHT,0,0,WIDTH,HEIGHT);
      if (this.slot!==this.canvas) {this.slot.replaceWith(this.canvas);this.slot=this.canvas;}
      this.canvas.classList.add('painted');
      if (!this.reduced && ((reacting && age<.58) || (expression==='delight' && frame===5))) {
        const y=29-Math.floor(reacting?age*8:2);
        ctx.fillStyle='#a6ecc0';
        if (expression==='consider') {ctx.fillRect(12,y,2,2);ctx.fillRect(17,y-2,2,2)}
        else {ctx.fillRect(15,y-3,1,7);ctx.fillRect(12,y,7,1);ctx.fillRect(9,y+6,2,2)}
      }
    }
    sync() {
      const w=this.lesson.root.host.closest('.window');
      const active=!!w && w.dataset.active==='true' && !w.hidden && !this.hostPaused
        && !document.hidden && this.lesson.options.foreground();
      this.lesson.root.host.classList.toggle('lesson-paused',!active);
      if (active===this.active) return;
      this.active=active;
      if (!active) {
        clearInterval(this.frames);clearInterval(this.letters);
        this.sound.pause();
        return;
      }
      this.reduced = !settings.motion;
      this.scene.classList.toggle('lesson-still',this.reduced);
      if (this.reduced) this.setCursor(this.length);
      this.paint();
      this.sound.start();
      let last=performance.now();
      this.frames=setInterval(()=>{
        const now=performance.now(); this.elapsed+=Math.min(.2,(now-last)/1000);last=now;
        if (!this.reduced || !this.canvas.classList.contains('painted')) this.paint();
        this.sound.volume();
      },FRAME_MS);
      this.startLetters();
    }
    startLetters() {
      clearInterval(this.letters);
      if (this.active && this.cursor<this.length) this.letters=setInterval(()=>{
        this.type();
        if (this.cursor>=this.length) clearInterval(this.letters);
      },32);
    }
    reset() {this.previous=null;this.expression=null;this.reactAt=undefined;}
    destroy() {
      clearInterval(this.frames);clearInterval(this.letters);
      this.sound.pause();
      window.removeEventListener('fc-desktop-paused',this.hostChange);
      document.removeEventListener('visibilitychange',this.sync);
    }
  };
})();
