const approval = ['draft', 'review', 'approved'];
const revision = ['draft', 'review', 'changes', 'approved'];
const paths = { all: revision, approve: approval, changes: revision };
const steps = {
  draft: { name: 'Draft', trigger: 'Open draft', title: 'Untitled', badge: 'Verified', tone: 'verified', message: 'Ready to edit' },
  review: { name: 'In review', trigger: 'Submit for review', title: 'Release notes', badge: 'In progress', tone: 'progress', message: 'Awaiting a decision' },
  changes: { name: 'Changes requested', trigger: 'Request changes', title: 'Release notes', badge: 'Alternate branch', tone: 'alternate', message: 'Revisions requested' },
  approved: { name: 'Approved', trigger: 'Approve draft', title: 'Release notes', badge: 'Verified', tone: 'verified', message: 'Approved for release' },
};

export function initialState() {
  return { branch: 'all', step: 'review', viaChanges: false, mode: 'flowboard', comparison: 'side-by-side', swipe: 50 };
}

export function selectBranch(state, branch) {
  if (!Object.hasOwn(paths, branch) || branch === state.branch) return state;
  // Place the inspector at the distinguishing step of each path, or at the shared fork.
  const step = { all: 'review', approve: 'approved', changes: 'changes' }[branch];
  return { ...state, branch, step, viaChanges: branch === 'changes' };
}

export function selectStep(state, step) {
  if (!paths[state.branch].includes(step) || step === state.step) return state;
  const viaChanges = step === 'changes' || (step === 'approved' && (state.branch === 'changes' || state.step === 'changes'));
  return { ...state, step, viaChanges };
}

export function moveStep(state, direction) {
  if (direction !== -1 && direction !== 1) return state;
  const path = paths[state.branch];
  return selectStep(state, path[path.indexOf(state.step) + direction]);
}

export function setMode(state, mode) {
  return ['flowboard', 'compare'].includes(mode) ? { ...state, mode } : state;
}

export function setComparison(state, comparison) {
  return ['side-by-side', 'swipe'].includes(comparison) ? { ...state, comparison } : state;
}

export function setSwipe(state, value) {
  if (value === '' || value == null || !Number.isFinite(Number(value))) return state;
  return { ...state, swipe: Math.round(Math.max(0, Math.min(100, Number(value)))) };
}

function delta(before, after) {
  if (before === undefined) return after + ' (initial)';
  return before === after ? after + ' (unchanged)' : before + ' → ' + after;
}

export function stepDetails(state) {
  const path = state.viaChanges ? revision : approval;
  const current = steps[state.step];
  const previous = steps[path[path.indexOf(state.step) - 1]];
  return {
    ...current,
    trigger: state.step === 'approved' && state.viaChanges ? 'Approve revision' : current.trigger,
    statusDelta: delta(previous?.name, current.name),
    titleDelta: delta(previous?.title, current.title),
  };
}

export function initFlowAtlas(root, motionPaused, animateFeedback) {
  const one = selector => root.querySelector(selector);
  const buttons = [...root.querySelectorAll('button')];
  const fields = [...root.querySelectorAll('[data-atlas-field]')];
  const board = one('[data-atlas-board]');
  const compare = one('[data-atlas-compare]');
  const dock = one('.atlas-dock');
  const dockBody = one('.atlas-dock-body');
  const badge = one('[data-atlas-badge]');
  const slider = one('[data-atlas-swipe]');
  const play = one('[data-atlas-play]');
  const announcement = one('[data-atlas-announcement]');
  const paused = () => root.ownerDocument.hidden || motionPaused();
  let state = initialState();
  let mayAutoplay = root.dataset.flowAtlas === 'mini' && !paused() && !root.contains(root.ownerDocument.activeElement);
  let timer = 0;

  function pulseFeedback(kind, direction = 1) {
    if (!animateFeedback || paused()) return;
    if (kind === 'step') {
      const x = direction * 6;
      if (dockBody) {
        animateFeedback(dockBody, [
          { opacity: .72, transform: `translateX(${x}px)` },
          { opacity: 1, transform: 'translateX(0)' },
        ], 260);
      }
      if (badge) {
        animateFeedback(badge, [
          { opacity: .7, transform: 'scale(.97)' },
          { opacity: 1, transform: 'scale(1)' },
        ], 240);
      }
    } else if (kind === 'mode') {
      const activeView = state.mode === 'compare' ? compare : board;
      if (activeView) {
        animateFeedback(activeView, [
          { opacity: .76, transform: 'translateY(6px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], 280);
      }
    } else if (kind === 'comparison' && compare) {
      const captures = compare.querySelector('.atlas-captures');
      if (captures) {
        animateFeedback(captures, [
          { opacity: .78, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ], 240);
      }
    }
  }

  function render() {
    const detail = stepDetails(state);
    const path = paths[state.branch];
    root.dataset.branch = state.branch;
    for (const node of fields) node.textContent = detail[node.dataset.atlasField];
    one('[data-atlas-badge]').dataset.tone = detail.tone;
    for (const button of buttons) {
      const { atlasBranch, atlasStep, atlasMode, atlasComparison, atlasMove } = button.dataset;
      if (atlasBranch) button.setAttribute('aria-pressed', String(atlasBranch === state.branch));
      if (atlasStep) {
        button.hidden = !path.includes(atlasStep);
        button.setAttribute('aria-pressed', String(atlasStep === state.step));
      }
      if (atlasMove) button.disabled = moveStep(state, Number(atlasMove)) === state;
      if (atlasMode) button.setAttribute('aria-pressed', String(atlasMode === state.mode));
      if (atlasComparison) button.setAttribute('aria-pressed', String(atlasComparison === state.comparison));
    }
    if (play) {
      play.textContent = timer ? 'Pause' : 'Play';
      play.disabled = paused();
    }
    if (compare) {
      board.hidden = state.mode !== 'flowboard';
      compare.hidden = state.mode !== 'compare';
      const swipe = state.comparison === 'swipe';
      compare.dataset.layout = state.comparison;
      one('[data-atlas-slider]').hidden = !swipe;
      one('[data-atlas-baseline]').style.clipPath = swipe ? 'inset(0 ' + (100 - state.swipe) + '% 0 0)' : '';
      one('[data-atlas-divider]').style.left = state.swipe + '%';
      slider.value = String(state.swipe);
      slider.setAttribute('aria-valuetext', state.swipe + '% baseline visible');
      one('[data-atlas-percent]').textContent = state.swipe + '%';
    }
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
    if (play) play.textContent = 'Play';
  }

  // A single timeout chain visits each remaining step once and ends at the join.
  function schedule() {
    const next = moveStep(state, 1);
    if (next === state || paused()) return stop();
    timer = setTimeout(() => {
      if (paused() || !controller.visible) return stop();
      const previous = state;
      state = next;
      schedule();
      render();
      if (state !== previous) pulseFeedback('step', 1);
    }, 1400);
  }

  function takeControl(event) {
    mayAutoplay = false;
    // The Play button owns its toggle, so a press on Pause reaches the click handler intact.
    if (play && play.contains(event.target)) return;
    stop();
  }

  const controller = {
    target: root,
    visible: false,
    sync() {
      if (paused()) mayAutoplay = false;
      if (paused() || !controller.visible) stop();
      else if (mayAutoplay) {
        mayAutoplay = false;
        state = selectStep(state, 'draft');
        schedule();
        render();
      }
      if (play) play.disabled = paused();
    },
  };

  root.addEventListener('pointerdown', takeControl);
  root.addEventListener('keydown', takeControl);
  root.addEventListener('focusin', takeControl);
  root.addEventListener('click', event => {
    takeControl(event);
    const button = event.target.closest('button');
    if (!button || !root.contains(button) || button.disabled) return;
    const { atlasBranch, atlasStep, atlasMode, atlasComparison, atlasMove } = button.dataset;
    const previous = state;
    if (button === play) {
      if (timer) stop();
      else if (!paused()) {
        if (moveStep(state, 1) === state) state = selectStep(state, 'draft');
        schedule();
      }
    } else if (atlasBranch) state = selectBranch(state, atlasBranch);
    else if (atlasStep) state = selectStep(state, atlasStep);
    else if (atlasMove) state = moveStep(state, Number(atlasMove));
    else if (atlasMode) state = setMode(state, atlasMode);
    else if (atlasComparison) state = setComparison(state, atlasComparison);
    render();
    if (state !== previous) {
      if (atlasMode) pulseFeedback('mode');
      else if (atlasComparison) pulseFeedback('comparison');
      else if (atlasBranch || atlasStep || atlasMove) {
        const path = paths[state.branch];
        const prevIndex = path.indexOf(previous.step);
        const nextIndex = path.indexOf(state.step);
        const dir = atlasMove ? Number(atlasMove) : (prevIndex >= 0 && nextIndex < prevIndex ? -1 : 1);
        pulseFeedback('step', dir);
      }
    }
    if (atlasBranch || atlasStep || atlasMove) {
      const detail = stepDetails(state);
      announcement.textContent = detail.name + '. ' + detail.badge + '. ' + detail.trigger + '. Status: ' + detail.statusDelta + '. Title: ' + detail.titleDelta + '.';
    }
  });
  slider?.addEventListener('input', () => {
    state = setSwipe(state, slider.value);
    render();
  });
  buttons.forEach(button => { button.disabled = false; });
  if (slider) slider.disabled = false;
  render();
  return controller;
}
