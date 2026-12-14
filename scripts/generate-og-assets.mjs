/**
 * Generates the committed assets of the social preview (OG) images:
 *
 * - `src/pages/og/_images/background.png`, the background behind the title of
 *   every document preview, see `src/pages/og/[...path].ts`;
 * - `static/img/preview.png`, the complete preview of the landing pages.
 *
 * Both are committed, so run this only when the design changes:
 *
 *     pnpm og:assets
 *
 * Both share the "sky glow" look: a pale blue field lit from the centre, with
 * the brand logo drawn at full opacity. Text is drawn with CanvasKit, the
 * engine behind `astro-og-canvas`, from the committed fonts: sharp would pick
 * whatever font the machine has, so the output would differ per machine.
 */
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

import CanvasKitInit from "canvaskit-wasm/full";
import sharp from "sharp";

const WIDTH = 1200;
const HEIGHT = 630;

/** Pale blue at the edges, lifting to near white where the glow sits. */
const BACKGROUND_EDGE = "#d7e7ff";
const BACKGROUND_GLOW = "#fafbff";

/** Navy, 13:1 against the background. Mirrors `TITLE_COLOR` in the OG route. */
const TITLE_COLOR = [18, 34, 68];

/** Slate, 6.5:1 against the background. Mirrors `BREADCRUMB_COLOR` in the OG route. */
const TAGLINE_COLOR = [71, 85, 105];

const SITE_TITLE = "Feature-Sliced Design";

/** Keep in step with the `description` in `astro.config.mjs`. */
const SITE_TAGLINE = "Architectural methodology for frontend projects";

/** Document previews: the title sits top-left, so the logo takes the opposite corner. */
const DOCUMENT_LOGO = { width: 380, margin: { right: 72, bottom: 48 } };

/** Landing preview: everything is centred, logo above the title and tagline. */
const LANDING_LOGO = { width: 390, top: 140 };
const LANDING_TITLE = { size: 66, top: 370 };
const LANDING_TAGLINE = { size: 32, gap: 14 };

const resolve = (path) => fileURLToPath(new URL(path, import.meta.url));
const require = createRequire(import.meta.url);

const FONTS_DIR = resolve("../src/pages/og/_fonts");
const LOGO_PATH = resolve("../static/img/brand/logo-primary.png");
const BACKGROUND_PATH = resolve("../src/pages/og/_images/background.png");
const LANDING_PATH = resolve("../static/img/preview.png");

/** Pale blue field with a soft white glow, centred slightly above the middle. */
const glowBackground = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
        <defs>
            <radialGradient id="glow" cx="50%" cy="45%" r="60%">
                <stop offset="0" stop-color="${BACKGROUND_GLOW}" />
                <stop offset="1" stop-color="${BACKGROUND_GLOW}" stop-opacity="0" />
            </radialGradient>
        </defs>
        <rect width="${WIDTH}" height="${HEIGHT}" fill="${BACKGROUND_EDGE}" />
        <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)" />
    </svg>`,
);

async function logo(width) {
    const image = await sharp(LOGO_PATH).resize({ width }).png().toBuffer();
    const { height } = await sharp(image).metadata();

    return { image, width, height };
}

/** The glow background with the logo placed on it, as a PNG buffer. */
async function backgroundWithLogo({ width, left, top }) {
    const { image, height } = await logo(width);

    return sharp(glowBackground)
        .composite([
            {
                input: image,
                left: Math.round(
                    typeof left === "function" ? left(width) : left,
                ),
                top: Math.round(typeof top === "function" ? top(height) : top),
            },
        ])
        .png({ compressionLevel: 9 })
        .toBuffer();
}

async function generateDocumentBackground() {
    const background = await backgroundWithLogo({
        width: DOCUMENT_LOGO.width,
        left: (width) => WIDTH - width - DOCUMENT_LOGO.margin.right,
        top: (height) => HEIGHT - height - DOCUMENT_LOGO.margin.bottom,
    });

    await writeFile(BACKGROUND_PATH, background);
    console.log(`Generated ${BACKGROUND_PATH}`);
}

async function generateLandingPreview() {
    const background = await backgroundWithLogo({
        width: LANDING_LOGO.width,
        left: (width) => (WIDTH - width) / 2,
        top: LANDING_LOGO.top,
    });

    const CanvasKit = await CanvasKitInit({
        locateFile: (file) =>
            require.resolve(`canvaskit-wasm/bin/full/${file}`),
    });
    const fontManager = CanvasKit.FontMgr.FromData(
        await readFile(`${FONTS_DIR}/inter/Inter-Bold.ttf`),
        await readFile(`${FONTS_DIR}/inter/Inter-Regular.ttf`),
    );

    const surface = CanvasKit.MakeSurface(WIDTH, HEIGHT);
    const canvas = surface.getCanvas();
    canvas.drawImage(CanvasKit.MakeImageFromEncoded(background), 0, 0);

    /** Lays out `text` centred across the full width and draws it with its top at `top`. */
    const drawCentered = (text, { size, color, weight }, top) => {
        const style = new CanvasKit.ParagraphStyle({
            textAlign: CanvasKit.TextAlign.Center,
            textStyle: {
                color: CanvasKit.Color(...color),
                fontFamilies: ["Inter"],
                fontSize: size,
                fontStyle: { weight },
            },
        });
        const builder = CanvasKit.ParagraphBuilder.Make(style, fontManager);
        builder.addText(text);
        const paragraph = builder.build();
        paragraph.layout(WIDTH);
        canvas.drawParagraph(paragraph, 0, top);

        return paragraph.getHeight();
    };

    const titleHeight = drawCentered(
        SITE_TITLE,
        {
            size: LANDING_TITLE.size,
            color: TITLE_COLOR,
            weight: CanvasKit.FontWeight.Bold,
        },
        LANDING_TITLE.top,
    );
    drawCentered(
        SITE_TAGLINE,
        {
            size: LANDING_TAGLINE.size,
            color: TAGLINE_COLOR,
            weight: CanvasKit.FontWeight.Normal,
        },
        LANDING_TITLE.top + titleHeight + LANDING_TAGLINE.gap,
    );

    const png = surface.makeImageSnapshot().encodeToBytes();
    await writeFile(LANDING_PATH, png);
    console.log(`Generated ${LANDING_PATH}`);
}

await generateDocumentBackground();
await generateLandingPreview();
