// app.routes.ts
import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'home',
    // Aplicamos Lazy Loading para el componente principal
    loadComponent: () => import('./components/home/home.component').then(m => m.HomeComponent)
  },
  {
    path: 'cartelera',
    // Componente con la grilla de películas, buscador y filtro
    loadComponent: () => import('./components/cartelera/cartelera.component').then(m => m.CarteleraComponent)
  },
  {
    path: 'admin/peliculas',
    loadComponent: () => import('./components/admin-peliculas/admin-peliculas').then(m => m.AdminPeliculasComponent)
  },
  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  }
];