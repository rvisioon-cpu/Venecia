"use client";

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { getToursPublic } from '@/app/actions/tours';
import Sidebar from '@/components/layout/Sidebar';
import TourHeader from '@/components/UI/TourHeader';
import FullScreenToggle from '@/components/UI/FullScreenToggle';
import Loader from '@/components/UI/Loader';
import { getAssetUrl } from '@/utils/assets';

interface Tour {
  id: string;
  title: string;
  subtitle: string;
  thumbnail: string;
  type: 'unit' | 'building';
  target: string;
  floorName?: string;
  unitIdentifier?: string;
}

function openVenecia(tour: Tour, legacy = false) {
  if (!tour.target) return false;
  const url = new URL(tour.target, window.location.href);
  if (url.origin !== 'https://venecia.srv2057257.hstgr.cloud' ||
      url.pathname !== '/visor/' || !url.searchParams.has('tour')) return false;
  const id = url.searchParams.get('tour') || '';
  if (!/^(edificio|[2-8]0[12])$/.test(id)) return false;
  const local = new URL('/recorridos/' + id, window.location.origin);
  if (url.searchParams.get('version') === 'entregable') local.searchParams.set('version','entregable');
  local.hash = url.hash;
  if (legacy) window.location.replace(local.href);
  else window.location.assign(local.href);
  return true;
}

const RecorridosContent = () => {
  const [tours, setTours] = useState<Tour[]>([]);
  const [selectedTour, setSelectedTour] = useState<Tour | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [floor, setFloor] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);

  const searchParams = useSearchParams();
  const router = useRouter();

  // Fetch active tours from database
  useEffect(() => {
    async function loadTours() {
      try {
        const activeTours = await getToursPublic();
        const mapped = activeTours.map((t) => ({
          id: t.id,
          title: t.title,
          subtitle: t.subtitle || "",
          thumbnail: t.thumbnailUrl,
          type: t.type as 'unit' | 'building',
          target: t.targetUrl,
          floorName: t.floorName || undefined,
          unitIdentifier: t.unitIdentifier || undefined,
        }));
        const seen = new Set<string>();
        const deduped = mapped.filter(t => {
          if (!t.unitIdentifier) return true;
          if (seen.has(t.unitIdentifier)) return false;
          seen.add(t.unitIdentifier);
          return true;
        });
        setTours(deduped);
      } catch (err) {
        console.error("Error loading tours:", err);
      } finally {
        setLoading(false);
      }
    }
    try {
      const saved = JSON.parse(sessionStorage.getItem('venecia-gallery') || 'null');
      sessionStorage.removeItem('venecia-gallery');
      if (saved) {
        setFloor(saved.floor);
        setOffset(saved.offset);
      }
    } catch {}
    loadTours();
  }, []);

  // Sync selected tour based on URL search query parameter
  useEffect(() => {
    const tourId = searchParams.get('tourId');
    if (tourId && tours.length > 0) {
        const found = tours.find(t => t.id === tourId);
        if (found && !openVenecia(found, true)) setSelectedTour(found);
    }
  }, [searchParams, tours]);

  const handleTourClick = (tour: Tour) => {
      try {
        sessionStorage.setItem('venecia-gallery', JSON.stringify({
          floor, offset: document.querySelector('.v-gallery')?.scrollTop || 0
        }));
      } catch {}
      if (!openVenecia(tour)) setSelectedTour(tour);
  };

  const closeViewer = () => {
    const tourId = searchParams.get('tourId');
    if (tourId) {
       router.back();
    } else {
       setSelectedTour(null);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gray-50">
        <Loader />
      </div>
    );
  }

  if (selectedTour) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col">
        {/* Viewer Header */}
        <div className="absolute top-0 left-0 w-full z-50">
           <TourHeader 
                title={selectedTour.title}
                subtitle={`${selectedTour.floorName ? `${selectedTour.floorName} - ` : ''}${['801', '802'].includes(selectedTour.unitIdentifier || '') ? 'Dúplex' : selectedTour.type === 'unit' ? 'Flat' : selectedTour.subtitle}`}
                onBack={closeViewer}
            />
        </div>

        {/* Iframe Content */}
        <div className="flex-1 w-full h-full pt-0">
            <iframe 
                title={selectedTour.title} src={selectedTour.target}
                className="w-full h-full border-0"
                allowFullScreen
                allow="xr-spatial-tracking; gyroscope; accelerometer"
            />
        </div>
      </div>
    );
  }

  const floors = Array.from(new Set(tours.map(t => t.floorName).filter((f): f is string => !!f))).sort((a,b) => a.localeCompare(b,'es',{numeric:true}));
  const building = tours.find(t => t.type === 'building');
  const visible = tours.filter(t => t !== building && (!floor || t.floorName === floor))
    .sort((a,b)=>(a.unitIdentifier || a.title).localeCompare(b.unitIdentifier || b.title,'es',{numeric:true}));
  return (
    <div ref={el => { if (el && offset) el.scrollTop = offset; }} className="v-gallery h-full overflow-y-auto font-sans">
      <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      {/* Header */}
      <header className="fixed top-0 left-0 w-full z-40 px-6 py-6 flex justify-between items-center pointer-events-none">
        <div className="pointer-events-auto">
              <div className="relative group pointer-events-auto">
                <button 
                    aria-label="Abrir menú" onClick={() => setIsSidebarOpen(true)}
                    className="p-2 text-white bg-brand-primary/80 hover:bg-brand-primary backdrop-blur-xl border border-white/20 rounded-full shadow-lg transition-all hover:scale-105 cursor-pointer"
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                    </svg>
                </button>
                <span className="absolute left-full ml-3 top-1/2 -translate-y-1/2 px-2 py-1 bg-black/80 backdrop-blur-md text-white text-xs rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none font-secondary tracking-wider uppercase">
                    Menú
                </span>
              </div>
        </div>
        <div className="pointer-events-auto">
             <FullScreenToggle />
        </div>
      </header>

      <main className="vg-wrap">
        <div className="vg-brand">Venecia <span>·</span> Pueblo Libre</div>
        {building && <article className="vg-intro">
          <img src={getAssetUrl(building.thumbnail)} alt="" fetchPriority="high"/>
          <div className="vg-copy">
            <span>Recorrido general · 360°</span>
            <h1 className="font-serif">Descubre Venecia</h1>
            <p>Entra por el lobby, sube en ascensor y visita los departamentos de cada piso.</p>
            <button onClick={e=>{setOffset(e.currentTarget.closest('.v-gallery')?.scrollTop || 0);handleTourClick(building)}}>
              Recorrer el edificio <ArrowUpRight size={20} aria-hidden="true"/>
            </button>
          </div>
        </article>}
        <div className="vg-head">
          <h2 className="font-serif">Departamentos</h2>
          {floors.length > 0 && <label className="vg-filter">
            <select aria-label="Filtrar por piso" value={floor} onChange={e=>{setOffset(0);setFloor(e.target.value)}}>
              <option value="">Todos los pisos</option>
              {floors.map(f=><option key={f} value={f}>{f}</option>)}
            </select><ChevronDown size={17} aria-hidden="true"/>
          </label>}
        </div>
        {!visible.length && <p>No hay recorridos disponibles en este momento.</p>}
        <div className="vg-grid">
          {visible.map((tour,i)=><article key={tour.id} className="vg-card">
            <img src={getAssetUrl(tour.thumbnail)} alt={tour.title} loading={i<6?'eager':'lazy'} onError={e=>{e.currentTarget.style.visibility='hidden'}}/>
            <div className="vg-caption">
              <span>{tour.type==='building' ? 'Edificio' : [tour.floorName, ['801','802'].includes(tour.unitIdentifier || '') ? 'Dúplex':'Flat'].filter(Boolean).join('  ·  ')}</span>
              <h3 className="font-serif"><button aria-label={'Abrir recorrido de '+tour.title} onClick={e=>{setOffset(e.currentTarget.closest('.v-gallery')?.scrollTop || 0);handleTourClick(tour)}}>{tour.title}<i><ArrowUpRight size={23} strokeWidth={1.6} aria-hidden="true"/></i></button></h3>
            </div>
          </article>)}
        </div>
      </main>
      <style>{`
        .v-gallery{background:#f5f6f2;color:#123f40}
        .vg-wrap{width:min(90%,1480px);margin:auto;padding:34px 0 72px}
        .vg-brand{text-align:center;font-size:12px;text-transform:uppercase;letter-spacing:.21em;font-weight:600;color:#245f60}
        .vg-brand span{margin:0 6px}
        .vg-head{display:flex;align-items:center;justify-content:space-between;gap:16px;margin:42px 0 26px}
        .vg-head h2{font-size:clamp(32px,3.4vw,56px);line-height:1.1;letter-spacing:-.04em}
        .vg-intro{margin-top:36px;position:relative;isolation:isolate;overflow:hidden;border-radius:24px;background:#0a3939;color:#fff}
        .vg-intro img,.vg-intro:after{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 43%;z-index:-2}
        .vg-intro:after{content:"";background:linear-gradient(90deg,#062e30f7,#073335d9 29%,#062c3033 71%,transparent);z-index:-1}
        .vg-copy{padding:clamp(34px,4.3vw,72px);min-height:clamp(325px,30vw,470px);display:flex;flex-direction:column;align-items:start;justify-content:center}
        .vg-copy span{display:flex;align-items:center;gap:12px;color:#bcf8eb;font-size:12px;font-weight:600;letter-spacing:.16em;text-transform:uppercase}
        .vg-copy span:before{content:"";width:28px;height:1px;background:currentColor}
        .vg-copy h1{font-size:clamp(46px,5.1vw,82px);line-height:1.08;letter-spacing:-.045em;margin:14px 0}
        .vg-copy p{max-width:380px;font-size:17px;line-height:1.5;color:#f5fffd}
        .vg-copy button{margin-top:26px;display:flex;align-items:center;gap:22px;border-radius:50px;background:#adede0;color:#093b39;padding:14px 22px;cursor:pointer;font-size:16px;font-weight:600}
        .vg-copy button:before{content:"";position:absolute;inset:0}
        .vg-copy button:is(:hover,:focus-visible){background:white}
        .vg-copy button:focus-visible{outline:3px solid white;outline-offset:5px}
        @media(max-width:740px){.vg-intro{margin-top:38px;border-radius:19px}.vg-intro:after{background:linear-gradient(0deg,#072f31 1%,#052a2fd9 48%,transparent 95%)}.vg-copy{min-height:420px;padding:24px;justify-content:end}.vg-copy span{font-size:10px}.vg-copy h1{font-size:clamp(36px,9.8vw,50px);margin:11px 0}.vg-copy p{font-size:15px}.vg-copy button{margin-top:18px;font-size:15px}}
        .vg-filter{position:relative;display:flex;align-items:center}
        .vg-filter select{appearance:none;cursor:pointer;background:#fff;color:#174d4c;border:1px solid #b3cac5;border-radius:32px;padding:0 44px 0 19px;height:46px;font-size:16px}
        .vg-filter svg{position:absolute;right:16px;pointer-events:none}
        .vg-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:22px}
        .vg-card{position:relative;isolation:isolate;overflow:hidden;aspect-ratio:1.21;border-radius:18px;background:#1f5050;color:white;box-shadow:0 4px 12px #0c34340c}
        .vg-card img,.vg-card:after,.vg-card button:before{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
        .vg-card:after{content:"";background:linear-gradient(0deg,rgba(5,29,30,.88),rgba(5,25,25,.44) 24%,transparent 61%);pointer-events:none;z-index:-1}
        .vg-card img{z-index:-2;transition:transform .55s ease}
        .vg-caption{display:flex;flex-direction:column;justify-content:end;height:100%;padding:clamp(18px,1.8vw,32px);padding-right:78px}
        .vg-caption span{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.14em;margin-bottom:5px}
        .vg-card h3{font-size:clamp(22px,1.8vw,34px);line-height:1.15;letter-spacing:-.025em}
        .vg-card button{cursor:pointer;text-align:left;color:white}
        .vg-card button:before{content:""}
        .vg-card i{position:absolute;bottom:clamp(18px,1.8vw,32px);right:clamp(16px,1.6vw,30px);display:grid;place-items:center;width:46px;height:46px;border-radius:50%;border:1px solid #ffffffb0;background:#ffffff26;backdrop-filter:blur(14px);transition:background .2s,color .2s}
        .vg-card:is(:hover,:focus-within) i{background:#acf1e7;color:#103d3d}
        .vg-card:focus-within,.vg-filter select:focus-visible{outline:3px solid #14706c;outline-offset:4px}
        @media(hover:hover) and (prefers-reduced-motion:no-preference){.vg-card:hover img{transform:scale(1.045)}}
        @media(max-width:1190px){.vg-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}}
        @media(max-width:640px){.vg-grid{grid-template-columns:1fr}.vg-brand{font-size:10px;letter-spacing:.13em}.vg-head{margin:38px 0 18px;align-items:start;flex-direction:column}.vg-card{aspect-ratio:1.33}.vg-card h3{font-size:27px}.vg-wrap{padding-top:37px}.vg-filter select{height:44px}.vg-caption{padding-bottom:20px}}
      `}</style>
    </div>
  );
};

export default function RecorridosPage() {
    return (
        <Suspense fallback={<div className="h-screen w-screen flex items-center justify-center bg-gray-50"><Loader /></div>}>
            <RecorridosContent />
        </Suspense>
    );
}
