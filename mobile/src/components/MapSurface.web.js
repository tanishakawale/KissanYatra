import React from 'react';
export default function MapSurface({frame,html}) { return React.createElement('iframe',{ref:frame,title:'Equipment map',srcDoc:html,sandbox:'allow-scripts',style:{width:'100%',height:320,border:0,borderRadius:10}}); }
