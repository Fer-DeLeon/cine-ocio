import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { AlertaService } from '../../../services/alerta.service';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import { SelectorDiaComponent } from '../selector-dia/selector-dia';

/** Validador: el array de géneros tiene que tener al menos uno elegido. */
function alMenosUnGenero(control: AbstractControl): ValidationErrors | null {
  const valor = control.value as string[];
  return Array.isArray(valor) && valor.length > 0 ? null : { sinGenero: true };
}

@Component({
  selector: 'app-crear-pelicula',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BotonVolverComponent, SelectorDiaComponent],
  templateUrl: './crear-pelicula.html',
  styleUrl: './crear-pelicula.css'
})
export class CrearPeliculaComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private supabase = inject(SupabaseService);
  private alerta = inject(AlertaService);
  private cdr = inject(ChangeDetectorRef);

  // Los mismos géneros que usamos al traer películas de TMDB
  readonly generosDisponibles = [
    'Acción', 'Aventura', 'Animación', 'Comedia', 'Crimen', 'Documental', 'Drama', 'Familia',
    'Fantasía', 'Historia', 'Terror', 'Música', 'Misterio', 'Romance', 'Ciencia Ficción',
    'Suspense', 'Bélica', 'Western'
  ];
  readonly clasificaciones = ['ATP', '+13', '+18'];

  form = this.fb.group({
    titulo: ['', [Validators.required, Validators.maxLength(100)]],
    sinopsis: ['', [Validators.required, Validators.minLength(20), Validators.maxLength(1000)]],
    duracion: [null as number | null, [Validators.required, Validators.min(30), Validators.max(300)]],
    generos: [[] as string[], alMenosUnGenero],
    restriccion_edad: ['ATP', Validators.required],
    fecha_estreno: [this.proximoJueves(), Validators.required]
  });

  archivoPoster: File | null = null;
  archivoBanner: File | null = null;
  previewPoster: string | null = null;
  previewBanner: string | null = null;

  guardando = false;
  intentoGuardar = false;
  vieneDePropuesta = false;

  ngOnInit() {
    // Si viene de "Aceptar propuesta", completamos título y sinopsis con lo que mandó el cliente
    const params = this.route.snapshot.queryParamMap;
    const titulo = params.get('titulo');
    const sinopsis = params.get('sinopsis');
    if (titulo || sinopsis) {
      this.vieneDePropuesta = true;
      this.form.patchValue({ titulo: titulo ?? '', sinopsis: sinopsis ?? '' });
    }
  }

  // ----- Géneros y clasificación (botones) -----

  generoElegido(genero: string): boolean {
    return (this.form.value.generos ?? []).includes(genero);
  }

  toggleGenero(genero: string) {
    const actuales = this.form.value.generos ?? [];
    const nuevos = actuales.includes(genero) ? actuales.filter(g => g !== genero) : [...actuales, genero];
    this.form.controls.generos.setValue(nuevos);
    this.form.controls.generos.markAsTouched();
  }

  elegirClasificacion(valor: string) {
    this.form.controls.restriccion_edad.setValue(valor);
  }

  // ----- Fecha de estreno -----

  elegirFechaEstreno(iso: string | null) {
    this.form.controls.fecha_estreno.setValue(iso);
  }

  /** Igual que con TMDB: los estrenos van al jueves de esa semana. */
  get fechaEstrenoAjustada(): string | null {
    const iso = this.form.value.fecha_estreno;
    if (!iso) return null;
    const [anio, mes, dia] = iso.split('-').map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    fecha.setDate(fecha.getDate() + (4 - fecha.getDay()));   // 4 = jueves
    return this.aIso(fecha);
  }

  get textoEstreno(): string {
    return SelectorDiaComponent.formatear(this.fechaEstrenoAjustada, '—');
  }

  // ----- Imágenes -----

  alElegirImagen(event: Event, tipo: 'poster' | 'banner') {
    const archivo = (event.target as HTMLInputElement).files?.[0];
    if (!archivo) return;

    if (!archivo.type.startsWith('image/')) {
      this.alerta.mostrar('El archivo tiene que ser una imagen.', 'error');
      return;
    }

    const lector = new FileReader();
    lector.onload = () => {
      if (tipo === 'poster') {
        this.archivoPoster = archivo;
        this.previewPoster = lector.result as string;
      } else {
        this.archivoBanner = archivo;
        this.previewBanner = lector.result as string;
      }
      this.cdr.detectChanges();
    };
    lector.readAsDataURL(archivo);
  }

  quitarBanner() {
    this.archivoBanner = null;
    this.previewBanner = null;
  }

  // ----- Guardar -----

  campoInvalido(campo: string): boolean {
    const control = this.form.get(campo);
    return !!control && control.invalid && (control.touched || this.intentoGuardar);
  }

  async crearPelicula() {
    this.intentoGuardar = true;
    this.form.markAllAsTouched();

    if (this.form.invalid || !this.archivoPoster) {
      this.alerta.mostrar('Revisá los campos marcados en rojo (el póster es obligatorio).', 'error');
      return;
    }

    const valores = this.form.getRawValue();
    const titulo = (valores.titulo ?? '').trim();

    this.guardando = true;
    this.cdr.detectChanges();

    try {
      if (await this.supabase.existePeliculaConTitulo(titulo)) {
        this.alerta.mostrar(`Ya existe una película llamada "${titulo}" en la cartelera.`, 'error');
        return;
      }

      // Subimos las imágenes. Si no hay banner, se usa el póster (igual que con TMDB).
      const urlPoster = await this.supabase.subirImagenPelicula(this.archivoPoster, 'posters');
      const urlBanner = this.archivoBanner
        ? await this.supabase.subirImagenPelicula(this.archivoBanner, 'banners')
        : urlPoster;

      const id = await this.supabase.crearPeliculaManual({
        titulo,
        sinopsis: (valores.sinopsis ?? '').trim(),
        imagen: urlPoster,
        banner: urlBanner,
        duracion: Number(valores.duracion),
        genero: (valores.generos ?? []).join(', '),
        fecha_estreno: this.fechaEstrenoAjustada,
        restriccion_edad: valores.restriccion_edad
      });

      this.alerta.mostrar(`¡"${titulo}" creada! Ahora cargale los horarios.`, 'exito');
      // Vamos directo a "Modificar películas" con la película ya elegida
      this.router.navigate(['/admin/modificar-peliculas'], { queryParams: { id } });
    } catch (error: any) {
      console.error('Error al crear la película:', error);
      this.alerta.mostrar(error?.message || 'No se pudo crear la película.', 'error');
    } finally {
      this.guardando = false;
      this.cdr.detectChanges();
    }
  }

  // ----- Utilidades -----

  private proximoJueves(): string {
    const fecha = new Date();
    fecha.setHours(0, 0, 0, 0);
    fecha.setDate(fecha.getDate() + ((4 - fecha.getDay() + 7) % 7));
    return this.aIso(fecha);
  }

  private aIso(fecha: Date): string {
    return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  }
}
