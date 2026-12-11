<script setup>
import { onBeforeUnmount, watch } from 'vue';
import { Icon } from '@iconify/vue';

/**
 * Aviso flotante (toast) para mensajes breves. Se cierra solo a los 6 s o con el botón.
 * Sin sombras ni animaciones largas: solo transform y opacidad (DESIGN.md §2.6).
 */
const props = defineProps({
  open: {
    type: Boolean,
    default: false,
  },
  mensaje: {
    type: String,
    default: '',
  },
});

const emit = defineEmits(['close']);

let temporizador = null;

function limpiarTemporizador() {
  if (temporizador) {
    window.clearTimeout(temporizador);
    temporizador = null;
  }
}

watch(
  () => props.open,
  (abierto) => {
    limpiarTemporizador();
    if (abierto) {
      temporizador = window.setTimeout(() => emit('close'), 6000);
    }
  }
);

onBeforeUnmount(limpiarTemporizador);
</script>

<template>
  <Transition name="aviso">
    <div v-if="open" class="aviso" role="status" aria-live="polite">
      <Icon
        icon="material-symbols-light:info-outline"
        class="aviso__icono"
        aria-hidden="true"
      />
      <p class="aviso__texto">{{ mensaje }}</p>
      <slot />
      <button
        class="aviso__cerrar"
        type="button"
        aria-label="Cerrar aviso"
        @click="emit('close')"
      >
        <Icon icon="material-symbols-light:close" aria-hidden="true" />
      </button>
    </div>
  </Transition>
</template>

<style scoped>
.aviso {
  position: fixed;
  left: 50%;
  bottom: var(--space-6);
  z-index: 60;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  width: min(100% - 2 * var(--space-4), 520px);
  transform: translateX(-50%);
  padding: var(--space-3) var(--space-4);
  border: 1.5px solid var(--color-marino);
  border-radius: var(--radio-md);
  background: var(--color-blanco);
  color: var(--color-marino);
}

.aviso__icono {
  flex: none;
  font-size: 24px;
}

.aviso__texto {
  flex: 1;
  margin: 0;
  font-size: var(--text-body);
  font-weight: var(--weight-medium);
}

.aviso__cerrar {
  display: grid;
  place-items: center;
  flex: none;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 50%;
  background: transparent;
  color: var(--color-marino);
  cursor: pointer;
}

.aviso__cerrar:hover {
  background: var(--color-superficie);
}

.aviso__cerrar:focus-visible {
  outline: 2px solid var(--color-azul);
  outline-offset: 2px;
}

.aviso__cerrar svg {
  font-size: 20px;
}

.aviso-enter-active,
.aviso-leave-active {
  transition:
    opacity var(--dur-fast) var(--ease-out),
    transform var(--dur-fast) var(--ease-out);
}

.aviso-enter-from,
.aviso-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}

@media (prefers-reduced-motion: reduce) {
  .aviso-enter-active,
  .aviso-leave-active {
    transition: none;
  }
}
</style>
