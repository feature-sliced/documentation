// @ts-check
import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import { unified } from "@astrojs/markdown-remark";
import remarkHeaderId from "remark-heading-id";
import starlightLlmsTxt from "starlight-llms-txt";
import starlightLinksValidator from "starlight-links-validator";
import starlightPageContextAction from "starlight-page-context-action";
import lunaria from "@lunariajs/starlight";

// https://astro.build/config
export default defineConfig({
    outDir: "./build",
    publicDir: "./static",
    site: "https://fsd.how",
    vite: {
        resolve: {
            alias: {
                "@": new URL("./src", import.meta.url).pathname,
            },
        },
    },
    markdown: {
        // @ts-ignore
        processor: unified({ remarkPlugins: [remarkHeaderId] }),
    },
    integrations: [
        starlight({
            favicon: "/img/favicon/adaptive.svg",
            title: "Feature-Sliced Design",
            description: "Architectural methodology for frontend projects",
            defaultLocale: "root",
            customCss: ["./src/styles/custom.css"],
            components: {
                /* Adds the per-page social preview image, see `src/pages/og/[...path].ts`. */
                Head: "./src/shared/ui/Head.astro",
            },
            logo: {
                src: "./static/img/brand/logo-primary.png",
                replacesTitle: true,
            },
            plugins: [
                starlightLlmsTxt(),
                starlightPageContextAction({
                    position: "below-toc",
                    sticky: true,
                    actions: {
                        copy: true,
                        scrollTop: true,
                        viewMarkdown: false,
                        chatgpt: false,
                        claude: false,
                        t3chat: false,
                    },
                }),
                starlightLinksValidator({
                    errorOnFallbackPages: false,
                    errorOnInconsistentLocale: true,
                }),
                lunaria({ route: "translation-status" }),
            ],
            locales: {
                root: {
                    label: "English",
                    lang: "en",
                },
                ru: {
                    label: "Русский",
                },
                uz: {
                    label: "O'zbekcha",
                },
                kr: {
                    label: "한국어",
                    lang: "ko",
                },
                ja: {
                    label: "日本語",
                },
                vi: {
                    label: "Tiếng Việt",
                },
                zh: {
                    label: "中文",
                },
                tr: {
                    label: "Türkçe",
                },
            },
            social: [
                {
                    icon: "github",
                    label: "GitHub",
                    href: "https://github.com/feature-sliced/documentation",
                },
                {
                    icon: "telegram",
                    label: "Telegram",
                    href: "https://t.me/feature_sliced",
                },
                {
                    icon: "discord",
                    label: "Discord",
                    href: "https://discord.gg/S8MzWTUsmp",
                },
            ],
            sidebar: [
                {
                    label: "Get Started",
                    translations: {
                        ru: "Начало работы",
                        ja: "はじめに",
                        tr: "Başlangıç",
                        ko: "시작하기",
                    },
                    items: [
                        { autogenerate: { directory: "docs/get-started" } },
                    ],
                },
                {
                    label: "Guides",
                    translations: {
                        ru: "Гайды",
                        ja: "ガイド",
                        tr: "Rehberler",
                        ko: "FSD 적용 가이드",
                    },
                    items: [
                        {
                            label: "Examples",
                            translations: {
                                ru: "Примеры",
                                ja: "例",
                                tr: "Örnekler",
                                ko: "구현 예시",
                            },
                            items: [
                                {
                                    autogenerate: {
                                        directory: "docs/guides/examples",
                                    },
                                },
                            ],
                        },
                        {
                            label: "Migration",
                            translations: {
                                ru: "Миграция",
                                ja: "移行",
                                uz: "Migratsiya",
                                tr: "Geçiş",
                                ko: "마이그레이션",
                            },
                            items: [
                                {
                                    autogenerate: {
                                        directory: "docs/guides/migration",
                                    },
                                },
                            ],
                        },
                        {
                            label: "Tech",
                            translations: {
                                ru: "Технологии",
                                ja: "技術",
                                uz: "Texnologiya",
                                tr: "Teknolojiler",
                                ko: "프레임워크와 라이브러리",
                            },
                            items: [
                                {
                                    autogenerate: {
                                        directory: "docs/guides/tech",
                                    },
                                },
                            ],
                        },
                        {
                            label: "Code smells & Issues",
                            translations: {
                                ru: "Известные проблемы",
                                ja: "コード臭いと問題",
                                uz: "Muammolar",
                                tr: "Bilinen Sorunlar",
                                ko: "코드 스멜과 설계 문제",
                            },
                            items: [
                                {
                                    autogenerate: {
                                        directory: "docs/guides/issues",
                                    },
                                },
                            ],
                        },
                    ],
                },
                {
                    label: "Reference",
                    translations: {
                        ru: "Справочник",
                        ja: "参考書",
                        tr: "Referans",
                        ko: "핵심 개념과 규칙",
                    },
                    items: [{ autogenerate: { directory: "docs/reference" } }],
                },
                {
                    label: "Resources",
                    translations: {
                        ru: "Ресурсы",
                        tr: "Kaynaklar",
                        ko: "참고 자료",
                    },
                    items: [
                        {
                            slug: "docs/llms",
                        },
                        {
                            slug: "docs/branding",
                        },
                        {
                            label: "Translation Status",
                            translations: {
                                ko: "번역 현황",
                            },
                            link: "/translation-status/",
                        },
                    ],
                },
                {
                    label: "About",
                    translations: {
                        ru: "О нас",
                        ja: "メソッドについて",
                        tr: "Hakkında",
                        ko: "FSD 소개",
                    },
                    items: [
                        {
                            slug: "docs/about/mission",
                        },
                        {
                            slug: "docs/about/motivation",
                        },
                        {
                            slug: "docs/about/alternatives",
                        },
                        {
                            label: "Understanding",
                            translations: {
                                ru: "Понимание",
                                ja: "理解",
                                tr: "Anlama",
                                ko: "설계 배경과 원칙",
                            },
                            items: [
                                {
                                    autogenerate: {
                                        directory: "docs/about/understanding",
                                    },
                                },
                            ],
                            collapsed: true,
                        },
                        {
                            label: "Promote",
                            translations: {
                                ru: "Продвижение",
                                ja: "プロモート",
                                tr: "Tanıtım",
                                ko: "도입하기",
                            },
                            items: [
                                {
                                    autogenerate: {
                                        directory: "docs/about/promote",
                                    },
                                },
                            ],
                            collapsed: true,
                        },
                    ],
                },
            ],
        }),
    ],
});
