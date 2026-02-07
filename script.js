// Cursor and interaction state
let mouseX = window.innerWidth / 2;
let mouseY = window.innerHeight / 2;
let cursorX = mouseX;
let cursorY = mouseY;
let lastMouseX = mouseX;
let lastMouseY = mouseY;
let velocity = 0;

// Elements
const cursorHighlight = document.querySelector('.cursor-highlight');
const portraitAlt = document.querySelector('.portrait-alt');
const cursorEchoes = document.querySelector('.cursor-echoes');
const interactiveTexts = document.querySelectorAll('.interactive-text');
const parallaxElements = document.querySelectorAll('.name-container, .navigation, .footer');

// Constants
const CURSOR_SIZE = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--cursor-size'));
const CURSOR_DELAY = 0.15;
const ECHO_THRESHOLD = 15;
const PARALLAX_STRENGTH = 0.02;

// Track mouse movement
document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    
    // Calculate velocity
    const dx = mouseX - lastMouseX;
    const dy = mouseY - lastMouseY;
    velocity = Math.sqrt(dx * dx + dy * dy);
    
    lastMouseX = mouseX;
    lastMouseY = mouseY;
    
    // Add cursor active class
    document.body.classList.add('cursor-active');
    
    // Create echoes on fast movement
    if (velocity > ECHO_THRESHOLD) {
        createEcho(mouseX, mouseY);
    }
    
    // Update parallax
    updateParallax(mouseX, mouseY);
});

// Hide cursor when leaving window
document.addEventListener('mouseleave', () => {
    document.body.classList.remove('cursor-active');
});

document.addEventListener('mouseenter', () => {
    document.body.classList.add('cursor-active');
});

// Smooth cursor follow animation
function animateCursor() {
    // Smooth lerp (linear interpolation) for cursor position
    cursorX += (mouseX - cursorX) * CURSOR_DELAY;
    cursorY += (mouseY - cursorY) * CURSOR_DELAY;
    
    // Update cursor highlight position
    cursorHighlight.style.left = `${cursorX}px`;
    cursorHighlight.style.top = `${cursorY}px`;
    
    // Update portrait reveal mask
    portraitAlt.style.clipPath = `circle(${CURSOR_SIZE / 2}px at ${cursorX}px ${cursorY}px)`;
    
    // Check text inversions
    checkTextInversion();
    
    requestAnimationFrame(animateCursor);
}

// Create echo effect
function createEcho(x, y) {
    const echo = document.createElement('div');
    echo.className = 'cursor-echo';
    echo.style.left = `${x}px`;
    echo.style.top = `${y}px`;
    echo.style.width = `${CURSOR_SIZE}px`;
    echo.style.height = `${CURSOR_SIZE}px`;
    
    cursorEchoes.appendChild(echo);
    
    // Remove echo after animation
    setTimeout(() => {
        echo.remove();
    }, 600);
}

// Check if cursor is over interactive text elements
function checkTextInversion() {
    const cursorRadius = CURSOR_SIZE / 2;
    
    interactiveTexts.forEach(element => {
        const rect = element.getBoundingClientRect();
        const elementCenterX = rect.left + rect.width / 2;
        const elementCenterY = rect.top + rect.height / 2;
        
        // Calculate distance from cursor to element center
        const dx = cursorX - elementCenterX;
        const dy = cursorY - elementCenterY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        
        // Check if cursor overlaps with element
        const isOverlapping = distance < (cursorRadius + Math.max(rect.width, rect.height) / 2);
        
        if (isOverlapping) {
            element.classList.add('inverted');
        } else {
            element.classList.remove('inverted');
        }
    });
}

// Parallax effect
function updateParallax(x, y) {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    
    const offsetX = (x - centerX) * PARALLAX_STRENGTH;
    const offsetY = (y - centerY) * PARALLAX_STRENGTH;
    
    parallaxElements.forEach(element => {
        // Move opposite to cursor (parallax effect)
        element.style.transform = `translate(${-offsetX}px, ${-offsetY}px)`;
    });
}

// Animated Grid Background
const canvas = document.getElementById('gridCanvas');
const ctx = canvas.getContext('2d');

// Set canvas size
function resizeCanvas() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Grid parameters
const gridSize = 40;
let gridOffsetX = 0;
let gridOffsetY = 0;

// Draw and animate grid
function drawGrid() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Calculate grid offset based on cursor position
    const influenceX = (cursorX / canvas.width - 0.5) * 20;
    const influenceY = (cursorY / canvas.height - 0.5) * 20;
    
    gridOffsetX += (influenceX - gridOffsetX) * 0.05;
    gridOffsetY += (influenceY - gridOffsetY) * 0.05;
    
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.03)';
    ctx.lineWidth = 1;
    
    // Draw vertical lines
    for (let x = gridOffsetX % gridSize; x < canvas.width; x += gridSize) {
        // Calculate distance from cursor for subtle pulsing effect
        const distFromCursor = Math.abs(x - cursorX);
        const maxDist = canvas.width / 2;
        const proximity = 1 - Math.min(distFromCursor / maxDist, 1);
        const alpha = 0.02 + proximity * 0.03;
        
        ctx.strokeStyle = `rgba(0, 0, 0, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }
    
    // Draw horizontal lines
    for (let y = gridOffsetY % gridSize; y < canvas.height; y += gridSize) {
        const distFromCursor = Math.abs(y - cursorY);
        const maxDist = canvas.height / 2;
        const proximity = 1 - Math.min(distFromCursor / maxDist, 1);
        const alpha = 0.02 + proximity * 0.03;
        
        ctx.strokeStyle = `rgba(0, 0, 0, ${alpha})`;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
    
    requestAnimationFrame(drawGrid);
}

// Start animations
animateCursor();
drawGrid();

// Smooth scroll for anchor links
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth'
            });
        }
    });
});
