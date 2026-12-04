export default function decorate(block) {
  if (block.querySelector('.carousel-controls')) return;
  const slides = [...block.children];
  if (!slides.length) return;
  const track = document.createElement('div');
  track.className = 'carousel-track';
  track.id = `carousel-${crypto.randomUUID()}`;
  track.tabIndex = 0;
  track.setAttribute('role', 'region');
  track.setAttribute('aria-label', block.dataset.label || 'Slides');
  slides.forEach((slide, index) => {
    slide.classList.add('carousel-slide');
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-label', `${index + 1} of ${slides.length}`);
    track.append(slide);
  });
  const controls = document.createElement('div');
  controls.className = 'carousel-controls';
  const status = document.createElement('span');
  status.setAttribute('aria-live', 'polite');
  let current = 0;
  const events = [];
  ['Previous', 'Next'].forEach((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'button-secondary';
    button.textContent = label;
    button.setAttribute('aria-controls', track.id);
    const handler = () => {
      current = (current + (index ? 1 : -1) + slides.length) % slides.length;
      track.scrollTo({ left: slides[current].offsetLeft - track.offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
      status.textContent = `Slide ${current + 1} of ${slides.length}`;
    };
    button.addEventListener('click', handler);
    events.push([button, handler]);
    controls.append(button);
  });
  controls.append(status);
  block.replaceChildren(track, controls);
  return () => { events.forEach(([button, handler]) => button.removeEventListener('click', handler)); block.replaceChildren(...slides); };
}
