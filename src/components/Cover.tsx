import { useEffect, useState } from 'react';
import type { Repository } from '../data/repository';
import type { VinylRecord } from '../data/types';
import { useApp } from '../state/AppContext';
import { fallbackColor, readableOn } from './colors';

const cache = new Map<string, Promise<string | null>>();

const resolve = (url: string) =>
  !url || /^(https?:|data:|blob:)/.test(url) ? url : `${import.meta.env.BASE_URL}${url}`;

/** A record's saved thumbnail, asked for once however many places want it. */
function storedCover(repo: Repository, id: string, version: number): Promise<string | null> {
  const key = `${repo.key}:${id}:${version}`;
  let request = cache.get(key);
  if (!request) {
    request = repo.getCover(id, version).catch(() => {
      cache.delete(key);
      return null;
    });
    cache.set(key, request);
  }
  return request;
}

/** The picture to show for a record, for what has no component to ask for it. Empty when it has none. */
export async function loadCover(repo: Repository, record: VinylRecord): Promise<string> {
  const saved = record.coverVersion ? await storedCover(repo, record.id, record.coverVersion) : null;
  return saved ?? resolve(record.links.coverUrl);
}

/** The picture to show for a record, and whether its saved thumbnail is still on the way. */
export function useCover(record: VinylRecord | undefined): { src: string; loading: boolean } {
  const { repo } = useApp();
  const id = record?.id ?? '';
  const version = record?.coverVersion ?? 0;
  const key = `${repo.key}:${id}:${version}`;
  const [stored, setStored] = useState<{ key: string; src: string | null }>();

  useEffect(() => {
    if (!version) return;
    let live = true;
    storedCover(repo, id, version).then((src) => live && setStored({ key, src }));
    return () => {
      live = false;
    };
  }, [key, repo, id, version]);

  if (!record) return { src: '', loading: false };
  if (!version) return { src: resolve(record.links.coverUrl), loading: false };
  if (stored?.key !== key) return { src: '', loading: true };
  return { src: stored.src ?? resolve(record.links.coverUrl), loading: false };
}

/** The picture to show for a record; empty while a saved thumbnail is loading. */
export const useCoverSrc = (record: VinylRecord | undefined): string => useCover(record).src;

interface ImageProps {
  src: string;
  title: string;
  artist: string;
  color?: string;
  className?: string;
  alt?: string;
  /** Load now, even where the picture is out of sight, such as a sleeve waiting to scroll into view. */
  eager?: boolean;
}

/** Square artwork with a titled colour block when there is no picture. */
export function CoverImage({ src, title, artist, color, className = '', alt, eager }: ImageProps) {
  const [failed, setFailed] = useState('');
  const label = alt ?? `${title} cover`;
  if (src && failed !== src) {
    return (
      <img
        className={`cover ${className}`}
        src={src}
        alt={label}
        loading={eager ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(src)}
      />
    );
  }
  const background = color || fallbackColor(`${artist}${title}`);
  return (
    <span
      className={`cover cover-blank ${className}`}
      style={{ background, color: readableOn(background) }}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <span className="cover-blank-title">{title}</span>
      <span className="cover-blank-artist">{artist}</span>
    </span>
  );
}

export function Cover({ record, className, alt }: { record: VinylRecord; className?: string; alt?: string }) {
  const src = useCoverSrc(record);
  return (
    <CoverImage
      src={src}
      title={record.title}
      artist={record.artist}
      color={record.spineColor}
      className={className}
      alt={alt}
    />
  );
}
