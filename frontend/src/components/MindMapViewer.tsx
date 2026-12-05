'use client';

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  MarkerType,
  Node,
  Edge,
  Handle,
  Position,
  ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import confetti from 'canvas-confetti';
import { SubjectInfo, KeyTopic } from '../types/exam';
import MermaidDiagram from './MermaidDiagram';
import { generateTopicDiagram } from '../utils/diagramGenerator';
import {
  Layers,
  FolderTree,
  FileText,
  CheckCircle2,
  X,
  Trophy,
  Flame,
  ChevronRight,
  ChevronDown,
  BookOpen,
  Compass,
  Lightbulb,
  Video,
  Hash,
  GitBranch,
  Maximize2,
  Minimize2,
  Type,
  ChevronsUpDown,
} from 'lucide-react';

interface MindMapViewerProps {
  subjects: SubjectInfo[];
  selectedSubjectCode: string;
  onSelectSubjectCode: (code: string) => void;
  masteredTopics: Record<string, boolean>;
  onToggleMastery: (topicId: string) => void;
}

// 1. Root 과목 커스텀 노드 (가독성 확대)
function RootSubjectNode({ data }: { data: any }) {
  return (
    <div className="relative px-7 py-5 rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white shadow-2xl border-2 border-indigo-400/60 min-w-[270px] text-center transition-all hover:scale-[1.03]">
      <div className="text-xs font-bold uppercase tracking-wider text-blue-200 mb-1.5 flex items-center justify-center gap-1.5">
        <Layers className="w-4 h-4 text-blue-300" />
        {data.code}
      </div>
      <div className="text-lg font-extrabold tracking-tight leading-snug drop-shadow-sm">
        {data.label}
      </div>
      <div className="mt-2.5 text-xs text-indigo-100/95 bg-white/15 rounded-full px-3.5 py-1 inline-block font-semibold">
        총 {data.subcatCount}개 카테고리 · {data.topicCount}개 토픽
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-3.5 !h-3.5 !bg-blue-400 !border-2 !border-white"
      />
    </div>
  );
}

// 2. 세부 카테고리 커스텀 노드 (14px 선명 폰트 & 펼침 아이콘)
function SubcategoryNode({ data }: { data: any }) {
  return (
    <div
      onClick={data.onToggleExpand}
      className={`relative px-4 py-3.5 rounded-xl border transition-all cursor-pointer min-w-[265px] max-w-[335px] shadow-md hover:shadow-lg ${
        data.isExpanded
          ? 'bg-slate-900 border-indigo-400 text-white shadow-indigo-500/25 ring-1 ring-indigo-500/40'
          : 'bg-slate-900/95 border-slate-700 text-slate-200 hover:border-slate-500'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-indigo-400 !border-2 !border-slate-900"
      />
      <div className="flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0">
          {data.isExpanded ? (
            <ChevronDown className="w-4 h-4 shrink-0 text-indigo-400" />
          ) : (
            <ChevronRight className="w-4 h-4 shrink-0 text-slate-400" />
          )}
          <span className="text-sm font-bold truncate leading-snug">{data.label}</span>
        </div>
        <span
          className={`text-xs px-2 py-0.5 rounded-full font-mono font-bold shrink-0 ${
            data.isExpanded
              ? 'bg-indigo-500/30 text-indigo-200'
              : 'bg-slate-800 text-slate-300'
          }`}
        >
          {data.topicCount}
        </span>
      </div>
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2.5 !h-2.5 !bg-indigo-400 !border-2 !border-slate-900"
      />
    </div>
  );
}

// 3. 기출 토픽 노드 (14px 굵은 제목 + 선택 하이라이트)
function TopicNode({ data }: { data: any }) {
  const isMastered = !!data.isMastered;
  const isSelected = !!data.isSelected;

  return (
    <div
      onClick={data.onClick}
      className={`relative px-4 py-3 rounded-xl border transition-all cursor-pointer min-w-[285px] max-w-[360px] text-left shadow-md ${
        isSelected
          ? 'bg-indigo-950/90 border-indigo-400 text-white ring-2 ring-indigo-400/80 shadow-indigo-500/30 scale-[1.02]'
          : isMastered
          ? 'bg-emerald-950/50 border-emerald-500/80 text-emerald-100 hover:bg-emerald-900/60 shadow-emerald-500/10'
          : 'bg-slate-900/95 border-slate-700/90 text-slate-100 hover:border-blue-400 hover:bg-slate-800/90'
      }`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2.5 !h-2.5 !bg-blue-400 !border !border-slate-900"
      />
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <FileText
            className={`w-4 h-4 shrink-0 ${
              isSelected
                ? 'text-indigo-300'
                : isMastered
                ? 'text-emerald-400'
                : 'text-blue-400'
            }`}
          />
          <span className="text-sm font-bold truncate leading-snug">{data.label}</span>
        </div>
        {isMastered ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        ) : (
          <span className="text-[11px] px-2 py-0.5 bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded-md font-mono font-semibold shrink-0">
            {data.probability}
          </span>
        )}
      </div>
      <div className="text-xs text-slate-300/90 line-clamp-1 leading-relaxed">
        {data.summary}
      </div>
    </div>
  );
}

const nodeTypes = {
  rootSubject: RootSubjectNode,
  subcategory: SubcategoryNode,
  topic: TopicNode,
};

export default function MindMapViewer({
  subjects,
  selectedSubjectCode,
  onSelectSubjectCode,
  masteredTopics,
  onToggleMastery,
}: MindMapViewerProps) {
  const currentSubject = useMemo(() => {
    if (!subjects || subjects.length === 0) return null;
    if (selectedSubjectCode === 'ALL') return subjects[0];
    return subjects.find((s) => s.code === selectedSubjectCode) || subjects[0];
  }, [subjects, selectedSubjectCode]);

  const [rfInstance, setRfInstance] = useState<ReactFlowInstance | null>(null);
  const [expandedCats, setExpandedCats] = useState<Record<string, boolean>>({});
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [largeText, setLargeText] = useState<boolean>(false);

  const [activeTopic, setActiveTopic] = useState<{
    subject: SubjectInfo;
    categoryTitle: string;
    topic: KeyTopic;
  } | null>(null);

  // 글자 크기 설정 유지
  useEffect(() => {
    try {
      const savedSize = localStorage.getItem('passforge_large_text');
      if (savedSize === 'true') setLargeText(true);
    } catch {}
  }, []);

  const toggleLargeText = () => {
    setLargeText((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('passforge_large_text', String(next));
      } catch {}
      return next;
    });
  };

  // 과목 변경 시 첫 1개 카테고리를 자동 펼쳐 초기 배율이 크게(0.75~1.0x) 유지되도록 조정
  useEffect(() => {
    if (currentSubject?.subcategories && currentSubject.subcategories.length > 0) {
      const firstCat = currentSubject.subcategories[0];
      setExpandedCats({ [firstCat.cat_id]: true });
      // 과목 전환 시 첫 번째 토픽을 자동 선택하지 않거나 이전 다른 과목 드로어 닫기
      setActiveTopic((prev) =>
        prev && prev.subject.code !== currentSubject.code ? null : prev
      );
    }
  }, [currentSubject?.code]);

  // 과목 전환 또는 전체화면 전환 시 읽기 좋은 배율로 뷰 정렬
  useEffect(() => {
    if (!rfInstance) return;
    const timer = setTimeout(() => {
      rfInstance.fitView({ padding: 0.14, minZoom: 0.72, maxZoom: 1.05, duration: 250 });
    }, 60);
    return () => clearTimeout(timer);
  }, [currentSubject?.code, isFullscreen, rfInstance]);

  const toggleCategoryExpand = useCallback((catId: string) => {
    setExpandedCats((prev) => ({
      ...prev,
      [catId]: !prev[catId],
    }));
  }, []);

  const allExpanded = useMemo(() => {
    if (!currentSubject?.subcategories?.length) return false;
    return currentSubject.subcategories.every((c) => !!expandedCats[c.cat_id]);
  }, [currentSubject, expandedCats]);

  const handleToggleAllCategories = () => {
    if (!currentSubject?.subcategories) return;
    if (allExpanded) {
      const first = currentSubject.subcategories[0];
      setExpandedCats(first ? { [first.cat_id]: true } : {});
    } else {
      const next: Record<string, boolean> = {};
      currentSubject.subcategories.forEach((c) => {
        next[c.cat_id] = true;
      });
      setExpandedCats(next);
    }
  };

  // 그래프 노드 & 엣지 계산 (넓고 선명한 수평 계층 레이아웃)
  const { initialNodes, initialEdges } = useMemo(() => {
    if (!currentSubject) return { initialNodes: [], initialEdges: [] };

    const nodes: Node[] = [];
    const edges: Edge[] = [];

    const subcats = currentSubject.subcategories || [];
    const totalTopicsCount = subcats.reduce((sum, c) => sum + (c.topics?.length || 0), 0);

    const rootId = `root_${currentSubject.code}`;
    const rootX = 30;
    const catX = 390;
    const topicX = 800;

    let currentY = 0;
    const catGapY = 74;
    const topicGapY = 82;

    const catPositions: { id: string; x: number; y: number }[] = [];

    subcats.forEach((cat) => {
      const catId = cat.cat_id;
      const isExpanded = !!expandedCats[catId];
      const topics = cat.topics || [];

      const startY = currentY;
      const expandedBlockHeight = isExpanded ? Math.max(topics.length * topicGapY, catGapY) : catGapY;
      const catNodeY = isExpanded ? startY + (expandedBlockHeight - topicGapY) / 2 : startY;

      catPositions.push({
        id: catId,
        x: catX,
        y: catNodeY,
      });

      if (isExpanded) {
        topics.forEach((topic, tIdx) => {
          const topicId = topic.id;
          const isMastered = !!masteredTopics[topicId];
          const isSelected = activeTopic?.topic.id === topicId;
          const topicY = startY + tIdx * topicGapY;

          nodes.push({
            id: topicId,
            type: 'topic',
            position: { x: topicX, y: topicY },
            data: {
              label: topic.title,
              summary: topic.core_concepts,
              probability: topic.probability,
              isMastered,
              isSelected,
              onClick: () => {
                setActiveTopic({
                  subject: currentSubject,
                  categoryTitle: cat.cat_name,
                  topic,
                });
              },
            },
          });

          edges.push({
            id: `edge_${catId}_${topicId}`,
            source: catId,
            target: topicId,
            type: 'smoothstep',
            animated: isSelected || isMastered,
            style: {
              stroke: isSelected ? '#818cf8' : isMastered ? '#10b981' : '#475569',
              strokeWidth: isSelected ? 2.5 : isMastered ? 2 : 1.5,
            },
          });
        });

        currentY += expandedBlockHeight + 24;
      } else {
        currentY += catGapY;
      }
    });

    const rootY = currentY > 0 ? currentY / 2 - 55 : 200;

    nodes.push({
      id: rootId,
      type: 'rootSubject',
      position: { x: rootX, y: rootY },
      data: {
        code: currentSubject.code,
        label: currentSubject.name,
        subcatCount: subcats.length,
        topicCount: totalTopicsCount,
      },
    });

    subcats.forEach((cat, catIdx) => {
      const catId = cat.cat_id;
      const pos = catPositions[catIdx];
      const isExpanded = !!expandedCats[catId];

      nodes.push({
        id: catId,
        type: 'subcategory',
        position: { x: pos.x, y: pos.y },
        data: {
          label: cat.cat_name,
          topicCount: cat.topics?.length || 0,
          isExpanded,
          onToggleExpand: () => toggleCategoryExpand(catId),
        },
      });

      edges.push({
        id: `edge_root_${catId}`,
        source: rootId,
        target: catId,
        type: 'smoothstep',
        animated: isExpanded,
        style: {
          stroke: isExpanded ? '#6366f1' : '#334155',
          strokeWidth: isExpanded ? 2.5 : 1.5,
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: isExpanded ? '#6366f1' : '#334155',
          width: 14,
          height: 14,
        },
      });
    });

    return { initialNodes: nodes, initialEdges: edges };
  }, [currentSubject, expandedCats, masteredTopics, activeTopic?.topic.id, toggleCategoryExpand]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  const triggerMasteryCelebration = (topicId: string) => {
    const isNowMastered = !masteredTopics[topicId];
    onToggleMastery(topicId);

    if (isNowMastered) {
      confetti({
        particleCount: 55,
        spread: 60,
        origin: { y: 0.7 },
        colors: ['#10b981', '#6366f1', '#f59e0b', '#3b82f6'],
      });
    }
  };

  const currentMasteryStats = useMemo(() => {
    if (!currentSubject) return { total: 0, mastered: 0, percentage: 0 };
    let total = 0;
    let mastered = 0;
    currentSubject.subcategories?.forEach((cat) => {
      cat.topics?.forEach((t) => {
        total++;
        if (masteredTopics[t.id]) mastered++;
      });
    });
    return {
      total,
      mastered,
      percentage: total > 0 ? Math.round((mastered / total) * 100) : 0,
    };
  }, [currentSubject, masteredTopics]);

  return (
    <div
      className={`${
        isFullscreen
          ? 'fixed inset-2 sm:inset-4 z-50 h-auto'
          : 'relative w-full h-[84vh] min-h-[820px]'
      } rounded-3xl bg-slate-950 border border-slate-800 overflow-hidden shadow-2xl flex flex-col transition-all`}
    >
      {/* 1. 상단 컨트롤 헤더 (2열 배치: 과목 탭 레일 + 도구/정복률 바) */}
      <div className="border-b border-slate-800 bg-slate-900/95 backdrop-blur z-10 shrink-0">
        {/* 상단 1행: 과목 선택 탭 + 전체화면 버튼 */}
        <div className="px-5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
            {subjects.map((sub) => {
              const isSelected =
                (selectedSubjectCode === 'ALL' && subjects[0]?.code === sub.code) ||
                selectedSubjectCode === sub.code;
              return (
                <button
                  key={sub.code}
                  onClick={() => onSelectSubjectCode(sub.code)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all flex items-center gap-2 shrink-0 ${
                    isSelected
                      ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-blue-400'
                      : 'bg-slate-800/90 text-slate-300 hover:text-white hover:bg-slate-750 border border-slate-700/60'
                  }`}
                >
                  <span className="w-5 h-5 rounded-md bg-white/15 flex items-center justify-center text-xs font-mono">
                    {sub.subject_no}
                  </span>
                  <span>{sub.name}</span>
                  <span className="text-[11px] px-1.5 py-0.5 rounded bg-black/25 font-mono text-slate-300">
                    {sub.code}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 우측 뷰 유틸리티 버튼 */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleAllCategories}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition"
              title="카테고리 전체 펼치기 / 접기"
            >
              <ChevronsUpDown className="w-3.5 h-3.5 text-indigo-400" />
              <span className="hidden md:inline">{allExpanded ? '기본 접기' : '모두 펼치기'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsFullscreen((f) => !f)}
              className="px-3 py-2 rounded-xl bg-indigo-600/20 hover:bg-indigo-600 text-indigo-300 hover:text-white border border-indigo-500/40 text-xs font-bold flex items-center gap-1.5 transition"
              title={isFullscreen ? '기본 크기로 돌아가기' : '전체화면으로 넓게 보기'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">전체화면 종료</span>
                </>
              ) : (
                <>
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">전체화면</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 상단 2행: 현재 과목 설명 + 과목 정복률 게이지 */}
        <div className="px-5 py-2.5 border-t border-slate-800/80 bg-slate-950/70 flex items-center justify-between gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-2.5 text-slate-300 min-w-0">
            <span className="font-bold text-indigo-400 shrink-0 flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              {currentSubject?.name}
            </span>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-slate-400 text-xs truncate hidden sm:inline">
              {currentSubject?.description}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-1.5 font-bold text-slate-200 text-xs sm:text-sm">
              <Trophy className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">정복률</span>
              <span className="text-emerald-400 font-mono font-extrabold">
                {currentMasteryStats.percentage}%
              </span>
              <span className="text-slate-400 text-xs font-normal">
                ({currentMasteryStats.mastered}/{currentMasteryStats.total})
              </span>
            </div>
            <div className="w-28 sm:w-32 h-2.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700/60">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400 transition-all duration-500 rounded-full"
                style={{ width: `${currentMasteryStats.percentage}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 2. 본문 영역: 좌측 마인드맵 캔버스 + 우측 와이드 상세 학습 패널 (나란히 분할, 상단 잘림 제로) */}
      <div className="flex-1 flex min-h-0 relative overflow-hidden">
        {/* 좌측 React Flow 마인드맵 캔버스 */}
        <div className="flex-1 h-full relative min-w-0">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onInit={setRfInstance}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.14, minZoom: 0.72, maxZoom: 1.08 }}
            minZoom={0.25}
            maxZoom={1.8}
            proOptions={{ hideAttribution: true }}
            className="bg-slate-950"
          >
            <Background color="#334155" gap={24} size={1.3} />
            <Controls />
          </ReactFlow>

          {/* 캔버스 하단 조작 가이드 팁 */}
          <div className="absolute bottom-4 left-14 z-10 pointer-events-none hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-full bg-slate-900/90 border border-slate-700/80 backdrop-blur text-xs text-slate-300 shadow-lg">
            <Compass className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>마우스 휠 줌/드래그 이동 · 카테고리 클릭 시 토픽 펼침 · 토픽 클릭 시 우측 상세 족보 열림</span>
          </div>
        </div>

        {/* 우측 상세 학습 패널 (기존 460px 오버레이 ➔ 620~720px 와이드 분할 패널 & 폰트 확대) */}
        {activeTopic && (
          <aside className="absolute inset-0 lg:static lg:inset-auto w-full lg:w-[580px] xl:w-[660px] 2xl:w-[740px] shrink-0 bg-slate-900/98 backdrop-blur-xl border-l border-slate-800 px-6 sm:px-8 py-6 shadow-2xl z-20 overflow-y-auto flex flex-col">
            {/* 패널 상단 바: 카테고리 표시 + 글자 크기 조절 + 닫기 */}
            <div className="flex items-center justify-between gap-3 pb-4 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2.5 py-1 rounded-lg bg-blue-500/20 text-blue-300 border border-blue-500/30 font-mono text-xs font-bold shrink-0">
                  {activeTopic.subject.code}
                </span>
                <span className="text-sm text-slate-300 font-semibold truncate">
                  {activeTopic.categoryTitle}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={toggleLargeText}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold border flex items-center gap-1.5 transition ${
                    largeText
                      ? 'bg-indigo-600 text-white border-indigo-400 shadow'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white hover:bg-slate-750'
                  }`}
                  title="상세 학습 본문 글자 크기 전환"
                >
                  <Type className="w-3.5 h-3.5" />
                  <span>{largeText ? '글자 크게 켜짐' : '글자 크게'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTopic(null)}
                  className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
                  title="상세 패널 닫기"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* 패널 본문 콘텐츠 */}
            <div className="mt-6 space-y-6 flex-1">
              {/* 토픽 헤더 (배지 잘림 완전 해결 & 큼직한 타이틀) */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <span className="text-xs sm:text-sm px-3 py-1 bg-amber-500/15 text-amber-300 border border-amber-500/30 rounded-lg font-bold flex items-center gap-1.5">
                    <Flame className="w-4 h-4 text-amber-400" />
                    출제 비중 {activeTopic.topic.probability}
                  </span>
                </div>
                <h3
                  className={`${
                    largeText ? 'text-2xl sm:text-[26px]' : 'text-xl sm:text-2xl'
                  } font-extrabold text-white leading-snug tracking-tight`}
                >
                  {activeTopic.topic.title}
                </h3>
              </div>

              {/* 0. 시각화 개념 다이어그램 (클릭 시 전체 확대 모달 지원) */}
              {(() => {
                const diagramCode = generateTopicDiagram(activeTopic.topic);
                return (
                  <div className="space-y-2.5">
                    <div className="text-sm font-bold text-indigo-300 flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <GitBranch className="w-4 h-4 text-indigo-400" />
                        핵심 구조 & 시각화 다이어그램
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-200 border border-indigo-500/30 font-medium">
                        클릭 시 확대
                      </span>
                    </div>
                    <MermaidDiagram chart={diagramCode} title={activeTopic.topic.title} />
                  </div>
                );
              })()}

              {/* 1. 핵심 개념 이론 */}
              <div className="p-5 sm:p-6 rounded-2xl bg-slate-950/75 border border-slate-800 shadow-inner">
                <div
                  className={`${
                    largeText ? 'text-base' : 'text-sm'
                  } font-bold text-blue-400 flex items-center gap-2 mb-3`}
                >
                  <BookOpen className="w-4 h-4" />
                  핵심 개념 이론
                </div>
                <p
                  className={`${
                    largeText ? 'text-lg leading-8' : 'text-base leading-7'
                  } text-slate-100 font-normal break-keep`}
                >
                  {activeTopic.topic.core_concepts}
                </p>
              </div>

              {/* 2. 유튜브 명강의 요약 특강 */}
              {activeTopic.topic.youtube_tips && (
                <div className="p-5 sm:p-6 rounded-2xl bg-rose-950/25 border border-rose-900/45 space-y-3">
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 text-rose-300 font-bold ${
                      largeText ? 'text-base' : 'text-sm'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Video className="w-4 h-4 text-rose-400" />
                      <span>유튜브 명강의 요약 특강</span>
                    </div>
                    <span className="text-xs px-2.5 py-1 bg-rose-500/15 rounded-full border border-rose-500/30 text-rose-200">
                      {activeTopic.topic.youtube_tips.channel}
                    </span>
                  </div>
                  <div
                    className={`${
                      largeText ? 'text-[17px] leading-8' : 'text-[15px] leading-7'
                    } text-slate-200 whitespace-pre-line font-sans break-keep`}
                  >
                    {activeTopic.topic.youtube_tips.lecture_summary}
                  </div>
                </div>
              )}

              {/* 3. 실기 서술/단답형 합격 포인트 */}
              {activeTopic.topic.practical_point && (
                <div className="p-5 sm:p-6 rounded-2xl bg-emerald-950/25 border border-emerald-900/45">
                  <div
                    className={`${
                      largeText ? 'text-base' : 'text-sm'
                    } font-bold text-emerald-300 flex items-center gap-2 mb-3`}
                  >
                    <Lightbulb className="w-4 h-4 text-emerald-400" />
                    실기 서술/단답형 합격 포인트
                  </div>
                  <p
                    className={`${
                      largeText ? 'text-lg leading-8' : 'text-base leading-7'
                    } text-emerald-50/95 font-normal break-keep`}
                  >
                    {activeTopic.topic.practical_point}
                  </p>
                </div>
              )}

              {/* 4. 연관 키워드 태그 */}
              {activeTopic.topic.related_terms && activeTopic.topic.related_terms.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                    <Hash className="w-4 h-4 text-indigo-400" />
                    <span>연관 핵심 키워드</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeTopic.topic.related_terms.map((term, idx) => (
                      <span
                        key={idx}
                        className={`${
                          largeText ? 'text-sm px-3.5 py-1.5' : 'text-xs sm:text-sm px-3 py-1.5'
                        } bg-slate-800/90 text-slate-200 border border-slate-700/80 rounded-xl font-mono font-medium`}
                      >
                        #{term}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 하단 마스터리 완료 버튼 */}
            {(() => {
              const topicId = activeTopic.topic.id;
              const isMastered = !!masteredTopics[topicId];

              return (
                <div className="pt-5 border-t border-slate-800 mt-6 shrink-0">
                  <button
                    type="button"
                    onClick={() => triggerMasteryCelebration(topicId)}
                    className={`w-full py-4 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-all shadow-lg ${
                      isMastered
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/30'
                        : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white shadow-indigo-600/30'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {isMastered ? '정복 완료됨 (다시 복습하기)' : '이 토픽 완벽 정복! (마스터 체크)'}
                  </button>
                </div>
              );
            })()}
          </aside>
        )}
      </div>
    </div>
  );
}
