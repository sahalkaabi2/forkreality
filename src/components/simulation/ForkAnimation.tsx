'use client';

import { useRef, useEffect, useState } from 'react';
import { Branch } from '@/types';
import { getBranchColor } from '@/lib/hooks';

interface Props {
  branches: Branch[];
  totalSteps: number;
  isInitializing: boolean;
}

export default function ForkAnimation({ branches, totalSteps, isInitializing }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const animRef = useRef<number>(0);
  const timeRef = useRef(0);

  const HEIGHT = 200;
  const PAD_LEFT = 40;
  const PAD_RIGHT = 140;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const parent = canvas.parentElement;
    if (!parent) return;
    const ro = new ResizeObserver(entries => setWidth(entries[0].contentRect.width));
    ro.observe(parent);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || width === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = HEIGHT * dpr;
    ctx.scale(dpr, dpr);

    const startX = PAD_LEFT;
    const endX = width - PAD_RIGHT;
    const centerY = HEIGHT / 2;
    const stepsScale = totalSteps > 0 ? totalSteps : 12;

    // Map step to X position
    const stepX = (step: number) => startX + (step / stepsScale) * (endX - startX);

    // Find trunk and sub-branches
    const trunk = branches.find(b => !b.parent_branch_id);
    const subs = branches.filter(b => b.parent_branch_id);

    // Build layout: assign Y positions
    const branchY: Map<string, number> = new Map();
    if (trunk) branchY.set(trunk.id, centerY);

    // Sort subs by fork_step, then alternate above/below
    const sortedSubs = [...subs].sort((a, b) => a.fork_step - b.fork_step);
    let nextAbove = centerY - 24;
    let nextBelow = centerY + 24;
    let alt = true;
    for (const sub of sortedSubs) {
      if (alt) { branchY.set(sub.id, nextAbove); nextAbove -= 20; }
      else { branchY.set(sub.id, nextBelow); nextBelow += 20; }
      alt = !alt;
    }

    const draw = () => {
      timeRef.current += 0.016;
      const t = timeRef.current;
      ctx.clearRect(0, 0, width, HEIGHT);

      const pulse = 0.5 + 0.5 * Math.sin(t * 3);

      if (isInitializing || !trunk) {
        // Pulsing trunk line during analysis
        ctx.beginPath();
        ctx.moveTo(startX, centerY);
        ctx.lineTo(endX, centerY);
        ctx.strokeStyle = `rgba(238, 238, 238, ${0.08 + 0.08 * pulse})`;
        ctx.lineWidth = 20;
        ctx.filter = 'blur(8px)';
        ctx.stroke();
        ctx.filter = 'none';

        ctx.beginPath();
        ctx.moveTo(startX, centerY);
        ctx.lineTo(endX, centerY);
        ctx.strokeStyle = `rgba(238, 238, 238, ${0.25 + 0.2 * pulse})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        for (let i = 0; i < 4; i++) {
          const phase = (t * 0.3 + i * 0.25) % 1;
          const px = startX + (endX - startX) * phase;
          const glow = ctx.createRadialGradient(px, centerY, 0, px, centerY, 12);
          glow.addColorStop(0, `rgba(238, 238, 238, ${0.4 * (1 - phase)})`);
          glow.addColorStop(1, 'rgba(238, 238, 238, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(px - 12, centerY - 12, 24, 24);
        }

        animRef.current = requestAnimationFrame(draw);
        return;
      }

      // ─── Draw trunk ───
      const trunkIdx = branches.indexOf(trunk);
      const trunkColor = getBranchColor(trunkIdx);
      const tr = parseInt(trunkColor.slice(1, 3), 16);
      const tg = parseInt(trunkColor.slice(3, 5), 16);
      const tb = parseInt(trunkColor.slice(5, 7), 16);

      const trunkProgress = trunk.current_step / Math.max(1, trunk.total_steps);
      const trunkEnd = startX + (endX - startX) * trunkProgress;

      // Trunk glow
      ctx.beginPath();
      ctx.moveTo(startX, centerY);
      ctx.lineTo(trunkEnd, centerY);
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.06)`;
      ctx.lineWidth = 20;
      ctx.filter = 'blur(8px)';
      ctx.stroke();
      ctx.filter = 'none';

      // Trunk core
      ctx.beginPath();
      ctx.moveTo(startX, centerY);
      ctx.lineTo(trunkEnd, centerY);
      ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.8)`;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Trunk uncomputed
      if (trunkEnd < endX) {
        ctx.beginPath();
        ctx.moveTo(trunkEnd, centerY);
        ctx.lineTo(endX, centerY);
        ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.1)`;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Trunk label
      ctx.font = '11px "IBM Plex Mono", monospace';
      ctx.fillStyle = `rgba(${tr}, ${tg}, ${tb}, 0.6)`;
      ctx.textAlign = 'left';
      ctx.fillText(trunk.name, endX + 8, centerY + 4);

      // Step ticks on trunk
      for (let s = 1; s <= trunk.current_step; s++) {
        const tx = stepX(s);
        ctx.beginPath();
        ctx.moveTo(tx, centerY - 3);
        ctx.lineTo(tx, centerY + 3);
        ctx.strokeStyle = `rgba(${tr}, ${tg}, ${tb}, 0.12)`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // ─── Draw sub-branches forking at their correct fork_step ───
      for (const sub of sortedSubs) {
        const subIdx = branches.indexOf(sub);
        const color = getBranchColor(subIdx);
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        const y = branchY.get(sub.id) || centerY;

        // Find parent Y
        const parentBranchY = branchY.get(sub.parent_branch_id!) || centerY;

        // Fork X position — WHERE this branch splits from its parent
        const forkXPos = stepX(sub.fork_step);

        // Progress: how far this branch has computed
        const effectiveTotal = sub.total_steps - sub.fork_step;
        const subProgress = effectiveTotal > 0
          ? (sub.current_step - sub.fork_step) / effectiveTotal
          : 0;

        const curveLen = Math.min(40, (endX - forkXPos) * 0.08);
        const curveEnd = forkXPos + curveLen;
        const subEnd = curveEnd + (endX - curveEnd) * Math.max(0, subProgress);

        // Fork point glow on parent
        const subPulse = 0.5 + 0.5 * Math.sin(t * 2.5 + subIdx * 0.7);
        const forkGlow = ctx.createRadialGradient(forkXPos, parentBranchY, 0, forkXPos, parentBranchY, 10);
        forkGlow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.4 * subPulse})`);
        forkGlow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
        ctx.fillStyle = forkGlow;
        ctx.fillRect(forkXPos - 10, parentBranchY - 10, 20, 20);

        // Fork dot on parent
        ctx.beginPath();
        ctx.arc(forkXPos, parentBranchY, 2.5, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.8)`;
        ctx.fill();

        // Branch glow
        ctx.beginPath();
        ctx.moveTo(forkXPos, parentBranchY);
        ctx.bezierCurveTo(forkXPos + curveLen * 0.4, parentBranchY, forkXPos + curveLen * 0.7, y, curveEnd, y);
        ctx.lineTo(subEnd, y);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.06)`;
        ctx.lineWidth = 14;
        ctx.filter = 'blur(5px)';
        ctx.stroke();
        ctx.filter = 'none';

        // Branch core
        ctx.beginPath();
        ctx.moveTo(forkXPos, parentBranchY);
        ctx.bezierCurveTo(forkXPos + curveLen * 0.4, parentBranchY, forkXPos + curveLen * 0.7, y, curveEnd, y);
        ctx.lineTo(subEnd, y);
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.7)`;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Uncomputed dashed
        if (subEnd < endX) {
          ctx.beginPath();
          ctx.moveTo(subEnd, y);
          ctx.lineTo(endX, y);
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.08)`;
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 5]);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Leading particle
        if (subProgress > 0 && subProgress < 1 && sub.status === 'running') {
          const pglow = ctx.createRadialGradient(subEnd, y, 0, subEnd, y, 10);
          pglow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.5 * subPulse})`);
          pglow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
          ctx.fillStyle = pglow;
          ctx.fillRect(subEnd - 10, y - 10, 20, 20);

          ctx.beginPath();
          ctx.arc(subEnd, y, 2, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.9)`;
          ctx.fill();
        }

        // Label
        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.5)`;
        ctx.textAlign = 'left';
        ctx.fillText(sub.name, endX + 8, y + 4);
      }

      animRef.current = requestAnimationFrame(draw);
    };

    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [width, branches, totalSteps, isInitializing]);

  return (
    <div className="w-full" style={{ paddingRight: PAD_RIGHT }}>
      <canvas ref={canvasRef} style={{ width, height: HEIGHT }} />
    </div>
  );
}
