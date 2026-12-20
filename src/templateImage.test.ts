import {templateImageUri} from './templateImage';
it('uses local template image references without fetching external addresses',()=>{
  expect(templateImageUri('/templates/a.png')).toBe('file:///templates/a.png');
  for(const uri of ['file:///templates/b.png','content://templates/grid'])expect(templateImageUri(uri)).toBe(uri);
  for(const uri of ['style_grid','','//example.com/img','https://example.com/img'])expect(templateImageUri(uri)).toBeUndefined();
});
