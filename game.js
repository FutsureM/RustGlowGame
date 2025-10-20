// --- Game State Initialization ---
const INITIAL_GAME_STATE = {
    points: 0,
    totalLifetimePoints: 0,
    cpLevel: 1, // Click Power
    apLevel: 0, // Auto-Points
    macLevel: 0, // Massive Auto-Clicks
    rebirthLevel: 0, // R
    superRebirthLevel: 0, // SR
    megaRebirthLevel: 0, // MR
    playtime: 0, // in seconds
    currentLanguage: 'en',
    mg1Cooldown: 0, // in seconds
    mg2Cooldown: 0,
    mg3Cooldown: 0,
    clickMultiplier: 1, // Base click power
    autoMultiplier: 1, // Base auto power
};

let gameState = { ...INITIAL_GAME_STATE };

// Cost/Effect Data (sin cambios)
const upgradeData = {
    cp: { baseCost: 10, costScale: 1.5, effect: level => 1 + level, name_en: "Click Power (CP)", name_es: "Poder de Clic (CP)" },
    ap: { baseCost: 100, costScale: 1.6, effect: level => level * 1, name_en: "Auto-Point (AP)", name_es: "Punto-Auto (AP)" },
    mac: { baseCost: 5000, costScale: 1.8, effect: level => level * 20, name_en: "Massive Auto-Click (MAC)", name_es: "Clic Auto Masivo (MAC)" },
    mg1: { cost: 500, points: 500, cooldown: 10, name_en: "Mega Boom 1 (MG1)", name_es: "Mega Boom 1 (MG1)" },
    mg2: { cost: 5000, points: 6000, cooldown: 60, name_en: "Mega Boom 2 (MG2)", name_es: "Mega Boom 2 (MG2)" },
    mg3: { cost: 50000, points: 70000, cooldown: 300, name_en: "Mega Boom 3 (MG3)", name_es: "Mega Boom 3 (MG3)" },
    r: { cost: 100000, effect: 2, name_en: "Rebirth (R)", name_es: "Renacimiento (R)" },
    sr: { cost: 1000000, effect: 4, name_en: "Super Rebirth (SR)", name_es: "Súper Renacimiento (SR)" },
    mr: { cost: 10000000, effect: 10, name_en: "Mega Rebirth (MR)", name_es: "Mega Renacimiento (MR)" },
};

// UI Elements (Añadido el botón de Reinicio)
const ui = {
    counter: document.getElementById('counter'),
    clickButton: document.getElementById('click-button'),
    upgradesMenuButton: document.getElementById('upgrades-menu-button'),
    upgradesOverlay: document.getElementById('upgrades-overlay'),
    closeMenuButton: document.getElementById('close-menu-button'),
    totalPointsValue: document.getElementById('total-points-value'),
    rebirthsValue: document.getElementById('rebirths-value'),
    playtimeValue: document.getElementById('playtime-value'),
    // Botones de Reinicio
    resetButton: document.getElementById('reset-button'),
    resetTooltip: document.getElementById('reset-tooltip'),
    // Language Elements
    langEn: document.getElementById('lang-en'),
    langEs: document.getElementById('lang-es'),
    langElements: {
        upgradesTitle: document.getElementById('upgrades-title'),
        totalPointsLabel: document.getElementById('total-points-label'),
        rebirthsLabel: document.getElementById('rebirths-label'),
        playtimeLabel: document.getElementById('playtime-label'),
    }
};

// --- Utility Functions ---

function formatNumber(num) {
    if (num < 1000) return num.toFixed(0);
    const si = [
        { value: 1e15, symbol: "P" },
        { value: 1e12, symbol: "T" },
        { value: 1e9, symbol: "B" },
        { value: 1e6, symbol: "M" },
        { value: 1e3, symbol: "K" },
    ];
    for (let i = 0; i < si.length; i++) {
        if (num >= si[i].value) {
            return (num / si[i].value).toFixed(2).replace(/\.0+$|(\.[0-9]*[1-9])0+$/, "$1") + si[i].symbol;
        }
    }
    return num.toFixed(0);
}

function calculateUpgradeCost(key, level) {
    const data = upgradeData[key];
    return Math.floor(data.baseCost * Math.pow(data.costScale, level));
}

// --- Game Logic ---

function addPoints(amount) {
    gameState.points += amount;
    gameState.totalLifetimePoints += amount;
    updateUI();
}

/**
 * Resets the entire game state to the initial values.
 * Prompts the user for confirmation.
 */
function hardReset() {
    const lang = gameState.currentLanguage;
    const confirmationMessage = lang === 'es' 
        ? "¿Estás ABSOLUTAMENTE seguro de que quieres reiniciar el juego? Esto borrará TODO tu progreso, incluyendo puntos, niveles y multiplicadores. ¡Es PERMANENTE!"
        : "Are you ABSOLUTELY sure you want to reset the game? This will erase ALL your progress, including points, levels, and multipliers. It is PERMANENT!";

    if (confirm(confirmationMessage)) {
        // Reiniciar el estado del juego
        gameState = { ...INITIAL_GAME_STATE };
        gameState.currentLanguage = lang; // Mantener el idioma actual
        
        // Limpiar el guardado local
        localStorage.removeItem('rustGlowIncrementalSave');
        
        // Forzar una actualización completa
        updateUI();
        updateLanguageUI();
        updatePlaytimeDisplay();

        alert(lang === 'es' ? "Juego Reiniciado. ¡Empezando desde cero!" : "Game Reset. Starting from scratch!");
    }
}

// (El resto de funciones de lógica de juego se mantiene sin cambios)
function handleMainClick() {
    addPoints(gameState.cpLevel * gameState.clickMultiplier);
}

function purchaseTieredUpgrade(key) {
    const currentLevel = gameState[key + 'Level'];
    const cost = calculateUpgradeCost(key, currentLevel);
    if (gameState.points >= cost) {
        gameState.points -= cost;
        gameState[key + 'Level']++;
        updateUI();
    }
}

function activateMegaBoom(key) {
    const data = upgradeData[key];
    if (gameState.points >= data.cost && gameState[key + 'Cooldown'] === 0) {
        gameState.points -= data.cost;
        addPoints(data.points);
        gameState[key + 'Cooldown'] = data.cooldown;
        updateUI();
    }
}

function handleRebirth(key) {
    const data = upgradeData[key];
    let rebirthKey = key + 'Level';
    
    if (gameState.points >= data.cost) {
        gameState.clickMultiplier *= data.effect;
        gameState.autoMultiplier *= data.effect;
        
        const savedTotalPoints = gameState.totalLifetimePoints;
        const savedPlaytime = gameState.playtime;
        
        gameState[rebirthKey]++;

        gameState.points = 0;
        gameState.cpLevel = 1;
        gameState.apLevel = 0;
        gameState.macLevel = 0;
        
        gameState.totalLifetimePoints = savedTotalPoints;
        gameState.playtime = savedPlaytime;

        gameState.mg1Cooldown = 0;
        gameState.mg2Cooldown = 0;
        gameState.mg3Cooldown = 0;

        updateUI();
    }
}


// --- Auto Mechanics (sin cambios) ---

function gameLoop() {
    if (gameState.apLevel > 0) {
        const apPoints = upgradeData.ap.effect(gameState.apLevel) * gameState.autoMultiplier;
        addPoints(apPoints);
    }
    if (gameState.macLevel > 0) {
        const macPoints = upgradeData.mac.effect(gameState.macLevel) * gameState.autoMultiplier;
        addPoints(macPoints);
    }

    ['mg1', 'mg2', 'mg3'].forEach(key => {
        if (gameState[key + 'Cooldown'] > 0) {
            gameState[key + 'Cooldown']--;
            updateUpgradeTooltip(key);
            checkButtonAffordability();
        }
    });

    if (gameState.playtime % 30 === 0) {
        saveGameState();
    }
    
    setTimeout(gameLoop, 1500); 
}

function timerLoop() {
    gameState.playtime++;
    updatePlaytimeDisplay();
    setTimeout(timerLoop, 1000);
}

// --- UI & Language Management ---

const translations = {
    en: {
        clickButton: "Click Me!",
        upgradesMenuButton: "UPGRADES",
        upgradesTitle: "UPGRADES",
        totalPointsLabel: "Total Points:",
        rebirthsLabel: "Rebirths:",
        playtimeLabel: "Playtime:",
        langEnText: "Language: English",
        langEsText: "Español",
        rTooltip: (cost, effect) => `Effect: Boosts all multipliers by x${effect}. All non-rebirth stats reset. Cost: ${formatNumber(cost)} Points.`,
        srTooltip: (cost, effect) => `Effect: Boosts all multipliers by x${effect}. All non-rebirth stats reset. Cost: ${formatNumber(cost)} Points.`,
        mrTooltip: (cost, effect) => `Effect: Boosts all multipliers by x${effect}. All non-rebirth stats reset. Cost: ${formatNumber(cost)} Points.`,
        cpTooltip: (level, cost, effect) => `Level: ${level}\nEffect: +${effect} Points per click\nCost: ${formatNumber(cost)} Points`,
        apTooltip: (level, cost, effect) => `Level: ${level}\nEffect: +${effect} Points every 1.5s\nCost: ${formatNumber(cost)} Points`,
        macTooltip: (level, cost, effect) => `Level: ${level}\nEffect: +${effect} Points every 5s\nCost: ${formatNumber(cost)} Points`,
        mgTooltip: (points, cooldown, cost, cooldownText) => `Grants: ${formatNumber(points)} Points\nCooldown: ${cooldownText}\nCost: ${formatNumber(cost)} Points`,
        totalPointsTooltip: "Total lifetime points earned, including points spent.",
        resetTooltip: "WARNING: This button will perform a hard reset, deleting ALL your game data and saved progress.", 
    },
    es: {
        clickButton: "¡Haz Clic!",
        upgradesMenuButton: "MEJORAS",
        upgradesTitle: "MEJORAS",
        totalPointsLabel: "Puntos Totales:",
        rebirthsLabel: "Renacimientos:",
        playtimeLabel: "Tiempo de Juego:",
        langEnText: "Idioma: Inglés",
        langEsText: "Español",
        rTooltip: (cost, effect) => `Efecto: Aumenta todos los multiplicadores por x${effect}. Todas las estadísticas no-renacimiento se reinician. Costo: ${formatNumber(cost)} Puntos.`,
        srTooltip: (cost, effect) => `Efecto: Aumenta todos los multiplicadores por x${effect}. Todas las estadísticas no-renacimiento se reinician. Costo: ${formatNumber(cost)} Puntos.`,
        mrTooltip: (cost, effect) => `Efecto: Aumenta todos los multiplicadores por x${effect}. Todas las estadísticas no-renacimiento se reinician. Costo: ${formatNumber(cost)} Puntos.`,
        cpTooltip: (level, cost, effect) => `Nivel: ${level}\nEfecto: +${effect} Puntos por clic\nCosto: ${formatNumber(cost)} Puntos`,
        apTooltip: (level, cost, effect) => `Nivel: ${level}\nEfecto: +${effect} Puntos cada 1.5s\nCosto: ${formatNumber(cost)} Puntos`,
        macTooltip: (level, cost, effect) => `Nivel: ${level}\nEfecto: +${effect} Puntos cada 5s\nCosto: ${formatNumber(cost)} Puntos`,
        mgTooltip: (points, cooldown, cost, cooldownText) => `Otorga: ${formatNumber(points)} Puntos\nEnfriamiento: ${cooldownText}\nCosto: ${formatNumber(cost)} Puntos`,
        totalPointsTooltip: "Puntos totales ganados de por vida, incluidos los puntos gastados.",
        resetTooltip: "ADVERTENCIA: Este botón realizará un reinicio completo, eliminando TODOS tus datos de juego y progreso guardado.", 
    }
};

function updateLanguageUI() {
    const lang = gameState.currentLanguage;
    const t = translations[lang];

    ui.clickButton.textContent = t.clickButton;
    ui.upgradesMenuButton.textContent = t.upgradesMenuButton;
    ui.resetButton.textContent = 'WARNING'; 
    
    ui.langElements.upgradesTitle.textContent = t.upgradesTitle;
    ui.langElements.totalPointsLabel.textContent = t.totalPointsLabel;
    ui.langElements.rebirthsLabel.textContent = t.rebirthsLabel;
    ui.langElements.playtimeLabel.textContent = t.playtimeLabel;

    ui.langEn.textContent = t.langEnText;
    ui.langEs.textContent = t.langEsText;
    ui.langEn.classList.toggle('active', lang === 'en');
    ui.langEs.classList.toggle('active', lang === 'es');

    document.getElementById('total-points-tooltip').textContent = t.totalPointsTooltip;
    ui.resetTooltip.textContent = t.resetTooltip; // Actualiza el tooltip de reinicio
    
    ['cp', 'ap', 'mac', 'mg1', 'mg2', 'mg3', 'r', 'sr', 'mr'].forEach(key => updateUpgradeTooltip(key));
}

function updatePlaytimeDisplay() {
    let totalSeconds = gameState.playtime;
    const days = Math.floor(totalSeconds / (3600 * 24));
    totalSeconds %= (3600 * 24);
    const hours = Math.floor(totalSeconds / 3600);
    totalSeconds %= 3600;
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = Math.floor(totalSeconds % 60);

    const timeString = `${hours}h ${minutes}m ${seconds}s`;
    ui.playtimeValue.textContent = timeString;
    
    document.getElementById('playtime-tooltip').textContent = `D: ${days}, H: ${hours}, M: ${minutes}, S: ${seconds}`;
}

function updateUpgradeTooltip(key) {
    const tooltip = document.getElementById(`tooltip-${key}`);
    const t = translations[gameState.currentLanguage];
    let content = "";

    if (key === 'cp' || key === 'ap' || key === 'mac') {
        const data = upgradeData[key];
        const level = gameState[key + 'Level'];
        const cost = calculateUpgradeCost(key, level);
        const nextLevel = level + 1;
        const effect = data.effect(nextLevel) * (key === 'cp' ? gameState.clickMultiplier : gameState.autoMultiplier);
        content = t[`${key}Tooltip`](level, cost, effect.toFixed(0));
    } else if (key.startsWith('mg')) {
        const data = upgradeData[key];
        const cooldown = gameState[key + 'Cooldown'];
        const cooldownText = cooldown > 0 ? `${cooldown}s` : (gameState.currentLanguage === 'es' ? 'Listo' : 'Ready');
        content = t.mgTooltip(data.points, data.cooldown, data.cost, cooldownText);
    } else if (key === 'r' || key === 'sr' || key === 'mr') {
        const data = upgradeData[key];
        content = t[`${key}Tooltip`](data.cost, data.effect);
    }

    if (key === 'r' || key === 'sr' || key === 'mr') {
        const currentLevel = gameState[key + 'Level'];
        const currentMultiplier = gameState.clickMultiplier.toFixed(2);
        const rebirthInfo = `\n${gameState.currentLanguage === 'es' ? 'Nivel Actual' : 'Current Level'} ${upgradeData[key].name_en}: ${currentLevel}\n${gameState.currentLanguage === 'es' ? 'Multiplicador Total Actual' : 'Current Total Multiplier'}: x${currentMultiplier}`;
        content += rebirthInfo;
    }

    tooltip.textContent = content;
}

function checkButtonAffordability() {
    const points = gameState.points;

    ['cp', 'ap', 'mac'].forEach(key => {
        const level = gameState[key + 'Level'];
        const cost = calculateUpgradeCost(key, level);
        const button = document.getElementById(`upgrade-${key}`);
        button.disabled = points < cost;
    });

    ['mg1', 'mg2', 'mg3'].forEach(key => {
        const data = upgradeData[key];
        const button = document.getElementById(key);
        button.disabled = points < data.cost || gameState[key + 'Cooldown'] > 0;
        button.style.opacity = gameState[key + 'Cooldown'] > 0 ? 0.4 : 1;
    });

    ['r', 'sr', 'mr'].forEach(key => {
        const data = upgradeData[key];
        const button = document.getElementById(`rebirth-${key}`);
        button.disabled = points < data.cost;
    });
}

function updateUI() {
    ui.counter.textContent = formatNumber(gameState.points);
    ui.totalPointsValue.textContent = formatNumber(gameState.totalLifetimePoints);
    ui.rebirthsValue.textContent = `R: ${gameState.rebirthLevel} | SR: ${gameState.superRebirthLevel} | MR: ${gameState.megaRebirthLevel}`;
    
    checkButtonAffordability();
    ['cp', 'ap', 'mac', 'mg1', 'mg2', 'mg3', 'r', 'sr', 'mr'].forEach(updateUpgradeTooltip);
}

// --- Save/Load Game State ---

function saveGameState() {
    localStorage.setItem('rustGlowIncrementalSave', JSON.stringify(gameState));
}

function loadGameState() {
    const savedState = localStorage.getItem('rustGlowIncrementalSave');
    if (savedState) {
        const loadedState = JSON.parse(savedState);
        
        Object.keys(INITIAL_GAME_STATE).forEach(key => {
            if (loadedState[key] !== undefined) {
                gameState[key] = loadedState[key];
            }
        });

        gameState.mg1Cooldown = 0;
        gameState.mg2Cooldown = 0;
        gameState.mg3Cooldown = 0;
    }
}

// --- Event Listeners and Initialization ---

function setupEventListeners() {
    ui.clickButton.addEventListener('click', handleMainClick);

    ui.upgradesMenuButton.addEventListener('click', () => {
        ui.upgradesOverlay.style.display = 'flex';
        updateUI(); 
    });
    ui.closeMenuButton.addEventListener('click', () => {
        ui.upgradesOverlay.style.display = 'none';
    });

    // Hard Reset Button (NUEVO)
    ui.resetButton.addEventListener('click', hardReset);

    document.getElementById('upgrade-cp').addEventListener('click', () => purchaseTieredUpgrade('cp'));
    document.getElementById('upgrade-ap').addEventListener('click', () => purchaseTieredUpgrade('ap'));
    document.getElementById('upgrade-mac').addEventListener('click', () => purchaseTieredUpgrade('mac'));

    document.getElementById('mg1').addEventListener('click', () => activateMegaBoom('mg1'));
    document.getElementById('mg2').addEventListener('click', () => activateMegaBoom('mg2'));
    document.getElementById('mg3').addEventListener('click', () => activateMegaBoom('mg3'));
    
    document.getElementById('rebirth-r').addEventListener('click', () => handleRebirth('r'));
    document.getElementById('rebirth-sr').addEventListener('click', () => handleRebirth('sr'));
    document.getElementById('rebirth-mr').addEventListener('click', () => handleRebirth('mr'));
    
    ui.langEn.addEventListener('click', () => {
        gameState.currentLanguage = 'en';
        updateLanguageUI();
        saveGameState(); 
    });
    ui.langEs.addEventListener('click', () => {
        gameState.currentLanguage = 'es';
        updateLanguageUI();
        saveGameState(); 
    });
}


// --- Main Game Bootstrapping ---

function initGame() {
    loadGameState();
    setupEventListeners();
    updateLanguageUI(); 
    updateUI(); 
    updatePlaytimeDisplay(); 
    
    gameLoop();
    timerLoop();
}

initGame();