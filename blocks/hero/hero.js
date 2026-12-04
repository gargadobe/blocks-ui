export default function decorate(block) {
  block.querySelectorAll('a').forEach((link, index) => link.classList.add(index ? 'button-secondary' : 'button'));
}
