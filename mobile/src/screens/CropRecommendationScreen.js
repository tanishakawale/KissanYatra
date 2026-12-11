import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet } from 'react-native';
import * as Location from 'expo-location';
import { cropRecommendationService } from '../services/api';
import RegionalInsights from './RegionalInsights';
import RegionalSoil from './RegionalSoil';
import RegionalIrrigation from './RegionalIrrigation';

// Approximate district headquarters, not farm coordinates.
const DISTRICTS = {'Pune':[18.5204,73.8567],'Nashik':[19.9975,73.7898],'Chhatrapati Sambhajinagar':[19.8762,75.3433],'Ahilyanagar':[19.0948,74.7480],'Amravati':[20.9374,77.7796],'Akola':[20.7002,77.0082],'Nagpur':[21.1458,79.0882],'Solapur':[17.6599,75.9064],'Satara':[17.6805,74.0183],'Kolhapur':[16.705,74.2433],'Sangli':[16.8524,74.5815],'Latur':[18.4088,76.5604],'Nanded':[19.1383,77.321],'Yavatmal':[20.3899,78.1307],'Jalgaon':[21.0077,75.5626],'Dhule':[20.9042,74.7749],'Thane':[19.2183,72.9781],'Raigad':[18.6414,72.8722],'Ratnagiri':[16.9902,73.312],'Sindhudurg':[16.104,73.687],'Beed':[18.989,75.760],'Bhandara':[21.17,79.65],'Buldhana':[20.53,76.18],'Chandrapur':[19.96,79.30],'Dharashiv':[18.19,76.04],'Gadchiroli':[20.18,80.00],'Gondia':[21.46,80.20],'Hingoli':[19.72,77.15],'Jalna':[19.84,75.89],'Mumbai City':[18.96,72.83],'Mumbai Suburban':[19.06,72.84],'Nandurbar':[21.37,74.24],'Palghar':[19.69,72.77],'Parbhani':[19.27,76.78],'Wardha':[20.75,78.60],'Washim':[20.10,77.13]};
const names={season:'Season match',district_profile:'District profile',temperature:'Temperature fit',soil_model:'Soil classifier probability'};
const number=(x)=>typeof x==='number'&&Number.isFinite(x);
export const CropRecommendationScreen=()=>{
 const [mode,setMode]=useState('manual'),[district,setDistrict]=useState('Pune'),[districtSearch,setDistrictSearch]=useState(''),[showDistricts,setShowDistricts]=useState(false),[taluka,setTaluka]=useState(''),[village,setVillage]=useState(''),[season,setSeason]=useState('Auto'),[acres,setAcres]=useState('2'),[gps,setGps]=useState(null),[locating,setLocating]=useState(false),[loading,setLoading]=useState(false),[error,setError]=useState(''),[result,setResult]=useState(null);
 const input=(label,value,onChangeText,keyboardType='default')=><View key={label} style={{marginBottom:8}}><Text style={s.label}>{label}</Text><TextInput style={s.input} value={value} onChangeText={onChangeText} keyboardType={keyboardType} editable={!loading&&!locating}/></View>;
 const chip=(label,selected,onPress)=><TouchableOpacity key={label} disabled={loading||locating} onPress={onPress} style={[s.chip,selected&&s.active]}><Text style={selected?s.white:s.label}>{label}</Text></TouchableOpacity>;
 const resolveGps=async()=>{
    const p=await Location.requestForegroundPermissionsAsync();if(p.status!=='granted')throw Error('Location permission denied. Select a district manually.');
    const pos=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});const lat=pos.coords.latitude,lng=pos.coords.longitude;
    let g;try{g=(await Location.reverseGeocodeAsync({latitude:lat,longitude:lng}))[0];}catch(_){}
    if(!g?.region){const r=await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`);if(!r.ok)throw Error('Location lookup failed. Select a district manually.');const j=await r.json();g={region:j.principalSubdivision,city:j.city,subregion:j.localityInfo?.administrative?.find(x=>x.adminLevel===5)?.name, name:j.locality};}
    if(!/maharashtra/i.test(g.region||''))throw Error('This advisory currently covers Maharashtra only.');
    const normalize=x=>String(x||'').toLowerCase().replace(/[^a-z]/g,'').replace(/district$/,'');
    const aliases={aurangabad:'Chhatrapati Sambhajinagar',sambhajinagar:'Chhatrapati Sambhajinagar',ahmednagar:'Ahilyanagar',osmanabad:'Dharashiv'};
    const d=[g.subregion,g.district,g.city].map(x=>aliases[normalize(x)]||Object.keys(DISTRICTS).find(y=>normalize(y)===normalize(x))).find(Boolean);
    if(!d)throw Error('GPS district could not be identified. Select it manually.');
    const locality=[...new Set([g.name||g.city,d].filter(Boolean))].join(', ');
    const weather=await cropRecommendationService.getCurrentWeather(lat,lng);
    return {d,lat,lng,locality,weather};
 };
 const useGps=async()=>{setMode('gps');setGps(null);setResult(null);setError('');setLocating(true);try{setGps(await resolveGps());}catch(e){setError(e.message||'Location unavailable. Select a district.');}finally{setLocating(false);}};
 const run=async()=>{
  setError('');setResult(null);setLoading(true);
  try{
   const a=Number(acres);if(!acres.trim()||!Number.isFinite(a)||a<=0||a>10000)throw Error('Enter farm size between 0 and 10,000 acres.');
   let d=district,lat,lng,locality,locationSource;
   if(mode==='gps'){
    const position=gps||await resolveGps();setGps(position);({d,lat,lng,locality}=position);locationSource='Live GPS';
   }else{[lat,lng]=DISTRICTS[d];locality=[village.trim(),taluka.trim(),d].filter(Boolean).join(', ');locationSource='District headquarters approximation';
    if(taluka.trim()||village.trim()){
     const key=process.env.EXPO_PUBLIC_GEOAPIFY_KEY;
     if(key){const query=locality+', Maharashtra, India';const r=await fetch('https://api.geoapify.com/v1/geocode/search?text='+encodeURIComponent(query)+'&filter=countrycode:in&format=json&limit=5&apiKey='+encodeURIComponent(key));if(r.ok){const j=await r.json();const norm=x=>String(x||'').toLowerCase().replace(/[^a-z0-9]/g,'');const districtNames=[d,...(d==='Chhatrapati Sambhajinagar'?['Aurangabad','Sambhajinagar']:d==='Ahilyanagar'?['Ahmednagar']:d==='Dharashiv'?['Osmanabad']:[])];const match=(j.results||[]).find(x=>number(x.lat)&&number(x.lon)&&/maharashtra/i.test(x.state||'')&&districtNames.some(n=>norm(x.county||x.formatted).includes(norm(n)))&&norm(x.formatted).includes(norm(village.trim()||taluka.trim())));if(match){lat=match.lat;lng=match.lon;locationSource='Geocoded locality (approximate)';}}}
    }
   }
   const weather=await cropRecommendationService.getCurrentWeather(lat,lng);
   const crops=await cropRecommendationService.getHybridRecommendations({lat,lng,district:d,state:'Maharashtra',locality,weather,farmSizeAcres:a,season:season==='Auto'?null:season});
   setResult({crops,weather,d,locality,locationSource,acres:a,season:crops[0]?.season||season});
  }catch(e){setError(e.message||'Recommendation failed.');}finally{setLoading(false);}
 };
 return <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
  <Text style={s.title}>Regional Crop & Yield Advisory</Text><Text style={s.muted}>Compare crops by district, growing season, weather and farm size. No soil test required.</Text>
  <View style={s.card}><Text style={s.heading}>1. Farm location</Text><View style={s.row}>{chip('Select district',mode==='manual',()=>{setMode('manual');setError('');setResult(null);})}{chip('Use GPS',mode==='gps',useGps)}</View>
  {mode==='gps'&&<>{locating?<ActivityIndicator color="#2E7D32"/>:gps?<><Text style={s.heading}>{gps.locality}</Text><Text style={s.muted}>{gps.weather.temperatureC.toFixed(1)}°C · {gps.weather.rainfallMm.toFixed(1)} mm daily rainfall</Text></>:<Text style={s.muted}>Tap Use GPS to detect your location.</Text>}</>}
  {mode==='manual'&&<><Text style={s.label}>Maharashtra district</Text><TouchableOpacity disabled={loading||locating} style={s.input} onPress={()=>setShowDistricts(!showDistricts)}><Text style={s.label}>{district} ▾</Text></TouchableOpacity>{showDistricts&&<View style={{marginBottom:10}}>{input('Search district',districtSearch,setDistrictSearch)}<View style={s.row}>{Object.keys(DISTRICTS).filter(d=>d.toLowerCase().includes(districtSearch.toLowerCase())).map(d=>chip(d,d===district,()=>{setDistrict(d);setShowDistricts(false);setDistrictSearch('');setTaluka('');setVillage('');}))}</View></View>}{input('Taluka (optional)',taluka,setTaluka)}{input('Village (optional)',village,setVillage)}<Text style={s.muted}>Weather uses district headquarters unless locality geocoding succeeds. Crop profiles remain district-level.</Text></>}
  </View>
  <View style={s.card}><Text style={s.heading}>2. Season & farm size</Text><View style={s.row}>{['Auto','Kharif','Rabi','Summer'].map(x=>chip(x,x===season,()=>setSeason(x)))}</View><View style={s.row}>{['1','2','5','10'].map(x=>chip(x+' acre'+(x==='1'?'':'s'),x===acres,()=>setAcres(x)))}</View>{input('Farm size (acres)',acres,setAcres,'numeric')}</View>

  <RegionalSoil district={mode==='gps'?gps?.d:district}/>
  <RegionalIrrigation district={mode==='gps'?gps?.d:district}/>
  <RegionalInsights district={mode==='gps'?gps?.d:district}/>
  <TouchableOpacity style={[s.button,loading&&{opacity:.6}]} disabled={loading||locating} onPress={run}>{loading?<ActivityIndicator color="white"/>:<Text style={s.white}>Generate crop recommendations</Text>}</TouchableOpacity>
  {!!error&&<Text style={s.error}>{error}</Text>}
  {result&&<><View style={s.card}><Text style={s.heading}>{result.locality}</Text><Text style={s.muted}>{result.locationSource} · {result.season} · {result.acres} acres</Text><Text style={s.heading}>{result.weather.temperatureC.toFixed(1)}°C · {result.weather.rainfallMm.toFixed(1)} mm daily rainfall</Text><Text style={s.muted}>Current weather is not a seasonal forecast. Ranking uses regional crop profiles and current temperature. It does not measure soil suitability or guarantee yield.</Text></View><Text style={s.title}>Ranked crops ({result.crops.length})</Text>{result.crops.length===0&&<Text style={s.muted}>No matching crops for this season.</Text>}{result.crops.map((c,i)=>{const y=c.yield||{},m=c.market_signal||{},score=c.suitability_score;return <View style={s.card} key={c.dataset_key||i}><Text style={s.heading}>{i+1}. {c.crop_name}</Text><Text style={s.muted}>{c.notes}</Text>{number(score)&&<><Text style={s.score}>{score.toFixed(1)} / 100 regional fit</Text><View style={s.track}><View style={[s.bar,{width:Math.max(0,Math.min(100,score))+'%'}]}/></View>{Object.entries(c.score_components||{}).map(([k,v])=><Text key={k} style={s.label}>{names[k]||k}: {number(v)?(v*100).toFixed(0)+'%':'Unavailable'} </Text>)}</>}
  <View style={s.panel}><Text style={s.heading}>Yield estimate</Text><Text style={s.score}>{number(y.total_quintals)?y.total_quintals+' Qtl':'Unavailable'}</Text><Text style={s.muted}>{number(y.total_tonnes)?y.total_tonnes+' tonnes · ':''}{y.estimate_source||'Source unavailable'}</Text><Text style={s.muted}>{y.rainfall_source||''}{number(y.annual_rainfall_mm)?' · '+y.annual_rainfall_mm+' mm annual input':''}</Text><Text style={s.muted}>{y.weather_impact}</Text></View>
  <View style={s.panel}><Text style={s.heading}>Mandi price trend</Text><Text style={s.label}>{m.status==='Historical price movement'?'Historical (not current): ':''}{number(m.change_percent)?`${m.trend}: ${m.change_percent>0?'+':''}${m.change_percent}%`:m.status||'No comparable recent prices'}</Text>{number(m.change_percent)&&<Text style={s.muted}>Two 7-day periods · {m.comparable_series} comparable series · last report {m.as_of} · {m.source}</Text>}{Array.isArray(m.latest_prices)&&m.latest_prices.length>0&&<><Text style={s.heading}>Last reported mandi prices</Text><Text style={s.muted}>Recorded modal prices, not live quotes or forecasts. ₹ per quintal.</Text>{m.latest_prices.map((q,i)=><View key={i} style={{borderTopWidth:1,borderTopColor:'#DCE9D9',paddingVertical:8}}><Text style={s.score}>₹{Number(q.price).toLocaleString('en-IN',{maximumFractionDigits:2})} / qtl</Text><Text style={s.label}>{q.market} · {q.commodity}</Text><Text style={s.muted}>{q.variety||'Variety not recorded'} · {q.grade||'Grade not recorded'} · {q.date}</Text><Text style={s.muted}>{q.source}</Text></View>)}</>}{(!m.latest_prices||!m.latest_prices.length)&&<Text style={s.muted}>No matching district price available in the archive.</Text>}<Text style={s.muted}>Price trends alone cannot establish oversupply.</Text></View></View>;})}</>}
 </ScrollView>;
};
const s=StyleSheet.create({page:{padding:18,paddingBottom:90,backgroundColor:'#F3FAF1'},title:{fontSize:22,fontWeight:'800',color:'#203125',marginBottom:8},heading:{fontSize:16,fontWeight:'800',color:'#203125',marginBottom:6},muted:{fontSize:13,color:'#526457',lineHeight:19,marginBottom:6},label:{fontSize:13,color:'#203125',fontWeight:'600',marginBottom:3},card:{backgroundColor:'white',borderColor:'#DCE9D9',borderWidth:1,borderRadius:14,padding:14,marginTop:12},row:{flexDirection:'row',flexWrap:'wrap',gap:7,marginVertical:8},chip:{paddingHorizontal:10,paddingVertical:8,backgroundColor:'#EDF3EB',borderRadius:8},active:{backgroundColor:'#2E7D32'},white:{color:'white',fontWeight:'700',textAlign:'center'},input:{borderWidth:1,borderColor:'#CBD9CA',borderRadius:8,padding:10,color:'#203125',backgroundColor:'#FAFCFA',marginBottom:5},button:{backgroundColor:'#2E7D32',padding:15,borderRadius:10,marginVertical:14},link:{color:'#2E7D32',fontWeight:'700'},error:{color:'#A32626',backgroundColor:'#FCE9E9',padding:12,borderRadius:8},score:{fontSize:20,fontWeight:'800',color:'#23692B',marginVertical:5},track:{height:8,backgroundColor:'#E0EBDD',borderRadius:4,overflow:'hidden',marginBottom:8},bar:{height:8,backgroundColor:'#2E7D32'},panel:{backgroundColor:'#F0F7ED',borderRadius:8,padding:10,marginTop:10}});
