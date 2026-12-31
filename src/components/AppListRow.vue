<template>
  <SwipeRow :row-id="id" :titulo="titulo">
    <div
      class="list-row"
      :class="accentClass"
      @click="$emit('click', $event)"
      @mousedown="$emit('mousedown', $event)"
      @mouseup="$emit('mouseup', $event)"
      @mouseleave="$emit('mouseleave', $event)"
      @touchstart.passive="$emit('touchstart', $event)"
      @touchend="$emit('touchend', $event)"
      @touchmove.passive="$emit('touchmove', $event)"
    >
      <div v-if="accentClass" class="row-accent-bar"></div>
      <div v-if="$slots.icon" class="row-icon-wrap">
        <slot name="icon" />
      </div>
      <div class="row-info">
        <div class="row-name"><slot name="title" /></div>
        <div class="row-sub"><slot name="sub" /></div>
      </div>
      <div v-if="$slots.right" class="row-right">
        <slot name="right" />
      </div>
      <i v-if="chevron" class="fas fa-chevron-right row-chevron"></i>
    </div>
    <template #actions>
      <slot name="actions" />
    </template>
  </SwipeRow>
</template>

<script setup>
import SwipeRow from './SwipeRow.vue'
defineProps({
  id: { type: String, required: true },
  titulo: { type: String, default: '' },        // título da folha de ações (⋯)
  actionsWidth: { type: Number, default: 0 },   // legado do swipe: ignorado
  chevron: { type: Boolean, default: true },
  accentClass: { type: String, default: '' }
})
defineEmits(['click', 'mousedown', 'mouseup', 'mouseleave', 'touchstart', 'touchend', 'touchmove'])
</script>

<style scoped>
.list-row { position: relative; }
.row-icon-wrap {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding-left: 4px;
}
.row-accent-bar {
  position: absolute;
  left: 0;
  top: 12px;
  bottom: 12px;
  width: 4px;
  border-radius: 0 var(--r-xs) var(--r-xs) 0;
  z-index: 2;
}
/* Cores de Destaque sugeridas */
.list-row.gold .row-accent-bar { background: var(--gold); }
.list-row.blue .row-accent-bar { background: var(--blue); }
</style>
