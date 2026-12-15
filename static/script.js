document.addEventListener("DOMContentLoaded", function () {

    // ==========================================
    // LUCIDE ICONS
    // ==========================================
    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }

    // ==========================================
    // THEME SYSTEM
    // ==========================================
    const themeToggle = document.getElementById("theme-toggle");
    const htmlRoot = document.documentElement;

    function applyTheme(theme) {
        if (theme === "light") {
            htmlRoot.setAttribute("data-theme", "light");
            themeToggle.innerHTML = '<i data-lucide="sun" class="theme-icon-light"></i>';
        } else {
            htmlRoot.setAttribute("data-theme", "dark");
            themeToggle.innerHTML = '<i data-lucide="moon" class="theme-icon-dark"></i>';
        }
        if (typeof lucide !== "undefined") lucide.createIcons();
    }

    function toggleTheme() {
        const current = htmlRoot.getAttribute("data-theme");
        const next = current === "light" ? "dark" : "light";
        applyTheme(next);
        localStorage.setItem("studypilot-theme", next);
    }

    const savedTheme = localStorage.getItem("studypilot-theme");
    if (savedTheme) {
        applyTheme(savedTheme);
    } else {
        applyTheme("dark");
    }

    if (themeToggle) {
        themeToggle.addEventListener("click", toggleTheme);
    }

    // ==========================================
    // MOBILE SIDEBAR
    // ==========================================
    const mobileToggle = document.getElementById("mobile-menu-toggle");
    const sidebar = document.getElementById("sidebar");
    const overlay = document.getElementById("sidebar-overlay");

    if (mobileToggle) {
        mobileToggle.addEventListener("click", () => {
            if (sidebar) sidebar.classList.add("open");
            if (overlay) overlay.classList.add("active");
            document.body.classList.add("sidebar-open");
        });
    }

    if (overlay) {
        overlay.addEventListener("click", () => {
            if (sidebar) sidebar.classList.remove("open");
            if (overlay) overlay.classList.remove("active");
            document.body.classList.remove("sidebar-open");
        });
    }

    // ==========================================
    // ACTIVE NAVIGATION (scroll-based)
    // ==========================================
    const navLinks = document.querySelectorAll(".sidebar-nav .nav-link");
    const sectionIds = Array.from(navLinks)
        .map(link => {
            const href = link.getAttribute("href");
            return href && href.startsWith("#") ? document.getElementById(href.slice(1)) : null;
        })
        .filter(Boolean);

    function setActiveNav() {
        if (sectionIds.length === 0) return;
        if (!window.location.hash) {
            const dashboardLink = document.querySelector('.sidebar-nav .nav-link[href="/"]');
            if (dashboardLink) {
                navLinks.forEach(l => l.classList.remove("active"));
                dashboardLink.classList.add("active");
            }
            return;
        }
        const scrollY = window.pageYOffset;
        const innerHeight = window.innerHeight;
        let current = null;
        for (const section of sectionIds) {
            const offsetTop = section.offsetTop;
            const offsetHeight = section.offsetHeight;
            if (scrollY >= offsetTop - innerHeight / 3 &&
                scrollY < offsetTop + offsetHeight - innerHeight / 3) {
                current = section.getAttribute("id");
            }
        }
        if (current) {
            navLinks.forEach(link => {
                link.classList.remove("active");
                if (link.getAttribute("href") === "#" + current) {
                    link.classList.add("active");
                }
            });
        }
    }

    if (sectionIds.length > 0) {
        window.addEventListener("scroll", setActiveNav, { passive: true });
        setActiveNav();
    }

    // ==========================================
    // CHARTS (initialized once, theme-aware)
    // ==========================================
    window.chartInstances = {};
    window._chartsInitialized = false;

    function destroyChartById(canvasId) {
        const canvas = document.getElementById(canvasId);
        if (!canvas) return;

        // Destroy tracked instance
        if (window.chartInstances[canvasId]) {
            try {
                window.chartInstances[canvasId].destroy();
            } catch (e) {
                // ignore
            }
            window.chartInstances[canvasId] = null;
        }

        // Also try Chart.js internal lookup (v3/v4 compatible)
        if (window.Chart) {
            // Chart.js stores instances; try common access patterns
            if (typeof Chart.getChart === "function") {
                const existing = Chart.getChart(canvas);
                if (existing) {
                    try { existing.destroy(); } catch (e) {}
                }
            } else if (Chart.instances) {
                // Older/internal API fallback
                for (const key of Object.keys(Chart.instances)) {
                    const inst = Chart.instances[key];
                    if (inst && inst.canvas === canvas) {
                        try { inst.destroy(); } catch (e) {}
                    }
                }
            }
        }
    }

    window.initCharts = function () {
        if (window._chartsInitialized) return;
        window._chartsInitialized = true;

        const analyticsElement = document.getElementById("analytics-data");
        if (!analyticsElement || typeof Chart === "undefined") return;

        const taskData = JSON.parse(analyticsElement.dataset.taskStatus);
        const subjectData = JSON.parse(analyticsElement.dataset.subjectStats);
        const weeklyData = JSON.parse(analyticsElement.dataset.weeklyStats);

        const root = getComputedStyle(document.documentElement);
        const textColor = root.getPropertyValue('--text-secondary').trim();
        const gridColor = root.getPropertyValue('--border').trim();
        const accentColor = root.getPropertyValue('--accent-secondary').trim();

        // Destroy any pre-existing charts on these canvases first
        destroyChartById("taskStatusChart");
        destroyChartById("subjectChart");
        destroyChartById("weeklyChart");

        // TASK COMPLETION CHART
        const taskCanvas = document.getElementById("taskStatusChart");
        if (taskCanvas) {
            window.chartInstances.taskStatusChart = new Chart(taskCanvas, {
                type: "doughnut",
                data: {
                    labels: ["Completed", "Pending"],
                    datasets: [{
                        data: [taskData.completed, taskData.pending],
                        backgroundColor: [accentColor, "rgba(167, 139, 250, 0.18)"],
                        borderWidth: 0,
                        hoverOffset: 8
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: "bottom", labels: { color: textColor, padding: 20 } }
                    }
                }
            });
        }

        // SUBJECT DISTRIBUTION CHART
        const subjectCanvas = document.getElementById("subjectChart");
        if (subjectCanvas) {
            window.chartInstances.subjectChart = new Chart(subjectCanvas, {
                type: "bar",
                data: {
                    labels: subjectData.map(item => item.name),
                    datasets: [{
                        label: "Total Tasks",
                        data: subjectData.map(item => item.total),
                        backgroundColor: accentColor,
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        x: { ticks: { color: textColor }, grid: { display: false } },
                        y: {
                            beginAtZero: true,
                            ticks: { color: textColor, precision: 0 },
                            grid: { color: gridColor }
                        }
                    }
                }
            });
        }

        // WEEKLY STUDY ACTIVITY CHART
        const weeklyCanvas = document.getElementById("weeklyChart");
        if (weeklyCanvas) {
            window.chartInstances.weeklyChart = new Chart(weeklyCanvas, {
                type: "line",
                data: {
                    labels: weeklyData.map(item => item.day),
                    datasets: [{
                        label: "Study Sessions",
                        data: weeklyData.map(item => item.count),
                        borderColor: accentColor,
                        backgroundColor: accentColor + "26",
                        fill: true,
                        tension: 0.35,
                        pointRadius: 5,
                        pointBackgroundColor: accentColor
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { labels: { color: textColor } } },
                    scales: {
                        x: { ticks: { color: textColor }, grid: { display: false } },
                        y: {
                            beginAtZero: true,
                            ticks: { color: textColor, precision: 0 },
                            grid: { color: gridColor }
                        }
                    }
                }
            });
        }
    };

    if (document.getElementById("analytics-data")) {
        window.initCharts();
    }

    // ==========================================
    // FOCUS TIMER  (PRD §10)
    // ==========================================
    (function initFocusTimer() {
        const timerDisplay = document.getElementById("timer-display");
        const timerModeText = document.getElementById("timer-mode-text");
        const timerCircle = document.querySelector(".timer-circle");

        const startButton = document.getElementById("start-timer");
        const pauseButton = document.getElementById("pause-timer");
        const resetButton = document.getElementById("reset-timer");
        const focusButton = document.getElementById("focus-mode");
        const breakButton = document.getElementById("break-mode");
        const sessionCountEl = document.getElementById("session-count");

        if (!timerDisplay) {
            console.warn("Focus Timer: #timer-display not found in DOM");
            return;
        }

        console.log("Focus Timer: initialized");

        const FOCUS_SECONDS = 25 * 60;
        const BREAK_SECONDS = 5 * 60;
        const CIRCUMFERENCE = 2 * Math.PI * 85;

        let timeLeft = FOCUS_SECONDS;
        let timerInterval = null;
        let sessions = 0;
        let currentMode = "focus";

        function formatTime(seconds) {
            const m = Math.floor(seconds / 60);
            const s = seconds % 60;
            return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
        }

        function updateModeUI() {
            if (focusButton) {
                focusButton.classList.toggle("active", currentMode === "focus");
            }
            if (breakButton) {
                breakButton.classList.toggle("active", currentMode === "break");
            }
            if (timerModeText) {
                timerModeText.textContent = currentMode === "focus" ? "Focus Mode" : "Break Mode";
            }
            if (timerCircle) {
                const total = currentMode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
                const offset = CIRCUMFERENCE - (timeLeft / total) * CIRCUMFERENCE;
                timerCircle.style.strokeDashoffset = offset;
            }
        }

        function updateDisplay() {
            timerDisplay.textContent = formatTime(timeLeft);
            updateModeUI();
        }

        function stopTimer() {
            if (timerInterval) {
                clearInterval(timerInterval);
                timerInterval = null;
            }
        }

        function startTimer() {
            if (timerInterval) return;
            timerInterval = setInterval(() => {
                if (timeLeft > 0) {
                    timeLeft--;
                    updateDisplay();
                } else {
                    stopTimer();
                    if (currentMode === "focus") {
                        sessions++;
                        if (sessionCountEl) sessionCountEl.textContent = sessions;
                        alert("Focus session completed! Time for a break.");
                    } else {
                        alert("Break completed! Ready to focus again?");
                    }
                }
            }, 1000);
        }

        function pauseTimer() {
            stopTimer();
        }

        function resetTimer() {
            stopTimer();
            timeLeft = currentMode === "focus" ? FOCUS_SECONDS : BREAK_SECONDS;
            updateDisplay();
        }

        function setFocusMode() {
            stopTimer();
            currentMode = "focus";
            timeLeft = FOCUS_SECONDS;
            updateDisplay();
        }

        function setBreakMode() {
            stopTimer();
            currentMode = "break";
            timeLeft = BREAK_SECONDS;
            updateDisplay();
        }

        if (startButton) startButton.addEventListener("click", startTimer);
        if (pauseButton) pauseButton.addEventListener("click", pauseTimer);
        if (resetButton) resetButton.addEventListener("click", resetTimer);
        if (focusButton) focusButton.addEventListener("click", setFocusMode);
        if (breakButton) breakButton.addEventListener("click", setBreakMode);

        updateDisplay();
    })();

    // ==========================================
    // AI NOTES SUMMARIZER
    // ==========================================
    const summarizeButton = document.getElementById("summarize-btn");
    const notesInput = document.getElementById("notes-input");
    const summaryResult = document.getElementById("summary-result");

    if (summarizeButton && notesInput && summaryResult) {
        summarizeButton.addEventListener("click", async function () {
            const notes = notesInput.value.trim();
            if (!notes) {
                summaryResult.textContent = "Please paste your notes first!";
                summaryResult.className = "summary-result empty";
                return;
            }

            summarizeButton.disabled = true;
            summarizeButton.classList.add("btn-loading");
            summaryResult.textContent = "Processing your notes...";
            summaryResult.className = "summary-result";

            try {
                const response = await fetch("/summarize-notes", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ notes: notes })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || "Unable to summarize notes.");
                summaryResult.innerHTML = data.summary;
                summaryResult.className = "summary-result";
            } catch (error) {
                console.error("Summarizer error:", error);
                summaryResult.textContent = "Error: " + error.message;
                summaryResult.className = "summary-result empty";
            } finally {
                summarizeButton.disabled = false;
                summarizeButton.classList.remove("btn-loading");
            }
        });
    }

    // ==========================================
    // AI QUIZ GENERATOR
    // ==========================================
    const generateQuizButton = document.getElementById("generate-quiz-btn");
    const quizInput = document.getElementById("quiz-input");
    const quizResult = document.getElementById("quiz-result");

    if (generateQuizButton && quizInput && quizResult) {
        generateQuizButton.addEventListener("click", async function () {
            const notes = quizInput.value.trim();
            if (!notes) {
                quizResult.textContent = "Please paste your notes first!";
                quizResult.className = "summary-result empty";
                return;
            }

            generateQuizButton.disabled = true;
            generateQuizButton.classList.add("btn-loading");
            quizResult.textContent = "Creating your questions...";
            quizResult.className = "summary-result";

            try {
                const response = await fetch("/generate-quiz", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ notes: notes })
                });
                const data = await response.json();
                if (!response.ok) throw new Error(data.error || "Unable to generate quiz.");

                quizResult.innerHTML = "";
                let currentQuestion = 0;
                let score = 0;

                function showQuestion() {
                    quizResult.innerHTML = "";

                    if (currentQuestion >= data.questions.length) {
                        quizResult.innerHTML = `
                            <h3>Quiz Completed! 🎉</h3>
                            <h2>Your Score: ${score}/${data.questions.length}</h2>
                            <button type="button" id="retry-quiz" class="primary-btn">
                                Try Again
                            </button>
                        `;
                        document.getElementById("retry-quiz")
                            .addEventListener("click", function () {
                                currentQuestion = 0;
                                score = 0;
                                showQuestion();
                            });
                        return;
                    }

                    const question = data.questions[currentQuestion];

                    const heading = document.createElement("h3");
                    heading.textContent = `Question ${currentQuestion + 1} of ${data.questions.length}`;
                    const questionText = document.createElement("p");
                    questionText.textContent = question.question;

                    quizResult.appendChild(heading);
                    quizResult.appendChild(questionText);

                    question.options.forEach(function (option) {
                        const button = document.createElement("button");
                        button.type = "button";
                        button.className = "quiz-option";
                        button.textContent = option;
                        button.addEventListener("click", function () {
                            quizResult.querySelectorAll(".quiz-option").forEach(opt => {
                                opt.classList.remove("selected");
                            });
                            button.classList.add("selected");
                            if (option === question.answer) score++;
                            setTimeout(function () {
                                currentQuestion++;
                                showQuestion();
                            }, 400);
                        });
                        quizResult.appendChild(button);
                    });
                }

                showQuestion();
            } catch (error) {
                quizResult.textContent = "Error: " + error.message;
                quizResult.className = "summary-result empty";
            } finally {
                generateQuizButton.disabled = false;
                generateQuizButton.classList.remove("btn-loading");
            }
        });
    }

    // ==========================================
    // SETTINGS & PERSONALISATION MODULE
    // ==========================================
    (function initSettings() {
        const DEFAULT_SETTINGS = {
            profile: {
                displayName: "Student",
                bio: "",
                email: "student@example.com"
            },
            appearance: {
                theme: "dark",
                accent: "purple"
            },
            study: {
                dailyGoal: 3,
                focusDuration: 25,
                breakDuration: 5,
                studyStyle: "pomodoro",
                weeklyGoal: 20
            },
            notifications: {
                session: true,
                deadline: true,
                daily: false,
                weekly: false
            }
        };

        const ACCENT_COLOURS = {
            purple: { dark: { primary: "#8B5CF6", secondary: "#22D3EE" }, light: { primary: "#7C3AED", secondary: "#0891B2" } },
            cyan:   { dark: { primary: "#22D3EE", secondary: "#8B5CF6" }, light: { primary: "#0891B2", secondary: "#7C3AED" } },
            violet: { dark: { primary: "#A78BFA", secondary: "#8B5CF6" }, light: { primary: "#A78BFA", secondary: "#0891B2" } },
            ocean:  { dark: { primary: "#0891B2", secondary: "#22D3EE" }, light: { primary: "#0891B2", secondary: "#7C3AED" } }
        };

        // DOM element references
        const el = {
            welcomeName: document.getElementById("welcome-name"),
            displayName: document.getElementById("display-name"),
            userBio: document.getElementById("user-bio"),
            userEmail: document.getElementById("user-email"),
            avatarPreview: document.getElementById("avatar-preview"),
            themeOptions: document.querySelectorAll(".theme-option"),
            accentOptions: document.querySelectorAll(".accent-option"),
            dailyGoal: document.getElementById("daily-goal"),
            weeklyGoal: document.getElementById("weekly-goal"),
            notifySession: document.getElementById("notify-session"),
            notifyDeadline: document.getElementById("notify-deadline"),
            notifyDaily: document.getElementById("notify-daily"),
            notifyWeekly: document.getElementById("notify-weekly"),
            saveProfile: document.getElementById("save-profile"),
            resetProfile: document.getElementById("reset-profile"),
            saveSettings: document.getElementById("save-settings"),
            resetSettings: document.getElementById("reset-settings"),
            feedback: document.getElementById("settings-feedback")
        };

        let settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));

        function mergeDefaults(saved, defaults) {
            const result = JSON.parse(JSON.stringify(defaults));
            for (const key of Object.keys(defaults)) {
                if (saved[key] && typeof saved[key] === "object") {
                    result[key] = { ...defaults[key], ...saved[key] };
                }
            }
            return result;
        }

        function loadSettings() {
            const raw = localStorage.getItem("studypilot-settings");
            if (raw) {
                try {
                    settings = mergeDefaults(JSON.parse(raw), DEFAULT_SETTINGS);
                } catch (e) {
                    console.warn("Failed to load settings", e);
                }
            }
            applySettings();
        }

        function applySettings() {
            // Profile
            if (el.welcomeName) el.welcomeName.textContent = settings.profile.displayName || "Student";
            if (el.displayName) el.displayName.value = settings.profile.displayName;
            if (el.userBio) el.userBio.value = settings.profile.bio;
            if (el.userEmail) el.userEmail.value = settings.profile.email;
            if (el.avatarPreview) {
                el.avatarPreview.textContent = getInitials(settings.profile.displayName);
            }

            // Theme
            const theme = settings.appearance.theme;
            document.documentElement.setAttribute("data-theme", theme);
            const topbarToggle = document.getElementById("theme-toggle");
            if (topbarToggle) {
                topbarToggle.innerHTML = theme === "light"
                    ? '<i data-lucide="sun" class="theme-icon-light"></i>'
                    : '<i data-lucide="moon" class="theme-icon-dark"></i>';
            }
            if (typeof lucide !== "undefined") lucide.createIcons();

            if (el.themeOptions) {
                el.themeOptions.forEach(btn => {
                    btn.classList.toggle("active", btn.dataset.theme === theme);
                });
            }

            // Accent colour
            applyAccent(settings.appearance.accent, theme);
            if (el.accentOptions) {
                el.accentOptions.forEach(btn => {
                    btn.classList.toggle("active", btn.dataset.accent === settings.appearance.accent);
                });
            }

            // Study preferences
            if (el.dailyGoal) el.dailyGoal.value = settings.study.dailyGoal;
            if (el.weeklyGoal) el.weeklyGoal.value = settings.study.weeklyGoal;

            setActiveOptionGroup("focus-duration-group", "duration-option", String(settings.study.focusDuration));
            setActiveOptionGroup("break-duration-group", "break-option", String(settings.study.breakDuration));
            setActiveOptionGroup("study-style-group", "style-option", settings.study.studyStyle);

            // Notifications
            if (el.notifySession) el.notifySession.checked = settings.notifications.session;
            if (el.notifyDeadline) el.notifyDeadline.checked = settings.notifications.deadline;
            if (el.notifyDaily) el.notifyDaily.checked = settings.notifications.daily;
            if (el.notifyWeekly) el.notifyWeekly.checked = settings.notifications.weekly;
        }

        function getInitials(name) {
            if (!name) return "S";
            return name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
        }

        function applyAccent(accent, theme) {
            const colours = ACCENT_COLOURS[accent];
            if (!colours || !colours[theme]) return;
            document.documentElement.style.setProperty("--accent-primary", colours[theme].primary);
            document.documentElement.style.setProperty("--accent-secondary", colours[theme].secondary);
        }

        function setActiveOptionGroup(containerId, optionClass, value) {
            const container = document.getElementById(containerId);
            if (!container) return;
            container.querySelectorAll("." + optionClass).forEach(btn => {
                btn.classList.toggle("active", btn.dataset.value === value);
            });
        }

        function saveSettings() {
            if (el.displayName) settings.profile.displayName = el.displayName.value.trim() || "Student";
            if (el.userBio) settings.profile.bio = el.userBio.value.trim();
            if (el.userEmail) settings.profile.email = el.userEmail.value.trim();

            settings.appearance.theme = document.documentElement.getAttribute("data-theme");

            const activeAccent = document.querySelector(".accent-option.active");
            if (activeAccent) settings.appearance.accent = activeAccent.dataset.accent;

            settings.study.dailyGoal = parseInt(el.dailyGoal?.value) || 3;
            settings.study.weeklyGoal = parseInt(el.weeklyGoal?.value) || 20;

            const activeFocus = document.querySelector("#focus-duration-group .duration-option.active");
            if (activeFocus) settings.study.focusDuration = parseInt(activeFocus.dataset.value);

            const activeBreak = document.querySelector("#break-duration-group .break-option.active");
            if (activeBreak) settings.study.breakDuration = parseInt(activeBreak.dataset.value);

            const activeStyle = document.querySelector("#study-style-group .style-option.active");
            if (activeStyle) settings.study.studyStyle = activeStyle.dataset.value;

            settings.notifications.session = el.notifySession ? el.notifySession.checked : true;
            settings.notifications.deadline = el.notifyDeadline ? el.notifyDeadline.checked : true;
            settings.notifications.daily = el.notifyDaily ? el.notifyDaily.checked : false;
            settings.notifications.weekly = el.notifyWeekly ? el.notifyWeekly.checked : false;

            localStorage.setItem("studypilot-settings", JSON.stringify(settings));
            showFeedback("Settings saved successfully!", "success");
        }

        function resetSettings() {
            if (!confirm("Reset all settings to defaults? This cannot be undone.")) return;
            settings = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
            localStorage.setItem("studypilot-settings", JSON.stringify(settings));
            applySettings();
            showFeedback("Settings reset to defaults.", "success");
        }

        function showFeedback(message, type) {
            if (!el.feedback) return;
            el.feedback.textContent = message;
            el.feedback.className = `settings-feedback show ${type}`;
            setTimeout(() => {
                el.feedback.classList.remove("show");
            }, 3000);
        }

        // Event listeners
        if (el.displayName) {
            el.displayName.addEventListener("input", () => {
                const name = el.displayName.value.trim() || "Student";
                if (el.avatarPreview) {
                    el.avatarPreview.textContent = getInitials(name);
                }
                if (el.welcomeName) {
                    el.welcomeName.textContent = name;
                }
            });
        }

        if (el.themeOptions) {
            el.themeOptions.forEach(btn => {
                btn.addEventListener("click", () => {
                    const theme = btn.dataset.theme;
                    settings.appearance.theme = theme;
                    document.documentElement.setAttribute("data-theme", theme);
                    const topbarToggle = document.getElementById("theme-toggle");
                    if (topbarToggle) {
                        topbarToggle.innerHTML = theme === "light"
                            ? '<i data-lucide="sun" class="theme-icon-light"></i>'
                            : '<i data-lucide="moon" class="theme-icon-dark"></i>';
                    }
                    if (typeof lucide !== "undefined") lucide.createIcons();
                    applyAccent(settings.appearance.accent, theme);
                    el.themeOptions.forEach(b => b.classList.toggle("active", b === btn));
                    if (typeof window.initCharts === "function") {
                        window.initCharts();
                    }
                });
            });
        }

        if (el.accentOptions) {
            el.accentOptions.forEach(btn => {
                btn.addEventListener("click", () => {
                    const accent = btn.dataset.accent;
                    settings.appearance.accent = accent;
                    const theme = document.documentElement.getAttribute("data-theme");
                    applyAccent(accent, theme);
                    el.accentOptions.forEach(b => b.classList.toggle("active", b === btn));
                    if (typeof window.initCharts === "function") {
                        window.initCharts();
                    }
                });
            });
        }

        function setupSelectGroup(containerId) {
            const container = document.getElementById(containerId);
            if (!container) return;
            container.querySelectorAll("button").forEach(btn => {
                btn.addEventListener("click", () => {
                    container.querySelectorAll("button").forEach(b => b.classList.remove("active"));
                    btn.classList.add("active");
                });
            });
        }
        setupSelectGroup("focus-duration-group");
        setupSelectGroup("break-duration-group");
        setupSelectGroup("study-style-group");

        if (el.saveProfile) {
            el.saveProfile.addEventListener("click", saveSettings);
        }

        if (el.resetProfile) {
            el.resetProfile.addEventListener("click", resetSettings);
        }

        if (el.saveSettings) {
            el.saveSettings.addEventListener("click", saveSettings);
        }

        if (el.resetSettings) {
            el.resetSettings.addEventListener("click", resetSettings);
        }

        loadSettings();
    })();

});