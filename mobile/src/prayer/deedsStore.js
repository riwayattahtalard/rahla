// The daily deeds log (deeds.js) on the phone.
import { readLocal, writeLocal } from '../localStore';

const FILE = 'deeds';
export const getDeeds = () => readLocal(FILE, {});
export const saveDeeds = (log) => writeLocal(FILE, log);
