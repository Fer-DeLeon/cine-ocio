import { Component, OnInit, inject } from '@angular/core'; // <-- 1. Agregado "inject"
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase';
import { Router } from '@angular/router'; 

interface ProductoCandy {
  id: number;
  nombre: string;
  categoria: 'Bebidas' | 'Pochoclos' | 'Combos';
  tamano?: 'Chico' | 'Mediano' | 'Grande';
  precio: number;
  imagen: string;
  cantidad: number;
}

@Component({
  selector: 'app-candy-bar',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './candy-bar.component.html',
  styleUrl: './candy-bar.component.css'
})
export class CandyBarComponent implements OnInit {
  supabase = inject(SupabaseService);
  router = inject(Router);
  
  // 2. Corregido: Se cierra correctamente el arreglo vacío
  productos: ProductoCandy[] = [];

  // 1. Cambiamos COLECCIONABLES por GENERAL y lo seteamos por defecto
  categoriaActiva: string = 'GENERAL'; 
  categorias: string[] = ['GENERAL', 'COMBOS', 'POCHOCLOS', 'BEBIDAS'];
  
  paginaActual: number = 1;
  itemsPorPagina: number = 8; 
  productosFiltrados: ProductoCandy[] = [];
  productosPaginados: ProductoCandy[] = [];

  async ngOnInit() {
    const datosBD = await this.supabase.getProductosCandy();
    if (datosBD) {
      // 2. Mapeamos los datos para asegurarnos de que la "cantidad" arranque en 0
      // ya que la columna cantidad no existe (ni debería) en la base de datos.
      this.productos = datosBD.map((prod: any) => ({
        ...prod,
        cantidad: 0 
      }));

      this.filtrarPorCategoria('GENERAL');
    }
  }

  filtrarPorCategoria(categoria: string) {
    this.categoriaActiva = categoria;
    this.paginaActual = 1; 
    
    // 2. Si es GENERAL, cargamos todo. Si no, filtramos.
    if (categoria === 'GENERAL') {
      this.productosFiltrados = [...this.productos];
    } else {
      this.productosFiltrados = this.productos.filter(
        p => p.categoria.toUpperCase() === categoria.toUpperCase()
      );
    }
    
    this.actualizarPaginacion();
  }

  actualizarPaginacion() {
    const inicio = (this.paginaActual - 1) * this.itemsPorPagina;
    const fin = inicio + this.itemsPorPagina;
    this.productosPaginados = this.productosFiltrados.slice(inicio, fin);
  }

  cambiarPagina(incremento: number) {
    const totalPaginas = Math.ceil(this.productosFiltrados.length / this.itemsPorPagina);
    const nuevaPagina = this.paginaActual + incremento;
    
    if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
      this.paginaActual = nuevaPagina;
      this.actualizarPaginacion();
    }
  }

  agregarAlCarrito(producto: ProductoCandy) {
    producto.cantidad = 1;
  }

  modificarCantidad(producto: ProductoCandy, incremento: number) {
    producto.cantidad += incremento;
    if (producto.cantidad < 0) {
      producto.cantidad = 0;
    }
  }
  
  irAlResumen() {
    // 1. Filtramos solo los productos que el usuario sumó (cantidad mayor a 0)
    const candySeleccionado = this.productos.filter(p => p.cantidad > 0);

    // 2. Guardamos esos productos en nuestra "caja fuerte" (el signal del servicio)
    // El método .update() nos permite modificar solo la parte de 'candy' sin borrar la película o las entradas
    this.supabase.carrito.update(estadoActual => ({
      ...estadoActual,
      candy: candySeleccionado
    }));

    // 3. Navegamos al resumen
    this.router.navigate(['/resumen']); 
  }

}