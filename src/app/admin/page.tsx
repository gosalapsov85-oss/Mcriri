"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { DEFAULT_BANNER, DEFAULT_PRICES, DEFAULT_RPM, RPM_MAX, RPM_MIN } from "@/config/site-config";
import { normalizePrices, type Prices } from "@/lib/prices";
import type { IntakeForm, PortfolioItem } from "@/lib/types";
import Vinyl from "@/components/Vinyl";
import { AdminChat } from "@/components/Chat";
import PushSettings from "@/components/PushSettings";
import { checkOwner } from "@/lib/owner";
import { fetchPortfolio } from "@/lib/portfolio";
import { compressImage } from "@/lib/image";

const tabs = ['Работы','Цены','Винил','Эскизы','Сообщения','Анкеты','Настройки','Помощь'] as const;
type Tab = typeof tabs[number];
const tabIcons: Record<Tab,string> = {'Работы':'▦','Цены':'₽','Винил':'◎','Эскизы':'✎','Сообщения':'✉','Анкеты':'☰','Настройки':'⚙','Помощь':'?'};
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
 const [session,setSession]=useState(false), [checked,setChecked]=useState(false), [owner,setOwner]=useState<boolean|null>(null), [tab,setTab]=useState<Tab>('Работы');
 const [message,setMessage]=useState(''), [busy,setBusy]=useState(false), [introBusy,setIntroBusy]=useState(false), [introMessage,setIntroMessage]=useState(''), [introImage,setIntroImage]=useState('/hero-tattoo.webp');
 const [items,setItems]=useState<PortfolioItem[]>([]), [leads,setLeads]=useState<IntakeForm[]>([]);
 const [optimizing,setOptimizing]=useState(false), [optimizeStatus,setOptimizeStatus]=useState('');
 const [banner,setBanner]=useState(DEFAULT_BANNER), [rpm,setRpm]=useState(DEFAULT_RPM), [prices,setPrices]=useState<Prices>(DEFAULT_PRICES);
 async function load(){if(!supabase)return;const [p,l,s]=await Promise.all([fetchPortfolio(),supabase.from('intake_forms').select('*').order('created_at',{ascending:false}),supabase.from('site_settings').select('*').eq('id',1).single()]);if(p.data)setItems(p.data);if(l.data)setLeads(l.data);if(s.data){if(typeof s.data.intro_image_url==='string' && s.data.intro_image_url)setIntroImage(s.data.intro_image_url);if(typeof s.data.banner_text==='string')setBanner(s.data.banner_text);if(s.data.rpm != null && Number.isFinite(Number(s.data.rpm)))setRpm(Number(s.data.rpm));setPrices(normalizePrices(s.data.prices));}const error=p.error||l.error||s.error;if(error)setMessage(`Не удалось загрузить данные: ${error.message}`)}
 useEffect(()=>{if(!supabase){setChecked(true);return}const client=supabase;client.auth.getSession().then(({data})=>{setSession(!!data.session);setChecked(true)});const {data}=client.auth.onAuthStateChange((_e,s)=>setSession(!!s));return()=>data.subscription.unsubscribe()},[]);
 useEffect(()=>{if(!session||!supabase){setOwner(null);return}let active=true;setOwner(null);const client=supabase;checkOwner(client).then(result=>{if(!active)return;setOwner(result.owner);if(result.owner){setMessage(result.warning||'');void load()}else setMessage('Этот аккаунт не входит в список владельцев.')}).catch(()=>{if(active)setMessage('Не удалось проверить доступ. Проверьте подключение.')});return()=>{active=false}},[session]);
 async function login(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(!supabase)return;const d=new FormData(e.currentTarget);const {error}=await supabase.auth.signInWithPassword({email:String(d.get('email')),password:String(d.get('password'))});setMessage(error?error.message:'')}
 async function updateSetting(field:'prices'|'rpm'|'banner_text',value:Prices|number|string){if(!supabase)return;setMessage('Сохраняем…');const {data,error}=await supabase.from('site_settings').update({[field]:value}).eq('id',1).select('id').maybeSingle();setMessage(error?`Не удалось сохранить: ${error.message}`:!data?'Настройки не сохранены: запись с id = 1 не найдена или нет прав.':'Сохранено ✓')}
 async function uploadIntro(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault(); if(!supabase||introBusy)return;
  const client=supabase, form=e.currentTarget, file=await compressImage(new FormData(form).get('intro_photo') as File);
  if(!file?.size||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)){setIntroMessage('Выберите JPG, PNG, WEBP или GIF до 5 МБ.');return}
  setIntroBusy(true);setIntroMessage('Загружаем фотографию…');
  try{
   const extension=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/gif':'gif'} as Record<string,string>)[file.type];
   const path=`intro/${crypto.randomUUID()}.${extension}`;
   const {error:uploadError}=await withDeadline(client.storage.from('portfolio').upload(path,file),45000);
   if(uploadError)throw new Error(`Не удалось загрузить фото: ${uploadError.message}`);
   const {data:publicUrl}=client.storage.from('portfolio').getPublicUrl(path);
   setIntroMessage('Сохраняем фотографию…');
   const {data,error}=await withDeadline(client.from('site_settings').update({intro_image_url:publicUrl.publicUrl}).eq('id',1).select('id').maybeSingle(),45000);
   if(error)throw new Error(`Не удалось сохранить настройку: ${error.message}`);
   if(!data)throw new Error('Настройка не сохранена: запись id = 1 не найдена или нет прав.');
   setIntroImage(publicUrl.publicUrl);form.reset();setIntroMessage('Фотография сохранена ✓');
  }catch(error){const detail=error instanceof Error?error.message:'Неизвестная ошибка';setIntroMessage(detail==='TIMEOUT'?'Сервер не ответил. Обновите страницу и проверьте фото перед повторной попыткой.':detail)}
  finally{setIntroBusy(false)}
 }
 async function upload(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(!supabase || busy)return;
  const client=supabase, form=e.currentTarget, d=new FormData(form), picked=d.get('image') as File;
  if(!picked?.size||picked.size>15*1024*1024||!['image/jpeg','image/png','image/webp','image/gif'].includes(picked.type)){
   setMessage('Выберите JPG, PNG, WEBP или GIF размером до 15 МБ.');return;
  }
  const file=await compressImage(picked);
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
   const item:PortfolioItem={id,image_url:data.publicUrl,title:tab==='Эскизы'?'':String(d.get('title') || '').trim(),category:tab==='Эскизы'?'sketch':String(d.get('category')) as PortfolioItem['category'],featured:false,on_vinyl:d.get('on_vinyl')==='on',in_portfolio:d.get('in_portfolio')==='on'};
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
 async function optimizePhotos(){
  if(!supabase||optimizing)return;
  const client=supabase;
  const list=items.filter(item=>item.image_url?.includes('/storage/v1/object/public/'));
  if(!list.length){setOptimizeStatus('Фотографий для облегчения не нашлось.');return}
  setOptimizing(true);
  let done=0,skipped=0;
  for(const [index,item] of list.entries()){
    setOptimizeStatus(`Облегчаем ${index+1} из ${list.length}… это может занять несколько минут, не закрывайте страницу.`);
    try{
      const response=await fetch(item.image_url,{cache:'no-store'});
      if(!response.ok)throw new Error('download');
      const blob=await response.blob();
      if(blob.size<300*1024){skipped+=1;continue}
      const original=new File([blob],'photo.jpg',{type:blob.type||'image/jpeg'});
      const small=await compressImage(original,1400,0.8);
      const path=`${crypto.randomUUID()}/${small.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
      const uploadResult=await withDeadline(client.storage.from('portfolio').upload(path,small,{contentType:small.type}),60000);
      if(uploadResult.error)throw new Error('upload');
      const {data:publicUrl}=client.storage.from('portfolio').getPublicUrl(path);
      const updateResult=await client.from('portfolio').update({image_url:publicUrl.publicUrl}).eq('id',item.id);
      if(updateResult.error)throw new Error('update');
      done+=1;
    }catch{skipped+=1}
  }
  setOptimizeStatus(`Готово: облегчено ${done}, пропущено ${skipped}. Обновите страницу сайта.`);
  setOptimizing(false);
  await load();
 }
 async function updateItem(id:string,patch:Partial<PortfolioItem>){if(!supabase)return;const {error}=await supabase.from('portfolio').update(patch).eq('id',id);if(error)setMessage(error.message);else{setItems(prev=>prev.map(item=>item.id===id?{...item,...patch}:item));setMessage('Сохранено ✓')}}
 async function remove(table:string,id:string){if(!supabase||!confirm('Удалить запись?'))return;const {error}=await supabase.from(table).delete().eq('id',id);if(error)setMessage(error.message);else{await load();setMessage('Удалено ✓')}}

 async function refLink(path:string){if(!supabase)return;const {data,error}=await supabase.storage.from('intake').createSignedUrl(path,60);if(error)setMessage(error.message);else if(data)window.open(data.signedUrl,'_blank','noopener,noreferrer')}
 const vinylItems=items.filter(i=>i.on_vinyl);
 function priceInput(group:'tattoo'|'piercing',key:string,label:string){const value=prices[group][key as keyof typeof prices[typeof group]];return <label className="price-input" key={key}><span>{label}</span><div><input aria-label={label} type="number" min="0" step="100" value={value} onChange={e=>{const v=e.target.value;setPrices(prev=>({...prev,[group]:{...prev[group],[key]:v===''?'':Number(v)}}))}} onBlur={e=>{const n=Number(e.target.value);if(e.target.value===''||!Number.isFinite(n)||n<0){setMessage('Введите корректную цену');return}const next={...prices,[group]:{...prices[group],[key]:n}};setPrices(next);void updateSetting('prices',next)}}/><span>₽</span></div></label>}
 return <main className="admin-page admin-v2"><div className="admin-head"><Link href="/">← НА САЙТ</Link><strong>МС РИРИ <span>✳</span> STUDIO</strong>{session&&<button onClick={()=>supabase?.auth.signOut()}>ВЫЙТИ ↗</button>}</div>{!checked?<p>Загрузка...</p>:!supabase?<div className="admin-login"><h1>НАСТРОЙКА</h1><p>Добавьте ключи Supabase в src/config/site-config.ts.</p></div>:!session?<form className="admin-login admin-surface" onSubmit={login}><p className="eyebrow green">ЛИЧНОЕ ПРОСТРАНСТВО</p><h1>С ВОЗВРАЩЕНИЕМ<span className="green">✳</span></h1><p className="muted">Войди, чтобы управлять своей студией.</p><label>EMAIL<input required type="email" name="email" autoComplete="email"/></label><label>ПАРОЛЬ<input required type="password" name="password" autoComplete="current-password"/></label><button className="primary-button">ВОЙТИ В СТУДИЮ ↗</button><p role="status" className="form-status">{message}</p></form>:owner===null?<div className="admin-login">Проверяем доступ…</div>:!owner?<div className="admin-login"><h1>НЕТ ДОСТУПА</h1><p>Этот аккаунт не является аккаунтом владельца.</p><p className="form-status">{message}</p></div>:<div className="admin-layout"><aside><p className="eyebrow green">ТВОЯ СТУДИЯ / 01</p><div className="admin-tabs">{tabs.map((t,i)=><button key={t} onClick={()=>{setTab(t);setMessage('')}} className={tab===t?'active':''} aria-current={tab===t?'page':undefined}><b aria-hidden="true">{tabIcons[t]}</b><span className="admin-tab-label">{t}</span><small>0{i+1}</small></button>)}</div><p className="admin-aside-note">INDEPENDENT ARTIST<br/>MOSCOW · RUSSIA</p></aside><div className="admin-content"><div className="admin-title"><div><p className="eyebrow green">ТВОЁ ПРОСТРАНСТВО / {tab.toUpperCase()}</p><h1>{tab}<span className="green">✳</span></h1></div><span>МС РИРИ 💿<br/>CONTROL ROOM</span></div><p className="admin-message" role="status" aria-live="polite">{message || ' '}</p>
 {tab==='Помощь'&&<div className="admin-surface help-panel">
  <div className="admin-card-title"><div><span>ПРОСТЫМИ СЛОВАМИ</span><h2>ЧТО ЗДЕСЬ ДЕЛАТЬ</h2></div><b>?</b></div>
  <ol className="help-list">
   <li><strong>Добавить работу</strong><span>Вкладка «Работы» → выбери фото → название → категория → «Опубликовать». Отметь «На винил», если хочешь видеть её на пластинке.</span></li>
   <li><strong>Поменять цену</strong><span>Вкладка «Цены» → впиши новые числа → «Сохранить». На сайте цена обновится сама.</span></li>
   <li><strong>Поменять тексты</strong><span>Выйди на сайт, нажми карандаш ✎ в шапке, правь текст прямо на странице и нажми «Сохранить».</span></li>
   <li><strong>Поменять фон</strong><span>Там же, в редакторе: кнопки «Фон · Нет / Осень / Зима».</span></li>
   <li><strong>Ответить клиенту</strong><span>Вкладка «Сообщения» → выбери диалог → напиши ответ.</span></li>
   <li><strong>Заявки с анкеты</strong><span>Вкладка «Анкеты» — там имя, Telegram и пожелания.</span></li>
  </ol>
  <p className="help-note">Если что-то не сохраняется или появилась ошибка — просто напиши брату, он поправит. Ломать здесь ничего нельзя: работы и тексты можно менять сколько угодно.</p>
 </div>}
 {(tab==='Работы'||tab==='Эскизы')&&<><form onSubmit={upload} className="admin-form admin-surface"><div className="admin-card-title"><div><span>01 / НОВАЯ ИСТОРИЯ</span><h2>Добавить {tab==='Эскизы'?'эскиз':'работу'}</h2></div><b>＋</b></div><label className="upload-zone">＋<strong>Выбрать фото из галереи</strong><small>JPG, PNG, WEBP · до 5 МБ</small><input type="file" name="image" accept="image/jpeg,image/png,image/webp,image/gif" required/></label>{tab==='Работы'&&<label>НАЗВАНИЕ<input name="title" required maxLength={100} placeholder="Как назовём работу?"/></label>}{tab==='Работы'&&<label>КАТЕГОРИЯ<select name="category"><option value="bw">ЧБ + акцент</option><option value="color">Цветная тату</option><option value="lettering">Надпись</option><option value="piercing">Пирсинг</option><option value="healed">Зажившие</option></select></label>}<label className="switch-row"><span>⭐ На винил <small>Отмеченные работы появятся на пластинке</small></span><input type="checkbox" name="on_vinyl"/><i/></label><label className="switch-row"><span>В портфолио <small>Показывать посетителям сайта</small></span><input type="checkbox" name="in_portfolio" defaultChecked/><i/></label><button className="primary-button" disabled={busy}>{busy?"СОХРАНЯЕМ…":"ОПУБЛИКОВАТЬ"} <span>↗</span></button><p className="upload-status" role="status">{message}</p></form><div className="admin-section-heading"><span>КОЛЛЕКЦИЯ / {items.filter(i=>tab==='Эскизы'?i.category==='sketch':i.category!=='sketch').length}</span></div><div className="admin-list">{items.filter(i=>tab==='Эскизы'?i.category==='sketch':i.category!=='sketch').map(item=><article className="admin-surface" key={item.id}><img src={item.image_url} alt=""/><div><strong>{item.category==='sketch'?'Эскиз':item.title}</strong><p>{item.category==='sketch'?(item.featured?'ЗАБРОНИРОВАН':'ДОСТУПЕН'):item.category}</p><div className="item-actions">{item.category==='sketch'?<><button onClick={()=>updateItem(item.id,{featured:!item.featured})}>{item.featured?'СДЕЛАТЬ ДОСТУПНЫМ':'ЗАБРОНИРОВАТЬ'}</button><button onClick={()=>updateItem(item.id,{in_portfolio:item.in_portfolio===false})}>{item.in_portfolio===false?'ПОКАЗАТЬ':'СКРЫТЬ'}</button></>:<><button onClick={()=>updateItem(item.id,{on_vinyl:!item.on_vinyl})}>{item.on_vinyl?'★ НА ВИНИЛЕ':'☆ НА ВИНИЛ'}</button><button onClick={()=>updateItem(item.id,{in_portfolio:item.in_portfolio===false})}>{item.in_portfolio===false?'ПОКАЗАТЬ':'СКРЫТЬ'}</button></>}<button className="danger" onClick={()=>remove('portfolio',item.id)}>УДАЛИТЬ</button></div></div></article>)}</div></>}
 {tab==='Цены'&&<div className="admin-surface prices-surface"><div className="admin-card-title"><div><span>ПРАЙС-ЛИСТ / ₽</span><h2>Твои цены</h2></div><b>₽</b></div><p className="muted">Изменения сохраняются при выходе из поля.</p><p className="admin-subtitle">01 / ТАТУИРОВКИ</p>{tattooLabels.map(([k,l])=>priceInput('tattoo',k,l))}<p className="admin-subtitle">02 / ПИРСИНГ</p>{piercingLabels.map(([k,l])=>priceInput('piercing',k,l))}</div>}
 {tab==='Винил'&&<><div className="admin-surface vinyl-settings"><div><div className="admin-card-title"><div><span>33⅓ / PERSONAL PRESS</span><h2>Твой винил</h2></div><b>✳</b></div><p className="muted">Настрой настроение пластинки. Изменения скорости сохраняются после отпускания ползунка.</p><div className="rpm-display"><strong>{rpm.toFixed(2)}</strong><span>ОБОРОТОВ<br/>В МИНУТУ</span></div><label className="slider-label" htmlFor="rpm">СКОРОСТЬ ВРАЩЕНИЯ</label><input id="rpm" type="range" min={RPM_MIN} max={RPM_MAX} step="0.05" value={rpm} onChange={e=>setRpm(Number(e.target.value))} onPointerUp={e=>void updateSetting('rpm',Number(e.currentTarget.value))} onKeyUp={e=>void updateSetting('rpm',Number(e.currentTarget.value))}/><div className="slider-ends"><span>0.25 RPM</span><span>2.50 RPM</span></div></div><div className="vinyl-preview"><Vinyl rpm={rpm} photos={(vinylItems.length?vinylItems:items.filter(i=>i.in_portfolio!==false)).map(i=>i.image_url)}/></div></div><div className="admin-surface"><div className="admin-card-title"><div><span>02 / КОЛЛЕКЦИЯ</span><h2>Работы на виниле</h2></div><b>✦</b></div><p className="muted">На каждой пластинке восемь мест. Отмеченные фото сменяются, когда уходят из видимой области. Если ничего не отмечено, используются работы из портфолио.</p><p className="admin-subtitle">НА ВИНИЛЕ / {vinylItems.length}</p><div className="vinyl-slot-admin">{vinylItems.length ? vinylItems.map(item=><div key={item.id}><img src={item.image_url} alt={item.title}/></div>) : <div><span>＋</span></div>}</div><p className="muted">Отмечай и снимай отметку «На винил» в разделе «Работы».</p></div></>}
 {tab==='Настройки'&&<><div className="admin-form admin-surface"><div className="admin-card-title"><div><span>СКОРОСТЬ / ФОТО</span><h2>Облегчить фотографии</h2></div><b>⚡</b></div><p className="muted">Старые фото весят по несколько мегабайт, и на телефоне они грузятся медленно. Одна кнопка уменьшит все работы: фото останутся на месте, но станут в разы легче. Запускать один раз, это может занять несколько минут.</p><button className="primary-button" disabled={optimizing} onClick={()=>void optimizePhotos()}>{optimizing?'ОБЛЕГЧАЕМ…':'ОБЛЕГЧИТЬ ФОТО'} <span>↗</span></button><p className="upload-status" role="status">{optimizeStatus}</p></div><PushSettings/><form className="admin-form admin-surface" onSubmit={uploadIntro}><div className="admin-card-title"><div><span>ЗНАКОМСТВО / ФОТО</span><h2>Твоя фотография</h2></div><b>✳</b></div><div className="intro-admin-preview"><img src={introImage} alt="Текущее фото в разделе знакомства" /></div><p className="muted">Это фото увидят посетители в разделе «Знакомство». Изображение будет публичным.</p><label className="upload-zone">＋<strong>Выбрать фото из галереи</strong><small>JPG, PNG, WEBP · до 5 МБ</small><input type="file" name="intro_photo" accept="image/jpeg,image/png,image/webp,image/gif" required/></label><button className="primary-button" disabled={introBusy}>{introBusy?'СОХРАНЯЕМ…':'СОХРАНИТЬ ФОТО'} <span>↗</span></button><p className="upload-status" role="status">{introMessage}</p></form><div className="admin-form admin-surface"><div className="admin-card-title"><div><span>ОБЪЯВЛЕНИЯ / LIVE</span><h2>Бегущая строка</h2></div><b>✳</b></div><label>ТЕКСТ БАННЕРА<textarea rows={4} value={banner} onChange={e=>setBanner(e.target.value)}/></label><button className="primary-button" onClick={()=>updateSetting('banner_text',banner)}>СОХРАНИТЬ ↗</button></div></>}
 {tab==='Сообщения'&&<AdminChat/>}
 {tab==='Анкеты'&&<div className="admin-leads">{!leads.length&&<div className="admin-surface muted">Пока нет анкет. Как только кто-то оставит заявку, она появится здесь.</div>}{leads.map(l=><article className="admin-surface" key={l.id}><strong>{l.name} · {l.age}</strong><p>{l.telegram} / {l.service}</p><p>{l.placement} {l.size_cm&&`· ${l.size_cm} см`}</p><p>{l.description}</p><p>Здоровье: {l.health_notes?.join(', ')||'ничего не отмечено'}</p><small>{l.created_at&&new Date(l.created_at).toLocaleString('ru-RU')} · ЧЕКЛИСТ: {l.health_ok?'ДА':'НЕТ'}</small><div>{l.photo_url&&<button onClick={()=>refLink(l.photo_url!)}>ОТКРЫТЬ РЕФЕРЕНС ↗</button>}<button onClick={()=>l.id&&remove('intake_forms',l.id)}>УДАЛИТЬ</button></div></article>)}</div>}
 </div></div>}</main>
}
