jest.mock('react-native',()=>({
 Image:'Image',TouchableOpacity:'TouchableOpacity',View:'View',Text:'Text',
 PixelRatio:{getPixelSizeForLayoutSize:Math.round},useWindowDimensions:()=>({width:760,height:1013}),
 NativeModules:{SuperSearchNative:{recognitionNotebook:jest.fn(async(path:string)=>path.includes('/OCR'))}},
}));
jest.mock('./prettyPagePreview',()=>({renderPagePreview:jest.fn(async()=>({ink:'file:///fixture.png'}))}));
jest.mock('./approvedIcons',()=>({approvedIcon:(id:string)=>({uri:id})}));
jest.mock('./PrettyDivider',()=>({DottedRule:'DottedRule'}));
import React from 'react';
import {act,create,ReactTestRenderer} from 'react-test-renderer';
import {PageGallery,Tile} from './PrettyPageGallery';
import {PrettyResultRow} from './PrettyResultRow';

beforeEach(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;});
it('uses the notebook header to distinguish blank recognition and standard notebooks',async()=>{
 let view!:ReactTestRenderer;
 await act(async()=>{view=create(<>
  {['OCR','Regular'].map(name=><PrettyResultRow key={name} name={name} path={'/fixture/'+name+'.note'} icon="B69" onPress={()=>{}}/>)}
 </>);});
 expect(view.root.findAllByType('Image' as any).map(icon=>icon.props.source.uri)).toEqual(['B14','B15']);
 await act(async()=>view.unmount());
});
it('fits four columns in the measured width, preserves the exact page and opens it',async()=>{
 let view!:ReactTestRenderer;
 const rows=Array.from({length:8},(_,i)=>({path:'/fixture/OCR.note',page:i+1,openPage:i+1,mtime:20,at:12,exact:true}));
 const open=jest.fn();
 await act(async()=>{view=create(<PageGallery rows={rows} onOpen={open} scale={1}/>);});
 const host=view.root.findAllByType('View' as any).find(v=>v.props.onLayout)!;
 await act(async()=>host.props.onLayout({nativeEvent:{layout:{width:760,height:735}}}));
 const tiles=view.root.findAllByType(Tile);
 expect(tiles).toHaveLength(8);
 const width=tiles[0].props.width;
 expect(4*width+16).toBeLessThanOrEqual(760);
 expect(5*width+16).toBeGreaterThan(760);
 const last=tiles[7];
 expect(last.findAllByType('Text' as any).map(t=>t.props.children)).toEqual(['OCR.note','Page 8']);
 await act(async()=>last.findByType('TouchableOpacity' as any).props.onPress());
 expect(open).toHaveBeenCalledWith(rows[7]);
 await act(async()=>view.unmount());
});
