# Moonlander source snapshot

This folder was assembled from the HAR file exported from the browser while loading `moonlander.seb.ly`.

## Run locally
- Open `index.html` in a browser, or serve this folder with any static web server.
- The `WEB_SOCKET_URL` has been set to an empty string in `index.html` to prevent this local copy from repeatedly trying to connect to the original site's WebSocket service.
- Google Analytics was removed from the local `index.html`.
- `index.original.html` preserves the captured HTML page before those local-only changes.

## Included
- Main page HTML and captured game JavaScript files
- Supporting libraries
- Captured Bender Light TTF font

## Known limitations
- The HAR recorded WebSocket connection attempts to `node.seb.ly:8001`, but HAR did not capture the server's WebSocket messages or backend implementation. Any multiplayer/online functionality that depends on that service is not included.
- The WOFF request in the HAR returned HTML rather than a valid WOFF font, so it was excluded. The captured TTF font is included and used by the local page.
- The HAR contained no separate image or sound asset downloads; the game's audio appears to be generated/handled by the included JavaScript libraries.
- This is a browser-captured static snapshot, not a verified complete copy of the original hosting environment. Test gameplay locally and expect any server-dependent feature to be unavailable.

## GitHub
Upload the contents of this folder to the root of a repository. If you intend to publish or redistribute the original game's code/assets, first check the creator's license or obtain permission. No license was included in the captured page.
