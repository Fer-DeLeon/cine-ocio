import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase';
import { BotonVolverComponent } from '../boton-volver/boton-volver';
import html2pdf from 'html2pdf.js';

@Component({
  selector: 'app-reporte-facturacion',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent],
  templateUrl: './reporte-facturacion.html',
  styleUrl: './reporte-facturacion.css'
})
export class ReporteFacturacionComponent implements OnInit {
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);

  reporteDiario: any[] = [];
  totalHistorico: number = 0;
  entradasHistoricas: number = 0;
  cargando = true;

  async ngOnInit() {
    await this.generarReporteDiario();
  }

  async generarReporteDiario() {
    this.cargando = true;
    const tickets = await this.supabase.getReporteFacturacion();
    const agrupado: { [fecha: string]: { total: number, cantidad: number } } = {};

    this.totalHistorico = 0;
    this.entradasHistoricas = 0;

    tickets.forEach((t: any) => {
      const campoFecha = t.fecha_compra || t.created_at;
      const fecha = campoFecha ? campoFecha.split('T')[0] : 'Sin Fecha';

      if (!agrupado[fecha]) {
        agrupado[fecha] = { total: 0, cantidad: 0 };
      }

      const entradas = this.supabase.contarEntradas(t);   // 1 ticket con 4 butacas = 4 entradas

      agrupado[fecha].total += (t.total || 0);
      agrupado[fecha].cantidad += entradas;

      this.totalHistorico += (t.total || 0);
      this.entradasHistoricas += entradas;
    });

    this.reporteDiario = Object.keys(agrupado).map(fecha => ({
      fecha,
      cantidad: agrupado[fecha].cantidad,
      facturacion: agrupado[fecha].total
    })).sort((a, b) => b.fecha.localeCompare(a.fecha));

    this.cargando = false;
    this.cdr.detectChanges();
  }

  descargarReporte(formato: string) {
    if (formato === 'pdf') {
      const elemento = document.getElementById('tabla-reporte-pdf');
      if (!elemento) return;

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
      let csv = 'Fecha;Entradas vendidas;Facturacion Total ($)\n';

      this.reporteDiario.forEach(fila => {
        csv += `${fila.fecha};${fila.cantidad};${fila.facturacion}\n`;
      });
      csv += `TOTAL HISTORICO;${this.entradasHistoricas};${this.totalHistorico}\n`;

      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Reporte_Facturacion_CineOcio.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    }
  }
}
