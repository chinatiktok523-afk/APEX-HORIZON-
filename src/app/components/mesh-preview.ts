import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  effect,
  input,
  signal,
  viewChild,
} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {MeshSummary} from '../core/models';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'app-mesh-preview',
  imports: [MatIconModule],
  template: `
    <div class="relative overflow-hidden rounded-xl border border-zinc-200 bg-zinc-950 dark:border-zinc-800">
      <div class="flex items-center justify-between border-b border-zinc-800 px-3 py-2 text-xs text-zinc-400">
        <span>3D Wireframe Viewport · Drag to orbit</span>
        <button
          type="button"
          (click)="resetCamera()"
          class="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white transition-colors"
        >
          <mat-icon class="!text-[14px] !w-3.5 !h-3.5">refresh</mat-icon>
          <span>Reset view</span>
        </button>
      </div>
      <canvas
        #canvasEl
        width="560"
        height="260"
        class="block h-[240px] w-full cursor-grab active:cursor-grabbing touch-none"
        data-testid="mesh-preview-canvas"
        (pointerdown)="onPointerDown($event)"
        (pointermove)="onPointerMove($event)"
        (pointerup)="onPointerUp()"
        (pointerleave)="onPointerUp()"
      ></canvas>
    </div>
  `,
})
export class MeshPreview {
  readonly mesh = input.required<MeshSummary>();
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('canvasEl');

  private readonly yaw = signal<number>(0.65);
  private readonly pitch = signal<number>(0.38);
  private dragging = false;
  private lastX = 0;
  private lastY = 0;

  constructor() {
    afterNextRender(() => {
      this.draw();
    });
    effect(() => {
      // Re-render whenever mesh or angles change
      this.mesh();
      this.yaw();
      this.pitch();
      this.draw();
    });
  }

  resetCamera(): void {
    this.yaw.set(0.65);
    this.pitch.set(0.38);
  }

  onPointerDown(ev: PointerEvent): void {
    this.dragging = true;
    this.lastX = ev.clientX;
    this.lastY = ev.clientY;
  }

  onPointerMove(ev: PointerEvent): void {
    if (!this.dragging) return;
    const dx = ev.clientX - this.lastX;
    const dy = ev.clientY - this.lastY;
    this.lastX = ev.clientX;
    this.lastY = ev.clientY;
    this.yaw.update((y) => y + dx * 0.01);
    this.pitch.update((p) => Math.max(-1.4, Math.min(1.4, p + dy * 0.01)));
  }

  onPointerUp(): void {
    this.dragging = false;
  }

  private draw(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle dark slate background grid
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const summary = this.mesh();
    const verts = summary.previewVertices;
    const edges = summary.previewEdges;
    if (verts.length === 0) return;

    // Normalize points around centroid
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;

    for (const v of verts) {
      if (v.x < minX) minX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.z < minZ) minZ = v.z;
      if (v.x > maxX) maxX = v.x;
      if (v.y > maxY) maxY = v.y;
      if (v.z > maxZ) maxZ = v.z;
    }

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const cz = (minZ + maxZ) / 2;
    const span = Math.max(maxX - minX, maxY - minY, maxZ - minZ, 0.001);
    const scale = 140 / span;

    const cyaw = Math.cos(this.yaw());
    const syaw = Math.sin(this.yaw());
    const cpitch = Math.cos(this.pitch());
    const spitch = Math.sin(this.pitch());

    const projected = verts.map((v) => {
      const nx = (v.x - cx) * scale;
      const ny = (v.y - cy) * scale;
      const nz = (v.z - cz) * scale;

      const x1 = nx * cyaw - nz * syaw;
      const z1 = nx * syaw + nz * cyaw;
      const y2 = ny * cpitch - z1 * spitch;
      const z2 = ny * spitch + z1 * cpitch;

      const perspective = 380 / (380 + z2);
      return {
        x: w / 2 + x1 * perspective,
        y: h / 2 - y2 * perspective,
      };
    });

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const [a, b] of edges) {
      const pa = projected[a];
      const pb = projected[b];
      if (!pa || !pb) continue;
      ctx.moveTo(pa.x, pa.y);
      ctx.lineTo(pb.x, pb.y);
    }
    ctx.stroke();

    ctx.fillStyle = '#e0f2fe';
    for (const p of projected) {
      ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
    }
  }
}
