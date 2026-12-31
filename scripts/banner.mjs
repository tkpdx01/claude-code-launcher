// Build the README header around the same terminal frame as the CLI preview.
// Everything is inline SVG. No web fonts, external images or browser scripts.
export function banner(frame) {
  const lines = [];
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const d = [
      'M 516 139',
      `C 609 ${143 - 52 * t} 624 ${-17 + 150 * t} 756 ${49 + 58 * t}`,
      `S 924 ${73 - 169 * t} 1035 ${-2 + 135 * t}`,
    ].join(' ');
    lines.push(`<path d="${d.replace(/\d+\.\d+/g, (n) => Number(n).toFixed(2))}" opacity="${(0.23 + Math.abs(2 * t - 1) ** 2 * 0.54).toFixed(2)}"/>`);
  }
  const wordmark = [76, 134, 192].map((x) =>
    `<path transform="translate(${x} 67)" d="M18 -13 A22 22 0 1 0 18 13"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="972" height="444" viewBox="0 0 972 444" role="img" aria-labelledby="title description">
<title id="title">ccc — switch models in Claude Code and Codex</title>
<desc id="description">The profile picker with DeepSeek Flash selected. Enter launches a profile, right arrow changes its model, and Tab opens actions.</desc>
<defs>
  <linearGradient id="base" x2="1" y2="1"><stop stop-color="#101e2b"/><stop offset=".58" stop-color="#0b1622"/><stop offset="1" stop-color="#0c1927"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="#1f766c" stop-opacity=".34"/><stop offset="1" stop-color="#19434b" stop-opacity="0"/></radialGradient>
  <linearGradient id="ribbon"><stop stop-color="#56a9bf" stop-opacity="0"/><stop offset=".25" stop-color="#6d9bdf" stop-opacity=".45"/><stop offset=".55" stop-color="#6df2cb"/><stop offset=".86" stop-color="#6bddd0"/><stop offset="1" stop-color="#55a8ca" stop-opacity=".45"/></linearGradient>
  <clipPath id="bounds"><rect width="972" height="444" rx="24"/></clipPath>
</defs>
<g clip-path="url(#bounds)">
  <rect width="972" height="444" fill="url(#base)"/>
  <ellipse cx="813" cy="70" rx="320" ry="194" fill="url(#glow)"/>
  <g fill="none" stroke="url(#ribbon)" stroke-width="1.1">${lines.join('')}</g>
  <g stroke="#f2f8fd" stroke-width="12" fill="none">${wordmark}</g>
  <rect x="230" y="83" width="35" height="10" rx="1" fill="#70e6c2"/>
  <text x="49" y="133" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-weight="500" font-size="23" fill="#ccdae6">Switch models in Claude Code and Codex</text>
  <rect x="32" y="164" width="908" height="248" rx="15" fill="#0a121c" stroke="#2b4150"/>
  <g transform="translate(8 122) scale(1.11)" font-family="Menlo,Consolas,monospace" font-size="16">${frame}</g>
</g>
</svg>
`;
}
