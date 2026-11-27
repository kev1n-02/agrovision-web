// =====================================================================
// Rutas del front.
//   /login         → pantalla de inicio de sesión (pública)
//   /cambiar-contrasena → cambio obligatorio de la contraseña temporal
//   /inicio, ...   → dentro de la estructura con menú (requieren sesión)
// rolGuard muestra cada pantalla solo a los roles que pueden usarla.
// Es una ayuda para la navegación: la API vuelve a revisar el rol en cada petición.
//
// Orden: las rutas fijas ("nuevo", "nueva") van antes que las que tienen
// ":id", para que "nuevo" no se tome como un id.
// =====================================================================
import { Routes } from '@angular/router';
import { claveAlDiaGuard, rolGuard, sesionGuard } from './core/guards/auth.guard';
import { Estructura } from './estructura/estructura';
import { Login } from './paginas/login/login';
import { CambiarContrasena } from './paginas/cambiar-contrasena/cambiar-contrasena';
import { Inicio } from './paginas/inicio/inicio';
import { Fincas } from './paginas/fincas/lista/fincas';
import { FincaDetalle } from './paginas/fincas/detalle/finca-detalle';
import { FincaFormulario } from './paginas/fincas/formulario/finca-formulario';
import { ParcelaFormulario } from './paginas/parcelas/formulario/parcela-formulario';
import { ParcelaDetalle } from './paginas/parcelas/detalle/parcela-detalle';
import { Diagnosticar } from './paginas/diagnosticos/diagnosticar/diagnosticar';
import { Diagnosticos } from './paginas/diagnosticos/lista/diagnosticos';
import { DiagnosticoDetalle } from './paginas/diagnosticos/detalle/diagnostico-detalle';
import { Tratamientos } from './paginas/tratamientos/lista/tratamientos';
import { TratamientoFormulario } from './paginas/tratamientos/formulario/tratamiento-formulario';
import { TratamientoDetalle } from './paginas/tratamientos/detalle/tratamiento-detalle';
import { Informes } from './paginas/informes/lista/informes';
import { InformeNuevo } from './paginas/informes/nuevo/informe-nuevo';
import { InformeDetalle } from './paginas/informes/detalle/informe-detalle';
import { Usuarios } from './paginas/admin/usuarios/usuarios';
import { UsuarioFormulario } from './paginas/admin/usuario-formulario/usuario-formulario';
import { Catalogo } from './paginas/admin/catalogo/catalogo';
import { ReferenciaFormulario } from './paginas/admin/referencia-formulario/referencia-formulario';
import { EnfermedadDetalle } from './paginas/admin/enfermedad/enfermedad-detalle';
import { UmbralFormulario } from './paginas/admin/umbral/umbral-formulario';
import { Bitacora } from './paginas/admin/bitacora/bitacora';
import { MiCuenta } from './paginas/mi-cuenta/mi-cuenta';

const duenos = rolGuard('ADMINISTRADOR', 'PRODUCTOR');   // registran fincas y parcelas
const tecnicos = rolGuard('ADMINISTRADOR', 'TECNICO');   // tratamientos, informes y biblioteca
const soloAdmin = rolGuard('ADMINISTRADOR');             // usuarios y bitácora

export const routes: Routes = [
  { path: 'login', component: Login, title: 'Iniciar sesión | Leafix' },
  { path: 'cambiar-contrasena', component: CambiarContrasena, canActivate: [sesionGuard], title: 'Cree su contraseña | Leafix' },
  {
    path: '',
    component: Estructura,
    // Primero: sesión iniciada. Después: que no tenga contraseña temporal.
    canActivate: [sesionGuard, claveAlDiaGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      { path: 'inicio', component: Inicio, title: 'Inicio | Leafix' },
      { path: 'mi-cuenta', component: MiCuenta, title: 'Mi cuenta | Leafix' },

      // ----- Fincas y parcelas -----
      { path: 'fincas', component: Fincas, title: 'Fincas | Leafix' },
      { path: 'fincas/nueva', component: FincaFormulario, canActivate: [duenos], title: 'Registrar finca | Leafix' },
      { path: 'fincas/:id', component: FincaDetalle, title: 'Finca | Leafix' },
      { path: 'fincas/:id/editar', component: FincaFormulario, canActivate: [duenos], title: 'Editar finca | Leafix' },
      { path: 'fincas/:fincaId/parcelas/nueva', component: ParcelaFormulario, canActivate: [duenos], title: 'Agregar parcela | Leafix' },
      { path: 'fincas/:fincaId/parcelas/:id', component: ParcelaDetalle, title: 'Parcela | Leafix' },
      { path: 'fincas/:fincaId/parcelas/:id/editar', component: ParcelaFormulario, canActivate: [duenos], title: 'Editar parcela | Leafix' },

      // ----- Diagnósticos -----
      { path: 'diagnosticar', component: Diagnosticar, title: 'Diagnosticar | Leafix' },
      { path: 'diagnosticos', component: Diagnosticos, title: 'Diagnósticos | Leafix' },
      { path: 'diagnosticos/:id', component: DiagnosticoDetalle, title: 'Diagnóstico | Leafix' },

      // ----- Tratamientos -----
      { path: 'tratamientos', component: Tratamientos, title: 'Tratamientos | Leafix' },
      { path: 'tratamientos/nuevo', component: TratamientoFormulario, canActivate: [tecnicos], title: 'Nuevo tratamiento | Leafix' },
      { path: 'tratamientos/:id', component: TratamientoDetalle, title: 'Tratamiento | Leafix' },
      { path: 'tratamientos/:id/editar', component: TratamientoFormulario, canActivate: [tecnicos], title: 'Editar tratamiento | Leafix' },

      // ----- Informes -----
      { path: 'informes', component: Informes, title: 'Informes | Leafix' },
      { path: 'informes/nuevo', component: InformeNuevo, canActivate: [tecnicos], title: 'Generar informe | Leafix' },
      { path: 'informes/:id', component: InformeDetalle, title: 'Informe | Leafix' },

      // ----- Administración -----
      // Biblioteca agronómica (antes "Catálogo"; las rutas viejas redirigen aquí)
      { path: 'biblioteca', component: Catalogo, canActivate: [tecnicos], title: 'Biblioteca agronómica | Leafix' },
      { path: 'biblioteca/enfermedades/:id', component: EnfermedadDetalle, canActivate: [tecnicos], title: 'Enfermedad | Leafix' },
      { path: 'biblioteca/umbrales/:id', component: UmbralFormulario, canActivate: [tecnicos], title: 'Umbral de clima | Leafix' },
      { path: 'biblioteca/referencias/nueva', component: ReferenciaFormulario, canActivate: [tecnicos], title: 'Nueva referencia | Leafix' },
      { path: 'biblioteca/referencias/:id', component: ReferenciaFormulario, canActivate: [tecnicos], title: 'Editar referencia | Leafix' },
      { path: 'catalogo', redirectTo: 'biblioteca' },
      { path: 'catalogo/enfermedades/:id', redirectTo: 'biblioteca/enfermedades/:id' },
      { path: 'catalogo/umbrales/:id', redirectTo: 'biblioteca/umbrales/:id' },
      { path: 'usuarios', component: Usuarios, canActivate: [soloAdmin], title: 'Usuarios | Leafix' },
      { path: 'usuarios/nuevo', component: UsuarioFormulario, canActivate: [soloAdmin], title: 'Nuevo usuario | Leafix' },
      { path: 'usuarios/:id/editar', component: UsuarioFormulario, canActivate: [soloAdmin], title: 'Editar usuario | Leafix' },
      { path: 'bitacora', component: Bitacora, canActivate: [soloAdmin], title: 'Bitácora | Leafix' },
    ],
  },
  { path: '**', redirectTo: '' },
];
