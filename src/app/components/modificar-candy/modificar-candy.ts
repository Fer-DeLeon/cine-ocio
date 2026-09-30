import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { SupabaseService } from '../../../services/supabase';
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

  // Control de la pestaña activa (Agregar, Modificar, Eliminar)
  pestanaActiva: 'agregar' | 'modificar' | 'eliminar' = 'agregar';
  
  listaProductos: any[] = [];
  archivoImagen: File | null = null;
  procesando: boolean = false;
  productoSeleccionadoId: string = '';

  // Formulario Reactivo con las características del boceto[cite: 13]
candyForm: FormGroup = this.fb.group({
    id: [null],
    nombre: ['', Validators.required],
    categoria: ['', Validators.required],
    tamano: ['', Validators.required],
    precio: [null, [Validators.required, Validators.min(1)]],
    puntos: [null, [Validators.required, Validators.min(0)]], // <-- NUEVO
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
        puntos: producto.puntos || 0, // <-- NUEVO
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
      alert('Por favor completá todos los campos obligatorios correctamente.');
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
        alert('¡Producto agregado al Candy!');
      } else if (this.pestanaActiva === 'modificar') {
        await this.supabase.actualizarProductoCandy(datos.id, datos);
        alert('¡Producto modificado con éxito!');
      }
      
      await this.cargarProductos();
      this.resetearFormulario();
    } catch (error) {
      alert('Error al guardar el producto.');
    } finally {
      this.procesando = false;
    }
  }

  async eliminarProducto() {
    if (!this.productoSeleccionadoId) return;

    const confirmar = confirm('¿Estás seguro de eliminar este producto definitivamente?');
    if (confirmar) {
      this.procesando = true;
      try {
        await this.supabase.eliminarProductoCandy(Number(this.productoSeleccionadoId));
        alert('Producto eliminado.');
        await this.cargarProductos();
        this.resetearFormulario();
      } catch (error) {
        alert('Error al eliminar.');
      } finally {
        this.procesando = false;
      }
    }
  }
}