// Code points from @expo/vector-icons 15.1.1, the version used by ExpenseFlow.
const glyphs = {
  cellphone: 983324,
  airplane: 983069,
  "view-dashboard-outline": 985629,
  "view-dashboard": 984430,
  "chart-timeline-variant": 986771,
  "chart-box": 988493,
  "chart-box-outline": 988494,
  creation: 984692,
  "creation-outline": 990251,
  "bank-outline": 986752,
  "tag-outline": 984316,
  "bell-ring-outline": 983199,
  cog: 984211,
  "cog-outline": 985275,
  plus: 984085,
  "wallet-outline": 986077,
  "chevron-down": 983360,
  "chevron-left": 983361,
  "chevron-right": 983362,
  menu: 983900,
  close: 983382,
  "tray-arrow-down": 983328,
  magnify: 983881,
  "tune-variant": 988482,
  "arrow-top-right": 983132,
  "eye-outline": 984784,
  "eye-off-outline": 984785,
  "pencil-outline": 986294,
  "trending-down": 984371,
  "trending-up": 984373,
  "arrow-right": 983124,
  bell: 983194,
  "bell-outline": 983196,
  "trash-can-outline": 985722,
  "delete-outline": 985575,
  check: 983340,
  "calendar-month-outline": 986648,
  "arrow-up": 983133,
  "dots-horizontal": 983512,
  "silverware-fork-knife": 985712,
  train: 984364,
  "cart-outline": 983313,
  "shopping-outline": 987605,
  "file-document-outline": 985582,
  "movie-outline": 986589,
  mouse: 983933,
  "medical-bag": 984815,
  car: 983307,
  star: 984270,
  cash: 983316,
  "credit-card-outline": 983451,
  "palette-outline": 986636,
  "delete-forever": 984552,
  "unfold-more-horizontal": 984399,
  "weather-night": 984468,
  "white-balance-sunny": 984488,
} as const;
export type IconName = keyof typeof glyphs;

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <i className="mdi" aria-hidden="true" style={{ fontSize: size }}>
      {String.fromCodePoint(glyphs[name])}
    </i>
  );
}

// Keep the note overrides in the same order as the mobile ExpenseItem.
export function expenseIcon(category: string, note: string): IconName {
  if (/mouse|laptop|keyboard|gadget/i.test(note) || /electron/i.test(category))
    return "mouse";
  if (
    /travel|transport/i.test(category) ||
    /uber|ola|flight|cab|airport/i.test(note)
  )
    return "car";
  if (/shop/i.test(category) || /amazon|flipkart|swiggy|zomato/i.test(note))
    return "shopping-outline";
  if (/food|dining/i.test(category)) return "silverware-fork-knife";
  if (/bill|utilit|recharge|rent/i.test(category))
    return "file-document-outline";
  if (/health|med/i.test(category)) return "medical-bag";
  if (/entert/i.test(category) || /movie|netflix/i.test(note))
    return "movie-outline";
  return "tag-outline";
}

// The app uses a separate map in its category breakdown.
export function analyticsIcon(category: string): IconName {
  if (/food|dining/i.test(category)) return "silverware-fork-knife";
  if (/travel|transport/i.test(category)) return "train";
  if (/grocery|supermarket/i.test(category)) return "cart-outline";
  if (/shop/i.test(category)) return "shopping-outline";
  if (/bill|utilit/i.test(category)) return "file-document-outline";
  if (/movie|entert/i.test(category)) return "movie-outline";
  return "dots-horizontal";
}

export function accountIcon(account: string): IconName {
  if (/cash|physical/i.test(account)) return "cash";
  if (/card|diners|visa/i.test(account)) return "credit-card-outline";
  if (/bank|sbi|hdfc/i.test(account)) return "bank-outline";
  return "wallet-outline";
}
export function entryIcon(category: string): IconName {
  if (/food|dining/i.test(category)) return "silverware-fork-knife";
  if (/shop/i.test(category)) return "shopping-outline";
  if (/travel|trip|flight/i.test(category)) return "airplane";
  if (/transport|cab|uber/i.test(category)) return "car";
  if (/bill|utilit/i.test(category)) return "file-document-outline";
  if (/movie|entert/i.test(category)) return "movie-outline";
  if (/tech|electron|gadget/i.test(category)) return "mouse";
  if (/health|med/i.test(category)) return "medical-bag";
  return "tag-outline";
}
