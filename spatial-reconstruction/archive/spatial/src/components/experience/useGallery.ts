import { useState, useCallback, useEffect, useRef } from "react";
import { createSoundscape } from "@/scene/soundscape";

export function useGallery(orbit:()=>void, showTree:()=>void, help:boolean) {
  const [style,setStyle] = useState({palette:0,effect:1,revision:0,bloom:1});
  const [tour,setTour] = useState(false);
  const [zen,setZen] = useState(false);
  const [sound,setSound] = useState(false);
  const [volume,setVolume] = useState(.24);
  const [effect,setEffect] = useState(0);
  const [tools,setTools] = useState(false);
  const audio = useRef<ReturnType<typeof createSoundscape>|null>(null);
  const lastInput = useRef(0);
  const lastFamily = useRef(-1);
  const activity = useCallback(()=>{lastInput.current=Date.now();},[]);
  const select = useCallback((palette:number)=>{
    const family = [0,1,1,0,2,2,3,3];
    const candidates = family.map((_,i)=>i+1).filter(i=>family[i-1]!==lastFamily.current);
    const chosen = effect || candidates[Math.floor(Math.random()*candidates.length)];
    lastFamily.current = family[chosen-1];
    audio.current?.play(palette,chosen);
    showTree();
    setTools(false);
    setStyle(old=>({...old,palette,effect:chosen,revision:old.revision+1}));
  },[effect,showTree]);
  const toggleSound=useCallback(()=>{
    if (audio.current) {
      audio.current.close();
      audio.current=null;
      setSound(false);
    } else {
      audio.current=createSoundscape();
      audio.current.volume(volume);
      audio.current.play(style.palette,style.effect);
      setSound(true);
    }
  },[volume,style.palette,style.effect]);
  useEffect(()=>()=>audio.current?.close(),[]);
  useEffect(()=>audio.current?.volume(volume),[volume]);
  useEffect(()=>{
    if (!tour || help) return;
    let timer:number;
    function next() {
      const wait = 6000-(Date.now()-lastInput.current);
      if (wait>0) timer=window.setTimeout(next,wait);
      else select((style.palette+1)%6);
    }
    timer=window.setTimeout(next,7500);
    return ()=>window.clearTimeout(timer);
  },[tour,style.palette,style.revision,select,help]);
  const snap=useCallback(()=>{
    const source=document.querySelector("main canvas");
    if(!(source instanceof HTMLCanvasElement)) return;
    const output=document.createElement("canvas");
    output.width=source.width; output.height=source.height;
    const ctx=output.getContext("2d");
    if(!ctx) return;
    const bg=ctx.createRadialGradient(output.width/2,output.height/2,0,output.width/2,output.height/2,Math.max(output.width,output.height)*.63);
    bg.addColorStop(0,"#251a31");bg.addColorStop(1,"#080710");
    ctx.fillStyle=bg;ctx.fillRect(0,0,output.width,output.height);
    ctx.drawImage(source,0,0);
    output.toBlob(blob=>{
      if(!blob) return;
      const a=document.createElement("a");
      a.download="tree-of-life-"+(style.palette+1)+".png";
      a.href=URL.createObjectURL(blob); a.click();
      window.setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    });
  },[style.palette]);
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(help || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
      if(e.key==="Escape") {setZen(false);setTools(false);return;}
      if(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k=e.key.toLowerCase();
      if(/^[1-6]$/.test(k)) select(Number(k)-1);
      else if(k==="t")setEffect(x=>(x+1)%9);
      else if(k==="p")setTour(x=>!x);
      else if(k==="m")toggleSound();
      else if(k==="h")setZen(x=>!x);
      else if(k==="r")select(5);
      else if(k==="s")snap();
      else if(k===" " && !(e.target instanceof HTMLButtonElement))orbit();
      else if(["-","[","+","=","]"].includes(k))setVolume(x=>Math.max(0,Math.min(1,x+("-[".includes(k)?-.05:.05))));
      else return;
      e.preventDefault();
    }
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[help,orbit,select,snap,toggleSound]);
  return {style,setStyle,select,effect,setEffect,activity,tools,setTools,tour,setTour,zen,setZen,
    sound,toggleSound,volume,setVolume,snap};
}
