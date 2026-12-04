// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watchAttachments } from '~/lib/content/attachment-warn';

function fileList(files: File[]): FileList {
  const data = new DataTransfer();
  for (const file of files) data.items.add(file);
  return data.files;
}

afterEach(() => {
  document.body.replaceChildren();
});

describe('watchAttachments', () => {
  it('warns when a file input selects a file, and ignores empty or non-file inputs', () => {
    const composer = document.createElement('textarea');
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    const textInput = document.createElement('input');
    textInput.type = 'text';
    document.body.append(composer, fileInput, textInput);

    const onAttachment = vi.fn();
    const stop = watchAttachments({
      doc: document,
      adapter: { composer: () => composer },
      onAttachment,
    });

    textInput.dispatchEvent(new Event('change', { bubbles: true }));
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onAttachment).not.toHaveBeenCalled();

    Object.defineProperty(fileInput, 'files', {
      value: fileList([new File(['secret'], 'umowa.pdf', { type: 'application/pdf' })]),
      configurable: true,
    });
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onAttachment).toHaveBeenCalledTimes(1);
    expect(onAttachment).toHaveBeenCalledWith(composer);

    stop();
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onAttachment).toHaveBeenCalledTimes(1);
  });

  it('warns on file drop and image paste, and ignores plain text paste or drop without files', () => {
    const composer = document.createElement('textarea');
    document.body.append(composer);

    const onAttachment = vi.fn();
    const stop = watchAttachments({
      doc: document,
      adapter: { composer: () => composer },
      onAttachment,
    });

    const emptyDrop = new Event('drop', { bubbles: true });
    window.dispatchEvent(emptyDrop);
    expect(onAttachment).not.toHaveBeenCalled();

    const fileDrop = new Event('drop', { bubbles: true });
    Object.defineProperty(fileDrop, 'dataTransfer', {
      value: { files: fileList([new File(['x'], 'scan.png', { type: 'image/png' })]) },
    });
    window.dispatchEvent(fileDrop);
    expect(onAttachment).toHaveBeenCalledTimes(1);

    const textPaste = new ClipboardEvent('paste', {
      bubbles: true,
      clipboardData: new DataTransfer(),
    });
    window.dispatchEvent(textPaste);
    expect(onAttachment).toHaveBeenCalledTimes(1);

    const imageData = new DataTransfer();
    imageData.items.add(new File(['img'], 'screen.png', { type: 'image/png' }));
    const imagePaste = new ClipboardEvent('paste', { bubbles: true, clipboardData: imageData });
    window.dispatchEvent(imagePaste);
    expect(onAttachment).toHaveBeenCalledTimes(2);

    stop();
  });

  it('does nothing when the composer is missing or the document has no window', () => {
    const onAttachment = vi.fn();
    const stopDetached = watchAttachments({
      doc: document.implementation.createHTMLDocument(),
      adapter: { composer: () => null },
      onAttachment,
    });
    stopDetached();

    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    document.body.append(fileInput);
    Object.defineProperty(fileInput, 'files', {
      value: fileList([new File(['x'], 'a.txt')]),
      configurable: true,
    });
    const stop = watchAttachments({
      doc: document,
      adapter: { composer: () => null },
      onAttachment,
    });
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    expect(onAttachment).not.toHaveBeenCalled();
    stop();
  });
});
