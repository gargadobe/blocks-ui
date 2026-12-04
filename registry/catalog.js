export const blocks = [
  ['hero', 'Hero', 'A strong first impression. An introduction, a headline, and a clear next step.', 'Hero', ['default', 'centered', 'split', 'minimal']],
  ['cards', 'Cards', 'Flexible collections for ideas, articles, and everything worth sharing.', 'Content', ['default', 'horizontal', 'compact']],
  ['accordion', 'Accordion', 'A little less noise. Expandable sections for the details that matter.', 'Content', ['default', 'bordered']],
  ['tabs', 'Tabs', 'Related content, neatly organized. Full keyboard navigation included.', 'Application UI', ['default']],
  ['columns', 'Columns', 'Give your content room. Responsive layouts that follow your lead.', 'Content', ['default']],
  ['carousel', 'Carousel', 'One story at a time. Scrollable slides with explicit, accessible controls.', 'Media', ['default']],
  ['header', 'Header', 'A clear way around. Responsive navigation with a mobile menu.', 'Navigation', ['default']],
  ['footer', 'Footer', 'A considered ending. Useful links and a home for the essentials.', 'Footer', ['default']],
  ['cta', 'Call to action', 'Turn interest into action with one focused, purposeful section.', 'Marketing', ['default']],
  ['pricing', 'Pricing', 'Put your plans in perspective with a responsive pricing comparison.', 'Marketing', ['default']],
  ['testimonials', 'Testimonials', 'Let real experiences do the talking. Quotes with clear attribution.', 'Marketing', ['default']],
  ['contact-form', 'Contact form', 'Start a conversation. Labeled fields and native form validation.', 'Forms', ['default']],
  ['feature-grid', 'Feature grid', 'The important details, at a glance. A responsive grid of capabilities.', 'Content', ['default']],
  ['gallery', 'Gallery', 'Let your images tell the story with an adaptive, spacious gallery.', 'Media', ['default']],
  ['logo-cloud', 'Logo cloud', 'A simple, responsive collection of partner or technology logos.', 'Marketing', ['default']],
  ['breadcrumb', 'Breadcrumb', 'A clear path back. Lightweight, semantic location cues.', 'Navigation', ['default']],
].map(([name, title, description, category, variants]) => ({ name, title, description, category, variants, type: 'registry:block', folder: 'blocks' }));

export const components = [
  ['button', 'Button', 'A clear invitation to act, with primary, outline, and small variants.'],
  ['badge', 'Badge', 'Small labels that add just enough context.'],
  ['input', 'Input', 'A labeled text field with accessible helper text.'],
  ['separator', 'Separator', 'A quiet boundary between related pieces of content.'],
  ['card', 'Card', 'A simple surface for content that belongs together.'],
  ['checkbox', 'Checkbox', 'A native checkbox. Reliable, familiar, and keyboard accessible.'],
  ['dialog', 'Dialog', 'A native modal with browser-managed focus and dismissal.'],
  ['dropdown', 'Dropdown', 'A progressively enhanced disclosure for a short collection of links.'],
].map(([name, title, description]) => ({ name, title, description, category: 'Primitives', variants: ['default'], type: 'registry:ui', folder: 'components' }));

export const catalog = [...blocks, ...components];
