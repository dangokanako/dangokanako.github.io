'use strict';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

for (const preview of document.querySelectorAll('.nexmoe-collection-preview')) {
    const card = preview.closest('.nexmoe-post');
    const panel = preview.querySelector('.nexmoe-collection-preview-panel');
    const content = document.createElement('div');
    content.className = 'nexmoe-collection-preview-content';
    panel.replaceWith(content);
    content.appendChild(panel);

    let expanded = preview.open;
    let openedByMouse = false;
    let animation;

    function setExpanded(nextExpanded) {
        if (expanded === nextExpanded) return;
        expanded = nextExpanded;

        if (reduceMotion.matches || !content.animate) {
            animation?.cancel();
            animation = undefined;
            preview.open = expanded;
            return;
        }

        // Resume from the current frame if the pointer changes direction mid-animation.
        const height = preview.open ? content.getBoundingClientRect().height : 0;
        const opacity = preview.open ? Number(getComputedStyle(content).opacity) : 0;
        animation?.cancel();
        if (expanded) preview.open = true;

        const nextAnimation = content.animate([
            { height: `${height}px`, opacity },
            { height: `${expanded ? content.scrollHeight : 0}px`, opacity: expanded ? 1 : 0 }
        ], {
            duration: expanded ? 220 : 170,
            easing: 'ease-out',
            fill: 'both'
        });
        animation = nextAnimation;

        nextAnimation.onfinish = function () {
            if (animation !== nextAnimation) return;
            preview.open = expanded;
            nextAnimation.cancel();
            animation = undefined;
        };
    }

    card.addEventListener('pointerenter', function (event) {
        if (event.pointerType !== 'mouse' || expanded) return;
        openedByMouse = true;
        setExpanded(true);
    });

    card.addEventListener('pointerleave', function (event) {
        if (event.pointerType !== 'mouse' || !openedByMouse) return;
        openedByMouse = false;
        setExpanded(false);
    });

    preview.querySelector('summary').addEventListener('click', function (event) {
        event.preventDefault();
        openedByMouse = false;
        setExpanded(!expanded);
    });
}
