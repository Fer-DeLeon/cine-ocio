import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AlertaService } from '../../../services/alerta.service'; // Ajustá la ruta si es necesario

@Component({
  selector: 'app-modal-alerta',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './modal-alerta.html',
  styleUrl: './modal-alerta.css'
})
export class ModalAlertaComponent {
  alerta = inject(AlertaService);
}