/** Native modal dialog supplies focus trapping and inert background on desktop and mobile. */
export function installLightbox(container: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-lightbox';
  dialog.setAttribute('aria-label', '照片大图');
  dialog.innerHTML = '<button class="lightbox-close" type="button" aria-label="关闭照片大图">关闭 ×</button><figure><img alt=""><figcaption></figcaption></figure>';
  document.body.append(dialog);
  const image = dialog.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  const close = dialog.querySelector('button');
  if (!image || !caption || !close) throw new Error('Missing photo dialog elements');
  let opener: HTMLButtonElement | null = null;
  let readingY = 0;
  let previousOverflow = '';
  container.addEventListener('click', event => {
    const target = (event.target as Element).closest<HTMLButtonElement>('.photo-zoom');
    const source = target?.querySelector('img');
    if (!target || !source || source.hidden || dialog.open) return;
    opener = target; readingY = scrollY;
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    const section = target.closest('.photo-section');
    caption.textContent = section ? section.querySelector('.photo-caption p')?.textContent ?? '' : source.alt;
    caption.hidden = !caption.textContent;
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    opener?.focus({ preventScroll: true });
    scrollTo({ top: readingY, behavior: 'instant' });
    image.removeAttribute('src');
  });
}
