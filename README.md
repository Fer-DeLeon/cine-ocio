# PrimerParcial

# Cine Ocio

Trabajo Práctico 1 de **Programación IV** (2026, 2.º cuatrimestre). Alumno: **De León Fernando**.

Es una aplicación web para un cine. Los clientes ven la cartelera, eligen la función y las butacas, compran candy y descargan la entrada en PDF con un código QR. El cine administra películas, funciones, precios, productos y empleados desde paneles con permisos.

🔗 **App desplegada:** https://proyecto-cine-jet.vercel.app

---

## Tecnologías

| Qué | Para qué |
| --- | --- |
| **Angular 22** (componentes standalone, signals) | El front de la aplicación |
| **Supabase** | Base de datos (Postgres), usuarios (Auth), imágenes (Storage), tiempo real (Realtime) y Edge Functions |
| **PWA** (service worker de Angular) | Que se pueda instalar y reciba notificaciones push |
| **Vercel** | Publicar la app |
| **TMDB API** | Buscar datos de películas al cargarlas desde el admin |
| `html2pdf.js` | Generar el PDF de la entrada y del reporte de facturación |
| `angularx-qrcode` | Dibujar el QR de la entrada |
| `chart.js` | Gráficos de películas más vistas y productos más vendidos |

---

## Arquitectura

La app está dividida en tres partes: el **front en Angular**, **Supabase** como backend y las **Edge Functions** para lo que tiene que correr en el servidor.

**Idea general:** los componentes no hablan directo con la base. Le piden todo al servicio `SupabaseService`, así la lógica queda en un solo lugar.

### Base de datos (tablas principales)

| Tabla | Qué guarda |
| --- | --- |
| `peliculas` | Datos de cada película, funciones, formatos, idiomas, preventa y restricción de edad |
| `tickets` | Cada compra: película, función, butacas, candy, total, crédito y puntos usados, estado y validación |
| `asientos_ocupados` | Una fila por butaca vendida (con `UNIQUE` para que no se venda dos veces) |
| `Usuarios` | Datos del registro, rol, puntos y crédito |
| `roles`, `permisos`, `rol_permisos` | Roles configurables y qué permisos tiene cada uno |
| `productos_candy` | Productos del candy bar con categoría, precio y puntos |
| `configuraciones` | Precios de las entradas (común, VIP, discapacidad), puntos de canje y descuentos (primera compra, por edad, combo destacado) |
| `resenas` | Calificación con estrellas y comentario de cada película |
| `propuestas_peliculas` | Películas que proponen los clientes |
| `lista_espera` | Fila de espera de una función llena |
| `funciones_canceladas` | Funciones suspendidas por el cine |
| `historial_puntos` | Puntos ganados y canjeados |
| `log_actividad` | Quién hizo qué y cuándo (panel de actividades) |
| `suscripciones_push`, `Suscripciones_Notificaciones` | Suscripciones para las notificaciones push |

---

## Roles

| Rol | Qué puede hacer |

| Cliente (registrado) | Comprar, sumar y canjear puntos, usar crédito, cancelar hasta 2 h antes, reseñar, proponer películas, anotarse en la lista de espera |
| Cliente anónimo | Comprar entradas y candy (sin puntos ni crédito) |
| Empleado | Validar entradas y candy (QR o código a mano) |
| Supervisor | Funciones y salas: cronograma y suspensión de funciones |
| Admin | Todo, incluso crear roles y asignar permisos |

También hay roles intermedios (controlador de cartelera, gerente de precios, facturación) y se pueden crear roles nuevos desde el panel admin.

---

## Pendiente / mejoras

- Mapa del cine con la ubicación de la sala (el cliente no había dado el visto bueno).
