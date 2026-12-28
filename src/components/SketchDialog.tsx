"use client";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { SITE_URL, TELEGRAM_BOOKING } from "@/config/site-config";
import type { PortfolioItem } from "@/lib/types";

export default function SketchDialog({ item, demo = false, onClose }: { item: PortfolioItem; demo?: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
  }, []);
  const imageUrl = new URL(item.image_url, SITE_URL).href;
  const message = item.featured
    ? `Привет, Рири! Увидела этот эскиз на сайте. Подскажи, пожалуйста, можно ли обсудить похожую идею?\n${imageUrl}`
    : `Привет, Рири! Мне понравился готовый эскиз на сайте. Хочу узнать подробнее и обсудить запись!\n${imageUrl}`;
  return <dialog ref={dialog} className="sketch-dialog" onClose={onClose} onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close(); }} aria-labelledby="sketch-dialog-title">
    <div className="sketch-dialog-layout">
      <button className="sketch-close" type="button" onClick={() => dialog.current?.close()} aria-label="Закрыть эскиз">×</button>
      <div className="sketch-dialog-image"><Image src={item.image_url} alt="Эскиз татуировки МС Рири" fill sizes="90vw" style={{objectFit:'contain'}}/></div>
      <div className="sketch-dialog-content">
        <p className="eyebrow green">FLASH / МС РИРИ 💿</p>
        <h2 id="sketch-dialog-title">ТВОЯ<br/><span className="outline">ИДЕЯ.</span></h2>
        {demo ? <><p>Это пример оформления. Скоро здесь появятся настоящие эскизы.</p><span className="sketch-status">ДЕМО</span></> : <><p>{item.featured ? 'Этот эскиз уже забронирован. Можно спросить о похожей идее или других вариантах.' : 'Готовый рисунок, который можно обсудить и воплотить на коже. Напиши мне — вместе решим детали.'}</p><span className={`sketch-status ${item.featured ? 'booked' : ''}`}>{item.featured ? 'ЗАБРОНИРОВАН' : 'ДОСТУПЕН ДЛЯ ЗАПИСИ'}</span><button type="button" className="primary-button sketch-telegram" onClick={()=>{ window.dispatchEvent(new CustomEvent("riri:open-chat", { detail: { imageUrl } })); dialog.current?.close(); }}>СПРОСИТЬ НА САЙТЕ <span>↗</span></button><a className="sketch-telegram-link" href={`${TELEGRAM_BOOKING}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">ИЛИ НАПИСАТЬ В TELEGRAM ↗</a><small>Ссылка на рисунок добавится в сообщение.</small></>}
      </div>
    </div>
  </dialog>;
}
