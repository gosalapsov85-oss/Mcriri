"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { DEFAULT_BANNER, DEFAULT_PRICES, DEFAULT_RPM, RPM_MAX, RPM_MIN } from "@/config/site-config";
import { normalizePrices, type Prices } from "@/lib/prices";
import type { IntakeForm, PortfolioItem, RingItem } from "@/lib/types";
import Vinyl from "@/components/Vinyl";

const tabs = ['Работы','Цены','Винил','Эскизы','Анкеты','Настройки'] as const;
type Tab = typeof tabs[number];
const piercingLabels: [keyof Prices['piercing'],string][] = [['septum','Септум'],['nostril','Нострил'],['lobes','Мочки'],['helix','Хеликс'],['tragus','Трагус'],['industrial','Индастриал'],['eyebrow','Бровь'],['tongue','Язык']];
const tattooLabels: [keyof Prices['tattoo'],string][] = [['s','Mini · до 5 см'],['m','Medium · до 10 см'],['l','Large · до 15 см'],['xl','XL · от 15 см']];
// A stalled connection or auth lock must not leave the publish button disabled forever.
// Timing out does not guarantee that the server cancelled the operation.
async function withDeadline<T>(operation: PromiseLike<T>, milliseconds: number): Promise<T> {
 let timer: ReturnType<typeof setTimeout> | undefined;
 try {
  return await Promise.race([Promise.resolve(operation), new Promise<never>((_, reject) => {
   timer = setTimeout(() => reject(new Error('TIMEOUT')), milliseconds);
  })]);
 } finally { if (timer) clearTimeout(timer); }
}
export default function Admin(){
 const [session,setSession]=useState(false), [checked,setChecked]=useState(false), [tab,setTab]=useState<Tab>('Работы');
 const [message,setMessage]=useState(''), [busy,setBusy]=useState(false);
 const [items,setItems]=useState<PortfolioItem[]>([]), [leads,setLeads]=useState<IntakeForm[]>([]), [ring,setRing]=useState<RingItem[]>([]);
 const [banner,setBanner]=useState(DEFAULT_BANNER), [rpm,setRpm]=useState(DEFAULT_RPM), [prices,setPrices]=useState<Prices>(DEFAULT_PRICES);
 async function load(){if(!supabase)return;const [p,l,r,s]=await Promise.all([supabase.from('portfolio').select('*').order('created_at',{ascending:false}),supabase.from('intake_forms').select('*').order('created_at',{ascending:false}),supabase.from('ring_items').select('*').order('sort_order'),supabase.from('site_settings').select('*').eq('id',1).single()]);if(p.data)setItems(p.data);if(l.data)setLeads(l.data);if(r.data)setRing(r.data);if(s.data){setBanner(s.data.banner_text);setRpm(Number(s.data.rpm));setPrices(normalizePrices(s.data.prices));}const error=p.error||l.error||r.error||s.error;if(error)setMessage(`Не удалось загрузить данные: ${error.message}`)}
 useEffect(()=>{if(!supabase){setChecked(true);return}const client=supabase;client.auth.getSession().then(({data})=>{setSession(!!data.session);setChecked(true)});const {data}=client.auth.onAuthStateChange((_e,s)=>setSession(!!s));return()=>data.subscription.unsubscribe()},[]);
 useEffect(()=>{if(session)void load()},[session]);
 async function login(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!supabase)return;const d=new FormData(e.currentTarget);const {error}=await supabase.auth.signInWithPassword({email:String(d.get('email')),password:String(d.get('password'))});setMessage(error?error.message:'')}
 async function updateSetting(field:'prices'|'rpm'|'banner_text',value:Prices|number|string){if(!supabase)return;setMessage('Сохраняем…');const {error}=await supabase.from('site_settings').update({[field]:value,updated_at:new Date().toISOString()}).eq('id',1);setMessage(error?`Не удалось сохранить: ${error.message}`:'Сохранено ✓')}
 async function upload(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!supabase || busy)return;
  const client=supabase, form=e.currentTarget, d=new FormData(form), file=d.get('image') as File;
  if(!file?.size||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)){
   setMessage('Выберите JPG, PNG, WEBP или GIF размером до 5 МБ.');return;
  }
  let stage: 'подготовка'|'загрузка фото'|'сохранение работы' = 'подготовка';
  setBusy(true);
  try {
   setMessage('Загружаем фото…');
   const id=crypto.randomUUID();
   const path=`${id}/${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
   stage='загрузка фото';
   const {error:uploadError}=await withDeadline(client.storage.from('portfolio').upload(path,file),45000);
   if(uploadError)throw new Error(`Не удалось загрузить фото: ${uploadError.message}`);
   const {data}=client.storage.from('portfolio').getPublicUrl(path);
   const item:PortfolioItem={id,image_url:data.publicUrl,title:String(d.get('title')),category:tab==='Эскизы'?'sketch':String(d.get('category')) as PortfolioItem['category'],featured:false,on_vinyl:d.get('on_vinyl')==='on',in_portfolio:d.get('in_portfolio')==='on'};
   stage='сохранение работы';
   setMessage('Фото загружено. Сохраняем работу…');
   const {error:insertError}=await withDeadline(client.from('portfolio').insert(item),45000);
   if(insertError)throw new Error(`Не удалось сохранить работу: ${insertError.message}. Проверьте, применена ли миграция 003_vinyl_piercing.sql.`);
   setItems(prev=>[item,...prev]);
   form.reset();
   setMessage('Работа добавлена ✓');
  } catch(error) {
   const detail=error instanceof Error ? error.message : 'Неизвестная ошибка';
   if(detail==='TIMEOUT'){
    setMessage(`Нет ответа от сервера: ${stage}. Обновите страницу и проверьте коллекцию перед повторной отправкой: запрос мог выполниться.`);
   }else{
    setMessage(`Ошибка (${stage}): ${detail}`);
   }
  } finally {
   setBusy(false);
  }
 }
 async function updateItem(id:string,patch:Partial<PortfolioItem>){if(!supabase)return;const {error}=await supabase.from('portfolio').update(patch).eq('id',id);if(error)setMessage(error.message);else{setItems(prev=>prev.map(item=>item.id===id?{...item,...patch}:item));setMessage('Сохранено ✓')}}
 async function remove(table:string,id:string){if(!supabase||!confirm('Удалить запись?'))return;const {error}=await supabase.from(table).delete().eq('id',id);if(error)setMessage(error.message);else{await load();setMessage('Удалено ✓')}}
 async function addSticker(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!supabase)return;const form=e.currentTarget,d=new FormData(form);const {error}=await supabase.from('ring_items').insert({text:String(d.get('sticker')),kind:'sticker',sort_order:Date.now() % 2147483647});if(error)setMessage(error.message);else{form.reset();await load();setMessage('Стикер добавлен ✓')}}
 async function refLink(path:string){if(!supabase)return;const {data,error}=await supabase.storage.from('intake').createSignedUrl(path,60);if(error)setMessage(error.message);else if(data)window.open(data.signedUrl,'_blank','noopener,noreferrer')}
 const vinylItems=items.filter(i=>i.on_vinyl); const stickers=ring.filter(i=>i.kind==='sticker').map(i=>i.text);
 function priceInput(group:'tattoo'|'piercing',key:string,label:string){const value=prices[group][key as keyof typeof prices[typeof group]];return <label className="price-input" key={key}><span>{label}</span><div><input aria-label={label} type="number" min="0" step="100" value={value} onChange={e=>{const v=e.target.value;setPrices(prev=>({...prev,[group]:{...prev[group],[key]:v===''?'':Number(v)}}))}} onBlur={e=>{const n=Number(e.target.value);if(e.target.value===''||!Number.isFinite(n)||n<0){setMessage('Введите корректную цену');return}const next={...prices,[group]:{...prices[group],[key]:n}};setPrices(next);void updateSetting('prices',next)}}/><span>₽</span></div></label>}
 return <main className="admin-page admin-v2"><div className="admin-head"><Link href="/">← НА САЙТ</Link><strong>МС РИРИ <span>✳</span> STUDIO</strong>{session&&<button onClick={()=>supabase?.auth.signOut()}>ВЫЙТИ ↗</button>}</div>{!checked?<p>Загрузка...</p>:!supabase?<div className="admin-login"><h1>НАСТРОЙКА</h1><p>Добавьте ключи Supabase в src/config/site-config.ts.</p></div>:!session?<form className="admin-login admin-surface" onSubmit={login}><p className="eyebrow green">ЛИЧНОЕ ПРОСТРАНСТВО</p><h1>С ВОЗВРАЩЕНИЕМ<span className="green">✳</span></h1><p className="muted">Войди, чтобы управлять своей студией.</p><label>EMAIL<input required type="email" name="email" autoComplete="email"/></label><label>ПАРОЛЬ<input required type="password" name="password" autoComplete="current-password"/></label><button className="primary-button">ВОЙТИ В СТУДИЮ ↗</button><p role="status" className="form-status">{message}</p></form>:<div className="admin-layout"><aside><p className="eyebrow green">ТВОЯ СТУДИЯ / 01</p><div className="admin-tabs">{tabs.map((t,i)=><button key={t} onClick={()=>{setTab(t);setMessage('')}} className={tab===t?'active':''}><small>0{i+1}</small> {t} <span>↗</span></button>)}</div><p className="admin-aside-note">INDEPENDENT ARTIST<br/>MOSCOW · RUSSIA</p></aside><div className="admin-content"><div className="admin-title"><div><p className="eyebrow green">ТВОЁ ПРОСТРАНСТВО / {tab.toUpperCase()}</p><h1>{tab}<span className="green">✳</span></h1></div><span>МС РИРИ 💿<br/>CONTROL ROOM</span></div><p className="admin-message" role="status" aria-live="polite">{message || ' '}</p>
 {(tab==='Работы'||tab==='Эскизы')&&<><form onSubmit={upload} className="admin-form admin-surface"><div className="admin-card-title"><div><span>01 / НОВАЯ ИСТОРИЯ</span><h2>Добавить {tab==='Эскизы'?'эскиз':'работу'}</h2></div><b>＋</b></div><label className="upload-zone">＋<strong>Выбрать фото из галереи</strong><small>JPG, PNG, WEBP · до 5 МБ</small><input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/gif" required/></label><label>НАЗВАНИЕ<input name="title" required maxLength={100} placeholder="Как назовём работу?"/></label>{tab==='Работы'&&<label>КАТЕГОРИЯ<select name="category"><option value="bw">ЧБ + акцент</option><option value="piercing">Пирсинг</option><option value="healed">Зажившие</option></select></label>}<label className="switch-row"><span>⭐ На винил <small>Первые две работы появятся на пластинке</small></span><input type="checkbox" name="on_vinyl"/><i/></label><label className="switch-row"><span>В портфолио <small>Показывать посетителям сайта</small></span><input type="checkbox" name="in_portfolio" defaultChecked/><i/></label><button className="primary-button" disabled={busy}>{busy?"СОХРАНЯЕМ…":"ОПУБЛИКОВАТЬ"} <span>↗</span></button><p className="upload-status" role="status">{message}</p></form><div className="admin-section-heading"><span>КОЛЛЕКЦИЯ / {items.filter(i=>tab==='Эскизы'?i.category==='sketch':i.category!=='sketch').length}</span></div><div className="admin-list">{items.filter(i=>tab==='Эскизы'?i.category==='sketch':i.category!=='sketch').map(item=><article className="admin-surface" key={item.id}><img src={item.image_url} alt=""/><div><strong>{item.title}</strong><p>{item.category==='sketch'?(item.featured?'ЗАБРОНИРОВАН':'ДОСТУПЕН'):item.category}</p><div className="item-actions">{item.category==='sketch'?<button onClick={()=>updateItem(item.id,{featured:!item.featured})}>{item.featured?'СДЕЛАТЬ ДОСТУПНЫМ':'ЗАБРОНИРОВАТЬ'}</button>:<><button onClick={()=>updateItem(item.id,{on_vinyl:!item.on_vinyl})}>{item.on_vinyl?'★ НА ВИНИЛЕ':'☆ НА ВИНИЛ'}</button><button onClick={()=>updateItem(item.id,{in_portfolio:item.in_portfolio===false})}>{item.in_portfolio===false?'ПОКАЗАТЬ':'СКРЫТЬ'}</button></>}<button className="danger" onClick={()=>remove('portfolio',item.id)}>УДАЛИТЬ</button></div></div></article>)}</div></>}
 {tab==='Цены'&&<div className="admin-surface prices-surface"><div className="admin-card-title"><div><span>ПРАЙС-ЛИСТ / ₽</span><h2>Твои цены</h2></div><b>₽</b></div><p className="muted">Изменения сохраняются при выходе из поля.</p><p className="admin-subtitle">01 / ТАТУИРОВКИ</p>{tattooLabels.map(([k,l])=>priceInput('tattoo',k,l))}<p className="admin-subtitle">02 / ПИРСИНГ</p>{piercingLabels.map(([k,l])=>priceInput('piercing',k,l))}</div>}
 {tab==='Винил'&&<><div className="admin-surface vinyl-settings"><div><div className="admin-card-title"><div><span>33⅓ / PERSONAL PRESS</span><h2>Твой винил</h2></div><b>✳</b></div><p className="muted">Настрой настроение пластинки. Изменения скорости сохраняются после отпускания ползунка.</p><div className="rpm-display"><strong>{rpm.toFixed(2)}</strong><span>ОБОРОТОВ<br/>В МИНУТУ</span></div><label className="slider-label" htmlFor="rpm">СКОРОСТЬ ВРАЩЕНИЯ</label><input id="rpm" type="range" min={RPM_MIN} max={RPM_MAX} step="0.05" value={rpm} onChange={e=>setRpm(Number(e.target.value))} onPointerUp={e=>void updateSetting('rpm',Number(e.currentTarget.value))} onKeyUp={e=>void updateSetting('rpm',Number(e.currentTarget.value))}/><div className="slider-ends"><span>0.25 RPM</span><span>2.50 RPM</span></div></div><div className="vinyl-preview"><Vinyl rpm={rpm} stickers={stickers} photos={vinylItems.slice(0,2).map(i=>i.image_url)}/></div></div><div className="admin-surface"><div className="admin-card-title"><div><span>02 / ДЕТАЛИ</span><h2>Стикеры и слоты</h2></div><b>✦</b></div><p className="muted">На пластинке видны первые три стикера и первые две выбранные работы.</p><form onSubmit={addSticker} className="sticker-form"><input name="sticker" required maxLength={30} placeholder="Текст стикера"/><button className="secondary-button">ДОБАВИТЬ ＋</button></form><div className="sticker-list">{ring.filter(r=>r.kind==='sticker').map(r=><span key={r.id}>{r.text}<button aria-label={`Удалить ${r.text}`} onClick={()=>remove('ring_items',r.id)}>×</button></span>)}</div><p className="admin-subtitle">СЛОТЫ ВИНИЛА / {Math.min(vinylItems.length,2)} ИЗ 2</p><div className="vinyl-slot-admin">{[0,1].map(i=><div key={i}>{vinylItems[i]?<img src={vinylItems[i].image_url} alt={vinylItems[i].title}/>:<span>＋</span>}</div>)}</div><p className="muted">Отмечай и снимай отметку «На винил» в разделе «Работы».</p></div></>}
 {tab==='Настройки'&&<div className="admin-form admin-surface"><div className="admin-card-title"><div><span>ОБЪЯВЛЕНИЯ / LIVE</span><h2>Бегущая строка</h2></div><b>✳</b></div><label>ТЕКСТ БАННЕРА<textarea rows={4} value={banner} onChange={e=>setBanner(e.target.value)}/></label><button className="primary-button" onClick={()=>updateSetting('banner_text',banner)}>СОХРАНИТЬ ↗</button></div>}
 {tab==='Анкеты'&&<div className="admin-leads">{!leads.length&&<div className="admin-surface muted">Пока нет анкет. Как только кто-то оставит заявку, она появится здесь.</div>}{leads.map(l=><article className="admin-surface" key={l.id}><strong>{l.name} · {l.age}</strong><p>{l.telegram} / {l.service}</p><p>{l.placement} {l.size_cm&&`· ${l.size_cm} см`}</p><p>{l.description}</p><p>Здоровье: {l.health_notes?.join(', ')||'ничего не отмечено'}</p><small>{l.created_at&&new Date(l.created_at).toLocaleString('ru-RU')} · ЧЕКЛИСТ: {l.health_ok?'ДА':'НЕТ'}</small><div>{l.photo_url&&<button onClick={()=>refLink(l.photo_url!)}>ОТКРЫТЬ РЕФЕРЕНС ↗</button>}<button onClick={()=>l.id&&remove('intake_forms',l.id)}>УДАЛИТЬ</button></div></article>)}</div>}
 </div></div>}</main>
}
