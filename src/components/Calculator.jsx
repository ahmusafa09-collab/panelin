import { useState, useEffect, useMemo } from 'react';

const formatRupiah = (angka) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(Number(angka) || 0));

const getTarifPasang = (tipe) => {
  if (tipe === 'WPC') return 25000;
  if (tipe === 'Wallboard' || tipe === 'RFP') return 30000;
  if (tipe === 'UVMarble' || tipe === 'UVMarbleGold') return 125000;
  return 0;
};

const hitungKebutuhan = (produk, targetLebarM, targetTinggiM, areaPengurangM2 = 0) => {
  if (!produk || targetLebarM <= 0 || targetTinggiM <= 0) {
    return { jumlah: 0, totalHarga: 0, totalPasang: 0 };
  }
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

  const jumlah = Math.max(jumlahKotor - penguranganUnit, 0);
  const totalHarga = jumlah * produk.harga;
  const totalPasang = jumlah * getTarifPasang(produk.tipe);

  return { jumlah, totalHarga, totalPasang };
};

const calculateWallDetail = (w) => {
  const prod = w.selectedProduct;
  if (!prod) {
    return {
      lebarValid: 0,
      tinggiValid: 0,
      luasKotor: 0,
      luasBukaan: 0,
      luasBersih: 0,
      activeMix: false,
      isFrameMode: false,
      effectiveCenterW: 0,
      effectiveCenterH: 0,
      hasilTunggal: { jumlah: 0, totalHarga: 0, totalPasang: 0 },
      hasilOuter: { jumlah: 0, totalHarga: 0, totalPasang: 0 },
      hasilCenter: { jumlah: 0, totalHarga: 0, totalPasang: 0 },
      items: [],
      qtyListH: 0,
      totalListH: 0,
      qtyListL: 0,
      totalListL: 0,
      totalLembarUvMarble: 0,
      totalBahanPanel: 0,
      totalAksesoris: 0,
      totalJasaPasang: 0,
    };
  }

  const lebarValid = Number(w.lebar) > 0 ? Number(w.lebar) : 0;
  const tinggiValid = Number(w.tinggi) > 0 ? Number(w.tinggi) : 0;
  const luasKotor = lebarValid * tinggiValid;

  const luasBukaan = (w.openings || []).reduce((acc, item) => {
    const ow = Math.max(Number(item.lebar) || 0, 0);
    const oh = Math.max(Number(item.tinggi) || 0, 0);
    return acc + ow * oh;
  }, 0);

  const luasBersih = Math.max(luasKotor - luasBukaan, 0);

  const activeMix =
    Boolean(w.isMixMode) && Boolean(w.centerProduct) && lebarValid > 0 && tinggiValid > 0;
  const isFrameMode = activeMix && w.mixPattern === 'frame';

  const effectiveCenterW = activeMix
    ? Math.min(Math.max(Number(w.centerWidth) || 0, 0.1), lebarValid)
    : 0;
  const effectiveCenterH = isFrameMode
    ? Math.min(Math.max(Number(w.centerHeight) || 0, 0.1), tinggiValid)
    : tinggiValid;

  const sideWidth = activeMix ? Math.max((lebarValid - effectiveCenterW) / 2, 0) : 0;
  const topBottomHeight = isFrameMode
    ? Math.max((tinggiValid - effectiveCenterH) / 2, 0)
    : 0;

  const hasilTunggal = hitungKebutuhan(prod, lebarValid, tinggiValid, luasBukaan);

  const hasilCenter = activeMix
    ? hitungKebutuhan(w.centerProduct, effectiveCenterW, effectiveCenterH, 0)
    : { jumlah: 0, totalHarga: 0, totalPasang: 0 };

  const hasilOuter = (() => {
    if (!activeMix) return { jumlah: 0, totalHarga: 0, totalPasang: 0 };
    const kiri = hitungKebutuhan(prod, sideWidth, tinggiValid, 0);
    const kanan = hitungKebutuhan(prod, sideWidth, tinggiValid, 0);
    let totalKotor = kiri.jumlah + kanan.jumlah;

    if (isFrameMode) {
      const atas = hitungKebutuhan(prod, effectiveCenterW, topBottomHeight, 0);
      const bawah = hitungKebutuhan(prod, effectiveCenterW, topBottomHeight, 0);
      totalKotor += atas.jumlah + bawah.jumlah;
    }

    const luasPerUnit =
      (prod.dimensi.lebar_cm / 100) * (prod.dimensi.tinggi_cm / 100);
    const pengurangan =
      luasBukaan > 0 && luasPerUnit > 0 ? Math.floor(luasBukaan / luasPerUnit) : 0;
    const jumlah = Math.max(totalKotor - pengurangan, 0);
    return {
      jumlah,
      totalHarga: jumlah * prod.harga,
      totalPasang: jumlah * getTarifPasang(prod.tipe),
    };
  })();

  const items = [];
  if (activeMix) {
    if (hasilOuter.jumlah > 0) {
      items.push({
        kode: prod.kode,
        motif: prod.motif,
        kategori: prod.kategori,
        tipe: prod.tipe,
        satuan: prod.satuan,
        harga: prod.harga,
        qty: hasilOuter.jumlah,
        subtotal: hasilOuter.totalHarga,
        pasang: hasilOuter.totalPasang,
      });
    }
    if (hasilCenter.jumlah > 0) {
      items.push({
        kode: w.centerProduct.kode,
        motif: w.centerProduct.motif,
        kategori: w.centerProduct.kategori,
        tipe: w.centerProduct.tipe,
        satuan: w.centerProduct.satuan,
        harga: w.centerProduct.harga,
        qty: hasilCenter.jumlah,
        subtotal: hasilCenter.totalHarga,
        pasang: hasilCenter.totalPasang,
      });
    }
  } else if (hasilTunggal.jumlah > 0) {
    items.push({
      kode: prod.kode,
      motif: prod.motif,
      kategori: prod.kategori,
      tipe: prod.tipe,
      satuan: prod.satuan,
      harga: prod.harga,
      qty: hasilTunggal.jumlah,
      subtotal: hasilTunggal.totalHarga,
      pasang: hasilTunggal.totalPasang,
    });
  }

  const hasWpc =
    prod.tipe === 'WPC' || (activeMix && w.centerProduct?.tipe === 'WPC');
  const hasNonWpc =
    prod.tipe !== 'WPC' || (activeMix && w.centerProduct?.tipe !== 'WPC');

  const qtyListH = hasNonWpc && w.useListH ? Math.max(Number(w.listHQty) || 0, 0) : 0;
  const totalListH = qtyListH * 50000;

  const qtyListL = hasWpc && w.useListLWpc ? Math.max(Number(w.listLWpcQty) || 0, 0) : 0;
  const totalListL = qtyListL * 40000;

  const isUv = (p) => p?.tipe === 'UVMarble' || p?.tipe === 'UVMarbleGold';
  let totalLembarUvMarble = 0;
  if (!activeMix) {
    if (isUv(prod)) totalLembarUvMarble += hasilTunggal.jumlah;
  } else {
    if (isUv(prod)) totalLembarUvMarble += hasilOuter.jumlah;
    if (isUv(w.centerProduct)) totalLembarUvMarble += hasilCenter.jumlah;
  }

  const totalBahanPanel = activeMix
    ? hasilOuter.totalHarga + hasilCenter.totalHarga
    : hasilTunggal.totalHarga;
  const totalAksesoris = totalListH + totalListL;
  const totalJasaPasang = activeMix
    ? hasilOuter.totalPasang + hasilCenter.totalPasang
    : hasilTunggal.totalPasang;

  return {
    lebarValid,
    tinggiValid,
    luasKotor,
    luasBukaan,
    luasBersih,
    activeMix,
    isFrameMode,
    effectiveCenterW,
    effectiveCenterH,
    hasilTunggal,
    hasilOuter,
    hasilCenter,
    items,
    qtyListH,
    totalListH,
    qtyListL,
    totalListL,
    totalLembarUvMarble,
    totalBahanPanel,
    totalAksesoris,
    totalJasaPasang,
  };
};

export default function Calculator({
  walls = [],
  activeWallId = null,
  onSelectWallTab = () => {},
  activeProduct,
  lebar,
  tinggi,
  onLebarChange,
  onTinggiChange,
  openings = [],
  onAddOpening,
  onUpdateOpening,
  onRemoveOpening,
  isMixMode,
  onToggleMixMode,
  mixPattern,
  onMixPatternChange,
  activeMixSlot,
  onActiveMixSlotChange,
  centerProduct,
  onSwapMixProducts,
  centerWidth,
  onCenterWidthChange,
  centerHeight,
  onCenterHeightChange,
  useListH,
  onToggleListH,
  listHColor,
  onListHColorChange,
  listHQty,
  onListHQtyChange,
  useListLWpc,
  onToggleListLWpc,
  listLWpcQty,
  onListLWpcQtyChange,
}) {
  if (!activeProduct) return null;

  const [includeInstall, setIncludeInstall] = useState(false);
  const [summaryScope, setSummaryScope] = useState('all');
  const [openSectionOpenings, setOpenSectionOpenings] = useState(openings.length > 0);
  const [openSectionTrim, setOpenSectionTrim] = useState(
    Boolean(useListH || useListLWpc)
  );

  useEffect(() => {
    if (openings.length > 0) setOpenSectionOpenings(true);
  }, [openings.length]);

  useEffect(() => {
    if (useListH || useListLWpc) setOpenSectionTrim(true);
  }, [useListH, useListLWpc]);

  const hasMultipleWalls = walls.length > 1;
  const isCombinedScope = hasMultipleWalls && summaryScope === 'all';

  const lebarValid = Number(lebar) > 0 ? Number(lebar) : 0;
  const tinggiValid = Number(tinggi) > 0 ? Number(tinggi) : 0;

  const activeMix = isMixMode && centerProduct && lebarValid > 0 && tinggiValid > 0;
  const isFrameMode = activeMix && mixPattern === 'frame';

  const effectiveCenterW = activeMix
    ? Math.min(Math.max(Number(centerWidth) || 0, 0.1), lebarValid)
    : 0;
  const effectiveCenterH = isFrameMode
    ? Math.min(Math.max(Number(centerHeight) || 0, 0.1), tinggiValid)
    : tinggiValid;

  const sideWidth = activeMix ? Math.max((lebarValid - effectiveCenterW) / 2, 0) : 0;

  const hasWpc =
    activeProduct.tipe === 'WPC' || (activeMix && centerProduct?.tipe === 'WPC');
  const hasNonWpc =
    activeProduct.tipe !== 'WPC' || (activeMix && centerProduct?.tipe !== 'WPC');

  const butuhSambunganAtas = tinggiValid > 2.901;
  const saranQtyListH = (() => {
    let panjangMeter = 0;
    if (butuhSambunganAtas) panjangMeter += lebarValid;
    if (activeMix) {
      panjangMeter += isFrameMode
        ? 2 * (effectiveCenterW + effectiveCenterH)
        : 2 * tinggiValid;
    }
    if (panjangMeter === 0) panjangMeter = tinggiValid;
    return Math.max(Math.ceil(panjangMeter / 2.9), 1);
  })();

  const saranQtyListLWpc = Math.max(Math.ceil((tinggiValid * 2) / 2.9), 1);

  useEffect(() => {
    onListHQtyChange(saranQtyListH);
  }, [saranQtyListH]);

  useEffect(() => {
    onListLWpcQtyChange(saranQtyListLWpc);
  }, [saranQtyListLWpc]);

  useEffect(() => {
    if (!hasWpc) onToggleListLWpc(false);
    if (!hasNonWpc) onToggleListH(false);
  }, [hasWpc, hasNonWpc]);

  const currentCalc = useMemo(
    () =>
      calculateWallDetail({
        selectedProduct: activeProduct,
        lebar,
        tinggi,
        openings,
        isMixMode,
        mixPattern,
        centerProduct,
        centerWidth,
        centerHeight,
        useListH,
        listHColor,
        listHQty,
        useListLWpc,
        listLWpcQty,
      }),
    [
      activeProduct,
      lebar,
      tinggi,
      openings,
      isMixMode,
      mixPattern,
      centerProduct,
      centerWidth,
      centerHeight,
      useListH,
      listHColor,
      listHQty,
      useListLWpc,
      listLWpcQty,
    ]
  );

  const combinedCalc = useMemo(() => {
    if (!hasMultipleWalls) return null;

    const wallDetails = walls.map((w, idx) => {
      const calc =
        w.id === activeWallId ? currentCalc : calculateWallDetail(w);
      return {
        id: w.id,
        label: w.name?.trim() || `Dinding ${idx + 1}`,
        lebar: calc.lebarValid,
        tinggi: calc.tinggiValid,
        luasBersih: calc.luasBersih,
        listHColor: w.listHColor || 'Gold',
        calc,
      };
    });

    const mergedMap = {};
    let totalLuasKotor = 0;
    let totalLuasBukaan = 0;
    let totalLuasBersih = 0;
    let totalQtyListH = 0;
    let totalHargaListH = 0;
    let totalQtyListL = 0;
    let totalHargaListL = 0;
    let totalLembarUvMarble = 0;
    let totalBahanPanel = 0;
    let totalAksesoris = 0;
    let totalJasaPasang = 0;

    wallDetails.forEach(({ calc }) => {
      totalLuasKotor += calc.luasKotor;
      totalLuasBukaan += calc.luasBukaan;
      totalLuasBersih += calc.luasBersih;
      totalQtyListH += calc.qtyListH;
      totalHargaListH += calc.totalListH;
      totalQtyListL += calc.qtyListL;
      totalHargaListL += calc.totalListL;
      totalLembarUvMarble += calc.totalLembarUvMarble;
      totalBahanPanel += calc.totalBahanPanel;
      totalAksesoris += calc.totalAksesoris;
      totalJasaPasang += calc.totalJasaPasang;

      calc.items.forEach((it) => {
        if (!mergedMap[it.kode]) {
          mergedMap[it.kode] = { ...it };
        } else {
          mergedMap[it.kode].qty += it.qty;
          mergedMap[it.kode].subtotal += it.subtotal;
          mergedMap[it.kode].pasang += it.pasang;
        }
      });
    });

    return {
      wallDetails,
      mergedItems: Object.values(mergedMap),
      totalLuasKotor,
      totalLuasBukaan,
      totalLuasBersih,
      totalQtyListH,
      totalHargaListH,
      totalQtyListL,
      totalHargaListL,
      totalLembarUvMarble,
      totalBahanPanel,
      totalAksesoris,
      totalJasaPasang,
    };
  }, [hasMultipleWalls, walls, activeWallId, currentCalc]);

  const displayTotalBahan = isCombinedScope
    ? combinedCalc.totalBahanPanel
    : currentCalc.totalBahanPanel;
  const displayTotalAksesoris = isCombinedScope
    ? combinedCalc.totalAksesoris
    : currentCalc.totalAksesoris;
  const displayTotalJasa = includeInstall
    ? isCombinedScope
      ? combinedCalc.totalJasaPasang
      : currentCalc.totalJasaPasang
    : 0;
  const displayUvMarble = isCombinedScope
    ? combinedCalc.totalLembarUvMarble
    : currentCalc.totalLembarUvMarble;
  const grandTotal = displayTotalBahan + displayTotalAksesoris + displayTotalJasa;

  const activeWallIndex = walls.findIndex((w) => w.id === activeWallId);
  const activeWallLabel =
    (activeWallIndex >= 0 && walls[activeWallIndex]?.name?.trim()) ||
    `Dinding ${activeWallIndex >= 0 ? activeWallIndex + 1 : 1}`;

  const handleShareWhatsApp = () => {
    if (isCombinedScope && combinedCalc) {
      const daftarDindingText = combinedCalc.wallDetails
        .map((wd, i) => {
          const itemStr = wd.calc.items
            .map((it) => `${it.motif} (${it.kode}) ${it.qty} ${it.satuan}`)
            .join(' + ');
          return `${i + 1}. *${wd.label}* (${wd.lebar}m × ${wd.tinggi}m · ${wd.luasBersih.toFixed(
            2
          )} m²)\n   └ ${itemStr}`;
        })
        .join('\n');

      const rekapBahanText = combinedCalc.mergedItems
        .map(
          (it) =>
            `• ${it.motif} (${it.kode}): *${it.qty} ${it.satuan}* = ${formatRupiah(
              it.subtotal
            )}`
        )
        .join('\n');

      let aksesorisText = '';
      if (combinedCalc.totalQtyListH > 0 || combinedCalc.totalQtyListL > 0) {
        aksesorisText += `\n*Aksesoris List Gabungan:*\n`;
        if (combinedCalc.totalQtyListH > 0) {
          aksesorisText += `• List Transisi / H: ${combinedCalc.totalQtyListH} batang (${formatRupiah(
            combinedCalc.totalHargaListH
          )})\n`;
        }
        if (combinedCalc.totalQtyListL > 0) {
          aksesorisText += `• List L / Siku WPC: ${combinedCalc.totalQtyListL} batang (${formatRupiah(
            combinedCalc.totalHargaListL
          )})\n`;
        }
      }

      let layananText = '';
      if (includeInstall) {
        layananText =
          `\n*Layanan Pemasangan Toko (${walls.length} Dinding):*\n` +
          `• Ongkos Pasang: ${formatRupiah(displayTotalJasa)}\n` +
          `• Lem Kuning & Sealant: *GRATIS (Fasilitas Jasa Pasang Toko)*\n`;
      } else if (displayUvMarble > 0) {
        const estLem = displayUvMarble * 90000;
        layananText =
          `\n*Catatan Perekat UV Marble (Beli Bahan Saja):*\n` +
          `• Estimasi *Lem Kuning*: ${displayUvMarble} botol @ Rp 90.000 = ${formatRupiah(
            estLem
          )}.\n` +
          `• _Gratis Lem Kuning & Sealant jika memakai jasa pasang toko._\n`;
      } else {
        layananText = `\n_(Pembelian bahan saja — belum termasuk ongkos pasang)_\n`;
      }

      const pesanGabungan =
        `*ESTIMASI GABUNGAN (${walls.length} SISI DINDING) — PANELIN*\n` +
        `Total Luas Pasang: *${combinedCalc.totalLuasBersih.toFixed(2)} m²*\n\n` +
        `*Rincian Per Sisi Dinding:*\n` +
        `${daftarDindingText}\n\n` +
        `*Rekap Total Kebutuhan Bahan:*\n` +
        `${rekapBahanText}\n` +
        aksesorisText +
        layananText +
        `\n*GRAND TOTAL ESTIMASI: ${formatRupiah(grandTotal)}*`;

      window.open(`https://wa.me/?text=${encodeURIComponent(pesanGabungan)}`, '_blank');
      return;
    }

    const infoBukaan =
      openings.length > 0
        ? `• Bukaan (${openings
            .map((o) => `${o.nama} ${o.lebar}×${o.tinggi}m`)
            .join(', ')}): -${currentCalc.luasBukaan.toFixed(2)} m²\n` +
          `• Luas Bersih Dinding: ${currentCalc.luasBersih.toFixed(2)} m²\n`
        : '';

    let detailMaterial = '';
    if (currentCalc.activeMix) {
      detailMaterial =
        `• Pola Desain: ${
          currentCalc.isFrameMode ? 'Bingkai 4 Sisi (Frame)' : 'Sayap Kiri-Kanan'
        }\n` +
        `• Bingkai Luar: ${activeProduct.motif} (${activeProduct.kode}) — ${currentCalc.hasilOuter.jumlah} ${activeProduct.satuan} (${formatRupiah(
          currentCalc.hasilOuter.totalHarga
        )})\n` +
        `• Fokus Tengah (${currentCalc.effectiveCenterW}m${
          currentCalc.isFrameMode ? ` × ${currentCalc.effectiveCenterH}m` : ''
        }): ${centerProduct.motif} (${centerProduct.kode}) — ${currentCalc.hasilCenter.jumlah} ${
          centerProduct.satuan
        } (${formatRupiah(currentCalc.hasilCenter.totalHarga)})\n`;
    } else {
      detailMaterial =
        `• Material: ${activeProduct.motif} — ${activeProduct.kategori} (${activeProduct.dimensi.lebar_cm}×${activeProduct.dimensi.tinggi_cm} cm)\n` +
        `• Kebutuhan: ${currentCalc.hasilTunggal.jumlah} ${activeProduct.satuan} (${formatRupiah(
          currentCalc.hasilTunggal.totalHarga
        )})\n`;
    }

    let detailAksesoris = '';
    if (currentCalc.totalListH > 0 || currentCalc.totalListL > 0) {
      detailAksesoris += `\n*Aksesoris List (Panjang 290 cm):*\n`;
      if (currentCalc.totalListH > 0) {
        detailAksesoris += `• List Transisi / H (${listHColor}): ${currentCalc.qtyListH} batang (${formatRupiah(
          currentCalc.totalListH
        )})\n`;
      }
      if (currentCalc.totalListL > 0) {
        detailAksesoris += `• List L / Siku WPC (Senada): ${currentCalc.qtyListL} batang (${formatRupiah(
          currentCalc.totalListL
        )})\n`;
      }
    }

    let detailLayanan = '';
    if (includeInstall) {
      detailLayanan =
        `\n*Layanan Pemasangan Toko:*\n` +
        `• Ongkos Pasang: ${formatRupiah(displayTotalJasa)}\n` +
        `• Lem Kuning & Sealant: *GRATIS (Fasilitas Jasa Pasang Toko)*\n`;
    } else if (displayUvMarble > 0) {
      const estimasiLem = displayUvMarble * 90000;
      detailLayanan =
        `\n*Catatan Rekomendasi Perekat (Beli Bahan Saja):*\n` +
        `• Pemasangan UV Marble membutuhkan *Lem Kuning* (estimasi ${displayUvMarble} botol @ Rp 90.000 = ${formatRupiah(
          estimasiLem
        )}).\n` +
        `• _Tips: Lem Kuning & Sealant GRATIS jika menggunakan jasa pasang toko._\n`;
    } else {
      detailLayanan = `\n_(Pembelian bahan saja — belum termasuk ongkos pasang)_\n`;
    }

    const pesan =
      `*ESTIMASI KEBUTUHAN PANEL — PANELIN*\n` +
      `Area: ${activeWallLabel} (${lebarValid}m × ${tinggiValid}m [${currentCalc.luasKotor.toFixed(
        2
      )} m²])\n` +
      infoBukaan +
      `\n*Rincian Material Utama:*\n` +
      detailMaterial +
      detailAksesoris +
      detailLayanan +
      `\n*ESTIMASI TOTAL: ${formatRupiah(grandTotal)}*`;

    window.open(`https://wa.me/?text=${encodeURIComponent(pesan)}`, '_blank');
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200/80 shadow-[0_4px_20px_-6px_rgba(20,20,19,0.06)] overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-stone-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#F8F7F4]/80">
        <div>
          <h2 className="text-base font-bold text-stone-900">Estimasi & RAB</h2>
          <p className="text-xs text-stone-500">
            Atur desain, ukuran dinding, list, & opsi pasang
          </p>
        </div>

        <div className="grid grid-cols-2 rounded-xl bg-[#EFECE6] p-1 w-full sm:w-auto gap-1 border border-stone-200/70">
          <button
            type="button"
            onClick={() => onToggleMixMode(false)}
            className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              !isMixMode
                ? 'bg-[#141413] text-[#E8C384] shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            <svg
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="4" y="4" width="16" height="16" rx="2" />
            </svg>
            <span>1 Produk</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleMixMode(true)}
            className={`min-h-[42px] px-3.5 py-2 rounded-lg text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
              isMixMode
                ? 'bg-[#D4A359] text-stone-950 shadow-2xs'
                : 'text-stone-700 hover:text-stone-950'
            }`}
          >
            <svg
              className="w-4 h-4 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M9 4v16" />
              <path d="M15 4v16" />
            </svg>
            <span>Mix 2 Produk</span>
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5 flex flex-col gap-5">
        {/* ── BAGIAN 1: PILIHAN MATERIAL ── */}
        {!isMixMode ? (
          <div className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-[#F8F7F4] border border-stone-200/80">
            <img
              src={activeProduct.gambar2D}
              alt={activeProduct.motif}
              className="w-16 h-16 rounded-xl object-cover border border-stone-300 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                {activeProduct.kategori}
              </span>
              <h3 className="text-sm font-bold text-stone-900 truncate">
                {activeProduct.motif}
              </h3>
              <p className="text-xs font-medium text-stone-600 mt-0.5">
                {formatRupiah(activeProduct.harga)}{' '}
                <span className="text-stone-400">
                  / {activeProduct.satuan} · Kode {activeProduct.kode}
                </span>
              </p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-stone-800">
                1. Pilih Slot lalu Klik Motif di Katalog:
              </span>
              <button
                type="button"
                onClick={onSwapMixProducts}
                title="Tukar Posisi Bingkai & Tengah"
                className="min-h-[38px] px-3 py-1.5 text-xs font-bold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-[#D4A359] rounded-xl transition cursor-pointer shrink-0 flex items-center gap-1.5"
              >
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M7 16V4m0 0L3 8m4-4l4 4" />
                  <path d="M17 8v12m0 0l4-4m-4 4l-4-4" />
                </svg>
                <span>Tukar</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onActiveMixSlotChange('outer')}
                className={`min-h-[76px] text-left p-3 rounded-2xl border-2 transition cursor-pointer relative ${
                  activeMixSlot === 'outer'
                    ? 'border-[#D4A359] bg-amber-50/60 shadow-2xs'
                    : 'border-stone-200 bg-[#F8F7F4] hover:border-stone-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-stone-600">
                    Bingkai Luar
                  </span>
                  {activeMixSlot === 'outer' && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#D4A359] text-stone-950">
                      Aktif
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <img
                    src={activeProduct.gambar2D}
                    alt={activeProduct.motif}
                    className="w-11 h-11 rounded-lg object-cover border border-stone-300 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-stone-900 truncate">
                      {activeProduct.motif}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate">
                      {activeProduct.kategori} ({activeProduct.kode})
                    </p>
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onActiveMixSlotChange('center')}
                className={`min-h-[76px] text-left p-3 rounded-2xl border-2 transition cursor-pointer relative ${
                  activeMixSlot === 'center'
                    ? 'border-[#D4A359] bg-amber-50/60 shadow-2xs'
                    : 'border-stone-200 bg-[#F8F7F4] hover:border-stone-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800">
                    Fokus Tengah
                  </span>
                  {activeMixSlot === 'center' && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#D4A359] text-stone-950">
                      Aktif
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5">
                  <img
                    src={centerProduct?.gambar2D}
                    alt={centerProduct?.motif}
                    className="w-11 h-11 rounded-lg object-cover border border-stone-300 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-stone-900 truncate">
                      {centerProduct?.motif}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate">
                      {centerProduct?.kategori} ({centerProduct?.kode})
                    </p>
                  </div>
                </div>
              </button>
            </div>

            <div className="pt-1">
              <span className="text-xs font-bold text-stone-800 block mb-2">
                2. Pilih Bentuk Pola Kombinasi:
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onMixPatternChange('wings')}
                  className={`min-h-[56px] flex items-center gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                    mixPattern === 'wings'
                      ? 'border-[#141413] bg-[#141413] text-white shadow-2xs'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <div className="w-8 h-7 rounded border border-current/30 flex overflow-hidden shrink-0">
                    <div className="w-1/4 h-full bg-current opacity-35" />
                    <div className="w-2/4 h-full bg-[#D4A359]" />
                    <div className="w-1/4 h-full bg-current opacity-35" />
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight">Sayap Kiri-Kanan</p>
                    <p className="text-[10px] opacity-75 mt-0.5">Tengah penuh atas-bawah</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onMixPatternChange('frame')}
                  className={`min-h-[56px] flex items-center gap-2.5 p-3 rounded-xl border text-left transition cursor-pointer ${
                    mixPattern === 'frame'
                      ? 'border-[#141413] bg-[#141413] text-white shadow-2xs'
                      : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                  }`}
                >
                  <div className="w-8 h-7 rounded border border-current/30 p-1 flex items-center justify-center bg-current/15 shrink-0">
                    <div className="w-full h-full bg-[#D4A359] rounded-[2px]" />
                  </div>
                  <div>
                    <p className="text-xs font-bold leading-tight">Bingkai 4 Sisi</p>
                    <p className="text-[10px] opacity-75 mt-0.5">Panel tengah melayang</p>
                  </div>
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#F8F7F4] border border-stone-200/80 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-bold text-stone-800">
                  Lebar Panel Tengah (m)
                </label>
                <div className="flex items-center gap-2">
                  {[1.2, 2.4].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onCenterWidthChange(preset)}
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer transition ${
                        Number(centerWidth) === preset
                          ? 'bg-[#D4A359] text-stone-950 border-[#D4A359]'
                          : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {preset}m
                    </button>
                  ))}
                </div>
              </div>

              <input
                type="number"
                step="0.1"
                min="0.2"
                max={lebarValid || 20}
                value={centerWidth}
                onChange={(e) => onCenterWidthChange(e.target.value)}
                className="w-full min-h-[42px] text-sm font-bold bg-white border border-stone-300 rounded-xl px-3.5 py-2 focus:outline-none focus:border-[#D4A359]"
              />

              {isFrameMode && (
                <div className="pt-1">
                  <label className="text-xs font-bold text-stone-800 block mb-1.5">
                    Tinggi Panel Tengah (m)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.2"
                    max={tinggiValid || 10}
                    value={centerHeight}
                    onChange={(e) => onCenterHeightChange(e.target.value)}
                    className="w-full min-h-[42px] text-sm font-bold bg-white border border-stone-300 rounded-xl px-3.5 py-2 focus:outline-none focus:border-[#D4A359]"
                  />
                </div>
              )}

              <p className="text-xs text-stone-600">
                Sisa Bingkai Kiri & Kanan:{' '}
                <strong className="text-stone-900">{sideWidth.toFixed(2)} m</strong> per sisi
              </p>
            </div>
          </div>
        )}

        {/* ── BAGIAN 2: INPUT DIMENSI DINDING UTAMA ── */}
        <div>
          <span className="text-xs font-bold text-stone-800 block mb-2.5">
            Ukuran Bidang Dinding Utama (Meter)
          </span>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-stone-600 block mb-1.5">
                Lebar Dinding (m)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={lebar}
                onChange={(e) => onLebarChange(e.target.value)}
                className="w-full min-h-[44px] text-sm font-bold bg-[#F8F7F4] border border-stone-300 rounded-xl px-3.5 py-2 focus:outline-none focus:border-[#D4A359] focus:bg-white transition"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-stone-600 block mb-1.5">
                Tinggi Dinding (m)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={tinggi}
                onChange={(e) => onTinggiChange(e.target.value)}
                className="w-full min-h-[44px] text-sm font-bold bg-[#F8F7F4] border border-stone-300 rounded-xl px-3.5 py-2 focus:outline-none focus:border-[#D4A359] focus:bg-white transition"
              />
            </div>
          </div>
        </div>

        {/* ── BAGIAN 3 (ACCORDION): BUKAAN DINDING (PINTU / JENDELA) ── */}
        <div className="rounded-2xl border border-stone-200/90 bg-[#F8F7F4]/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSectionOpenings((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-stone-100/70 transition"
          >
            <div>
              <span className="text-xs font-bold text-stone-800 flex items-center gap-2">
                <span>Bukaan Dinding (Pintu / Jendela)</span>
                {openings.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#141413] text-[#E8C384]">
                    {openings.length} aktif
                  </span>
                )}
              </span>
              <span className="text-[11px] text-stone-500 block mt-0.5">
                Kurangi area pintu atau jendela agar bahan tidak berlebih
              </span>
            </div>
            <span className="text-xs font-bold text-stone-500 shrink-0">
              {openSectionOpenings ? '▲' : '▼'}
            </span>
          </button>

          {openSectionOpenings && (
            <div className="px-4 pb-4 pt-2 border-t border-stone-200/70 flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onAddOpening('Pintu')}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-bold border border-[#D4A359]/60 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>+ Tambah Pintu</span>
                </button>

                <button
                  type="button"
                  onClick={() => onAddOpening('Jendela')}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-950 text-xs font-bold border border-sky-200 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>+ Tambah Jendela</span>
                </button>
              </div>

              {openings.length > 0 && (
                <div className="flex flex-col gap-3">
                  {openings.map((item, idx) => (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-xl bg-white border border-stone-200 flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-[#141413] text-[#E8C384]">
                            #{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={item.nama}
                            onChange={(e) =>
                              onUpdateOpening(item.id, 'nama', e.target.value)
                            }
                            aria-label="Nama bukaan"
                            className="text-sm font-bold text-stone-900 bg-[#F8F7F4] border border-stone-300 rounded-lg px-2.5 py-1 focus:border-[#D4A359] focus:outline-none w-32"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveOpening(item.id)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-xs font-bold cursor-pointer transition"
                        >
                          Hapus
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div>
                          <label className="text-[11px] font-medium text-stone-600 block mb-1">
                            Lebar Bukaan (m)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={item.lebar}
                            onChange={(e) =>
                              onUpdateOpening(item.id, 'lebar', e.target.value)
                            }
                            className="w-full min-h-[40px] bg-[#F8F7F4] border border-stone-300 rounded-xl px-3 py-1.5 font-bold text-stone-900"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-stone-600 block mb-1">
                            Tinggi Bukaan (m)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={item.tinggi}
                            onChange={(e) =>
                              onUpdateOpening(item.id, 'tinggi', e.target.value)
                            }
                            className="w-full min-h-[40px] bg-[#F8F7F4] border border-stone-300 rounded-xl px-3 py-1.5 font-bold text-stone-900"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-stone-600 block mb-1">
                            Jarak dari Kiri (m)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.jarakKiri}
                            onChange={(e) =>
                              onUpdateOpening(item.id, 'jarakKiri', e.target.value)
                            }
                            className="w-full min-h-[40px] bg-[#F8F7F4] border border-stone-300 rounded-xl px-3 py-1.5 font-bold text-stone-900"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-medium text-stone-600 block mb-1">
                            Tinggi dari Lantai (m)
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            value={item.jarakBawah}
                            onChange={(e) =>
                              onUpdateOpening(item.id, 'jarakBawah', e.target.value)
                            }
                            className="w-full min-h-[40px] bg-[#F8F7F4] border border-stone-300 rounded-xl px-3 py-1.5 font-bold text-stone-900"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── BAGIAN 4 (ACCORDION): AKSESORIS LIST PENUTUP SAMBUNGAN / SUDUT ── */}
        <div className="rounded-2xl border border-stone-200/90 bg-[#F8F7F4]/60 overflow-hidden">
          <button
            type="button"
            onClick={() => setOpenSectionTrim((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-stone-100/70 transition"
          >
            <div>
              <span className="text-xs font-bold text-stone-800 flex items-center gap-2">
                <span>Aksesoris List (Sambungan / Siku)</span>
                {(useListH || useListLWpc) && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#D4A359] text-stone-950">
                    Dipakai
                  </span>
                )}
              </span>
              <span className="text-[11px] text-stone-500 block mt-0.5">
                {butuhSambunganAtas
                  ? 'Disarankan: Tinggi dinding > 2,9m membutuhkan list sambungan'
                  : 'List Transisi H (Gold/Rosegold/Hitam) atau List Siku L WPC'}
              </span>
            </div>
            <span className="text-xs font-bold text-stone-500 shrink-0">
              {openSectionTrim ? '▲' : '▼'}
            </span>
          </button>

          {openSectionTrim && (
            <div className="px-4 pb-4 pt-2 border-t border-stone-200/70 flex flex-col gap-3">
              {hasNonWpc && (
                <div
                  className={`p-3.5 rounded-xl border transition-all duration-300 ${
                    useListH
                      ? 'border-[#D4A359] bg-amber-50/50'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-stone-900">
                        List Transisi / List H (290 cm)
                      </p>
                      <p className="text-[11px] text-stone-500">
                        Untuk Wallboard & RFP · Rp 50.000 / batang
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleListH((prev) => !prev)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        useListH
                          ? 'bg-[#141413] text-[#E8C384] border-[#141413]'
                          : 'bg-[#F8F7F4] text-stone-700 border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {useListH ? '✓ Dipakai' : '+ Tambahkan'}
                    </button>
                  </div>

                  {useListH && (
                    <div className="mt-3 pt-3 border-t border-amber-200/70 flex flex-col gap-3">
                      <div>
                        <span className="text-[11px] font-semibold text-stone-700 block mb-1.5">
                          Pilih Warna List:
                        </span>
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { nama: 'Gold', dot: 'bg-amber-400 border-amber-600' },
                            { nama: 'Rosegold', dot: 'bg-rose-300 border-rose-500' },
                            { nama: 'Hitam', dot: 'bg-stone-900 border-stone-950' },
                          ].map((warna) => (
                            <button
                              key={warna.nama}
                              type="button"
                              onClick={() => onListHColorChange(warna.nama)}
                              className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
                                listHColor === warna.nama
                                  ? 'bg-[#141413] text-white border-[#141413]'
                                  : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                              }`}
                            >
                              <span
                                className={`w-3 h-3 rounded-full border ${warna.dot}`}
                              />
                              <span>{warna.nama}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-stone-700">
                          Jumlah (Saran: {saranQtyListH} btg)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onListHQtyChange((q) => Math.max(q - 1, 1))}
                            className="w-9 h-9 rounded-lg bg-white border border-stone-300 font-bold text-stone-800 hover:bg-stone-100 cursor-pointer"
                          >
                            −
                          </button>
                          <span className="w-8 text-center text-sm font-bold text-stone-900">
                            {listHQty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onListHQtyChange((q) => q + 1)}
                            className="w-9 h-9 rounded-lg bg-white border border-stone-300 font-bold text-stone-800 hover:bg-stone-100 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {hasWpc && (
                <div
                  className={`p-3.5 rounded-xl border transition-all duration-300 ${
                    useListLWpc
                      ? 'border-[#D4A359] bg-amber-50/50'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-stone-900">
                        List L / Siku WPC (290 cm)
                      </p>
                      <p className="text-[11px] text-stone-500">
                        Warna senada motif WPC · Rp 40.000 / batang
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleListLWpc((prev) => !prev)}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                        useListLWpc
                          ? 'bg-[#141413] text-[#E8C384] border-[#141413]'
                          : 'bg-[#F8F7F4] text-stone-700 border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      {useListLWpc ? '✓ Dipakai' : '+ Tambahkan'}
                    </button>
                  </div>

                  {useListLWpc && (
                    <div className="mt-3 pt-3 border-t border-amber-200/70 flex items-center justify-between">
                      <span className="text-xs font-medium text-stone-700">
                        Jumlah (Saran tepi: {saranQtyListLWpc} btg)
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onListLWpcQtyChange((q) => Math.max(q - 1, 1))}
                          className="w-9 h-9 rounded-lg bg-white border border-stone-300 font-bold text-stone-800 hover:bg-stone-100 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-8 text-center text-sm font-bold text-stone-900">
                          {listLWpcQty}
                        </span>
                        <button
                          type="button"
                          onClick={() => onListLWpcQtyChange((q) => q + 1)}
                          className="w-9 h-9 rounded-lg bg-white border border-stone-300 font-bold text-stone-800 hover:bg-stone-100 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── BAGIAN 5: OPSI PEMBELIAN ── */}
        <div>
          <span className="text-xs font-bold text-stone-800 block mb-2">
            Opsi Layanan Pemasangan
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setIncludeInstall(false)}
              className={`min-h-[52px] p-3 rounded-xl border text-left transition cursor-pointer ${
                !includeInstall
                  ? 'border-[#141413] bg-[#141413] text-white shadow-2xs'
                  : 'border-stone-200 bg-[#F8F7F4] text-stone-700 hover:bg-stone-100'
              }`}
            >
              <p className="text-xs font-bold">Beli Bahan Saja</p>
              <p className="text-[10px] opacity-75 mt-0.5">Tanpa ongkos tukang</p>
            </button>

            <button
              type="button"
              onClick={() => setIncludeInstall(true)}
              className={`min-h-[52px] p-3 rounded-xl border text-left transition cursor-pointer ${
                includeInstall
                  ? 'border-[#D4A359] bg-[#D4A359] text-stone-950 shadow-2xs'
                  : 'border-stone-200 bg-[#F8F7F4] text-stone-700 hover:bg-stone-100'
              }`}
            >
              <p className="text-xs font-bold">+ Jasa Pasang Toko</p>
              <p className="text-[10px] opacity-85 mt-0.5">
                Gratis lem kuning & sealant
              </p>
            </button>
          </div>
        </div>

        {/* ── BAGIAN 6: BLOK TERPADU RINCIAN KEBUTUHAN & TOTAL RAB ── */}
        <div className="rounded-2xl bg-[#141413] text-stone-100 p-4 sm:p-5 flex flex-col gap-3.5 shadow-inner border border-stone-800">
          {hasMultipleWalls && (
            <div className="grid grid-cols-2 rounded-xl bg-stone-900 p-1 border border-stone-800 gap-1">
              <button
                type="button"
                onClick={() => setSummaryScope('all')}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                  isCombinedScope
                    ? 'bg-emerald-500 text-stone-950 shadow-2xs'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                Semua Dinding ({walls.length})
              </button>
              <button
                type="button"
                onClick={() => setSummaryScope('current')}
                className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer truncate ${
                  !isCombinedScope
                    ? 'bg-[#D4A359] text-stone-950 shadow-2xs'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                {activeWallLabel} Saja
              </button>
            </div>
          )}

          <div className="flex items-start justify-between gap-2 border-b border-stone-800 pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#E8C384] block">
                {isCombinedScope
                  ? `Rincian Gabungan (${walls.length} Sisi Dinding)`
                  : `Rincian Kebutuhan & Biaya (${activeWallLabel})`}
              </span>
              <p className="text-xs font-semibold text-stone-200 mt-0.5">
                {isCombinedScope ? (
                  <>
                    Total Luas Pasang{' '}
                    <span className="text-[#E8C384] font-mono">
                      {combinedCalc.totalLuasBersih.toFixed(2)} m²
                    </span>
                  </>
                ) : (
                  <>
                    Bidang {lebarValid}m × {tinggiValid}m · Luas Pasang{' '}
                    <span className="text-[#E8C384] font-mono">
                      {currentCalc.luasBersih.toFixed(2)} m²
                    </span>
                  </>
                )}
              </p>
            </div>

            {!isCombinedScope && openings.length > 0 && (
              <span className="text-[10px] px-2 py-1 rounded-lg bg-stone-900 border border-stone-800 text-stone-400 shrink-0">
                −{currentCalc.luasBukaan.toFixed(2)} m² bukaan
              </span>
            )}
          </div>

          {isCombinedScope && combinedCalc && (
            <div className="flex flex-wrap gap-1.5 pb-1">
              {combinedCalc.wallDetails.map((wd) => {
                const isActive = wd.id === activeWallId;
                return (
                  <button
                    key={wd.id}
                    type="button"
                    onClick={() => onSelectWallTab(wd.id)}
                    title="Klik untuk pindah & edit dinding ini"
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-medium border transition cursor-pointer flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-stone-800 border-[#D4A359]/60 text-[#E8C384]'
                        : 'bg-stone-900/90 border-stone-800 text-stone-300 hover:border-stone-600'
                    }`}
                  >
                    <span className="font-bold">{wd.label}:</span>
                    <span className="font-mono text-stone-400">
                      {wd.lebar}×{wd.tinggi}m
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="divide-y divide-stone-800/80 text-xs">
            {isCombinedScope && combinedCalc ? (
              <>
                {combinedCalc.mergedItems.map((item) => (
                  <div
                    key={item.kode}
                    className="py-2.5 first:pt-0 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {item.motif}{' '}
                        <span className="font-normal text-stone-400">
                          ({item.kategori} · {item.kode})
                        </span>
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {item.qty} {item.satuan} × {formatRupiah(item.harga)}
                      </p>
                    </div>
                    <span className="font-bold text-[#E8C384] shrink-0">
                      {formatRupiah(item.subtotal)}
                    </span>
                  </div>
                ))}

                {combinedCalc.totalQtyListH > 0 && (
                  <div className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-stone-200">
                        List Transisi H (Total Gabungan)
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {combinedCalc.totalQtyListH} batang × Rp 50.000
                      </p>
                    </div>
                    <span className="font-semibold text-[#E8C384] shrink-0">
                      {formatRupiah(combinedCalc.totalHargaListH)}
                    </span>
                  </div>
                )}

                {combinedCalc.totalQtyListL > 0 && (
                  <div className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-stone-200">
                        List Siku L WPC (Total Gabungan)
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {combinedCalc.totalQtyListL} batang × Rp 40.000
                      </p>
                    </div>
                    <span className="font-semibold text-[#E8C384] shrink-0">
                      {formatRupiah(combinedCalc.totalHargaListL)}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                {currentCalc.activeMix ? (
                  <>
                    <div className="py-2.5 first:pt-0 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">
                          {activeProduct.motif}{' '}
                          <span className="font-normal text-stone-400">
                            (Bingkai · {activeProduct.kode})
                          </span>
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {currentCalc.hasilOuter.jumlah} {activeProduct.satuan} ×{' '}
                          {formatRupiah(activeProduct.harga)}
                        </p>
                      </div>
                      <span className="font-bold text-[#E8C384] shrink-0">
                        {formatRupiah(currentCalc.hasilOuter.totalHarga)}
                      </span>
                    </div>

                    <div className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-white truncate">
                          {centerProduct.motif}{' '}
                          <span className="font-normal text-stone-400">
                            (Tengah · {centerProduct.kode})
                          </span>
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {currentCalc.hasilCenter.jumlah} {centerProduct.satuan} ×{' '}
                          {formatRupiah(centerProduct.harga)}
                        </p>
                      </div>
                      <span className="font-bold text-[#E8C384] shrink-0">
                        {formatRupiah(currentCalc.hasilCenter.totalHarga)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="py-2.5 first:pt-0 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-white truncate">
                        {activeProduct.motif}{' '}
                        <span className="font-normal text-stone-400">
                          ({activeProduct.kategori} · {activeProduct.kode})
                        </span>
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {currentCalc.hasilTunggal.jumlah} {activeProduct.satuan} ×{' '}
                        {formatRupiah(activeProduct.harga)}
                        {butuhSambunganAtas
                          ? ' · Termasuk potongan sambungan >2,9m'
                          : ''}
                      </p>
                    </div>
                    <span className="font-bold text-white shrink-0">
                      {formatRupiah(currentCalc.hasilTunggal.totalHarga)}
                    </span>
                  </div>
                )}

                {currentCalc.totalListH > 0 && (
                  <div className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-stone-200">
                        List Transisi H — {listHColor}
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {currentCalc.qtyListH} batang × Rp 50.000
                      </p>
                    </div>
                    <span className="font-semibold text-[#E8C384] shrink-0">
                      {formatRupiah(currentCalc.totalListH)}
                    </span>
                  </div>
                )}

                {currentCalc.totalListL > 0 && (
                  <div className="py-2.5 flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-stone-200">
                        List Siku L WPC (Warna Senada)
                      </p>
                      <p className="text-[11px] text-stone-400 mt-0.5">
                        {currentCalc.qtyListL} batang × Rp 40.000
                      </p>
                    </div>
                    <span className="font-semibold text-[#E8C384] shrink-0">
                      {formatRupiah(currentCalc.totalListL)}
                    </span>
                  </div>
                )}
              </>
            )}

            {includeInstall && (
              <div className="py-2.5 flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-stone-200">
                    Jasa Pemasangan Toko
                    {isCombinedScope ? ` (${walls.length} Dinding)` : ''}
                  </p>
                  <p className="text-[11px] text-emerald-400 mt-0.5">
                    ✓ Gratis Lem Kuning & Sealant
                  </p>
                </div>
                <span className="font-semibold text-[#E8C384] shrink-0">
                  {formatRupiah(displayTotalJasa)}
                </span>
              </div>
            )}
          </div>

          {!includeInstall && displayUvMarble > 0 && (
            <div className="p-3 rounded-xl bg-[#D4A359]/10 border border-[#D4A359]/30 text-[11px] text-amber-200 leading-relaxed">
              <strong className="text-[#E8C384] block mb-0.5">
                Info Perekat UV Marble (Beli Bahan Saja):
              </strong>
              Disarankan memakai <strong>Lem Kuning</strong> (±
              {displayUvMarble} botol @ Rp 90.000 ={' '}
              <strong>{formatRupiah(displayUvMarble * 90000)}</strong>).{' '}
              <span className="text-emerald-300">
                Gratis jika memakai jasa pasang toko.
              </span>
            </div>
          )}

          <div className="pt-3 border-t border-stone-800 flex items-baseline justify-between">
            <div>
              <span className="text-xs font-bold text-stone-300 block">
                {isCombinedScope
                  ? includeInstall
                    ? `Grand Total Terima Beres (${walls.length} Dinding)`
                    : `Grand Total Bahan (${walls.length} Dinding)`
                  : includeInstall
                  ? 'Total Terima Beres'
                  : 'Estimasi Total Bahan'}
              </span>
              <span className="text-[10px] text-stone-500">
                {isCombinedScope
                  ? 'Gabungan seluruh sisi dinding yang aktif'
                  : 'Sudah termasuk seluruh item rincian di atas'}
              </span>
            </div>
            <span className="text-xl sm:text-2xl font-extrabold text-[#E8C384]">
              {formatRupiah(grandTotal)}
            </span>
          </div>

          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="mt-1 w-full min-h-[48px] py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-sm transition cursor-pointer flex items-center justify-center gap-2.5 shadow-sm"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.031 2c-5.516 0-9.969 4.453-9.969 9.969 0 1.758.458 3.475 1.328 4.988L2 22l5.188-1.359a9.927 9.927 0 0 0 4.843 1.258h.004c5.515 0 9.969-4.453 9.969-9.969A9.928 9.928 0 0 0 19.08 4.92 9.914 9.914 0 0 0 12.031 2zm5.814 14.253c-.246.693-1.434 1.324-1.992 1.406-.512.076-1.158.108-1.87-.118-.432-.137-.986-.32-1.696-.627-2.984-1.289-4.933-4.294-5.082-4.492-.149-.198-1.215-1.617-1.215-3.084 0-1.467.768-2.188 1.041-2.487.273-.299.596-.374.794-.374.199 0 .397.002.571.01.183.009.429-.07.671.512.248.596.844 2.062.918 2.212.075.149.124.323.025.522-.099.199-.149.323-.298.497-.149.174-.313.389-.447.522-.149.149-.304.31-.131.608.174.298.772 1.274 1.658 2.064 1.139 1.016 2.099 1.331 2.397 1.48.298.149.472.124.646-.075.174-.199.745-.869.944-1.167.199-.298.397-.249.671-.149.273.099 1.739.82 2.037.969.298.149.497.224.571.348.075.124.075.72-.171 1.413z" />
            </svg>
            <span>
              {isCombinedScope
                ? `Bagikan Gabungan (${walls.length} Dinding) ke WA`
                : 'Bagikan Estimasi ke WhatsApp'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}