import { useState, useMemo, useEffect } from 'react';
import catalogData from './data/products';
import Visualizer from './components/Visualizer';
import Calculator from './components/Calculator';
import ProjectSummaryView from './components/ProjectSummaryView';

const STORAGE_KEY_WALL_TABS = 'panelin_wall_tabs_v2';

const createFreshWall = (defaultCenter) => ({
  id: `wall_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  name: '',
  selectedProduct: catalogData[0],
  lebar: 3,
  tinggi: 3,
  openings: [],
  isMixMode: false,
  mixPattern: 'wings',
  activeMixSlot: 'center',
  centerProduct: defaultCenter,
  centerWidth: 1.2,
  centerHeight: 2.0,
  useListH: false,
  listHColor: 'Gold',
  listHQty: 1,
  useListLWpc: false,
  listLWpcQty: 2,
});

const getTarifPasang = (tipe) => {
  if (tipe === 'WPC') return 25000;
  if (tipe === 'Wallboard' || tipe === 'RFP') return 30000;
  if (tipe === 'UVMarble' || tipe === 'UVMarbleGold') return 125000;
  return 0;
};

const hitungLembarPresisi = (produk, targetLebarM, targetTinggiM, areaPengurangM2 = 0) => {
  if (!produk || targetLebarM <= 0 || targetTinggiM <= 0) return 0;
  const lebarPanelM = produk.dimensi.lebar_cm / 100;
  const tinggiPanelM = produk.dimensi.tinggi_cm / 100;
  const luasPerUnit = lebarPanelM * tinggiPanelM;

  const lajurHorizontal = Math.ceil(targetLebarM / lebarPanelM);
  const TOLERANSI = 0.001;
  const utuhPerLajur = Math.floor((targetTinggiM + TOLERANSI) / tinggiPanelM);
  const sisaTinggi = Math.max(targetTinggiM - utuhPerLajur * tinggiPanelM, 0);

  let lembarSambunganAtas = 0;
  if (sisaTinggi > TOLERANSI) {
    const potonganPerLembar = Math.max(
      Math.floor((tinggiPanelM + TOLERANSI) / sisaTinggi),
      1
    );
    lembarSambunganAtas = Math.ceil(lajurHorizontal / potonganPerLembar);
  }

  const jumlahKotor = lajurHorizontal * utuhPerLajur + lembarSambunganAtas;
  const penguranganUnit =
    areaPengurangM2 > 0 && luasPerUnit > 0
      ? Math.floor(areaPengurangM2 / luasPerUnit)
      : 0;

  return Math.max(jumlahKotor - penguranganUnit, 0);
};

const computeWallSummary = (w) => {
  const lebarVal = Math.max(Number(w.lebar) || 0, 0);
  const tinggiVal = Math.max(Number(w.tinggi) || 0, 0);
  const luasKotor = lebarVal * tinggiVal;
  const luasBukaan = (w.openings || []).reduce((acc, op) => {
    const ow = Math.max(Number(op.lebar) || 0, 0);
    const oh = Math.max(Number(op.tinggi) || 0, 0);
    return acc + ow * oh;
  }, 0);
  const luasBersih = Math.max(luasKotor - luasBukaan, 0);

  const items = [];
  if (w.isMixMode && w.centerProduct && lebarVal > 0 && tinggiVal > 0) {
    const cw = Math.min(Math.max(Number(w.centerWidth) || 0, 0.1), lebarVal);
    const ch =
      w.mixPattern === 'frame'
        ? Math.min(Math.max(Number(w.centerHeight) || 0, 0.1), tinggiVal)
        : tinggiVal;

    const sideWidth = Math.max((lebarVal - cw) / 2, 0);
    const topBottomHeight =
      w.mixPattern === 'frame' ? Math.max((tinggiVal - ch) / 2, 0) : 0;

    const qtyTengah = hitungLembarPresisi(w.centerProduct, cw, ch, 0);

    const qtyKiri = hitungLembarPresisi(w.selectedProduct, sideWidth, tinggiVal, 0);
    const qtyKanan = hitungLembarPresisi(w.selectedProduct, sideWidth, tinggiVal, 0);
    let totalKotorLuar = qtyKiri + qtyKanan;

    if (w.mixPattern === 'frame') {
      const qtyAtas = hitungLembarPresisi(w.selectedProduct, cw, topBottomHeight, 0);
      const qtyBawah = hitungLembarPresisi(w.selectedProduct, cw, topBottomHeight, 0);
      totalKotorLuar += qtyAtas + qtyBawah;
    }

    const luasPerUnitLuar =
      (w.selectedProduct.dimensi.lebar_cm / 100) *
      (w.selectedProduct.dimensi.tinggi_cm / 100);
    const penguranganLuar =
      luasBukaan > 0 && luasPerUnitLuar > 0
        ? Math.floor(luasBukaan / luasPerUnitLuar)
        : 0;
    const qtyLuar = Math.max(totalKotorLuar - penguranganLuar, 0);

    if (qtyLuar > 0) {
      items.push({
        kode: w.selectedProduct.kode,
        nama: w.selectedProduct.nama,
        kategori: w.selectedProduct.kategori,
        motif: w.selectedProduct.motif,
        tipe: w.selectedProduct.tipe,
        gambar2D: w.selectedProduct.gambar2D,
        satuan: w.selectedProduct.satuan || 'lbr',
        hargaSatuan: w.selectedProduct.harga,
        qty: qtyLuar,
        subtotal: qtyLuar * w.selectedProduct.harga,
        pasang: qtyLuar * getTarifPasang(w.selectedProduct.tipe),
      });
    }
    if (qtyTengah > 0) {
      items.push({
        kode: w.centerProduct.kode,
        nama: w.centerProduct.nama,
        kategori: w.centerProduct.kategori,
        motif: w.centerProduct.motif,
        tipe: w.centerProduct.tipe,
        gambar2D: w.centerProduct.gambar2D,
        satuan: w.centerProduct.satuan || 'lbr',
        hargaSatuan: w.centerProduct.harga,
        qty: qtyTengah,
        subtotal: qtyTengah * w.centerProduct.harga,
        pasang: qtyTengah * getTarifPasang(w.centerProduct.tipe),
      });
    }
  } else {
    const qtyUtama = hitungLembarPresisi(
      w.selectedProduct,
      lebarVal,
      tinggiVal,
      luasBukaan
    );
    items.push({
      kode: w.selectedProduct.kode,
      nama: w.selectedProduct.nama,
      kategori: w.selectedProduct.kategori,
      motif: w.selectedProduct.motif,
      tipe: w.selectedProduct.tipe,
      gambar2D: w.selectedProduct.gambar2D,
      satuan: w.selectedProduct.satuan || 'lbr',
      hargaSatuan: w.selectedProduct.harga,
      qty: qtyUtama,
      subtotal: qtyUtama * w.selectedProduct.harga,
      pasang: qtyUtama * getTarifPasang(w.selectedProduct.tipe),
    });
  }

  const subtotalMaterial = items.reduce((sum, i) => sum + i.subtotal, 0);
  const subtotalPasang = items.reduce((sum, i) => sum + i.pasang, 0);

  const hasWpc =
    w.selectedProduct.tipe === 'WPC' ||
    (w.isMixMode && w.centerProduct?.tipe === 'WPC');
  const hasNonWpc =
    w.selectedProduct.tipe !== 'WPC' ||
    (w.isMixMode && w.centerProduct?.tipe !== 'WPC');

  const qtyListH =
    hasNonWpc && w.useListH ? Math.max(Number(w.listHQty) || 0, 0) : 0;
  const qtyListL =
    hasWpc && w.useListLWpc ? Math.max(Number(w.listLWpcQty) || 0, 0) : 0;

  const qtyLem = items.reduce((sum, i) => {
    if (['UVMarble', 'UVMarbleGold', 'Vinyl'].includes(i.tipe)) {
      return sum + i.qty;
    }
    return sum;
  }, 0);

  const subtotalAksesoris = qtyListH * 50000 + qtyListL * 40000;
  const totalBiaya = subtotalMaterial + subtotalAksesoris;

  return {
    luasBersih,
    items,
    qtyListH,
    qtyListL,
    qtyLem,
    subtotalMaterial,
    subtotalAksesoris,
    subtotalPasang,
    totalBiaya,
  };
};

export default function App() {
  const defaultCenter = useMemo(
    () =>
      catalogData.find(
        (p) => p.tipe === 'UVMarble' || p.tipe === 'UVMarbleGold'
      ) || catalogData[1] || catalogData[0],
    []
  );

  const [walls, setWalls] = useState(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_WALL_TABS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Abaikan error storage
    }
    return [createFreshWall(defaultCenter)];
  });

  const [activeTabId, setActiveTabId] = useState(() => walls[0]?.id || 'summary');
  const [isCalcDrawerOpen, setIsCalcDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_WALL_TABS, JSON.stringify(walls));
    } catch {
      // Abaikan jika mode private
    }
  }, [walls]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isCalcDrawerOpen) {
        setIsCalcDrawerOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCalcDrawerOpen]);

  const activeWallIndex = walls.findIndex((w) => w.id === activeTabId);
  const activeWall = activeWallIndex >= 0 ? walls[activeWallIndex] : walls[0];
  const isSummaryTab = activeTabId === 'summary';

  const updateActiveWall = (updater) => {
    if (!activeWall) return;
    setWalls((prev) =>
      prev.map((w) => {
        if (w.id !== activeWall.id) return w;
        const patch = typeof updater === 'function' ? updater(w) : updater;
        return { ...w, ...patch };
      })
    );
  };

  const handleAddNewWall = () => {
    const fresh = createFreshWall(defaultCenter);
    setWalls((prev) => [...prev, fresh]);
    setActiveTabId(fresh.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRemoveWall = (idToRemove) => {
    setWalls((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((w) => w.id !== idToRemove);
      if (activeTabId === idToRemove) {
        setActiveTabId(filtered[filtered.length - 1].id);
      }
      return filtered;
    });
  };

  const handleResetAllWalls = () => {
    const fresh = createFreshWall(defaultCenter);
    setWalls([fresh]);
    setActiveTabId(fresh.id);
  };

  const wallsWithSummary = useMemo(
    () =>
      walls.map((w) => ({
        ...w,
        summary: computeWallSummary(w),
      })),
    [walls]
  );

  const activeWallSummary = useMemo(
    () => (activeWall ? computeWallSummary(activeWall) : null),
    [activeWall]
  );

  const [activeCategory, setActiveCategory] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  const categories = useMemo(() => {
    const unique = Array.from(catalogData.map((item) => item.kategori));
    return ['Semua', ...new Set(unique)];
  }, []);

  const filteredProducts = useMemo(() => {
    return catalogData.filter((item) => {
      const matchCategory =
        activeCategory === 'Semua' || item.kategori === activeCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchQuery =
        !q ||
        item.kode.toLowerCase().includes(q) ||
        item.nama.toLowerCase().includes(q) ||
        item.motif.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [activeCategory, searchQuery]);

  const handleSelectCatalogProduct = (product) => {
    if (!activeWall.isMixMode) {
      updateActiveWall({ selectedProduct: product });
      return;
    }

    if (activeWall.activeMixSlot === 'outer') {
      updateActiveWall({ selectedProduct: product });
    } else {
      const lebarLembarMeter = product.dimensi.lebar_cm / 100;
      updateActiveWall({
        centerProduct: product,
        centerWidth:
          lebarLembarMeter <= Number(activeWall.lebar)
            ? lebarLembarMeter
            : activeWall.centerWidth,
      });
    }
  };

  const handleSwapMixProducts = () => {
    updateActiveWall({
      selectedProduct: activeWall.centerProduct,
      centerProduct: activeWall.selectedProduct,
    });
  };

  const handleAddOpening = (jenis = 'Pintu') => {
    const isJendela = jenis === 'Jendela';
    const newOpening = {
      id: Date.now(),
      nama: isJendela ? 'Jendela' : 'Pintu',
      lebar: isJendela ? 1.2 : 0.9,
      tinggi: isJendela ? 1.4 : 2.1,
      jarakKiri: 0.3,
      jarakBawah: isJendela ? 0.9 : 0,
    };
    updateActiveWall((prev) => ({
      openings: [...prev.openings, newOpening],
    }));
  };

  const handleUpdateOpening = (id, field, value) => {
    updateActiveWall((prev) => ({
      openings: prev.openings.map((item) =>
        item.id === id ? { ...item, [field]: value } : item
      ),
    }));
  };

  const handleRemoveOpening = (id) => {
    updateActiveWall((prev) => ({
      openings: prev.openings.filter((item) => item.id !== id),
    }));
  };

  const formatRupiah = (angka) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(angka);

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-stone-800 flex flex-col font-sans">
      {/* ── HEADER SHOWROOM DEEP CHARCOAL & BRASS ── */}
      <header className="bg-[#141413] text-stone-100 border-b border-stone-800/90 sticky top-0 z-30 shrink-0">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <img
              src="/Iconpanel.png"
              alt="PANELIN Logo"
              className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl object-cover ring-1 ring-[#D4A359]/60 shadow-sm"
            />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-lg font-bold tracking-wider text-white">
                  PANELIN
                </h1>
                <span className="text-[10px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-[#D4A359]/15 text-[#E8C384] border border-[#D4A359]/35 font-semibold">
                  Showroom Studio
                </span>
              </div>
              <p className="text-[11px] text-stone-400 hidden sm:block">
                Architectural Wallpanel Visualizer & Kalkulator RAB Interior
              </p>
            </div>
          </div>

          {!isSummaryTab && activeWall && (
            <button
              type="button"
              onClick={() => setIsCalcDrawerOpen(true)}
              className="min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-full bg-[#D4A359] hover:bg-[#e0b268] text-stone-950 text-xs font-bold transition cursor-pointer flex items-center gap-2 shadow-sm"
            >
              <svg
                className="w-3.5 h-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="4" y="2" width="16" height="20" rx="2" />
                <line x1="8" y1="6" x2="16" y2="6" />
                <line x1="8" y1="10" x2="8" y2="10.01" />
                <line x1="12" y1="10" x2="12" y2="10.01" />
                <line x1="16" y1="10" x2="16" y2="10.01" />
                <line x1="8" y1="14" x2="8" y2="14.01" />
                <line x1="12" y1="14" x2="12" y2="14.01" />
                <line x1="16" y1="14" x2="16" y2="14.01" />
                <line x1="8" y1="18" x2="12" y2="18" />
                <line x1="16" y1="18" x2="16" y2="18.01" />
              </svg>
              <span>Hitung RAB</span>
              <span className="hidden md:inline font-mono text-[11px] px-1.5 py-0.2 rounded-full bg-stone-950/15">
                {activeWall.lebar || 0}×{activeWall.tinggi || 0}m
              </span>
            </button>
          )}
        </div>

        {/* ── BAR TAB HALAMAN DINDING & REKAP TOTAL ── */}
        <div className="bg-[#1C1B19] border-t border-stone-800/80">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2 overflow-x-auto scrollbar-none">
            <div className="flex items-center gap-1.5">
              {walls.map((w, idx) => {
                const isCurrent = !isSummaryTab && w.id === activeWall?.id;
                const labelTab = w.name?.trim() || `Dinding ${idx + 1}`;
                return (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setActiveTabId(w.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                      isCurrent
                        ? 'bg-[#D4A359] text-stone-950 shadow-2xs'
                        : 'bg-stone-800/90 text-stone-300 hover:bg-stone-700 hover:text-white'
                    }`}
                  >
                    <span>{labelTab}</span>
                    <span
                      className={`text-[10px] font-mono ${
                        isCurrent ? 'text-stone-900' : 'text-stone-400'
                      }`}
                    >
                      ({w.lebar || 0}×{w.tinggi || 0}m)
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleAddNewWall}
                className="min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer border border-dashed border-[#D4A359]/60 text-[#E8C384] hover:bg-[#D4A359]/15 flex items-center gap-1"
              >
                <span>+ Tambah Dinding</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsCalcDrawerOpen(false);
                setActiveTabId('summary');
              }}
              className={`min-h-[34px] px-3.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 shrink-0 ${
                isSummaryTab
                  ? 'bg-emerald-500 text-stone-950 shadow-2xs'
                  : 'bg-stone-800/90 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-950/60'
              }`}
            >
              <span>Rekap Total</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                  isSummaryTab
                    ? 'bg-stone-950 text-emerald-300'
                    : 'bg-emerald-500/20 text-emerald-300'
                }`}
              >
                {walls.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* ══════════════════════════════════════════════════════════════════════
          TAMPILAN 1: HALAMAN REKAP TOTAL & PENAWARAN WHATSAPP GABUNGAN
      ══════════════════════════════════════════════════════════════════════ */}
      {isSummaryTab ? (
        <ProjectSummaryView
          walls={wallsWithSummary}
          onSelectWallTab={(id) => setActiveTabId(id)}
          onAddNewWall={handleAddNewWall}
          onRemoveWall={handleRemoveWall}
          onResetAllWalls={handleResetAllWalls}
        />
      ) : (
        /* ══════════════════════════════════════════════════════════════════════
            TAMPILAN 2: PANGGUNG VISUAL UKURAN TETAP + KATALOG (SCROLL MULUS)
        ══════════════════════════════════════════════════════════════════════ */
        <>
          <main className="max-w-5xl w-full mx-auto px-3 sm:px-6 py-3 sm:py-5 pb-24 flex-1 flex flex-col gap-4 sm:gap-5">
            {/* Bar Identitas Dinding Ringkas */}
            <div className="bg-white rounded-2xl border border-stone-200/80 px-3.5 py-2 shadow-[0_2px_10px_-4px_rgba(20,20,19,0.06)] flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span className="text-xs font-bold text-stone-500 shrink-0">
                  Dinding:
                </span>
                <input
                  type="text"
                  value={activeWall.name}
                  onChange={(e) => updateActiveWall({ name: e.target.value })}
                  placeholder="Beri nama dinding (misal: Ruang tamu sisi TV)"
                  className="w-full min-h-[34px] px-2.5 rounded-xl bg-[#F8F7F4] border border-stone-200 text-xs font-semibold text-stone-900 placeholder:font-normal placeholder:text-stone-400 focus:bg-white focus:border-[#D4A359] focus:outline-none transition"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  updateActiveWall({ isMixMode: !activeWall.isMixMode });
                }}
                className={`min-h-[34px] px-3 rounded-xl text-[11px] font-bold border transition cursor-pointer shrink-0 ${
                  activeWall.isMixMode
                    ? 'bg-[#D4A359] text-stone-950 border-[#D4A359]'
                    : 'bg-[#F8F7F4] text-stone-700 border-stone-200 hover:bg-stone-100'
                }`}
              >
                {activeWall.isMixMode ? '✓ Mix 2 Motif' : '+ Mix 2 Motif'}
              </button>

              {walls.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveWall(activeWall.id)}
                  title="Hapus halaman dinding ini"
                  className="min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                >
                  Hapus
                </button>
              )}
            </div>

            {/* PANGGUNG VISUAL SHOWROOM (UKURAN TETAP, TIDAK STICKY SAAT SCROLL) */}
            <section className="bg-white rounded-2xl border border-stone-200/80 p-3.5 sm:p-5 shadow-[0_4px_24px_-6px_rgba(20,20,19,0.08)]">
              <Visualizer
                activeProduct={activeWall.selectedProduct}
                lebar={activeWall.lebar}
                tinggi={activeWall.tinggi}
                openings={activeWall.openings}
                isMixMode={activeWall.isMixMode}
                mixPattern={activeWall.mixPattern}
                centerProduct={activeWall.centerProduct}
                centerWidth={activeWall.centerWidth}
                centerHeight={activeWall.centerHeight}
                useListH={activeWall.useListH}
                listHColor={activeWall.listHColor}
                useListLWpc={activeWall.useListLWpc}
              />
            </section>

            {/* KATALOG MATERIAL INTERAKTIF */}
            <section className="bg-white rounded-2xl border border-stone-200/80 shadow-[0_4px_20px_-6px_rgba(20,20,19,0.06)] p-4 sm:p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-base font-bold text-stone-900">
                    Katalog Material
                  </h2>
                  {activeWall.isMixMode ? (
                    <div className="flex flex-wrap items-center gap-1.5 mt-1">
                      <span className="text-xs text-stone-500">Pilih target klik:</span>
                      <button
                        type="button"
                        onClick={() => updateActiveWall({ activeMixSlot: 'outer' })}
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                          activeWall.activeMixSlot === 'outer'
                            ? 'bg-[#141413] text-[#E8C384] border-[#141413]'
                            : 'bg-[#F8F7F4] text-stone-600 border-stone-200'
                        }`}
                      >
                        1. Bingkai ({activeWall.selectedProduct.kode})
                      </button>
                      <button
                        type="button"
                        onClick={() => updateActiveWall({ activeMixSlot: 'center' })}
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer transition ${
                          activeWall.activeMixSlot === 'center'
                            ? 'bg-[#D4A359] text-stone-950 border-[#D4A359]'
                            : 'bg-[#F8F7F4] text-stone-600 border-stone-200'
                        }`}
                      >
                        2. Tengah ({activeWall.centerProduct?.kode})
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-stone-500 mt-0.5">
                      Klik motif panel di bawah untuk langsung melihat tampilannya di ruangan
                    </p>
                  )}
                </div>

                <div className="relative w-full sm:w-60">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari motif atau kode..."
                    className="w-full min-h-[40px] text-xs bg-[#F8F7F4] border border-stone-200 rounded-xl pl-3 pr-8 py-2 focus:outline-none focus:border-[#D4A359] focus:bg-white transition"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 text-xs cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tab Kategori */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-4 scrollbar-none">
                {categories.map((cat) => {
                  const active = activeCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setActiveCategory(cat)}
                      className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                        active
                          ? 'bg-[#141413] text-[#E8C384] shadow-2xs'
                          : 'bg-[#F4F2ED] text-stone-600 hover:bg-stone-200/80'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {/* Grid Kartu Produk */}
              {filteredProducts.length === 0 ? (
                <div className="text-center py-10 text-xs text-stone-400">
                  Tidak ada produk yang cocok dengan pencarian &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {filteredProducts.map((product) => {
                    const isOuterSelected =
                      activeWall.selectedProduct.kode === product.kode;
                    const isCenterSelected =
                      activeWall.isMixMode &&
                      activeWall.centerProduct?.kode === product.kode;
                    const isHighlighted = isOuterSelected || isCenterSelected;

                    return (
                      <button
                        key={product.kode}
                        type="button"
                        onClick={() => handleSelectCatalogProduct(product)}
                        className={`group text-left rounded-2xl overflow-hidden border transition-all cursor-pointer flex flex-col bg-white ${
                          isHighlighted
                            ? 'border-[#D4A359] ring-2 ring-[#D4A359]/45 shadow-md'
                            : 'border-stone-200/90 hover:border-stone-400 hover:shadow-sm'
                        }`}
                      >
                        <div className="aspect-[1/1] w-full bg-stone-200 relative overflow-hidden">
                          <img
                            src={product.gambar2D}
                            alt={product.nama}
                            loading="lazy"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />

                          <div className="absolute top-2 left-2 flex flex-wrap gap-1">
                            {!activeWall.isMixMode && isOuterSelected && (
                              <span className="bg-[#141413]/90 text-[#E8C384] text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-xs backdrop-blur-xs">
                                Dipilih
                              </span>
                            )}
                            {activeWall.isMixMode && isOuterSelected && (
                              <span className="bg-[#141413]/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-xs backdrop-blur-xs">
                                Bingkai
                              </span>
                            )}
                            {activeWall.isMixMode && isCenterSelected && (
                              <span className="bg-[#D4A359] text-stone-950 text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-xs">
                                Tengah
                              </span>
                            )}
                          </div>

                          <span className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] font-mono px-1.5 py-0.5 rounded-md backdrop-blur-xs">
                            {product.dimensi.lebar_cm}×{product.dimensi.tinggi_cm}
                          </span>
                        </div>

                        <div className="p-2.5 flex-1 flex flex-col justify-between">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
                              {product.kategori}
                            </p>
                            <h3 className="text-xs font-bold text-stone-900 line-clamp-1 mt-0.5">
                              {product.motif}
                            </h3>
                            <p className="text-[10px] text-stone-400 line-clamp-1">
                              Kode {product.kode}
                            </p>
                          </div>

                          <div className="mt-2 pt-1.5 border-t border-stone-100 flex items-baseline justify-between">
                            <span className="text-xs font-extrabold text-stone-900">
                              {formatRupiah(product.harga)}
                            </span>
                            <span className="text-[10px] text-stone-400">
                              /{product.satuan}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </main>

          {/* ── FLOATING ACTION PILL DI BAWAH LAYAR (PEMICU LACI KALKULATOR RAB) ── */}
          {!isCalcDrawerOpen && activeWallSummary && (
            <div className="fixed bottom-4 inset-x-0 z-30 px-3 sm:px-6 pointer-events-none flex justify-center">
              <button
                type="button"
                onClick={() => setIsCalcDrawerOpen(true)}
                className="pointer-events-auto w-full max-w-lg bg-[#141413]/95 hover:bg-[#141413] text-white backdrop-blur-md border border-stone-700/90 shadow-[0_14px_34px_-6px_rgba(20,20,19,0.65)] rounded-2xl px-4 py-2.5 flex items-center justify-between gap-3 transition-transform hover:-translate-y-0.5 cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-stone-400">
                    <span>
                      Bidang {activeWall.lebar || 0}m × {activeWall.tinggi || 0}m
                    </span>
                    <span>·</span>
                    <span className="text-stone-300 font-medium truncate">
                      {activeWallSummary.items
                        .map((i) => `${i.qty} ${i.satuan}`)
                        .join(' + ')}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-extrabold text-[#E8C384] leading-tight mt-0.5">
                    {formatRupiah(activeWallSummary.totalBiaya)}{' '}
                    <span className="text-[10px] font-normal text-stone-400">
                      (est. bahan)
                    </span>
                  </p>
                </div>

                <span className="px-3.5 py-2 rounded-xl bg-[#D4A359] text-stone-950 font-bold text-xs shrink-0 flex items-center gap-1.5 shadow-xs">
                  <span>Atur Ukuran & RAB</span>
                  <span>▲</span>
                </span>
              </button>
            </div>
          )}

          {/* ── LACI SLIDE-OVER KALKULATOR RAB (TERTUTUP DEFAULT) ── */}
          {isCalcDrawerOpen && (
            <div className="fixed inset-0 z-50 flex justify-end">
              <div
                onClick={() => setIsCalcDrawerOpen(false)}
                className="fixed inset-0 bg-stone-950/60 backdrop-blur-[2px] transition-opacity cursor-pointer"
              />

              <div className="relative z-10 w-full max-w-lg bg-[#F8F7F4] h-full shadow-2xl border-l border-stone-300 flex flex-col overflow-hidden">
                <div className="px-4 py-3 bg-[#141413] text-white flex items-center justify-between gap-2 shrink-0 border-b border-stone-800">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D4A359] shrink-0" />
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-white truncate">
                        Kalkulator Ukuran & RAB
                      </h2>
                      <p className="text-[11px] text-stone-400 truncate">
                        {activeWall.name?.trim() ||
                          `Dinding ${activeWallIndex >= 0 ? activeWallIndex + 1 : 1}`}{' '}
                        ({activeWall.lebar || 0}m × {activeWall.tinggi || 0}m)
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCalcDrawerOpen(false)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-bold transition cursor-pointer flex items-center gap-1.5 shrink-0"
                  >
                    <span>Tutup</span>
                    <span>✕</span>
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3 sm:p-4 pb-8">
                  <Calculator
                    walls={walls}
                    activeWallId={activeWall.id}
                    onSelectWallTab={(id) => setActiveTabId(id)}
                    activeProduct={activeWall.selectedProduct}
                    lebar={activeWall.lebar}
                    tinggi={activeWall.tinggi}
                    onLebarChange={(val) => updateActiveWall({ lebar: val })}
                    onTinggiChange={(val) => updateActiveWall({ tinggi: val })}
                    openings={activeWall.openings}
                    onAddOpening={handleAddOpening}
                    onUpdateOpening={handleUpdateOpening}
                    onRemoveOpening={handleRemoveOpening}
                    isMixMode={activeWall.isMixMode}
                    onToggleMixMode={(val) => updateActiveWall({ isMixMode: val })}
                    mixPattern={activeWall.mixPattern}
                    onMixPatternChange={(val) => updateActiveWall({ mixPattern: val })}
                    activeMixSlot={activeWall.activeMixSlot}
                    onActiveMixSlotChange={(val) =>
                      updateActiveWall({ activeMixSlot: val })
                    }
                    centerProduct={activeWall.centerProduct}
                    onSwapMixProducts={handleSwapMixProducts}
                    centerWidth={activeWall.centerWidth}
                    onCenterWidthChange={(val) =>
                      updateActiveWall({ centerWidth: val })
                    }
                    centerHeight={activeWall.centerHeight}
                    onCenterHeightChange={(val) =>
                      updateActiveWall({ centerHeight: val })
                    }
                    useListH={activeWall.useListH}
                    onToggleListH={(val) => updateActiveWall({ useListH: val })}
                    listHColor={activeWall.listHColor}
                    onListHColorChange={(val) => updateActiveWall({ listHColor: val })}
                    listHQty={activeWall.listHQty}
                    onListHQtyChange={(val) => updateActiveWall({ listHQty: val })}
                    useListLWpc={activeWall.useListLWpc}
                    onToggleListLWpc={(val) => updateActiveWall({ useListLWpc: val })}
                    listLWpcQty={activeWall.listLWpcQty}
                    onListLWpcQtyChange={(val) =>
                      updateActiveWall({ listLWpcQty: val })
                    }
                  />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}