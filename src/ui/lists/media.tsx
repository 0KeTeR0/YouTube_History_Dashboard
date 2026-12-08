/**
 * Thumbnails, logos and links to YouTube (docs/01-ARCHITECTURE.md §2.2): images come from YouTube's image
 * servers, links open youtube.com in a new tab; no other request leaves the page.
 */
import type { DatasetChannel } from '../../core/dataset.ts';

export const videoUrl = (videoId: string) => `https://www.youtube.com/watch?v=${videoId}`;
export const channelUrl = (channelId: string) => `https://www.youtube.com/channel/${channelId}`;

export function Thumb(props: { videoId: string; large?: boolean }) {
  return (
    <img
      class={props.large ? 'big-thumb' : 'thumb'}
      src={`https://i.ytimg.com/vi/${props.videoId}/${props.large ? 'hqdefault' : 'mqdefault'}.jpg`}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
    />
  );
}

/** A stable hue from a channel id, for the logo of a channel without one. */
export function hueOf(id: string): number {
  let hash = 0;
  for (let index = 0; index < id.length; index++) hash = (hash * 31 + id.charCodeAt(index)) >>> 0;
  return hash % 360;
}

export function initials(name: string | null): string {
  if (name === null || name.trim() === '') return '?';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export function Avatar(props: { channel: DatasetChannel; large?: boolean }) {
  const className = props.large ? 'ava large' : 'ava';
  if (props.channel.avatarUrl !== null) {
    return (
      <img
        class={className}
        src={props.channel.avatarUrl}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span
      class={className}
      style={{ background: `oklch(0.6 0.13 ${hueOf(props.channel.id)})` }}
      aria-hidden="true"
    >
      {initials(props.channel.name)}
    </span>
  );
}

/** "YouTube ↗": a link that does not open the row it sits in. */
export function YouTubeLink(props: { href: string; label?: string }) {
  return (
    <a
      class="yt"
      href={props.href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
    >
      {props.label ?? 'YouTube ↗'}
    </a>
  );
}

/** A bar (0–100) as a small meter and its value; "sans barre" when null. */
export function BarMeter(props: { bar: number | null }) {
  if (props.bar === null) return <span class="muted">sans barre</span>;
  return (
    <span>
      <span class="meter" aria-hidden="true">
        <i style={{ width: `${props.bar}%` }} />
      </span>
      {Math.round(props.bar)} %
    </span>
  );
}
