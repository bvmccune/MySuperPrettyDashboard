/** Preserve the existing journal key across upgrades for manual task retries. */
import {NativeModules} from 'react-native';
const {createJournal}=require('./task-journal');
const {DashboardNative}=NativeModules;
export const taskJournal=createJournal({
 read:()=>DashboardNative.loadSymbolTaskJournal(),
 write:(value:string)=>DashboardNative.saveSymbolTaskJournal(value),
});
