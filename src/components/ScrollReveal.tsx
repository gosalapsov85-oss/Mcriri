"use client";
import { useEffect } from "react";

// Add effects only after JavaScript is ready: without JS all content stays visible.
export default function ScrollReveal() {
  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduceMotion.matches || !('IntersectionObserver' in window)) return;
    const selectors = [
      '.section-top', '.intro-image', '.intro-copy', '.portfolio-heading',
      '.filters', '.portfolio-card', '.empty-state', '.all-works',
      '.estimate-grid > div', '.intake-grid > div', '.intake-form',
      '.review-card', '.reviews-write', '.footer-top',
    ].map(selector => `main ${selector}`).join(',');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('scroll-reveal-visible');
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.01, rootMargin: '0px 0px -24px 0px' });
    const prepare = () => {
      document.querySelectorAll<HTMLElement>(selectors).forEach(element => {
        if (element.classList.contains('scroll-reveal')) return;
        element.classList.add('scroll-reveal');
        observer.observe(element);
      });
    };
    let frame = 0;
    const mutation = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(prepare);
    });
    prepare();
    // Portfolio and reviews are loaded after the initial render.
    const main = document.querySelector('main');
    if (main) mutation.observe(main, { childList: true, subtree: true });
    const onMotionChange = () => {
      if (reduceMotion.matches) {
        observer.disconnect();
        mutation.disconnect();
        document.querySelectorAll('.scroll-reveal').forEach(element => element.classList.add('scroll-reveal-visible'));
      }
    };
    reduceMotion.addEventListener('change', onMotionChange);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      mutation.disconnect();
      reduceMotion.removeEventListener('change', onMotionChange);
      document.querySelectorAll('.scroll-reveal').forEach(element => element.classList.remove('scroll-reveal', 'scroll-reveal-visible'));
    };
  }, []);
  return null;
}
