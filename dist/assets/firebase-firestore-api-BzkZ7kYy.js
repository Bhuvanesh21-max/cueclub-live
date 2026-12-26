import{o as Q,C as W,r as R,f as x,q as B}from"./firebase-core-B1weSu6P.js";import{f as h,p as Y,y as j,g as K,t as g,u as y,a as H,i as q,b as U,X,h as E,n as J,J as f,K as d,c as z,G as Z,d as ee,o as te,e as A,j as G,m as ne,k as re,U as oe,q as se,B as ie,M as O,$ as ae,T as ue,l as ce,E as P,w as D,P as le,H as fe,r as de}from"./firebase-firestore-DmtnGgXn.js";/**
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
 */function _e(r){if(r.limitType==="L"&&r.explicitOrderBy.length===0)throw new f(d.UNIMPLEMENTED,"limitToLast() queries require specifying at least one orderBy() clause")}class T{}class ye extends T{}function Ie(r,e,...t){let n=[];e instanceof T&&n.push(e),n=n.concat(t),function(s){const i=s.filter(l=>l instanceof N).length,c=s.filter(l=>l instanceof v).length;if(i>1||i>0&&c>0)throw new f(d.INVALID_ARGUMENT,"InvalidQuery. When using composite filters, you cannot use more than one filter at the top level. Consider nesting the multiple filters within an `and(...)` statement. For example: change `query(query, where(...), or(...))` to `query(query, and(where(...), or(...)))`.")}(n);for(const o of n)r=o._apply(r);return r}class v extends ye{constructor(e,t,n){super(),this._field=e,this._op=t,this._value=n,this.type="where"}static _create(e,t,n){return new v(e,t,n)}_apply(e){const t=this._parse(e);return S(e._query,t),new q(e.firestore,e.converter,A(e._query,t))}_parse(e){const t=G(e.firestore);return function(s,i,c,l,I,a,_){let u;if(function(m,p){if(typeof m=="number"&&isNaN(m)&&p!=="=="&&p!=="!="&&p!=="array-contains")throw new Error("Invalid query. You can only perform '==' and '!=' comparisons on NaN.");if(m===null&&p!=="=="&&p!=="!="&&p!=="array-contains")throw new Error("Invalid query. You can only perform '==' and '!=' comparisons on Null.")}(_,a),I.isKeyField()){if(a==="array-contains"||a==="array-contains-any")throw new f(d.INVALID_ARGUMENT,`Invalid Query. You can't perform '${a}' queries on documentId().`);if(a==="in"||a==="not-in"){M(_,a);const w=[];for(const m of _)w.push(b(l,s,m));u={arrayValue:{values:w}}}else u=b(l,s,_)}else a!=="in"&&a!=="not-in"&&a!=="array-contains-any"||M(_,a),u=ne(c,i,_,a==="in"||a==="not-in");return re.create(I,a,u)}(e._query,"where",t,e.firestore._databaseId,this._field,this._op,this._value)}}function we(r,e,t){const n=e,o=z("where",r);return v._create(o,n,t)}class N extends T{constructor(e,t){super(),this.type=e,this._queryConstraints=t}static _create(e,t){return new N(e,t)}_parse(e){const t=this._queryConstraints.map(n=>n._parse(e)).filter(n=>n.getFilters().length>0);return t.length===1?t[0]:te.create(t,this._getOperator())}_apply(e){const t=this._parse(e);return t.getFilters().length===0?e:(function(o,s){let i=o;const c=s.getFlattenedFilters();for(const l of c)S(i,l),i=A(i,l)}(e._query,t),new q(e.firestore,e.converter,A(e._query,t)))}_getQueryConstraints(){return this._queryConstraints}_getOperator(){return this.type==="and"?"and":"or"}}function b(r,e,t){if(typeof(t=x(t))=="string"){if(t==="")throw new f(d.INVALID_ARGUMENT,"Invalid query. When querying with documentId(), you must provide a valid document ID, but it was an empty string.");if(!ue(e)&&t.indexOf("/")!==-1)throw new f(d.INVALID_ARGUMENT,`Invalid query. When querying a collection by documentId(), you must provide a plain document ID, but '${t}' contains a '/' character.`);const n=e.path.child(ce.fromString(t));if(!P.isDocumentKey(n))throw new f(d.INVALID_ARGUMENT,`Invalid query. When querying a collection group by documentId(), the value provided must result in a valid document path, but '${n}' is not because it has an odd number of segments (${n.length}).`);return D(r,new P(n))}if(t instanceof g)return D(r,t._key);throw new f(d.INVALID_ARGUMENT,`Invalid query. When querying with documentId(), you must provide a valid string or a DocumentReference, but it was: ${le(t)}.`)}function M(r,e){if(!Array.isArray(r)||r.length===0)throw new f(d.INVALID_ARGUMENT,`Invalid Query. A non-empty array is required for '${e.toString()}' filters.`)}function S(r,e){const t=function(o,s){for(const i of o)for(const c of i.getFlattenedFilters())if(s.indexOf(c.op)>=0)return c.op;return null}(r.filters,function(o){switch(o){case"!=":return["!=","not-in"];case"array-contains-any":case"in":return["not-in"];case"not-in":return["array-contains-any","in","not-in","!="];default:return[]}}(e.op));if(t!==null)throw t===e.op?new f(d.INVALID_ARGUMENT,`Invalid query. You cannot use more than one '${e.op.toString()}' filter.`):new f(d.INVALID_ARGUMENT,`Invalid query. You cannot use '${e.op.toString()}' filters with '${t.toString()}' filters.`)}/**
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
 */function C(r){return function(t,n){if(typeof t!="object"||t===null)return!1;const o=t;for(const s of n)if(s in o&&typeof o[s]=="function")return!0;return!1}(r,["next","error","complete"])}/**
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
 */function me(r){r=y(r,g);const e=y(r.firestore,h),t=E(e);return oe(t,r._key).then(n=>k(e,r,n))}function ge(r,e,t){r=y(r,g);const n=y(r.firestore,h),o=se(r.converter,e,t),s=G(n);return $(n,[ie(s,"setDoc",r._key,o,r.converter!==null,t).toMutation(r._key,O.none())])}function ve(r){return $(y(r.firestore,h),[new ae(r._key,O.none())])}function Ae(r,...e){var I,a,_;r=x(r);let t={includeMetadataChanges:!1,source:"default"},n=0;typeof e[n]!="object"||C(e[n])||(t=e[n++]);const o={includeMetadataChanges:t.includeMetadataChanges,source:t.source};if(C(e[n])){const u=e[n];e[n]=(I=u.next)==null?void 0:I.bind(u),e[n+1]=(a=u.error)==null?void 0:a.bind(u),e[n+2]=(_=u.complete)==null?void 0:_.bind(u)}let s,i,c;if(r instanceof g)i=y(r.firestore,h),c=H(r._key.path),s={next:u=>{e[n]&&e[n](k(i,r,u))},error:e[n+1],complete:e[n+2]};else{const u=y(r,q);i=y(u.firestore,h),c=u._query;const V=new U(i);s={next:w=>{e[n]&&e[n](new X(i,V,u,w))},error:e[n+1],complete:e[n+2]},_e(r._query)}const l=E(i);return J(l,c,o,s)}function $(r,e){const t=E(r);return fe(t,e)}function k(r,e,t){const n=t.docs.get(e._key),o=new U(r);return new Z(r,o,e._key,n,new ee(t.hasPendingWrites,t.fromCache),e.converter)}const F="@firebase/firestore",L="4.21.0";(function(e,t=!0){de(B),Q(new W("firestore",(n,{instanceIdentifier:o,options:s})=>{const i=n.getProvider("app").getImmediate(),c=new h(new Y(n.getProvider("auth-internal")),new j(i,n.getProvider("app-check-internal")),K(i,o),i);return s={useFetchStreams:t,...s},c._setSettings(s),c},"PUBLIC").setMultipleInstances(!0)),R(F,L,e),R(F,L,"esm2020")})();export{ve as d,me as g,Ae as o,Ie as q,ge as s,we as w};
