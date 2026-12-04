export function decorateSections(main) {
  [...main.children].forEach((section) => {
    if (section.tagName === 'DIV' || section.tagName === 'SECTION') section.classList.add('section');
  });
}
