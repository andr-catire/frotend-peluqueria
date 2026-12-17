<script setup>
import { computed } from 'vue';
import { Icon } from '@iconify/vue';
import { useAlmacenTema } from '../almacenes/tema.js';

const tema = useAlmacenTema();

const icono = computed(() =>
  tema.esOscuro ? 'material-symbols-light:dark-mode' : 'material-symbols-light:light-mode'
);

const etiqueta = computed(() =>
  tema.esOscuro ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'
);
</script>

<template>
  <button
    type="button"
    class="btn btn--icon boton-tema"
    :aria-label="etiqueta"
    :title="etiqueta"
    :aria-pressed="tema.esOscuro"
    @click="tema.alternar"
  >
    <Transition name="icono-tema" mode="out-in">
      <Icon :key="icono" :icon="icono" aria-hidden="true" />
    </Transition>
  </button>
</template>

<style scoped>
.boton-tema {
  flex-shrink: 0;
  color: var(--color-marino);
  transition:
    background-color var(--dur-fast) var(--ease-out),
    border-color var(--dur-fast) var(--ease-out),
    color var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.boton-tema:hover:not(:disabled) {
  color: var(--color-azul);
  transform: translateY(-1px) rotate(-6deg);
}

.boton-tema:active:not(:disabled) {
  transform: scale(0.94);
}

.icono-tema-enter-active,
.icono-tema-leave-active {
  transition:
    opacity 130ms var(--ease-out),
    transform 130ms var(--ease-out);
}

.icono-tema-enter-from {
  opacity: 0;
  transform: rotate(-70deg) scale(0.6);
}

.icono-tema-leave-to {
  opacity: 0;
  transform: rotate(70deg) scale(0.6);
}

@media (max-width: 768px) {
  .boton-tema {
    width: 44px;
    height: 44px;
    min-height: 44px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .boton-tema:hover:not(:disabled),
  .boton-tema:active:not(:disabled) {
    transform: none;
  }

  .icono-tema-enter-from,
  .icono-tema-leave-to {
    transform: none;
  }
}
</style>
