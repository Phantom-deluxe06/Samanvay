/**
 * Media slots for the landing page.
 * Drop your own files into /public/media and set the paths here.
 * The pictures set here were drawn by scripts/make-backgrounds.mjs. Swap in your own
 * photos or a Higgsfield clip by changing the path; null falls back to an SVG/CSS background.
 */
export const MEDIA = {
  /** Aerial campus clip for the hero panel, e.g. a Higgsfield export: '/media/hero.mp4' */
  heroVideo: null as string | null,
  /** Still frame shown before the video plays: '/media/hero-poster.jpg' */
  heroPoster: null as string | null,
  /** Wide background picture behind the "officers decide" band: '/media/band.jpg' */
  band: '/media/band.jpg' as string | null,
  /** Background picture behind the closing call to action: '/media/closing.jpg' */
  closing: '/media/closing.jpg' as string | null,
  /** Full-width photo behind the hero: Ajay's campus picture from the team Figma file. WebP with a JPG fallback. */
  heroBg: '/media/hero-campus.jpg' as string | null,
  heroBgWebp: '/media/hero-campus.webp' as string | null,
};
