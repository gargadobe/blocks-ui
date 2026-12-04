export default function decorate(block) {
  const form = block.querySelector('form');
  if (!form || !block.hasAttribute('data-demo') || form.querySelector('[data-demo-status]')) return;
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.dataset.demoStatus = '';
  form.append(status);
  const handler = (event) => {
    event.preventDefault();
    status.textContent = 'Demo only. No message was sent. Connect your own form endpoint to receive submissions.';
  };
  form.addEventListener('submit', handler);
  return () => { form.removeEventListener('submit', handler); status.remove(); };
}
