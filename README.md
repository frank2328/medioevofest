# medioevofest
A new brand festival it's born in Cucuta - Colombia

## Batalla

- `/batalla`: dos participantes, puntos en tiempo real y un voto por clic. Ambos botones se bloquean durante dos segundos tras confirmar un voto.
- `/batalla-admin`: nombres, fotos mediante archivo o URL http/https y activación o pausa de la votación. Editar participantes conserva sus puntos.
- Las fotos JPG, PNG y WebP (hasta 10 MB de origen) se redimensionan a un máximo de 480 px y se comprimen a JPEG en el navegador. Se guardan como base64 en Realtime Database, con un límite de 200 KB por cadena. Un archivo seleccionado tiene prioridad sobre el enlace; sin cambios se conserva la foto existente.
- «Poner votos en cero» conserva nombres y fotos. «Limpiar toda la batalla» elimina también los participantes y el historial de intervalos de votación del servidor. Ambas opciones desactivan la votación y actualizan a todos los visitantes en tiempo real.
- Estado de interfaz con Redux Toolkit y React Redux. Datos compartidos en el nodo `battle` de Firebase Realtime Database; requiere permisos de lectura y escritura en ese nodo.
- El bloqueo se conserva al recargar y se comparte entre pestañas mediante localStorage. La transacción también comprueba el intervalo para el identificador de ese navegador.
- El panel sigue el acceso abierto del administrador de ranking existente: todavía no hay autenticación ni reglas de roles incluidas en este repositorio. El intervalo depende del reloj e identificador del navegador; no constituye una protección contra manipulación deliberada.
