# FuckDeck

A TweetDeck-like Mastodon and Misskey client built with React + Mantine.

**Live Demo:** https://ssig33.github.io/fuckdeck/

## Features

- Multi-account support, mixing Mastodon and Misskey (and its forks such as Sharkey) servers
- Multi-column timeline view
  - Live updates over streaming, with polling as the fallback
  - Automatic reconnect and a manual reconnect button
  - Older posts load as you scroll
- Optional unified timeline column combining the home timelines of all accounts
- Optional unified local timeline column combining the local timelines of all accounts' servers
- Notification column combining all accounts
- Status actions: reply, favourite, reblog
- Media viewer for images, video, GIFV and audio
- Inline previews for Gyazo links
- Installable as a desktop / home-screen app (PWA), starting offline from the cached app shell
- Post composition in a modal, opened by the "New post" button or the `n` key, with:
  - Account switching
  - Content Warning (CW)
  - Image attachments by file picker or paste (limit fetched from the instance)
  - Character counter (limit fetched from the instance)
  - Visibility control (public/unlisted/private/direct), remembered per account
- Light, dark and auto color schemes

## Development

Node.js 26 is used for all work. pnpm runs scripts with the Node.js 26 set in `devEngines` in `package.json` and downloads it if needed. CI uses the version in `.node-version`.

```bash
pnpm install
pnpm run dev
```

## Test

```bash
pnpm run typecheck
pnpm run test
```

## Build

```bash
pnpm run build
```

## License

[WTFPL](LICENSE)
