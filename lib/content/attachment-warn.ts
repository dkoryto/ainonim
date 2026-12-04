// Warns in chat sites when the user attaches a file or image (file input, drag-and-drop, or
// clipboard paste): AInonim only scans text in the composer, never uploaded files or screenshots.
//
// Privacy rule for this file: never read or log file names, types or contents.

import type { EditableField } from '~/lib/content/fields/text';
import type { SiteAdapter } from '~/lib/sites';

export interface AttachmentWarnOptions {
  doc: Document;
  adapter: Pick<SiteAdapter, 'composer'>;
  onAttachment: (field: EditableField) => void;
}

function hasFileInputFiles(event: Event): boolean {
  const target = event.composedPath()[0];
  return (
    target instanceof HTMLInputElement && target.type === 'file' && (target.files?.length ?? 0) > 0
  );
}

function hasTransferFiles(list: FileList | null | undefined): boolean {
  return (list?.length ?? 0) > 0;
}

/** Watch for file or image attachments on a chat page. Returns a teardown function. */
export function watchAttachments(options: AttachmentWarnOptions): () => void {
  const { doc, adapter, onAttachment } = options;
  const view = doc.defaultView;
  if (!view) return () => undefined;

  const notify = (): void => {
    const field = adapter.composer(doc);
    if (field) onAttachment(field);
  };
  const onChange = (event: Event): void => {
    if (hasFileInputFiles(event)) notify();
  };
  const onDrop = (event: DragEvent): void => {
    if (hasTransferFiles(event.dataTransfer?.files)) notify();
  };
  const onPaste = (event: ClipboardEvent): void => {
    if (hasTransferFiles(event.clipboardData?.files)) notify();
  };

  doc.addEventListener('change', onChange, true);
  view.addEventListener('drop', onDrop, true);
  view.addEventListener('paste', onPaste, true);
  return () => {
    doc.removeEventListener('change', onChange, true);
    view.removeEventListener('drop', onDrop, true);
    view.removeEventListener('paste', onPaste, true);
  };
}
