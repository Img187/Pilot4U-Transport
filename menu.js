'use strict';

const menu = document.querySelector('#menu');
const nav = document.querySelector('#nav');

function toggle(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  if (open) nav.querySelector('a').focus();
}
menu.onclick = () => toggle(!nav.classList.contains('open'));
document.querySelector('header').addEventListener('focusout', (e) => {
  if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) toggle(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && nav.classList.contains('open')) {
    toggle(false);
    menu.focus();
  }
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('header')) toggle(false);
});
function privacy() {
  if (location.hash === '#privacy') document.querySelector('#privacy')?.setAttribute('open', '');
}
privacy();
addEventListener('hashchange', privacy);
document
  .querySelectorAll('a[href="#privacy"]')
  .forEach((a) => (a.onclick = () => (document.querySelector('#privacy').open = true)));

const controls = document.querySelector('.controls');
if (controls) {
  const slides = document.querySelectorAll('.slide');
  const [previous, next] = controls.querySelectorAll('button');
  let current = 0;
  function change(step) {
    slides[current].inert = true;
    current = (current + step + slides.length) % slides.length;
    slides[current].inert = false;
    controls.querySelector('b').textContent = String(current + 1).padStart(2, '0');
    controls.style.setProperty('--slide', current);
  }
  previous.onclick = () => change(-1);
  next.onclick = () => change(1);
  controls.hidden = false;
}
