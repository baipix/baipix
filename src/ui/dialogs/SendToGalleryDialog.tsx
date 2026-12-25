import { useT } from '../../i18n';
import { useActions } from '../ActionsContext';
import { galleryFormEmbedUrl, galleryFormPageUrl } from '../galleryForm';
import { GITHUB_URL } from '../links';
import { closeDialog } from '../uiStore';
import { Dialog } from './Dialog';

interface SendToGalleryDialogProps {
  name: string;
  size: string;
}

/**
 * Opens the community gallery submission form (Tally) after the editor downloads the drawing as a
 * `.baipix` file, passing the drawing's name and dimensions as hidden fields.
 */
export function SendToGalleryDialog({ name, size }: SendToGalleryDialogProps) {
  const t = useT();
  const actions = useActions();
  const embedUrl = galleryFormEmbedUrl({ name, size });
  const pageUrl = galleryFormPageUrl({ name, size });

  return (
    <Dialog
      title={t('gallery.title')}
      className="gallery-dialog"
      onClose={closeDialog}
      focusField={false}
    >
      <div className="gallery-dialog-note">
        <p className="muted">{t('gallery.downloaded', { name, size })}</p>
        <div className="gallery-dialog-actions">
          <button type="button" className="btn" onClick={() => void actions.saveDocument()}>
            {t('gallery.downloadAgain')}
          </button>
          {pageUrl && (
            <a className="link-btn" href={pageUrl} target="_blank" rel="noopener noreferrer">
              {t('gallery.openInTab')}
            </a>
          )}
        </div>
      </div>
      {embedUrl ? (
        <iframe
          className="gallery-dialog-frame"
          src={embedUrl}
          title={t('gallery.title')}
          loading="lazy"
          sandbox="allow-scripts allow-forms allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        />
      ) : (
        <p className="muted">
          {t('gallery.notConfigured')}{' '}
          <a href={`${GITHUB_URL}/tree/main/gallery`} target="_blank" rel="noopener noreferrer">
            gallery/README.md
          </a>
        </p>
      )}
    </Dialog>
  );
}
