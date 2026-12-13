import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  Activity, ArrowDownRight, ArrowUpRight, BarChart3, Bot, Building2,
  CalendarClock, CheckCircle2, ChevronDown, ChevronRight, CircleHelp,
  ClipboardList, Download, ExternalLink, FileCheck2, Filter,
  LayoutDashboard, Lightbulb, LoaderCircle, MapPin, Menu, Search,
  ShieldCheck, SlidersHorizontal, Sparkles, Wallet, X,
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip,
  XAxis, YAxis,
} from 'recharts'
import { compareComplexes, getComplexes, getPriceHistory, getRecommendations, getStats } from './lib/api'
import type { CompareResponse, Complex, PriceObservation, RecommendationResponse, Stats } from './types/api'

const NAVIGATION = [
  { id: 'overview', label: 'Обзор рынка', icon: LayoutDashboard },
  { id: 'catalog', label: 'Каталог ЖК', icon: Building2 },
  { id: 'matcher', label: 'Подбор недвижимости', icon: SlidersHorizontal },
  { id: 'compare', label: 'Сравнение ЖК', icon: BarChart3 },
  { id: 'business', label: 'AI для агентства', icon: Bot },
  { id: 'methodology', label: 'Методика и качество', icon: ShieldCheck },
] as const

type Page = (typeof NAVIGATION)[number]['id']

const money = (value: number) => new Intl.NumberFormat('ru-RU', {
  style: 'currency', currency: 'RUB', maximumFractionDigits: 0,
}).format(value)
const compactMoney = (value: number) => `${new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
}).format(value / 1_000_000)} млн ₽`
const perMeter = (value: number) => `${new Intl.NumberFormat('ru-RU').format(value)} ₽/м²`
const cityShort = (city: string) => city === 'Санкт-Петербург' ? 'Петербург' : city

function App() {
  const [page, setPage] = useState<Page>('overview')
  const [stats, setStats] = useState<Stats | null>(null)
  const [complexes, setComplexes] = useState<Complex[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [selectedComplex, setSelectedComplex] = useState<Complex | null>(null)

  // Сразу загружаем общую статистику и каталог — страницы не дублируют запросы.
  useEffect(() => {
    Promise.all([getStats(), getComplexes()])
      .then(([statsData, catalogData]) => {
        setStats(statsData)
        setComplexes(catalogData)
      })
      .catch((reason: Error) => setError(reason.message))
      .finally(() => setLoading(false))
  }, [])

  const activeLabel = NAVIGATION.find((item) => item.id === page)?.label ?? 'Обзор рынка'

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar--open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Building2 size={22} strokeWidth={2.3} /></div>
          <div><div className="brand-name">newbuild<span>intel</span></div><div className="brand-caption">REAL ESTATE ANALYTICS</div></div>
          <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Закрыть меню"><X size={18} /></button>
        </div>

        <div className="sidebar-section-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <nav className="main-nav" aria-label="Главная навигация">
          {NAVIGATION.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${page === id ? 'nav-item--active' : ''}`} onClick={() => { setPage(id); setSidebarOpen(false) }}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>
              {page === id && <span className="nav-active-dot" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-note"><div className="note-icon"><Sparkles size={16} /></div><div><strong>Исследовательский MVP</strong><p>Данные по 15 ЖК · 3 города</p></div></div>
          <div className="profile-row"><div className="profile-avatar">NI</div><div className="profile-meta"><strong>NewBuild Intel</strong><span>Демонстрационный режим</span></div><ChevronDown size={15} className="muted-icon" /></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Открыть меню"><Menu size={20} /></button>
            <div className="breadcrumbs">Рабочее пространство <ChevronRight size={14} /> <strong>{activeLabel}</strong></div>
          </div>
          <div className="topbar-right"><span className="live-indicator"><span /> API подключено</span><a className="docs-link" href="/api/docs" target="_blank" rel="noreferrer">API Docs <ExternalLink size={13} /></a></div>
        </header>

        <div className="page-content">
          {error && <div className="error-banner"><CircleHelp size={18} /> Не удалось загрузить данные: {error}. Проверьте, запущен ли FastAPI.</div>}
          {loading ? <LoadingState /> : (
            <>
              {page === 'overview' && <OverviewPage stats={stats} complexes={complexes} onOpenComplex={setSelectedComplex} onNavigate={setPage} />}
              {page === 'catalog' && <CatalogPage complexes={complexes} onOpenComplex={setSelectedComplex} />}
              {page === 'matcher' && <MatcherPage />}
              {page === 'compare' && <ComparePage complexes={complexes} onOpenComplex={setSelectedComplex} />}
              {page === 'business' && <BusinessPage />}
              {page === 'methodology' && <MethodologyPage stats={stats} />}
            </>
          )}
        </div>
        <footer className="app-footer"><span>NEWBUILD INTEL <span className="footer-dot">·</span> Исследование рынка новостроек</span><span>Данные: срез на 12 ноября 2026 года · не публичная оферта</span></footer>
      </main>

      {selectedComplex && <ComplexModal complex={selectedComplex} onClose={() => setSelectedComplex(null)} />}
      {sidebarOpen && <button className="sidebar-overlay" aria-label="Закрыть меню" onClick={() => setSidebarOpen(false)} />}
    </div>
  )
}

function LoadingState() {
  return <div className="loading-state"><LoaderCircle className="spin" size={27} /><span>Загружаем каталог и аналитику…</span></div>
}

function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow: string; title: string; subtitle: string; action?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action && <div className="heading-action">{action}</div>}</div>
}

function OverviewPage({ stats, complexes, onOpenComplex, onNavigate }: { stats: Stats | null; complexes: Complex[]; onOpenComplex: (item: Complex) => void; onNavigate: (page: Page) => void }) {
  const mostExpensive = [...complexes].sort((a, b) => b.price_rub_m2 - a.price_rub_m2)[0]
  const affordable = [...complexes].sort((a, b) => a.price_rub_m2 - b.price_rub_m2)[0]
  const chartData = stats?.cities.map((city) => ({
    city: cityShort(city.city), median: Math.round(city.median_price_rub_m2 / 1000),
    count: city.count, raw: city.median_price_rub_m2,
  })) ?? []

  return <>
    <PageHeading eyebrow="АНАЛИТИКА РЫНКА · НОЯБРЬ 2026" title="Рынок новостроек — под контролем" subtitle="Сравнивайте проекты бизнес- и премиум-класса, изучайте источники и подбирайте объекты под параметры клиента." action={<a className="button button--secondary" href="/api/export/complexes.csv"><Download size={16} /> Скачать каталог</a>} />

    <div className="stats-grid">
      <StatCard icon={<Building2 size={18} />} label="Объектов в исследовании" value={String(stats?.total_complexes ?? '—')} note="Верифицированные карточки ЖК" tone="blue" />
      <StatCard icon={<MapPin size={18} />} label="Города" value={String(stats?.total_cities ?? '—')} note="Сочи · Москва · Петербург" tone="green" />
      <StatCard icon={<Activity size={18} />} label="Самая высокая цена" value={mostExpensive ? `${(mostExpensive.price_rub_m2 / 1_000_000).toFixed(2).replace('.', ',')} млн` : '—'} note={mostExpensive?.name ?? 'Нет данных'} tone="amber" />
      <StatCard icon={<CalendarClock size={18} />} label="Последняя проверка" value={stats?.last_checked_on ? new Date(`${stats.last_checked_on}T00:00:00`).toLocaleDateString('ru-RU') : '—'} note="Дата обновления каталога" tone="violet" />
    </div>

    <div className="dashboard-grid">
      <section className="panel chart-panel">
        <div className="panel-heading"><div><div className="panel-kicker">СРАВНЕНИЕ РЫНКОВ</div><h2>Медианная цена за м²</h2><p>Медиана по пяти выбранным ЖК в каждом городе</p></div><span className="panel-icon"><BarChart3 size={19} /></span></div>
        <div className="chart-legend"><span><i className="legend-dot legend-dot--blue" />Цена за квадратный метр</span><span className="legend-note">тыс. ₽ / м²</span></div>
        <div className="chart-wrap">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 2 }} barSize={44}>
              <CartesianGrid strokeDasharray="4 6" vertical={false} stroke="#e9edf2" />
              <XAxis dataKey="city" axisLine={false} tickLine={false} tick={{ fill: '#687386', fontSize: 12 }} dy={10} />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: '#8a94a4', fontSize: 11 }} tickFormatter={(value) => `${value}k`} width={44} />
              <Tooltip cursor={{ fill: '#f4f7fb' }} formatter={(value) => [`${Number(value).toLocaleString('ru-RU')} тыс. ₽/м²`, 'Медиана']} labelStyle={{ color: '#172337', fontWeight: 700 }} contentStyle={{ border: '1px solid #e8edf3', borderRadius: 12, boxShadow: '0 10px 30px rgba(21,37,63,.08)' }} />
              <Bar dataKey="median" radius={[8, 8, 0, 0]}>
                {chartData.map((entry, index) => <Cell key={entry.city} fill={['#4268dc', '#7994e8', '#a4b4e8'][index % 3]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="chart-insight"><Lightbulb size={16} /><span>Сравнивается только целевая выборка из 15 проектов — это не средняя цена всего рынка города.</span></div>
      </section>

      <section className="panel insight-panel">
        <div className="panel-heading"><div><div className="panel-kicker">БЫСТРЫЙ ОБЗОР</div><h2>Ключевые ориентиры</h2><p>Самые заметные позиции каталога</p></div><span className="panel-icon panel-icon--green"><Activity size={19} /></span></div>
        {mostExpensive && <button className="highlight-row" onClick={() => onOpenComplex(mostExpensive)}><span className="highlight-icon highlight-icon--orange"><ArrowUpRight size={18} /></span><span className="highlight-copy"><small>Самый дорогой ЖК</small><strong>{mostExpensive.name}</strong><em>{mostExpensive.city}</em></span><b>{perMeter(mostExpensive.price_rub_m2)}</b></button>}
        {affordable && <button className="highlight-row" onClick={() => onOpenComplex(affordable)}><span className="highlight-icon highlight-icon--green"><ArrowDownRight size={18} /></span><span className="highlight-copy"><small>Самая низкая цена в выборке</small><strong>{affordable.name}</strong><em>{affordable.city}</em></span><b>{perMeter(affordable.price_rub_m2)}</b></button>}
        <div className="mini-callout"><div className="mini-callout-icon"><ShieldCheck size={16} /></div><div><strong>Цена подтверждается источником</strong><p>В карточке каждого ЖК указано, откуда взята цифра и как она рассчитана.</p></div></div>
      </section>
    </div>

    <section className="panel table-panel">
      <div className="panel-heading panel-heading--row"><div><div className="panel-kicker">ВЫБРАННЫЕ ПРОЕКТЫ</div><h2>Объекты для быстрого просмотра</h2><p>Три проекта с разным ценовым позиционированием</p></div><button className="text-link" onClick={() => onNavigate('catalog')}>Весь каталог <ChevronRight size={15} /></button></div>
      <ComplexTable complexes={[...complexes].sort((a, b) => b.price_rub_m2 - a.price_rub_m2).slice(0, 4)} onOpen={onOpenComplex} compact />
    </section>
  </>
}

function StatCard({ icon, label, value, note, tone }: { icon: ReactNode; label: string; value: string; note: string; tone: string }) {
  return <div className="stat-card"><div className={`stat-icon stat-icon--${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-note">{note}</div></div>
}

function CatalogPage({ complexes, onOpenComplex }: { complexes: Complex[]; onOpenComplex: (item: Complex) => void }) {
  const [search, setSearch] = useState('')
  const [city, setCity] = useState('Все города')
  const [className, setClassName] = useState('Любой класс')
  const [format, setFormat] = useState('Любой формат')
  const [sort, setSort] = useState('price_asc')

  const filtered = useMemo(() => complexes.filter((item) => {
    const matchesSearch = [item.name, item.developer, item.district].some((value) => value.toLowerCase().includes(search.toLowerCase()))
    return matchesSearch && (city === 'Все города' || item.city === city)
      && (className === 'Любой класс' || item.class_name === className)
      && (format === 'Любой формат' || item.property_format === format)
  }).sort((a, b) => sort === 'price_desc' ? b.price_rub_m2 - a.price_rub_m2 : sort === 'name' ? a.name.localeCompare(b.name, 'ru') : a.price_rub_m2 - b.price_rub_m2), [complexes, search, city, className, format, sort])

  return <>
    <PageHeading eyebrow="БАЗА ОБЪЕКТОВ" title="Каталог жилых комплексов" subtitle="15 проектов бизнес- и премиум-класса. У каждого объекта есть цена, методика её получения и ссылки на источники." action={<a className="button button--secondary" href="/api/export/complexes.csv"><Download size={16} /> Экспорт CSV</a>} />
    <div className="filter-panel">
      <div className="search-field"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по ЖК, застройщику или району…" /></div>
      <div className="filter-select"><Filter size={15} /><select value={city} onChange={(event) => setCity(event.target.value)}><option>Все города</option>{['Сочи', 'Москва', 'Санкт-Петербург'].map((value) => <option key={value}>{value}</option>)}</select></div>
      <div className="filter-select"><select value={className} onChange={(event) => setClassName(event.target.value)}><option>Любой класс</option><option value="бизнес">Бизнес</option><option value="премиум">Премиум</option></select></div>
      <div className="filter-select"><select value={format} onChange={(event) => setFormat(event.target.value)}><option>Любой формат</option><option value="квартиры">Квартиры</option><option value="апартаменты">Апартаменты</option></select></div>
      <div className="filter-select"><select value={sort} onChange={(event) => setSort(event.target.value)}><option value="price_asc">Сначала дешевле</option><option value="price_desc">Сначала дороже</option><option value="name">По названию</option></select></div>
    </div>
    <div className="catalog-summary"><span><strong>{filtered.length}</strong> из {complexes.length} объектов</span><span className="summary-dot" /> <span>Цены проверены: 12.11.2026</span></div>
    <section className="panel table-panel"><ComplexTable complexes={filtered} onOpen={onOpenComplex} /></section>
    <div className="data-note"><ShieldCheck size={16} /><span>Нажмите на строку, чтобы посмотреть карточку ЖК, методику цены и первичные источники. Значения являются ориентирами, а не офертой.</span></div>
  </>
}

function ComplexTable({ complexes, onOpen, compact = false }: { complexes: Complex[]; onOpen: (item: Complex) => void; compact?: boolean }) {
  return <div className="table-scroll"><table className={`complex-table ${compact ? 'complex-table--compact' : ''}`}><thead><tr><th>ЖИЛОЙ КОМПЛЕКС</th><th>ГОРОД / РАЙОН</th><th>КЛАСС</th><th>ЦЕНА ОТ, ₽/М²</th><th>СДАЧА</th><th /></tr></thead><tbody>
    {complexes.map((item) => <tr key={item.id} onClick={() => onOpen(item)} tabIndex={0} onKeyDown={(event) => event.key === 'Enter' && onOpen(item)}>
      <td><div className="project-cell"><span className="project-avatar">{item.name.slice(0, 1).toUpperCase()}</span><span><strong>{item.name}</strong><small>{item.developer}</small></span></div></td>
      <td><div className="city-cell">{item.city}<small>{item.district.split('—')[0].trim()}</small></div></td>
      <td><span className={`class-badge ${item.class_name === 'бизнес' ? 'class-badge--business' : 'class-badge--premium'}`}>{item.class_name}</span></td>
      <td><strong className="price-cell">{new Intl.NumberFormat('ru-RU').format(item.price_rub_m2)}</strong><small className="basis-hint">{item.property_format}</small></td>
      <td><span className="handover-cell">{item.handover}</span></td>
      <td><ChevronRight size={17} className="table-chevron" /></td>
    </tr>)}
    {complexes.length === 0 && <tr><td colSpan={6}><div className="empty-state">По выбранным фильтрам ничего не найдено.</div></td></tr>}
  </tbody></table></div>
}

function ComparePage({ complexes, onOpenComplex }: { complexes: Complex[]; onOpenComplex: (item: Complex) => void }) {
  const [ids, setIds] = useState<number[]>([])
  const [budget, setBudget] = useState('60000000')
  const [area, setArea] = useState('50')
  const [result, setResult] = useState<CompareResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function toggle(id: number) {
    setIds(current => current.includes(id) ? current.filter(value => value !== id) : [...current, id])
    setResult(null)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setResult(null)
    try {
      setResult(await compareComplexes({ ids, budget_rub: Number(budget), area_sqm: Number(area) }))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сравнить объекты')
    } finally {
      setLoading(false)
    }
  }

  return <>
    <PageHeading eyebrow="ПОДБОР" title="Сравнение ЖК" subtitle="Выберите от двух до пяти объектов и сравните их при одинаковой площади и бюджете." />
    <div className="matcher-layout">
      <section className="panel matcher-form-panel">
        <form className="matcher-form" onSubmit={submit}>
          <div className="form-grid-two">
            <label className="field-label">Бюджет, ₽<input type="number" min="1" max="1000000000000" required value={budget} disabled={loading} onChange={event => { setBudget(event.target.value); setResult(null) }} /></label>
            <label className="field-label">Площадь, м²<input type="number" min="1" max="1000" step="0.1" required value={area} disabled={loading} onChange={event => { setArea(event.target.value); setResult(null) }} /></label>
          </div>
          <p>Выбрано: {ids.length} из 5</p>
          {complexes.map(item => <label key={item.id}>
            <input type="checkbox" checked={ids.includes(item.id)} disabled={loading || (!ids.includes(item.id) && ids.length >= 5)} onChange={() => toggle(item.id)} /> {item.name} · {cityShort(item.city)}
          </label>)}
          <button type="submit" className="button button--primary button--wide" disabled={loading || ids.length < 2}>{loading ? 'Сравниваем…' : 'Сравнить'}</button>
        </form>
      </section>
      <section className="panel table-panel">
        <div className="panel-heading"><div><h2>Сравнение стоимости</h2><p>Ориентировочная стоимость, не цена конкретной квартиры.</p></div></div>
        {error && <div className="error-banner" role="alert">{error}</div>}
        {result ? <div className="table-scroll"><table className="complex-table"><thead><tr><th>ЖК</th><th>Цена за м²</th><th>Расчёт</th><th>Остаток бюджета</th></tr></thead><tbody>
          {result.results.map(row => <tr key={row.complex.id}>
            <td><button className="text-link" onClick={() => onOpenComplex(row.complex)}>{row.complex.name}</button>{row.complex.id === result.cheapest_id && <small className="basis-hint">Минимальная стоимость</small>}</td>
            <td>{perMeter(row.complex.price_rub_m2)}</td><td>{money(row.estimated_total_rub)}</td><td>{money(row.budget_difference_rub)}</td>
          </tr>)}
        </tbody></table></div> : <div className="empty-state">Выберите объекты и запустите сравнение.</div>}
      </section>
    </div>
  </>
}

function MatcherPage() {
  const [city, setCity] = useState('Москва')
  const [budget, setBudget] = useState('60000000')
  const [area, setArea] = useState('50')
  const [className, setClassName] = useState('')
  const [format, setFormat] = useState('')
  const [result, setResult] = useState<RecommendationResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function runMatch(event: FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const data = await getRecommendations({
        city, budget_rub: Number(budget), area_sqm: Number(area),
        class_name: className || undefined,
        property_format: format || undefined,
        limit: 3,
      })
      setResult(data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось выполнить подбор')
    } finally {
      setLoading(false)
    }
  }

  return <>
    <PageHeading eyebrow="УМНЫЙ ПОДБОР · ТРЕК А" title="Подбор недвижимости" subtitle="Укажите параметры клиента — система рассчитает ориентировочную стоимость и предложит подходящие ЖК из каталога." />
    <div className="matcher-layout">
      <section className="panel matcher-form-panel">
        <div className="form-title"><div className="form-title-icon"><SlidersHorizontal size={18} /></div><div><h2>Параметры поиска</h2><p>Настройте подбор под запрос клиента</p></div></div>
        <form onSubmit={runMatch} className="matcher-form">
          <label className="field-label">Город<select value={city} onChange={(event) => setCity(event.target.value)}><option>Москва</option><option>Сочи</option><option>Санкт-Петербург</option></select></label>
          <div className="form-grid-two"><label className="field-label">Бюджет, ₽<div className="input-with-suffix"><input type="number" min="1" step="1" value={budget} onChange={(event) => setBudget(event.target.value)} required /><span>₽</span></div></label><label className="field-label">Площадь, м²<div className="input-with-suffix"><input type="number" min="1" max="1000" step="1" value={area} onChange={(event) => setArea(event.target.value)} required /><span>м²</span></div></label></div>
          <label className="field-label">Класс<select value={className} onChange={(event) => setClassName(event.target.value)}><option value="">Неважно</option><option value="бизнес">Бизнес</option><option value="премиум">Премиум</option></select></label>
          <label className="field-label">Тип недвижимости<select value={format} onChange={(event) => setFormat(event.target.value)}><option value="">Любой формат</option><option value="квартиры">Квартиры</option><option value="апартаменты">Апартаменты</option></select></label>
          <button className="button button--primary button--wide" type="submit" disabled={loading}><Search size={17} />{loading ? 'Подбираем варианты…' : 'Подобрать 3 ЖК'}</button>
          <p className="form-footnote"><ShieldCheck size={14} /> Расчёт выполняет backend по проверенным ценам из SQLite. ИИ не генерирует цены.</p>
        </form>
      </section>

      <section className="matcher-results">
        {!result && <div className="empty-match panel"><div className="empty-match-art"><Wallet size={28} /></div><h2>Здесь появится подборка</h2><p>После запуска поиска вы увидите подходящие проекты, стоимость квартиры и разницу с бюджетом.</p><div className="example-chips"><span>Москва</span><span>60 млн ₽</span><span>50 м²</span></div></div>}
        {error && <div className="error-banner">{error}</div>}
        {result && <>
          <div className="results-heading"><div><div className="panel-kicker">РЕЗУЛЬТАТ ПОДБОРА</div><h2>Найденные проекты</h2><p>{result.city} · {result.area_sqm} м² · бюджет {compactMoney(result.budget_rub)}</p></div><span className="results-count">{result.affordable_count} в бюджете</span></div>
          <div className="result-message"><Lightbulb size={17} />{result.message}</div>
          {result.results.map((entry, index) => <RecommendationCard key={entry.complex.id} recommendation={entry} index={index} budget={result.budget_rub} />)}
        </>}
      </section>
    </div>
  </>
}

function RecommendationCard({ recommendation, index, budget }: { recommendation: RecommendationResponse['results'][number]; index: number; budget: number }) {
  const item = recommendation.complex
  return <article className="recommendation-card">
    <div className="recommendation-top"><span className="recommendation-number">0{index + 1}</span><span className={`recommendation-status ${recommendation.within_budget ? 'status--ok' : 'status--warning'}`}>{recommendation.within_budget ? 'В бюджете' : 'Выше бюджета'}</span></div>
    <div className="recommendation-main"><div><h3>{item.name}</h3><p><MapPin size={13} />{item.city}, {item.district}</p><div className="recommendation-tags"><span>{item.class_name}</span><span>{item.property_format}</span><span>{item.handover}</span></div></div><div className="recommendation-price"><strong>{compactMoney(recommendation.estimated_total_rub)}</strong><small>{perMeter(item.price_rub_m2)}</small></div></div>
    <div className="budget-progress"><div className="budget-progress-label"><span>Использование бюджета</span><strong>{recommendation.budget_usage_percent}%</strong></div><div className="progress-track"><div className={`progress-fill ${recommendation.within_budget ? '' : 'progress-fill--over'}`} style={{ width: `${Math.min(recommendation.budget_usage_percent, 100)}%` }} /></div><div className="budget-delta">{recommendation.within_budget ? `Остаток: ${money(budget - recommendation.estimated_total_rub)}` : `Превышение: ${money(recommendation.estimated_total_rub - budget)}`}</div></div>
    <div className="recommendation-source"><span>Основание цены: {item.price_basis}</span><a href={item.price_source_url} target="_blank" rel="noreferrer">Источник цены <ExternalLink size={12} /></a></div>
  </article>
}

function BusinessPage() {
  const steps = [
    ['01', 'Загрузка данных', 'Агент добавляет ссылку на ЖК, прайс или Excel-файл.'],
    ['02', 'Извлечение фактов', 'LLM предлагает структурировать название, класс, сроки и опубликованные цены.'],
    ['03', 'Привязка источников', 'Каждое утверждение получает ссылку, дату и фрагмент первичного источника.'],
    ['04', 'Контроль качества', 'Правила проверяют математику, диапазоны и обязательные поля; спорные значения ждут человека.'],
    ['05', 'Подбор для клиента', 'Агент задаёт бюджет, площадь, город и предпочтения покупателя.'],
    ['06', 'Объяснение выбора', 'Система показывает плюсы, ограничения и причины ранжирования проектов.'],
    ['07', 'Готовый материал', 'Формируется PDF/ссылка с вариантами, ценами и проверяемыми источниками.'],
  ]
  const content = [
    { tag: 'СОЧИ · ВИДЕО ДО 60 СЕК.', title: 'Кому подходит жизнь у моря?', text: 'Сочи — это не только отпуск. В подборке есть премиальные проекты в разных районах города. Но сравнивайте не только красивую визуализацию: проверьте формат объекта, инфраструктуру, статус земли и реальную стоимость лота. Начните с Volna Residences — и обязательно откройте актуальный прайс перед решением.', kind: 'Сценарий ролика' },
    { tag: 'МОСКВА · TELEGRAM / VK', title: 'ЗИЛАРТ: город внутри города', text: 'ЗИЛАРТ — масштабный проект бизнес-класса в Даниловском районе. При выборе квартиры смотрите не только на стоимость квадратного метра: важны конкретный корпус, срок передачи, планировка и инфраструктура. В нашем исследовании стартовый ориентир — 457 026 ₽/м². Цена зависит от доступного лота.', kind: 'Публикация' },
    { tag: 'САНКТ-ПЕТЕРБУРГ · ВИДЕО ДО 60 СЕК.', title: 'Петербург: делюкс или премиум?', text: 'В центре Петербурга цена квадратного метра может выглядеть очень высокой, но важно понимать, какой именно лот лежит в основе цифры. В проекте «Коллекционер» мы сравниваем конкретное предложение и указываем источник. Не ориентируйтесь на одну красивую цифру — проверяйте площадь, цену целиком и дату прайса.', kind: 'Сценарий ролика' },
  ]

  return <>
    <PageHeading eyebrow="ПРОДУКТОВАЯ КОНЦЕПЦИЯ · ТРЕК Б" title="NewBuild Copilot для агентства" subtitle="AI-инструмент, который превращает разрозненные прайсы и страницы ЖК в проверяемую клиентскую подборку." />
    <section className="business-hero"><div className="business-hero-content"><div className="ai-chip"><Sparkles size={14} /> PRODUCT CONCEPT</div><h2>Меньше ручного поиска.<br /><span>Больше проверяемых решений.</span></h2><p>Помощник для брокеров и руководителей отделов продаж. Он собирает данные о новостройках, приводит их к единому формату, выявляет противоречия и помогает объяснить клиенту разницу между проектами.</p><div className="business-kpis"><div><strong>7 шагов</strong><span>от прайса до клиента</span></div><div><strong>3 роли</strong><span>агент · руководитель · аналитик</span></div><div><strong>Human-in-the-loop</strong><span>человек утверждает факты</span></div></div></div><div className="business-hero-mark"><div className="orbit orbit--one" /><div className="orbit orbit--two" /><div className="hero-center-icon"><Bot size={42} /></div><span className="orbit-node orbit-node--one"><FileCheck2 size={17} /></span><span className="orbit-node orbit-node--two"><Search size={17} /></span><span className="orbit-node orbit-node--three"><ShieldCheck size={17} /></span></div></section>

    <div className="business-section-heading"><div><div className="panel-kicker">ПОЛЬЗОВАТЕЛЬСКИЙ СЦЕНАРИЙ</div><h2>Как работает инструмент</h2><p>Принципиально важно: нейросеть предлагает данные, но не утверждает их без проверки.</p></div></div>
    <div className="workflow-grid">{steps.map(([number, title, description]) => <div className="workflow-card" key={number}><span>{number}</span><h3>{title}</h3><p>{description}</p></div>)}</div>

    <div className="business-section-heading"><div><div className="panel-kicker">МАРКЕТИНГОВЫЙ МОДУЛЬ</div><h2>Контент для привлечения клиентов</h2><p>Три примера материалов, подготовленных на основе проектов из исследования.</p></div></div>
    <div className="content-grid">{content.map((item, index) => <article className="content-card" key={item.title}><div className={`content-visual content-visual--${index + 1}`}><span>{item.tag}</span><div className="content-visual-number">0{index + 1}</div></div><div className="content-card-body"><div className="content-kind">{item.kind}</div><h3>{item.title}</h3><p>{item.text}</p><button className="text-button" onClick={() => navigator.clipboard?.writeText(`${item.title}\n\n${item.text}`)}><ClipboardList size={15} /> Скопировать текст</button></div></article>)}</div>
    <div className="ai-disclaimer"><ShieldCheck size={18} /><div><strong>Статус реализации</strong><p>Это бизнес-концепция следующего модуля. В текущем MVP NewBuild Intel нет подключения внешней LLM: каталог, расчёт цены и подбор выполняются детерминированным кодом. Это исключает выдуманные цифры в демонстрации.</p></div></div>
  </>
}

function MethodologyPage({ stats }: { stats: Stats | null }) {
  const checks = [
    ['Полнота записи', 'В каждом ЖК заполнены город, название, застройщик, район, класс, цена, срок и ссылки.'],
    ['Проверяемость цены', 'Для каждого ценового наблюдения хранится URL, дата среза и описание того, как получено значение.'],
    ['Разделение сущностей', 'Карточка жилого комплекса хранится отдельно от истории ценовых наблюдений.'],
    ['Расчёт стоимости', 'Оценка квартиры — цена за м², умноженная на площадь. Это ориентир, а не наличие конкретного лота.'],
    ['Ограничения выборки', 'Пять проектов на город позволяют сравнить выбранные ЖК, но не описывают весь рынок.'],
  ]
  return <>
    <PageHeading eyebrow="ПРОЗРАЧНОСТЬ И ВАЛИДАЦИЯ" title="Методика и качество данных" subtitle="Раздел объясняет, что именно означают цены, как они попадают в систему и где находятся ограничения исследования." />
    <div className="method-summary-grid"><div className="method-summary-card"><span>Объектов</span><strong>{stats?.total_complexes ?? 15}</strong><small>в базе данных</small></div><div className="method-summary-card"><span>Городов</span><strong>{stats?.total_cities ?? 3}</strong><small>в исследовании</small></div><div className="method-summary-card"><span>Ценовые наблюдения</span><strong>{stats?.total_complexes ?? 15}</strong><small>актуальных записей</small></div></div>
    <section className="panel methodology-panel"><div className="panel-heading"><div><div className="panel-kicker">КОНТРОЛЬНЫЙ СПИСОК</div><h2>Как проверяются данные</h2><p>Проверки встроены в импорт, API и пользовательский сценарий.</p></div><span className="panel-icon panel-icon--green"><ShieldCheck size={20} /></span></div><div className="check-list">{checks.map(([title, description]) => <div className="check-row" key={title}><span className="check-icon"><CheckCircle2 size={17} /></span><div><strong>{title}</strong><p>{description}</p></div></div>)}</div></section>
    <div className="method-columns"><section className="panel method-card"><div className="panel-kicker">МЕТОДИКА ЦЕН</div><h3>Почему цены могут различаться?</h3><p>В источниках могут быть минимальная цена опубликованного диапазона, конкретный лот или средняя цена предложений. Эти показатели нельзя без пояснения смешивать в одну статистику.</p><p>В карточке каждого ЖК есть поле «Основание цены». Перед отправкой клиенту цена и наличие конкретного предложения должны быть повторно проверены у продавца.</p></section><section className="panel method-card"><div className="panel-kicker">ОГРАНИЧЕНИЯ</div><h3>Что система пока не обещает</h3><p>Подборщик не проверяет доступность квартиры, ипотечные условия, юридические риски, статус строительства в реальном времени и стоимость отделки.</p><p>Апартаменты и квартиры имеют разный правовой режим, поэтому они помечаются раздельно и не должны считаться полностью взаимозаменяемыми.</p></section></div>
    <section className="panel technical-panel"><div className="panel-kicker">ТЕХНИЧЕСКАЯ ПРОЗРАЧНОСТЬ</div><h2>API и документация</h2><p>Каждый экран получает данные через REST API. Контракты и интерактивная документация доступны отдельно.</p><div className="technical-links"><a href="/api/docs" target="_blank" rel="noreferrer"><span className="api-link-icon"><FileCheck2 size={18} /></span><span><strong>Swagger UI</strong><small>Проверка запросов и ответов</small></span><ExternalLink size={15} /></a><a href="/api/redoc" target="_blank" rel="noreferrer"><span className="api-link-icon"><ClipboardList size={18} /></span><span><strong>ReDoc</strong><small>Читаемая документация API</small></span><ExternalLink size={15} /></a><a href="/api/health" target="_blank" rel="noreferrer"><span className="api-link-icon"><Activity size={18} /></span><span><strong>Health-check</strong><small>Состояние backend</small></span><ExternalLink size={15} /></a></div></section>
  </>
}

function ComplexModal({ complex, onClose }: { complex: Complex; onClose: () => void }) {
  const [priceHistory, setPriceHistory] = useState<PriceObservation[]>([])
  const [historyError, setHistoryError] = useState('')

  useEffect(() => {
    // Историю берём из отдельного API-метода, а не храним копией в интерфейсе.
    getPriceHistory(complex.id).then(setPriceHistory).catch((reason: Error) => setHistoryError(reason.message))
  }, [complex.id])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="complex-modal" role="dialog" aria-modal="true" aria-labelledby="complex-title"><div className="modal-header"><div><div className="eyebrow">КАРТОЧКА ОБЪЕКТА</div><h2 id="complex-title">{complex.name}</h2></div><button className="icon-button" onClick={onClose} aria-label="Закрыть"><X size={19} /></button></div><div className="modal-price"><span>Ориентир цены от</span><strong>{perMeter(complex.price_rub_m2)}</strong><small>{complex.price_basis}</small>{complex.reference_total_rub && complex.reference_area_sqm && <small>Исходный лот: {money(complex.reference_total_rub)} / {new Intl.NumberFormat('ru-RU').format(complex.reference_area_sqm)} м²</small>}</div><div className="modal-facts"><div><span>Город</span><strong>{complex.city}</strong></div><div><span>Застройщик</span><strong>{complex.developer}</strong></div><div><span>Район</span><strong>{complex.district}</strong></div><div><span>Класс</span><strong>{complex.class_name}</strong></div><div><span>Формат</span><strong>{complex.property_format}</strong></div><div><span>Срок сдачи</span><strong>{complex.handover}</strong></div></div><div className="modal-note"><strong>Примечание к данным</strong><p>{complex.notes}</p></div><div className="modal-note"><strong>История ценовых наблюдений</strong>{historyError ? <p>Не удалось загрузить историю: {historyError}</p> : priceHistory.length === 0 ? <p>Пока нет сохранённых наблюдений.</p> : <div className="price-history-list">{priceHistory.map((entry) => <div className="price-history-row" key={entry.id}><span>{new Date(`${entry.checked_on}T00:00:00`).toLocaleDateString('ru-RU')}</span><strong>{perMeter(entry.price_rub_m2)}</strong><a href={entry.source_url} target="_blank" rel="noreferrer">Источник <ExternalLink size={12} /></a></div>)}</div>}</div><div className="modal-source-list"><a href={complex.price_source_url} target="_blank" rel="noreferrer">Источник цены <ExternalLink size={14} /></a><a href={complex.details_url} target="_blank" rel="noreferrer">Карточка проекта <ExternalLink size={14} /></a><a href={complex.class_source_url} target="_blank" rel="noreferrer">Источник класса <ExternalLink size={14} /></a></div><div className="modal-footer-note">Срез источника: {complex.source_snapshot} · Дата проверки: {new Date(`${complex.checked_on}T00:00:00`).toLocaleDateString('ru-RU')}</div></section></div>
}

export default App
