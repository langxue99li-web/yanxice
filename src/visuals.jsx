import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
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
  const [message, setMessage] = useState(false);
  const [panel, setPanel] = useState(false);
  const [offset, setOffset] = useState(0);
  const drag = useRef(null), timer = useRef(null);
  const kind = mode === 'hidden' || pets[mode] ? mode : petFor(model);
  useEffect(() => () => clearTimeout(timer.current), []);
  function speak() {
    setMessage(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(false), 3200);
  }
  return <aside className="pet-dock" aria-label="像素桌宠" style={{ '--pet-offset': `${offset}px` }}>
    {panel && <div className="pet-panel surface"><header><strong>桌宠 · PIXEL PALS</strong><button className="icon-button" type="button" aria-label="关闭桌宠面板" onClick={() => setPanel(false)}><X size={15}/></button></header><p>自动模式按模型名选择伙伴；也可手动指定。</p><div className="pet-panel-actions"><button className="pill" aria-pressed={mode === 'auto'} onClick={() => { onMode('auto'); setMessage(false); }}>跟随模型</button><button className="pill" aria-pressed={mode === 'hidden'} onClick={() => onMode('hidden')}>隐藏</button><button className="pill" onClick={() => { setPanel(false); onSettings(); }}>AI 设置</button></div></div>}
    {pets[kind] && <><span className="pet-message" role="status" hidden={!message}>{pets[kind].note}</span><button key={kind} className="pet-large" aria-label={`${pets[kind].name}，点击互动`} title="点击互动 · 可左右拖动" onPointerDown={e => { if (e.button !== 0) return; drag.current = { x:e.clientX, offset }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={e => { if (!drag.current) return; const dx = e.clientX - drag.current.x; if (Math.abs(dx) > 4) drag.current.moved = true; if (drag.current.moved) setOffset(Math.min(0, Math.max(-Math.max(0, window.innerWidth - 260), drag.current.offset + dx))); }} onPointerCancel={() => { drag.current=null; }} onClick={() => { if (!drag.current?.moved) speak(); drag.current = null; }}><Sprite kind={kind}/></button></>}
    <div className="pet-toolbar" aria-label="四只桌宠">
      {Object.entries(pets).map(([id,{name}]) => <button key={id} className="pet-option" title={name} aria-label={name} aria-pressed={kind === id} onClick={() => { onMode(id); speak(); }}><Sprite kind={id}/></button>)}
      <button className="pet-settings" aria-label="桌宠设置" aria-expanded={panel} onClick={() => setPanel(!panel)}><SlidersHorizontal size={15}/></button>
    </div>
  </aside>;
}

export function ParticleBanner() {
  const ref = useRef(null), scatter = useRef(null);
  const [label, setLabel] = useState('考研');
  useEffect(() => {
    const canvas = ref.current, ctx = canvas.getContext('2d');
    const sample = document.createElement('canvas'), ink = sample.getContext('2d', {willReadFrequently:true});
    let width = 0, height = 0, ratio = 1, dots = [], frame;
    const hash = n => (Math.sin(n*127.1 + 28.6) * 43758.5453) % 1;
    function draw(progress = 0) {
      ctx.clearRect(0, 0, width, height);
      const colors = getComputedStyle(canvas);
      const fill = colors.getPropertyValue('--ink'), accent = colors.getPropertyValue('--accent');
      for (let i = 0; i < dots.length; i++) {
        const [x,y,step] = dots[i], dx = hash(i) * 88 * progress, dy = hash(i+521) * 55 * progress;
        ctx.fillStyle = Math.abs(hash(i + 1000)) > .90 ? accent : fill;
        ctx.globalAlpha = .69 + .29 * Math.abs(hash(i+7400));
        ctx.fillRect(Math.round(x+dx),Math.round(y+dy),step - 1.25,step - 1.25);
      }
      ctx.globalAlpha = 1;
    }
    function resize() {
      const bounds = canvas.getBoundingClientRect();
      width = Math.round(bounds.width); height = Math.round(bounds.height);
      if (!width || !height) return;
      ratio = Math.min(devicePixelRatio || 1, 2);
      canvas.width = width * ratio; canvas.height = height * ratio;
      ctx.setTransform(ratio,0,0,ratio,0,0);
      sample.width = width; sample.height = height;
      ink.font = `900 ${Math.min(height*.68,width*.34)}px 'Noto Serif SC Variable', 'Microsoft Yahei', serif`;
      ink.textAlign = 'center'; ink.textBaseline = 'middle';
      ink.letterSpacing = '7px';
      ink.fillText(label, width/2, height*.525);
      const {data} = ink.getImageData(0,0,width,height), step = width < 560 ? 4 : 5;
      dots = [];
      for (let y = step; y < height-step; y += step) for (let x = step; x < width-step; x += step) if (data[(y*width+x)*4+3] > 120) dots.push([x,y,step]);
      draw();
    }
    scatter.current = () => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      cancelAnimationFrame(frame);
      const start = performance.now();
      function tick(now) { const t = Math.min((now-start)/850,1); draw(Math.sin(t*Math.PI)**2); if (t < 1) frame = requestAnimationFrame(tick); }
      frame = requestAnimationFrame(tick);
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas);
    const theme = new MutationObserver(() => draw()); theme.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
    let active = true;
    document.fonts.load(`900 150px 'Noto Serif SC Variable'`,label).then(() => { if (active) resize(); }).catch(() => {});
    return () => { active = false; observer.disconnect(); theme.disconnect(); cancelAnimationFrame(frame); };
  }, [label]);
  return <div className="particle-banner">
    <button className="particle-trigger" aria-label={`${label}粒子字，点击打散重组`} onClick={() => scatter.current?.()}><canvas ref={ref}/></button>
    <div className="banner-switch" aria-label="粒子字样">{['考研','全科'].map(value => <button key={value} aria-pressed={label===value} onClick={() => setLabel(value)}>{value}</button>)}</div>
    <span className="particle-caption" aria-hidden="true">STUDY NOTES / VOL. 01</span>
  </div>;
}
