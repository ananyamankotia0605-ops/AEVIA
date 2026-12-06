import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { Syllabus, VisualLessonBundle } from '../types/aevia';

interface GameChallengeDeck {
  title: string;
  language: string;
  prompt: string;
  correctTokens: string[];
  bugTokens: string[];
  tip: string;
}

interface FlowchartPuzzle {
  id: string;
  title: string;
  language: string;
  easyGoal: string;
  orderedSteps: { label: string; code: string; reason: string }[];
  sortCards: { text: string; isValid: boolean; why: string }[];
}

const BUILTIN_ARCADE_DECKS: GameChallengeDeck[] = [
  {
    title: 'Loops & Iteration',
    language: 'Python / C',
    prompt: 'Catch valid loop outputs & keywords — dodge runtime traps!',
    correctTokens: ['for i in range(3)', 'i++', '0, 1, 2', 'while(n>0)', 'break;', 'continue;'],
    bugTokens: ['while(true)', 'i--', 'Off-by-1', 'InfLoop', 'SegFault', 'NullPtr'],
    tip: 'Always check the loop update condition so your loop moves closer to stopping.',
  },
  {
    title: 'Arrays & Pointers',
    language: 'C / C++',
    prompt: 'Collect safe array/pointer expressions — avoid memory errors!',
    correctTokens: ['arr[0]', 'int *p = &x', 'sizeof(arr)', 'malloc()', 'free(p)', 'index < n'],
    bugTokens: ['arr[n]', 'Dangling*', 'BufferOvfl', 'NullDeref', 'Leak()', 'WildPtr'],
    tip: 'Valid array indices always run from 0 up to size - 1.',
  },
  {
    title: 'Functions & Recursion',
    language: 'Java / JS',
    prompt: 'Grab clean function building blocks — dodge stack crashes!',
    correctTokens: ['return n*f(n-1)', 'baseCase', 'if(n==0)', 'param x', 'void fn()', 'callStack'],
    bugTokens: ['NoBaseCase', 'StackOvfl', 'Unreachable', 'InfiniteRec', 'MissingRet', 'NaN'],
    tip: 'Every recursive function needs a base case that stops the calls cleanly.',
  },
  {
    title: 'SQL & Logic',
    language: 'SQL',
    prompt: 'Collect valid SQL clauses & queries — avoid bad query bugs!',
    correctTokens: ['SELECT *', 'WHERE id=1', 'GROUP BY', 'ORDER BY', 'INNER JOIN', 'HAVING'],
    bugTokens: ['DROP ALL', 'NULL == NULL', 'Cartesian', 'NoWHERE', 'SyntaxErr', 'Deadlock'],
    tip: 'Use WHERE to filter individual rows before GROUP BY aggregates them.',
  },
];

const BUILTIN_PUZZLES: FlowchartPuzzle[] = [
  {
    id: 'swap',
    title: 'Swap Two Variables Safely',
    language: 'C / Python',
    easyGoal: 'Swap values of A and B without losing either value.',
    orderedSteps: [
      { label: 'Start with A = 5, B = 9', code: 'int a = 5, b = 9;', reason: 'Initial values stored in memory.' },
      { label: 'Save A into temp cup', code: 'int temp = a;', reason: 'Prevents overwriting A before copying it.' },
      { label: 'Copy B into A', code: 'a = b;', reason: 'Now A holds 9, while temp safely holds 5.' },
      { label: 'Copy temp into B', code: 'b = temp;', reason: 'Now B gets the original A (5). Swap complete!' },
    ],
    sortCards: [
      { text: 'temp = a; a = b; b = temp;', isValid: true, why: 'Correct 3-step swap using a temporary variable.' },
      { text: 'a = b; b = a;', isValid: false, why: 'Bug! Assigning a = b first erases the original value of a.' },
      { text: 'a, b = b, a (in Python)', isValid: true, why: 'Python tuple unpacking swaps both sides simultaneously.' },
      { text: 'int temp; a = temp;', isValid: false, why: 'Bug! temp is uninitialized garbage memory.' },
    ],
  },
  {
    id: 'max-array',
    title: 'Find Largest Number in an Array',
    language: 'Java / C++',
    easyGoal: 'Scan every element and track the biggest number seen so far.',
    orderedSteps: [
      { label: 'Assume first item is max', code: 'int max = arr[0];', reason: 'Start with a real element from the array (not 0, in case values are negative).' },
      { label: 'Loop i from 1 to n - 1', code: 'for (int i = 1; i < n; i++)', reason: 'Visit each remaining item one by one.' },
      { label: 'Compare arr[i] > max', code: 'if (arr[i] > max) max = arr[i];', reason: 'Update max whenever we find a bigger element.' },
      { label: 'Return final max', code: 'return max;', reason: 'After checking all items, max holds the largest value.' },
    ],
    sortCards: [
      { text: 'max = arr[0]', isValid: true, why: 'Works cleanly even when all array elements are negative.' },
      { text: 'for (i = 0; i <= arr.length; i++)', isValid: false, why: 'Bug! <= causes an IndexOutOfBounds error at the end.' },
      { text: 'if (arr[i] > max) max = arr[i];', isValid: true, why: 'Correct comparison and update condition.' },
      { text: 'max = 0 (for negative numbers)', isValid: false, why: 'Bug! If array is [-5, -2], initializing max=0 gives wrong answer 0.' },
    ],
  },
  {
    id: 'binary-search',
    title: 'Binary Search Flow',
    language: 'Python / C++',
    easyGoal: 'Cut a sorted list in half each step to find a target fast.',
    orderedSteps: [
      { label: 'Set low = 0 and high = n - 1', code: 'low = 0; high = n - 1', reason: 'Start with the full sorted array range.' },
      { label: 'Loop while low <= high', code: 'while (low <= high)', reason: 'Stop if the search window becomes empty.' },
      { label: 'Check middle element', code: 'mid = (low + high) // 2', reason: 'Inspect the center item of the current window.' },
      { label: 'Discard left or right half', code: 'if arr[mid] < target: low = mid + 1', reason: 'Shrink range by half based on comparison.' },
    ],
    sortCards: [
      { text: 'Requires a sorted array first', isValid: true, why: 'Binary search relies on sorted order to discard half safely.' },
      { text: 'Time complexity is O(log n)', isValid: true, why: 'Halving the search space each step takes logarithmic time.' },
      { text: 'Works on unsorted random arrays', isValid: false, why: 'Bug! Binary search fails if elements are not sorted.' },
      { text: 'while (low < high) misses single item', isValid: false, why: 'Using < instead of <= skips checking when low == high.' },
    ],
  },
];

// Procedural Web Audio API synthesizer (no external asset files needed, respects mute)
class SynthFx {
  private ctx: AudioContext | null = null;
  muted = false;

  private getCtx() {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq: number, endFreq: number, duration: number, type: OscillatorType = 'sine', gainVal = 0.08) {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  pickup() {
    this.playTone(520, 880, 0.14, 'triangle', 0.09);
  }
  dash() {
    this.playTone(260, 440, 0.1, 'sine', 0.06);
  }
  hit() {
    this.playTone(190, 75, 0.22, 'sawtooth', 0.09);
  }
  win() {
    this.playTone(523, 784, 0.2, 'triangle', 0.08);
    setTimeout(() => this.playTone(784, 1046, 0.26, 'triangle', 0.08), 130);
  }
  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

type ArcadeGameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

interface EntityItem {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  label: string;
  isGood: boolean;
  telegraphTimer: number; // >0 means warning telegraph before moving fast
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface GameArenaViewProps {
  activeSyllabus: Syllabus | null;
  visualLesson?: VisualLessonBundle | null;
  onExitArena?: () => void;
}

export const GameArenaView: React.FC<GameArenaViewProps> = ({
  activeSyllabus,
  visualLesson,
  onExitArena,
}) => {
  const [selectedMode, setSelectedMode] = useState<'arcade' | 'puzzle'>('arcade');
  const [fullViewport, setFullViewport] = useState(false);
  const [muted, setMuted] = useState(false);

  const sfxRef = useRef<SynthFx | null>(null);
  useEffect(() => {
    const fx = new SynthFx();
    sfxRef.current = fx;
    return () => fx.dispose();
  }, []);

  useEffect(() => {
    if (sfxRef.current) sfxRef.current.muted = muted;
  }, [muted]);

  // Build dynamic decks from syllabus/visualLesson if present
  const dynamicDecks: GameChallengeDeck[] = React.useMemo(() => {
    const list: GameChallengeDeck[] = [];
    if (visualLesson && visualLesson.gameDeck.length > 0) {
      visualLesson.gameDeck.forEach((g, idx) => {
        list.push({
          title: `${visualLesson.topicTitle} #${idx + 1}`,
          language: visualLesson.language,
          prompt: g.prompt,
          correctTokens: g.correctTokens,
          bugTokens: g.bugTokens,
          tip: g.tip,
        });
      });
    } else if (activeSyllabus && activeSyllabus.units.length > 0) {
      const topics = activeSyllabus.units.flatMap((u) => u.topics.map((t) => t.title)).slice(0, 6);
      list.push({
        title: `${activeSyllabus.subjectName} Sprint`,
        language: activeSyllabus.programmingLanguages[0] || 'Programming',
        prompt: `Collect topics & concepts from ${activeSyllabus.subjectName} — dodge runtime bugs!`,
        correctTokens: topics.length >= 3 ? topics : ['Variables', 'Loops', 'Functions', 'Arrays'],
        bugTokens: ['NullPtr', 'SegFault', 'InfLoop', 'SyntaxErr', 'OffByOne', 'StackOvfl'],
        tip: 'Focus on matching real syllabus topics while avoiding common bug patterns.',
      });
    }
    return [...list, ...BUILTIN_ARCADE_DECKS];
  }, [activeSyllabus, visualLesson]);

  // ==================== GAME 1: BYTE RUNNER (60FPS CANVAS) ====================
  const [arcadeState, setArcadeState] = useState<ArcadeGameState>('TITLE_MENU');
  const [difficulty, setDifficulty] = useState<'chill' | 'standard' | 'turbo'>('standard');
  const [deckIdx, setDeckIdx] = useState(0);
  const [hudStats, setHudStats] = useState({
    score: 0,
    lives: 3,
    wave: 1,
    streak: 0,
    caughtTips: [] as string[],
    missedBugs: [] as string[],
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const heldKeysRef = useRef<Record<string, boolean>>({});
  const dashRequestedRef = useRef(false);
  const arcadeStateRef = useRef<ArcadeGameState>('TITLE_MENU');
  const activeDeck = dynamicDecks[deckIdx] || dynamicDecks[0];

  const simRef = useRef({
    px: 440,
    py: 240,
    pvx: 0,
    pvy: 0,
    squashX: 1,
    squashY: 1,
    dashCooldown: 0,
    dashTimer: 0,
    invulnTimer: 0,
    hitstopTimer: 0,
    shakeTimer: 0,
    score: 0,
    lives: 3,
    wave: 1,
    streak: 0,
    spawnTimer: 0,
    nextEntityId: 1,
    entities: [] as EntityItem[],
    particles: [] as Particle[],
    caughtTokens: [] as string[],
    hitBugs: [] as string[],
  });

  useEffect(() => {
    arcadeStateRef.current = arcadeState;
  }, [arcadeState]);

  const spawnBurst = (x: number, y: number, color: string, count = 18) => {
    const sim = simRef.current;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 70 + Math.random() * 190;
      sim.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        color,
        size: 2.5 + Math.random() * 3,
      });
    }
  };

  const startArcadeGame = useCallback(() => {
    const sim = simRef.current;
    sim.px = 440;
    sim.py = 250;
    sim.pvx = 0;
    sim.pvy = 0;
    sim.squashX = 1;
    sim.squashY = 1;
    sim.dashCooldown = 0;
    sim.dashTimer = 0;
    sim.invulnTimer = 0.6;
    sim.hitstopTimer = 0;
    sim.shakeTimer = 0;
    sim.score = 0;
    sim.lives = difficulty === 'chill' ? 4 : difficulty === 'standard' ? 3 : 2;
    sim.wave = 1;
    sim.streak = 0;
    sim.spawnTimer = 0.2;
    sim.entities = [];
    sim.particles = [];
    sim.caughtTokens = [];
    sim.hitBugs = [];

    setHudStats({
      score: 0,
      lives: sim.lives,
      wave: 1,
      streak: 0,
      caughtTips: [],
      missedBugs: [],
    });
    setArcadeState('PLAYING');
    sfxRef.current?.win();
  }, [difficulty]);

  // Keyboard Listeners (held vs edge-triggered + blur cleanup)
  useEffect(() => {
    if (selectedMode !== 'arcade') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        if (arcadeStateRef.current === 'PLAYING' || arcadeStateRef.current === 'TITLE_MENU') {
          e.preventDefault();
        }
      }

      if (code === 'Escape') {
        if (arcadeStateRef.current === 'PLAYING') {
          setArcadeState('PAUSED');
        } else if (arcadeStateRef.current === 'PAUSED') {
          setArcadeState('PLAYING');
        }
        return;
      }

      if (
        (code === 'Enter' || code === 'Space') &&
        !e.repeat &&
        arcadeStateRef.current === 'TITLE_MENU'
      ) {
        startArcadeGame();
        return;
      }

      if (code === 'Space' && !e.repeat && arcadeStateRef.current === 'PLAYING') {
        dashRequestedRef.current = true;
      }

      heldKeysRef.current[code] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current[e.code] = false;
    };

    const handleBlur = () => {
      heldKeysRef.current = {};
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [selectedMode, startArcadeGame]);

  // Isolated 60fps Game Loop
  useEffect(() => {
    if (selectedMode !== 'arcade') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const stepLoop = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      const w = canvas.width;
      const h = canvas.height;
      const sim = simRef.current;

      const diffMult = difficulty === 'chill' ? 0.78 : difficulty === 'standard' ? 1 : 1.3;

      if (arcadeStateRef.current === 'PLAYING') {
        if (sim.hitstopTimer > 0) {
          sim.hitstopTimer -= dt;
        } else {
          if (sim.shakeTimer > 0) sim.shakeTimer = Math.max(0, sim.shakeTimer - dt);
          if (sim.invulnTimer > 0) sim.invulnTimer = Math.max(0, sim.invulnTimer - dt);
          if (sim.dashCooldown > 0) sim.dashCooldown = Math.max(0, sim.dashCooldown - dt);
          if (sim.dashTimer > 0) sim.dashTimer = Math.max(0, sim.dashTimer - dt);

          // Held movement
          const k = heldKeysRef.current;
          let mx = 0;
          let my = 0;
          if (k['KeyW'] || k['ArrowUp']) my -= 1;
          if (k['KeyS'] || k['ArrowDown']) my += 1;
          if (k['KeyA'] || k['ArrowLeft']) mx -= 1;
          if (k['KeyD'] || k['ArrowRight']) mx += 1;

          const mag = Math.hypot(mx, my) || 1;
          if (mx !== 0 || my !== 0) {
            mx /= mag;
            my /= mag;
          }

          if (dashRequestedRef.current) {
            dashRequestedRef.current = false;
            if (sim.dashCooldown <= 0) {
              sim.dashTimer = 0.16;
              sim.dashCooldown = 0.7;
              sim.squashX = 1.35;
              sim.squashY = 0.72;
              sfxRef.current?.dash();
              spawnBurst(sim.px, sim.py, '#60A5FA', 8);
            }
          }

          const baseSpeed = 290 * (sim.dashTimer > 0 ? 2.25 : 1);
          sim.pvx = mx * baseSpeed;
          sim.pvy = my * baseSpeed;
          sim.px = Math.max(28, Math.min(w - 28, sim.px + sim.pvx * dt));
          sim.py = Math.max(58, Math.min(h - 28, sim.py + sim.pvy * dt));

          // Recover squash-and-stretch smoothly
          sim.squashX += (1 - sim.squashX) * Math.min(1, dt * 12);
          sim.squashY += (1 - sim.squashY) * Math.min(1, dt * 12);

          // Spawn orbs and telegraphed bug hazards
          sim.spawnTimer -= dt;
          if (sim.spawnTimer <= 0) {
            const waveSpeedScale = (1 + (sim.wave - 1) * 0.14) * diffMult;
            sim.spawnTimer = Math.max(0.48, (1.15 - sim.wave * 0.06) / diffMult);

            const isGood = Math.random() < 0.56;
            const labelPool = isGood ? activeDeck.correctTokens : activeDeck.bugTokens;
            const label = labelPool[Math.floor(Math.random() * labelPool.length)] || (isGood ? 'OK' : 'BUG');
            const fromLeft = Math.random() < 0.5;
            const spawnY = 72 + Math.random() * (h - 110);
            const speed = (105 + Math.random() * 85) * waveSpeedScale;

            sim.entities.push({
              id: sim.nextEntityId++,
              x: fromLeft ? 34 : w - 34,
              y: spawnY,
              vx: fromLeft ? speed : -speed,
              vy: (Math.random() - 0.5) * 32,
              radius: 22,
              label: label.slice(0, 14),
              isGood,
              telegraphTimer: isGood ? 0.15 : 0.55, // Bugs telegraph clearly before rushing!
            });
          }

          // Update entities & collisions
          const playerR = 20;
          const remaining: EntityItem[] = [];
          let hudDirty = false;

          for (const ent of sim.entities) {
            if (ent.telegraphTimer > 0) {
              ent.telegraphTimer -= dt;
              remaining.push(ent);
              continue;
            }
            ent.x += ent.vx * dt;
            ent.y = Math.max(66, Math.min(h - 28, ent.y + ent.vy * dt));

            if (ent.x < -60 || ent.x > w + 60) {
              continue;
            }

            const dist = Math.hypot(ent.x - sim.px, ent.y - sim.py);
            if (dist < playerR + ent.radius) {
              if (ent.isGood) {
                sim.streak += 1;
                const pts = 100 + Math.min(200, sim.streak * 20);
                sim.score += pts;
                sim.squashX = 1.25;
                sim.squashY = 0.8;
                sim.hitstopTimer = 0.035;
                if (!sim.caughtTokens.includes(ent.label)) {
                  sim.caughtTokens.push(ent.label);
                }
                const nextWave = Math.floor(sim.score / 800) + 1;
                if (nextWave > sim.wave) {
                  sim.wave = nextWave;
                  sfxRef.current?.win();
                } else {
                  sfxRef.current?.pickup();
                }
                spawnBurst(ent.x, ent.y, '#34D399', 18);
                hudDirty = true;
              } else if (sim.invulnTimer <= 0 && sim.dashTimer <= 0) {
                sim.lives -= 1;
                sim.streak = 0;
                sim.invulnTimer = 1.1;
                sim.hitstopTimer = 0.065;
                sim.shakeTimer = 0.28;
                if (!sim.hitBugs.includes(ent.label)) {
                  sim.hitBugs.push(ent.label);
                }
                sfxRef.current?.hit();
                spawnBurst(sim.px, sim.py, '#F87171', 26);
                hudDirty = true;

                if (sim.lives <= 0) {
                  setArcadeState('GAME_OVER');
                }
              }
              continue;
            }

            remaining.push(ent);
          }
          sim.entities = remaining;

          if (hudDirty) {
            setHudStats({
              score: sim.score,
              lives: Math.max(0, sim.lives),
              wave: sim.wave,
              streak: sim.streak,
              caughtTips: [...sim.caughtTokens],
              missedBugs: [...sim.hitBugs],
            });
          }
        }
      }

      // Update particles even during pause/title ambience
      sim.particles = sim.particles.filter((p) => {
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        return p.life > 0;
      });

      // ==================== RENDER FRAME ====================
      ctx.save();
      if (sim.shakeTimer > 0 && arcadeStateRef.current === 'PLAYING') {
        const mag = sim.shakeTimer * 18;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // Deep Navy Arena Canvas
      ctx.fillStyle = '#0A0F1C';
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural coordinate grid
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < w; gx += 44) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy < h; gy += 44) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Entities & Telegraphs
      for (const ent of sim.entities) {
        if (ent.telegraphTimer > 0) {
          // Visible windup telegraph lane & warning marker
          ctx.strokeStyle = ent.isGood ? 'rgba(52, 211, 153, 0.35)' : 'rgba(248, 113, 113, 0.45)';
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.moveTo(ent.x, ent.y);
          ctx.lineTo(ent.vx > 0 ? w : 0, ent.y);
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = ent.isGood ? '#34D399' : '#F87171';
          ctx.font = 'bold 12px monospace';
          ctx.fillText(ent.isGood ? 'READY' : '! BUG', ent.x < w / 2 ? 12 : w - 58, ent.y + 4);
          continue;
        }

        // Token Chip
        ctx.fillStyle = ent.isGood ? '#064E3B' : '#7F1D1D';
        ctx.strokeStyle = ent.isGood ? '#34D399' : '#F87171';
        ctx.lineWidth = 2;

        ctx.font = 'bold 11px monospace';
        const textW = Math.max(66, ctx.measureText(ent.label).width + 20);
        const boxH = 30;
        const bx = ent.x - textW / 2;
        const by = ent.y - boxH / 2;

        ctx.fillRect(bx, by, textW, boxH);
        ctx.strokeRect(bx, by, textW, boxH);

        ctx.fillStyle = '#F8FAFC';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ent.label, ent.x, ent.y);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
      }

      // Draw Player Sprite (Byte Bot) when active
      if (arcadeStateRef.current !== 'TITLE_MENU') {
        const blinkSkip = sim.invulnTimer > 0 && Math.floor(sim.invulnTimer * 16) % 2 === 0;
        if (!blinkSkip) {
          ctx.save();
          ctx.translate(sim.px, sim.py);
          ctx.scale(sim.squashX, sim.squashY);

          // Outer glow on dash
          if (sim.dashTimer > 0) {
            ctx.strokeStyle = '#60A5FA';
            ctx.lineWidth = 3;
            ctx.strokeRect(-22, -22, 44, 44);
          }

          ctx.fillStyle = '#0F294A';
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2.5;
          ctx.fillRect(-16, -16, 32, 32);
          ctx.strokeRect(-16, -16, 32, 32);

          // Eyes
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(-7, -5, 4, 6);
          ctx.fillRect(3, -5, 4, 6);
          ctx.restore();
        }
      }

      // Particles
      for (const p of sim.particles) {
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      ctx.restore();
      rafId = requestAnimationFrame(stepLoop);
    };

    rafId = requestAnimationFrame(stepLoop);
    return () => cancelAnimationFrame(rafId);
  }, [selectedMode, difficulty, activeDeck]);

  // ==================== GAME 2: FLOWCHART & LOGIC SPRINT ====================
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const activePuzzle = BUILTIN_PUZZLES[puzzleIdx] || BUILTIN_PUZZLES[0];
  const [puzzleState, setPuzzleState] = useState<'TITLE' | 'ORDER' | 'SORT' | 'COMPLETE'>('TITLE');
  const [shuffledSteps, setShuffledSteps] = useState<FlowchartPuzzle['orderedSteps']>([]);
  const [placedSteps, setPlacedSteps] = useState<FlowchartPuzzle['orderedSteps']>([]);
  const [puzzleHint, setPuzzleHint] = useState<string | null>(null);
  const [sortIdx, setSortIdx] = useState(0);
  const [puzzleScore, setPuzzleScore] = useState(0);
  const [sortFeedback, setSortFeedback] = useState<string | null>(null);

  const startPuzzleRound = (idx = puzzleIdx) => {
    const p = BUILTIN_PUZZLES[idx] || BUILTIN_PUZZLES[0];
    const scrambled = [...p.orderedSteps].sort(() => Math.random() - 0.5);
    setShuffledSteps(scrambled);
    setPlacedSteps([]);
    setPuzzleHint(null);
    setSortIdx(0);
    setSortFeedback(null);
    setPuzzleScore(0);
    setPuzzleState('ORDER');
    sfxRef.current?.win();
  };

  const handlePickStep = (step: FlowchartPuzzle['orderedSteps'][number]) => {
    const expected = activePuzzle.orderedSteps[placedSteps.length];
    if (!expected) return;

    if (step.label === expected.label) {
      sfxRef.current?.pickup();
      const nextPlaced = [...placedSteps, step];
      setPlacedSteps(nextPlaced);
      setShuffledSteps((prev) => prev.filter((s) => s.label !== step.label));
      setPuzzleScore((s) => s + 150);
      setPuzzleHint(null);
      if (nextPlaced.length === activePuzzle.orderedSteps.length) {
        setTimeout(() => setPuzzleState('SORT'), 300);
      }
    } else {
      sfxRef.current?.hit();
      setPuzzleScore((s) => Math.max(0, s - 30));
      setPuzzleHint(`Not quite next! Hint: ${expected.reason}`);
    }
  };

  const handleSortChoice = (pickedValid: boolean) => {
    const card = activePuzzle.sortCards[sortIdx];
    if (!card) return;
    if (pickedValid === card.isValid) {
      sfxRef.current?.pickup();
      setPuzzleScore((s) => s + 120);
      setSortFeedback(`Correct! ${card.why}`);
    } else {
      sfxRef.current?.hit();
      setSortFeedback(`Watch out! ${card.why}`);
    }

    setTimeout(() => {
      setSortFeedback(null);
      if (sortIdx >= activePuzzle.sortCards.length - 1) {
        sfxRef.current?.win();
        setPuzzleState('COMPLETE');
      } else {
        setSortIdx((i) => i + 1);
      }
    }, 1100);
  };

  const shellWrapperClass = fullViewport
    ? 'fixed inset-0 z-50 bg-[#0A0F1C] text-white flex flex-col overflow-hidden'
    : 'border border-slate-200 dark:border-slate-800 bg-[#0A0F1C] text-white flex flex-col overflow-hidden min-h-[600px]';

  return (
    <div className="space-y-6">
      {!fullViewport && (
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="font-mono text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Learn Through Play
            </div>
            <h1 className="font-display text-2xl font-bold text-[#0A0F1C] dark:text-white mt-0.5">
              Coding Games &amp; Logic Arena
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1">
              Master coding concepts, outputs, and flowcharts through interactive 2D arcade challenges and logic puzzles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-sm">
              <button
                type="button"
                onClick={() => setSelectedMode('arcade')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap ${
                  selectedMode === 'arcade'
                    ? 'bg-[#0F294A] text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                01. Byte Runner Arcade
              </button>
              <button
                type="button"
                onClick={() => setSelectedMode('puzzle')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-sm cursor-pointer whitespace-nowrap ${
                  selectedMode === 'puzzle'
                    ? 'bg-[#0F294A] text-white dark:bg-blue-600'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                02. Flowchart Sprint
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFullViewport(true)}
              className="px-3.5 py-2 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Fullscreen Game Mode
            </button>
          </div>
        </div>
      )}

      {/* GAME SHELL CONTAINER */}
      {selectedMode === 'arcade' ? (
        <div className={shellWrapperClass}>
          <div className="relative flex-1 flex items-center justify-center bg-[#0A0F1C] select-none">
            {/* Isolated Canvas */}
            <canvas
              ref={canvasRef}
              width={880}
              height={500}
              className="w-full h-full max-h-[82vh] object-contain block"
            />

            {/* Low-Occlusion Perimeter HUD (only during active play) */}
            {arcadeState === 'PLAYING' && (
              <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0F172A]/85 border border-slate-700/80 px-3.5 py-2 text-xs">
                  <div className="flex items-center gap-4 font-mono tabular-nums">
                    <span className="text-sky-300 font-bold">SCORE {hudStats.score}</span>
                    <span className="text-emerald-400 font-bold">STREAK x{hudStats.streak}</span>
                    <span className="text-amber-300 font-bold">WAVE {hudStats.wave}</span>
                    <span className="text-rose-400 font-bold">
                      LIVES {'♥'.repeat(Math.max(0, hudStats.lives))}
                    </span>
                  </div>

                  <div className="text-slate-200 font-medium truncate max-w-md hidden md:block">
                    {activeDeck.prompt}
                  </div>

                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className="p-1.5 rounded-sm border border-slate-700 hover:bg-slate-800 cursor-pointer"
                      aria-label={muted ? 'Unmute game sound' : 'Mute game sound'}
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setArcadeState('PAUSED')}
                      className="p-1.5 rounded-sm border border-slate-700 hover:bg-slate-800 cursor-pointer"
                      aria-label="Pause game"
                    >
                      <Pause className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Touch / On-screen controls for mobile or mouse players */}
                <div className="flex md:hidden items-end justify-between pointer-events-auto pb-1">
                  <div className="grid grid-cols-3 gap-1">
                    <div />
                    <button
                      type="button"
                      onPointerDown={() => (heldKeysRef.current['ArrowUp'] = true)}
                      onPointerUp={() => (heldKeysRef.current['ArrowUp'] = false)}
                      onPointerLeave={() => (heldKeysRef.current['ArrowUp'] = false)}
                      className="w-11 h-11 bg-slate-900/90 border border-slate-700 flex items-center justify-center rounded-sm"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <div />
                    <button
                      type="button"
                      onPointerDown={() => (heldKeysRef.current['ArrowLeft'] = true)}
                      onPointerUp={() => (heldKeysRef.current['ArrowLeft'] = false)}
                      onPointerLeave={() => (heldKeysRef.current['ArrowLeft'] = false)}
                      className="w-11 h-11 bg-slate-900/90 border border-slate-700 flex items-center justify-center rounded-sm"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => (heldKeysRef.current['ArrowDown'] = true)}
                      onPointerUp={() => (heldKeysRef.current['ArrowDown'] = false)}
                      onPointerLeave={() => (heldKeysRef.current['ArrowDown'] = false)}
                      className="w-11 h-11 bg-slate-900/90 border border-slate-700 flex items-center justify-center rounded-sm"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => (heldKeysRef.current['ArrowRight'] = true)}
                      onPointerUp={() => (heldKeysRef.current['ArrowRight'] = false)}
                      onPointerLeave={() => (heldKeysRef.current['ArrowRight'] = false)}
                      className="w-11 h-11 bg-slate-900/90 border border-slate-700 flex items-center justify-center rounded-sm"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => (dashRequestedRef.current = true)}
                    className="px-4 py-3 bg-[#0F294A] border border-sky-400 text-xs font-mono font-bold rounded-sm"
                  >
                    DASH
                  </button>
                </div>
              </div>
            )}

            {/* TITLE SCREEN */}
            {arcadeState === 'TITLE_MENU' && (
              <div className="absolute inset-0 bg-[#0A0F1C]/88 flex items-center justify-center p-6">
                <div className="max-w-lg w-full text-center space-y-6">
                  {/* Bespoke Inline SVG Emblem */}
                  <div className="flex justify-center">
                    <svg width="72" height="72" viewBox="0 0 72 72" fill="none" aria-hidden="true">
                      <rect x="6" y="6" width="60" height="60" stroke="#38BDF8" strokeWidth="2" fill="#0F294A" />
                      <path d="M24 26L16 36L24 46" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="square" />
                      <path d="M48 26L56 36L48 46" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="square" />
                      <path d="M39 22L33 50" stroke="#34D399" strokeWidth="3" strokeLinecap="square" />
                    </svg>
                  </div>

                  <div>
                    <div className="font-mono text-xs uppercase tracking-[0.2em] text-sky-400">
                      AEVIA Arcade · Concept Catcher
                    </div>
                    <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white mt-1">
                      BYTE RUNNER
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-300 mt-2">
                      {activeDeck.prompt}
                    </p>
                  </div>

                  {/* Topic Deck & Speed Setup */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                        Concept Deck
                      </label>
                      <select
                        value={deckIdx}
                        onChange={(e) => setDeckIdx(Number(e.target.value))}
                        className="w-full px-3 py-2 text-xs bg-[#0F172A] border border-slate-700 text-white rounded-sm"
                      >
                        {dynamicDecks.map((d, i) => (
                          <option key={d.title + i} value={i}>
                            {d.title} ({d.language})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] uppercase text-slate-400 mb-1">
                        Game Pace
                      </label>
                      <div className="grid grid-cols-3 border border-slate-700 rounded-sm overflow-hidden text-xs font-mono">
                        {(['chill', 'standard', 'turbo'] as const).map((lvl) => (
                          <button
                            key={lvl}
                            type="button"
                            onClick={() => setDifficulty(lvl)}
                            className={`py-2 uppercase cursor-pointer ${
                              difficulty === lvl
                                ? 'bg-sky-500 text-[#0A0F1C] font-bold'
                                : 'bg-[#0F172A] text-slate-300'
                            }`}
                          >
                            {lvl}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={startArcadeGame}
                      className="inline-flex items-center gap-2 px-7 py-3 text-sm font-bold rounded-sm bg-sky-500 text-[#0A0F1C] hover:bg-sky-400 cursor-pointer"
                    >
                      <Play className="w-4 h-4" />
                      Start Game
                    </button>
                    {fullViewport && (
                      <button
                        type="button"
                        onClick={() => {
                          setFullViewport(false);
                          onExitArena?.();
                        }}
                        className="px-4 py-3 text-xs font-semibold rounded-sm border border-slate-700 text-slate-300 hover:bg-slate-800 cursor-pointer"
                      >
                        Exit Fullscreen
                      </button>
                    )}
                  </div>

                  <div className="font-mono text-[11px] text-slate-400 tracking-wide">
                    WASD / Arrows Move · Space Dash · Esc Pause
                  </div>
                </div>
              </div>
            )}

            {/* PAUSE MODAL */}
            {arcadeState === 'PAUSED' && (
              <div className="absolute inset-0 bg-[#0A0F1C]/85 flex items-center justify-center p-6">
                <div className="max-w-sm w-full border border-slate-700 bg-[#0F172A] p-6 text-center space-y-4">
                  <h3 className="font-display text-xl font-bold">Game Paused</h3>
                  <p className="text-xs text-slate-300">{activeDeck.tip}</p>
                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setArcadeState('PLAYING')}
                      className="w-full py-2.5 text-xs font-bold rounded-sm bg-sky-500 text-[#0A0F1C] cursor-pointer"
                    >
                      Resume
                    </button>
                    <button
                      type="button"
                      onClick={startArcadeGame}
                      className="w-full py-2.5 text-xs font-semibold rounded-sm border border-slate-700 hover:bg-slate-800 cursor-pointer"
                    >
                      Restart Round
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setArcadeState('TITLE_MENU');
                        if (fullViewport) setFullViewport(false);
                      }}
                      className="w-full py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
                    >
                      Back to Title Menu
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* GAME OVER / RECAP MODAL */}
            {arcadeState === 'GAME_OVER' && (
              <div className="absolute inset-0 bg-[#0A0F1C]/90 flex items-center justify-center p-6">
                <div className="max-w-md w-full border border-slate-700 bg-[#0F172A] p-6 space-y-4 text-center">
                  <Trophy className="w-9 h-9 text-amber-400 mx-auto" />
                  <div>
                    <div className="font-mono text-xs uppercase text-sky-400">Run Complete</div>
                    <h3 className="font-display text-2xl font-bold mt-0.5 tabular-nums">
                      Final Score: {hudStats.score}
                    </h3>
                    <div className="text-xs text-slate-400 font-mono mt-1 tabular-nums">
                      Reached Wave {hudStats.wave} · {hudStats.caughtTips.length} valid concepts caught
                    </div>
                  </div>

                  <div className="p-3.5 border border-slate-800 bg-[#0A0F1C] text-left text-xs space-y-2">
                    <div className="font-semibold text-emerald-400">Key Concept Tip:</div>
                    <p className="text-slate-300">{activeDeck.tip}</p>
                    {hudStats.caughtTips.length > 0 && (
                      <div className="text-slate-400">
                        Collected: {hudStats.caughtTips.join(' · ')}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 justify-center">
                    <button
                      type="button"
                      onClick={startArcadeGame}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-bold rounded-sm bg-sky-500 text-[#0A0F1C] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Play Again
                    </button>
                    <button
                      type="button"
                      onClick={() => setArcadeState('TITLE_MENU')}
                      className="px-4 py-2.5 text-xs font-semibold rounded-sm border border-slate-700 hover:bg-slate-800 cursor-pointer"
                    >
                      Change Topic Deck
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* GAME 2: FLOWCHART & CONCEPT SPRINT */
        <div className="border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-slate-500">
                2D Logic &amp; Flowchart Puzzle
              </div>
              <h2 className="font-display text-xl font-bold text-[#0A0F1C] dark:text-white">
                {activePuzzle.title} ({activePuzzle.language})
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold px-3 py-1.5 border border-slate-200 dark:border-slate-700 tabular-nums">
                SCORE: {puzzleScore}
              </span>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="p-2 border border-slate-200 dark:border-slate-700 rounded-sm cursor-pointer"
                aria-label="Toggle puzzle sound"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {puzzleState === 'TITLE' && (
            <div className="py-8 max-w-xl mx-auto text-center space-y-5">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                {activePuzzle.easyGoal} Snap the flowchart blocks in execution order, then sort real code patterns from common bugs.
              </p>

              <div className="flex flex-wrap justify-center gap-2">
                {BUILTIN_PUZZLES.map((p, idx) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPuzzleIdx(idx)}
                    className={`px-3.5 py-2 text-xs font-semibold rounded-sm border cursor-pointer ${
                      puzzleIdx === idx
                        ? 'border-[#0F294A] bg-[#0F294A] text-white dark:border-blue-500 dark:bg-blue-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {p.title}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => startPuzzleRound(puzzleIdx)}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold rounded-sm bg-[#0F294A] text-white hover:bg-[#1E3A5F] cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                Start Flowchart Sprint
              </button>
            </div>
          )}

          {puzzleState === 'ORDER' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="font-mono text-xs font-semibold uppercase text-slate-500">
                  01. Click Next Flowchart Block in Execution Order
                </div>
                <div className="space-y-2.5">
                  {shuffledSteps.map((step) => (
                    <button
                      key={step.label}
                      type="button"
                      onClick={() => handlePickStep(step)}
                      className="w-full min-h-[52px] p-3.5 border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:border-[#0F294A] dark:hover:border-blue-400 text-left transition-transform duration-150 active:scale-[0.99] cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#0A0F1C] dark:text-white">
                        {step.label}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">{step.code}</div>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = activePuzzle.orderedSteps[placedSteps.length];
                    if (next) setPuzzleHint(`Hint for step ${placedSteps.length + 1}: ${next.reason}`);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F294A] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Need a Hint?
                </button>

                {puzzleHint && (
                  <div className="p-3 border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-xs text-amber-800 dark:text-amber-200">
                    {puzzleHint}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="font-mono text-xs font-semibold uppercase text-slate-500">
                  Assembled Flowchart ({placedSteps.length}/{activePuzzle.orderedSteps.length})
                </div>
                <div className="space-y-2 border border-slate-200 dark:border-slate-800 p-4 bg-[#F8FAFC] dark:bg-[#090D16] min-h-[260px]">
                  {activePuzzle.orderedSteps.map((slot, i) => {
                    const filled = placedSteps[i];
                    return (
                      <div
                        key={slot.label}
                        className={`min-h-[48px] px-4 py-2.5 border flex items-center justify-between gap-2 text-xs ${
                          filled
                            ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                            : 'border-dashed border-slate-300 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        <span className="font-mono font-semibold">
                          {filled ? `0${i + 1}. ${filled.label}` : `Slot 0${i + 1} — waiting...`}
                        </span>
                        {filled && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {puzzleState === 'SORT' && activePuzzle.sortCards[sortIdx] && (
            <div className="max-w-lg mx-auto py-6 text-center space-y-5">
              <div className="font-mono text-xs text-slate-500">
                STAGE 02 · BUG OR VALID CODE? ({sortIdx + 1}/{activePuzzle.sortCards.length})
              </div>
              <div className="p-6 border-2 border-[#0F294A] dark:border-blue-500 bg-slate-50 dark:bg-slate-950">
                <code className="font-mono text-base font-bold text-[#0A0F1C] dark:text-white">
                  {activePuzzle.sortCards[sortIdx].text}
                </code>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={Boolean(sortFeedback)}
                  onClick={() => handleSortChoice(true)}
                  className="min-h-[48px] py-3 text-xs font-bold rounded-sm bg-emerald-700 text-white hover:bg-emerald-800 cursor-pointer disabled:opacity-50"
                >
                  Valid Concept / Safe
                </button>
                <button
                  type="button"
                  disabled={Boolean(sortFeedback)}
                  onClick={() => handleSortChoice(false)}
                  className="min-h-[48px] py-3 text-xs font-bold rounded-sm bg-rose-700 text-white hover:bg-rose-800 cursor-pointer disabled:opacity-50"
                >
                  Bug / Trap
                </button>
              </div>

              {sortFeedback && (
                <div className="p-3 border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 text-xs">
                  {sortFeedback}
                </div>
              )}
            </div>
          )}

          {puzzleState === 'COMPLETE' && (
            <div className="max-w-lg mx-auto py-6 text-center space-y-4">
              <Trophy className="w-10 h-10 text-amber-500 mx-auto" />
              <h3 className="font-display text-2xl font-bold">
                Sprint Complete · {puzzleScore} pts
              </h3>
              <div className="p-4 border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-left space-y-2 text-xs">
                <div className="font-semibold text-[#0F294A] dark:text-blue-400">
                  Key Points Mastered:
                </div>
                {activePuzzle.orderedSteps.map((s, idx) => (
                  <div key={s.label}>
                    <strong>0{idx + 1}. {s.label}:</strong> {s.reason}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = (puzzleIdx + 1) % BUILTIN_PUZZLES.length;
                    setPuzzleIdx(nextIdx);
                    startPuzzleRound(nextIdx);
                  }}
                  className="px-5 py-2.5 text-xs font-semibold rounded-sm bg-[#0F294A] text-white cursor-pointer"
                >
                  Next Puzzle Challenge
                </button>
                <button
                  type="button"
                  onClick={() => setPuzzleState('TITLE')}
                  className="px-4 py-2.5 text-xs font-semibold rounded-sm border border-slate-300 dark:border-slate-700 cursor-pointer"
                >
                  Puzzle Menu
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {fullViewport && (
        <button
          type="button"
          onClick={() => setFullViewport(false)}
          className="fixed top-4 right-4 z-50 p-2 rounded-sm bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
          aria-label="Exit fullscreen game"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};
