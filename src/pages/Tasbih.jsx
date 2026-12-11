import React, { useState } from 'react';
import { CircleDot, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { useApp } from '../store';
import { toArabic } from '../lib';
import { ConfirmDialog, PageHeading } from '../components/UI';

const phrases = ['سُبْحَانَ اللَّهِ', 'الْحَمْدُ لِلَّهِ', 'اللَّهُ أَكْبَرُ', 'أَسْتَغْفِرُ اللَّهَ', 'لَا إِلَهَ إِلَّا اللَّهُ'];
const targets = [33, 99, 100];
export default function Tasbih() {
  const { tasbih, setTasbih } = useApp();
  const [confirmReset, setConfirmReset] = useState(false);
  const count = Number(tasbih?.count) || 0;
  const target = Number(tasbih?.target) || 33;
  const circumference = 2 * Math.PI * 112;
  const percent = Math.min(count / target, 1);
  const increment = () => setTasbih((old) => ({ ...old, count: (Number(old.count) || 0) + 1 }));
  return <div className="inner-page tasbih-page">
    <PageHeading eyebrow="وَلَذِكْرُ اللَّهِ أَكْبَرُ" title="المسبحة الإلكترونية" description="ذكر يسير، وأجر كبير. اجعل لسانك رطبًا بذكر الله." icon={CircleDot}/>
    <ConfirmDialog
      open={confirmReset}
      title="تصفير عداد التسبيح"
      description={`هل تريد إعادة عداد «${tasbih?.phrase || phrases[0]}» إلى الصفر؟`}
      confirmLabel="نعم، إعادة العدّ"
      onCancel={() => setConfirmReset(false)}
      onConfirm={() => {
        setTasbih((old) => ({ ...old, count: 0 }));
        setConfirmReset(false);
      }}
    />
    <div className="tasbih-layout"><section className="tasbih-main surface"><div className="tasbih-main-top"><span><Sparkles size={15}/> مِسْبَحَتُكَ الْيَوْمِيَّة</span><button type="button" disabled={count === 0} onClick={() => setConfirmReset(true)}><RotateCcw size={16}/> إعادة العدّ</button></div><h2 className="tasbih-phrase">{tasbih?.phrase || phrases[0]}</h2><p>اضغط على الدائرة لتبدأ التسبيح</p>
      <div className="tasbih-circle-wrap"><svg className="tasbih-ring" viewBox="0 0 250 250" aria-hidden="true"><circle cx="125" cy="125" r="112" className="ring-background"/><circle cx="125" cy="125" r="112" className="ring-progress" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent)}/></svg><button className="tasbih-circle" onClick={increment}><strong aria-hidden="true">{count.toLocaleString('en-US')}</strong><span>اضغط للتسبيح</span><i aria-hidden="true">+</i></button><output className="sr-only" aria-live="polite">عدد التسبيحات: {toArabic(count)}</output></div>
      <div className="tasbih-goal">{count >= target ? 'أتممت هدفك، تقبّل الله منك' : <>هدفك <b>{toArabic(target)}</b> تسبيحة · المتبقي <b>{toArabic(Math.max(0, target - count))}</b></>}</div><button className="tasbih-undo" onClick={() => setTasbih((old) => ({ ...old, count: Math.max(0, (Number(old.count) || 0) - 1) }))} disabled={!count}><Undo2 size={16}/> تراجع عن آخر تسبيحة</button></section>
      <aside className="tasbih-settings surface"><span className="settings-kicker">مَسَاحَةٌ لِلذِّكْرِ</span><h2>اختر ذكرًا</h2><p>اختر ما تحب أن تردّده الآن.</p><div className="phrase-list">{phrases.map((phrase) => <button key={phrase} className={tasbih?.phrase === phrase ? 'active' : ''} aria-pressed={tasbih?.phrase === phrase} onClick={() => setTasbih((old) => ({ ...old, phrase, count: 0 }))}><span>{phrase}</span><i/></button>)}</div><div className="target-setting"><strong>الهدف</strong><p>اختر عددًا مناسبًا لك</p><div>{targets.map((item) => <button key={item} className={target === item ? 'active' : ''} aria-pressed={target === item} onClick={() => setTasbih((old) => ({ ...old, target: item }))}>{toArabic(item)}</button>)}</div></div><div className="tasbih-save-note">يُحفظ العدد على جهازك تلقائيًا، واختيار ذكر آخر يبدأ عدًّا جديدًا.</div></aside></div>
  </div>;
}
