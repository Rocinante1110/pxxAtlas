import { requiredElement } from './dom';
/** Native modal dialog supplies focus trapping and inert background on desktop and mobile. */
export function installLightbox(container: HTMLElement) {
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-lightbox';
  dialog.setAttribute('aria-label', '照片大图');
  dialog.innerHTML = '<button class="lightbox-close" type="button" aria-label="关闭照片大图">关闭 ×</button><figure><img alt=""><figcaption></figcaption><p class="lightbox-error" role="status" hidden>这张照片暂时无法加载，可以继续切换。</p></figure><nav class="lightbox-controls" aria-label="切换照片"><button type="button" class="lightbox-prev" aria-label="上一张照片">← 上一张</button><span class="lightbox-count" role="status" aria-live="polite" aria-atomic="true"></span><button type="button" class="lightbox-next" aria-label="下一张照片">下一张 →</button></nav>';
  document.body.append(dialog);
  const image = requiredElement<HTMLImageElement>(dialog, 'img');
  const caption = requiredElement(dialog, 'figcaption');
  const close = requiredElement<HTMLButtonElement>(dialog, 'button');
  const prev = requiredElement<HTMLButtonElement>(dialog, '.lightbox-prev');
  const next = requiredElement<HTMLButtonElement>(dialog, '.lightbox-next');
  const count = requiredElement<HTMLElement>(dialog, '.lightbox-count');
  const error = requiredElement<HTMLElement>(dialog, '.lightbox-error');
  let opener: HTMLButtonElement | null = null;
  let gallery: HTMLButtonElement[] = [];
  let index = 0;
  let readingY = 0;
  let previousOverflow = '';
  function show(position: number) {
    if (position < 0 || position >= gallery.length) return;
    index = position;
    const target = gallery[index];
    const source = requiredElement<HTMLImageElement>(target, 'img');
    image.hidden = false; error.hidden = true;
    image.src = source.currentSrc || source.src;
    image.alt = source.alt;
    const section = target.closest('.photo-section');
    caption.textContent = section ? section.querySelector('.photo-caption p')?.textContent ?? '' : source.alt;
    caption.hidden = !caption.textContent;
    prev.disabled = index === 0;
    next.disabled = index === gallery.length - 1;
    count.textContent = `${index + 1} / ${gallery.length}`;
  }
  container.addEventListener('click', event => {
    const target = (event.target as Element).closest<HTMLButtonElement>('.photo-zoom');
    const source = target?.querySelector('img');
    if (!target || !source || source.hidden || dialog.open) return;
    gallery = [...container.querySelectorAll<HTMLButtonElement>('.photo-zoom')].filter(button => !button.disabled && !!button.querySelector('img:not([hidden])'));
    opener = target; readingY = scrollY;
    show(gallery.indexOf(target));
    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
  });
  close.addEventListener('click', () => dialog.close());
  prev.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  dialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault(); show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  image.addEventListener('error', () => { image.hidden = true; error.hidden = false; });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    document.body.style.overflow = previousOverflow;
    opener?.focus({ preventScroll: true });
    scrollTo({ top: readingY, behavior: 'instant' });
    image.removeAttribute('src');
  });
}
