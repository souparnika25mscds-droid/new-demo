const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

let lastTime = 0;

function init() {
    requestAnimationFrame(gameLoop);
}

function update(deltaTime) {
    // Game state updates
}

function render() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Background
    ctx.fillStyle = '#1c1510';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Placeholder title
    ctx.fillStyle = '#f5b041';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('G1009: AMBER METRONOME', canvas.width / 2, canvas.height / 2);
}

function gameLoop(timestamp) {
    const deltaTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    update(deltaTime);
    render();

    requestAnimationFrame(gameLoop);
}

window.addEventListener('load', init);
