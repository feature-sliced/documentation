import { OGImageRoute } from "astro-og-canvas";

import { getPreviewPages } from "@/shared/api";
import { getBreadcrumbs } from "@/shared/lib";

const FONTS_DIR = "./src/pages/og/_fonts";

/**
 * CanvasKit draws with the font data it is given and has no system font to fall
 * back on, so every script needs a family of its own. It picks one by walking
 * the `families` list below and drops any glyph none of them covers.
 *
 * `Inter` and `Roboto Mono` cover Latin, Cyrillic and Vietnamese. Hangul, kana
 * and Han come from Fontsource, which packages them under a `… Thin` family
 * name, so the names below are the ones CanvasKit reports on load.
 */
const FONTS = [
    `${FONTS_DIR}/inter/Inter-Bold.ttf`,
    `${FONTS_DIR}/roboto-mono/RobotoMono-Regular.ttf`,
    `${FONTS_DIR}/noto-sans-kr/korean-500-normal.woff2`,
    `${FONTS_DIR}/noto-sans-jp/japanese-500-normal.woff2`,
    `${FONTS_DIR}/noto-sans-sc/chinese-simplified-500-normal.woff2`,
];

const CJK_FONT_FAMILIES = [
    "Noto Sans KR Thin",
    "Noto Sans JP Thin",
    "Noto Sans SC Thin",
];

/** The title is a sans-serif, the breadcrumb a monospace, as in the brand mockups. */
const TITLE_FONT_FAMILIES = ["Inter", ...CJK_FONT_FAMILIES];
const BREADCRUMB_FONT_FAMILIES = ["Roboto Mono", ...CJK_FONT_FAMILIES];

type RGBColor = [red: number, green: number, blue: number];

/** Space between the image edge and the text. */
const PADDING = 80;

/**
 * Even the longest title wraps to two lines at this size and, together with
 * the breadcrumb below it, stays clear of the logo in the bottom-right corner
 * of the background.
 */
const TITLE_FONT_SIZE = 68;

/** Navy (`#122244`), 13:1 against the pale background. */
const TITLE_COLOR: RGBColor = [18, 34, 68];

/** Large enough to read in a feed; reviewers found 40 too small. */
const BREADCRUMB_FONT_SIZE = 48;

/**
 * Slate (`#475569`), 6.5:1 against the background. The site's muted grey
 * (`--sl-color-gray-3`, `#94a3b8`) only reaches 2.2:1 on this blue, too faint
 * to read in a feed.
 */
const BREADCRUMB_COLOR: RGBColor = [71, 85, 105];

/** `SKIP_OG=true pnpm build` skips image generation, which speeds up local builds. */
const pages = process.env.SKIP_OG ? [] : await getPreviewPages();

export const { getStaticPaths, GET } = await OGImageRoute({
    pages: Object.fromEntries(pages.map((page) => [page.id, page])),

    getSlug: (id) => `${id}.png`,

    getImageOptions: (id, { data }) => ({
        title: data.title,
        description: getBreadcrumbs(id),
        bgImage: { path: "./src/pages/og/_images/background.png" },
        padding: PADDING,
        font: {
            title: {
                size: TITLE_FONT_SIZE,
                lineHeight: 1.2,
                weight: "Bold",
                color: TITLE_COLOR,
                families: TITLE_FONT_FAMILIES,
            },
            description: {
                size: BREADCRUMB_FONT_SIZE,
                lineHeight: 1.3,
                weight: "Normal",
                color: BREADCRUMB_COLOR,
                families: BREADCRUMB_FONT_FAMILIES,
            },
        },
        fonts: FONTS,
    }),
});
