import { useState } from 'react';
import { PawPrint, X } from 'lucide-react';
import { petFor } from './core.js';
import { pets } from './pets.js';

function Sprite({ kind }) {
  const { colors, art } = pets[kind];
  return <svg className="sprite" viewBox="0 0 24 17" shapeRendering="crispEdges" aria-hidden="true">{art.trim().split('\n').flatMap((line, y) => Array.from(line, (cell,x) => cell === '.' ? null : <rect key={`${x}:${y}`} x={x} y={y} width="1" height="1" fill={colors[cell]}/>))}</svg>;
}

export function PetPreview({ model }) {
  const kind = petFor(model);
  return <div className="pet-preview" aria-live="polite"><Sprite kind={kind}/><span>跟随模型 · <strong>{pets[kind].name}</strong></span></div>;
}

export function PetDock({ model, mode, onMode, onSettings }) {
  const [open, setOpen] = useState(false);
  const kind = mode === 'hidden' || Object.hasOwn(pets,mode) ? mode : petFor(model);
  const pet = pets[kind];
  return <aside className="desk-pet" aria-label="学习伙伴" onKeyDown={e=>{if(e.key==='Escape'){setOpen(false);e.currentTarget.querySelector('.desk-pet-trigger')?.focus();}}}>
    <button className="desk-pet-trigger" type="button" aria-expanded={open} aria-controls={open?'desk-pet-options':undefined} aria-label={pet?`学习伙伴 ${pet.name}`:'学习伙伴'} onClick={()=>setOpen(!open)}>
      {pet?<Sprite kind={kind}/>:<PawPrint size={21}/>}<span><strong>学习伙伴</strong>{pet&&<small>{pet.name}</small>}</span>
    </button>
    {open&&<div id="desk-pet-options" className="desk-pet-panel surface">
      <header><strong>学习伙伴</strong><button className="icon-button" type="button" aria-label="关闭学习伙伴" onClick={e=>{setOpen(false);e.currentTarget.closest('.desk-pet')?.querySelector('.desk-pet-trigger')?.focus();}}><X size={16}/></button></header>
      {pet&&<div className="desk-pet-greeting" aria-live="polite"><Sprite kind={kind}/><p>{pet.note}</p></div>}
      <div className="desk-pet-list" aria-label="四只桌宠">
        {Object.entries(pets).map(([id,{name}])=><button key={id} title={name} aria-label={name} aria-pressed={kind===id} onClick={()=>onMode(id)}><Sprite kind={id}/><small>{name.split(' ')[0]}</small></button>)}
      </div>
      <div className="button-row"><button className="pill small" aria-pressed={mode==='auto'} onClick={()=>onMode('auto')}>跟随模型</button><button className="pill small" aria-pressed={mode==='hidden'} onClick={()=>onMode('hidden')}>收起桌宠</button><button className="pill small" onClick={()=>{setOpen(false);onSettings();}}>AI 设置</button></div>
    </div>}
  </aside>;
}
