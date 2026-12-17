<script setup>
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import PlantillaAutenticacion from './plantillas/PlantillaAutenticacion.vue';
import PlantillaCliente from './plantillas/PlantillaCliente.vue';
import PlantillaAdministracion from './plantillas/PlantillaAdministracion.vue';
import PantallaCarga from './componentes/PantallaCarga.vue';

const route = useRoute();
const layout = computed(() => route.meta.layout ?? 'cliente');

const plantillas = {
  auth: PlantillaAutenticacion,
  admin: PlantillaAdministracion,
  cliente: PlantillaCliente,
};

const plantilla = computed(() => plantillas[layout.value] ?? null);
</script>

<template>
  <PantallaCarga />

  <component :is="plantilla" v-if="plantilla">
    <RouterView v-slot="{ Component, route: rutaActual }">
      <Transition name="pagina" mode="out-in" appear>
        <component :is="Component" :key="rutaActual.name || rutaActual.path" />
      </Transition>
    </RouterView>
  </component>

  <RouterView v-else v-slot="{ Component, route: rutaActual }">
    <Transition name="pagina" mode="out-in" appear>
      <component :is="Component" :key="rutaActual.name || rutaActual.path" />
    </Transition>
  </RouterView>
</template>
