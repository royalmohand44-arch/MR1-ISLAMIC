import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, BookOpen, ChevronLeft, Heart, LibraryBig, Sparkles, StickyNote, Trash2 } from 'lucide-react';
import { useApp } from '../store';
import { displayDhikrText, toArabic } from '../lib';
import { mushafSurahLink } from '../mushaf';
import { ConfirmDialog, EmptyState, FavoriteButton, PageHeading } from '../components/UI';

export default function Favorites() {
  const { favorites, chapters, adhkar, quran, ensureQuran, ayahNotes, saveAyahNote, deleteAyahNote } = useApp();
  const [editingKey, setEditingKey] = useState(null);
  const [editDraft, setEditDraft] = useState('');
  const [confirmDeleteNote, setConfirmDeleteNote] = useState(null);

  useEffect(() => { if (favorites.some((item) => item.type === 'ayah') && !quran) ensureQuran().catch(() => {}); }, [favorites, quran, ensureQuran]);

  const noteEntries = Object.entries(ayahNotes || {})
    .filter(([, val]) => Boolean(val?.text))
    .sort((a, b) => String(b[1]?.updatedAt || '').localeCompare(String(a[1]?.updatedAt || '')));

  const details = (favorite) => {
    if (favorite.type === 'surah') {
      const surah = chapters.find((item) => item.id === favorite.surah);
      return surah && { title: `سورة ${surah.name}`, subtitle: `${toArabic(surah.total_verses)} آية · سورة ${surah.type === 'meccan' ? 'مكية' : 'مدنية'}`, to: mushafSurahLink(surah.id), icon: BookOpen };
    }
    if (favorite.type === 'ayah') {
      const surah = chapters.find((item) => item.id === favorite.surah);
      const verse = quran?.[String(favorite.surah)]?.find((item) => item.verse === favorite.ayah);
      return surah && { title: `سورة ${surah.name} · الآية ${toArabic(favorite.ayah)}`, subtitle: verse?.text || 'آية من القرآن الكريم', to: `/quran/${surah.id}?ayah=${favorite.ayah}`, icon: BookOpen, verse: true };
    }
    if (favorite.type === 'dhikr') {
      const category = adhkar.find((item) => item.id === favorite.category);
      const item = category?.array.find((entry) => entry.id === favorite.item);
      return item && { title: category.category, subtitle: displayDhikrText(category.id, item), to: `/adhkar/${category.id}?item=${item.id}`, icon: Sparkles, verse: true };
    }
    if (favorite.type === 'hadith') {
      return {
        title: favorite.title || 'حديث شريف',
        subtitle: favorite.book === 'riyad' ? 'مختارات رياض الصالحين' : 'الأربعون النووية',
        to: '/library',
        icon: LibraryBig,
      };
    }
    return null;
  };

  return <div className="inner-page favorites-page">
    <PageHeading eyebrow="مَا أَحْبَبْتَ حِفْظَهُ" title="المفضلة والتدبّرات" description="آيات وأذكار وسور قريبة إلى قلبك، مع ملاحظاتك الشخصية وتدبّراتك على القرآن." icon={Bookmark}/>
    <ConfirmDialog
      open={Boolean(confirmDeleteNote)}
      title="حذف الملاحظة"
      description="هل تريد حذف هذه الملاحظة الشخصية نهائيًا؟"
      confirmLabel="حذف الملاحظة"
      onCancel={() => setConfirmDeleteNote(null)}
      onConfirm={() => {
        if (confirmDeleteNote) deleteAyahNote(confirmDeleteNote.surah, confirmDeleteNote.ayah);
        setConfirmDeleteNote(null);
      }}
    />

    {!favorites.length && !noteEntries.length ? (
      <div className="favorites-empty surface"><EmptyState icon={Heart} title="مساحتك تنتظر ما تحب" description="احفظ الآيات والأذكار والسور المفضلة لديك أو أضف تدبّراتك لتعود إليها بسهولة."><Link to="/quran" className="button button-primary"><BookOpen size={17}/> تصفّح القرآن</Link><Link to="/adhkar" className="button button-secondary">اكتشف الأذكار</Link></EmptyState></div>
    ) : (
      <>
        {favorites.length > 0 && (
          <>
            <div className="list-caption"><div><h2>محفوظاتك</h2><p>تُحفظ على جهازك وتُزامن مع حسابك</p></div><span>{toArabic(favorites.length)} محفوظات</span></div>
            <div className="favorites-list">{favorites.map((favorite) => {
              const detail = details(favorite); if (!detail) return null;
              const Icon = detail.icon;
              return <div className="favorite-card surface" key={favorite.key}><Link to={detail.to}><span className="favorite-icon"><Icon size={20}/></span><span className="favorite-card-copy"><strong>{detail.title}</strong><small className={detail.verse ? 'favorite-verse' : ''}>{detail.subtitle}</small></span><ChevronLeft size={17}/></Link><FavoriteButton favorite={favorite}/></div>;
            })}</div>
          </>
        )}

        {noteEntries.length > 0 && (
          <section className="notes-section" aria-label="ملاحظاتك وتدبّراتك على الآيات">
            <div className="list-caption" style={{ marginTop: 28 }}>
              <div><h2>ملاحظاتك وتدبّراتك</h2><p>خواطر مسجّلة على آيات القرآن الكريم</p></div>
              <span>{toArabic(noteEntries.length)} ملاحظة</span>
            </div>
            <div className="favorites-list">
              {noteEntries.map(([key, noteObj]) => {
                const [surahId, ayahNum] = key.split(':').map(Number);
                const ch = chapters.find((c) => c.id === surahId);
                const isEditing = editingKey === key;
                return (
                  <article key={key} className="favorite-card surface note-list-card">
                    <div className="note-list-head">
                      <Link to={`/quran/${surahId}?ayah=${ayahNum}`} className="note-list-title">
                        <span className="favorite-icon"><StickyNote size={19}/></span>
                        <span>
                          <strong>سورة {ch?.name || surahId} · الآية {toArabic(ayahNum)}</strong>
                          <small>انتقل إلى الآية في التفسير والقراءة</small>
                        </span>
                      </Link>
                      <div className="ayah-note-actions">
                        <button type="button" className="button button-secondary button-compact" onClick={() => { setEditingKey(isEditing ? null : key); setEditDraft(noteObj.text); }}>
                          {isEditing ? 'إغلاق' : 'تعديل'}
                        </button>
                        <button type="button" className="icon-button" aria-label="حذف الملاحظة" onClick={() => setConfirmDeleteNote({ surah: surahId, ayah: ayahNum })}>
                          <Trash2 size={16}/>
                        </button>
                      </div>
                    </div>
                    {isEditing ? (
                      <form className="ayah-note-editor" onSubmit={(e) => {
                        e.preventDefault();
                        saveAyahNote(surahId, ayahNum, editDraft);
                        setEditingKey(null);
                      }}>
                        <textarea rows={3} maxLength={800} value={editDraft} onChange={(e) => setEditDraft(e.target.value)} />
                        <div className="ayah-note-actions">
                          <button type="submit" className="button button-primary button-compact">حفظ التعديل</button>
                        </div>
                      </form>
                    ) : (
                      <p className="note-list-body">{noteObj.text}</p>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </>
    )}
  </div>;
}
