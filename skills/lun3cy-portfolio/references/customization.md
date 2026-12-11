# Customize content without redesigning the site

The starter is a complete static site, not a connection to the author's website. Its four routes share one visual system. The default showcase is named lun3cy design. Its projects and experience are fictional examples and should be replaced before presenting the result as someone's personal portfolio.

## Typography

The starter loads the bundled Google Sans Latin subsets locally. The motto and discovery hints can use the bundled Noto Serif SC accent glyphs, with Georgia and system Chinese serif fallbacks for other text. The email uses the upright serif stack. The Chinese UI prefers an installed OPPO Sans and then available system Chinese sans fonts. Get OPPO Sans separately from the [OPPO developer site](https://open.oppomobile.com/new/developmentDoc/info?id=13223). To use your own licensed webfonts, declare them in customize.css and adjust the font variables there. Font notices are in the fonts directory.

## Files and responsibilities

| File | What to change |
|---|---|
| content.json | Name, motto, languages, categories, projects, article links, experience, honors, location, social links, music |
| customize.css | Accent colors, content width, discovery width, featured height, card radius and optional font stacks |
| index.html | Initial title, description and fallback wordmark. The creator derives these from content at generation; sync them when changing identity later. |
| media/ | Your own covers, logo, gallery images and licensed music |
| articles/ | Optional local HTML articles; links to external articles work too |
| main.js / style.css | Shared page layouts and interactions; leave them intact for ordinary content updates |
| content-model.mjs / content.schema.json | Validation rules and editor schema; do not weaken them to hide bad content |

Create a fresh site from the installed skill:

```sh
node "<skill-directory>/scripts/create-site.mjs" --output "<site-directory>"
```

You can pass `--content <content.json>` to supply a complete configuration at creation. Its local asset references must already exist in the starter. For custom media, first create the site, copy your public files into media/, update the generated site's content.json, then validate. The creator refuses a nonempty destination; it never overwrites an existing website.

To preview with Python, run this in the generated site:

```sh
python3 -m http.server 4176 --bind 127.0.0.1
```

Open `http://127.0.0.1:4176/`. Any static HTTP server works; no database, API key, build step or cloud account is needed. A normal Node installation is used only for generation and validation, not by visitors. All site asset paths are relative, so the same folder also works at a deployment subpath.

## Identity and language

Text fields accept either a single string or an object with **both** zh and en. IDs, dates, URLs and name are plain strings. Examples:

```json
{
  "name": "YOUR NAME",
  "defaultLanguage": "zh",
  "demo": false,
  "location": {"zh": "你的城市", "en": "Your city"},
  "email": "hello@example.com",
  "motto": {"zh": "一句你喜欢的话。", "en": "A thought worth keeping."},
  "mottoAccent": {"zh": "喜欢", "en": "keeping"},
  "logo": "media/your-logo.svg"
}
```

This is an excerpt, not the complete configuration. Keep the required collection fields in the generated file. Leave logo empty to use a text wordmark. Set wordmarkCase to preserve or uppercase; omitting it preserves the previous uppercase behavior. mottoAccent must be part of the motto to receive the restrained serif emphasis. about and availability are shown with the experience page; contactTitle and contactIntro customize the contact page. An empty email hides its mail link. Do not replace demo:true with false until fictional personal content has been removed or clearly disclosed elsewhere.

## Page data

- **categories**: exactly four discovery entries. Each has id, label, hint, icon and route. Supported icons are film/design/code/article. route is work or articles. filters is a list of project-category IDs, so one media entry can select photography and film together.
- **projectCategories**: archive choices as id/label pairs. A project's category must refer to one of them.
- **projects**: order defines archive order. Required fields are id/title/category/summary/detail/cover. Optional featured:true includes that item in the featured rail, in the same order. role and date add context; coverFit can be cover or contain. Use gallery for image paths, video for an actual MP4/WebM URL, or demo for an embeddable website. A video webpage link is not a native video file. url remains the direct project link.
- **articleCategories**: id/label, with optional description for the desktop sidebar.
- **articles**: id/title/category/date/cover/url. date uses YYYY-MM-DD; category references articleCategories. url can be a relative articles/example.html file or a real external article. Sorting is driven by dates, not by card text.
- **experiences**: id/institution/year/title/description. These fields support localized text, including a year range. Empty arrays show a quiet empty state.
- **honors**: optional array of localized strings. Empty or absent means no invented awards.
- **links**: label/url plus optional icon and six-digit hex color. Supported icons: github/film/article/message/external. Use actual platform URLs and their recognizable hover colors. Remove links you do not have.

For example, add a project to the existing projects array:

```json
{
  "id": "my-project",
  "title": {"zh": "一个新项目", "en": "A new project"},
  "category": "design",
  "summary": {"zh": "一句能帮助访客理解的描述。", "en": "One useful sentence about the work."},
  "detail": {"zh": "背景、你的职责和结果。", "en": "Context, your role, and the outcome."},
  "cover": "media/my-project-cover.webp",
  "coverFit": "contain",
  "gallery": ["media/my-project-01.webp", "media/my-project-02.webp"],
  "featured": true
}
```

Keep IDs stable and unique. To remove a category, first update every project/article referencing it and each discovery filters list. Collection counts, search, filtering, featured pagination and gallery dots derive from data; do not edit their HTML manually.

## Optional music

Set music.enabled to false to remove the entire music slot and invitation. The compact navigation still works. With enabled:true, provide at least one real track:

```json
{
  "enabled": true,
  "invitation": true,
  "tracks": [{
    "title": {"zh": "我的音景", "en": "My soundscape"},
    "artist": "Your name",
    "audio": "media/my-licensed-audio.mp3",
    "cover": "media/my-music-cover.webp"
  }]
}
```

This object is the value of the music field. The shipped ambient-demo.wav is an original eight-second synthesized chord for testing. It is not a music recommendation or the author's playlist. Replace it with your own licensed audio or turn music off. Audio is only loaded after explicit play/accept. Changing pages, language or screen width keeps the same audio element.

## Theme and layout tokens

customize.css overrides the default tokens. For example:

```css
:root {
  --accent-light: #456b86;
  --accent-dark: #9ec7e6;
  --card-radius: 22px;
  --featured-height-mobile: 176px;
}
```

The default is light green; custom colors may reflect the recipient's identity. Keep the featured information inset solid white, maintain readable contrast, and keep the typography roles, 4:3 archive covers and four-page composition. Do not change the fixed layout merely to swap content. The no-music phone island width can be configured; the integrated music dock reserves enough width for six44px targets and may not safely be shrunk to the no-music width.

## Validate and deliver

```sh
node validate-content.mjs content.json
```

The same browser-safe validator runs before rendering. It rejects unknown fields, duplicate IDs, broken category references and unsupported URL schemes; the CLI also checks that relative local files exist inside the generated site. External services are not fetched by this validator. Review cover composition, image count, all four pages, phone dock, theme/language and actual media behavior in a browser.

The starter deliberately omits the original author's font binaries, playlist, gravity toy, custom elastic scrollbar, server, data import tools and personal content. Its local SVGs, articles, demo and synthesized audio are generic examples. It is an editable implementation of the design system, not a guarantee that an arbitrary agent will make every later change correctly.

The creator also escapes and writes the initial document title, description, language and wordmark from your configuration, so a custom identity does not briefly show the default showcase name. Later identity changes should update these initial HTML fields alongside content.json. Local article HTML files are standalone: write their own title/language/theme styles as needed; they do not inherit the parent page’s current language or theme.

The default `name` is `lun3cy design` with `wordmarkCase: "preserve"`. The optional `headerAction` object has a localized `label` and safe `url`; the default Skill button opens the included `skill.html`. Remove headerAction for the normal Contact action. These are content settings, not hardcoded labels or a requirement to keep the original designer’s branding. The local guide is portable and does not depend on an unpublished domain download.
