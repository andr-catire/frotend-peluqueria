import { createApp } from 'vue';
import { createPinia } from 'pinia';
import '@fontsource/dm-serif-display/400.css';
import '@fontsource/dm-serif-display/400-italic.css';
import '@fontsource-variable/dm-sans';
import './recursos/tokens.css';
import './recursos/base.css';
import './iconos.js';
import AplicacionPeluqueria from './AplicacionPeluqueria.vue';
import router from './enrutador/index.js';
import { revelar } from './recursos/revelar.js';

import { useAlmacenConfiguracion } from './almacenes/configuracion.js';
import { useAlmacenTema } from './almacenes/tema.js';

const app = createApp(AplicacionPeluqueria);
const pinia = createPinia();

app.use(pinia);
app.use(router);
app.directive('revelar', revelar);

// El tema se aplica antes de montar para que la primera pintura ya use la paleta correcta.
useAlmacenTema(pinia);

app.mount('#app');

// Nombre, teléfono, horario y moneda del salón: se piden una sola vez para todas las vistas.
useAlmacenConfiguracion(pinia).cargar();
