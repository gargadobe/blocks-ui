export default function decorate(block) {
  const nav = block.querySelector('nav');
  if (!nav || block.querySelector('button')) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Menu';
  button.className = 'button-secondary';
  nav.id ||= `nav-${crypto.randomUUID()}`;
  button.setAttribute('aria-controls', nav.id);
  button.setAttribute('aria-expanded', 'false');
  button.classList.add('header-menu');
  const toggle = () => {
    const expanded = button.getAttribute('aria-expanded') !== 'true';
    button.setAttribute('aria-expanded', String(expanded));
    block.classList.toggle('is-open', expanded);
  };
  const close = (event) => {
    if (event.key === 'Escape' && block.classList.contains('is-open')) { toggle(); button.focus(); }
  };
  button.addEventListener('click', toggle);
  block.addEventListener('keydown', close);
  block.prepend(button);
  return () => { button.remove(); block.removeEventListener('keydown', close); block.classList.remove('is-open'); };
}
