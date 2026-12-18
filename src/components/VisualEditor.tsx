"use client";
import { createContext, useContext, type CSSProperties, type ReactNode } from 'react';

export const groupNames = {intro:'Знакомство',portfolio:'Работы',sketches:'Эскизы',reviews:'Отзывы',estimate:'Прайс',intake:'Анкета'} as const;
export type GroupId = keyof typeof groupNames;
export const themes = {none:'Нет',autumn:'Осень',winter:'Зима'} as const;
export type Theme = keyof typeof themes;
export type VisualContent = { groups: GroupId[]; texts: Record<string,string>; workOrder: string[]; theme: Theme };
export const defaultVisual = (): VisualContent => ({groups:Object.keys(groupNames) as GroupId[],texts:{},workOrder:[],theme:'none'});
export function normalizeVisual(raw: unknown): VisualContent {
 const value=(raw && typeof raw==='object' && !Array.isArray(raw) ? raw : {}) as Record<string,unknown>;
 const initial=defaultVisual();
 const requested=Array.isArray(value.groups) ? value.groups.filter((id):id is GroupId=>typeof id==='string' && Object.hasOwn(groupNames,id)) : [];
 const groups=[...new Set([...requested,...initial.groups])];
 const texts:Record<string,string>={};
 if(value.texts && typeof value.texts==='object' && !Array.isArray(value.texts)) for(const [key,text] of Object.entries(value.texts)) if(/^[a-zA-Z0-9_]{1,60}$/.test(key) && typeof text==='string' && text.trim() && text.length<=1000) texts[key]=text;
 const workOrder=Array.isArray(value.workOrder) ? [...new Set(value.workOrder.filter((id):id is string=>typeof id==='string' && id.length<=80))] : [];
 const theme:Theme = typeof value.theme==='string' && Object.hasOwn(themes,value.theme) ? value.theme as Theme : 'none';
 return {groups,texts,workOrder,theme};
}
type ContextValue = { editing:boolean; visual:VisualContent; setText:(key:string,value:string)=>void };
const Context=createContext<ContextValue>({editing:false,visual:defaultVisual(),setText:()=>{}});
export function VisualProvider({children,...value}:{children:ReactNode}&ContextValue){return <Context.Provider value={value}>{children}</Context.Provider>}
export function InlineText({name,children}:{name:string;children:string}){
 const {editing,visual,setText}=useContext(Context);const text=visual.texts[name] || children;
 if(!editing)return <>{text}</>;
 return <span className="visual-inline" contentEditable suppressContentEditableWarning role="textbox" aria-label={`Изменить: ${children}`} data-placeholder={children} onClick={e=>e.preventDefault()} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}} onBlur={e=>{const next=(e.currentTarget.textContent || '').replace(/\s+/g,' ').trim().slice(0,1000);setText(name,next);e.currentTarget.textContent=next || children}}>{text}</span>;
}

type Particle = { x:number; y:number; delay:number; duration:number; size:number; drift:number; spin:number };
// Fixed pseudo-random values keep server and client markup identical.
const particles = (count:number, seed:number, sizes:number[], perColumn:number):Particle[] => Array.from({length:count},(_,i)=>({
 x:(i*seed*37+13)%100,
 // Spread the particles over the whole document, not just the first screen.
 y:Math.round((Math.floor(i/perColumn)*100)/(count/perColumn) + (i%perColumn)*(100/perColumn)/perColumn),
 delay:-((i*seed)%24),
 duration:11+(i*7)%13,
 size:sizes[i%3],
 drift:((i%7)-3)*30,
 spin:((i*53)%360),
}));
const LEAVES=particles(72,29,[13,17,21],12);
const FLAKES=particles(120,17,[3,4,5],20);

export function ThemeBackdrop({theme}:{theme:Theme}){
 if(theme==='none')return null;
 const list=theme==='autumn'?LEAVES:FLAKES;
 return <div className={`theme-layer theme-${theme}`} aria-hidden="true">{list.map((p,i)=><i key={i} className={theme==='autumn'?'theme-leaf':'theme-flake'} style={{'--x':`${p.x}%`,'--y':`${p.y}%`,'--delay':`${p.delay}s`,'--time':`${p.duration}s`,'--size':`${p.size}px`,'--drift':`${p.drift}px`,'--spin':`${p.spin}deg`} as CSSProperties}/>)}</div>;
}
