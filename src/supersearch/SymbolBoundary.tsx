import React from 'react';
import {Text,TouchableOpacity,View} from 'react-native';
import {dashboardFont} from '../prettyDesign';
/** Contain native symbol-screen render errors without exposing personal ink or paths. */
export class SymbolBoundary extends React.Component<{children:React.ReactNode;onClose:()=>void},{code:string|null}>{
 state={code:null as string|null};
 static getDerivedStateFromError(error:unknown){return {code:error instanceof TypeError?'SYM-RENDER-TYPE':error instanceof RangeError?'SYM-RENDER-RANGE':'SYM-RENDER'};}
 render(){return this.state.code?<View style={{padding:20}}><Text style={{fontFamily:dashboardFont(600),fontSize:22,color:'#000'}}>Symbol management could not load</Text><Text style={{fontFamily:dashboardFont(500),fontSize:18,color:'#000',marginVertical:12}}>Error: {this.state.code}. Your notebooks have not been changed by this screen.</Text><TouchableOpacity onPress={()=>this.setState({code:null})}><Text style={{fontSize:21,color:'#000'}}>Retry</Text></TouchableOpacity><TouchableOpacity onPress={this.props.onClose}><Text style={{fontSize:21,color:'#000',marginTop:20}}>Return</Text></TouchableOpacity></View>:this.props.children;}
}
