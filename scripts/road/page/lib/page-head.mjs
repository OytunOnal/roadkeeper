// @level presentation
// Roadkeeper — what the pages Roadkeeper draws from the token file share at their top: the fonts' link, and the line a
// page drawn without its token file opens with.

import { escapeHtml } from "../../../_words.mjs";

// The IBM Plex faces from Google Fonts, with the token file's fallback stacks
export const FONTS_LINK = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Condensed:wght@500;600&family=IBM+Plex+Sans:ital,wght@0,400;0,500;1,400&family=IBM+Plex+Mono:wght@400;500&display=swap">`;

// The line a page drawn without its token file opens with, naming the file at `path` and the step.
export const tokensUnreadLine = (path) => `<p class="unread">The design tokens could not be read at ${escapeHtml(path)}: the page is drawn without its colours. Reinstall the Roadkeeper plugin.</p>`;
