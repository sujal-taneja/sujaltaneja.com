// A click anywhere on the element opens its page, links in it still go where they say
document.addEventListener('click', (e) => {
  const whole = (e.target as Element).closest<HTMLElement>('[data-whole]');
  if (!whole || (e.target as Element).closest('a, button') || String(getSelection())) return;
  const { ctrlKey, metaKey, shiftKey } = e;
  whole.querySelector(`a[href="${whole.dataset.whole}"]`)?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey, metaKey, shiftKey }));
});
