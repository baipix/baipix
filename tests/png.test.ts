import { afterEach, describe, expect, it, vi } from 'vitest';
import { pack } from '../src/engine/color';
import { fitCanvasToSquare } from '../src/io/png';

interface CanvasStub {
  canvas: HTMLCanvasElement;
  ctx: {
    imageSmoothingEnabled: boolean;
    fillStyle: string;
    fillRect: ReturnType<typeof vi.fn>;
    drawImage: ReturnType<typeof vi.fn>;
  };
}

function stubCanvasCreation(): CanvasStub {
  const ctx = {
    imageSmoothingEnabled: true,
    fillStyle: '',
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: vi.fn(() => ctx),
  } as unknown as HTMLCanvasElement;

  vi.stubGlobal('document', {
    createElement: vi.fn(() => canvas),
  });

  return { canvas, ctx };
}

const sourceCanvas = (width: number, height: number) => ({ width, height }) as HTMLCanvasElement;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('fitCanvasToSquare', () => {
  it('upscales square art by the largest whole factor and centers it with padding', () => {
    const { canvas, ctx } = stubCanvasCreation();
    const src = sourceCanvas(32, 32);

    const out = fitCanvasToSquare(src, 180);

    expect(out).toBe(canvas);
    expect(canvas.width).toBe(180);
    expect(canvas.height).toBe(180);
    expect(ctx.imageSmoothingEnabled).toBe(false);
    expect(ctx.fillRect).not.toHaveBeenCalled();
    expect(ctx.drawImage).toHaveBeenCalledWith(src, 10, 10, 160, 160);
  });

  it('upscales non-square art by the largest whole factor that fits and centers it', () => {
    const { ctx } = stubCanvasCreation();
    const src = sourceCanvas(32, 16);

    fitCanvasToSquare(src, 180);

    expect(ctx.drawImage).toHaveBeenCalledWith(src, 10, 50, 160, 80);
  });

  it('fills the padded square when a background color is given', () => {
    const { ctx } = stubCanvasCreation();
    const src = sourceCanvas(32, 32);

    fitCanvasToSquare(src, 180, pack(255, 0, 128));

    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 180, 180);
    expect(ctx.drawImage).toHaveBeenCalledWith(src, 10, 10, 160, 160);
  });

  it('scales a pre-rendered canvas by the logical document dimensions', () => {
    const { ctx } = stubCanvasCreation();
    const src = sourceCanvas(256, 256);

    fitCanvasToSquare(src, 180, 0, 32, 32);

    expect(ctx.drawImage).toHaveBeenCalledWith(src, 10, 10, 160, 160);
  });

  it('downscales drawings larger than the target size while preserving proportions', () => {
    const first = stubCanvasCreation();
    const square = sourceCanvas(32, 32);

    fitCanvasToSquare(square, 16);
    expect(first.ctx.drawImage).toHaveBeenCalledWith(square, 0, 0, 16, 16);

    const second = stubCanvasCreation();
    const wide = sourceCanvas(100, 50);

    fitCanvasToSquare(wide, 16);
    expect(second.ctx.drawImage).toHaveBeenCalledWith(wide, 0, 4, 16, 8);
  });
});
