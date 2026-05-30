// TypeRacer - game logic

(function() {
    'use strict';

    // ----- DOM references -----
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const passageDiv = document.getElementById('passage');
    const timerSpan = document.getElementById('timer');
    const mistakesSpan = document.getElementById('mistakes');
    const wpmSpan = document.getElementById('wpm');
    const overlay = document.getElementById('overlay');
    const modalTitle = document.getElementById('modal-title');
    const modalStats = document.getElementById('modal-stats');
    const nameInput = document.getElementById('name-input');
    const submitBtn = document.getElementById('submit-btn');
    const restartBtn = document.getElementById('restart-btn');

    // ----- Game state -----
    const PASSAGES = [
        "The quick brown fox jumps over the lazy dog. This pangram contains every letter of the English alphabet at least once.",
        "He would only let you borrow some money if you promised to pay him back within a week or two. It was a simple agreement.",
        "To be or not to be that is the question. Whether tis nobler in the mind to suffer the slings and arrows of outrageous fortune.",
        "Typing fast is a skill that requires practice. The more you type the faster you will become. Accuracy is just as important.",
        "Never give up on a dream just because of the time it will take to accomplish it. The time will pass anyway. Start now."
    ];

    let state = {
        passage: '',
        chars: [],            // array of {char, correct, typed}
        currentIndex: 0,
        mistakes: 0,
        startTime: null,
        elapsed: 0,
        completed: false,
        carPosition: 0,       // 0..1
        carTarget: 0,
        animFrame: null,
        keyLocked: false
    };

    // Audio context for feedback
    let audioCtx = null;
    function initAudio() {
        if (audioCtx) return;
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    function playBeep(freq, duration) {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.frequency.value = freq;
        osc.type = 'square';
        gain.gain.value = 0.1;
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
    }
    function correctSound() {
        playBeep(660, 0.05);
    }
    function mistakeSound() {
        playBeep(220, 0.1);
    }

    // ----- Passage rendering -----
    function renderPassage() {
        let html = '';
        state.chars.forEach((item, i) => {
            let cls = '';
            if (i < state.currentIndex) {
                cls = item.correct ? 'correct-char' : 'incorrect-char';
            } else if (i === state.currentIndex) {
                cls = 'current-char';
            }
            let char = item.char;
            if (char === ' ') char = '&nbsp;';
            html += `<span class="${cls}">${char}</span>`;
        });
        passageDiv.innerHTML = html;
        // Auto scroll to keep current char visible
        const curSpan = passageDiv.querySelector('.current-char');
        if (curSpan) {
            curSpan.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
    }

    // ----- Canvas drawing -----
    function drawCar(x) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        // Track background
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(0, 100, canvas.width, 40);
        // Track center line
        ctx.strokeStyle = '#00ff41';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 10]);
        ctx.beginPath();
        ctx.moveTo(0, 120);
        ctx.lineTo(canvas.width, 120);
        ctx.stroke();
        ctx.setLineDash([]);

        // Car (simple rectangle with wheels)
        const carWidth = 60;
        const carHeight = 30;
        const cx = x * (canvas.width - carWidth);
        const cy = 105;
        // Body
        ctx.fillStyle = '#e74c3c';
        ctx.fillRect(cx, cy, carWidth, carHeight);
        ctx.strokeStyle = '#c0392b';
        ctx.lineWidth = 2;
        ctx.strokeRect(cx, cy, carWidth, carHeight);
        // Wheels
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(cx - 5, cy + 5, 10, 20);
        ctx.fillRect(cx + carWidth - 5, cy + 5, 10, 20);
        // Windshield
        ctx.fillStyle = '#3498db';
        ctx.fillRect(cx + 15, cy + 5, 10, 20);
        ctx.fillRect(cx + 35, cy + 5, 10, 20);

        // Start/Finish line
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(0, 95, 10, 50);
        ctx.fillStyle = '#00ff41';
        ctx.fillRect(canvas.width - 10, 95, 10, 50);
    }

    // ----- Game loop -----
    function gameLoop(timestamp) {
        if (state.completed) return;

        // Update timer
        if (state.startTime !== null) {
            state.elapsed = (timestamp - state.startTime) / 1000;
            timerSpan.textContent = `Time: ${state.elapsed.toFixed(1)}s`;

            // Calculate WPM: (correct chars / 5) / (minutes)
            const charsTyped = state.currentIndex - state.mistakes; // only correctly typed count?
            const words = charsTyped / 5;
            const minutes = state.elapsed / 60;
            const wpm = minutes > 0 ? Math.round(words / minutes) : 0;
            wpmSpan.textContent = `WPM: ${wpm}`;
        }

        // Interpolate car position
        state.carPosition += (state.carTarget - state.carPosition) * 0.05;
        drawCar(state.carPosition);

        state.animFrame = requestAnimationFrame(gameLoop);
    }

    // ----- Input handling -----
    function handleKeyDown(e) {
        if (state.completed) return;
        if (state.startTime === null) {
            // Start game on first keypress
            state.startTime = performance.now();
            state.animFrame = requestAnimationFrame(gameLoop);
        }

        const key = e.key;
        if (key.length !== 1) return; // ignore special keys
        e.preventDefault();

        if (state.currentIndex >= state.chars.length) {
            return; // already finished
        }

        const expected = state.chars[state.currentIndex].char;
        if (key === expected) {
            // Correct
            state.chars[state.currentIndex].correct = true;
            state.chars[state.currentIndex].typed = true;
            state.currentIndex++;
            state.carTarget = state.currentIndex / state.chars.length;
            correctSound();
            renderPassage();

            // Check if passage complete
            if (state.currentIndex === state.chars.length) {
                finishGame();
            }
        } else {
            // Mistake: increment mistakes count, don't advance
            state.mistakes++;
            mistakesSpan.textContent = `Mistakes: ${state.mistakes}`;
            mistakeSound();
            // Mark current char as incorrect (visually)
            state.chars[state.currentIndex].correct = false;
            state.chars[state.currentIndex].typed = false;
            renderPassage();
            // Slight penalty: car stops / shakes? Not implemented.
        }
    }

    // ----- Finish -----
    function finishGame() {
        state.completed = true;
        if (state.animFrame) {
            cancelAnimationFrame(state.animFrame);
        }
        // Final car position at end
        state.carPosition = 1;
        state.carTarget = 1;
        drawCar(1);

        // Show overlay
        const time = state.elapsed.toFixed(1);
        const words = state.chars.length / 5;
        const minutes = state.elapsed / 60;
        const wpm = minutes > 0 ? Math.round(words / minutes) : 0;
        modalTitle.textContent = 'Race Complete!';
        modalStats.innerHTML = `Time: ${time}s<br>Mistakes: ${state.mistakes}<br>WPM: ${wpm}`;
        overlay.classList.remove('hidden');
        nameInput.value = 'AAA';
    }

    // ----- Submit score -----
    async function submitScore() {
        const name = nameInput.value.toUpperCase().slice(0,3) || 'AAA';
        const time = parseFloat(state.elapsed.toFixed(1));
        const mistakes = state.mistakes;
        const words = state.chars.length / 5;
        const minutes = state.elapsed / 60;
        const wpm = minutes > 0 ? Math.round(words / minutes) : 0;

        try {
            const res = await fetch('/score', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, time, mistakes, wpm })
            });
            if (res.ok) {
                modalTitle.textContent = 'Score Submitted!';
                // Refresh leaderboard
                await refreshLeaderboard();
            } else {
                alert('Failed to submit score.');
            }
        } catch (err) {
            console.error(err);
        }
    }

    async function refreshLeaderboard() {
        try {
            const res = await fetch('/leaderboard');
            const scores = await res.json();
            const list = document.getElementById('scores-list');
            list.innerHTML = '';
            scores.forEach((s, i) => {
                const li = document.createElement('li');
                li.textContent = `${s.name} - ${s.time}s, ${s.wpm} WPM`;
                list.appendChild(li);
            });
        } catch (err) {
            console.error(err);
        }
    }

    // ----- Restart -----
    function restartGame() {
        overlay.classList.add('hidden');
        // Reset state
        const passage = PASSAGES[Math.floor(Math.random() * PASSAGES.length)];
        state.passage = passage;
        state.chars = passage.split('').map(c => ({ char: c, correct: false, typed: false }));
        state.currentIndex = 0;
        state.mistakes = 0;
        state.startTime = null;
        state.elapsed = 0;
        state.completed = false;
        state.carPosition = 0;
        state.carTarget = 0;
        mistakesSpan.textContent = 'Mistakes: 0';
        timerSpan.textContent = 'Time: 0.0s';
        wpmSpan.textContent = 'WPM: 0';
        renderPassage();
        drawCar(0);
        if (state.animFrame) {
            cancelAnimationFrame(state.animFrame);
            state.animFrame = null;
        }
    }

    // ----- Initialize -----
    function init() {
        // Select random passage
        const passage = PASSAGES[Math.floor(Math.random() * PASSAGES.length)];
        state.passage = passage;
        state.chars = passage.split('').map(c => ({ char: c, correct: false, typed: false }));
        state.currentIndex = 0;
        state.mistakes = 0;
        state.startTime = null;
        state.elapsed = 0;
        state.completed = false;
        state.carPosition = 0;
        state.carTarget = 0;
        renderPassage();
        drawCar(0);

        // Event listeners
        document.addEventListener('keydown', handleKeyDown);
        submitBtn.addEventListener('click', () => { initAudio(); submitScore(); });
        restartBtn.addEventListener('click', () => { initAudio(); restartGame(); });

        // Click to start (initialize audio context)
        canvas.addEventListener('click', () => { initAudio(); });
    }

    init();
})();
