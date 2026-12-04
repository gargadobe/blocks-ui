export default function decorate(root) {
  const dialog = root.querySelector('dialog');
  const open = root.querySelector('[data-open-dialog]');
  if (!dialog || !open) return;
  const handler = () => dialog.showModal();
  open.addEventListener('click', handler);
  return () => open.removeEventListener('click', handler);
}
