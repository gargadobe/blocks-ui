export default function decorate(block) {
  const links = [...block.querySelectorAll('a')];
  if (links.length) links.at(-1).setAttribute('aria-current', 'page');
  block.setAttribute('role', 'navigation');
  block.setAttribute('aria-label', 'Breadcrumb');
}
