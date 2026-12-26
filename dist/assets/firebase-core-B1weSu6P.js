const Ks=()=>{};var ui={};/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ji=function(e){const i=[];let r=0;for(let a=0;a<e.length;a++){let h=e.charCodeAt(a);h<128?i[r++]=h:h<2048?(i[r++]=h>>6|192,i[r++]=h&63|128):(h&64512)===55296&&a+1<e.length&&(e.charCodeAt(a+1)&64512)===56320?(h=65536+((h&1023)<<10)+(e.charCodeAt(++a)&1023),i[r++]=h>>18|240,i[r++]=h>>12&63|128,i[r++]=h>>6&63|128,i[r++]=h&63|128):(i[r++]=h>>12|224,i[r++]=h>>6&63|128,i[r++]=h&63|128)}return i},Xs=function(e){const i=[];let r=0,a=0;for(;r<e.length;){const h=e[r++];if(h<128)i[a++]=String.fromCharCode(h);else if(h>191&&h<224){const w=e[r++];i[a++]=String.fromCharCode((h&31)<<6|w&63)}else if(h>239&&h<365){const w=e[r++],g=e[r++],I=e[r++],S=((h&7)<<18|(w&63)<<12|(g&63)<<6|I&63)-65536;i[a++]=String.fromCharCode(55296+(S>>10)),i[a++]=String.fromCharCode(56320+(S&1023))}else{const w=e[r++],g=e[r++];i[a++]=String.fromCharCode((h&15)<<12|(w&63)<<6|g&63)}}return i.join("")},Bi={byteToCharMap_:null,charToByteMap_:null,byteToCharMapWebSafe_:null,charToByteMapWebSafe_:null,ENCODED_VALS_BASE:"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789",get ENCODED_VALS(){return this.ENCODED_VALS_BASE+"+/="},get ENCODED_VALS_WEBSAFE(){return this.ENCODED_VALS_BASE+"-_."},HAS_NATIVE_SUPPORT:typeof atob=="function",encodeByteArray(e,i){if(!Array.isArray(e))throw Error("encodeByteArray takes an array as a parameter");this.init_();const r=i?this.byteToCharMapWebSafe_:this.byteToCharMap_,a=[];for(let h=0;h<e.length;h+=3){const w=e[h],g=h+1<e.length,I=g?e[h+1]:0,S=h+2<e.length,E=S?e[h+2]:0,R=w>>2,A=(w&3)<<4|I>>4;let P=(I&15)<<2|E>>6,W=E&63;S||(W=64,g||(P=64)),a.push(r[R],r[A],r[P],r[W])}return a.join("")},encodeString(e,i){return this.HAS_NATIVE_SUPPORT&&!i?btoa(e):this.encodeByteArray(ji(e),i)},decodeString(e,i){return this.HAS_NATIVE_SUPPORT&&!i?atob(e):Xs(this.decodeStringToByteArray(e,i))},decodeStringToByteArray(e,i){this.init_();const r=i?this.charToByteMapWebSafe_:this.charToByteMap_,a=[];for(let h=0;h<e.length;){const w=r[e.charAt(h++)],I=h<e.length?r[e.charAt(h)]:0;++h;const E=h<e.length?r[e.charAt(h)]:64;++h;const A=h<e.length?r[e.charAt(h)]:64;if(++h,w==null||I==null||E==null||A==null)throw new Ys;const P=w<<2|I>>4;if(a.push(P),E!==64){const W=I<<4&240|E>>2;if(a.push(W),A!==64){const L=E<<6&192|A;a.push(L)}}}return a},init_(){if(!this.byteToCharMap_){this.byteToCharMap_={},this.charToByteMap_={},this.byteToCharMapWebSafe_={},this.charToByteMapWebSafe_={};for(let e=0;e<this.ENCODED_VALS.length;e++)this.byteToCharMap_[e]=this.ENCODED_VALS.charAt(e),this.charToByteMap_[this.byteToCharMap_[e]]=e,this.byteToCharMapWebSafe_[e]=this.ENCODED_VALS_WEBSAFE.charAt(e),this.charToByteMapWebSafe_[this.byteToCharMapWebSafe_[e]]=e,e>=this.ENCODED_VALS_BASE.length&&(this.charToByteMap_[this.ENCODED_VALS_WEBSAFE.charAt(e)]=e,this.charToByteMapWebSafe_[this.ENCODED_VALS.charAt(e)]=e)}}};class Ys extends Error{constructor(){super(...arguments),this.name="DecodeBase64StringError"}}const Js=function(e){const i=ji(e);return Bi.encodeByteArray(i,!0)},oe=function(e){return Js(e).replace(/\./g,"")},Zs=function(e){try{return Bi.decodeString(e,!0)}catch(i){console.error("base64Decode failed: ",i)}return null};/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Qs(){if(typeof self<"u")return self;if(typeof window<"u")return window;if(typeof global<"u")return global;throw new Error("Unable to locate global object.")}/**
 * @license
 * Copyright 2022 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const tr=()=>Qs().__FIREBASE_DEFAULTS__,er=()=>{if(typeof process>"u"||typeof ui>"u")return;const e=ui.__FIREBASE_DEFAULTS__;if(e)return JSON.parse(e)},nr=/^(?:(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*localhost|127\.0\.0\.1|\[::1\]|::1)$/i,ir=/^(?:(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/i,fi=new Set;function Fe(e){fi.has(e)||(fi.add(e),console.warn(`[@firebase/util] ${e}`))}function sr(e){if(typeof e!="string")return!1;const i=ir.exec(e);if(!i)return!1;const r=Number(i[1]);return r>=1&&r<=65535}function rr(e){var r;if(!e||typeof e!="object"||Array.isArray(e))return;const i=e;if("forceEnvironment"in i&&(Fe("Ignoring `forceEnvironment` in the __FIREBASE_DEFAULTS__ cookie."),delete i.forceEnvironment),"emulatorHosts"in i){const a=typeof location<"u"&&location?location.hostname:(r=document.location)==null?void 0:r.hostname;if(!a||!nr.test(a))Fe(`Ignoring \`emulatorHosts\` in the __FIREBASE_DEFAULTS__ cookie because '${a||"unknown"}' is not a loopback address, so the SDK will connect to production services. Call connect*Emulator() to use the emulators here.`),delete i.emulatorHosts;else if(!i.emulatorHosts||typeof i.emulatorHosts!="object"||Array.isArray(i.emulatorHosts))delete i.emulatorHosts;else{for(const h of Object.keys(i.emulatorHosts)){const w=i.emulatorHosts[h];sr(w)||(Fe(`Ignoring \`emulatorHosts.${h}\` in the __FIREBASE_DEFAULTS__ cookie because '${String(w)}' is not a loopback host, so '${h}' will connect to production. Call connect*Emulator() to use an emulator on another host.`),delete i.emulatorHosts[h])}Object.keys(i.emulatorHosts).length===0&&delete i.emulatorHosts}}return Object.keys(i).length>0?i:void 0}const or=()=>{if(typeof document>"u")return;let e;try{e=document.cookie.match(/__FIREBASE_DEFAULTS__=([^;]+)/)}catch{return}const i=e&&Zs(e[1]);return i?rr(JSON.parse(i)):void 0},ue=()=>{try{return Ks()||tr()||er()||or()}catch(e){console.info(`Unable to get __FIREBASE_DEFAULTS__ due to: ${e}`);return}},ar=e=>{var i,r;return(r=(i=ue())==null?void 0:i.emulatorHosts)==null?void 0:r[e]},lh=e=>{const i=ar(e);if(!i)return;const r=i.lastIndexOf(":");if(r<=0||r+1===i.length)throw new Error(`Invalid host ${i} with no separate hostname and port!`);const a=parseInt(i.substring(r+1),10);return i[0]==="["?[i.substring(1,r-1),a]:[i.substring(0,r),a]},xi=()=>{var e;return(e=ue())==null?void 0:e.config},uh=e=>{var i;return(i=ue())==null?void 0:i[`_${e}`]};/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class hr{constructor(){this.reject=()=>{},this.resolve=()=>{},this.promise=new Promise((i,r)=>{this.resolve=i,this.reject=r})}wrapCallback(i){return(r,a)=>{r?this.reject(r):this.resolve(a),typeof i=="function"&&(this.promise.catch(()=>{}),i.length===1?i(r):i(r,a))}}}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function fh(e,i){if(e.uid)throw new Error('The "uid" field is no longer supported by mockUserToken. Please use "sub" instead for Firebase Auth User ID.');const r={alg:"none",type:"JWT"},a=i||"demo-project",h=e.iat||0,w=e.sub||e.user_id;if(!w)throw new Error("mockUserToken must contain 'sub' or 'user_id' field!");const g={iss:`https://securetoken.google.com/${a}`,aud:a,iat:h,exp:h+3600,auth_time:h,sub:w,user_id:w,firebase:{sign_in_provider:"custom",identities:{}},...e};return[oe(JSON.stringify(r)),oe(JSON.stringify(g)),""].join(".")}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Ni(){return typeof navigator<"u"&&typeof navigator.userAgent=="string"?navigator.userAgent:""}function ph(){return typeof window<"u"&&!!(window.cordova||window.phonegap||window.PhoneGap)&&/ios|iphone|ipod|ipad|android|blackberry|iemobile/i.test(Ni())}function cr(){var i;const e=(i=ue())==null?void 0:i.forceEnvironment;if(e==="node")return!0;if(e==="browser")return!1;try{return Object.prototype.toString.call(global.process)==="[object process]"}catch{return!1}}function dh(){return typeof navigator<"u"&&navigator.userAgent==="Cloudflare-Workers"}function lr(){const e=typeof chrome=="object"?chrome.runtime:typeof browser=="object"?browser.runtime:void 0;return typeof e=="object"&&e.id!==void 0}function gh(){return typeof navigator=="object"&&navigator.product==="ReactNative"}function mh(){const e=Ni();return e.indexOf("MSIE ")>=0||e.indexOf("Trident/")>=0}function yh(){return!cr()&&!!navigator.userAgent&&navigator.userAgent.includes("Safari")&&!navigator.userAgent.includes("Chrome")}function Li(){try{return typeof indexedDB=="object"}catch{return!1}}function $i(){return new Promise((e,i)=>{try{let r=!0;const a="validate-browser-context-for-indexeddb-analytics-module",h=self.indexedDB.open(a);h.onsuccess=()=>{h.result.close(),r||self.indexedDB.deleteDatabase(a),e(!0)},h.onupgradeneeded=()=>{r=!1},h.onerror=()=>{var w;i(((w=h.error)==null?void 0:w.message)||"")}}catch(r){i(r)}})}function ur(){return!(typeof navigator>"u"||!navigator.cookieEnabled)}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const fr="FirebaseError";class wt extends Error{constructor(i,r,a){super(r),this.code=i,this.customData=a,this.name=fr,Object.setPrototypeOf(this,wt.prototype),Error.captureStackTrace&&Error.captureStackTrace(this,fe.prototype.create)}}class fe{constructor(i,r,a){this.service=i,this.serviceName=r,this.errors=a}create(i,...r){const a=r[0]||{},h=`${this.service}/${i}`,w=this.errors[i],g=w?pr(w,a):"Error",I=`${this.serviceName}: ${g} (${h}).`;return new wt(h,I,a)}}function pr(e,i){try{let r=0,a="";for(;r<e.length;){const h=e.indexOf("{$",r);if(h===-1){a+=e.substring(r);break}const w=e.indexOf("}",h+2);if(w===-1){a+=e.substring(r);break}const g=e.substring(h+2,w),I=i[g];a+=e.substring(r,h)+(I!=null?String(I):`<${g}?>`),r=w+1}return a}catch{return e}}function wh(e){for(const i in e)if(Object.prototype.hasOwnProperty.call(e,i))return!1;return!0}function ae(e,i){if(e===i)return!0;const r=Object.keys(e),a=Object.keys(i);for(const h of r){if(!a.includes(h))return!1;const w=e[h],g=i[h];if(pi(w)&&pi(g)){if(!ae(w,g))return!1}else if(w!==g)return!1}for(const h of a)if(!r.includes(h))return!1;return!0}function pi(e){return e!==null&&typeof e=="object"}/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function vh(e){const i=[];for(const[r,a]of Object.entries(e))Array.isArray(a)?a.forEach(h=>{i.push(encodeURIComponent(r)+"="+encodeURIComponent(h))}):i.push(encodeURIComponent(r)+"="+encodeURIComponent(a));return i.length?"&"+i.join("&"):""}function bh(e){const i={};return e.replace(/^\?/,"").split("&").forEach(a=>{if(a){const[h,w]=a.split("=");i[decodeURIComponent(h)]=decodeURIComponent(w)}}),i}function Ih(e){const i=e.indexOf("?");if(!i)return"";const r=e.indexOf("#",i);return e.substring(i,r>0?r:void 0)}function Eh(e,i){const r=new dr(e,i);return r.subscribe.bind(r)}class dr{constructor(i,r){this.observers=[],this.unsubscribes=[],this.observerCount=0,this.task=Promise.resolve(),this.finalized=!1,this.onNoObservers=r,this.task.then(()=>{i(this)}).catch(a=>{this.error(a)})}next(i){this.forEachObserver(r=>{r.next(i)})}error(i){this.forEachObserver(r=>{r.error(i)}),this.close(i)}complete(){this.forEachObserver(i=>{i.complete()}),this.close()}subscribe(i,r,a){let h;if(i===void 0&&r===void 0&&a===void 0)throw new Error("Missing Observer.");gr(i,["next","error","complete"])?h=i:h={next:i,error:r,complete:a},h.next===void 0&&(h.next=He),h.error===void 0&&(h.error=He),h.complete===void 0&&(h.complete=He);const w=this.unsubscribeOne.bind(this,this.observers.length);return this.finalized&&this.task.then(()=>{try{this.finalError?h.error(this.finalError):h.complete()}catch{}}),this.observers.push(h),w}unsubscribeOne(i){this.observers===void 0||this.observers[i]===void 0||(delete this.observers[i],this.observerCount-=1,this.observerCount===0&&this.onNoObservers!==void 0&&this.onNoObservers(this))}forEachObserver(i){if(!this.finalized)for(let r=0;r<this.observers.length;r++)this.sendOne(r,i)}sendOne(i,r){this.task.then(()=>{if(this.observers!==void 0&&this.observers[i]!==void 0)try{r(this.observers[i])}catch(a){typeof console<"u"&&console.error&&console.error(a)}})}close(i){this.finalized||(this.finalized=!0,i!==void 0&&(this.finalError=i),this.task.then(()=>{this.observers=void 0,this.onNoObservers=void 0}))}}function gr(e,i){if(typeof e!="object"||e===null)return!1;for(const r of i)if(r in e&&typeof e[r]=="function")return!0;return!1}function He(){}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const mr=1e3,yr=2,wr=4*60*60*1e3,vr=.5;function di(e,i=mr,r=yr){const a=i*Math.pow(r,e),h=Math.round(vr*a*(Math.random()-.5)*2);return Math.min(wr,a+h)}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function nn(e){return e&&e._delegate?e._delegate:e}/**
 * @license
 * Copyright 2025 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Sh(e){try{return(e.startsWith("http://")||e.startsWith("https://")?new URL(e).hostname:e).endsWith(".cloudworkstations.dev")}catch{return!1}}async function Th(e){return(await fetch(e,{credentials:"include"})).ok}class ot{constructor(i,r,a){this.name=i,this.instanceFactory=r,this.type=a,this.multipleInstances=!1,this.serviceProps={},this.instantiationMode="LAZY",this.onInstanceCreated=null}setInstantiationMode(i){return this.instantiationMode=i,this}setMultipleInstances(i){return this.multipleInstances=i,this}setServiceProps(i){return this.serviceProps=i,this}setInstanceCreatedCallback(i){return this.onInstanceCreated=i,this}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const pt="[DEFAULT]";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class br{constructor(i,r){this.name=i,this.container=r,this.component=null,this.instances=new Map,this.instancesDeferred=new Map,this.instancesOptions=new Map,this.onInitCallbacks=new Map}get(i){const r=this.normalizeInstanceIdentifier(i);if(!this.instancesDeferred.has(r)){const a=new hr;if(this.instancesDeferred.set(r,a),this.isInitialized(r)||this.shouldAutoInitialize())try{const h=this.getOrInitializeService({instanceIdentifier:r});h&&a.resolve(h)}catch{}}return this.instancesDeferred.get(r).promise}getImmediate(i){const r=this.normalizeInstanceIdentifier(i==null?void 0:i.identifier),a=(i==null?void 0:i.optional)??!1;if(this.isInitialized(r)||this.shouldAutoInitialize())try{return this.getOrInitializeService({instanceIdentifier:r})}catch(h){if(a)return null;throw h}else{if(a)return null;throw Error(`Service ${this.name} is not available`)}}getComponent(){return this.component}setComponent(i){if(i.name!==this.name)throw Error(`Mismatching Component ${i.name} for Provider ${this.name}.`);if(this.component)throw Error(`Component for ${this.name} has already been provided`);if(this.component=i,!!this.shouldAutoInitialize()){if(Er(i))try{this.getOrInitializeService({instanceIdentifier:pt})}catch{}for(const[r,a]of this.instancesDeferred.entries()){const h=this.normalizeInstanceIdentifier(r);try{const w=this.getOrInitializeService({instanceIdentifier:h});a.resolve(w)}catch{}}}}clearInstance(i=pt){this.instancesDeferred.delete(i),this.instancesOptions.delete(i),this.instances.delete(i)}async delete(){const i=Array.from(this.instances.values());await Promise.all([...i.filter(r=>"INTERNAL"in r).map(r=>r.INTERNAL.delete()),...i.filter(r=>"_delete"in r).map(r=>r._delete())])}isComponentSet(){return this.component!=null}isInitialized(i=pt){return this.instances.has(i)}getOptions(i=pt){return this.instancesOptions.get(i)||{}}initialize(i={}){const{options:r={}}=i,a=this.normalizeInstanceIdentifier(i.instanceIdentifier);if(this.isInitialized(a))throw Error(`${this.name}(${a}) has already been initialized`);if(!this.isComponentSet())throw Error(`Component ${this.name} has not been registered yet`);const h=this.getOrInitializeService({instanceIdentifier:a,options:r});for(const[w,g]of this.instancesDeferred.entries()){const I=this.normalizeInstanceIdentifier(w);a===I&&g.resolve(h)}return h}onInit(i,r){const a=this.normalizeInstanceIdentifier(r),h=this.onInitCallbacks.get(a)??new Set;h.add(i),this.onInitCallbacks.set(a,h);const w=this.instances.get(a);return w&&i(w,a),()=>{h.delete(i)}}invokeOnInitCallbacks(i,r){const a=this.onInitCallbacks.get(r);if(a)for(const h of a)try{h(i,r)}catch{}}getOrInitializeService({instanceIdentifier:i,options:r={}}){let a=this.instances.get(i);if(!a&&this.component&&(a=this.component.instanceFactory(this.container,{instanceIdentifier:Ir(i),options:r}),this.instances.set(i,a),this.instancesOptions.set(i,r),this.invokeOnInitCallbacks(a,i),this.component.onInstanceCreated))try{this.component.onInstanceCreated(this.container,i,a)}catch{}return a||null}normalizeInstanceIdentifier(i=pt){return this.component?this.component.multipleInstances?i:pt:i}shouldAutoInitialize(){return!!this.component&&this.component.instantiationMode!=="EXPLICIT"}}function Ir(e){return e===pt?void 0:e}function Er(e){return e.instantiationMode==="EAGER"}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Sr{constructor(i){this.name=i,this.providers=new Map}addComponent(i){const r=this.getProvider(i.name);if(r.isComponentSet())throw new Error(`Component ${i.name} has already been registered with ${this.name}`);r.setComponent(i)}addOrOverwriteComponent(i){this.getProvider(i.name).isComponentSet()&&this.providers.delete(i.name),this.addComponent(i)}getProvider(i){if(this.providers.has(i))return this.providers.get(i);const r=new br(i,this);return this.providers.set(i,r),r}getProviders(){return Array.from(this.providers.values())}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */var gi;(function(e){e.LAZY="LAZY",e.EAGER="EAGER",e.EXPLICIT="EXPLICIT"})(gi||(gi={}));var mi;(function(e){e.PUBLIC="PUBLIC",e.PRIVATE="PRIVATE",e.VERSION="VERSION"})(mi||(mi={}));/**
 * @license
 * Copyright 2017 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */var D;(function(e){e[e.DEBUG=0]="DEBUG",e[e.VERBOSE=1]="VERBOSE",e[e.INFO=2]="INFO",e[e.WARN=3]="WARN",e[e.ERROR=4]="ERROR",e[e.SILENT=5]="SILENT"})(D||(D={}));const Tr={debug:D.DEBUG,verbose:D.VERBOSE,info:D.INFO,warn:D.WARN,error:D.ERROR,silent:D.SILENT},Ar=D.INFO,_r={[D.DEBUG]:"log",[D.VERBOSE]:"log",[D.INFO]:"info",[D.WARN]:"warn",[D.ERROR]:"error"},Cr=(e,i,...r)=>{if(i<e.logLevel)return;const a=new Date().toISOString(),h=_r[i];if(h)console[h](`[${a}]  ${e.name}:`,...r);else throw new Error(`Attempted to log a message with an invalid logType (value: ${i})`)};class Fi{constructor(i){this.name=i,this._logLevel=Ar,this._logHandler=Cr,this._userLogHandler=null}get logLevel(){return this._logLevel}set logLevel(i){if(!(i in D))throw new TypeError(`Invalid value "${i}" assigned to \`logLevel\``);this._logLevel=i}setLogLevel(i){this._logLevel=typeof i=="string"?Tr[i]:i}get logHandler(){return this._logHandler}set logHandler(i){if(typeof i!="function")throw new TypeError("Value assigned to `logHandler` must be a function");this._logHandler=i}get userLogHandler(){return this._userLogHandler}set userLogHandler(i){this._userLogHandler=i}debug(...i){this._userLogHandler&&this._userLogHandler(this,D.DEBUG,...i),this._logHandler(this,D.DEBUG,...i)}log(...i){this._userLogHandler&&this._userLogHandler(this,D.VERBOSE,...i),this._logHandler(this,D.VERBOSE,...i)}info(...i){this._userLogHandler&&this._userLogHandler(this,D.INFO,...i),this._logHandler(this,D.INFO,...i)}warn(...i){this._userLogHandler&&this._userLogHandler(this,D.WARN,...i),this._logHandler(this,D.WARN,...i)}error(...i){this._userLogHandler&&this._userLogHandler(this,D.ERROR,...i),this._logHandler(this,D.ERROR,...i)}}const Dr=(e,i)=>i.some(r=>e instanceof r);let yi,wi;function Or(){return yi||(yi=[IDBDatabase,IDBObjectStore,IDBIndex,IDBCursor,IDBTransaction])}function Rr(){return wi||(wi=[IDBCursor.prototype.advance,IDBCursor.prototype.continue,IDBCursor.prototype.continuePrimaryKey])}const Hi=new WeakMap,Xe=new WeakMap,Ui=new WeakMap,Ue=new WeakMap,sn=new WeakMap;function Pr(e){const i=new Promise((r,a)=>{const h=()=>{e.removeEventListener("success",w),e.removeEventListener("error",g)},w=()=>{r(st(e.result)),h()},g=()=>{a(e.error),h()};e.addEventListener("success",w),e.addEventListener("error",g)});return i.then(r=>{r instanceof IDBCursor&&Hi.set(r,e)}).catch(()=>{}),sn.set(i,e),i}function Mr(e){if(Xe.has(e))return;const i=new Promise((r,a)=>{const h=()=>{e.removeEventListener("complete",w),e.removeEventListener("error",g),e.removeEventListener("abort",g)},w=()=>{r(),h()},g=()=>{a(e.error||new DOMException("AbortError","AbortError")),h()};e.addEventListener("complete",w),e.addEventListener("error",g),e.addEventListener("abort",g)});Xe.set(e,i)}let Ye={get(e,i,r){if(e instanceof IDBTransaction){if(i==="done")return Xe.get(e);if(i==="objectStoreNames")return e.objectStoreNames||Ui.get(e);if(i==="store")return r.objectStoreNames[1]?void 0:r.objectStore(r.objectStoreNames[0])}return st(e[i])},set(e,i,r){return e[i]=r,!0},has(e,i){return e instanceof IDBTransaction&&(i==="done"||i==="store")?!0:i in e}};function kr(e){Ye=e(Ye)}function jr(e){return e===IDBDatabase.prototype.transaction&&!("objectStoreNames"in IDBTransaction.prototype)?function(i,...r){const a=e.call(ze(this),i,...r);return Ui.set(a,i.sort?i.sort():[i]),st(a)}:Rr().includes(e)?function(...i){return e.apply(ze(this),i),st(Hi.get(this))}:function(...i){return st(e.apply(ze(this),i))}}function Br(e){return typeof e=="function"?jr(e):(e instanceof IDBTransaction&&Mr(e),Dr(e,Or())?new Proxy(e,Ye):e)}function st(e){if(e instanceof IDBRequest)return Pr(e);if(Ue.has(e))return Ue.get(e);const i=Br(e);return i!==e&&(Ue.set(e,i),sn.set(i,e)),i}const ze=e=>sn.get(e);function zi(e,i,{blocked:r,upgrade:a,blocking:h,terminated:w}={}){const g=indexedDB.open(e,i),I=st(g);return a&&g.addEventListener("upgradeneeded",S=>{a(st(g.result),S.oldVersion,S.newVersion,st(g.transaction),S)}),r&&g.addEventListener("blocked",S=>r(S.oldVersion,S.newVersion,S)),I.then(S=>{w&&S.addEventListener("close",()=>w()),h&&S.addEventListener("versionchange",E=>h(E.oldVersion,E.newVersion,E))}).catch(()=>{}),I}const xr=["get","getKey","getAll","getAllKeys","count"],Nr=["put","add","delete","clear"],Ve=new Map;function vi(e,i){if(!(e instanceof IDBDatabase&&!(i in e)&&typeof i=="string"))return;if(Ve.get(i))return Ve.get(i);const r=i.replace(/FromIndex$/,""),a=i!==r,h=Nr.includes(r);if(!(r in(a?IDBIndex:IDBObjectStore).prototype)||!(h||xr.includes(r)))return;const w=async function(g,...I){const S=this.transaction(g,h?"readwrite":"readonly");let E=S.store;return a&&(E=E.index(I.shift())),(await Promise.all([E[r](...I),h&&S.done]))[0]};return Ve.set(i,w),w}kr(e=>({...e,get:(i,r,a)=>vi(i,r)||e.get(i,r,a),has:(i,r)=>!!vi(i,r)||e.has(i,r)}));/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class Lr{constructor(i){this.container=i}getPlatformInfoString(){return this.container.getProviders().map(r=>{if($r(r)){const a=r.getImmediate();return`${a.library}/${a.version}`}else return null}).filter(r=>r).join(" ")}}function $r(e){const i=e.getComponent();return(i==null?void 0:i.type)==="VERSION"}const Je="@firebase/app",bi="0.16.8";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const K=new Fi("@firebase/app"),Fr="@firebase/app-compat",Hr="@firebase/analytics-compat",Ur="@firebase/analytics",zr="@firebase/app-check-compat",Vr="@firebase/app-check",Wr="@firebase/auth",Gr="@firebase/auth-compat",qr="@firebase/crashlytics",Kr="@firebase/database",Xr="@firebase/data-connect",Yr="@firebase/database-compat",Jr="@firebase/functions",Zr="@firebase/functions-compat",Qr="@firebase/installations",to="@firebase/installations-compat",eo="@firebase/messaging",no="@firebase/messaging-compat",io="@firebase/performance",so="@firebase/performance-compat",ro="@firebase/remote-config",oo="@firebase/remote-config-compat",ao="@firebase/storage",ho="@firebase/storage-compat",co="@firebase/firestore",lo="@firebase/ai",uo="@firebase/firestore-compat",fo="firebase",po="13.5.0";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ze="[DEFAULT]",go={[Je]:"fire-core",[Fr]:"fire-core-compat",[Ur]:"fire-analytics",[Hr]:"fire-analytics-compat",[Vr]:"fire-app-check",[zr]:"fire-app-check-compat",[Wr]:"fire-auth",[Gr]:"fire-auth-compat",[qr]:"fire-cls",[Kr]:"fire-rtdb",[Xr]:"fire-data-connect",[Yr]:"fire-rtdb-compat",[Jr]:"fire-fn",[Zr]:"fire-fn-compat",[Qr]:"fire-iid",[to]:"fire-iid-compat",[eo]:"fire-fcm",[no]:"fire-fcm-compat",[io]:"fire-perf",[so]:"fire-perf-compat",[ro]:"fire-rc",[oo]:"fire-rc-compat",[ao]:"fire-gcs",[ho]:"fire-gcs-compat",[co]:"fire-fst",[uo]:"fire-fst-compat",[lo]:"fire-vertex","fire-js":"fire-js",[fo]:"fire-js-all"};/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const he=new Map,mo=new Map,Qe=new Map;function Ii(e,i){try{e.container.addComponent(i)}catch(r){K.debug(`Component ${i.name} failed to register with FirebaseApp ${e.name}`,r)}}function gt(e){const i=e.name;if(Qe.has(i))return K.debug(`There were multiple attempts to register component ${i}.`),!1;Qe.set(i,e);for(const r of he.values())Ii(r,e);for(const r of mo.values())Ii(r,e);return!0}function pe(e,i){const r=e.container.getProvider("heartbeat").getImmediate({optional:!0});return r&&r.triggerHeartbeat(),e.container.getProvider(i)}function Ah(e){return e==null?!1:e.settings!==void 0}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const yo={"no-app":"No Firebase App '{$appName}' has been created - call initializeApp() first","bad-app-name":"Illegal App name: '{$appName}'","duplicate-app":"Firebase App named '{$appName}' already exists with different {$mismatchedParam}. Existing: '{$oldValue}'. New: '{$newValue}'.","app-deleted":"Firebase App named '{$appName}' already deleted","server-app-deleted":"Firebase Server App has been deleted","no-options":"Need to provide options, when not being deployed to hosting via source.","invalid-app-argument":"firebase.{$appName}() takes either no argument or a Firebase App instance.","invalid-log-argument":"First argument to `onLog` must be null or a function.","idb-open":"Error thrown when opening IndexedDB. Original error: {$originalErrorMessage}.","idb-get":"Error thrown when reading from IndexedDB. Original error: {$originalErrorMessage}.","idb-set":"Error thrown when writing to IndexedDB. Original error: {$originalErrorMessage}.","idb-delete":"Error thrown when deleting from IndexedDB. Original error: {$originalErrorMessage}.","finalization-registry-not-supported":"FirebaseServerApp deleteOnDeref field defined but the JS runtime does not support FinalizationRegistry.","invalid-server-app-environment":"FirebaseServerApp is not for use in browser environments."},X=new fe("app","Firebase",yo);/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class wo{constructor(i,r,a){this._isDeleted=!1,this._options={...i},this._config={...r},this._name=r.name,this._automaticDataCollectionEnabled=r.automaticDataCollectionEnabled,this._container=a,this.container.addComponent(new ot("app",()=>this,"PUBLIC"))}get automaticDataCollectionEnabled(){return this.checkDestroyed(),this._automaticDataCollectionEnabled}set automaticDataCollectionEnabled(i){this.checkDestroyed(),this._automaticDataCollectionEnabled=i}get name(){return this.checkDestroyed(),this._name}get options(){return this.checkDestroyed(),this._options}get config(){return this.checkDestroyed(),this._config}get container(){return this._container}get isDeleted(){return this._isDeleted}set isDeleted(i){this._isDeleted=i}checkDestroyed(){if(this.isDeleted)throw X.create("app-deleted",{appName:this._name})}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const _h=po;function vo(e,i={}){let r=e;typeof i!="object"&&(i={name:i});const a={name:Ze,automaticDataCollectionEnabled:!0,...i},h=a.name;if(typeof h!="string"||!h)throw X.create("bad-app-name",{appName:String(h)});if(r||(r=xi()),!r)throw X.create("no-options");const w=he.get(h);if(w)if(ae(r,w.options)){if(ae(a,w.config))return w;throw X.create("duplicate-app",{appName:h,mismatchedParam:"config",oldValue:JSON.stringify(w.config),newValue:JSON.stringify(a)})}else throw X.create("duplicate-app",{appName:h,mismatchedParam:"options",oldValue:JSON.stringify(w.options),newValue:JSON.stringify(r)});const g=new Sr(h);for(const S of Qe.values())g.addComponent(S);const I=new wo(r,a,g);return he.set(h,I),I}function bo(e=Ze){const i=he.get(e);if(!i&&e===Ze&&xi())return vo();if(!i)throw X.create("no-app",{appName:e});return i}function rt(e,i,r){let a=go[e]??e;r&&(a+=`-${r}`);const h=a.match(/\s|\//),w=i.match(/\s|\//);if(h||w){const g=[`Unable to register library "${a}" with version "${i}":`];h&&g.push(`library name "${a}" contains illegal characters (whitespace or "/")`),h&&w&&g.push("and"),w&&g.push(`version name "${i}" contains illegal characters (whitespace or "/")`),K.warn(g.join(" "));return}gt(new ot(`${a}-version`,()=>({library:a,version:i}),"VERSION"))}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Io="firebase-heartbeat-database",Eo=1,Ut="firebase-heartbeat-store";let We=null;function Vi(){return We||(We=zi(Io,Eo,{upgrade:(e,i)=>{switch(i){case 0:try{e.createObjectStore(Ut)}catch(r){console.warn(r)}}}}).catch(e=>{throw X.create("idb-open",{originalErrorMessage:e.message})})),We}async function So(e){try{const r=(await Vi()).transaction(Ut),a=await r.objectStore(Ut).get(Wi(e));return await r.done,a}catch(i){if(i instanceof wt)K.warn(i.message);else{const r=X.create("idb-get",{originalErrorMessage:i==null?void 0:i.message});K.warn(r.message)}}}async function Ei(e,i){try{const a=(await Vi()).transaction(Ut,"readwrite");await a.objectStore(Ut).put(i,Wi(e)),await a.done}catch(r){if(r instanceof wt)K.warn(r.message);else{const a=X.create("idb-set",{originalErrorMessage:r==null?void 0:r.message});K.warn(a.message)}}}function Wi(e){return`${e.name}!${e.options.appId}`}/**
 * @license
 * Copyright 2021 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const To=1024,Ao=30;class _o{constructor(i){this.container=i,this._heartbeatsCache=null;const r=this.container.getProvider("app").getImmediate();this._storage=new Do(r),this._heartbeatsCachePromise=this._storage.read().then(a=>(this._heartbeatsCache=a,a))}async triggerHeartbeat(){var i,r;try{const h=this.container.getProvider("platform-logger").getImmediate().getPlatformInfoString(),w=Si();if(((i=this._heartbeatsCache)==null?void 0:i.heartbeats)==null&&(this._heartbeatsCache=await this._heartbeatsCachePromise,((r=this._heartbeatsCache)==null?void 0:r.heartbeats)==null)||this._heartbeatsCache.lastSentHeartbeatDate===w||this._heartbeatsCache.heartbeats.some(g=>g.date===w))return;if(this._heartbeatsCache.heartbeats.push({date:w,agent:h}),this._heartbeatsCache.heartbeats.length>Ao){const g=Oo(this._heartbeatsCache.heartbeats);this._heartbeatsCache.heartbeats.splice(g,1)}return this._storage.overwrite(this._heartbeatsCache)}catch(a){K.warn(a)}}async getHeartbeatsHeader(){var i;try{if(this._heartbeatsCache===null&&await this._heartbeatsCachePromise,((i=this._heartbeatsCache)==null?void 0:i.heartbeats)==null||this._heartbeatsCache.heartbeats.length===0)return"";const r=Si(),{heartbeatsToSend:a,unsentEntries:h}=Co(this._heartbeatsCache.heartbeats),w=oe(JSON.stringify({version:2,heartbeats:a}));return this._heartbeatsCache.lastSentHeartbeatDate=r,h.length>0?(this._heartbeatsCache.heartbeats=h,await this._storage.overwrite(this._heartbeatsCache)):(this._heartbeatsCache.heartbeats=[],this._storage.overwrite(this._heartbeatsCache)),w}catch(r){return K.warn(r),""}}}function Si(){return new Date().toISOString().substring(0,10)}function Co(e,i=To){const r=[];let a=e.slice();for(const h of e){const w=r.find(g=>g.agent===h.agent);if(w){if(w.dates.push(h.date),Ti(r)>i){w.dates.pop();break}}else if(r.push({agent:h.agent,dates:[h.date]}),Ti(r)>i){r.pop();break}a=a.slice(1)}return{heartbeatsToSend:r,unsentEntries:a}}class Do{constructor(i){this.app=i,this._canUseIndexedDBPromise=this.runIndexedDBEnvironmentCheck()}async runIndexedDBEnvironmentCheck(){return Li()?$i().then(()=>!0).catch(()=>!1):!1}async read(){if(await this._canUseIndexedDBPromise){const r=await So(this.app);return r!=null&&r.heartbeats?r:{heartbeats:[]}}else return{heartbeats:[]}}async overwrite(i){if(await this._canUseIndexedDBPromise){const a=await this.read();return Ei(this.app,{lastSentHeartbeatDate:i.lastSentHeartbeatDate??a.lastSentHeartbeatDate,heartbeats:i.heartbeats})}else return}async add(i){if(await this._canUseIndexedDBPromise){const a=await this.read();return Ei(this.app,{lastSentHeartbeatDate:i.lastSentHeartbeatDate??a.lastSentHeartbeatDate,heartbeats:[...a.heartbeats,...i.heartbeats]})}else return}}function Ti(e){return oe(JSON.stringify({version:2,heartbeats:e})).length}function Oo(e){if(e.length===0)return-1;let i=0,r=e[0].date;for(let a=1;a<e.length;a++)e[a].date<r&&(r=e[a].date,i=a);return i}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Ro(e){gt(new ot("platform-logger",i=>new Lr(i),"PRIVATE")),gt(new ot("heartbeat",i=>new _o(i),"PRIVATE")),rt(Je,bi,e),rt(Je,bi,"esm2020"),rt("fire-js","")}/**
 * @license
 * Copyright 2026 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const tn="firebase-js-sdk-policy",Po=["https://www.googletagmanager.com/gtag/js","https://apis.google.com/js/api.js","https://www.google.com/recaptcha/api.js","https://www.google.com/recaptcha/enterprise.js"];let se,Gi=!1;function qi(e){if(!Po.some(r=>e.startsWith(r)&&(e.length===r.length||e.charAt(r.length)==="?")))throw new TypeError(`Firebase: Refusing to load untrusted script URL: ${e}`);return e}function Mo(){if(se===void 0){se=null;const e=typeof window<"u"?window.trustedTypes:void 0;if(e!=null&&e.createPolicy)try{se=e.createPolicy(tn,{createScriptURL:qi})}catch{Gi=!0}}return se}function ko(e,i){qi(i);const r=Mo();if(r){e.src=r.createScriptURL(i);return}try{e.src=i}catch(a){throw Gi&&K.error(`Unable to load ${i} because this page requires Trusted Types for scripts but does not allow the "${tn}" Trusted Types policy. To fix this, add "${tn}" to the trusted-types directive of the page's Content-Security-Policy.`),a}}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */Ro("");var Ai=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{};/** @license
Copyright The Closure Library Authors.
SPDX-License-Identifier: Apache-2.0
*/var jo,Bo;(function(){var e;/** @license

 Copyright The Closure Library Authors.
 SPDX-License-Identifier: Apache-2.0
*/function i(p,c){function u(){}u.prototype=c.prototype,p.F=c.prototype,p.prototype=new u,p.prototype.constructor=p,p.D=function(d,f,y){for(var l=Array(arguments.length-2),F=2;F<arguments.length;F++)l[F-2]=arguments[F];return c.prototype[f].apply(d,l)}}function r(){this.blockSize=-1}function a(){this.blockSize=-1,this.blockSize=64,this.g=Array(4),this.C=Array(this.blockSize),this.o=this.h=0,this.u()}i(a,r),a.prototype.u=function(){this.g[0]=1732584193,this.g[1]=4023233417,this.g[2]=2562383102,this.g[3]=271733878,this.o=this.h=0};function h(p,c,u){u||(u=0);const d=Array(16);if(typeof c=="string")for(var f=0;f<16;++f)d[f]=c.charCodeAt(u++)|c.charCodeAt(u++)<<8|c.charCodeAt(u++)<<16|c.charCodeAt(u++)<<24;else for(f=0;f<16;++f)d[f]=c[u++]|c[u++]<<8|c[u++]<<16|c[u++]<<24;c=p.g[0],u=p.g[1],f=p.g[2];let y=p.g[3],l;l=c+(y^u&(f^y))+d[0]+3614090360&4294967295,c=u+(l<<7&4294967295|l>>>25),l=y+(f^c&(u^f))+d[1]+3905402710&4294967295,y=c+(l<<12&4294967295|l>>>20),l=f+(u^y&(c^u))+d[2]+606105819&4294967295,f=y+(l<<17&4294967295|l>>>15),l=u+(c^f&(y^c))+d[3]+3250441966&4294967295,u=f+(l<<22&4294967295|l>>>10),l=c+(y^u&(f^y))+d[4]+4118548399&4294967295,c=u+(l<<7&4294967295|l>>>25),l=y+(f^c&(u^f))+d[5]+1200080426&4294967295,y=c+(l<<12&4294967295|l>>>20),l=f+(u^y&(c^u))+d[6]+2821735955&4294967295,f=y+(l<<17&4294967295|l>>>15),l=u+(c^f&(y^c))+d[7]+4249261313&4294967295,u=f+(l<<22&4294967295|l>>>10),l=c+(y^u&(f^y))+d[8]+1770035416&4294967295,c=u+(l<<7&4294967295|l>>>25),l=y+(f^c&(u^f))+d[9]+2336552879&4294967295,y=c+(l<<12&4294967295|l>>>20),l=f+(u^y&(c^u))+d[10]+4294925233&4294967295,f=y+(l<<17&4294967295|l>>>15),l=u+(c^f&(y^c))+d[11]+2304563134&4294967295,u=f+(l<<22&4294967295|l>>>10),l=c+(y^u&(f^y))+d[12]+1804603682&4294967295,c=u+(l<<7&4294967295|l>>>25),l=y+(f^c&(u^f))+d[13]+4254626195&4294967295,y=c+(l<<12&4294967295|l>>>20),l=f+(u^y&(c^u))+d[14]+2792965006&4294967295,f=y+(l<<17&4294967295|l>>>15),l=u+(c^f&(y^c))+d[15]+1236535329&4294967295,u=f+(l<<22&4294967295|l>>>10),l=c+(f^y&(u^f))+d[1]+4129170786&4294967295,c=u+(l<<5&4294967295|l>>>27),l=y+(u^f&(c^u))+d[6]+3225465664&4294967295,y=c+(l<<9&4294967295|l>>>23),l=f+(c^u&(y^c))+d[11]+643717713&4294967295,f=y+(l<<14&4294967295|l>>>18),l=u+(y^c&(f^y))+d[0]+3921069994&4294967295,u=f+(l<<20&4294967295|l>>>12),l=c+(f^y&(u^f))+d[5]+3593408605&4294967295,c=u+(l<<5&4294967295|l>>>27),l=y+(u^f&(c^u))+d[10]+38016083&4294967295,y=c+(l<<9&4294967295|l>>>23),l=f+(c^u&(y^c))+d[15]+3634488961&4294967295,f=y+(l<<14&4294967295|l>>>18),l=u+(y^c&(f^y))+d[4]+3889429448&4294967295,u=f+(l<<20&4294967295|l>>>12),l=c+(f^y&(u^f))+d[9]+568446438&4294967295,c=u+(l<<5&4294967295|l>>>27),l=y+(u^f&(c^u))+d[14]+3275163606&4294967295,y=c+(l<<9&4294967295|l>>>23),l=f+(c^u&(y^c))+d[3]+4107603335&4294967295,f=y+(l<<14&4294967295|l>>>18),l=u+(y^c&(f^y))+d[8]+1163531501&4294967295,u=f+(l<<20&4294967295|l>>>12),l=c+(f^y&(u^f))+d[13]+2850285829&4294967295,c=u+(l<<5&4294967295|l>>>27),l=y+(u^f&(c^u))+d[2]+4243563512&4294967295,y=c+(l<<9&4294967295|l>>>23),l=f+(c^u&(y^c))+d[7]+1735328473&4294967295,f=y+(l<<14&4294967295|l>>>18),l=u+(y^c&(f^y))+d[12]+2368359562&4294967295,u=f+(l<<20&4294967295|l>>>12),l=c+(u^f^y)+d[5]+4294588738&4294967295,c=u+(l<<4&4294967295|l>>>28),l=y+(c^u^f)+d[8]+2272392833&4294967295,y=c+(l<<11&4294967295|l>>>21),l=f+(y^c^u)+d[11]+1839030562&4294967295,f=y+(l<<16&4294967295|l>>>16),l=u+(f^y^c)+d[14]+4259657740&4294967295,u=f+(l<<23&4294967295|l>>>9),l=c+(u^f^y)+d[1]+2763975236&4294967295,c=u+(l<<4&4294967295|l>>>28),l=y+(c^u^f)+d[4]+1272893353&4294967295,y=c+(l<<11&4294967295|l>>>21),l=f+(y^c^u)+d[7]+4139469664&4294967295,f=y+(l<<16&4294967295|l>>>16),l=u+(f^y^c)+d[10]+3200236656&4294967295,u=f+(l<<23&4294967295|l>>>9),l=c+(u^f^y)+d[13]+681279174&4294967295,c=u+(l<<4&4294967295|l>>>28),l=y+(c^u^f)+d[0]+3936430074&4294967295,y=c+(l<<11&4294967295|l>>>21),l=f+(y^c^u)+d[3]+3572445317&4294967295,f=y+(l<<16&4294967295|l>>>16),l=u+(f^y^c)+d[6]+76029189&4294967295,u=f+(l<<23&4294967295|l>>>9),l=c+(u^f^y)+d[9]+3654602809&4294967295,c=u+(l<<4&4294967295|l>>>28),l=y+(c^u^f)+d[12]+3873151461&4294967295,y=c+(l<<11&4294967295|l>>>21),l=f+(y^c^u)+d[15]+530742520&4294967295,f=y+(l<<16&4294967295|l>>>16),l=u+(f^y^c)+d[2]+3299628645&4294967295,u=f+(l<<23&4294967295|l>>>9),l=c+(f^(u|~y))+d[0]+4096336452&4294967295,c=u+(l<<6&4294967295|l>>>26),l=y+(u^(c|~f))+d[7]+1126891415&4294967295,y=c+(l<<10&4294967295|l>>>22),l=f+(c^(y|~u))+d[14]+2878612391&4294967295,f=y+(l<<15&4294967295|l>>>17),l=u+(y^(f|~c))+d[5]+4237533241&4294967295,u=f+(l<<21&4294967295|l>>>11),l=c+(f^(u|~y))+d[12]+1700485571&4294967295,c=u+(l<<6&4294967295|l>>>26),l=y+(u^(c|~f))+d[3]+2399980690&4294967295,y=c+(l<<10&4294967295|l>>>22),l=f+(c^(y|~u))+d[10]+4293915773&4294967295,f=y+(l<<15&4294967295|l>>>17),l=u+(y^(f|~c))+d[1]+2240044497&4294967295,u=f+(l<<21&4294967295|l>>>11),l=c+(f^(u|~y))+d[8]+1873313359&4294967295,c=u+(l<<6&4294967295|l>>>26),l=y+(u^(c|~f))+d[15]+4264355552&4294967295,y=c+(l<<10&4294967295|l>>>22),l=f+(c^(y|~u))+d[6]+2734768916&4294967295,f=y+(l<<15&4294967295|l>>>17),l=u+(y^(f|~c))+d[13]+1309151649&4294967295,u=f+(l<<21&4294967295|l>>>11),l=c+(f^(u|~y))+d[4]+4149444226&4294967295,c=u+(l<<6&4294967295|l>>>26),l=y+(u^(c|~f))+d[11]+3174756917&4294967295,y=c+(l<<10&4294967295|l>>>22),l=f+(c^(y|~u))+d[2]+718787259&4294967295,f=y+(l<<15&4294967295|l>>>17),l=u+(y^(f|~c))+d[9]+3951481745&4294967295,p.g[0]=p.g[0]+c&4294967295,p.g[1]=p.g[1]+(f+(l<<21&4294967295|l>>>11))&4294967295,p.g[2]=p.g[2]+f&4294967295,p.g[3]=p.g[3]+y&4294967295}a.prototype.v=function(p,c){c===void 0&&(c=p.length);const u=c-this.blockSize,d=this.C;let f=this.h,y=0;for(;y<c;){if(f==0)for(;y<=u;)h(this,p,y),y+=this.blockSize;if(typeof p=="string"){for(;y<c;)if(d[f++]=p.charCodeAt(y++),f==this.blockSize){h(this,d),f=0;break}}else for(;y<c;)if(d[f++]=p[y++],f==this.blockSize){h(this,d),f=0;break}}this.h=f,this.o+=c},a.prototype.A=function(){var p=Array((this.h<56?this.blockSize:this.blockSize*2)-this.h);p[0]=128;for(var c=1;c<p.length-8;++c)p[c]=0;c=this.o*8;for(var u=p.length-8;u<p.length;++u)p[u]=c&255,c/=256;for(this.v(p),p=Array(16),c=0,u=0;u<4;++u)for(let d=0;d<32;d+=8)p[c++]=this.g[u]>>>d&255;return p};function w(p,c){var u=I;return Object.prototype.hasOwnProperty.call(u,p)?u[p]:u[p]=c(p)}function g(p,c){this.h=c;const u=[];let d=!0;for(let f=p.length-1;f>=0;f--){const y=p[f]|0;d&&y==c||(u[f]=y,d=!1)}this.g=u}var I={};function S(p){return-128<=p&&p<128?w(p,function(c){return new g([c|0],c<0?-1:0)}):new g([p|0],p<0?-1:0)}function E(p){if(isNaN(p)||!isFinite(p))return A;if(p<0)return M(E(-p));const c=[];let u=1;for(let d=0;p>=u;d++)c[d]=p/u|0,u*=4294967296;return new g(c,0)}function R(p,c){if(p.length==0)throw Error("number format error: empty string");if(c=c||10,c<2||36<c)throw Error("radix out of range: "+c);if(p.charAt(0)=="-")return M(R(p.substring(1),c));if(p.indexOf("-")>=0)throw Error('number format error: interior "-" character');const u=E(Math.pow(c,8));let d=A;for(let y=0;y<p.length;y+=8){var f=Math.min(8,p.length-y);const l=parseInt(p.substring(y,y+f),c);f<8?(f=E(Math.pow(c,f)),d=d.j(f).add(E(l))):(d=d.j(u),d=d.add(E(l)))}return d}var A=S(0),P=S(1),W=S(16777216);e=g.prototype,e.m=function(){if($(this))return-M(this).m();let p=0,c=1;for(let u=0;u<this.g.length;u++){const d=this.i(u);p+=(d>=0?d:4294967296+d)*c,c*=4294967296}return p},e.toString=function(p){if(p=p||10,p<2||36<p)throw Error("radix out of range: "+p);if(L(this))return"0";if($(this))return"-"+M(this).toString(p);const c=E(Math.pow(p,6));var u=this;let d="";for(;;){const f=It(u,c).g;u=vt(u,f.j(c));let y=((u.g.length>0?u.g[0]:u.h)>>>0).toString(p);if(u=f,L(u))return y+d;for(;y.length<6;)y="0"+y;d=y+d}},e.i=function(p){return p<0?0:p<this.g.length?this.g[p]:this.h};function L(p){if(p.h!=0)return!1;for(let c=0;c<p.g.length;c++)if(p.g[c]!=0)return!1;return!0}function $(p){return p.h==-1}e.l=function(p){return p=vt(this,p),$(p)?-1:L(p)?0:1};function M(p){const c=p.g.length,u=[];for(let d=0;d<c;d++)u[d]=~p.g[d];return new g(u,~p.h).add(P)}e.abs=function(){return $(this)?M(this):this},e.add=function(p){const c=Math.max(this.g.length,p.g.length),u=[];let d=0;for(let f=0;f<=c;f++){let y=d+(this.i(f)&65535)+(p.i(f)&65535),l=(y>>>16)+(this.i(f)>>>16)+(p.i(f)>>>16);d=l>>>16,y&=65535,l&=65535,u[f]=l<<16|y}return new g(u,u[u.length-1]&-2147483648?-1:0)};function vt(p,c){return p.add(M(c))}e.j=function(p){if(L(this)||L(p))return A;if($(this))return $(p)?M(this).j(M(p)):M(M(this).j(p));if($(p))return M(this.j(M(p)));if(this.l(W)<0&&p.l(W)<0)return E(this.m()*p.m());const c=this.g.length+p.g.length,u=[];for(var d=0;d<2*c;d++)u[d]=0;for(d=0;d<this.g.length;d++)for(let f=0;f<p.g.length;f++){const y=this.i(d)>>>16,l=this.i(d)&65535,F=p.i(f)>>>16,at=p.i(f)&65535;u[2*d+2*f]+=l*at,bt(u,2*d+2*f),u[2*d+2*f+1]+=y*at,bt(u,2*d+2*f+1),u[2*d+2*f+1]+=l*F,bt(u,2*d+2*f+1),u[2*d+2*f+2]+=y*F,bt(u,2*d+2*f+2)}for(p=0;p<c;p++)u[p]=u[2*p+1]<<16|u[2*p];for(p=c;p<2*c;p++)u[p]=0;return new g(u,0)};function bt(p,c){for(;(p[c]&65535)!=p[c];)p[c+1]+=p[c]>>>16,p[c]&=65535,c++}function Y(p,c){this.g=p,this.h=c}function It(p,c){if(L(c))throw Error("division by zero");if(L(p))return new Y(A,A);if($(p))return c=It(M(p),c),new Y(M(c.g),M(c.h));if($(c))return c=It(p,M(c)),new Y(M(c.g),c.h);if(p.g.length>30){if($(p)||$(c))throw Error("slowDivide_ only works with positive integers.");for(var u=P,d=c;d.l(p)<=0;)u=J(u),d=J(d);var f=z(u,1),y=z(d,1);for(d=z(d,2),u=z(u,2);!L(d);){var l=y.add(d);l.l(p)<=0&&(f=f.add(u),y=l),d=z(d,1),u=z(u,1)}return c=vt(p,f.j(c)),new Y(f,c)}for(f=A;p.l(c)>=0;){for(u=Math.max(1,Math.floor(p.m()/c.m())),d=Math.ceil(Math.log(u)/Math.LN2),d=d<=48?1:Math.pow(2,d-48),y=E(u),l=y.j(c);$(l)||l.l(p)>0;)u-=d,y=E(u),l=y.j(c);L(y)&&(y=P),f=f.add(y),p=vt(p,l)}return new Y(f,p)}e.B=function(p){return It(this,p).h},e.and=function(p){const c=Math.max(this.g.length,p.g.length),u=[];for(let d=0;d<c;d++)u[d]=this.i(d)&p.i(d);return new g(u,this.h&p.h)},e.or=function(p){const c=Math.max(this.g.length,p.g.length),u=[];for(let d=0;d<c;d++)u[d]=this.i(d)|p.i(d);return new g(u,this.h|p.h)},e.xor=function(p){const c=Math.max(this.g.length,p.g.length),u=[];for(let d=0;d<c;d++)u[d]=this.i(d)^p.i(d);return new g(u,this.h^p.h)};function J(p){const c=p.g.length+1,u=[];for(let d=0;d<c;d++)u[d]=p.i(d)<<1|p.i(d-1)>>>31;return new g(u,p.h)}function z(p,c){const u=c>>5;c%=32;const d=p.g.length-u,f=[];for(let y=0;y<d;y++)f[y]=c>0?p.i(y+u)>>>c|p.i(y+u+1)<<32-c:p.i(y+u);return new g(f,p.h)}a.prototype.digest=a.prototype.A,a.prototype.reset=a.prototype.u,a.prototype.update=a.prototype.v,Bo=a,g.prototype.add=g.prototype.add,g.prototype.multiply=g.prototype.j,g.prototype.modulo=g.prototype.B,g.prototype.compare=g.prototype.l,g.prototype.toNumber=g.prototype.m,g.prototype.toString=g.prototype.toString,g.prototype.getBits=g.prototype.i,g.fromNumber=E,g.fromString=R,jo=g}).apply(typeof Ai<"u"?Ai:typeof self<"u"?self:typeof window<"u"?window:{});var re=typeof globalThis<"u"?globalThis:typeof window<"u"?window:typeof global<"u"?global:typeof self<"u"?self:{};/** @license
Copyright The Closure Library Authors.
SPDX-License-Identifier: Apache-2.0
*/var xo,No,Lo,$o,Fo,Ho,Uo,zo;(function(){var e,i=Object.defineProperty;function r(t){t=[typeof globalThis=="object"&&globalThis,t,typeof window=="object"&&window,typeof self=="object"&&self,typeof re=="object"&&re];for(var n=0;n<t.length;++n){var s=t[n];if(s&&s.Math==Math)return s}throw Error("Cannot find global object")}var a=r(this);function h(t,n){if(n)t:{var s=a;t=t.split(".");for(var o=0;o<t.length-1;o++){var m=t[o];if(!(m in s))break t;s=s[m]}t=t[t.length-1],o=s[t],n=n(o),n!=o&&n!=null&&i(s,t,{configurable:!0,writable:!0,value:n})}}h("Symbol.dispose",function(t){return t||Symbol("Symbol.dispose")}),h("Array.prototype.values",function(t){return t||function(){return this[Symbol.iterator]()}}),h("Object.entries",function(t){return t||function(n){var s=[],o;for(o in n)Object.prototype.hasOwnProperty.call(n,o)&&s.push([o,n[o]]);return s}});/** @license

 Copyright The Closure Library Authors.
 SPDX-License-Identifier: Apache-2.0
*/var w=w||{},g=this||self;function I(t){var n=typeof t;return n=="object"&&t!=null||n=="function"}function S(t,n,s){return t.call.apply(t.bind,arguments)}function E(t,n,s){return E=S,E.apply(null,arguments)}function R(t,n){var s=Array.prototype.slice.call(arguments,1);return function(){var o=s.slice();return o.push.apply(o,arguments),t.apply(this,o)}}function A(t,n){function s(){}s.prototype=n.prototype,t.Z=n.prototype,t.prototype=new s,t.prototype.constructor=t,t.Ob=function(o,m,v){for(var b=Array(arguments.length-2),T=2;T<arguments.length;T++)b[T-2]=arguments[T];return n.prototype[m].apply(o,b)}}var P=typeof AsyncContext<"u"&&typeof AsyncContext.Snapshot=="function"?t=>t&&AsyncContext.Snapshot.wrap(t):t=>t;function W(t){const n=t.length;if(n>0){const s=Array(n);for(let o=0;o<n;o++)s[o]=t[o];return s}return[]}function L(t,n){for(let o=1;o<arguments.length;o++){const m=arguments[o];var s=typeof m;if(s=s!="object"?s:m?Array.isArray(m)?"array":s:"null",s=="array"||s=="object"&&typeof m.length=="number"){s=t.length||0;const v=m.length||0;t.length=s+v;for(let b=0;b<v;b++)t[s+b]=m[b]}else t.push(m)}}class ${constructor(n,s){this.i=n,this.j=s,this.h=0,this.g=null}get(){let n;return this.h>0?(this.h--,n=this.g,this.g=n.next,n.next=null):n=this.i(),n}}function M(t){g.setTimeout(()=>{throw t},0)}function vt(){var t=p;let n=null;return t.g&&(n=t.g,t.g=t.g.next,t.g||(t.h=null),n.next=null),n}class bt{constructor(){this.h=this.g=null}add(n,s){const o=Y.get();o.set(n,s),this.h?this.h.next=o:this.g=o,this.h=o}}var Y=new $(()=>new It,t=>t.reset());class It{constructor(){this.next=this.g=this.h=null}set(n,s){this.h=n,this.g=s,this.next=null}reset(){this.next=this.g=this.h=null}}let J,z=!1,p=new bt,c=()=>{const t=Promise.resolve(void 0);J=()=>{t.then(u)}};function u(){for(var t;t=vt();){try{t.h.call(t.g)}catch(s){M(s)}var n=Y;n.j(t),n.h<100&&(n.h++,t.next=n.g,n.g=t)}z=!1}function d(){this.u=this.u,this.C=this.C}d.prototype.u=!1,d.prototype.dispose=function(){this.u||(this.u=!0,this.N())},d.prototype[Symbol.dispose]=function(){this.dispose()},d.prototype.N=function(){if(this.C)for(;this.C.length;)this.C.shift()()};function f(t,n){this.type=t,this.g=this.target=n,this.defaultPrevented=!1}f.prototype.h=function(){this.defaultPrevented=!0};var y=function(){if(!g.addEventListener||!Object.defineProperty)return!1;var t=!1,n=Object.defineProperty({},"passive",{get:function(){t=!0}});try{const s=()=>{};g.addEventListener("test",s,n),g.removeEventListener("test",s,n)}catch{}return t}();function l(t){return/^[\s\xa0]*$/.test(t)}function F(t,n){f.call(this,t?t.type:""),this.relatedTarget=this.g=this.target=null,this.button=this.screenY=this.screenX=this.clientY=this.clientX=0,this.key="",this.metaKey=this.shiftKey=this.altKey=this.ctrlKey=!1,this.state=null,this.pointerId=0,this.pointerType="",this.i=null,t&&this.init(t,n)}A(F,f),F.prototype.init=function(t,n){const s=this.type=t.type,o=t.changedTouches&&t.changedTouches.length?t.changedTouches[0]:null;this.target=t.target||t.srcElement,this.g=n,n=t.relatedTarget,n||(s=="mouseover"?n=t.fromElement:s=="mouseout"&&(n=t.toElement)),this.relatedTarget=n,o?(this.clientX=o.clientX!==void 0?o.clientX:o.pageX,this.clientY=o.clientY!==void 0?o.clientY:o.pageY,this.screenX=o.screenX||0,this.screenY=o.screenY||0):(this.clientX=t.clientX!==void 0?t.clientX:t.pageX,this.clientY=t.clientY!==void 0?t.clientY:t.pageY,this.screenX=t.screenX||0,this.screenY=t.screenY||0),this.button=t.button,this.key=t.key||"",this.ctrlKey=t.ctrlKey,this.altKey=t.altKey,this.shiftKey=t.shiftKey,this.metaKey=t.metaKey,this.pointerId=t.pointerId||0,this.pointerType=t.pointerType,this.state=t.state,this.i=t,t.defaultPrevented&&F.Z.h.call(this)},F.prototype.h=function(){F.Z.h.call(this);const t=this.i;t.preventDefault?t.preventDefault():t.returnValue=!1};var at="closure_listenable_"+(Math.random()*1e6|0),ms=0;function ys(t,n,s,o,m){this.listener=t,this.proxy=null,this.src=n,this.type=s,this.capture=!!o,this.ha=m,this.key=++ms,this.da=this.fa=!1}function zt(t){t.da=!0,t.listener=null,t.proxy=null,t.src=null,t.ha=null}function Vt(t,n,s){for(const o in t)n.call(s,t[o],o,t)}function ws(t,n){for(const s in t)n.call(void 0,t[s],s,t)}function ln(t){const n={};for(const s in t)n[s]=t[s];return n}const un="constructor hasOwnProperty isPrototypeOf propertyIsEnumerable toLocaleString toString valueOf".split(" ");function fn(t,n){let s,o;for(let m=1;m<arguments.length;m++){o=arguments[m];for(s in o)t[s]=o[s];for(let v=0;v<un.length;v++)s=un[v],Object.prototype.hasOwnProperty.call(o,s)&&(t[s]=o[s])}}function Wt(t){this.src=t,this.g={},this.h=0}Wt.prototype.add=function(t,n,s,o,m){const v=t.toString();t=this.g[v],t||(t=this.g[v]=[],this.h++);const b=ye(t,n,o,m);return b>-1?(n=t[b],s||(n.fa=!1)):(n=new ys(n,this.src,v,!!o,m),n.fa=s,t.push(n)),n};function me(t,n){const s=n.type;if(s in t.g){var o=t.g[s],m=Array.prototype.indexOf.call(o,n,void 0),v;(v=m>=0)&&Array.prototype.splice.call(o,m,1),v&&(zt(n),t.g[s].length==0&&(delete t.g[s],t.h--))}}function ye(t,n,s,o){for(let m=0;m<t.length;++m){const v=t[m];if(!v.da&&v.listener==n&&v.capture==!!s&&v.ha==o)return m}return-1}var we="closure_lm_"+(Math.random()*1e6|0),ve={};function pn(t,n,s,o,m){if(Array.isArray(n)){for(let v=0;v<n.length;v++)pn(t,n[v],s,o,m);return null}return s=mn(s),t&&t[at]?t.J(n,s,I(o)?!!o.capture:!1,m):vs(t,n,s,!1,o,m)}function vs(t,n,s,o,m,v){if(!n)throw Error("Invalid event type");const b=I(m)?!!m.capture:!!m;let T=Ie(t);if(T||(t[we]=T=new Wt(t)),s=T.add(n,s,o,b,v),s.proxy)return s;if(o=bs(),s.proxy=o,o.src=t,o.listener=s,t.addEventListener)y||(m=b),m===void 0&&(m=!1),t.addEventListener(n.toString(),o,m);else if(t.attachEvent)t.attachEvent(gn(n.toString()),o);else if(t.addListener&&t.removeListener)t.addListener(o);else throw Error("addEventListener and attachEvent are unavailable.");return s}function bs(){function t(s){return n.call(t.src,t.listener,s)}const n=Is;return t}function dn(t,n,s,o,m){if(Array.isArray(n))for(var v=0;v<n.length;v++)dn(t,n[v],s,o,m);else o=I(o)?!!o.capture:!!o,s=mn(s),t&&t[at]?(t=t.i,v=String(n).toString(),v in t.g&&(n=t.g[v],s=ye(n,s,o,m),s>-1&&(zt(n[s]),Array.prototype.splice.call(n,s,1),n.length==0&&(delete t.g[v],t.h--)))):t&&(t=Ie(t))&&(n=t.g[n.toString()],t=-1,n&&(t=ye(n,s,o,m)),(s=t>-1?n[t]:null)&&be(s))}function be(t){if(typeof t!="number"&&t&&!t.da){var n=t.src;if(n&&n[at])me(n.i,t);else{var s=t.type,o=t.proxy;n.removeEventListener?n.removeEventListener(s,o,t.capture):n.detachEvent?n.detachEvent(gn(s),o):n.addListener&&n.removeListener&&n.removeListener(o),(s=Ie(n))?(me(s,t),s.h==0&&(s.src=null,n[we]=null)):zt(t)}}}function gn(t){return t in ve?ve[t]:ve[t]="on"+t}function Is(t,n){if(t.da)t=!0;else{n=new F(n,this);const s=t.listener,o=t.ha||t.src;t.fa&&be(t),t=s.call(o,n)}return t}function Ie(t){return t=t[we],t instanceof Wt?t:null}var Ee="__closure_events_fn_"+(Math.random()*1e9>>>0);function mn(t){return typeof t=="function"?t:(t[Ee]||(t[Ee]=function(n){return t.handleEvent(n)}),t[Ee])}function B(){d.call(this),this.i=new Wt(this),this.M=this,this.G=null}A(B,d),B.prototype[at]=!0,B.prototype.removeEventListener=function(t,n,s,o){dn(this,t,n,s,o)};function x(t,n){var s,o=t.G;if(o)for(s=[];o;o=o.G)s.push(o);if(t=t.M,o=n.type||n,typeof n=="string")n=new f(n,t);else if(n instanceof f)n.target=n.target||t;else{var m=n;n=new f(o,t),fn(n,m)}m=!0;let v,b;if(s)for(b=s.length-1;b>=0;b--)v=n.g=s[b],m=Gt(v,o,!0,n)&&m;if(v=n.g=t,m=Gt(v,o,!0,n)&&m,m=Gt(v,o,!1,n)&&m,s)for(b=0;b<s.length;b++)v=n.g=s[b],m=Gt(v,o,!1,n)&&m}B.prototype.N=function(){if(B.Z.N.call(this),this.i){var t=this.i;for(const n in t.g){const s=t.g[n];for(let o=0;o<s.length;o++)zt(s[o]);delete t.g[n],t.h--}}this.G=null},B.prototype.J=function(t,n,s,o){return this.i.add(String(t),n,!1,s,o)},B.prototype.K=function(t,n,s,o){return this.i.add(String(t),n,!0,s,o)};function Gt(t,n,s,o){if(n=t.i.g[String(n)],!n)return!0;n=n.concat();let m=!0;for(let v=0;v<n.length;++v){const b=n[v];if(b&&!b.da&&b.capture==s){const T=b.listener,k=b.ha||b.src;b.fa&&me(t.i,b),m=T.call(k,o)!==!1&&m}}return m&&!o.defaultPrevented}function Es(t,n){if(typeof t!="function")if(t&&typeof t.handleEvent=="function")t=E(t.handleEvent,t);else throw Error("Invalid listener argument");return Number(n)>2147483647?-1:g.setTimeout(t,n||0)}function yn(t){t.g=Es(()=>{t.g=null,t.i&&(t.i=!1,yn(t))},t.l);const n=t.h;t.h=null,t.m.apply(null,n)}class Ss extends d{constructor(n,s){super(),this.m=n,this.l=s,this.h=null,this.i=!1,this.g=null}j(n){this.h=arguments,this.g?this.i=!0:yn(this)}N(){super.N(),this.g&&(g.clearTimeout(this.g),this.g=null,this.i=!1,this.h=null)}}function _t(t){d.call(this),this.h=t,this.g={}}A(_t,d);var wn=[];function vn(t){Vt(t.g,function(n,s){this.g.hasOwnProperty(s)&&be(n)},t),t.g={}}_t.prototype.N=function(){_t.Z.N.call(this),vn(this)},_t.prototype.handleEvent=function(){throw Error("EventHandler.handleEvent not implemented")};var Se=g.JSON.stringify,Ts=g.JSON.parse,As=class{stringify(t){return g.JSON.stringify(t,void 0)}parse(t){return g.JSON.parse(t,void 0)}};function bn(){}function In(){}var Ct={OPEN:"a",hb:"b",ERROR:"c",tb:"d"};function Te(){f.call(this,"d")}A(Te,f);function Ae(){f.call(this,"c")}A(Ae,f);var ht={},En=null;function qt(){return En=En||new B}ht.Ia="serverreachability";function Sn(t){f.call(this,ht.Ia,t)}A(Sn,f);function Dt(t){const n=qt();x(n,new Sn(n))}ht.STAT_EVENT="statevent";function Tn(t,n){f.call(this,ht.STAT_EVENT,t),this.stat=n}A(Tn,f);function N(t){const n=qt();x(n,new Tn(n,t))}ht.Ja="timingevent";function An(t,n){f.call(this,ht.Ja,t),this.size=n}A(An,f);function Ot(t,n){if(typeof t!="function")throw Error("Fn must not be null and must be a function");return g.setTimeout(function(){t()},n)}function Rt(){this.g=!0}Rt.prototype.ua=function(){this.g=!1};function _s(t,n,s,o,m,v){t.info(function(){if(t.g)if(v){var b="",T=v.split("&");for(let _=0;_<T.length;_++){var k=T[_].split("=");if(k.length>1){const j=k[0];k=k[1];const q=j.split("_");b=q.length>=2&&q[1]=="type"?b+(j+"="+k+"&"):b+(j+"=redacted&")}}}else b=null;else b=v;return"XMLHTTP REQ ("+o+") [attempt "+m+"]: "+n+`
`+s+`
`+b})}function Cs(t,n,s,o,m,v,b){t.info(function(){return"XMLHTTP RESP ("+o+") [ attempt "+m+"]: "+n+`
`+s+`
`+v+" "+b})}function Et(t,n,s,o){t.info(function(){return"XMLHTTP TEXT ("+n+"): "+Os(t,s)+(o?" "+o:"")})}function Ds(t,n){t.info(function(){return"TIMEOUT: "+n})}Rt.prototype.info=function(){};function Os(t,n){if(!t.g)return n;if(!n)return null;try{const v=JSON.parse(n);if(v){for(t=0;t<v.length;t++)if(Array.isArray(v[t])){var s=v[t];if(!(s.length<2)){var o=s[1];if(Array.isArray(o)&&!(o.length<1)){var m=o[0];if(m!="noop"&&m!="stop"&&m!="close")for(let b=1;b<o.length;b++)o[b]=""}}}}return Se(v)}catch{return n}}var Kt={NO_ERROR:0,cb:1,qb:2,pb:3,kb:4,ob:5,rb:6,Ga:7,TIMEOUT:8,ub:9},_n={ib:"complete",Fb:"success",ERROR:"error",Ga:"abort",xb:"ready",yb:"readystatechange",TIMEOUT:"timeout",sb:"incrementaldata",wb:"progress",lb:"downloadprogress",Nb:"uploadprogress"},Cn;function _e(){}A(_e,bn),_e.prototype.g=function(){return new XMLHttpRequest},Cn=new _e;function Pt(t){return encodeURIComponent(String(t))}function Rs(t){var n=1;t=t.split(":");const s=[];for(;n>0&&t.length;)s.push(t.shift()),n--;return t.length&&s.push(t.join(":")),s}function Z(t,n,s,o){this.j=t,this.i=n,this.l=s,this.S=o||1,this.V=new _t(this),this.H=45e3,this.J=null,this.o=!1,this.u=this.B=this.A=this.M=this.F=this.T=this.D=null,this.G=[],this.g=null,this.C=0,this.m=this.v=null,this.X=-1,this.K=!1,this.P=0,this.O=null,this.W=this.L=this.U=this.R=!1,this.h=new Dn}function Dn(){this.i=null,this.g="",this.h=!1}var On={},Ce={};function De(t,n,s){t.M=1,t.A=Yt(G(n)),t.u=s,t.R=!0,Rn(t,null)}function Rn(t,n){t.F=Date.now(),Xt(t),t.B=G(t.A);var s=t.B,o=t.S;Array.isArray(o)||(o=[String(o)]),zn(s.i,"t",o),t.C=0,s=t.j.L,t.h=new Dn,t.g=ai(t.j,s?n:null,!t.u),t.P>0&&(t.O=new Ss(E(t.Y,t,t.g),t.P)),n=t.V,s=t.g,o=t.ba;var m="readystatechange";Array.isArray(m)||(m&&(wn[0]=m.toString()),m=wn);for(let v=0;v<m.length;v++){const b=pn(s,m[v],o||n.handleEvent,!1,n.h||n);if(!b)break;n.g[b.key]=b}n=t.J?ln(t.J):{},t.u?(t.v||(t.v="POST"),n["Content-Type"]="application/x-www-form-urlencoded",t.g.ea(t.B,t.v,t.u,n)):(t.v="GET",t.g.ea(t.B,t.v,null,n)),Dt(),_s(t.i,t.v,t.B,t.l,t.S,t.u)}Z.prototype.ba=function(t){t=t.target;const n=this.O;n&&et(t)==3?n.j():this.Y(t)},Z.prototype.Y=function(t){try{if(t==this.g)t:{const T=et(this.g),k=this.g.ya(),_=this.g.ca();if(!(T<3)&&(T!=3||this.g&&(this.h.h||this.g.la()||Yn(this.g)))){this.K||T!=4||k==7||(k==8||_<=0?Dt(3):Dt(2)),Oe(this);var n=this.g.ca();this.X=n;var s=Ps(this);if(this.o=n==200,Cs(this.i,this.v,this.B,this.l,this.S,T,n),this.o){if(this.U&&!this.L){e:{if(this.g){var o,m=this.g;if((o=m.g?m.g.getResponseHeader("X-HTTP-Initial-Response"):null)&&!l(o)){var v=o;break e}}v=null}if(t=v)Et(this.i,this.l,t,"Initial handshake response via X-HTTP-Initial-Response"),this.L=!0,Re(this,t);else{this.o=!1,this.m=3,N(12),ct(this),Mt(this);break t}}if(this.R){t=!0;let j;for(;!this.K&&this.C<s.length;)if(j=Ms(this,s),j==Ce){T==4&&(this.m=4,N(14),t=!1),Et(this.i,this.l,null,"[Incomplete Response]");break}else if(j==On){this.m=4,N(15),Et(this.i,this.l,s,"[Invalid Chunk]"),t=!1;break}else Et(this.i,this.l,j,null),Re(this,j);if(Pn(this)&&this.C!=0&&(this.h.g=this.h.g.slice(this.C),this.C=0),T!=4||s.length!=0||this.h.h||(this.m=1,N(16),t=!1),this.o=this.o&&t,!t)Et(this.i,this.l,s,"[Invalid Chunked Response]"),ct(this),Mt(this);else if(s.length>0&&!this.W){this.W=!0;var b=this.j;b.g==this&&b.aa&&!b.P&&(b.j.info("Great, no buffering proxy detected. Bytes received: "+s.length),Le(b),b.P=!0,N(11))}}else Et(this.i,this.l,s,null),Re(this,s);T==4&&ct(this),this.o&&!this.K&&(T==4?ii(this.j,this):(this.o=!1,Xt(this)))}else Gs(this.g),n==400&&s.indexOf("Unknown SID")>0?(this.m=3,N(12)):(this.m=0,N(13)),ct(this),Mt(this)}}}catch{}finally{}};function Ps(t){if(!Pn(t))return t.g.la();const n=Yn(t.g);if(n==="")return"";let s="";const o=n.length,m=et(t.g)==4;if(!t.h.i){if(typeof TextDecoder>"u")return ct(t),Mt(t),"";t.h.i=new g.TextDecoder}for(let v=0;v<o;v++)t.h.h=!0,s+=t.h.i.decode(n[v],{stream:!(m&&v==o-1)});return n.length=0,t.h.g+=s,t.C=0,t.h.g}function Pn(t){return t.g?t.v=="GET"&&t.M!=2&&t.j.Aa:!1}function Ms(t,n){var s=t.C,o=n.indexOf(`
`,s);return o==-1?Ce:(s=Number(n.substring(s,o)),isNaN(s)?On:(o+=1,o+s>n.length?Ce:(n=n.slice(o,o+s),t.C=o+s,n)))}Z.prototype.cancel=function(){this.K=!0,ct(this)};function Xt(t){t.T=Date.now()+t.H,Mn(t,t.H)}function Mn(t,n){if(t.D!=null)throw Error("WatchDog timer not null");t.D=Ot(E(t.aa,t),n)}function Oe(t){t.D&&(g.clearTimeout(t.D),t.D=null)}Z.prototype.aa=function(){this.D=null;const t=Date.now();t-this.T>=0?(Ds(this.i,this.B),this.M!=2&&(Dt(),N(17)),ct(this),this.m=2,Mt(this)):Mn(this,this.T-t)};function Mt(t){t.j.I==0||t.K||ii(t.j,t)}function ct(t){Oe(t);var n=t.O;n&&typeof n.dispose=="function"&&n.dispose(),t.O=null,vn(t.V),t.g&&(n=t.g,t.g=null,n.abort(),n.dispose())}function Re(t,n){try{var s=t.j;if(s.I!=0&&(s.g==t||Pe(s.h,t))){if(!t.L&&Pe(s.h,t)&&s.I==3){try{var o=s.Ba.g.parse(n)}catch{o=null}if(Array.isArray(o)&&o.length==3){var m=o;if(m[0]==0){t:if(!s.v){if(s.g)if(s.g.F+3e3<t.F)ee(s),Qt(s);else break t;Ne(s),N(18)}}else s.xa=m[1],0<s.xa-s.K&&m[2]<37500&&s.F&&s.A==0&&!s.C&&(s.C=Ot(E(s.Va,s),6e3));Bn(s.h)<=1&&s.ta&&(s.ta=void 0)}else ut(s,11)}else if((t.L||s.g==t)&&ee(s),!l(n))for(m=s.Ba.g.parse(n),n=0;n<m.length;n++){let _=m[n];const j=_[0];if(!(j<=s.K))if(s.K=j,_=_[1],s.I==2)if(_[0]=="c"){s.M=_[1],s.ba=_[2];const q=_[3];q!=null&&(s.ka=q,s.j.info("VER="+s.ka));const ft=_[4];ft!=null&&(s.za=ft,s.j.info("SVER="+s.za));const nt=_[5];nt!=null&&typeof nt=="number"&&nt>0&&(o=1.5*nt,s.O=o,s.j.info("backChannelRequestTimeoutMs_="+o)),o=s;const it=t.g;if(it){const ie=it.g?it.g.getResponseHeader("X-Client-Wire-Protocol"):null;if(ie){var v=o.h;v.g||ie.indexOf("spdy")==-1&&ie.indexOf("quic")==-1&&ie.indexOf("h2")==-1||(v.j=v.l,v.g=new Set,v.h&&(Me(v,v.h),v.h=null))}if(o.G){const $e=it.g?it.g.getResponseHeader("X-HTTP-Session-Id"):null;$e&&(o.wa=$e,C(o.J,o.G,$e))}}s.I=3,s.l&&s.l.ra(),s.aa&&(s.T=Date.now()-t.F,s.j.info("Handshake RTT: "+s.T+"ms")),o=s;var b=t;if(o.na=oi(o,o.L?o.ba:null,o.W),b.L){xn(o.h,b);var T=b,k=o.O;k&&(T.H=k),T.D&&(Oe(T),Xt(T)),o.g=b}else ei(o);s.i.length>0&&te(s)}else _[0]!="stop"&&_[0]!="close"||ut(s,7);else s.I==3&&(_[0]=="stop"||_[0]=="close"?_[0]=="stop"?ut(s,7):xe(s):_[0]!="noop"&&s.l&&s.l.qa(_),s.A=0)}}Dt(4)}catch{}}var ks=class{constructor(t,n){this.g=t,this.map=n}};function kn(t){this.l=t||10,g.PerformanceNavigationTiming?(t=g.performance.getEntriesByType("navigation"),t=t.length>0&&(t[0].nextHopProtocol=="hq"||t[0].nextHopProtocol=="h2")):t=!!(g.chrome&&g.chrome.loadTimes&&g.chrome.loadTimes()&&g.chrome.loadTimes().wasFetchedViaSpdy),this.j=t?this.l:1,this.g=null,this.j>1&&(this.g=new Set),this.h=null,this.i=[]}function jn(t){return t.h?!0:t.g?t.g.size>=t.j:!1}function Bn(t){return t.h?1:t.g?t.g.size:0}function Pe(t,n){return t.h?t.h==n:t.g?t.g.has(n):!1}function Me(t,n){t.g?t.g.add(n):t.h=n}function xn(t,n){t.h&&t.h==n?t.h=null:t.g&&t.g.has(n)&&t.g.delete(n)}kn.prototype.cancel=function(){if(this.i=Nn(this),this.h)this.h.cancel(),this.h=null;else if(this.g&&this.g.size!==0){for(const t of this.g.values())t.cancel();this.g.clear()}};function Nn(t){if(t.h!=null)return t.i.concat(t.h.G);if(t.g!=null&&t.g.size!==0){let n=t.i;for(const s of t.g.values())n=n.concat(s.G);return n}return W(t.i)}var Ln=RegExp("^(?:([^:/?#.]+):)?(?://(?:([^\\\\/?#]*)@)?([^\\\\/?#]*?)(?::([0-9]+))?(?=[\\\\/?#]|$))?([^?#]+)?(?:\\?([^#]*))?(?:#([\\s\\S]*))?$");function js(t,n){if(t){t=t.split("&");for(let s=0;s<t.length;s++){const o=t[s].indexOf("=");let m,v=null;o>=0?(m=t[s].substring(0,o),v=t[s].substring(o+1)):m=t[s],n(m,v?decodeURIComponent(v.replace(/\+/g," ")):"")}}}function Q(t){this.g=this.o=this.j="",this.u=null,this.m=this.h="",this.l=!1;let n;t instanceof Q?(this.l=t.l,kt(this,t.j),this.o=t.o,this.g=t.g,jt(this,t.u),this.h=t.h,ke(this,Vn(t.i)),this.m=t.m):t&&(n=String(t).match(Ln))?(this.l=!1,kt(this,n[1]||"",!0),this.o=Bt(n[2]||""),this.g=Bt(n[3]||"",!0),jt(this,n[4]),this.h=Bt(n[5]||"",!0),ke(this,n[6]||"",!0),this.m=Bt(n[7]||"")):(this.l=!1,this.i=new Nt(null,this.l))}Q.prototype.toString=function(){const t=[];var n=this.j;n&&t.push(xt(n,$n,!0),":");var s=this.g;return(s||n=="file")&&(t.push("//"),(n=this.o)&&t.push(xt(n,$n,!0),"@"),t.push(Pt(s).replace(/%25([0-9a-fA-F]{2})/g,"%$1")),s=this.u,s!=null&&t.push(":",String(s))),(s=this.h)&&(this.g&&s.charAt(0)!="/"&&t.push("/"),t.push(xt(s,s.charAt(0)=="/"?Ns:xs,!0))),(s=this.i.toString())&&t.push("?",s),(s=this.m)&&t.push("#",xt(s,$s)),t.join("")},Q.prototype.resolve=function(t){const n=G(this);let s=!!t.j;s?kt(n,t.j):s=!!t.o,s?n.o=t.o:s=!!t.g,s?n.g=t.g:s=t.u!=null;var o=t.h;if(s)jt(n,t.u);else if(s=!!t.h){if(o.charAt(0)!="/")if(this.g&&!this.h)o="/"+o;else{var m=n.h.lastIndexOf("/");m!=-1&&(o=n.h.slice(0,m+1)+o)}if(m=o,m==".."||m==".")o="";else if(m.indexOf("./")!=-1||m.indexOf("/.")!=-1){o=m.lastIndexOf("/",0)==0,m=m.split("/");const v=[];for(let b=0;b<m.length;){const T=m[b++];T=="."?o&&b==m.length&&v.push(""):T==".."?((v.length>1||v.length==1&&v[0]!="")&&v.pop(),o&&b==m.length&&v.push("")):(v.push(T),o=!0)}o=v.join("/")}else o=m}return s?n.h=o:s=t.i.toString()!=="",s?ke(n,Vn(t.i)):s=!!t.m,s&&(n.m=t.m),n};function G(t){return new Q(t)}function kt(t,n,s){t.j=s?Bt(n,!0):n,t.j&&(t.j=t.j.replace(/:$/,""))}function jt(t,n){if(n){if(n=Number(n),isNaN(n)||n<0)throw Error("Bad port number "+n);t.u=n}else t.u=null}function ke(t,n,s){n instanceof Nt?(t.i=n,Fs(t.i,t.l)):(s||(n=xt(n,Ls)),t.i=new Nt(n,t.l))}function C(t,n,s){t.i.set(n,s)}function Yt(t){return C(t,"zx",Math.floor(Math.random()*2147483648).toString(36)+Math.abs(Math.floor(Math.random()*2147483648)^Date.now()).toString(36)),t}function Bt(t,n){return t?n?decodeURI(t.replace(/%25/g,"%2525")):decodeURIComponent(t):""}function xt(t,n,s){return typeof t=="string"?(t=encodeURI(t).replace(n,Bs),s&&(t=t.replace(/%25([0-9a-fA-F]{2})/g,"%$1")),t):null}function Bs(t){return t=t.charCodeAt(0),"%"+(t>>4&15).toString(16)+(t&15).toString(16)}var $n=/[#\/\?@]/g,xs=/[#\?:]/g,Ns=/[#\?]/g,Ls=/[#\?@]/g,$s=/#/g;function Nt(t,n){this.h=this.g=null,this.i=t||null,this.j=!!n}function lt(t){t.g||(t.g=new Map,t.h=0,t.i&&js(t.i,function(n,s){t.add(decodeURIComponent(n.replace(/\+/g," ")),s)}))}e=Nt.prototype,e.add=function(t,n){lt(this),this.i=null,t=St(this,t);let s=this.g.get(t);return s||this.g.set(t,s=[]),s.push(n),this.h+=1,this};function Fn(t,n){lt(t),n=St(t,n),t.g.has(n)&&(t.i=null,t.h-=t.g.get(n).length,t.g.delete(n))}function Hn(t,n){return lt(t),n=St(t,n),t.g.has(n)}e.forEach=function(t,n){lt(this),this.g.forEach(function(s,o){s.forEach(function(m){t.call(n,m,o,this)},this)},this)};function Un(t,n){lt(t);let s=[];if(typeof n=="string")Hn(t,n)&&(s=s.concat(t.g.get(St(t,n))));else for(t=Array.from(t.g.values()),n=0;n<t.length;n++)s=s.concat(t[n]);return s}e.set=function(t,n){return lt(this),this.i=null,t=St(this,t),Hn(this,t)&&(this.h-=this.g.get(t).length),this.g.set(t,[n]),this.h+=1,this},e.get=function(t,n){return t?(t=Un(this,t),t.length>0?String(t[0]):n):n};function zn(t,n,s){Fn(t,n),s.length>0&&(t.i=null,t.g.set(St(t,n),W(s)),t.h+=s.length)}e.toString=function(){if(this.i)return this.i;if(!this.g)return"";const t=[],n=Array.from(this.g.keys());for(let o=0;o<n.length;o++){var s=n[o];const m=Pt(s);s=Un(this,s);for(let v=0;v<s.length;v++){let b=m;s[v]!==""&&(b+="="+Pt(s[v])),t.push(b)}}return this.i=t.join("&")};function Vn(t){const n=new Nt;return n.i=t.i,t.g&&(n.g=new Map(t.g),n.h=t.h),n}function St(t,n){return n=String(n),t.j&&(n=n.toLowerCase()),n}function Fs(t,n){n&&!t.j&&(lt(t),t.i=null,t.g.forEach(function(s,o){const m=o.toLowerCase();o!=m&&(Fn(this,o),zn(this,m,s))},t)),t.j=n}function Hs(t,n){const s=new Rt;if(g.Image){const o=new Image;o.onload=R(tt,s,"TestLoadImage: loaded",!0,n,o),o.onerror=R(tt,s,"TestLoadImage: error",!1,n,o),o.onabort=R(tt,s,"TestLoadImage: abort",!1,n,o),o.ontimeout=R(tt,s,"TestLoadImage: timeout",!1,n,o),g.setTimeout(function(){o.ontimeout&&o.ontimeout()},1e4),o.src=t}else n(!1)}function Us(t,n){const s=new Rt,o=new AbortController,m=setTimeout(()=>{o.abort(),tt(s,"TestPingServer: timeout",!1,n)},1e4);fetch(t,{signal:o.signal}).then(v=>{clearTimeout(m),v.ok?tt(s,"TestPingServer: ok",!0,n):tt(s,"TestPingServer: server error",!1,n)}).catch(()=>{clearTimeout(m),tt(s,"TestPingServer: error",!1,n)})}function tt(t,n,s,o,m){try{m&&(m.onload=null,m.onerror=null,m.onabort=null,m.ontimeout=null),o(s)}catch{}}function zs(){this.g=new As}function je(t){this.i=t.Sb||null,this.h=t.ab||!1}A(je,bn),je.prototype.g=function(){return new Jt(this.i,this.h)};function Jt(t,n){B.call(this),this.H=t,this.o=n,this.m=void 0,this.status=this.readyState=0,this.responseType=this.responseText=this.response=this.statusText="",this.onreadystatechange=null,this.A=new Headers,this.h=null,this.F="GET",this.D="",this.g=!1,this.B=this.j=this.l=null,this.v=new AbortController}A(Jt,B),e=Jt.prototype,e.open=function(t,n){if(this.readyState!=0)throw this.abort(),Error("Error reopening a connection");this.F=t,this.D=n,this.readyState=1,$t(this)},e.send=function(t){if(this.readyState!=1)throw this.abort(),Error("need to call open() first. ");if(this.v.signal.aborted)throw this.abort(),Error("Request was aborted.");this.g=!0;const n={headers:this.A,method:this.F,credentials:this.m,cache:void 0,signal:this.v.signal};t&&(n.body=t),(this.H||g).fetch(new Request(this.D,n)).then(this.Pa.bind(this),this.ga.bind(this))},e.abort=function(){this.response=this.responseText="",this.A=new Headers,this.status=0,this.v.abort(),this.j&&this.j.cancel("Request was aborted.").catch(()=>{}),this.readyState>=1&&this.g&&this.readyState!=4&&(this.g=!1,Lt(this)),this.readyState=0},e.Pa=function(t){if(this.g&&(this.l=t,this.h||(this.status=this.l.status,this.statusText=this.l.statusText,this.h=t.headers,this.readyState=2,$t(this)),this.g&&(this.readyState=3,$t(this),this.g)))if(this.responseType==="arraybuffer")t.arrayBuffer().then(this.Na.bind(this),this.ga.bind(this));else if(typeof g.ReadableStream<"u"&&"body"in t){if(this.j=t.body.getReader(),this.o){if(this.responseType)throw Error('responseType must be empty for "streamBinaryChunks" mode responses.');this.response=[]}else this.response=this.responseText="",this.B=new TextDecoder;Wn(this)}else t.text().then(this.Oa.bind(this),this.ga.bind(this))};function Wn(t){t.j.read().then(t.Ma.bind(t)).catch(t.ga.bind(t))}e.Ma=function(t){if(this.g){if(this.o&&t.value)this.response.push(t.value);else if(!this.o){var n=t.value?t.value:new Uint8Array(0);(n=this.B.decode(n,{stream:!t.done}))&&(this.response=this.responseText+=n)}t.done?Lt(this):$t(this),this.readyState==3&&Wn(this)}},e.Oa=function(t){this.g&&(this.response=this.responseText=t,Lt(this))},e.Na=function(t){this.g&&(this.response=t,Lt(this))},e.ga=function(){this.g&&Lt(this)};function Lt(t){t.readyState=4,t.l=null,t.j=null,t.B=null,$t(t)}e.setRequestHeader=function(t,n){this.A.append(t,n)},e.getResponseHeader=function(t){return this.h&&this.h.get(t.toLowerCase())||""},e.getAllResponseHeaders=function(){if(!this.h)return"";const t=[],n=this.h.entries();for(var s=n.next();!s.done;)s=s.value,t.push(s[0]+": "+s[1]),s=n.next();return t.join(`\r
`)};function $t(t){t.onreadystatechange&&t.onreadystatechange.call(t)}Object.defineProperty(Jt.prototype,"withCredentials",{get:function(){return this.m==="include"},set:function(t){this.m=t?"include":"same-origin"}});function Gn(t){let n="";return Vt(t,function(s,o){n+=o,n+=":",n+=s,n+=`\r
`}),n}function Be(t,n,s){t:{for(o in s){var o=!1;break t}o=!0}o||(s=Gn(s),typeof t=="string"?s!=null&&Pt(s):C(t,n,s))}function O(t){B.call(this),this.headers=new Map,this.L=t||null,this.h=!1,this.g=null,this.D="",this.o=0,this.l="",this.j=this.B=this.v=this.A=!1,this.m=null,this.F="",this.H=!1}A(O,B);var Vs=/^https?$/i,Ws=["POST","PUT"];e=O.prototype,e.Fa=function(t){this.H=t},e.ea=function(t,n,s,o){if(this.g)throw Error("[goog.net.XhrIo] Object is active with another request="+this.D+"; newUri="+t);n=n?n.toUpperCase():"GET",this.D=t,this.l="",this.o=0,this.A=!1,this.h=!0,this.g=this.L?this.L.g():Cn.g(),this.g.onreadystatechange=P(E(this.Ca,this));try{this.B=!0,this.g.open(n,String(t),!0),this.B=!1}catch(v){qn(this,v);return}if(t=s||"",s=new Map(this.headers),o)if(Object.getPrototypeOf(o)===Object.prototype)for(var m in o)s.set(m,o[m]);else if(typeof o.keys=="function"&&typeof o.get=="function")for(const v of o.keys())s.set(v,o.get(v));else throw Error("Unknown input type for opt_headers: "+String(o));o=Array.from(s.keys()).find(v=>v.toLowerCase()=="content-type"),m=g.FormData&&t instanceof g.FormData,!(Array.prototype.indexOf.call(Ws,n,void 0)>=0)||o||m||s.set("Content-Type","application/x-www-form-urlencoded;charset=utf-8");for(const[v,b]of s)this.g.setRequestHeader(v,b);this.F&&(this.g.responseType=this.F),"withCredentials"in this.g&&this.g.withCredentials!==this.H&&(this.g.withCredentials=this.H);try{this.m&&(clearTimeout(this.m),this.m=null),this.v=!0,this.g.send(t),this.v=!1}catch(v){qn(this,v)}};function qn(t,n){t.h=!1,t.g&&(t.j=!0,t.g.abort(),t.j=!1),t.l=n,t.o=5,Kn(t),Zt(t)}function Kn(t){t.A||(t.A=!0,x(t,"complete"),x(t,"error"))}e.abort=function(t){this.g&&this.h&&(this.h=!1,this.j=!0,this.g.abort(),this.j=!1,this.o=t||7,x(this,"complete"),x(this,"abort"),Zt(this))},e.N=function(){this.g&&(this.h&&(this.h=!1,this.j=!0,this.g.abort(),this.j=!1),Zt(this,!0)),O.Z.N.call(this)},e.Ca=function(){this.u||(this.B||this.v||this.j?Xn(this):this.Xa())},e.Xa=function(){Xn(this)};function Xn(t){if(t.h&&typeof w<"u"){if(t.v&&et(t)==4)setTimeout(t.Ca.bind(t),0);else if(x(t,"readystatechange"),et(t)==4){t.h=!1;try{const v=t.ca();t:switch(v){case 200:case 201:case 202:case 204:case 206:case 304:case 1223:var n=!0;break t;default:n=!1}var s;if(!(s=n)){var o;if(o=v===0){let b=String(t.D).match(Ln)[1]||null;!b&&g.self&&g.self.location&&(b=g.self.location.protocol.slice(0,-1)),o=!Vs.test(b?b.toLowerCase():"")}s=o}if(s)x(t,"complete"),x(t,"success");else{t.o=6;try{var m=et(t)>2?t.g.statusText:""}catch{m=""}t.l=m+" ["+t.ca()+"]",Kn(t)}}finally{Zt(t)}}}}function Zt(t,n){if(t.g){t.m&&(clearTimeout(t.m),t.m=null);const s=t.g;t.g=null,n||x(t,"ready");try{s.onreadystatechange=null}catch{}}}e.isActive=function(){return!!this.g};function et(t){return t.g?t.g.readyState:0}e.ca=function(){try{return et(this)>2?this.g.status:-1}catch{return-1}},e.la=function(){try{return this.g?this.g.responseText:""}catch{return""}},e.La=function(t){if(this.g){var n=this.g.responseText;return t&&n.indexOf(t)==0&&(n=n.substring(t.length)),Ts(n)}};function Yn(t){try{if(!t.g)return null;if("response"in t.g)return t.g.response;switch(t.F){case"":case"text":return t.g.responseText;case"arraybuffer":if("mozResponseArrayBuffer"in t.g)return t.g.mozResponseArrayBuffer}return null}catch{return null}}function Gs(t){const n={};t=(t.g&&et(t)>=2&&t.g.getAllResponseHeaders()||"").split(`\r
`);for(let o=0;o<t.length;o++){if(l(t[o]))continue;var s=Rs(t[o]);const m=s[0];if(s=s[1],typeof s!="string")continue;s=s.trim();const v=n[m]||[];n[m]=v,v.push(s)}ws(n,function(o){return o.join(", ")})}e.ya=function(){return this.o},e.Ha=function(){return typeof this.l=="string"?this.l:String(this.l)};function Ft(t,n,s){return s&&s.internalChannelParams&&s.internalChannelParams[t]||n}function Jn(t){this.za=0,this.i=[],this.j=new Rt,this.ba=this.na=this.J=this.W=this.g=this.wa=this.G=this.H=this.u=this.U=this.o=null,this.Ya=this.V=0,this.Sa=Ft("failFast",!1,t),this.F=this.C=this.v=this.m=this.l=null,this.X=!0,this.xa=this.K=-1,this.Y=this.A=this.D=0,this.Qa=Ft("baseRetryDelayMs",5e3,t),this.Za=Ft("retryDelaySeedMs",1e4,t),this.Ta=Ft("forwardChannelMaxRetries",2,t),this.va=Ft("forwardChannelRequestTimeoutMs",2e4,t),this.ma=t&&t.xmlHttpFactory||void 0,this.Ua=t&&t.Rb||void 0,this.Aa=t&&t.useFetchStreams||!1,this.O=void 0,this.L=t&&t.supportsCrossDomainXhr||!1,this.M="",this.h=new kn(t&&t.concurrentRequestLimit),this.Ba=new zs,this.S=t&&t.fastHandshake||!1,this.R=t&&t.encodeInitMessageHeaders||!1,this.S&&this.R&&(this.R=!1),this.Ra=t&&t.Pb||!1,t&&t.ua&&this.j.ua(),t&&t.forceLongPolling&&(this.X=!1),this.aa=!this.S&&this.X&&t&&t.detectBufferingProxy||!1,this.ia=void 0,t&&t.longPollingTimeout&&t.longPollingTimeout>0&&(this.ia=t.longPollingTimeout),this.ta=void 0,this.T=0,this.P=!1,this.ja=this.B=null}e=Jn.prototype,e.ka=8,e.I=1,e.connect=function(t,n,s,o){N(0),this.W=t,this.H=n||{},s&&o!==void 0&&(this.H.OSID=s,this.H.OAID=o),this.F=this.X,this.J=oi(this,null,this.W),te(this)};function xe(t){if(Zn(t),t.I==3){var n=t.V++,s=G(t.J);if(C(s,"SID",t.M),C(s,"RID",n),C(s,"TYPE","terminate"),Ht(t,s),n=new Z(t,t.j,n),n.M=2,n.A=Yt(G(s)),s=!1,g.navigator&&g.navigator.sendBeacon)try{s=g.navigator.sendBeacon(n.A.toString(),"")}catch{}!s&&g.Image&&(new Image().src=n.A,s=!0),s||(n.g=ai(n.j,null),n.g.ea(n.A)),n.F=Date.now(),Xt(n)}ri(t)}function Qt(t){t.g&&(Le(t),t.g.cancel(),t.g=null)}function Zn(t){Qt(t),t.v&&(g.clearTimeout(t.v),t.v=null),ee(t),t.h.cancel(),t.m&&(typeof t.m=="number"&&g.clearTimeout(t.m),t.m=null)}function te(t){if(!jn(t.h)&&!t.m){t.m=!0;var n=t.Ea;J||c(),z||(J(),z=!0),p.add(n,t),t.D=0}}function qs(t,n){return Bn(t.h)>=t.h.j-(t.m?1:0)?!1:t.m?(t.i=n.G.concat(t.i),!0):t.I==1||t.I==2||t.D>=(t.Sa?0:t.Ta)?!1:(t.m=Ot(E(t.Ea,t,n),si(t,t.D)),t.D++,!0)}e.Ea=function(t){if(this.m)if(this.m=null,this.I==1){if(!t){this.V=Math.floor(Math.random()*1e5),t=this.V++;const m=new Z(this,this.j,t);let v=this.o;if(this.U&&(v?(v=ln(v),fn(v,this.U)):v=this.U),this.u!==null||this.R||(m.J=v,v=null),this.S)t:{for(var n=0,s=0;s<this.i.length;s++){e:{var o=this.i[s];if("__data__"in o.map&&(o=o.map.__data__,typeof o=="string")){o=o.length;break e}o=void 0}if(o===void 0)break;if(n+=o,n>4096){n=s;break t}if(n===4096||s===this.i.length-1){n=s+1;break t}}n=1e3}else n=1e3;n=ti(this,m,n),s=G(this.J),C(s,"RID",t),C(s,"CVER",22),this.G&&C(s,"X-HTTP-Session-Id",this.G),Ht(this,s),v&&(this.R?n="headers="+Pt(Gn(v))+"&"+n:this.u&&Be(s,this.u,v)),Me(this.h,m),this.Ra&&C(s,"TYPE","init"),this.S?(C(s,"$req",n),C(s,"SID","null"),m.U=!0,De(m,s,null)):De(m,s,n),this.I=2}}else this.I==3&&(t?Qn(this,t):this.i.length==0||jn(this.h)||Qn(this))};function Qn(t,n){var s;n?s=n.l:s=t.V++;const o=G(t.J);C(o,"SID",t.M),C(o,"RID",s),C(o,"AID",t.K),Ht(t,o),t.u&&t.o&&Be(o,t.u,t.o),s=new Z(t,t.j,s,t.D+1),t.u===null&&(s.J=t.o),n&&(t.i=n.G.concat(t.i)),n=ti(t,s,1e3),s.H=Math.round(t.va*.5)+Math.round(t.va*.5*Math.random()),Me(t.h,s),De(s,o,n)}function Ht(t,n){t.H&&Vt(t.H,function(s,o){C(n,o,s)}),t.l&&Vt({},function(s,o){C(n,o,s)})}function ti(t,n,s){s=Math.min(t.i.length,s);const o=t.l?E(t.l.Ka,t.l,t):null;t:{var m=t.i;let T=-1;for(;;){const k=["count="+s];T==-1?s>0?(T=m[0].g,k.push("ofs="+T)):T=0:k.push("ofs="+T);let _=!0;for(let j=0;j<s;j++){var v=m[j].g;const q=m[j].map;if(v-=T,v<0)T=Math.max(0,m[j].g-100),_=!1;else try{v="req"+v+"_"||"";try{var b=q instanceof Map?q:Object.entries(q);for(const[ft,nt]of b){let it=nt;I(nt)&&(it=Se(nt)),k.push(v+ft+"="+encodeURIComponent(it))}}catch(ft){throw k.push(v+"type="+encodeURIComponent("_badmap")),ft}}catch{o&&o(q)}}if(_){b=k.join("&");break t}}b=void 0}return t=t.i.splice(0,s),n.G=t,b}function ei(t){if(!t.g&&!t.v){t.Y=1;var n=t.Da;J||c(),z||(J(),z=!0),p.add(n,t),t.A=0}}function Ne(t){return t.g||t.v||t.A>=3?!1:(t.Y++,t.v=Ot(E(t.Da,t),si(t,t.A)),t.A++,!0)}e.Da=function(){if(this.v=null,ni(this),this.aa&&!(this.P||this.g==null||this.T<=0)){var t=4*this.T;this.j.info("BP detection timer enabled: "+t),this.B=Ot(E(this.Wa,this),t)}},e.Wa=function(){this.B&&(this.B=null,this.j.info("BP detection timeout reached."),this.j.info("Buffering proxy detected and switch to long-polling!"),this.F=!1,this.P=!0,N(10),Qt(this),ni(this))};function Le(t){t.B!=null&&(g.clearTimeout(t.B),t.B=null)}function ni(t){t.g=new Z(t,t.j,"rpc",t.Y),t.u===null&&(t.g.J=t.o),t.g.P=0;var n=G(t.na);C(n,"RID","rpc"),C(n,"SID",t.M),C(n,"AID",t.K),C(n,"CI",t.F?"0":"1"),!t.F&&t.ia&&C(n,"TO",t.ia),C(n,"TYPE","xmlhttp"),Ht(t,n),t.u&&t.o&&Be(n,t.u,t.o),t.O&&(t.g.H=t.O);var s=t.g;t=t.ba,s.M=1,s.A=Yt(G(n)),s.u=null,s.R=!0,Rn(s,t)}e.Va=function(){this.C!=null&&(this.C=null,Qt(this),Ne(this),N(19))};function ee(t){t.C!=null&&(g.clearTimeout(t.C),t.C=null)}function ii(t,n){var s=null;if(t.g==n){ee(t),Le(t),t.g=null;var o=2}else if(Pe(t.h,n))s=n.G,xn(t.h,n),o=1;else return;if(t.I!=0){if(n.o)if(o==1){s=n.u?n.u.length:0,n=Date.now()-n.F;var m=t.D;o=qt(),x(o,new An(o,s)),te(t)}else ei(t);else if(m=n.m,m==3||m==0&&n.X>0||!(o==1&&qs(t,n)||o==2&&Ne(t)))switch(s&&s.length>0&&(n=t.h,n.i=n.i.concat(s)),m){case 1:ut(t,5);break;case 4:ut(t,10);break;case 3:ut(t,6);break;default:ut(t,2)}}}function si(t,n){let s=t.Qa+Math.floor(Math.random()*t.Za);return t.isActive()||(s*=2),s*n}function ut(t,n){if(t.j.info("Error code "+n),n==2){var s=E(t.bb,t),o=t.Ua;const m=!o;o=new Q(o||"//www.google.com/images/cleardot.gif"),g.location&&g.location.protocol=="http"||kt(o,"https"),Yt(o),m?Hs(o.toString(),s):Us(o.toString(),s)}else N(2);t.I=0,t.l&&t.l.pa(n),ri(t),Zn(t)}e.bb=function(t){t?(this.j.info("Successfully pinged google.com"),N(2)):(this.j.info("Failed to ping google.com"),N(1))};function ri(t){if(t.I=0,t.ja=[],t.l){const n=Nn(t.h);(n.length!=0||t.i.length!=0)&&(L(t.ja,n),L(t.ja,t.i),t.h.i.length=0,W(t.i),t.i.length=0),t.l.oa()}}function oi(t,n,s){var o=s instanceof Q?G(s):new Q(s);if(o.g!="")n&&(o.g=n+"."+o.g),jt(o,o.u);else{var m=g.location;o=m.protocol,n=n?n+"."+m.hostname:m.hostname,m=+m.port;const v=new Q(null);o&&kt(v,o),n&&(v.g=n),m&&jt(v,m),s&&(v.h=s),o=v}return s=t.G,n=t.wa,s&&n&&C(o,s,n),C(o,"VER",t.ka),Ht(t,o),o}function ai(t,n,s){if(n&&!t.L)throw Error("Can't create secondary domain capable XhrIo object.");return n=t.Aa&&!t.ma?new O(new je({ab:s})):new O(t.ma),n.Fa(t.L),n}e.isActive=function(){return!!this.l&&this.l.isActive(this)};function hi(){}e=hi.prototype,e.ra=function(){},e.qa=function(){},e.pa=function(){},e.oa=function(){},e.isActive=function(){return!0},e.Ka=function(){};function ne(){}ne.prototype.g=function(t,n){return new U(t,n)};function U(t,n){B.call(this),this.g=new Jn(n),this.l=t,this.h=n&&n.messageUrlParams||null,t=n&&n.messageHeaders||null,n&&n.clientProtocolHeaderRequired&&(t?t["X-Client-Protocol"]="webchannel":t={"X-Client-Protocol":"webchannel"}),this.g.o=t,t=n&&n.initMessageHeaders||null,n&&n.messageContentType&&(t?t["X-WebChannel-Content-Type"]=n.messageContentType:t={"X-WebChannel-Content-Type":n.messageContentType}),n&&n.sa&&(t?t["X-WebChannel-Client-Profile"]=n.sa:t={"X-WebChannel-Client-Profile":n.sa}),this.g.U=t,(t=n&&n.Qb)&&!l(t)&&(this.g.u=t),this.A=n&&n.supportsCrossDomainXhr||!1,this.v=n&&n.sendRawJson||!1,(n=n&&n.httpSessionIdParam)&&!l(n)&&(this.g.G=n,t=this.h,t!==null&&n in t&&(t=this.h,n in t&&delete t[n])),this.j=new Tt(this)}A(U,B),U.prototype.m=function(){this.g.l=this.j,this.A&&(this.g.L=!0),this.g.connect(this.l,this.h||void 0)},U.prototype.close=function(){xe(this.g)},U.prototype.o=function(t){var n=this.g;if(typeof t=="string"){var s={};s.__data__=t,t=s}else this.v&&(s={},s.__data__=Se(t),t=s);n.i.push(new ks(n.Ya++,t)),n.I==3&&te(n)},U.prototype.N=function(){this.g.l=null,delete this.j,xe(this.g),delete this.g,U.Z.N.call(this)};function ci(t){Te.call(this),t.__headers__&&(this.headers=t.__headers__,this.statusCode=t.__status__,delete t.__headers__,delete t.__status__);var n=t.__sm__;if(n){t:{for(const s in n){t=s;break t}t=void 0}(this.i=t)&&(t=this.i,n=n!==null&&t in n?n[t]:void 0),this.data=n}else this.data=t}A(ci,Te);function li(){Ae.call(this),this.status=1}A(li,Ae);function Tt(t){this.g=t}A(Tt,hi),Tt.prototype.ra=function(){x(this.g,"a")},Tt.prototype.qa=function(t){x(this.g,new ci(t))},Tt.prototype.pa=function(t){x(this.g,new li)},Tt.prototype.oa=function(){x(this.g,"b")},ne.prototype.createWebChannel=ne.prototype.g,U.prototype.send=U.prototype.o,U.prototype.open=U.prototype.m,U.prototype.close=U.prototype.close,zo=function(){return new ne},Uo=function(){return qt()},Ho=ht,Fo={jb:0,mb:1,nb:2,Hb:3,Mb:4,Jb:5,Kb:6,Ib:7,Gb:8,Lb:9,PROXY:10,NOPROXY:11,Eb:12,Ab:13,Bb:14,zb:15,Cb:16,Db:17,fb:18,eb:19,gb:20},Kt.NO_ERROR=0,Kt.TIMEOUT=8,Kt.HTTP_ERROR=6,$o=Kt,_n.COMPLETE="complete",Lo=_n,In.EventType=Ct,Ct.OPEN="a",Ct.CLOSE="b",Ct.ERROR="c",Ct.MESSAGE="d",B.prototype.listen=B.prototype.J,No=In,O.prototype.listenOnce=O.prototype.K,O.prototype.getLastError=O.prototype.Ha,O.prototype.getLastErrorCode=O.prototype.ya,O.prototype.getStatus=O.prototype.ca,O.prototype.getResponseJson=O.prototype.La,O.prototype.getResponseText=O.prototype.la,O.prototype.send=O.prototype.ea,O.prototype.setWithCredentials=O.prototype.Fa,xo=O}).apply(typeof re<"u"?re:typeof self<"u"?self:typeof window<"u"?window:{});var Vo="firebase",Wo="13.5.1";/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */rt(Vo,Wo,"app");const Ki="@firebase/installations",rn="0.6.25";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Xi=1e4,Yi=`w:${rn}`,Ji="FIS_v2",Go="https://firebaseinstallations.googleapis.com/v1",qo=60*60*1e3,Ko="installations",Xo="Installations";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Yo={"missing-app-config-values":'Missing App configuration value: "{$valueName}"',"not-registered":"Firebase Installation is not registered.","installation-not-found":"Firebase Installation not found.","request-failed":'{$requestName} request failed with error "{$serverCode} {$serverStatus}: {$serverMessage}"',"app-offline":"Could not process request. Application offline.","delete-pending-registration":"Can't delete installation while there is a pending registration request."},mt=new fe(Ko,Xo,Yo);function Zi(e){return e instanceof wt&&e.code.includes("request-failed")}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Qi({projectId:e}){return`${Go}/projects/${e}/installations`}function ts(e){return{token:e.token,requestStatus:2,expiresIn:Zo(e.expiresIn),creationTime:Date.now()}}async function es(e,i){const a=(await i.json()).error;return mt.create("request-failed",{requestName:e,serverCode:a.code,serverMessage:a.message,serverStatus:a.status})}function ns({apiKey:e}){return new Headers({"Content-Type":"application/json",Accept:"application/json","x-goog-api-key":e})}function Jo(e,{refreshToken:i}){const r=ns(e);return r.append("Authorization",Qo(i)),r}async function is(e){const i=await e();return i.status>=500&&i.status<600?e():i}function Zo(e){return Number(e.replace("s","000"))}function Qo(e){return`${Ji} ${e}`}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function ta({appConfig:e,heartbeatServiceProvider:i},{fid:r}){const a=Qi(e),h=ns(e),w=i.getImmediate({optional:!0});if(w){const E=await w.getHeartbeatsHeader();E&&h.append("x-firebase-client",E)}const g={fid:r,authVersion:Ji,appId:e.appId,sdkVersion:Yi},I={method:"POST",headers:h,body:JSON.stringify(g)},S=await is(()=>fetch(a,I));if(S.ok){const E=await S.json();return{fid:E.fid||r,registrationStatus:2,refreshToken:E.refreshToken,authToken:ts(E.authToken)}}else throw await es("Create Installation",S)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ss(e){return new Promise(i=>{setTimeout(i,e)})}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ea(e){return btoa(String.fromCharCode(...e)).replace(/\+/g,"-").replace(/\//g,"_")}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const na=/^[cdef][\w-]{21}$/,en="";function ia(){try{const e=new Uint8Array(17);(self.crypto||self.msCrypto).getRandomValues(e),e[0]=112+e[0]%16;const r=sa(e);return na.test(r)?r:en}catch{return en}}function sa(e){return ea(e).substr(0,22)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function de(e){return`${e.appName}!${e.appId}`}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const rs=new Map;function os(e,i){const r=de(e);as(r,i),ra(r,i)}function as(e,i){const r=rs.get(e);if(r)for(const a of r)a(i)}function ra(e,i){const r=oa();r&&r.postMessage({key:e,fid:i}),aa()}let dt=null;function oa(){return!dt&&"BroadcastChannel"in self&&(dt=new BroadcastChannel("[Firebase] FID Change"),dt.onmessage=e=>{as(e.data.key,e.data.fid)}),dt}function aa(){rs.size===0&&dt&&(dt.close(),dt=null)}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const ha="firebase-installations-database",ca=1,yt="firebase-installations-store";let Ge=null;function on(){return Ge||(Ge=zi(ha,ca,{upgrade:(e,i)=>{switch(i){case 0:e.createObjectStore(yt)}}})),Ge}async function ce(e,i){const r=de(e),h=(await on()).transaction(yt,"readwrite"),w=h.objectStore(yt),g=await w.get(r);return await w.put(i,r),await h.done,(!g||g.fid!==i.fid)&&os(e,i.fid),i}async function hs(e){const i=de(e),a=(await on()).transaction(yt,"readwrite");await a.objectStore(yt).delete(i),await a.done}async function ge(e,i){const r=de(e),h=(await on()).transaction(yt,"readwrite"),w=h.objectStore(yt),g=await w.get(r),I=i(g);return I===void 0?await w.delete(r):await w.put(I,r),await h.done,I&&(!g||g.fid!==I.fid)&&os(e,I.fid),I}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function an(e){let i;const r=await ge(e.appConfig,a=>{const h=la(a),w=ua(e,h);return i=w.registrationPromise,w.installationEntry});return r.fid===en?{installationEntry:await i}:{installationEntry:r,registrationPromise:i}}function la(e){const i=e||{fid:ia(),registrationStatus:0};return cs(i)}function ua(e,i){if(i.registrationStatus===0){if(!navigator.onLine){const h=Promise.reject(mt.create("app-offline"));return{installationEntry:i,registrationPromise:h}}const r={fid:i.fid,registrationStatus:1,registrationTime:Date.now()},a=fa(e,r);return{installationEntry:r,registrationPromise:a}}else return i.registrationStatus===1?{installationEntry:i,registrationPromise:pa(e)}:{installationEntry:i}}async function fa(e,i){try{const r=await ta(e,i);return ce(e.appConfig,r)}catch(r){throw Zi(r)&&r.customData.serverCode===409?await hs(e.appConfig):await ce(e.appConfig,{fid:i.fid,registrationStatus:0}),r}}async function pa(e){let i=await _i(e.appConfig);for(;i.registrationStatus===1;)await ss(100),i=await _i(e.appConfig);if(i.registrationStatus===0){const{installationEntry:r,registrationPromise:a}=await an(e);return a||r}return i}function _i(e){return ge(e,i=>{if(!i)throw mt.create("installation-not-found");return cs(i)})}function cs(e){return da(e)?{fid:e.fid,registrationStatus:0}:e}function da(e){return e.registrationStatus===1&&e.registrationTime+Xi<Date.now()}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function ga({appConfig:e,heartbeatServiceProvider:i},r){const a=ma(e,r),h=Jo(e,r),w=i.getImmediate({optional:!0});if(w){const E=await w.getHeartbeatsHeader();E&&h.append("x-firebase-client",E)}const g={installation:{sdkVersion:Yi,appId:e.appId}},I={method:"POST",headers:h,body:JSON.stringify(g)},S=await is(()=>fetch(a,I));if(S.ok){const E=await S.json();return ts(E)}else throw await es("Generate Auth Token",S)}function ma(e,{fid:i}){return`${Qi(e)}/${i}/authTokens:generate`}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function hn(e,i=!1){let r;const a=await ge(e.appConfig,w=>{if(!ls(w))throw mt.create("not-registered");const g=w.authToken;if(!i&&va(g))return w;if(g.requestStatus===1)return r=ya(e,i),w;{if(!navigator.onLine)throw mt.create("app-offline");const I=Ia(w);return r=wa(e,I),I}});return r?await r:a.authToken}async function ya(e,i){let r=await Ci(e.appConfig);for(;r.authToken.requestStatus===1;)await ss(100),r=await Ci(e.appConfig);const a=r.authToken;return a.requestStatus===0?hn(e,i):a}function Ci(e){return ge(e,i=>{if(!ls(i))throw mt.create("not-registered");const r=i.authToken;return Ea(r)?{...i,authToken:{requestStatus:0}}:i})}async function wa(e,i){try{const r=await ga(e,i),a={...i,authToken:r};return await ce(e.appConfig,a),r}catch(r){if(Zi(r)&&(r.customData.serverCode===401||r.customData.serverCode===404))await hs(e.appConfig);else{const a={...i,authToken:{requestStatus:0}};await ce(e.appConfig,a)}throw r}}function ls(e){return e!==void 0&&e.registrationStatus===2}function va(e){return e.requestStatus===2&&!ba(e)}function ba(e){const i=Date.now();return i<e.creationTime||e.creationTime+e.expiresIn<i+qo}function Ia(e){const i={requestStatus:1,requestTime:Date.now()};return{...e,authToken:i}}function Ea(e){return e.requestStatus===1&&e.requestTime+Xi<Date.now()}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Sa(e){const i=e,{installationEntry:r,registrationPromise:a}=await an(i);return a?a.catch(console.error):hn(i).catch(console.error),r.fid}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function Ta(e,i=!1){const r=e;return await Aa(r),(await hn(r,i)).token}async function Aa(e){const{registrationPromise:i}=await an(e);i&&await i}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function _a(e){if(!e||!e.options)throw qe("App Configuration");if(!e.name)throw qe("App Name");const i=["projectId","apiKey","appId"];for(const r of i)if(!e.options[r])throw qe(r);return{appName:e.name,projectId:e.options.projectId,apiKey:e.options.apiKey,appId:e.options.appId}}function qe(e){return mt.create("missing-app-config-values",{valueName:e})}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const us="installations",Ca="installations-internal",Da=e=>{const i=e.getProvider("app").getImmediate(),r=_a(i),a=pe(i,"heartbeat");return{app:i,appConfig:r,heartbeatServiceProvider:a,_delete:()=>Promise.resolve()}},Oa=e=>{const i=e.getProvider("app").getImmediate(),r=pe(i,us).getImmediate();return{getId:()=>Sa(r),getToken:h=>Ta(r,h)}};function Ra(){gt(new ot(us,Da,"PUBLIC")),gt(new ot(Ca,Oa,"PRIVATE"))}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */Ra();rt(Ki,rn);rt(Ki,rn,"esm2020");/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const le="analytics",Pa="firebase_id",Ma="origin",ka=60*1e3,ja="https://firebase.googleapis.com/v1alpha/projects/-/apps/{app-id}/webConfig",fs="https://www.googletagmanager.com/gtag/js";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const H=new Fi("@firebase/analytics");/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ps(e){return Promise.all(e.map(i=>i.catch(r=>r)))}function Ba(e,i){const r=document.createElement("script");ko(r,`${fs}?l=${e}&id=${i}`),r.async=!0,document.head.appendChild(r)}function xa(e){let i=[];return Array.isArray(window[e])?i=window[e]:window[e]=i,i}async function Na(e,i,r,a,h,w){const g=a[h];try{if(g)await i[g];else{const S=(await ps(r)).find(E=>E.measurementId===h);S&&await i[S.appId]}}catch(I){H.error(I)}e("config",h,w)}async function La(e,i,r,a,h){try{let w=[];if(h&&h.send_to){let g=h.send_to;Array.isArray(g)||(g=[g]);const I=await ps(r);for(const S of g){const E=I.find(A=>A.measurementId===S),R=E&&i[E.appId];if(R)w.push(R);else{w=[];break}}}w.length===0&&(w=Object.values(i)),await Promise.all(w),e("event",a,h||{})}catch(w){H.error(w)}}function $a(e,i,r,a){async function h(w,...g){try{if(w==="event"){const[I,S]=g;await La(e,i,r,I,S)}else if(w==="config"){const[I,S]=g;await Na(e,i,r,a,I,S)}else if(w==="consent"){const[I,S]=g;e("consent",I,S)}else if(w==="get"){const[I,S,E]=g;e("get",I,S,E)}else if(w==="set"){const[I]=g;e("set",I)}else e(w,...g)}catch(I){H.error(I)}}return h}function Fa(e,i,r,a,h){let w=function(...g){window[a].push(arguments)};return window[h]&&typeof window[h]=="function"&&(w=window[h]),window[h]=$a(w,e,i,r),{gtagCore:w,wrappedGtag:window[h]}}function Ha(e){const i=window.document.getElementsByTagName("script");for(const r of Object.values(i))if(r.src&&r.src.includes(fs)&&r.src.includes(e))return r;return null}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const Ua={"already-exists":"A Firebase Analytics instance with the appId {$id}  already exists. Only one Firebase Analytics instance can be created for each appId.","already-initialized":"initializeAnalytics() cannot be called again with different options than those it was initially called with. It can be called again with the same options to return the existing instance, or getAnalytics() can be used to get a reference to the already-initialized instance.","already-initialized-settings":"Firebase Analytics has already been initialized.settings() must be called before initializing any Analytics instanceor it will have no effect.","interop-component-reg-failed":"Firebase Analytics Interop Component failed to instantiate: {$reason}","invalid-analytics-context":"Firebase Analytics is not supported in this environment. Wrap initialization of analytics in analytics.isSupported() to prevent initialization in unsupported environments. Details: {$errorInfo}","indexeddb-unavailable":"IndexedDB unavailable or restricted in this environment. Wrap initialization of analytics in analytics.isSupported() to prevent initialization in unsupported environments. Details: {$errorInfo}","fetch-throttle":"The config fetch request timed out while in an exponential backoff state. Unix timestamp in milliseconds when fetch request throttling ends: {$throttleEndTimeMillis}.","config-fetch-failed":"Dynamic config fetch failed: [{$httpStatus}] {$responseMessage}","no-api-key":'The "apiKey" field is empty in the local Firebase config. Firebase Analytics requires this field tocontain a valid API key.',"no-app-id":'The "appId" field is empty in the local Firebase config. Firebase Analytics requires this field tocontain a valid app ID.',"no-client-id":'The "client_id" field is empty.'},V=new fe("analytics","Analytics",Ua);/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */const za=30,Va=1e3;class Wa{constructor(i={},r=Va){this.throttleMetadata=i,this.intervalMillis=r}getThrottleMetadata(i){return this.throttleMetadata[i]}setThrottleMetadata(i,r){this.throttleMetadata[i]=r}deleteThrottleMetadata(i){delete this.throttleMetadata[i]}}const ds=new Wa;function Ga(e){return new Headers({Accept:"application/json","x-goog-api-key":e})}async function qa(e){var g;const{appId:i,apiKey:r}=e,a={method:"GET",headers:Ga(r)},h=ja.replace("{app-id}",i),w=await fetch(h,a);if(w.status!==200&&w.status!==304){let I="";try{const S=await w.json();(g=S.error)!=null&&g.message&&(I=S.error.message)}catch{}throw V.create("config-fetch-failed",{httpStatus:w.status,responseMessage:I})}return w.json()}async function Ka(e,i=ds,r){const{appId:a,apiKey:h,measurementId:w}=e.options;if(!a)throw V.create("no-app-id");if(!h){if(w)return{measurementId:w,appId:a};throw V.create("no-api-key")}const g=i.getThrottleMetadata(a)||{backoffCount:0,throttleEndTimeMillis:Date.now()},I=new Ja;return setTimeout(async()=>{I.abort()},ka),gs({appId:a,apiKey:h,measurementId:w},g,I,i)}async function gs(e,{throttleEndTimeMillis:i,backoffCount:r},a,h=ds){var I;const{appId:w,measurementId:g}=e;try{await Xa(a,i)}catch(S){if(g)return H.warn(`Timed out fetching this Firebase app's measurement ID from the server. Falling back to the measurement ID ${g} provided in the "measurementId" field in the local Firebase config. [${S==null?void 0:S.message}]`),{appId:w,measurementId:g};throw S}try{const S=await qa(e);return h.deleteThrottleMetadata(w),S}catch(S){const E=S;if(!Ya(E)){if(h.deleteThrottleMetadata(w),g)return H.warn(`Failed to fetch this Firebase app's measurement ID from the server. Falling back to the measurement ID ${g} provided in the "measurementId" field in the local Firebase config. [${E==null?void 0:E.message}]`),{appId:w,measurementId:g};throw S}const R=Number((I=E==null?void 0:E.customData)==null?void 0:I.httpStatus)===503?di(r,h.intervalMillis,za):di(r,h.intervalMillis),A={throttleEndTimeMillis:Date.now()+R,backoffCount:r+1};return h.setThrottleMetadata(w,A),H.debug(`Calling attemptFetch again in ${R} millis`),gs(e,A,a,h)}}function Xa(e,i){return new Promise((r,a)=>{const h=Math.max(i-Date.now(),0),w=setTimeout(r,h);e.addEventListener(()=>{clearTimeout(w),a(V.create("fetch-throttle",{throttleEndTimeMillis:i}))})})}function Ya(e){if(!(e instanceof wt)||!e.customData)return!1;const i=Number(e.customData.httpStatus);return i===429||i===500||i===503||i===504}class Ja{constructor(){this.listeners=[]}addEventListener(i){this.listeners.push(i)}abort(){this.listeners.forEach(i=>i())}}async function Za(e,i,r,a,h){if(h&&h.global){e("event",r,a);return}else{const w=await i,g={...a,send_to:w};e("event",r,g)}}async function Qa(e,i,r,a){if(a&&a.global){const h={};for(const w of Object.keys(r))h[`user_properties.${w}`]=r[w];return e("set",h),Promise.resolve()}else{const h=await i;e("config",h,{update:!0,user_properties:r})}}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */async function th(){if(Li())try{await $i()}catch(e){return H.warn(V.create("indexeddb-unavailable",{errorInfo:e==null?void 0:e.toString()}).message),!1}else return H.warn(V.create("indexeddb-unavailable",{errorInfo:"IndexedDB is not available in this environment."}).message),!1;return!0}async function eh(e,i,r,a,h,w,g){const I=Ka(e);I.then(P=>{r[P.measurementId]=P.appId,e.options.measurementId&&P.measurementId!==e.options.measurementId&&H.warn(`The measurement ID in the local Firebase config (${e.options.measurementId}) does not match the measurement ID fetched from the server (${P.measurementId}). To ensure analytics events are always sent to the correct Analytics property, update the measurement ID field in the local config or remove it from the local config.`)}).catch(P=>H.error(P)),i.push(I);const S=th().then(P=>{if(P)return a.getId()}),[E,R]=await Promise.all([I,S]);Ha(w)||Ba(w,E.measurementId),h("js",new Date);const A=(g==null?void 0:g.config)??{};return A[Ma]="firebase",A.update=!0,R!=null&&(A[Pa]=R),h("config",E.measurementId,A),E.measurementId}/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */class nh{constructor(i){this.app=i}_delete(){return delete At[this.app.options.appId],Promise.resolve()}}let At={},Di=[];const Oi={};let Ke="dataLayer",ih="gtag",Ri,cn,Pi=!1;function sh(){const e=[];if(lr()&&e.push("This is a browser extension environment."),ur()||e.push("Cookies are not available."),e.length>0){const i=e.map((a,h)=>`(${h+1}) ${a}`).join(" "),r=V.create("invalid-analytics-context",{errorInfo:i});H.warn(r.message)}}function rh(e,i,r){sh();const a=e.options.appId;if(!a)throw V.create("no-app-id");if(!e.options.apiKey)if(e.options.measurementId)H.warn(`The "apiKey" field is empty in the local Firebase config. This is needed to fetch the latest measurement ID for this Firebase app. Falling back to the measurement ID ${e.options.measurementId} provided in the "measurementId" field in the local Firebase config.`);else throw V.create("no-api-key");if(At[a]!=null)throw V.create("already-exists",{id:a});if(!Pi){xa(Ke);const{wrappedGtag:w,gtagCore:g}=Fa(At,Di,Oi,Ke,ih);cn=w,Ri=g,Pi=!0}return At[a]=eh(e,Di,Oi,i,Ri,Ke,r),new nh(e)}/**
 * @license
 * Copyright 2020 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function Ch(e=bo()){e=nn(e);const i=pe(e,le);return i.isInitialized()?i.getImmediate():oh(e)}function oh(e,i={}){const r=pe(e,le);if(r.isInitialized()){const h=r.getImmediate();if(ae(i,r.getOptions()))return h;throw V.create("already-initialized")}return r.initialize({options:i})}function ah(e,i,r){e=nn(e),Qa(cn,At[e.app.options.appId],i,r).catch(a=>H.error(a))}function hh(e,i,r,a){e=nn(e),Za(cn,At[e.app.options.appId],i,r,a).catch(h=>H.error(h))}const Mi="@firebase/analytics",ki="0.10.27";/**
 * @license
 * Copyright 2019 Google LLC
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *   http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */function ch(){gt(new ot(le,(i,{options:r})=>{const a=i.getProvider("app").getImmediate(),h=i.getProvider("installations-internal").getImmediate();return rh(a,h,r)},"PUBLIC")),gt(new ot("analytics-internal",e,"PRIVATE")),rt(Mi,ki),rt(Mi,ki,"esm2020");function e(i){try{const r=i.getProvider(le).getImmediate();return{logEvent:(a,h,w)=>hh(r,a,h,w),setUserProperties:(a,h)=>ah(r,a,h)}}catch(r){throw V.create("interop-component-reg-failed",{reason:r})}}}ch();export{ar as A,mh as B,ot as C,wh as D,Ho as E,wt as F,bh as G,Ih as H,jo as I,hr as J,dh as K,Fi as L,Bo as M,ko as N,vo as O,Ch as P,Fo as S,No as W,xo as X,Ah as _,D as a,pe as b,lh as c,ae as d,fh as e,nn as f,bo as g,yh as h,Sh as i,Ni as j,Uo as k,Lo as l,$o as m,zo as n,gt as o,Th as p,_h as q,rt as r,uh as s,ph as t,gh as u,lr as v,fe as w,Eh as x,Zs as y,vh as z};
