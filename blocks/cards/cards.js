export default function decorate(block) {
  if (block.querySelector(':scope > ul')) return;
  const list = document.createElement('ul');
  list.setAttribute('role', 'list');
  [...block.children].forEach((row) => {
    const item = document.createElement('li');
    item.append(...row.childNodes);
    list.append(item);
  });
  block.replaceChildren(list);
}
