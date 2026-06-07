<script>
  import { LIFTS, WEEKS, ACCESSORIES, trainingMax, calcWeight, epley } from './lib/wendler.js'
  import BarVisual from './lib/BarVisual.svelte'

  // --- localStorage helpers ---
  function load(key, fallback) {
    try {
      const v = localStorage.getItem(key)
      return v !== null ? JSON.parse(v) : fallback
    } catch { return fallback }
  }
  function save(key, value) {
    localStorage.setItem(key, JSON.stringify(value))
  }

  // --- State ---
  let oneRMs = $state(load('oneRMs', { Squat: '', Bench: '', Deadlift: '' }))
  let selectedWeek = $state(0)
  let selectedLift = $state(0)
  // checked[lift][week][setIndex] = bool
  let checked = $state(load('checked', {}))
  let history = $state(load('cycleHistory', []))
  let showHistory = $state(false)
  // amrapReps[lift][week] = number of reps done on AMRAP set
  let amrapReps = $state(load('amrapReps', {}))

  // Persist 1RMs whenever they change
  $effect(() => {
    save('oneRMs', { Squat: oneRMs.Squat, Bench: oneRMs.Bench, Deadlift: oneRMs.Deadlift })
  })

  // Persist checkboxes
  $effect(() => {
    save('checked', checked)
  })

  // Persist AMRAP reps
  $effect(() => {
    save('amrapReps', amrapReps)
  })

  function clearAll() {
    if (!confirm('delete everything?')) return
    localStorage.clear()
    oneRMs = { Squat: '', Bench: '', Deadlift: '' }
    checked = {}
    amrapReps = {}
    history = []
  }

  // --- Derived ---
  const tms = $derived({
    Squat:    oneRMs.Squat    ? trainingMax(Number(oneRMs.Squat))    : null,
    Bench:    oneRMs.Bench    ? trainingMax(Number(oneRMs.Bench))    : null,
    Deadlift: oneRMs.Deadlift ? trainingMax(Number(oneRMs.Deadlift)) : null,
  })

  const allSet = $derived(
    oneRMs.Squat && oneRMs.Bench && oneRMs.Deadlift &&
    Number(oneRMs.Squat) > 0 && Number(oneRMs.Bench) > 0 && Number(oneRMs.Deadlift) > 0
  )

  const currentLift = $derived(LIFTS[selectedLift])
  const currentWeek = $derived(WEEKS[selectedWeek])
  const currentTM   = $derived(tms[currentLift])

  // AMRAP helpers
  function getAmrapReps(lift, week) {
    return amrapReps?.[lift]?.[week] ?? ''
  }
  function setAmrapReps(lift, week, val) {
    if (!amrapReps[lift]) amrapReps[lift] = {}
    amrapReps[lift][week] = val > 0 ? val : ''
    amrapReps = { ...amrapReps }
  }

  // For current view: find the AMRAP set weight and estimated 1RM
  const currentAmrapSet = $derived(currentWeek.sets.find(s => s.reps.includes('+')))
  const currentAmrapWeight = $derived(currentAmrapSet ? calcWeight(currentTM, currentAmrapSet.pct) : null)
  const currentAmrapReps = $derived(Number(getAmrapReps(currentLift, selectedWeek)))
  const currentEst1RM = $derived(
    currentAmrapWeight && currentAmrapReps > 0
      ? epley(currentAmrapWeight, currentAmrapReps)
      : null
  )


  // Est. 1RM per lift this week — only shows if AMRAP reps entered for that lift
  const estPerLift = $derived(() => {
    const result = {}
    for (const lift of LIFTS) {
      const tm = tms[lift]
      if (!tm) continue
      const amrapSet = currentWeek.sets.find(s => s.reps.includes('+'))
      if (!amrapSet) continue
      const w = calcWeight(tm, amrapSet.pct)
      const r = Number(getAmrapReps(lift, selectedWeek))
      result[lift] = r > 0 ? epley(w, r) : null
    }
    return result
  })

  const est1RMTotal = $derived(() => {
    const per = estPerLift()
    const vals = LIFTS.map(l => per[l]).filter(v => v !== null && v !== undefined)
    if (vals.length === 0) return null
    return vals.reduce((a, b) => a + b, 0)
  })

  const GOAL_KG = 450

  // Always sum all 3 lifts: use estimated 1RM if available, else input 1RM
  const totalDisplay = $derived(() => {
    const per = estPerLift()
    return LIFTS.reduce((s, l) => s + (per[l] ?? Number(oneRMs[l]) ?? 0), 0)
  })

  const goalPct = $derived(() => Math.min(100, Math.round((totalDisplay() / GOAL_KG) * 100)))

  // --- Checkbox helpers ---
  function isChecked(lift, week, setIdx) {
    return checked?.[lift]?.[week]?.[setIdx] ?? false
  }

  function toggleCheck(lift, week, setIdx) {
    if (!checked[lift]) checked[lift] = {}
    if (!checked[lift][week]) checked[lift][week] = {}
    checked[lift][week][setIdx] = !checked[lift][week][setIdx]
    checked = { ...checked }
  }

  // --- Next cycle ---
  // Wendler progression: +2.5kg upper (Bench), +5kg lower (Squat, Deadlift)
  const INCREMENT = { Squat: 5, Bench: 2.5, Deadlift: 5 }

  function nextCycle() {
    // Save current cycle to history
    const entry = {
      date: new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
      oneRMs: { Squat: Number(oneRMs.Squat), Bench: Number(oneRMs.Bench), Deadlift: Number(oneRMs.Deadlift) },
    }
    history = [entry, ...history]
    save('cycleHistory', history)

    // Bump 1RMs
    oneRMs = {
      Squat:    String(Number(oneRMs.Squat)    + INCREMENT.Squat),
      Bench:    String(Number(oneRMs.Bench)    + INCREMENT.Bench),
      Deadlift: String(Number(oneRMs.Deadlift) + INCREMENT.Deadlift),
    }

    // Clear checkboxes and AMRAP reps for fresh cycle
    checked = {}
    save('checked', {})
    amrapReps = {}
    save('amrapReps', {})

    // Reset to week 1
    selectedWeek = 0
  }
</script>

<div id="notebook">
  <header>
    <div class="header-lines">
      <div class="ruled-line"></div>
      <div class="ruled-line accent-line"></div>
    </div>
    <div class="title-row">
      <h1>5/3/1</h1>
      <button class="trash-btn" onclick={clearAll} title="clear all data">⌫</button>
    </div>
    <p class="subtitle">wendler strength program</p>
    <div class="ruled-line"></div>
  </header>

  <!-- 1RM Inputs -->
  <section class="entry-section">
    <h2>— your 1 rep maxes —</h2>
    <div class="inputs">
      {#each LIFTS as lift}
        <label class="input-row">
          <span class="lift-name">{lift.toLowerCase()}</span>
          <input
            type="number"
            placeholder="kg"
            bind:value={oneRMs[lift]}
            min="0"
          />
          {#if tms[lift]}
            <span class="tm-note">TM → {tms[lift]} kg</span>
          {/if}
        </label>
      {/each}
    </div>
    <p class="note">* training max = 90% of 1RM, rounded to nearest 2.5 kg</p>
  </section>

  {#if allSet}
    <div class="ruled-line"></div>

    <!-- Week selector -->
    <section class="week-section">
      <h2>— select week —</h2>
      <div class="week-tabs">
        {#each WEEKS as week, i}
          <button
            class="week-tab"
            class:active={selectedWeek === i}
            onclick={() => selectedWeek = i}
          >
            {i === 3 ? 'deload' : `wk ${i + 1}`}
          </button>
        {/each}
      </div>
    </section>

    <div class="ruled-line"></div>

    <!-- Lift selector -->
    <section class="lift-section">
      <div class="lift-tabs">
        {#each LIFTS as lift, i}
          <button
            class="lift-tab"
            class:active={selectedLift === i}
            onclick={() => selectedLift = i}
          >
            {lift.toLowerCase()}
          </button>
        {/each}
      </div>
    </section>

    <!-- Program for current lift + week -->
    <section class="program-section">
      <div class="program-header">
        <span class="program-title">{currentLift.toLowerCase()}</span>
        <span class="program-week">{currentWeek.label.toLowerCase()}</span>
      </div>

      <div class="sets-list">
        {#each currentWeek.sets as set, i}
          {@const w = calcWeight(currentTM, set.pct)}
          {@const done = isChecked(currentLift, selectedWeek, i)}
          {@const isAmrap = set.reps.includes('+')}
          <div class="set-row" class:done>
            <div class="set-left">
              <div class="set-info">
                <button
                  class="checkbox"
                  class:checked={done}
                  onclick={() => toggleCheck(currentLift, selectedWeek, i)}
                  aria-label="mark set done"
                >
                  {done ? '✓' : ''}
                </button>
                <span class="set-num">{i + 1}.</span>
                <span class="set-weight">{w} kg</span>
                <span class="set-reps">× {set.reps}</span>
                <span class="set-pct">({Math.round(set.pct * 100)}%)</span>
                {#if isAmrap}
                  <span class="amrap-note">AMRAP</span>
                {/if}
              </div>
              {#if isAmrap}
                <div class="amrap-input-row">
                  <span class="amrap-label">reps done:</span>
                  <input
                    class="amrap-input"
                    type="number"
                    min="1"
                    placeholder="—"
                    value={getAmrapReps(currentLift, selectedWeek)}
                    oninput={e => setAmrapReps(currentLift, selectedWeek, Number(e.target.value))}
                  />
                  {#if currentEst1RM}
                    <span class="est-1rm">est. 1RM → <strong>{currentEst1RM} kg</strong></span>
                  {/if}
                </div>
              {/if}
            </div>
            <div class="set-right">
              <BarVisual weight={w} />
            </div>
          </div>
        {/each}
      </div>

      <div class="ruled-line"></div>

      <!-- Accessories -->
      <div class="accessories">
        <h3>accessories</h3>
        <ul>
          {#each ACCESSORIES[currentLift] as acc, i}
            {@const accDone = isChecked(currentLift + '_acc', selectedWeek, i)}
            <li>
              <button
                class="checkbox small"
                class:checked={accDone}
                onclick={() => toggleCheck(currentLift + '_acc', selectedWeek, i)}
                aria-label="mark accessory done"
              >
                {accDone ? '✓' : ''}
              </button>
              <span class="acc-name" class:done={accDone}>{acc.name.toLowerCase()}</span>
              <span class="acc-sets">{acc.sets}</span>
            </li>
          {/each}
        </ul>
      </div>
    </section>

    <div class="ruled-line"></div>

    <!-- 1RM total / 450kg club progress -->
    <section class="volume-section">
      <h2>— total 1RM —</h2>
      <div class="total-1rm">
        <span class="total-number">{totalDisplay()} kg</span>
        <span class="total-goal">/ {GOAL_KG} kg club</span>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar" style="width: {goalPct()}%"></div>
      </div>
      <p class="progress-label">{goalPct()}% — {Math.max(0, GOAL_KG - totalDisplay())} kg to go</p>
      <div class="rm-breakdown">
        {#each LIFTS as l}
          <span class="rm-item">
            {l.toLowerCase().slice(0,2)} {estPerLift()[l] ?? Number(oneRMs[l])} kg{estPerLift()[l] ? ' *' : ''}
          </span>
        {/each}
      </div>
      {#if est1RMTotal() !== null}
        <p class="note">* estimated from AMRAP</p>
      {/if}
    </section>

    <div class="ruled-line"></div>

    <!-- Next cycle -->
    <section class="cycle-section">
      <div class="cycle-row">
        <div>
          <h2>— end of cycle —</h2>
          <p class="note">squat +5 kg · bench +2.5 kg · deadlift +5 kg</p>
        </div>
        <button class="next-cycle-btn" onclick={nextCycle}>
          next cycle →
        </button>
      </div>
    </section>

    <!-- Cycle history -->
    {#if history.length > 0}
      <div class="ruled-line"></div>
      <section class="history-section">
        <button class="history-toggle" onclick={() => showHistory = !showHistory}>
          — previous cycles {showHistory ? '▲' : '▼'} —
        </button>
        {#if showHistory}
          <div class="history-list">
            {#each history as entry, i}
              <div class="history-entry">
                <span class="history-date">{entry.date}</span>
                <span class="history-lifts">
                  SQ {entry.oneRMs.Squat} · BP {entry.oneRMs.Bench} · DL {entry.oneRMs.Deadlift} kg
                </span>
              </div>
            {/each}
          </div>
        {/if}
      </section>
    {/if}

    <div class="ruled-line"></div>

    <!-- Full program overview -->
    <section class="overview-section">
      <h2>— full cycle overview —</h2>
      <p class="note">TMs: Squat {tms.Squat}kg · Bench {tms.Bench}kg · Deadlift {tms.Deadlift}kg</p>
      {#each LIFTS as lift}
        <div class="overview-lift">
          <h3>{lift.toLowerCase()}</h3>
          <table>
            <thead>
              <tr>
                <th>week</th>
                {#each [1,2,3] as s}
                  <th>set {s}</th>
                {/each}
              </tr>
            </thead>
            <tbody>
              {#each WEEKS as week, wi}
                <tr class:deload={wi === 3}>
                  <td>{wi === 3 ? 'deload' : `wk ${wi+1}`}</td>
                  {#each week.sets as set}
                    <td>{calcWeight(tms[lift], set.pct)} × {set.reps}</td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/each}
    </section>
  {/if}

  <footer>
    <div class="ruled-line"></div>
    <p>add 2.5 kg to upper / 5 kg to lower after each 4-week cycle</p>
  </footer>
</div>

<style>
  @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:ital,wght@0,400;0,600;1,400&display=swap');

  :global(:root) {
    --paper: #faf8f0;
    --paper-dark: #f0ece0;
    --ink: #2c2416;
    --ink-mid: #5a4e38;
    --ink-faint: #9a8e78;
    --red-line: #e8c4c4;
    --blue-line: #c4d4e8;
    --accent-red: #c0392b;
    --mono: 'IBM Plex Mono', ui-monospace, monospace;
    --fs-lg: 1.1rem;
    --fs-md: 0.9rem;
    --fs-sm: 0.75rem;
  }

  :global(body) {
    background: var(--paper-dark);
    margin: 0;
    padding: 20px;
    min-height: 100vh;
    box-sizing: border-box;
  }

  #notebook {
    max-width: 680px;
    margin: 0 auto;
    background: var(--paper);
    border-radius: 2px;
    box-shadow:
      2px 2px 0 #d4cfc0,
      4px 4px 0 #c8c3b0,
      6px 6px 8px rgba(0,0,0,0.15);
    padding: 0;
    font-family: var(--mono);
    color: var(--ink);
    position: relative;
    background-image:
      radial-gradient(circle at 40px 60px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 200px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 340px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 480px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 620px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 760px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 900px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 1040px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 1180px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 1320px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 1460px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 1600px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 1740px, #d4cfc0 8px, transparent 8px),
      radial-gradient(circle at 40px 1880px, #d4cfc0 8px, transparent 8px),
      linear-gradient(to right, transparent 72px, var(--red-line) 72px, var(--red-line) 74px, transparent 74px);
    background-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat-y;
  }

  header, section, footer {
    padding-left: 90px;
    padding-right: 32px;
  }

  header {
    padding-top: 36px;
    padding-bottom: 8px;
  }

  .header-lines { margin-bottom: 16px; }

  .ruled-line {
    height: 1px;
    background: var(--blue-line);
    margin: 12px 0;
  }

  .accent-line {
    background: var(--red-line);
    margin-top: 4px;
  }

  .title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .trash-btn {
    background: transparent;
    border: none;
    font-size: var(--fs-md);
    color: var(--ink-faint);
    cursor: pointer;
    padding: 4px;
    transition: color 0.15s;
  }

  .trash-btn:hover {
    color: var(--accent-red);
  }

  h1 {
    font-family: var(--mono);
    font-size: 2.8rem;
    margin: 0 0 4px;
    color: var(--ink);
    letter-spacing: -2px;
    font-weight: 600;
  }

  .subtitle {
    font-size: var(--fs-md);
    color: var(--ink-mid);
    margin: 0 0 12px;
    font-style: italic;
  }

  h2 {
    font-family: var(--mono);
    font-size: var(--fs-sm);
    font-weight: 400;
    color: var(--ink-mid);
    margin: 16px 0 12px;
    letter-spacing: 0.04em;
  }

  h3 {
    font-family: var(--mono);
    font-size: var(--fs-sm);
    font-weight: 600;
    color: var(--ink-mid);
    margin: 12px 0 8px;
    text-transform: lowercase;
  }

  .entry-section {
    padding-top: 8px;
    padding-bottom: 8px;
  }

  .inputs {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }

  .input-row {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  .lift-name {
    font-size: var(--fs-md);
    font-weight: 600;
    min-width: 90px;
    color: var(--ink);
  }

  input[type="number"] {
    background: transparent;
    border: none;
    border-bottom: 1.5px solid var(--ink-mid);
    outline: none;
    font-family: var(--mono);
    font-size: var(--fs-md);
    color: var(--ink);
    width: 80px;
    padding: 2px 4px;
    text-align: center;
  }

  input[type="number"]::placeholder {
    color: var(--ink-faint);
    font-style: italic;
  }

  input[type="number"]::-webkit-inner-spin-button,
  input[type="number"]::-webkit-outer-spin-button {
    -webkit-appearance: none;
  }

  .tm-note {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
  }

  .note {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    margin-top: 8px;
    font-style: italic;
  }

  .week-section { padding-top: 8px; }

  .week-tabs {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 8px;
  }

  .week-tab {
    background: transparent;
    border: 1.5px solid var(--ink-faint);
    border-radius: 2px;
    font-family: var(--mono);
    font-size: var(--fs-sm);
    color: var(--ink-mid);
    padding: 4px 14px;
    cursor: pointer;
    transition: all 0.15s;
  }

  .week-tab.active {
    background: var(--ink);
    color: var(--paper);
    border-color: var(--ink);
  }

  .lift-section {
    padding-top: 8px;
    padding-bottom: 0;
  }

  .lift-tabs {
    display: flex;
    gap: 0;
    border-bottom: 1.5px solid var(--blue-line);
  }

  .lift-tab {
    background: transparent;
    border: none;
    border-bottom: 2.5px solid transparent;
    font-family: var(--mono);
    font-size: var(--fs-md);
    color: var(--ink-faint);
    padding: 6px 20px;
    cursor: pointer;
    margin-bottom: -1.5px;
    transition: all 0.15s;
  }

  .lift-tab.active {
    color: var(--ink);
    border-bottom-color: var(--accent-red);
    font-weight: 600;
  }

  .program-section {
    padding-top: 16px;
    padding-bottom: 12px;
  }

  .program-header {
    display: flex;
    align-items: baseline;
    gap: 12px;
    margin-bottom: 16px;
  }

  .program-title {
    font-size: var(--fs-lg);
    font-weight: 600;
    color: var(--ink);
  }

  .program-week {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
  }

  .sets-list {
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .set-row {
    border-left: 2px solid var(--blue-line);
    padding-left: 14px;
    display: flex;
    align-items: center;
    gap: 24px;
    transition: opacity 0.2s;
  }

  .set-row.done {
    opacity: 0.4;
  }

  .set-left {
    flex: 0 0 auto;
    min-width: 200px;
  }

  .set-right { flex: 1; }

  .set-info {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  /* Checkbox button */
  .checkbox {
    width: 16px;
    height: 16px;
    border: 1.5px solid var(--ink-faint);
    border-radius: 2px;
    background: transparent;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 10px;
    color: var(--ink);
    padding: 0;
    flex-shrink: 0;
    font-family: var(--mono);
    transition: all 0.15s;
  }

  .checkbox.checked {
    border-color: var(--ink-mid);
    background: var(--ink-mid);
    color: var(--paper);
  }

  .checkbox.small {
    width: 13px;
    height: 13px;
    font-size: 8px;
  }

  .set-num {
    color: var(--ink-faint);
    font-size: var(--fs-sm);
  }

  .set-weight {
    font-size: var(--fs-lg);
    font-weight: 600;
    color: var(--ink);
  }

  .set-reps {
    font-size: var(--fs-md);
    color: var(--ink-mid);
  }

  .set-pct {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
  }

  .amrap-note {
    font-size: var(--fs-sm);
    color: var(--accent-red);
    font-style: italic;
  }

  /* Accessories */
  .accessories ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .accessories li {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .acc-name {
    font-size: var(--fs-md);
    color: var(--ink-mid);
    transition: opacity 0.2s;
  }

  .acc-name.done {
    opacity: 0.4;
    text-decoration: line-through;
    text-decoration-color: var(--ink-faint);
  }

  .acc-name::before {
    content: '— ';
    color: var(--ink-faint);
  }

  .acc-sets {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
  }

  /* AMRAP input */
  .amrap-input-row {
    display: flex;
    align-items: center;
    gap: 10px;
    margin-top: 8px;
    flex-wrap: wrap;
  }

  .amrap-label {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
  }

  .amrap-input {
    background: transparent;
    border: none;
    border-bottom: 1.5px solid var(--accent-red);
    outline: none;
    font-family: var(--mono);
    font-size: var(--fs-sm);
    color: var(--ink);
    width: 44px;
    padding: 1px 4px;
    text-align: center;
  }

  .amrap-input::-webkit-inner-spin-button,
  .amrap-input::-webkit-outer-spin-button {
    -webkit-appearance: none;
  }

  .est-1rm {
    font-size: var(--fs-sm);
    color: var(--ink-mid);
    font-style: italic;
  }

  .est-1rm strong {
    font-style: normal;
    color: var(--ink);
  }

  /* 1RM total / progress */
  .volume-section {
    padding-top: 8px;
    padding-bottom: 16px;
  }

  .total-1rm {
    display: flex;
    align-items: baseline;
    gap: 10px;
    margin-bottom: 10px;
  }

  .total-number {
    font-size: var(--fs-lg);
    font-weight: 600;
    color: var(--ink);
  }

  .total-goal {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
  }

  .progress-bar-wrap {
    height: 6px;
    background: var(--blue-line);
    border-radius: 2px;
    margin-bottom: 6px;
    overflow: hidden;
  }

  .progress-bar {
    height: 100%;
    background: var(--ink-mid);
    border-radius: 2px;
    transition: width 0.4s ease;
  }

  .progress-label {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
    margin: 0 0 10px;
  }

  .rm-breakdown {
    display: flex;
    gap: 16px;
    flex-wrap: wrap;
  }

  .rm-item {
    font-size: var(--fs-sm);
    color: var(--ink-mid);
  }

  /* Next cycle */
  .cycle-section {
    padding-top: 8px;
    padding-bottom: 16px;
  }

  .cycle-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
  }

  .next-cycle-btn {
    background: transparent;
    border: 1.5px solid var(--ink);
    border-radius: 2px;
    font-family: var(--mono);
    font-size: var(--fs-sm);
    color: var(--ink);
    padding: 6px 16px;
    cursor: pointer;
    transition: all 0.15s;
    white-space: nowrap;
  }

  .next-cycle-btn:hover {
    background: var(--ink);
    color: var(--paper);
  }

  /* History */
  .history-section {
    padding-top: 4px;
    padding-bottom: 12px;
  }

  .history-toggle {
    background: transparent;
    border: none;
    font-family: var(--mono);
    font-size: var(--fs-sm);
    color: var(--ink-mid);
    cursor: pointer;
    padding: 0;
    letter-spacing: 0.04em;
  }

  .history-list {
    margin-top: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .history-entry {
    display: flex;
    align-items: baseline;
    gap: 16px;
    flex-wrap: wrap;
  }

  .history-date {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
    min-width: 90px;
  }

  .history-lifts {
    font-size: var(--fs-sm);
    color: var(--ink-mid);
  }

  /* Overview table */
  .overview-section {
    padding-top: 8px;
    padding-bottom: 16px;
  }

  .overview-lift { margin-bottom: 24px; }

  table {
    width: 100%;
    border-collapse: collapse;
    font-family: var(--mono);
    font-size: var(--fs-sm);
  }

  th {
    text-align: left;
    color: var(--ink-faint);
    font-weight: 400;
    font-size: var(--fs-sm);
    border-bottom: 1px solid var(--blue-line);
    padding: 4px 8px 4px 0;
  }

  td {
    padding: 5px 8px 5px 0;
    color: var(--ink-mid);
    border-bottom: 1px solid var(--paper-dark);
    vertical-align: top;
  }

  tr:first-child td { padding-top: 8px; }

  tr.deload td {
    color: var(--ink-faint);
    font-style: italic;
  }

  footer {
    padding-top: 0;
    padding-bottom: 32px;
  }

  footer p {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
    text-align: center;
    margin: 8px 0 0;
  }

  @media (max-width: 480px) {
    :global(body) { padding: 10px; }

    header, section, footer {
      padding-left: 56px;
      padding-right: 16px;
    }

    #notebook {
      background-image:
        radial-gradient(circle at 26px 60px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 200px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 340px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 480px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 620px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 760px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 900px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 1040px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 1180px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 1320px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 1460px, #d4cfc0 6px, transparent 6px),
        radial-gradient(circle at 26px 1600px, #d4cfc0 6px, transparent 6px),
        linear-gradient(to right, transparent 50px, var(--red-line) 50px, var(--red-line) 52px, transparent 52px);
      background-repeat: no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, no-repeat, repeat-y;
    }

    h1 { font-size: 2rem; }
    .set-row { flex-direction: column; align-items: flex-start; gap: 8px; }
    .set-left { min-width: unset; }
    .cycle-row { flex-direction: column; align-items: flex-start; }
  }
</style>
