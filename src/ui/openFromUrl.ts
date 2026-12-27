import type { Editor } from '../engine/editor';
import { t } from '../i18n';
import { decodeSharePayload, extractSharePayload } from '../io/shareLink';
import { FILE_EXTENSION, fileFromJson } from '../storage/fileFormat';
import { toast } from './uiStore';

async function openSharedFromHash(editor: Editor): Promise<boolean> {
  const payload = extractSharePayload(location.hash);

  if (!payload) {
    return false;
  }

  // Take the payload out of the address right away, so a reload doesn't open it a second time.
  history.replaceState(history.state, '', `${location.pathname}${location.search}`);

  try {
    const text = await decodeSharePayload(payload);
    const docs = fileFromJson(text);

    editor.addDocuments(docs);

    const firstDocument = docs[0];
    const boardFileName = firstDocument.board?.fileName;
    const documentName = boardFileName ?? firstDocument.name;
    toast(t('toast.opened', { name: documentName }));

    return true;
  } catch {
    toast(t('toast.shareInvalid'));
    return false;
  }
}

/**
 * `?open=/path/to/drawing.baipix` opens that file once the workspace is loaded, as File › Open
 * would: the site's guides and gallery link to the editor with their example ready. Only a .baipix
 * file from this same site is opened, never one from elsewhere. `#share=<payload>` opens the drawing
 * encoded in the link. The parameter or hash is taken out of the address right away, so a reload
 * doesn't open the file a second time. Returns whether a file was opened.
 */
export async function openFromUrl(editor: Editor): Promise<boolean> {
  const params = new URLSearchParams(location.search);
  const path = params.get('open');

  // No `?open=` parameter: try `#share=` instead
  if (!path) return openSharedFromHash(editor);

  // Clean the address first, so a reload doesn't open the file again
  params.delete('open');
  const rest = params.toString();
  const query = rest ? `?${rest}` : '';

  history.replaceState(history.state, '', `${location.pathname}${query}${location.hash}`);

  // Validate: only a .baipix file from this site
  let url: URL;

  try {
    url = new URL(path, location.href);
  } catch {
    return false;
  }

  const isSameOrigin = url.origin === location.origin;
  const isBaipixFile = url.pathname.endsWith(FILE_EXTENSION);

  if (!isSameOrigin || !isBaipixFile) return false;

  // Download
  let text: string;

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(String(response.status));

    text = await response.text();
  } catch {
    toast(t('toast.offlineOpenFailed'));
    return false;
  }

  // Open
  try {
    const docs = fileFromJson(text);
    editor.addDocuments(docs);

    const { board, name } = docs[0];
    const fileName = board?.fileName ?? name;
    toast(t('toast.opened', { name: fileName }));

    return true;
  } catch {
    toast(t('toast.notBaipix'));
    return false;
  }
}
