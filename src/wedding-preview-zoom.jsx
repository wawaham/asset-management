import React from 'react';
import { Maximize, ZoomIn, ZoomOut } from 'lucide-react';
import { maxPreviewZoom, minPreviewZoom } from './wedding-preview-gestures';

const step = 25;

export default function WeddingPreviewZoom({ zoom, onChange, onFit }) {
  return <div className="wedding-preview-zoom" role="group" aria-label="미리보기 확대 및 축소">
    <button type="button" className="icon-button" title="축소" aria-label="축소" disabled={zoom <= minPreviewZoom}
      onClick={() => onChange(Math.max(minPreviewZoom, zoom - step))}><ZoomOut size={17} /></button>
    <output aria-label="확대 배율">{zoom}%</output>
    <button type="button" className="icon-button" title="확대" aria-label="확대" disabled={zoom >= maxPreviewZoom}
      onClick={() => onChange(Math.min(maxPreviewZoom, zoom + step))}><ZoomIn size={17} /></button>
    <button type="button" className="icon-button wedding-preview-fit" title="화면 맞춤" aria-label="화면 맞춤"
      onClick={onFit}><Maximize size={16} /></button>
  </div>;
}
