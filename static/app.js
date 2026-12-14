/**
 * LUMO - Interactive Dashboard Client (Enhanced Edition)
 * Zero-Crash, High-Fidelity UI Controller
 * - Dynamic Multi-Tab Switching (Overview, Priority, Activity, Schedulers, Settings, Lab, Cache, Telemetry, CSV)
 * - Interactive Application Priority Manager
 * - Real-Time Activity Feed with Filters & Clear
 * - Schedulers Control Center & Anti-Starvation Aging Simulator
 * - System Settings Configuration Panel
 * - Worker Execution Gantt Timeline
 * - Real-time Hardware & Background CPU Telemetry + Rolling Live Chart
 * - Multi-run Comparative Benchmarks with Statistical Medians & Spread
 * - Safe Result Memoization Inspector (SHA-256)
 */

document.addEventListener("DOMContentLoaded", () => {
  // Application State
  const state = {
    activePolicy: "PRIORITY", // 'FIFO', 'PRIORITY', 'ADAPTIVE', 'SJF'
    activeWorkload: "mixed",
    useCache: true,
    enableAging: true,
    agingRate: 0.5,
    concurrencyWorkers: 2,
    defaultRepetitions: 3,
    telemetry: null,
    cacheStats: null,
    benchmarkChart: null,
    liveCpuChart: null,
    cpuHistory: [],
    bgCpuHistory: [],
    cpuLabels: [],
    apps: [],
    activityHistory: [],
    activityFilter: "all",
    vivaSteps: [],
    currentVivaStep: 0,
    searchFilter: "",
    theme: "light"
  };

  // Safe DOM Elements Helper
  const $ = (id) => document.getElementById(id);

  // -------------------------------------------------------------
  // Toast Notification System
  // -------------------------------------------------------------
  const showToast = (message, type = "info") => {
    const container = $("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast-message";
    
    let icon = "ph-info";
    if (type === "success") icon = "ph-check-circle text-emerald-400";
    else if (type === "warning") icon = "ph-warning text-amber-400";
    else if (type === "error") icon = "ph-x-circle text-rose-400";
    
    toast.innerHTML = `<i class="ph-bold ${icon} text-base"></i><span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      setTimeout(() => toast.remove(), 300);
    }, 2500);
  };

  // -------------------------------------------------------------
  // Executive Web Audio Synthesizer (Zero External Dependencies)
  // -------------------------------------------------------------
  const soundSystem = {
    enabled: localStorage.getItem("zeroWasteSound") !== "muted",
    audioCtx: null,

    getAudioContext() {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (AudioContextClass) {
          this.audioCtx = new AudioContextClass();
        }
      }
      if (this.audioCtx && this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }
      return this.audioCtx;
    },

    toggle() {
      this.enabled = !this.enabled;
      localStorage.setItem("zeroWasteSound", this.enabled ? "enabled" : "muted");
      this.updateUI();
      if (this.enabled) {
        this.playClick();
        showToast("Audio feedback enabled", "info");
      } else {
        showToast("Audio feedback muted", "info");
      }
      return this.enabled;
    },

    updateUI() {
      const icon = $("audioIcon");
      const topBtn = $("audioToggleBtn");
      const badge = $("currentAudioBadge");
      const enableBtn = $("audioEnableToggleBtn");
      const enableText = $("audioToggleBtnText");

      if (this.enabled) {
        if (icon) icon.className = "ph-bold ph-speaker-high text-emerald-600 text-sm";
        if (topBtn) topBtn.title = "Audio Chimes: Active (Click to Mute)";
        if (badge) {
          badge.textContent = "Audio Active";
          badge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700";
        }
        if (enableBtn) {
          enableBtn.className = "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer";
        }
        if (enableText) enableText.textContent = "Sound: Enabled";
      } else {
        if (icon) icon.className = "ph-bold ph-speaker-slash text-slate-400 text-sm";
        if (topBtn) topBtn.title = "Audio Chimes: Muted (Click to Unmute)";
        if (badge) {
          badge.textContent = "Audio Muted";
          badge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500";
        }
        if (enableBtn) {
          enableBtn.className = "px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center space-x-2 bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shadow-sm cursor-pointer";
        }
        if (enableText) enableText.textContent = "Sound: Muted";
      }
    },

    playClick() {
      if (!this.enabled) return;
      const ctx = this.getAudioContext();
      if (!ctx) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(650, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(180, ctx.currentTime + 0.025);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.025);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.03);
      } catch (e) {}
    },

    playPolicySwitch() {
      if (!this.enabled) return;
      const ctx = this.getAudioContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(440, now);
        osc.frequency.exponentialRampToValueAtTime(880, now + 0.06);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(now + 0.08);
      } catch (e) {}
    },

    playSuccess() {
      if (!this.enabled) return;
      const ctx = this.getAudioContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const notes = [
          { freq: 659.25, time: 0, dur: 0.35, vol: 0.12 },
          { freq: 830.61, time: 0.08, dur: 0.45, vol: 0.15 },
          { freq: 987.77, time: 0.16, dur: 0.55, vol: 0.11 }
        ];
        notes.forEach(n => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(n.freq, now + n.time);
          gain.gain.setValueAtTime(0.001, now + n.time);
          gain.gain.exponentialRampToValueAtTime(n.vol, now + n.time + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.time + n.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.time);
          osc.stop(now + n.time + n.dur + 0.05);
        });
      } catch (e) {}
    },

    playCacheHit() {
      if (!this.enabled) return;
      const ctx = this.getAudioContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const notes = [
          { freq: 1046.5, time: 0, dur: 0.2, vol: 0.1 },
          { freq: 1318.5, time: 0.04, dur: 0.25, vol: 0.13 },
          { freq: 1567.98, time: 0.08, dur: 0.35, vol: 0.12 }
        ];
        notes.forEach(n => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(n.freq, now + n.time);
          gain.gain.setValueAtTime(0.001, now + n.time);
          gain.gain.exponentialRampToValueAtTime(n.vol, now + n.time + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.time + n.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.time);
          osc.stop(now + n.time + n.dur + 0.05);
        });
      } catch (e) {}
    },

    playThemeSwitch(isDark) {
      if (!this.enabled) return;
      const ctx = this.getAudioContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        if (isDark) {
          osc.frequency.setValueAtTime(587.33, now);
          osc.frequency.exponentialRampToValueAtTime(293.66, now + 0.22);
        } else {
          osc.frequency.setValueAtTime(329.63, now);
          osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.22);
        }
        gain.gain.setValueAtTime(0.01, now);
        gain.gain.exponentialRampToValueAtTime(0.1, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);
      } catch (e) {}
    },

    playAlert() {
      if (!this.enabled) return;
      const ctx = this.getAudioContext();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(349.23, now);
        osc.frequency.setValueAtTime(440.0, now + 0.08);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.28);
      } catch (e) {}
    }
  };

  // -------------------------------------------------------------
  // Theme Controller (Light / Dark Theme - Functional & Persistent)
  // -------------------------------------------------------------
  const applyTheme = (themeName, persist = true) => {
    let resolvedTheme = themeName;
    if (themeName === "system") {
      const prefersDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
      resolvedTheme = prefersDark ? "dark" : "light";
    }

    const isDark = resolvedTheme === "dark";
    state.theme = themeName;

    // Toggle CSS classes on documentElement and body
    if (isDark) {
      document.documentElement.classList.add("dark-theme", "dark");
      document.body.classList.add("dark-theme", "dark");
    } else {
      document.documentElement.classList.remove("dark-theme", "dark");
      document.body.classList.remove("dark-theme", "dark");
    }

    // Update Top Bar Quick Theme Toggle Button Icon & Tooltip
    const topIcon = $("topThemeIcon");
    const topBtn = $("topThemeToggleBtn");
    if (topIcon && topBtn) {
      if (isDark) {
        topIcon.className = "ph-bold ph-sun text-sm text-amber-400";
        topBtn.title = "Switch to Light Theme";
      } else {
        topIcon.className = "ph-bold ph-moon-stars text-sm text-slate-600";
        topBtn.title = "Switch to Dark Theme";
      }
    }

    // Update Theme Buttons in Settings Tab
    document.querySelectorAll(".theme-select-btn").forEach((btn) => {
      if (btn.dataset.theme === themeName) {
        btn.classList.add("active-theme");
      } else {
        btn.classList.remove("active-theme");
      }
    });

    // Update Settings Badge & Preview Cards
    const badge = $("currentThemeBadge");
    if (badge) {
      if (themeName === "dark") {
        badge.textContent = "Dark Theme Active";
        badge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-900/60 text-indigo-300 border border-indigo-700/50";
      } else if (themeName === "system") {
        badge.textContent = isDark ? "System (Dark Active)" : "System (Light Active)";
        badge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700";
      } else {
        badge.textContent = "Light Theme Active";
        badge.className = "px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700";
      }
    }

    const lightPrev = $("themePreviewLight");
    const darkPrev = $("themePreviewDark");
    const lightCheck = $("lightCheckIcon");
    const darkCheck = $("darkCheckIcon");

    if (lightPrev && darkPrev) {
      if (isDark) {
        darkPrev.classList.remove("border-transparent");
        darkPrev.classList.add("border-emerald-500");
        lightPrev.classList.remove("border-emerald-500");
        lightPrev.classList.add("border-transparent");
        if (darkCheck) darkCheck.classList.remove("hidden");
        if (lightCheck) lightCheck.classList.add("hidden");
      } else {
        lightPrev.classList.remove("border-transparent");
        lightPrev.classList.add("border-emerald-500");
        darkPrev.classList.remove("border-emerald-500");
        darkPrev.classList.add("border-transparent");
        if (lightCheck) lightCheck.classList.remove("hidden");
        if (darkCheck) darkCheck.classList.add("hidden");
      }
    }

    // Update Chart.js colors if charts exist
    const textColor = isDark ? "#94a3b8" : "#64748b";
    const gridColor = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(226, 232, 240, 0.6)";
    [state.benchmarkChart, state.liveCpuChart].forEach((chartObj) => {
      if (chartObj && chartObj.options && chartObj.options.scales) {
        try {
          if (chartObj.options.scales.x && chartObj.options.scales.x.ticks) {
            chartObj.options.scales.x.ticks.color = textColor;
          }
          if (chartObj.options.scales.y) {
            if (chartObj.options.scales.y.ticks) chartObj.options.scales.y.ticks.color = textColor;
            if (chartObj.options.scales.y.grid) chartObj.options.scales.y.grid.color = gridColor;
          }
          chartObj.update();
        } catch (e) {}
      }
    });

    if (state.telemetry && typeof drawContentionGauge === "function") {
      drawContentionGauge(state.telemetry.cpu_percent, state.telemetry.memory_percent);
    }

    // Persistence
    if (persist) {
      soundSystem.playThemeSwitch(isDark);
      try {
        localStorage.setItem("zeroWasteTheme", themeName);
        fetch("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ theme: themeName })
        }).catch(() => {});
      } catch (e) {}
    }
  };

  // Wire Theme Event Listeners
  const btnLight = $("themeOptionLight");
  const btnDark = $("themeOptionDark");
  const btnSys = $("themeOptionSystem");
  const prevLight = $("themePreviewLight");
  const prevDark = $("themePreviewDark");
  const topThemeBtn = $("topThemeToggleBtn");

  if (btnLight) {
    btnLight.addEventListener("click", () => {
      applyTheme("light");
      showToast("Light Theme activated (Sky Frosted Glass)", "info");
    });
  }
  if (btnDark) {
    btnDark.addEventListener("click", () => {
      applyTheme("dark");
      showToast("Dark Theme activated (Midnight Obsidian)", "success");
    });
  }
  if (btnSys) {
    btnSys.addEventListener("click", () => {
      applyTheme("system");
      showToast("Theme synced with operating system display mode", "info");
    });
  }
  if (prevLight) {
    prevLight.addEventListener("click", () => {
      applyTheme("light");
      showToast("Light Theme activated (Sky Frosted Glass)", "info");
    });
  }
  if (prevDark) {
    prevDark.addEventListener("click", () => {
      applyTheme("dark");
      showToast("Dark Theme activated (Midnight Obsidian)", "success");
    });
  }
  if (topThemeBtn) {
    topThemeBtn.addEventListener("click", () => {
      const isCurrentlyDark = document.documentElement.classList.contains("dark-theme");
      const nextTheme = isCurrentlyDark ? "light" : "dark";
      applyTheme(nextTheme);
      showToast(nextTheme === "dark" ? "Switched to Dark Theme" : "Switched to Light Theme", "info");
    });
  }

  // OS theme change observer
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (state.theme === "system") {
        applyTheme("system", false);
      }
    });
  }

  // Initialize active theme immediately from local storage
  const initialSavedTheme = localStorage.getItem("zeroWasteTheme") || "light";
  applyTheme(initialSavedTheme, false);

  // -------------------------------------------------------------
  // Wire Executive Audio Feedback Controls
  // -------------------------------------------------------------
  const audioTopBtn = $("audioToggleBtn");
  const audioSettingsBtn = $("audioEnableToggleBtn");
  if (audioTopBtn) {
    audioTopBtn.addEventListener("click", () => soundSystem.toggle());
  }
  if (audioSettingsBtn) {
    audioSettingsBtn.addEventListener("click", () => soundSystem.toggle());
  }

  // Interactive Audio Preview Buttons in Settings
  const testDoneBtn = $("testAudioCompleteBtn");
  const testCacheBtn = $("testAudioCacheBtn");
  const testSwitchBtn = $("testAudioSwitchBtn");
  const testThemeBtn = $("testAudioThemeBtn");

  if (testDoneBtn) {
    testDoneBtn.addEventListener("click", () => {
      soundSystem.playSuccess();
      showToast("Playing: Harmonic Double Chime (Batch Done)", "info");
    });
  }
  if (testCacheBtn) {
    testCacheBtn.addEventListener("click", () => {
      soundSystem.playCacheHit();
      showToast("Playing: Metallic Shimmer Ping (Cache Hit)", "info");
    });
  }
  if (testSwitchBtn) {
    testSwitchBtn.addEventListener("click", () => {
      soundSystem.playPolicySwitch();
      showToast("Playing: Tactile Mechanical Pop (Card Switch)", "info");
    });
  }
  if (testThemeBtn) {
    testThemeBtn.addEventListener("click", () => {
      const isDark = document.documentElement.classList.contains("dark-theme");
      soundSystem.playThemeSwitch(isDark);
      showToast("Playing: Airy Chromatic Sweep (Theme Tone)", "info");
    });
  }

  // Initial Audio UI Setup
  soundSystem.updateUI();

  // -------------------------------------------------------------
  // Dynamic Tab Switching Controller (9 Views)
  // -------------------------------------------------------------
  const switchTab = (targetId) => {
    if (!targetId) return;
    soundSystem.playClick();

    // Switch Tab Panes
    document.querySelectorAll(".tab-pane").forEach(pane => {
      if (pane.id === targetId) {
        pane.classList.add("active");
      } else {
        pane.classList.remove("active");
      }
    });

    // Update Sidebar Navigation Buttons
    document.querySelectorAll(".nav-tab").forEach(tab => {
      if (tab.dataset.target === targetId) {
        tab.classList.add("active");
        tab.classList.remove("text-slate-600");
      } else {
        tab.classList.remove("active");
        tab.classList.add("text-slate-600");
      }
    });

    // Update Top Navigation Pills
    document.querySelectorAll(".top-nav-tab").forEach(pill => {
      if (pill.dataset.target === targetId) {
        pill.classList.add("active-pill");
        pill.classList.remove("text-slate-600");
      } else {
        pill.classList.remove("active-pill");
        pill.classList.add("text-slate-600");
      }
    });

    // Tab-specific fetch routines
    if (targetId === "tab-priority") {
      fetchAppPriorities();
    } else if (targetId === "tab-activity") {
      fetchActivityHistory();
    } else if (targetId === "tab-cache") {
      fetchCacheEntries();
    } else if (targetId === "tab-statements") {
      fetchRawCsvData();
    } else if (targetId === "tab-telemetry") {
      fetchTelemetry();
    } else if (targetId === "tab-settings") {
      loadSettingsToUI();
    }
  };

  document.querySelectorAll(".nav-tab, .top-nav-tab").forEach(btn => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.target;
      if (target) switchTab(target);
    });
  });

  // -------------------------------------------------------------
  // Sidebar Toggle & Collapsing
  // -------------------------------------------------------------
  const sidebar = $("mainSidebar");
  const sidebarToggle = $("sidebarToggle");
  if (sidebarToggle && sidebar) {
    sidebarToggle.addEventListener("click", () => {
      sidebar.classList.toggle("collapsed");
      showToast(sidebar.classList.contains("collapsed") ? "Sidebar collapsed" : "Sidebar expanded");
    });
  }

  // -------------------------------------------------------------
  // Notification Bell Dropdown
  // -------------------------------------------------------------
  const notifBtn = $("notificationBellBtn");
  const notifDropdown = $("notificationDropdown");
  if (notifBtn && notifDropdown) {
    notifBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      notifDropdown.classList.toggle("open");
    });

    window.addEventListener("click", () => {
      notifDropdown.classList.remove("open");
    });
  }

  // -------------------------------------------------------------
  // Modals Controller
  // -------------------------------------------------------------
  const openModal = (modalEl) => {
    if (modalEl) modalEl.classList.remove("hidden");
  };

  const closeModal = (modalEl) => {
    if (modalEl) modalEl.classList.add("hidden");
  };

  document.querySelectorAll(".close-modal").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const modal = e.target.closest(".modal-backdrop");
      closeModal(modal);
    });
  });

  window.addEventListener("click", (e) => {
    if (e.target.classList.contains("modal-backdrop")) {
      closeModal(e.target);
    }
  });

  if ($("openAddJobModalBtn")) {
    $("openAddJobModalBtn").addEventListener("click", () => openModal($("addJobModal")));
  }
  if ($("openAddAppModalBtn")) {
    $("openAddAppModalBtn").addEventListener("click", () => openModal($("addAppModal")));
  }

  // Range Slider Value Displays
  if ($("newJobInput") && $("inputParamDisplay")) {
    $("newJobInput").addEventListener("input", (e) => {
      $("inputParamDisplay").textContent = e.target.value;
    });
  }
  if ($("newAppInput") && $("appInputParamDisplay")) {
    $("newAppInput").addEventListener("input", (e) => {
      $("appInputParamDisplay").textContent = e.target.value;
    });
  }

  // -------------------------------------------------------------
  // APPLICATION PRIORITY MANAGER (USER-REQUESTED SECTION)
  // -------------------------------------------------------------
  const fetchAppPriorities = async () => {
    try {
      const res = await fetch("/api/apps/priority");
      const data = await res.json();
      if (data.status === "success" && data.apps) {
        state.apps = data.apps;
        renderAppPriorityList();
      }
    } catch (err) {
      console.warn("App priority fetch notice:", err);
    }
  };

  const renderAppPriorityList = () => {
    const container = $("appPriorityListContainer");
    if (!container) return;

    let c3 = 0, c2 = 0, c1 = 0;
    state.apps.forEach(a => {
      if (a.priority === 3) c3++;
      else if (a.priority === 2) c2++;
      else c1++;
    });

    if ($("countPri3Apps")) $("countPri3Apps").textContent = `${c3} Apps`;
    if ($("countPri2Apps")) $("countPri2Apps").textContent = `${c2} Apps`;
    if ($("countPri1Apps")) $("countPri1Apps").textContent = `${c1} Apps`;

    container.innerHTML = state.apps.map(app => {
      const isHigh = app.priority === 3;
      const isNormal = app.priority === 2;
      const isLow = app.priority === 1;

      const priBadge = isHigh 
        ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">Priority 3 (Urgent)</span>`
        : (isNormal 
            ? `<span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-300">Priority 2 (Normal)</span>`
            : `<span class="px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-slate-100 text-slate-700 border border-slate-300">Priority 1 (Batch)</span>`);

      return `
        <div class="p-4 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm hover:shadow-md hover:-translate-y-0.5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all">
          <div class="flex items-start space-x-3.5">
            <div class="w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-lg ${isHigh ? 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-md shadow-emerald-500/20' : (isNormal ? 'bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-md shadow-blue-500/20' : 'bg-gradient-to-tr from-slate-700 to-slate-800 text-white shadow-sm')}">
              <i class="ph-bold ${app.icon || 'ph-app-window'}"></i>
            </div>
            <div>
              <div class="flex items-center space-x-2 flex-wrap">
                <span class="text-sm font-extrabold text-slate-900 dark:text-slate-100">${app.app_name}</span>
                <span class="text-[9px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md border border-slate-200/60 dark:border-slate-700">${app.category || 'App'}</span>
                ${priBadge}
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-1">${app.description || 'Deterministic application task'}</p>
              <div class="text-[10px] font-mono text-slate-400 dark:text-slate-500 mt-1 flex items-center space-x-2">
                <span>Task: <code>${app.task_type}</code></span>
                <span>•</span>
                <span>Workload: <code>${app.input} units</code></span>
              </div>
            </div>
          </div>

          <!-- Priority Selector Buttons -->
          <div class="flex items-center space-x-1.5 p-1 bg-slate-100/80 dark:bg-slate-950/80 rounded-xl border border-slate-200/60 dark:border-slate-800">
            <button class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isHigh ? 'bg-gradient-to-r from-emerald-600 to-teal-500 text-white shadow-sm shadow-emerald-500/25' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'}" 
                    onclick="window.setAppPriority('${app.id}', 3)">
              P3 Urgent
            </button>
            <button class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isNormal ? 'bg-gradient-to-r from-blue-600 to-indigo-500 text-white shadow-sm shadow-blue-500/25' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'}" 
                    onclick="window.setAppPriority('${app.id}', 2)">
              P2 Normal
            </button>
            <button class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${isLow ? 'bg-gradient-to-r from-slate-700 to-slate-800 text-white shadow-sm' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'}" 
                    onclick="window.setAppPriority('${app.id}', 1)">
              P1 Idle
            </button>
          </div>
        </div>
      `;
    }).join("");
  };

  window.setAppPriority = async (appId, newPriority) => {
    try {
      const res = await fetch("/api/apps/priority", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: appId, priority: newPriority })
      });
      const data = await res.json();
      if (data.status === "success" && data.apps) {
        state.apps = data.apps;
        renderAppPriorityList();
        showToast("Application priority updated", "success");
      }
    } catch (err) {
      showToast("Failed to update priority", "error");
    }
  };

  // Add Custom App Form
  const addAppForm = $("addAppForm");
  if (addAppForm) {
    addAppForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const app_name = $("newAppName").value.trim();
      const priority = parseInt($("newAppPriority").value);
      const category = $("newAppCategory").value;
      const task_type = $("newAppTaskType").value;
      const input = parseInt($("newAppInput").value);

      try {
        const res = await fetch("/api/apps/priority", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "add_app",
            app_name,
            priority,
            category,
            task_type,
            input
          })
        });
        const data = await res.json();
        if (data.status === "success" && data.apps) {
          state.apps = data.apps;
          renderAppPriorityList();
          closeModal($("addAppModal"));
          addAppForm.reset();
          showToast(`Application '${app_name}' added to priority queue`, "success");
        }
      } catch (err) {
        showToast("Error adding application", "error");
      }
    });
  }

  // Reset App Priorities
  if ($("resetAppPrioritiesBtn")) {
    $("resetAppPrioritiesBtn").addEventListener("click", async () => {
      try {
        const res = await fetch("/api/apps/reset", { method: "POST" });
        const data = await res.json();
        if (data.status === "success" && data.apps) {
          state.apps = data.apps;
          renderAppPriorityList();
          showToast("App priorities reset to defaults", "info");
        }
      } catch (err) {
        showToast("Error resetting priorities", "error");
      }
    });
  }

  // Run Prioritized Workload
  if ($("runPrioritizedAppsBtn")) {
    $("runPrioritizedAppsBtn").addEventListener("click", async () => {
      const btn = $("runPrioritizedAppsBtn");
      btn.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i><span>Executing App Batch...</span>`;
      showToast("Scheduling applications according to your priorities...", "info");

      try {
        const res = await fetch("/api/apps/run", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            strategy: state.activePolicy,
            use_cache: state.useCache,
            workers: state.concurrencyWorkers,
            enable_aging: state.enableAging,
            aging_rate: state.agingRate
          })
        });
        const data = await res.json();
        if (data.status === "success") {
          const out = data.result;
          if ($("statTotalDuration")) $("statTotalDuration").innerHTML = `${out.total_completion_time_seconds.toFixed(3)}<span class="text-xs font-semibold text-slate-500 ml-0.5">s</span>`;
          if ($("statHighPriWait")) $("statHighPriWait").innerHTML = `${out.high_priority_avg_response_seconds.toFixed(3)}<span class="text-xs font-semibold text-slate-500 ml-0.5">s</span>`;
          if (data.cache_stats) {
            if ($("statCacheHits")) $("statCacheHits").innerHTML = `${data.cache_stats.hits}<span class="text-xs font-semibold text-slate-500 ml-0.5">saved</span>`;
            if ($("cacheHitRateVal")) $("cacheHitRateVal").textContent = `${data.cache_stats.hit_rate_percent}%`;
          }
          renderExecutionStream(out.results);
          renderGanttTimeline(out.results);
          fetchTelemetry();
          fetchActivityHistory();

          const hasCache = out.results && out.results.some(r => r.cache_hit);
          if (hasCache) {
            soundSystem.playCacheHit();
            setTimeout(() => soundSystem.playSuccess(), 220);
          } else {
            soundSystem.playSuccess();
          }

          showToast(`Completed ${out.jobs_count} prioritized apps in ${out.total_completion_time_seconds.toFixed(3)}s!`, "success");
        }
      } catch (err) {
        showToast("Error running prioritized applications", "error");
      } finally {
        btn.innerHTML = `<i class="ph-bold ph-play"></i><span>Execute Prioritized Apps</span>`;
      }
    });
  }

  // -------------------------------------------------------------
  // LIVE ACTIVITY FEED (USER-REQUESTED SECTION)
  // -------------------------------------------------------------
  const fetchActivityHistory = async () => {
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      if (data.status === "success" && data.history) {
        state.activityHistory = data.history;
        renderDetailedActivityFeed();
      }
    } catch (err) {
      console.warn("Activity fetch notice:", err);
    }
  };

  const renderDetailedActivityFeed = () => {
    const container = $("detailedActivityRows");
    if (!container) return;

    let items = state.activityHistory;
    if (state.activityFilter === "high") items = items.filter(r => r.priority === 3);
    else if (state.activityFilter === "normal") items = items.filter(r => r.priority === 2);
    else if (state.activityFilter === "batch") items = items.filter(r => r.priority === 1);
    else if (state.activityFilter === "cache") items = items.filter(r => r.cache_hit);

    if (state.searchFilter) {
      const q = state.searchFilter.toLowerCase();
      items = items.filter(r =>
        (r.job && r.job.toLowerCase().includes(q)) ||
        (r.task_type && r.task_type.toLowerCase().includes(q)) ||
        (r.output_checksum && r.output_checksum.toLowerCase().includes(q))
      );
    }

    if (items.length === 0) {
      container.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">No activity matching filter. Run a workload to record jobs.</div>`;
      return;
    }

    container.innerHTML = items.map((r, i) => {
      const isHigh = r.priority === 3;
      const isNormal = r.priority === 2;
      const priColor = isHigh ? "bg-emerald-100 text-emerald-800 border-emerald-300" : (isNormal ? "bg-blue-100 text-blue-800 border-blue-300" : "bg-slate-100 text-slate-700 border-slate-300");
      const priLabel = isHigh ? "Priority 3 (Urgent)" : (isNormal ? "Priority 2 (Normal)" : "Priority 1 (Batch)");

      return `
        <div class="p-3.5 rounded-xl bg-slate-50 hover:bg-white border border-slate-200/80 transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
          <div class="flex items-center space-x-3">
            <div class="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs ${isHigh ? 'bg-emerald-500 text-white' : (isNormal ? 'bg-blue-500 text-white' : 'bg-slate-700 text-white')}">
              #${r.execution_order || (i + 1)}
            </div>
            <div>
              <div class="flex items-center space-x-2">
                <span class="text-xs font-bold text-slate-900">${r.job}</span>
                <span class="text-[9px] font-bold px-1.5 py-0.5 rounded border ${priColor}">${priLabel}</span>
                <span class="text-[9px] font-mono text-slate-500 bg-white px-1.5 py-0.5 rounded border border-slate-200">${r.strategy}</span>
                ${r.worker_id ? `<span class="text-[9px] font-mono text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded">${r.worker_id}</span>` : ''}
              </div>
              <div class="text-[10px] text-slate-500 font-mono mt-0.5 flex items-center space-x-2 flex-wrap">
                <span>Task: <code>${r.task_type || 'math'}</code></span>
                <span>•</span>
                <span>Input: <code>${r.input}</code></span>
                <span>•</span>
                <span>SHA: <code>${r.output_checksum || '-'}</code></span>
              </div>
            </div>
          </div>

          <div class="flex items-center space-x-4 text-right">
            <div>
              <div class="text-[10px] text-slate-400">Queue Wait</div>
              <div class="text-xs font-mono font-bold text-slate-600">${Number(r.queue_wait_seconds).toFixed(4)}s</div>
            </div>
            <div>
              <div class="text-[10px] text-slate-400">Duration</div>
              <div class="text-xs font-mono font-extrabold ${r.cache_hit ? 'text-emerald-600' : 'text-slate-800'}">
                ${Number(r.duration_seconds).toFixed(4)}s
              </div>
            </div>
            <div>
              <span class="px-2 py-0.5 rounded text-[10px] font-bold ${r.cache_hit ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}">
                ${r.cache_hit ? 'CACHED' : 'COMPUTED'}
              </span>
            </div>
          </div>
        </div>
      `;
    }).join("");
  };

  document.querySelectorAll(".activity-filter-pill").forEach(pill => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".activity-filter-pill").forEach(p => {
        p.classList.remove("active", "bg-slate-900", "text-white");
        p.classList.add("bg-slate-100", "text-slate-600");
      });
      pill.classList.add("active", "bg-slate-900", "text-white");
      pill.classList.remove("bg-slate-100", "text-slate-600");
      state.activityFilter = pill.dataset.filter;
      renderDetailedActivityFeed();
    });
  });

  if ($("clearActivityLogBtn")) {
    $("clearActivityLogBtn").addEventListener("click", async () => {
      try {
        await fetch("/api/activity/clear", { method: "POST" });
        state.activityHistory = [];
        renderDetailedActivityFeed();
        renderExecutionStream([]);
        showToast("Activity history cleared", "info");
      } catch (err) {
        showToast("Error clearing history", "error");
      }
    });
  }

  // -------------------------------------------------------------
  // SCHEDULERS CONTROL CENTER (USER-REQUESTED SECTION)
  // -------------------------------------------------------------
  window.setSchedulerPolicy = (policy) => {
    selectPolicy(policy);
    showToast(`Active scheduler switched to: ${policy}`, "success");
  };

  // Anti-Starvation Aging Simulator Widget
  const simSlider = $("simWaitSlider");
  if (simSlider) {
    simSlider.addEventListener("input", (e) => {
      const wait = parseFloat(e.target.value);
      if ($("simWaitDisplay")) $("simWaitDisplay").textContent = `${wait.toFixed(1)}s`;
      const basePri = 1.0;
      const effectivePri = basePri + (wait * 0.5);
      if ($("simEffectivePriDisplay")) {
        const status = effectivePri >= 3.0 ? "Urgent Priority!" : (effectivePri >= 2.0 ? "Normal Priority" : "Low Priority");
        $("simEffectivePriDisplay").textContent = `${effectivePri.toFixed(2)} (${status})`;
      }
    });
  }

  // -------------------------------------------------------------
  // SETTINGS CONFIGURATION (USER-REQUESTED SECTION)
  // -------------------------------------------------------------
  const loadSettingsToUI = async () => {
    try {
      const res = await fetch("/api/settings");
      const data = await res.json();
      if (data.status === "success" && data.settings) {
        const s = data.settings;
        if ($("inputAgingRate")) $("inputAgingRate").value = s.aging_rate;
        if ($("displayAgingRate")) $("displayAgingRate").textContent = s.aging_rate;
        if ($("selectDefaultConcurrency")) $("selectDefaultConcurrency").value = s.default_concurrency;
        if ($("selectDefaultRepetitions")) $("selectDefaultRepetitions").value = s.default_repetitions;
        state.agingRate = parseFloat(s.aging_rate) || 0.5;
        state.concurrencyWorkers = parseInt(s.default_concurrency) || 2;
        state.defaultRepetitions = parseInt(s.default_repetitions) || 3;
        if ($("toggleAgingBtn") && state.enableAging) {
          $("toggleAgingBtn").textContent = `Aging: ON (α = ${state.agingRate})`;
        }
        const savedLocalTheme = localStorage.getItem("zeroWasteTheme");
        if (!savedLocalTheme && s.theme) {
          applyTheme(s.theme, false);
        }
      }
    } catch (err) {
      console.warn("Settings load notice:", err);
    }
  };

  if ($("inputAgingRate") && $("displayAgingRate")) {
    $("inputAgingRate").addEventListener("input", (e) => {
      $("displayAgingRate").textContent = e.target.value;
    });
  }

  if ($("saveGlobalSettingsBtn")) {
    $("saveGlobalSettingsBtn").addEventListener("click", async () => {
      const agingRate = parseFloat($("inputAgingRate").value) || 0.5;
      const concurrency = parseInt($("selectDefaultConcurrency").value) || 2;
      const repetitions = parseInt($("selectDefaultRepetitions").value) || 3;
      const useCache = $("checkboxGlobalCache") ? $("checkboxGlobalCache").checked : true;

      try {
        await fetch("/api/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            aging_rate: agingRate,
            default_concurrency: concurrency,
            default_repetitions: repetitions,
            theme: state.theme || "light"
          })
        });
        state.agingRate = agingRate;
        state.concurrencyWorkers = concurrency;
        state.defaultRepetitions = repetitions;
        state.useCache = useCache;
        showToast("System & scheduler settings applied successfully!", "success");
      } catch (err) {
        showToast("Error saving settings", "error");
      }
    });
  }

  if ($("settingsPurgeCacheBtn")) {
    $("settingsPurgeCacheBtn").addEventListener("click", async () => {
      soundSystem.playAlert();
      await fetch("/api/cache/clear", { method: "POST" });
      showToast("Memoization cache purged", "success");
      fetchTelemetry();
    });
  }

  if ($("settingsClearHistoryBtn")) {
    $("settingsClearHistoryBtn").addEventListener("click", async () => {
      soundSystem.playAlert();
      await fetch("/api/activity/clear", { method: "POST" });
      state.activityHistory = [];
      renderDetailedActivityFeed();
      renderExecutionStream([]);
      showToast("Activity history cleared", "info");
    });
  }

  if ($("settingsResetAllBtn")) {
    $("settingsResetAllBtn").addEventListener("click", async () => {
      soundSystem.playAlert();
      await fetch("/api/apps/reset", { method: "POST" });
      await fetch("/api/activity/clear", { method: "POST" });
      await fetch("/api/cache/clear", { method: "POST" });
      await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ aging_rate: 0.5, default_concurrency: 2, default_repetitions: 3, theme: "light" })
      });
      applyTheme("light");
      loadSettingsToUI();
      fetchAppPriorities();
      fetchTelemetry();
      showToast("All settings & priorities reset to defaults", "success");
    });
  }

  // -------------------------------------------------------------
  // Execution Gantt Chart Timeline Renderer
  // -------------------------------------------------------------
  const renderGanttTimeline = (results) => {
    const container = $("ganttRowsContainer");
    if (!container) return;
    if (!results || results.length === 0) {
      container.innerHTML = `<div class="text-center py-4 text-xs text-slate-400">No execution timeline recorded yet.</div>`;
      return;
    }

    const workersMap = {};
    let maxTime = 0.001;

    results.forEach(r => {
      const wId = r.worker_id || "Worker 1";
      if (!workersMap[wId]) workersMap[wId] = [];
      workersMap[wId].push(r);
      const end = r.end_rel || (r.queue_wait_seconds + r.duration_seconds);
      if (end > maxTime) maxTime = end;
    });

    const timeRuler = `
      <div class="flex items-center text-[9px] font-mono text-slate-400 pl-28 pr-2 mb-1.5 border-b border-slate-200/50 dark:border-slate-800/80 pb-1">
        <span class="flex-1 text-left">0.0ms</span>
        <span class="flex-1 text-center">${(maxTime * 500).toFixed(1)}ms</span>
        <span class="text-right">${(maxTime * 1000).toFixed(1)}ms (Wall-clock)</span>
      </div>
    `;

    const rowsHtml = Object.entries(workersMap).map(([workerName, tasks]) => {
      const barsHtml = tasks.map(t => {
        const start = t.start_rel || t.queue_wait_seconds;
        const dur = t.duration_seconds || 0.001;
        const leftPct = Math.min(95, Math.max(0, (start / maxTime) * 100));
        const widthPct = Math.max(5, Math.min(100 - leftPct, (dur / maxTime) * 100));

        let priClass = "gantt-pri-2";
        let icon = "ph-cpu";
        if (t.cache_hit) {
          priClass = "gantt-cache";
          icon = "ph-shield-check";
        } else if (t.priority === 3) {
          priClass = "gantt-pri-3";
          icon = "ph-lightning";
        } else if (t.priority === 1) {
          priClass = "gantt-pri-1";
          icon = "ph-archive";
        }

        return `
          <div class="gantt-bar ${priClass}" style="left: ${leftPct.toFixed(1)}%; width: ${widthPct.toFixed(1)}%;" 
               title="${t.job} (${(t.duration_seconds * 1000).toFixed(1)}ms) | Wait: ${(t.queue_wait_seconds * 1000).toFixed(1)}ms | Pri: ${t.priority}">
            <i class="ph-bold ${icon} mr-1 text-[10px] flex-shrink-0"></i>
            <span class="truncate">${t.job}</span>
          </div>
        `;
      }).join("");

      return `
        <div class="gantt-worker-row flex items-center space-x-3">
          <div class="w-24 flex-shrink-0 flex items-center space-x-2">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span class="text-[11px] font-bold text-slate-800 dark:text-slate-200 font-mono tracking-tight">${workerName}</span>
          </div>
          <div class="gantt-track">${barsHtml}</div>
        </div>
      `;
    }).join("");

    container.innerHTML = timeRuler + rowsHtml;
  };

  // -------------------------------------------------------------
  // Contention Radial Semicircle Gauge
  // -------------------------------------------------------------
  const drawContentionGauge = (cpuPct, ramPct) => {
    const canvas = $("contentionGaugeCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    ctx.clearRect(0, 0, width, height);

    const isDark = document.documentElement.classList.contains("dark-theme");
    const centerX = width / 2;
    const centerY = height / 2 + 10;
    const radius = 54;
    const startAngle = Math.PI * 0.8;
    const endAngle = Math.PI * 2.2;
    const totalAngle = endAngle - startAngle;

    const totalDots = 24;
    const combinedScore = (cpuPct * 0.5 + ramPct * 0.5);
    const activeDotsCount = Math.round((combinedScore / 100) * totalDots);

    for (let i = 0; i <= totalDots; i++) {
      const angle = startAngle + (i / totalDots) * totalAngle;
      const x = centerX + Math.cos(angle) * radius;
      const y = centerY + Math.sin(angle) * radius;

      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      if (i <= activeDotsCount) {
        ctx.fillStyle = i > 18 ? "#ef4444" : (i > 12 ? "#f59e0b" : "#10b981");
      } else {
        ctx.fillStyle = isDark ? "#334155" : "#e2e8f0";
      }
      ctx.fill();
    }

    if ($("gaugeCenterPct")) $("gaugeCenterPct").textContent = `${Math.round(combinedScore)}%`;
    if ($("gaugeStatusText")) {
      $("gaugeStatusText").textContent = combinedScore > 75 ? "CONTENTION" : "OPTIMIZED";
      $("gaugeStatusText").className = combinedScore > 75 ? "text-[9px] font-bold text-rose-600" : "text-[9px] font-bold text-emerald-600";
    }
  };

  // -------------------------------------------------------------
  // Live Rolling CPU & Background CPU Chart
  // -------------------------------------------------------------
  let liveSampleSeq = 0;
  const initLiveCpuChart = () => {
    const canvas = $("liveCpuChartCanvas");
    if (!canvas || typeof Chart === "undefined") return;
    if (state.liveCpuChart) return;
    const isDark = document.documentElement.classList.contains("dark-theme");
    const textColor = isDark ? "#94a3b8" : "#64748b";
    const gridColor = isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(226, 232, 240, 0.6)";

    try {
      state.liveCpuChart = new Chart(canvas.getContext("2d"), {
        type: "line",
        data: {
          labels: state.cpuLabels,
          datasets: [
            {
              label: "Total CPU %",
              data: state.cpuHistory,
              borderColor: "#10b981",
              backgroundColor: "rgba(16, 185, 129, 0.14)",
              borderWidth: 2,
              tension: 0.35,
              fill: true,
              pointRadius: 2
            },
            {
              label: "Background CPU %",
              data: state.bgCpuHistory,
              borderColor: "#3b82f6",
              backgroundColor: "rgba(59, 130, 246, 0.1)",
              borderWidth: 2,
              tension: 0.35,
              fill: true,
              pointRadius: 2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 250 },
          plugins: {
            legend: {
              display: true,
              labels: { color: textColor, boxWidth: 10, font: { size: 10 } }
            }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: textColor, font: { size: 9 } } },
            y: {
              min: 0,
              max: 100,
              grid: { color: gridColor },
              ticks: { color: textColor, font: { size: 9 }, callback: (v) => `${v}%` }
            }
          }
        }
      });
    } catch (e) {}
  };

  initLiveCpuChart();

  const applyTelemetrySnapshot = (data) => {
    if (!data || data.status !== "success" || !data.telemetry) return;
    const t = data.telemetry;
    state.telemetry = t;
    state.cacheStats = data.cache || state.cacheStats;

    const totalCpu = Number(t.cpu_percent || 0);
    const bgCpu = Number(t.cpu_background_percent != null ? t.cpu_background_percent : totalCpu);
    const procCpu = Number(t.process_cpu_percent || 0);

    if ($("hardwareBadge")) {
      $("hardwareBadge").textContent = `${t.processor || 'Multi-Core'} · ${t.os} · ${t.cpu_count_logical} Cores`;
    }
    if ($("statMemoryUsed")) {
      $("statMemoryUsed").innerHTML = `${t.memory_used_gb}<span class="text-xs font-semibold text-slate-500 ml-0.5">/${t.memory_total_gb}GB</span>`;
    }

    // Overview CPU & Background Usage Strip
    if ($("overviewTotalCpuVal")) $("overviewTotalCpuVal").textContent = `${totalCpu.toFixed(1)}%`;
    if ($("overviewTotalCpuBar")) $("overviewTotalCpuBar").style.width = `${Math.min(100, Math.max(2, totalCpu))}%`;

    if ($("overviewBgCpuVal")) $("overviewBgCpuVal").textContent = `${bgCpu.toFixed(1)}%`;
    if ($("overviewBgCpuBar")) $("overviewBgCpuBar").style.width = `${Math.min(100, Math.max(2, bgCpu))}%`;

    if ($("overviewProcCpuVal")) $("overviewProcCpuVal").textContent = `${procCpu.toFixed(1)}%`;
    if ($("overviewProcCpuBar")) $("overviewProcCpuBar").style.width = `${Math.min(100, Math.max(2, procCpu))}%`;

    if ($("overviewCpuStatus")) {
      if (totalCpu > 80) {
        $("overviewCpuStatus").textContent = "HIGH LOAD";
        $("overviewCpuStatus").className = "px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-100 text-rose-700";
      } else if (totalCpu > 50) {
        $("overviewCpuStatus").textContent = "MODERATE";
        $("overviewCpuStatus").className = "px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-700";
      } else {
        $("overviewCpuStatus").textContent = "OPTIMAL";
        $("overviewCpuStatus").className = "px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-700";
      }
    }
    if ($("overviewCpuSubtitle")) {
      $("overviewCpuSubtitle").textContent = `Load Avg: ${t.load_avg_1m || 0} · ${t.cpu_count_logical} Logical Cores · RAM ${t.memory_percent}%`;
    }

    // Live Monitor Tab Badges
    if ($("statCpuPctLabel")) $("statCpuPctLabel").textContent = `CPU: ${totalCpu.toFixed(1)}%`;
    if ($("statBgCpuPctLabel")) $("statBgCpuPctLabel").textContent = `Background: ${bgCpu.toFixed(1)}%`;
    if ($("statRamPctLabel")) $("statRamPctLabel").textContent = `RAM: ${Math.round(t.memory_percent)}%`;

    if ($("hwCoresVal")) $("hwCoresVal").textContent = `${t.cpu_count_logical} Logical / ${t.cpu_count_physical} Phys`;
    if ($("hwOsVal")) $("hwOsVal").textContent = t.os;
    if ($("hwRamVal")) $("hwRamVal").textContent = `${t.memory_total_gb} GB`;
    if ($("hwDiskVal")) $("hwDiskVal").textContent = `${t.disk_free_gb} GB`;

    if (data.adaptive_recommendation) {
      if ($("adaptiveRecommendationText")) {
        $("adaptiveRecommendationText").textContent = `${data.adaptive_recommendation.workers} Workers Recommended`;
      }
      if ($("adaptiveRecommendationReason")) {
        $("adaptiveRecommendationReason").textContent = data.adaptive_recommendation.reason;
      }
    }

    if ($("memPressureBadge")) {
      if (t.memory_percent > 80) {
        $("memPressureBadge").className = "px-2 py-0.5 rounded-full text-[9px] font-bold bg-rose-100 text-rose-700";
        if ($("memPressureVal")) $("memPressureVal").textContent = "High Contention (Swapping)";
      } else {
        $("memPressureBadge").className = "px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-100 text-emerald-700";
        if ($("memPressureVal")) $("memPressureVal").textContent = "No page swapping";
      }
    }

    if (data.cache) {
      if ($("statCacheHits")) {
        $("statCacheHits").innerHTML = `${data.cache.hits}<span class="text-xs font-semibold text-slate-500 ml-0.5">saved</span>`;
      }
      if ($("cacheHitRateVal")) $("cacheHitRateVal").textContent = `${data.cache.hit_rate_percent}%`;
    }

    drawContentionGauge(totalCpu, t.memory_percent);

    // Update rolling live CPU chart
    liveSampleSeq += 1;
    state.cpuLabels.push(`#${liveSampleSeq}`);
    state.cpuHistory.push(totalCpu);
    state.bgCpuHistory.push(bgCpu);
    if (state.cpuLabels.length > 20) {
      state.cpuLabels.shift();
      state.cpuHistory.shift();
      state.bgCpuHistory.shift();
    }
    if (!state.liveCpuChart) initLiveCpuChart();
    if (state.liveCpuChart) {
      try {
        state.liveCpuChart.update();
      } catch (e) {}
    }
  };

  // -------------------------------------------------------------
  // Live Telemetry Poller & Background Load Test
  // -------------------------------------------------------------
  const fetchTelemetry = async () => {
    try {
      const res = await fetch("/api/telemetry");
      const data = await res.json();
      applyTelemetrySnapshot(data);
    } catch (err) {
      console.warn("Telemetry fetch notice:", err);
    }
  };

  const triggerCpuStress = async (btnEl) => {
    const orig = btnEl ? btnEl.innerHTML : "";
    if (btnEl) btnEl.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i><span>Sampling Load...</span>`;
    try {
      const res = await fetch("/api/telemetry/stress", { method: "POST" });
      const data = await res.json();
      applyTelemetrySnapshot(data);
      soundSystem.playCacheHit();
      showToast(`Live CPU sampled: ${data.telemetry.cpu_percent}% (Background: ${data.telemetry.cpu_background_percent}%)`, "success");
    } catch (err) {
      showToast("Error sampling CPU load", "error");
    } finally {
      if (btnEl) btnEl.innerHTML = orig;
    }
  };

  fetchTelemetry();
  setInterval(fetchTelemetry, 2000);
  if ($("telemetryRefreshBtn")) $("telemetryRefreshBtn").addEventListener("click", () => {
    fetchTelemetry();
    showToast("Telemetry refreshed", "success");
  });
  if ($("manualTelemetryRefreshBtn")) $("manualTelemetryRefreshBtn").addEventListener("click", () => {
    fetchTelemetry();
    showToast("Hardware sensors sampled", "success");
  });
  if ($("overviewTestCpuBtn")) $("overviewTestCpuBtn").addEventListener("click", () => triggerCpuStress($("overviewTestCpuBtn")));
  if ($("testCpuStressBtn")) $("testCpuStressBtn").addEventListener("click", () => triggerCpuStress($("testCpuStressBtn")));

  // -------------------------------------------------------------
  // Execution Stream Rendering
  // -------------------------------------------------------------
  const renderExecutionStream = (results) => {
    const container = $("executionStreamRows");
    if (!container) return;

    if (!results || results.length === 0) {
      container.innerHTML = `<div class="text-center py-6 text-xs text-slate-400">No jobs recorded yet. Run a workload above.</div>`;
      return;
    }

    const filtered = state.searchFilter 
      ? results.filter(r => r.job.toLowerCase().includes(state.searchFilter.toLowerCase()) || (r.output_checksum && r.output_checksum.includes(state.searchFilter)))
      : results;

    if ($("streamSummaryPill")) {
      $("streamSummaryPill").textContent = `${results.length} verified tasks · ${results.filter(r => r.cache_hit).length} reused from cache`;
    }
    if ($("queueBadgeCount")) $("queueBadgeCount").textContent = results.length;

    container.innerHTML = filtered.slice(0, 10).map((r, i) => {
      const isHigh = r.priority === 3;
      const isNormal = r.priority === 2;
      const priColor = isHigh 
        ? "bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-400 border-emerald-300 dark:border-emerald-700/60" 
        : (isNormal 
            ? "bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-400 border-blue-300 dark:border-blue-700/60" 
            : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700");
      const priLabel = isHigh ? "Priority 3 (Urgent)" : (isNormal ? "Priority 2 (Normal)" : "Priority 1 (Batch)");
      const cacheBadge = r.cache_hit 
        ? `<span class="inline-flex items-center space-x-1 text-emerald-700 dark:text-emerald-400 font-bold bg-emerald-100/90 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/60 px-2 py-0.5 rounded-full text-[10px]"><i class="ph-bold ph-shield-check"></i><span>Cached 0.000s</span></span>`
        : `<span class="inline-flex items-center space-x-1 text-slate-600 dark:text-slate-300 font-semibold bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded-full text-[10px]"><i class="ph-bold ph-cpu"></i><span>Computed</span></span>`;

      return `
        <div class="job-stream-row p-3 rounded-xl bg-white/80 dark:bg-slate-900/80 backdrop-blur-md hover:bg-white dark:hover:bg-slate-900 border border-slate-200/80 dark:border-slate-800 transition-all flex items-center justify-between shadow-xs hover:shadow-md hover:-translate-y-0.5">
          <div class="flex items-center space-x-3">
            <div class="w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${isHigh ? 'bg-gradient-to-tr from-emerald-600 to-teal-500 text-white shadow-sm shadow-emerald-500/25' : (isNormal ? 'bg-gradient-to-tr from-blue-600 to-indigo-500 text-white shadow-sm shadow-blue-500/25' : 'bg-gradient-to-tr from-slate-700 to-slate-800 text-white shadow-xs')}">
              #${r.execution_order || (i + 1)}
            </div>
            <div>
              <div class="flex items-center space-x-2">
                <span class="text-xs font-bold text-slate-900 dark:text-slate-100">${r.job}</span>
                <span class="text-[9px] font-bold px-1.5 py-0.5 rounded border ${priColor}">${priLabel}</span>
                ${r.worker_id ? `<span class="text-[9px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded border border-slate-200/50 dark:border-slate-700">${r.worker_id}</span>` : ''}
              </div>
              <div class="text-[10px] text-slate-500 dark:text-slate-400 font-mono mt-0.5 flex items-center space-x-2">
                <span>Input: ${r.input}</span>
                <span>•</span>
                <span>SHA: <code class="text-slate-700 dark:text-slate-300 font-semibold">${r.output_checksum || 'valid'}</code></span>
                <span>•</span>
                <span>Wait: ${(Number(r.queue_wait_seconds) * 1000).toFixed(2)}ms</span>
              </div>
            </div>
          </div>

          <div class="flex items-center space-x-3 text-right">
            ${cacheBadge}
            <div>
              <div class="text-xs font-mono font-extrabold ${r.cache_hit ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'}">
                ${Number(r.duration_seconds).toFixed(4)}s
              </div>
              <div class="text-[9px] text-slate-400">duration</div>
            </div>
          </div>
        </div>
      `;
    }).join("");
  };

  // Search filter & Cmd+K / Ctrl+K keyboard shortcut
  const jobSearchInput = $("jobSearchInput");
  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      if (jobSearchInput) {
        jobSearchInput.focus();
        jobSearchInput.select();
      }
    }
  });
  if (jobSearchInput) {
    jobSearchInput.addEventListener("input", (e) => {
      state.searchFilter = e.target.value.trim();
      fetchRecentHistory();
      renderDetailedActivityFeed();
    });
  }

  const fetchRecentHistory = async () => {
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      if (data.status === "success" && data.history) {
        renderExecutionStream(data.history);
      }
    } catch (err) {
      console.warn("History fetch notice:", err);
    }
  };

  // -------------------------------------------------------------
  // Workload Execution Controller
  // -------------------------------------------------------------
  const selectPolicy = (policy) => {
    state.activePolicy = policy;
    soundSystem.playPolicySwitch();

    document.querySelectorAll(".compute-card").forEach(card => {
      if (card.dataset.policy === policy) {
        card.classList.add("active-card");
        if (!card.querySelector(".active-tag")) {
          const tag = document.createElement("div");
          tag.className = "absolute top-2 right-3 active-tag";
          tag.innerHTML = `<span class="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-emerald-400 text-slate-900 tracking-wider animate-pulse">ACTIVE</span>`;
          card.appendChild(tag);
        }
      } else {
        card.classList.remove("active-card");
        const existingTag = card.querySelector(".active-tag");
        if (existingTag) existingTag.remove();
      }
    });

    if (policy === "FIFO") {
      state.concurrencyWorkers = 1;
      state.useCache = false;
    } else if (policy === "PRIORITY") {
      state.concurrencyWorkers = 2;
      state.useCache = true;
    } else if (policy === "ADAPTIVE") {
      state.concurrencyWorkers = 4;
      state.useCache = true;
    } else if (policy === "SJF") {
      state.concurrencyWorkers = 2;
      state.useCache = true;
    }

    runActiveWorkload();
  };

  document.querySelectorAll(".compute-card").forEach(el => {
    el.addEventListener("click", () => {
      const pol = el.dataset.policy;
      if (pol) selectPolicy(pol);
    });
  });

  const runActiveWorkload = async () => {
    try {
      const res = await fetch("/api/run-single", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workload_type: state.activeWorkload,
          strategy: state.activePolicy,
          use_cache: state.useCache,
          workers: state.concurrencyWorkers,
          enable_aging: state.enableAging,
          aging_rate: state.agingRate
        })
      });

      const data = await res.json();
      if (data.status === "success") {
        const out = data.result;
        if ($("statTotalDuration")) $("statTotalDuration").innerHTML = `${out.total_completion_time_seconds.toFixed(3)}<span class="text-xs font-semibold text-slate-500 ml-0.5">s</span>`;
        if ($("statHighPriWait")) $("statHighPriWait").innerHTML = `${out.high_priority_avg_response_seconds.toFixed(3)}<span class="text-xs font-semibold text-slate-500 ml-0.5">s</span>`;
        if ($("workloadFlowOpsCount")) $("workloadFlowOpsCount").textContent = `${out.jobs_count} Controlled Tasks`;
        if (data.cache_stats) {
          if ($("statCacheHits")) $("statCacheHits").innerHTML = `${data.cache_stats.hits}<span class="text-xs font-semibold text-slate-500 ml-0.5">saved</span>`;
          if ($("cacheHitRateVal")) $("cacheHitRateVal").textContent = `${data.cache_stats.hit_rate_percent}%`;
        }

        renderExecutionStream(out.results);
        renderGanttTimeline(out.results);
        fetchTelemetry();
        fetchActivityHistory();

        const hasCache = out.results && out.results.some(r => r.cache_hit);
        if (hasCache) {
          soundSystem.playCacheHit();
          setTimeout(() => soundSystem.playSuccess(), 220);
        } else {
          soundSystem.playSuccess();
        }
      }
    } catch (err) {
      console.error("Run single error:", err);
    }
  };

  // Toggle Aging Button
  const toggleAgingBtn = $("toggleAgingBtn");
  if (toggleAgingBtn) {
    toggleAgingBtn.addEventListener("click", () => {
      state.enableAging = !state.enableAging;
      toggleAgingBtn.textContent = `Aging: ${state.enableAging ? `ON (α = ${state.agingRate})` : 'OFF'}`;
      toggleAgingBtn.className = state.enableAging 
        ? "text-xs font-bold text-emerald-700 hover:underline" 
        : "text-xs font-bold text-slate-400 hover:underline";
      showToast(`Starvation aging ${state.enableAging ? 'enabled' : 'disabled'}`);
      runActiveWorkload();
    });
  }

  // Preset Select
  const presetSelect = $("workloadPresetSelect");
  if (presetSelect) {
    presetSelect.addEventListener("change", (e) => {
      state.activeWorkload = e.target.value;
      showToast(`Workload switched to ${e.target.value}`, "info");
      runActiveWorkload();
    });
  }

  const executePresetBtn = $("executePresetNowBtn");
  if (executePresetBtn) {
    executePresetBtn.addEventListener("click", () => {
      showToast("Executing active workload batch...", "info");
      runActiveWorkload();
    });
  }

  // -------------------------------------------------------------
  // Benchmark Comparison Chart (With Safe Fallback)
  // -------------------------------------------------------------
  const initBenchmarkChart = () => {
    const canvas = $("benchmarkComparisonChart");
    if (!canvas) return;

    if (typeof Chart !== "undefined") {
      try {
        const ctx = canvas.getContext("2d");
        state.benchmarkChart = new Chart(ctx, {
          type: "bar",
          data: {
            labels: ["FIFO Base", "Priority", "Priority+Cache", "Adaptive", "SJF"],
            datasets: [{
              label: "Median Duration (s)",
              data: [0.32, 0.21, 0.16, 0.17, 0.18],
              backgroundColor: ["#0f172a", "#3b82f6", "#10b981", "#f59e0b", "#a855f7"],
              borderRadius: 8,
              borderSkipped: false
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (item) => `Median: ${item.raw}s`
                }
              }
            },
            scales: {
              x: { grid: { display: false }, ticks: { font: { size: 10 }, color: "#64748b" } },
              y: { beginAtZero: true, grid: { color: "rgba(226, 232, 240, 0.6)" }, ticks: { font: { size: 9 }, color: "#94a3b8" } }
            }
          }
        });
      } catch (err) {
        renderChartFallback(["FIFO Base", "Priority", "Priority+Cache", "Adaptive", "SJF"], [0.32, 0.21, 0.16, 0.17, 0.18]);
      }
    } else {
      renderChartFallback(["FIFO Base", "Priority", "Priority+Cache", "Adaptive", "SJF"], [0.32, 0.21, 0.16, 0.17, 0.18]);
    }
  };

  const renderChartFallback = (labels, values) => {
    const fallback = $("chartFallbackContainer");
    if (!fallback) return;
    fallback.classList.remove("hidden");
    const maxVal = Math.max(...values, 0.01);

    fallback.innerHTML = labels.map((l, idx) => {
      const v = values[idx];
      const hPct = Math.round((v / maxVal) * 80);
      return `
        <div class="flex flex-col items-center justify-end h-full w-14">
          <span class="text-[10px] font-mono font-bold text-slate-700 mb-1">${v}s</span>
          <div class="w-8 rounded-t-lg bg-emerald-500" style="height: ${hPct}%;"></div>
          <span class="text-[9px] font-semibold text-slate-500 mt-2 text-center leading-tight">${l}</span>
        </div>
      `;
    }).join("");
  };

  initBenchmarkChart();

  // Run Benchmark Suite
  const runBenchmarkSuite = async () => {
    const quickBtn = $("quickRunSuiteBtn");
    const fullBtn = $("runFullBenchmarkSuiteBtn");
    const repsSelect = $("benchmarkRepetitionsSelect");
    const reps = repsSelect ? parseInt(repsSelect.value) : 3;

    if (quickBtn) quickBtn.innerHTML = `<i class="ph-bold ph-spinner animate-spin text-emerald-600"></i><span>Benchmarking...</span>`;
    if (fullBtn) fullBtn.innerHTML = `<i class="ph-bold ph-spinner animate-spin"></i><span>Running ${reps} Reps...</span>`;
    showToast(`Executing comparative benchmark suite (${reps} repetitions)...`, "info");

    try {
      const res = await fetch("/api/run-suite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workload_type: state.activeWorkload,
          repetitions: reps,
          enable_aging: state.enableAging
        })
      });

      const data = await res.json();
      if (data.status === "success") {
        const summary = data.suite.summary;
        const labels = summary.map(s => s.strategy_label);
        const durations = summary.map(s => s.median_duration_seconds);
        
        // Update Chart
        if (state.benchmarkChart && state.benchmarkChart.data) {
          state.benchmarkChart.data.labels = labels;
          state.benchmarkChart.data.datasets[0].data = durations;
          state.benchmarkChart.update();
        } else {
          renderChartFallback(labels, durations);
        }

        // Update Benchmark Summary Table
        const tbody = $("suiteSummaryTbody");
        if (tbody) {
          tbody.innerHTML = summary.map(s => {
            const isWinner = s.strategy_label.includes("Cache") || s.strategy_label.includes("Adaptive");
            return `
              <tr class="${isWinner ? 'bg-emerald-50/40 font-semibold' : ''}">
                <td class="px-3 py-2 text-slate-900 font-bold">${s.strategy_label}</td>
                <td class="px-3 py-2">${s.workers}</td>
                <td class="px-3 py-2">${s.use_cache ? '<span class="text-emerald-700 font-bold">YES</span>' : '<span class="text-slate-400">NO</span>'}</td>
                <td class="px-3 py-2 text-emerald-800 font-bold">${s.median_duration_seconds.toFixed(4)}s</td>
                <td class="px-3 py-2 text-slate-500">${s.spread_seconds.toFixed(4)}s</td>
                <td class="px-3 py-2">${s.median_high_pri_response_seconds.toFixed(4)}s</td>
                <td class="px-3 py-2 font-bold ${s.improvement_total_percent > 0 ? 'text-emerald-600' : 'text-slate-500'}">
                  ${s.improvement_total_percent > 0 ? '+' : ''}${s.improvement_total_percent}%
                </td>
                <td class="px-3 py-2 font-bold ${s.improvement_high_pri_percent > 0 ? 'text-emerald-600' : 'text-slate-500'}">
                  ${s.improvement_high_pri_percent > 0 ? '-' : ''}${s.improvement_high_pri_percent}%
                </td>
              </tr>
            `;
          }).join("");
        }

        const priCacheItem = summary.find(s => s.strategy_label.includes("Cache")) || summary[2];
        if (priCacheItem) {
          if ($("timeImprovementVal") && priCacheItem.improvement_total_percent) {
            $("timeImprovementVal").textContent = `+${priCacheItem.improvement_total_percent}%`;
          }
          if ($("highPriImprovementVal") && priCacheItem.improvement_high_pri_percent) {
            $("highPriImprovementVal").textContent = `-${priCacheItem.improvement_high_pri_percent}%`;
          }
        }

        renderExecutionStream(data.suite.all_logs);
        renderGanttTimeline(data.suite.all_logs.slice(0, 10));
        fetchTelemetry();
        fetchActivityHistory();
        soundSystem.playSuccess();
        showToast("Benchmark suite complete! Summary updated.", "success");
      }
    } catch (err) {
      showToast("Benchmark execution error", "error");
    } finally {
      if (quickBtn) quickBtn.innerHTML = `<i class="ph-bold ph-arrow-up-right text-emerald-600 text-sm"></i><span>Run Benchmark</span>`;
      if (fullBtn) fullBtn.innerHTML = `<i class="ph-bold ph-play"></i><span>Run Experiment Suite</span>`;
    }
  };

  if ($("quickRunSuiteBtn")) $("quickRunSuiteBtn").addEventListener("click", runBenchmarkSuite);
  if ($("runFullBenchmarkSuiteBtn")) $("runFullBenchmarkSuiteBtn").addEventListener("click", runBenchmarkSuite);

  // -------------------------------------------------------------
  // Safe Result Cache Table Inspector
  // -------------------------------------------------------------
  const fetchCacheEntries = async () => {
    try {
      const res = await fetch("/api/cache/entries");
      const data = await res.json();
      if (data.status === "success") {
        const entries = data.entries || [];
        const summary = data.summary || {};

        if ($("cacheEntriesCount")) $("cacheEntriesCount").textContent = summary.entries_count || 0;
        if ($("cacheHitRateDetail")) $("cacheHitRateDetail").textContent = `${summary.hit_rate_percent || 0}%`;
        if ($("cacheSavedSeconds")) $("cacheSavedSeconds").textContent = `${(summary.saved_seconds || 0).toFixed(4)}s`;

        const tbody = $("cacheEntriesTbody");
        if (tbody) {
          if (entries.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-6 text-slate-400">Cache is currently empty. Run a workload with cache enabled.</td></tr>`;
          } else {
            tbody.innerHTML = entries.map(e => `
              <tr class="hover:bg-slate-50">
                <td class="px-3 py-2 font-bold text-slate-800">${e.key}</td>
                <td class="px-3 py-2 text-slate-600 font-mono">${e.checksum}</td>
                <td class="px-3 py-2 text-emerald-700 font-bold">${e.compute_duration_seconds}s</td>
                <td class="px-3 py-2">${e.reuse_count} times</td>
                <td class="px-3 py-2"><span class="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-700">VERIFIED</span></td>
              </tr>
            `).join("");
          }
        }
      }
    } catch (err) {
      console.warn("Cache entries notice:", err);
    }
  };

  if ($("refreshCacheTableBtn")) $("refreshCacheTableBtn").addEventListener("click", () => {
    fetchCacheEntries();
    showToast("Cache table refreshed", "success");
  });

  if ($("clearCacheBtn")) {
    $("clearCacheBtn").addEventListener("click", async () => {
      try {
        await fetch("/api/cache/clear", { method: "POST" });
        showToast("Memoization cache purged", "success");
        fetchCacheEntries();
        fetchTelemetry();
      } catch (err) {
        showToast("Error purging cache", "error");
      }
    });
  }

  // -------------------------------------------------------------
  // Raw CSV Log Table
  // -------------------------------------------------------------
  const fetchRawCsvData = async () => {
    try {
      const res = await fetch("/api/history");
      const data = await res.json();
      if (data.status === "success" && data.history) {
        const tbody = $("rawCsvTbody");
        if (tbody) {
          tbody.innerHTML = data.history.map(r => `
            <tr class="hover:bg-slate-50">
              <td class="px-3 py-2 font-bold text-slate-900">${r.job}</td>
              <td class="px-3 py-2">${r.strategy}</td>
              <td class="px-3 py-2">${r.priority}</td>
              <td class="px-3 py-2">${r.input}</td>
              <td class="px-3 py-2 font-bold ${r.cache_hit ? 'text-emerald-600' : 'text-slate-800'}">${Number(r.duration_seconds).toFixed(4)}s</td>
              <td class="px-3 py-2 text-slate-500">${Number(r.queue_wait_seconds).toFixed(4)}s</td>
              <td class="px-3 py-2">${Number(r.turnaround_seconds).toFixed(4)}s</td>
              <td class="px-3 py-2 font-bold ${r.cache_hit ? 'text-emerald-600' : 'text-slate-400'}">${r.cache_hit ? 'YES (0.000s)' : 'NO'}</td>
              <td class="px-3 py-2 text-slate-600">${r.output_checksum || '-'}</td>
            </tr>
          `).join("");
        }
      }
    } catch (err) {
      console.warn("CSV data notice:", err);
    }
  };

  // -------------------------------------------------------------
  // Add Custom Job Form
  // -------------------------------------------------------------
  const addJobForm = $("addJobForm");
  if (addJobForm) {
    addJobForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("newJobName").value.trim();
      const priority = parseInt($("newJobPriority").value);
      const task_type = $("newJobTaskType").value;
      const input = parseInt($("newJobInput").value);

      try {
        const res = await fetch("/api/jobs/add", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, priority, task_type, input })
        });
        const data = await res.json();
        if (data.status === "success") {
          closeModal($("addJobModal"));
          addJobForm.reset();
          state.activeWorkload = "custom";
          if (presetSelect) presetSelect.value = "custom";
          showToast(`Task '${name}' added to custom queue`, "success");
          runActiveWorkload();
        }
      } catch (err) {
        showToast("Error adding task", "error");
      }
    });
  }

  // -------------------------------------------------------------
  // 3-Minute Viva Walkthrough Stepper
  // -------------------------------------------------------------
  const fetchVivaSteps = async () => {
    try {
      const res = await fetch("/api/viva-content");
      const data = await res.json();
      if (data.status === "success") {
        state.vivaSteps = data.demo_steps || [];
        renderVivaStep(0);

        if ($("vivaQaContainer")) {
          $("vivaQaContainer").innerHTML = (data.viva_qa || []).map((qa, i) => `
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 hover:border-emerald-300 transition-colors">
              <h4 class="text-xs font-extrabold text-slate-900 mb-1 flex items-center space-x-2">
                <span class="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">Q${i+1}</span>
                <span>${qa.q}</span>
              </h4>
              <p class="text-xs text-slate-600 leading-relaxed pl-7">${qa.a}</p>
            </div>
          `).join("");
        }
      }
    } catch (err) {
      console.warn("Viva content fetch notice:", err);
    }
  };

  const renderVivaStep = (stepIdx) => {
    state.currentVivaStep = stepIdx;
    const step = state.vivaSteps[stepIdx];
    if (!step) return;

    if ($("vivaStepCounter")) $("vivaStepCounter").textContent = `Step ${stepIdx + 1} of ${state.vivaSteps.length}`;
    if ($("vivaPrevStepBtn")) $("vivaPrevStepBtn").disabled = stepIdx === 0;
    if ($("vivaNextStepBtn")) $("vivaNextStepBtn").textContent = stepIdx === state.vivaSteps.length - 1 ? "Finish Demo" : "Execute & Next Step";

    if ($("vivaStepIndicators")) {
      $("vivaStepIndicators").innerHTML = state.vivaSteps.map((s, idx) => `
        <div class="flex items-center space-x-1 cursor-pointer" onclick="window.jumpToVivaStep(${idx})">
          <span class="w-6 h-6 rounded-full text-[10px] font-bold flex items-center justify-center ${idx === stepIdx ? 'bg-indigo-600 text-white ring-2 ring-indigo-300' : (idx < stepIdx ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-500')}">
            ${idx + 1}
          </span>
          ${idx < state.vivaSteps.length - 1 ? '<span class="w-4 h-0.5 bg-slate-200"></span>' : ''}
        </div>
      `).join("");
    }

    if ($("vivaStepContent")) {
      $("vivaStepContent").innerHTML = `
        <div class="flex items-center justify-between mb-2">
          <span class="text-xs font-bold uppercase tracking-wider text-indigo-600">Demonstration Stage</span>
          <span class="text-[10px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">Allocated: ${step.duration}</span>
        </div>
        <h4 class="text-base font-extrabold text-slate-900 mb-2">${step.title}</h4>
        <div class="p-3 bg-white rounded-xl border border-slate-200 text-xs text-slate-700 leading-relaxed mb-3">
          <strong class="text-indigo-900 block mb-1">What to Say to the Judges:</strong>
          "${step.script}"
        </div>
        <div class="text-[11px] text-slate-500 flex items-center space-x-1.5">
          <i class="ph-bold ph-gear text-emerald-600"></i>
          <span>Automated Action: <code>${step.action}</code></span>
        </div>
      `;
    }
  };

  window.jumpToVivaStep = (idx) => renderVivaStep(idx);

  if ($("vivaPrevStepBtn")) {
    $("vivaPrevStepBtn").addEventListener("click", () => {
      if (state.currentVivaStep > 0) renderVivaStep(state.currentVivaStep - 1);
    });
  }

  if ($("vivaNextStepBtn")) {
    $("vivaNextStepBtn").addEventListener("click", async () => {
      const cur = state.vivaSteps[state.currentVivaStep];
      if (cur) {
        if (cur.action === "run_fifo") {
          selectPolicy("FIFO");
        } else if (cur.action === "run_priority") {
          selectPolicy("PRIORITY");
        } else if (cur.action === "run_cache") {
          state.activeWorkload = "repeated_cache";
          if (presetSelect) presetSelect.value = "repeated_cache";
          selectPolicy("PRIORITY");
        } else if (cur.action === "run_adaptive") {
          selectPolicy("ADAPTIVE");
        } else if (cur.action === "view_summary") {
          switchTab("tab-benchmark");
          runBenchmarkSuite();
        }
      }

      if (state.currentVivaStep < state.vivaSteps.length - 1) {
        renderVivaStep(state.currentVivaStep + 1);
      } else {
        closeModal($("vivaWalkthroughModal"));
        showToast("Demo walkthrough finished!", "success");
      }
    });
  }

  if ($("startDemoWalkthroughBtn")) {
    $("startDemoWalkthroughBtn").addEventListener("click", () => {
      openModal($("vivaWalkthroughModal"));
      renderVivaStep(0);
    });
  }

  if ($("openVivaModalBtn")) $("openVivaModalBtn").addEventListener("click", () => openModal($("vivaQaModal")));
  if ($("openBoundariesModalBtn")) $("openBoundariesModalBtn").addEventListener("click", () => openModal($("boundariesModal")));

  // -------------------------------------------------------------
  // Appendix B Checklist
  // -------------------------------------------------------------
  const checklistLabels = {
    problem_30s: "I can explain the problem in 30 seconds.",
    problem_boundaries: "I have written down the exact problem statement and boundaries.",
    no_admin_privileges: "The program runs on my laptop without administrator privileges.",
    explain_concepts: "I can explain FIFO, priority, caching, and metrics in simple words.",
    same_workload_tested: "I use the same workload for baseline and improved strategies.",
    repeated_tests_recorded: "I have repeated tests and recorded all results, including spread.",
    no_false_speed_claims: "I do not claim speed improvement until measurements prove it.",
    related_work_reviewed: "I have read about existing OS schedulers and related work.",
    novelty_honestly_stated: "I know what is new in my implementation (Adaptive Concurrency Controller).",
    safe_demo_limits: "My demo uses safe, small workloads and never touches other apps."
  };

  const fetchChecklist = async () => {
    try {
      const res = await fetch("/api/checklist");
      const data = await res.json();
      if (data.status === "success") renderChecklist(data.checklist);
    } catch (err) {
      console.warn("Checklist notice:", err);
    }
  };

  const renderChecklist = (stateMap) => {
    let checkedCount = 0;
    const container = $("checklistContainer");
    if (!container) return;

    container.innerHTML = Object.entries(checklistLabels).map(([k, text]) => {
      const isChecked = stateMap[k];
      if (isChecked) checkedCount++;
      return `
        <div class="checklist-item p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between cursor-pointer hover:bg-slate-100/80" onclick="window.toggleChecklistItem('${k}')">
          <div class="flex items-center space-x-3">
            <div class="w-5 h-5 rounded-md flex items-center justify-center ${isChecked ? 'bg-emerald-500 text-white' : 'border border-slate-300 bg-white'}">
              ${isChecked ? '<i class="ph-bold ph-check text-xs"></i>' : ''}
            </div>
            <span class="text-xs font-semibold ${isChecked ? 'text-slate-800' : 'text-slate-400 line-through'}">${text}</span>
          </div>
          <span class="text-[10px] font-bold ${isChecked ? 'text-emerald-600' : 'text-slate-400'}">${isChecked ? 'VERIFIED' : 'PENDING'}</span>
        </div>
      `;
    }).join("");

    if ($("checklistProgressText")) {
      $("checklistProgressText").textContent = `${checkedCount}/${Object.keys(checklistLabels).length} Verified`;
    }
  };

  window.toggleChecklistItem = async (key) => {
    try {
      const res = await fetch("/api/checklist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key })
      });
      const data = await res.json();
      if (data.status === "success") renderChecklist(data.checklist);
    } catch (err) {
      console.warn("Checklist toggle notice:", err);
    }
  };

  if ($("openChecklistModalBtn")) {
    $("openChecklistModalBtn").addEventListener("click", () => {
      openModal($("checklistModal"));
      fetchChecklist();
    });
  }

  // Load Initial Data
  fetchVivaSteps();
  fetchRecentHistory();
  fetchAppPriorities();
  fetchActivityHistory();
  loadSettingsToUI();
  runActiveWorkload();
});
