/** One shared serial journal for manual and handwritten native task writes. */
import {NativeModules} from 'react-native';
const {createJournal}=require('./task-journal');
const {DashboardNative}=NativeModules;
export const taskJournal=createJournal({
 read:()=>DashboardNative.loadSymbolTaskJournal(),
 write:(value:string)=>DashboardNative.saveSymbolTaskJournal(value),
});
