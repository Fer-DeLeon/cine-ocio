import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service'; // <-- Importamos el servicio
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-modificar-candy',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BotonVolverComponent],
  templateUrl: './modificar-candy.html',
  styleUrl: './modificar-candy.css'
})
export class ModificarCandyComponent implements OnInit {
  supabase = inject(SupabaseService);
  fb = inject(FormBuilder);
  alerta = inject(AlertaService); // <-- Inyectamos el servicio

  // Control de la pestaña activa (Agregar, Modificar, Eliminar)
  pestanaActiva: 'agregar' | 'modificar' | 'eliminar' = 'agregar';
  
  listaProductos: any[] = [];
  archivoImagen: File | null = null;
  procesando: boolean = false;
  productoSeleccionadoId: string = '';

  // Formulario Reactivo
  candyForm: FormGroup = this.fb.group({
    id: [null],
    nombre: ['', Validators.required],
    categoria: ['', Validators.required],
    tamano: ['', Validators.required],
    precio: [null, [Validators.required, Validators.min(1)]],
    puntos: [null, [Validators.required, Validators.min(0)]], 
    imagen: [''] 
  });

  async ngOnInit() {
    await this.cargarProductos();
  }

  async cargarProductos() {
    this.listaProductos = await this.supabase.getProductosCandy();
  }

  cambiarPestana(pestana: 'agregar' | 'modificar' | 'eliminar') {
    this.pestanaActiva = pestana;
    this.resetearFormulario();
  }

  resetearFormulario() {
    this.candyForm.reset({ categoria: '', tamano: '' });
    this.archivoImagen = null;
    this.productoSeleccionadoId = '';
  }

  alSeleccionarProducto(event: any) {
    const id = event.target.value;
    this.productoSeleccionadoId = id;

    if (!id) {
      this.candyForm.reset({ categoria: '', tamano: '' });
      return;
    }

    const producto = this.listaProductos.find(p => p.id == id);
    if (producto) {
      this.candyForm.patchValue({
        id: producto.id,
        nombre: producto.nombre,
        categoria: producto.categoria,
        tamano: producto.tamano,
        precio: producto.precio,
        puntos: producto.puntos || 0,
        imagen: producto.imagen
      });
    }
  }

  alSeleccionarArchivo(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.archivoImagen = file;
    }
  }

  async guardarProducto() {
    if (this.candyForm.invalid) {
      this.alerta.mostrar('Por favor completá todos los campos obligatorios correctamente.', 'info');
      return;
    }

    this.procesando = true;
    const datos = { ...this.candyForm.value };

    try {
      // Subida al Storage si hay archivo nuevo
      if (this.archivoImagen) {
        const url = await this.supabase.subirImagenCandy(this.archivoImagen);
        if (url) datos.imagen = url;
      }

      if (this.pestanaActiva === 'agregar') {
        delete datos.id;
        await this.supabase.agregarProductoCandy(datos);
        this.alerta.mostrar('¡Producto agregado al Candy!', 'exito');
      } else if (this.pestanaActiva === 'modificar') {
        await this.supabase.actualizarProductoCandy(datos.id, datos);
        this.alerta.mostrar('¡Producto modificado con éxito!', 'exito');
      }
      
      await this.cargarProductos();
      this.resetearFormulario();
    } catch (error) {
      this.alerta.mostrar('Error al guardar el producto.', 'error');
    } finally {
      this.procesando = false;
    }
  }

  async eliminarProducto() {
    if (!this.productoSeleccionadoId) return;

    // Usamos el confirm personalizado
    const confirmar = await this.alerta.confirmar('¿Estás seguro de eliminar este producto definitivamente?');
    
    if (confirmar) {
      this.procesando = true;
      try {
        await this.supabase.eliminarProductoCandy(Number(this.productoSeleccionadoId));
        this.alerta.mostrar('Producto eliminado.', 'exito');
        await this.cargarProductos();
        this.resetearFormulario();
      } catch (error) {
        this.alerta.mostrar('Error al eliminar.', 'error');
      } finally {
        this.procesando = false;
      }
    }
  }
}