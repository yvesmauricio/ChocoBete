<template>
  <CampoNumero v-model="modelo" moeda v-bind="$attrs" @input="emit('input', $event)" @change="emit('change', $event)" />
</template>

<script setup>
import CampoNumero from './ui/CampoNumero.vue'

// Campo de valor em reais com máscara enquanto digita (mesma regra da Caderneta:
// digita 800 e aparece 8,00; digita 11000000 e aparece 110.000,00).
// v-model é um NÚMERO (reais, com centavos). Vazio = 0.
// Atributos (id, class, placeholder…) passam direto para o <input>.
// A lógica mora no CampoNumero (modo moeda); aqui é só o invólucro sem
// rótulo, para os usos atuais continuarem iguais.
const modelo = defineModel({ type: [Number, String], default: 0 })
const emit = defineEmits(['input', 'change'])
</script>
