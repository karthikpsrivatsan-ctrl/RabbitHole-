# RabbitHole-
An extension to - Save what matters. Find what you forgot. Retrace how you got there.

## Try v0.2 on Chrome desktop

In `chrome://extensions`, enable Developer mode and choose Load unpacked. Select the folder containing manifest.json. If you already use v0.1 from this folder, click Reload and reopen Library. Keep the existing extension installed to preserve its local storage.

- Highlight text and right-click to save a passage, or use the popup for a page, pasted link, tab group or window.
- Open Library → Trails. Connect history only if you want to retrace past visits. Pick dates and click Show visits. Search titles and URLs, then explore a session.
- Timeline orders visits. Journey map draws links only where Chrome supplies a referring visit in the same group. Missing links appear as separate roots. Collapse a branch or review the tabs before restoring them. Save preserves a page, and Save session preserves selected links.
- Disconnect history from Trails to revoke access. That leaves deliberately saved library items intact.

## Limits and privacy

Chrome history is optional. The extension reads on opening Trails with permission or requesting dates. No background tracking or analytics. Results are held in page memory. Sessions are estimates split at local midnight or gaps longer than 20 minutes. Each lookup considers up to 1,000 URLs. Narrow the dates if needed. Searches match all words on an individual page title and URL. Page content and deleted history are unavailable.

The library uses local Chrome storage. Export JSON before removing the extension. Exports can contain private URLs and notes. No import or cloud backup yet. Restoring opens live HTTP(S) links in a new group. Social saves preserve available text and links, not copies of media.

## Tests

Run `node --test tests/history.test.mjs` with a current Node.js installation. The fixtures use synthetic history.
