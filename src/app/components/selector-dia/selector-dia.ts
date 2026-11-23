import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { CommonModule } from '@angular/common';

interface DiaBoton {
  iso: string;          // 'YYYY-MM-DD'
  diaSemana: string;    // 'JUE'
  numero: number;       // 26
  mes: string;          // 'NOV'
  deshabilitado: boolean;
  esHoy: boolean;
}

/**
 * Selector de días SIN calendario ni scroll (pedido del cliente en el mail del 28/02).
 * Muestra una semana como botones y flechas para pasar de semana.
 *
 * Uso (two-way binding, igual que ngModel):
 *   <app-selector-dia [(valor)]="fecha"></app-selector-dia>
 *   <app-selector-dia [valor]="x" (valorChange)="x = $event" [minimo]="otraFecha" [permitirVacio]="true"></app-selector-dia>
 *
 * Los valores son strings 'YYYY-MM-DD' (el mismo formato que usaba <input type="date">).
 */
@Component({
  selector: 'app-selector-dia',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './selector-dia.html',
  styleUrl: './selector-dia.css'
})
export class SelectorDiaComponent implements OnChanges {
  /** Día elegido ('YYYY-MM-DD') o null. */
  @Input() valor: string | null = null;
  @Output() valorChange = new EventEmitter<string | null>();

  /** Primer día que se puede elegir. Por defecto: hoy. */
  @Input() minimo: string | null = null;
  /** Último día que se puede elegir (opcional). */
  @Input() maximo: string | null = null;

  /** Muestra la opción para dejar el día vacío (ej: fecha de fin "sin fecha"). */
  @Input() permitirVacio = false;
  @Input() textoVacio = 'Sin fecha';

  private inicioSemana: Date = this.hoy();

  private formatoDia = new Intl.DateTimeFormat('es-AR', { weekday: 'short' });
  private formatoMes = new Intl.DateTimeFormat('es-AR', { month: 'short' });
  private formatoTitulo = new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' });

  ngOnChanges(cambios: SimpleChanges) {
    // Al recibir un valor (o un mínimo nuevo) arrancamos mostrando la semana de ese día
    if (cambios['valor'] || cambios['minimo']) {
      // Si el día elegido ya está a la vista, no movemos la semana (evita que "salte" al hacer clic)
      if (this.valor && this.estaVisible(this.valor) && this.inicioSemana >= this.fechaMinima()) return;

      const base = this.valor ? this.desdeIso(this.valor) : this.fechaMinima();
      this.inicioSemana = base < this.fechaMinima() ? this.fechaMinima() : base;
    }
  }

  // ---------- Datos para el template ----------

  get dias(): DiaBoton[] {
    const hoyIso = this.aIso(this.hoy());
    const resultado: DiaBoton[] = [];
    for (let i = 0; i < 7; i++) {
      const fecha = new Date(this.inicioSemana);
      fecha.setDate(fecha.getDate() + i);
      const iso = this.aIso(fecha);
      resultado.push({
        iso,
        diaSemana: this.limpiar(this.formatoDia.format(fecha)),
        numero: fecha.getDate(),
        mes: this.limpiar(this.formatoMes.format(fecha)),
        deshabilitado: !this.estaEnRango(fecha),
        esHoy: iso === hoyIso
      });
    }
    return resultado;
  }

  get tituloSemana(): string {
    const texto = this.formatoTitulo.format(this.inicioSemana);
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  /** Texto corto de una fecha 'YYYY-MM-DD' → 'JUE 26 NOV'. Sirve para mostrarla en otros componentes. */
  static formatear(iso: string | null | undefined, textoVacio = 'Sin fecha'): string {
    if (!iso) return textoVacio;
    const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
    const fecha = new Date(anio, mes - 1, dia);
    const limpiar = (t: string) => t.replace(/\./g, '').toUpperCase();
    const diaSemana = limpiar(new Intl.DateTimeFormat('es-AR', { weekday: 'short' }).format(fecha));
    const nombreMes = limpiar(new Intl.DateTimeFormat('es-AR', { month: 'short' }).format(fecha));
    return `${diaSemana} ${fecha.getDate()} ${nombreMes}`;
  }

  get puedeRetroceder(): boolean {
    return this.inicioSemana > this.fechaMinima();
  }

  get puedeAvanzar(): boolean {
    if (!this.maximo) return true;
    const ultimoVisible = new Date(this.inicioSemana);
    ultimoVisible.setDate(ultimoVisible.getDate() + 6);
    return ultimoVisible < this.desdeIso(this.maximo);
  }

  // ---------- Acciones ----------

  semanaAnterior() {
    if (!this.puedeRetroceder) return;
    const nueva = new Date(this.inicioSemana);
    nueva.setDate(nueva.getDate() - 7);
    this.inicioSemana = nueva < this.fechaMinima() ? this.fechaMinima() : nueva;
  }

  semanaSiguiente() {
    if (!this.puedeAvanzar) return;
    const nueva = new Date(this.inicioSemana);
    nueva.setDate(nueva.getDate() + 7);
    this.inicioSemana = nueva;
  }

  elegir(dia: DiaBoton) {
    if (dia.deshabilitado) return;
    this.valor = dia.iso;
    this.valorChange.emit(dia.iso);
  }

  dejarVacio() {
    this.valor = null;
    this.valorChange.emit(null);
  }

  // ---------- Utilidades de fecha (en hora LOCAL, no UTC) ----------

  private hoy(): Date {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  private fechaMinima(): Date {
    return this.minimo ? this.desdeIso(this.minimo) : this.hoy();
  }

  private estaVisible(iso: string): boolean {
    const fecha = this.desdeIso(iso);
    const ultimo = new Date(this.inicioSemana);
    ultimo.setDate(ultimo.getDate() + 6);
    return fecha >= this.inicioSemana && fecha <= ultimo;
  }

  private estaEnRango(fecha: Date): boolean {
    if (fecha < this.fechaMinima()) return false;
    if (this.maximo && fecha > this.desdeIso(this.maximo)) return false;
    return true;
  }

  private desdeIso(iso: string): Date {
    const [anio, mes, dia] = iso.slice(0, 10).split('-').map(Number);
    return new Date(anio, mes - 1, dia);
  }

  private aIso(fecha: Date): string {
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }

  private limpiar(texto: string): string {
    return texto.replace(/\./g, '').toUpperCase();
  }
}
