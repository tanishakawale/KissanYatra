import React from 'react';
import { View } from 'react-native';
import { WebView } from 'react-native-webview';
export default function MapSurface({html,onMessage}) {
 return <View style={{height:320,width:'100%',borderRadius:10,overflow:'hidden'}}><WebView source={{html}} originWhitelist={['*']} javaScriptEnabled onMessage={onMessage} onShouldStartLoadWithRequest={r=>r.url==='about:blank'||r.url.startsWith('data:text/html')} setSupportMultipleWindows={false} style={{flex:1}} /></View>;
}
