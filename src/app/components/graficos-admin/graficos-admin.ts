import { Component, OnInit, inject, ViewChild, ElementRef } from '@angular/core';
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

  tipoReporte: string = 'vistas'; // 'vistas' o 'ventas'
  filtroTiempo: string = 'semana'; // 'semana' o 'mes'
  
  datosTablaCandy: { nombre: string, cantidad: number }[] = [];
  chartInstancia: any;

  // Hacemos referencia al canvas del HTML para dibujar el gráfico
  @ViewChild('graficoCanvas') graficoCanvas!: ElementRef;

  async ngOnInit() {
    // 1. Leemos la URL para saber si el admin hizo clic en Películas o en Candy
    this.route.url.subscribe(urlSegment => {
      // urlSegment[1] porque la ruta es graficos/vistas (posición 1)
      this.tipoReporte = urlSegment[urlSegment.length - 1].path; 
    });

    // 2. Leemos los QueryParams para saber si es semana o mes
    this.route.queryParams.subscribe(async params => {
      this.filtroTiempo = params['filtro'] || 'semana';
      await this.generarEstadisticas();
    });
  }

  async generarEstadisticas() {
    // Traemos todos los tickets usando la función que hicimos en el paso anterior
    const tickets = await this.supabase.getReporteFacturacion();
    
    // Filtramos matemáticamente por fechas
    const ahora = new Date();
    const diasRestar = this.filtroTiempo === 'semana' ? 7 : 30;
    const fechaLimite = new Date();
    fechaLimite.setDate(ahora.getDate() - diasRestar);

    const ticketsFiltrados = tickets.filter((t: any) => {
      const fechaTicket = new Date(t.created_at || t.fecha_compra);
      return fechaTicket >= fechaLimite;
    });

    // Derivamos la lógica según la pantalla
    if (this.tipoReporte === 'vistas') {
      this.procesarVistas(ticketsFiltrados);
    } else {
      this.procesarVentasCandy(ticketsFiltrados);
    }
  }

  procesarVistas(tickets: any[]) {
    const conteoPeliculas: { [nombre: string]: number } = {};

    tickets.forEach(t => {
      if (t.pelicula) {
        // Si la película ya existe, suma 1, sino empieza en 1
        conteoPeliculas[t.pelicula] = (conteoPeliculas[t.pelicula] || 0) + 1;
      }
    });

    const labels = Object.keys(conteoPeliculas);
    const data = Object.values(conteoPeliculas);

    // Damos un pequeño respiro para que Angular renderice el <canvas> en el DOM
    setTimeout(() => this.dibujarGrafico(labels, data), 100);
  }

  procesarVentasCandy(tickets: any[]) {
    const conteoCandy: { [nombre: string]: number } = {};

    tickets.forEach(t => {
      // Nos aseguramos de que el ticket tenga productos guardados
      if (t.candy && Array.isArray(t.candy)) {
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
  }

  dibujarGrafico(labels: string[], data: number[]) {
    if (this.chartInstancia) {
      this.chartInstancia.destroy();
    }

    if (!this.graficoCanvas) return;

    // Paleta de colores vibrantes para que cada película resalte en el fondo oscuro
    const paletaColores = [
      '#cda434', // Dorado Cine Ocio
      '#4CAF50', // Verde
      '#2196F3', // Azul
      '#E91E63', // Rosa brillante
      '#9C27B0', // Púrpura
      '#3700ff', // Naranja
      '#00BCD4', // Cian
      '#F44336'  // Rojo
    ];

    const ctx = this.graficoCanvas.nativeElement.getContext('2d');
    this.chartInstancia = new Chart(ctx, {
      type: 'doughnut', // Podés cambiarlo a 'pie' si preferís el círculo completo sólido
      data: {
        labels: labels, // Los nombres de las películas para la leyenda
        datasets: [{
          data: data,
          backgroundColor: paletaColores.slice(0, data.length), // Asigna un color por peli
          borderColor: '#1e1e1e', // Color del borde (igual al fondo de tu caja para que separe las porciones)
          borderWidth: 2,
          hoverOffset: 4 // Hace que la porción sobresalga al pasar el mouse
        }]
      },
      options: {
        responsive: true,
        // Mantiene un buen tamaño del gráfico para que entre la leyenda al lado
        maintainAspectRatio: false, 
        plugins: {
          legend: { 
            display: true, 
            position: 'right', // Coloca la referencia de colores a la derecha
            labels: { 
              color: '#ccc',
              font: { size: 14, family: 'sans-serif' },
              padding: 20
            } 
          }
        }
      }
      });
  }}