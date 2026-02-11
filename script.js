// Cursor and interaction state
let mouseX = window.innerWidth / 2;
let mouseY = window.innerHeight / 2;
let cursorX = mouseX;
let cursorY = mouseY;
let lastMouseX = mouseX;
let lastMouseY = mouseY;
let velocity = 0;
let isMouseActive = false;

// Elements (cached once)
const cursorHighlight = document.querySelector('.cursor-highlight');
const portraitAlt = document.querySelector('.portrait-alt');
const cursorEchoes = document.querySelector('.cursor-echoes');
const interactiveTexts = document.querySelectorAll('.interactive-text');
const parallaxElements = document.querySelectorAll('.name-container, .navigation, .footer');

// Constants
const CURSOR_SIZE = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cursor-size'));
const CURSOR_HALF = CURSOR_SIZE / 2;
const CURSOR_DELAY = 0.15;
const ECHO_THRESHOLD = 15;
const PARALLAX_STRENGTH = 0.02;

// Echo element pool (avoid DOM create/destroy churn)
const ECHO_POOL_SIZE = 20;
const echoPool = [];
let echoPoolIndex = 0;

function initEchoPool() {
    for (let i = 0; i < ECHO_POOL_SIZE; i++) {
        const echo = document.createElement('div');
        echo.className = 'cursor-echo';
        echo.style.display = 'none';
        cursorEchoes.appendChild(echo);
        echoPool.push(echo);
    }
}
initEchoPool();

// Cached element rects (recalculated on resize, not every frame)
let cachedRects = [];
function cacheElementRects() {
    cachedRects = Array.from(interactiveTexts).map(el => {
        const rect = el.getBoundingClientRect();
        return {
            element: el,
            centerX: rect.left + rect.width / 2,
            centerY: rect.top + rect.height / 2,
            halfSize: Math.max(rect.width, rect.height) / 2,
        };
    });
}
cacheElementRects();

// Canvas setup
const canvas = document.getElementById('gridCanvas');
const ctx = canvas.getContext('2d', { alpha: true });

function resizeCanvas() {
    // Use devicePixelRatio for sharp rendering on HiDPI but cap at 2x
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.scale(dpr, dpr);
    cacheElementRects();
}
resizeCanvas();

// Debounced resize handler
let resizeTimeout;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimeout);
    resizeTimeout = setTimeout(resizeCanvas, 150);
});

// Grid parameters
const gridSize = 40;
let gridOffsetX = 0;
let gridOffsetY = 0;

// Track mouse movement (lightweight — just update coords)
document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;

    // Calculate velocity
    const dx = mouseX - lastMouseX;
    const dy = mouseY - lastMouseY;
    velocity = Math.sqrt(dx * dx + dy * dy);

    lastMouseX = mouseX;
    lastMouseY = mouseY;

    // Add cursor active class (only toggle once)
    if (!isMouseActive) {
        isMouseActive = true;
        document.body.classList.add('cursor-active');
    }

    // Create echoes on fast movement
    if (velocity > ECHO_THRESHOLD) {
        createEcho(mouseX, mouseY);
    }
}, { passive: true });

// Parallax via mousemove is fine — it's lightweight
document.addEventListener('mousemove', (e) => {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    const offsetX = (e.clientX - centerX) * PARALLAX_STRENGTH;
    const offsetY = (e.clientY - centerY) * PARALLAX_STRENGTH;

    for (let i = 0; i < parallaxElements.length; i++) {
        parallaxElements[i].style.transform = `translate(${-offsetX}px, ${-offsetY}px)`;
    }
}, { passive: true });

// Hide cursor when leaving window
document.addEventListener('mouseleave', () => {
    isMouseActive = false;
    document.body.classList.remove('cursor-active');
});

document.addEventListener('mouseenter', () => {
    isMouseActive = true;
    document.body.classList.add('cursor-active');
});

// Reuse echo elements from pool instead of create/destroy
function createEcho(x, y) {
    const echo = echoPool[echoPoolIndex];
    echoPoolIndex = (echoPoolIndex + 1) % ECHO_POOL_SIZE;

    // Reset animation by removing and re-adding class
    echo.style.display = '';
    echo.style.transform = `translate(${x - CURSOR_HALF}px, ${y - CURSOR_HALF}px)`;
    echo.style.width = `${CURSOR_SIZE}px`;
    echo.style.height = `${CURSOR_SIZE}px`;

    // Force reflow to restart animation
    echo.classList.remove('cursor-echo-active');
    void echo.offsetWidth; // minimal reflow trigger
    echo.classList.add('cursor-echo-active');
}

// Check if cursor is over interactive text elements (uses cached rects)
function checkTextInversion() {
    for (let i = 0; i < cachedRects.length; i++) {
        const cached = cachedRects[i];
        const dx = cursorX - cached.centerX;
        const dy = cursorY - cached.centerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        const isOverlapping = distance < (CURSOR_HALF + cached.halfSize);

        if (isOverlapping) {
            cached.element.classList.add('inverted');
        } else {
            cached.element.classList.remove('inverted');
        }
    }
}

// Draw grid on canvas (batched by alpha for fewer state changes)
function drawGrid(w, h) {
    ctx.clearRect(0, 0, w, h);

    // Calculate grid offset based on cursor position
    const influenceX = (cursorX / w - 0.5) * 20;
    const influenceY = (cursorY / h - 0.5) * 20;

    gridOffsetX += (influenceX - gridOffsetX) * 0.05;
    gridOffsetY += (influenceY - gridOffsetY) * 0.05;

    ctx.lineWidth = 1;

    // Batch lines: group by approximate alpha to reduce strokeStyle changes
    // Use 3 alpha buckets instead of per-line alpha
    const alphaLow = 0.02;
    const alphaMid = 0.035;
    const alphaHigh = 0.05;
    const thresholdMid = 0.33;
    const thresholdHigh = 0.66;

    // Collect lines into buckets
    const halfW = w / 2;
    const halfH = h / 2;

    const buckets = [
        { alpha: alphaLow, lines: [] },
        { alpha: alphaMid, lines: [] },
        { alpha: alphaHigh, lines: [] },
    ];

    // Vertical lines
    for (let x = gridOffsetX % gridSize; x < w; x += gridSize) {
        const proximity = 1 - Math.min(Math.abs(x - cursorX) / halfW, 1);
        const bucket = proximity < thresholdMid ? 0 : proximity < thresholdHigh ? 1 : 2;
        buckets[bucket].lines.push(x, 0, x, h); // x1, y1, x2, y2
    }

    // Horizontal lines (offset in array by marking with negative sentinel — or just separate arrays)
    const hBuckets = [
        { alpha: alphaLow, lines: [] },
        { alpha: alphaMid, lines: [] },
        { alpha: alphaHigh, lines: [] },
    ];

    for (let y = gridOffsetY % gridSize; y < h; y += gridSize) {
        const proximity = 1 - Math.min(Math.abs(y - cursorY) / halfH, 1);
        const bucket = proximity < thresholdMid ? 0 : proximity < thresholdHigh ? 1 : 2;
        hBuckets[bucket].lines.push(0, y, w, y);
    }

    // Draw all buckets (6 draw calls instead of N per-line calls)
    for (let b = 0; b < 3; b++) {
        const vLines = buckets[b].lines;
        const hLines = hBuckets[b].lines;

        if (vLines.length === 0 && hLines.length === 0) continue;

        ctx.strokeStyle = `rgba(0, 0, 0, ${buckets[b].alpha})`;
        ctx.beginPath();

        for (let i = 0; i < vLines.length; i += 4) {
            ctx.moveTo(vLines[i], vLines[i + 1]);
            ctx.lineTo(vLines[i + 2], vLines[i + 3]);
        }

        for (let i = 0; i < hLines.length; i += 4) {
            ctx.moveTo(hLines[i], hLines[i + 1]);
            ctx.lineTo(hLines[i + 2], hLines[i + 3]);
        }

        ctx.stroke();
    }
}

// Single unified animation loop (instead of two separate rAF loops)
function animate() {
    // Smooth lerp for cursor position
    cursorX += (mouseX - cursorX) * CURSOR_DELAY;
    cursorY += (mouseY - cursorY) * CURSOR_DELAY;

    // Update cursor highlight via transform (GPU-accelerated, no layout trigger)
    cursorHighlight.style.transform = `translate(${cursorX - CURSOR_HALF}px, ${cursorY - CURSOR_HALF}px)`;

    // Update portrait reveal mask
    portraitAlt.style.clipPath = `circle(${CURSOR_HALF}px at ${cursorX}px ${cursorY}px)`;

    // Check text inversions (uses cached rects)
    checkTextInversion();

    // Draw animated grid
    drawGrid(window.innerWidth, window.innerHeight);

    requestAnimationFrame(animate);
}

// Start single animation loop
requestAnimationFrame(animate);

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({ behavior: 'smooth' });
        }
    });
});
