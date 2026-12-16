export const HELP = {
  professional:
    "PROF-01, PROF-02 y el resto son profesionales ficticios de la agenda. El número agrupa sus citas del día y el box donde atienden. El icono de persona marca ese grupo. El paquete no trae un nombre real.",
  reminder:
    "Un recordatorio es una cita que todavía no ocurre, agendada o confirmada, de un paciente con riesgo de inasistencia. La más próxima va primero. No se envía un mensaje ni una llamada: es el orden para avisar.",
  risk:
    "Riesgo de inasistencia: dos o más no_asistio entre el 17-09-2026 y el 16-12-2026, contando el historial y las citas de la agenda ya marcadas. Esa ventana no se mueve con el reloj de la demo.",
  clock:
    "El reloj de la demo no es la hora del computador. Parte en 2026-12-16 12:00. Decide si una cancelación libera el cupo y qué citas siguen pendientes en los recordatorios.",
  states:
    "Agendada puede confirmarse, cancelarse o marcarse como no asistió. Confirmada puede pasar a llegó, cancelada o no asistió. Llegó solo pasa a atendida. Cancelar libera el cupo si faltan 60 minutos o más. No asistió no libera el cupo.",
  liberated:
    "Liberado: una cancelación registrada en esta sesión cuando faltaban 60 minutos o más para el inicio. No asistió no libera. Las cancelaciones que ya venían en el archivo no entran, porque no traen la hora en que se cancelaron. Si el cupo después se recupera, sigue contando como liberado.",
  recovered:
    "Recuperado: la persona aceptó el cupo. Se crea una cita nueva en confirmada, con el mismo profesional, el mismo box y la misma hora. La cita cancelada sigue cancelada.",
  offer:
    "Oferta: a quién se ofreció el cupo, a qué hora del reloj de la demo y qué respondió (acepta, rechaza o no contesta). Mirar a la siguiente persona no escribe una oferta. La fila nace al anotar la respuesta y no se edita ni se borra. Sin respuesta es la siguiente persona, todavía abierta.",
} as const;
