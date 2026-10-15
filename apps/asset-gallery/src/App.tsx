import { useEffect, useRef, useState } from 'react';
import assets, { type Asset } from 'virtual:asset-gallery';

const categories = ['전체', '가구', '벽', '바닥', '캐릭터', '반려동물', '카펫', 'Interior 시트', '타일셋', '참고 장면', '기타 이미지', '폰트', '맵·메타데이터', '문서·라이선스'];
const url = (asset: Asset) => `${import.meta.env.BASE_URL}${asset.id.split('/').map(encodeURIComponent).join('/')}`;
const size = (bytes: number) => bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

function Preview({ asset, detail = false, zoom = 2 }: { asset: Asset; detail?: boolean; zoom?: number }) {
  if (!asset.image) return <span className="file-symbol">{asset.name.split('.').pop()?.toUpperCase()}</span>;
  const width = asset.width ? (detail ? asset.width * zoom : Math.min(asset.width * 3, 160)) : undefined;
  return <img src={url(asset)} alt={asset.name} loading={detail ? 'eager' : 'lazy'} style={{ width, maxWidth: detail ? 'none' : '85%', maxHeight: detail ? 'none' : 130 }} />;
}

function Details({ asset, items, select, close }: { asset: Asset; items: Asset[]; select: (asset: Asset) => void; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState(2);
  const [copied, setCopied] = useState('경로 복사');
  useEffect(() => { dialog.current?.showModal(); }, []);
  const index = items.findIndex(item => item.id === asset.id);
  function navigate(offset: number) {
    const next = items[index + offset];
    if (!next) return;
    setCopied('경로 복사');
    select(next);
  }
  async function copy() {
    try { await navigator.clipboard.writeText(asset.id); setCopied('복사 완료'); }
    catch { setCopied('복사 불가 · 아래 경로를 선택하세요'); }
  }
  return <dialog ref={dialog} aria-labelledby="asset-title" onKeyDown={(event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target as HTMLElement;
    if (target.closest('input, select, textarea, [contenteditable="true"]')) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      navigate(event.key === 'ArrowLeft' ? -1 : 1);
    }
  }} onCancel={close} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
    <div className="dialog-heading"><div><span className="eyebrow">ASSET INSPECTOR</span><h2 id="asset-title" aria-live="polite">{asset.name}</h2></div><button onClick={close} aria-label="상세 닫기">닫기 ×</button></div>
    <div className="detail-navigation" aria-label="에셋 이동">
      <button onClick={() => navigate(-1)} disabled={index <= 0} aria-label="이전 에셋">← 이전</button>
      <span aria-live="polite">{index + 1} / {items.length}</span>
      <button onClick={() => navigate(1)} disabled={index >= items.length - 1} aria-label="다음 에셋">다음 →</button>
    </div>
    <div className="detail-preview checker"><Preview asset={asset} detail zoom={zoom} /></div>
    <div className="detail-tools">{asset.image && <label>미리보기 배율 <select value={zoom} onChange={(event) => setZoom(Number(event.target.value))}>{[1, 2, 3, 4].map(value => <option key={value} value={value}>{value}×</option>)}</select></label>}<a href={url(asset)} target="_blank" rel="noreferrer">원본 파일 열기 ↗</a></div>
    <dl><div><dt>카테고리</dt><dd>{asset.category}</dd></div><div><dt>출처 구분</dt><dd>{asset.source}</dd></div><div><dt>크기</dt><dd>{asset.width ? `${asset.width} × ${asset.height} px` : '—'}</dd></div><div><dt>파일 용량</dt><dd>{size(asset.bytes)}</dd></div></dl>
    <div className="path"><code>{asset.id}</code><button onClick={copy}>{copied}</button></div>
    {asset.category === 'Interior 시트' && <p className="note">여러 프레임이 포함된 원본 시트입니다. 개별 가구 등록 여부와는 구분됩니다.</p>}
  </dialog>;
}

export function App() {
  const [category, setCategory] = useState('전체');
  const [query, setQuery] = useState('');
  const [source, setSource] = useState('전체 출처');
  const [selected, setSelected] = useState<Asset | null>(null);
  const [background, setBackground] = useState('checker');
  const filtered = assets.filter(asset => (category === '전체' || asset.category === category) && (source === '전체 출처' || asset.source === source) && `${asset.name} ${asset.id} ${asset.category}`.toLowerCase().includes(query.toLowerCase().trim()));
  return <div className="shell">
    <aside className="sidebar"><a href="#" className="brand" onClick={() => { setCategory('전체'); setQuery(''); setSource('전체 출처'); }}><span className="brand-icon">▦</span><span>PIXEL OFFICE<small>에셋 라이브러리</small></span></a>
      <p className="nav-label">COLLECTION / 카테고리</p><nav aria-label="에셋 카테고리">{categories.map((item, index) => <button key={item} aria-pressed={category === item} className={category === item ? 'active' : ''} onClick={() => setCategory(item)}><span className="nav-number">{String(index).padStart(2, '0')}</span><span>{item}</span><span className="count">{item === '전체' ? assets.length : assets.filter(asset => asset.category === item).length}</span></button>)}</nav>
      <div className="sidebar-footer"><span className="status-dot"/> 공용 에셋 원본 연결<p>파일 단위 목록 · 방향별 이미지와<br/>스프라이트 시트를 모두 포함합니다.</p></div>
    </aside>
    <main><header><div className="eyebrow">WORKSPACE RESOURCES <span>/</span> ASSET LIBRARY</div><div className="title-row"><div><h1>오피스를 만드는 조각들<span>.</span></h1><p>가구부터 작은 소품까지, 프로젝트의 모든 에셋을 한곳에서.</p></div><div className="total"><strong>{assets.length}</strong><span>등록 파일</span></div></div></header>
      <section className="toolbar" aria-label="에셋 필터"><label className="search"><span>검색</span><input type="search" placeholder="이름 또는 경로 검색…" value={query} onChange={event => setQuery(event.target.value)} /></label><label className="source"><span className="sr-only">출처</span><select aria-label="출처" value={source} onChange={event => setSource(event.target.value)}>{['전체 출처', '공용 에셋', 'Pixel Agents 원본', 'Interior'].map(item => <option key={item}>{item}</option>)}</select></label><div className="backgrounds" aria-label="미리보기 배경">{[['checker','격자'],['light','밝게'],['dark','어둡게']].map(([value,label]) => <button key={value} aria-pressed={background === value} onClick={() => setBackground(value)}>{label}</button>)}</div></section>
      <div className="section-heading"><h2>{category} <span>{filtered.length}</span></h2><span>파일을 선택하면 자세히 볼 수 있습니다</span></div>
      {filtered.length ? <section className="grid" aria-label="에셋 갤러리">{filtered.map(asset => <button className="card" key={asset.id} onClick={() => setSelected(asset)}><div className={`preview ${background}`}><span className="format">{asset.name.split('.').pop()?.toUpperCase()}</span><Preview asset={asset}/></div><div className="card-info"><span className="asset-category">{asset.category} <span>· {asset.source}</span></span><h3 title={asset.name}>{asset.name}</h3><div className="card-meta"><span>{asset.width ? `${asset.width} × ${asset.height}` : size(asset.bytes)}</span><span>자세히 ↗</span></div></div></button>)}</section> : <div className="empty"><h2>일치하는 에셋이 없습니다.</h2><p>검색어나 카테고리, 출처를 변경해보세요.</p><button onClick={() => {setQuery('');setCategory('전체');setSource('전체 출처');}}>필터 초기화</button></div>}
      <footer>PIXEL OFFICE / RESOURCE INDEX <span>원본 파일을 변경하지 않는 읽기 전용 갤러리</span></footer>
    </main>{selected && <Details asset={selected} items={filtered} select={setSelected} close={() => setSelected(null)}/>}
  </div>;
}
