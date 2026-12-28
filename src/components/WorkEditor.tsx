"use client";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { compressImage } from "@/lib/image";
import type { PortfolioCategory, PortfolioItem } from "@/lib/types";

const categories: [PortfolioCategory, string][] = [
  ['bw', 'ЧБ + акцент'],
  ['color', 'Цветная тату'],
  ['lettering', 'Надпись'],
  ['piercing', 'Пирсинг'],
  ['healed', 'Зажившие'],
  ['sketch', 'Эскиз'],
];

export default function WorkEditor({ item, onClose, onSaved, onDeleted }: {
  item: PortfolioItem;
  onClose: () => void;
  onSaved: (item: PortfolioItem) => void;
  onDeleted: (id: string) => void;
}) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || busy) return;
    const client = supabase;
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setMessage('Сохраняем…');
    try {
      let imageUrl = item.image_url;
      const picked = data.get('photo') as File | null;
      if (picked?.size) {
        if (picked.size > 15 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(picked.type)) {
          throw new Error('Фото: JPG, PNG, WEBP или GIF до 15 МБ.');
        }
        const file = await compressImage(picked);
        const path = `${crypto.randomUUID()}/${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
        const { error } = await client.storage.from('portfolio').upload(path, file, { contentType: file.type });
        if (error) throw error;
        imageUrl = client.storage.from('portfolio').getPublicUrl(path).data.publicUrl;
      }
      const patch = {
        title: String(data.get('title') || '').trim(),
        category: String(data.get('category')) as PortfolioCategory,
        on_vinyl: data.get('on_vinyl') === 'on',
        in_portfolio: data.get('in_portfolio') === 'on',
        featured: data.get('featured') === 'on',
        image_url: imageUrl,
      };
      const { data: saved, error } = await client.from('portfolio').update(patch).eq('id', item.id).select().maybeSingle();
      if (error) throw error;
      if (!saved) throw new Error('Сохранение недоступно. Напиши тому, кто настраивал сайт.');
      onSaved(saved as PortfolioItem);
      setMessage('Сохранено ✓');
      onClose();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Не удалось сохранить.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!supabase || busy) return;
    if (!window.confirm('Удалить работу с сайта? Файл останется в хранилище.')) return;
    setBusy(true);
    setMessage('Удаляем…');
    const { error } = await supabase.from('portfolio').delete().eq('id', item.id);
    if (error) {
      setMessage('Не удалось удалить. Напиши тому, кто настраивал сайт.');
      setBusy(false);
      return;
    }
    onDeleted(item.id);
    onClose();
  }

  return <div className="work-editor-backdrop" role="presentation" onClick={onClose}>
    <div className="work-editor" role="dialog" aria-modal="true" aria-label={`Изменить работу: ${item.title || 'без названия'}`} onClick={e => e.stopPropagation()}>
      <div className="work-editor-head">
        <div><p className="eyebrow green">КАРТОЧКА РАБОТЫ</p><h3>{item.title || 'БЕЗ НАЗВАНИЯ'}</h3></div>
        <button type="button" className="work-editor-close" onClick={onClose} aria-label="Закрыть">✕</button>
      </div>
      <div className="work-editor-preview" style={{ backgroundImage: `url("${item.image_url.replace(/"/g, '%22')}")` }} />
      <form className="work-editor-form" onSubmit={save}>
        <label>НАЗВАНИЕ<input name="title" defaultValue={item.title} maxLength={80} placeholder="Например, GRAPHIC / 01" /></label>
        <label>КАТЕГОРИЯ<select name="category" defaultValue={item.category}>{categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className="work-editor-file">НОВОЕ ФОТО <span>JPG, PNG, WEBP до 5 МБ · необязательно</span><input type="file" name="photo" accept="image/jpeg,image/png,image/webp,image/gif" /></label>
        <label className="switch-row"><span>На винил<small>Показывать на пластинке</small></span><input type="checkbox" name="on_vinyl" defaultChecked={item.on_vinyl === true} /><i /></label>
        <label className="switch-row"><span>Показывать в работах<small>Снимите, чтобы скрыть с сайта</small></span><input type="checkbox" name="in_portfolio" defaultChecked={item.in_portfolio !== false} /><i /></label>
        <label className="switch-row"><span>Забронирован<small>Только для эскизов</small></span><input type="checkbox" name="featured" defaultChecked={item.featured} /><i /></label>
        <div className="work-editor-actions">
          <button type="button" className="work-editor-delete" onClick={remove} disabled={busy}>УДАЛИТЬ</button>
          <button className="primary-button" disabled={busy}>{busy ? 'СОХРАНЯЕМ…' : 'СОХРАНИТЬ'}</button>
        </div>
      </form>
      {message && <p className="form-status" role="status">{message}</p>}
    </div>
  </div>;
}
