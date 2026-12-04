export default function decorate(root) {
  const details = root.querySelector('details');
  if (!details) return;
  const handler = (event) => { if (event.key === 'Escape') { details.open = false; details.querySelector('summary').focus(); } };
  root.addEventListener('keydown', handler);
  return () => root.removeEventListener('keydown', handler);
}
