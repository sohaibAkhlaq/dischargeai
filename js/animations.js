// animations.js — Scroll reveals, counter animation, interactions

document.addEventListener('DOMContentLoaded', () => {

  // --- Counter animation for hero stats ---
  const statNums = document.querySelectorAll('.stat-num');
  const counterObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const target = parseInt(el.dataset.target, 10);
        animateCounter(el, 0, target, 1400);
        counterObserver.unobserve(el);
      }
    });
  }, { threshold: 0.5 });
  statNums.forEach(el => counterObserver.observe(el));

  function animateCounter(el, from, to, duration) {
    const start = performance.now();
    function step(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      el.textContent = Math.round(from + (to - from) * eased);
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  // --- Scroll reveal for feature cards ---
  const featureCards = document.querySelectorAll('.feature-card');
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const delay = entry.target.dataset.delay || 0;
        setTimeout(() => entry.target.classList.add('visible'), parseInt(delay));
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });
  featureCards.forEach(card => revealObserver.observe(card));

  // --- Flow diagram hover ripple ---
  document.querySelectorAll('.flow-node').forEach(node => {
    node.addEventListener('mouseenter', () => {
      node.style.background = 'rgba(0,229,195,0.05)';
    });
    node.addEventListener('mouseleave', () => {
      node.style.background = '';
    });
  });

  // --- Nav active state on scroll ---
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links a');
  const navObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        navLinks.forEach(link => {
          link.style.color = link.getAttribute('href') === '#' + entry.target.id
            ? 'var(--text-1)' : '';
        });
      }
    });
  }, { threshold: 0.4 });
  sections.forEach(s => navObserver.observe(s));

  // --- Smooth parallax on orbs ---
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const orb1 = document.querySelector('.orb-1');
    const orb2 = document.querySelector('.orb-2');
    if (orb1) orb1.style.transform = `translateY(${y * 0.15}px)`;
    if (orb2) orb2.style.transform = `translateY(${-y * 0.1}px)`;
  }, { passive: true });

  // --- Arch cards stagger ---
  const archCards = document.querySelectorAll('.arch-card');
  const archObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry, i) => {
      if (entry.isIntersecting) {
        setTimeout(() => {
          entry.target.style.opacity = '1';
          entry.target.style.transform = 'translateY(0)';
        }, i * 100);
        archObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });
  archCards.forEach(card => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(16px)';
    card.style.transition = 'opacity 0.5s ease-out, transform 0.5s ease-out, border-color 0.3s, box-shadow 0.3s';
    archObserver.observe(card);
  });

  // --- Flow diagram nodes stagger on enter ---
  const flowNodes = document.querySelectorAll('.flow-node');
  const flowObserver = new IntersectionObserver((entries) => {
    if (entries[0].isIntersecting) {
      flowNodes.forEach((node, i) => {
        node.style.opacity = '0';
        node.style.transform = 'scale(0.9)';
        node.style.transition = 'opacity 0.4s ease-out, transform 0.4s ease-out';
        setTimeout(() => {
          node.style.opacity = '1';
          node.style.transform = 'scale(1)';
        }, i * 100);
      });
      flowObserver.disconnect();
    }
  }, { threshold: 0.3 });
  if (flowNodes.length) flowObserver.observe(flowNodes[0].closest('.flow-diagram') || flowNodes[0]);

});
