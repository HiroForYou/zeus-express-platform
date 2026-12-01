import { useEffect, type RefObject } from 'react';

/**
 * Keeps aria-invalid and aria-describedby in sync with the CSS :user-invalid state,
 * so screen readers hear an error at the same moment it becomes visible.
 *
 * Each field links its error message by setting data-error="<error element id>".
 * The id is only listed in aria-describedby while the field is invalid.
 */
export function useUserInvalidAria(formRef: RefObject<HTMLFormElement>, mounted = true) {
  useEffect(() => {
    const form = formRef.current;
    if (!mounted || !form) return;

    const supportsUserInvalid = CSS.supports('selector(:user-invalid)');
    const touched = new WeakSet<Element>();

    const isFormField = (el: EventTarget | null): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement =>
      el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;

    const isUserInvalid = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) =>
      supportsUserInvalid ? el.matches(':user-invalid') : touched.has(el) && !el.validity.valid;

    const linkError = (el: HTMLElement, shown: boolean) => {
      const errorId = el.dataset.error;
      if (!errorId) return;
      const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id && id !== errorId);
      if (shown) ids.push(errorId);
      if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
      else el.removeAttribute('aria-describedby');
    };

    // One polite live region announces an error that appears when the user leaves a field.
    const announcer = document.createElement('div');
    announcer.setAttribute('aria-live', 'polite');
    announcer.className = 'visually-hidden';
    document.body.append(announcer);
    let announceTimer: number | undefined;
    const announced = new WeakSet<Element>();

    const announce = (el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) => {
      const error = el.dataset.error ? document.getElementById(el.dataset.error) : null;
      if (!error) return;
      const label = el.labels?.[0]?.textContent?.replace('*', '').trim();
      window.clearTimeout(announceTimer);
      announcer.textContent = '';
      // Wait until the screen reader has announced the next focused field.
      announceTimer = window.setTimeout(() => {
        announcer.textContent = `${label ? `${label}: ` : ''}${error.textContent?.trim() ?? ''}`;
      }, 500);
    };

    const sync = (target: EventTarget | null, withAnnouncement = false) => {
      if (!isFormField(target)) return;
      const invalid = isUserInvalid(target);
      target.classList.toggle('user-invalid-fallback', !supportsUserInvalid && invalid);
      target.setAttribute('aria-invalid', invalid ? 'true' : 'false');
      linkError(target, invalid);
      if (invalid && withAnnouncement && !announced.has(target)) {
        announce(target);
        announced.add(target);
      }
      if (!invalid) announced.delete(target);
    };

    Array.from(form.elements).forEach((el) => sync(el));

    const onBlur = (e: FocusEvent) => {
      touched.add(e.target as Element);
      sync(e.target, true);
    };
    const onInput = (e: Event) => {
      if ((e.target as Element).getAttribute?.('aria-invalid') === 'true') sync(e.target);
    };
    const onChange = (e: Event) => {
      touched.add(e.target as Element);
      sync(e.target, true);
    };
    // A failed submit fires 'invalid' on every failing field; focus moves to the first one,
    // which reads its error, so these are not announced again.
    const onInvalid = (e: Event) => {
      touched.add(e.target as Element);
      announced.add(e.target as Element);
      sync(e.target);
    };

    form.addEventListener('blur', onBlur, true);
    form.addEventListener('input', onInput);
    form.addEventListener('change', onChange, true);
    form.addEventListener('invalid', onInvalid, true);

    return () => {
      form.removeEventListener('blur', onBlur, true);
      form.removeEventListener('input', onInput);
      form.removeEventListener('change', onChange, true);
      form.removeEventListener('invalid', onInvalid, true);
      window.clearTimeout(announceTimer);
      announcer.remove();
    };
  }, [formRef, mounted]);
}
