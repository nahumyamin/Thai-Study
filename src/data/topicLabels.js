// English names and groups for the Thai-only topic labels in vocab.js.
// Keys must match `topics` in vocab.js; scripts/check-content.mjs verifies it.
import { topics } from './vocab.js';

export const TOPIC_GROUPS = [
  { id: 'daily', label: 'Daily life', topics: {
    food: 'Food', family: 'Family', time: 'Time', water: 'Drinking water', laundry: 'Laundry',
    electricity: 'Electricity', seven: '7-Eleven', coffee: 'Coffee shops', vending: 'Vending machines',
    massage: 'Massage shops', pets: 'Pets',
  } },
  { id: 'city', label: 'City & transport', topics: {
    city: 'The city', transport: 'Trains', lavalin: 'Lavalin Skytrain', motorbike: 'Motorcycle taxis',
    airplane: 'Flying', license: "Driver's licences",
  } },
  { id: 'money', label: 'Money & work', topics: {
    finance: 'Finance', cashcredit: 'Cash or credit card', gold: 'Gold', mortgage: 'Home loans',
    commerce: 'Online selling', market: 'Markets', vendor: 'Street vendors', labor: 'Labour',
    retirement: 'Retirement',
  } },
  { id: 'society', label: 'Society & education', topics: {
    society: 'Society', disability: 'Disability rights', military: 'Military', degree: 'University degrees',
    entrance: 'Entrance exams', exfan: 'Ex-partners', beliefs: 'Beliefs', funeral: 'Funerals',
  } },
  { id: 'health', label: 'Health & nature', topics: {
    health: 'Health', dengue: 'Dengue fever', supplement: 'Supplements', incense: 'Incense smoke',
    wildlife: 'Animals', ivory: 'Ivory', plastic: 'Plastic', mekong: 'The Mekong',
  } },
  { id: 'language', label: 'Language', topics: { grammar: 'Grammar words' } },
];

const EN = Object.assign({}, ...TOPIC_GROUPS.map(g => g.topics));

export const topicEn = (key) => EN[key] ?? topics[key]?.label ?? key;
export const topicTh = (key) => topics[key]?.label ?? '';
