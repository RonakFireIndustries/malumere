'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
export default function SiteEffects() {
    const pathname = usePathname();
    useEffect(() => {
        const controller = new AbortController();
        const { signal } = controller;
        // Accessible single-open accordions.
        const accordions = Array.from(document.querySelectorAll('[data-accordion]'));
        accordions.forEach((root) => {
            if (!root.hasAttribute('data-single-open'))
                root.setAttribute('data-single-open', 'true');
            const buttons = Array.from(root.querySelectorAll('[data-accordion-button]'));
            const setPanel = (button, open) => {
                const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
                if (!panel)
                    return;
                panel.style.maxHeight = open ? `${panel.scrollHeight}px` : '0px';
            };
            buttons.forEach((button) => {
                button.addEventListener('click', () => {
                    const wasOpen = button.getAttribute('aria-expanded') === 'true';
                    if (root.hasAttribute('data-single-open')) {
                        buttons.forEach((other) => {
                            if (other === button)
                                return;
                            other.setAttribute('aria-expanded', 'false');
                            setPanel(other, false);
                        });
                    }
                    button.setAttribute('aria-expanded', wasOpen ? 'false' : 'true');
                    setPanel(button, !wasOpen);
                }, { signal });
                if (button.getAttribute('aria-expanded') === 'true') {
                    requestAnimationFrame(() => setPanel(button, true));
                }
            });
        });
        const onResize = () => {
            document.querySelectorAll('[data-accordion-button][aria-expanded="true"]').forEach((button) => {
                const panel = document.getElementById(button.getAttribute('aria-controls') ?? '');
                if (panel)
                    panel.style.maxHeight = `${panel.scrollHeight}px`;
            });
        };
        window.addEventListener('resize', onResize, { signal });
        // Scroll-reveal effects.
        const reveals = Array.from(document.querySelectorAll('[data-reveal]'));
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (reduceMotion || !('IntersectionObserver' in window)) {
            reveals.forEach((element) => element.classList.add('is-visible'));
        }
        else {
            const observer = new IntersectionObserver((entries) => {
                entries.forEach((entry) => {
                    if (!entry.isIntersecting)
                        return;
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                });
            }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
            reveals.forEach((element) => observer.observe(element));
            return () => {
                observer.disconnect();
                controller.abort();
            };
        }
        // Before/after comparison sliders.
        document.querySelectorAll('[data-ba-slider]').forEach((slider) => {
            let dragging = false;
            const setPos = (x) => {
                const rect = slider.getBoundingClientRect();
                if (!rect.width)
                    return;
                const pct = Math.max(0, Math.min(100, ((x - rect.left) / rect.width) * 100));
                slider.style.setProperty('--pos', String(pct));
                slider.setAttribute('aria-valuenow', String(Math.round(pct)));
            };
            slider.setAttribute('tabindex', '0');
            slider.setAttribute('role', 'slider');
            slider.setAttribute('aria-label', 'Before and after comparison');
            slider.setAttribute('aria-valuemin', '0');
            slider.setAttribute('aria-valuemax', '100');
            if (!slider.hasAttribute('aria-valuenow'))
                slider.setAttribute('aria-valuenow', '50');
            slider.addEventListener('pointerdown', (event) => {
                dragging = true;
                slider.setPointerCapture(event.pointerId);
                setPos(event.clientX);
                event.preventDefault();
            }, { signal });
            slider.addEventListener('pointermove', (event) => {
                if (dragging)
                    setPos(event.clientX);
            }, { signal });
            const stop = (event) => {
                if (!dragging)
                    return;
                dragging = false;
                try {
                    slider.releasePointerCapture(event.pointerId);
                }
                catch {
                    // Ignore capture release failures.
                }
            };
            slider.addEventListener('pointerup', stop, { signal });
            slider.addEventListener('pointercancel', stop, { signal });
            slider.addEventListener('keydown', (event) => {
                const current = Number.parseFloat(slider.style.getPropertyValue('--pos')) || 50;
                const rect = slider.getBoundingClientRect();
                if (event.key === 'ArrowLeft') {
                    setPos(rect.left + (rect.width * Math.max(0, current - 4)) / 100);
                    event.preventDefault();
                }
                else if (event.key === 'ArrowRight') {
                    setPos(rect.left + (rect.width * Math.min(100, current + 4)) / 100);
                    event.preventDefault();
                }
                else if (event.key === 'Home') {
                    setPos(rect.left);
                    event.preventDefault();
                }
                else if (event.key === 'End') {
                    setPos(rect.right);
                    event.preventDefault();
                }
            }, { signal });
        });
        return () => controller.abort();
    }, [pathname]);
    return null;
}
