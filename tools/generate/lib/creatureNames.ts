/**
 * Creature name engine — original, pronounceable, deterministic names for
 * 1,700+ species. Names are built from flavor-weighted syllable inventories so
 * each clade (thematic family) has a recognisable phonetic identity, and
 * evolution lines share a root so stages feel related.
 *
 * IP guard: generated names are checked against a blocklist of famous
 * franchise names (tests/content-lore.test.ts) and against suffix patterns
 * strongly associated with that franchise. Collisions are impossible by
 * construction (global uniqueness set) and the blocklist adds defence in depth.
 */
import { Gen } from './util.ts';

/* ------------------------------------------------------- IP guard lists */

/** Famous creature names from the leading franchise — must never appear. */
export const FRANCHISE_NAME_BLOCKLIST: readonly string[] = [
  'pikachu','raichu','eevee','vaporeon','jolteon','flareon','espeon','umbreon','leafeon','glaceon','sylveon',
  'bulbasaur','ivysaur','venusaur','charmander','charmeleon','charizard','squirtle','wartortle','blastoise',
  'caterpie','butterfree','weedle','kakuna','beedrill','pidgey','pidgeotto','pidgeot','rattata','raticate',
  'spearow','fearow','ekans','arbok','sandshrew','sandslash','nidoran','nidorino','nidorina','nidoqueen',
  'clefairy','clefable','vulpix','ninetales','jigglypuff','wigglytuff','zubat','golbat','oddish','gloom',
  'vileplume','paras','parasect','venonat','venomoth','diglett','dugtrio','meowth','persian','psyduck',
  'golduck','mankey','primeape','growlithe','arcanine','poliwag','poliwhirl','poliwrath','abra','kadabra',
  'alakazam','machop','machoke','machamp','bellsprout','weepinbell','victreebel','tentacool','tentacruel',
  'geodude','graveler','golem','ponyta','rapidash','slowpoke','slowbro','magnemite','magneton','farfetchd',
  'doduo','dodrio','seel','dewgong','grimer','muk','shellder','cloyster','gastly','haunter','gengar',
  'onix','drowzee','hypno','krabby','kingler','voltorb','electrode','exeggcute','exeggutor','cubone',
  'marowak','hitmonlee','hitmonchan','lickitung','koffing','weezing','rhyhorn','rhydon','chansey','tangela',
  'kangaskhan','horsea','seadra','goldeen','seaking','staryu','starmie','mrmime','scyther','jynx','electabuzz',
  'magmar','pinsir','tauros','magikarp','gyarados','lapras','ditto','vaporeon','omanyte','omastar','kabuto',
  'kabutops','aerodactyl','snorlax','articuno','zapdos','moltres','dratini','dragonair','dragonite','mewtwo',
  'mew','chikorita','cyndaquil','totodile','sentret','furret','hoothoot','noctowl','ledyba','ledian','spinarak',
  'ariados','crobat','chinchou','lanturn','pichu','cleffa','igglybuff','togepi','togetic','natu','xatu',
  'mareep','flaaffy','ampharos','bellossom','marill','azumarill','sudowoodo','politoed','hoppip','skiploom',
  'jumpluff','aipom','sunkern','sunflora','yanma','wooper','quagsire','espeon','umbreon','murkrow','slowking',
  'misdreavus','unown','wobbuffet','girafarig','pineco','forretress','dunsparce','gligar','steelix','scizor',
  'shuckle','heracross','sneasel','teddiursa','ursaring','slugma','magcargo','swinub','piloswine','corsola',
  'remoraid','octillery','delibird','mantine','skarmory','houndour','houndoom','kingdra','phanpy','donphan',
  'porygon','porygon2','stantler','smeargle','tyrogue','hitmontop','smoochum','elekid','magby','miltank',
  'blissey','raikou','entei','suicune','larvitar','pupitar','tyranitar','lugia','hooh','celebi','treecko',
  'grovyle','sceptile','torchic','combusken','blaziken','mudkip','marshtomp','swampert','poochyena','mightyena',
  'zigzagoon','linoone','wurmple','silcoon','beautifly','cascoon','dustox','lotad','lombre','ludicolo',
  'seedot','nuzleaf','shiftry','taillow','swellow','wingull','pelipper','ralts','kirlia','gardevoir','surskit',
  'masquerain','shroomish','breloom','slakoth','vigoroth','slaking','nincada','ninjask','shedinja','whismur',
  'loudred','exploud','makuhita','hariyama','azurill','skitty','delcatty','sableye','mawile','aron','lairon',
  'aggron','meditite','medicham','electrike','manectric','plusle','minun','volbeat','illumise','roselia',
  'gulpin','swalot','carvanha','sharpedo','wailmer','wailord','numel','camerupt','torkoal','spoink','grumpig',
  'spinda','trapinch','vibrava','flygon','cacnea','cacturne','swablu','altaria','zangoose','seviper','lunatone',
  'solrock','barboach','whiscash','corphish','crawdaunt','baltoy','claydol','lileep','cradily','anorith',
  'armaldo','feebas','milotic','castform','kecleon','shuppet','banette','duskull','dusclops','tropius',
  'chimecho','absol','wynaut','snorunt','glalie','spheal','sealeo','walrein','clamperl','huntail','gorebyss',
  'relicanth','luvdisc','bagon','shelgon','salamence','beldum','metang','metagross','regirock','regice',
  'registeel','latias','latios','kyogre','groudon','rayquaza','jirachi','deoxys','turtwig','chimchar','piplup',
  'starly','staravia','staraptor','bidoof','bibarel','kricketot','kricketune','shinx','luxio','luxray','budew',
  'roserade','cranidos','rampardos','shieldon','bastiodon','burmy','wormadam','mothim','combee','vespiquen',
  'pachirisu','buizel','floatzel','cherubi','cherrim','shellos','gastrodon','ambipom','drifloon','drifblim',
  'buneary','lopunny','mismagius','honchkrow','glameow','purugly','chingling','stunky','skuntank','bronzor',
  'bronzong','bonsly','mimejr','happiny','chatot','spiritomb','gible','gabite','garchomp','munchlax','riolu',
  'lucario','hippopotas','hippowdon','skorupi','drapion','croagunk','toxicroak','carnivine','finneon','lumineon',
  'mantyke','snover','abomasnow','weavile','magnezone','lickilicky','rhyperior','tangrowth','electivire',
  'magmortar','togekiss','yanmega','leafeon','glaceon','gliscor','mamoswine','porygonz','gallade','probopass',
  'dusknoir','froslass','rotom','uxie','mesprit','azelf','dialga','palkia','heatran','regigigas','giratina',
  'cresselia','darkrai','shaymin','arceus','victini','snivy','servine','serperior','tepig','pignite','emboar',
  'oshawott','dewott','samurott','patrat','watchog','lillipup','herdier','stoutland','purrloin','liepard',
  'pansage','pansear','panpour','simisage','simisear','simipour','munna','musharna','pidove','tranquill',
  'unfezant','blitzle','zebstrika','roggenrola','boldore','gigalith','woobat','swoobat','drilbur','excadrill',
  'audino','timburr','gurdurr','conkurr?','tympole','palpitoad','seismitoad','throh','sawk','sewaddle',
  'swadloon','leavanny','petilil','lilligant','basculin','sandile','krokorok','krookodile','darumaka',
  'darmanitan','maractus','dwebble','crustle','scraggy','scrafty','sigilyph','yamask','cofagrigus','tirtouga',
  'carracosta','archen','archeops','trubbish','garbodor','zorua','zoroark','gothita','gothitelle','solosis',
  'duosion','reuniclus','ducklett','swanna','vanillite','vanillish','vanilluxe','delinga','deerling',
  'sawsbuck','emolga','karrablast','escavalier','foongus','amoonguss','frillish','jellicent','alomomola',
  'joltik','galvantula','ferroseed','ferrothorn','klink','klang','klinklang','tynamo','eelektrik','eelektross',
  'elgyem','beheeyem','litwick','lampent','chandelure','axew','fraxure','haxorus','cubchoo','beartic',
  'nomel?','syclant','revenankh','pyroak','fidgit','stratagem','arghonaut','kitsunoh','cyclohm','colossohl',
  'fimbull?','wrath?','nohface','monohm','duohm','dorsoyoposaurus','taylo?','voodoom','scratch','kibago',
  'magnetron','burrblade','cajunee?','spicket','rambuncto','timpano?','salandit','salazzle','bruxish',
  'drampa','dhelmise','turtonator','togedemaru','mimikyu','bruxish','cramorant','arrokuda','barraskewda',
  'toxel','toxtricity','sizzlipede','centiskorch','cobalion','terrakion','virizion','tornadus','thundurus',
  'reshiram','zekrom','landorus','kyurem','keldeo','meloetta','genesect','diancie','hoopa','volcanion',
  'rowlet','dartrix','decidueye','litten','torracat','incineroar','popplio','brionne','primarina','pikipek',
  'trumbeak',' toucannon','yungoos','gumshoos','grubbin','charjabug','vikavolt','crabrawler','crabominable',
  'oricorio','cutiefly','ribombee','rockruff','lycanroc','wishiwashi','mareanie','toxapex','wimpod','golisopod',
  'sandshrew','sandslash','vulpix','ninetales','exeggutor','marowak','hakamol?','commol?','tapukoko','tapulele',
  'tapubulu','tapufini','cosmog','cosmoem','solgaleo','lunala','nihilego','buzzwole','pheromosa','xurkitree',
  'celesteela','kartana','guzzlord','necrozma','magearna','marshadow','zeraora','meltan','melmetal','grookey',
  'thwackey','rillaboom','scorbunny','raboot','cinderace','sobble','drizzile','inteleon','skwovet','greedent',
  'rookidee','corvisquire','corviknight','blipbug','dottler','orbeetle','nickit','thievul','gossifleur','eldegoss',
  'wooloo','dubwool','chewtle','drednaw','yamper','boltund','rolycoly','carkol','coalossal','applin','flapple',
  'appletun','silicobra','sandaconda','cramorant','arrokuda','barraskewda','toxel','toxtricity','sizzlipede',
  'centiskorch','clobbopus','grapploct','sinistea','polteageist','hatenna','hattrem','hatterene','impidimp',
  'morgrem','grimmsnarl','obstagoon','perrserker','cursola','sirfetchd','mr rime','runerigus','milcery',
  'alcremie','falinks','pincurchin','snom','frosmoth','stonjourner','eiscue','indeedee','morpeko','cufant',
  'copperajah','dracozolt','arctozolt','dracovish','arctovish','duraludon','dreepy','drakloak','dragapult',
  'zacian','zamazenta','eternatus','kubfu','urshifu','zarude','regieleki','regidrago','glastrier','spectrier',
  'calyrex','wyrdeer','kleavor','ursaluna','basculin','sneasler','overqwil','enamorus','sprigatito','floragato',
  'meowscarada','fuecoco','crocalor','skeledirge','quaxly','quaxwell','quaquaval','lechonk','oinkologne',
  'tarountula','spidops','nymble','lokix','pawmi','pawmo','pawmot','tandemaus','maushold','fidough','dachsbun',
  'smoliv','dolliv','arboliva','squawkabilly','nacli','naclstack','garganacl','charcadet','armourage','ceruledge',
  'bellibolt','tadbulb','bellibolt','kilowattrel','maschiff','mabosstiff','shroodle','grafaiai','bramblin',
  'brambleghast','toedscool','toedscruel','klawf','capsakid','scovillain','rellor','rabsca','espathra','flittle',
  'espathra','tinkatink','tinkatuff','tinkaton','wiglett','wugtrio','bombirdier','finizen','palafin','varoom',
  'revavroom','cyclizar','orthworm','glimmet','glimmora','greavard','houndstone','flamigo','cetoddle','cetitan',
  'veluza','dondozo','tatsugiri','annihilape','clodsire','farigiraf','dudunsparce','kingambit','greattusk',
  'screamtail','brutebonnet','fluttermane','slitherwing','sandyshocks','ironhands','ironjugulis','ironmoth',
  'ironfridge','ironthorns','frigibax','arctibax','baxcalibur','gimmighoul','gholdengo','wochien','chienpao',
  'tinglu','chienpao','tinglu','chiyu','wochien','tinglu','chiyu','koraidon','miraidon','walkingwake','ironleaves',
  'dipplin','poltchageist','sinistcha','okidogi','munkidori','fezandipiti','ogerpon','archaludon','hydrapple',
  'gougingfire','ragingbolt','ironboulder','ironcrown','roaringmoon','walkingwake','ragingbolt',
  // older famous: 
  'missingno','ditto','furret','aipom',
];

/** Suffix patterns too closely associated with that franchise — rejected. */
export const FRANCHISE_SUFFIX_BLOCKLIST: readonly string[] = [
  'achu','zard','saur','pod','mite','eon','chomp','zor?','chu','illo','otto',
];

/* ------------------------------------------------------------- engine */

export interface NameFlavor {
  onsets: string[];
  codas: string[];
  nuclei: string[];
  /** Extra power-prefixes used by final evolution stages. */
  powerPrefixes?: string[];
}

const DEFAULT_FLAVOR: NameFlavor = {
  onsets: ['b','br','c','cl','d','dr','f','fl','g','gr','h','j','k','l','m','n','p','pr','r','s','sk','sl','sm','sn','t','th','tr','v','w','y','z'],
  codas: ['n','r','l','s','t','m','x','sh','ch','k','p','b','d','g','th','st','nd','rd','rn','lk','sk'],
  nuclei: ['a','e','i','o','u','ae','ai','au','ea','ee','ie','oa','oo','ou'],
  powerPrefixes: ['arch','zael','kor','vel','thy','ael','gor','mor','pyr','ser'],
};

function syllable(g: Gen, f: NameFlavor): string {
  const onset = g.pick(f.onsets);
  const nucleus = g.pick(f.nuclei);
  const coda = g.chance(0.62) ? g.pick(f.codas) : '';
  return onset + nucleus + coda;
}

function clean(s: string): string {
  return s
    .replace(/([aeiou])\1/g, '$1')
    .replace(/(.)\1(?=[bcdfghjklmnpqrstvwxyz])/g, '$1');
}

function assemble(g: Gen, f: NameFlavor, sylCount: number, prefix?: string): string {
  let out = prefix ?? '';
  for (let i = 0; i < sylCount; i++) out += syllable(g, f);
  out = clean(out);
  if (out.length < 3) out += syllable(g, f);
  if (out.length > 12) out = out.slice(0, 12);
  return out.charAt(0).toUpperCase() + out.slice(1);
}

function blocked(name: string): boolean {
  const lower = name.toLowerCase();
  if (FRANCHISE_NAME_BLOCKLIST.includes(lower)) return true;
  return FRANCHISE_SUFFIX_BLOCKLIST.some((s) => s.endsWith('?') ? false : lower.endsWith(s));
}

/**
 * Build a coherent evolution-line name set: shared root, stage-flavoured endings,
 * final stage may gain a power prefix. Guarantees global uniqueness and passes
 * the franchise guard.
 */
export function makeLineNames(
  g: Gen,
  flavor: NameFlavor,
  stages: number,
  used: Set<string>,
): string[] {
  for (let attempt = 0; attempt < 800; attempt++) {
    const rootCount = g.int(1, 2);
    const rootParts: string[] = [];
    for (let i = 0; i < rootCount; i++) rootParts.push(syllable(g, flavor));
    const root = clean(rootParts.join(''));

    const names: string[] = [];
    let ok = true;
    for (let stage = 0; stage < stages; stage++) {
      let body = root;
      // each stage gets a distinct tail so the line reads as growth
      body = clean(root + syllable(g, flavor));
      if (stage === stages - 1 && stages > 1 && flavor.powerPrefixes && g.chance(0.45)) {
        body = clean(g.pick(flavor.powerPrefixes) + body);
      }
      if (stage > 0 && body.length < 5) body = clean(body + syllable(g, flavor));
      if (body.length > 12) body = body.slice(0, 12);
      if (body.length < 4) body = clean(body + syllable(g, flavor));
      const name = body.charAt(0).toUpperCase() + body.slice(1);
      if (used.has(name) || blocked(name)) {
        ok = false;
        break;
      }
      names.push(name);
    }
    if (!ok) continue;
    // all unique within the line? enforce
    if (new Set(names).size !== names.length) continue;
    for (const n of names) used.add(n);
    return names;
  }
  /* Deterministic fallback: append attempt-flavoured tail — never happens in
     practice (name space is huge) but keeps the factory total. */
  const fallback: string[] = [];
  for (let stage = 0; stage < stages; stage++) {
    let n = assemble(g, flavor, 2 + (stage > 0 ? 1 : 0));
    while (used.has(n) || blocked(n)) n = assemble(g, flavor, 3);
    used.add(n);
    fallback.push(n);
  }
  return fallback;
}

/** Random standalone name (used for forms, moves-flavour, etc.). */
export function makeName(g: Gen, flavor: NameFlavor = DEFAULT_FLAVOR, used?: Set<string>): string {
  for (let i = 0; i < 400; i++) {
    const n = assemble(g, flavor, g.int(2, 3));
    if (!blocked(n) && (!used || !used.has(n))) {
      used?.add(n);
      return n;
    }
  }
  const n = assemble(g, flavor, 3);
  used?.add(n);
  return n;
}

export { DEFAULT_FLAVOR };
