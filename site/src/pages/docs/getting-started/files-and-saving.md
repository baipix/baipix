---
layout: ../../../layouts/DocsLayout.astro
title: Files and saving
description: 'Where Baipix keeps your pixel art (in your browser, saved as you draw), how undo survives a reload, and how to keep a copy as a .baipix file.'
---

## Saved as you draw

There's no Save button. Every change is saved a moment later, in your browser's storage on your device. Close the tab, come back tomorrow: your files are on the files screen, and the last one opens where you left it. Baipix open in several tabs is fine: each saves what it changes, and a drawing made in one shows up in the others when you come back to them.

Nothing is uploaded. Your drawings never leave your device, and there's no account to make.

## Undo after a reload

Each board keeps its last 50 steps of undo and redo along with the drawing. Reload the page, and <kbd>Ctrl</kbd>+<kbd>Z</kbd> still goes back.

## Keep a copy

On the files screen, a drawing goes to the Trash from its … menu, or by dragging its card onto **Trash** in the sidebar. Deleted one by mistake? It waits there for as long as you like: **Restore** brings it back as it was, and its … menu deletes it for good.

<figure class="shot">
  <img class="for-light" src="../../shots/trash-light.webp" width="1440" height="316" alt="The Trash in the files screen’s sidebar, with a drawing deleted three days ago." loading="lazy" />
  <img class="for-dark" src="../../shots/trash-dark.webp" width="1440" height="316" alt="The Trash in the files screen’s sidebar, with a drawing deleted three days ago." loading="lazy" />
</figure>

After your first drawing, Baipix asks the browser to keep its storage, so it isn't cleared on its own when the disk runs low or, in Safari, after a week without a visit; Firefox asks you once. Your browser's storage is safe from one day to the next, but it isn't a backup: it goes away if you clear the site's data, and a private window forgets everything once it's closed. To keep a drawing for good, or to move it to another computer:

- **File › Download as .baipix** saves the whole file: its boards, layers, groups, frames, components and palette.
- **Download all**, at the top of the home screen, saves every drawing at once: one .baipix file each, in a .zip.
- **File › Open a .baipix file…** opens it again, anywhere.

To use the drawing elsewhere, export it instead: see [Export](../../export/export/), or the code button next to it.

## Share as a link

**File › Share link** copies a link that opens the whole drawing, with its boards, layers and frames. The drawing is inside the link itself, so nothing is stored on a server. Whoever opens it gets their own copy, ready to change, and yours stays as it is.

A very big drawing doesn't fit in a link. Baipix tells you, and offers to download it as a .baipix file instead.

To show a drawing on a website, the same menu has two more choices:

- **Copy embed link** copies a link to a viewer of the drawing, without the editor. It plays the animation, the arrows go through the boards, and **Open in Baipix** opens it in the editor.
- **Copy embed code** copies an `<iframe>` with that link, ready to paste in a page. Add `&theme=light` or `&theme=dark` to the link to choose its colors, and `&board=2` to open on another board.

## Manage your files

On the files screen, or in the File menu:

- **Rename file** (<kbd>F2</kbd>), **Duplicate file**, **Delete file**. A deleted file goes to the Trash, and comes back with Undo in the message that follows.
- On the files screen, a double click on a drawing's name, or **Rename** in its … menu, lets you type a new one in place. <kbd>Enter</kbd> keeps it, <kbd>Esc</kbd> gives the old one back.
- **File › Recent** switches between your last files.
- A new file you never drew in goes away when you open another one, so tries don't pile up.

<figure class="shot">
  <img class="for-light" src="../../shots/files-list-light.webp" width="1440" height="486" alt="The files screen as a list: each drawing with its picture, format, palette and last change, and its actions." loading="lazy" />
  <img class="for-dark" src="../../shots/files-list-dark.webp" width="1440" height="486" alt="The files screen as a list: each drawing with its picture, format, palette and last change, and its actions." loading="lazy" />
</figure>

## Page views

baipix.app counts page views without cookies, with Cloudflare Web Analytics. Nothing about your drawings or what you do in the editor is sent. To not be counted at all, open any page once with `?notrack` at the end of its address, for example `baipix.app/?notrack`. Open one with `?track` to be counted again.

## Run it on your own computer

Baipix is open source. Clone [the repository](https://github.com/baipix/baipix) and run `npm install`, then `npm run dev`: you get the same editor, and a local copy sends nothing at all.
