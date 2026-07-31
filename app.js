(function () {
  "use strict";

  const Scheduler = window.CoroinhasScheduler;
  if (!Scheduler) throw new Error("O módulo de geração da escala não foi carregado.");

  const STORAGE_KEY = "escala-coroinhas-v2";
  const LEGACY_KEY = "escala-coroinhas-v1";
  const BACKUP_KIND = "escala-coroinhas-backup";
  const MONTH_NAMES = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
  ];
  const LEGACY_MASTERS = new Set([
    "sofia", "ykaro", "anderson", "pedro rodrigues", "maria", "jessiane", "pietra",
  ]);
  const SOURCE_LABELS = {
    generated: "Automático",
    fixed: "Obrigatório",
    manual: "Manual",
  };
  const ROLE_LABELS = {
    coroinha: "Coroinha",
    master: "Mestre de cerimônia",
  };

  const today = new Date();
  let migratedFromLegacy = false;
  let storageHealthy = true;
  let state = loadState();
  let selectedPeriodKey = validPeriodKey(state.lastPeriod)
    ? state.lastPeriod
    : makePeriodKey(today.getFullYear(), today.getMonth() + 1);
  let latestImageBlobs = [];
  let latestImageUrls = [];
  let toastTimer = 0;
  let currentScheduleFilter = "all";
  let imageGenerationToken = 0;
  let imageDraftMode = false;
  let deferredInstallPrompt = null;
  let communitySaveTimer = 0;
  let coordinatorPhoneSaveTimer = 0;
  let periodNoteSaveTimer = 0;
  let draggedAssignment = null;

  const el = {
    monthSelect: document.querySelector("#monthSelect"),
    yearInput: document.querySelector("#yearInput"),
    slotsInput: document.querySelector("#slotsInput"),
    communityInput: document.querySelector("#communityInput"),
    coordinatorPhoneInput: document.querySelector("#coordinatorPhoneInput"),
    celebrationNoteInput: document.querySelector("#celebrationNoteInput"),
    periodNote: document.querySelector("#periodNote"),
    heroMonth: document.querySelector("#heroMonth"),
    heroDays: document.querySelector("#heroDays"),
    heroPeople: document.querySelector("#heroPeople"),
    peopleCountBadge: document.querySelector("#peopleCountBadge"),
    personForm: document.querySelector("#personForm"),
    personNameInput: document.querySelector("#personNameInput"),
    personRoleInput: document.querySelector("#personRoleInput"),
    personPhoneInput: document.querySelector("#personPhoneInput"),
    personRecurrenceMode: document.querySelector("#personRecurrenceMode"),
    personWeekdays: document.querySelector("#personWeekdays"),
    peopleEmpty: document.querySelector("#peopleEmpty"),
    peopleList: document.querySelector("#peopleList"),
    fixedForm: document.querySelector("#fixedForm"),
    fixedDateInput: document.querySelector("#fixedDateInput"),
    fixedPersonInput: document.querySelector("#fixedPersonInput"),
    fixedList: document.querySelector("#fixedList"),
    unavailableForm: document.querySelector("#unavailableForm"),
    unavailableDateInput: document.querySelector("#unavailableDateInput"),
    unavailablePersonInput: document.querySelector("#unavailablePersonInput"),
    unavailableList: document.querySelector("#unavailableList"),
    excludedForm: document.querySelector("#excludedForm"),
    excludedDateInput: document.querySelector("#excludedDateInput"),
    excludedReasonInput: document.querySelector("#excludedReasonInput"),
    excludedList: document.querySelector("#excludedList"),
    rulesCountBadge: document.querySelector("#rulesCountBadge"),
    generateBtn: document.querySelector("#generateBtn"),
    remindersBtn: document.querySelector("#remindersBtn"),
    imageBtn: document.querySelector("#imageBtn"),
    printBtn: document.querySelector("#printBtn"),
    clearMonthBtn: document.querySelector("#clearMonthBtn"),
    scheduleEmpty: document.querySelector("#scheduleEmpty"),
    scheduleContent: document.querySelector("#scheduleContent"),
    scheduleGrid: document.querySelector("#scheduleGrid"),
    calendarGrid: document.querySelector("#calendarGrid"),
    alertsBox: document.querySelector("#alertsBox"),
    distributionList: document.querySelector("#distributionList"),
    distributionNote: document.querySelector("#distributionNote"),
    balanceBadge: document.querySelector("#balanceBadge"),
    exportBtn: document.querySelector("#exportBtn"),
    cloudBackupBtn: document.querySelector("#cloudBackupBtn"),
    backupBtn: document.querySelector("#backupBtn"),
    storageBackupBtn: document.querySelector("#storageBackupBtn"),
    storageWarning: document.querySelector("#storageWarning"),
    helpBtn: document.querySelector("#helpBtn"),
    installBtn: document.querySelector("#installBtn"),
    backupStatus: document.querySelector("#backupStatus"),
    importInput: document.querySelector("#importInput"),
    clearAllBtn: document.querySelector("#clearAllBtn"),
    saveStatus: document.querySelector("#saveStatus"),
    personDialog: document.querySelector("#personDialog"),
    editPersonForm: document.querySelector("#editPersonForm"),
    editPersonId: document.querySelector("#editPersonId"),
    editPersonName: document.querySelector("#editPersonName"),
    editPersonRole: document.querySelector("#editPersonRole"),
    editPersonPhone: document.querySelector("#editPersonPhone"),
    editPersonRecurrenceMode: document.querySelector("#editPersonRecurrenceMode"),
    editPersonWeekdays: document.querySelector("#editPersonWeekdays"),
    bulkAddBtn: document.querySelector("#bulkAddBtn"),
    emptyAddPersonBtn: document.querySelector("#emptyAddPersonBtn"),
    emptyBulkAddBtn: document.querySelector("#emptyBulkAddBtn"),
    bulkPersonDialog: document.querySelector("#bulkPersonDialog"),
    bulkPersonForm: document.querySelector("#bulkPersonForm"),
    bulkNamesInput: document.querySelector("#bulkNamesInput"),
    bulkRoleInput: document.querySelector("#bulkRoleInput"),
    bulkPreview: document.querySelector("#bulkPreview"),
    helpDialog: document.querySelector("#helpDialog"),
    closeHelpDialog: document.querySelector("#closeHelpDialog"),
    imageDialog: document.querySelector("#imageDialog"),
    closeImageDialog: document.querySelector("#closeImageDialog"),
    imageFormatSelect: document.querySelector("#imageFormatSelect"),
    imagePreview: document.querySelector("#imagePreview"),
    imageHelp: document.querySelector("#imageHelp"),
    downloadImageBtn: document.querySelector("#downloadImageBtn"),
    shareImageBtn: document.querySelector("#shareImageBtn"),
    confirmDialog: document.querySelector("#confirmDialog"),
    confirmTitle: document.querySelector("#confirmTitle"),
    confirmMessage: document.querySelector("#confirmMessage"),
    confirmAcceptBtn: document.querySelector("#confirmAcceptBtn"),
    confirmCancelBtn: document.querySelector("#confirmCancelBtn"),
    readinessCard: document.querySelector("#readinessCard"),
    readinessIcon: document.querySelector("#readinessIcon"),
    readinessTitle: document.querySelector("#readinessTitle"),
    readinessMessage: document.querySelector("#readinessMessage"),
    mobileSaveStatus: document.querySelector("#mobileSaveStatus"),
    mobileNextStep: document.querySelector("#mobileNextStep"),
    mobilePrimaryBtn: document.querySelector("#mobilePrimaryBtn"),
    setupProgress: document.querySelector("#setupProgress"),
    workflowMessage: document.querySelector("#workflowMessage"),
    quickActionBtn: document.querySelector("#quickActionBtn"),
    scheduleMeta: document.querySelector("#scheduleMeta"),
    scheduleHighlights: document.querySelector("#scheduleHighlights"),
    historyMonthsBadge: document.querySelector("#historyMonthsBadge"),
    historySummary: document.querySelector("#historySummary"),
    historyReport: document.querySelector("#historyReport"),
    historyList: document.querySelector("#historyList"),
    themeModeInput: document.querySelector("#themeModeInput"),
    paletteInput: document.querySelector("#paletteInput"),
    reminderDialog: document.querySelector("#reminderDialog"),
    closeReminderDialog: document.querySelector("#closeReminderDialog"),
    reminderHelp: document.querySelector("#reminderHelp"),
    reminderList: document.querySelector("#reminderList"),
    toastRegion: document.querySelector("#toastRegion"),
    alertRegion: document.querySelector("#alertRegion"),
  };

  init();

  function init() {
    renderMonthOptions();
    bindEvents();
    ensurePeriod(selectedPeriodKey);
    syncPeriodControls();
    renderAll();
    registerInstallSupport();
    if (window.matchMedia("(max-width: 760px)").matches) {
      el.imageFormatSelect.value = "split";
    }
    if (migratedFromLegacy) {
      showToast("Seus dados da versão anterior foram trazidos para o novo site.");
    }
  }

  function createDefaultState() {
    const key = makePeriodKey(today.getFullYear(), today.getMonth() + 1);
    return {
      version: 2,
      lastPeriod: key,
      settings: {
        community: "Paróquia Nossa Senhora de Lourdes",
        coordinatorPhone: "",
        defaultSlots: 2,
        lastBackupAt: null,
        themeMode: "system",
        palette: "aurora",
      },
      people: [],
      periods: {},
    };
  }

  function createEmptyPeriod(slots) {
    return {
      slots: clamp(Math.round(Number(slots) || 2), 1, 12),
      fixed: {},
      unavailable: {},
      excludedDates: {},
      overrides: {},
      assignments: {},
      confirmations: {},
      celebrationNote: "",
      generatedAt: null,
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (isCurrentState(parsed)) return normalizeState(parsed);
      }
      const legacyRaw = localStorage.getItem(LEGACY_KEY);
      if (legacyRaw) {
        const migrated = migrateLegacyState(JSON.parse(legacyRaw));
        localStorage.setItem(STORAGE_KEY, JSON.stringify(migrated));
        migratedFromLegacy = true;
        return migrated;
      }
    } catch (error) {
      storageHealthy = false;
      console.warn("Não foi possível carregar os dados salvos.", error);
    }
    return createDefaultState();
  }

  function normalizeState(data) {
    const base = createDefaultState();
    const input = data && typeof data === "object" ? data : {};
    const rawPeople = Array.isArray(input.people) ? input.people : [];
    const usedIds = new Set();
    const usedNames = new Set();
    const people = [];

    rawPeople.forEach(function (person, index) {
      if (!person || typeof person !== "object") return;
      const name = cleanName(person.name);
      if (!name) return;
      const normalizedName = normalizeText(name);
      if (usedNames.has(normalizedName)) return;
      let id = typeof person.id === "string" && person.id.trim()
        ? person.id.trim()
        : "pessoa-importada-" + (index + 1);
      while (usedIds.has(id)) id += "-2";
      usedIds.add(id);
      usedNames.add(normalizedName);
      people.push({
        id: id,
        name: name,
        role: person.role === "master" ? "master" : "coroinha",
        phone: cleanPhone(person.phone),
        recurringAvailability: normalizeRecurringAvailability(person.recurringAvailability),
      });
    });

    const validIds = new Set(people.map(function (person) { return person.id; }));
    const periods = {};
    const rawPeriods = input.periods && typeof input.periods === "object" ? input.periods : {};
    Object.keys(rawPeriods).forEach(function (key) {
      if (!validPeriodKey(key)) return;
      periods[key] = normalizePeriod(rawPeriods[key], key, validIds, input.settings?.defaultSlots);
    });

    const defaultSlots = clamp(Math.round(Number(input.settings?.defaultSlots) || 2), 1, 12);
    const rawCommunity = typeof input.settings?.community === "string"
      ? input.settings.community
      : base.settings.community;
    const rawCoordinatorPhone = input.settings?.coordinatorPhone;
    const rawBackupDate = input.settings?.lastBackupAt;
    const lastBackupAt = typeof rawBackupDate === "string" && !Number.isNaN(Date.parse(rawBackupDate))
      ? rawBackupDate
      : null;
    const themeMode = normalizeThemeMode(input.settings?.themeMode);
    const palette = normalizePalette(input.settings?.palette);
    return {
      ...base,
      version: 2,
      lastPeriod: validPeriodKey(input.lastPeriod) ? input.lastPeriod : base.lastPeriod,
      settings: {
        community: cleanCommunity(rawCommunity),
        coordinatorPhone: cleanPhone(rawCoordinatorPhone),
        defaultSlots: defaultSlots,
        lastBackupAt: lastBackupAt,
        themeMode: themeMode,
        palette: palette,
      },
      people: people,
      periods: periods,
    };
  }

  function normalizePeriod(input, key, validIds, fallbackSlots) {
    const raw = input && typeof input === "object" ? input : {};
    const period = createEmptyPeriod(raw.slots || fallbackSlots);
    period.fixed = normalizeRuleMap(raw.fixed, key, validIds);
    period.unavailable = normalizeRuleMap(raw.unavailable, key, validIds);
    period.excludedDates = normalizeExcludedDates(raw.excludedDates, key);
    period.overrides = normalizeOverrideMap(raw.overrides, key, validIds);
    period.assignments = normalizeAssignments(raw.assignments, key, validIds);
    period.confirmations = normalizeConfirmationMap(raw.confirmations, key, validIds);
    period.celebrationNote = cleanCelebrationNote(raw.celebrationNote);
    period.generatedAt = typeof raw.generatedAt === "string" ? raw.generatedAt : null;
    return period;
  }

  function normalizeRuleMap(input, periodKey, validIds) {
    const output = {};
    const raw = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    Object.keys(raw).forEach(function (date) {
      if (!dateBelongsToPeriod(date, periodKey)) return;
      const ids = uniqueValidIds(raw[date], validIds);
      if (ids.length) output[date] = ids;
    });
    return output;
  }

  function normalizeExcludedDates(input, periodKey) {
    const output = {};
    const raw = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    Object.keys(raw).forEach(function (date) {
      if (!dateBelongsToPeriod(date, periodKey)) return;
      output[date] = cleanExclusionReason(raw[date]);
    });
    return output;
  }

  function normalizeOverrideMap(input, periodKey, validIds) {
    const output = {};
    const raw = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    Object.keys(raw).forEach(function (date) {
      if (!dateBelongsToPeriod(date, periodKey)) return;
      const include = uniqueValidIds(raw[date]?.include, validIds);
      const exclude = uniqueValidIds(raw[date]?.exclude, validIds).filter(function (id) {
        return !include.includes(id);
      });
      if (include.length || exclude.length) output[date] = { include: include, exclude: exclude };
    });
    return output;
  }

  function normalizeAssignments(input, periodKey, validIds) {
    const output = {};
    const raw = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    Object.keys(raw).forEach(function (date) {
      if (!dateBelongsToPeriod(date, periodKey)) return;
      const seen = new Set();
      const entries = (Array.isArray(raw[date]) ? raw[date] : []).filter(function (entry) {
        if (!entry || !validIds.has(entry.personId) || seen.has(entry.personId)) return false;
        seen.add(entry.personId);
        return true;
      }).map(function (entry) {
        const source = ["generated", "fixed", "manual"].includes(entry.source)
          ? entry.source
          : "generated";
        return { personId: entry.personId, source: source };
      });
      output[date] = entries;
    });
    return output;
  }

  function normalizeConfirmationMap(input, periodKey, validIds) {
    const output = {};
    const raw = input && typeof input === "object" && !Array.isArray(input) ? input : {};
    Object.keys(raw).forEach(function (date) {
      if (!dateBelongsToPeriod(date, periodKey)) return;
      const ids = uniqueValidIds(raw[date], validIds);
      if (ids.length) output[date] = ids;
    });
    return output;
  }

  function migrateLegacyState(legacy) {
    const output = createDefaultState();
    const input = legacy && typeof legacy === "object" ? legacy : {};
    const names = Array.isArray(input.names) ? input.names : [];
    const byName = new Map();

    names.forEach(function (rawName) {
      const name = cleanName(rawName);
      const normalized = normalizeText(name);
      if (!name || byName.has(normalized)) return;
      const person = {
        id: makeId(),
        name: name,
        role: LEGACY_MASTERS.has(normalized) ? "master" : "coroinha",
        phone: "",
        recurringAvailability: normalizeRecurringAvailability(),
      };
      output.people.push(person);
      byName.set(normalized, person.id);
    });

    function ensureLegacyPerson(rawName) {
      const name = cleanName(rawName);
      const normalized = normalizeText(name);
      if (!name) return null;
      if (byName.has(normalized)) return byName.get(normalized);
      const person = {
        id: makeId(),
        name: name,
        role: LEGACY_MASTERS.has(normalized) ? "master" : "coroinha",
        phone: "",
        recurringAvailability: normalizeRecurringAvailability(),
      };
      output.people.push(person);
      byName.set(normalized, person.id);
      return person.id;
    }

    const selectedKey = makePeriodKey(
      clamp(Math.round(Number(input.year) || today.getFullYear()), 2020, 2100),
      clamp(Math.round(Number(input.month) || today.getMonth() + 1), 1, 12)
    );
    output.lastPeriod = selectedKey;
    output.settings.community = cleanCommunity(input.community || output.settings.community);
    output.settings.defaultSlots = clamp(Math.round(Number(input.slots) || 2), 1, 12);

    function getLegacyPeriod(key) {
      if (!output.periods[key]) output.periods[key] = createEmptyPeriod(output.settings.defaultSlots);
      return output.periods[key];
    }

    (Array.isArray(input.fixed) ? input.fixed : []).forEach(function (rule) {
      const id = ensureLegacyPerson(rule?.name);
      const date = rule?.date;
      const key = typeof date === "string" ? date.slice(0, 7) : "";
      if (!id || !validPeriodKey(key) || !dateBelongsToPeriod(date, key)) return;
      const period = getLegacyPeriod(key);
      addUnique(period.fixed, date, id);
    });

    (Array.isArray(input.unavailable) ? input.unavailable : []).forEach(function (rule) {
      const id = ensureLegacyPerson(rule?.name);
      const date = rule?.date;
      const key = typeof date === "string" ? date.slice(0, 7) : "";
      if (!id || !validPeriodKey(key) || !dateBelongsToPeriod(date, key)) return;
      const period = getLegacyPeriod(key);
      addUnique(period.unavailable, date, id);
    });

    const legacySchedule = input.schedule && typeof input.schedule === "object" ? input.schedule : {};
    Object.keys(legacySchedule).forEach(function (date) {
      const key = date.slice(0, 7);
      if (!validPeriodKey(key) || !dateBelongsToPeriod(date, key)) return;
      const period = getLegacyPeriod(key);
      const seen = new Set();
      period.assignments[date] = (Array.isArray(legacySchedule[date]) ? legacySchedule[date] : [])
        .map(ensureLegacyPerson)
        .filter(function (id) {
          if (!id || seen.has(id)) return false;
          seen.add(id);
          return true;
        })
        .map(function (id) {
          const source = (period.fixed[date] || []).includes(id) ? "fixed" : "generated";
          return { personId: id, source: source };
        });
      period.generatedAt = new Date().toISOString();
    });

    getLegacyPeriod(selectedKey);
    return output;
  }

  function ensurePeriod(key) {
    if (!state.periods[key]) {
      state.periods[key] = createEmptyPeriod(state.settings.defaultSlots);
    }
    return state.periods[key];
  }

  function getCurrentPeriod() {
    return ensurePeriod(selectedPeriodKey);
  }

  function saveState() {
    state.lastPeriod = selectedPeriodKey;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageHealthy = true;
      renderSaveState();
      return true;
    } catch (error) {
      storageHealthy = false;
      renderSaveState();
      showToast("O navegador não conseguiu salvar os dados.", true);
      console.error(error);
      return false;
    }
  }

  function bindEvents() {
    el.monthSelect.addEventListener("change", changeSelectedPeriod);
    el.yearInput.addEventListener("change", changeSelectedPeriod);
    el.slotsInput.addEventListener("change", function () {
      const period = getCurrentPeriod();
      period.slots = clamp(Math.round(Number(el.slotsInput.value) || 2), 1, 12);
      state.settings.defaultSlots = period.slots;
      el.slotsInput.value = String(period.slots);
      saveState();
      renderAll();
    });
    el.communityInput.addEventListener("input", function () {
      state.settings.community = cleanCommunity(el.communityInput.value);
      window.clearTimeout(communitySaveTimer);
      communitySaveTimer = window.setTimeout(function () {
        saveState();
        renderHero();
      }, 650);
    });
    el.communityInput.addEventListener("change", function () {
      window.clearTimeout(communitySaveTimer);
      state.settings.community = cleanCommunity(el.communityInput.value);
      el.communityInput.value = state.settings.community;
      saveState();
      renderHero();
    });
    el.coordinatorPhoneInput.addEventListener("input", function () {
      state.settings.coordinatorPhone = cleanPhone(el.coordinatorPhoneInput.value);
      window.clearTimeout(coordinatorPhoneSaveTimer);
      coordinatorPhoneSaveTimer = window.setTimeout(saveState, 650);
    });
    el.coordinatorPhoneInput.addEventListener("change", function () {
      window.clearTimeout(coordinatorPhoneSaveTimer);
      state.settings.coordinatorPhone = cleanPhone(el.coordinatorPhoneInput.value);
      el.coordinatorPhoneInput.value = state.settings.coordinatorPhone;
      saveState();
    });
    el.celebrationNoteInput.addEventListener("input", function () {
      const period = getCurrentPeriod();
      period.celebrationNote = cleanCelebrationNote(el.celebrationNoteInput.value);
      window.clearTimeout(periodNoteSaveTimer);
      periodNoteSaveTimer = window.setTimeout(function () {
        saveState();
        renderSchedule();
      }, 650);
    });
    el.celebrationNoteInput.addEventListener("change", function () {
      window.clearTimeout(periodNoteSaveTimer);
      const period = getCurrentPeriod();
      period.celebrationNote = cleanCelebrationNote(el.celebrationNoteInput.value);
      el.celebrationNoteInput.value = period.celebrationNote;
      saveState();
      renderSchedule();
    });
    window.addEventListener("pagehide", function () {
      window.clearTimeout(communitySaveTimer);
      window.clearTimeout(coordinatorPhoneSaveTimer);
      window.clearTimeout(periodNoteSaveTimer);
      state.settings.community = cleanCommunity(el.communityInput.value);
      state.settings.coordinatorPhone = cleanPhone(el.coordinatorPhoneInput.value);
      getCurrentPeriod().celebrationNote = cleanCelebrationNote(el.celebrationNoteInput.value);
      saveState();
    });

    el.personForm.addEventListener("submit", handleAddPerson);
    el.personRecurrenceMode.addEventListener("change", function () {
      syncRecurrencePicker(el.personRecurrenceMode, el.personWeekdays);
    });
    el.peopleList.addEventListener("click", handlePeopleListClick);
    el.editPersonForm.addEventListener("submit", handleEditPerson);
    el.editPersonRecurrenceMode.addEventListener("change", function () {
      syncRecurrencePicker(el.editPersonRecurrenceMode, el.editPersonWeekdays);
    });
    document.querySelectorAll("[data-close-person-dialog]").forEach(function (button) {
      button.addEventListener("click", function () { closeDialog(el.personDialog); });
    });
    el.bulkAddBtn.addEventListener("click", openBulkPersonDialog);
    el.emptyBulkAddBtn.addEventListener("click", openBulkPersonDialog);
    el.emptyAddPersonBtn.addEventListener("click", focusPersonForm);
    el.bulkNamesInput.addEventListener("input", renderBulkPreview);
    el.bulkPersonForm.addEventListener("submit", handleBulkPeople);
    document.querySelectorAll("[data-close-bulk-dialog]").forEach(function (button) {
      button.addEventListener("click", function () { closeDialog(el.bulkPersonDialog); });
    });

    el.fixedForm.addEventListener("submit", function (event) {
      event.preventDefault();
      addRule("fixed");
    });
    el.unavailableForm.addEventListener("submit", function (event) {
      event.preventDefault();
      addRule("unavailable");
    });
    el.fixedList.addEventListener("click", handleRuleRemoval);
    el.unavailableList.addEventListener("click", handleRuleRemoval);
    el.excludedForm.addEventListener("submit", handleExcludedDate);
    el.excludedList.addEventListener("click", handleExcludedDateRemoval);

    el.generateBtn.addEventListener("click", handleGenerateSchedule);
    el.printBtn.addEventListener("click", function () { window.print(); });
    el.clearMonthBtn.addEventListener("click", handleClearMonth);
    el.remindersBtn.addEventListener("click", openReminderDialog);
    el.scheduleGrid.addEventListener("click", handleScheduleClick);
    el.scheduleGrid.addEventListener("dragstart", handleAssignmentDragStart);
    el.scheduleGrid.addEventListener("dragover", handleAssignmentDragOver);
    el.scheduleGrid.addEventListener("dragleave", handleAssignmentDragLeave);
    el.scheduleGrid.addEventListener("drop", handleAssignmentDrop);
    el.scheduleGrid.addEventListener("dragend", clearDragState);
    document.querySelectorAll(".filter-button[data-filter]").forEach(function (button) {
      button.addEventListener("click", function () {
        currentScheduleFilter = button.dataset.filter || "all";
        renderSchedule();
      });
    });

    el.imageBtn.addEventListener("click", openImagePreview);
    el.closeImageDialog.addEventListener("click", closeImagePreview);
    el.imageFormatSelect.addEventListener("change", refreshImagePreview);
    el.downloadImageBtn.addEventListener("click", downloadLatestImages);
    el.shareImageBtn.addEventListener("click", shareLatestImages);
    el.imageDialog.addEventListener("close", clearImageUrls);
    el.imagePreview.addEventListener("click", handleImagePreviewAction);

    el.exportBtn.addEventListener("click", exportBackup);
    el.cloudBackupBtn.addEventListener("click", shareBackupToCloud);
    el.backupBtn.addEventListener("click", exportBackup);
    el.storageBackupBtn.addEventListener("click", exportBackup);
    el.importInput.addEventListener("change", importBackup);
    el.clearAllBtn.addEventListener("click", clearAllData);
    el.helpBtn.addEventListener("click", function () { openDialog(el.helpDialog); });
    el.closeHelpDialog.addEventListener("click", function () { closeDialog(el.helpDialog); });
    el.closeReminderDialog.addEventListener("click", function () { closeDialog(el.reminderDialog); });
    el.reminderList.addEventListener("click", handleReminderListClick);
    el.installBtn.addEventListener("click", installApp);
    el.mobilePrimaryBtn.addEventListener("click", handleMobilePrimaryAction);
    el.quickActionBtn.addEventListener("click", handleMobilePrimaryAction);
    el.themeModeInput.addEventListener("change", saveAppearance);
    el.paletteInput.addEventListener("change", saveAppearance);
  }

  function openDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
      return;
    }
    dialog.setAttribute("open", "");
  }

  function closeDialog(dialog) {
    if (!dialog) return;
    if (typeof dialog.close === "function") dialog.close();
    else dialog.removeAttribute("open");
  }

  function focusPersonForm() {
    document.querySelector("#equipe").scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(function () { el.personNameInput.focus(); }, 350);
  }

  function openBulkPersonDialog() {
    el.bulkNamesInput.value = "";
    el.bulkRoleInput.value = "coroinha";
    renderBulkPreview();
    openDialog(el.bulkPersonDialog);
    requestAnimationFrame(function () { el.bulkNamesInput.focus(); });
  }

  function parseBulkNames() {
    const seen = new Set();
    return String(el.bulkNamesInput.value || "")
      .split(/[\n,;]+/)
      .map(cleanName)
      .filter(function (name) {
        const normalized = normalizeText(name);
        if (!normalized || seen.has(normalized)) return false;
        seen.add(normalized);
        return true;
      });
  }

  function renderBulkPreview() {
    const names = parseBulkNames();
    const existing = new Set(state.people.map(function (person) { return normalizeText(person.name); }));
    const newCount = names.filter(function (name) { return !existing.has(normalizeText(name)); }).length;
    const repeated = names.length - newCount;
    el.bulkPreview.textContent = !names.length
      ? "Nenhum nome identificado."
      : newCount + (newCount === 1 ? " novo nome" : " novos nomes") + (repeated ? " · " + repeated + " já cadastrado(s)" : "") + ".";
  }

  function handleBulkPeople(event) {
    event.preventDefault();
    const existing = new Set(state.people.map(function (person) { return normalizeText(person.name); }));
    const availableSlots = Math.max(0, 200 - state.people.length);
    const names = parseBulkNames().filter(function (name) {
      return !existing.has(normalizeText(name));
    }).slice(0, availableSlots);
    if (!names.length) {
      showToast(availableSlots ? "Não há nomes novos para adicionar." : "O limite de 200 pessoas foi atingido.", true);
      return;
    }
    const role = el.bulkRoleInput.value === "master" ? "master" : "coroinha";
    names.forEach(function (name) {
      state.people.push({
        id: makeId(),
        name: name,
        role: role,
        phone: "",
        recurringAvailability: normalizeRecurringAvailability(),
      });
    });
    saveState();
    renderAll();
    closeDialog(el.bulkPersonDialog);
    showToast(names.length + (names.length === 1 ? " pessoa adicionada." : " pessoas adicionadas."));
  }

  function registerInstallSupport() {
    window.addEventListener("beforeinstallprompt", function (event) {
      event.preventDefault();
      deferredInstallPrompt = event;
      el.installBtn.textContent = "Instalar no celular";
    });
    window.addEventListener("appinstalled", function () {
      deferredInstallPrompt = null;
      el.installBtn.textContent = "Aplicativo instalado";
      el.installBtn.disabled = true;
      showToast("Aplicativo instalado com sucesso.");
    });
    if (window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone) {
      el.installBtn.textContent = "Aplicativo instalado";
      el.installBtn.disabled = true;
    }
    if ("serviceWorker" in navigator && location.protocol !== "file:") {
      window.addEventListener("load", function () {
        navigator.serviceWorker.register("./service-worker.js").catch(function (error) {
          console.warn("Não foi possível ativar o modo offline.", error);
        });
      });
    }
  }

  async function installApp() {
    if (!deferredInstallPrompt) {
      openDialog(el.helpDialog);
      showToast("No iPhone, use Compartilhar › Adicionar à Tela de Início. No Android, abra o menu do navegador.");
      return;
    }
    const promptEvent = deferredInstallPrompt;
    deferredInstallPrompt = null;
    promptEvent.prompt();
    await promptEvent.userChoice;
  }

  function handleMobilePrimaryAction() {
    const period = getCurrentPeriod();
    if (!state.people.length) {
      focusPersonForm();
    } else if (!period.generatedAt) {
      handleGenerateSchedule();
    } else if (analyzeCurrentPeriod().length) {
      document.querySelector("#escala").scrollIntoView({ behavior: "smooth", block: "start" });
      el.alertsBox.focus?.();
    } else {
      openImagePreview();
    }
  }

  function renderMonthOptions() {
    el.monthSelect.innerHTML = MONTH_NAMES.map(function (name, index) {
      return '<option value="' + (index + 1) + '">' + name + "</option>";
    }).join("");
  }

  function changeSelectedPeriod() {
    const month = clamp(Math.round(Number(el.monthSelect.value) || today.getMonth() + 1), 1, 12);
    const year = clamp(Math.round(Number(el.yearInput.value) || today.getFullYear()), 2020, 2100);
    selectedPeriodKey = makePeriodKey(year, month);
    currentScheduleFilter = "all";
    ensurePeriod(selectedPeriodKey);
    saveState();
    syncPeriodControls();
    renderAll();
  }

  function syncPeriodControls() {
    const parts = selectedPeriodKey.split("-").map(Number);
    const period = getCurrentPeriod();
    el.monthSelect.value = String(parts[1]);
    el.yearInput.value = String(parts[0]);
    el.slotsInput.value = String(period.slots);
    el.communityInput.value = state.settings.community;
    el.coordinatorPhoneInput.value = state.settings.coordinatorPhone || "";
    el.celebrationNoteInput.value = period.celebrationNote || "";
    updateDateBounds();
  }

  function updateDateBounds() {
    const dates = getCurrentServiceDates();
    const eligibleDates = getEligibleServiceDates();
    const first = dates[0] || selectedPeriodKey + "-01";
    const last = dates[dates.length - 1] || selectedPeriodKey + "-28";
    [el.fixedDateInput, el.unavailableDateInput].forEach(function (input) {
      input.min = selectedPeriodKey + "-01";
      input.max = selectedPeriodKey + "-" + String(new Date(Number(selectedPeriodKey.slice(0, 4)), Number(selectedPeriodKey.slice(5, 7)), 0).getDate()).padStart(2, "0");
      if (!dateBelongsToPeriod(input.value, selectedPeriodKey)) {
        input.value = first || last;
      }
    });
    el.excludedDateInput.min = selectedPeriodKey + "-01";
    el.excludedDateInput.max = selectedPeriodKey + "-" + String(new Date(Number(selectedPeriodKey.slice(0, 4)), Number(selectedPeriodKey.slice(5, 7)), 0).getDate()).padStart(2, "0");
    if (!dateBelongsToPeriod(el.excludedDateInput.value, selectedPeriodKey)) {
      el.excludedDateInput.value = eligibleDates[0] || dates[0] || "";
    }
  }

  function renderAll() {
    syncPeriodControls();
    renderHero();
    renderSetupDashboard();
    renderPeople();
    renderRecurrenceControls();
    renderPersonSelects();
    renderRules();
    renderSchedule();
    renderHistory();
    renderAppearance();
    renderBackupStatus();
    renderSaveState();
    renderMobileAction();
  }

  function renderSaveState() {
    if (!el.saveStatus) return;
    el.saveStatus.classList.toggle("save-error", !storageHealthy);
    el.saveStatus.innerHTML = '<span class="status-dot" aria-hidden="true"></span> ' + (storageHealthy ? "Salvo neste aparelho" : "Não foi possível salvar");
    el.storageWarning.hidden = storageHealthy;
    el.mobileSaveStatus.classList.toggle("save-error", !storageHealthy);
    el.mobileSaveStatus.classList.toggle("error", !storageHealthy);
    el.mobileSaveStatus.innerHTML = '<i aria-hidden="true"></i> ' + (storageHealthy ? "Dados salvos" : "Falha ao salvar");
  }

  function renderBackupStatus() {
    const rawDate = state.settings.lastBackupAt;
    if (!rawDate) {
      el.backupStatus.textContent = "Última cópia de segurança: nunca.";
      return;
    }
    const date = new Date(rawDate);
    el.backupStatus.textContent = "Última cópia de segurança: " + date.toLocaleString("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }) + ".";
  }

  function renderMobileAction() {
    const period = getCurrentPeriod();
    if (!state.people.length) {
      el.mobileNextStep.textContent = "Próximo: cadastre a equipe";
      el.mobilePrimaryBtn.textContent = "Adicionar equipe";
      return;
    }
    if (!period.generatedAt) {
      el.mobileNextStep.textContent = state.people.length + (state.people.length === 1 ? " pessoa pronta" : " pessoas prontas");
      el.mobilePrimaryBtn.textContent = "Gerar escala";
      return;
    }
    const diagnostics = analyzeCurrentPeriod();
    if (diagnostics.length) {
      el.mobileNextStep.textContent = diagnostics.length + (diagnostics.length === 1 ? " ponto para revisar" : " pontos para revisar");
      el.mobilePrimaryBtn.textContent = "Revisar escala";
      return;
    }
    el.mobileNextStep.textContent = "Escala pronta para enviar";
    el.mobilePrimaryBtn.textContent = "Compartilhar";
  }

  function renderSetupDashboard() {
    const period = getCurrentPeriod();
    const rulesCount = flattenRuleMap(period.fixed).length + flattenRuleMap(period.unavailable).length + Object.keys(period.excludedDates || {}).length;
    const diagnostics = period.generatedAt ? analyzeCurrentPeriod() : [];
    const steps = [
      { icon: "1", label: "Mês", text: periodLabel(selectedPeriodKey), state: "done" },
      { icon: state.people.length ? "✓" : "2", label: "Equipe", text: state.people.length ? state.people.length + (state.people.length === 1 ? " pessoa cadastrada" : " pessoas cadastradas") : "Cadastre quem vai servir", state: state.people.length ? "done" : "current" },
      { icon: rulesCount ? "✓" : "3", label: "Regras", text: rulesCount ? rulesCount + (rulesCount === 1 ? " ajuste registrado" : " ajustes registrados") : "Ausências e exceções são opcionais", state: rulesCount ? "done" : "optional" },
      { icon: period.generatedAt ? (diagnostics.length ? "!" : "✓") : "4", label: "Escala", text: !period.generatedAt ? "Gere quando a equipe estiver pronta" : diagnostics.length ? diagnostics.length + (diagnostics.length === 1 ? " ponto para revisar" : " pontos para revisar") : "Pronta para compartilhar", state: period.generatedAt && !diagnostics.length ? "done" : period.generatedAt ? "warning" : "pending" },
    ];
    el.setupProgress.innerHTML = steps.map(function (step) {
      return '<div class="setup-step ' + step.state + '"><span class="setup-step-icon" aria-hidden="true">' + step.icon + '</span><div><strong>' + step.label + '</strong><small>' + step.text + "</small></div></div>";
    }).join("");
    if (!state.people.length) {
      el.workflowMessage.textContent = "Comece adicionando os nomes da equipe para montar a escala de " + periodLabel(selectedPeriodKey) + ".";
      el.quickActionBtn.textContent = "Cadastrar equipe";
    } else if (!period.generatedAt) {
      el.workflowMessage.textContent = "Sua equipe está pronta. Confira as regras e deixe o sistema equilibrar o mês inteiro.";
      el.quickActionBtn.textContent = "Gerar escala";
    } else if (diagnostics.length) {
      el.workflowMessage.textContent = "A escala foi criada; agora revise os avisos antes de enviar para o grupo.";
      el.quickActionBtn.textContent = "Revisar avisos";
    } else {
      el.workflowMessage.textContent = "Tudo certo para " + periodLabel(selectedPeriodKey) + ". Você já pode compartilhar a escala.";
      el.quickActionBtn.textContent = "Compartilhar escala";
    }
  }

  function renderHero() {
    const parts = selectedPeriodKey.split("-").map(Number);
    const dates = getCurrentServiceDates();
    el.heroMonth.textContent = MONTH_NAMES[parts[1] - 1] + " de " + parts[0];
    el.heroDays.textContent = String(dates.length);
    el.heroPeople.textContent = String(state.people.length);
    const excludedCount = Object.keys(getCurrentPeriod().excludedDates || {}).length;
    el.periodNote.textContent = dates.length + " dias entram na escala de " + MONTH_NAMES[parts[1] - 1].toLowerCase() + ", incluindo todas as segundas-feiras." + (excludedCount ? " " + excludedCount + (excludedCount === 1 ? " data foi retirada manualmente." : " datas foram retiradas manualmente.") : "");
  }

  function renderPeople() {
    const people = sortedPeople();
    const count = people.length;
    el.peopleCountBadge.textContent = count + (count === 1 ? " pessoa" : " pessoas");
    el.peopleEmpty.hidden = count > 0;
    el.peopleList.hidden = count === 0;
    el.peopleList.innerHTML = people.map(function (person) {
      const roleLabel = ROLE_LABELS[person.role];
      return [
        '<article class="person-row" data-person-id="', escapeAttr(person.id), '">',
          '<span class="person-avatar" aria-hidden="true">', escapeHtml(initials(person.name)), "</span>",
          '<div class="person-copy">',
            "<strong>", escapeHtml(person.name), "</strong>",
            '<span class="role-badge ', person.role === "master" ? "" : "coroinha", '">', escapeHtml(roleLabel), "</span>",
            '<small class="person-availability">', escapeHtml(recurringAvailabilityLabel(person)), person.phone ? " · WhatsApp cadastrado" : "", "</small>",
          "</div>",
          '<div class="person-actions">',
            '<button class="icon-button" type="button" data-action="edit-person" aria-label="Editar ', escapeAttr(person.name), '" title="Editar">✎</button>',
            '<button class="icon-button danger" type="button" data-action="remove-person" aria-label="Remover ', escapeAttr(person.name), '" title="Remover">×</button>',
          "</div>",
        "</article>",
      ].join("");
    }).join("");
  }

  function renderPersonSelects() {
    const people = sortedPeople();
    const options = ['<option value="">Selecione uma pessoa</option>'].concat(
      people.map(function (person) {
        return '<option value="' + escapeAttr(person.id) + '">' + escapeHtml(person.name) + "</option>";
      })
    ).join("");
    const fixedValue = el.fixedPersonInput.value;
    const unavailableValue = el.unavailablePersonInput.value;
    el.fixedPersonInput.innerHTML = options;
    el.unavailablePersonInput.innerHTML = options;
    if (people.some(function (person) { return person.id === fixedValue; })) el.fixedPersonInput.value = fixedValue;
    if (people.some(function (person) { return person.id === unavailableValue; })) el.unavailablePersonInput.value = unavailableValue;
    el.fixedPersonInput.disabled = people.length === 0;
    el.unavailablePersonInput.disabled = people.length === 0;
  }

  function renderRules() {
    const period = getCurrentPeriod();
    const fixedRows = flattenRuleMap(period.fixed);
    const unavailableRows = flattenRuleMap(period.unavailable);
    const excludedRows = getExcludedDateRows();
    const total = fixedRows.length + unavailableRows.length + excludedRows.length;
    el.rulesCountBadge.textContent = total === 0 ? "Nenhuma regra" : total + (total === 1 ? " regra" : " regras");
    el.fixedList.innerHTML = renderRuleRows(fixedRows, "fixed");
    el.unavailableList.innerHTML = renderRuleRows(unavailableRows, "unavailable");
    el.excludedList.innerHTML = renderExcludedDateRows(excludedRows);
  }

  function renderRuleRows(rows, type) {
    if (!rows.length) {
      return '<p class="rule-list-empty">Nenhuma regra cadastrada para este mês.</p>';
    }
    return rows.map(function (row) {
      const person = getPerson(row.personId);
      if (!person) return "";
      return [
        '<div class="rule-item">',
          "<div>",
            "<strong>", escapeHtml(person.name), "</strong>",
            '<div class="rule-item-meta">', escapeHtml(Scheduler.formatDate(row.date)), " · ", escapeHtml(Scheduler.getWeekday(row.date)), "</div>",
          "</div>",
          '<button class="icon-button danger" type="button" data-action="remove-rule" data-rule-type="', type, '" data-date="', escapeAttr(row.date), '" data-person-id="', escapeAttr(row.personId), '" aria-label="Remover regra de ', escapeAttr(person.name), ' em ', escapeAttr(Scheduler.formatDate(row.date)), '">×</button>',
        "</div>",
      ].join("");
    }).join("");
  }

  function getExcludedDateRows() {
    const excludedDates = getCurrentPeriod().excludedDates || {};
    return Object.keys(excludedDates).sort().map(function (date) {
      return { date: date, reason: excludedDates[date] };
    });
  }

  function renderExcludedDateRows(rows) {
    if (!rows.length) return '<p class="rule-list-empty">Nenhuma data foi retirada deste mês.</p>';
    return rows.map(function (row) {
      const reason = row.reason ? '<div class="rule-item-meta">' + escapeHtml(row.reason) + "</div>" : "";
      return '<div class="rule-item"><div><strong>' + escapeHtml(Scheduler.formatDate(row.date)) + " · " + escapeHtml(Scheduler.getWeekday(row.date)) + "</strong>" + reason + '</div><button class="icon-button danger" type="button" data-action="remove-excluded-date" data-date="' + escapeAttr(row.date) + '" aria-label="Voltar a incluir ' + escapeAttr(Scheduler.formatDate(row.date)) + '">×</button></div>';
    }).join("");
  }

  function renderSchedule() {
    const period = getCurrentPeriod();
    const hasSchedule = Boolean(period.generatedAt && state.people.length);
    el.scheduleEmpty.hidden = hasSchedule;
    el.scheduleContent.hidden = !hasSchedule;
    el.imageBtn.disabled = !hasSchedule;
    el.printBtn.disabled = !hasSchedule;
    el.clearMonthBtn.disabled = !hasSchedule;
    el.remindersBtn.disabled = !hasSchedule;
    if (!hasSchedule) {
      el.scheduleGrid.innerHTML = "";
      el.calendarGrid.innerHTML = "";
      el.alertsBox.hidden = true;
      el.alertsBox.innerHTML = "";
      el.scheduleMeta.hidden = true;
      el.scheduleHighlights.innerHTML = "";
      return;
    }

    const dates = getCurrentServiceDates();
    const diagnostics = analyzeCurrentPeriod();
    renderDiagnostics(diagnostics);
    renderReadiness(diagnostics);
    renderScheduleHighlights(dates, diagnostics);
    const warningDates = new Set(diagnostics.map(function (item) { return item.date; }).filter(Boolean));
    const vacancyDates = new Set(diagnostics.filter(function (item) { return item.type === "vacancies"; }).map(function (item) { return item.date; }));
    const filteredDates = dates.filter(function (date) {
      if (currentScheduleFilter === "warnings") return warningDates.has(date);
      if (currentScheduleFilter === "vacancies") return vacancyDates.has(date);
      if (currentScheduleFilter === "sundays") return Scheduler.getWeekday(date) === "Domingo";
      if (currentScheduleFilter === "mondays") return Scheduler.getWeekday(date) === "Segunda-feira";
      return true;
    });
    document.querySelectorAll(".filter-button[data-filter]").forEach(function (button) {
      const active = button.dataset.filter === currentScheduleFilter;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    el.scheduleGrid.innerHTML = filteredDates.length ? filteredDates.map(function (date) {
      return renderDayCard(date, warningDates.has(date));
    }).join("") : '<div class="schedule-no-results"><strong>Nenhum dia neste filtro.</strong><p>Escolha “Todos” para ver o mês inteiro.</p></div>';
    renderCalendar(dates, warningDates);
    renderDistribution();
  }

  function renderScheduleHighlights(dates, diagnostics) {
    const period = getCurrentPeriod();
    const assignments = dates.reduce(function (total, date) {
      return total + (period.assignments[date] || []).length;
    }, 0);
    const confirmations = dates.reduce(function (total, date) {
      return total + (period.confirmations?.[date] || []).length;
    }, 0);
    const availableSlots = dates.length * period.slots;
    const excludedCount = Object.keys(period.excludedDates || {}).length;
    const mondayCount = dates.filter(function (date) { return Scheduler.getWeekday(date) === "Segunda-feira"; }).length;
    el.scheduleMeta.hidden = !period.celebrationNote;
    el.scheduleMeta.textContent = period.celebrationNote ? "ℹ " + period.celebrationNote : "";
    el.scheduleHighlights.innerHTML = [
      '<div><strong>' + dates.length + '</strong><span>dias com celebração</span></div>',
      '<div><strong>' + assignments + "/" + availableSlots + '</strong><span>vagas preenchidas</span></div>',
      '<div class="is-confirmation"><strong>' + confirmations + "/" + assignments + '</strong><span>presenças confirmadas</span></div>',
      '<div class="is-monday"><strong>' + mondayCount + '</strong><span>segundas incluídas</span></div>',
      '<div class="' + (diagnostics.length ? "has-issues" : "is-ready") + '"><strong>' + (diagnostics.length || "✓") + '</strong><span>' + (diagnostics.length ? "avisos para revisar" : "sem pendências") + '</span></div>',
    ].join("") + (excludedCount ? '<div><strong>' + excludedCount + '</strong><span>datas sem celebração</span></div>' : "");
  }

  function renderCalendar(dates, warningDates) {
    const period = getCurrentPeriod();
    const parts = selectedPeriodKey.split("-").map(Number);
    const totalDays = new Date(Date.UTC(parts[0], parts[1], 0)).getUTCDate();
    const activeDates = new Set(dates);
    const blankDays = new Array(new Date(Date.UTC(parts[0], parts[1] - 1, 1)).getUTCDay()).fill('<div class="calendar-day calendar-blank" aria-hidden="true"></div>');
    const dayCards = [];
    for (let day = 1; day <= totalDays; day += 1) {
      const date = selectedPeriodKey + "-" + String(day).padStart(2, "0");
      const weekday = Scheduler.getWeekday(date);
      const entries = period.assignments[date] || [];
      const names = entries.map(function (entry) {
        const person = getPerson(entry.personId);
        return person ? '<span>' + escapeHtml(person.name) + "</span>" : "";
      }).join("");
      const excluded = !activeDates.has(date);
      const classNames = [
        "calendar-day",
        weekday === "Domingo" ? "is-sunday" : "",
        weekday === "Segunda-feira" ? "is-monday" : "",
        excluded ? "is-excluded" : "",
        warningDates.has(date) ? "has-warning" : "",
      ].filter(Boolean).join(" ");
      const status = excluded
        ? '<small>Sem celebração</small>'
        : entries.length
          ? '<div class="calendar-people">' + names + "</div>"
          : '<small class="calendar-vacancy">Vaga aberta</small>';
      dayCards.push('<article class="' + classNames + '"><strong>' + day + '</strong><span class="calendar-weekday">' + escapeHtml(weekday.slice(0, 3)) + "</span>" + status + "</article>");
    }
    el.calendarGrid.innerHTML = blankDays.concat(dayCards).join("");
  }

  function renderHistory() {
    const periods = Object.entries(state.periods)
      .filter(function (entry) { return entry[1]?.generatedAt; })
      .sort(function (left, right) { return right[0].localeCompare(left[0]); });
    el.historyMonthsBadge.textContent = periods.length
      ? periods.length + (periods.length === 1 ? " mês gerado" : " meses gerados")
      : "Nenhum mês gerado";
    if (!periods.length) {
      el.historySummary.innerHTML = '<div class="history-empty"><strong>O relatório aparecerá após a primeira escala.</strong><span>Os meses gerados ficam registrados neste aparelho e no backup.</span></div>';
      el.historyReport.innerHTML = "";
      el.historyList.innerHTML = "";
      return;
    }
    const totals = new Map(state.people.map(function (person) { return [person.id, 0]; }));
    let serviceCount = 0;
    const rows = periods.map(function (entry) {
      const key = entry[0];
      const period = entry[1];
      const assignments = Object.values(period.assignments || {});
      const total = assignments.reduce(function (sum, list) { return sum + (Array.isArray(list) ? list.length : 0); }, 0);
      assignments.forEach(function (list) {
        (Array.isArray(list) ? list : []).forEach(function (assignment) {
          totals.set(assignment.personId, (totals.get(assignment.personId) || 0) + 1);
        });
      });
      serviceCount += total;
      return { key: key, total: total, generatedAt: period.generatedAt };
    });
    const ranking = state.people.map(function (person) {
      return { name: person.name, count: totals.get(person.id) || 0 };
    }).sort(function (left, right) {
      return right.count - left.count || left.name.localeCompare(right.name, "pt-BR");
    });
    const leader = ranking[0];
    el.historySummary.innerHTML = [
      '<div><strong>' + periods.length + '</strong><span>meses no histórico</span></div>',
      '<div><strong>' + serviceCount + '</strong><span>serviços registrados</span></div>',
      '<div><strong>' + escapeHtml(leader?.name || "—") + '</strong><span>' + (leader?.count || 0) + ' serviços no total</span></div>',
    ].join("");
    el.historyReport.innerHTML = '<h3>Participação acumulada</h3><div class="history-ranking">' + ranking.map(function (row, index) {
      return '<div><span>' + (index + 1) + '</span><strong>' + escapeHtml(row.name) + '</strong><b>' + row.count + (row.count === 1 ? " vez" : " vezes") + "</b></div>";
    }).join("") + "</div>";
    el.historyList.innerHTML = rows.map(function (row) {
      const generated = new Date(row.generatedAt);
      const dateLabel = Number.isNaN(generated.getTime()) ? "Data não registrada" : generated.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
      return '<article class="history-row"><div><strong>' + escapeHtml(periodLabel(row.key)) + '</strong><span>Gerada em ' + escapeHtml(dateLabel) + '</span></div><b>' + row.total + (row.total === 1 ? " serviço" : " serviços") + "</b></article>";
    }).join("");
  }

  function renderAppearance() {
    const mode = normalizeThemeMode(state.settings.themeMode);
    const palette = normalizePalette(state.settings.palette);
    el.themeModeInput.value = mode;
    el.paletteInput.value = palette;
    const usesDark = mode === "dark" || (mode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.body.dataset.theme = usesDark ? "dark" : "light";
    document.body.dataset.palette = palette;
  }

  function renderReadiness(diagnostics) {
    const ready = diagnostics.length === 0;
    el.readinessCard.classList.toggle("warning", !ready);
    el.readinessIcon.textContent = ready ? "✓" : "!";
    el.readinessTitle.textContent = ready ? "Escala pronta para compartilhar" : "Escala com pontos para revisar";
    el.readinessMessage.textContent = ready
      ? "Todas as vagas estão preenchidas e não há conflitos nas regras."
      : diagnostics.length + (diagnostics.length === 1 ? " ponto precisa" : " pontos precisam") + " da sua atenção antes do envio.";
    el.imageBtn.textContent = ready ? "Compartilhar escala" : "Compartilhar rascunho";
  }

  function renderDayCard(date, hasWarning) {
    const period = getCurrentPeriod();
    const entries = Array.isArray(period.assignments[date]) ? period.assignments[date] : [];
    const unavailable = new Set(period.unavailable[date] || []);
    const assigned = new Set(entries.map(function (entry) { return entry.personId; }));
    const availablePeople = sortedPeople().filter(function (person) {
      return !assigned.has(person.id) && !unavailable.has(person.id) && canPersonServeOnDate(person, date);
    });
    const weekday = Scheduler.getWeekday(date);
    const isSunday = weekday === "Domingo";
    const isMonday = weekday === "Segunda-feira";
    const vacancyCount = Math.max(0, period.slots - entries.length);
    const atCapacity = entries.length >= period.slots;

    const assignmentRows = entries.map(function (entry) {
      const person = getPerson(entry.personId);
      if (!person) return "";
      const roleLine = person.role === "master" ? "<small>Mestre de cerimônia</small>" : "";
      const confirmationLine = (period.confirmations?.[date] || []).includes(person.id) ? '<small class="assignment-confirmed">✓ Confirmado</small>' : "";
      const isFixed = (period.fixed[date] || []).includes(person.id);
      return [
        '<div class="assignment-row ', isFixed ? "is-fixed" : "is-draggable", '" ', isFixed ? "" : 'draggable="true" ', 'data-drag-person-id="', escapeAttr(person.id), '" data-drag-date="', escapeAttr(date), '">',
          isFixed ? "" : '<span class="drag-handle" aria-hidden="true" title="Arraste para outro dia">⠿</span>',
          '<div class="assignment-person"><strong>', escapeHtml(person.name), "</strong>", roleLine, confirmationLine, "</div>",
          '<span class="source-badge ', escapeAttr(entry.source), '">', escapeHtml(SOURCE_LABELS[entry.source] || "Escalado"), "</span>",
          '<button class="assignment-remove" type="button" data-action="remove-assignment" data-date="', escapeAttr(date), '" data-person-id="', escapeAttr(person.id), '" aria-label="Retirar ', escapeAttr(person.name), ' de ', escapeAttr(Scheduler.formatDate(date)), '">×</button>',
        "</div>",
      ].join("");
    }).join("");

    const vacancyRow = vacancyCount > 0
      ? '<div class="vacancy-row">' + vacancyCount + (vacancyCount === 1 ? " vaga aberta" : " vagas abertas") + "</div>"
      : "";
    const options = ['<option value="">Adicionar pessoa...</option>'].concat(
      availablePeople.map(function (person) {
        return '<option value="' + escapeAttr(person.id) + '">' + escapeHtml(person.name) + "</option>";
      })
    ).join("");

    return [
      '<article class="day-card ', isSunday ? "sunday is-sunday " : "", isMonday ? "monday is-monday " : "", hasWarning ? "has-warning " : "", vacancyCount ? "has-vacancy" : "", '" data-date="', escapeAttr(date), '">',
        '<header class="day-card-header">',
          '<h3 class="day-date">', escapeHtml(Scheduler.formatDate(date)), "</h3>",
          '<span class="day-weekday">', escapeHtml(weekday), "</span>",
        "</header>",
        '<div class="day-card-body">',
          '<div class="assignment-list">', assignmentRows, vacancyRow, "</div>",
          '<div class="day-add-form">',
            '<select aria-label="Pessoa para adicionar em ', escapeAttr(Scheduler.formatDate(date)), '" data-add-select="', escapeAttr(date), '" ', availablePeople.length === 0 || atCapacity ? "disabled" : "", ">", options, "</select>",
            '<button class="button button-secondary" type="button" data-action="add-assignment" data-date="', escapeAttr(date), '" ', availablePeople.length === 0 || atCapacity ? "disabled" : "", ">Adicionar</button>",
          "</div>",
        "</div>",
      "</article>",
    ].join("");
  }

  function renderDiagnostics(diagnostics) {
    if (!diagnostics.length) {
      el.alertsBox.hidden = true;
      el.alertsBox.innerHTML = "";
      return;
    }
    el.alertsBox.hidden = false;
    el.alertsBox.innerHTML = diagnostics.slice(0, 10).map(function (item) {
      const dateText = item.date ? Scheduler.formatDate(item.date) + ": " : "";
      const errorClass = item.type === "constraintConflict" || item.type === "overCapacity" ? " error" : "";
      return '<div class="alert-item' + errorClass + '"><span class="alert-mark">!</span><span><strong>' + escapeHtml(dateText) + "</strong>" + escapeHtml(item.message) + "</span></div>";
    }).join("") + (diagnostics.length > 10 ? '<div class="alert-item"><span class="alert-mark">+</span><span>Há mais ' + (diagnostics.length - 10) + " aviso(s) neste mês.</span></div>" : "");
  }

  function renderDistribution() {
    const period = getCurrentPeriod();
    const summary = Scheduler.summarize(period.assignments, state.people);
    const max = Math.max(1, ...summary.map(function (row) { return row.count; }));
    const values = summary.map(function (row) { return row.count; });
    const minCount = values.length ? Math.min(...values) : 0;
    const maxCount = values.length ? Math.max(...values) : 0;
    const spread = maxCount - minCount;
    const balanced = spread <= 1;
    el.balanceBadge.textContent = balanced ? "Equilibrada" : "Revisar";
    el.balanceBadge.classList.toggle("warning", !balanced);
    el.distributionList.innerHTML = summary.map(function (row) {
      const width = Math.max(row.count ? 8 : 0, Math.round((row.count / max) * 100));
      return [
        '<div class="distribution-row">',
          "<strong>", escapeHtml(row.name), "</strong>",
          "<span>", row.count, "</span>",
          '<div class="distribution-bar" role="progressbar" aria-label="', escapeAttr(row.name), ': ', row.count, ' serviços" aria-valuemin="0" aria-valuemax="', max, '" aria-valuenow="', row.count, '"><i style="width:', width, '%"></i></div>',
        "</div>",
      ].join("");
    }).join("");
    el.distributionNote.textContent = balanced
      ? "A diferença entre as pessoas é de no máximo um serviço."
      : "Algumas regras fixas ou ajustes manuais deixaram a distribuição menos uniforme.";
  }

  function analyzeCurrentPeriod() {
    const period = getCurrentPeriod();
    const diagnostics = [];
    getCurrentServiceDates().forEach(function (date) {
      const entries = Array.isArray(period.assignments[date]) ? period.assignments[date] : [];
      const ids = entries.map(function (entry) { return entry.personId; });
      const unavailable = new Set(period.unavailable[date] || []);
      const fixed = period.fixed[date] || [];
      const duplicateCount = ids.length - new Set(ids).size;
      if (duplicateCount > 0) {
        diagnostics.push({ type: "duplicate", date: date, message: "Existe uma pessoa repetida neste dia." });
      }
      fixed.forEach(function (id) {
        const person = getPerson(id);
        if (unavailable.has(id)) {
          diagnostics.push({
            type: "constraintConflict",
            date: date,
            personId: id,
            message: (person ? person.name : "Uma pessoa") + " está marcada como obrigatória e indisponível.",
          });
        }
        if (!ids.includes(id)) {
          diagnostics.push({
            type: "missingFixed",
            date: date,
            personId: id,
            message: (person ? person.name : "Uma pessoa obrigatória") + " ainda não aparece na escala.",
          });
        }
      });
      ids.forEach(function (id) {
        const person = getPerson(id);
        if (unavailable.has(id)) {
          diagnostics.push({
            type: "constraintConflict",
            date: date,
            personId: id,
            message: (person ? person.name : "Uma pessoa") + " está escalada mesmo estando indisponível.",
          });
        }
        if (person && !canPersonServeOnDate(person, date)) {
          diagnostics.push({
            type: "recurringConflict",
            date: date,
            personId: id,
            message: person.name + " está escalado(a) fora da disponibilidade recorrente.",
          });
        }
      });
      if (entries.length < period.slots) {
        diagnostics.push({
          type: "vacancies",
          date: date,
          amount: period.slots - entries.length,
          message: (period.slots - entries.length) + (period.slots - entries.length === 1 ? " vaga não preenchida." : " vagas não preenchidas."),
        });
      }
      if (entries.length > period.slots) {
        diagnostics.push({
          type: "overCapacity",
          date: date,
          amount: entries.length - period.slots,
          message: (entries.length - period.slots) + (entries.length - period.slots === 1 ? " pessoa acima do limite." : " pessoas acima do limite."),
        });
      }
    });
    return dedupeDiagnostics(diagnostics);
  }

  function handleAddPerson(event) {
    event.preventDefault();
    const name = cleanName(el.personNameInput.value);
    const role = el.personRoleInput.value === "master" ? "master" : "coroinha";
    const phone = cleanPhone(el.personPhoneInput.value);
    const recurringAvailability = readRecurrencePicker(el.personRecurrenceMode, el.personWeekdays);
    if (!name) {
      showToast("Digite o nome da pessoa.", true);
      el.personNameInput.focus();
      return;
    }
    if (recurringAvailability.mode === "only" && !recurringAvailability.weekdays.length) {
      showToast("Escolha ao menos um dia para a disponibilidade recorrente.", true);
      return;
    }
    if (state.people.some(function (person) { return normalizeText(person.name) === normalizeText(name); })) {
      showToast("Esse nome já está cadastrado.", true);
      el.personNameInput.focus();
      return;
    }
    state.people.push({
      id: makeId(),
      name: name,
      role: role,
      phone: phone,
      recurringAvailability: recurringAvailability,
    });
    el.personForm.reset();
    el.personRoleInput.value = "coroinha";
    el.personRecurrenceMode.value = "all";
    syncRecurrencePicker(el.personRecurrenceMode, el.personWeekdays);
    saveState();
    renderAll();
    showToast(name + " foi adicionado(a) à equipe.");
    el.personNameInput.focus();
  }

  async function handlePeopleListClick(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const row = button.closest("[data-person-id]");
    const id = row?.dataset.personId;
    const person = getPerson(id);
    if (!person) return;
    if (button.dataset.action === "edit-person") {
      el.editPersonId.value = person.id;
      el.editPersonName.value = person.name;
      el.editPersonRole.value = person.role;
      el.editPersonPhone.value = person.phone || "";
      writeRecurrencePicker(el.editPersonRecurrenceMode, el.editPersonWeekdays, person.recurringAvailability);
      openDialog(el.personDialog);
      requestAnimationFrame(function () { el.editPersonName.focus(); });
      return;
    }
    if (button.dataset.action === "remove-person") {
      const confirmed = await confirmAction({
        title: "Remover " + person.name + "?",
        message: "O nome também será retirado das regras e escalas salvas de todos os meses.",
        acceptLabel: "Remover pessoa",
      });
      if (!confirmed) return;
      removePersonEverywhere(person.id);
      saveState();
      renderAll();
      showToast(person.name + " foi removido(a).");
    }
  }

  function handleEditPerson(event) {
    event.preventDefault();
    const id = el.editPersonId.value;
    const person = getPerson(id);
    if (!person) return;
    const name = cleanName(el.editPersonName.value);
    if (!name) {
      showToast("Digite o nome da pessoa.", true);
      return;
    }
    const recurringAvailability = readRecurrencePicker(el.editPersonRecurrenceMode, el.editPersonWeekdays);
    if (recurringAvailability.mode === "only" && !recurringAvailability.weekdays.length) {
      showToast("Escolha ao menos um dia para a disponibilidade recorrente.", true);
      return;
    }
    if (state.people.some(function (other) {
      return other.id !== id && normalizeText(other.name) === normalizeText(name);
    })) {
      showToast("Já existe outra pessoa com esse nome.", true);
      return;
    }
    person.name = name;
    person.role = el.editPersonRole.value === "master" ? "master" : "coroinha";
    person.phone = cleanPhone(el.editPersonPhone.value);
    person.recurringAvailability = recurringAvailability;
    saveState();
    renderAll();
    closeDialog(el.personDialog);
    showToast("Cadastro atualizado.");
  }

  function removePersonEverywhere(personId) {
    state.people = state.people.filter(function (person) { return person.id !== personId; });
    Object.values(state.periods).forEach(function (period) {
      [period.fixed, period.unavailable].forEach(function (map) {
        Object.keys(map).forEach(function (date) {
          map[date] = map[date].filter(function (id) { return id !== personId; });
          if (!map[date].length) delete map[date];
        });
      });
      Object.keys(period.overrides).forEach(function (date) {
        period.overrides[date].include = period.overrides[date].include.filter(function (id) { return id !== personId; });
        period.overrides[date].exclude = period.overrides[date].exclude.filter(function (id) { return id !== personId; });
        cleanupOverride(period, date);
      });
      Object.keys(period.assignments).forEach(function (date) {
        period.assignments[date] = period.assignments[date].filter(function (entry) {
          return entry.personId !== personId;
        });
      });
      Object.keys(period.confirmations || {}).forEach(function (date) {
        period.confirmations[date] = period.confirmations[date].filter(function (id) { return id !== personId; });
        if (!period.confirmations[date].length) delete period.confirmations[date];
      });
    });
  }

  function addRule(type) {
    const period = getCurrentPeriod();
    const isFixed = type === "fixed";
    const dateInput = isFixed ? el.fixedDateInput : el.unavailableDateInput;
    const personInput = isFixed ? el.fixedPersonInput : el.unavailablePersonInput;
    const date = dateInput.value;
    const personId = personInput.value;
    const person = getPerson(personId);
    if (!person) {
      showToast("Selecione uma pessoa.", true);
      personInput.focus();
      return;
    }
    if (!validServiceDate(date)) {
      showToast("Escolha uma data válida deste mês.", true);
      dateInput.focus();
      return;
    }
    const oppositeMap = isFixed ? period.unavailable : period.fixed;
    if ((oppositeMap[date] || []).includes(personId)) {
      showToast(
        person.name + (isFixed ? " está indisponível nessa data. Remova a ausência primeiro." : " está obrigatório nessa data. Remova a obrigação primeiro."),
        true
      );
      return;
    }
    const map = isFixed ? period.fixed : period.unavailable;
    if ((map[date] || []).includes(personId)) {
      showToast("Essa regra já foi cadastrada.", true);
      return;
    }
    addUnique(map, date, personId);
    const override = ensureOverride(period, date);
    if (isFixed) {
      override.exclude = override.exclude.filter(function (id) { return id !== personId; });
      if (period.generatedAt) {
        const entries = period.assignments[date] || (period.assignments[date] = []);
        const existing = entries.find(function (entry) { return entry.personId === personId; });
        if (existing) existing.source = "fixed";
        else entries.push({ personId: personId, source: "fixed" });
      }
    } else {
      override.include = override.include.filter(function (id) { return id !== personId; });
      if (period.assignments[date]) {
        period.assignments[date] = period.assignments[date].filter(function (entry) {
          return entry.personId !== personId;
        });
      }
    }
    cleanupOverride(period, date);
    personInput.value = "";
    saveState();
    renderAll();
    showToast(isFixed ? "Obrigação adicionada." : "Ausência registrada.");
  }

  function handleExcludedDate(event) {
    event.preventDefault();
    const period = getCurrentPeriod();
    const date = el.excludedDateInput.value;
    if (!validEligibleServiceDate(date)) {
      showToast("Escolha uma data válida deste mês.", true);
      el.excludedDateInput.focus();
      return;
    }
    if (period.excludedDates[date] !== undefined) {
      showToast("Essa data já está fora da escala.", true);
      return;
    }
    period.excludedDates[date] = cleanExclusionReason(el.excludedReasonInput.value);
    delete period.confirmations[date];
    el.excludedReasonInput.value = "";
    saveState();
    renderAll();
    showToast(Scheduler.formatDate(date) + " foi retirado da escala.");
  }

  function handleExcludedDateRemoval(event) {
    const button = event.target.closest('button[data-action="remove-excluded-date"]');
    if (!button) return;
    const date = button.dataset.date;
    const period = getCurrentPeriod();
    if (!period.excludedDates || period.excludedDates[date] === undefined) return;
    delete period.excludedDates[date];
    saveState();
    renderAll();
    showToast(Scheduler.formatDate(date) + " voltou para a escala.");
  }

  function handleRuleRemoval(event) {
    const button = event.target.closest('button[data-action="remove-rule"]');
    if (!button) return;
    const period = getCurrentPeriod();
    const type = button.dataset.ruleType;
    const date = button.dataset.date;
    const personId = button.dataset.personId;
    const map = type === "fixed" ? period.fixed : period.unavailable;
    if (!map[date]) return;
    map[date] = map[date].filter(function (id) { return id !== personId; });
    if (!map[date].length) delete map[date];
    if (type === "fixed") {
      const entry = (period.assignments[date] || []).find(function (item) {
        return item.personId === personId;
      });
      if (entry) {
        entry.source = "manual";
        const override = ensureOverride(period, date);
        addArrayUnique(override.include, personId);
        override.exclude = override.exclude.filter(function (id) { return id !== personId; });
      }
    }
    saveState();
    renderAll();
    showToast("Regra removida. A escala atual foi preservada.");
  }

  async function handleGenerateSchedule() {
    if (!state.people.length) {
      showToast("Cadastre pelo menos uma pessoa antes de gerar a escala.", true);
      document.querySelector("#equipe").scrollIntoView({ behavior: "smooth", block: "start" });
      el.personNameInput.focus();
      return;
    }
    const period = getCurrentPeriod();
    if (period.generatedAt) {
      const confirmed = await confirmAction({
        title: "Gerar novamente este mês?",
        message: "As escolhas automáticas serão refeitas. Obrigações, ausências e ajustes manuais serão mantidos.",
        acceptLabel: "Gerar novamente",
      });
      if (!confirmed) return;
    }
    const result = Scheduler.generatePeriod({
      periodKey: selectedPeriodKey,
      people: state.people,
      period: period,
      seed: Scheduler.hashString(selectedPeriodKey),
    });
    period.assignments = result.assignments;
    period.confirmations = {};
    period.generatedAt = new Date().toISOString();
    currentScheduleFilter = "all";
    saveState();
    renderAll();
    const issueCount = analyzeCurrentPeriod().length;
    showToast(issueCount
      ? "Escala gerada com " + issueCount + (issueCount === 1 ? " ponto para revisar." : " pontos para revisar.")
      : "Escala gerada e pronta para compartilhar.");
    document.querySelector("#escala").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function handleClearMonth() {
    const confirmed = await confirmAction({
      title: "Limpar a escala deste mês?",
      message: "A escala e os ajustes manuais serão apagados. Obrigações e ausências continuarão salvas.",
      acceptLabel: "Limpar este mês",
    });
    if (!confirmed) return;
    const period = getCurrentPeriod();
    period.assignments = {};
    period.overrides = {};
    period.confirmations = {};
    period.generatedAt = null;
    saveState();
    renderAll();
    showToast("A escala de " + periodLabel(selectedPeriodKey) + " foi limpa.");
  }

  async function handleScheduleClick(event) {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    const date = button.dataset.date;
    const period = getCurrentPeriod();
    if (action === "add-assignment") {
      const card = button.closest(".day-card");
      const select = card?.querySelector("select[data-add-select]");
      const personId = select?.value;
      const person = getPerson(personId);
      if (!person) {
        showToast("Selecione uma pessoa para adicionar.", true);
        select?.focus();
        return;
      }
      if (!canPersonServeOnDate(person, date)) {
        showToast(person.name + " não está disponível nesse dia da semana.", true);
        return;
      }
      const entries = period.assignments[date] || (period.assignments[date] = []);
      if (entries.length >= period.slots) {
        showToast("Retire uma pessoa antes de fazer a substituição.", true);
        return;
      }
      if (entries.some(function (entry) { return entry.personId === personId; })) return;
      entries.push({ personId: personId, source: "manual" });
      const override = ensureOverride(period, date);
      addArrayUnique(override.include, personId);
      override.exclude = override.exclude.filter(function (id) { return id !== personId; });
      cleanupOverride(period, date);
      saveState();
      renderAll();
      showToast(person.name + " foi adicionado(a) em " + Scheduler.formatDate(date) + ".");
      return;
    }

    if (action === "remove-assignment") {
      const personId = button.dataset.personId;
      const person = getPerson(personId);
      if (!person) return;
      const isFixed = (period.fixed[date] || []).includes(personId);
      if (isFixed) {
        const confirmed = await confirmAction({
          title: "Retirar uma pessoa obrigatória?",
          message: person.name + " está marcado(a) como obrigatório(a) neste dia. A regra também será removida.",
          acceptLabel: "Retirar e remover regra",
        });
        if (!confirmed) return;
        period.fixed[date] = period.fixed[date].filter(function (id) { return id !== personId; });
        if (!period.fixed[date].length) delete period.fixed[date];
      }
      period.assignments[date] = (period.assignments[date] || []).filter(function (entry) {
        return entry.personId !== personId;
      });
      removeConfirmation(period, date, personId);
      const override = ensureOverride(period, date);
      override.include = override.include.filter(function (id) { return id !== personId; });
      addArrayUnique(override.exclude, personId);
      cleanupOverride(period, date);
      saveState();
      renderAll();
      showToast(person.name + " foi retirado(a) de " + Scheduler.formatDate(date) + ".");
    }
  }

  function handleAssignmentDragStart(event) {
    const row = event.target.closest(".assignment-row.is-draggable");
    if (!row) return;
    const personId = row.dataset.dragPersonId;
    const fromDate = row.dataset.dragDate;
    if (!personId || !fromDate) return;
    draggedAssignment = { personId: personId, fromDate: fromDate };
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", personId);
    requestAnimationFrame(function () { row.classList.add("is-dragging"); });
  }

  function handleAssignmentDragOver(event) {
    if (!draggedAssignment) return;
    const card = event.target.closest(".day-card[data-date]");
    if (!card || card.dataset.date === draggedAssignment.fromDate) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    document.querySelectorAll(".day-card.is-drop-target").forEach(function (item) {
      item.classList.toggle("is-drop-target", item === card);
    });
    card.classList.add("is-drop-target");
  }

  function handleAssignmentDragLeave(event) {
    const card = event.target.closest(".day-card[data-date]");
    if (card && !card.contains(event.relatedTarget)) card.classList.remove("is-drop-target");
  }

  function handleAssignmentDrop(event) {
    if (!draggedAssignment) return;
    const card = event.target.closest(".day-card[data-date]");
    const targetDate = card?.dataset.date;
    event.preventDefault();
    if (targetDate) moveDraggedAssignment(targetDate);
    else clearDragState();
  }

  function clearDragState() {
    draggedAssignment = null;
    document.querySelectorAll(".assignment-row.is-dragging, .day-card.is-drop-target").forEach(function (item) {
      item.classList.remove("is-dragging", "is-drop-target");
    });
  }

  function moveDraggedAssignment(targetDate) {
    const drag = draggedAssignment;
    clearDragState();
    if (!drag || drag.fromDate === targetDate) return;
    const period = getCurrentPeriod();
    const person = getPerson(drag.personId);
    const sourceEntries = period.assignments[drag.fromDate] || [];
    const entry = sourceEntries.find(function (item) { return item.personId === drag.personId; });
    if (!person || !entry) return;
    if ((period.fixed[drag.fromDate] || []).includes(person.id)) {
      showToast("Pessoas obrigatórias não podem ser arrastadas. Remova a obrigação primeiro.", true);
      return;
    }
    if (!validServiceDate(targetDate) || (period.unavailable[targetDate] || []).includes(person.id)) {
      showToast(person.name + " não pode servir na data escolhida.", true);
      return;
    }
    if (!canPersonServeOnDate(person, targetDate)) {
      showToast(person.name + " não está disponível nesse dia da semana.", true);
      return;
    }
    const targetEntries = period.assignments[targetDate] || (period.assignments[targetDate] = []);
    if (targetEntries.some(function (item) { return item.personId === person.id; })) {
      showToast(person.name + " já está escalado(a) nesse dia.", true);
      return;
    }
    if (targetEntries.length >= period.slots) {
      showToast("Esse dia já está completo. Escolha um dia com vaga.", true);
      return;
    }
    period.assignments[drag.fromDate] = sourceEntries.filter(function (item) { return item.personId !== person.id; });
    removeConfirmation(period, drag.fromDate, person.id);
    targetEntries.push({ personId: person.id, source: "manual" });
    const sourceOverride = ensureOverride(period, drag.fromDate);
    sourceOverride.include = sourceOverride.include.filter(function (id) { return id !== person.id; });
    addArrayUnique(sourceOverride.exclude, person.id);
    cleanupOverride(period, drag.fromDate);
    const targetOverride = ensureOverride(period, targetDate);
    addArrayUnique(targetOverride.include, person.id);
    targetOverride.exclude = targetOverride.exclude.filter(function (id) { return id !== person.id; });
    cleanupOverride(period, targetDate);
    saveState();
    renderAll();
    showToast(person.name + " foi movido(a) para " + Scheduler.formatDate(targetDate) + ".");
  }

  async function openImagePreview() {
    if (!getCurrentPeriod().generatedAt || !state.people.length) return;
    const diagnostics = analyzeCurrentPeriod();
    imageDraftMode = diagnostics.length > 0;
    if (imageDraftMode) {
      const confirmed = await confirmAction({
        title: "Compartilhar como rascunho?",
        message: "A escala ainda tem " + diagnostics.length + (diagnostics.length === 1 ? " ponto para revisar. A imagem" : " pontos para revisar. As imagens") + " terá a marca RASCUNHO.",
        acceptLabel: "Gerar rascunho",
      });
      if (!confirmed) return;
    }
    openDialog(el.imageDialog);
    await refreshImagePreview();
  }

  function closeImagePreview() {
    closeDialog(el.imageDialog);
  }

  function openReminderDialog() {
    renderReminderList();
    openDialog(el.reminderDialog);
  }

  function renderReminderList() {
    const period = getCurrentPeriod();
    const rows = getCurrentServiceDates().flatMap(function (date) {
      return (period.assignments[date] || []).map(function (entry) {
        const person = getPerson(entry.personId);
        return person && person.phone ? { date: date, person: person } : null;
      }).filter(Boolean);
    });
    const peopleWithoutPhone = state.people.filter(function (person) { return !person.phone; }).length;
    const coordinatorPhone = cleanPhone(state.settings.coordinatorPhone);
    el.reminderHelp.textContent = rows.length
      ? coordinatorPhone
        ? "Cada mensagem inclui um link para o coroinha confirmar presença diretamente com o coordenador."
        : "Cadastre o WhatsApp do coordenador para incluir o link de confirmação nas mensagens."
      : "Cadastre o WhatsApp de cada pessoa, com DDI e DDD, para criar lembretes.";
    el.reminderList.innerHTML = rows.length ? rows.map(function (row) {
      const message = buildReminderMessage(row.person, row.date);
      const href = "https://wa.me/" + row.person.phone + "?text=" + encodeURIComponent(message);
      const confirmed = (period.confirmations[row.date] || []).includes(row.person.id);
      return [
        '<article class="reminder-row ', confirmed ? "is-confirmed" : "", '">',
          '<div><strong>', escapeHtml(row.person.name), "</strong>",
          '<span>', escapeHtml(Scheduler.formatDate(row.date)), " · ", escapeHtml(Scheduler.getWeekday(row.date)), "</span>",
          '<small class="confirmation-status">', confirmed ? "✓ Confirmado" : "• Aguardando confirmação", "</small></div>",
          '<div class="reminder-actions"><a class="button button-primary" href="', escapeAttr(href), '" target="_blank" rel="noopener">Enviar lembrete</a>',
          '<button class="button button-quiet" type="button" data-action="toggle-confirmation" data-date="', escapeAttr(row.date), '" data-person-id="', escapeAttr(row.person.id), '">', confirmed ? "Desmarcar" : "Marcar confirmado", "</button></div>",
        "</article>",
      ].join("");
    }).join("") : '<div class="history-empty"><strong>Nenhum lembrete disponível.</strong><span>Edite os cadastros e informe os números de WhatsApp.</span></div>';
    if (peopleWithoutPhone && rows.length) {
      el.reminderHelp.textContent += " " + peopleWithoutPhone + (peopleWithoutPhone === 1 ? " pessoa ainda está sem número." : " pessoas ainda estão sem número.");
    }
  }

  function buildReminderMessage(person, date) {
    const note = getCurrentPeriod().celebrationNote ? " " + getCurrentPeriod().celebrationNote + "." : "";
    const confirmationText = "Olá! Eu, " + person.name + ", confirmo minha presença na escala de " + Scheduler.formatDate(date) + " (" + Scheduler.getWeekday(date) + ").";
    const coordinatorPhone = cleanPhone(state.settings.coordinatorPhone);
    const confirmationLink = coordinatorPhone
      ? " https://wa.me/" + coordinatorPhone + "?text=" + encodeURIComponent(confirmationText)
      : "";
    return "Olá, " + person.name + "! Você está escalado(a) para servir em " + Scheduler.formatDate(date) + " (" + Scheduler.getWeekday(date) + ") na " + state.settings.community + "." + note + (confirmationLink ? " Para confirmar sua presença, toque neste link:" + confirmationLink : " Responda a esta mensagem com: CONFIRMO PRESENÇA.");
  }

  function handleReminderListClick(event) {
    const button = event.target.closest('button[data-action="toggle-confirmation"]');
    if (!button) return;
    const date = button.dataset.date;
    const personId = button.dataset.personId;
    const period = getCurrentPeriod();
    if (!date || !personId || !(period.assignments[date] || []).some(function (entry) { return entry.personId === personId; })) return;
    const confirmations = period.confirmations[date] || (period.confirmations[date] = []);
    const wasConfirmed = confirmations.includes(personId);
    period.confirmations[date] = wasConfirmed
      ? confirmations.filter(function (id) { return id !== personId; })
      : confirmations.concat(personId);
    if (!period.confirmations[date].length) delete period.confirmations[date];
    saveState();
    renderReminderList();
    renderSchedule();
    const person = getPerson(personId);
    showToast(person?.name + (wasConfirmed ? " voltou a ficar aguardando confirmação." : " confirmou presença."));
  }

  async function refreshImagePreview() {
    el.imagePreview.innerHTML = '<div class="empty-state"><strong>Preparando a imagem...</strong><p>Isso pode levar alguns segundos em celulares mais antigos.</p></div>';
    el.downloadImageBtn.disabled = true;
    el.shareImageBtn.disabled = true;
    clearImageUrls();
    const token = imageGenerationToken;
    try {
      const groups = buildImageGroups(el.imageFormatSelect.value);
      const blobs = [];
      for (let index = 0; index < groups.length; index += 1) {
        await nextPaint();
        if (token !== imageGenerationToken || !el.imageDialog.open) return;
        const canvas = drawScheduleCanvas(groups[index], index + 1, groups.length, getCurrentPeriod());
        try {
          blobs.push(await canvasToBlob(canvas));
        } finally {
          canvas.width = 1;
          canvas.height = 1;
        }
      }
      if (token !== imageGenerationToken || !el.imageDialog.open) return;
      latestImageBlobs = blobs;
      latestImageUrls = latestImageBlobs.map(function (blob) { return URL.createObjectURL(blob); });
      el.imagePreview.innerHTML = latestImageUrls.map(function (url, index) {
        const alt = latestImageUrls.length > 1 ? "Prévia da escala, parte " + (index + 1) : "Prévia completa da escala";
        return [
          '<div class="image-page">',
            '<img src="', escapeAttr(url), '" alt="', escapeAttr(alt), '">',
            '<div class="image-page-actions">',
              '<button class="button button-secondary" type="button" data-image-action="download" data-image-index="', index, '">Baixar ', latestImageUrls.length > 1 ? "parte " + (index + 1) : "imagem", '</button>',
              '<button class="button button-quiet" type="button" data-image-action="share" data-image-index="', index, '">Compartilhar esta</button>',
            '</div>',
          '</div>',
        ].join("");
      }).join("");
      el.downloadImageBtn.disabled = false;
      el.shareImageBtn.disabled = false;
      el.downloadImageBtn.textContent = latestImageBlobs.length > 1 ? "Como baixar as duas" : "Baixar imagem";
      el.imageHelp.textContent = latestImageBlobs.length > 1
        ? "Baixe ou compartilhe cada parte pelos botões abaixo."
        : (imageDraftMode ? "Rascunho identificado, pronto para revisão." : "Imagem pronta para baixar ou enviar.");
    } catch (error) {
      if (token !== imageGenerationToken) return;
      console.error(error);
      el.imagePreview.innerHTML = '<div class="empty-state"><strong>Não foi possível gerar a imagem</strong><p>Tente o formato em duas partes.</p></div>';
      showToast("Não foi possível gerar a imagem. Tente em duas partes.", true);
    }
  }

  function buildImageGroups(format) {
    const dates = getCurrentServiceDates();
    const groups = format === "split" && dates.length > 1
      ? [dates.slice(0, Math.ceil(dates.length / 2)), dates.slice(Math.ceil(dates.length / 2))]
      : [dates];
    return groups.filter(function (group) { return group.length; });
  }

  function nextPaint() {
    return new Promise(function (resolve) { requestAnimationFrame(function () { resolve(); }); });
  }

  function drawScheduleCanvas(dates, page, totalPages, period) {
    const width = 1200;
    const margin = 60;
    const gap = 22;
    const cardWidth = (width - margin * 2 - gap) / 2;
    const maxNames = Math.max(period.slots, ...dates.map(function (date) {
      return (period.assignments[date] || []).length;
    }));
    const cardHeight = Math.max(170, 100 + maxNames * 44);
    const celebrationNote = cleanCelebrationNote(period.celebrationNote);
    const noteOffset = celebrationNote ? 32 : 0;
    const headerHeight = (imageDraftMode ? (totalPages > 1 ? 302 : 278) : (totalPages > 1 ? 270 : 245)) + noteOffset;
    const rows = Math.ceil(dates.length / 2);
    const height = headerHeight + rows * (cardHeight + 18) + 62;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas indisponível.");

    ctx.fillStyle = "#fcfaf4";
    ctx.fillRect(0, 0, width, height);
    if (imageDraftMode) {
      ctx.save();
      ctx.translate(width / 2, height / 2);
      ctx.rotate(-Math.PI / 7);
      ctx.globalAlpha = 0.055;
      ctx.fillStyle = "#a52323";
      ctx.font = "900 142px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("RASCUNHO", 0, 0);
      ctx.restore();
    }
    ctx.strokeStyle = "rgba(183, 121, 31, 0.09)";
    ctx.lineWidth = 1;
    for (let y = 28; y < height; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "#082f49";
    ctx.font = "700 62px Georgia, serif";
    ctx.fillText("ESCALA", width / 2, 82);
    ctx.fillStyle = "#b7791f";
    ctx.font = "700 48px Georgia, serif";
    ctx.fillText("DOS COROINHAS", width / 2, 137);

    ctx.strokeStyle = "#c28a24";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(margin, 161);
    ctx.lineTo(width / 2 - 40, 161);
    ctx.moveTo(width / 2 + 40, 161);
    ctx.lineTo(width - margin, 161);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(width / 2, 161, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#0b3e61";
    ctx.font = "700 23px Arial, sans-serif";
    const subtitle = periodLabel(selectedPeriodKey) + " · " + (state.settings.community || "Comunidade");
    ctx.fillText(fitCanvasText(ctx, subtitle, width - margin * 2), width / 2, 201);
    if (celebrationNote) {
      ctx.fillStyle = "#476274";
      ctx.font = "700 16px Arial, sans-serif";
      ctx.fillText(fitCanvasText(ctx, celebrationNote, width - margin * 2), width / 2, 229);
    }
    if (totalPages > 1) {
      ctx.fillStyle = "#637181";
      ctx.font = "700 17px Arial, sans-serif";
      ctx.fillText("PARTE " + page + " DE " + totalPages, width / 2, 232 + noteOffset);
    }
    if (imageDraftMode) {
      const draftY = (totalPages > 1 ? 262 : 230) + noteOffset;
      roundRect(ctx, width / 2 - 216, draftY - 23, 432, 36, 18);
      ctx.fillStyle = "#fff0ed";
      ctx.fill();
      ctx.strokeStyle = "#c94b3c";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#8e261d";
      ctx.font = "800 16px Arial, sans-serif";
      ctx.fillText("RASCUNHO · REVISAR ANTES DE ENVIAR", width / 2, draftY + 1);
    }

    dates.forEach(function (date, index) {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = margin + col * (cardWidth + gap);
      const y = headerHeight + row * (cardHeight + 18);
      const weekday = Scheduler.getWeekday(date);
      const entries = period.assignments[date] || [];

      roundRect(ctx, x, y, cardWidth, cardHeight, 16);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.strokeStyle = "#d7dfe2";
      ctx.lineWidth = 2;
      ctx.stroke();

      roundTopRect(ctx, x, y, cardWidth, 48, 16);
      ctx.fillStyle = "#0b3e61";
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 24px Arial, sans-serif";
      ctx.fillText(Scheduler.formatDate(date), x + cardWidth / 2, y + 32);

      ctx.fillStyle = weekday === "Domingo" ? "#38a3d1" : weekday === "Segunda-feira" ? "#7c3aed" : weekday === "Sábado" ? "#c78f18" : "#249786";
      ctx.fillRect(x, y + 48, cardWidth, 34);
      ctx.fillStyle = "#ffffff";
      ctx.font = "700 19px Arial, sans-serif";
      ctx.fillText(weekday, x + cardWidth / 2, y + 71);

      ctx.textAlign = "left";
      entries.forEach(function (entry, entryIndex) {
        const person = getPerson(entry.personId);
        if (!person) return;
        const textY = y + 111 + entryIndex * 44;
        ctx.fillStyle = "#082f49";
        ctx.font = "800 20px Arial, sans-serif";
        ctx.fillText(String(entryIndex + 1).padStart(2, "0"), x + 20, textY);
        ctx.strokeStyle = "#e3e7e8";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 59, textY - 22);
        ctx.lineTo(x + 59, textY + 17);
        ctx.stroke();

        ctx.font = "800 20px Arial, sans-serif";
        ctx.fillStyle = "#123b59";
        ctx.fillText(fitCanvasText(ctx, person.name, cardWidth - 90), x + 76, textY);
        if (person.role === "master") {
          ctx.fillStyle = "#8a5c0c";
          ctx.font = "800 12px Arial, sans-serif";
          ctx.fillText("MESTRE DE CERIMÔNIA", x + 76, textY + 17);
        }
      });

      const vacancyCount = Math.max(0, period.slots - entries.length);
      for (let vacancyIndex = 0; vacancyIndex < vacancyCount; vacancyIndex += 1) {
        const rowIndex = entries.length + vacancyIndex;
        const textY = y + 111 + rowIndex * 44;
        ctx.fillStyle = "#9b3f35";
        ctx.font = "800 20px Arial, sans-serif";
        ctx.fillText(String(rowIndex + 1).padStart(2, "0"), x + 20, textY);
        ctx.strokeStyle = "#ead8d4";
        ctx.beginPath();
        ctx.moveTo(x + 59, textY - 22);
        ctx.lineTo(x + 59, textY + 12);
        ctx.stroke();
        ctx.font = "800 17px Arial, sans-serif";
        ctx.fillText("VAGA ABERTA", x + 76, textY);
      }
      ctx.textAlign = "center";
    });

    ctx.fillStyle = "#637181";
    ctx.font = "600 14px Arial, sans-serif";
    ctx.fillText("Gerado pelo painel Escala dos Coroinhas", width / 2, height - 24);
    return canvas;
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob && blob.size > 0) resolve(blob);
        else reject(new Error("Imagem vazia."));
      }, "image/png");
    });
  }

  function downloadLatestImages() {
    if (!latestImageBlobs.length) return;
    if (latestImageBlobs.length > 1) {
      el.imagePreview.scrollIntoView({ behavior: "smooth", block: "start" });
      showToast("Use o botão Baixar em cada parte para o navegador não bloquear a segunda imagem.");
      return;
    }
    downloadImageAt(0);
  }

  async function shareLatestImages() {
    if (!latestImageBlobs.length) return;
    try {
      const files = latestImageBlobs.map(function (blob, index) {
        return new File([blob], imageFilename(index), { type: "image/png" });
      });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: files })) {
        await navigator.share({
          title: "Escala dos Coroinhas · " + periodLabel(selectedPeriodKey),
          text: (imageDraftMode ? "Rascunho da escala" : "Escala dos coroinhas") + " de " + periodLabel(selectedPeriodKey) + ".",
          files: files,
        });
      } else {
        showToast("Este navegador não permite enviar todas juntas. Compartilhe cada parte pelos botões abaixo.", true);
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error(error);
        showToast("Não foi possível compartilhar. Use os botões de cada imagem.", true);
      }
    }
  }

  function handleImagePreviewAction(event) {
    const button = event.target.closest("button[data-image-action]");
    if (!button) return;
    const index = Number(button.dataset.imageIndex);
    if (!Number.isInteger(index) || !latestImageBlobs[index]) return;
    if (button.dataset.imageAction === "download") downloadImageAt(index);
    else shareImageAt(index);
  }

  function downloadImageAt(index) {
    const blob = latestImageBlobs[index];
    if (!blob) return;
    downloadBlob(blob, imageFilename(index));
    showToast(latestImageBlobs.length > 1 ? "Parte " + (index + 1) + " preparada para download." : "Imagem preparada para download.");
  }

  async function shareImageAt(index) {
    const blob = latestImageBlobs[index];
    if (!blob) return;
    try {
      const file = new File([blob], imageFilename(index), { type: "image/png" });
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: "Escala dos Coroinhas · " + periodLabel(selectedPeriodKey),
          text: (imageDraftMode ? "Rascunho da escala" : "Escala dos coroinhas") + " de " + periodLabel(selectedPeriodKey) + ".",
          files: [file],
        });
      } else {
        downloadImageAt(index);
        showToast("O compartilhamento direto não está disponível; a imagem foi baixada.");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error(error);
        showToast("Não foi possível compartilhar esta imagem.", true);
      }
    }
  }

  function imageFilename(index) {
    const suffix = latestImageBlobs.length > 1 ? "-parte-" + (index + 1) : "";
    return "escala-coroinhas-" + selectedPeriodKey + suffix + (imageDraftMode ? "-rascunho" : "") + ".png";
  }

  function clearImageUrls() {
    imageGenerationToken += 1;
    latestImageUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    latestImageUrls = [];
    latestImageBlobs = [];
  }

  function exportBackup() {
    const backup = createBackupFile();
    downloadBlob(backup.blob, backup.filename);
    renderBackupStatus();
    showToast("Backup exportado.");
  }

  async function shareBackupToCloud() {
    const backup = createBackupFile();
    const file = new File([backup.blob], backup.filename, { type: "application/json" });
    try {
      if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: "Backup da Escala dos Coroinhas",
          text: "Guarde esta cópia no Google Drive, iCloud ou OneDrive.",
          files: [file],
        });
        showToast("Escolha um serviço de nuvem para guardar o backup.");
      } else {
        downloadBlob(backup.blob, backup.filename);
        showToast("O arquivo foi baixado. Envie-o para seu serviço de nuvem.");
      }
    } catch (error) {
      if (error?.name !== "AbortError") {
        console.error(error);
        showToast("Não foi possível abrir o compartilhamento do backup.", true);
      }
    }
    renderBackupStatus();
  }

  function createBackupFile() {
    const exportedAt = new Date().toISOString();
    state.settings.lastBackupAt = exportedAt;
    saveState();
    const payload = { ...state, kind: BACKUP_KIND, exportedAt: exportedAt };
    return {
      blob: new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }),
      filename: "backup-escala-coroinhas-" + exportedAt.slice(0, 10) + ".json",
    };
  }

  async function importBackup(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await readFileText(file);
      const parsed = JSON.parse(text);
      let imported;
      if (isV2Backup(parsed)) imported = normalizeState(parsed);
      else if (isLegacyBackup(parsed)) imported = migrateLegacyState(parsed);
      else throw new Error("Formato de backup não reconhecido.");
      const monthCount = Object.keys(imported.periods).length;
      const confirmed = await confirmAction({
        title: "Importar este backup?",
        message: "O arquivo contém " + imported.people.length + (imported.people.length === 1 ? " pessoa e " : " pessoas e ") + monthCount + (monthCount === 1 ? " mês salvo. " : " meses salvos. ") + "Os dados atuais serão substituídos.",
        acceptLabel: "Importar backup",
      });
      if (!confirmed) return;
      try {
        localStorage.setItem(STORAGE_KEY + "-before-import", JSON.stringify(state));
      } catch (recoveryError) {
        console.warn("Não foi possível criar a cópia de recuperação.", recoveryError);
      }
      state = imported;
      selectedPeriodKey = validPeriodKey(state.lastPeriod) ? state.lastPeriod : createDefaultState().lastPeriod;
      currentScheduleFilter = "all";
      ensurePeriod(selectedPeriodKey);
      if (!saveState()) return;
      renderAll();
      showToast("Backup importado com sucesso.");
    } catch (error) {
      console.error(error);
      showToast("O arquivo não é um backup válido.", true);
    }
  }

  function isCurrentState(value) {
    return isV2Backup(value);
  }

  function isV2Backup(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return false;
    if (value.kind && value.kind !== BACKUP_KIND) return false;
    return value.version === 2
      && Array.isArray(value.people)
      && value.periods && typeof value.periods === "object" && !Array.isArray(value.periods)
      && value.settings && typeof value.settings === "object" && !Array.isArray(value.settings);
  }

  function isLegacyBackup(value) {
    if (!value || typeof value !== "object" || Array.isArray(value) || !Array.isArray(value.names)) return false;
    return (value.schedule && typeof value.schedule === "object")
      || Array.isArray(value.fixed)
      || Array.isArray(value.unavailable);
  }

  function readFileText(file) {
    if (typeof file.text === "function") return file.text();
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.addEventListener("load", function () { resolve(String(reader.result || "")); }, { once: true });
      reader.addEventListener("error", function () { reject(reader.error || new Error("Falha ao ler arquivo.")); }, { once: true });
      reader.readAsText(file);
    });
  }

  async function clearAllData() {
    const confirmed = await confirmAction({
      title: "Apagar todos os dados?",
      message: "Isso remove equipe, regras e escalas de todos os meses deste navegador. Faça um backup antes se precisar.",
      acceptLabel: "Apagar tudo",
    });
    if (!confirmed) return;
    state = createDefaultState();
    selectedPeriodKey = state.lastPeriod;
    ensurePeriod(selectedPeriodKey);
    saveState();
    renderAll();
    showToast("Todos os dados foram apagados.");
  }

  function confirmAction(options) {
    return new Promise(function (resolve) {
      el.confirmTitle.textContent = options.title || "Confirmar ação";
      el.confirmMessage.textContent = options.message || "";
      el.confirmAcceptBtn.textContent = options.acceptLabel || "Confirmar";
      el.confirmDialog.returnValue = "";
      const handleClose = function () {
        resolve(el.confirmDialog.returnValue === "confirm");
      };
      el.confirmDialog.addEventListener("close", handleClose, { once: true });
      openDialog(el.confirmDialog);
      requestAnimationFrame(function () { el.confirmCancelBtn.focus(); });
    });
  }

  function showToast(message, isError) {
    if (!isError && !storageHealthy) return;
    window.clearTimeout(toastTimer);
    const toast = document.createElement("div");
    toast.className = "toast" + (isError ? " error" : "");
    toast.textContent = message;
    el.toastRegion.replaceChildren(toast);
    if (isError) {
      el.alertRegion.textContent = message;
      window.setTimeout(function () {
        if (el.alertRegion.textContent === message) el.alertRegion.textContent = "";
      }, 5000);
    }
    toastTimer = window.setTimeout(function () {
      toast.remove();
    }, 4200);
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function getEligibleServiceDates() {
    const parts = selectedPeriodKey.split("-").map(Number);
    return Scheduler.getServiceDates(parts[0], parts[1]);
  }

  function getCurrentServiceDates() {
    const excludedDates = getCurrentPeriod().excludedDates || {};
    return getEligibleServiceDates().filter(function (date) { return excludedDates[date] === undefined; });
  }

  function validServiceDate(date) {
    return validEligibleServiceDate(date) && getCurrentPeriod().excludedDates[date] === undefined;
  }

  function validEligibleServiceDate(date) {
    return dateBelongsToPeriod(date, selectedPeriodKey);
  }

  function dateBelongsToPeriod(date, key) {
    return typeof date === "string" && date.slice(0, 7) === key && Boolean(Scheduler.parseIsoDate(date));
  }

  function validPeriodKey(key) {
    if (!/^\d{4}-\d{2}$/.test(String(key || ""))) return false;
    const parts = key.split("-").map(Number);
    return parts[0] >= 2020 && parts[0] <= 2100 && parts[1] >= 1 && parts[1] <= 12;
  }

  function makePeriodKey(year, month) {
    return String(year) + "-" + String(month).padStart(2, "0");
  }

  function periodLabel(key) {
    const parts = key.split("-").map(Number);
    return MONTH_NAMES[parts[1] - 1] + " de " + parts[0];
  }

  function getPerson(id) {
    return state.people.find(function (person) { return person.id === id; });
  }

  function sortedPeople() {
    return [...state.people].sort(function (left, right) {
      return left.name.localeCompare(right.name, "pt-BR", { sensitivity: "base" });
    });
  }

  function flattenRuleMap(map) {
    const rows = [];
    Object.keys(map || {}).forEach(function (date) {
      (map[date] || []).forEach(function (personId) {
        rows.push({ date: date, personId: personId });
      });
    });
    return rows.sort(function (left, right) {
      return left.date.localeCompare(right.date) || (getPerson(left.personId)?.name || "").localeCompare(getPerson(right.personId)?.name || "", "pt-BR");
    });
  }

  function ensureOverride(period, date) {
    if (!period.overrides[date]) period.overrides[date] = { include: [], exclude: [] };
    return period.overrides[date];
  }

  function cleanupOverride(period, date) {
    const override = period.overrides[date];
    if (!override) return;
    override.include = [...new Set(override.include || [])];
    override.exclude = [...new Set(override.exclude || [])].filter(function (id) {
      return !override.include.includes(id);
    });
    if (!override.include.length && !override.exclude.length) delete period.overrides[date];
  }

  function removeConfirmation(period, date, personId) {
    if (!period.confirmations?.[date]) return;
    period.confirmations[date] = period.confirmations[date].filter(function (id) { return id !== personId; });
    if (!period.confirmations[date].length) delete period.confirmations[date];
  }

  function addUnique(map, date, id) {
    if (!map[date]) map[date] = [];
    addArrayUnique(map[date], id);
  }

  function addArrayUnique(array, value) {
    if (!array.includes(value)) array.push(value);
  }

  function uniqueValidIds(values, validIds) {
    const seen = new Set();
    return (Array.isArray(values) ? values : []).filter(function (id) {
      if (typeof id !== "string" || !validIds.has(id) || seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  }

  function dedupeDiagnostics(items) {
    const seen = new Set();
    return items.filter(function (item) {
      const key = [item.type, item.date || "", item.personId || "", item.message].join("|");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function cleanName(value) {
    return String(value || "").trim().replace(/\s+/g, " ").slice(0, 60);
  }

  function cleanCommunity(value) {
    return String(value || "").trim().replace(/\s+/g, " ").slice(0, 80);
  }

  function cleanCelebrationNote(value) {
    return String(value || "").trim().replace(/\s+/g, " ").slice(0, 90);
  }

  function cleanExclusionReason(value) {
    return String(value || "").trim().replace(/\s+/g, " ").slice(0, 50);
  }

  function cleanPhone(value) {
    return String(value || "").replace(/\D/g, "").slice(0, 16);
  }

  function normalizeRecurringAvailability(value) {
    const input = value && typeof value === "object" ? value : {};
    const mode = input.mode === "only" || input.mode === "except" ? input.mode : "all";
    const weekdays = [...new Set((Array.isArray(input.weekdays) ? input.weekdays : [])
      .map(Number)
      .filter(function (weekday) { return Number.isInteger(weekday) && weekday >= 0 && weekday <= 6; }))]
      .sort(function (left, right) { return left - right; });
    return { mode: mode, weekdays: weekdays };
  }

  function normalizeThemeMode(value) {
    return ["system", "light", "dark"].includes(value) ? value : "system";
  }

  function normalizePalette(value) {
    return ["aurora", "violet", "emerald"].includes(value) ? value : "aurora";
  }

  function canPersonServeOnDate(person, date) {
    return Scheduler.canServeOnDate(person, date);
  }

  function recurringAvailabilityLabel(person) {
    const recurring = normalizeRecurringAvailability(person?.recurringAvailability);
    if (recurring.mode === "all") return "Disponível todos os dias";
    const names = recurring.weekdays.map(function (weekday) { return Scheduler.WEEKDAYS[weekday].replace("-feira", ""); });
    if (!names.length) return recurring.mode === "only" ? "Sem dias disponíveis" : "Disponível todos os dias";
    return recurring.mode === "only" ? "Somente: " + names.join(", ") : "Não serve: " + names.join(", ");
  }

  function readRecurrencePicker(modeInput, picker) {
    const mode = ["only", "except"].includes(modeInput.value) ? modeInput.value : "all";
    const selected = Array.from(picker.querySelectorAll('input[type="checkbox"]:checked')).map(function (input) {
      return Number(input.value);
    });
    return normalizeRecurringAvailability({ mode: mode, weekdays: selected });
  }

  function writeRecurrencePicker(modeInput, picker, value) {
    const recurring = normalizeRecurringAvailability(value);
    modeInput.value = recurring.mode;
    picker.querySelectorAll('input[type="checkbox"]').forEach(function (input) {
      input.checked = recurring.weekdays.includes(Number(input.value));
    });
    syncRecurrencePicker(modeInput, picker);
  }

  function syncRecurrencePicker(modeInput, picker) {
    const disabled = modeInput.value === "all";
    picker.classList.toggle("is-disabled", disabled);
    picker.setAttribute("aria-disabled", String(disabled));
    picker.querySelectorAll('input[type="checkbox"]').forEach(function (input) {
      input.disabled = disabled;
    });
  }

  function renderRecurrenceControls() {
    syncRecurrencePicker(el.personRecurrenceMode, el.personWeekdays);
  }

  function saveAppearance() {
    state.settings.themeMode = normalizeThemeMode(el.themeModeInput.value);
    state.settings.palette = normalizePalette(el.paletteInput.value);
    renderAppearance();
    saveState();
    showToast("A aparência foi atualizada.");
  }

  function normalizeText(value) {
    return String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");
  }

  function initials(name) {
    const parts = cleanName(name).split(" ").filter(Boolean);
    return ((parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).slice(0, 2);
  }

  function makeId() {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return "pessoa-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function escapeAttr(value) {
    return escapeHtml(value);
  }

  function roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  function roundTopRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.lineTo(x + width, y + height);
    ctx.lineTo(x, y + height);
    ctx.lineTo(x, y + r);
    ctx.arcTo(x, y, x + r, y, r);
    ctx.closePath();
  }

  function fitCanvasText(ctx, text, maxWidth) {
    const value = String(text || "");
    if (ctx.measureText(value).width <= maxWidth) return value;
    let output = value;
    while (output.length > 1 && ctx.measureText(output + "…").width > maxWidth) {
      output = output.slice(0, -1);
    }
    return output + "…";
  }
})();
