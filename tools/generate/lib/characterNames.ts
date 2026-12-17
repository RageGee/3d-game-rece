/**
 * Character name pools — 150 given names × 150 surnames = 22,500 unique
 * combinations, far above the 1,000-character target. All invented for
 * MYTHWEAVE; no franchise trainer names are used.
 */
import { Gen } from './util.ts';

export const GIVEN_NAMES: readonly string[] = [
  'Adric','Branwen','Caris','Della','Elowen','Fenn','Gwyn','Halden','Isolde','Jorah',
  'Kessa','Lorian','Mira','Nyx','Orin','Petra','Quill','Rhea','Sable','Tamsin',
  'Ulric','Vesper','Wren','Xander','Yara','Zephyr','Ansel','Belen','Corin','Dara',
  'Edric','Fay','Gilda','Hadwin','Ilya','Jessa','Kael','Lina','Merek','Nola',
  'Oren','Pia','Roric','Selene','Torin','Ula','Vidal','Wystan','Ysolde','Zora',
  'Alden','Bryn','Cael','Dorian','Eira','Finn','Gaia','Hadley','Ione','Juno',
  'Kira','Linden','Maelis','Nixie','Orla','Pax','Riven','Sorsha','Tilda','Umi',
  'Vale','Yvaine','Zinnia','Asha','Bren','Calla','Dorin','Elke','Finnian','Greer',
  'Hollis','Iris','Joss','Kestrel','Lark','Mavin','Nedra','Ossian','Perrin','Quenna',
  'Roswyn','Sabine','Teodor','Undra','Venn','Waverly','Xenia','Yorick','Zelia','Alric',
  'Bex','Corva','Dain','Elsa','Farrow','Galen','Helena','Ives','Jonquil','Kip',
  'Lior','Maren','Nessa','Otho','Prya','Rhett','Siona','Tarin','Ulla','Vasco',
  'Wynn','Ximena','Yves','Zora','Amaris','Berwyn','Cyprian','Delphine','Everly','Fabian',
  'Greta','Halvor','Ines','Jareth','Kori','Leander','Mireille','Nolan','Oona','Peregrin',
  'Rosalind','Sterling','Thea','Ulfa','Vanya','Wendell','Yolanda','Zenith','Alder','Brida',
  'Cormac','Dahlia','Emeric','Fenella','Gorm','Hesper','Iolanthe','Jarrah','Kelvin','Linnet',
];

export const SURNAMES: readonly string[] = [
  'Ashford','Bramble','Cinder','Dunmore','Emberly','Fenwick','Gale','Hollow','Ironwood','Jasper',
  'Kingsley','Larkspur','Marsh','Northwind','Oakley','Pyrewick','Quarry','Ravenscar','Stonemantle','Thatch',
  'Underhill','Vexley','Willowmere','Yarrow','Ashdown','Briar','Coppersmith','Deepwell','Eldermark','Flint',
  'Gravel','Hazelgrove','Ingle','Jetty','Kiln','Lantern','Millstone','Nightbrook','Orchard','Puddleford',
  'Quillhollow','Reedbank','Saltmarsh','Tannery','Umberfield','Vintner','Wainwright','Yewdale','Amberly','Bellweather',
  'Crest','Dovecote','Elmridge','Fallowfield','Glenning','Hearthstone','Ivydale','Juniper','Kelpford','Loomis',
  'Mossbank','Netterill','Otterford','Pinewhistle','Quarryhill','Rosegate','Sootfell','Tanglewood','Umberly','Windrose',
  'Alderidge','Brightwater','Chalkhill','Duskbane','Evergreen','Frostholm','Glimmerdeep','Highfen','Irontop','Junipergate',
  'Kettleby','Lightfoot','Moonmere','Nettlebed','Oathstone','Pinehaven','Quickwater','Runebury','Stillpond','Twineham',
  'Upwell','Vellumore','Whispergate','Xanthe','Yellowmoss','Zephyrhill','Barrowick','Candlebrook','Dawnrest','Ebbshore',
  'Foxglove','Greymarch','Harborwind','Inkwell','Jadebrook','Kindlevale','Liongate','Mistholme','Nutmeg','Oxbow',
  'Pleasance','Quicklamp','Rowanbrook','Sableford','Tallowmere','Upriver','Verdigris','Westhollow','Xystus','Yorken',
  'Ashenford','Bellowspire','Cindercote','Duskmarrow','Emberquill','Fallowbrook','Gloamfeld','Hushmere','Ivorysand','Kilnfield',
  'Lumenmark','Nightingale','Ochreline','Palewater','Quarrelhold','Redstone','Sunderfall','Thornaby','Umbrafell','Vireo',
  'Wintermere','Yewbound','Zephyrline','Amberquill','Brookwright','Coldhollow','Dellwater','Echobar','Fernbrake','Gusthaven',
];

/**
 * Deterministic unique full name. Guarantees no repeats across the whole cast.
 */
export function makeCharacterName(g: Gen, used: Set<string>): string {
  for (let i = 0; i < 500; i++) {
    const name = `${g.pick(GIVEN_NAMES)} ${g.pick(SURNAMES)}`;
    if (!used.has(name)) {
      used.add(name);
      return name;
    }
  }
  // Pathological fallback — numeric disambiguation, still deterministic.
  let n = 0;
  let name = `${g.pick(GIVEN_NAMES)} ${g.pick(SURNAMES)}`;
  while (used.has(name)) {
    n++;
    name = `${g.pick(GIVEN_NAMES)} ${g.pick(SURNAMES)} ${n}`;
  }
  used.add(name);
  return name;
}
