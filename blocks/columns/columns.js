export default function decorate(block) {
  block.style.setProperty('--columns', Math.min(block.firstElementChild?.children.length || 1, 4));
}
