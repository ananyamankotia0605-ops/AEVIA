import React, { useEffect, useState } from 'react';
import { ArrowDown, GitBranch, Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import type { FlowchartNodeItem } from '../types/aevia';

interface InteractiveFlowchartProps {
  title: string;
  nodes: FlowchartNodeItem[];
}

export const InteractiveFlowchart: React.FC<InteractiveFlowchartProps> = ({ title, nodes }) => {
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [playing, setPlaying] = useState<boolean>(false);

  useEffect(() => {
    setActiveIdx(0);
    setPlaying(false);
  }, [title, nodes]);

  useEffect(() => {
    if (!playing || nodes.length === 0) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => {
        if (prev >= nodes.length - 1) {
          setPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [playing, nodes.length]);

  const activeNode = nodes[activeIdx] || nodes[0];

  const getKindBadge = (kind: string) => {
    const normalized = kind.toLowerCase();
    if (normalized === 'start') return 'START';
    if (normalized === 'end') return 'END';
    if (normalized === 'decision') return 'DECISION';
    if (normalized === 'loop') return 'LOOP';
    return 'STEP';
  };

  const getNodeShapeClass = (kind: string, isActive: boolean) => {
    const normalized = kind.toLowerCase();
    const base = isActive
      ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600 shadow-sm'
      : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-[#0A0F1C] dark:text-slate-100 hover:border-[#0F294A] dark:hover:border-blue-400';

    if (normalized === 'start' || normalized === 'end') {
      return `${base} rounded-full`;
    }
    if (normalized === 'decision' || normalized === 'loop') {
      return `${base} rounded-sm border-2`;
    }
    return `${base} rounded-sm`;
  };

  if (nodes.length === 0) {
    return (
      <div className="p-6 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
        No flowchart nodes available yet.
      </div>
    );
  }

  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
      {/* Header & Controls */}
      <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/50">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Interactive Execution Flowchart
          </div>
          <h3 className="font-display text-base font-bold text-[#0A0F1C] dark:text-white">
            {title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (!playing && activeIdx >= nodes.length - 1) setActiveIdx(0);
              setPlaying((p) => !p);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause Trace' : 'Animate Flow'}
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setActiveIdx((i) => (i + 1) % nodes.length);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <StepForward className="w-3.5 h-3.5" />
            Next Step
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setActiveIdx(0);
            }}
            className="p-1.5 rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Reset flowchart trace"
            aria-label="Reset flowchart trace"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Flowchart Canvas + Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
        {/* Visual Diagram Column */}
        <div className="lg:col-span-7 p-6 bg-[#F8FAFC] dark:bg-[#090D16] flex flex-col items-center">
          <div className="w-full max-w-md space-y-1">
            {nodes.map((node, idx) => {
              const isActive = idx === activeIdx;
              const isVisited = idx < activeIdx;
              const isDecisionOrLoop =
                node.kind.toLowerCase() === 'decision' || node.kind.toLowerCase() === 'loop';

              return (
                <div key={node.id || idx} className="flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setPlaying(false);
                      setActiveIdx(idx);
                    }}
                    className={`w-full px-5 py-3 border text-left transition-all duration-150 cursor-pointer flex items-center justify-between gap-3 ${getNodeShapeClass(
                      node.kind,
                      isActive
                    )} ${isVisited && !isActive ? 'opacity-80' : ''}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`font-mono text-[11px] font-bold px-2 py-0.5 border tabular-nums shrink-0 ${
                          isActive
                            ? 'border-white/30 bg-white/15 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {String(node.stepNum || idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate">{node.label}</div>
                        <div
                          className={`text-[11px] font-mono truncate mt-0.5 ${
                            isActive ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {node.codeLine}
                        </div>
                      </div>
                    </div>

                    <span
                      className={`font-mono text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                        isActive ? 'text-blue-100' : 'text-slate-400'
                      }`}
                    >
                      {getKindBadge(node.kind)}
                    </span>
                  </button>

                  {idx < nodes.length - 1 && (
                    <div className="flex flex-col items-center py-1 text-slate-400 dark:text-slate-600">
                      {isDecisionOrLoop ? (
                        <div className="flex items-center gap-3 text-[10px] font-mono py-0.5">
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <GitBranch className="w-3 h-3" />
                            {node.yesLabel || 'Yes → continue'}
                          </span>
                          <span>|</span>
                          <span className="text-amber-700 dark:text-amber-400 font-semibold">
                            {node.noLabel || 'No → exit/branch'}
                          </span>
                        </div>
                      ) : null}
                      <ArrowDown
                        className={`w-4 h-4 ${
                          isActive ? 'text-[#0F294A] dark:text-blue-400' : ''
                        }`}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step Inspector Panel */}
        <div className="lg:col-span-5 p-6 flex flex-col justify-between gap-6 bg-white dark:bg-[#0F172A]">
          {activeNode && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <span className="font-mono text-xs font-semibold text-[#0F294A] dark:text-blue-400 tabular-nums">
                  STEP {String(activeNode.stepNum || activeIdx + 1).padStart(2, '0')} OF{' '}
                  {String(nodes.length).padStart(2, '0')}
                </span>
                <span className="font-mono text-[11px] uppercase text-slate-500">
                  {getKindBadge(activeNode.kind)}
                </span>
              </div>

              <div>
                <h4 className="font-display text-lg font-bold text-[#0A0F1C] dark:text-white">
                  {activeNode.label}
                </h4>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed mt-2">
                  {activeNode.explanation}
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                  Code Executing Here
                </div>
                <pre className="p-3.5 bg-[#0A0F1C] text-slate-100 text-xs font-mono overflow-x-auto border border-slate-800">
                  {activeNode.codeLine}
                </pre>
              </div>

              {(activeNode.kind.toLowerCase() === 'decision' ||
                activeNode.kind.toLowerCase() === 'loop') && (
                <div className="p-3.5 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1 text-xs">
                  <div className="font-semibold text-[#0A0F1C] dark:text-white">
                    Branch Paths
                  </div>
                  <div className="text-emerald-700 dark:text-emerald-400">
                    True: {activeNode.yesLabel || 'Proceed inside block'}
                  </div>
                  <div className="text-amber-700 dark:text-amber-400">
                    False: {activeNode.noLabel || 'Skip or exit block'}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            Click any block on the left to inspect its plain-English meaning and exact code line.
          </div>
        </div>
      </div>
    </div>
  );
};
