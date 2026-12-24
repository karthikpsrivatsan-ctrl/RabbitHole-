# RabbitHole

Save the useful part of a page and return without the feed.

## Try v0.7.0 on Chrome desktop

In `chrome://extensions`, enable Developer mode and choose Load unpacked. Select the folder containing manifest.json. If you already use RabbitHole from this folder, click Reload and reopen Library. Keep the existing extension installed to preserve its local storage.

- Press **Alt+Shift+S** for a quick save on a web page, including its selected text when available. Check or reassign it in `chrome://extensions/shortcuts` if Chrome has a conflict. A check mark means saved, a question mark opens duplicate review and an exclamation point means capture failed. The popup’s Quick guide is always available.
- Highlight text and right-click to save a passage, or use the popup for a page, pasted link, tab group or window.
- Saving the same address offers Update save, Keep separate or Cancel. Updates add distinct highlights and video moments and append different notes. Earlier excerpts remain labelled as unknown. A right-click duplicate opens a local review tab. Review before closing it.
- YouTube timestamps are best effort. During a detected ad, RabbitHole saves the original link without adding an ad time.
- For group and window saves choose Review tabs. Denying tab access still allows current-page and pasted-link saves. Chrome asks for confirmation in RabbitHole before restoring more than 15 tabs.
- Open Library → Trails. Connect history only if you want to retrace past visits. Pick dates and click Show visits. Search titles and URLs, then explore a session.
- Timeline orders visits. Journey map draws links only where Chrome supplies a referring visit in the same group. Missing links appear as separate roots. Collapse a branch or review the tabs before restoring them. Save preserves a page, and Save session preserves selected links.
- Disconnect history from Trails to revoke access. That leaves deliberately saved library items intact.

## Limits and privacy

Chrome history is optional. Chrome normally keeps about 90 days of history. Deleted and incognito visits are unavailable. New tabs can lack a recorded parent, so they may appear separately. Reloads are hidden and their recorded links are followed. The vertical map caps indentation after four levels and names deeper parents. The extension reads on opening Trails with permission or requesting dates. No background tracking or analytics. Results are held in page memory. Sessions are estimates split at local midnight or gaps longer than 20 minutes. Each lookup considers up to 1,000 URLs. Narrow the dates if needed. Searches match all words on an individual page title and URL. Page content and deleted history are unavailable.

The library uses local Chrome storage. Export JSON before removing the extension. Exports can contain private URLs and notes. Import accepts old JSON arrays and versioned backups. It adds new IDs only and skips invalid records, repeated IDs and conflicts. Keep the library open to undo a deletion within ten seconds. No cloud backups. Restoring opens live HTTP(S) links in a new group. Social saves preserve available text and links, not copies of media.

## Tests

Run `node --test tests/*.mjs` with a current Node.js installation. The fixtures use synthetic data. For development, install dev dependencies with npm install on Node.js 24, then use npm run lint and npm run format. Chrome runs the source directly without installation or a build.

## Website icons and social previews

Site icons use Chrome’s favicon service. Library → Thumbnails enables remote images for Summary and Grid. Compact and Trails keep icons only. Preview requests omit the referring page but reveal your IP and the requested image to the platform. No remote social thumbnails load by default.

YouTube video links can show a preview even on old saves. Saving an open Instagram, X, Reddit, Facebook or LinkedIn page can store its social image URL when available. That URL may expire or contain tokens and is included in local exports. Pasted links and older saves on those platforms may lack images. Metadata may identify the platform rather than a specific post.

## Appearance in v0.4

Use the sun or moon in the popup, library or Trails header. Choose System to follow your device (the default), Light for Paper (#FAFAFA) or Dark for Charcoal (#232323). Your choice updates other open RabbitHole pages and persists in this browser profile. It stays separate from your library and JSON exports. No additional permissions are needed.
