'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import { Branch, TimelineStep } from '@/types';
import { getBranchColor } from '@/lib/hooks';

interface Props {
  branches: Branch[];
  allSteps: Record<string, TimelineStep[]>;
  maxStep: number;
  currentStep: number;
  onStepChange: (step: number) => void;
  divergenceSteps?: number[];
}

interface BranchLayout {
  branch: Branch;
  index: number;
  y: number;
  parentY: number;
  forkX: number;
  color: string;
}

export default function ForkingTimeline({
  branches,
  allSteps,
  maxStep,
  currentStep,
  onStepChange,
  divergenceSteps,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [hoverStep, setHoverStep] = useState<number | null>(null);
  const animFrameRef = useRef<number>(0);
  const timeRef = useRef(0);

  const PADDING_LEFT = 40;
  const PADDING_RIGHT = 160;
  const CANVAS_HEIGHT = Math.max(200, branches.length * 30 + 80);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const ro = new ResizeObserver(entries => {
      setDimensions({ width: entries[0].contentRect.width, height: CANVAS_HEIGHT });
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [CANVAS_HEIGHT]);

  // Map step to X — full width from left to right
  const stepToX = useCallback((step: number): number => {
    const { width } = dimensions;
    const startX = PADDING_LEFT;
    const endX = width - PADDING_RIGHT;
    if (maxStep <= 0) return startX;
    return startX + (step / maxStep) * (endX - startX);
  }, [dimensions, maxStep]);

  const xToStep = useCallback((x: number): number => {
    const { width } = dimensions;
    const startX = PADDING_LEFT;
    const endX = width - PADDING_RIGHT;
    const ratio = (x - startX) / (endX - startX);
    return Math.max(1, Math.min(maxStep, Math.round(ratio * maxStep)));
  }, [dimensions, maxStep]);

  // Compute layout — trunk is the main line, forks branch off at their fork_step
  const computeLayout = useCallback((): BranchLayout[] => {
    const centerY = CANVAS_HEIGHT / 2;
    const layouts: Map<string, BranchLayout> = new Map();

    // Find the trunk (root branch with fork_step=0)
    const trunk = branches.find(b => !b.parent_branch_id);
    if (!trunk) return [];

    const trunkIdx = branches.indexOf(trunk);
    const trunkLayout: BranchLayout = {
      branch: trunk,
      index: trunkIdx,
      y: centerY,
      parentY: centerY,
      forkX: stepToX(0),
      color: getBranchColor(trunkIdx),
    };
    layouts.set(trunk.id, trunkLayout);

    // Group sub-branches by fork_step for spacing
    const subBranches = branches.filter(b => b.parent_branch_id);

    // Sort by fork_step so earlier forks get positioned first
    subBranches.sort((a, b) => a.fork_step - b.fork_step);

    // Track Y offsets to prevent overlap
    let nextAbove = centerY - 25;
    let nextBelow = centerY + 25;
    let alternateUp = true;

    subBranches.forEach(branch => {
      const branchIdx = branches.indexOf(branch);
      const parentLayout = layouts.get(branch.parent_branch_id!);
      const parentY = parentLayout ? parentLayout.y : centerY;
      const forkX = stepToX(branch.fork_step);

      // Alternate above and below the parent, with spacing
      let y: number;
      if (alternateUp) {
        y = nextAbove;
        nextAbove -= 22;
      } else {
        y = nextBelow;
        nextBelow += 22;
      }
      alternateUp = !alternateUp;

      const layout: BranchLayout = {
        branch,
        index: branchIdx,
        y,
        parentY,
        forkX,
        color: getBranchColor(branchIdx),
      };
      layouts.set(branch.id, layout);
    });

    return Array.from(layouts.values());
  }, [branches, CANVAS_HEIGHT, stepToX]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || dimensions.width === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = dimensions.width * dpr;
    canvas.height = CANVAS_HEIGHT * dpr;
    ctx.scale(dpr, dpr);

    const layout = computeLayout();
    const { width } = dimensions;
    const endX = width - PADDING_RIGHT;
    const startX = PADDING_LEFT;
    const centerY = CANVAS_HEIGHT / 2;

    // Find trunk layout
    const trunkLayout = layout.find(l => !l.branch.parent_branch_id);

    const draw = () => {
      timeRef.current += 0.016;
      const t = timeRef.current;

      ctx.clearRect(0, 0, width, CANVAS_HEIGHT);

      if (!trunkLayout) {
        animFrameRef.current = requestAnimationFrame(draw);
        return;
      }

      // ─── Draw the trunk as a continuous line across the full width ───
      const trunkSteps = allSteps[trunkLayout.branch.id] || [];
      const trunkComputedRatio = trunkSteps.length / Math.max(1, trunkLayout.branch.total_steps);
      const trunkComputedEnd = startX + (endX - startX) * trunkComputedRatio;

      // Trunk glow
      ctx.beginPath();
      ctx.moveTo(startX, centerY);
      ctx.lineTo(trunkComputedEnd, centerY);
      ctx.strokeStyle = 'rgba(238, 238, 238, 0.06)';
      ctx.lineWidth = 16;
      ctx.filter = 'blur(6px)';
      ctx.stroke();
      ctx.filter = 'none';

      // Trunk core (computed)
      const trunkColor = trunkLayout.color;
      const tr = parseInt(trunkColor.slice(1, 3), 16);
      const tg = parseInt(trunkColor.slice(3, 5), 16);
      const tb = parseInt(trunkColor.slice(5, 7), 16);

      ctx.beginPath();
      ctx.moveTo(startX, centerY);
      ctx.lineTo(trunkComputedEnd, centerY);
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.8)`;
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Past wash — subtle tint behind computed area
      const pastEndX = stepToX(currentStep);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
      ctx.fillRect(startX, 0, pastEndX - startX, CANVAS_HEIGHT);

      // Trunk uncomputed (dashed)
      if (trunkComputedEnd < endX) {
        ctx.beginPath();
        ctx.moveTo(trunkComputedEnd, centerY);
        ctx.lineTo(endX, centerY);
        ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.12)`;
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Trunk label
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, 0.7)`;
      ctx.textAlign = 'left';
      ctx.fillText(trunkLayout.branch.name, endX + 8, centerY + 4);

      // ─── Draw each sub-branch forking OFF the trunk at the correct X ───
      for (const bl of layout) {
        if (!bl.branch.parent_branch_id) continue; // skip trunk, already drawn

        const { branch, y, parentY, forkX, color } = bl;
        const steps = allSteps[branch.id] || [];
        const effectiveTotal = branch.total_steps - branch.fork_step;
        const computedRatio = steps.length / Math.max(1, effectiveTotal);

        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);

        // Fork originates from parent's line at fork_step
        const srcX = forkX;
        const srcY = parentY;

        // The curve transitions from parent Y to this branch's Y
        const curveLen = Math.min(50, (endX - srcX) * 0.12);
        const curveEnd = srcX + curveLen;
        const branchEndX = endX;
        const computedEndX = curveEnd + (branchEndX - curveEnd) * computedRatio;

        // Fork point glow on the parent line
        const subPulse = 0.5 + 0.5 * Math.sin(t * 2.5 + bl.index * 0.7);
        const forkGlow = ctx.createRadialGradient(srcX, srcY, 0, srcX, srcY, 12);
        forkGlow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.4 * subPulse})`);
        forkGlow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = forkGlow;
        ctx.fillRect(srcX - 12, srcY - 12, 24, 24);

        // Small dot on the parent line at fork point
        ctx.beginPath();
        ctx.arc(srcX, srcY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.8)`;
        ctx.fill();

        // Outer glow for the branch
        ctx.beginPath();
        ctx.moveTo(srcX, srcY);
        ctx.bezierCurveTo(srcX + curveLen * 0.4, srcY, srcX + curveLen * 0.6, y, curveEnd, y);
        ctx.lineTo(Math.min(computedEndX, branchEndX), y);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.06)`;
        ctx.lineWidth = 12;
        ctx.filter = 'blur(4px)';
        ctx.stroke();
        ctx.filter = 'none';

        // Core line (computed portion)
        ctx.beginPath();
        ctx.moveTo(srcX, srcY);
        ctx.bezierCurveTo(srcX + curveLen * 0.4, srcY, srcX + curveLen * 0.6, y, curveEnd, y);
        ctx.lineTo(Math.min(computedEndX, branchEndX), y);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.7)`;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        // Uncomputed portion (dashed)
        if (computedEndX < branchEndX) {
          ctx.beginPath();
          ctx.moveTo(computedEndX, y);
          ctx.lineTo(branchEndX, y);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.1)`;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Event markers
        steps.forEach(step => {
          const sx = stepToX(step.step_number);
          if (sx < curveEnd) return;
          const hasMajor = [...step.structural_events, ...step.emergent_events]
            .some(e => e.severity === 'major');
          const hasNoise = step.noise_event !== null;
          if (hasMajor || hasNoise) {
            ctx.beginPath();
            ctx.arc(sx, y, hasMajor ? 2.5 : 2, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${hasMajor ? 0.9 : 0.5})`;
            ctx.fill();
          }
        });

        // Branch label
        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.6)`;
        ctx.textAlign = 'left';
        ctx.fillText(branch.name, endX + 8, y + 4);

        // Traveling particle on active branches
        if (branch.status === 'running' && computedRatio < 1) {
          const particlePhase = (t * 0.4 + bl.index * 0.5) % 1;
          const px = curveEnd + (branchEndX - curveEnd) * particlePhase;
          if (px < branchEndX) {
            const pglow = ctx.createRadialGradient(px, y, 0, px, y, 5);
            pglow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.5 * (1 - particlePhase)})`);
            pglow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
            ctx.fillStyle = pglow;
            ctx.fillRect(px - 5, y - 5, 10, 10);
          }
        }
      }

      // ─── Trunk event markers ───
      trunkSteps.forEach(step => {
        const sx = stepToX(step.step_number);
        const hasMajor = [...step.structural_events, ...step.emergent_events]
          .some(e => e.severity === 'major');
        if (hasMajor) {
          ctx.beginPath();
          ctx.arc(sx, centerY, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, 0.7)`;
          ctx.fill();
        }
      });

      // ─── Divergence markers ───
      if (divergenceSteps) {
        for (const ds of divergenceSteps) {
          const dx = stepToX(ds);
          ctx.beginPath();
          ctx.moveTo(dx, 10);
          ctx.lineTo(dx, CANVAS_HEIGHT - 10);
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // ─── Playhead ───
      const curX = stepToX(currentStep);

      // Playhead glow
      const playGlow = ctx.createLinearGradient(curX, 0, curX, CANVAS_HEIGHT);
      playGlow.addColorStop(0, 'rgba(255, 255, 255, 0)');
      playGlow.addColorStop(0.3, 'rgba(255, 255, 255, 0.05)');
      playGlow.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
      playGlow.addColorStop(0.7, 'rgba(255, 255, 255, 0.05)');
      playGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = playGlow;
      ctx.fillRect(curX - 12, 0, 24, CANVAS_HEIGHT);

      // Playhead line
      ctx.beginPath();
      ctx.moveTo(curX, 15);
      ctx.lineTo(curX, CANVAS_HEIGHT - 15);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Playhead dots on each branch at current step
      for (const bl of layout) {
        // Only show dot if branch exists at this step
        const branchStart = bl.branch.fork_step > 0 ? bl.branch.fork_step : 0;
        if (currentStep < branchStart) continue;

        const { y: branchY, color } = bl;
        const cr = parseInt(color.slice(1, 3), 16);
        const cg = parseInt(color.slice(3, 5), 16);
        const cb = parseInt(color.slice(5, 7), 16);

        ctx.beginPath();
        ctx.arc(curX, branchY, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, 0.9)`;
        ctx.fill();

        const dotGlow = ctx.createRadialGradient(curX, branchY, 0, curX, branchY, 8);
        dotGlow.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0.3)`);
        dotGlow.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
        ctx.fillStyle = dotGlow;
        ctx.fillRect(curX - 8, branchY - 8, 16, 16);
      }

      // Step label at playhead
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(238, 238, 238, 0.6)';
      ctx.textAlign = 'center';
      ctx.fillText(`Step ${currentStep}`, curX, CANVAS_HEIGHT - 4);

      // Hover indicator
      if (hoverStep !== null && hoverStep !== currentStep) {
        const hx = stepToX(hoverStep);
        ctx.beginPath();
        ctx.moveTo(hx, 20);
        ctx.lineTo(hx, CANVAS_HEIGHT - 20);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        ctx.setLineDash([2, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      animFrameRef.current = requestAnimationFrame(draw);
    };

    animFrameRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [dimensions, branches, allSteps, maxStep, currentStep, hoverStep, divergenceSteps, stepToX, computeLayout, CANVAS_HEIGHT]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    setHoverStep(xToStep(x));
    if (isDragging) onStepChange(xToStep(x));
  }, [isDragging, xToStep, onStepChange]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setIsDragging(true);
    onStepChange(xToStep(e.clientX - rect.left));
  }, [xToStep, onStepChange]);

  return (
    <div ref={containerRef} className="w-full relative">
      <canvas
        ref={canvasRef}
        style={{
          width: dimensions.width,
          height: CANVAS_HEIGHT,
          cursor: isDragging ? 'grabbing' : 'grab',
        }}
        onMouseMove={handleMouseMove}
        onMouseDown={handleMouseDown}
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => { setIsDragging(false); setHoverStep(null); }}
      />
    </div>
  );
}
