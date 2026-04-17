// DOM Elements
const screens = {
    menu: document.getElementById('menu-screen'),
    game: document.getElementById('game-screen'),
    result: document.getElementById('result-screen')
};

// UI Elements
const questionEl = document.getElementById('question');
const scoreEl = document.getElementById('score');
const timeEl = document.getElementById('time-display');
const livesEl = document.getElementById('lives-display');
const comboDisplay = document.getElementById('combo-display');
const comboMultiplierEl = document.getElementById('combo-multiplier');
const overlayEl = document.getElementById('feedback-overlay');
const optionsContainer = document.getElementById('options-container');
const numpadContainer = document.getElementById('numpad-container');
const inputDisplayContainer = document.getElementById('input-display-container');
const userInputDisplay = document.getElementById('user-input-display');

// Buttons
const modeBtns = document.querySelectorAll('.mode-btn');
const quitBtn = document.getElementById('quit-btn');
const restartBtn = document.getElementById('restart-btn');
const backMenuBtn = document.getElementById('back-menu-btn');
const numBtns = document.querySelectorAll('.num-btn:not(.btn-clear):not(.btn-submit)');
const clearBtn = document.querySelector('.btn-clear');
const submitBtn = document.querySelector('.btn-submit');

// Game State
let currentMode = '';
let score = 0;
let combo = 0;
let maxCombo = 0;
let timeRemaining = 0;
let lives = 3;
let timer = null;
let currentQuestion = null;
let userInput = '';
let answerOptions = [];
let totalQuestions = 0;
let correctAnswers = 0;

// Highscores
const highScores = JSON.parse(localStorage.getItem('multiplicationHighScores')) || {
    'time-attack': 0,
    'survival': 0,
    'reverse': 0
};

// Initialization
function init() {
    // Mode Selection Listeners
    modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            startGame(btn.dataset.mode);
        });
    });

    // Navigation Listeners
    quitBtn.addEventListener('click', endGame);
    restartBtn.addEventListener('click', () => startGame(currentMode));
    backMenuBtn.addEventListener('click', () => showScreen('menu'));

    // Numpad Listeners
    numBtns.forEach(btn => {
        btn.addEventListener('click', () => handleNumInput(btn.textContent));
    });
    clearBtn.addEventListener('click', () => {
        userInput = '';
        updateInputDisplay();
    });
    submitBtn.addEventListener('click', checkAnswer);
    
    // Keyboard support
    document.addEventListener('keydown', (e) => {
        if(screens.game.classList.contains('active')) {
             if (e.key >= '0' && e.key <= '9') {
                 handleNumInput(e.key);
             } else if (e.key === 'Backspace') {
                 userInput = userInput.slice(0, -1);
                 updateInputDisplay();
             } else if (e.key === 'Enter') {
                 checkAnswer();
             } else if (e.key === 'Escape') {
                 userInput = '';
                 updateInputDisplay();
             }
        }
    });
}

function showScreen(screenName) {
    Object.values(screens).forEach(screen => screen.classList.remove('active'));
    screens[screenName].classList.add('active');
}

function startGame(mode) {
    currentMode = mode;
    score = 0;
    combo = 0;
    maxCombo = 0;
    totalQuestions = 0;
    correctAnswers = 0;
    
    updateScore();
    
    if (mode === 'time-attack') {
        timeRemaining = 60.0;
        livesEl.classList.add('hidden');
        timeEl.classList.remove('hidden');
        setupNumpadInput();
    } else if (mode === 'survival') {
        timeRemaining = -1; // Not counting down globally
        lives = 3;
        updateLives();
        livesEl.classList.remove('hidden');
        timeEl.classList.add('hidden');
        setupNumpadInput();
    } else if (mode === 'reverse') {
        timeRemaining = 60.0;
        livesEl.classList.add('hidden');
        timeEl.classList.remove('hidden');
        setupOptionsInput();
    }

    showScreen('game');
    nextQuestion();
    
    if (mode === 'time-attack' || mode === 'reverse') {
        startTimer();
    }
}

// Layout Setups
function setupNumpadInput() {
    optionsContainer.classList.add('hidden');
    numpadContainer.classList.remove('hidden');
    inputDisplayContainer.classList.remove('hidden');
    userInput = '';
    updateInputDisplay();
}

function setupOptionsInput() {
    numpadContainer.classList.add('hidden');
    inputDisplayContainer.classList.add('hidden');
    optionsContainer.classList.remove('hidden');
}

// Game Logic
function generateQuestion() {
    // 4th-6th grade: include harder combinations like 6x7, 7x8, 8x9 more often
    // We can weight the generation towards higher numbers
    const num1 = Math.floor(Math.random() * 8) + 2; // 2 to 9
    const num2 = Math.floor(Math.random() * 8) + 2; // 2 to 9
    
    return {
        n1: num1,
        n2: num2,
        ans: num1 * num2
    };
}

function generateReverseOptions(correctLabel) {
    let options = [correctLabel];
    
    while(options.length < 4) {
        // Generate a random 9x9 expression
        let n1 = Math.floor(Math.random() * 8) + 2;
        let n2 = Math.floor(Math.random() * 8) + 2;
        let expr = `${n1} x ${n2}`;
        if (!options.includes(expr)) {
            options.push(expr);
        }
    }
    
    // Shuffle
    return options.sort(() => Math.random() - 0.5);
}

function nextQuestion() {
    totalQuestions++;
    currentQuestion = generateQuestion();
    
    questionEl.classList.remove('animate-in', 'survival-anim');
    void questionEl.offsetWidth; // trigger reflow
    
    if (currentMode === 'reverse') {
        questionEl.textContent = `? = ${currentQuestion.ans}`;
        questionEl.classList.add('animate-in');
        
        let correctStr = `${currentQuestion.n1} x ${currentQuestion.n2}`;
        answerOptions = generateReverseOptions(correctStr);
        
        optionsContainer.innerHTML = '';
        answerOptions.forEach(opt => {
            const btn = document.createElement('button');
            btn.className = 'btn option-btn';
            btn.textContent = opt;
            btn.addEventListener('click', () => checkReverseAnswer(opt, correctStr));
            optionsContainer.appendChild(btn);
        });
        
    } else {
        questionEl.textContent = `${currentQuestion.n1} x ${currentQuestion.n2} = ?`;
        userInput = '';
        updateInputDisplay();
        
        if (currentMode === 'survival') {
            questionEl.classList.add('survival-anim');
            // Reset survival timer based on combo
            let fallTime = Math.max(2000, 5000 - (combo * 200)); // Gets faster
            questionEl.style.animationDuration = `${fallTime}ms`;
            
            clearTimeout(timer);
            timer = setTimeout(() => {
                handleWrongAnswer();
            }, fallTime);
        } else {
            questionEl.classList.add('animate-in');
        }
    }
}

// Input Handlers
function handleNumInput(numStr) {
    if (userInput.length < 3) {
        userInput += numStr;
        updateInputDisplay();
    }
}

function updateInputDisplay() {
    userInputDisplay.textContent = userInput;
}

function checkAnswer() {
    if (userInput === '') return;
    
    if (parseInt(userInput) === currentQuestion.ans) {
        handleCorrectAnswer();
    } else {
        handleWrongAnswer();
        userInput = '';
        updateInputDisplay();
    }
}

function checkReverseAnswer(selected, correctStr) {
    if (selected === correctStr) {
        handleCorrectAnswer();
    } else {
        handleWrongAnswer();
    }
}

function handleCorrectAnswer() {
    correctAnswers++;
    combo++;
    if (combo > maxCombo) maxCombo = combo;
    
    // Calculate Score
    let points = 10;
    let multiplier = 1 + Math.floor(combo / 5) * 0.5; // Every 5 combo adds 0.5x multiplier
    
    if (currentMode === 'survival') {
         points = 15; // Harder
         clearTimeout(timer);
    } else if (currentMode === 'reverse') {
         points = 20; // Hardest
    }
    
    score += Math.floor(points * multiplier);
    updateScore();
    showFeedback('correct');
    nextQuestion();
}

function handleWrongAnswer() {
    combo = 0;
    updateScore();
    showFeedback('wrong');
    screens.game.classList.remove('shake');
    void screens.game.offsetWidth;
    screens.game.classList.add('shake');
    
    if (currentMode === 'survival') {
        lives--;
        updateLives();
        if (lives <= 0) {
            clearTimeout(timer);
            endGame();
        } else {
            nextQuestion();
        }
    }
}

// Timers & Updates
function startTimer() {
    clearInterval(timer);
    timeEl.classList.remove('warning');
    
    timer = setInterval(() => {
        timeRemaining -= 0.1;
        
        if (timeRemaining <= 10) {
            timeEl.classList.add('warning');
        }
        
        if (timeRemaining <= 0) {
            timeRemaining = 0;
            clearInterval(timer);
            endGame();
        }
        
        timeEl.textContent = timeRemaining.toFixed(1);
    }, 100);
}

function updateScore() {
    scoreEl.textContent = score;
    
    if (combo > 1) {
        comboDisplay.classList.remove('hidden');
        comboMultiplierEl.textContent = `${combo} (x${1 + Math.floor(combo/5)*0.5})`;
        comboDisplay.classList.remove('pop');
        void comboDisplay.offsetWidth;
        comboDisplay.classList.add('pop');
    } else {
        comboDisplay.classList.add('hidden');
    }
}

function updateLives() {
    let hearts = '';
    for(let i=0; i<lives; i++) hearts += '❤️';
    livesEl.textContent = hearts;
}

function showFeedback(type) {
    overlayEl.className = `overlay ${type}`;
    setTimeout(() => {
        overlayEl.className = 'overlay';
    }, 300);
}

// End Game
function endGame() {
    clearInterval(timer);
    clearTimeout(timer);
    
    document.getElementById('final-score').textContent = score;
    document.getElementById('max-combo').textContent = maxCombo;
    
    let accuracy = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    document.getElementById('accuracy').textContent = `${accuracy}%`;
    
    let isNewHighScore = false;
    if (score > highScores[currentMode]) {
        highScores[currentMode] = score;
        localStorage.setItem('multiplicationHighScores', JSON.stringify(highScores));
        if(score > 0) isNewHighScore = true;
    }
    
    const notifyEl = document.getElementById('high-score-notify');
    if (isNewHighScore) {
        notifyEl.classList.remove('hidden');
    } else {
        notifyEl.classList.add('hidden');
    }
    
    showScreen('result');
}

// Boot
window.onload = init;
