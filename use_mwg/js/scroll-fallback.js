/**
 * @fileoverview Scroll-Driven Animations および scroll-state クエリ未対応ブラウザ向け軽量フォールバック。
 * ネイティブ対応環境では一切のJSリスナーを登録せず、CSS側のGPUコンポジタ駆動を優先する。
 */

'use strict';

document.addEventListener('DOMContentLoaded', () => {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const supportsScrollTimeline = window.CSS?.supports?.('animation-timeline', 'scroll()');
  const supportsViewTimeline = window.CSS?.supports?.('(animation-timeline: view()) and (animation-range: entry)');
  const supportsTimelineScope = window.CSS?.supports?.('timeline-scope', '--story-1');
  const supportsScrollState = window.CSS?.supports?.('container-type', 'scroll-state');

  // 1. スクロール進捗バーフォールバック
  const progress = document.getElementById('scroll-progress');
  if (progress && !supportsScrollTimeline && !prefersReduced) {
    let ticking = false;
    const updateProgress = () => {
      ticking = false;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
      progress.style.transform = `scaleX(${ratio})`;
    };

    window.addEventListener(
      'scroll',
      () => {
        if (!ticking) {
          ticking = true;
          requestAnimationFrame(updateProgress);
        }
      },
      { passive: true }
    );
    updateProgress();
  }

  // 2. 要素入場アニメーションフォールバック (IntersectionObserver)
  const revealCards = document.querySelectorAll('.reveal-card');
  if (revealCards.length && !supportsViewTimeline && !prefersReduced) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.style.opacity = '1';
            entry.target.style.transform = 'translateY(0) scale(1)';
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12 }
    );

    for (const card of revealCards) {
      card.style.opacity = '0.2';
      card.style.transform = 'translateY(20px) scale(0.98)';
      card.style.transition = 'opacity 0.45s ease-out, transform 0.45s ease-out';
      observer.observe(card);
    }
  }

  // 3. パララックスフォールバック
  const parallaxStage = document.querySelector('.parallax-stage');
  if (parallaxStage && !supportsViewTimeline && !prefersReduced) {
    const layers = Array.from(parallaxStage.querySelectorAll('.parallax-layer'));
    let active = false;

    const updateParallax = () => {
      if (!active) return;
      const rect = parallaxStage.getBoundingClientRect();
      const total = window.innerHeight + rect.height;
      const pct = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / total));
      layers.forEach((layer, idx) => {
        const offset = (idx + 1) * 24 * (1 - pct);
        layer.style.transform = `translateY(${offset.toFixed(1)}px)`;
      });
    };

    const pObserver = new IntersectionObserver(
      (entries) => {
        active = entries[0]?.isIntersecting ?? false;
        if (active) updateParallax();
      },
      { threshold: 0 }
    );
    pObserver.observe(parallaxStage);
    window.addEventListener('scroll', () => requestAnimationFrame(updateParallax), { passive: true });
  }

  // 4. スクロールストーリーテリングフォールバック
  const scrollyVisual = document.querySelector('.scrolly-visual');
  const scrollySteps = Array.from(document.querySelectorAll('.scrolly-step'));
  if (scrollyVisual && scrollySteps.length && (!supportsScrollTimeline || !supportsTimelineScope) && !prefersReduced) {
    const panes = Array.from(scrollyVisual.querySelectorAll('.scrolly-pane'));
    scrollyVisual.classList.add('scroll-fallback');
    panes[0]?.classList.add('is-active');

    const stepObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = scrollySteps.indexOf(entry.target);
            if (idx !== -1) {
              panes.forEach((p, i) => p.classList.toggle('is-active', i === idx));
            }
          }
        }
      },
      { rootMargin: '-35% 0px -35% 0px', threshold: 0.05 }
    );

    scrollySteps.forEach((step) => stepObserver.observe(step));
  }

  // 5. スナップカルーセル ハイライトフォールバック
  const carousel = document.querySelector('.snap-carousel');
  if (carousel && !supportsScrollState && !prefersReduced) {
    const items = carousel.querySelectorAll('.snap-item');
    const snapObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          entry.target.classList.toggle('is-snapped', entry.isIntersecting);
        }
      },
      {
        root: carousel,
        rootMargin: '0px -49%',
      }
    );

    items.forEach((item) => snapObserver.observe(item));
  }
});
