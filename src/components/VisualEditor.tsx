"use client";
import { createContext, useContext, type ReactNode } from 'react';

export const groupNames = {intro:'Знакомство',portfolio:'Работы',sketches:'Эскизы',reviews:'Отзывы',estimate:'Прайс',intake:'Анкета'} as const;
export type GroupId = keyof typeof groupNames;
export type VisualContent = { groups: GroupId[]; texts: Record<string,string>; workOrder: string[] };
export const defaultVisual = (): VisualContent => ({groups:Object.keys(groupNames) as GroupId[],texts:{},workOrder:[]});
export function normalizeVisual(raw: unknown): VisualContent {
 const value=(raw && typeof raw==='object' && !Array.isArray(raw) ? raw : {}) as Record<string,unknown>;
 const initial=defaultVisual();
 const requested=Array.isArray(value.groups) ? value.groups.filter((id):id is GroupId=>typeof id==='string' && Object.hasOwn(groupNames,id)) : [];
 const groups=[...new Set([...requested,...initial.groups])];
 const texts:Record<string,string>={};
 if(value.texts && typeof value.texts==='object' && !Array.isArray(value.texts)) for(const [key,text] of Object.entries(value.texts)) if(/^[a-zA-Z0-9_]{1,60}$/.test(key) && typeof text==='string' && text.trim() && text.length<=1000) texts[key]=text;
 const workOrder=Array.isArray(value.workOrder) ? [...new Set(value.workOrder.filter((id):id is string=>typeof id==='string' && id.length<=80))] : [];
 return {groups,texts,workOrder};
}
type ContextValue = { editing:boolean; visual:VisualContent; setText:(key:string,value:string)=>void };
const Context=createContext<ContextValue>({editing:false,visual:defaultVisual(),setText:()=>{}});
export function VisualProvider({children,...value}:{children:ReactNode}&ContextValue){return <Context.Provider value={value}>{children}</Context.Provider>}
export function InlineText({name,children}:{name:string;children:string}){
 const {editing,visual,setText}=useContext(Context);const text=visual.texts[name] || children;
 if(!editing)return <>{text}</>;
 return <span className="visual-inline" contentEditable suppressContentEditableWarning role="textbox" aria-label={`Изменить: ${children}`} data-placeholder={children} onClick={e=>e.preventDefault()} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}} onBlur={e=>{const next=(e.currentTarget.textContent || '').replace(/\s+/g,' ').trim().slice(0,1000);setText(name,next);e.currentTarget.textContent=next || children}}>{text}</span>;
}
