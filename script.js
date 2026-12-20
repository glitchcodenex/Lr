/**
 * LR//GENERATOR — Main UI Controller
 */
(function () {
  "use strict";

  const DRAFT_KEY = "lr_generator_draft_v1";

  const modeBadge = document.getElementById("modeBadge");
  const demoBanner = document.getElementById("demoBanner");
  const generationStatus = document.getElementById("generationStatus");

  const form = document.getElementById("reflectionForm");
  const subjectSelect = document.getElementById("subjectSelect");
  const customSubjectGroup = document.getElementById("customSubjectGroup");
  const customSubjectInput = document.getElementById("customSubjectInput");
  const topicInput = document.getElementById("topicInput");
  const notesInput = document.getElementById("notesInput");

  const generateBtn = document.getElementById("generateBtn");
  const generateBtnLabel = generateBtn.querySelector(".btn-label");
  const generateSpinner = generateBtn.querySelector(".spinner");
  const copyAllBtn = document.getElementById("copyAllBtn");
  const clearAllBtn = document.getElementById("clearAllBtn");

  const errorBox = document.getElementById("errorBox");
  const errorMessage = document.getElementById("errorMessage");
  const retryBtn = document.getElementById("retryBtn");

  const autoSaveToggle = document.getElementById("autoSaveToggle");
  const clearDraftBtn = document.getElementById("clearDraftBtn");
  const toast = document.getElementById("toast");
  const nvidiaCode = document.getElementById("nvidiaCode");
  const testNvidiaBtn = document.getElementById("testNvidiaBtn");
  const forgetNvidiaBtn = document.getElementById("forgetNvidiaBtn");
  const nvidiaConnectionStatus = document.getElementById("nvidiaConnectionStatus");

  const answerTextareas = [0, 1, 2, 3].map((i) => document.getElementById(`answer-${i}`));
  const charCounts = [0, 1, 2, 3].map((i) => document.getElementById(`count-${i}`));
  const copyButtons = document.querySelectorAll(".btn-copy");
  const regenButtons = document.querySelectorAll(".btn-regenerate");
  const assessmentRadios = document.querySelectorAll('input[name="selfAssessment"]');

  let toastTimer = null;

  function initModeUI() {
    if (window.LR_AI.isLiveMode()) {
      modeBadge.textContent = "● LIVE AI";
      modeBadge.classList.remove("demo-badge");
      modeBadge.classList.add("live-badge");
      demoBanner.classList.add("hidden");
    } else {
      modeBadge.textContent = "● DEMO MODE";
      modeBadge.classList.add("demo-badge");
      modeBadge.classList.remove("live-badge");
      demoBanner.classList.remove("hidden");
    }
  }

  function showToast(message) {
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 2400);
  }

  function showError(msg) {
    errorMessage.textContent = msg;
    errorBox.classList.remove("hidden");
  }

  function hideError() {
    errorBox.classList.add("hidden");
    errorMessage.textContent = "";
  }

  function setStatus(text) {
    generationStatus.textContent = text;
  }

  function setLoading(isLoading) {
    generateBtn.disabled = isLoading;
    regenButtons.forEach((btn) => (btn.disabled = isLoading));
    if (isLoading) {
      generateBtnLabel.textContent = "Generating...";
      generateSpinner.classList.remove("hidden");
      setStatus("Generating reflections...");
    } else {
      generateBtnLabel.textContent = "Generate Reflections";
      generateSpinner.classList.add("hidden");
    }
  }

  function getSelectedSubject() {
    if (subjectSelect.value === "Other") {
      return customSubjectInput.value.trim();
    }
    return subjectSelect.value;
  }

  function updateCustomSubjectVisibility() {
    if (subjectSelect.value === "Other") {
      customSubjectGroup.classList.remove("hidden");
      customSubjectInput.required = true;
    } else {
      customSubjectGroup.classList.add("hidden");
      customSubjectInput.required = false;
    }
  }

  function updateCharCount(index) {
    const len = answerTextareas[index].value.length;
    charCounts[index].textContent = `${len} ${len === 1 ? "char" : "chars"}`;
  }

  function updateAllCharCounts() {
    [0, 1, 2, 3].forEach(updateCharCount);
  }

  function validateInputs() {
    const subject = getSelectedSubject();
    const topic = topicInput.value.trim();

    if (!subject) {
      showError("Please enter your custom subject name.");
      customSubjectInput.focus();
      return null;
    }
    if (!topic) {
      showError("Please enter today's class topic.");
      topicInput.focus();
      return null;
    }

    hideError();
    return {
      subject,
      topic,
      notes: notesInput.value.trim()
    };
  }

  async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const helper = document.createElement("textarea");
    helper.value = text;
    helper.style.position = "fixed";
    helper.style.opacity = "0";
    document.body.appendChild(helper);
    helper.focus();
    helper.select();
    document.execCommand("copy");
    document.body.removeChild(helper);
  }

  function saveDraft() {
    if (!autoSaveToggle.checked) return;

    const selectedRadio = document.querySelector('input[name="selfAssessment"]:checked');
    const draft = {
      subject: subjectSelect.value,
      customSubject: customSubjectInput.value,
      topic: topicInput.value,
      notes: notesInput.value,
      answers: answerTextareas.map((el) => el.value),
      selfAssessment: selectedRadio ? selectedRadio.value : ""
    };

    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch (_) {}
  }

  function loadDraft() {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);

      if (draft.subject) subjectSelect.value = draft.subject;
      if (draft.customSubject) customSubjectInput.value = draft.customSubject;
      if (draft.topic) topicInput.value = draft.topic;
      if (draft.notes) notesInput.value = draft.notes;
      if (Array.isArray(draft.answers)) {
        draft.answers.forEach((val, idx) => {
          if (answerTextareas[idx]) answerTextareas[idx].value = val || "";
        });
      }
      if (draft.selfAssessment) {
        assessmentRadios.forEach((radio) => {
          radio.checked = radio.value === draft.selfAssessment;
        });
      }
      updateCustomSubjectVisibility();
      updateAllCharCounts();
      setStatus("Draft restored");
    } catch (_) {}
  }

  async function handleGenerateAll() {
    const inputs = validateInputs();
    if (!inputs) return;

    setLoading(true);
    try {
      const result = await window.LR_AI.generateAll(inputs);
      result.answers.forEach((text, idx) => {
        answerTextareas[idx].value = text;
        updateCharCount(idx);
      });
      saveDraft();
      setStatus(result.mode === "demo" ? "Generated (Demo Mode)" : "Generated via AI");
      showToast(
        result.mode === "demo"
          ? "Demo sample answers generated."
          : "AI reflections generated."
      );
    } catch (err) {
      showError(err.message || "Failed to generate reflections. Please try again.");
      setStatus("Generation failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenerateOne(index, btn) {
    const inputs = validateInputs();
    if (!inputs) return;

    const originalText = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Working...";
    setStatus(`Regenerating Answer ${index + 1}...`);

    try {
      const result = await window.LR_AI.regenerateOne({ ...inputs, index });
      answerTextareas[index].value = result.answer;
      updateCharCount(index);
      saveDraft();
      setStatus(
        result.mode === "demo"
          ? `Answer ${index + 1} updated (Demo)`
          : `Answer ${index + 1} regenerated`
      );
      showToast(`Answer ${index + 1} refreshed.`);
    } catch (err) {
      showError(err.message || `Could not regenerate Answer ${index + 1}.`);
      setStatus("Error");
    } finally {
      btn.disabled = false;
      btn.textContent = originalText;
    }
  }

  subjectSelect.addEventListener("change", () => {
    updateCustomSubjectVisibility();
    saveDraft();
  });

  [customSubjectInput, topicInput, notesInput].forEach((el) => {
    el.addEventListener("input", saveDraft);
  });

  answerTextareas.forEach((el, idx) => {
    el.addEventListener("input", () => {
      updateCharCount(idx);
      saveDraft();
    });
  });

  assessmentRadios.forEach((radio) => {
    radio.addEventListener("change", saveDraft);
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    handleGenerateAll();
  });

  testNvidiaBtn.addEventListener("click", async () => {
    testNvidiaBtn.disabled = true;
    testNvidiaBtn.textContent = "Testing...";
    forgetNvidiaBtn.classList.add("hidden");
    nvidiaConnectionStatus.textContent = "Checking the pasted model with NVIDIA...";
    nvidiaConnectionStatus.classList.remove("connected", "failed");

    try {
      const { model } = await window.LR_AI.connectNvidia(nvidiaCode.value);
      nvidiaCode.value = "";
      nvidiaConnectionStatus.textContent =
        `Connected to ${model}. This key is active in this tab only and is not saved.`;
      nvidiaConnectionStatus.classList.add("connected");
      forgetNvidiaBtn.classList.remove("hidden");
      showToast("NVIDIA model connected.");
    } catch (error) {
      nvidiaConnectionStatus.textContent = error.message || "Could not connect to NVIDIA.";
      nvidiaConnectionStatus.classList.add("failed");
    } finally {
      testNvidiaBtn.disabled = false;
      testNvidiaBtn.textContent = "Test & Connect";
    }
  });

  forgetNvidiaBtn.addEventListener("click", () => {
    window.LR_AI.forgetNvidiaConfig();
    nvidiaCode.value = "";
    forgetNvidiaBtn.classList.add("hidden");
    nvidiaConnectionStatus.textContent = "Pasted key forgotten. Using the server configuration.";
    nvidiaConnectionStatus.classList.remove("connected", "failed");
    showToast("Pasted NVIDIA key forgotten.");
  });

  retryBtn.addEventListener("click", handleGenerateAll);

  copyButtons.forEach((btn) => {
    btn.addEventListener("click", async () => {
      const index = Number(btn.dataset.index);
      const text = answerTextareas[index].value.trim();
      if (!text) {
        showToast(`Answer ${index + 1} is empty.`);
        return;
      }
      try {
        await copyText(text);
        const original = `Copy Answer ${index + 1}`;
        btn.textContent = "Copied ✓";
        btn.classList.add("copied");
        showToast(`Copied ONLY Answer ${index + 1}`);
        setTimeout(() => {
          btn.textContent = original;
          btn.classList.remove("copied");
        }, 1800);
      } catch (_) {
        showToast("Copy failed. Please copy manually.");
      }
    });
  });

  regenButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const index = Number(btn.dataset.index);
      handleRegenerateOne(index, btn);
    });
  });

  copyAllBtn.addEventListener("click", async () => {
    const blocks = window.LR_AI.QUESTIONS.map((q, i) => {
      const ans = answerTextareas[i].value.trim() || "(Not answered)";
      return `${i + 1}. ${q}\n${ans}`;
    });

    const selectedRadio = document.querySelector('input[name="selfAssessment"]:checked');
    if (selectedRadio) {
      blocks.push(`Self-Assessment: ${selectedRadio.value}`);
    }

    const fullText = blocks.join("\n\n");
    try {
      await copyText(fullText);
      showToast("All 4 answers copied.");
    } catch (_) {
      showToast("Copy failed. Please copy manually.");
    }
  });

  clearAllBtn.addEventListener("click", () => {
    const confirmed = window.confirm(
      "Clear all inputs, answers, and your self-assessment selection?"
    );
    if (!confirmed) return;

    form.reset();
    updateCustomSubjectVisibility();
    answerTextareas.forEach((el) => (el.value = ""));
    updateAllCharCounts();
    assessmentRadios.forEach((r) => (r.checked = false));
    hideError();
    localStorage.removeItem(DRAFT_KEY);
    setStatus("Cleared");
    showToast("All fields cleared.");
  });

  clearDraftBtn.addEventListener("click", () => {
    localStorage.removeItem(DRAFT_KEY);
    showToast("Saved draft deleted from this device.");
  });

  autoSaveToggle.addEventListener("change", () => {
    if (!autoSaveToggle.checked) {
      localStorage.removeItem(DRAFT_KEY);
      showToast("Auto-save turned off.");
    } else {
      saveDraft();
      showToast("Auto-save enabled.");
    }
  });

  initModeUI();
  updateCustomSubjectVisibility();
  updateAllCharCounts();
  loadDraft();
})();
