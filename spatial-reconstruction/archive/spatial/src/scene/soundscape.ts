// Gesture-started synthesiser with a short room and a long diffuse tail.
export function createSoundscape() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = .24;
  master.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  const mix = ctx.createGain();
  mix.connect(master);
  for (const duration of [.65,3.4]) {
    const buffer = ctx.createBuffer(2,Math.round(ctx.sampleRate*duration),ctx.sampleRate);
    for(let c=0;c<2;c++) {
      const samples=buffer.getChannelData(c);
      for(let i=0;i<samples.length;i++) samples[i]=(2*Math.random()-1)*(1-i/samples.length)**3;
    }
    const reverb=ctx.createConvolver();
    reverb.buffer=buffer;
    const wet=ctx.createGain();
    wet.gain.value=.36;
    mix.connect(reverb).connect(wet).connect(master);
  }
  const scales = [[0,2,4,7,9],[0,3,7,10,14],[0,2,3,7,9],[0,4,6,7,11],[0,1,5,7,10],[0,4,7,9,10]];
  let index=0, voice=0;
  function chime(note:number,delay:number,level:number,length:number) {
    const start=ctx.currentTime+delay;
    const f=146.83 * 2**(note/12);
    for (const ratio of [1,2.005,3.01]) {
      const osc=ctx.createOscillator(), gain=ctx.createGain();
      osc.frequency.value=f*ratio;
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(level/(ratio*ratio),start+.04);
      gain.gain.exponentialRampToValueAtTime(.0001,start+length/ratio);
      osc.connect(gain).connect(mix);
      osc.start(start);
      osc.stop(start+length+.1);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
  }
  const timer=window.setInterval(()=>{
    const scale=scales[voice];
    chime(scale[index++%5] + (index%3===0 ? 12:0),0,.12,3.8);
    if(index%4===1) chime(-12,0,.13,6);
  },1650);
  return {
    volume(v:number){ master.gain.setTargetAtTime(v,ctx.currentTime,.04); },
    play(id:number,effect:number) {
      voice=id;
      void ctx.resume();
      for(let i=0;i<5;i++) {
        const step=effect%2===0?4-i:i;
        chime(scales[id][step]+12,i*(.07+.013*effect),.13,2.6);
      }
    },
    close(){window.clearInterval(timer); void ctx.close();}
  };
}
