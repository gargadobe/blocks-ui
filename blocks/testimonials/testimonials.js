export default function decorate(block) {
  if (block.querySelector('figure')) return;
  [...block.children].forEach((row) => {
    const [quote, attribution] = row.children;
    if (!quote || !attribution) return;
    const figure = document.createElement('figure');
    const text = document.createElement('blockquote');
    text.append(...quote.childNodes);
    const caption = document.createElement('figcaption');
    caption.append(...attribution.childNodes);
    figure.append(text, caption);
    row.replaceWith(figure);
  });
}
