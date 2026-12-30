(() => {
  "use strict";

  const API_URL = "http://localhost:8080/api/benchmark";
  const NMAX = 10;
  const VALID_VIEWS = ["beranda", "grafik", "tabel", "simulasi"];

  const state = {
    view: "beranda",
    algorithm: "both", // "both" | "iterative" | "recursive"
    inputSize: 8, // 1..10
    executionMode: "auto", // "auto" | "local"
    scale: "linear", // "linear" | "log"
    unit: "ms", // "ms" | "ns"
    totalSiswa: 1000,
    sourceType: "local",
    allRows: [],
    hoveredN: null,
    isRunning: false,
    chartProgress: 1,
  };

  const sim = {
    n: 3,
    speed: "normal",
    iterSteps: [],
    rekSteps: [],
    iterTiles: {},
    rekTiles: {},
    stepIdx: 0,
    playing: false,
    timerId: null,
  };

  const els = {
    html: document.documentElement,
    themeToggle: document.getElementById("themeToggle"),
    apiStatusBadge: document.getElementById("apiStatusBadge"),
    apiStatusText: document.getElementById("apiStatusText"),
    statusBanner: document.getElementById("statusBanner"),
    sourceTag: document.getElementById("sourceTag"),
    statusBannerText: document.getElementById("statusBannerText"),

    navTabs: document.querySelectorAll(".nav-tab"),
    viewSections: document.querySelectorAll(".view-section"),
    gotoButtons: document.querySelectorAll("[data-goto]"),

    segButtons: document.querySelectorAll(".seg-btn"),
    inputSizeRange: document.getElementById("inputSizeRange"),
    inputSizeNumber: document.getElementById("inputSizeNumber"),
    decNBtn: document.getElementById("decNBtn"),
    incNBtn: document.getElementById("incNBtn"),
    presetChips: document.querySelectorAll(".preset-chip"),
    previewPermutasi: document.getElementById("previewPermutasi"),
    executionMode: document.getElementById("executionMode"),
    runBenchmarkBtn: document.getElementById("runBenchmarkBtn"),
    runBtnLabel: document.getElementById("runBtnLabel"),

    homeSummaryN: document.getElementById("homeSummaryN"),
    kpiPermutasiVal: document.getElementById("kpiPermutasiVal"),
    kpiPermutasiSub: document.getElementById("kpiPermutasiSub"),
    kpiIterCard: document.getElementById("kpiIterCard"),
    kpiIterVal: document.getElementById("kpiIterVal"),
    kpiIterSub: document.getElementById("kpiIterSub"),
    kpiRekCard: document.getElementById("kpiRekCard"),
    kpiRekVal: document.getElementById("kpiRekVal"),
    kpiRekSub: document.getElementById("kpiRekSub"),
    datasetTotalBadge: document.getElementById("datasetTotalBadge"),
    raceNLabel: document.getElementById("raceNLabel"),
    kpiSummaryVal: document.getElementById("kpiSummaryVal"),
    kpiSummarySub: document.getElementById("kpiSummarySub"),
    raceBarIter: document.getElementById("raceBarIter"),
    raceBarRek: document.getElementById("raceBarRek"),

    chartMaxN: document.getElementById("chartMaxN"),
    chartAlgoLabel: document.getElementById("chartAlgoLabel"),
    chartTakeaway: document.getElementById("chartTakeaway"),
    scaleButtons: document.querySelectorAll(".chart-toggle-btn"),
    unitButtons: document.querySelectorAll(".unit-toggle-btn"),
    legendIter: document.getElementById("legendIter"),
    legendRek: document.getElementById("legendRek"),
    chartContainer: document.getElementById("chartContainer"),
    canvas: document.getElementById("runningTimeChart"),
    chartTooltip: document.getElementById("chartTooltip"),

    tableMaxN: document.getElementById("tableMaxN"),
    benchmarkTableBody: document.getElementById("benchmarkTableBody"),
    exportCsvBtn: document.getElementById("exportCsvBtn"),

    simNButtons: document.querySelectorAll(".sim-n-btn"),
    simSpeedButtons: document.querySelectorAll(".sim-speed-btn"),
    simPlayBtn: document.getElementById("simPlayBtn"),
    simPlayLabel: document.getElementById("simPlayLabel"),
    simStepBtn: document.getElementById("simStepBtn"),
    simResetBtn: document.getElementById("simResetBtn"),
    simIterTiles: document.getElementById("simIterTiles"),
    simRekTiles: document.getElementById("simRekTiles"),
    simIterStatus: document.getElementById("simIterStatus"),
    simRekStatus: document.getElementById("simRekStatus"),
    simIterPerm: document.getElementById("simIterPerm"),
    simRekPerm: document.getElementById("simRekPerm"),
    simIterSwaps: document.getElementById("simIterSwaps"),
    simRekSwaps: document.getElementById("simRekSwaps"),
    simIterNote: document.getElementById("simIterNote"),
    simRekNote: document.getElementById("simRekNote"),

    codeTabButtons: document.querySelectorAll(".code-tab-btn"),
    datasetCountInfo: document.getElementById("datasetCountInfo"),
    groupDivisionInfo: document.getElementById("groupDivisionInfo"),
    previewCountLabel: document.getElementById("previewCountLabel"),
    groupSampleList: document.getElementById("groupSampleList"),
  };

  // =========================================================================
  // NAVIGASI HALAMAN (MULTI-VIEW)
  // =========================================================================
  function switchView(viewName, updateHash = true) {
    const target = VALID_VIEWS.includes(viewName) ? viewName : "beranda";
    state.view = target;

    els.navTabs.forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.view === target);
    });
    els.viewSections.forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${target}`);
    });

    if (updateHash) {
      try {
        history.replaceState(null, "", `#${target}`);
      } catch (_) {}
    }

    if (target === "grafik") {
      requestAnimationFrame(() => animateChartDraw());
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // =========================================================================
  // UTILITAS FORMAT & TWEEN
  // =========================================================================
  function factorial(n) {
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  }

  function formatInt(num) {
    return new Intl.NumberFormat("id-ID").format(Math.round(num));
  }

  function formatMs(ms) {
    if (ms === null || ms === undefined || Number.isNaN(ms)) return "-";
    if (ms === 0) return "0.0000 ms";
    if (ms < 0.001) return `${ms.toFixed(6)} ms`;
    if (ms < 1) return `${ms.toFixed(4)} ms`;
    if (ms < 100) return `${ms.toFixed(3)} ms`;
    return `${ms.toFixed(2)} ms`;
  }

  function formatNs(ns) {
    if (ns === null || ns === undefined || Number.isNaN(ns)) return "-";
    return `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(ns)} ns`;
  }

  function formatTimePrimary(row, algoKey, unit) {
    const val = unit === "ns" ? row[`${algoKey}_ns`] : row[`${algoKey}_ms`];
    return unit === "ns" ? formatNs(val) : formatMs(val);
  }

  function formatTimeSecondary(row, algoKey, unit) {
    const val = unit === "ns" ? row[`${algoKey}_ms`] : row[`${algoKey}_ns`];
    return unit === "ns" ? formatMs(val) : formatNs(val);
  }

  function getComparisonSummary(iterNs, rekNs) {
    if (iterNs <= 0 && rekNs <= 0) {
      return { winner: "tie", label: "Setara", pillClass: "winner-tie" };
    }
    if (iterNs <= 0) {
      return { winner: "iter", label: "Iteratif lebih cepat", pillClass: "winner-iter" };
    }
    if (rekNs <= 0) {
      return { winner: "rek", label: "Rekursif lebih cepat", pillClass: "winner-rek" };
    }
    if (iterNs <= rekNs) {
      const ratio = (rekNs / iterNs).toFixed(2);
      return { winner: "iter", label: `Iteratif ${ratio}× lebih cepat`, pillClass: "winner-iter" };
    }
    const ratio = (iterNs / rekNs).toFixed(2);
    return { winner: "rek", label: `Rekursif ${ratio}× lebih cepat`, pillClass: "winner-rek" };
  }

  function clampN(val) {
    const parsed = parseInt(val, 10);
    if (Number.isNaN(parsed)) return 1;
    return Math.min(NMAX, Math.max(1, parsed));
  }

  const tweenState = new WeakMap();
  function tweenValue(el, targetVal, formatter, duration = 260) {
    const prev = tweenState.get(el) || { current: targetVal, raf: null };
    if (prev.raf) cancelAnimationFrame(prev.raf);

    const startVal = prev.current;
    if (Math.abs(targetVal - startVal) < 1e-6) {
      el.textContent = formatter(targetVal);
      tweenState.set(el, { current: targetVal, raf: null });
      return;
    }

    const startTime = performance.now();
    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const val = startVal + (targetVal - startVal) * eased;
      el.textContent = formatter(val);
      if (progress < 1) {
        const raf = requestAnimationFrame(step);
        tweenState.set(el, { current: val, raf });
      } else {
        el.textContent = formatter(targetVal);
        tweenState.set(el, { current: targetVal, raf: null });
      }
    }
    const raf = requestAnimationFrame(step);
    tweenState.set(el, { current: startVal, raf });
  }

  // =========================================================================
  // ALGORITMA BENCHMARK (NON-BLOCKING)
  // =========================================================================
  function permutasiIteratif(arr, n) {
    const c = new Int32Array(n);
    let count = 1;
    let i = 0;
    let temp;

    while (i < n) {
      if (c[i] < i) {
        if (i % 2 === 0) {
          temp = arr[0];
          arr[0] = arr[i];
          arr[i] = temp;
        } else {
          temp = arr[c[i]];
          arr[c[i]] = arr[i];
          arr[i] = temp;
        }
        count += 1;
        c[i] += 1;
        i = 0;
      } else {
        c[i] = 0;
        i += 1;
      }
    }
    return count;
  }

  function permutasiRekursif(arr, n, i, counter) {
    if (n === 1) {
      counter.count += 1;
    } else if (i < n) {
      // Swap arr[i] dengan arr[n - 1]
      let temp = arr[i];
      arr[i] = arr[n - 1];
      arr[n - 1] = temp;

      permutasiRekursif(arr, n - 1, 0, counter);

      // Backtrack (tukar kembali ke posisi semula)
      temp = arr[i];
      arr[i] = arr[n - 1];
      arr[n - 1] = temp;

      permutasiRekursif(arr, n, i + 1, counter);
    }
  }


  function warmupJSAlgorithms() {
    const dummyIter = ["K1", "K2", "K3", "K4", "K5"];
    const dummyRek = ["K1", "K2", "K3", "K4", "K5"];
    const counter = { count: 0 };
    for (let w = 0; w < 15; w++) {
      permutasiIteratif(dummyIter.slice(), 5);
      counter.count = 0;
      permutasiRekursif(dummyRek, 5, 0, counter);
    }
  }

  function yieldFrame() {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }

  async function measureLocalRowAsync(n) {
    const reps = n <= 5 ? 800 : n === 6 ? 150 : n === 7 ? 60 : n === 8 ? 15 : n === 9 ? 3 : 1;
    const baseArr = Array.from({ length: n }, (_, idx) => `K${idx + 1}`);

    let total = 0;
    const t0 = performance.now();
    for (let r = 0; r < reps; r++) {
      total = permutasiIteratif(baseArr.slice(), n);
    }
    const t1 = performance.now();

    if (n >= 9) await yieldFrame();

    const arrRek = baseArr.slice();
    const counter = { count: 0 };
    const t2 = performance.now();
    for (let r = 0; r < reps; r++) {
      counter.count = 0;
      permutasiRekursif(arrRek, n, 0, counter);
    }
    const t3 = performance.now();

    const iterMs = Math.max(0.0001, (t1 - t0) / reps);
    const rekMs = Math.max(0.0001, (t3 - t2) / reps);

    return {
      n,
      total_permutasi: total,
      iteratif_ms: iterMs,
      rekursif_ms: rekMs,
      iteratif_ns: iterMs * 1e6,
      rekursif_ns: rekMs * 1e6,
    };
  }

  async function runLocalBenchmark(maxN, progressive = false) {
    warmupJSAlgorithms();
    const rows = [];
    for (let n = 1; n <= maxN; n++) {
      if (n >= 8) await yieldFrame();
      const row = await measureLocalRowAsync(n);
      rows.push(row);
      if (progressive) {
        state.allRows = rows.slice();
        renderAll(false);
      }
    }
    return rows;
  }

  // =========================================================================
  // SIMULASI LANGKAH SWAP (HALAMAN SIMULASI)
  // =========================================================================
  function buildIterTrace(n) {
    const arr = Array.from({ length: n }, (_, idx) => `K${idx + 1}`);
    const c = new Array(n).fill(0);
    let count = 1;
    let swaps = 0;
    let i = 0;

    const steps = [
      {
        arr: arr.slice(),
        swapPair: null,
        permCount: 1,
        swaps: 0,
        note: `Awal [${arr.join(", ")}]`,
      },
    ];

    while (i < n) {
      if (c[i] < i) {
        const a = i % 2 === 0 ? 0 : c[i];
        const b = i;
        const temp = arr[a];
        arr[a] = arr[b];
        arr[b] = temp;
        count += 1;
        swaps += 1;
        c[i] += 1;

        steps.push({
          arr: arr.slice(),
          swapPair: [a, b],
          permCount: count,
          swaps,
          note: `Swap(${a},${b}) → #${count}`,
        });
        i = 0;
      } else {
        c[i] = 0;
        i += 1;
      }
    }
    return steps;
  }

  function buildRekTrace(n) {
    const arr = Array.from({ length: n }, (_, idx) => `K${idx + 1}`);
    let count = 0;
    let swaps = 0;

    const steps = [
      {
        arr: arr.slice(),
        swapPair: null,
        permCount: 0,
        swaps: 0,
        note: `Mulai n=${n}`,
      },
    ];

    function walk(len, i) {
      if (len === 1) {
        count += 1;
        steps.push({
          arr: arr.slice(),
          swapPair: null,
          permCount: count,
          swaps,
          note: `Base case (n=1) → #${count}`,
        });
      } else if (i < len) {
        const target = len - 1;

        const t1 = arr[i];
        arr[i] = arr[target];
        arr[target] = t1;
        swaps += 1;
        steps.push({
          arr: arr.slice(),
          swapPair: [i, target],
          permCount: count,
          swaps,
          note: `Swap(${i},${target})`,
        });

        walk(len - 1, 0);

        const t2 = arr[i];
        arr[i] = arr[target];
        arr[target] = t2;
        swaps += 1;
        steps.push({
          arr: arr.slice(),
          swapPair: [i, target],
          permCount: count,
          swaps,
          note: `Backtrack(${i},${target})`,
        });

        walk(len, i + 1);
      }
    }

    walk(n, 0);
    return steps;
  }


  function createTileTrack(containerEl, n) {
    const track = document.createElement("div");
    track.className = "tile-track";
    track.style.setProperty("--count", String(n));

    const map = {};
    for (let k = 0; k < n; k++) {
      const key = `K${k + 1}`;
      const tile = document.createElement("div");
      tile.className = "perm-tile";
      tile.style.setProperty("--slot", String(k));
      tile.innerHTML = `<span>${key}</span><small>idx ${k}</small>`;
      track.appendChild(tile);
      map[key] = tile;
    }

    containerEl.innerHTML = "";
    containerEl.appendChild(track);
    return map;
  }

  function updateTileTrack(tileMap, step) {
    step.arr.forEach((label, idx) => {
      const tile = tileMap[label];
      if (!tile) return;
      tile.style.setProperty("--slot", String(idx));
      const smallEl = tile.querySelector("small");
      if (smallEl) smallEl.textContent = `idx ${idx}`;
      const isSwapped = Boolean(
        step.swapPair && (step.swapPair[0] === idx || step.swapPair[1] === idx)
      );
      tile.classList.toggle("is-swapped", isSwapped);
    });
  }

  function renderSimStep() {
    const totalPerm = factorial(sim.n);
    const iterIdx = Math.min(sim.stepIdx, sim.iterSteps.length - 1);
    const rekIdx = Math.min(sim.stepIdx, sim.rekSteps.length - 1);

    const iterStep = sim.iterSteps[iterIdx];
    const rekStep = sim.rekSteps[rekIdx];

    updateTileTrack(sim.iterTiles, iterStep);
    updateTileTrack(sim.rekTiles, rekStep);

    els.simIterPerm.textContent = `${iterStep.permCount} / ${totalPerm}`;
    els.simIterSwaps.textContent = String(iterStep.swaps);
    els.simIterNote.textContent = iterStep.note;

    els.simRekPerm.textContent = `${rekStep.permCount} / ${totalPerm}`;
    els.simRekSwaps.textContent = String(rekStep.swaps);
    els.simRekNote.textContent = rekStep.note;

    const iterDone = iterIdx >= sim.iterSteps.length - 1;
    const rekDone = rekIdx >= sim.rekSteps.length - 1;

    els.simIterStatus.textContent = iterDone ? "Selesai!" : `Langkah ${iterIdx}`;
    els.simIterStatus.classList.toggle("is-done", iterDone);

    els.simRekStatus.textContent = rekDone ? "Selesai!" : `Langkah ${rekIdx}`;
    els.simRekStatus.classList.toggle("is-done", rekDone);

    if (iterDone && rekDone && sim.playing) {
      stopSimulation();
    }
  }

  function initSimulation(n) {
    stopSimulation();
    sim.n = n;
    sim.iterSteps = buildIterTrace(n);
    sim.rekSteps = buildRekTrace(n);
    sim.iterTiles = createTileTrack(els.simIterTiles, n);
    sim.rekTiles = createTileTrack(els.simRekTiles, n);
    sim.stepIdx = 0;
    renderSimStep();
  }

  function getSimDelayMs() {
    const base = sim.n === 3 ? 460 : 280;
    if (sim.speed === "slow") return base * 1.75;
    if (sim.speed === "fast") return Math.max(120, Math.round(base * 0.5));
    return base;
  }

  function startSimulation() {
    const maxSteps = Math.max(sim.iterSteps.length, sim.rekSteps.length) - 1;
    if (sim.stepIdx >= maxSteps) {
      sim.stepIdx = 0;
      renderSimStep();
    }
    sim.playing = true;
    els.simPlayLabel.textContent = "Jeda";

    if (sim.timerId) clearInterval(sim.timerId);
    sim.timerId = setInterval(() => {
      if (sim.stepIdx < maxSteps) {
        sim.stepIdx += 1;
        renderSimStep();
      } else {
        stopSimulation();
      }
    }, getSimDelayMs());
  }

  function stopSimulation() {
    sim.playing = false;
    if (sim.timerId) {
      clearInterval(sim.timerId);
      sim.timerId = null;
    }
    els.simPlayLabel.textContent = "Putar";
  }

  // =========================================================================
  // EKSEKUSI BENCHMARK
  // =========================================================================
  async function tryFetchGoApi(timeoutMs = 25000) {
    const controller = new AbortController();
    const timerId = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(API_URL, { signal: controller.signal });
      clearTimeout(timerId);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.baris_hasil) || data.baris_hasil.length === 0) {
        throw new Error("Respon API kosong.");
      }
      return data;
    } catch (err) {
      clearTimeout(timerId);
      throw err;
    }
  }

  async function initialBootBenchmark() {
    updateApiStatus("local", "Mode Browser JS");
    setBanner("SIAP", "Menghitung data benchmark awal...", "info");

    const fastRows = await runLocalBenchmark(state.inputSize, true);
    state.allRows = fastRows;
    renderAll(true);

    for (let n = state.inputSize + 1; n <= NMAX; n++) {
      if (state.isRunning) break;
      await yieldFrame();
      if (state.isRunning) break;
      const extraRow = await measureLocalRowAsync(n);
      if (!state.allRows.some((r) => r.n === n)) {
        state.allRows.push(extraRow);
        if (n <= state.inputSize) renderAll(false);
      }
    }

    if (state.executionMode === "auto") {
      try {
        const data = await tryFetchGoApi(6000);
        state.totalSiswa = data.total_siswa || 1000;
        state.allRows = data.baris_hasil;
        state.sourceType = "api";
        updateApiStatus("online", "API Golang Aktif");
        const msg = data.error_msg
          ? `Terhubung ke API Golang (${data.error_msg})`
          : `Mantap! Terhubung ke API Golang (${formatInt(state.totalSiswa)} data siswa).`;
        setBanner("GO-API", msg, "success");
        renderAll(true);
      } catch (_) {
        updateApiStatus("local", "Mode Browser JS");
        setBanner(
          "JS-OK",
          "Benchmark siap! Klik tab Grafik, Tabel Data, atau Simulasi & Info untuk melihat hasilnya.",
          "info"
        );
      }
    }
  }

  async function executeBenchmark() {
    if (state.isRunning) return;
    state.isRunning = true;
    els.runBenchmarkBtn.disabled = true;
    els.runBenchmarkBtn.classList.add("is-busy");
    els.runBtnLabel.textContent = "Menghitung...";

    try {
      if (state.executionMode === "auto") {
        setBanner("CEK API", `Mencoba menghubungkan ke ${API_URL}...`, "info");
        try {
          const data = await tryFetchGoApi(30000);
          state.totalSiswa = data.total_siswa || 1000;
          state.allRows = data.baris_hasil;
          state.sourceType = "api";

          updateApiStatus("online", "API Golang Aktif");
          const msg = data.error_msg
            ? `Terhubung ke API Golang (${data.error_msg})`
            : `Mantap! Data benchmark diambil dari API Golang (${formatInt(state.totalSiswa)} siswa).`;
          setBanner("GO-API", msg, "success");
        } catch (_) {
          updateApiStatus("local", "Mode Browser JS");
          state.allRows = await runLocalBenchmark(NMAX, false);
          state.totalSiswa = 1000;
          state.sourceType = "local";
          setBanner(
            "JS-OK",
            "Selesai! Benchmark dihitung ulang di browser (API Golang belum menyala).",
            "info"
          );
        }
      } else {
        updateApiStatus("local", "Mode Browser JS");
        state.allRows = await runLocalBenchmark(NMAX, false);
        state.totalSiswa = 1000;
        state.sourceType = "local";
        setBanner("JS-OK", "Benchmark selesai dihitung ulang langsung di browser!", "success");
      }

      if (state.view === "grafik") animateChartDraw();
      renderAll(true);
    } finally {
      state.isRunning = false;
      els.runBenchmarkBtn.disabled = false;
      els.runBenchmarkBtn.classList.remove("is-busy");
      els.runBtnLabel.textContent = "Jalankan!";
    }
  }

  function getVisibleRows() {
    return state.allRows.filter((row) => row.n >= 1 && row.n <= state.inputSize);
  }

  // =========================================================================
  // RENDER UI, TABEL & GRAFIK
  // =========================================================================
  function updateApiStatus(mode, text) {
    els.apiStatusBadge.classList.toggle("is-online", mode === "online");
    els.apiStatusText.textContent = text;
  }

  function setBanner(tag, text, variant = "") {
    els.statusBanner.classList.remove("is-success", "is-info");
    if (variant) els.statusBanner.classList.add(`is-${variant}`);
    els.sourceTag.textContent = tag;
    els.statusBannerText.textContent = text;
  }

  function updateInputControls() {
    const n = state.inputSize;
    els.inputSizeRange.value = String(n);
    els.inputSizeNumber.value = String(n);
    els.previewPermutasi.textContent = `N=${n} → ${formatInt(factorial(n))}`;
    els.homeSummaryN.textContent = `N = ${n}`;
    els.chartMaxN.textContent = String(n);
    els.tableMaxN.textContent = String(n);
    els.raceNLabel.textContent = String(n);

    const algoText =
      state.algorithm === "iterative"
        ? "Hanya Iteratif"
        : state.algorithm === "recursive"
        ? "Hanya Rekursif"
        : "Iteratif & Rekursif";
    els.chartAlgoLabel.textContent = algoText;

    els.presetChips.forEach((btn) => {
      btn.classList.toggle("active", Number(btn.dataset.size) === n);
    });

    const siswaFmt = formatInt(state.totalSiswa);
    const perGroup = Math.round(state.totalSiswa / n);
    els.datasetTotalBadge.textContent = `${siswaFmt} Siswa`;
    els.datasetCountInfo.textContent = `${siswaFmt} siswa`;
    els.groupDivisionInfo.textContent = `${n} kelompok (~${formatInt(perGroup)} siswa/kelompok)`;
    els.previewCountLabel.textContent = `N = ${n}`;

    els.groupSampleList.innerHTML = Array.from({ length: n }, (_, i) => {
      return `<span class="tray-chip">K${i + 1}</span>`;
    }).join("");
  }

  function renderKPIs(rows, animateNumbers = true) {
    const targetRow = rows[rows.length - 1];
    const n = state.inputSize;
    const permTotal = factorial(n);

    if (animateNumbers) tweenValue(els.kpiPermutasiVal, permTotal, formatInt, 240);
    else els.kpiPermutasiVal.textContent = formatInt(permTotal);
    els.kpiPermutasiSub.textContent = n === 1 ? "Susunan untuk K1" : `Susunan untuk K1..K${n}`;

    if (!targetRow) {
      els.kpiIterVal.textContent = "-";
      els.kpiRekVal.textContent = "-";
      els.kpiSummaryVal.textContent = "-";
      els.raceBarIter.style.width = "0%";
      els.raceBarRek.style.width = "0%";
      els.chartTakeaway.textContent = "Menunggu data benchmark...";
      return;
    }

    const showIter = state.algorithm === "both" || state.algorithm === "iterative";
    const showRek = state.algorithm === "both" || state.algorithm === "recursive";

    els.kpiIterCard.classList.toggle("is-dimmed", !showIter);
    els.kpiRekCard.classList.toggle("is-dimmed", !showRek);

    if (showIter) {
      const val = state.unit === "ns" ? targetRow.iteratif_ns : targetRow.iteratif_ms;
      const fmt = state.unit === "ns" ? formatNs : formatMs;
      if (animateNumbers) tweenValue(els.kpiIterVal, val, fmt, 240);
      else els.kpiIterVal.textContent = fmt(val);
      els.kpiIterSub.textContent = formatTimeSecondary(targetRow, "iteratif", state.unit);
    } else {
      els.kpiIterVal.textContent = "Nonaktif";
      els.kpiIterSub.textContent = "Pilih Iteratif / Keduanya";
    }

    if (showRek) {
      const val = state.unit === "ns" ? targetRow.rekursif_ns : targetRow.rekursif_ms;
      const fmt = state.unit === "ns" ? formatNs : formatMs;
      if (animateNumbers) tweenValue(els.kpiRekVal, val, fmt, 240);
      else els.kpiRekVal.textContent = fmt(val);
      els.kpiRekSub.textContent = formatTimeSecondary(targetRow, "rekursif", state.unit);
    } else {
      els.kpiRekVal.textContent = "Nonaktif";
      els.kpiRekSub.textContent = "Pilih Rekursif / Keduanya";
    }

    const maxTime = Math.max(targetRow.iteratif_ns, targetRow.rekursif_ns, 1);
    const iterPct = showIter ? Math.max(8, (targetRow.iteratif_ns / maxTime) * 100) : 0;
    const rekPct = showRek ? Math.max(8, (targetRow.rekursif_ns / maxTime) * 100) : 0;

    els.raceBarIter.style.width = `${iterPct.toFixed(1)}%`;
    els.raceBarRek.style.width = `${rekPct.toFixed(1)}%`;

    if (state.algorithm === "iterative") {
      els.kpiSummaryVal.textContent = "Mode Iteratif";
      els.kpiSummarySub.textContent = `Menampilkan hasil Heap's Iteratif pada N = ${n}.`;
      els.chartTakeaway.textContent = `Pada N = ${n}, algoritma Iteratif mencatat waktu ${formatTimePrimary(targetRow, "iteratif", state.unit)} untuk ${formatInt(targetRow.total_permutasi)} permutasi.`;
    } else if (state.algorithm === "recursive") {
      els.kpiSummaryVal.textContent = "Mode Rekursif";
      els.kpiSummarySub.textContent = `Menampilkan hasil Rekursif Murni pada N = ${n}.`;
      els.chartTakeaway.textContent = `Pada N = ${n}, algoritma Rekursif Murni mencatat waktu ${formatTimePrimary(targetRow, "rekursif", state.unit)} untuk ${formatInt(targetRow.total_permutasi)} permutasi.`;
    } else {
      const comp = getComparisonSummary(targetRow.iteratif_ns, targetRow.rekursif_ns);
      els.kpiSummaryVal.textContent = comp.label;
      els.kpiSummarySub.textContent = "Bar yang lebih pendek berarti waktu eksekusi lebih cepat.";
      els.chartTakeaway.textContent = `Kesimpulan N = ${n}: ${comp.label} (${formatTimePrimary(targetRow, "iteratif", state.unit)} vs ${formatTimePrimary(targetRow, "rekursif", state.unit)}).`;
    }
  }

  function renderTable(rows) {
    const showIter = state.algorithm === "both" || state.algorithm === "iterative";
    const showRek = state.algorithm === "both" || state.algorithm === "recursive";
    const showComp = state.algorithm === "both";

    document.querySelector(".col-iter").classList.toggle("col-hidden", !showIter);
    document.querySelector(".col-rek").classList.toggle("col-hidden", !showRek);
    document.querySelector(".col-comp").classList.toggle("col-hidden", !showComp);

    if (!rows.length) {
      els.benchmarkTableBody.innerHTML =
        '<tr><td colspan="6" class="empty-cell">Belum ada data benchmark.</td></tr>';
      return;
    }

    const maxNsOverall = Math.max(
      1,
      ...rows.map((r) => Math.max(showIter ? r.iteratif_ns : 0, showRek ? r.rekursif_ns : 0))
    );

    const html = rows
      .map((row) => {
        const isSelected = row.n === state.inputSize || row.n === state.hoveredN;
        const labelKelompok = row.n === 1 ? "K1" : `K1..K${row.n}`;
        const iterBarPct = Math.max(4, (row.iteratif_ns / maxNsOverall) * 100);
        const rekBarPct = Math.max(4, (row.rekursif_ns / maxNsOverall) * 100);

        let compCell = "";
        if (showComp) {
          const comp = getComparisonSummary(row.iteratif_ns, row.rekursif_ns);
          compCell = `<span class="winner-pill ${comp.pillClass}">${comp.label}</span>`;
        }

        return `
          <tr data-n="${row.n}" class="${isSelected ? "is-selected" : ""}">
            <td><span class="n-badge">${row.n}</span></td>
            <td class="mono">${labelKelompok}</td>
            <td class="num mono">${formatInt(row.total_permutasi)}</td>
            <td class="num ${showIter ? "" : "col-hidden"}">
              <span class="cell-main">${formatTimePrimary(row, "iteratif", state.unit)}</span>
              <span class="cell-sub">${formatTimeSecondary(row, "iteratif", state.unit)}</span>
              <div class="mini-bar-wrap"><div class="mini-bar mini-bar-iter" style="width:${iterBarPct.toFixed(1)}%"></div></div>
            </td>
            <td class="num ${showRek ? "" : "col-hidden"}">
              <span class="cell-main">${formatTimePrimary(row, "rekursif", state.unit)}</span>
              <span class="cell-sub">${formatTimeSecondary(row, "rekursif", state.unit)}</span>
              <div class="mini-bar-wrap"><div class="mini-bar mini-bar-rek" style="width:${rekBarPct.toFixed(1)}%"></div></div>
            </td>
            <td class="${showComp ? "" : "col-hidden"}">${compCell}</td>
          </tr>
        `;
      })
      .join("");

    els.benchmarkTableBody.innerHTML = html;
  }

  // =========================================================================
  // CANVAS CHART (BERGAIRAH GAYA KARTUN)
  // =========================================================================
  let chartAnimFrame = null;
  let pendingDrawFrame = null;
  let chartGeometry = null;

  function scheduleChartDraw() {
    if (state.view !== "grafik") return;
    if (pendingDrawFrame) return;
    pendingDrawFrame = requestAnimationFrame(() => {
      pendingDrawFrame = null;
      renderChart(getVisibleRows());
    });
  }

  function animateChartDraw() {
    if (state.view !== "grafik") return;
    if (chartAnimFrame) cancelAnimationFrame(chartAnimFrame);
    state.chartProgress = 0;
    const start = performance.now();
    const duration = 420;

    function tick(now) {
      const t = Math.min(1, (now - start) / duration);
      state.chartProgress = 1 - Math.pow(1 - t, 3);
      renderChart(getVisibleRows());
      if (t < 1) {
        chartAnimFrame = requestAnimationFrame(tick);
      } else {
        chartAnimFrame = null;
      }
    }
    chartAnimFrame = requestAnimationFrame(tick);
  }

  function getChartColors() {
    const style = getComputedStyle(document.documentElement);
    return {
      ink: style.getPropertyValue("--ink").trim(),
      muted: style.getPropertyValue("--text-muted").trim(),
      dot: style.getPropertyValue("--dot-color").trim(),
      surface: style.getPropertyValue("--surface").trim(),
      iter: style.getPropertyValue("--iter").trim(),
      rek: style.getPropertyValue("--rek").trim(),
    };
  }

  function formatAxisValue(val, unit, isLog) {
    if (!isLog && val === 0) return "0";
    if (isLog) {
      if (val >= 1000) return `${(val / 1000).toFixed(0)}k`;
      if (val >= 1) return val.toFixed(val >= 10 ? 0 : 1);
      if (val >= 0.01) return val.toFixed(2);
      return val.toExponential(0);
    }
    if (unit === "ns") {
      if (val >= 1e6) return `${(val / 1e6).toFixed(1)}M`;
      if (val >= 1e3) return `${(val / 1e3).toFixed(0)}k`;
      return val.toFixed(0);
    }
    if (val >= 100) return val.toFixed(0);
    if (val >= 1) return val.toFixed(1);
    if (val >= 0.01) return val.toFixed(2);
    return val.toFixed(4);
  }

  function renderChart(rows) {
    const canvas = els.canvas;
    const container = els.chartContainer;
    if (!canvas || !container) return;

    const rect = container.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;

    const dpr = window.devicePixelRatio || 1;
    const width = rect.width - 16;
    const height = rect.height - 16;

    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const colors = getChartColors();
    const showIter = state.algorithm === "both" || state.algorithm === "iterative";
    const showRek = state.algorithm === "both" || state.algorithm === "recursive";

    els.legendIter.classList.toggle("is-hidden", !showIter);
    els.legendRek.classList.toggle("is-hidden", !showRek);

    if (!rows.length) return;

    const pad = {
      top: 24,
      right: 22,
      bottom: 40,
      left: width < 480 ? 52 : 66,
    };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const field = state.unit === "ns" ? "ns" : "ms";
    const iterKey = `iteratif_${field}`;
    const rekKey = `rekursif_${field}`;

    const allValues = [];
    rows.forEach((r) => {
      if (showIter) allValues.push(r[iterKey]);
      if (showRek) allValues.push(r[rekKey]);
    });

    const isLog = state.scale === "log";
    const minLogFloor = state.unit === "ns" ? 10 : 0.0001;

    let yMin = 0;
    let yMax = Math.max(...allValues, state.unit === "ns" ? 1000 : 0.01);

    if (isLog) {
      const positiveVals = allValues.map((v) => Math.max(minLogFloor, v));
      const rawMin = Math.min(...positiveVals);
      const rawMax = Math.max(...positiveVals);
      yMin = Math.pow(10, Math.floor(Math.log10(rawMin)));
      yMax = Math.pow(10, Math.ceil(Math.log10(rawMax)));
      if (yMax <= yMin) yMax = yMin * 10;
    } else {
      yMax = yMax * 1.14;
      if (yMax <= 0) yMax = 1;
    }

    const getX = (index) => {
      if (rows.length === 1) return pad.left + plotW / 2;
      return pad.left + (index / (rows.length - 1)) * plotW;
    };

    const getY = (val) => {
      if (isLog) {
        const clamped = Math.max(yMin, val);
        const norm = (Math.log10(clamped) - Math.log10(yMin)) / (Math.log10(yMax) - Math.log10(yMin));
        return pad.top + plotH - norm * plotH;
      }
      return pad.top + plotH - (val / yMax) * plotH;
    };

    // Comic dashed gridlines
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    const tickCount = 5;
    for (let t = 0; t <= tickCount; t++) {
      let tickVal;
      const yPos = pad.top + plotH - (t / tickCount) * plotH;
      if (isLog) {
        const logMin = Math.log10(yMin);
        const logMax = Math.log10(yMax);
        tickVal = Math.pow(10, logMin + (t / tickCount) * (logMax - logMin));
      } else {
        tickVal = (t / tickCount) * yMax;
      }

      ctx.save();
      ctx.strokeStyle = colors.dot;
      ctx.lineWidth = 1.5;
      if (t > 0) ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(pad.left, yPos);
      ctx.lineTo(pad.left + plotW, yPos);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = colors.muted;
      ctx.fillText(formatAxisValue(tickVal, state.unit, isLog), pad.left - 8, yPos);
    }

    ctx.fillStyle = colors.muted;
    ctx.font = '700 12px "Fredoka", sans-serif';
    ctx.textAlign = "left";
    ctx.fillText(`Waktu (${state.unit})${isLog ? " • Log10" : ""}`, pad.left, 11);

    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.font = '700 11px "JetBrains Mono", monospace';
    rows.forEach((row, idx) => {
      const x = getX(idx);
      ctx.fillStyle = row.n === state.hoveredN || row.n === state.inputSize ? colors.ink : colors.muted;
      ctx.fillText(`N=${row.n}`, x, pad.top + plotH + 10);
    });

    if (state.hoveredN !== null) {
      const hoverIdx = rows.findIndex((r) => r.n === state.hoveredN);
      if (hoverIdx !== -1) {
        const hx = getX(hoverIdx);
        ctx.save();
        ctx.strokeStyle = colors.ink;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(hx, pad.top);
        ctx.lineTo(hx, pad.top + plotH);
        ctx.stroke();
        ctx.restore();
      }
    }

    function toHexColor(cssColor) {
      if (cssColor.startsWith("#") && cssColor.length === 7) return cssColor;
      const tmp = document.createElement("canvas").getContext("2d");
      tmp.fillStyle = cssColor;
      return tmp.fillStyle;
    }

    const clipRightX = pad.left + plotW * state.chartProgress + 14;

    function drawCartoonSeries(key, strokeColor) {
      const points = rows.map((row, idx) => ({
        x: getX(idx),
        y: getY(row[key]),
        n: row.n,
      }));

      ctx.save();
      ctx.beginPath();
      ctx.rect(pad.left - 10, 0, Math.max(14, clipRightX - pad.left + 10), height);
      ctx.clip();

      if (points.length > 1) {
        const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
        grad.addColorStop(0, strokeColor + "38");
        grad.addColorStop(1, strokeColor + "05");

        ctx.beginPath();
        ctx.moveTo(points[0].x, pad.top + plotH);
        points.forEach((p) => ctx.lineTo(p.x, p.y));
        ctx.lineTo(points[points.length - 1].x, pad.top + plotH);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }

      // Bold comic ink casing behind colored stroke
      ctx.strokeStyle = colors.ink;
      ctx.lineWidth = 6.5;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      points.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();

      points.forEach((p) => {
        const isHighlighted = p.n === state.hoveredN || p.n === state.inputSize;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isHighlighted ? 6.5 : 4.8, 0, Math.PI * 2);
        ctx.fillStyle = strokeColor;
        ctx.fill();
        ctx.lineWidth = 2.2;
        ctx.strokeStyle = colors.ink;
        ctx.stroke();
      });

      ctx.restore();
    }

    if (showRek) drawCartoonSeries(rekKey, toHexColor(colors.rek));
    if (showIter) drawCartoonSeries(iterKey, toHexColor(colors.iter));

    chartGeometry = {
      rows,
      pad,
      plotW,
      plotH,
      width,
      height,
      getX,
      showIter,
      showRek,
    };
  }

  function updateTooltip(clientX, clientY) {
    if (!chartGeometry || !chartGeometry.rows.length) {
      els.chartTooltip.hidden = true;
      return;
    }

    const rect = els.canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    if (
      x < chartGeometry.pad.left - 16 ||
      x > chartGeometry.pad.left + chartGeometry.plotW + 16 ||
      y < 0 ||
      y > rect.height
    ) {
      hideTooltip();
      return;
    }

    let closestIdx = 0;
    let bestDist = Infinity;
    chartGeometry.rows.forEach((_, idx) => {
      const dist = Math.abs(chartGeometry.getX(idx) - x);
      if (dist < bestDist) {
        bestDist = dist;
        closestIdx = idx;
      }
    });

    const row = chartGeometry.rows[closestIdx];
    if (state.hoveredN !== row.n) {
      state.hoveredN = row.n;
      scheduleChartDraw();

      let rowsHtml = "";
      if (chartGeometry.showIter) {
        rowsHtml += `
          <div class="tooltip-row">
            <span class="tooltip-label"><span class="dot dot-iter"></span> Iteratif</span>
            <span class="mono"><strong>${formatTimePrimary(row, "iteratif", state.unit)}</strong></span>
          </div>
        `;
      }
      if (chartGeometry.showRek) {
        rowsHtml += `
          <div class="tooltip-row">
            <span class="tooltip-label"><span class="dot dot-rek"></span> Rekursif</span>
            <span class="mono"><strong>${formatTimePrimary(row, "rekursif", state.unit)}</strong></span>
          </div>
        `;
      }

      els.chartTooltip.innerHTML = `
        <div class="tooltip-title">
          <span>N = ${row.n}</span>
          <span class="mono">${formatInt(row.total_permutasi)} perm.</span>
        </div>
        ${rowsHtml}
      `;
    }

    els.chartTooltip.hidden = false;

    const tipW = els.chartTooltip.offsetWidth || 195;
    const tipH = els.chartTooltip.offsetHeight || 84;
    const pointX = chartGeometry.getX(closestIdx);
    let left = pointX + 18;
    if (left + tipW > rect.width) {
      left = Math.max(8, pointX - tipW - 14);
    }
    const top = Math.max(8, Math.min(rect.height - tipH - 8, y - tipH / 2));

    els.chartTooltip.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(top)}px, 0)`;
  }

  function hideTooltip() {
    if (state.hoveredN !== null) {
      state.hoveredN = null;
      scheduleChartDraw();
    }
    els.chartTooltip.hidden = true;
  }

  function renderAll(animateNumbers = true) {
    updateInputControls();
    const visibleRows = getVisibleRows();
    renderKPIs(visibleRows, animateNumbers);
    renderTable(visibleRows);
    scheduleChartDraw();
  }

  // =========================================================================
  // EXPORT CSV
  // =========================================================================
  function exportCsv() {
    const rows = getVisibleRows();
    if (!rows.length) return;

    const headers = [
      "N",
      "Kelompok",
      "Total_Permutasi",
      "Iteratif_ms",
      "Iteratif_ns",
      "Rekursif_ms",
      "Rekursif_ns",
    ];
    const lines = [headers.join(",")];

    rows.forEach((r) => {
      const grp = r.n === 1 ? "K1" : `K1..K${r.n}`;
      lines.push(
        [
          r.n,
          grp,
          r.total_permutasi,
          r.iteratif_ms.toFixed(6),
          r.iteratif_ns.toFixed(2),
          r.rekursif_ms.toFixed(6),
          r.rekursif_ns.toFixed(2),
        ].join(",")
      );
    });

    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `benchmark_permutasi_N1-${state.inputSize}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // =========================================================================
  // THEME & EVENTS
  // =========================================================================
  function initTheme() {
    try {
      const saved = localStorage.getItem("tubes_aka_theme");
      if (saved === "dark" || saved === "light") {
        els.html.setAttribute("data-theme", saved);
      }
    } catch (_) {}

    els.themeToggle.addEventListener("click", () => {
      const current = els.html.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      els.html.setAttribute("data-theme", next);
      try {
        localStorage.setItem("tubes_aka_theme", next);
      } catch (_) {}
      scheduleChartDraw();
    });
  }

  function bindEvents() {
    // Navigasi antar halaman
    els.navTabs.forEach((tab) => {
      tab.addEventListener("click", () => switchView(tab.dataset.view));
    });

    els.gotoButtons.forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.goto));
    });

    window.addEventListener("hashchange", () => {
      const h = location.hash.replace("#", "");
      if (VALID_VIEWS.includes(h)) switchView(h, false);
    });

    els.segButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.algorithm === btn.dataset.algo) return;
        state.algorithm = btn.dataset.algo;
        els.segButtons.forEach((b) => {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-pressed", String(active));
        });
        renderAll(true);
      });
    });

    els.inputSizeRange.addEventListener("input", (e) => {
      const nextN = clampN(e.target.value);
      if (nextN === state.inputSize) return;
      state.inputSize = nextN;
      renderAll(true);
    });

    els.inputSizeNumber.addEventListener("input", (e) => {
      if (e.target.value === "") return;
      const nextN = clampN(e.target.value);
      if (nextN === state.inputSize) return;
      state.inputSize = nextN;
      renderAll(true);
    });

    els.inputSizeNumber.addEventListener("blur", (e) => {
      state.inputSize = clampN(e.target.value);
      renderAll(false);
    });

    els.decNBtn.addEventListener("click", () => {
      const nextN = clampN(state.inputSize - 1);
      if (nextN === state.inputSize) return;
      state.inputSize = nextN;
      renderAll(true);
    });

    els.incNBtn.addEventListener("click", () => {
      const nextN = clampN(state.inputSize + 1);
      if (nextN === state.inputSize) return;
      state.inputSize = nextN;
      renderAll(true);
    });

    els.presetChips.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextN = clampN(btn.dataset.size);
        if (nextN === state.inputSize) return;
        state.inputSize = nextN;
        renderAll(true);
      });
    });

    els.executionMode.addEventListener("change", (e) => {
      state.executionMode = e.target.value;
      executeBenchmark();
    });

    els.runBenchmarkBtn.addEventListener("click", () => {
      executeBenchmark();
    });

    els.scaleButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.scale === btn.dataset.scale) return;
        state.scale = btn.dataset.scale;
        els.scaleButtons.forEach((b) => b.classList.toggle("active", b === btn));
        animateChartDraw();
      });
    });

    els.unitButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        if (state.unit === btn.dataset.unit) return;
        state.unit = btn.dataset.unit;
        els.unitButtons.forEach((b) => {
          b.classList.toggle("active", b.dataset.unit === state.unit);
        });
        renderAll(true);
      });
    });

    // Simulator Controls
    els.simNButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextN = Number(btn.dataset.simN);
        if (nextN === sim.n) return;
        els.simNButtons.forEach((b) => b.classList.toggle("active", b === btn));
        initSimulation(nextN);
      });
    });

    els.simSpeedButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        sim.speed = btn.dataset.speed;
        els.simSpeedButtons.forEach((b) => b.classList.toggle("active", b === btn));
        if (sim.playing) startSimulation();
      });
    });

    els.simPlayBtn.addEventListener("click", () => {
      if (sim.playing) stopSimulation();
      else startSimulation();
    });

    els.simStepBtn.addEventListener("click", () => {
      stopSimulation();
      const maxSteps = Math.max(sim.iterSteps.length, sim.rekSteps.length) - 1;
      if (sim.stepIdx < maxSteps) {
        sim.stepIdx += 1;
        renderSimStep();
      }
    });

    els.simResetBtn.addEventListener("click", () => {
      initSimulation(sim.n);
    });

    // Chart pointer events
    els.canvas.addEventListener("mousemove", (e) => updateTooltip(e.clientX, e.clientY));
    els.canvas.addEventListener("mouseleave", hideTooltip);
    els.canvas.addEventListener(
      "touchstart",
      (e) => {
        if (e.touches[0]) updateTooltip(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true }
    );
    els.canvas.addEventListener(
      "touchmove",
      (e) => {
        if (e.touches[0]) updateTooltip(e.touches[0].clientX, e.touches[0].clientY);
      },
      { passive: true }
    );

    // Table row select
    els.benchmarkTableBody.addEventListener("click", (e) => {
      const tr = e.target.closest("tr[data-n]");
      if (!tr) return;
      const n = clampN(tr.dataset.n);
      state.hoveredN = state.hoveredN === n ? null : n;
      renderTable(getVisibleRows());
      scheduleChartDraw();
    });

    els.exportCsvBtn.addEventListener("click", exportCsv);

    els.codeTabButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = `tab-${btn.dataset.tab}`;
        els.codeTabButtons.forEach((b) => b.classList.toggle("active", b === btn));
        document.querySelectorAll(".tab-panel").forEach((panel) => {
          panel.classList.toggle("active", panel.id === targetId);
        });
      });
    });

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(() => scheduleChartDraw());
      ro.observe(els.chartContainer);
    } else {
      window.addEventListener("resize", () => scheduleChartDraw());
    }
  }

  function init() {
    initTheme();
    bindEvents();
    const initialHash = location.hash.replace("#", "");
    if (VALID_VIEWS.includes(initialHash)) {
      switchView(initialHash, false);
    }
    updateInputControls();
    initSimulation(3);
    initialBootBenchmark();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
