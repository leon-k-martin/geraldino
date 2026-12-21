// Only known media hosts may create frames. All other links open normally.
export function service(href) {
  if (!href || !URL.canParse(href)) return { icon: 'link' };
  const url = new URL(href);
  if (!['http:', 'https:'].includes(url.protocol)) return { icon: 'link' };
  const host = url.hostname.replace(/^www\./, '');
  const path = url.pathname;
  const spotify = path.match(/^\/(?:intl-[a-z]+\/)?(album|track|playlist)\/([a-zA-Z0-9]{22})\/?$/);
  const tidal = path.match(/^\/(?:browse\/)?(album|track)\/(\d+)\/?$/);
  if (host === 'open.spotify.com' && spotify) {
    return { icon: 'spotify', src: 'https://open.spotify.com/embed/' + spotify[1] + '/' + spotify[2],
      height: 152, track: spotify[1] === 'track' };
  }
  if (['listen.tidal.com', 'tidal.com'].includes(host) && tidal) {
    return { icon: 'tidal', src: 'https://embed.tidal.com/' + tidal[1] + 's/' + tidal[2],
      height: 275, track: tidal[1] === 'track' };
  }
  if (host === 'music.apple.com') {
    if (url.searchParams.get('app') === 'itunes') return { icon: 'itunes' };
    const kind = path.match(/^\/[a-z]{2}\/(album|song|playlist)\//)?.[1];
    if (kind) {
      const track = kind === 'song' || (kind === 'album' && /^\d+$/.test(url.searchParams.get('i')));
      return { icon: 'applemusic', src: 'https://embed.music.apple.com' + path + url.search,
        height: track ? 175 : 320, track };
    }
    return { icon: 'applemusic' };
  }
  if (['youtube.com', 'youtu.be', 'music.youtube.com', 'm.youtube.com'].includes(host)) {
    const id = host === 'youtu.be' ? path.slice(1) : url.searchParams.get('v');
    const icon = host === 'music.youtube.com' ? 'youtubemusic' : 'youtube';
    if (id && /^[\w-]{11}$/.test(id)) return { icon, src: 'https://www.youtube-nocookie.com/embed/' + id, height: 250, track: true };
    return { icon };
  }
  if (/\.(mp3|m4a|ogg|wav)$/i.test(path)) return { icon: 'link', audio: href, track: true };
  if (host.endsWith('.bandcamp.com')) return { icon: 'bandcamp' };
  const icon = { 'itunes.apple.com': 'itunes', 'deezer.com': 'deezer', 'soundcloud.com': 'soundcloud',
    'bandcamp.com': 'bandcamp' }[host] || 'link';
  return { icon };
}

export function playerSource(href) {
  const source = service(href);
  if (source.src || source.audio) return source;
}
