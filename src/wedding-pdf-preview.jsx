import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorker;

export default function WeddingPdfPreview({ blob }) {
  const [pdf, setPdf] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [readyPage, setReadyPage] = useState(0);
  const [error, setError] = useState('');
  const canvas = useRef(null);

  useEffect(() => {
    let active = true;
    let load;
    async function open() {
      try {
        const data = await blob.arrayBuffer();
        if (!active) return;
        const base = new URL(import.meta.env.DEV ? '/node_modules/pdfjs-dist/' : './pdf-preview/', window.location.href);
        load = getDocument({
          data, cMapUrl: new URL('cmaps/', base).href, cMapPacked: true,
          standardFontDataUrl: new URL('standard_fonts/', base).href,
          wasmUrl: new URL('wasm/', base).href, iccUrl: new URL('iccs/', base).href,
        });
        const document = await load.promise;
        if (active) setPdf(document);
      } catch {
        if (active) setError('PDF를 열 수 없습니다. 암호가 걸린 파일은 내려받아 열어 주세요.');
      }
    }
    open();
    return () => { active = false; load?.destroy().catch(() => {}); };
  }, [blob]);

  useEffect(() => {
    if (!pdf) return;
    let active = true;
    let render;
    async function draw() {
      setError('');
      try {
        const page = await pdf.getPage(pageNumber);
        if (!active) return;
        const original = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: Math.min(2.5, 1400 / original.width, 2200 / original.height) });
        const target = canvas.current;
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        render = page.render({ canvas: target, viewport });
        await render.promise;
        if (active) setReadyPage(pageNumber);
      } catch {
        if (active) setError('이 페이지를 표시하지 못했습니다. 파일을 내려받아 확인해 주세요.');
      }
    }
    draw();
    return () => { active = false; render?.cancel(); };
  }, [pdf, pageNumber]);

  return <div className="wedding-pdf">
    {pdf?.numPages > 1 && <nav className="wedding-preview-pager" aria-label="PDF 페이지 이동">
      <button type="button" className="icon-button" aria-label="PDF 이전 페이지" disabled={pageNumber <= 1} onClick={() => setPageNumber((page) => page - 1)}><ChevronLeft size={17} /></button>
      <span>{pageNumber} / {pdf.numPages} 페이지</span>
      <button type="button" className="icon-button" aria-label="PDF 다음 페이지" disabled={pageNumber >= pdf.numPages} onClick={() => setPageNumber((page) => page + 1)}><ChevronRight size={17} /></button>
    </nav>}
    <div className="wedding-preview-stage">
      {error ? <p role="alert">{error}</p> : readyPage !== pageNumber ? <p role="status">PDF를 불러오는 중입니다.</p> : null}
      <canvas ref={canvas} data-ready={!error && readyPage === pageNumber} role="img" aria-label={`PDF ${pageNumber}페이지`} />
    </div>
  </div>;
}
