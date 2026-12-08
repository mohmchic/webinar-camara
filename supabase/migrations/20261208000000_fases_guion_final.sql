-- Fases del guion final: Entrada, Diagnóstico, Resultados, 5 problemas, Agentes, Hoja de ruta,
-- Debate y Cierre (0..11). Cada problema tiene dos pasos: sin tecnología y con IA (0..1).

-- Vuelve al principio antes de cambiar las restricciones: las fases antiguas no corresponden
-- con las nuevas y un paso 2 o 3 ya no sería válido.
update diagnostico.sesiones set fase = 0, paso = 0;

alter table diagnostico.sesiones drop constraint if exists sesiones_fase_check;
alter table diagnostico.sesiones drop constraint if exists sesiones_paso_check;
alter table diagnostico.sesiones add constraint sesiones_fase_check check (fase between 0 and 11);
alter table diagnostico.sesiones add constraint sesiones_paso_check check (paso between 0 and 1);
