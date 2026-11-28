import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SupabaseService } from '../../../services/supabase';
import { BotonVolverComponent } from '../boton-volver/boton-volver';

@Component({
  selector: 'app-panel-actividades',
  standalone: true,
  imports: [CommonModule, BotonVolverComponent],
  templateUrl: './panel-actividades.html',
  styleUrl: './panel-actividades.css'
})
export class PanelActividadesComponent implements OnInit {
  supabase = inject(SupabaseService);
  cdr = inject(ChangeDetectorRef);

  logsActividad: any[] = [];
  cargandoLogs = true;

  async ngOnInit() {
    await this.cargarLogs();
  }

  async cargarLogs() {
    this.cargandoLogs = true;
    this.logsActividad = await this.supabase.getLogsActividad();
    this.cargandoLogs = false;
    this.cdr.detectChanges();
  }
}
