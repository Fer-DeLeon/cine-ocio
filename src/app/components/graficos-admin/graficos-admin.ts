import { Component, OnInit, inject, ViewChild, ElementRef, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { SupabaseService } from '../../../services/supabase';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import Chart from 'chart.js/auto';

@Component({
  selector: 'app-graficos-admin',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent],
  templateUrl: './graficos-admin.html',
  styleUrl: './graficos-admin.css'
})
export class GraficosAdminComponent implements OnInit {
  route = inject(ActivatedRoute);
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);

  tipoReporte: string = 'vistas'; 
  filtroTiempo: 'semana' | 'mes' = 'semana';   
  datosTablaCandy: { nombre: string, cantidad: number }[] = [];
  chartInstancia: any;

  // ===== Navegación por períodos =====
  // desplazamiento = 0 → semana/mes actual; -1 → el anterior; -2 → el anterior a ese...
  desplazamiento = 0;
  etiquetaPeriodo = '';
  hayDatos = true;
  private todosLosTickets: any[] = [];

  /** Día en que empieza la semana: 1 = lunes (si se quisiera la semana del cine, 4 = jueves). */
  private static readonly INICIO_SEMANA = 1;

  // Hace el gráfico.
  @ViewChild('graficoCanvas') graficoCanvas!: ElementRef;

  // 1. Leemos la URL para saber si el admin hizo clic en Películas o en Candy
  async ngOnInit() {
    this.route.url.subscribe(urlSegment => {
      this.tipoReporte = urlSegment[urlSegment.length - 1].path; //urlSegment[1] porque la ruta es graficos/vistas (posición 1) 
    });

    // 2. Leemos los QueryParams para saber si arranca por semana o por mes
    this.route.queryParams.subscribe(async params => {
      this.filtroTiempo = params['filtro'] === 'mes' ? 'mes' : 'semana';
      this.desplazamiento = 0;
      await this.generarEstadisticas();
    });
  }

  async generarEstadisticas() {
    // Traemos los tickets UNA sola vez; al cambiar de período solo se vuelve a filtrar
    if (this.todosLosTickets.length === 0) {
      this.todosLosTickets = await this.supabase.getReporteFacturacion();
    }

    const { desde, hasta } = this.calcularRango();
    this.etiquetaPeriodo = this.armarEtiqueta(desde, hasta);

    const ticketsFiltrados = this.todosLosTickets.filter((t: any) => {
      const fechaTicket = new Date(t.created_at || t.fecha_compra);
      return fechaTicket >= desde && fechaTicket < hasta;
    });

    // Derivamos la lógica según la pantalla
    if (this.tipoReporte === 'vistas') {
      this.procesarVistas(ticketsFiltrados);
    } else {
      this.procesarVentasCandy(ticketsFiltrados);
    }
    this.cdr.detectChanges();
  }

  // ===== Controles de período =====

  periodoAnterior() {
    this.desplazamiento--;
    this.generarEstadisticas();
  }

  periodoSiguiente() {
    if (this.desplazamiento >= 0) return;   // no hay datos a futuro
    this.desplazamiento++;
    this.generarEstadisticas();
  }

  irAlPeriodoActual() {
    this.desplazamiento = 0;
    this.generarEstadisticas();
  }

  /** Rango [desde, hasta) del período elegido. 'hasta' NO se incluye (es el inicio del período siguiente). */
  private calcularRango(): { desde: Date, hasta: Date } {
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);

    if (this.filtroTiempo === 'semana') {
      const diasDesdeInicio = (hoy.getDay() - GraficosAdminComponent.INICIO_SEMANA + 7) % 7;
      const desde = new Date(hoy);
      desde.setDate(hoy.getDate() - diasDesdeInicio + this.desplazamiento * 7);
      const hasta = new Date(desde);
      hasta.setDate(desde.getDate() + 7);
      return { desde, hasta };
    }

    const desde = new Date(hoy.getFullYear(), hoy.getMonth() + this.desplazamiento, 1);
    const hasta = new Date(hoy.getFullYear(), hoy.getMonth() + this.desplazamiento + 1, 1);
    return { desde, hasta };
  }

  private armarEtiqueta(desde: Date, hasta: Date): string {
    if (this.filtroTiempo === 'mes') {
      const texto = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(desde);
      return texto.charAt(0).toUpperCase() + texto.slice(1);
    }

    const ultimoDia = new Date(hasta);
    ultimoDia.setDate(hasta.getDate() - 1);
    const mes = (d: Date) => new Intl.DateTimeFormat('es-AR', { month: 'short' }).format(d).replace('.', '');
    const mismoMes = desde.getMonth() === ultimoDia.getMonth();
    return mismoMes
      ? `Del ${desde.getDate()} al ${ultimoDia.getDate()} de ${mes(ultimoDia)} ${ultimoDia.getFullYear()}`
      : `Del ${desde.getDate()} de ${mes(desde)} al ${ultimoDia.getDate()} de ${mes(ultimoDia)} ${ultimoDia.getFullYear()}`;
  }

  procesarVistas(tickets: any[]) {
    const conteoPeliculas: { [nombre: string]: number } = {};

    tickets.forEach(t => {
      if (t.pelicula) {
        // Suma la cantidad de entradas (butacas) del ticket, no 1 por compra
        conteoPeliculas[t.pelicula] = (conteoPeliculas[t.pelicula] || 0) + this.supabase.contarEntradas(t);
      }
    });

    const labels = Object.keys(conteoPeliculas);
    const data = Object.values(conteoPeliculas);

    this.hayDatos = labels.length > 0;
    if (!this.hayDatos) {
      // Sin ventas en el período: borramos el gráfico anterior
      if (this.chartInstancia) {
        this.chartInstancia.destroy();
        this.chartInstancia = null;
      }
      return;
    }

    setTimeout(() => this.dibujarGrafico(labels, data), 100);
  }

  procesarVentasCandy(tickets: any[]) {
    const conteoCandy: { [nombre: string]: number } = {};

    tickets.forEach(t => {

      if (t.candy && Array.isArray(t.candy)) { // Nos aseguram de que el ticket tenga productos guardados
        t.candy.forEach((item: any) => {
          conteoCandy[item.nombre] = (conteoCandy[item.nombre] || 0) + item.cantidad;
        });
      }
    });

    // Convertimos el objeto en un array para armar la tabla y lo ordenamos de Mayor a Menor
    this.datosTablaCandy = Object.keys(conteoCandy).map(nombre => ({
      nombre: nombre,
      cantidad: conteoCandy[nombre]
    })).sort((a, b) => b.cantidad - a.cantidad);
          this.cdr.detectChanges();
  }

  dibujarGrafico(labels: string[], data: number[]) {
    if (this.chartInstancia) {
      this.chartInstancia.destroy();
    }

    if (!this.graficoCanvas) return;

    const paletaColores = [
      '#cda434', 
      '#4CAF50',
      '#2196F3', 
      '#E91E63', 
      '#9C27B0', 
      '#3700ff', 
      '#00BCD4', 
      '#F44336'  
    ];

    const ctx = this.graficoCanvas.nativeElement.getContext('2d');
    this.chartInstancia = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: labels, // Los nombres de las películas para la leyenda
        datasets: [{
          data: data,
          backgroundColor: paletaColores.slice(0, data.length), // Asigna un color por peli
          borderColor: '#1e1e1e',
          borderWidth: 2,
          hoverOffset: 4 // Hace que la porción sobresalga al pasar el mouse
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false, 
        plugins: {
          legend: { 
            display: true, 
            position: 'right',
            labels: { 
              color: '#ccc',
              font: { size: 15, family: 'sans-serif' },
              padding: 15
            } 
          }
        }
      }
      });
  }}