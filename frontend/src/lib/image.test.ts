import { afterEach, describe, expect, it, vi } from 'vitest';
import { ID_EDGE, ID_QUALITY, coverSize, resizeCover, resizeImage } from './image';

/**
 * A cover is stored at two widths, fitted to width and never upscaled
 * (ADR 0061). The drawing itself needs a browser; the sizes are plain logic.
 */
describe('cover sizes', () => {
  it('refuses a photo too small to fill the band', () => {
    expect(coverSize(1000, 800)).toBeNull();
    expect(coverSize(1200, 399)).toBeNull();
    expect(coverSize(1199, 400)).toBeNull();
  });

  it('accepts the smallest photo that fills it', () => {
    expect(coverSize(1200, 400)).toEqual({
      full: { width: 1200, height: 400 },
      small: { width: 768, height: 256 },
    });
  });

  it('fits a large photo to 1920 and 768 wide, keeping its proportions', () => {
    expect(coverSize(4000, 3000)).toEqual({
      full: { width: 1920, height: 1440 },
      small: { width: 768, height: 576 },
    });
  });

  it('never upscales a photo narrower than 1920', () => {
    expect(coverSize(1300, 500)).toEqual({
      full: { width: 1300, height: 500 },
      small: { width: 768, height: 295 },
    });
  });

  it('refuses a file over 20 MB before trying to read it', async () => {
    const file = new File([new Uint8Array(21 * 1024 * 1024)], 'huge.jpg', { type: 'image/jpeg' });
    await expect(resizeCover(file)).rejects.toThrow('That photo is too large — try one under 20 MB');
  });
});

/** How hard a photo is compressed, and what a browser without WebP sends (ADR 0063). */
describe('compressing a photo', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** A canvas that writes down what was done to it, in order. */
  function fakeBrowser({ webp }: { webp: boolean }) {
    const done: string[] = [];
    const context = {
      globalCompositeOperation: 'source-over',
      fillStyle: '',
      drawImage: () => done.push('photo'),
      fillRect: () => done.push(`${context.fillStyle} ${context.globalCompositeOperation}`),
    };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
      toBlob: (give: (blob: Blob) => void, type: string, quality: number) => {
        done.push(`${type} ${quality}`);
        // A browser that cannot make WebP hands back a PNG.
        give(new Blob(['x'], { type: type === 'image/webp' && !webp ? 'image/png' : type }));
      },
    };
    vi.stubGlobal('document', { createElement: () => canvas });
    vi.stubGlobal('createImageBitmap', async () => ({ width: 4000, height: 3000, close: () => undefined }));
    return { done, canvas };
  }

  const photo = new File(['x'], 'photo.png', { type: 'image/png' });

  it('makes a WebP at quality 0.75, and leaves see-through parts alone', async () => {
    const { done, canvas } = fakeBrowser({ webp: true });

    expect((await resizeImage(photo, 1600)).type).toBe('image/webp');
    expect(done).toEqual(['photo', 'image/webp 0.75']);
    expect([canvas.width, canvas.height]).toEqual([1600, 1200]);
  });

  it('keeps an ID at quality 0.82, so its small print can be read', async () => {
    const { done } = fakeBrowser({ webp: true });

    await resizeImage(photo, ID_EDGE, ID_QUALITY);
    expect(done).toEqual(['photo', 'image/webp 0.82']);
  });

  it('puts white behind the photo before making a JPEG', async () => {
    const { done } = fakeBrowser({ webp: false });

    expect((await resizeImage(photo, 400)).type).toBe('image/jpeg');
    expect(done).toEqual(['photo', 'image/webp 0.75', 'white destination-over', 'image/jpeg 0.75']);
  });
});
