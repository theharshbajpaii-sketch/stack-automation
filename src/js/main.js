import { initNavigation } from './navigation.js';
import { initFormHandler } from './formHandler.js';

document.addEventListener('DOMContentLoaded', () => {
  document.documentElement.classList.add('motion-ready');
  // Initialize navigation & mobile menu
  initNavigation();
  initThemeToggle();

  // Initialize interactive project enquiry brief form
  initFormHandler();
  initWelcomeModal();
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

function initThemeToggle() {
  const toggles = [...document.querySelectorAll('#theme-toggle, #mobile-theme-toggle')];
  if (!toggles.length) return;

  const savedTheme = localStorage.getItem('stack-theme');
  const prefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  const applyTheme = (isLight) => {
    document.documentElement.dataset.theme = isLight ? 'light' : 'dark';
    document.body.classList.toggle('theme-light', isLight);
    toggles.forEach((toggle) => {
      toggle.setAttribute('aria-pressed', String(isLight));
      toggle.setAttribute('aria-label', isLight ? 'Switch to dark theme' : 'Switch to light theme');
      const icon = toggle.querySelector('span');
      if (icon) icon.textContent = isLight ? '☾' : '☼';
      const label = toggle.querySelector('.theme-toggle-label');
      if (label) label.textContent = isLight ? 'Switch to dark theme' : 'Switch to light theme';
    });
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', isLight ? '#faf9f7' : '#0a0a0c');
  };

  applyTheme(savedTheme ? savedTheme === 'light' : (document.documentElement.dataset.theme === 'light' || prefersLight));
  toggles.forEach((toggle) => toggle.addEventListener('click', () => {
    const isLight = !document.body.classList.contains('theme-light');
    applyTheme(isLight);
    localStorage.setItem('stack-theme', isLight ? 'light' : 'dark');
  }));
}

function initWelcomeModal() {
  const modal = document.getElementById('project-welcome-modal');
  if (!modal) return;
  const close = () => {
    if (modal.open) modal.close();
    document.body.classList.remove('modal-open');
    localStorage.setItem('stack-welcome-dismissed-until', String(Date.now() + 24 * 60 * 60 * 1000));
  };
  const open = () => {
    if (!modal.open) {
      modal.showModal();
      document.body.classList.add('modal-open');
    }
  };
  document.getElementById('welcome-modal-close')?.addEventListener('click', close);
  document.getElementById('welcome-start-project')?.addEventListener('click', (event) => {
    event.preventDefault();
    close();
    document.dispatchEvent(new CustomEvent('open-project-enquiry'));
  });
  document.getElementById('welcome-explore-services')?.addEventListener('click', close);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) close();
  });
  modal.addEventListener('close', () => {
    document.body.classList.remove('modal-open');
    localStorage.setItem('stack-welcome-dismissed-until', String(Date.now() + 24 * 60 * 60 * 1000));
  });
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && modal.open) close();
  });
  window.setTimeout(() => {
    const until = Number(localStorage.getItem('stack-welcome-dismissed-until') || 0);
    if (until <= Date.now()) open();
  }, 900);
}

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

}
