import { ref } from 'vue';
import { defineStore } from 'pinia';

/**
 * Avisos flotantes globales. Hoy solo se usa para avisar a los invitados de que una acción
 * requiere iniciar sesión, desde cualquier pantalla del layout del cliente.
 */
export const useAlmacenAvisos = defineStore('avisos', () => {
  const visible = ref(false);
  const mensaje = ref('');

  function mostrar(texto) {
    mensaje.value = texto;
    visible.value = true;
  }

  function cerrar() {
    visible.value = false;
  }

  return { visible, mensaje, mostrar, cerrar };
});
