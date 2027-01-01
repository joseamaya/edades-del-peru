import { describe, expect, it } from 'vitest';
import { MISSIONS } from '../src/campaign/defs/campaign';
import { splitSpeaker } from '../src/campaign/dialogueLine';
import type { MissionDef } from '../src/campaign/types';
import { commanderFor } from '../src/model/defs/commanders';

type Dialogue = Extract<MissionDef['triggers'][number]['effects'][number], { type: 'dialogue' }>;

function dialogueLines(): Array<{ mission: string; line: Dialogue }> {
  return MISSIONS.flatMap((mission) =>
    mission.triggers
      .flatMap((t) => t.effects)
      .filter((e): e is Dialogue => e.type === 'dialogue')
      .map((line) => ({ mission: mission.id, line })),
  );
}

describe('dialogue speakers', () => {
  it('resolves full names, ids and the short forms the missions use', () => {
    expect(commanderFor('Andrés A. Cáceres')?.id).toBe('caceres');
    expect(commanderFor('Cáceres')?.id).toBe('caceres');
    expect(commanderFor('Francisco Pizarro')?.id).toBe('pizarro');
    expect(commanderFor('Pizarro')?.id).toBe('pizarro');
    expect(commanderFor('San Martín')?.id).toBe('san_martin');
    expect(commanderFor('Salom')?.id).toBe('salom');
    expect(commanderFor('Pumacahua')?.id).toBe('pumacahua');
    // The mission writes the id, lower case: it used to show the raw id with no portrait.
    expect(commanderFor('bolognesi')?.name).toBe('Francisco Bolognesi');
    expect(commanderFor('quizquiz')?.name).toBe('Quizquiz');
  });

  it('does not read a colon in prose as a speaker', () => {
    const prose = 'El algodón del valle baja a la costa; con él, Áspero teje sus redes.';
    expect(splitSpeaker(prose)).toBeNull();
    expect(splitSpeaker('La ciudad está en uso; se abren las tiendas de la feria.')).toBeNull();
  });

  it('splits a real speaker and keeps the whole line', () => {
    const line = splitSpeaker('Cáceres: —Sostened la línea.');
    expect(line?.commander.id).toBe('caceres');
    expect(line?.text).toBe('—Sostened la línea.');
  });

  it('resolves every explicit speaker declared by a mission', () => {
    // Labels that are not a person, so they have no portrait: Tambotoco's chorus, and Moche's trades (no
    // Moche name is known and none is invented).
    const CHORUS = new Set([
      // The narrator of La Guerra del Norte: what the chronicles tell, said by no one on the field.
      'Crónica',
      // The man who gives the alarm in Yahuar Pampa: Sarmiento names his people, not him.
      'Un quilliscachi',
      // El cerco de Lima: its narrator, an unnamed guerrilla, and three people the sources name who have no portrait.
      'Campaña de Lima',
      'Montonero',
      'Montemira',
      'Las Heras',
      'Cochrane',
      // Los reductos: the townspeople who came with their own shovels, whom no source names.
      'Vecinos de Lima',
      // La Defensa de Arica: the captains of the Unión and the Manco Cápac, and three unnamed voices of the port.
      'Manuel Villavicencio',
      'José Sánchez Lagomarsino',
      'Artillero del Morro',
      'Vigía de la «Unión»',
      'Vecinos de Arica',
      // La Ciudad de los Reyes: its narrator, the curaca of the valley, two captains and a survivor, without a portrait.
      'Crónica de la Ciudad de los Reyes',
      'Taulichusco',
      'Pedro de Lerma',
      'Diego de Agüero',
      'Un superviviente',
      'Pregonero',
      // Cusco en llamas: captains of both sides the sources name who have no portrait.
      'Villac Umu',
      'Paucar Huaman',
      'Titu Cusi Gualpa',
      'Hernando Pizarro',
      // El último Inca: people the sources name who have no portrait.
      'Colla Topa',
      'Paucar Unya',
      'Puma Inga',
      'Hualpa Yupanqui',
      'Ispaca',
      'Martín García de Loyola',
      // La Independencia: officers and a viceroy the sources name who have no portrait.
      'Mariano Necochea',
      'José María Córdova',
      'Jacinto Lara',
      'Arturo Sandes',
      'José de La Mar',
      'José de La Serna',
      'José de Canterac',
      // El último bastión: its narrator, the unnamed officers who asked for the refugees, and three people the
      // sources name who have no portrait.
      'Sitio del Callao',
      'Oficiales del sitio',
      'Puller',
      'Riera',
      'Illingworth',
      // La Gran Rebelión: its narrator, and people who speak as a group; the sources name none of them.
      'La Gran Rebelión',
      'Arrieros',
      'Comuneros',
      'Comuneros de Pomacanchi',
      'Comuneros de Acomayo',
      'Milicianos de Landa',
      // Los reductos: its narrator, groups with no names, and people the sources name who have no portrait.
      'Defensa de Lima',
      'Dispersos',
      'Rezagados',
      'Reservistas',
      'Capitán Flores',
      'Ramón Ribeyro',
      'Juan Fanning',
      'Ambrosio del Valle',
      // El brujo de los Andes: its narrator, the families of two towns, and leaders the sources name who have no portrait.
      'Campaña de la Breña',
      'Familias de Sicaya',
      'Familias de Chupaca',
      'Ambrosio Salazar',
      'Juan Gastó',
      'Manuel María Flores',
      'Buenaventura Mendoza',
      'Ceferino Aliaga',
      'Manuel Tafur',
      // La Defensa de Arica: its narrator, the council, and officers of both sides the sources name who have no portrait.
      'Defensa de Arica',
      'Consejo de jefes',
      'José Joaquín Inclán',
      'Juan Guillermo More',
      'Juan Pablo Ayllón',
      'Juan de la Cruz Salvo',
      'Justo Arias y Aragüez',
      'Roque Sáenz Peña',
      'Teodoro Elmore',
      // La quebrada: its narrator, groups with no names, and officers the sources name who have no portrait.
      'Ejército del Sur',
      'Heridos',
      'Prisioneros',
      'Belisario Suárez',
      'Alfonso Ugarte',
      'Mariano Santos',
      'Justo Pastor Dávila',
      'Alejandro Herrera',
      'Narciso de la Colina',
      // La Junta del Cusco: its narrator, groups with no names, and people the sources name who have no portrait.
      'Junta del Cusco',
      'Conjurados',
      'Guardia del cuartel',
      'Guardia de la plaza',
      'Guardia de la calle',
      'Ronda',
      'Comuneros de Chinchero',
      'Fugitivos de Chacaltaya',
      'Exploradores',
      'Jinetes de la Junta',
      'Milicianos',
      'Artilleros',
      'Martín de Concha',
      'Manuel Pardo',
      'George',
      'Ildefonso Muñecas',
      'Vicente Angulo',
      'Memoria de los Ayar',
      'Repartidor del agua',
      'Maestra de los adobes',
      'Sacerdotisa de la Luna',
      'Guía de caravanas',
      'Soldados',
    ]);
    const missing = dialogueLines()
      .filter(({ line }) => line.speaker && !CHORUS.has(line.speaker))
      .filter(({ line }) => !commanderFor(line.speaker!))
      .map(({ mission, line }) => `${mission}: ${line.speaker}`);
    expect(missing).toEqual([]);
  });

  it('does not leave an inline speaker prefix unresolved in a mission line', () => {
    // A line may start with prose that contains a colon; only prefixes that look like a proper name are
    // suspicious. Every one of those must resolve, or the text is shown with its prefix still attached.
    const suspects = dialogueLines()
      .filter(({ line }) => !line.speaker)
      .map(({ mission, line }) => ({ mission, match: line.text.match(/^\s*([A-ZÁÉÍÓÚÑ][^:\n]{2,40}):\s/) }))
      .filter((entry) => entry.match && !commanderFor(entry.match[1]!.trim()))
      .map((entry) => `${entry.mission}: ${entry.match![1]!.trim()}`);
    expect(suspects).toEqual([]);
  });
});
