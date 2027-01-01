import type { Category } from '../state/types';

const KEYWORDS: Record<string, string[]> = {
  Food: ['swiggy', 'zomato', 'blinkit', 'zepto', 'instamart', 'chai', 'tea', 'coffee', 'lunch', 'dinner', 'breakfast', 'snack', 'kirana', 'grocer', 'milk', 'vegetable', 'fruit', 'restaurant', 'cafe', 'dominos', 'pizza'],
  Transport: ['uber', 'ola', 'rapido', 'metro', 'bus', 'auto', 'petrol', 'diesel', 'fuel', 'parking', 'toll', 'cab', 'taxi'],
  Shopping: ['amazon', 'flipkart', 'myntra', 'meesho', 'ajio', 'clothes', 'shoes', 'nykaa'],
  Bills: ['electricity', 'recharge', 'jio', 'airtel', 'broadband', 'wifi', 'gas', 'water bill', 'insurance', 'emi'],
  Rent: ['rent', 'maintenance'],
  Health: ['medicine', 'pharmacy', 'medical', 'doctor', 'hospital', 'apollo', 'pharmeasy', 'gym'],
  Entertainment: ['netflix', 'spotify', 'hotstar', 'movie', 'bookmyshow', 'pvr', 'game', 'youtube'],
  Travel: ['irctc', 'train', 'flight', 'hotel', 'makemytrip', 'redbus', 'trip'],
  Education: ['course', 'book', 'udemy', 'fees', 'exam'],
};

/** Reads "swiggy 340", "uber ₹1,248" or "fridge 12k". The last number is the amount. */
export const parseQuickAdd = (text: string): { name: string; amount: number | null } => {
  const matches = [...text.matchAll(/(?:[₹$€£]|\brs\.?|\baed)?\s*(\d[\d,]*(?:\.\d{1,2})?)(k)?(?![\w.])/gi)];
  const last = matches[matches.length - 1];
  const name = (last ? text.slice(0, last.index) + ' ' + text.slice(last.index! + last[0].length) : text).replace(/\s+/g, ' ').trim();
  return {
    name: name.charAt(0).toUpperCase() + name.slice(1),
    amount: last ? Number(last[1].replace(/,/g, '')) * (last[2] ? 1000 : 1) : null,
  };
};

/** A category for a shop the app has not learned yet, from names common in India. */
export const guessCategory = (name: string, categories: Pick<Category, 'name'>[]): string | undefined => {
  const words = ` ${name.toLowerCase()} `;
  const own = categories.find((category) => words.includes(` ${category.name.toLowerCase()} `));
  if (own) return own.name;
  const match = Object.entries(KEYWORDS).find(([, keywords]) => keywords.some((keyword) => words.includes(` ${keyword}`)));
  return match && categories.some((category) => category.name === match[0]) ? match[0] : undefined;
};
