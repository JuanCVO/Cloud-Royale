import type { ClientQuestionPayload, QuestionCategory, QuestionRecord } from './types';

type Card = [question: string, correct: string, other: string, another: string, explanation: string];

function pack(category: QuestionCategory, subcategory: string, sourceUrl: string, cards: Card[]): QuestionRecord[] {
  return cards.map(([questionText, correctAnswer, b, c, explanation], i) => ({
    id: 'easy-' + category + '-' + (i + 1),
    category, subcategory, questionText, correctAnswer, explanation, sourceUrl,
    options: [correctAnswer, b, c], difficulty: 'easy', questionType: 'multiple_choice',
    timeLimit: 15, energyReward: 10, validated: true, active: true,
  }));
}

export const VALIDATED_QUESTION_BANK = [
  ...pack('aws_compute', 'La nube', 'https://aws.amazon.com/es/what-is-cloud-computing/', [
    ['¿Qué empresa ofrece AWS?', 'Amazon', 'Apple', 'Nintendo', 'AWS significa Amazon Web Services.'],
    ['En informática, ¿qué es la nube?', 'Servicios por internet', 'Una carpeta local', 'Un tipo de cable', 'La nube permite usar recursos de otros equipos por internet.'],
    ['¿Qué hace el servidor de una partida?', 'Coordina el juego', 'Ajusta tu brillo', 'Carga tu batería', 'El servidor mantiene la misma partida para todos.'],
    ['¿Qué puedes alquilar en la nube?', 'Un servidor virtual', 'Un cable USB', 'Un mouse físico', 'Un servidor virtual te permite ejecutar programas a distancia.'],
    ['¿Para qué sirve Amazon EC2?', 'Usar equipos virtuales', 'Crear contraseñas', 'Diseñar emojis', 'EC2 ofrece computadoras virtuales en la nube.'],
    ['¿Qué ejecuta AWS Lambda?', 'Código', 'Listas de música', 'Llamadas de voz', 'Lambda ejecuta pequeñas funciones cuando se necesitan.'],
    ['Llegan más jugadores. ¿Qué puede necesitar el servidor?', 'Más capacidad', 'Más brillo', 'Más volumen', 'Más capacidad ayuda a atender más partidas a la vez.'],
    ['¿Qué hace un procesador?', 'Ejecuta instrucciones', 'Imprime documentos', 'Graba sonidos', 'El procesador realiza los cálculos del equipo.'],
  ]),
  ...pack('ai_bedrock', 'Inteligencia artificial', 'https://aws.amazon.com/es/what-is/artificial-intelligence/', [
    ['¿Qué significan las siglas IA?', 'Inteligencia artificial', 'Imagen amarilla', 'Internet abierto', 'La IA puede reconocer patrones y generar contenido.'],
    ['¿Qué puedes pedirle a una IA que escribe?', 'Un cuento', 'Más memoria RAM', 'Más velocidad de red', 'La IA puede crear texto a partir de tus ideas.'],
    ['¿Con qué aprende una IA a reconocer gatos?', 'Ejemplos de imágenes', 'El brillo del monitor', 'El volumen del celular', 'Las imágenes de ejemplo le ayudan a aprender patrones.'],
    ['¿Qué hace un chatbot?', 'Conversa contigo', 'Enfría el equipo', 'Repara la pantalla', 'Puedes escribirle preguntas y recibir respuestas.'],
    ['¿Qué le darías a una IA para resumir un cuento?', 'El texto del cuento', 'Tu contraseña', 'El nivel de batería', 'Para resumir una historia necesita conocerla.'],
    ['¿Cuál es una instrucción más clara para una IA?', 'Escribe un poema de 4 versos', 'Haz algo', 'Eso de ayer', 'Pedir un formato y una longitud ayuda a obtener el resultado deseado.'],
    ['¿Qué herramienta pasa voz a texto?', 'Dictado por voz', 'Modo avión', 'Linterna', 'El dictado reconoce tus palabras y las escribe.'],
    ['¿Con qué se trabaja en Amazon Bedrock?', 'Modelos de IA', 'Teclados físicos', 'Cables de red', 'Bedrock da acceso a modelos de inteligencia artificial.'],
  ]),
  ...pack('aws_storage', 'Archivos y almacenamiento', 'https://aws.amazon.com/es/what-is/cloud-storage/', [
    ['¿Qué sirve para guardar archivos en AWS?', 'Amazon S3', 'Un parlante', 'Una webcam', 'En S3 puedes guardar fotos, videos y otros archivos.'],
    ['¿Qué suele ocupar más espacio?', 'Un video de una hora', 'Una palabra', 'Un número', 'Un video contiene muchas imágenes y a menudo también sonido.'],
    ['¿Cuál de estos archivos es una foto?', 'playa.jpg', 'canción.mp3', 'tarea.txt', 'JPG es un formato de imagen.'],
    ['¿Cuál es un formato de audio?', 'MP3', 'PNG', 'TXT', 'MP3 se usa para guardar música y otros sonidos.'],
    ['¿Para qué sirve una carpeta?', 'Organizar archivos', 'Aumentar el brillo', 'Hablar por teléfono', 'Puedes agrupar archivos por tema en distintas carpetas.'],
    ['¿Qué haces al subir una foto a la nube?', 'La envías a un servidor', 'La imprimes', 'La giras', 'Subir un archivo es enviarlo desde tu dispositivo.'],
    ['¿Qué haces al descargar un archivo?', 'Lo traes a tu equipo', 'Lo borras', 'Le cambias el nombre', 'Una descarga transfiere datos a tu dispositivo.'],
    ['¿Qué permite una copia de seguridad?', 'Recuperar datos perdidos', 'Mejorar el micrófono', 'Cambiar la hora', 'Conserva otra copia de tus archivos.'],
  ]),
  ...pack('networking', 'Internet', 'https://aws.amazon.com/es/what-is/computer-networking/', [
    ['¿Qué te permite conectarte a una red sin cable?', 'Wi-Fi', 'Un cargador', 'Una impresora', 'El Wi-Fi transmite datos por ondas de radio.'],
    ['¿Qué usas para abrir una página web?', 'Un navegador', 'Un calendario', 'Un editor de fotos', 'El navegador carga y muestra páginas web.'],
    ['¿Cuál de estos es un navegador?', 'Chrome', 'Excel', 'Paint', 'Chrome permite visitar sitios web.'],
    ['¿Qué necesitas para jugar en línea con alguien en otro país?', 'Conexión a internet', 'Una impresora', 'Un escáner', 'Internet conecta dispositivos a distancia.'],
    ['¿Qué mide el ping de una partida?', 'El tiempo de respuesta', 'El tamaño del mapa', 'La vida del rival', 'El ping indica cuánto tarda un mensaje en ir y volver.'],
    ['Si el ping es menor, ¿qué suele pasar?', 'Hay menos retraso', 'Tienes más escudo', 'Aumenta el volumen', 'Los mensajes tardan menos en llegar y volver.'],
    ['¿Qué hace un enlace al tocarlo?', 'Te lleva a otro recurso', 'Cambia el teclado', 'Apaga el monitor', 'Un enlace puede abrir otra página o un archivo.'],
    ['¿Qué símbolo suele llevar un correo electrónico?', '@', '×', '¿', 'La arroba separa el nombre del dominio del correo.'],
  ]),
  ...pack('databases', 'Datos y tablas', 'https://aws.amazon.com/es/what-is/database/', [
    ['¿Para qué sirve una base de datos?', 'Guardar y consultar datos', 'Dibujar gráficos 3D', 'Editar videos', 'Organiza información para encontrarla después.'],
    ['¿Qué dato necesitas para ordenar jugadores por puntos?', 'Su puntaje', 'Su color favorito', 'Su altura', 'Comparar los puntajes permite crear la clasificación.'],
    ['¿En qué dirección va una fila de una tabla?', 'Horizontal', 'Vertical', 'Diagonal', 'Una fila se lee de lado a lado.'],
    ['¿En qué dirección va una columna de una tabla?', 'Vertical', 'Horizontal', 'Diagonal', 'Una columna se lee de arriba abajo.'],
    ['Un equipo ganó 3 partidas y perdió 2. ¿Qué guardas en «victorias»?', '3', '2', '5', 'En esa columna solo se cuentan las partidas ganadas.'],
    ['¿Qué acción sirve para encontrar a Luna en una lista?', 'Buscar', 'Eliminar', 'Cerrar', 'Una búsqueda localiza datos que coinciden con un nombre.'],
    ['¿Qué dato sirve para distinguir a dos jugadores con el mismo nombre?', 'Un ID único', 'El mismo nombre', 'La misma sala', 'Cada ID identifica a un jugador.'],
    ['¿Cuál va primero si ordenas de mayor a menor?', '90 puntos', '50 puntos', '20 puntos', 'El puntaje más alto va primero.'],
  ]),
  ...pack('security', 'Cuidado de tu cuenta', 'https://aws.amazon.com/es/what-is/cybersecurity/', [
    ['¿Qué dato debes mantener en secreto?', 'Tu contraseña', 'Tu color favorito', 'Tu apodo público', 'La contraseña protege el acceso a tu cuenta.'],
    ['¿Qué haces al terminar en un equipo compartido?', 'Cerrar sesión', 'Dejar tu cuenta abierta', 'Guardar tu clave ahí', 'Cerrar sesión evita que otra persona use tu cuenta.'],
    ['¿Qué haces si un desconocido pide tu código de acceso?', 'Lo mantienes en privado', 'Se lo mandas', 'Lo publicas en el chat', 'El código de acceso es de uso personal.'],
    ['¿Qué protege mejor tus cuentas?', 'Una clave distinta para cada una', 'La misma clave para todas', 'Usar tu apodo como clave', 'Si una clave se filtra, las demás siguen siendo distintas.'],
    ['¿Qué haces ante un enlace sospechoso?', 'Evito abrirlo', 'Lo abro de inmediato', 'Lo reenvío a todos', 'Comprueba el origen del mensaje antes de seguir un enlace.'],
    ['¿Qué te ayuda a proteger tu celular si lo pierdes?', 'Un bloqueo con PIN', 'Un fondo bonito', 'Un tono de llamada', 'El bloqueo limita el acceso a tus datos.'],
    ['¿Qué dato conviene dejar fuera del chat público?', 'La dirección de tu casa', 'El nombre del mapa', 'Tus puntos', 'La dirección de tu casa es información privada.'],
    ['¿Qué haces si olvidas la clave de tu cuenta?', 'Usar la recuperación oficial', 'Publicar tus datos', 'Pedir la clave de otro', 'El servicio puede ayudarte a recuperar el acceso.'],
  ]),
  ...pack('math_logic', 'Lógica y cuentas rápidas', 'https://es.khanacademy.org/math/arithmetic', [
    ['Tienes 5 puntos y ganas 3. ¿Cuántos tienes?', '8', '7', '9', '5 + 3 = 8.'],
    ['Quedan 10 jugadores y salen 2. ¿Cuántos siguen?', '8', '12', '6', '10 − 2 = 8.'],
    ['¿Qué número sigue en 2, 4, 6, 8…?', '10', '9', '12', 'Cada paso suma 2.'],
    ['¿Cuál de estos números es par?', '6', '3', '5', 'Puedes dividir 6 en dos grupos de 3.'],
    ['¿Cuánto es la mitad de 20?', '10', '5', '15', '10 + 10 = 20.'],
    ['¿Cuántos lados tiene un triángulo?', '3', '4', '5', 'Un triángulo tiene tres lados.'],
    ['Tienes 30 de escudo y pierdes 10. ¿Cuánto te queda?', '20', '10', '40', '30 − 10 = 20.'],
    ['Cada equipo tiene 2 personas. ¿Cuántas hay en 3 equipos?', '6', '5', '8', '2 + 2 + 2 = 6.'],
  ]),
  ...pack('devops_code', 'Primeros pasos en programación', 'https://developer.mozilla.org/es/docs/Learn_web_development', [
    ['¿Qué tecla suele borrar la letra a la izquierda del cursor?', 'Retroceso', 'Enter', 'Espacio', 'Retroceso borra el carácter anterior.'],
    ['¿Qué es programar?', 'Dar instrucciones a un equipo', 'Limpiar la pantalla', 'Cambiar la batería', 'Las instrucciones indican qué debe hacer un programa.'],
    ['¿Qué hace un bucle en un programa?', 'Repite instrucciones', 'Cambia el monitor', 'Enchufa el teclado', 'Un bucle permite repetir una acción.'],
    ['En programación, ¿qué es un bug?', 'Un error', 'Una recompensa', 'Una tecla', 'Un bug puede hacer que el programa se comporte de forma inesperada.'],
    ['¿Para qué pruebas un juego antes de publicarlo?', 'Encontrar errores', 'Borrar la partida', 'Apagar el servidor', 'Las pruebas ayudan a descubrir qué hay que corregir.'],
    ['¿Qué guardarías en una variable llamada puntos?', 'El puntaje', 'El nombre del mapa', 'La hora de inicio', 'Una variable guarda un valor que puedes usar en el programa.'],
    ['¿Cuál es un lenguaje de programación?', 'Python', 'Wi-Fi', 'USB', 'Con Python puedes escribir programas.'],
    ['Un programa suma 2 puntos dos veces. ¿Cuántos puntos ganaste?', '4', '2', '6', 'Sumar 2 dos veces da 4.'],
  ]),
];

export function generateDeterministicMathQuestion(seed: number): QuestionRecord {
  const n = Math.abs(Math.trunc(seed));
  const a = 2 + n % 8;
  const b = 1 + Math.floor(n / 8) % 9;
  return {
    id: 'sum-' + n, category: 'math_logic', subcategory: 'Sumas',
    questionType: 'numeric', difficulty: 'easy', questionText: '¿Cuánto es ' + a + ' + ' + b + '?',
    correctAnswer: String(a + b), options: null, explanation: a + ' + ' + b + ' = ' + (a + b) + '.',
    sourceUrl: 'https://es.khanacademy.org/math/arithmetic',
    timeLimit: 15, energyReward: 10, active: true, validated: true,
  };
}

// Shuffle once per attempt so both rivals see the same order. Never mutate the bank.
export function shuffleOptions(options: string[]) {
  const copy = [...options];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function selectDuelQuestion(params: {
  category: QuestionCategory | 'mixed';
  excludeIds?: Set<string>;
  seed?: number;
}): QuestionRecord {
  const { category, excludeIds = new Set(), seed = Date.now() } = params;
  const bank = VALIDATED_QUESTION_BANK.filter(q => q.active && q.validated);
  const fresh = bank.filter(q => !excludeIds.has(q.id));
  const local = fresh.filter(q => q.category === category);
  const pool = local.length ? local : fresh.length ? fresh : bank;
  const q = pool[Math.abs(seed) % pool.length];
  return { ...q, options: shuffleOptions(q.options!) };
}

/**
 * Strips correctAnswer and explanation before transmitting a question to the client.
 * Guarantees answers are never leaked to the browser before submission.
 */
export function toClientQuestion(params: {
  question: QuestionRecord;
  attemptId: string;
  now: number;
}): ClientQuestionPayload {
  const { question, attemptId, now } = params;
  return {
    attemptId,
    questionId: question.id,
    category: question.category,
    subcategory: question.subcategory,
    difficulty: question.difficulty,
    questionType: question.questionType,
    questionText: question.questionText,
    options: question.options ? [...question.options] : null,
    timeLimit: question.timeLimit,
    energyReward: question.energyReward,
    expiresAt: now + question.timeLimit * 1000,
    ...(question.topicName ? { topicName: question.topicName } : {}),
    ...(question.generatedBy === 'amazon-bedrock' ? { createdWithBedrock: true } : {}),
  };
}

export function gradeQuestionAnswer(question: QuestionRecord, submittedAnswer: string): boolean {
  const normalizedSubmitted = submittedAnswer.trim().toLowerCase();
  const normalizedCorrect = question.correctAnswer.trim().toLowerCase();
  if (!normalizedSubmitted) return false;

  if (question.questionType === 'numeric') {
    const numSub = Number(normalizedSubmitted.replace(',', '.'));
    const numCor = Number(normalizedCorrect.replace(',', '.'));
    if (Number.isFinite(numSub) && Number.isFinite(numCor)) {
      return Math.abs(numSub - numCor) < 0.001;
    }
  }
  return normalizedSubmitted === normalizedCorrect;
}
