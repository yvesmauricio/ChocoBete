<template>
  <div
    class="finance-list-row"
    :class="[variantClass, { selected, muted, interactive }]"
    @click="$emit('click')"
  >
    <slot v-if="$slots.default" />
    <template v-else>
      <div v-if="$slots.icon" class="finance-row-icon">
        <slot name="icon" />
      </div>
      <div class="finance-row-main">
        <div class="finance-row-title"><slot name="title" /></div>
        <div v-if="$slots.sub" class="finance-row-sub"><slot name="sub" /></div>
      </div>
      <div v-if="$slots.right" class="finance-row-right">
        <slot name="right" />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  variant: { type: String, default: '' },
  selected: { type: Boolean, default: false },
  muted: { type: Boolean, default: false },
  interactive: { type: Boolean, default: true }
})

defineEmits(['click'])

const variantClass = computed(() => ({
  entrada: 'finance-row-entrada',
  operacional: 'finance-row-operacional',
  saida: 'finance-row-operacional',
  pessoal: 'finance-row-pessoal',
  interna: 'finance-row-interna'
}[props.variant] || ''))
</script>

<style scoped>
.finance-list-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  padding: 10px 12px;
  min-height: 68px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-left: 5px solid transparent;
  border-radius: var(--r-lg);
  
  transition: background var(--t), border-left-color var(--t);
}

.finance-list-row.interactive { cursor: pointer; }
.finance-list-row.interactive:active { background: var(--cream); }
.finance-list-row.selected { background: var(--gold-bg); }
.finance-list-row.muted { opacity: .65; background: var(--gold-bg); }

.finance-row-entrada { border-left-color: var(--green); }
.finance-row-operacional { border-left-color: var(--red); }
.finance-row-pessoal { border-left-color: var(--purple); }
.finance-row-interna { border-left-color: var(--gold); }

.finance-row-icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.finance-row-main {
  flex: 1 1 104px;
  min-width: 0;
}

.finance-row-title {
  font-size: var(--fs-md);
  font-weight: 500;
  color: var(--text);
  white-space: normal;
  overflow-wrap: break-word;
  word-break: normal;
  hyphens: none;
  line-height: 1.25;
}

.finance-row-sub {
  font-size: var(--fs-sm);
  color: var(--muted);
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  margin-top: 1px;
  line-height: 1.3;
}

.finance-row-right {
  text-align: right;
  flex: 0 1 auto;
  margin-left: auto;
  max-width: 100%;
}
</style>
