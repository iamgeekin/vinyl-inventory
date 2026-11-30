import type { Repository } from '../data/repository';
import type { WishedRecord } from '../data/wishlist';
import { squareCanvas } from '../scan/thumbnail';
import { isKnownCoverUrl } from './payload';

const SIZE = 96;
// Well under what a copy of a wishlist can hold, with a hundred of these in it.
const MAX_LENGTH = 12000;

const made = new Map<string, string>();

async function shrink(dataUrl: string): Promise<string> {
  const bitmap = await createImageBitmap(await (await fetch(dataUrl)).blob());
  try {
    const canvas = squareCanvas(bitmap, Math.min(SIZE, bitmap.width, bitmap.height));
    let quality = 0.7;
    let out = canvas.toDataURL('image/jpeg', quality);
    while (out.length > MAX_LENGTH && quality > 0.3) {
      quality -= 0.1;
      out = canvas.toDataURL('image/jpeg', quality);
    }
    return out.length <= MAX_LENGTH ? out : '';
  } finally {
    bitmap.close();
  }
}

/**
 * Small pictures of the covers that friends could not load for themselves: those saved on this
 * device, such as your own photo of a sleeve. A cover linked from Discogs and the like is linked to.
 */
export async function shareThumbs(wishes: WishedRecord[], repo: Repository): Promise<Map<string, string>> {
  const thumbs = new Map<string, string>();
  for (const r of wishes) {
    if (!r.coverVersion || isKnownCoverUrl(r.links.coverUrl)) continue;
    const key = `${repo.key}:${r.id}:${r.coverVersion}`;
    let thumb = made.get(key);
    if (thumb === undefined) {
      try {
        const full = await repo.getCover(r.id, r.coverVersion);
        thumb = full ? await shrink(full) : '';
      } catch {
        thumb = '';
      }
      made.set(key, thumb);
    }
    if (thumb) thumbs.set(r.id, thumb);
  }
  return thumbs;
}
