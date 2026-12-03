export type FlavourId =
  | 'berry-rose'
  | 'pistachio-cream'
  | 'mango-passion'
  | 'dark-choc-hazelnut'
  | 'blueberry-lavender';

export interface IngredientGroup {
  group: string;
  items: string;
}

export interface FlavourSpec {
  id: FlavourId;
  nameHtml: string;
  label: string;
  bg: string;
  ink: string;
  bowlUrl: string;
  cupMaterialLabel: string;
  cupColor: string;
  cupRoughness: number;
  cupMetalness: number;
  scoopColors: [string, string, string];
  scoopLabels: [string, string, string];
  toppingStyle: 'berry' | 'pistachio' | 'mango' | 'choc' | 'blueberry';
  ingredients: IngredientGroup[];
  allergens: string[];
  note: string;
}

export const COUPE_FILL = 0.985;
export const RING_OUTER_R = 462.5;
export const RING_INNER_R = 354;
export const RING_CX = 507.5;
export const RING_CY = 502.5;
export const BAND = (RING_OUTER_R + RING_INNER_R) / 2 / RING_OUTER_R;
export const STEP_DEG = 72;

export const RING_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061250_28696685-24a2-408e-8365-47c9b892d5cc.png&w=1024&q=90';

export const PROPS_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_061331_a11a52ac-d35b-4489-afdc-0e3d97464d02.png&w=1024&q=90';

export const PROPS_SHEET_W = 1024;
export const PROPS_SHEET_H = 688;

export const PROP_BOXES: Record<string, [number, number, number, number]> = {
  cone: [100, 63, 249, 276],
  rasp: [405, 214, 137, 132],
  blue: [691, 130, 186, 160],
  spoonL: [127, 381, 234, 211],
  spoonR: [658, 380, 233, 218],
};

export const FLAVOURS: FlavourSpec[] = [
  {
    id: 'berry-rose',
    nameHtml: 'BERRY /<br>ROSE',
    label: 'BERRY / ROSE',
    bg: '#9C8FD0',
    ink: '#34284A',
    bowlUrl:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_062631_ec34a231-9141-457a-afd9-637effe7ec03.png&w=1400&q=90',
    cupMaterialLabel: 'Glossy Ivory Porcelain · Gold Rim',
    cupColor: '#F5EFE6',
    cupRoughness: 0.16,
    cupMetalness: 0.04,
    scoopColors: ['#E24F7A', '#D9919F', '#6B2858'],
    scoopLabels: ['Raspberry', 'Damascus Rose', 'Blackcurrant'],
    toppingStyle: 'berry',
    ingredients: [
      { group: 'Gelato Base', items: 'Fresh whole milk, heavy cream, cane sugar, skim milk powder, locust bean gum' },
      { group: 'Raspberry', items: 'Heritage red raspberries, freeze-dried raspberry crumble, lemon juice' },
      { group: 'Rose', items: 'Damascus rose water, organic crystallised rose petals' },
      { group: 'Blackcurrant', items: 'Wild blackcurrants, fresh whole blueberries' },
    ],
    allergens: ['Dairy'],
    note: 'Prepared in an artisan kitchen that also handles tree nuts, eggs, soy, and gluten.',
  },
  {
    id: 'pistachio-cream',
    nameHtml: 'PISTACHIO /<br>CREAM',
    label: 'PISTACHIO / CREAM',
    bg: '#E8A0B4',
    ink: '#4A1F33',
    bowlUrl:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_062744_ac87ceec-2040-4078-80fd-6b6bf016f675.png&w=1400&q=90',
    cupMaterialLabel: 'Glossy Deep Burgundy Glaze · Gold Rim',
    cupColor: '#5B1325',
    cupRoughness: 0.18,
    cupMetalness: 0.06,
    scoopColors: ['#8BA34A', '#EFE3CD', '#F3E9D2'],
    scoopLabels: ['Bronte Pistachio', 'Vanilla Bean', 'White Chocolate Cream'],
    toppingStyle: 'pistachio',
    ingredients: [
      { group: 'Gelato Base', items: 'Fresh whole milk, heavy cream, cane sugar, pasteurised egg yolk, skim milk powder' },
      { group: 'Pistachio', items: 'Stone-ground Bronte green pistachios, toasted chopped pistachios, sea salt' },
      { group: 'Vanilla Bean', items: 'Madagascar Bourbon vanilla pods & cured vanilla bean seeds' },
      { group: 'White Chocolate', items: 'Cocoa butter white chocolate shavings, soy lecithin' },
    ],
    allergens: ['Dairy', 'Eggs', 'Tree Nuts (Pistachio)', 'Soy'],
    note: 'Prepared in an artisan kitchen that also handles hazelnuts, peanuts, and gluten.',
  },
  {
    id: 'mango-passion',
    nameHtml: 'MANGO /<br>PASSION',
    label: 'MANGO / PASSION',
    bg: '#F5D4BA',
    ink: '#5A3216',
    bowlUrl:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_062753_b99d867d-9f15-4cde-a4b0-08e68fe96931.png&w=1400&q=90',
    cupMaterialLabel: 'Glossy Cobalt Blue Glaze · Gold Rim',
    cupColor: '#12389A',
    cupRoughness: 0.16,
    cupMetalness: 0.06,
    scoopColors: ['#F7931A', '#F1A687', '#F6C232'],
    scoopLabels: ['Alphonso Mango', 'Yellow Peach', 'Passion Fruit'],
    toppingStyle: 'mango',
    ingredients: [
      { group: 'Gelato Base', items: 'Fresh whole milk, light cream, cane sugar, dextrose, citrus pectin' },
      { group: 'Mango', items: 'Alphonso mango purée, diced fresh ripe mango cubes' },
      { group: 'Peach', items: 'Sun-ripened yellow peach purée, fresh sliced peach' },
      { group: 'Passion Fruit', items: 'Tart passion fruit juice & crunchy passion fruit seeds' },
    ],
    allergens: ['Dairy'],
    note: 'Prepared in an artisan kitchen that also handles tree nuts, eggs, soy, and gluten.',
  },
  {
    id: 'dark-choc-hazelnut',
    nameHtml: 'DARK CHOC /<br>HAZELNUT',
    label: 'DARK CHOC / HAZELNUT',
    bg: '#C49A9A',
    ink: '#3B2222',
    bowlUrl:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_062803_7758f16c-7b82-4eb3-9c3e-aca45f2feda3.png&w=1400&q=90',
    cupMaterialLabel: 'Matte Sage-Green Stoneware · Gold Rim',
    cupColor: '#8B9A7B',
    cupRoughness: 0.72,
    cupMetalness: 0.02,
    scoopColors: ['#4D281D', '#B68863', '#8B5939'],
    scoopLabels: ['72% Dark Chocolate', 'Piedmont Hazelnut', 'Arabica Espresso'],
    toppingStyle: 'choc',
    ingredients: [
      { group: 'Gelato Base', items: 'Fresh whole milk, heavy cream, cane sugar, cocoa butter, skim milk powder' },
      { group: 'Dark Chocolate', items: '72% single-origin dark chocolate, Dutch cocoa, dark chocolate shavings' },
      { group: 'Hazelnut', items: 'Roasted Piedmont hazelnut paste, chopped roasted hazelnuts' },
      { group: 'Coffee', items: 'Slow-steeped Arabica espresso, whole roasted coffee beans' },
    ],
    allergens: ['Dairy', 'Tree Nuts (Hazelnut)', 'Soy'],
    note: 'Prepared in an artisan kitchen that also handles pistachios, eggs, peanuts, and gluten.',
  },
  {
    id: 'blueberry-lavender',
    nameHtml: 'BLUEBERRY /<br>LAVENDER',
    label: 'BLUEBERRY / LAVENDER',
    bg: '#EBD98A',
    ink: '#2D2F63',
    bowlUrl:
      'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261123_062812_b00d1221-9fcc-425e-9c6e-a51ed94ea059.png&w=1400&q=90',
    cupMaterialLabel: 'Glossy Terracotta Glaze · Gold Rim',
    cupColor: '#C95A2E',
    cupRoughness: 0.22,
    cupMetalness: 0.04,
    scoopColors: ['#6F5BA8', '#B89BD4', '#D7C4E8'],
    scoopLabels: ['Wild Blueberry', 'Provence Lavender', 'Pale Lilac Cream'],
    toppingStyle: 'blueberry',
    ingredients: [
      { group: 'Gelato Base', items: 'Fresh whole milk, heavy cream, cane sugar, skim milk powder, locust bean gum' },
      { group: 'Blueberry', items: 'Wild bilberry & cultivated blueberry compote, fresh whole blueberries' },
      { group: 'Lavender', items: 'Culinary Provence lavender blossom infusion, dried lavender buds' },
      { group: 'Sweet Cream', items: 'Cultured sweet cream, wildflower honey' },
    ],
    allergens: ['Dairy'],
    note: 'Prepared in an artisan kitchen that also handles tree nuts, eggs, soy, and gluten.',
  },
];
