/** The same on all pages of one build. Base.astro uses it to notice a new version of the site */
export const BUILD = `old-${Date.now().toString(36)}`;
