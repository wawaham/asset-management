import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Dialog } from '@mui/material';
import { ChevronLeft, ChevronRight, Download, FileText, X } from 'lucide-react';
import { weddingDocumentFiles } from './wedding-document-files';
import WeddingPreviewZoom from './wedding-preview-zoom';
import { useWeddingPreviewGestures } from './wedding-preview-gestures';

const WeddingPdfPreview = lazy(() => import('./wedding-pdf-preview'));

function FilePreview({ file, loadFile }) {
  const [blob, setBlob] = useState(null);
  const [image, setImage] = useState('');
  const [imageSize, setImageSize] = useState(null);
  const [error, setError] = useState('');
  const stage = useRef(null);
  const photo = useRef(null);
  const { zoom, zoomTo, fit, gestureProps } = useWeddingPreviewGestures(stage, photo);

  useEffect(() => {
    let active = true;
    let url;
    const request = new AbortController();
    loadFile(file, request.signal).then((content) => {
      if (!active) return;
      if (file.content_type === 'application/pdf') setBlob(content);
      else {
        url = URL.createObjectURL(content);
        setImage(url);
      }
    }).catch(() => { if (active) setError('미리보기를 불러오지 못했습니다. 파일을 내려받아 확인해 주세요.'); });
    return () => { active = false; request.abort(); if (url) URL.revokeObjectURL(url); };
  }, [file, loadFile]);

  if (blob) return <Suspense fallback={<div className="wedding-preview-stage"><p role="status">PDF를 준비하는 중입니다.</p></div>}><WeddingPdfPreview blob={blob} /></Suspense>;
  if (image && !error) return <>
    {imageSize && <div className="wedding-preview-controls">
      <WeddingPreviewZoom zoom={zoom} onChange={zoomTo} onFit={fit} />
    </div>}
    <div className="wedding-preview-stage wedding-preview-scroll" ref={stage} role="region" aria-label="이미지 미리보기" tabIndex={0} {...gestureProps}
      style={{
        '--preview-scale': zoom / 100,
        '--preview-image-width': imageSize ? `${imageSize.width}px` : '100%',
        '--preview-image-fit': imageSize ? `${60 * imageSize.width / imageSize.height}dvh` : '100%',
      }}>
      <img ref={photo} src={image} alt={file.file_name} draggable={false}
        onLoad={({ currentTarget }) => setImageSize({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })}
        onError={() => setError('이미지를 표시하지 못했습니다. 파일을 내려받아 확인해 주세요.')} />
    </div>
  </>;
  return <div className="wedding-preview-stage">
    {error ? <p role="alert">{error}</p> : <p role="status">미리보기를 불러오는 중입니다.</p>}
  </div>;
}

export default function WeddingDocumentPreview({ entry, loadFile, downloadFile, onClose }) {
  const [files] = useState(() => weddingDocumentFiles(entry));
  const [index, setIndex] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const file = files[index];

  async function download() {
    setDownloading(true);
    setError('');
    try { await downloadFile(file); }
    catch { setError('파일을 내려받지 못했습니다.'); }
    finally { setDownloading(false); }
  }

  return <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby="wedding-preview-title">
    <div className="wedding-preview">
      <header className="guest-dialog-head">
        <h2 id="wedding-preview-title">{entry.title}</h2>
        <button type="button" className="icon-button" aria-label="미리보기 닫기" onClick={onClose}><X size={18} /></button>
      </header>
      <div className="wedding-preview-tools">
        <div className="wedding-preview-filename"><FileText size={16} /><span>{file.file_name}</span></div>
        <div className="wedding-preview-actions">
          {files.length > 1 && <nav className="wedding-preview-pager" aria-label="첨부 파일 이동">
            <button type="button" className="icon-button" aria-label="이전 첨부 파일" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft size={17} /></button>
            <span aria-live="polite">{index + 1} / {files.length} 파일</span>
            <button type="button" className="icon-button" aria-label="다음 첨부 파일" disabled={index === files.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight size={17} /></button>
          </nav>}
          <button type="button" className="icon-button" title="파일 다운로드" aria-label={`${file.file_name} 다운로드`} disabled={downloading} onClick={download}><Download size={18} /></button>
        </div>
      </div>
      {error && <p className="wedding-doc-error" role="alert">{error}</p>}
      <FilePreview key={file.id} file={file} loadFile={loadFile} />
    </div>
  </Dialog>;
}
