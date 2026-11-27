// =====================================================================
// Punto de entrada de la aplicación web.
//
// En producción (ng build) se silencian console.log, info, warn y debug
// para que la consola del navegador no muestre datos internos (W2).
// console.error se mantiene: sirve para ver fallos reales.
// En desarrollo (ng serve) la consola funciona normal.
//
// Importante: esto solo evita mensajes nuestros en la consola. Lo que
// viaja por la red siempre se puede ver en DevTools → Red; por eso la
// seguridad real está en la API (token, roles y validaciones).
// =====================================================================
import { bootstrapApplication } from '@angular/platform-browser';
import { isDevMode } from '@angular/core';
import { appConfig } from './app/app.config';
import { App } from './app/app';

if (!isDevMode()) {
  const nada = (): void => undefined;
  console.log = nada;
  console.info = nada;
  console.warn = nada;
  console.debug = nada;
}

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
