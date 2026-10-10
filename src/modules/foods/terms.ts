// German food words -> the English words USDA and most Open Food Facts records use. The
// catalogue is largely English; with this a German search ("Haferflocken", "Hähnchenbrust",
// "Vollmilch") still finds "Oats", "Chicken breast", "Milk, whole". Keys are search keys
// (lowercase, accents removed: "käse" -> "kase"); "ae/oe/ue" spellings are looked up too.
const DE: Record<string, string[]> = {
  // grains, bread, pasta
  haferflocken: ['oats'], hafer: ['oats'], musli: ['muesli', 'granola'], granola: ['granola'], cornflakes: ['corn flakes'],
  brot: ['bread'], vollkornbrot: ['bread whole wheat'], toast: ['bread white', 'toast'], brotchen: ['roll'], semmel: ['roll'], weggli: ['roll'], gipfeli: ['croissant'], gipfel: ['croissant'],
  zopf: ['bread egg', 'challah'], knackebrot: ['crispbread'], reis: ['rice'], basmati: ['rice basmati'], vollkornreis: ['rice brown'], naturreis: ['rice brown'],
  nudeln: ['pasta', 'noodles'], teigwaren: ['pasta'], spaghetti: ['spaghetti'], mehl: ['flour'], vollkornmehl: ['flour whole wheat'], couscous: ['couscous'], quinoa: ['quinoa'],
  hirse: ['millet'], gerste: ['barley'], mais: ['corn'], polenta: ['cornmeal', 'polenta'], kartoffel: ['potato'], kartoffeln: ['potatoes'], susskartoffel: ['sweet potato'],
  pommes: ['french fries'], rosti: ['hash brown', 'potato'], gnocchi: ['gnocchi'], pizza: ['pizza'], lasagne: ['lasagna'], burger: ['hamburger', 'burger'],
  // meat, fish, eggs
  hahnchen: ['chicken'], hahnchenbrust: ['chicken breast'], huhn: ['chicken'], poulet: ['chicken'], pouletbrust: ['chicken breast'], truthahn: ['turkey'], pute: ['turkey'], putenbrust: ['turkey breast'],
  rind: ['beef'], rindfleisch: ['beef'], hackfleisch: ['beef ground', 'ground'], gehacktes: ['ground beef'], steak: ['steak'], schwein: ['pork'], schweinefleisch: ['pork'], speck: ['bacon'],
  schinken: ['ham'], salami: ['salami'], wurst: ['sausage'], bratwurst: ['bratwurst', 'sausage'], cervelat: ['sausage'], lamm: ['lamb'], kalb: ['veal'], kalbfleisch: ['veal'],
  fisch: ['fish'], lachs: ['salmon'], thunfisch: ['tuna'], forelle: ['trout'], kabeljau: ['cod'], dorsch: ['cod'], hering: ['herring'], sardinen: ['sardines'], garnelen: ['shrimp'], crevetten: ['shrimp'],
  ei: ['egg'], eier: ['egg'], eiweiss: ['egg white'], eigelb: ['egg yolk'], tofu: ['tofu'], tempeh: ['tempeh'],
  // dairy
  milch: ['milk'], vollmilch: ['milk whole'], magermilch: ['milk skim', 'milk nonfat'], joghurt: ['yogurt'], jogurt: ['yogurt'], griechischer: ['greek'], quark: ['quark', 'cottage cheese'],
  kase: ['cheese'], hartkase: ['cheese hard'], frischkase: ['cream cheese'], huttenkase: ['cottage cheese'], mozzarella: ['mozzarella'], parmesan: ['parmesan'], emmentaler: ['swiss cheese'], gruyere: ['gruyere'],
  butter: ['butter'], sahne: ['cream'], rahm: ['cream'], schlagrahm: ['cream whipping'], saurer: ['sour'], kefir: ['kefir'], molke: ['whey'], milchpulver: ['milk dry'],
  // vegetables
  gemuse: ['vegetables'], salat: ['lettuce', 'salad'], kopfsalat: ['lettuce'], tomate: ['tomato'], tomaten: ['tomatoes'], gurke: ['cucumber'], karotte: ['carrot'], karotten: ['carrots'], rubli: ['carrot'], mohre: ['carrot'],
  zwiebel: ['onion'], zwiebeln: ['onions'], knoblauch: ['garlic'], paprika: ['pepper sweet', 'peppers'], peperoni: ['pepper'], brokkoli: ['broccoli'], broccoli: ['broccoli'], blumenkohl: ['cauliflower'],
  spinat: ['spinach'], zucchini: ['zucchini'], aubergine: ['eggplant'], pilze: ['mushrooms'], champignons: ['mushrooms'], erbsen: ['peas'], bohnen: ['beans'], grune: ['green'], linsen: ['lentils'],
  kichererbsen: ['chickpeas'], kidneybohnen: ['kidney beans'], kohl: ['cabbage'], rotkohl: ['cabbage red'], rosenkohl: ['brussels sprouts'], lauch: ['leeks'], sellerie: ['celery'], kurbis: ['pumpkin', 'squash'],
  rande: ['beets'], randen: ['beets'], rote: ['red'], avocado: ['avocado'], oliven: ['olives'], spargel: ['asparagus'], fenchel: ['fennel'], radieschen: ['radishes'], ruebli: ['carrot'], mais_: ['corn'],
  // fruit
  obst: ['fruit'], frucht: ['fruit'], apfel: ['apple'], apfel_: ['apples'], banane: ['banana'], bananen: ['bananas'], birne: ['pear'], orange: ['orange'], mandarine: ['tangerine', 'mandarin'],
  zitrone: ['lemon'], limette: ['lime'], erdbeeren: ['strawberries'], erdbeere: ['strawberries'], himbeeren: ['raspberries'], heidelbeeren: ['blueberries'], blaubeeren: ['blueberries'], brombeeren: ['blackberries'],
  kirschen: ['cherries'], trauben: ['grapes'], weintrauben: ['grapes'], pfirsich: ['peach'], aprikose: ['apricot'], aprikosen: ['apricots'], pflaume: ['plum'], zwetschge: ['plum'], ananas: ['pineapple'],
  mango: ['mango'], kiwi: ['kiwifruit', 'kiwi'], melone: ['melon'], wassermelone: ['watermelon'], datteln: ['dates'], feigen: ['figs'], rosinen: ['raisins'], granatapfel: ['pomegranate'],
  // nuts, seeds, oils
  nusse: ['nuts'], mandeln: ['almonds'], baumnusse: ['walnuts'], walnusse: ['walnuts'], haselnusse: ['hazelnuts'], cashew: ['cashew'], erdnusse: ['peanuts'], erdnussbutter: ['peanut butter'],
  pistazien: ['pistachio'], sonnenblumenkerne: ['sunflower seeds'], kurbiskerne: ['pumpkin seeds'], leinsamen: ['flaxseed'], chiasamen: ['chia seeds'], sesam: ['sesame'],
  ol: ['oil'], olivenol: ['oil olive'], rapsol: ['oil canola', 'oil rapeseed'], kokosol: ['oil coconut'], margarine: ['margarine'], mayonnaise: ['mayonnaise'],
  // sweets, spreads, drinks
  zucker: ['sugar'], honig: ['honey'], konfiture: ['jam'], marmelade: ['jam', 'marmalade'], schokolade: ['chocolate'], kakao: ['cocoa'], nutella: ['hazelnut spread'], glace: ['ice cream'], eis: ['ice cream'],
  kuchen: ['cake'], keks: ['cookie'], kekse: ['cookies'], guetzli: ['cookies'], chips: ['potato chips'], popcorn: ['popcorn'], gummibarchen: ['gummy'],
  wasser: ['water'], kaffee: ['coffee'], tee: ['tea'], saft: ['juice'], orangensaft: ['orange juice'], apfelsaft: ['apple juice'], bier: ['beer'], wein: ['wine'], rotwein: ['wine red'], weisswein: ['wine white'],
  limonade: ['soft drink', 'lemonade'], cola: ['cola'], sojamilch: ['soymilk'], hafermilch: ['oat milk', 'oat beverage'], mandelmilch: ['almond milk', 'almond beverage'],
  // preparation words
  gekocht: ['cooked', 'boiled'], roh: ['raw'], gebraten: ['fried', 'roasted'], gegrillt: ['grilled'], gebacken: ['baked'], gedampft: ['steamed'], frisch: ['fresh', 'raw'], getrocknet: ['dried'],
  vollkorn: ['whole wheat', 'whole grain'], mager: ['lean', 'low fat'], fettarm: ['low fat', 'reduced fat'], light: ['light', 'reduced'], ungesusst: ['unsweetened'], gesalzen: ['salted'], gerostet: ['roasted'],
}

const ALIAS: Record<string, string> = { mais_: 'mais', apfel_: 'apfel' }
for (const [k, v] of Object.entries(ALIAS)) {
  DE[v] = [...new Set([...(DE[v] ?? []), ...DE[k]])]
  delete DE[k]
}

/** "kaese" -> "kase", "muesli" -> "musli": how people type umlauts without the keys. */
const plain = (w: string) => w.replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u')

/** The English alternatives for one German search word, or none. */
export function englishFor(token: string): string[] {
  return DE[token] ?? DE[plain(token)] ?? []
}
