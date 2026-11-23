import { useState, forwardRef, useImperativeHandle } from 'react';

const BlueprintView = forwardRef(function BlueprintView(
  {
    activeProduct,
    lebarValid = 0,
    tinggiValid = 0,
    aspectRatio = 1,
    openings = [],
    activeMix = false,
    isFrameMode = false,
    centerProduct = null,
    effectiveCenterWidth = 0,
    effectiveCenterHeight = 0,
    sideWidth = 0,
    centerWidthPct = 0,
    centerHeightPct = 0,
    sideWidthPct = 0,
    useListH = false,
    listHColor = 'Gold',
    useListLWpc = false,
    isCompact = false,
    onSavingChange = () => {},
  },
  ref
) {
  const [showTexture, setShowTexture] = useState(true);

  const lebarVal = Math.max(Number(lebarValid) || 0, 0.1);
  const tinggiVal = Math.max(Number(tinggiValid) || 0, 0.1);
  const ratio = aspectRatio > 0 ? aspectRatio : lebarVal / tinggiVal;

  const lebarLembarM = (activeProduct?.dimensi?.lebar_cm || 16) / 100;
  const tinggiLembarM = (activeProduct?.dimensi?.tinggi_cm || 290) / 100;
  const jumlahJalurVertikal = Math.max(Math.ceil(lebarVal / lebarLembarM), 1);

  const butuhSambunganHorizontal = tinggiVal > tinggiLembarM + 0.001;
  const sisaTinggiAtas = butuhSambunganHorizontal
    ? Math.max(tinggiVal - tinggiLembarM, 0)
    : 0;
  const bawahPct = butuhSambunganHorizontal
    ? (tinggiLembarM / tinggiVal) * 100
    : 100;
  const atasPct = 100 - bawahPct;

  const topBottomHeight =
    activeMix && isFrameMode
      ? Math.max((tinggiVal - effectiveCenterHeight) / 2, 0)
      : 0;

  const luasKotor = lebarVal * tinggiVal;
  const luasBukaan = openings.reduce((acc, op) => {
    const ow = Math.max(Number(op.lebar) || 0, 0);
    const oh = Math.max(Number(op.tinggi) || 0, 0);
    return acc + ow * oh;
  }, 0);
  const luasBersih = Math.max(luasKotor - luasBukaan, 0);

  const toCm = (m) => Math.round(m * 100);

  // Ukuran kotak dinding proporsional di layar
  const maxBoxW = isCompact ? 210 : 320;
  const maxBoxH = isCompact ? 130 : 225;
  let boxW = maxBoxW;
  let boxH = boxW / ratio;
  if (boxH > maxBoxH) {
    boxH = maxBoxH;
    boxW = boxH * ratio;
  }

  // Export Gambar Kerja / Blueprint Kertas Putih Resolusi Tinggi untuk Tukang
  useImperativeHandle(ref, () => ({
    downloadBlueprint: async () => {
      onSavingChange(true);
      const loadImg = (src) =>
        new Promise((resolve) => {
          if (!src) return resolve(null);
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

      try {
        const [outerImg, centerImg] = await Promise.all([
          showTexture ? loadImg(activeProduct?.gambar2D) : Promise.resolve(null),
          showTexture && activeMix
            ? loadImg(centerProduct?.gambar2D)
            : Promise.resolve(null),
        ]);

        const canvas = document.createElement('canvas');
        const W = 1240;
        const maxDrawW = 800;
        const maxDrawH = 500;
        let drawW = maxDrawW;
        let drawH = drawW / ratio;
        if (drawH > maxDrawH) {
          drawH = maxDrawH;
          drawW = drawH * ratio;
        }

        const headerH = 110;
        const topDimSpace = activeMix ? 105 : 70;
        const bottomSpecH = 220;
        canvas.width = W;
        canvas.height = Math.round(headerH + topDimSpace + drawH + 70 + bottomSpecH);

        const ctx = canvas.getContext('2d');

        // Latar Kertas Gambar Kerja Bersih (Putih Teknik)
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Bingkai Kop Gambar Teknik
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

        // Header Kop
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(24, 24, canvas.width - 48, 76);

        ctx.fillStyle = '#38bdf8';
        ctx.font = 'bold 24px monospace';
        ctx.fillText('GAMBAR KERJA PEMASANGAN (BLUEPRINT) — PANELIN', 48, 60);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = '16px monospace';
        ctx.fillText(
          `BIDANG DINDING: ${toCm(lebarVal)} cm × ${toCm(tinggiVal)} cm (${lebarVal.toFixed(
            2
          )}m × ${tinggiVal.toFixed(2)}m) | LUAS BERSIH: ${luasBersih.toFixed(2)} m²`,
          48,
          86
        );

        const wx = (W - drawW) / 2;
        const wy = headerH + topDimSpace;

        // Grid Tipis Area Gambar
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1;
        for (let gx = wx; gx <= wx + drawW; gx += 30) {
          ctx.beginPath();
          ctx.moveTo(gx, wy);
          ctx.lineTo(gx, wy + drawH);
          ctx.stroke();
        }
        for (let gy = wy; gy <= wy + drawH; gy += 30) {
          ctx.beginPath();
          ctx.moveTo(wx, gy);
          ctx.lineTo(wx + drawW, gy);
          ctx.stroke();
        }

        // Isi Tekstur Tipis Bidang Utama
        ctx.save();
        ctx.beginPath();
        ctx.rect(wx, wy, drawW, drawH);
        ctx.clip();

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(wx, wy, drawW, drawH);

        if (outerImg) {
          ctx.globalAlpha = 0.25;
          const tileW = Math.max((lebarLembarM / lebarVal) * drawW, 18);
          for (let x = wx; x < wx + drawW; x += tileW) {
            ctx.drawImage(outerImg, x, wy, tileW, drawH);
          }
          ctx.globalAlpha = 1;
        }

        // Garis Grid Modul Panel Utama
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1;
        const stepX = (lebarLembarM / lebarVal) * drawW;
        if (stepX >= 8) {
          for (let x = wx + stepX; x < wx + drawW; x += stepX) {
            ctx.beginPath();
            ctx.moveTo(x, wy);
            ctx.lineTo(x, wy + drawH);
            ctx.stroke();
          }
        }

        // Zona Fokus Tengah (Mix Mode) — Menutup grid panel luar
        if (activeMix && centerProduct) {
          const cwPx = (centerWidthPct / 100) * drawW;
          const chPx = (centerHeightPct / 100) * drawH;
          const cx = wx + (drawW - cwPx) / 2;
          const cy = wy + (drawH - chPx) / 2;

          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(cx, cy, cwPx, chPx);

          if (centerImg) {
            ctx.globalAlpha = 0.35;
            ctx.drawImage(centerImg, cx, cy, cwPx, chPx);
            ctx.globalAlpha = 1;
          }

          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 3;
          if (isFrameMode) {
            ctx.strokeRect(cx, cy, cwPx, chPx);
          } else {
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx, cy + chPx);
            ctx.moveTo(cx + cwPx, cy);
            ctx.lineTo(cx + cwPx, cy + chPx);
            ctx.stroke();
          }

          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 16px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${centerProduct.motif} (${centerProduct.kode})`,
            cx + cwPx / 2,
            cy + chPx / 2 - 4
          );
          ctx.font = '14px monospace';
          ctx.fillText(
            `${toCm(effectiveCenterWidth)} × ${toCm(effectiveCenterHeight)} cm`,
            cx + cwPx / 2,
            cy + chPx / 2 + 18
          );
          ctx.textAlign = 'left';
        } else {
          ctx.fillStyle = '#0f172a';
          ctx.font = 'bold 18px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(
            `${activeProduct.motif} (${activeProduct.kode})`,
            wx + drawW / 2,
            wy + drawH / 2 - 4
          );
          ctx.font = '14px monospace';
          ctx.fillStyle = '#334155';
          ctx.fillText(
            `${activeProduct.kategori} · Modul ${activeProduct.dimensi.lebar_cm}×${activeProduct.dimensi.tinggi_cm} cm`,
            wx + drawW / 2,
            wy + drawH / 2 + 18
          );
          ctx.textAlign = 'left';
        }

        // Garis Putus-Putus Batas Sambungan Horizontal (> 2.9m)
        if (butuhSambunganHorizontal) {
          const seamY = wy + drawH - (tinggiLembarM / tinggiVal) * drawH;
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.moveTo(wx, seamY);
          ctx.lineTo(wx + drawW, seamY);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Bukaan Pintu / Jendela
        openings.forEach((op) => {
          const opW = Number(op.lebar) || 0;
          const opH = Number(op.tinggi) || 0;
          const jKiri = Number(op.jarakKiri) || 0;
          const jBawah = Number(op.jarakBawah) || 0;
          if (opW <= 0 || opH <= 0) return;

          const ow = Math.min(opW / lebarVal, 1) * drawW;
          const oh = Math.min(opH / tinggiVal, 1) * drawH;
          const ox = wx + Math.min(jKiri / lebarVal, 1) * drawW;
          const oy = wy + drawH - Math.min(jBawah / tinggiVal, 1) * drawH - oh;

          ctx.fillStyle = '#ffe4e6';
          ctx.fillRect(ox, oy, ow, oh);
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 3;
          ctx.strokeRect(ox, oy, ow, oh);

          ctx.fillStyle = '#881337';
          ctx.font = 'bold 14px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`${op.nama.toUpperCase()}`, ox + ow / 2, oy + oh / 2 - 6);
          ctx.font = '12px monospace';
          ctx.fillText(`${toCm(opW)}×${toCm(opH)} cm`, ox + ow / 2, oy + oh / 2 + 12);
          ctx.fillText(`Kiri: ${toCm(jKiri)}cm`, ox + ow / 2, oy + oh / 2 + 28);
          ctx.textAlign = 'left';
        });

        ctx.restore();

        // Border Luar Dinding
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 3.5;
        ctx.strokeRect(wx, wy, drawW, drawH);

        // Garis Dimensi Horizontal Helper
        const drawDimH = (x1, x2, y, label, color = '#0f172a') => {
          if (x2 - x1 < 12) return;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x1, y - 6);
          ctx.lineTo(x1, y + 6);
          ctx.moveTo(x2, y - 6);
          ctx.lineTo(x2, y + 6);
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();

          ctx.font = 'bold 14px monospace';
          const tw = ctx.measureText(label).width;
          const mid = (x1 + x2) / 2;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(mid - tw / 2 - 6, y - 10, tw + 12, 20);
          ctx.fillStyle = color;
          ctx.textAlign = 'center';
          ctx.fillText(label, mid, y + 5);
          ctx.textAlign = 'left';
        };

        // Garis Dimensi Vertikal Helper
        const drawDimV = (x, y1, y2, label, color = '#0f172a') => {
          if (y2 - y1 < 12) return;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(x - 6, y1);
          ctx.lineTo(x + 6, y1);
          ctx.moveTo(x - 6, y2);
          ctx.lineTo(x + 6, y2);
          ctx.moveTo(x, y1);
          ctx.lineTo(x, y2);
          ctx.stroke();

          ctx.save();
          ctx.translate(x, (y1 + y2) / 2);
          ctx.rotate(-Math.PI / 2);
          ctx.font = 'bold 13px monospace';
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(-tw / 2 - 5, -9, tw + 10, 18);
          ctx.fillStyle = color;
          ctx.textAlign = 'center';
          ctx.fillText(label, 0, 4);
          ctx.restore();
        };

        // Dimensi Lebar Total (Atas Luar)
        drawDimH(
          wx,
          wx + drawW,
          activeMix ? wy - 64 : wy - 30,
          `TOTAL LEBAR = ${toCm(lebarVal)} cm (${lebarVal.toFixed(2)} m)`,
          '#0f172a'
        );

        // Dimensi Segmen Mix (Atas Dalam)
        if (activeMix) {
          const wingPx = (sideWidthPct / 100) * drawW;
          const centerPx = (centerWidthPct / 100) * drawW;
          if (wingPx > 10) {
            drawDimH(wx, wx + wingPx, wy - 26, `${toCm(sideWidth)} cm`, '#0284c7');
          }
          drawDimH(
            wx + wingPx,
            wx + wingPx + centerPx,
            wy - 26,
            `${toCm(effectiveCenterWidth)} cm`,
            '#b45309'
          );
          if (wingPx > 10) {
            drawDimH(
              wx + wingPx + centerPx,
              wx + drawW,
              wy - 26,
              `${toCm(sideWidth)} cm`,
              '#0284c7'
            );
          }
        }

        // Sisi Kanan: Dimensi Tinggi Total
        drawDimV(
          wx + drawW + 32,
          wy,
          wy + drawH,
          `TOTAL TINGGI = ${toCm(tinggiVal)} cm`,
          '#0f172a'
        );

        // Sisi Kiri: Dimensi Pemecahan Tinggi Sambungan (Jika Tinggi > 2.9m)
        if (butuhSambunganHorizontal) {
          const seamY = wy + drawH - (tinggiLembarM / tinggiVal) * drawH;
          drawDimV(wx - 32, wy, seamY, `POTONG +${toCm(sisaTinggiAtas)}cm`, '#dc2626');
          drawDimV(wx - 32, seamY, wy + drawH, `UTUH ${toCm(tinggiLembarM)}cm`, '#0284c7');
        }

        // Kotak Catatan Spesifikasi Tukang di Bawah
        const specY = wy + drawH + 45;
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(48, specY, canvas.width - 96, bottomSpecH - 35);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(48, specY, canvas.width - 96, bottomSpecH - 35);

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 16px monospace';
        ctx.fillText('INSTRUKSI & SPESIFIKASI POTONG LAPANGAN:', 68, specY + 30);

        ctx.font = '14px monospace';
        ctx.fillStyle = '#1e293b';
        const notes = [
          `1. Panel Bidang Utama: ${activeProduct.motif} [${activeProduct.kode}] — Ukuran Lembar ${activeProduct.dimensi.lebar_cm} × ${activeProduct.dimensi.tinggi_cm} cm`,
          activeMix && centerProduct
            ? `2. Panel Fokus Tengah (${isFrameMode ? 'Bingkai 4 Sisi' : 'Sayap Kiri-Kanan'}): ${centerProduct.motif} [${centerProduct.kode}] — Area ${toCm(effectiveCenterWidth)} × ${toCm(effectiveCenterHeight)} cm`
            : `2. Pola Pemasangan: Penuh 1 Motif (${jumlahJalurVertikal} lajur vertikal)`,
          `3. Aksesoris List: ${useListH ? `List Transisi H (${listHColor})` : 'Tanpa List H'} | ${useListLWpc ? 'List Siku L (WPC)' : 'Tanpa List L'}`,
          butuhSambunganHorizontal
            ? `4. PERHATIAN TINGGI > ${toCm(tinggiLembarM)} cm: Pasang lembar utuh di bawah (${toCm(tinggiLembarM)} cm), sambungan potong di atas (+${toCm(sisaTinggiAtas)} cm).`
            : `4. Tinggi dinding ≤ ${toCm(tinggiLembarM)} cm (1 lembar utuh vertikal tanpa sambungan horizontal).`,
        ];

        notes.forEach((line, i) => {
          ctx.fillText(line, 68, specY + 60 + i * 26);
        });

        const link = document.createElement('a');
        link.download = `BLUEPRINT-PANELIN-${activeProduct.kode}-${toCm(lebarVal)}x${toCm(tinggiVal)}cm.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      } finally {
        onSavingChange(false);
      }
    },
  }));

  return (
    <div className="w-full rounded-xl bg-slate-950 text-sky-100 border border-sky-800/70 p-3 sm:p-4 space-y-3 font-mono select-none">
      {/* Header Kop Gambar Kerja + Toggle Tekstur Tipis */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-900/80 pb-2 text-[10px] sm:text-[11px]">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold tracking-wider">
            BLUEPRINT KERJA
          </span>
          <span className="text-sky-300 font-semibold">
            {toCm(lebarVal)} × {toCm(tinggiVal)} cm ({luasBersih.toFixed(2)} m²)
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowTexture((prev) => !prev)}
          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition cursor-pointer ${
            showTexture
              ? 'bg-sky-400 text-slate-950 border-sky-300'
              : 'bg-slate-900 text-sky-300 border-sky-700 hover:bg-slate-800'
          }`}
        >
          {showTexture ? '◉ Tekstur Tipis: ON' : '○ Tekstur Tipis: OFF'}
        </button>
      </div>

      {/* Area Kanvas CAD dengan Grid & Garis Dimensi Terpisah Kiri-Kanan-Atas */}
      <div
        className="relative w-full min-h-[300px] sm:min-h-[350px] rounded-lg border border-sky-900/70 flex items-center justify-center px-14 py-14 overflow-hidden"
        style={{
          backgroundColor: '#071324',
          backgroundImage:
            'linear-gradient(to right, rgba(56, 189, 248, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(56, 189, 248, 0.08) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        {/* Wadah Bidang Dinding Proporsional Asli */}
        <div
          className="relative border-2 border-sky-400 bg-sky-950/60 shadow-[0_0_25px_rgba(56,189,248,0.14)] flex items-center justify-center shrink-0"
          style={{
            width: `${boxW}px`,
            height: `${boxH}px`,
          }}
        >
          {/* Lapisan Tekstur Tipis Panel Utama */}
          {showTexture && activeProduct?.gambar2D && (
            <div
              className="absolute inset-0 opacity-30 pointer-events-none"
              style={{
                backgroundImage: `url(${activeProduct.gambar2D})`,
                backgroundSize: `${Math.max((lebarLembarM / lebarVal) * 100, 6)}% 100%`,
                backgroundRepeat: 'repeat',
              }}
            />
          )}

          {/* TINGKAT 1 (ATAS LUAR): Dimensi Lebar Total Dinding */}
          <div
            className={`absolute inset-x-0 flex items-center justify-between text-[10px] text-sky-300 ${
              activeMix ? '-top-11' : '-top-7'
            }`}
          >
            <span className="h-2.5 w-[1px] bg-sky-400" />
            <div className="flex-1 border-t border-sky-400/80 mx-0.5 relative flex justify-center">
              <span className="-mt-2.5 px-1.5 bg-slate-950 text-sky-200 font-bold whitespace-nowrap">
                L = {toCm(lebarVal)} cm ({lebarVal.toFixed(2)}m)
              </span>
            </div>
            <span className="h-2.5 w-[1px] bg-sky-400" />
          </div>

          {/* TINGKAT 2 (ATAS DALAM): Garis Dimensi Per Segmen (Sayap Kiri | Tengah | Sayap Kanan) */}
          {activeMix && (
            <div className="absolute -top-5 inset-x-0 flex items-center text-[9px]">
              {sideWidth > 0.02 && (
                <div
                  style={{ width: `${sideWidthPct}%` }}
                  className="flex items-center justify-between border-x border-sky-400/70 px-0.5"
                >
                  <div className="w-full border-t border-dashed border-sky-400/80 relative flex justify-center">
                    <span className="-mt-2 bg-slate-950 px-1 text-sky-300 whitespace-nowrap">
                      {toCm(sideWidth)}cm
                    </span>
                  </div>
                </div>
              )}

              <div
                style={{ width: `${centerWidthPct}%` }}
                className="flex items-center justify-between border-x border-amber-400 px-0.5"
              >
                <div className="w-full border-t border-amber-400 relative flex justify-center">
                  <span className="-mt-2 bg-slate-950 px-1 font-bold text-amber-300 whitespace-nowrap">
                    {toCm(effectiveCenterWidth)}cm
                  </span>
                </div>
              </div>

              {sideWidth > 0.02 && (
                <div
                  style={{ width: `${sideWidthPct}%` }}
                  className="flex items-center justify-between border-x border-sky-400/70 px-0.5"
                >
                  <div className="w-full border-t border-dashed border-sky-400/80 relative flex justify-center">
                    <span className="-mt-2 bg-slate-950 px-1 text-sky-300 whitespace-nowrap">
                      {toCm(sideWidth)}cm
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SISI KANAN: Dimensi Tinggi Total */}
          <div className="absolute -right-8 inset-y-0 flex flex-col items-center justify-between text-[10px] text-sky-300">
            <span className="w-2.5 h-[1px] bg-sky-400" />
            <div className="flex-1 border-r border-sky-400/80 my-0.5 relative flex items-center justify-center">
              <span className="px-1 bg-slate-950 text-sky-200 font-bold [writing-mode:vertical-rl] rotate-180 whitespace-nowrap">
                T = {toCm(tinggiVal)} cm
              </span>
            </div>
            <span className="w-2.5 h-[1px] bg-sky-400" />
          </div>

          {/* SISI KIRI: Dimensi Pemecahan Tinggi Sambungan (Jika Tinggi > 2.9m) — Bebas Tumpang Tindih */}
          {butuhSambunganHorizontal && (
            <div className="absolute -left-10 inset-y-0 flex flex-col items-center text-[8px]">
              {/* Segmen Potongan Atas */}
              <div
                style={{ height: `${atasPct}%` }}
                className="w-full flex flex-col items-center justify-between border-y border-amber-400/80"
              >
                <div className="h-full border-l border-dashed border-amber-400 relative flex items-center justify-center">
                  <span className="px-1 py-0.5 bg-slate-950 text-amber-300 font-bold whitespace-nowrap -ml-1">
                    +{toCm(sisaTinggiAtas)}cm
                  </span>
                </div>
              </div>

              {/* Segmen Lembar Utuh Bawah */}
              <div
                style={{ height: `${bawahPct}%` }}
                className="w-full flex flex-col items-center justify-between border-b border-sky-400/80"
              >
                <div className="h-full border-l border-sky-400/80 relative flex items-center justify-center">
                  <span className="px-1 bg-slate-950 text-sky-300 font-semibold [writing-mode:vertical-rl] rotate-180 whitespace-nowrap">
                    Utuh {toCm(tinggiLembarM)}cm
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Garis Grid Modul Lembar Panel Utama */}
          <div
            className="absolute inset-0 grid pointer-events-none opacity-45"
            style={{
              gridTemplateColumns: `repeat(${Math.min(
                jumlahJalurVertikal,
                40
              )}, minmax(0, 1fr))`,
            }}
          >
            {Array.from({ length: Math.min(jumlahJalurVertikal, 40) }).map(
              (_, i) => (
                <div
                  key={i}
                  className="border-r border-sky-400/35 last:border-r-0 h-full"
                />
              )
            )}
          </div>

          {/* Garis Putus-Putus Batas Sambungan Horizontal (Murni Garis Bersih Tanpa Teks Menumpuk) */}
          {butuhSambunganHorizontal && (
            <div
              className="absolute inset-x-0 border-t-2 border-dashed border-amber-400 pointer-events-none z-20"
              style={{
                bottom: `${bawahPct}%`,
              }}
            />
          )}

          {/* Label Zona Panel Utama (Jika 1 Produk) */}
          {!activeMix && (
            <div className="z-10 text-center px-2.5 py-1 rounded-lg bg-slate-950/85 border border-sky-500/50 pointer-events-none shadow-xs max-w-[90%]">
              <span className="text-[10px] sm:text-xs font-bold text-sky-200 block truncate">
                {activeProduct?.motif || activeProduct?.nama}
              </span>
              <span className="text-[9px] text-sky-400 block truncate">
                {activeProduct?.kategori} ({activeProduct?.kode})
              </span>
            </div>
          )}

          {/* Zona Panel Fokus Tengah (Menutup garis modul WPC di belakangnya) */}
          {activeMix && centerProduct && (
            <div
              style={{
                width: `${centerWidthPct}%`,
                height: `${centerHeightPct}%`,
              }}
              className={`relative z-10 flex flex-col items-center justify-center text-center p-1 overflow-hidden bg-slate-900 ${
                isFrameMode
                  ? 'border-2 border-amber-400'
                  : 'border-x-2 border-amber-400'
              }`}
            >
              {showTexture && centerProduct.gambar2D && (
                <div
                  className="absolute inset-0 opacity-55 pointer-events-none"
                  style={{
                    backgroundImage: `url(${centerProduct.gambar2D})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                />
              )}

              <div className="relative z-10 px-1.5 py-0.5 rounded bg-slate-950/90 border border-amber-400/50 max-w-full">
                <span className="text-[9px] sm:text-[10px] font-bold text-amber-300 block truncate">
                  {centerProduct.motif || centerProduct.kode}
                </span>
                <span className="text-[8px] sm:text-[9px] text-amber-100/90 block">
                  {toCm(effectiveCenterWidth)}×{toCm(effectiveCenterHeight)}cm
                </span>
                {isFrameMode && topBottomHeight > 0.02 && (
                  <span className="text-[8px] text-sky-300 block">
                    Atas/Bawah: {toCm(topBottomHeight)}cm
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Bukaan Pintu / Jendela (Arsir Kosong + Dimensi + Posisi dari Kiri) */}
          {openings.map((op) => {
            const opW = Number(op.lebar) || 0;
            const opH = Number(op.tinggi) || 0;
            const jKiri = Number(op.jarakKiri) || 0;
            if (opW <= 0 || opH <= 0) return null;

            return (
              <div
                key={op.id}
                style={{
                  width: `${Math.min((opW / lebarVal) * 100, 100)}%`,
                  height: `${Math.min((opH / tinggiVal) * 100, 100)}%`,
                  left: `${Math.min((jKiri / lebarVal) * 100, 100)}%`,
                  bottom: `${Math.min(
                    ((Number(op.jarakBawah) || 0) / tinggiVal) * 100,
                    100
                  )}%`,
                  backgroundImage:
                    'repeating-linear-gradient(45deg, rgba(244,63,94,0.22), rgba(244,63,94,0.22) 6px, transparent 6px, transparent 12px)',
                }}
                className="absolute z-20 border-2 border-rose-400 bg-slate-950/90 flex flex-col items-center justify-center text-center p-0.5"
              >
                <span className="text-[8px] font-bold text-rose-300 uppercase leading-tight">
                  {op.nama}
                </span>
                <span className="text-[8px] text-rose-200 leading-tight">
                  {toCm(opW)}×{toCm(opH)}
                </span>
                <span className="text-[7px] text-rose-300/85 leading-tight">
                  Kiri:{toCm(jKiri)}cm
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Legenda Teknis Lapangan */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-sky-300/90 pt-0.5">
        <div className="flex flex-wrap items-center gap-3">
          <span>
            • Bidang Utama: <strong>{activeProduct?.motif}</strong> ({activeProduct?.kode})
          </span>
          {activeMix && centerProduct && (
            <span className="text-amber-300">
              • Fokus Tengah: <strong>{centerProduct.motif}</strong> ({centerProduct.kode})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {useListH && (
            <span className="px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
              List H ({listHColor})
            </span>
          )}
          {useListLWpc && (
            <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
              List Siku L (WPC)
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export default BlueprintView;