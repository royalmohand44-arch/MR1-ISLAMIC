import React, { useMemo, useState } from 'react';
import { Calculator, Coins, Info, RotateCcw } from 'lucide-react';
import { toArabic } from '../lib';
import { PageHeading } from '../components/UI';

const CURRENCIES = ['جنيه', 'ريال', 'درهم', 'دولار', 'دينار'];

export default function ZakatCalculator() {
  const [currency, setCurrency] = useState('جنيه');
  const [nisabBasis, setNisabBasis] = useState('gold');
  const [goldPricePerGram, setGoldPricePerGram] = useState(4000);
  const [silverPricePerGram, setSilverPricePerGram] = useState(55);

  const [cash, setCash] = useState('');
  const [stocks, setStocks] = useState('');
  const [tradeGoods, setTradeGoods] = useState('');
  const [debtsOwedToYou, setDebtsOwedToYou] = useState('');
  const [gold24, setGold24] = useState('');
  const [gold21, setGold21] = useState('');
  const [gold18, setGold18] = useState('');
  const [silverGrams, setSilverGrams] = useState('');
  const [liabilities, setLiabilities] = useState('');

  const result = useMemo(() => {
    const num = (v) => Math.max(0, Number(v) || 0);
    const g24Price = num(goldPricePerGram);
    const sPrice = num(silverPricePerGram);

    const goldValue =
      num(gold24) * g24Price +
      num(gold21) * (g24Price * (21 / 24)) +
      num(gold18) * (g24Price * (18 / 24));
    const silverValue = num(silverGrams) * sPrice;

    const totalAssets =
      num(cash) +
      num(stocks) +
      num(tradeGoods) +
      num(debtsOwedToYou) +
      goldValue +
      silverValue;

    const netZakatable = Math.max(0, totalAssets - num(liabilities));
    const nisabThreshold = nisabBasis === 'silver' ? 595 * sPrice : 85 * g24Price;
    const due = nisabThreshold > 0 && netZakatable >= nisabThreshold;
    const zakatAmount = due ? netZakatable * 0.025 : 0;

    return { totalAssets, netZakatable, nisabThreshold, due, zakatAmount, goldValue, silverValue };
  }, [currency, nisabBasis, goldPricePerGram, silverPricePerGram, cash, stocks, tradeGoods, debtsOwedToYou, gold24, gold21, gold18, silverGrams, liabilities]);

  const resetAll = () => {
    setCash('');
    setStocks('');
    setTradeGoods('');
    setDebtsOwedToYou('');
    setGold24('');
    setGold21('');
    setGold18('');
    setSilverGrams('');
    setLiabilities('');
  };

  const fmt = (val) => `${new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 2 }).format(val)} ${currency}`;

  return (
    <div className="inner-page zakat-page">
      <PageHeading
        eyebrow="وَأَقِيمُوا الصَّلَاةَ وَآتُوا الزَّكَاةَ"
        title="حاسبة الزكاة"
        description="احسب زكاة المال والذهب والفضة وعروض التجارة بنسبة ٢٫٥٪ وفق النصاب الشرعي."
        icon={Calculator}
      />

      <div className="zakat-layout">
        <div className="zakat-form-col">
          <section className="settings-card surface">
            <div className="settings-card-head">
              <span className="settings-card-icon"><Coins size={17} /></span>
              <div><h2>ضبط العملة والنصاب</h2></div>
            </div>

            <div className="zakat-two-col">
              <label className="settings-field">
                العملة
                <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
                  {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </label>

              <label className="settings-field">
                حساب النصاب بناءً على
                <select value={nisabBasis} onChange={(e) => setNisabBasis(e.target.value)}>
                  <option value="gold">الذهب (٨٥ جم عيار ٢٤)</option>
                  <option value="silver">الفضة (٥٩٥ جم)</option>
                </select>
              </label>
            </div>

            <div className="zakat-two-col">
              <label className="settings-field">
                سعر جرام الذهب عيار ٢٤ ({currency})
                <input type="number" min="0" value={goldPricePerGram} onChange={(e) => setGoldPricePerGram(e.target.value)} />
              </label>
              <label className="settings-field">
                سعر جرام الفضة ({currency})
                <input type="number" min="0" value={silverPricePerGram} onChange={(e) => setSilverPricePerGram(e.target.value)} />
              </label>
            </div>
          </section>

          <section className="settings-card surface">
            <div className="settings-card-head">
              <span className="settings-card-icon"><Calculator size={17} /></span>
              <div><h2>الأموال والمدخرات والممتلكات</h2></div>
            </div>

            <div className="zakat-two-col">
              <label className="settings-field">
                النقد والحسابات البنكية ({currency})
                <input type="number" min="0" placeholder="0" value={cash} onChange={(e) => setCash(e.target.value)} />
              </label>
              <label className="settings-field">
                الأسهم والصناديق الاستثمارية ({currency})
                <input type="number" min="0" placeholder="0" value={stocks} onChange={(e) => setStocks(e.target.value)} />
              </label>
              <label className="settings-field">
                قيمة عروض التجارة البضائع ({currency})
                <input type="number" min="0" placeholder="0" value={tradeGoods} onChange={(e) => setTradeGoods(e.target.value)} />
              </label>
              <label className="settings-field">
                ديون مرجوة السداد لك ({currency})
                <input type="number" min="0" placeholder="0" value={debtsOwedToYou} onChange={(e) => setDebtsOwedToYou(e.target.value)} />
              </label>
            </div>

            <div className="zakat-two-col" style={{ marginTop: 10 }}>
              <label className="settings-field">
                ذهب عيار ٢٤ (بالجرام)
                <input type="number" min="0" placeholder="0" value={gold24} onChange={(e) => setGold24(e.target.value)} />
              </label>
              <label className="settings-field">
                ذهب عيار ٢١ (بالجرام)
                <input type="number" min="0" placeholder="0" value={gold21} onChange={(e) => setGold21(e.target.value)} />
              </label>
              <label className="settings-field">
                ذهب عيار ١٨ (بالجرام)
                <input type="number" min="0" placeholder="0" value={gold18} onChange={(e) => setGold18(e.target.value)} />
              </label>
              <label className="settings-field">
                الفضة المدخرة (بالجرام)
                <input type="number" min="0" placeholder="0" value={silverGrams} onChange={(e) => setSilverGrams(e.target.value)} />
              </label>
            </div>

            <label className="settings-field" style={{ marginTop: 10 }}>
              الديون والالتزامات الحالة عليك تُخصم ({currency})
              <input type="number" min="0" placeholder="0" value={liabilities} onChange={(e) => setLiabilities(e.target.value)} />
            </label>

            <button type="button" className="button button-secondary button-compact" style={{ marginTop: 12 }} onClick={resetAll}>
              <RotateCcw size={14} /> تصفير القيم
            </button>
          </section>
        </div>

        <aside className="zakat-result-col">
          <section className={`zakat-result-card surface ${result.due ? 'is-due' : ''}`}>
            <span className="detail-kicker">نتيجة الحساب</span>
            <h2>{result.due ? 'بلغ المال النصاب وتجب الزكاة' : 'لم يبلغ النصاب الشرعي بعد'}</h2>

            <div className="zakat-amount-box">
              <small>مقدار الزكاة الواجبة (٢٫٥٪)</small>
              <strong>{fmt(result.zakatAmount)}</strong>
            </div>

            <ul className="zakat-breakdown">
              <li><span>إجمالي الأصول المدخرة</span><b>{fmt(result.totalAssets)}</b></li>
              <li><span>صافي الوعاء الزكوي</span><b>{fmt(result.netZakatable)}</b></li>
              <li><span>قيمة النصاب ({nisabBasis === 'silver' ? '٥٩٥ جم فضة' : '٨٥ جم ذهب'})</span><b>{fmt(result.nisabThreshold)}</b></li>
            </ul>

            <div className="zakat-note">
              <Info size={16} />
              <p>تجب الزكاة إذا حال على المال الصافي حَوْلٌ قمري كامل وبلغ النصاب الشرعي. استشر أهل العلم في مسائل الشركات والزروع الخاصة.</p>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
