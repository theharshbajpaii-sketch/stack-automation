import { initNavigation } from './navigation.js';
import { initFormHandler } from './formHandler.js';

document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.add('motion-ready');
  // Initialize navigation & mobile menu
  initNavigation();

  // Initialize interactive project enquiry brief form
  initFormHandler();
  initMotionSystem();

  // Update footer copyright year dynamically
  const currentYearEl = document.getElementById('current-year');
  if (currentYearEl) {
    currentYearEl.textContent = new Date().getFullYear();
  }

  // Accessible FAQ accordion enhancements
  const faqItems = document.querySelectorAll('.faq-item details');
  faqItems.forEach((details) => {
    details.addEventListener('toggle', () => {
      if (details.open) {
        // Optional: close other accordions for a cleaner single-open accordion UX
        faqItems.forEach((other) => {
          if (other !== details && other.open) {
            other.removeAttribute('open');
          }
        });
      }
    });
  });

  // Smooth scroll handler for anchor links
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', function (e) {
      const targetId = this.getAttribute('href');
      if (targetId && targetId !== '#') {
        const targetElement = document.querySelector(targetId);
        if (targetElement) {
          e.preventDefault();
          targetElement.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
          // Update URL hash cleanly without jumping
          history.pushState(null, '', targetId);
        }
      }
    });
  });
});

function initMotionSystem() {
  const revealTargets = document.querySelectorAll(
    '.section-header, .service-card, .pricing-item, .work-feature-card, .process-card, .pillar-item, .about-logo-card, .faq-item, .form-wrapper-card, .cta-banner'
  );

  if (!('IntersectionObserver' in window)) {
    revealTargets.forEach((element) => element.classList.add('is-visible'));
    return;
  }

  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      observer.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });

  revealTargets.forEach((element, index) => {
    element.style.setProperty('--motion-index', Math.min(index % 6, 5));
    revealObserver.observe(element);
  });

  const heroVisual = document.querySelector('.hero-visual-card');
  const supportsPointerMotion = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (heroVisual && supportsPointerMotion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    window.addEventListener('pointermove', (event) => {
      const rect = heroVisual.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      const isNear = event.clientX >= rect.left - 160 && event.clientX <= rect.right + 160 && event.clientY >= rect.top - 160 && event.clientY <= rect.bottom + 160;
      heroVisual.style.setProperty('--pointer-x', `${(x * 3).toFixed(2)}deg`);
      heroVisual.style.setProperty('--pointer-y', `${(y * -3).toFixed(2)}deg`);
      heroVisual.classList.toggle('is-pointer-near', isNear);
    }, { passive: true });
  }
}
