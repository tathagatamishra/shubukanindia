"use client";
import React, { useEffect, useRef, useState } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { FiChevronLeft, FiChevronRight, FiDownload } from "react-icons/fi";
import Sheet from "./Sheet";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

// One page at a time with page arrows. Full screen on phones, a 720 px
// dialog on desktop. `pdfUrl` is a blob: URL the caller owns and revokes.
export default function PdfViewerModal({ open, onClose, pdfUrl, title = "Evaluation Form", subtitle, onDownload, downloading = false }) {
  const [pages, setPages] = useState(0);
  const [page, setPage] = useState(1);
  const [width, setWidth] = useState(320);
  const box = useRef(null);

  useEffect(() => {
    if (!open) return;
    setPage(1);
    setPages(0);
  }, [open, pdfUrl]);

  useEffect(() => {
    if (!open || !box.current) return undefined;
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(box.current);
    return () => ro.disconnect();
  }, [open]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      width={720}
      className="g-sheet--full"
      headerAction={
        onDownload ? (
          <button type="button" className="g-icon-btn g-icon-btn--verm" onClick={onDownload} disabled={downloading} aria-label="Download PDF">
            <FiDownload size={22} />
          </button>
        ) : null
      }
    >
      {subtitle ? <p className="g-small g-muted">{subtitle}</p> : null}
      <div className="g-pdf" ref={box}>
        {pdfUrl ? (
          <Document file={pdfUrl} onLoadSuccess={({ numPages }) => setPages(numPages)} loading={<div className="g-skeleton g-pdf__wait" />}>
            <Page pageNumber={page} width={width} renderTextLayer={false} renderAnnotationLayer={false} className="g-pdf__page" />
          </Document>
        ) : (
          <div className="g-skeleton g-pdf__wait" />
        )}
      </div>
      {pages > 1 ? (
        <div className="g-pager">
          <button type="button" className="g-icon-btn g-icon-btn--line" onClick={() => setPage((p) => p - 1)} disabled={page <= 1} aria-label="Previous page">
            <FiChevronLeft size={20} />
          </button>
          <span className="g-small g-muted" style={{ fontWeight: 500 }} aria-live="polite">
            Page {page} of {pages}
          </span>
          <button type="button" className="g-icon-btn g-icon-btn--line" onClick={() => setPage((p) => p + 1)} disabled={page >= pages} aria-label="Next page">
            <FiChevronRight size={20} />
          </button>
        </div>
      ) : null}
    </Sheet>
  );
}
