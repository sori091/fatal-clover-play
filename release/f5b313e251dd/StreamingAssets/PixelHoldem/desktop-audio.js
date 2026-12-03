// Desktop music bypasses the host's effects bus; UI sounds share that bus.
const DesktopAudio = (() => {
  const hosted=()=>typeof window.connectDesktopMusic==='function';
  const effectsOn=()=>hosted()?parent.roomMenu.effectsGain>0:settings.sound;
  const musicLevel=()=>hosted()?parent.roomMenu.musicGain:Number(settings.sound);
  function context(){
    const Audio=window.AudioContext || window.webkitAudioContext;
    if(!Audio)return null;
    try{return window.gameAudio??=new Audio()}catch{return null}
  }
  function unlock(){
    const a=context();
    if(a?.state==='suspended')a.resume().catch(()=>{});
    return a;
  }
  const songs=new Map();
  function load(a,file){
    if(!songs.has(file))songs.set(file,fetch(file).then(r=>{
      if(!r.ok)throw Error(file+' '+r.status);
      return r.arrayBuffer();
    }).then(bytes=>a.decodeAudioData(bytes)).catch(error=>{
      songs.delete(file);console.warn(error);return null;
    }));
    return songs.get(file);
  }
  class Loop{
    constructor(file,gain){this.file=file;this.gain=gain;this.offset=0;this.generation=0;}
    warm(){const a=unlock();if(a)load(a,this.file);}
    async start(){
      if(this.source)return;
      const token=++this.generation,a=context();
      if(!a)return;
      const buffer=await load(a,this.file);
      if(!buffer || token!==this.generation || this.source)return;
      this.source=a.createBufferSource();this.source.buffer=buffer;this.source.loop=true;
      this.bus=a.createGain();
      if(hosted())window.connectDesktopMusic(this.bus);else this.bus.connect(a.destination);
      this.source.connect(this.bus);
      this.started=a.currentTime;this.bus.gain.value=0;this.level=-1;
      this.volume();this.source.start(0,this.offset%buffer.duration);
    }
    volume(){
      if(!this.bus)return;
      const value=this.gain*musicLevel();
      if(value===this.level)return;
      this.level=value;this.bus.gain.setTargetAtTime(value,this.bus.context.currentTime,.095);
    }
    pause(){
      ++this.generation;
      if(!this.source)return;
      this.offset=(this.offset+this.bus.context.currentTime-this.started)%this.source.buffer.duration;
      this.source.stop();this.source.disconnect();this.bus.disconnect();
      this.source=this.bus=null;
    }
  }
  return {hosted,effectsOn,unlock,Loop,load};
})();
