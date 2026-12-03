export function initNavigation() {
  const header = document.querySelector('.site-header');
  const navToggle = document.getElementById('nav-toggle');
  const mobileMenu = document.getElementById('mobile-menu');
  const navLinks = document.querySelectorAll('.nav-link, .mobile-nav-link');

  // Sticky header background transition on scroll
  const handleScroll = () => {
    if (window.scrollY > 20) {
      header?.classList.add('header-scrolled');
    } else {
      header?.classList.remove('header-scrolled');
    }
  };
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  // Mobile drawer toggle
  if (navToggle && mobileMenu) {
    let previouslyFocused = null;
    const getMenuFocusable = () => [...mobileMenu.querySelectorAll('a[href], button:not([disabled])')];

    const toggleMenu = (open) => {
      const isOpen = open !== undefined ? open : navToggle.getAttribute('aria-expanded') !== 'true';
      if (isOpen && !previouslyFocused) previouslyFocused = document.activeElement;
      navToggle.setAttribute('aria-expanded', String(isOpen));
      navToggle.setAttribute('aria-label', isOpen ? 'Close navigation menu' : 'Open navigation menu');
      mobileMenu.classList.toggle('is-open', isOpen);
      mobileMenu.setAttribute('aria-hidden', String(!isOpen));
      document.body.classList.toggle('menu-open', isOpen);
      document.body.classList.toggle('nav-is-open', isOpen);
      if (isOpen) {
        mobileMenu.querySelector('.mobile-nav-link')?.focus();
      } else {
        const focusTarget = previouslyFocused || navToggle;
        previouslyFocused = null;
        focusTarget?.focus?.();
      }
    };

    navToggle.addEventListener('click', () => toggleMenu());

    // Close menu when clicking any nav link
    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        toggleMenu(false);
      });
    });

    // Close menu on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && mobileMenu.classList.contains('is-open')) {
        toggleMenu(false);
        navToggle.focus();
        return;
      }

      if (e.key === 'Tab' && mobileMenu.classList.contains('is-open')) {
        const focusable = getMenuFocusable();
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    document.addEventListener('pointerdown', (e) => {
      if (!mobileMenu.classList.contains('is-open')) return;
      if (!mobileMenu.contains(e.target) && !navToggle.contains(e.target)) toggleMenu(false);
    });

    // Close menu on resize to desktop
    window.addEventListener('resize', () => {
      if (window.innerWidth >= 880 && mobileMenu.classList.contains('is-open')) {
        toggleMenu(false);
      }
    }, { passive: true });
  }

  // Active section indicator in navbar
  const sections = document.querySelectorAll('section[id]');
  const observerOptions = {
    rootMargin: '-20% 0px -70% 0px'
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        document.querySelectorAll('.site-nav a').forEach((link) => {
          const href = link.getAttribute('href');
          if (href === `#${id}`) {
            link.classList.add('active');
          } else if (href && href.startsWith('#')) {
            link.classList.remove('active');
          }
        });
      }
    });
  }, observerOptions);

  sections.forEach((sec) => observer.observe(sec));
}
