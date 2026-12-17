/**
 * 邓紫棋《I AM GLORIA》巡演彩带收集管理 - 核心应用逻辑
 * 融合 Apple Fluid Interfaces 物理弹簧与手势交互、双视图、实时 KPI、换彩带文案与本地持久化
 */
(function () {
  'use strict';

  const {
    COLOR_META,
    COLOR_ORDER,
    SOURCE_PRESETS,
    PATTERN_GROUPS,
    INITIAL_CONFETTI,
    renderRibbonArtwork,
  } = window.GLORIA_DATA;

  const STORAGE_KEY = 'gem_gloria_confetti_v1';
  const STORAGE_BACKUP_KEY = 'gem_gloria_confetti_v1_backup';
  const prefersReducedMotion = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ==================== Apple 物理动效工具 ====================

  /**
   * Apple 阻尼弹簧求解器（基于 dampingRatio & response，可随时中断并继承速度）
   */
  function createSpringRunner() {
    let rafId = null;
    let current = 0;
    let velocity = 0;

    return {
      get value() {
        return current;
      },
      setImmediate(val, onUpdate) {
        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;
        current = val;
        velocity = 0;
        if (onUpdate) onUpdate(current);
      },
      animateTo(target, { dampingRatio = 1.0, response = 0.34, initialVelocity, onUpdate, onComplete } = {}) {
        if (rafId) cancelAnimationFrame(rafId);
        if (typeof initialVelocity === 'number') velocity = initialVelocity;

        if (prefersReducedMotion()) {
          current = target;
          velocity = 0;
          if (onUpdate) onUpdate(current);
          if (onComplete) onComplete();
          return;
        }

        const omega = (2 * Math.PI) / Math.max(response, 0.08);
        const stiffness = omega * omega;
        const damping = 2 * dampingRatio * omega;
        let lastTime = performance.now();

        const step = (now) => {
          const dt = Math.min((now - lastTime) / 1000, 0.032);
          lastTime = now;

          const displacement = current - target;
          const force = -stiffness * displacement - damping * velocity;
          velocity += force * dt;
          current += velocity * dt;

          if (onUpdate) onUpdate(current);

          if (Math.abs(target - current) < 0.002 && Math.abs(velocity) < 0.005) {
            current = target;
            velocity = 0;
            rafId = null;
            if (onUpdate) onUpdate(current);
            if (onComplete) onComplete();
            return;
          }
          rafId = requestAnimationFrame(step);
        };
        rafId = requestAnimationFrame(step);
      },
    };
  }

  // Apple 橡皮筋阻尼函数
  function rubberband(overshoot, dimension, constant = 0.55) {
    return (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot));
  }

  // Apple 指数衰减动量预测
  function projectMomentum(velocityPxPerSec, decelerationRate = 0.998) {
    return ((velocityPxPerSec / 1000) * decelerationRate) / (1 - decelerationRate);
  }

  function hapticTick() {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(8);
      } catch (_) {}
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ==================== 状态与持久化 ====================

  const state = {
    view: 'grouped', // 'grouped' | 'wall'
    filters: {
      color: 'all',
      status: 'all',
      search: '',
    },
    records: {}, // { [id]: { count, source, condition, note, updatedAt } }
    customItems: [], // 用户新增彩带列表
    poster: {
      mode: 'wall', // 'wall' | 'trade' | 'collected'
      theme: 'light', // 'light' | 'dark'
      includeTradeList: true,
      watermark: '',
    },
    activeSheetId: null,
    editingItemId: null,
  };

  function loadState() {
    try {
      let raw = localStorage.getItem(STORAGE_KEY);
      // 若主存储意外为空，自动尝试从静默双保险快照恢复
      if (!raw) {
        const backupRaw = localStorage.getItem(STORAGE_BACKUP_KEY);
        if (backupRaw) {
          raw = backupRaw;
          localStorage.setItem(STORAGE_KEY, backupRaw);
        }
      }
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        if (parsed.view === 'grouped' || parsed.view === 'wall') {
          state.view = parsed.view;
        }
        if (parsed.records && typeof parsed.records === 'object') {
          state.records = sanitizeRecords(parsed.records);
        }
        if (Array.isArray(parsed.customItems)) {
          state.customItems = sanitizeCustomItems(parsed.customItems);
        }
        if (parsed.poster && typeof parsed.poster === 'object') {
          if (['wall', 'trade', 'collected'].includes(parsed.poster.mode)) {
            state.poster.mode = parsed.poster.mode;
          }
          if (['light', 'dark'].includes(parsed.poster.theme)) {
            state.poster.theme = parsed.poster.theme;
          }
          if (typeof parsed.poster.includeTradeList === 'boolean') {
            state.poster.includeTradeList = parsed.poster.includeTradeList;
          }
          if (typeof parsed.poster.watermark === 'string') {
            state.poster.watermark = parsed.poster.watermark.slice(0, 28);
          }
        }
        // 启动时静默同步一份有效快照，确保用户数据万无一失
        if (Object.keys(state.records).length > 0 || state.customItems.length > 0) {
          localStorage.setItem(STORAGE_BACKUP_KEY, raw);
        }
      }
    } catch (err) {
      console.warn('读取本地存储失败，已使用默认空记录：', err);
    }
  }

  let diskSyncTimer = null;

  // 只有桌面端用 serve.js 起的本机网页才去读写硬盘备份；
  // 原生 APK 的 WebView 地址也是 https://localhost，不能把它误判成本地开发服务器。
  function isDesktopLocalDevServer() {
    if (isNativeAndroidApp()) return false;
    return window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost';
  }

  function syncBackupToLocalDisk(payload) {
    if (!isDesktopLocalDevServer()) return;
    if (diskSyncTimer) clearTimeout(diskSyncTimer);
    diskSyncTimer = setTimeout(() => {
      fetch('/api/backup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).catch(() => {});
    }, 300);
  }

  async function tryRestoreFromLocalDisk() {
    if (!isDesktopLocalDevServer()) return;
    if (Object.keys(state.records).length > 0 || state.customItems.length > 0) {
      // 已有本地数据，启动时自动静默同步一份到项目硬盘 my-collection-backup.json
      syncBackupToLocalDisk({
        app: 'GEM-IAMGLORIA-CONFETTI',
        version: 1,
        view: state.view,
        records: state.records,
        customItems: state.customItems,
        poster: state.poster,
        savedAt: Date.now(),
      });
      return;
    }
    try {
      const resp = await fetch('/api/backup');
      if (!resp.ok) return;
      const parsed = await resp.json();
      if (parsed && typeof parsed === 'object' && (parsed.records || parsed.customItems)) {
        state.records = sanitizeRecords(parsed.records || {});
        state.customItems = sanitizeCustomItems(parsed.customItems || []);
        if (Object.keys(state.records).length > 0 || state.customItems.length > 0) {
          saveState();
          renderAll();
          showToast('已从本地硬盘备份自动恢复你的收集数据');
        }
      }
    } catch (_) {}
  }

  function saveState() {
    try {
      const payload = {
        app: 'GEM-IAMGLORIA-CONFETTI',
        version: 1,
        view: state.view,
        records: state.records,
        customItems: state.customItems,
        poster: state.poster,
        savedAt: Date.now(),
      };
      const serialized = JSON.stringify(payload);
      localStorage.setItem(STORAGE_KEY, serialized);
      // 当存在有效记录时同步更新静默备份与本地硬盘 JSON 文件
      if (Object.keys(state.records).length > 0 || state.customItems.length > 0) {
        localStorage.setItem(STORAGE_BACKUP_KEY, serialized);
        syncBackupToLocalDisk(payload);
      }
    } catch (err) {
      console.warn('写入 localStorage 失败：', err);
    }
  }

  function sanitizeCount(value) {
    const num = Number.parseInt(String(value), 10);
    if (!Number.isFinite(num) || num < 0) return 0;
    return num;
  }

  function sanitizeRecords(recordsObj) {
    const clean = {};
    Object.keys(recordsObj || {}).forEach((id) => {
      const r = recordsObj[id];
      if (!r || typeof r !== 'object') return;
      clean[id] = {
        count: sanitizeCount(r.count),
        source: typeof r.source === 'string' ? r.source.trim().slice(0, 80) : '',
        condition: typeof r.condition === 'string' ? r.condition.trim().slice(0, 60) : '',
        note: typeof r.note === 'string' ? r.note.trim().slice(0, 300) : '',
        customPhoto: typeof r.customPhoto === 'string' && r.customPhoto.startsWith('data:image/') ? r.customPhoto : '',
        updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : Date.now(),
      };
    });
    return clean;
  }

  function sanitizeCustomItems(list) {
    return (list || [])
      .filter((item) => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.name === 'string')
      .map((item) => ({
        id: item.id,
        name: item.name.trim().slice(0, 40),
        enName: typeof item.enName === 'string' ? item.enName.trim().slice(0, 40) : '',
        category: item.category === 'special' ? 'special' : 'city',
        groupId: item.category === 'special' ? 'custom-special' : 'city',
        color: COLOR_META[item.color] ? item.color : 'blue',
        variant: typeof item.variant === 'string' && item.variant.trim()
          ? item.variant.trim().slice(0, 24)
          : COLOR_META[item.color]?.shortName || '蓝色',
        image: typeof item.image === 'string' ? item.image : '',
        motif: item.category === 'city' ? 'city' : 'custom',
        isCustom: true,
      }));
  }

  function getAllItems() {
    return INITIAL_CONFETTI.concat(state.customItems);
  }

  function getItemById(id) {
    return getAllItems().find((item) => item.id === id) || null;
  }

  function getRecord(id) {
    return (
      state.records[id] || {
        count: 0,
        source: '',
        condition: '',
        note: '',
        customPhoto: '',
      }
    );
  }

  function getItemStatus(count) {
    if (count >= 2) return 'tradeable';
    if (count === 1) return 'collected';
    return 'missing';
  }

  function hasNoteData(rec) {
    return Boolean(rec && (rec.source || rec.condition || rec.note));
  }

  function getNoteSummary(rec) {
    const parts = [rec.source, rec.condition, rec.note].filter(Boolean);
    return parts.join(' · ');
  }

  function setItemCount(id, nextCount) {
    const count = sanitizeCount(nextCount);
    const prev = getRecord(id);
    state.records[id] = {
      ...prev,
      count,
      updatedAt: Date.now(),
    };
    saveState();
    renderAll();
  }

  function updateItemDetails(id, { count, source, condition, note, customPhoto }) {
    const prev = getRecord(id);
    state.records[id] = {
      count: sanitizeCount(count),
      source: String(source || '').trim().slice(0, 80),
      condition: String(condition || '').trim().slice(0, 60),
      note: String(note || '').trim().slice(0, 300),
      customPhoto: typeof customPhoto === 'string' ? customPhoto : (prev.customPhoto || ''),
      updatedAt: Date.now(),
    };
    saveState();
    renderAll();
  }

  /**
   * 压缩用户上传的本地实拍照片为轻量 JPEG DataURL（最大宽 480px）
   */
  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file || !file.type.startsWith('image/')) {
        reject(new Error('not-image'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('read-error'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('decode-error'));
        img.onload = () => {
          const maxW = 480;
          const scale = img.width > maxW ? maxW / img.width : 1;
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
    });
  }

  // ==================== 筛选逻辑 ====================

  function matchesFilters(item) {
    const rec = getRecord(item.id);
    const { color, status, search } = state.filters;

    if (color !== 'all' && item.color !== color) return false;

    if (status === 'missing' && rec.count !== 0) return false;
    if (status === 'collected' && rec.count < 1) return false;
    if (status === 'tradeable' && rec.count < 2) return false;

    if (search) {
      const q = search.toLowerCase();
      const haystack = [
        item.name,
        item.enName,
        item.variant,
        COLOR_META[item.color]?.name,
        item.row && item.col ? `${item.row}-${item.col}` : '',
        rec.source,
        rec.condition,
        rec.note,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  }

  function hasActiveFilters() {
    return (
      state.filters.color !== 'all' ||
      state.filters.status !== 'all' ||
      state.filters.search.length > 0
    );
  }

  // ==================== DOM 缓存 ====================

  const dom = {
    segmentedThumb: document.getElementById('segmentedThumb'),
    tabGrouped: document.getElementById('tabGrouped'),
    tabWall: document.getElementById('tabWall'),
    viewGrouped: document.getElementById('viewGrouped'),
    viewWall: document.getElementById('viewWall'),

    kpiCollected: document.getElementById('kpiCollected'),
    kpiTotal: document.getElementById('kpiTotal'),
    kpiPercent: document.getElementById('kpiPercent'),
    kpiSummaryHint: document.getElementById('kpiSummaryHint'),
    kpiTotalPieces: document.getElementById('kpiTotalPieces'),
    kpiTradeable: document.getElementById('kpiTradeable'),
    kpiTradeableKinds: document.getElementById('kpiTradeableKinds'),
    overallProgressBar: document.getElementById('overallProgressBar'),
    overallProgressFill: document.getElementById('overallProgressFill'),
    colorCapsules: document.getElementById('colorCapsules'),

    searchInput: document.getElementById('searchInput'),
    btnClearSearch: document.getElementById('btnClearSearch'),
    colorFilterGroup: document.getElementById('colorFilterGroup'),
    statusFilterGroup: document.getElementById('statusFilterGroup'),
    filterMetaRow: document.getElementById('filterMetaRow'),
    filterResultCount: document.getElementById('filterResultCount'),
    btnResetFilters: document.getElementById('btnResetFilters'),

    specialSection: document.getElementById('specialSection'),
    specialCounter: document.getElementById('specialCounter'),
    patternGroupsContainer: document.getElementById('patternGroupsContainer'),
    citySection: document.getElementById('citySection'),
    cityCounter: document.getElementById('cityCounter'),
    cityGridContainer: document.getElementById('cityGridContainer'),
    groupedEmptyState: document.getElementById('groupedEmptyState'),
    btnEmptyReset: document.getElementById('btnEmptyReset'),

    wallGridContainer: document.getElementById('wallGridContainer'),
    customWallSection: document.getElementById('customWallSection'),
    customWallGrid: document.getElementById('customWallGrid'),

    sheetBackdrop: document.getElementById('sheetBackdrop'),
    detailSheet: document.getElementById('detailSheet'),
    detailBadges: document.getElementById('detailBadges'),
    detailSheetTitle: document.getElementById('detailSheetTitle'),
    detailSheetSubtitle: document.getElementById('detailSheetSubtitle'),
    detailRibbonStage: document.getElementById('detailRibbonStage'),
    detailPhotoInput: document.getElementById('detailPhotoInput'),
    btnRestorePhoto: document.getElementById('btnRestorePhoto'),
    detailStatusPill: document.getElementById('detailStatusPill'),
    detailMinus: document.getElementById('detailMinus'),
    detailPlus: document.getElementById('detailPlus'),
    detailQtyInput: document.getElementById('detailQtyInput'),
    sourcePresetTags: document.getElementById('sourcePresetTags'),
    detailSourceInput: document.getElementById('detailSourceInput'),
    detailConditionInput: document.getElementById('detailConditionInput'),
    detailNoteInput: document.getElementById('detailNoteInput'),
    btnDeleteCustom: document.getElementById('btnDeleteCustom'),
    btnSaveDetail: document.getElementById('btnSaveDetail'),

    tradeSheet: document.getElementById('tradeSheet'),
    optIncludeProgress: document.getElementById('optIncludeProgress'),
    optIncludeNotes: document.getElementById('optIncludeNotes'),
    optCompactMissing: document.getElementById('optCompactMissing'),
    tradeTextOutput: document.getElementById('tradeTextOutput'),
    tradeStatsSummary: document.getElementById('tradeStatsSummary'),
    btnCopyTradeText: document.getElementById('btnCopyTradeText'),

    addSheet: document.getElementById('addSheet'),
    addConfettiForm: document.getElementById('addConfettiForm'),
    addName: document.getElementById('addName'),
    addEnName: document.getElementById('addEnName'),
    addCategory: document.getElementById('addCategory'),
    addVariant: document.getElementById('addVariant'),
    addCount: document.getElementById('addCount'),
    addSource: document.getElementById('addSource'),
    addPhotoInput: document.getElementById('addPhotoInput'),

    backupSheet: document.getElementById('backupSheet'),
    btnExportJson: document.getElementById('btnExportJson'),
    importJsonInput: document.getElementById('importJsonInput'),
    optResetRemoveCustom: document.getElementById('optResetRemoveCustom'),
    btnResetAll: document.getElementById('btnResetAll'),

    btnOpenPoster: document.getElementById('btnOpenPoster'),
    btnOpenTrade: document.getElementById('btnOpenTrade'),
    btnOpenAdd: document.getElementById('btnOpenAdd'),
    btnOpenBackup: document.getElementById('btnOpenBackup'),

    posterSheet: document.getElementById('posterSheet'),
    posterModeGroup: document.getElementById('posterModeGroup'),
    posterThemeGroup: document.getElementById('posterThemeGroup'),
    optPosterTradeList: document.getElementById('optPosterTradeList'),
    posterWatermarkInput: document.getElementById('posterWatermarkInput'),
    posterPreviewStage: document.getElementById('posterPreviewStage'),
    posterLoading: document.getElementById('posterLoading'),
    posterPreviewImg: document.getElementById('posterPreviewImg'),
    posterFallbackTip: document.getElementById('posterFallbackTip'),
    btnOpenCleanShot: document.getElementById('btnOpenCleanShot'),
    btnCopyPosterImg: document.getElementById('btnCopyPosterImg'),
    btnDownloadPoster: document.getElementById('btnDownloadPoster'),

    cleanShotOverlay: document.getElementById('cleanShotOverlay'),
    cleanShotStage: document.getElementById('cleanShotStage'),
    btnExitCleanShot: document.getElementById('btnExitCleanShot'),

    toastContainer: document.getElementById('toastContainer'),
  };

  // Segmented Control 物理弹簧滑块
  const thumbSpring = createSpringRunner();

  function syncSegmentedThumb(immediate = false) {
    const targetX = state.view === 'wall' ? 100 : 0;
    const apply = (val) => {
      dom.segmentedThumb.style.transform = `translate3d(${val}%, 0, 0)`;
    };
    if (immediate) {
      thumbSpring.setImmediate(targetX, apply);
    } else {
      thumbSpring.animateTo(targetX, {
        dampingRatio: 1.0,
        response: 0.34,
        onUpdate: apply,
      });
    }
  }

  // ==================== 渲染：顶部 KPI 与四色进度胶囊 ====================

  function renderKPI() {
    const items = getAllItems();
    const totalKinds = items.length;
    let collectedKinds = 0;
    let totalPieces = 0;
    let tradeablePieces = 0;
    let tradeableKinds = 0;

    const colorStats = {
      blue: { collected: 0, total: 0, pieces: 0 },
      silver: { collected: 0, total: 0, pieces: 0 },
      pink: { collected: 0, total: 0, pieces: 0 },
      purple: { collected: 0, total: 0, pieces: 0 },
    };

    items.forEach((item) => {
      const count = getRecord(item.id).count;
      const cStat = colorStats[item.color] || colorStats.blue;
      cStat.total += 1;
      cStat.pieces += count;
      totalPieces += count;

      if (count >= 1) {
        collectedKinds += 1;
        cStat.collected += 1;
      }
      if (count >= 2) {
        tradeableKinds += 1;
        tradeablePieces += count - 1;
      }
    });

    const pct = totalKinds > 0 ? Math.round((collectedKinds / totalKinds) * 100) : 0;

    dom.kpiCollected.textContent = String(collectedKinds);
    dom.kpiTotal.textContent = String(totalKinds);
    dom.kpiPercent.textContent = `${pct}%`;
    dom.kpiTotalPieces.textContent = String(totalPieces);
    dom.kpiTradeable.textContent = String(tradeablePieces);
    dom.kpiTradeableKinds.textContent =
      tradeableKinds > 0 ? `${tradeableKinds} 款有余量可换` : '暂无重复可换彩带';

    dom.overallProgressFill.style.width = `${pct}%`;
    dom.overallProgressBar.setAttribute('aria-valuenow', String(pct));

    if (collectedKinds === 0) {
      dom.kpiSummaryHint.textContent = '点按下方 + 号记录你的第一条《I AM GLORIA》彩带';
    } else if (collectedKinds === totalKinds) {
      dom.kpiSummaryHint.textContent = '恭喜达成全图鉴集齐成就！每一场星光都在你手中 ✨';
    } else {
      const remaining = totalKinds - collectedKinds;
      dom.kpiSummaryHint.textContent = `距离全图鉴还差 ${remaining} 款，继续加油收集吧`;
    }

    // 渲染四色进度胶囊
    const gradientMap = {
      blue: 'var(--c-blue-grad)',
      silver: 'linear-gradient(135deg, #94A3B8, #CBD5E1)',
      pink: 'var(--c-pink-grad)',
      purple: 'var(--c-purple-grad)',
    };
    const ringMap = {
      blue: 'var(--c-blue-ring)',
      silver: 'var(--c-silver-ring)',
      pink: 'var(--c-pink-ring)',
      purple: 'var(--c-purple-ring)',
    };

    dom.colorCapsules.innerHTML = COLOR_ORDER.map((colorId) => {
      const meta = COLOR_META[colorId];
      const stat = colorStats[colorId];
      const cPct = stat.total > 0 ? Math.round((stat.collected / stat.total) * 100) : 0;
      const isSelected = state.filters.color === colorId;
      return `
        <button
          type="button"
          class="color-capsule ${isSelected ? 'is-selected' : ''}"
          data-capsule-color="${colorId}"
          style="--capsule-ring: ${ringMap[colorId]}"
          aria-pressed="${isSelected}"
          title="点击筛选${meta.name}彩带"
        >
          <div class="capsule-top">
            <span class="capsule-name-wrap">
              <i class="dot dot-${colorId}"></i>
              <span>${meta.name}</span>
            </span>
            <span class="capsule-ratio">${stat.collected} / ${stat.total}</span>
          </div>
          <div class="capsule-bar">
            <div class="capsule-bar-fill" style="width: ${cPct}%; background: ${gradientMap[colorId]};"></div>
          </div>
        </button>
      `;
    }).join('');
  }

  // ==================== 渲染：公共控件片段 ====================

  function renderStatusBadgeHtml(item, count) {
    if (count === 0) {
      return '<span class="status-badge is-missing">未收集</span>';
    }
    if (count === 1) {
      return `<span class="status-badge is-collected tone-${item.color}">已收集</span>`;
    }
    return `
      <span class="status-badge is-collected tone-${item.color}">×${count}</span>
      <span class="status-badge is-tradeable">可换 ${count - 1} 张</span>
    `;
  }

  function renderStepperHtml(item, count) {
    return `
      <div class="stepper" data-stepper-id="${item.id}">
        <button type="button" class="stepper-btn" data-action="dec" data-id="${item.id}" aria-label="减少 ${escapeHtml(item.name)} 数量" ${count <= 0 ? 'disabled' : ''}>−</button>
        <button type="button" class="qty-btn" data-action="edit-qty" data-id="${item.id}" title="点击直接输入数量" aria-label="当前持有 ${count} 张，点击手动输入">${count}</button>
        <button type="button" class="stepper-btn" data-action="inc" data-id="${item.id}" aria-label="增加 ${escapeHtml(item.name)} 数量">+</button>
      </div>
    `;
  }

  // ==================== 渲染：视图 A（分类图鉴视图） ====================

  function renderGroupedView() {
    const allItems = getAllItems();
    const specialItems = allItems.filter((i) => i.category === 'special');
    const cityItems = allItems.filter((i) => i.category === 'city');

    const specialCollected = specialItems.filter((i) => getRecord(i.id).count >= 1).length;
    const cityCollected = cityItems.filter((i) => getRecord(i.id).count >= 1).length;
    dom.specialCounter.textContent = `${specialCollected} / ${specialItems.length}`;
    dom.cityCounter.textContent = `${cityCollected} / ${cityItems.length}`;

    const matchedSpecial = specialItems.filter(matchesFilters);
    const matchedCity = cityItems.filter(matchesFilters);
    const totalMatched = matchedSpecial.length + matchedCity.length;

    // 筛选结果统计条
    if (hasActiveFilters()) {
      dom.filterMetaRow.hidden = false;
      dom.filterResultCount.textContent = `筛选命中 ${totalMatched} / ${allItems.length} 款彩带`;
    } else {
      dom.filterMetaRow.hidden = true;
    }

    // 渲染图案与特别纪念款（按图案分组）
    const groupDefs = PATTERN_GROUPS.slice();
    if (state.customItems.some((i) => i.category === 'special')) {
      groupDefs.push({
        id: 'custom-special',
        title: '自定义特别纪念款',
        subtitle: '你手动添加的限定款与纪念款',
      });
    }

    const groupHtmlList = [];
    groupDefs.forEach((group) => {
      const groupAll = specialItems.filter((i) => i.groupId === group.id);
      const groupMatched = matchedSpecial.filter((i) => i.groupId === group.id);
      if (groupMatched.length === 0) return;

      const groupDone = groupAll.filter((i) => getRecord(i.id).count >= 1).length;
      const isComplete = groupAll.length > 0 && groupDone === groupAll.length;

      const variantsHtml = groupMatched
        .map((item) => {
          const rec = getRecord(item.id);
          const status = getItemStatus(rec.count);
          const noteText = getNoteSummary(rec);
          const coordHtml = item.row && item.col
            ? `<span class="coord-tag">${item.row}-${item.col}</span>`
            : '<span class="coord-tag">自定义</span>';

          return `
            <div class="ribbon-item color-${item.color} state-${status}" data-item-id="${item.id}">
              <div class="variant-row">
                <div class="ribbon-specimen tone-${item.color}" data-action="open-detail" data-id="${item.id}" role="button" tabindex="0" aria-label="查看或编辑 ${escapeHtml(item.name)}（${escapeHtml(item.variant)}）">
                  ${rec.count >= 2 ? `<span class="count-corner-badge is-multi">×${rec.count}</span>` : ''}
                  ${renderRibbonArtwork(item, false, rec.customPhoto)}
                </div>
                <div class="item-info" data-action="open-detail" data-id="${item.id}">
                  <div class="item-title-row">
                    <span class="item-name">${escapeHtml(item.isCustom ? item.name : item.variant)}</span>
                    ${coordHtml}
                  </div>
                  <div class="item-meta-line">
                    ${renderStatusBadgeHtml(item, rec.count)}
                  </div>
                  ${
                    noteText
                      ? `<div class="note-preview" title="${escapeHtml(noteText)}">✎ ${escapeHtml(noteText)}</div>`
                      : `<div class="note-preview" style="opacity:0.65">✎ 添加来源/备注</div>`
                  }
                </div>
                ${renderStepperHtml(item, rec.count)}
              </div>
            </div>
          `;
        })
        .join('');

      groupHtmlList.push(`
        <article class="pattern-group-card">
          <div class="pattern-group-head">
            <div>
              <h3 class="pattern-group-title">${escapeHtml(group.title)}</h3>
              <p class="pattern-group-sub">${escapeHtml(group.subtitle)}</p>
            </div>
            <span class="pattern-group-ratio ${isComplete ? 'is-complete' : ''}">${groupDone} / ${groupAll.length}</span>
          </div>
          <div class="pattern-variants-list">
            ${variantsHtml}
          </div>
        </article>
      `);
    });

    dom.specialSection.hidden = groupHtmlList.length === 0;
    dom.patternGroupsContainer.innerHTML = groupHtmlList.join('');

    // 渲染城市限定感谢款
    const cityHtml = matchedCity
      .map((item) => {
        const rec = getRecord(item.id);
        const status = getItemStatus(rec.count);
        const noteText = getNoteSummary(rec);
        const coordText = item.row && item.col ? `${item.row}-${item.col}` : '自定义';

        return `
          <article class="ribbon-item city-card color-${item.color} state-${status}" data-item-id="${item.id}">
            <div class="ribbon-specimen tone-${item.color}" data-action="open-detail" data-id="${item.id}" role="button" tabindex="0" aria-label="编辑 ${escapeHtml(item.name)} 详情">
              ${rec.count >= 2 ? `<span class="count-corner-badge is-multi">×${rec.count}</span>` : rec.count === 1 ? '<span class="count-corner-badge">×1</span>' : ''}
              ${renderRibbonArtwork(item, false, rec.customPhoto)}
            </div>
            <div class="city-card-head" data-action="open-detail" data-id="${item.id}" style="cursor:pointer;">
              <div class="item-title-row">
                <span class="item-name">${escapeHtml(item.name)}</span>
                <span class="coord-tag">${coordText}</span>
              </div>
            </div>
            <div class="item-meta-line">
              ${renderStatusBadgeHtml(item, rec.count)}
            </div>
            <div class="city-card-footer">
              <button type="button" class="note-trigger-btn ${hasNoteData(rec) ? 'has-note' : ''}" data-action="open-detail" data-id="${item.id}" title="${escapeHtml(noteText || '记录来源与备注')}">
                <span>${hasNoteData(rec) ? `✎ ${escapeHtml(noteText)}` : '✎ 备注'}</span>
              </button>
              ${renderStepperHtml(item, rec.count)}
            </div>
          </article>
        `;
      })
      .join('');

    dom.citySection.hidden = matchedCity.length === 0;
    dom.cityGridContainer.innerHTML = cityHtml;

    dom.groupedEmptyState.hidden = totalMatched > 0;
  }

  // ==================== 渲染：视图 B（7×6 图鉴陈列墙） ====================

  function getWallShortLabel(item) {
    if (item.category === 'city') return item.name;
    const map = {
      'pat-gloria-blue': 'GLORIA光芒',
      'pat-diamond-blue': '钻石爱心·蓝',
      'pat-diamond-pink': '钻石爱心·粉',
      'pat-diamond-silver': '钻石爱心·紫印',
      'pat-gem-purple': 'G.E.M.星光紫',
      'pat-gem-silver': 'G.E.M.银白',
      'pat-100-purple': '100场纪念',
      'pat-bday-text-silver': '生日手写字',
      'pat-bday-cake-pink': '生日蛋糕·粉',
      'pat-bday-combo-silver': '生日组合·白',
      'pat-bday-combo-pink': '生日组合·粉',
      'pat-hny-blue': '新年·蓝',
      'pat-hny-pink': '新年·粉',
      'pat-hny-silver': '新年·银白',
      'pat-182-purple': '182场·紫',
      'pat-182-silver': '182场·浅银',
    };
    return map[item.id] || item.name;
  }

  function renderWallCell(item, filtering) {
    const rec = getRecord(item.id);
    const status = getItemStatus(rec.count);
    const matched = !filtering || matchesFilters(item);
    const coord = item.row && item.col ? `${item.row}-${item.col}` : '自定义';
    const label = getWallShortLabel(item);

    return `
      <button
        type="button"
        class="wall-cell color-${item.color} state-${status} ${matched ? '' : 'is-filtered-out'}"
        data-action="open-detail"
        data-id="${item.id}"
        aria-label="${escapeHtml(item.name)}（${coord}），当前 ${rec.count} 张，点击编辑"
      >
        <div class="wall-cell-top">
          <span class="wall-coord">${coord}</span>
          ${
            rec.count > 0
              ? `<span class="wall-qty-badge ${rec.count >= 2 ? 'is-multi' : ''}">×${rec.count}</span>`
              : ''
          }
        </div>
        <div class="wall-cell-art tone-${item.color}">
          ${renderRibbonArtwork(item, true, rec.customPhoto)}
        </div>
        <div class="wall-cell-footer">
          <span class="wall-cell-label">${escapeHtml(label)}</span>
          ${hasNoteData(rec) ? '<span class="wall-note-dot" title="已填写来源或备注"></span>' : ''}
        </div>
      </button>
    `;
  }

  function renderWallView() {
    const filtering = hasActiveFilters();

    // 严格按 7 行 × 6 列顺序排列 42 格
    const sortedStandard = INITIAL_CONFETTI.slice().sort((a, b) => {
      if (a.row !== b.row) return a.row - b.row;
      return a.col - b.col;
    });

    dom.wallGridContainer.innerHTML = sortedStandard
      .map((item) => renderWallCell(item, filtering))
      .join('');

    if (state.customItems.length > 0) {
      dom.customWallSection.hidden = false;
      dom.customWallGrid.innerHTML = state.customItems
        .map((item) => renderWallCell(item, filtering))
        .join('');
    } else {
      dom.customWallSection.hidden = true;
      dom.customWallGrid.innerHTML = '';
    }
  }

  // ==================== 视图切换与总渲染 ====================

  function syncFilterUI() {
    dom.colorFilterGroup.querySelectorAll('.filter-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.color === state.filters.color);
    });
    dom.statusFilterGroup.querySelectorAll('.filter-chip').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.status === state.filters.status);
    });
    dom.btnClearSearch.hidden = state.filters.search.length === 0;
  }

  function switchView(nextView, immediate = false) {
    state.view = nextView === 'wall' ? 'wall' : 'grouped';
    const isGrouped = state.view === 'grouped';

    dom.tabGrouped.classList.toggle('is-active', isGrouped);
    dom.tabGrouped.setAttribute('aria-selected', String(isGrouped));
    dom.tabWall.classList.toggle('is-active', !isGrouped);
    dom.tabWall.setAttribute('aria-selected', String(!isGrouped));

    dom.viewGrouped.hidden = !isGrouped;
    dom.viewWall.hidden = isGrouped;

    syncSegmentedThumb(immediate);
    saveState();
  }

  function renderAll() {
    syncFilterUI();
    renderKPI();
    renderGroupedView();
    renderWallView();
  }

  // ==================== 就地手动输入任意整数 ====================

  function startInlineQtyEdit(qtyBtn, itemId) {
    const rec = getRecord(itemId);
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'numeric';
    input.className = 'qty-inline-input';
    input.value = String(rec.count);
    input.setAttribute('aria-label', '输入持有数量');

    qtyBtn.replaceWith(input);
    input.focus();
    input.select();

    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      const val = sanitizeCount(input.value);
      setItemCount(itemId, val);
    };

    input.addEventListener('blur', commit);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        committed = true;
        renderAll();
      }
    });
  }

  // ==================== 液态玻璃 Sheet 管理器（含移动端物理手势下拉关闭） ====================

  function openSheet(sheetEl) {
    closeActiveSheet(true);
    state.activeSheetId = sheetEl.id;
    dom.sheetBackdrop.hidden = false;
    sheetEl.hidden = false;
    sheetEl.style.transform = '';
    document.body.style.overflow = 'hidden';

    requestAnimationFrame(() => {
      dom.sheetBackdrop.classList.add('is-open');
      sheetEl.classList.add('is-open');
    });
  }

  function closeActiveSheet(instant = false) {
    if (!state.activeSheetId) return;
    const sheetEl = document.getElementById(state.activeSheetId);
    state.activeSheetId = null;
    state.editingItemId = null;
    document.body.style.overflow = '';

    dom.sheetBackdrop.classList.remove('is-open');
    if (sheetEl) {
      sheetEl.classList.remove('is-open', 'is-dragging');
      sheetEl.style.transform = '';
    }

    if (instant || prefersReducedMotion()) {
      dom.sheetBackdrop.hidden = true;
      if (sheetEl) sheetEl.hidden = true;
      return;
    }

    setTimeout(() => {
      if (!state.activeSheetId) {
        dom.sheetBackdrop.hidden = true;
        if (sheetEl) sheetEl.hidden = true;
      }
    }, 260);
  }

  /**
   * 移动端底部 Sheet 1:1 拖拽手势 + 橡皮筋阻尼 + 动量速度预测关闭
   */
  function attachSheetDragGestures() {
    document.querySelectorAll('[data-sheet-drag]').forEach((handle) => {
      const sheetId = handle.getAttribute('data-sheet-drag');
      const sheetEl = document.getElementById(sheetId);
      if (!sheetEl) return;

      let dragging = false;
      let startY = 0;
      let currentOffset = 0;
      let history = [];
      const sheetSpring = createSpringRunner();

      handle.addEventListener('pointerdown', (e) => {
        if (window.innerWidth > 680) return; // 仅移动端底部抽屉启用
        dragging = true;
        startY = e.clientY;
        currentOffset = 0;
        history = [{ y: e.clientY, t: performance.now() }];
        handle.setPointerCapture(e.pointerId);
        sheetEl.classList.add('is-dragging');
      });

      handle.addEventListener('pointermove', (e) => {
        if (!dragging) return;
        const rawDelta = e.clientY - startY;
        const height = sheetEl.offsetHeight || 420;
        currentOffset = rawDelta < 0 ? rubberband(rawDelta, height, 0.32) : rawDelta;
        sheetEl.style.transform = `translate3d(0, ${currentOffset}px, 0)`;

        const now = performance.now();
        history.push({ y: e.clientY, t: now });
        if (history.length > 5) history.shift();
      });

      const endDrag = () => {
        if (!dragging) return;
        dragging = false;
        sheetEl.classList.remove('is-dragging');

        let velocity = 0;
        if (history.length >= 2) {
          const first = history[0];
          const last = history[history.length - 1];
          const dt = Math.max(last.t - first.t, 1) / 1000;
          velocity = (last.y - first.y) / dt;
        }

        const height = sheetEl.offsetHeight || 420;
        const projected = currentOffset + projectMomentum(velocity, 0.992);

        if (projected > height * 0.34 || currentOffset > 110) {
          closeActiveSheet();
        } else {
          sheetSpring.setImmediate(currentOffset);
          sheetSpring.animateTo(0, {
            dampingRatio: 0.86,
            response: 0.3,
            initialVelocity: velocity,
            onUpdate: (val) => {
              sheetEl.style.transform = `translate3d(0, ${val}px, 0)`;
            },
            onComplete: () => {
              sheetEl.style.transform = '';
            },
          });
        }
      };

      handle.addEventListener('pointerup', endDrag);
      handle.addEventListener('pointercancel', endDrag);
    });
  }

  // ==================== Sheet 1: 单款详情与备注 ====================

  function openDetailSheet(itemId) {
    const item = getItemById(itemId);
    if (!item) return;

    state.editingItemId = itemId;
    const rec = getRecord(itemId);
    const meta = COLOR_META[item.color];

    dom.detailBadges.innerHTML = `
      <span class="status-badge is-collected tone-${item.color}">
        <i class="dot dot-${item.color}"></i> ${meta.name}
      </span>
      <span class="coord-tag">${item.row && item.col ? `图鉴坐标 ${item.row}-${item.col}` : '自定义款'}</span>
      <span class="coord-tag">${item.category === 'city' ? '城市限定感谢款' : '图案与特别纪念款'}</span>
    `;

    dom.detailSheetTitle.textContent =
      item.category === 'city' ? `${item.name} · ${item.enName || '城市限定'}` : item.name;
    dom.detailSheetSubtitle.textContent =
      item.category === 'city'
        ? `THANK YOU ${item.enName || item.name} / 谢谢${item.name}`
        : `${item.variant}${item.enName ? ` · ${item.enName}` : ''}`;

    dom.detailRibbonStage.className = `detail-ribbon-stage tone-${item.color}`;
    dom.detailRibbonStage.innerHTML = renderRibbonArtwork(item, false, rec.customPhoto);
    dom.btnRestorePhoto.hidden = !rec.customPhoto;
    dom.detailPhotoInput.value = '';

    dom.detailQtyInput.value = String(rec.count);
    syncDetailStatusPill(item, rec.count);

    dom.detailSourceInput.value = rec.source || '';
    dom.detailConditionInput.value = rec.condition || '';
    dom.detailNoteInput.value = rec.note || '';

    dom.sourcePresetTags.innerHTML = SOURCE_PRESETS.map(
      (tag) => `<button type="button" class="preset-tag" data-preset="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`
    ).join('');

    dom.btnDeleteCustom.hidden = !item.isCustom;
    openSheet(dom.detailSheet);
  }

  function syncDetailStatusPill(item, count) {
    const n = sanitizeCount(count);
    dom.detailMinus.disabled = n <= 0;
    if (n === 0) {
      dom.detailStatusPill.className = 'status-badge is-missing';
      dom.detailStatusPill.textContent = '未收集';
    } else if (n === 1) {
      dom.detailStatusPill.className = `status-badge is-collected tone-${item.color}`;
      dom.detailStatusPill.textContent = '已收集 · 1 张';
    } else {
      dom.detailStatusPill.className = 'status-badge is-tradeable';
      dom.detailStatusPill.textContent = `多张可换 · 可换 ${n - 1} 张`;
    }
  }

  function saveDetailFromSheet() {
    if (!state.editingItemId) return;
    updateItemDetails(state.editingItemId, {
      count: dom.detailQtyInput.value,
      source: dom.detailSourceInput.value,
      condition: dom.detailConditionInput.value,
      note: dom.detailNoteInput.value,
    });
    closeActiveSheet();
    showToast('已保存彩带记录');
  }

  // ==================== Sheet 2: 一键复制换彩带文案 ====================

  function formatItemTradeLabel(item) {
    if (item.category === 'city') {
      return `${item.name}(${item.enName || '蓝'})`;
    }
    return `${item.name}·${item.variant}`;
  }

  function generateTradeText() {
    const items = getAllItems();
    const includeProgress = dom.optIncludeProgress.checked;
    const includeNotes = dom.optIncludeNotes.checked;
    const compactMissing = dom.optCompactMissing.checked;

    const tradeable = [];
    const missingSpecial = [];
    const missingCity = [];
    let collectedKinds = 0;
    let totalTradeCount = 0;

    items.forEach((item) => {
      const rec = getRecord(item.id);
      if (rec.count >= 1) collectedKinds += 1;
      if (rec.count >= 2) {
        const extra = rec.count - 1;
        totalTradeCount += extra;
        tradeable.push({ item, rec, extra });
      } else if (rec.count === 0) {
        if (item.category === 'city') missingCity.push(item);
        else missingSpecial.push(item);
      }
    });

    const lines = ['✨ 邓紫棋《I AM GLORIA》巡演彩带置换/求收 ✨'];
    if (includeProgress) {
      const pct = items.length ? Math.round((collectedKinds / items.length) * 100) : 0;
      lines.push(`当前图鉴进度：${collectedKinds}/${items.length} 款（${pct}%）`);
    }
    lines.push('');

    // 我有重复可换
    lines.push(`【我有重复可换】（共 ${tradeable.length} 款，${totalTradeCount} 张余量）`);
    if (tradeable.length === 0) {
      lines.push('暂无多余重复彩带（欢迎带价/带图私聊）');
    } else {
      tradeable.forEach(({ item, rec, extra }) => {
        let line = `- ${formatItemTradeLabel(item)} ×${extra}`;
        if (includeNotes) {
          const note = [rec.condition, rec.source, rec.note].filter(Boolean).join(' / ');
          if (note) line += `（${note}）`;
        }
        lines.push(line);
      });
    }
    lines.push('');

    // 我缺求收/求换
    const totalMissing = missingSpecial.length + missingCity.length;
    lines.push(`【我缺求收/求换】（共缺 ${totalMissing} 款）`);
    if (totalMissing === 0) {
      lines.push('全图鉴已集齐！暂无欠缺 🎉');
    } else {
      if (missingSpecial.length > 0) {
        lines.push('▸ 图案/特别纪念款：');
        if (compactMissing) {
          lines.push(missingSpecial.map((i) => `${i.name}(${i.variant})`).join('、'));
        } else {
          missingSpecial.forEach((i) => lines.push(`- ${i.name} · ${i.variant}`));
        }
      }
      if (missingCity.length > 0) {
        lines.push(`▸ 城市限定感谢款（缺 ${missingCity.length} 城）：`);
        if (compactMissing) {
          lines.push(missingCity.map((i) => i.name).join('、'));
        } else {
          missingCity.forEach((i) => lines.push(`- ${i.name} ${i.enName || ''}`.trim()));
        }
      }
    }

    lines.push('');
    lines.push('诚心互换/求收，坐标/品相可私聊看对光视频～');
    lines.push('#邓紫棋IAMGLORIA #邓紫棋彩带 #演唱会彩带置换');

    dom.tradeTextOutput.value = lines.join('\n');
    dom.tradeStatsSummary.textContent = `可换 ${totalTradeCount} 张 · 欠缺 ${totalMissing} 款`;
  }

  async function copyTradeText() {
    const text = dom.tradeTextOutput.value;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error('clipboard-fallback');
      }
      showToast('换彩带文案已复制到剪贴板');
    } catch (_) {
      dom.tradeTextOutput.select();
      document.execCommand('copy');
      showToast('换彩带文案已复制到剪贴板');
    }
  }

  // ==================== Sheet 3: 自定义新增彩带 ====================

  async function handleAddConfetti(e) {
    e.preventDefault();
    const name = dom.addName.value.trim();
    if (!name) {
      showToast('请填写彩带名称');
      dom.addName.focus();
      return;
    }

    const category = dom.addCategory.value === 'special' ? 'special' : 'city';
    const colorInput = dom.addConfettiForm.querySelector('input[name="addColor"]:checked');
    const color = colorInput ? colorInput.value : 'blue';
    const enName = dom.addEnName.value.trim().toUpperCase();
    const variant = dom.addVariant.value.trim() || COLOR_META[color].shortName;
    const initialCount = sanitizeCount(dom.addCount.value);
    const source = dom.addSource.value.trim();

    let uploadedPhoto = '';
    const photoFile = dom.addPhotoInput && dom.addPhotoInput.files && dom.addPhotoInput.files[0];
    if (photoFile) {
      try {
        uploadedPhoto = await compressImageFile(photoFile);
      } catch (_) {
        showToast('照片读取失败，已使用默认预览创建');
      }
    }

    const newItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      enName,
      category,
      groupId: category === 'special' ? 'custom-special' : 'city',
      color,
      variant,
      image: uploadedPhoto,
      motif: category === 'city' ? 'city' : 'custom',
      isCustom: true,
    };

    state.customItems.push(newItem);
    state.records[newItem.id] = {
      count: initialCount,
      source,
      condition: '',
      note: '',
      customPhoto: '',
      updatedAt: Date.now(),
    };

    saveState();
    renderAll();
    dom.addConfettiForm.reset();
    dom.addCount.value = '1';
    closeActiveSheet();
    showToast(`已新增彩带「${name}」`);
  }

  function deleteCustomItem(itemId) {
    const item = state.customItems.find((i) => i.id === itemId);
    if (!item) return;

    const snapshot = createSnapshot();
    state.customItems = state.customItems.filter((i) => i.id !== itemId);
    delete state.records[itemId];
    saveState();
    renderAll();
    closeActiveSheet();

    showToast(`已删除「${item.name}」`, {
      undoAction: () => restoreSnapshot(snapshot, '已恢复删除的彩带'),
    });
  }

  // ==================== Sheet 4: 数据备份、导入与安全重置 ====================

  function createSnapshot() {
    return JSON.stringify({
      records: state.records,
      customItems: state.customItems,
    });
  }

  function restoreSnapshot(snapshotStr, msg) {
    try {
      const parsed = JSON.parse(snapshotStr);
      state.records = sanitizeRecords(parsed.records);
      state.customItems = sanitizeCustomItems(parsed.customItems);
      saveState();
      renderAll();
      showToast(msg || '已撤销更改');
    } catch (_) {}
  }

  function isNativeAndroidApp() {
    return Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
  }

  async function saveOrShareNativeFile({ fileName, data, encoding, shareTitle, shareText }) {
    const plugins = window.Capacitor && window.Capacitor.Plugins;
    if (!plugins || !plugins.Filesystem) return false;
    try {
      // 写入应用缓存目录并通过安卓系统 Share Sheet 调起保存/微信/小红书分享
      const writeOpts = {
        path: fileName,
        data,
        directory: 'CACHE',
      };
      if (encoding) writeOpts.encoding = encoding;
      const res = await plugins.Filesystem.writeFile(writeOpts);
      if (plugins.Share && res && res.uri) {
        await plugins.Share.share({
          title: shareTitle || fileName,
          text: shareText || '',
          // Share 插件在 Android 上只把 files 数组里的 file:// URI 作为附件发送；
          // 把 file:// URI 放进 url 字段只会被当成纯文本分享，接收方拿不到文件。
          files: [res.uri],
          dialogTitle: shareTitle || '保存或分享文件',
        });
        return true;
      }
      return Boolean(res && res.uri);
    } catch (err) {
      // 用户主动取消分享面板不算错误
      if (err && String(err.message || err).toLowerCase().includes('cancel')) {
        return true;
      }
      console.warn('Native file share failed:', err);
      return false;
    }
  }

  async function exportJsonBackup() {
    const payload = {
      app: 'GEM-IAMGLORIA-CONFETTI',
      version: 1,
      exportedAt: new Date().toISOString(),
      records: state.records,
      customItems: state.customItems,
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `gem-gloria-confetti-${dateStr}.json`;

    if (isNativeAndroidApp()) {
      const ok = await saveOrShareNativeFile({
        fileName,
        data: jsonStr,
        encoding: 'utf8',
        shareTitle: '导出彩带收集 JSON 备份',
        shareText: 'I AM GLORIA 巡演彩带收集备份文件',
      });
      if (ok) {
        showToast('已生成备份文件，可在系统面板保存或发给微信留存');
        return;
      }
    }

    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已导出 JSON 备份文件');
  }

  function importJsonBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        if (!parsed || typeof parsed !== 'object' || (!parsed.records && !parsed.customItems)) {
          throw new Error('invalid-format');
        }
        const snapshot = createSnapshot();
        state.records = sanitizeRecords(parsed.records || {});
        state.customItems = sanitizeCustomItems(parsed.customItems || []);
        saveState();
        renderAll();
        closeActiveSheet();
        showToast('备份已导入并恢复完成', {
          undoAction: () => restoreSnapshot(snapshot, '已撤销本次导入'),
        });
      } catch (_) {
        showToast('导入失败：请选择有效的彩带备份 JSON 文件');
      } finally {
        dom.importJsonInput.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function resetAllRecords() {
    const removeCustom = Boolean(dom.optResetRemoveCustom && dom.optResetRemoveCustom.checked);
    const tip = removeCustom
      ? '确定要将全部彩带数量归零、清空备注并移除自定义彩带吗？（操作后可立即撤销）'
      : '确定要将全部彩带数量归零并清空备注吗？（保留自定义彩带，操作后可立即撤销）';
    const confirmed = window.confirm(tip);
    if (!confirmed) return;

    const snapshot = createSnapshot();
    state.records = {};
    if (removeCustom) {
      state.customItems = [];
      dom.optResetRemoveCustom.checked = false;
    }
    saveState();
    renderAll();
    closeActiveSheet();

    showToast(removeCustom ? '已重置记录并移除自定义彩带' : '已重置全部收集记录', {
      undoAction: () => restoreSnapshot(snapshot, '已恢复之前的收集记录'),
    });
  }

  // ==================== Sheet 5: 高清图鉴截图海报渲染引擎 (2× Retina PNG) ====================

  let lastPosterCanvas = null;
  let lastPosterDataUrl = '';
  let posterRenderSeq = 0;

  function loadImageAsset(src) {
    return new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function wrapCanvasText(ctx, text, maxWidth) {
    const lines = [];
    const paragraphs = String(text || '').split('\n');
    paragraphs.forEach((para) => {
      let line = '';
      for (const ch of para) {
        const test = line + ch;
        if (ctx.measureText(test).width > maxWidth && line) {
          lines.push(line);
          line = ch;
        } else {
          line = test;
        }
      }
      if (line) lines.push(line);
    });
    return lines;
  }

  function computeCollectionSummary() {
    const items = getAllItems();
    let collected = 0;
    let totalPieces = 0;
    let tradeablePieces = 0;
    const byColor = {
      blue: { collected: 0, total: 0 },
      silver: { collected: 0, total: 0 },
      pink: { collected: 0, total: 0 },
      purple: { collected: 0, total: 0 },
    };
    const tradeableList = [];
    const missingList = [];
    const collectedList = [];

    items.forEach((item) => {
      const rec = getRecord(item.id);
      const c = rec.count;
      const bucket = byColor[item.color] || byColor.blue;
      bucket.total += 1;
      totalPieces += c;
      if (c >= 1) {
        collected += 1;
        bucket.collected += 1;
        collectedList.push({ item, count: c, rec });
      } else {
        missingList.push({ item, count: 0, rec });
      }
      if (c >= 2) {
        tradeablePieces += c - 1;
        tradeableList.push({ item, count: c, extra: c - 1, rec });
      }
    });

    return {
      items,
      total: items.length,
      collected,
      percent: items.length ? Math.round((collected / items.length) * 100) : 0,
      totalPieces,
      tradeablePieces,
      byColor,
      tradeableList,
      missingList,
      collectedList,
    };
  }

  function syncPosterControlsUI() {
    dom.posterModeGroup.querySelectorAll('[data-poster-mode]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.posterMode === state.poster.mode);
    });
    dom.posterThemeGroup.querySelectorAll('[data-poster-theme]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.posterTheme === state.poster.theme);
    });
    dom.optPosterTradeList.checked = state.poster.includeTradeList;
    dom.posterWatermarkInput.value = state.poster.watermark || '';
  }

  async function renderPosterPreview() {
    const seq = ++posterRenderSeq;
    syncPosterControlsUI();
    dom.posterLoading.hidden = false;
    dom.posterPreviewImg.hidden = true;
    dom.posterFallbackTip.hidden = true;

    const summary = computeCollectionSummary();
    const mode = state.poster.mode;
    const isDark = state.poster.theme === 'dark';
    const includeTradeList = state.poster.includeTradeList;
    const watermark = (state.poster.watermark || '').trim();

    // 预加载所需彩带图片
    const allItems = summary.items;
    const imageMap = new Map();
    await Promise.all(
      allItems.map(async (item) => {
        const rec = getRecord(item.id);
        const src = rec.customPhoto || item.image;
        const img = await loadImageAsset(src);
        if (img) imageMap.set(item.id, img);
      })
    );
    if (seq !== posterRenderSeq) return;

    // 排版常量（逻辑像素 760px，2× Retina 输出 1520px 宽！）
    const W = 760;
    const PAD = 32;
    const INNER_W = W - PAD * 2;
    const FONT = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

    const palette = isDark
      ? {
          bg: '#0B1020',
          card: 'rgba(24, 32, 54, 0.84)',
          cardBorder: 'rgba(255, 255, 255, 0.13)',
          cellMuted: 'rgba(20, 27, 46, 0.72)',
          cellMutedBorder: 'rgba(255, 255, 255, 0.08)',
          textPrimary: '#F8FAFC',
          textSecondary: '#9FB0CA',
          textMuted: '#6E809E',
          track: 'rgba(255, 255, 255, 0.10)',
          chipBg: 'rgba(255, 255, 255, 0.07)',
          orbBlue: 'rgba(37, 117, 255, 0.28)',
          orbPink: 'rgba(244, 93, 156, 0.22)',
          orbPurple: 'rgba(139, 92, 246, 0.24)',
        }
      : {
          bg: '#F3F6FC',
          card: 'rgba(255, 255, 255, 0.88)',
          cardBorder: 'rgba(255, 255, 255, 0.95)',
          cellMuted: 'rgba(238, 242, 249, 0.85)',
          cellMutedBorder: 'rgba(15, 23, 42, 0.07)',
          textPrimary: '#0F172A',
          textSecondary: '#475569',
          textMuted: '#64748B',
          track: 'rgba(15, 23, 42, 0.08)',
          chipBg: 'rgba(15, 23, 42, 0.05)',
          orbBlue: 'rgba(59, 130, 246, 0.20)',
          orbPink: 'rgba(244, 114, 182, 0.18)',
          orbPurple: 'rgba(139, 92, 246, 0.16)',
        };

    const ringColors = {
      blue: '#2575FF',
      silver: isDark ? '#CBD5E1' : '#94A3B8',
      pink: '#F45D9C',
      purple: '#8B5CF6',
    };

    const tintFills = {
      blue: isDark ? 'rgba(37,117,255,0.18)' : 'rgba(37,117,255,0.10)',
      silver: isDark ? 'rgba(226,232,240,0.16)' : 'rgba(255,255,255,0.96)',
      pink: isDark ? 'rgba(244,93,156,0.18)' : 'rgba(244,93,156,0.11)',
      purple: isDark ? 'rgba(139,92,246,0.19)' : 'rgba(139,92,246,0.11)',
    };

    // 预计算底部文字清单行数以动态确定画布总高度
    const measureCanvas = document.createElement('canvas');
    const mCtx = measureCanvas.getContext('2d');
    mCtx.font = `500 13px ${FONT}`;

    let tradeSummaryLines = [];
    let missingSummaryLines = [];
    if (includeTradeList) {
      const tradeStr = summary.tradeableList.length
        ? summary.tradeableList.map((t) => `${t.item.category === 'city' ? t.item.name : `${t.item.name}(${t.item.variant})`}×${t.extra}`).join('、')
        : '暂无多余重复可换';
      const missStr = summary.missingList.length
        ? summary.missingList.map((m) => (m.item.category === 'city' ? m.item.name : `${m.item.name}(${m.item.variant})`)).join('、')
        : '全图鉴已集齐！';
      tradeSummaryLines = wrapCanvasText(mCtx, `【可换 ${summary.tradeablePieces} 张】${tradeStr}`, INNER_W - 40);
      missingSummaryLines = wrapCanvasText(mCtx, `【欠缺 ${summary.missingList.length} 款】${missStr}`, INNER_W - 40);
    }

    // 计算各区块高度
    const HEADER_H = 196;
    const GAP_SECTION = 18;
    let bodyH = 0;

    // 准备网格数据
    const standardSorted = INITIAL_CONFETTI.slice().sort((a, b) => (a.row !== b.row ? a.row - b.row : a.col - b.col));
    const customList = state.customItems.slice();

    if (mode === 'wall') {
      const cols = 6;
      const cellGap = 9;
      const cellW = (INNER_W - 28 - cellGap * (cols - 1)) / cols;
      const imgH = Math.round((cellW - 10) * (2 / 3));
      const cellH = imgH + 38;
      bodyH = 38 + 7 * cellH + 6 * cellGap + 28;
      if (customList.length > 0) {
        const cRows = Math.ceil(customList.length / cols);
        bodyH += 34 + cRows * cellH + (cRows - 1) * cellGap;
      }
    } else if (mode === 'collected') {
      const cols = 4;
      const cellGap = 11;
      const cellW = (INNER_W - 28 - cellGap * (cols - 1)) / cols;
      const imgH = Math.round((cellW - 14) * (2 / 3));
      const cellH = imgH + 46;
      const count = summary.collectedList.length;
      const rows = Math.max(1, Math.ceil(count / cols));
      bodyH = count === 0 ? 150 : 48 + rows * cellH + (rows - 1) * cellGap + 24;
    } else {
      // trade 对比模式
      const cols = 4;
      const cellGap = 10;
      const cellW = (INNER_W - 28 - cellGap * (cols - 1)) / cols;
      const imgH = Math.round((cellW - 12) * (2 / 3));
      const cellH = imgH + 44;
      const tRows = summary.tradeableList.length ? Math.ceil(summary.tradeableList.length / cols) : 0;
      const mCols = 6;
      const mGap = 8;
      const mW = (INNER_W - 28 - mGap * (mCols - 1)) / mCols;
      const mImgH = Math.round((mW - 8) * (2 / 3));
      const mCellH = mImgH + 32;
      const mRows = summary.missingList.length ? Math.ceil(summary.missingList.length / mCols) : 0;

      const tradeBlockH = tRows ? 46 + tRows * cellH + (tRows - 1) * cellGap + 20 : 106;
      const missBlockH = mRows ? 46 + mRows * mCellH + (mRows - 1) * mGap + 20 : 106;
      bodyH = tradeBlockH + 14 + missBlockH;
    }

    const listBlockH = includeTradeList
      ? 28 + (tradeSummaryLines.length + missingSummaryLines.length) * 20 + 24
      : 0;
    const FOOTER_H = 44;
    const totalH = PAD + HEADER_H + GAP_SECTION + bodyH + (listBlockH ? GAP_SECTION + listBlockH : 0) + FOOTER_H + 12;

    // 创建 2× 高清 Canvas
    const dpr = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * dpr;
    canvas.height = totalH * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    // 1. 背景与柔和环境光晕
    ctx.fillStyle = palette.bg;
    ctx.fillRect(0, 0, W, totalH);

    const drawOrb = (cx, cy, rad, color) => {
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, totalH);
    };
    drawOrb(110, 90, 320, palette.orbBlue);
    drawOrb(W - 90, 120, 300, palette.orbPink);
    drawOrb(W * 0.5, totalH - 180, 360, palette.orbPurple);

    // 2. 顶部液态玻璃总览看板卡片
    let cursorY = PAD;
    drawRoundedRect(ctx, PAD, cursorY, INNER_W, HEADER_H, 24);
    ctx.fillStyle = palette.card;
    ctx.fill();
    ctx.strokeStyle = palette.cardBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 标题行
    const titleGrad = ctx.createLinearGradient(PAD + 22, cursorY + 20, PAD + 260, cursorY + 46);
    titleGrad.addColorStop(0, '#2575FF');
    titleGrad.addColorStop(0.55, '#8B5CF6');
    titleGrad.addColorStop(1, '#F45D9C');
    ctx.fillStyle = titleGrad;
    ctx.font = `800 22px ${FONT}`;
    ctx.fillText('I AM GLORIA', PAD + 22, cursorY + 42);

    ctx.fillStyle = palette.textPrimary;
    ctx.font = `700 17px ${FONT}`;
    ctx.fillText('· 邓紫棋巡演彩带收集图鉴', PAD + 162, cursorY + 41);

    const dateStr = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
    ctx.fillStyle = palette.textMuted;
    ctx.font = `500 12px ${FONT}`;
    const subMeta = watermark ? `${watermark}  ·  更新于 ${dateStr}` : `更新于 ${dateStr}`;
    ctx.fillText(subMeta, PAD + 22, cursorY + 64);

    // 右上角百分比胶囊
    const pctText = `${summary.percent}%`;
    ctx.font = `800 18px ${FONT}`;
    const pctW = Math.max(66, ctx.measureText(pctText).width + 26);
    drawRoundedRect(ctx, PAD + INNER_W - 22 - pctW, cursorY + 20, pctW, 34, 17);
    ctx.fillStyle = tintFills.blue;
    ctx.fill();
    ctx.fillStyle = isDark ? '#7EB3FF' : '#1456D1';
    ctx.textAlign = 'center';
    ctx.fillText(pctText, PAD + INNER_W - 22 - pctW / 2, cursorY + 43);
    ctx.textAlign = 'left';

    // 进度条
    const barX = PAD + 22;
    const barY = cursorY + 80;
    const barW = INNER_W - 44;
    drawRoundedRect(ctx, barX, barY, barW, 9, 4.5);
    ctx.fillStyle = palette.track;
    ctx.fill();
    if (summary.percent > 0) {
      const fillW = Math.max(12, (barW * summary.percent) / 100);
      drawRoundedRect(ctx, barX, barY, fillW, 9, 4.5);
      const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      barGrad.addColorStop(0, '#2575FF');
      barGrad.addColorStop(0.55, '#8B5CF6');
      barGrad.addColorStop(1, '#F45D9C');
      ctx.fillStyle = barGrad;
      ctx.fill();
    }

    // 3 项统计数字 + 4 色小胶囊
    const statsY = cursorY + 116;
    const kpiCols = [
      { label: '已收集款数', val: `${summary.collected} / ${summary.total} 款` },
      { label: '累计持有张数', val: `${summary.totalPieces} 张` },
      { label: '多余可换张数', val: `${summary.tradeablePieces} 张`, accent: true },
    ];
    kpiCols.forEach((k, idx) => {
      const x = PAD + 22 + idx * 145;
      ctx.fillStyle = palette.textMuted;
      ctx.font = `600 11px ${FONT}`;
      ctx.fillText(k.label, x, statsY);
      ctx.fillStyle = k.accent ? '#EC4899' : palette.textPrimary;
      ctx.font = `800 17px ${FONT}`;
      ctx.fillText(k.val, x, statsY + 22);
    });

    // 右侧四色紧凑统计胶囊（2×2）
    const cStartX = PAD + INNER_W - 236;
    const cStartY = cursorY + 102;
    COLOR_ORDER.forEach((cid, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const cx = cStartX + col * 110;
      const cy = cStartY + row * 38;
      drawRoundedRect(ctx, cx, cy, 102, 30, 15);
      ctx.fillStyle = palette.chipBg;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + 15, cy + 15, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = ringColors[cid];
      ctx.fill();
      ctx.fillStyle = palette.textSecondary;
      ctx.font = `700 11px ${FONT}`;
      ctx.fillText(COLOR_META[cid].shortName, cx + 25, cy + 19);
      ctx.textAlign = 'right';
      ctx.fillStyle = palette.textPrimary;
      ctx.fillText(`${summary.byColor[cid].collected}/${summary.byColor[cid].total}`, cx + 92, cy + 19);
      ctx.textAlign = 'left';
    });

    // 底部图例条
    const legY = cursorY + 178;
    ctx.fillStyle = palette.textMuted;
    ctx.font = `500 11px ${FONT}`;
    ctx.fillText('● 全彩 = 已收集   ● 紫粉角标 = 多张可换   ● 雾灰 = 暂未收集', PAD + 22, legY);

    cursorY += HEADER_H + GAP_SECTION;

    // 辅助函数：绘制单个彩带格子
    function drawPosterCell(item, x, y, w, h, imgH, opts = {}) {
      const rec = getRecord(item.id);
      const count = rec.count;
      const isCollected = count >= 1;
      const isMulti = count >= 2;

      drawRoundedRect(ctx, x, y, w, h, 13);
      ctx.fillStyle = isCollected ? tintFills[item.color] : palette.cellMuted;
      ctx.fill();
      ctx.strokeStyle = isCollected ? ringColors[item.color] : palette.cellMutedBorder;
      ctx.lineWidth = isCollected ? 1.4 : 1;
      ctx.stroke();

      // 彩带照片区
      const padIn = opts.compact ? 4 : 5;
      const ix = x + padIn;
      const iy = y + padIn;
      const iw = w - padIn * 2;
      const img = imageMap.get(item.id);

      ctx.save();
      drawRoundedRect(ctx, ix, iy, iw, imgH, 8);
      ctx.clip();
      if (img) {
        if (!isCollected) {
          ctx.filter = 'grayscale(82%) saturate(28%) opacity(48%)';
        }
        ctx.drawImage(img, ix, iy, iw, imgH);
        ctx.filter = 'none';
      } else {
        ctx.fillStyle = ringColors[item.color];
        ctx.globalAlpha = isCollected ? 0.85 : 0.25;
        ctx.fillRect(ix, iy, iw, imgH);
        ctx.globalAlpha = 1;
      }
      ctx.restore();

      // 右上角 ×N 或 可换角标
      if (isCollected) {
        const badgeText = opts.showExtraOnly ? `可换${count - 1}` : `×${count}`;
        ctx.font = `800 ${opts.compact ? 10 : 11}px ${FONT}`;
        const bw = Math.max(26, ctx.measureText(badgeText).width + 12);
        const bh = opts.compact ? 17 : 19;
        const bx = ix + iw - bw - 3;
        const by = iy + 3;
        drawRoundedRect(ctx, bx, by, bw, bh, bh / 2);
        if (isMulti) {
          const mg = ctx.createLinearGradient(bx, by, bx + bw, by);
          mg.addColorStop(0, '#7C4DFF');
          mg.addColorStop(1, '#F45D9C');
          ctx.fillStyle = mg;
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.76)';
        }
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, bx + bw / 2, by + bh - 4.5);
        ctx.textAlign = 'left';
      }

      // 底部标题与坐标
      const label = getWallShortLabel(item);
      ctx.fillStyle = isCollected ? palette.textPrimary : palette.textMuted;
      ctx.font = `${isCollected ? 700 : 600} ${opts.compact ? 10.5 : 11.5}px ${FONT}`;
      let disp = label;
      const maxTxtW = w - padIn * 2 - (opts.hideCoord ? 0 : 24);
      while (disp.length > 2 && ctx.measureText(disp).width > maxTxtW) {
        disp = disp.slice(0, -1);
      }
      if (disp !== label) disp += '…';
      ctx.fillText(disp, ix + 1, y + imgH + (opts.compact ? 21 : 24));

      if (!opts.hideCoord) {
        const coord = item.row && item.col ? `${item.row}-${item.col}` : '定制';
        ctx.textAlign = 'right';
        ctx.fillStyle = palette.textMuted;
        ctx.font = `600 9.5px ${FONT}`;
        ctx.fillText(coord, x + w - padIn - 1, y + imgH + (opts.compact ? 20.5 : 23.5));
        ctx.textAlign = 'left';
      }
    }

    // 3. 正文区域绘制
    if (mode === 'wall') {
      drawRoundedRect(ctx, PAD, cursorY, INNER_W, bodyH, 24);
      ctx.fillStyle = palette.card;
      ctx.fill();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = palette.textPrimary;
      ctx.font = `800 14px ${FONT}`;
      ctx.fillText('7×6 巡演彩带图鉴陈列墙', PAD + 16, cursorY + 26);

      const cols = 6;
      const cellGap = 9;
      const cellW = (INNER_W - 28 - cellGap * (cols - 1)) / cols;
      const imgH = Math.round((cellW - 10) * (2 / 3));
      const cellH = imgH + 38;
      const startX = PAD + 14;
      let startY = cursorY + 40;

      standardSorted.forEach((item, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        drawPosterCell(item, startX + c * (cellW + cellGap), startY + r * (cellH + cellGap), cellW, cellH, imgH, {
          compact: true,
        });
      });

      if (customList.length > 0) {
        const customTop = startY + 7 * cellH + 6 * cellGap + 14;
        ctx.fillStyle = palette.textSecondary;
        ctx.font = `700 12px ${FONT}`;
        ctx.fillText('扩展自定义彩带', startX + 2, customTop + 12);
        customList.forEach((item, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          drawPosterCell(item, startX + c * (cellW + cellGap), customTop + 22 + r * (cellH + cellGap), cellW, cellH, imgH, {
            compact: true,
          });
        });
      }
    } else if (mode === 'collected') {
      drawRoundedRect(ctx, PAD, cursorY, INNER_W, bodyH, 24);
      ctx.fillStyle = palette.card;
      ctx.fill();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = palette.textPrimary;
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`我的已收集彩带（${summary.collected} 款 · 共 ${summary.totalPieces} 张）`, PAD + 16, cursorY + 30);

      if (summary.collectedList.length === 0) {
        ctx.fillStyle = palette.textMuted;
        ctx.font = `500 14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('还没有点亮任何彩带，快去记录你的第一条巡演彩带吧 ✨', PAD + INNER_W / 2, cursorY + 94);
        ctx.textAlign = 'left';
      } else {
        const cols = 4;
        const cellGap = 11;
        const cellW = (INNER_W - 28 - cellGap * (cols - 1)) / cols;
        const imgH = Math.round((cellW - 14) * (2 / 3));
        const cellH = imgH + 46;
        const startX = PAD + 14;
        const startY = cursorY + 46;
        summary.collectedList.forEach((entry, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          drawPosterCell(entry.item, startX + c * (cellW + cellGap), startY + r * (cellH + cellGap), cellW, cellH, imgH);
        });
      }
    } else {
      // trade 对比模式：上可换、下欠缺
      const cols = 4;
      const cellGap = 10;
      const cellW = (INNER_W - 28 - cellGap * (cols - 1)) / cols;
      const imgH = Math.round((cellW - 12) * (2 / 3));
      const cellH = imgH + 44;
      const tRows = summary.tradeableList.length ? Math.ceil(summary.tradeableList.length / cols) : 0;
      const tradeBlockH = tRows ? 46 + tRows * cellH + (tRows - 1) * cellGap + 20 : 106;

      drawRoundedRect(ctx, PAD, cursorY, INNER_W, tradeBlockH, 24);
      ctx.fillStyle = palette.card;
      ctx.fill();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#EC4899';
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`我有重复可换（${summary.tradeableList.length} 款 · ${summary.tradeablePieces} 张余量）`, PAD + 16, cursorY + 30);

      if (!tRows) {
        ctx.fillStyle = palette.textMuted;
        ctx.font = `500 13px ${FONT}`;
        ctx.fillText('暂无多余重复彩带（某款数量 ≥ 2 时将自动展示在此区）', PAD + 16, cursorY + 68);
      } else {
        summary.tradeableList.forEach((entry, idx) => {
          const r = Math.floor(idx / cols);
          const c = idx % cols;
          drawPosterCell(entry.item, PAD + 14 + c * (cellW + cellGap), cursorY + 46 + r * (cellH + cellGap), cellW, cellH, imgH, {
            showExtraOnly: true,
          });
        });
      }

      const missTop = cursorY + tradeBlockH + 14;
      const mCols = 6;
      const mGap = 8;
      const mW = (INNER_W - 28 - mGap * (mCols - 1)) / mCols;
      const mImgH = Math.round((mW - 8) * (2 / 3));
      const mCellH = mImgH + 32;
      const mRows = summary.missingList.length ? Math.ceil(summary.missingList.length / mCols) : 0;
      const missBlockH = mRows ? 46 + mRows * mCellH + (mRows - 1) * mGap + 20 : 106;

      drawRoundedRect(ctx, PAD, missTop, INNER_W, missBlockH, 24);
      ctx.fillStyle = palette.card;
      ctx.fill();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = palette.textPrimary;
      ctx.font = `800 15px ${FONT}`;
      ctx.fillText(`我缺求收 / 求换（共缺 ${summary.missingList.length} 款）`, PAD + 16, missTop + 30);

      if (!mRows) {
        ctx.fillStyle = '#2575FF';
        ctx.font = `700 13px ${FONT}`;
        ctx.fillText('恭喜！全图鉴已集齐，暂无欠缺 🎉', PAD + 16, missTop + 68);
      } else {
        summary.missingList.forEach((entry, idx) => {
          const r = Math.floor(idx / mCols);
          const c = idx % mCols;
          drawPosterCell(entry.item, PAD + 14 + c * (mW + mGap), missTop + 46 + r * (mCellH + mGap), mW, mCellH, mImgH, {
            compact: true,
            hideCoord: true,
          });
        });
      }
    }

    cursorY += bodyH;

    // 4. 底部可换 / 欠缺精简文字清单
    if (includeTradeList) {
      cursorY += GAP_SECTION;
      drawRoundedRect(ctx, PAD, cursorY, INNER_W, listBlockH, 20);
      ctx.fillStyle = palette.card;
      ctx.fill();
      ctx.strokeStyle = palette.cardBorder;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      let ty = cursorY + 28;
      ctx.font = `600 13px ${FONT}`;
      ctx.fillStyle = '#EC4899';
      tradeSummaryLines.forEach((line) => {
        ctx.fillText(line, PAD + 20, ty);
        ty += 20;
      });
      ty += 6;
      ctx.fillStyle = palette.textSecondary;
      missingSummaryLines.forEach((line) => {
        ctx.fillText(line, PAD + 20, ty);
        ty += 20;
      });
      cursorY += listBlockH;
    }

    // 5. 页脚落款
    ctx.textAlign = 'center';
    ctx.fillStyle = palette.textMuted;
    ctx.font = `600 11.5px ${FONT}`;
    ctx.fillText('G.E.M. 《I AM GLORIA》世界巡演彩带收集图鉴', W / 2, cursorY + 30);
    ctx.textAlign = 'left';

    lastPosterCanvas = canvas;
    try {
      const dataUrl = canvas.toDataURL('image/png');
      lastPosterDataUrl = dataUrl;
      dom.posterPreviewImg.src = dataUrl;
      dom.posterPreviewImg.hidden = false;
      dom.posterLoading.hidden = true;
    } catch (_) {
      // file:// 本地离线模式下 Canvas 跨域保护降级提示
      lastPosterDataUrl = '';
      dom.posterLoading.hidden = true;
      dom.posterFallbackTip.hidden = false;
    }
  }

  async function downloadPosterPng() {
    if (!lastPosterDataUrl) {
      openCleanShotOverlay();
      showToast('已打开纯净全屏截图模式，可直接截屏保存');
      return;
    }
    const dateStr = new Date().toISOString().slice(0, 10);
    const fileName = `IAMGLORIA-彩带图鉴-${dateStr}.png`;

    if (isNativeAndroidApp()) {
      const base64Data = lastPosterDataUrl.replace(/^data:image\/\w+;base64,/, '');
      const ok = await saveOrShareNativeFile({
        fileName,
        data: base64Data,
        shareTitle: '保存或分享高清彩带图鉴',
        shareText: '我的邓紫棋《I AM GLORIA》巡演彩带收集图鉴',
      });
      if (ok) {
        showToast('已调起系统分享/保存面板');
        return;
      }
    }

    const a = document.createElement('a');
    a.href = lastPosterDataUrl;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    showToast('高清图鉴 PNG 已保存');
  }

  async function copyPosterImage() {
    if (!lastPosterCanvas || !lastPosterDataUrl) {
      openCleanShotOverlay();
      showToast('请使用纯净全屏模式截屏保存');
      return;
    }
    if (isNativeAndroidApp()) {
      await downloadPosterPng();
      return;
    }
    try {
      if (!navigator.clipboard || !window.ClipboardItem) {
        throw new Error('unsupported');
      }
      const blob = await new Promise((resolve) => lastPosterCanvas.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('blob-failed');
      await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]);
      showToast('高清图鉴图片已复制，可直接粘贴到微信 / 小红书');
    } catch (_) {
      downloadPosterPng();
      showToast('当前环境不支持直接复制图片，已为你自动保存高清 PNG');
    }
  }

  function openCleanShotOverlay() {
    dom.cleanShotStage.innerHTML = '';
    if (lastPosterDataUrl) {
      const img = document.createElement('img');
      img.src = lastPosterDataUrl;
      img.alt = 'I AM GLORIA 巡演彩带图鉴高清海报';
      dom.cleanShotStage.appendChild(img);
    } else if (lastPosterCanvas) {
      lastPosterCanvas.style.width = '100%';
      lastPosterCanvas.style.height = 'auto';
      lastPosterCanvas.style.borderRadius = '20px';
      dom.cleanShotStage.appendChild(lastPosterCanvas);
    }
    closeActiveSheet(true);
    dom.cleanShotOverlay.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeCleanShotOverlay() {
    dom.cleanShotOverlay.hidden = true;
    document.body.style.overflow = '';
  }

  // ==================== 轻量 Toast 反馈 ====================

  let toastTimer = null;
  function showToast(message, options = {}) {
    dom.toastContainer.innerHTML = '';
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.innerHTML = `<span>${escapeHtml(message)}</span>`;

    if (typeof options.undoAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-undo-btn';
      btn.textContent = '撤销';
      btn.addEventListener('click', () => {
        options.undoAction();
        el.remove();
      });
      el.appendChild(btn);
    }

    dom.toastContainer.appendChild(el);
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.remove();
    }, options.undoAction ? 6000 : 2800);
  }

  // ==================== 事件绑定 ====================

  function bindEvents() {
    // 视图切换
    dom.tabGrouped.addEventListener('click', () => switchView('grouped'));
    dom.tabWall.addEventListener('click', () => switchView('wall'));

    // 四色胶囊点击快捷筛选（再次点击取消）
    dom.colorCapsules.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-capsule-color]');
      if (!btn) return;
      const color = btn.dataset.capsuleColor;
      state.filters.color = state.filters.color === color ? 'all' : color;
      renderAll();
    });

    // 颜色与状态筛选芯片
    dom.colorFilterGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-color]');
      if (!btn) return;
      state.filters.color = btn.dataset.color;
      renderAll();
    });

    dom.statusFilterGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-status]');
      if (!btn) return;
      state.filters.status = btn.dataset.status;
      renderAll();
    });

    // 实时搜索
    dom.searchInput.addEventListener('input', (e) => {
      state.filters.search = e.target.value.trim();
      renderAll();
    });

    dom.btnClearSearch.addEventListener('click', () => {
      dom.searchInput.value = '';
      state.filters.search = '';
      renderAll();
      dom.searchInput.focus();
    });

    const resetFilters = () => {
      state.filters = { color: 'all', status: 'all', search: '' };
      dom.searchInput.value = '';
      renderAll();
    };
    dom.btnResetFilters.addEventListener('click', resetFilters);
    dom.btnEmptyReset.addEventListener('click', resetFilters);

    // 主区域事件委托（步进器增减、点击数字就地输入、点击卡片/格子打开详情）
    const handleCatalogClick = (e) => {
      const actionEl = e.target.closest('[data-action]');
      if (!actionEl) return;
      const action = actionEl.dataset.action;
      const id = actionEl.dataset.id;
      if (!id) return;

      if (action === 'inc') {
        e.stopPropagation();
        hapticTick();
        setItemCount(id, getRecord(id).count + 1);
      } else if (action === 'dec') {
        e.stopPropagation();
        hapticTick();
        setItemCount(id, Math.max(0, getRecord(id).count - 1));
      } else if (action === 'edit-qty') {
        e.stopPropagation();
        startInlineQtyEdit(actionEl, id);
      } else if (action === 'open-detail') {
        openDetailSheet(id);
      }
    };

    dom.viewGrouped.addEventListener('click', handleCatalogClick);
    dom.viewWall.addEventListener('click', handleCatalogClick);

    // 键盘回车打开详情
    dom.viewGrouped.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const el = e.target.closest('[data-action="open-detail"]');
      if (el && el.tagName !== 'BUTTON') {
        e.preventDefault();
        openDetailSheet(el.dataset.id);
      }
    });

    // 顶部工具按钮
    dom.btnOpenPoster.addEventListener('click', () => {
      openSheet(dom.posterSheet);
      renderPosterPreview();
    });
    dom.btnOpenTrade.addEventListener('click', () => {
      generateTradeText();
      openSheet(dom.tradeSheet);
    });
    dom.btnOpenAdd.addEventListener('click', () => {
      openSheet(dom.addSheet);
      setTimeout(() => dom.addName.focus(), 120);
    });
    dom.btnOpenBackup.addEventListener('click', () => openSheet(dom.backupSheet));

    // 图鉴截图海报工坊交互
    dom.posterModeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-poster-mode]');
      if (!btn) return;
      state.poster.mode = btn.dataset.posterMode;
      saveState();
      renderPosterPreview();
    });
    dom.posterThemeGroup.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-poster-theme]');
      if (!btn) return;
      state.poster.theme = btn.dataset.posterTheme;
      saveState();
      renderPosterPreview();
    });
    dom.optPosterTradeList.addEventListener('change', () => {
      state.poster.includeTradeList = dom.optPosterTradeList.checked;
      saveState();
      renderPosterPreview();
    });
    let wmTimer = null;
    dom.posterWatermarkInput.addEventListener('input', () => {
      state.poster.watermark = dom.posterWatermarkInput.value.slice(0, 28);
      saveState();
      if (wmTimer) clearTimeout(wmTimer);
      wmTimer = setTimeout(renderPosterPreview, 220);
    });
    dom.btnDownloadPoster.addEventListener('click', downloadPosterPng);
    dom.btnCopyPosterImg.addEventListener('click', copyPosterImage);
    dom.btnOpenCleanShot.addEventListener('click', openCleanShotOverlay);
    dom.btnExitCleanShot.addEventListener('click', closeCleanShotOverlay);

    // 关闭 Sheet
    dom.sheetBackdrop.addEventListener('click', () => closeActiveSheet());
    document.querySelectorAll('[data-close-sheet]').forEach((btn) => {
      btn.addEventListener('click', () => closeActiveSheet());
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dom.cleanShotOverlay.hidden) {
          closeCleanShotOverlay();
        } else if (state.activeSheetId) {
          closeActiveSheet();
        }
      }
    });

    // 详情 Sheet 内部交互
    dom.detailMinus.addEventListener('click', () => {
      const item = getItemById(state.editingItemId);
      if (!item) return;
      hapticTick();
      const next = Math.max(0, sanitizeCount(dom.detailQtyInput.value) - 1);
      dom.detailQtyInput.value = String(next);
      syncDetailStatusPill(item, next);
    });

    dom.detailPlus.addEventListener('click', () => {
      const item = getItemById(state.editingItemId);
      if (!item) return;
      hapticTick();
      const next = sanitizeCount(dom.detailQtyInput.value) + 1;
      dom.detailQtyInput.value = String(next);
      syncDetailStatusPill(item, next);
    });

    dom.detailQtyInput.addEventListener('input', () => {
      const item = getItemById(state.editingItemId);
      if (!item) return;
      syncDetailStatusPill(item, dom.detailQtyInput.value);
    });

    dom.detailSheet.querySelectorAll('[data-quick-qty]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = getItemById(state.editingItemId);
        if (!item) return;
        const val = sanitizeCount(btn.dataset.quickQty);
        dom.detailQtyInput.value = String(val);
        syncDetailStatusPill(item, val);
      });
    });

    dom.sourcePresetTags.addEventListener('click', (e) => {
      const tagBtn = e.target.closest('[data-preset]');
      if (!tagBtn) return;
      const preset = tagBtn.dataset.preset;
      const cur = dom.detailSourceInput.value.trim();
      dom.detailSourceInput.value = cur ? (cur.includes(preset) ? cur : `${cur} · ${preset}`) : preset;
    });

    dom.btnSaveDetail.addEventListener('click', saveDetailFromSheet);
    dom.detailPhotoInput.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      const item = getItemById(state.editingItemId);
      if (!file || !item) return;
      try {
        const dataUrl = await compressImageFile(file);
        const rec = getRecord(item.id);
        state.records[item.id] = { ...rec, customPhoto: dataUrl, updatedAt: Date.now() };
        saveState();
        dom.detailRibbonStage.innerHTML = renderRibbonArtwork(item, false, dataUrl);
        dom.btnRestorePhoto.hidden = false;
        renderAll();
        showToast('已替换为你的实拍照片');
      } catch (_) {
        showToast('图片处理失败，请选择有效的照片文件');
      } finally {
        dom.detailPhotoInput.value = '';
      }
    });
    dom.btnRestorePhoto.addEventListener('click', () => {
      const item = getItemById(state.editingItemId);
      if (!item) return;
      const rec = getRecord(item.id);
      state.records[item.id] = { ...rec, customPhoto: '', updatedAt: Date.now() };
      saveState();
      dom.detailRibbonStage.innerHTML = renderRibbonArtwork(item, false, '');
      dom.btnRestorePhoto.hidden = true;
      renderAll();
      showToast('已恢复图鉴原图');
    });
    dom.btnDeleteCustom.addEventListener('click', () => {
      if (state.editingItemId) deleteCustomItem(state.editingItemId);
    });

    // 换彩带文案 Sheet 选项联动
    [dom.optIncludeProgress, dom.optIncludeNotes, dom.optCompactMissing].forEach((checkbox) => {
      checkbox.addEventListener('change', generateTradeText);
    });
    dom.btnCopyTradeText.addEventListener('click', copyTradeText);

    // 新增自定义彩带
    dom.addConfettiForm.addEventListener('submit', handleAddConfetti);

    // 数据备份
    dom.btnExportJson.addEventListener('click', exportJsonBackup);
    dom.importJsonInput.addEventListener('change', (e) => {
      importJsonBackup(e.target.files && e.target.files[0]);
    });
    dom.btnResetAll.addEventListener('click', resetAllRecords);

    // 移动端抽屉物理拖拽手势
    attachSheetDragGestures();
  }

  // ==================== 启动 ====================

  function init() {
    loadState();
    bindEvents();
    switchView(state.view, true);
    renderAll();
    tryRestoreFromLocalDisk();
  }

  init();
})();
