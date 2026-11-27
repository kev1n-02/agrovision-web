// =====================================================================
// Estructura principal (después del login):
//   - Computador: menú lateral blanco y barra superior con la campana de
//     alertas y el usuario (menú con Mi cuenta y Cerrar sesión).
//   - Celular: barra inferior con las secciones principales y un botón
//     central "Diagnosticar"; el resto está en "Más".
// El menú se arma según el rol del usuario conectado.
// =====================================================================
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/servicios/auth.service';
import { InactividadService } from '../core/servicios/inactividad.service';
import { NOMBRE_BIBLIOTECA, NOMBRE_ROL } from '../core/enfermedades';
import { Rol } from '../core/modelos';
import { Avisos } from '../compartido/avisos/avisos';
import { PanelService } from '../core/servicios/panel.service';

interface ItemMenu {
  ruta: string;
  texto: string;
  icono: string;
  roles?: Rol[];       // si no se indica, lo ven todos
  disponible: boolean; // false = pantalla aún no construida
  enBarraMovil: boolean;
}

@Component({
  selector: 'app-estructura',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, NgTemplateOutlet, Avisos],
  templateUrl: './estructura.html',
  styleUrl: './estructura.css',
})
export class Estructura {
  readonly auth = inject(AuthService);
  readonly masAbierto = signal(false);
  readonly usuarioAbierto = signal(false);
  private readonly panel = inject(PanelService);

  /** Cantidad de asuntos por atender (número de la campana). */
  readonly alertas = signal(0);

  /** Fecha de hoy en palabras: "Miércoles, 25 de noviembre de 2026". */
  readonly hoy = (() => {
    const texto = new Date().toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  })();

  // "disponible: false" muestra la opción como "pronto" (pantalla aún no construida).
  private readonly items: ItemMenu[] = [
    { ruta: '/inicio', texto: 'Inicio', icono: 'bi-house', disponible: true, enBarraMovil: true },
    { ruta: '/fincas', texto: 'Fincas', icono: 'bi-tree', disponible: true, enBarraMovil: true },
    { ruta: '/diagnosticos', texto: 'Diagnósticos', icono: 'bi-camera', disponible: true, enBarraMovil: false },
    { ruta: '/tratamientos', texto: 'Tratamientos', icono: 'bi-clipboard2-pulse', disponible: true, enBarraMovil: false },
    { ruta: '/informes', texto: 'Informes', icono: 'bi-file-earmark-text', disponible: true, enBarraMovil: true },
    { ruta: '/biblioteca', texto: NOMBRE_BIBLIOTECA, icono: 'bi-journal-bookmark', roles: ['ADMINISTRADOR', 'TECNICO'], disponible: true, enBarraMovil: false },
    { ruta: '/usuarios', texto: 'Usuarios', icono: 'bi-people', roles: ['ADMINISTRADOR'], disponible: true, enBarraMovil: false },
    { ruta: '/bitacora', texto: 'Bitácora', icono: 'bi-list-check', roles: ['ADMINISTRADOR'], disponible: true, enBarraMovil: false },
  ];

  /** Opciones que el rol actual puede ver. */
  readonly menu = computed(() => {
    const usuario = this.auth.usuario();
    return this.items.filter((i) => !i.roles || (usuario !== null && i.roles.includes(usuario.rol)));
  });

  readonly menuMovil = computed(() => this.menu().filter((i) => i.enBarraMovil));
  readonly menuMas = computed(() => this.menu().filter((i) => !i.enBarraMovil));

  readonly nombreRol = computed(() => {
    const usuario = this.auth.usuario();
    return usuario ? NOMBRE_ROL[usuario.rol] : '';
  });

  /** Iniciales para el botón de usuario en el celular (ej.: "KY"). */
  readonly iniciales = computed(() => (this.auth.usuario()?.nombres ?? '')
    .split(' ').filter(Boolean).slice(0, 2).map((p) => p[0].toUpperCase()).join(''));

  constructor() {
    // Cierre automático tras 30 minutos sin actividad (se detiene al salir).
    const inactividad = inject(InactividadService);
    inactividad.iniciar();
    const destruir = inject(DestroyRef);
    destruir.onDestroy(() => inactividad.detener());

    // La campana se actualiza al entrar y cada 5 minutos
    const contarAlertas = () => this.panel.obtener(30).subscribe({
      next: (p) => this.alertas.set(p.alertas.length),
      error: () => this.alertas.set(0),   // si falla, la campana queda sin número
    });
    contarAlertas();
    const reloj = setInterval(contarAlertas, 5 * 60 * 1000);
    destruir.onDestroy(() => clearInterval(reloj));
  }

  cerrarSesion(): void {
    this.masAbierto.set(false);
    this.usuarioAbierto.set(false);
    this.auth.cerrarSesion();
  }
}
