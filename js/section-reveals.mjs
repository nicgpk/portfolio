import { createScene } from './demo-scenes.mjs?v=1d8428393ad9';
import { observeDemoReveals } from './demo-reveal.mjs?v=1214637cf04c';

const ease = 'cubic-bezier(.22,.61,.36,1)';
const lift = distance => [
  { opacity: .68, transform: `translateY(${distance}px)` },
  { opacity: 1, transform: 'translateY(0)' },
];
const slide = [
  { opacity: .68, transform: 'translateX(8px)' },
  { opacity: 1, transform: 'translateX(0)' },
];
const part = (node, frames, delay = 0, duration = 520) => ({
  node, frames, options: { duration, delay, easing: ease, fill: 'both' },
});

export function sectionRecipe(target, kind) {
  if (kind === 'feature') {
    const parts = [];
    const plate = target.querySelector('.editorial-plate-link');
    if (plate) {
      parts.push(part(plate, lift(8), 0, 560));
    }
    let step = 0;
    const copy = target.querySelector('.editorial-copy');
    for (const child of copy?.children || []) {
      if (child.matches?.('[data-project-metrics]')) {
        const baseDelay = 45 + Math.min(step, 4) * 45;
        [...child.children].forEach((metric, index) => {
          const delay = baseDelay + index * 45;
          parts.push(part(metric, lift(4), delay, 480));
          const icon = metric.querySelector?.('.project-metric-icon');
          if (icon) {
            parts.push(part(icon, [
              { opacity: 0, transform: 'translateX(-4px)' },
              { opacity: 1, transform: 'translateX(0)' },
            ], delay + 20, 420));
          }
        });
        step++;
      } else {
        const distance = child.matches?.('h2,h3') ? 10 : 6;
        parts.push(part(child, lift(distance), 40 + Math.min(step, 5) * 45, 520));
        step++;
      }
    }
    return parts;
  }
  if (kind === 'experience') {
    return [...target.children].map((node, index) => part(node, slide, 55 + index * 55));
  }
  if (kind === 'principle') {
    const siblings = [...(target.parentElement?.children || [])];
    const stacked = typeof matchMedia === 'function' && matchMedia('(max-width: 767px)').matches;
    const column = stacked ? 0 : siblings.slice(0, siblings.indexOf(target)).filter(node => node.offsetTop === target.offsetTop).length;
    const offset = Math.min(column, 2) * 70;
    const rule = target.querySelector('.section-reveal-rule');
    const parts = rule ? [part(rule, [
      { opacity: 0, transform: 'scaleX(0)', offset: 0 },
      { opacity: .6, offset: .2 },
      { opacity: .35, transform: 'scaleX(1)', offset: .75 },
      { opacity: 0, transform: 'scaleX(1)', offset: 1 },
    ], offset, 620)] : [];
    target.querySelectorAll(':scope > h3,:scope > p').forEach((node, index) => {
      parts.push(part(node, lift(index ? 10 : 14), offset + 60 + index * 65));
    });
    return parts;
  }
  if (kind === 'tools') {
    return [...target.children].map((node, index) => part(node, lift(6), index * 35, 360));
  }
  if (kind === 'film') {
    return [part(target, [
      { opacity: .45, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'translateY(0)' },
    ], 0, 600)];
  }
  return [part(target, lift(target.matches('h2,h3') ? 10 : 6), 0, 540)];
}

// Editorial content enters once per page visit. Focus and direct anchor jumps
// keep the final readable pose; only approaching content receives a start pose.
export function createSectionReveal(target, recipe, factory = createScene) {
  // A delayed observer callback may arrive after the first pixels enter. The
  // bottom inset is still outside the reading area, so it can safely be primed.
  const inset = () => Math.min(180, Math.max(96, innerHeight * .2));
  const scene = factory(target, recipe, undefined, inset);
  let entered = false, dismissed = false;
  return {
    target,
    onApproach(value) { if (!entered && !dismissed) scene.setApproach(value); },
    onVisible(value) {
      if (dismissed) return;
      if (value && !entered) { entered = true; scene.setVisible(true); }
      else if (!value && entered) scene.takeControl();
    },
    settle() { dismissed = true; scene.takeControl(); },
    isSettled() { return dismissed || (entered && target.dataset?.sceneState === 'settled'); },
    sync() { scene.sync(); },
  };
}

const items = [];
function register(selector, kind) {
  for (const target of document.querySelectorAll(selector)) {
    target.dataset.sectionReveal = kind;
    if (kind === 'principle') {
      const rule = document.createElement('span');
      rule.className = 'section-reveal-rule';
      rule.setAttribute('aria-hidden', 'true');
      target.append(rule);
    }
    const item = createSectionReveal(target, () => sectionRecipe(target, kind));
    target.addEventListener('focusin', () => item.settle());
    items.push(item);
  }
}
register('.home-narrow .work-projects .glass-section-heading > h2', 'copy');
register('.home-narrow .editorial-feature', 'feature');
register('.home-narrow .leadership-copy > :not(.eyebrow),.home-narrow .about-detail > h3', 'copy');
register('.home-narrow .experience > li', 'experience');
register('.home-narrow .process-section > .glass-section-heading > *', 'copy');
register('.home-narrow .process-list > li', 'principle');
register('.home-narrow .process-tools', 'tools');
register('.home-narrow .film-section > .glass-section-heading > *,.home-narrow .film-intro', 'copy');
register('.home-narrow .film-carousel', 'film');
register('.home-narrow .footer-invitation > :not(.eyebrow)', 'copy');

if (items.length) {
  observeDemoReveals(items);
  const sync = () => items.forEach(item => item.sync());
  document.addEventListener('portfolio:motionchange', sync);
  document.addEventListener('visibilitychange', sync);
  addEventListener('beforeprint', () => items.forEach(item => item.settle()));
  sync();
}
