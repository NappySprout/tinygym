<script>
  import { plateMath } from './wendler.js'

  let { weight } = $props()

  const plates = $derived(plateMath(weight))

  // International Olympic plate colors
  const plateColors = {
    20:   { bg: '#3a6bc9', border: '#2a55a8' },  // blue
    15:   { bg: '#f0c040', border: '#d4a820' },  // yellow
    10:   { bg: '#3aaa5c', border: '#2a8a46' },  // green
    5:    { bg: '#e05050', border: '#c03535' },  // red
    2.5:  { bg: '#f0f0f0', border: '#cccccc' },  // white/light
    1.25: { bg: '#b0b0b0', border: '#909090' },  // chrome/grey
  }

</script>

<div class="bar-wrap">
  {#if plates.length > 0}
    <div class="plates-row">
      {#each plates as plate}
        {@const c = plateColors[plate]}
        <div
          class="plate"
          style="background: {c.bg}; border: 2px solid {c.border};"
          title="{plate} kg"
        >
          <span class="plate-label">{plate}</span>
        </div>
      {/each}
    </div>
    <div class="breakdown">
      {plates.map(p => p + 'kg').join(' + ')} per side
    </div>
  {:else}
    <div class="breakdown">bar only (20 kg)</div>
  {/if}
</div>

<style>
  .bar-wrap {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 5px;
    margin: 6px 0 4px;
  }

  .plates-row {
    display: flex;
    align-items: center;
    gap: 2px;
  }

  .plate {
    border-radius: 3px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 22px;
    height: 52px;
  }

  .plate-label {
    font-size: var(--fs-sm);
    color: rgba(0,0,0,0.6);
    font-weight: 700;
    writing-mode: vertical-rl;
    transform: rotate(180deg);
    line-height: 1;
    font-family: var(--mono);
  }

  .breakdown {
    font-size: var(--fs-sm);
    color: var(--ink-faint);
    font-style: italic;
  }
</style>
