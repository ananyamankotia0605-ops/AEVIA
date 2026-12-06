import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import type { AnimatedSceneFrame } from '../types/aevia';

interface AnimatedConceptPlayerProps {
  topicTitle: string;
  language: string;
  scenes: AnimatedSceneFrame[];
  audioUrl?: string | null;
  generatingAudio?: boolean;
  onGenerateAudio?: () => void;
}

export const AnimatedConceptPlayer: React.FC<AnimatedConceptPlayerProps> = ({
  topicTitle,
  language,
  scenes,
  audioUrl,
  generatingAudio = false,
  onGenerateAudio,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [sceneIdx, setSceneIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [muteAudio, setMuteAudio] = useState(false);

  const sceneIdxRef = useRef(0);
  const progressRef = useRef(0);
  const isPlayingRef = useRef(false);
  const speedRef = useRef(1);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    sceneIdxRef.current = 0;
    progressRef.current = 0;
    setSceneIdx(0);
    setIsPlaying(false);
  }, [topicTitle, scenes]);

  // Sync HTMLAudioElement if present
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.muted = muteAudio;
    el.playbackRate = speed;
    if (isPlaying && audioUrl) {
      el.play().catch(() => {
        // Autoplay may require user interaction
      });
    } else {
      el.pause();
    }
  }, [isPlaying, muteAudio, speed, audioUrl]);

  // Isolated 60fps Canvas Animation Loop (no per-frame React state updates)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || scenes.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const drawFrame = (now: number) => {
      const rawDt = now - lastTime;
      lastTime = now;
      const dt = Math.min(rawDt, 50);
      const durationMs = 4500 / speedRef.current;

      if (isPlayingRef.current) {
        progressRef.current += dt / durationMs;
        if (progressRef.current >= 1) {
          progressRef.current = 0;
          if (sceneIdxRef.current >= scenes.length - 1) {
            isPlayingRef.current = false;
            setIsPlaying(false);
          } else {
            sceneIdxRef.current += 1;
            setSceneIdx(sceneIdxRef.current);
          }
        }
      }

      const currentIdx = sceneIdxRef.current;
      const w = canvas.width;
      const h = canvas.height;
      const scene = scenes[currentIdx] || scenes[0];
      const t = now * 0.001;

      // Background
      ctx.fillStyle = '#0A0F1C';
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Top Header Bar inside Video
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 0, w, 54);
      ctx.strokeStyle = '#1E293B';
      ctx.beginPath();
      ctx.moveTo(0, 54);
      ctx.lineTo(w, 54);
      ctx.stroke();

      ctx.fillStyle = '#60A5FA';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(
        `SCENE 0${currentIdx + 1} / 0${scenes.length} · ${language.toUpperCase()} · ${scene.visualMode.toUpperCase()}`,
        24,
        24
      );
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(scene.sceneTitle, 24, 44);

      // Code Stage Card (left side)
      const codeX = 28;
      const codeY = 80;
      const codeW = w * 0.44;
      const codeH = 170;

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(codeX, codeY, codeW, codeH);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(codeX, codeY, codeW, codeH);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('LIVE CODE EXECUTION', codeX + 16, codeY + 26);

      // Animated execution highlight bar
      const pulseAlpha = 0.16 + 0.08 * Math.sin(t * 4);
      ctx.fillStyle = `rgba(59, 130, 246, ${pulseAlpha})`;
      ctx.fillRect(codeX + 10, codeY + 52, codeW - 20, 44);
      ctx.strokeStyle = '#3B82F6';
      ctx.strokeRect(codeX + 10, codeY + 52, codeW - 20, 44);

      ctx.fillStyle = '#E2E8F0';
      ctx.font = '14px monospace';
      const trimmedCode =
        scene.codeLine.length > 36 ? scene.codeLine.slice(0, 35) + '…' : scene.codeLine;
      ctx.fillText(trimmedCode, codeX + 20, codeY + 79);

      // Takeaway callout inside left card
      ctx.fillStyle = '#93C5FD';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('KEY POINT:', codeX + 16, codeY + 122);
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '12px sans-serif';
      wrapText(ctx, scene.takeaway, codeX + 16, codeY + 142, codeW - 32, 16, 2);

      // Animated Memory / Variable Boxes (right side)
      const memX = w * 0.5;
      const memY = 80;
      const memW = w * 0.46;
      const memH = 170;

      ctx.fillStyle = '#0F172A';
      ctx.fillRect(memX, memY, memW, memH);
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(memX, memY, memW, memH);

      ctx.fillStyle = '#94A3B8';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('ANIMATED MEMORY & STATE', memX + 16, memY + 26);

      const vars = scene.variables.slice(0, 4);
      const boxGap = 12;
      const boxW =
        vars.length > 0
          ? Math.min(115, (memW - 32 - boxGap * (vars.length - 1)) / vars.length)
          : 120;

      vars.forEach((v, idx) => {
        const bx = memX + 16 + idx * (boxW + boxGap);
        const bob = v.changed ? Math.sin(t * 5 + idx) * 3 : 0;
        const by = memY + 54 + bob;
        const bh = 86;

        ctx.fillStyle = v.changed ? '#0F294A' : '#1E293B';
        ctx.fillRect(bx, by, boxW, bh);
        ctx.strokeStyle = v.changed ? '#38BDF8' : '#475569';
        ctx.lineWidth = v.changed ? 2 : 1;
        ctx.strokeRect(bx, by, boxW, bh);

        ctx.fillStyle = v.changed ? '#7DD3FC' : '#94A3B8';
        ctx.font = 'bold 11px monospace';
        ctx.fillText(v.name.slice(0, 11), bx + 10, by + 24);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 17px monospace';
        ctx.fillText(v.value.slice(0, 10), bx + 10, by + 56);

        if (v.changed) {
          ctx.fillStyle = '#34D399';
          ctx.font = 'bold 10px monospace';
          ctx.fillText('UPDATED', bx + 10, by + 76);
        }
      });

      // Flowing data pulse dot between Code Box & Memory Box
      const travelX = codeX + codeW + (memX - (codeX + codeW)) * ((t * 0.9) % 1);
      ctx.beginPath();
      ctx.arc(travelX, codeY + 74, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#38BDF8';
      ctx.fill();

      // Subtitle / Narration Bar at Bottom
      ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
      ctx.fillRect(28, h - 102, w - 56, 74);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.strokeRect(28, h - 102, w - 56, 74);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '14px sans-serif';
      wrapText(ctx, scene.narration, 44, h - 74, w - 88, 20, 3);

      // Bottom Progress Bar
      const totalProg = (currentIdx + progressRef.current) / Math.max(1, scenes.length);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(0, h - 6, w, 6);
      ctx.fillStyle = '#3B82F6';
      ctx.fillRect(0, h - 6, w * totalProg, 6);

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [scenes, language]);

  const handleTogglePlay = () => {
    if (!isPlaying && sceneIdxRef.current >= scenes.length - 1 && progressRef.current > 0.85) {
      sceneIdxRef.current = 0;
      progressRef.current = 0;
      setSceneIdx(0);
    }
    setIsPlaying((p) => !p);
  };

  const handleRestart = () => {
    sceneIdxRef.current = 0;
    progressRef.current = 0;
    setSceneIdx(0);
    if (audioRef.current) {
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(true);
  };

  if (scenes.length === 0) {
    return null;
  }

  return (
    <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A]">
      {audioUrl && <audio ref={audioRef} src={audioUrl} className="hidden" />}

      {/* Canvas Video Viewport */}
      <div className="bg-[#0A0F1C] w-full overflow-hidden">
        <canvas
          ref={canvasRef}
          width={860}
          height={390}
          className="w-full h-auto block"
        />
      </div>

      {/* Transport & Audio Controls */}
      <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50/80 dark:bg-slate-900/60">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] dark:bg-blue-600 dark:hover:bg-blue-500 cursor-pointer whitespace-nowrap"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? 'Pause Video' : 'Play Animated Video'}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="p-1.5 rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            title="Restart animated video"
            aria-label="Restart animated video"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="hidden sm:flex items-center gap-1 ml-2">
            {scenes.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  sceneIdxRef.current = idx;
                  progressRef.current = 0;
                  setSceneIdx(idx);
                }}
                className={`px-2 py-1 text-[11px] font-mono font-semibold rounded-sm border cursor-pointer tabular-nums ${
                  sceneIdx === idx
                    ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                }`}
              >
                0{idx + 1}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded-sm overflow-hidden text-xs font-mono">
            {[0.8, 1, 1.25].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSpeed(s)}
                className={`px-2 py-1 cursor-pointer tabular-nums ${
                  speed === s
                    ? 'bg-[#0F294A] text-white dark:bg-blue-600'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300'
                }`}
              >
                {s}x
              </button>
            ))}
          </div>

          {audioUrl ? (
            <button
              type="button"
              onClick={() => setMuteAudio((m) => !m)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {muteAudio ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {muteAudio ? 'Unmute Voice' : 'AI Voice On'}
            </button>
          ) : onGenerateAudio ? (
            <button
              type="button"
              disabled={generatingAudio}
              onClick={onGenerateAudio}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-sm border border-[#0F294A] text-[#0F294A] dark:border-blue-500 dark:text-blue-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5" />
              {generatingAudio ? 'Generating AI Voice...' : 'Add AI Voiceover'}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
};

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      line = words[i];
      currentY += lineHeight;
      lineCount++;
      if (lineCount >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        const truncated =
          ctx.measureText(rest).width > maxWidth ? rest.slice(0, 62) + '…' : rest;
        ctx.fillText(truncated, x, currentY);
        return;
      }
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
  }
}
