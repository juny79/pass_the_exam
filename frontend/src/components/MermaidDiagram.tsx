'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import mermaid from 'mermaid';
import { Maximize2, ZoomIn, ZoomOut, RotateCcw, X } from 'lucide-react';

interface MermaidDiagramProps {
  chart: string;
  title?: string;
}

export default function MermaidDiagram({ chart, title }: MermaidDiagramProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [svgContent, setSvgContent] = useState<string>('');
  const [renderError, setRenderError] = useState<boolean>(false);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalScale, setModalScale] = useState<number>(1.2);

  useEffect(() => {
    mermaid.initialize({
      startOnLoad: false,
      theme: 'dark',
      securityLevel: 'loose',
      fontFamily: '"Pretendard Variable", Pretendard, "Malgun Gothic", system-ui, sans-serif',
      flowchart: {
        htmlLabels: true,
        curve: 'basis',
        nodeSpacing: 28,
        rankSpacing: 36,
        padding: 14,
      },
      themeVariables: {
        darkMode: true,
        background: '#090d16',
        primaryColor: '#3b82f6',
        primaryTextColor: '#f8fafc',
        primaryBorderColor: '#60a5fa',
        lineColor: '#818cf8',
        secondaryColor: '#6366f1',
        tertiaryColor: '#1e293b',
        fontSize: '14px',
      },
    });

    let isMounted = true;
    const id = `mermaid-${Math.random().toString(36).substring(2, 9)}`;

    async function renderChart() {
      try {
        setRenderError(false);
        const { svg } = await mermaid.render(id, chart);
        if (isMounted) {
          setSvgContent(svg);
        }
      } catch (err) {
        console.error('Mermaid render error:', err);
        if (isMounted) {
          setRenderError(true);
        }
      }
    }

    if (chart) {
      renderChart();
    }

    return () => {
      isMounted = false;
    };
  }, [chart]);

  // ESC 키로 확대 모달 닫기
  useEffect(() => {
    if (!isModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen]);

  if (renderError) {
    return (
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-sm text-slate-300 font-mono">
        <pre className="whitespace-pre-wrap">{chart}</pre>
      </div>
    );
  }

  return (
    <>
      <div
        ref={containerRef}
        onClick={() => {
          setModalScale(1.25);
          setIsModalOpen(true);
        }}
        title="클릭하여 다이어그램 크게 보기"
        className="group relative w-full overflow-x-auto p-5 rounded-2xl bg-slate-950/95 border border-slate-800 hover:border-indigo-500/70 shadow-inner cursor-zoom-in transition-all flex items-center justify-center min-h-[180px] [&>svg]:w-full [&>svg]:max-w-full [&>svg]:h-auto"
      >
        <div
          className="w-full flex items-center justify-center [&>svg]:max-w-full [&>svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: svgContent }}
        />

        {/* 우측 하단 크게 보기 힌트 배지 */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setModalScale(1.25);
            setIsModalOpen(true);
          }}
          className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-slate-900/90 hover:bg-indigo-600 text-slate-300 hover:text-white border border-slate-700 hover:border-indigo-400 text-xs font-semibold flex items-center gap-1.5 shadow-lg transition-all opacity-90 group-hover:opacity-100"
        >
          <Maximize2 className="w-3.5 h-3.5" />
          <span>크게 보기</span>
        </button>
      </div>

      {/* 다이어그램 고해상도 확대 모달 (document.body 포털 렌더링으로 전체화면 보장) */}
      {isModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setIsModalOpen(false)}
            className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-6xl max-h-[90vh] bg-slate-950 border border-slate-700 rounded-3xl shadow-2xl flex flex-col overflow-hidden"
          >
            {/* 모달 헤더 */}
            <div className="px-6 py-4 border-b border-slate-800 bg-slate-900/90 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                  Visual Concept Map
                </span>
                {title && (
                  <h4 className="text-base sm:text-lg font-extrabold text-white truncate mt-0.5">
                    {title}
                  </h4>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setModalScale((s) => Math.max(0.75, +(s - 0.25).toFixed(2)))}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                  title="축소"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="text-xs font-mono font-bold text-slate-300 min-w-[52px] text-center">
                  {Math.round(modalScale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setModalScale((s) => Math.min(2.5, +(s + 0.25).toFixed(2)))}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                  title="확대"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setModalScale(1.25)}
                  className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition"
                  title="기본 배율 초기화"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="ml-2 px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 text-xs font-bold flex items-center gap-1 transition"
                >
                  <X className="w-4 h-4" />
                  <span>닫기</span>
                </button>
              </div>
            </div>

            {/* 모달 본문 다이어그램 영역 */}
            <div className="flex-1 overflow-auto p-8 sm:p-12 flex items-center justify-center bg-slate-950">
              <div
                style={{
                  transform: `scale(${modalScale})`,
                  transformOrigin: 'center center',
                }}
                className="transition-transform duration-150 [&>svg]:min-w-[520px] [&>svg]:max-w-4xl [&>svg]:h-auto"
                dangerouslySetInnerHTML={{ __html: svgContent }}
              />
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
