import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { SupabaseService } from '../../../services/supabase';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import html2pdf from 'html2pdf.js'; // <-- Importamos la librería para el PDF

@Component({
  selector: 'app-panel-admin',
  standalone: true,
  imports: [CommonModule, RouterModule, FormsModule, BotonVolverComponent],
  templateUrl: './panel-admin.html',
  styleUrl: './panel-admin.css'
})
export class PanelAdminComponent implements OnInit {
  http = inject(HttpClient);
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);

  menuAbierto: string = '';
  descuentoPrimeraCompra: number = 20;
  nuevoDescuentoEdad: number = 0;
  nuevaEdadMinima: number = 50;
  precioComboDestacado: number = 5000; 
  precioComun: number = 16000;
  puntosComun: number = 32000;
  precioVip: number = 25000;
  puntosVip: number = 50000;
  precioDisca: number = 8000;
  puntosDisca: number = 16000;

  busqueda = '';
  peliculaEncontrada: any = null; 
  apiKey = 'fc9f4929df522ea4cc0981cc54a29b1e'; 

  pestanaPuntos: 'entradas' | 'candy' = 'entradas';
  listaProductosCandyPuntos: any[] = [];
  itemPuntosSeleccionado: any = null;
  nuevoValorPuntos: number = 0;

  listaEntradasPuntos = [
    { id: 'comun', nombre: 'Entrada Común', puntos: 500 },
    { id: 'vip', nombre: 'Entrada VIP', puntos: 700 }
  ];

  // --- VARIABLES PARA EL REPORTE ---
  reporteDiario: any[] = [];
  totalHistorico: number = 0;
  entradasHistoricas: number = 0;

  async toggleAcordeon(menu: string) {
    if (this.menuAbierto === menu) {
      this.menuAbierto = '';
    } else {
      this.menuAbierto = menu;
      
      if (menu === 'puntos') {
        this.listaProductosCandyPuntos = await this.supabase.getProductosCandy();
      }
      // Al abrir la pestaña de reportes, disparamos el cálculo
      if (menu === 'reportes') {
        await this.generarReporteDiario();
      }
    }
  }

  async ngOnInit() {
    await this.supabase.cargarConfiguraciones();
    this.descuentoPrimeraCompra = this.supabase.descuentoGlobal(); 
    this.nuevoDescuentoEdad = this.supabase.descuentoEdad();
    this.nuevaEdadMinima = this.supabase.edadMinima();
    this.precioComun = this.supabase.precioComun();
    this.puntosComun = this.supabase.puntosComun();
    this.precioVip = this.supabase.precioVip();
    this.puntosVip = this.supabase.puntosVip();
    this.precioDisca = this.supabase.precioDisca();
    this.puntosDisca = this.supabase.puntosDisca();
    
    this.cargarListaCandy();
  }

  // --- LÓGICA DE REPORTE MATEMÁTICO ---
  async generarReporteDiario() {
    const tickets = await this.supabase.getReporteFacturacion();
    const agrupado: { [fecha: string]: { total: number, cantidad: number } } = {};

    this.totalHistorico = 0;
    this.entradasHistoricas = 0;

    tickets.forEach((t: any) => {
      // Usamos fecha_compra (o created_at) y extraemos solo la parte del día (YYYY-MM-DD)
      const campoFecha = t.fecha_compra || t.created_at;
      const fecha = campoFecha ? campoFecha.split('T')[0] : 'Sin Fecha';

      if (!agrupado[fecha]) {
        agrupado[fecha] = { total: 0, cantidad: 0 };
      }
      
      agrupado[fecha].total += (t.total || 0);
      agrupado[fecha].cantidad += 1; // Asumimos 1 ticket = 1 transacción de entrada

      this.totalHistorico += (t.total || 0);
      this.entradasHistoricas += 1;
    });

    // Convertimos el objeto a un arreglo y lo ordenamos de más reciente a más viejo
    this.reporteDiario = Object.keys(agrupado).map(fecha => ({
      fecha,
      cantidad: agrupado[fecha].cantidad,
      facturacion: agrupado[fecha].total
    })).sort((a, b) => b.fecha.localeCompare(a.fecha));

    this.cdr.detectChanges();
  }

  // --- EXPORTACIÓN DE REPORTES ---
  descargarReporte(formato: string) {
    if (formato === 'pdf') {
      const elemento = document.getElementById('tabla-reporte-pdf');
      if (!elemento) return;

      // AGREGAMOS EL ": any" ACÁ PARA QUE TYPESCRIPT NO MOLESTE
      const opcionesPdf: any = {
        margin: 10,
        filename: 'Reporte_Facturacion_CineOcio.pdf',
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2 },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
      };

      html2pdf().set(opcionesPdf).from(elemento).save();
    } 
  else if (formato === 'excel') {
      // Usamos punto y coma (;) como separador para que Excel en Argentina lo lea bien
      let csv = 'Fecha;Transacciones (Tickets);Facturacion Total ($)\n';
      
      this.reporteDiario.forEach(fila => {
        csv += `${fila.fecha};${fila.cantidad};${fila.facturacion}\n`;
      });
      csv += `TOTAL HISTORICO;${this.entradasHistoricas};${this.totalHistorico}\n`;

      // Agregamos el BOM (\uFEFF) para que Excel reconozca correctamente los acentos si los hubiera
      const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Reporte_Facturacion_CineOcio.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    }
  }

  async cargarListaCandy() {
    this.listaProductosCandyPuntos = await this.supabase.getProductosCandy();
  }
  
  async guardarDescuento() {
    try {
      await this.supabase.actualizarDescuentoGlobal(this.descuentoPrimeraCompra);
      alert(`¡Descuento actualizado exitosamente al ${this.descuentoPrimeraCompra}% en la base de datos!`);
    } catch (error) {
      alert('Hubo un error al actualizar el descuento.');
    }
  }

  guardarPrecioCombo() {
    // Le enviamos el nuevo precio al servicio
    this.supabase.actualizarPrecioCombo(this.precioComboDestacado);
    
    alert(`¡Precio del combo destacado actualizado a $${this.precioComboDestacado}!`);
  }

  // --- FUNCIONES DE BÚSQUEDA Y GUARDADO DE PELÍCULAS ---
  buscarEnApiExterna() {
    const url = `https://api.themoviedb.org/3/search/movie?api_key=${this.apiKey}&query=${this.busqueda}&language=es-ES`;
    
    this.http.get<any>(url).subscribe((respuesta: any) => {
      if (respuesta.results && respuesta.results.length > 0) {
        this.peliculaEncontrada = respuesta.results[0];
        
        const detallesUrl = `https://api.themoviedb.org/3/movie/${this.peliculaEncontrada.id}?api_key=${this.apiKey}&language=es-ES`;
        
        this.http.get<any>(detallesUrl).subscribe((detalles: any) => {
          this.peliculaEncontrada.duracionReal = detalles.runtime;
        });
      } else {
        this.peliculaEncontrada = null;
        alert('No se encontraron películas con ese nombre.');
      }
    });
  }

  async guardarEnCineOcio() {
    if (!this.peliculaEncontrada) return;

    const tmdbGeneros: { [key: number]: string } = {
      28: "Acción", 12: "Aventura", 16: "Animación", 35: "Comedia",
      80: "Crimen", 99: "Documental", 18: "Drama", 10751: "Familia",
      14: "Fantasía", 36: "Historia", 27: "Terror", 10402: "Música",
      9648: "Misterio", 10749: "Romance", 878: "Ciencia Ficción",
      10770: "Película de TV", 53: "Suspense", 10752: "Bélica", 37: "Western"
    };

    // --- MAGIA MATEMÁTICA: FORZAR AL JUEVES ---
    let fechaEstrenoFinal = null;
    
    if (this.peliculaEncontrada.release_date) {
      // Leemos la fecha de TMDB asegurando la zona horaria neutral
      const fechaTMDB = new Date(this.peliculaEncontrada.release_date + 'T00:00:00');
      
      // getDay() devuelve de 0 (Domingo) a 6 (Sábado). El jueves es el 4.
      const diaSemana = fechaTMDB.getDay(); 
      
      if (diaSemana !== 4) {
        // Si no es jueves, calculamos la diferencia y la ajustamos.
        // Ej: Si es miércoles (3), 4 - 3 = +1 día. Si es sábado (6), 4 - 6 = -2 días.
        const diferencia = 4 - diaSemana;
        fechaTMDB.setDate(fechaTMDB.getDate() + diferencia);
      }
      
      // Convertimos la fecha ajustada de vuelta a texto (YYYY-MM-DD) para Supabase
      fechaEstrenoFinal = fechaTMDB.toISOString().split('T')[0];
    }
    // ------------------------------------------

    const nuevaPelicula = {
      titulo: this.peliculaEncontrada.title,
      sinopsis: this.peliculaEncontrada.overview,
      imagen: `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      banner: this.peliculaEncontrada.backdrop_path 
        ? `https://image.tmdb.org/t/p/w1280${this.peliculaEncontrada.backdrop_path}` 
        : `https://image.tmdb.org/t/p/w500${this.peliculaEncontrada.poster_path}`,
      duracion: this.peliculaEncontrada.duracionReal, 
      genero: this.peliculaEncontrada.genre_ids && this.peliculaEncontrada.genre_ids.length > 0
        ? this.peliculaEncontrada.genre_ids.map((id: number) => tmdbGeneros[id]).join(', ')
        : 'Sin especificar',
      // Guardamos la fecha ya filtrada y obligada a ser jueves
      fecha_estreno: fechaEstrenoFinal
    };

    const exito = await this.supabase.insertarPelicula(nuevaPelicula);
    if (exito) {
      alert('¡Película agregada exitosamente a la cartelera de Cine Ocio!');
      this.peliculaEncontrada = null; 
      this.busqueda = '';
    }
  }

  async guardarConfiguracionEdad() {
    try {
      // 1. Forzamos la conversión a números reales
      const descuento = Number(this.nuevoDescuentoEdad);
      const edad = Number(this.nuevaEdadMinima);

      // 2. Los enviamos al servicio
      await this.supabase.actualizarDescuentoEdad(descuento, edad);
      alert('¡Descuento automático por edad actualizado correctamente en la base de datos!');
    } catch (error) {
      alert('Hubo un error al actualizar. Mirá la consola para más detalles.');
    }
  }

  autoCalcularPuntos(tipo: string) {
    if (tipo === 'comun') this.puntosComun = this.precioComun * 2;
    if (tipo === 'vip') this.puntosVip = this.precioVip * 2;
    if (tipo === 'disca') this.puntosDisca = this.precioDisca * 2;
  }

  async guardarPreciosEntradas() {
    try {
      const datos = {
        precio_comun: this.precioComun,
        puntos_comun: this.puntosComun,
        precio_vip: this.precioVip,
        puntos_vip: this.puntosVip,
        precio_discapacitados: this.precioDisca,
        puntos_discapacitados: this.puntosDisca
      };
      
      await this.supabase.actualizarPreciosEntradas(datos);
      alert('¡Precios y puntos de entradas actualizados correctamente!');
    } catch (error) {
      console.error(error);
      alert('Hubo un error al guardar la configuración.');
    }
  }

}