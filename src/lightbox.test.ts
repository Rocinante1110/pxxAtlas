import { requiredElement } from './dom';
// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { installLightbox } from './lightbox';

function fixture() {
  document.body.innerHTML = '<main>' + ['one', 'two', 'three'].map((id, i) => `<article class="photo-section"><button class="photo-zoom"><img src="/${id}.webp" alt="${id}"></button>${i !== 1 ? `<div class="photo-caption"><p>${id}</p></div>` : ''}</article>`).join('') + '</main>';
  const root = requiredElement(document, 'main');
  installLightbox(root);
  return {
    buttons: [...root.querySelectorAll<HTMLButtonElement>('button')],
    dialog: requiredElement<HTMLDialogElement>(document, 'dialog'),
    image: requiredElement<HTMLImageElement>(document, 'dialog img'),
    prev: requiredElement<HTMLButtonElement>(document, '.lightbox-prev'),
    next: requiredElement<HTMLButtonElement>(document, '.lightbox-next'),
  };
}
beforeEach(() => { vi.restoreAllMocks(); });
describe('photo viewer', () => {
  it('navigates in reading order with buttons and keys, without inventing deleted captions', () => {
    const f = fixture(); f.buttons[0].click();
    expect(f.dialog.open).toBe(true); expect(f.prev.disabled).toBe(true);
    f.next.click();
    expect(f.image.alt).toBe('two');
    expect(requiredElement(document, 'figcaption').hidden).toBe(true);
    f.dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(f.image.alt).toBe('three'); expect(f.next.disabled).toBe(true);
    f.dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(f.image.alt).toBe('three');
    f.prev.click(); expect(f.image.alt).toBe('two');
    expect(requiredElement(document, '.lightbox-count').textContent).toBe('2 / 3');
  });
  it('skips broken source photos and restores the original opener after switching', async () => {
    const f = fixture(); f.buttons[1].disabled = true;
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    document.body.style.overflow = 'auto';
    f.buttons[0].click(); f.next.click();
    expect(f.image.alt).toBe('three');
    expect(requiredElement(document, '.lightbox-count').textContent).toBe('2 / 2');
    f.dialog.close();
    await vi.waitFor(() => expect(document.body.style.overflow).toBe('auto'));
    expect(document.activeElement).toBe(f.buttons[0]); expect(scroll).toHaveBeenCalled();
  });
  it('allows recovery from an image load error by moving to another photo', () => {
    const f = fixture(); f.buttons[0].click();
    f.image.dispatchEvent(new Event('error'));
    expect(f.image.hidden).toBe(true);
    expect(requiredElement<HTMLElement>(document, '.lightbox-error').hidden).toBe(false);
    f.next.click(); expect(f.image.hidden).toBe(false);
    expect(requiredElement<HTMLElement>(document, '.lightbox-error').hidden).toBe(true);
  });
});
