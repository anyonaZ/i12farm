import { createElement } from 'react';
import {
  Add01Icon,
  AppleIcon,
  ArrowLeft01Icon,
  AvocadoIcon,
  BananaIcon,
  BookOpen01Icon,
  BugIcon,
  CallIcon,
  Camera01Icon,
  Cancel01Icon,
  CarrotIcon,
  ChartHistogramIcon,
  ChartIncreaseIcon,
  CheckmarkBadge01Icon,
  ClipboardIcon,
  CompassIcon,
  ComputerIcon,
  CornIcon,
  DropletIcon,
  EggsIcon,
  FishIcon,
  FlowerPotIcon,
  GlobeIcon,
  GreenHouseIcon,
  HeartIcon,
  Honey01Icon,
  InboxIcon,
  LeafyGreenIcon,
  LibraryIcon,
  Location01Icon,
  LockKeyIcon,
  Mail01Icon,
  Megaphone01Icon,
  Message01Icon,
  MilkIcon,
  MinusSignIcon,
  Moon02Icon,
  MushroomIcon,
  OrangeIcon,
  PackageIcon,
  PawPrintIcon,
  PepperIcon,
  PineTreeIcon,
  Plant01Icon,
  RabbitIcon,
  Recycle03Icon,
  Route01Icon,
  Search01Icon,
  SentIcon,
  Share01Icon,
  Shield01Icon,
  ShoppingBag01Icon,
  SnailIcon,
  StarIcon,
  StethoscopeIcon,
  Sun03Icon,
  Tick02Icon,
  TractorIcon,
  UserIcon,
  Wallet01Icon,
  WatermelonIcon,
  WheatIcon,
  WormIcon,
  Store01Icon,
} from '@hugeicons/core-free-icons';

// Icons: Hugeicons Stroke Rounded (free set, MIT licence), chosen with the
// Emerald Fresh look on 12 Nov 2026. Each icon is a list of SVG shapes on a
// 24×24 grid; only the icons named here end up in the app bundle.
type Shape = readonly [string, Readonly<Record<string, string | number>>];
export const ICONS = {
  drop: MilkIcon,
  egg: EggsIcon,
  paw: PawPrintIcon,
  fish: FishIcon,
  hex: Honey01Icon,
  leaf: LeafyGreenIcon,
  fruit: AppleIcon,
  grain: WheatIcon,
  sprout: Plant01Icon,
  sack: PackageIcon,
  cross: StethoscopeIcon,
  book: BookOpen01Icon,
  compass: CompassIcon,
  inbox: InboxIcon,
  search: Search01Icon,
  back: ArrowLeft01Icon,
  heart: HeartIcon,
  share: Share01Icon,
  phone: CallIcon,
  chat: Message01Icon,
  pin: Location01Icon,
  plus: Add01Icon,
  check: Tick02Icon,
  close: Cancel01Icon,
  camera: Camera01Icon,
  route: Route01Icon,
  user: UserIcon,
  badge: CheckmarkBadge01Icon,
  clipboard: ClipboardIcon,
  chart: ChartHistogramIcon,
  trend: ChartIncreaseIcon,
  star: StarIcon,
  bag: ShoppingBag01Icon,
  wallet: Wallet01Icon,
  send: SentIcon,
  minus: MinusSignIcon,
  lock: LockKeyIcon,
  megaphone: Megaphone01Icon,
  shield: Shield01Icon,
  globe: GlobeIcon,
  sun: Sun03Icon,
  moon: Moon02Icon,
  device: ComputerIcon,
  pot: FlowerPotIcon,
  water: DropletIcon,
  pepper: PepperIcon,
  corn: CornIcon,
  carrot: CarrotIcon,
  melon: WatermelonIcon,
  avocado: AvocadoIcon,
  orange: OrangeIcon,
  banana: BananaIcon,
  tree: PineTreeIcon,
  rabbit: RabbitIcon,
  greenhouse: GreenHouseIcon,
  recycle: Recycle03Icon,
  worm: WormIcon,
  mushroom: MushroomIcon,
  snail: SnailIcon,
  bug: BugIcon,
  tractor: TractorIcon,
  library: LibraryIcon,
  mail: Mail01Icon,
  store: Store01Icon,
} as const satisfies Record<string, readonly Shape[]>;

export type IconName = keyof typeof ICONS;

// Farm activities (farm_categories, grouped by farm_category_groups since the
// Dec 2026 categories). Icons match the icon column in the categories_v2
// migration; colours (farm covers) follow the group, so related farms look alike.
export const CATEGORY_GROUP: Record<string, string> = {
  'kitchen-gardening': 'urban-farming',
  'sack-vertical-farming': 'urban-farming',
  'container-gardening': 'urban-farming',
  hydroponics: 'urban-farming',
  'balcony-fruit-herbs': 'urban-farming',
  'tomato-farming': 'crop-horticulture',
  'onion-farming': 'crop-horticulture',
  'capsicum-chilli': 'crop-horticulture',
  'cabbage-kale-spinach': 'crop-horticulture',
  'maize-beans': 'crop-horticulture',
  'potato-sweet-potato': 'crop-horticulture',
  'watermelon-cucumber': 'crop-horticulture',
  'french-beans-export-veg': 'crop-horticulture',
  'indigenous-vegetables': 'crop-horticulture',
  'avocado-farming': 'fruit-orchards',
  'mango-farming': 'fruit-orchards',
  'passion-fruit-farming': 'fruit-orchards',
  'orange-citrus-farming': 'fruit-orchards',
  'pawpaw-farming': 'fruit-orchards',
  'banana-farming': 'fruit-orchards',
  macadamia: 'fruit-orchards',
  'dairy-farming': 'livestock-dairy',
  'beef-cattle': 'livestock-dairy',
  'goat-sheep-farming': 'livestock-dairy',
  'pig-farming': 'livestock-dairy',
  'rabbit-farming': 'livestock-dairy',
  'improved-kienyeji-chicken': 'poultry',
  'broiler-production': 'poultry',
  'layer-egg-production': 'poultry',
  'incubation-chick-brooding': 'poultry',
  'greenhouse-farming': 'greenhouse-modern',
  'compost-organic-manure': 'organic-sustainable',
  vermicomposting: 'organic-sustainable',
  'regenerative-farming': 'organic-sustainable',
  'beekeeping-honey': 'other-farming',
  'mushroom-farming': 'other-farming',
  'fish-farming': 'other-farming',
  'snail-farming': 'other-farming',
  'tree-nurseries-seedlings': 'other-farming',
  'herbs-medicinal-plants': 'other-farming',
  'black-soldier-fly': 'other-farming',
  'drip-irrigation': 'experts',
  'tractor-hire': 'experts',
  'vet-services': 'experts',
};

export const CATEGORY_ICON: Record<string, IconName> = {
  // groups (Explore filter chips)
  'urban-farming': 'pot',
  'crop-horticulture': 'leaf',
  'fruit-orchards': 'fruit',
  'livestock-dairy': 'paw',
  poultry: 'egg',
  'greenhouse-modern': 'greenhouse',
  'organic-sustainable': 'recycle',
  'other-farming': 'hex',
  experts: 'badge',
  // activities
  'kitchen-gardening': 'leaf',
  'sack-vertical-farming': 'sack',
  'container-gardening': 'pot',
  hydroponics: 'water',
  'balcony-fruit-herbs': 'pot',
  'tomato-farming': 'fruit',
  'onion-farming': 'leaf',
  'capsicum-chilli': 'pepper',
  'cabbage-kale-spinach': 'leaf',
  'maize-beans': 'corn',
  'potato-sweet-potato': 'carrot',
  'watermelon-cucumber': 'melon',
  'french-beans-export-veg': 'leaf',
  'indigenous-vegetables': 'leaf',
  'avocado-farming': 'avocado',
  'mango-farming': 'fruit',
  'passion-fruit-farming': 'fruit',
  'orange-citrus-farming': 'orange',
  'pawpaw-farming': 'fruit',
  'banana-farming': 'banana',
  macadamia: 'tree',
  'dairy-farming': 'drop',
  'beef-cattle': 'paw',
  'goat-sheep-farming': 'paw',
  'pig-farming': 'paw',
  'rabbit-farming': 'rabbit',
  'improved-kienyeji-chicken': 'egg',
  'broiler-production': 'egg',
  'layer-egg-production': 'egg',
  'incubation-chick-brooding': 'egg',
  'greenhouse-farming': 'greenhouse',
  'compost-organic-manure': 'recycle',
  vermicomposting: 'worm',
  'regenerative-farming': 'sprout',
  'beekeeping-honey': 'hex',
  'mushroom-farming': 'mushroom',
  'fish-farming': 'fish',
  'snail-farming': 'snail',
  'tree-nurseries-seedlings': 'tree',
  'herbs-medicinal-plants': 'sprout',
  'black-soldier-fly': 'bug',
  'drip-irrigation': 'water',
  'tractor-hire': 'tractor',
  'vet-services': 'cross',
};

const GROUP_HUE: Record<string, number> = {
  'urban-farming': 150,
  'crop-horticulture': 120,
  'fruit-orchards': 90,
  'livestock-dairy': 200,
  poultry: 38,
  'greenhouse-modern': 175,
  'organic-sustainable': 30,
  'other-farming': 45,
  experts: 160,
};

/** Farm-cover colour for an activity (or a group). */
export const CATEGORY_HUE: Record<string, number> = Object.fromEntries([
  ...Object.entries(GROUP_HUE),
  ...Object.entries(CATEGORY_GROUP).map(([slug, group]) => [slug, GROUP_HUE[group]]),
]);

/** The icon's shapes, for drawing inside another SVG (farm covers). */
export function IconShapes({ name }: { name: IconName }) {
  return (
    <>
      {(ICONS[name] as readonly Shape[]).map(([tag, attrs], i) => {
        const { key: _key, ...props } = attrs as Record<string, string | number>;
        return createElement(tag, { ...props, key: i });
      })}
    </>
  );
}

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      data-icon={name}
      className={className}
    >
      <IconShapes name={name} />
    </svg>
  );
}
