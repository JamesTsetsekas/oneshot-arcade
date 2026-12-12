(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))a(o);new MutationObserver(o=>{for(const c of o)if(c.type==="childList")for(const u of c.addedNodes)u.tagName==="LINK"&&u.rel==="modulepreload"&&a(u)}).observe(document,{childList:!0,subtree:!0});function n(o){const c={};return o.integrity&&(c.integrity=o.integrity),o.referrerPolicy&&(c.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?c.credentials="include":o.crossOrigin==="anonymous"?c.credentials="omit":c.credentials="same-origin",c}function a(o){if(o.ep)return;o.ep=!0;const c=n(o);fetch(o.href,c)}})();var dh={exports:{}},Vo={};/**
 * @license React
 * react-jsx-runtime.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var Jg;function uy(){if(Jg)return Vo;Jg=1;var r=Symbol.for("react.transitional.element"),t=Symbol.for("react.fragment");function n(a,o,c){var u=null;if(c!==void 0&&(u=""+c),o.key!==void 0&&(u=""+o.key),"key"in o){c={};for(var h in o)h!=="key"&&(c[h]=o[h])}else c=o;return o=c.ref,{$$typeof:r,type:a,key:u,ref:o!==void 0?o:null,props:c}}return Vo.Fragment=t,Vo.jsx=n,Vo.jsxs=n,Vo}var $g;function fy(){return $g||($g=1,dh.exports=uy()),dh.exports}var O=fy(),ph={exports:{}},ce={};/**
 * @license React
 * react.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var tv;function hy(){if(tv)return ce;tv=1;var r=Symbol.for("react.transitional.element"),t=Symbol.for("react.portal"),n=Symbol.for("react.fragment"),a=Symbol.for("react.strict_mode"),o=Symbol.for("react.profiler"),c=Symbol.for("react.consumer"),u=Symbol.for("react.context"),h=Symbol.for("react.forward_ref"),m=Symbol.for("react.suspense"),p=Symbol.for("react.memo"),g=Symbol.for("react.lazy"),v=Symbol.iterator;function _(P){return P===null||typeof P!="object"?null:(P=v&&P[v]||P["@@iterator"],typeof P=="function"?P:null)}var y={isMounted:function(){return!1},enqueueForceUpdate:function(){},enqueueReplaceState:function(){},enqueueSetState:function(){}},b=Object.assign,A={};function S(P,nt,yt){this.props=P,this.context=nt,this.refs=A,this.updater=yt||y}S.prototype.isReactComponent={},S.prototype.setState=function(P,nt){if(typeof P!="object"&&typeof P!="function"&&P!=null)throw Error("takes an object of state variables to update or a function which returns an object of state variables.");this.updater.enqueueSetState(this,P,nt,"setState")},S.prototype.forceUpdate=function(P){this.updater.enqueueForceUpdate(this,P,"forceUpdate")};function x(){}x.prototype=S.prototype;function M(P,nt,yt){this.props=P,this.context=nt,this.refs=A,this.updater=yt||y}var D=M.prototype=new x;D.constructor=M,b(D,S.prototype),D.isPureReactComponent=!0;var T=Array.isArray,L={H:null,A:null,T:null,S:null,V:null},F=Object.prototype.hasOwnProperty;function I(P,nt,yt,Mt,Dt,st){return yt=st.ref,{$$typeof:r,type:P,key:nt,ref:yt!==void 0?yt:null,props:st}}function k(P,nt){return I(P.type,nt,void 0,void 0,void 0,P.props)}function C(P){return typeof P=="object"&&P!==null&&P.$$typeof===r}function N(P){var nt={"=":"=0",":":"=2"};return"$"+P.replace(/[=:]/g,function(yt){return nt[yt]})}var B=/\/+/g;function et(P,nt){return typeof P=="object"&&P!==null&&P.key!=null?N(""+P.key):nt.toString(36)}function ct(){}function ft(P){switch(P.status){case"fulfilled":return P.value;case"rejected":throw P.reason;default:switch(typeof P.status=="string"?P.then(ct,ct):(P.status="pending",P.then(function(nt){P.status==="pending"&&(P.status="fulfilled",P.value=nt)},function(nt){P.status==="pending"&&(P.status="rejected",P.reason=nt)})),P.status){case"fulfilled":return P.value;case"rejected":throw P.reason}}throw P}function ht(P,nt,yt,Mt,Dt){var st=typeof P;(st==="undefined"||st==="boolean")&&(P=null);var mt=!1;if(P===null)mt=!0;else switch(st){case"bigint":case"string":case"number":mt=!0;break;case"object":switch(P.$$typeof){case r:case t:mt=!0;break;case g:return mt=P._init,ht(mt(P._payload),nt,yt,Mt,Dt)}}if(mt)return Dt=Dt(P),mt=Mt===""?"."+et(P,0):Mt,T(Dt)?(yt="",mt!=null&&(yt=mt.replace(B,"$&/")+"/"),ht(Dt,nt,yt,"",function(Zt){return Zt})):Dt!=null&&(C(Dt)&&(Dt=k(Dt,yt+(Dt.key==null||P&&P.key===Dt.key?"":(""+Dt.key).replace(B,"$&/")+"/")+mt)),nt.push(Dt)),1;mt=0;var Et=Mt===""?".":Mt+":";if(T(P))for(var zt=0;zt<P.length;zt++)Mt=P[zt],st=Et+et(Mt,zt),mt+=ht(Mt,nt,yt,st,Dt);else if(zt=_(P),typeof zt=="function")for(P=zt.call(P),zt=0;!(Mt=P.next()).done;)Mt=Mt.value,st=Et+et(Mt,zt++),mt+=ht(Mt,nt,yt,st,Dt);else if(st==="object"){if(typeof P.then=="function")return ht(ft(P),nt,yt,Mt,Dt);throw nt=String(P),Error("Objects are not valid as a React child (found: "+(nt==="[object Object]"?"object with keys {"+Object.keys(P).join(", ")+"}":nt)+"). If you meant to render a collection of children, use an array instead.")}return mt}function H(P,nt,yt){if(P==null)return P;var Mt=[],Dt=0;return ht(P,Mt,"","",function(st){return nt.call(yt,st,Dt++)}),Mt}function K(P){if(P._status===-1){var nt=P._result;nt=nt(),nt.then(function(yt){(P._status===0||P._status===-1)&&(P._status=1,P._result=yt)},function(yt){(P._status===0||P._status===-1)&&(P._status=2,P._result=yt)}),P._status===-1&&(P._status=0,P._result=nt)}if(P._status===1)return P._result.default;throw P._result}var Y=typeof reportError=="function"?reportError:function(P){if(typeof window=="object"&&typeof window.ErrorEvent=="function"){var nt=new window.ErrorEvent("error",{bubbles:!0,cancelable:!0,message:typeof P=="object"&&P!==null&&typeof P.message=="string"?String(P.message):String(P),error:P});if(!window.dispatchEvent(nt))return}else if(typeof process=="object"&&typeof process.emit=="function"){process.emit("uncaughtException",P);return}console.error(P)};function St(){}return ce.Children={map:H,forEach:function(P,nt,yt){H(P,function(){nt.apply(this,arguments)},yt)},count:function(P){var nt=0;return H(P,function(){nt++}),nt},toArray:function(P){return H(P,function(nt){return nt})||[]},only:function(P){if(!C(P))throw Error("React.Children.only expected to receive a single React element child.");return P}},ce.Component=S,ce.Fragment=n,ce.Profiler=o,ce.PureComponent=M,ce.StrictMode=a,ce.Suspense=m,ce.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=L,ce.__COMPILER_RUNTIME={__proto__:null,c:function(P){return L.H.useMemoCache(P)}},ce.cache=function(P){return function(){return P.apply(null,arguments)}},ce.cloneElement=function(P,nt,yt){if(P==null)throw Error("The argument must be a React element, but you passed "+P+".");var Mt=b({},P.props),Dt=P.key,st=void 0;if(nt!=null)for(mt in nt.ref!==void 0&&(st=void 0),nt.key!==void 0&&(Dt=""+nt.key),nt)!F.call(nt,mt)||mt==="key"||mt==="__self"||mt==="__source"||mt==="ref"&&nt.ref===void 0||(Mt[mt]=nt[mt]);var mt=arguments.length-2;if(mt===1)Mt.children=yt;else if(1<mt){for(var Et=Array(mt),zt=0;zt<mt;zt++)Et[zt]=arguments[zt+2];Mt.children=Et}return I(P.type,Dt,void 0,void 0,st,Mt)},ce.createContext=function(P){return P={$$typeof:u,_currentValue:P,_currentValue2:P,_threadCount:0,Provider:null,Consumer:null},P.Provider=P,P.Consumer={$$typeof:c,_context:P},P},ce.createElement=function(P,nt,yt){var Mt,Dt={},st=null;if(nt!=null)for(Mt in nt.key!==void 0&&(st=""+nt.key),nt)F.call(nt,Mt)&&Mt!=="key"&&Mt!=="__self"&&Mt!=="__source"&&(Dt[Mt]=nt[Mt]);var mt=arguments.length-2;if(mt===1)Dt.children=yt;else if(1<mt){for(var Et=Array(mt),zt=0;zt<mt;zt++)Et[zt]=arguments[zt+2];Dt.children=Et}if(P&&P.defaultProps)for(Mt in mt=P.defaultProps,mt)Dt[Mt]===void 0&&(Dt[Mt]=mt[Mt]);return I(P,st,void 0,void 0,null,Dt)},ce.createRef=function(){return{current:null}},ce.forwardRef=function(P){return{$$typeof:h,render:P}},ce.isValidElement=C,ce.lazy=function(P){return{$$typeof:g,_payload:{_status:-1,_result:P},_init:K}},ce.memo=function(P,nt){return{$$typeof:p,type:P,compare:nt===void 0?null:nt}},ce.startTransition=function(P){var nt=L.T,yt={};L.T=yt;try{var Mt=P(),Dt=L.S;Dt!==null&&Dt(yt,Mt),typeof Mt=="object"&&Mt!==null&&typeof Mt.then=="function"&&Mt.then(St,Y)}catch(st){Y(st)}finally{L.T=nt}},ce.unstable_useCacheRefresh=function(){return L.H.useCacheRefresh()},ce.use=function(P){return L.H.use(P)},ce.useActionState=function(P,nt,yt){return L.H.useActionState(P,nt,yt)},ce.useCallback=function(P,nt){return L.H.useCallback(P,nt)},ce.useContext=function(P){return L.H.useContext(P)},ce.useDebugValue=function(){},ce.useDeferredValue=function(P,nt){return L.H.useDeferredValue(P,nt)},ce.useEffect=function(P,nt,yt){var Mt=L.H;if(typeof yt=="function")throw Error("useEffect CRUD overload is not enabled in this build of React.");return Mt.useEffect(P,nt)},ce.useId=function(){return L.H.useId()},ce.useImperativeHandle=function(P,nt,yt){return L.H.useImperativeHandle(P,nt,yt)},ce.useInsertionEffect=function(P,nt){return L.H.useInsertionEffect(P,nt)},ce.useLayoutEffect=function(P,nt){return L.H.useLayoutEffect(P,nt)},ce.useMemo=function(P,nt){return L.H.useMemo(P,nt)},ce.useOptimistic=function(P,nt){return L.H.useOptimistic(P,nt)},ce.useReducer=function(P,nt,yt){return L.H.useReducer(P,nt,yt)},ce.useRef=function(P){return L.H.useRef(P)},ce.useState=function(P){return L.H.useState(P)},ce.useSyncExternalStore=function(P,nt,yt){return L.H.useSyncExternalStore(P,nt,yt)},ce.useTransition=function(){return L.H.useTransition()},ce.version="19.1.1",ce}var ev;function np(){return ev||(ev=1,ph.exports=hy()),ph.exports}var Ns=np(),mh={exports:{}},Xo={},gh={exports:{}},vh={};/**
 * @license React
 * scheduler.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var nv;function dy(){return nv||(nv=1,(function(r){function t(H,K){var Y=H.length;H.push(K);t:for(;0<Y;){var St=Y-1>>>1,P=H[St];if(0<o(P,K))H[St]=K,H[Y]=P,Y=St;else break t}}function n(H){return H.length===0?null:H[0]}function a(H){if(H.length===0)return null;var K=H[0],Y=H.pop();if(Y!==K){H[0]=Y;t:for(var St=0,P=H.length,nt=P>>>1;St<nt;){var yt=2*(St+1)-1,Mt=H[yt],Dt=yt+1,st=H[Dt];if(0>o(Mt,Y))Dt<P&&0>o(st,Mt)?(H[St]=st,H[Dt]=Y,St=Dt):(H[St]=Mt,H[yt]=Y,St=yt);else if(Dt<P&&0>o(st,Y))H[St]=st,H[Dt]=Y,St=Dt;else break t}}return K}function o(H,K){var Y=H.sortIndex-K.sortIndex;return Y!==0?Y:H.id-K.id}if(r.unstable_now=void 0,typeof performance=="object"&&typeof performance.now=="function"){var c=performance;r.unstable_now=function(){return c.now()}}else{var u=Date,h=u.now();r.unstable_now=function(){return u.now()-h}}var m=[],p=[],g=1,v=null,_=3,y=!1,b=!1,A=!1,S=!1,x=typeof setTimeout=="function"?setTimeout:null,M=typeof clearTimeout=="function"?clearTimeout:null,D=typeof setImmediate<"u"?setImmediate:null;function T(H){for(var K=n(p);K!==null;){if(K.callback===null)a(p);else if(K.startTime<=H)a(p),K.sortIndex=K.expirationTime,t(m,K);else break;K=n(p)}}function L(H){if(A=!1,T(H),!b)if(n(m)!==null)b=!0,F||(F=!0,et());else{var K=n(p);K!==null&&ht(L,K.startTime-H)}}var F=!1,I=-1,k=5,C=-1;function N(){return S?!0:!(r.unstable_now()-C<k)}function B(){if(S=!1,F){var H=r.unstable_now();C=H;var K=!0;try{t:{b=!1,A&&(A=!1,M(I),I=-1),y=!0;var Y=_;try{e:{for(T(H),v=n(m);v!==null&&!(v.expirationTime>H&&N());){var St=v.callback;if(typeof St=="function"){v.callback=null,_=v.priorityLevel;var P=St(v.expirationTime<=H);if(H=r.unstable_now(),typeof P=="function"){v.callback=P,T(H),K=!0;break e}v===n(m)&&a(m),T(H)}else a(m);v=n(m)}if(v!==null)K=!0;else{var nt=n(p);nt!==null&&ht(L,nt.startTime-H),K=!1}}break t}finally{v=null,_=Y,y=!1}K=void 0}}finally{K?et():F=!1}}}var et;if(typeof D=="function")et=function(){D(B)};else if(typeof MessageChannel<"u"){var ct=new MessageChannel,ft=ct.port2;ct.port1.onmessage=B,et=function(){ft.postMessage(null)}}else et=function(){x(B,0)};function ht(H,K){I=x(function(){H(r.unstable_now())},K)}r.unstable_IdlePriority=5,r.unstable_ImmediatePriority=1,r.unstable_LowPriority=4,r.unstable_NormalPriority=3,r.unstable_Profiling=null,r.unstable_UserBlockingPriority=2,r.unstable_cancelCallback=function(H){H.callback=null},r.unstable_forceFrameRate=function(H){0>H||125<H?console.error("forceFrameRate takes a positive int between 0 and 125, forcing frame rates higher than 125 fps is not supported"):k=0<H?Math.floor(1e3/H):5},r.unstable_getCurrentPriorityLevel=function(){return _},r.unstable_next=function(H){switch(_){case 1:case 2:case 3:var K=3;break;default:K=_}var Y=_;_=K;try{return H()}finally{_=Y}},r.unstable_requestPaint=function(){S=!0},r.unstable_runWithPriority=function(H,K){switch(H){case 1:case 2:case 3:case 4:case 5:break;default:H=3}var Y=_;_=H;try{return K()}finally{_=Y}},r.unstable_scheduleCallback=function(H,K,Y){var St=r.unstable_now();switch(typeof Y=="object"&&Y!==null?(Y=Y.delay,Y=typeof Y=="number"&&0<Y?St+Y:St):Y=St,H){case 1:var P=-1;break;case 2:P=250;break;case 5:P=1073741823;break;case 4:P=1e4;break;default:P=5e3}return P=Y+P,H={id:g++,callback:K,priorityLevel:H,startTime:Y,expirationTime:P,sortIndex:-1},Y>St?(H.sortIndex=Y,t(p,H),n(m)===null&&H===n(p)&&(A?(M(I),I=-1):A=!0,ht(L,Y-St))):(H.sortIndex=P,t(m,H),b||y||(b=!0,F||(F=!0,et()))),H},r.unstable_shouldYield=N,r.unstable_wrapCallback=function(H){var K=_;return function(){var Y=_;_=K;try{return H.apply(this,arguments)}finally{_=Y}}}})(vh)),vh}var iv;function py(){return iv||(iv=1,gh.exports=dy()),gh.exports}var _h={exports:{}},Bn={};/**
 * @license React
 * react-dom.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var av;function my(){if(av)return Bn;av=1;var r=np();function t(m){var p="https://react.dev/errors/"+m;if(1<arguments.length){p+="?args[]="+encodeURIComponent(arguments[1]);for(var g=2;g<arguments.length;g++)p+="&args[]="+encodeURIComponent(arguments[g])}return"Minified React error #"+m+"; visit "+p+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}function n(){}var a={d:{f:n,r:function(){throw Error(t(522))},D:n,C:n,L:n,m:n,X:n,S:n,M:n},p:0,findDOMNode:null},o=Symbol.for("react.portal");function c(m,p,g){var v=3<arguments.length&&arguments[3]!==void 0?arguments[3]:null;return{$$typeof:o,key:v==null?null:""+v,children:m,containerInfo:p,implementation:g}}var u=r.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;function h(m,p){if(m==="font")return"";if(typeof p=="string")return p==="use-credentials"?p:""}return Bn.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE=a,Bn.createPortal=function(m,p){var g=2<arguments.length&&arguments[2]!==void 0?arguments[2]:null;if(!p||p.nodeType!==1&&p.nodeType!==9&&p.nodeType!==11)throw Error(t(299));return c(m,p,null,g)},Bn.flushSync=function(m){var p=u.T,g=a.p;try{if(u.T=null,a.p=2,m)return m()}finally{u.T=p,a.p=g,a.d.f()}},Bn.preconnect=function(m,p){typeof m=="string"&&(p?(p=p.crossOrigin,p=typeof p=="string"?p==="use-credentials"?p:"":void 0):p=null,a.d.C(m,p))},Bn.prefetchDNS=function(m){typeof m=="string"&&a.d.D(m)},Bn.preinit=function(m,p){if(typeof m=="string"&&p&&typeof p.as=="string"){var g=p.as,v=h(g,p.crossOrigin),_=typeof p.integrity=="string"?p.integrity:void 0,y=typeof p.fetchPriority=="string"?p.fetchPriority:void 0;g==="style"?a.d.S(m,typeof p.precedence=="string"?p.precedence:void 0,{crossOrigin:v,integrity:_,fetchPriority:y}):g==="script"&&a.d.X(m,{crossOrigin:v,integrity:_,fetchPriority:y,nonce:typeof p.nonce=="string"?p.nonce:void 0})}},Bn.preinitModule=function(m,p){if(typeof m=="string")if(typeof p=="object"&&p!==null){if(p.as==null||p.as==="script"){var g=h(p.as,p.crossOrigin);a.d.M(m,{crossOrigin:g,integrity:typeof p.integrity=="string"?p.integrity:void 0,nonce:typeof p.nonce=="string"?p.nonce:void 0})}}else p==null&&a.d.M(m)},Bn.preload=function(m,p){if(typeof m=="string"&&typeof p=="object"&&p!==null&&typeof p.as=="string"){var g=p.as,v=h(g,p.crossOrigin);a.d.L(m,g,{crossOrigin:v,integrity:typeof p.integrity=="string"?p.integrity:void 0,nonce:typeof p.nonce=="string"?p.nonce:void 0,type:typeof p.type=="string"?p.type:void 0,fetchPriority:typeof p.fetchPriority=="string"?p.fetchPriority:void 0,referrerPolicy:typeof p.referrerPolicy=="string"?p.referrerPolicy:void 0,imageSrcSet:typeof p.imageSrcSet=="string"?p.imageSrcSet:void 0,imageSizes:typeof p.imageSizes=="string"?p.imageSizes:void 0,media:typeof p.media=="string"?p.media:void 0})}},Bn.preloadModule=function(m,p){if(typeof m=="string")if(p){var g=h(p.as,p.crossOrigin);a.d.m(m,{as:typeof p.as=="string"&&p.as!=="script"?p.as:void 0,crossOrigin:g,integrity:typeof p.integrity=="string"?p.integrity:void 0})}else a.d.m(m)},Bn.requestFormReset=function(m){a.d.r(m)},Bn.unstable_batchedUpdates=function(m,p){return m(p)},Bn.useFormState=function(m,p,g){return u.H.useFormState(m,p,g)},Bn.useFormStatus=function(){return u.H.useHostTransitionStatus()},Bn.version="19.1.1",Bn}var sv;function gy(){if(sv)return _h.exports;sv=1;function r(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(r)}catch(t){console.error(t)}}return r(),_h.exports=my(),_h.exports}/**
 * @license React
 * react-dom-client.production.js
 *
 * Copyright (c) Meta Platforms, Inc. and affiliates.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */var rv;function vy(){if(rv)return Xo;rv=1;var r=py(),t=np(),n=gy();function a(e){var i="https://react.dev/errors/"+e;if(1<arguments.length){i+="?args[]="+encodeURIComponent(arguments[1]);for(var s=2;s<arguments.length;s++)i+="&args[]="+encodeURIComponent(arguments[s])}return"Minified React error #"+e+"; visit "+i+" for the full message or use the non-minified dev environment for full errors and additional helpful warnings."}function o(e){return!(!e||e.nodeType!==1&&e.nodeType!==9&&e.nodeType!==11)}function c(e){var i=e,s=e;if(e.alternate)for(;i.return;)i=i.return;else{e=i;do i=e,(i.flags&4098)!==0&&(s=i.return),e=i.return;while(e)}return i.tag===3?s:null}function u(e){if(e.tag===13){var i=e.memoizedState;if(i===null&&(e=e.alternate,e!==null&&(i=e.memoizedState)),i!==null)return i.dehydrated}return null}function h(e){if(c(e)!==e)throw Error(a(188))}function m(e){var i=e.alternate;if(!i){if(i=c(e),i===null)throw Error(a(188));return i!==e?null:e}for(var s=e,l=i;;){var f=s.return;if(f===null)break;var d=f.alternate;if(d===null){if(l=f.return,l!==null){s=l;continue}break}if(f.child===d.child){for(d=f.child;d;){if(d===s)return h(f),e;if(d===l)return h(f),i;d=d.sibling}throw Error(a(188))}if(s.return!==l.return)s=f,l=d;else{for(var E=!1,w=f.child;w;){if(w===s){E=!0,s=f,l=d;break}if(w===l){E=!0,l=f,s=d;break}w=w.sibling}if(!E){for(w=d.child;w;){if(w===s){E=!0,s=d,l=f;break}if(w===l){E=!0,l=d,s=f;break}w=w.sibling}if(!E)throw Error(a(189))}}if(s.alternate!==l)throw Error(a(190))}if(s.tag!==3)throw Error(a(188));return s.stateNode.current===s?e:i}function p(e){var i=e.tag;if(i===5||i===26||i===27||i===6)return e;for(e=e.child;e!==null;){if(i=p(e),i!==null)return i;e=e.sibling}return null}var g=Object.assign,v=Symbol.for("react.element"),_=Symbol.for("react.transitional.element"),y=Symbol.for("react.portal"),b=Symbol.for("react.fragment"),A=Symbol.for("react.strict_mode"),S=Symbol.for("react.profiler"),x=Symbol.for("react.provider"),M=Symbol.for("react.consumer"),D=Symbol.for("react.context"),T=Symbol.for("react.forward_ref"),L=Symbol.for("react.suspense"),F=Symbol.for("react.suspense_list"),I=Symbol.for("react.memo"),k=Symbol.for("react.lazy"),C=Symbol.for("react.activity"),N=Symbol.for("react.memo_cache_sentinel"),B=Symbol.iterator;function et(e){return e===null||typeof e!="object"?null:(e=B&&e[B]||e["@@iterator"],typeof e=="function"?e:null)}var ct=Symbol.for("react.client.reference");function ft(e){if(e==null)return null;if(typeof e=="function")return e.$$typeof===ct?null:e.displayName||e.name||null;if(typeof e=="string")return e;switch(e){case b:return"Fragment";case S:return"Profiler";case A:return"StrictMode";case L:return"Suspense";case F:return"SuspenseList";case C:return"Activity"}if(typeof e=="object")switch(e.$$typeof){case y:return"Portal";case D:return(e.displayName||"Context")+".Provider";case M:return(e._context.displayName||"Context")+".Consumer";case T:var i=e.render;return e=e.displayName,e||(e=i.displayName||i.name||"",e=e!==""?"ForwardRef("+e+")":"ForwardRef"),e;case I:return i=e.displayName||null,i!==null?i:ft(e.type)||"Memo";case k:i=e._payload,e=e._init;try{return ft(e(i))}catch{}}return null}var ht=Array.isArray,H=t.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,K=n.__DOM_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE,Y={pending:!1,data:null,method:null,action:null},St=[],P=-1;function nt(e){return{current:e}}function yt(e){0>P||(e.current=St[P],St[P]=null,P--)}function Mt(e,i){P++,St[P]=e.current,e.current=i}var Dt=nt(null),st=nt(null),mt=nt(null),Et=nt(null);function zt(e,i){switch(Mt(mt,i),Mt(st,e),Mt(Dt,null),i.nodeType){case 9:case 11:e=(e=i.documentElement)&&(e=e.namespaceURI)?Ag(e):0;break;default:if(e=i.tagName,i=i.namespaceURI)i=Ag(i),e=Rg(i,e);else switch(e){case"svg":e=1;break;case"math":e=2;break;default:e=0}}yt(Dt),Mt(Dt,e)}function Zt(){yt(Dt),yt(st),yt(mt)}function se(e){e.memoizedState!==null&&Mt(Et,e);var i=Dt.current,s=Rg(i,e.type);i!==s&&(Mt(st,e),Mt(Dt,s))}function Xe(e){st.current===e&&(yt(Dt),yt(st)),Et.current===e&&(yt(Et),Io._currentValue=Y)}var ve=Object.prototype.hasOwnProperty,V=r.unstable_scheduleCallback,Ne=r.unstable_cancelCallback,$t=r.unstable_shouldYield,Ae=r.unstable_requestPaint,Ht=r.unstable_now,je=r.unstable_getCurrentPriorityLevel,kt=r.unstable_ImmediatePriority,le=r.unstable_UserBlockingPriority,$e=r.unstable_NormalPriority,tn=r.unstable_LowPriority,z=r.unstable_IdlePriority,R=r.log,it=r.unstable_setDisableYieldValue,dt=null,xt=null;function ut(e){if(typeof R=="function"&&it(e),xt&&typeof xt.setStrictMode=="function")try{xt.setStrictMode(dt,e)}catch{}}var Bt=Math.clz32?Math.clz32:Yt,wt=Math.log,Wt=Math.LN2;function Yt(e){return e>>>=0,e===0?32:31-(wt(e)/Wt|0)|0}var bt=256,Lt=4194304;function Qt(e){var i=e&42;if(i!==0)return i;switch(e&-e){case 1:return 1;case 2:return 2;case 4:return 4;case 8:return 8;case 16:return 16;case 32:return 32;case 64:return 64;case 128:return 128;case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return e&4194048;case 4194304:case 8388608:case 16777216:case 33554432:return e&62914560;case 67108864:return 67108864;case 134217728:return 134217728;case 268435456:return 268435456;case 536870912:return 536870912;case 1073741824:return 0;default:return e}}function Xt(e,i,s){var l=e.pendingLanes;if(l===0)return 0;var f=0,d=e.suspendedLanes,E=e.pingedLanes;e=e.warmLanes;var w=l&134217727;return w!==0?(l=w&~d,l!==0?f=Qt(l):(E&=w,E!==0?f=Qt(E):s||(s=w&~e,s!==0&&(f=Qt(s))))):(w=l&~d,w!==0?f=Qt(w):E!==0?f=Qt(E):s||(s=l&~e,s!==0&&(f=Qt(s)))),f===0?0:i!==0&&i!==f&&(i&d)===0&&(d=f&-f,s=i&-i,d>=s||d===32&&(s&4194048)!==0)?i:f}function Ut(e,i){return(e.pendingLanes&~(e.suspendedLanes&~e.pingedLanes)&i)===0}function oe(e,i){switch(e){case 1:case 2:case 4:case 8:case 64:return i+250;case 16:case 32:case 128:case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:return i+5e3;case 4194304:case 8388608:case 16777216:case 33554432:return-1;case 67108864:case 134217728:case 268435456:case 536870912:case 1073741824:return-1;default:return-1}}function j(){var e=bt;return bt<<=1,(bt&4194048)===0&&(bt=256),e}function Rt(){var e=Lt;return Lt<<=1,(Lt&62914560)===0&&(Lt=4194304),e}function Ct(e){for(var i=[],s=0;31>s;s++)i.push(e);return i}function It(e,i){e.pendingLanes|=i,i!==268435456&&(e.suspendedLanes=0,e.pingedLanes=0,e.warmLanes=0)}function Tt(e,i,s,l,f,d){var E=e.pendingLanes;e.pendingLanes=s,e.suspendedLanes=0,e.pingedLanes=0,e.warmLanes=0,e.expiredLanes&=s,e.entangledLanes&=s,e.errorRecoveryDisabledLanes&=s,e.shellSuspendCounter=0;var w=e.entanglements,G=e.expirationTimes,$=e.hiddenUpdates;for(s=E&~s;0<s;){var pt=31-Bt(s),vt=1<<pt;w[pt]=0,G[pt]=-1;var at=$[pt];if(at!==null)for($[pt]=null,pt=0;pt<at.length;pt++){var rt=at[pt];rt!==null&&(rt.lane&=-536870913)}s&=~vt}l!==0&&_t(e,l,0),d!==0&&f===0&&e.tag!==0&&(e.suspendedLanes|=d&~(E&~i))}function _t(e,i,s){e.pendingLanes|=i,e.suspendedLanes&=~i;var l=31-Bt(i);e.entangledLanes|=i,e.entanglements[l]=e.entanglements[l]|1073741824|s&4194090}function Vt(e,i){var s=e.entangledLanes|=i;for(e=e.entanglements;s;){var l=31-Bt(s),f=1<<l;f&i|e[l]&i&&(e[l]|=i),s&=~f}}function re(e){switch(e){case 2:e=1;break;case 8:e=4;break;case 32:e=16;break;case 256:case 512:case 1024:case 2048:case 4096:case 8192:case 16384:case 32768:case 65536:case 131072:case 262144:case 524288:case 1048576:case 2097152:case 4194304:case 8388608:case 16777216:case 33554432:e=128;break;case 268435456:e=134217728;break;default:e=0}return e}function Le(e){return e&=-e,2<e?8<e?(e&134217727)!==0?32:268435456:8:2}function Re(){var e=K.p;return e!==0?e:(e=window.event,e===void 0?32:Wg(e.type))}function Ai(e,i){var s=K.p;try{return K.p=e,i()}finally{K.p=s}}var mn=Math.random().toString(36).slice(2),gn="__reactFiber$"+mn,nn="__reactProps$"+mn,Fi="__reactContainer$"+mn,zs="__reactEvents$"+mn,dl="__reactListeners$"+mn,Bs="__reactHandles$"+mn,Zr="__reactResources$"+mn,Hi="__reactMarker$"+mn;function Is(e){delete e[gn],delete e[nn],delete e[zs],delete e[dl],delete e[Bs]}function Ji(e){var i=e[gn];if(i)return i;for(var s=e.parentNode;s;){if(i=s[Fi]||s[gn]){if(s=i.alternate,i.child!==null||s!==null&&s.child!==null)for(e=Ug(e);e!==null;){if(s=e[gn])return s;e=Ug(e)}return i}e=s,s=e.parentNode}return null}function ya(e){if(e=e[gn]||e[Fi]){var i=e.tag;if(i===5||i===6||i===13||i===26||i===27||i===3)return e}return null}function as(e){var i=e.tag;if(i===5||i===26||i===27||i===6)return e.stateNode;throw Error(a(33))}function Sa(e){var i=e[Zr];return i||(i=e[Zr]={hoistableStyles:new Map,hoistableScripts:new Map}),i}function un(e){e[Hi]=!0}var pl=new Set,ml={};function U(e,i){W(e,i),W(e+"Capture",i)}function W(e,i){for(ml[e]=i,e=0;e<i.length;e++)pl.add(i[e])}var ot=RegExp("^[:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD][:A-Z_a-z\\u00C0-\\u00D6\\u00D8-\\u00F6\\u00F8-\\u02FF\\u0370-\\u037D\\u037F-\\u1FFF\\u200C-\\u200D\\u2070-\\u218F\\u2C00-\\u2FEF\\u3001-\\uD7FF\\uF900-\\uFDCF\\uFDF0-\\uFFFD\\-.0-9\\u00B7\\u0300-\\u036F\\u203F-\\u2040]*$"),lt={},Z={};function At(e){return ve.call(Z,e)?!0:ve.call(lt,e)?!1:ot.test(e)?Z[e]=!0:(lt[e]=!0,!1)}function Nt(e,i,s){if(At(i))if(s===null)e.removeAttribute(i);else{switch(typeof s){case"undefined":case"function":case"symbol":e.removeAttribute(i);return;case"boolean":var l=i.toLowerCase().slice(0,5);if(l!=="data-"&&l!=="aria-"){e.removeAttribute(i);return}}e.setAttribute(i,""+s)}}function Ft(e,i,s){if(s===null)e.removeAttribute(i);else{switch(typeof s){case"undefined":case"function":case"symbol":case"boolean":e.removeAttribute(i);return}e.setAttribute(i,""+s)}}function Ot(e,i,s,l){if(l===null)e.removeAttribute(s);else{switch(typeof l){case"undefined":case"function":case"symbol":case"boolean":e.removeAttribute(s);return}e.setAttributeNS(i,s,""+l)}}var te,ne;function qt(e){if(te===void 0)try{throw Error()}catch(s){var i=s.stack.trim().match(/\n( *(at )?)/);te=i&&i[1]||"",ne=-1<s.stack.indexOf(`
    at`)?" (<anonymous>)":-1<s.stack.indexOf("@")?"@unknown:0:0":""}return`
`+te+e+ne}var fe=!1;function we(e,i){if(!e||fe)return"";fe=!0;var s=Error.prepareStackTrace;Error.prepareStackTrace=void 0;try{var l={DetermineComponentFrameRoot:function(){try{if(i){var vt=function(){throw Error()};if(Object.defineProperty(vt.prototype,"props",{set:function(){throw Error()}}),typeof Reflect=="object"&&Reflect.construct){try{Reflect.construct(vt,[])}catch(rt){var at=rt}Reflect.construct(e,[],vt)}else{try{vt.call()}catch(rt){at=rt}e.call(vt.prototype)}}else{try{throw Error()}catch(rt){at=rt}(vt=e())&&typeof vt.catch=="function"&&vt.catch(function(){})}}catch(rt){if(rt&&at&&typeof rt.stack=="string")return[rt.stack,at.stack]}return[null,null]}};l.DetermineComponentFrameRoot.displayName="DetermineComponentFrameRoot";var f=Object.getOwnPropertyDescriptor(l.DetermineComponentFrameRoot,"name");f&&f.configurable&&Object.defineProperty(l.DetermineComponentFrameRoot,"name",{value:"DetermineComponentFrameRoot"});var d=l.DetermineComponentFrameRoot(),E=d[0],w=d[1];if(E&&w){var G=E.split(`
`),$=w.split(`
`);for(f=l=0;l<G.length&&!G[l].includes("DetermineComponentFrameRoot");)l++;for(;f<$.length&&!$[f].includes("DetermineComponentFrameRoot");)f++;if(l===G.length||f===$.length)for(l=G.length-1,f=$.length-1;1<=l&&0<=f&&G[l]!==$[f];)f--;for(;1<=l&&0<=f;l--,f--)if(G[l]!==$[f]){if(l!==1||f!==1)do if(l--,f--,0>f||G[l]!==$[f]){var pt=`
`+G[l].replace(" at new "," at ");return e.displayName&&pt.includes("<anonymous>")&&(pt=pt.replace("<anonymous>",e.displayName)),pt}while(1<=l&&0<=f);break}}}finally{fe=!1,Error.prepareStackTrace=s}return(s=e?e.displayName||e.name:"")?qt(s):""}function Ke(e){switch(e.tag){case 26:case 27:case 5:return qt(e.type);case 16:return qt("Lazy");case 13:return qt("Suspense");case 19:return qt("SuspenseList");case 0:case 15:return we(e.type,!1);case 11:return we(e.type.render,!1);case 1:return we(e.type,!0);case 31:return qt("Activity");default:return""}}function ze(e){try{var i="";do i+=Ke(e),e=e.return;while(e);return i}catch(s){return`
Error generating stack: `+s.message+`
`+s.stack}}function he(e){switch(typeof e){case"bigint":case"boolean":case"number":case"string":case"undefined":return e;case"object":return e;default:return""}}function Jt(e){var i=e.type;return(e=e.nodeName)&&e.toLowerCase()==="input"&&(i==="checkbox"||i==="radio")}function Ye(e){var i=Jt(e)?"checked":"value",s=Object.getOwnPropertyDescriptor(e.constructor.prototype,i),l=""+e[i];if(!e.hasOwnProperty(i)&&typeof s<"u"&&typeof s.get=="function"&&typeof s.set=="function"){var f=s.get,d=s.set;return Object.defineProperty(e,i,{configurable:!0,get:function(){return f.call(this)},set:function(E){l=""+E,d.call(this,E)}}),Object.defineProperty(e,i,{enumerable:s.enumerable}),{getValue:function(){return l},setValue:function(E){l=""+E},stopTracking:function(){e._valueTracker=null,delete e[i]}}}}function _e(e){e._valueTracker||(e._valueTracker=Ye(e))}function On(e){if(!e)return!1;var i=e._valueTracker;if(!i)return!0;var s=i.getValue(),l="";return e&&(l=Jt(e)?e.checked?"true":"false":e.value),e=l,e!==s?(i.setValue(e),!0):!1}function Ri(e){if(e=e||(typeof document<"u"?document:void 0),typeof e>"u")return null;try{return e.activeElement||e.body}catch{return e.body}}var Gn=/[\n"\\]/g;function En(e){return e.replace(Gn,function(i){return"\\"+i.charCodeAt(0).toString(16)+" "})}function ke(e,i,s,l,f,d,E,w){e.name="",E!=null&&typeof E!="function"&&typeof E!="symbol"&&typeof E!="boolean"?e.type=E:e.removeAttribute("type"),i!=null?E==="number"?(i===0&&e.value===""||e.value!=i)&&(e.value=""+he(i)):e.value!==""+he(i)&&(e.value=""+he(i)):E!=="submit"&&E!=="reset"||e.removeAttribute("value"),i!=null?Pn(e,E,he(i)):s!=null?Pn(e,E,he(s)):l!=null&&e.removeAttribute("value"),f==null&&d!=null&&(e.defaultChecked=!!d),f!=null&&(e.checked=f&&typeof f!="function"&&typeof f!="symbol"),w!=null&&typeof w!="function"&&typeof w!="symbol"&&typeof w!="boolean"?e.name=""+he(w):e.removeAttribute("name")}function Vn(e,i,s,l,f,d,E,w){if(d!=null&&typeof d!="function"&&typeof d!="symbol"&&typeof d!="boolean"&&(e.type=d),i!=null||s!=null){if(!(d!=="submit"&&d!=="reset"||i!=null))return;s=s!=null?""+he(s):"",i=i!=null?""+he(i):s,w||i===e.value||(e.value=i),e.defaultValue=i}l=l??f,l=typeof l!="function"&&typeof l!="symbol"&&!!l,e.checked=w?e.checked:!!l,e.defaultChecked=!!l,E!=null&&typeof E!="function"&&typeof E!="symbol"&&typeof E!="boolean"&&(e.name=E)}function Pn(e,i,s){i==="number"&&Ri(e.ownerDocument)===e||e.defaultValue===""+s||(e.defaultValue=""+s)}function an(e,i,s,l){if(e=e.options,i){i={};for(var f=0;f<s.length;f++)i["$"+s[f]]=!0;for(s=0;s<e.length;s++)f=i.hasOwnProperty("$"+e[s].value),e[s].selected!==f&&(e[s].selected=f),f&&l&&(e[s].defaultSelected=!0)}else{for(s=""+he(s),i=null,f=0;f<e.length;f++){if(e[f].value===s){e[f].selected=!0,l&&(e[f].defaultSelected=!0);return}i!==null||e[f].disabled||(i=e[f])}i!==null&&(i.selected=!0)}}function Cn(e,i,s){if(i!=null&&(i=""+he(i),i!==e.value&&(e.value=i),s==null)){e.defaultValue!==i&&(e.defaultValue=i);return}e.defaultValue=s!=null?""+he(s):""}function Fs(e,i,s,l){if(i==null){if(l!=null){if(s!=null)throw Error(a(92));if(ht(l)){if(1<l.length)throw Error(a(93));l=l[0]}s=l}s==null&&(s=""),i=s}s=he(i),e.defaultValue=s,l=e.textContent,l===s&&l!==""&&l!==null&&(e.value=l)}function Zn(e,i){if(i){var s=e.firstChild;if(s&&s===e.lastChild&&s.nodeType===3){s.nodeValue=i;return}}e.textContent=i}var o1=new Set("animationIterationCount aspectRatio borderImageOutset borderImageSlice borderImageWidth boxFlex boxFlexGroup boxOrdinalGroup columnCount columns flex flexGrow flexPositive flexShrink flexNegative flexOrder gridArea gridRow gridRowEnd gridRowSpan gridRowStart gridColumn gridColumnEnd gridColumnSpan gridColumnStart fontWeight lineClamp lineHeight opacity order orphans scale tabSize widows zIndex zoom fillOpacity floodOpacity stopOpacity strokeDasharray strokeDashoffset strokeMiterlimit strokeOpacity strokeWidth MozAnimationIterationCount MozBoxFlex MozBoxFlexGroup MozLineClamp msAnimationIterationCount msFlex msZoom msFlexGrow msFlexNegative msFlexOrder msFlexPositive msFlexShrink msGridColumn msGridColumnSpan msGridRow msGridRowSpan WebkitAnimationIterationCount WebkitBoxFlex WebKitBoxFlexGroup WebkitBoxOrdinalGroup WebkitColumnCount WebkitColumns WebkitFlex WebkitFlexGrow WebkitFlexPositive WebkitFlexShrink WebkitLineClamp".split(" "));function Ap(e,i,s){var l=i.indexOf("--")===0;s==null||typeof s=="boolean"||s===""?l?e.setProperty(i,""):i==="float"?e.cssFloat="":e[i]="":l?e.setProperty(i,s):typeof s!="number"||s===0||o1.has(i)?i==="float"?e.cssFloat=s:e[i]=(""+s).trim():e[i]=s+"px"}function Rp(e,i,s){if(i!=null&&typeof i!="object")throw Error(a(62));if(e=e.style,s!=null){for(var l in s)!s.hasOwnProperty(l)||i!=null&&i.hasOwnProperty(l)||(l.indexOf("--")===0?e.setProperty(l,""):l==="float"?e.cssFloat="":e[l]="");for(var f in i)l=i[f],i.hasOwnProperty(f)&&s[f]!==l&&Ap(e,f,l)}else for(var d in i)i.hasOwnProperty(d)&&Ap(e,d,i[d])}function fu(e){if(e.indexOf("-")===-1)return!1;switch(e){case"annotation-xml":case"color-profile":case"font-face":case"font-face-src":case"font-face-uri":case"font-face-format":case"font-face-name":case"missing-glyph":return!1;default:return!0}}var l1=new Map([["acceptCharset","accept-charset"],["htmlFor","for"],["httpEquiv","http-equiv"],["crossOrigin","crossorigin"],["accentHeight","accent-height"],["alignmentBaseline","alignment-baseline"],["arabicForm","arabic-form"],["baselineShift","baseline-shift"],["capHeight","cap-height"],["clipPath","clip-path"],["clipRule","clip-rule"],["colorInterpolation","color-interpolation"],["colorInterpolationFilters","color-interpolation-filters"],["colorProfile","color-profile"],["colorRendering","color-rendering"],["dominantBaseline","dominant-baseline"],["enableBackground","enable-background"],["fillOpacity","fill-opacity"],["fillRule","fill-rule"],["floodColor","flood-color"],["floodOpacity","flood-opacity"],["fontFamily","font-family"],["fontSize","font-size"],["fontSizeAdjust","font-size-adjust"],["fontStretch","font-stretch"],["fontStyle","font-style"],["fontVariant","font-variant"],["fontWeight","font-weight"],["glyphName","glyph-name"],["glyphOrientationHorizontal","glyph-orientation-horizontal"],["glyphOrientationVertical","glyph-orientation-vertical"],["horizAdvX","horiz-adv-x"],["horizOriginX","horiz-origin-x"],["imageRendering","image-rendering"],["letterSpacing","letter-spacing"],["lightingColor","lighting-color"],["markerEnd","marker-end"],["markerMid","marker-mid"],["markerStart","marker-start"],["overlinePosition","overline-position"],["overlineThickness","overline-thickness"],["paintOrder","paint-order"],["panose-1","panose-1"],["pointerEvents","pointer-events"],["renderingIntent","rendering-intent"],["shapeRendering","shape-rendering"],["stopColor","stop-color"],["stopOpacity","stop-opacity"],["strikethroughPosition","strikethrough-position"],["strikethroughThickness","strikethrough-thickness"],["strokeDasharray","stroke-dasharray"],["strokeDashoffset","stroke-dashoffset"],["strokeLinecap","stroke-linecap"],["strokeLinejoin","stroke-linejoin"],["strokeMiterlimit","stroke-miterlimit"],["strokeOpacity","stroke-opacity"],["strokeWidth","stroke-width"],["textAnchor","text-anchor"],["textDecoration","text-decoration"],["textRendering","text-rendering"],["transformOrigin","transform-origin"],["underlinePosition","underline-position"],["underlineThickness","underline-thickness"],["unicodeBidi","unicode-bidi"],["unicodeRange","unicode-range"],["unitsPerEm","units-per-em"],["vAlphabetic","v-alphabetic"],["vHanging","v-hanging"],["vIdeographic","v-ideographic"],["vMathematical","v-mathematical"],["vectorEffect","vector-effect"],["vertAdvY","vert-adv-y"],["vertOriginX","vert-origin-x"],["vertOriginY","vert-origin-y"],["wordSpacing","word-spacing"],["writingMode","writing-mode"],["xmlnsXlink","xmlns:xlink"],["xHeight","x-height"]]),c1=/^[\u0000-\u001F ]*j[\r\n\t]*a[\r\n\t]*v[\r\n\t]*a[\r\n\t]*s[\r\n\t]*c[\r\n\t]*r[\r\n\t]*i[\r\n\t]*p[\r\n\t]*t[\r\n\t]*:/i;function gl(e){return c1.test(""+e)?"javascript:throw new Error('React has blocked a javascript: URL as a security precaution.')":e}var hu=null;function du(e){return e=e.target||e.srcElement||window,e.correspondingUseElement&&(e=e.correspondingUseElement),e.nodeType===3?e.parentNode:e}var Hs=null,ks=null;function wp(e){var i=ya(e);if(i&&(e=i.stateNode)){var s=e[nn]||null;t:switch(e=i.stateNode,i.type){case"input":if(ke(e,s.value,s.defaultValue,s.defaultValue,s.checked,s.defaultChecked,s.type,s.name),i=s.name,s.type==="radio"&&i!=null){for(s=e;s.parentNode;)s=s.parentNode;for(s=s.querySelectorAll('input[name="'+En(""+i)+'"][type="radio"]'),i=0;i<s.length;i++){var l=s[i];if(l!==e&&l.form===e.form){var f=l[nn]||null;if(!f)throw Error(a(90));ke(l,f.value,f.defaultValue,f.defaultValue,f.checked,f.defaultChecked,f.type,f.name)}}for(i=0;i<s.length;i++)l=s[i],l.form===e.form&&On(l)}break t;case"textarea":Cn(e,s.value,s.defaultValue);break t;case"select":i=s.value,i!=null&&an(e,!!s.multiple,i,!1)}}}var pu=!1;function Cp(e,i,s){if(pu)return e(i,s);pu=!0;try{var l=e(i);return l}finally{if(pu=!1,(Hs!==null||ks!==null)&&(ec(),Hs&&(i=Hs,e=ks,ks=Hs=null,wp(i),e)))for(i=0;i<e.length;i++)wp(e[i])}}function Kr(e,i){var s=e.stateNode;if(s===null)return null;var l=s[nn]||null;if(l===null)return null;s=l[i];t:switch(i){case"onClick":case"onClickCapture":case"onDoubleClick":case"onDoubleClickCapture":case"onMouseDown":case"onMouseDownCapture":case"onMouseMove":case"onMouseMoveCapture":case"onMouseUp":case"onMouseUpCapture":case"onMouseEnter":(l=!l.disabled)||(e=e.type,l=!(e==="button"||e==="input"||e==="select"||e==="textarea")),e=!l;break t;default:e=!1}if(e)return null;if(s&&typeof s!="function")throw Error(a(231,i,typeof s));return s}var $i=!(typeof window>"u"||typeof window.document>"u"||typeof window.document.createElement>"u"),mu=!1;if($i)try{var Qr={};Object.defineProperty(Qr,"passive",{get:function(){mu=!0}}),window.addEventListener("test",Qr,Qr),window.removeEventListener("test",Qr,Qr)}catch{mu=!1}var Ma=null,gu=null,vl=null;function Dp(){if(vl)return vl;var e,i=gu,s=i.length,l,f="value"in Ma?Ma.value:Ma.textContent,d=f.length;for(e=0;e<s&&i[e]===f[e];e++);var E=s-e;for(l=1;l<=E&&i[s-l]===f[d-l];l++);return vl=f.slice(e,1<l?1-l:void 0)}function _l(e){var i=e.keyCode;return"charCode"in e?(e=e.charCode,e===0&&i===13&&(e=13)):e=i,e===10&&(e=13),32<=e||e===13?e:0}function xl(){return!0}function Up(){return!1}function Kn(e){function i(s,l,f,d,E){this._reactName=s,this._targetInst=f,this.type=l,this.nativeEvent=d,this.target=E,this.currentTarget=null;for(var w in e)e.hasOwnProperty(w)&&(s=e[w],this[w]=s?s(d):d[w]);return this.isDefaultPrevented=(d.defaultPrevented!=null?d.defaultPrevented:d.returnValue===!1)?xl:Up,this.isPropagationStopped=Up,this}return g(i.prototype,{preventDefault:function(){this.defaultPrevented=!0;var s=this.nativeEvent;s&&(s.preventDefault?s.preventDefault():typeof s.returnValue!="unknown"&&(s.returnValue=!1),this.isDefaultPrevented=xl)},stopPropagation:function(){var s=this.nativeEvent;s&&(s.stopPropagation?s.stopPropagation():typeof s.cancelBubble!="unknown"&&(s.cancelBubble=!0),this.isPropagationStopped=xl)},persist:function(){},isPersistent:xl}),i}var ss={eventPhase:0,bubbles:0,cancelable:0,timeStamp:function(e){return e.timeStamp||Date.now()},defaultPrevented:0,isTrusted:0},yl=Kn(ss),Jr=g({},ss,{view:0,detail:0}),u1=Kn(Jr),vu,_u,$r,Sl=g({},Jr,{screenX:0,screenY:0,clientX:0,clientY:0,pageX:0,pageY:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,getModifierState:yu,button:0,buttons:0,relatedTarget:function(e){return e.relatedTarget===void 0?e.fromElement===e.srcElement?e.toElement:e.fromElement:e.relatedTarget},movementX:function(e){return"movementX"in e?e.movementX:(e!==$r&&($r&&e.type==="mousemove"?(vu=e.screenX-$r.screenX,_u=e.screenY-$r.screenY):_u=vu=0,$r=e),vu)},movementY:function(e){return"movementY"in e?e.movementY:_u}}),Np=Kn(Sl),f1=g({},Sl,{dataTransfer:0}),h1=Kn(f1),d1=g({},Jr,{relatedTarget:0}),xu=Kn(d1),p1=g({},ss,{animationName:0,elapsedTime:0,pseudoElement:0}),m1=Kn(p1),g1=g({},ss,{clipboardData:function(e){return"clipboardData"in e?e.clipboardData:window.clipboardData}}),v1=Kn(g1),_1=g({},ss,{data:0}),Lp=Kn(_1),x1={Esc:"Escape",Spacebar:" ",Left:"ArrowLeft",Up:"ArrowUp",Right:"ArrowRight",Down:"ArrowDown",Del:"Delete",Win:"OS",Menu:"ContextMenu",Apps:"ContextMenu",Scroll:"ScrollLock",MozPrintableKey:"Unidentified"},y1={8:"Backspace",9:"Tab",12:"Clear",13:"Enter",16:"Shift",17:"Control",18:"Alt",19:"Pause",20:"CapsLock",27:"Escape",32:" ",33:"PageUp",34:"PageDown",35:"End",36:"Home",37:"ArrowLeft",38:"ArrowUp",39:"ArrowRight",40:"ArrowDown",45:"Insert",46:"Delete",112:"F1",113:"F2",114:"F3",115:"F4",116:"F5",117:"F6",118:"F7",119:"F8",120:"F9",121:"F10",122:"F11",123:"F12",144:"NumLock",145:"ScrollLock",224:"Meta"},S1={Alt:"altKey",Control:"ctrlKey",Meta:"metaKey",Shift:"shiftKey"};function M1(e){var i=this.nativeEvent;return i.getModifierState?i.getModifierState(e):(e=S1[e])?!!i[e]:!1}function yu(){return M1}var E1=g({},Jr,{key:function(e){if(e.key){var i=x1[e.key]||e.key;if(i!=="Unidentified")return i}return e.type==="keypress"?(e=_l(e),e===13?"Enter":String.fromCharCode(e)):e.type==="keydown"||e.type==="keyup"?y1[e.keyCode]||"Unidentified":""},code:0,location:0,ctrlKey:0,shiftKey:0,altKey:0,metaKey:0,repeat:0,locale:0,getModifierState:yu,charCode:function(e){return e.type==="keypress"?_l(e):0},keyCode:function(e){return e.type==="keydown"||e.type==="keyup"?e.keyCode:0},which:function(e){return e.type==="keypress"?_l(e):e.type==="keydown"||e.type==="keyup"?e.keyCode:0}}),b1=Kn(E1),T1=g({},Sl,{pointerId:0,width:0,height:0,pressure:0,tangentialPressure:0,tiltX:0,tiltY:0,twist:0,pointerType:0,isPrimary:0}),Op=Kn(T1),A1=g({},Jr,{touches:0,targetTouches:0,changedTouches:0,altKey:0,metaKey:0,ctrlKey:0,shiftKey:0,getModifierState:yu}),R1=Kn(A1),w1=g({},ss,{propertyName:0,elapsedTime:0,pseudoElement:0}),C1=Kn(w1),D1=g({},Sl,{deltaX:function(e){return"deltaX"in e?e.deltaX:"wheelDeltaX"in e?-e.wheelDeltaX:0},deltaY:function(e){return"deltaY"in e?e.deltaY:"wheelDeltaY"in e?-e.wheelDeltaY:"wheelDelta"in e?-e.wheelDelta:0},deltaZ:0,deltaMode:0}),U1=Kn(D1),N1=g({},ss,{newState:0,oldState:0}),L1=Kn(N1),O1=[9,13,27,32],Su=$i&&"CompositionEvent"in window,to=null;$i&&"documentMode"in document&&(to=document.documentMode);var P1=$i&&"TextEvent"in window&&!to,Pp=$i&&(!Su||to&&8<to&&11>=to),zp=" ",Bp=!1;function Ip(e,i){switch(e){case"keyup":return O1.indexOf(i.keyCode)!==-1;case"keydown":return i.keyCode!==229;case"keypress":case"mousedown":case"focusout":return!0;default:return!1}}function Fp(e){return e=e.detail,typeof e=="object"&&"data"in e?e.data:null}var Gs=!1;function z1(e,i){switch(e){case"compositionend":return Fp(i);case"keypress":return i.which!==32?null:(Bp=!0,zp);case"textInput":return e=i.data,e===zp&&Bp?null:e;default:return null}}function B1(e,i){if(Gs)return e==="compositionend"||!Su&&Ip(e,i)?(e=Dp(),vl=gu=Ma=null,Gs=!1,e):null;switch(e){case"paste":return null;case"keypress":if(!(i.ctrlKey||i.altKey||i.metaKey)||i.ctrlKey&&i.altKey){if(i.char&&1<i.char.length)return i.char;if(i.which)return String.fromCharCode(i.which)}return null;case"compositionend":return Pp&&i.locale!=="ko"?null:i.data;default:return null}}var I1={color:!0,date:!0,datetime:!0,"datetime-local":!0,email:!0,month:!0,number:!0,password:!0,range:!0,search:!0,tel:!0,text:!0,time:!0,url:!0,week:!0};function Hp(e){var i=e&&e.nodeName&&e.nodeName.toLowerCase();return i==="input"?!!I1[e.type]:i==="textarea"}function kp(e,i,s,l){Hs?ks?ks.push(l):ks=[l]:Hs=l,i=oc(i,"onChange"),0<i.length&&(s=new yl("onChange","change",null,s,l),e.push({event:s,listeners:i}))}var eo=null,no=null;function F1(e){Sg(e,0)}function Ml(e){var i=as(e);if(On(i))return e}function Gp(e,i){if(e==="change")return i}var Vp=!1;if($i){var Mu;if($i){var Eu="oninput"in document;if(!Eu){var Xp=document.createElement("div");Xp.setAttribute("oninput","return;"),Eu=typeof Xp.oninput=="function"}Mu=Eu}else Mu=!1;Vp=Mu&&(!document.documentMode||9<document.documentMode)}function jp(){eo&&(eo.detachEvent("onpropertychange",Wp),no=eo=null)}function Wp(e){if(e.propertyName==="value"&&Ml(no)){var i=[];kp(i,no,e,du(e)),Cp(F1,i)}}function H1(e,i,s){e==="focusin"?(jp(),eo=i,no=s,eo.attachEvent("onpropertychange",Wp)):e==="focusout"&&jp()}function k1(e){if(e==="selectionchange"||e==="keyup"||e==="keydown")return Ml(no)}function G1(e,i){if(e==="click")return Ml(i)}function V1(e,i){if(e==="input"||e==="change")return Ml(i)}function X1(e,i){return e===i&&(e!==0||1/e===1/i)||e!==e&&i!==i}var ii=typeof Object.is=="function"?Object.is:X1;function io(e,i){if(ii(e,i))return!0;if(typeof e!="object"||e===null||typeof i!="object"||i===null)return!1;var s=Object.keys(e),l=Object.keys(i);if(s.length!==l.length)return!1;for(l=0;l<s.length;l++){var f=s[l];if(!ve.call(i,f)||!ii(e[f],i[f]))return!1}return!0}function qp(e){for(;e&&e.firstChild;)e=e.firstChild;return e}function Yp(e,i){var s=qp(e);e=0;for(var l;s;){if(s.nodeType===3){if(l=e+s.textContent.length,e<=i&&l>=i)return{node:s,offset:i-e};e=l}t:{for(;s;){if(s.nextSibling){s=s.nextSibling;break t}s=s.parentNode}s=void 0}s=qp(s)}}function Zp(e,i){return e&&i?e===i?!0:e&&e.nodeType===3?!1:i&&i.nodeType===3?Zp(e,i.parentNode):"contains"in e?e.contains(i):e.compareDocumentPosition?!!(e.compareDocumentPosition(i)&16):!1:!1}function Kp(e){e=e!=null&&e.ownerDocument!=null&&e.ownerDocument.defaultView!=null?e.ownerDocument.defaultView:window;for(var i=Ri(e.document);i instanceof e.HTMLIFrameElement;){try{var s=typeof i.contentWindow.location.href=="string"}catch{s=!1}if(s)e=i.contentWindow;else break;i=Ri(e.document)}return i}function bu(e){var i=e&&e.nodeName&&e.nodeName.toLowerCase();return i&&(i==="input"&&(e.type==="text"||e.type==="search"||e.type==="tel"||e.type==="url"||e.type==="password")||i==="textarea"||e.contentEditable==="true")}var j1=$i&&"documentMode"in document&&11>=document.documentMode,Vs=null,Tu=null,ao=null,Au=!1;function Qp(e,i,s){var l=s.window===s?s.document:s.nodeType===9?s:s.ownerDocument;Au||Vs==null||Vs!==Ri(l)||(l=Vs,"selectionStart"in l&&bu(l)?l={start:l.selectionStart,end:l.selectionEnd}:(l=(l.ownerDocument&&l.ownerDocument.defaultView||window).getSelection(),l={anchorNode:l.anchorNode,anchorOffset:l.anchorOffset,focusNode:l.focusNode,focusOffset:l.focusOffset}),ao&&io(ao,l)||(ao=l,l=oc(Tu,"onSelect"),0<l.length&&(i=new yl("onSelect","select",null,i,s),e.push({event:i,listeners:l}),i.target=Vs)))}function rs(e,i){var s={};return s[e.toLowerCase()]=i.toLowerCase(),s["Webkit"+e]="webkit"+i,s["Moz"+e]="moz"+i,s}var Xs={animationend:rs("Animation","AnimationEnd"),animationiteration:rs("Animation","AnimationIteration"),animationstart:rs("Animation","AnimationStart"),transitionrun:rs("Transition","TransitionRun"),transitionstart:rs("Transition","TransitionStart"),transitioncancel:rs("Transition","TransitionCancel"),transitionend:rs("Transition","TransitionEnd")},Ru={},Jp={};$i&&(Jp=document.createElement("div").style,"AnimationEvent"in window||(delete Xs.animationend.animation,delete Xs.animationiteration.animation,delete Xs.animationstart.animation),"TransitionEvent"in window||delete Xs.transitionend.transition);function os(e){if(Ru[e])return Ru[e];if(!Xs[e])return e;var i=Xs[e],s;for(s in i)if(i.hasOwnProperty(s)&&s in Jp)return Ru[e]=i[s];return e}var $p=os("animationend"),tm=os("animationiteration"),em=os("animationstart"),W1=os("transitionrun"),q1=os("transitionstart"),Y1=os("transitioncancel"),nm=os("transitionend"),im=new Map,wu="abort auxClick beforeToggle cancel canPlay canPlayThrough click close contextMenu copy cut drag dragEnd dragEnter dragExit dragLeave dragOver dragStart drop durationChange emptied encrypted ended error gotPointerCapture input invalid keyDown keyPress keyUp load loadedData loadedMetadata loadStart lostPointerCapture mouseDown mouseMove mouseOut mouseOver mouseUp paste pause play playing pointerCancel pointerDown pointerMove pointerOut pointerOver pointerUp progress rateChange reset resize seeked seeking stalled submit suspend timeUpdate touchCancel touchEnd touchStart volumeChange scroll toggle touchMove waiting wheel".split(" ");wu.push("scrollEnd");function wi(e,i){im.set(e,i),U(i,[e])}var am=new WeakMap;function gi(e,i){if(typeof e=="object"&&e!==null){var s=am.get(e);return s!==void 0?s:(i={value:e,source:i,stack:ze(i)},am.set(e,i),i)}return{value:e,source:i,stack:ze(i)}}var vi=[],js=0,Cu=0;function El(){for(var e=js,i=Cu=js=0;i<e;){var s=vi[i];vi[i++]=null;var l=vi[i];vi[i++]=null;var f=vi[i];vi[i++]=null;var d=vi[i];if(vi[i++]=null,l!==null&&f!==null){var E=l.pending;E===null?f.next=f:(f.next=E.next,E.next=f),l.pending=f}d!==0&&sm(s,f,d)}}function bl(e,i,s,l){vi[js++]=e,vi[js++]=i,vi[js++]=s,vi[js++]=l,Cu|=l,e.lanes|=l,e=e.alternate,e!==null&&(e.lanes|=l)}function Du(e,i,s,l){return bl(e,i,s,l),Tl(e)}function Ws(e,i){return bl(e,null,null,i),Tl(e)}function sm(e,i,s){e.lanes|=s;var l=e.alternate;l!==null&&(l.lanes|=s);for(var f=!1,d=e.return;d!==null;)d.childLanes|=s,l=d.alternate,l!==null&&(l.childLanes|=s),d.tag===22&&(e=d.stateNode,e===null||e._visibility&1||(f=!0)),e=d,d=d.return;return e.tag===3?(d=e.stateNode,f&&i!==null&&(f=31-Bt(s),e=d.hiddenUpdates,l=e[f],l===null?e[f]=[i]:l.push(i),i.lane=s|536870912),d):null}function Tl(e){if(50<Do)throw Do=0,Bf=null,Error(a(185));for(var i=e.return;i!==null;)e=i,i=e.return;return e.tag===3?e.stateNode:null}var qs={};function Z1(e,i,s,l){this.tag=e,this.key=s,this.sibling=this.child=this.return=this.stateNode=this.type=this.elementType=null,this.index=0,this.refCleanup=this.ref=null,this.pendingProps=i,this.dependencies=this.memoizedState=this.updateQueue=this.memoizedProps=null,this.mode=l,this.subtreeFlags=this.flags=0,this.deletions=null,this.childLanes=this.lanes=0,this.alternate=null}function ai(e,i,s,l){return new Z1(e,i,s,l)}function Uu(e){return e=e.prototype,!(!e||!e.isReactComponent)}function ta(e,i){var s=e.alternate;return s===null?(s=ai(e.tag,i,e.key,e.mode),s.elementType=e.elementType,s.type=e.type,s.stateNode=e.stateNode,s.alternate=e,e.alternate=s):(s.pendingProps=i,s.type=e.type,s.flags=0,s.subtreeFlags=0,s.deletions=null),s.flags=e.flags&65011712,s.childLanes=e.childLanes,s.lanes=e.lanes,s.child=e.child,s.memoizedProps=e.memoizedProps,s.memoizedState=e.memoizedState,s.updateQueue=e.updateQueue,i=e.dependencies,s.dependencies=i===null?null:{lanes:i.lanes,firstContext:i.firstContext},s.sibling=e.sibling,s.index=e.index,s.ref=e.ref,s.refCleanup=e.refCleanup,s}function rm(e,i){e.flags&=65011714;var s=e.alternate;return s===null?(e.childLanes=0,e.lanes=i,e.child=null,e.subtreeFlags=0,e.memoizedProps=null,e.memoizedState=null,e.updateQueue=null,e.dependencies=null,e.stateNode=null):(e.childLanes=s.childLanes,e.lanes=s.lanes,e.child=s.child,e.subtreeFlags=0,e.deletions=null,e.memoizedProps=s.memoizedProps,e.memoizedState=s.memoizedState,e.updateQueue=s.updateQueue,e.type=s.type,i=s.dependencies,e.dependencies=i===null?null:{lanes:i.lanes,firstContext:i.firstContext}),e}function Al(e,i,s,l,f,d){var E=0;if(l=e,typeof e=="function")Uu(e)&&(E=1);else if(typeof e=="string")E=Qx(e,s,Dt.current)?26:e==="html"||e==="head"||e==="body"?27:5;else t:switch(e){case C:return e=ai(31,s,i,f),e.elementType=C,e.lanes=d,e;case b:return ls(s.children,f,d,i);case A:E=8,f|=24;break;case S:return e=ai(12,s,i,f|2),e.elementType=S,e.lanes=d,e;case L:return e=ai(13,s,i,f),e.elementType=L,e.lanes=d,e;case F:return e=ai(19,s,i,f),e.elementType=F,e.lanes=d,e;default:if(typeof e=="object"&&e!==null)switch(e.$$typeof){case x:case D:E=10;break t;case M:E=9;break t;case T:E=11;break t;case I:E=14;break t;case k:E=16,l=null;break t}E=29,s=Error(a(130,e===null?"null":typeof e,"")),l=null}return i=ai(E,s,i,f),i.elementType=e,i.type=l,i.lanes=d,i}function ls(e,i,s,l){return e=ai(7,e,l,i),e.lanes=s,e}function Nu(e,i,s){return e=ai(6,e,null,i),e.lanes=s,e}function Lu(e,i,s){return i=ai(4,e.children!==null?e.children:[],e.key,i),i.lanes=s,i.stateNode={containerInfo:e.containerInfo,pendingChildren:null,implementation:e.implementation},i}var Ys=[],Zs=0,Rl=null,wl=0,_i=[],xi=0,cs=null,ea=1,na="";function us(e,i){Ys[Zs++]=wl,Ys[Zs++]=Rl,Rl=e,wl=i}function om(e,i,s){_i[xi++]=ea,_i[xi++]=na,_i[xi++]=cs,cs=e;var l=ea;e=na;var f=32-Bt(l)-1;l&=~(1<<f),s+=1;var d=32-Bt(i)+f;if(30<d){var E=f-f%5;d=(l&(1<<E)-1).toString(32),l>>=E,f-=E,ea=1<<32-Bt(i)+f|s<<f|l,na=d+e}else ea=1<<d|s<<f|l,na=e}function Ou(e){e.return!==null&&(us(e,1),om(e,1,0))}function Pu(e){for(;e===Rl;)Rl=Ys[--Zs],Ys[Zs]=null,wl=Ys[--Zs],Ys[Zs]=null;for(;e===cs;)cs=_i[--xi],_i[xi]=null,na=_i[--xi],_i[xi]=null,ea=_i[--xi],_i[xi]=null}var Xn=null,sn=null,Ue=!1,fs=null,ki=!1,zu=Error(a(519));function hs(e){var i=Error(a(418,""));throw oo(gi(i,e)),zu}function lm(e){var i=e.stateNode,s=e.type,l=e.memoizedProps;switch(i[gn]=e,i[nn]=l,s){case"dialog":ye("cancel",i),ye("close",i);break;case"iframe":case"object":case"embed":ye("load",i);break;case"video":case"audio":for(s=0;s<No.length;s++)ye(No[s],i);break;case"source":ye("error",i);break;case"img":case"image":case"link":ye("error",i),ye("load",i);break;case"details":ye("toggle",i);break;case"input":ye("invalid",i),Vn(i,l.value,l.defaultValue,l.checked,l.defaultChecked,l.type,l.name,!0),_e(i);break;case"select":ye("invalid",i);break;case"textarea":ye("invalid",i),Fs(i,l.value,l.defaultValue,l.children),_e(i)}s=l.children,typeof s!="string"&&typeof s!="number"&&typeof s!="bigint"||i.textContent===""+s||l.suppressHydrationWarning===!0||Tg(i.textContent,s)?(l.popover!=null&&(ye("beforetoggle",i),ye("toggle",i)),l.onScroll!=null&&ye("scroll",i),l.onScrollEnd!=null&&ye("scrollend",i),l.onClick!=null&&(i.onclick=lc),i=!0):i=!1,i||hs(e)}function cm(e){for(Xn=e.return;Xn;)switch(Xn.tag){case 5:case 13:ki=!1;return;case 27:case 3:ki=!0;return;default:Xn=Xn.return}}function so(e){if(e!==Xn)return!1;if(!Ue)return cm(e),Ue=!0,!1;var i=e.tag,s;if((s=i!==3&&i!==27)&&((s=i===5)&&(s=e.type,s=!(s!=="form"&&s!=="button")||$f(e.type,e.memoizedProps)),s=!s),s&&sn&&hs(e),cm(e),i===13){if(e=e.memoizedState,e=e!==null?e.dehydrated:null,!e)throw Error(a(317));t:{for(e=e.nextSibling,i=0;e;){if(e.nodeType===8)if(s=e.data,s==="/$"){if(i===0){sn=Di(e.nextSibling);break t}i--}else s!=="$"&&s!=="$!"&&s!=="$?"||i++;e=e.nextSibling}sn=null}}else i===27?(i=sn,Ia(e.type)?(e=ih,ih=null,sn=e):sn=i):sn=Xn?Di(e.stateNode.nextSibling):null;return!0}function ro(){sn=Xn=null,Ue=!1}function um(){var e=fs;return e!==null&&($n===null?$n=e:$n.push.apply($n,e),fs=null),e}function oo(e){fs===null?fs=[e]:fs.push(e)}var Bu=nt(null),ds=null,ia=null;function Ea(e,i,s){Mt(Bu,i._currentValue),i._currentValue=s}function aa(e){e._currentValue=Bu.current,yt(Bu)}function Iu(e,i,s){for(;e!==null;){var l=e.alternate;if((e.childLanes&i)!==i?(e.childLanes|=i,l!==null&&(l.childLanes|=i)):l!==null&&(l.childLanes&i)!==i&&(l.childLanes|=i),e===s)break;e=e.return}}function Fu(e,i,s,l){var f=e.child;for(f!==null&&(f.return=e);f!==null;){var d=f.dependencies;if(d!==null){var E=f.child;d=d.firstContext;t:for(;d!==null;){var w=d;d=f;for(var G=0;G<i.length;G++)if(w.context===i[G]){d.lanes|=s,w=d.alternate,w!==null&&(w.lanes|=s),Iu(d.return,s,e),l||(E=null);break t}d=w.next}}else if(f.tag===18){if(E=f.return,E===null)throw Error(a(341));E.lanes|=s,d=E.alternate,d!==null&&(d.lanes|=s),Iu(E,s,e),E=null}else E=f.child;if(E!==null)E.return=f;else for(E=f;E!==null;){if(E===e){E=null;break}if(f=E.sibling,f!==null){f.return=E.return,E=f;break}E=E.return}f=E}}function lo(e,i,s,l){e=null;for(var f=i,d=!1;f!==null;){if(!d){if((f.flags&524288)!==0)d=!0;else if((f.flags&262144)!==0)break}if(f.tag===10){var E=f.alternate;if(E===null)throw Error(a(387));if(E=E.memoizedProps,E!==null){var w=f.type;ii(f.pendingProps.value,E.value)||(e!==null?e.push(w):e=[w])}}else if(f===Et.current){if(E=f.alternate,E===null)throw Error(a(387));E.memoizedState.memoizedState!==f.memoizedState.memoizedState&&(e!==null?e.push(Io):e=[Io])}f=f.return}e!==null&&Fu(i,e,s,l),i.flags|=262144}function Cl(e){for(e=e.firstContext;e!==null;){if(!ii(e.context._currentValue,e.memoizedValue))return!0;e=e.next}return!1}function ps(e){ds=e,ia=null,e=e.dependencies,e!==null&&(e.firstContext=null)}function zn(e){return fm(ds,e)}function Dl(e,i){return ds===null&&ps(e),fm(e,i)}function fm(e,i){var s=i._currentValue;if(i={context:i,memoizedValue:s,next:null},ia===null){if(e===null)throw Error(a(308));ia=i,e.dependencies={lanes:0,firstContext:i},e.flags|=524288}else ia=ia.next=i;return s}var K1=typeof AbortController<"u"?AbortController:function(){var e=[],i=this.signal={aborted:!1,addEventListener:function(s,l){e.push(l)}};this.abort=function(){i.aborted=!0,e.forEach(function(s){return s()})}},Q1=r.unstable_scheduleCallback,J1=r.unstable_NormalPriority,vn={$$typeof:D,Consumer:null,Provider:null,_currentValue:null,_currentValue2:null,_threadCount:0};function Hu(){return{controller:new K1,data:new Map,refCount:0}}function co(e){e.refCount--,e.refCount===0&&Q1(J1,function(){e.controller.abort()})}var uo=null,ku=0,Ks=0,Qs=null;function $1(e,i){if(uo===null){var s=uo=[];ku=0,Ks=Xf(),Qs={status:"pending",value:void 0,then:function(l){s.push(l)}}}return ku++,i.then(hm,hm),i}function hm(){if(--ku===0&&uo!==null){Qs!==null&&(Qs.status="fulfilled");var e=uo;uo=null,Ks=0,Qs=null;for(var i=0;i<e.length;i++)(0,e[i])()}}function tx(e,i){var s=[],l={status:"pending",value:null,reason:null,then:function(f){s.push(f)}};return e.then(function(){l.status="fulfilled",l.value=i;for(var f=0;f<s.length;f++)(0,s[f])(i)},function(f){for(l.status="rejected",l.reason=f,f=0;f<s.length;f++)(0,s[f])(void 0)}),l}var dm=H.S;H.S=function(e,i){typeof i=="object"&&i!==null&&typeof i.then=="function"&&$1(e,i),dm!==null&&dm(e,i)};var ms=nt(null);function Gu(){var e=ms.current;return e!==null?e:We.pooledCache}function Ul(e,i){i===null?Mt(ms,ms.current):Mt(ms,i.pool)}function pm(){var e=Gu();return e===null?null:{parent:vn._currentValue,pool:e}}var fo=Error(a(460)),mm=Error(a(474)),Nl=Error(a(542)),Vu={then:function(){}};function gm(e){return e=e.status,e==="fulfilled"||e==="rejected"}function Ll(){}function vm(e,i,s){switch(s=e[s],s===void 0?e.push(i):s!==i&&(i.then(Ll,Ll),i=s),i.status){case"fulfilled":return i.value;case"rejected":throw e=i.reason,xm(e),e;default:if(typeof i.status=="string")i.then(Ll,Ll);else{if(e=We,e!==null&&100<e.shellSuspendCounter)throw Error(a(482));e=i,e.status="pending",e.then(function(l){if(i.status==="pending"){var f=i;f.status="fulfilled",f.value=l}},function(l){if(i.status==="pending"){var f=i;f.status="rejected",f.reason=l}})}switch(i.status){case"fulfilled":return i.value;case"rejected":throw e=i.reason,xm(e),e}throw ho=i,fo}}var ho=null;function _m(){if(ho===null)throw Error(a(459));var e=ho;return ho=null,e}function xm(e){if(e===fo||e===Nl)throw Error(a(483))}var ba=!1;function Xu(e){e.updateQueue={baseState:e.memoizedState,firstBaseUpdate:null,lastBaseUpdate:null,shared:{pending:null,lanes:0,hiddenCallbacks:null},callbacks:null}}function ju(e,i){e=e.updateQueue,i.updateQueue===e&&(i.updateQueue={baseState:e.baseState,firstBaseUpdate:e.firstBaseUpdate,lastBaseUpdate:e.lastBaseUpdate,shared:e.shared,callbacks:null})}function Ta(e){return{lane:e,tag:0,payload:null,callback:null,next:null}}function Aa(e,i,s){var l=e.updateQueue;if(l===null)return null;if(l=l.shared,(Oe&2)!==0){var f=l.pending;return f===null?i.next=i:(i.next=f.next,f.next=i),l.pending=i,i=Tl(e),sm(e,null,s),i}return bl(e,l,i,s),Tl(e)}function po(e,i,s){if(i=i.updateQueue,i!==null&&(i=i.shared,(s&4194048)!==0)){var l=i.lanes;l&=e.pendingLanes,s|=l,i.lanes=s,Vt(e,s)}}function Wu(e,i){var s=e.updateQueue,l=e.alternate;if(l!==null&&(l=l.updateQueue,s===l)){var f=null,d=null;if(s=s.firstBaseUpdate,s!==null){do{var E={lane:s.lane,tag:s.tag,payload:s.payload,callback:null,next:null};d===null?f=d=E:d=d.next=E,s=s.next}while(s!==null);d===null?f=d=i:d=d.next=i}else f=d=i;s={baseState:l.baseState,firstBaseUpdate:f,lastBaseUpdate:d,shared:l.shared,callbacks:l.callbacks},e.updateQueue=s;return}e=s.lastBaseUpdate,e===null?s.firstBaseUpdate=i:e.next=i,s.lastBaseUpdate=i}var qu=!1;function mo(){if(qu){var e=Qs;if(e!==null)throw e}}function go(e,i,s,l){qu=!1;var f=e.updateQueue;ba=!1;var d=f.firstBaseUpdate,E=f.lastBaseUpdate,w=f.shared.pending;if(w!==null){f.shared.pending=null;var G=w,$=G.next;G.next=null,E===null?d=$:E.next=$,E=G;var pt=e.alternate;pt!==null&&(pt=pt.updateQueue,w=pt.lastBaseUpdate,w!==E&&(w===null?pt.firstBaseUpdate=$:w.next=$,pt.lastBaseUpdate=G))}if(d!==null){var vt=f.baseState;E=0,pt=$=G=null,w=d;do{var at=w.lane&-536870913,rt=at!==w.lane;if(rt?(be&at)===at:(l&at)===at){at!==0&&at===Ks&&(qu=!0),pt!==null&&(pt=pt.next={lane:0,tag:w.tag,payload:w.payload,callback:null,next:null});t:{var ae=e,ee=w;at=i;var Fe=s;switch(ee.tag){case 1:if(ae=ee.payload,typeof ae=="function"){vt=ae.call(Fe,vt,at);break t}vt=ae;break t;case 3:ae.flags=ae.flags&-65537|128;case 0:if(ae=ee.payload,at=typeof ae=="function"?ae.call(Fe,vt,at):ae,at==null)break t;vt=g({},vt,at);break t;case 2:ba=!0}}at=w.callback,at!==null&&(e.flags|=64,rt&&(e.flags|=8192),rt=f.callbacks,rt===null?f.callbacks=[at]:rt.push(at))}else rt={lane:at,tag:w.tag,payload:w.payload,callback:w.callback,next:null},pt===null?($=pt=rt,G=vt):pt=pt.next=rt,E|=at;if(w=w.next,w===null){if(w=f.shared.pending,w===null)break;rt=w,w=rt.next,rt.next=null,f.lastBaseUpdate=rt,f.shared.pending=null}}while(!0);pt===null&&(G=vt),f.baseState=G,f.firstBaseUpdate=$,f.lastBaseUpdate=pt,d===null&&(f.shared.lanes=0),Oa|=E,e.lanes=E,e.memoizedState=vt}}function ym(e,i){if(typeof e!="function")throw Error(a(191,e));e.call(i)}function Sm(e,i){var s=e.callbacks;if(s!==null)for(e.callbacks=null,e=0;e<s.length;e++)ym(s[e],i)}var Js=nt(null),Ol=nt(0);function Mm(e,i){e=fa,Mt(Ol,e),Mt(Js,i),fa=e|i.baseLanes}function Yu(){Mt(Ol,fa),Mt(Js,Js.current)}function Zu(){fa=Ol.current,yt(Js),yt(Ol)}var Ra=0,me=null,Be=null,fn=null,Pl=!1,$s=!1,gs=!1,zl=0,vo=0,tr=null,ex=0;function ln(){throw Error(a(321))}function Ku(e,i){if(i===null)return!1;for(var s=0;s<i.length&&s<e.length;s++)if(!ii(e[s],i[s]))return!1;return!0}function Qu(e,i,s,l,f,d){return Ra=d,me=i,i.memoizedState=null,i.updateQueue=null,i.lanes=0,H.H=e===null||e.memoizedState===null?s0:r0,gs=!1,d=s(l,f),gs=!1,$s&&(d=bm(i,s,l,f)),Em(e),d}function Em(e){H.H=Gl;var i=Be!==null&&Be.next!==null;if(Ra=0,fn=Be=me=null,Pl=!1,vo=0,tr=null,i)throw Error(a(300));e===null||bn||(e=e.dependencies,e!==null&&Cl(e)&&(bn=!0))}function bm(e,i,s,l){me=e;var f=0;do{if($s&&(tr=null),vo=0,$s=!1,25<=f)throw Error(a(301));if(f+=1,fn=Be=null,e.updateQueue!=null){var d=e.updateQueue;d.lastEffect=null,d.events=null,d.stores=null,d.memoCache!=null&&(d.memoCache.index=0)}H.H=lx,d=i(s,l)}while($s);return d}function nx(){var e=H.H,i=e.useState()[0];return i=typeof i.then=="function"?_o(i):i,e=e.useState()[0],(Be!==null?Be.memoizedState:null)!==e&&(me.flags|=1024),i}function Ju(){var e=zl!==0;return zl=0,e}function $u(e,i,s){i.updateQueue=e.updateQueue,i.flags&=-2053,e.lanes&=~s}function tf(e){if(Pl){for(e=e.memoizedState;e!==null;){var i=e.queue;i!==null&&(i.pending=null),e=e.next}Pl=!1}Ra=0,fn=Be=me=null,$s=!1,vo=zl=0,tr=null}function Qn(){var e={memoizedState:null,baseState:null,baseQueue:null,queue:null,next:null};return fn===null?me.memoizedState=fn=e:fn=fn.next=e,fn}function hn(){if(Be===null){var e=me.alternate;e=e!==null?e.memoizedState:null}else e=Be.next;var i=fn===null?me.memoizedState:fn.next;if(i!==null)fn=i,Be=e;else{if(e===null)throw me.alternate===null?Error(a(467)):Error(a(310));Be=e,e={memoizedState:Be.memoizedState,baseState:Be.baseState,baseQueue:Be.baseQueue,queue:Be.queue,next:null},fn===null?me.memoizedState=fn=e:fn=fn.next=e}return fn}function ef(){return{lastEffect:null,events:null,stores:null,memoCache:null}}function _o(e){var i=vo;return vo+=1,tr===null&&(tr=[]),e=vm(tr,e,i),i=me,(fn===null?i.memoizedState:fn.next)===null&&(i=i.alternate,H.H=i===null||i.memoizedState===null?s0:r0),e}function Bl(e){if(e!==null&&typeof e=="object"){if(typeof e.then=="function")return _o(e);if(e.$$typeof===D)return zn(e)}throw Error(a(438,String(e)))}function nf(e){var i=null,s=me.updateQueue;if(s!==null&&(i=s.memoCache),i==null){var l=me.alternate;l!==null&&(l=l.updateQueue,l!==null&&(l=l.memoCache,l!=null&&(i={data:l.data.map(function(f){return f.slice()}),index:0})))}if(i==null&&(i={data:[],index:0}),s===null&&(s=ef(),me.updateQueue=s),s.memoCache=i,s=i.data[i.index],s===void 0)for(s=i.data[i.index]=Array(e),l=0;l<e;l++)s[l]=N;return i.index++,s}function sa(e,i){return typeof i=="function"?i(e):i}function Il(e){var i=hn();return af(i,Be,e)}function af(e,i,s){var l=e.queue;if(l===null)throw Error(a(311));l.lastRenderedReducer=s;var f=e.baseQueue,d=l.pending;if(d!==null){if(f!==null){var E=f.next;f.next=d.next,d.next=E}i.baseQueue=f=d,l.pending=null}if(d=e.baseState,f===null)e.memoizedState=d;else{i=f.next;var w=E=null,G=null,$=i,pt=!1;do{var vt=$.lane&-536870913;if(vt!==$.lane?(be&vt)===vt:(Ra&vt)===vt){var at=$.revertLane;if(at===0)G!==null&&(G=G.next={lane:0,revertLane:0,action:$.action,hasEagerState:$.hasEagerState,eagerState:$.eagerState,next:null}),vt===Ks&&(pt=!0);else if((Ra&at)===at){$=$.next,at===Ks&&(pt=!0);continue}else vt={lane:0,revertLane:$.revertLane,action:$.action,hasEagerState:$.hasEagerState,eagerState:$.eagerState,next:null},G===null?(w=G=vt,E=d):G=G.next=vt,me.lanes|=at,Oa|=at;vt=$.action,gs&&s(d,vt),d=$.hasEagerState?$.eagerState:s(d,vt)}else at={lane:vt,revertLane:$.revertLane,action:$.action,hasEagerState:$.hasEagerState,eagerState:$.eagerState,next:null},G===null?(w=G=at,E=d):G=G.next=at,me.lanes|=vt,Oa|=vt;$=$.next}while($!==null&&$!==i);if(G===null?E=d:G.next=w,!ii(d,e.memoizedState)&&(bn=!0,pt&&(s=Qs,s!==null)))throw s;e.memoizedState=d,e.baseState=E,e.baseQueue=G,l.lastRenderedState=d}return f===null&&(l.lanes=0),[e.memoizedState,l.dispatch]}function sf(e){var i=hn(),s=i.queue;if(s===null)throw Error(a(311));s.lastRenderedReducer=e;var l=s.dispatch,f=s.pending,d=i.memoizedState;if(f!==null){s.pending=null;var E=f=f.next;do d=e(d,E.action),E=E.next;while(E!==f);ii(d,i.memoizedState)||(bn=!0),i.memoizedState=d,i.baseQueue===null&&(i.baseState=d),s.lastRenderedState=d}return[d,l]}function Tm(e,i,s){var l=me,f=hn(),d=Ue;if(d){if(s===void 0)throw Error(a(407));s=s()}else s=i();var E=!ii((Be||f).memoizedState,s);E&&(f.memoizedState=s,bn=!0),f=f.queue;var w=wm.bind(null,l,f,e);if(xo(2048,8,w,[e]),f.getSnapshot!==i||E||fn!==null&&fn.memoizedState.tag&1){if(l.flags|=2048,er(9,Fl(),Rm.bind(null,l,f,s,i),null),We===null)throw Error(a(349));d||(Ra&124)!==0||Am(l,i,s)}return s}function Am(e,i,s){e.flags|=16384,e={getSnapshot:i,value:s},i=me.updateQueue,i===null?(i=ef(),me.updateQueue=i,i.stores=[e]):(s=i.stores,s===null?i.stores=[e]:s.push(e))}function Rm(e,i,s,l){i.value=s,i.getSnapshot=l,Cm(i)&&Dm(e)}function wm(e,i,s){return s(function(){Cm(i)&&Dm(e)})}function Cm(e){var i=e.getSnapshot;e=e.value;try{var s=i();return!ii(e,s)}catch{return!0}}function Dm(e){var i=Ws(e,2);i!==null&&ci(i,e,2)}function rf(e){var i=Qn();if(typeof e=="function"){var s=e;if(e=s(),gs){ut(!0);try{s()}finally{ut(!1)}}}return i.memoizedState=i.baseState=e,i.queue={pending:null,lanes:0,dispatch:null,lastRenderedReducer:sa,lastRenderedState:e},i}function Um(e,i,s,l){return e.baseState=s,af(e,Be,typeof l=="function"?l:sa)}function ix(e,i,s,l,f){if(kl(e))throw Error(a(485));if(e=i.action,e!==null){var d={payload:f,action:e,next:null,isTransition:!0,status:"pending",value:null,reason:null,listeners:[],then:function(E){d.listeners.push(E)}};H.T!==null?s(!0):d.isTransition=!1,l(d),s=i.pending,s===null?(d.next=i.pending=d,Nm(i,d)):(d.next=s.next,i.pending=s.next=d)}}function Nm(e,i){var s=i.action,l=i.payload,f=e.state;if(i.isTransition){var d=H.T,E={};H.T=E;try{var w=s(f,l),G=H.S;G!==null&&G(E,w),Lm(e,i,w)}catch($){of(e,i,$)}finally{H.T=d}}else try{d=s(f,l),Lm(e,i,d)}catch($){of(e,i,$)}}function Lm(e,i,s){s!==null&&typeof s=="object"&&typeof s.then=="function"?s.then(function(l){Om(e,i,l)},function(l){return of(e,i,l)}):Om(e,i,s)}function Om(e,i,s){i.status="fulfilled",i.value=s,Pm(i),e.state=s,i=e.pending,i!==null&&(s=i.next,s===i?e.pending=null:(s=s.next,i.next=s,Nm(e,s)))}function of(e,i,s){var l=e.pending;if(e.pending=null,l!==null){l=l.next;do i.status="rejected",i.reason=s,Pm(i),i=i.next;while(i!==l)}e.action=null}function Pm(e){e=e.listeners;for(var i=0;i<e.length;i++)(0,e[i])()}function zm(e,i){return i}function Bm(e,i){if(Ue){var s=We.formState;if(s!==null){t:{var l=me;if(Ue){if(sn){e:{for(var f=sn,d=ki;f.nodeType!==8;){if(!d){f=null;break e}if(f=Di(f.nextSibling),f===null){f=null;break e}}d=f.data,f=d==="F!"||d==="F"?f:null}if(f){sn=Di(f.nextSibling),l=f.data==="F!";break t}}hs(l)}l=!1}l&&(i=s[0])}}return s=Qn(),s.memoizedState=s.baseState=i,l={pending:null,lanes:0,dispatch:null,lastRenderedReducer:zm,lastRenderedState:i},s.queue=l,s=n0.bind(null,me,l),l.dispatch=s,l=rf(!1),d=hf.bind(null,me,!1,l.queue),l=Qn(),f={state:i,dispatch:null,action:e,pending:null},l.queue=f,s=ix.bind(null,me,f,d,s),f.dispatch=s,l.memoizedState=e,[i,s,!1]}function Im(e){var i=hn();return Fm(i,Be,e)}function Fm(e,i,s){if(i=af(e,i,zm)[0],e=Il(sa)[0],typeof i=="object"&&i!==null&&typeof i.then=="function")try{var l=_o(i)}catch(E){throw E===fo?Nl:E}else l=i;i=hn();var f=i.queue,d=f.dispatch;return s!==i.memoizedState&&(me.flags|=2048,er(9,Fl(),ax.bind(null,f,s),null)),[l,d,e]}function ax(e,i){e.action=i}function Hm(e){var i=hn(),s=Be;if(s!==null)return Fm(i,s,e);hn(),i=i.memoizedState,s=hn();var l=s.queue.dispatch;return s.memoizedState=e,[i,l,!1]}function er(e,i,s,l){return e={tag:e,create:s,deps:l,inst:i,next:null},i=me.updateQueue,i===null&&(i=ef(),me.updateQueue=i),s=i.lastEffect,s===null?i.lastEffect=e.next=e:(l=s.next,s.next=e,e.next=l,i.lastEffect=e),e}function Fl(){return{destroy:void 0,resource:void 0}}function km(){return hn().memoizedState}function Hl(e,i,s,l){var f=Qn();l=l===void 0?null:l,me.flags|=e,f.memoizedState=er(1|i,Fl(),s,l)}function xo(e,i,s,l){var f=hn();l=l===void 0?null:l;var d=f.memoizedState.inst;Be!==null&&l!==null&&Ku(l,Be.memoizedState.deps)?f.memoizedState=er(i,d,s,l):(me.flags|=e,f.memoizedState=er(1|i,d,s,l))}function Gm(e,i){Hl(8390656,8,e,i)}function Vm(e,i){xo(2048,8,e,i)}function Xm(e,i){return xo(4,2,e,i)}function jm(e,i){return xo(4,4,e,i)}function Wm(e,i){if(typeof i=="function"){e=e();var s=i(e);return function(){typeof s=="function"?s():i(null)}}if(i!=null)return e=e(),i.current=e,function(){i.current=null}}function qm(e,i,s){s=s!=null?s.concat([e]):null,xo(4,4,Wm.bind(null,i,e),s)}function lf(){}function Ym(e,i){var s=hn();i=i===void 0?null:i;var l=s.memoizedState;return i!==null&&Ku(i,l[1])?l[0]:(s.memoizedState=[e,i],e)}function Zm(e,i){var s=hn();i=i===void 0?null:i;var l=s.memoizedState;if(i!==null&&Ku(i,l[1]))return l[0];if(l=e(),gs){ut(!0);try{e()}finally{ut(!1)}}return s.memoizedState=[l,i],l}function cf(e,i,s){return s===void 0||(Ra&1073741824)!==0?e.memoizedState=i:(e.memoizedState=s,e=J0(),me.lanes|=e,Oa|=e,s)}function Km(e,i,s,l){return ii(s,i)?s:Js.current!==null?(e=cf(e,s,l),ii(e,i)||(bn=!0),e):(Ra&42)===0?(bn=!0,e.memoizedState=s):(e=J0(),me.lanes|=e,Oa|=e,i)}function Qm(e,i,s,l,f){var d=K.p;K.p=d!==0&&8>d?d:8;var E=H.T,w={};H.T=w,hf(e,!1,i,s);try{var G=f(),$=H.S;if($!==null&&$(w,G),G!==null&&typeof G=="object"&&typeof G.then=="function"){var pt=tx(G,l);yo(e,i,pt,li(e))}else yo(e,i,l,li(e))}catch(vt){yo(e,i,{then:function(){},status:"rejected",reason:vt},li())}finally{K.p=d,H.T=E}}function sx(){}function uf(e,i,s,l){if(e.tag!==5)throw Error(a(476));var f=Jm(e).queue;Qm(e,f,i,Y,s===null?sx:function(){return $m(e),s(l)})}function Jm(e){var i=e.memoizedState;if(i!==null)return i;i={memoizedState:Y,baseState:Y,baseQueue:null,queue:{pending:null,lanes:0,dispatch:null,lastRenderedReducer:sa,lastRenderedState:Y},next:null};var s={};return i.next={memoizedState:s,baseState:s,baseQueue:null,queue:{pending:null,lanes:0,dispatch:null,lastRenderedReducer:sa,lastRenderedState:s},next:null},e.memoizedState=i,e=e.alternate,e!==null&&(e.memoizedState=i),i}function $m(e){var i=Jm(e).next.queue;yo(e,i,{},li())}function ff(){return zn(Io)}function t0(){return hn().memoizedState}function e0(){return hn().memoizedState}function rx(e){for(var i=e.return;i!==null;){switch(i.tag){case 24:case 3:var s=li();e=Ta(s);var l=Aa(i,e,s);l!==null&&(ci(l,i,s),po(l,i,s)),i={cache:Hu()},e.payload=i;return}i=i.return}}function ox(e,i,s){var l=li();s={lane:l,revertLane:0,action:s,hasEagerState:!1,eagerState:null,next:null},kl(e)?i0(i,s):(s=Du(e,i,s,l),s!==null&&(ci(s,e,l),a0(s,i,l)))}function n0(e,i,s){var l=li();yo(e,i,s,l)}function yo(e,i,s,l){var f={lane:l,revertLane:0,action:s,hasEagerState:!1,eagerState:null,next:null};if(kl(e))i0(i,f);else{var d=e.alternate;if(e.lanes===0&&(d===null||d.lanes===0)&&(d=i.lastRenderedReducer,d!==null))try{var E=i.lastRenderedState,w=d(E,s);if(f.hasEagerState=!0,f.eagerState=w,ii(w,E))return bl(e,i,f,0),We===null&&El(),!1}catch{}finally{}if(s=Du(e,i,f,l),s!==null)return ci(s,e,l),a0(s,i,l),!0}return!1}function hf(e,i,s,l){if(l={lane:2,revertLane:Xf(),action:l,hasEagerState:!1,eagerState:null,next:null},kl(e)){if(i)throw Error(a(479))}else i=Du(e,s,l,2),i!==null&&ci(i,e,2)}function kl(e){var i=e.alternate;return e===me||i!==null&&i===me}function i0(e,i){$s=Pl=!0;var s=e.pending;s===null?i.next=i:(i.next=s.next,s.next=i),e.pending=i}function a0(e,i,s){if((s&4194048)!==0){var l=i.lanes;l&=e.pendingLanes,s|=l,i.lanes=s,Vt(e,s)}}var Gl={readContext:zn,use:Bl,useCallback:ln,useContext:ln,useEffect:ln,useImperativeHandle:ln,useLayoutEffect:ln,useInsertionEffect:ln,useMemo:ln,useReducer:ln,useRef:ln,useState:ln,useDebugValue:ln,useDeferredValue:ln,useTransition:ln,useSyncExternalStore:ln,useId:ln,useHostTransitionStatus:ln,useFormState:ln,useActionState:ln,useOptimistic:ln,useMemoCache:ln,useCacheRefresh:ln},s0={readContext:zn,use:Bl,useCallback:function(e,i){return Qn().memoizedState=[e,i===void 0?null:i],e},useContext:zn,useEffect:Gm,useImperativeHandle:function(e,i,s){s=s!=null?s.concat([e]):null,Hl(4194308,4,Wm.bind(null,i,e),s)},useLayoutEffect:function(e,i){return Hl(4194308,4,e,i)},useInsertionEffect:function(e,i){Hl(4,2,e,i)},useMemo:function(e,i){var s=Qn();i=i===void 0?null:i;var l=e();if(gs){ut(!0);try{e()}finally{ut(!1)}}return s.memoizedState=[l,i],l},useReducer:function(e,i,s){var l=Qn();if(s!==void 0){var f=s(i);if(gs){ut(!0);try{s(i)}finally{ut(!1)}}}else f=i;return l.memoizedState=l.baseState=f,e={pending:null,lanes:0,dispatch:null,lastRenderedReducer:e,lastRenderedState:f},l.queue=e,e=e.dispatch=ox.bind(null,me,e),[l.memoizedState,e]},useRef:function(e){var i=Qn();return e={current:e},i.memoizedState=e},useState:function(e){e=rf(e);var i=e.queue,s=n0.bind(null,me,i);return i.dispatch=s,[e.memoizedState,s]},useDebugValue:lf,useDeferredValue:function(e,i){var s=Qn();return cf(s,e,i)},useTransition:function(){var e=rf(!1);return e=Qm.bind(null,me,e.queue,!0,!1),Qn().memoizedState=e,[!1,e]},useSyncExternalStore:function(e,i,s){var l=me,f=Qn();if(Ue){if(s===void 0)throw Error(a(407));s=s()}else{if(s=i(),We===null)throw Error(a(349));(be&124)!==0||Am(l,i,s)}f.memoizedState=s;var d={value:s,getSnapshot:i};return f.queue=d,Gm(wm.bind(null,l,d,e),[e]),l.flags|=2048,er(9,Fl(),Rm.bind(null,l,d,s,i),null),s},useId:function(){var e=Qn(),i=We.identifierPrefix;if(Ue){var s=na,l=ea;s=(l&~(1<<32-Bt(l)-1)).toString(32)+s,i="«"+i+"R"+s,s=zl++,0<s&&(i+="H"+s.toString(32)),i+="»"}else s=ex++,i="«"+i+"r"+s.toString(32)+"»";return e.memoizedState=i},useHostTransitionStatus:ff,useFormState:Bm,useActionState:Bm,useOptimistic:function(e){var i=Qn();i.memoizedState=i.baseState=e;var s={pending:null,lanes:0,dispatch:null,lastRenderedReducer:null,lastRenderedState:null};return i.queue=s,i=hf.bind(null,me,!0,s),s.dispatch=i,[e,i]},useMemoCache:nf,useCacheRefresh:function(){return Qn().memoizedState=rx.bind(null,me)}},r0={readContext:zn,use:Bl,useCallback:Ym,useContext:zn,useEffect:Vm,useImperativeHandle:qm,useInsertionEffect:Xm,useLayoutEffect:jm,useMemo:Zm,useReducer:Il,useRef:km,useState:function(){return Il(sa)},useDebugValue:lf,useDeferredValue:function(e,i){var s=hn();return Km(s,Be.memoizedState,e,i)},useTransition:function(){var e=Il(sa)[0],i=hn().memoizedState;return[typeof e=="boolean"?e:_o(e),i]},useSyncExternalStore:Tm,useId:t0,useHostTransitionStatus:ff,useFormState:Im,useActionState:Im,useOptimistic:function(e,i){var s=hn();return Um(s,Be,e,i)},useMemoCache:nf,useCacheRefresh:e0},lx={readContext:zn,use:Bl,useCallback:Ym,useContext:zn,useEffect:Vm,useImperativeHandle:qm,useInsertionEffect:Xm,useLayoutEffect:jm,useMemo:Zm,useReducer:sf,useRef:km,useState:function(){return sf(sa)},useDebugValue:lf,useDeferredValue:function(e,i){var s=hn();return Be===null?cf(s,e,i):Km(s,Be.memoizedState,e,i)},useTransition:function(){var e=sf(sa)[0],i=hn().memoizedState;return[typeof e=="boolean"?e:_o(e),i]},useSyncExternalStore:Tm,useId:t0,useHostTransitionStatus:ff,useFormState:Hm,useActionState:Hm,useOptimistic:function(e,i){var s=hn();return Be!==null?Um(s,Be,e,i):(s.baseState=e,[e,s.queue.dispatch])},useMemoCache:nf,useCacheRefresh:e0},nr=null,So=0;function Vl(e){var i=So;return So+=1,nr===null&&(nr=[]),vm(nr,e,i)}function Mo(e,i){i=i.props.ref,e.ref=i!==void 0?i:null}function Xl(e,i){throw i.$$typeof===v?Error(a(525)):(e=Object.prototype.toString.call(i),Error(a(31,e==="[object Object]"?"object with keys {"+Object.keys(i).join(", ")+"}":e)))}function o0(e){var i=e._init;return i(e._payload)}function l0(e){function i(q,X){if(e){var J=q.deletions;J===null?(q.deletions=[X],q.flags|=16):J.push(X)}}function s(q,X){if(!e)return null;for(;X!==null;)i(q,X),X=X.sibling;return null}function l(q){for(var X=new Map;q!==null;)q.key!==null?X.set(q.key,q):X.set(q.index,q),q=q.sibling;return X}function f(q,X){return q=ta(q,X),q.index=0,q.sibling=null,q}function d(q,X,J){return q.index=J,e?(J=q.alternate,J!==null?(J=J.index,J<X?(q.flags|=67108866,X):J):(q.flags|=67108866,X)):(q.flags|=1048576,X)}function E(q){return e&&q.alternate===null&&(q.flags|=67108866),q}function w(q,X,J,gt){return X===null||X.tag!==6?(X=Nu(J,q.mode,gt),X.return=q,X):(X=f(X,J),X.return=q,X)}function G(q,X,J,gt){var Gt=J.type;return Gt===b?pt(q,X,J.props.children,gt,J.key):X!==null&&(X.elementType===Gt||typeof Gt=="object"&&Gt!==null&&Gt.$$typeof===k&&o0(Gt)===X.type)?(X=f(X,J.props),Mo(X,J),X.return=q,X):(X=Al(J.type,J.key,J.props,null,q.mode,gt),Mo(X,J),X.return=q,X)}function $(q,X,J,gt){return X===null||X.tag!==4||X.stateNode.containerInfo!==J.containerInfo||X.stateNode.implementation!==J.implementation?(X=Lu(J,q.mode,gt),X.return=q,X):(X=f(X,J.children||[]),X.return=q,X)}function pt(q,X,J,gt,Gt){return X===null||X.tag!==7?(X=ls(J,q.mode,gt,Gt),X.return=q,X):(X=f(X,J),X.return=q,X)}function vt(q,X,J){if(typeof X=="string"&&X!==""||typeof X=="number"||typeof X=="bigint")return X=Nu(""+X,q.mode,J),X.return=q,X;if(typeof X=="object"&&X!==null){switch(X.$$typeof){case _:return J=Al(X.type,X.key,X.props,null,q.mode,J),Mo(J,X),J.return=q,J;case y:return X=Lu(X,q.mode,J),X.return=q,X;case k:var gt=X._init;return X=gt(X._payload),vt(q,X,J)}if(ht(X)||et(X))return X=ls(X,q.mode,J,null),X.return=q,X;if(typeof X.then=="function")return vt(q,Vl(X),J);if(X.$$typeof===D)return vt(q,Dl(q,X),J);Xl(q,X)}return null}function at(q,X,J,gt){var Gt=X!==null?X.key:null;if(typeof J=="string"&&J!==""||typeof J=="number"||typeof J=="bigint")return Gt!==null?null:w(q,X,""+J,gt);if(typeof J=="object"&&J!==null){switch(J.$$typeof){case _:return J.key===Gt?G(q,X,J,gt):null;case y:return J.key===Gt?$(q,X,J,gt):null;case k:return Gt=J._init,J=Gt(J._payload),at(q,X,J,gt)}if(ht(J)||et(J))return Gt!==null?null:pt(q,X,J,gt,null);if(typeof J.then=="function")return at(q,X,Vl(J),gt);if(J.$$typeof===D)return at(q,X,Dl(q,J),gt);Xl(q,J)}return null}function rt(q,X,J,gt,Gt){if(typeof gt=="string"&&gt!==""||typeof gt=="number"||typeof gt=="bigint")return q=q.get(J)||null,w(X,q,""+gt,Gt);if(typeof gt=="object"&&gt!==null){switch(gt.$$typeof){case _:return q=q.get(gt.key===null?J:gt.key)||null,G(X,q,gt,Gt);case y:return q=q.get(gt.key===null?J:gt.key)||null,$(X,q,gt,Gt);case k:var ge=gt._init;return gt=ge(gt._payload),rt(q,X,J,gt,Gt)}if(ht(gt)||et(gt))return q=q.get(J)||null,pt(X,q,gt,Gt,null);if(typeof gt.then=="function")return rt(q,X,J,Vl(gt),Gt);if(gt.$$typeof===D)return rt(q,X,J,Dl(X,gt),Gt);Xl(X,gt)}return null}function ae(q,X,J,gt){for(var Gt=null,ge=null,Kt=X,ie=X=0,An=null;Kt!==null&&ie<J.length;ie++){Kt.index>ie?(An=Kt,Kt=null):An=Kt.sibling;var Ce=at(q,Kt,J[ie],gt);if(Ce===null){Kt===null&&(Kt=An);break}e&&Kt&&Ce.alternate===null&&i(q,Kt),X=d(Ce,X,ie),ge===null?Gt=Ce:ge.sibling=Ce,ge=Ce,Kt=An}if(ie===J.length)return s(q,Kt),Ue&&us(q,ie),Gt;if(Kt===null){for(;ie<J.length;ie++)Kt=vt(q,J[ie],gt),Kt!==null&&(X=d(Kt,X,ie),ge===null?Gt=Kt:ge.sibling=Kt,ge=Kt);return Ue&&us(q,ie),Gt}for(Kt=l(Kt);ie<J.length;ie++)An=rt(Kt,q,ie,J[ie],gt),An!==null&&(e&&An.alternate!==null&&Kt.delete(An.key===null?ie:An.key),X=d(An,X,ie),ge===null?Gt=An:ge.sibling=An,ge=An);return e&&Kt.forEach(function(Va){return i(q,Va)}),Ue&&us(q,ie),Gt}function ee(q,X,J,gt){if(J==null)throw Error(a(151));for(var Gt=null,ge=null,Kt=X,ie=X=0,An=null,Ce=J.next();Kt!==null&&!Ce.done;ie++,Ce=J.next()){Kt.index>ie?(An=Kt,Kt=null):An=Kt.sibling;var Va=at(q,Kt,Ce.value,gt);if(Va===null){Kt===null&&(Kt=An);break}e&&Kt&&Va.alternate===null&&i(q,Kt),X=d(Va,X,ie),ge===null?Gt=Va:ge.sibling=Va,ge=Va,Kt=An}if(Ce.done)return s(q,Kt),Ue&&us(q,ie),Gt;if(Kt===null){for(;!Ce.done;ie++,Ce=J.next())Ce=vt(q,Ce.value,gt),Ce!==null&&(X=d(Ce,X,ie),ge===null?Gt=Ce:ge.sibling=Ce,ge=Ce);return Ue&&us(q,ie),Gt}for(Kt=l(Kt);!Ce.done;ie++,Ce=J.next())Ce=rt(Kt,q,ie,Ce.value,gt),Ce!==null&&(e&&Ce.alternate!==null&&Kt.delete(Ce.key===null?ie:Ce.key),X=d(Ce,X,ie),ge===null?Gt=Ce:ge.sibling=Ce,ge=Ce);return e&&Kt.forEach(function(cy){return i(q,cy)}),Ue&&us(q,ie),Gt}function Fe(q,X,J,gt){if(typeof J=="object"&&J!==null&&J.type===b&&J.key===null&&(J=J.props.children),typeof J=="object"&&J!==null){switch(J.$$typeof){case _:t:{for(var Gt=J.key;X!==null;){if(X.key===Gt){if(Gt=J.type,Gt===b){if(X.tag===7){s(q,X.sibling),gt=f(X,J.props.children),gt.return=q,q=gt;break t}}else if(X.elementType===Gt||typeof Gt=="object"&&Gt!==null&&Gt.$$typeof===k&&o0(Gt)===X.type){s(q,X.sibling),gt=f(X,J.props),Mo(gt,J),gt.return=q,q=gt;break t}s(q,X);break}else i(q,X);X=X.sibling}J.type===b?(gt=ls(J.props.children,q.mode,gt,J.key),gt.return=q,q=gt):(gt=Al(J.type,J.key,J.props,null,q.mode,gt),Mo(gt,J),gt.return=q,q=gt)}return E(q);case y:t:{for(Gt=J.key;X!==null;){if(X.key===Gt)if(X.tag===4&&X.stateNode.containerInfo===J.containerInfo&&X.stateNode.implementation===J.implementation){s(q,X.sibling),gt=f(X,J.children||[]),gt.return=q,q=gt;break t}else{s(q,X);break}else i(q,X);X=X.sibling}gt=Lu(J,q.mode,gt),gt.return=q,q=gt}return E(q);case k:return Gt=J._init,J=Gt(J._payload),Fe(q,X,J,gt)}if(ht(J))return ae(q,X,J,gt);if(et(J)){if(Gt=et(J),typeof Gt!="function")throw Error(a(150));return J=Gt.call(J),ee(q,X,J,gt)}if(typeof J.then=="function")return Fe(q,X,Vl(J),gt);if(J.$$typeof===D)return Fe(q,X,Dl(q,J),gt);Xl(q,J)}return typeof J=="string"&&J!==""||typeof J=="number"||typeof J=="bigint"?(J=""+J,X!==null&&X.tag===6?(s(q,X.sibling),gt=f(X,J),gt.return=q,q=gt):(s(q,X),gt=Nu(J,q.mode,gt),gt.return=q,q=gt),E(q)):s(q,X)}return function(q,X,J,gt){try{So=0;var Gt=Fe(q,X,J,gt);return nr=null,Gt}catch(Kt){if(Kt===fo||Kt===Nl)throw Kt;var ge=ai(29,Kt,null,q.mode);return ge.lanes=gt,ge.return=q,ge}finally{}}}var ir=l0(!0),c0=l0(!1),yi=nt(null),Gi=null;function wa(e){var i=e.alternate;Mt(_n,_n.current&1),Mt(yi,e),Gi===null&&(i===null||Js.current!==null||i.memoizedState!==null)&&(Gi=e)}function u0(e){if(e.tag===22){if(Mt(_n,_n.current),Mt(yi,e),Gi===null){var i=e.alternate;i!==null&&i.memoizedState!==null&&(Gi=e)}}else Ca()}function Ca(){Mt(_n,_n.current),Mt(yi,yi.current)}function ra(e){yt(yi),Gi===e&&(Gi=null),yt(_n)}var _n=nt(0);function jl(e){for(var i=e;i!==null;){if(i.tag===13){var s=i.memoizedState;if(s!==null&&(s=s.dehydrated,s===null||s.data==="$?"||nh(s)))return i}else if(i.tag===19&&i.memoizedProps.revealOrder!==void 0){if((i.flags&128)!==0)return i}else if(i.child!==null){i.child.return=i,i=i.child;continue}if(i===e)break;for(;i.sibling===null;){if(i.return===null||i.return===e)return null;i=i.return}i.sibling.return=i.return,i=i.sibling}return null}function df(e,i,s,l){i=e.memoizedState,s=s(l,i),s=s==null?i:g({},i,s),e.memoizedState=s,e.lanes===0&&(e.updateQueue.baseState=s)}var pf={enqueueSetState:function(e,i,s){e=e._reactInternals;var l=li(),f=Ta(l);f.payload=i,s!=null&&(f.callback=s),i=Aa(e,f,l),i!==null&&(ci(i,e,l),po(i,e,l))},enqueueReplaceState:function(e,i,s){e=e._reactInternals;var l=li(),f=Ta(l);f.tag=1,f.payload=i,s!=null&&(f.callback=s),i=Aa(e,f,l),i!==null&&(ci(i,e,l),po(i,e,l))},enqueueForceUpdate:function(e,i){e=e._reactInternals;var s=li(),l=Ta(s);l.tag=2,i!=null&&(l.callback=i),i=Aa(e,l,s),i!==null&&(ci(i,e,s),po(i,e,s))}};function f0(e,i,s,l,f,d,E){return e=e.stateNode,typeof e.shouldComponentUpdate=="function"?e.shouldComponentUpdate(l,d,E):i.prototype&&i.prototype.isPureReactComponent?!io(s,l)||!io(f,d):!0}function h0(e,i,s,l){e=i.state,typeof i.componentWillReceiveProps=="function"&&i.componentWillReceiveProps(s,l),typeof i.UNSAFE_componentWillReceiveProps=="function"&&i.UNSAFE_componentWillReceiveProps(s,l),i.state!==e&&pf.enqueueReplaceState(i,i.state,null)}function vs(e,i){var s=i;if("ref"in i){s={};for(var l in i)l!=="ref"&&(s[l]=i[l])}if(e=e.defaultProps){s===i&&(s=g({},s));for(var f in e)s[f]===void 0&&(s[f]=e[f])}return s}var Wl=typeof reportError=="function"?reportError:function(e){if(typeof window=="object"&&typeof window.ErrorEvent=="function"){var i=new window.ErrorEvent("error",{bubbles:!0,cancelable:!0,message:typeof e=="object"&&e!==null&&typeof e.message=="string"?String(e.message):String(e),error:e});if(!window.dispatchEvent(i))return}else if(typeof process=="object"&&typeof process.emit=="function"){process.emit("uncaughtException",e);return}console.error(e)};function d0(e){Wl(e)}function p0(e){console.error(e)}function m0(e){Wl(e)}function ql(e,i){try{var s=e.onUncaughtError;s(i.value,{componentStack:i.stack})}catch(l){setTimeout(function(){throw l})}}function g0(e,i,s){try{var l=e.onCaughtError;l(s.value,{componentStack:s.stack,errorBoundary:i.tag===1?i.stateNode:null})}catch(f){setTimeout(function(){throw f})}}function mf(e,i,s){return s=Ta(s),s.tag=3,s.payload={element:null},s.callback=function(){ql(e,i)},s}function v0(e){return e=Ta(e),e.tag=3,e}function _0(e,i,s,l){var f=s.type.getDerivedStateFromError;if(typeof f=="function"){var d=l.value;e.payload=function(){return f(d)},e.callback=function(){g0(i,s,l)}}var E=s.stateNode;E!==null&&typeof E.componentDidCatch=="function"&&(e.callback=function(){g0(i,s,l),typeof f!="function"&&(Pa===null?Pa=new Set([this]):Pa.add(this));var w=l.stack;this.componentDidCatch(l.value,{componentStack:w!==null?w:""})})}function cx(e,i,s,l,f){if(s.flags|=32768,l!==null&&typeof l=="object"&&typeof l.then=="function"){if(i=s.alternate,i!==null&&lo(i,s,f,!0),s=yi.current,s!==null){switch(s.tag){case 13:return Gi===null?Ff():s.alternate===null&&rn===0&&(rn=3),s.flags&=-257,s.flags|=65536,s.lanes=f,l===Vu?s.flags|=16384:(i=s.updateQueue,i===null?s.updateQueue=new Set([l]):i.add(l),kf(e,l,f)),!1;case 22:return s.flags|=65536,l===Vu?s.flags|=16384:(i=s.updateQueue,i===null?(i={transitions:null,markerInstances:null,retryQueue:new Set([l])},s.updateQueue=i):(s=i.retryQueue,s===null?i.retryQueue=new Set([l]):s.add(l)),kf(e,l,f)),!1}throw Error(a(435,s.tag))}return kf(e,l,f),Ff(),!1}if(Ue)return i=yi.current,i!==null?((i.flags&65536)===0&&(i.flags|=256),i.flags|=65536,i.lanes=f,l!==zu&&(e=Error(a(422),{cause:l}),oo(gi(e,s)))):(l!==zu&&(i=Error(a(423),{cause:l}),oo(gi(i,s))),e=e.current.alternate,e.flags|=65536,f&=-f,e.lanes|=f,l=gi(l,s),f=mf(e.stateNode,l,f),Wu(e,f),rn!==4&&(rn=2)),!1;var d=Error(a(520),{cause:l});if(d=gi(d,s),Co===null?Co=[d]:Co.push(d),rn!==4&&(rn=2),i===null)return!0;l=gi(l,s),s=i;do{switch(s.tag){case 3:return s.flags|=65536,e=f&-f,s.lanes|=e,e=mf(s.stateNode,l,e),Wu(s,e),!1;case 1:if(i=s.type,d=s.stateNode,(s.flags&128)===0&&(typeof i.getDerivedStateFromError=="function"||d!==null&&typeof d.componentDidCatch=="function"&&(Pa===null||!Pa.has(d))))return s.flags|=65536,f&=-f,s.lanes|=f,f=v0(f),_0(f,e,s,l),Wu(s,f),!1}s=s.return}while(s!==null);return!1}var x0=Error(a(461)),bn=!1;function Dn(e,i,s,l){i.child=e===null?c0(i,null,s,l):ir(i,e.child,s,l)}function y0(e,i,s,l,f){s=s.render;var d=i.ref;if("ref"in l){var E={};for(var w in l)w!=="ref"&&(E[w]=l[w])}else E=l;return ps(i),l=Qu(e,i,s,E,d,f),w=Ju(),e!==null&&!bn?($u(e,i,f),oa(e,i,f)):(Ue&&w&&Ou(i),i.flags|=1,Dn(e,i,l,f),i.child)}function S0(e,i,s,l,f){if(e===null){var d=s.type;return typeof d=="function"&&!Uu(d)&&d.defaultProps===void 0&&s.compare===null?(i.tag=15,i.type=d,M0(e,i,d,l,f)):(e=Al(s.type,null,l,i,i.mode,f),e.ref=i.ref,e.return=i,i.child=e)}if(d=e.child,!Ef(e,f)){var E=d.memoizedProps;if(s=s.compare,s=s!==null?s:io,s(E,l)&&e.ref===i.ref)return oa(e,i,f)}return i.flags|=1,e=ta(d,l),e.ref=i.ref,e.return=i,i.child=e}function M0(e,i,s,l,f){if(e!==null){var d=e.memoizedProps;if(io(d,l)&&e.ref===i.ref)if(bn=!1,i.pendingProps=l=d,Ef(e,f))(e.flags&131072)!==0&&(bn=!0);else return i.lanes=e.lanes,oa(e,i,f)}return gf(e,i,s,l,f)}function E0(e,i,s){var l=i.pendingProps,f=l.children,d=e!==null?e.memoizedState:null;if(l.mode==="hidden"){if((i.flags&128)!==0){if(l=d!==null?d.baseLanes|s:s,e!==null){for(f=i.child=e.child,d=0;f!==null;)d=d|f.lanes|f.childLanes,f=f.sibling;i.childLanes=d&~l}else i.childLanes=0,i.child=null;return b0(e,i,l,s)}if((s&536870912)!==0)i.memoizedState={baseLanes:0,cachePool:null},e!==null&&Ul(i,d!==null?d.cachePool:null),d!==null?Mm(i,d):Yu(),u0(i);else return i.lanes=i.childLanes=536870912,b0(e,i,d!==null?d.baseLanes|s:s,s)}else d!==null?(Ul(i,d.cachePool),Mm(i,d),Ca(),i.memoizedState=null):(e!==null&&Ul(i,null),Yu(),Ca());return Dn(e,i,f,s),i.child}function b0(e,i,s,l){var f=Gu();return f=f===null?null:{parent:vn._currentValue,pool:f},i.memoizedState={baseLanes:s,cachePool:f},e!==null&&Ul(i,null),Yu(),u0(i),e!==null&&lo(e,i,l,!0),null}function Yl(e,i){var s=i.ref;if(s===null)e!==null&&e.ref!==null&&(i.flags|=4194816);else{if(typeof s!="function"&&typeof s!="object")throw Error(a(284));(e===null||e.ref!==s)&&(i.flags|=4194816)}}function gf(e,i,s,l,f){return ps(i),s=Qu(e,i,s,l,void 0,f),l=Ju(),e!==null&&!bn?($u(e,i,f),oa(e,i,f)):(Ue&&l&&Ou(i),i.flags|=1,Dn(e,i,s,f),i.child)}function T0(e,i,s,l,f,d){return ps(i),i.updateQueue=null,s=bm(i,l,s,f),Em(e),l=Ju(),e!==null&&!bn?($u(e,i,d),oa(e,i,d)):(Ue&&l&&Ou(i),i.flags|=1,Dn(e,i,s,d),i.child)}function A0(e,i,s,l,f){if(ps(i),i.stateNode===null){var d=qs,E=s.contextType;typeof E=="object"&&E!==null&&(d=zn(E)),d=new s(l,d),i.memoizedState=d.state!==null&&d.state!==void 0?d.state:null,d.updater=pf,i.stateNode=d,d._reactInternals=i,d=i.stateNode,d.props=l,d.state=i.memoizedState,d.refs={},Xu(i),E=s.contextType,d.context=typeof E=="object"&&E!==null?zn(E):qs,d.state=i.memoizedState,E=s.getDerivedStateFromProps,typeof E=="function"&&(df(i,s,E,l),d.state=i.memoizedState),typeof s.getDerivedStateFromProps=="function"||typeof d.getSnapshotBeforeUpdate=="function"||typeof d.UNSAFE_componentWillMount!="function"&&typeof d.componentWillMount!="function"||(E=d.state,typeof d.componentWillMount=="function"&&d.componentWillMount(),typeof d.UNSAFE_componentWillMount=="function"&&d.UNSAFE_componentWillMount(),E!==d.state&&pf.enqueueReplaceState(d,d.state,null),go(i,l,d,f),mo(),d.state=i.memoizedState),typeof d.componentDidMount=="function"&&(i.flags|=4194308),l=!0}else if(e===null){d=i.stateNode;var w=i.memoizedProps,G=vs(s,w);d.props=G;var $=d.context,pt=s.contextType;E=qs,typeof pt=="object"&&pt!==null&&(E=zn(pt));var vt=s.getDerivedStateFromProps;pt=typeof vt=="function"||typeof d.getSnapshotBeforeUpdate=="function",w=i.pendingProps!==w,pt||typeof d.UNSAFE_componentWillReceiveProps!="function"&&typeof d.componentWillReceiveProps!="function"||(w||$!==E)&&h0(i,d,l,E),ba=!1;var at=i.memoizedState;d.state=at,go(i,l,d,f),mo(),$=i.memoizedState,w||at!==$||ba?(typeof vt=="function"&&(df(i,s,vt,l),$=i.memoizedState),(G=ba||f0(i,s,G,l,at,$,E))?(pt||typeof d.UNSAFE_componentWillMount!="function"&&typeof d.componentWillMount!="function"||(typeof d.componentWillMount=="function"&&d.componentWillMount(),typeof d.UNSAFE_componentWillMount=="function"&&d.UNSAFE_componentWillMount()),typeof d.componentDidMount=="function"&&(i.flags|=4194308)):(typeof d.componentDidMount=="function"&&(i.flags|=4194308),i.memoizedProps=l,i.memoizedState=$),d.props=l,d.state=$,d.context=E,l=G):(typeof d.componentDidMount=="function"&&(i.flags|=4194308),l=!1)}else{d=i.stateNode,ju(e,i),E=i.memoizedProps,pt=vs(s,E),d.props=pt,vt=i.pendingProps,at=d.context,$=s.contextType,G=qs,typeof $=="object"&&$!==null&&(G=zn($)),w=s.getDerivedStateFromProps,($=typeof w=="function"||typeof d.getSnapshotBeforeUpdate=="function")||typeof d.UNSAFE_componentWillReceiveProps!="function"&&typeof d.componentWillReceiveProps!="function"||(E!==vt||at!==G)&&h0(i,d,l,G),ba=!1,at=i.memoizedState,d.state=at,go(i,l,d,f),mo();var rt=i.memoizedState;E!==vt||at!==rt||ba||e!==null&&e.dependencies!==null&&Cl(e.dependencies)?(typeof w=="function"&&(df(i,s,w,l),rt=i.memoizedState),(pt=ba||f0(i,s,pt,l,at,rt,G)||e!==null&&e.dependencies!==null&&Cl(e.dependencies))?($||typeof d.UNSAFE_componentWillUpdate!="function"&&typeof d.componentWillUpdate!="function"||(typeof d.componentWillUpdate=="function"&&d.componentWillUpdate(l,rt,G),typeof d.UNSAFE_componentWillUpdate=="function"&&d.UNSAFE_componentWillUpdate(l,rt,G)),typeof d.componentDidUpdate=="function"&&(i.flags|=4),typeof d.getSnapshotBeforeUpdate=="function"&&(i.flags|=1024)):(typeof d.componentDidUpdate!="function"||E===e.memoizedProps&&at===e.memoizedState||(i.flags|=4),typeof d.getSnapshotBeforeUpdate!="function"||E===e.memoizedProps&&at===e.memoizedState||(i.flags|=1024),i.memoizedProps=l,i.memoizedState=rt),d.props=l,d.state=rt,d.context=G,l=pt):(typeof d.componentDidUpdate!="function"||E===e.memoizedProps&&at===e.memoizedState||(i.flags|=4),typeof d.getSnapshotBeforeUpdate!="function"||E===e.memoizedProps&&at===e.memoizedState||(i.flags|=1024),l=!1)}return d=l,Yl(e,i),l=(i.flags&128)!==0,d||l?(d=i.stateNode,s=l&&typeof s.getDerivedStateFromError!="function"?null:d.render(),i.flags|=1,e!==null&&l?(i.child=ir(i,e.child,null,f),i.child=ir(i,null,s,f)):Dn(e,i,s,f),i.memoizedState=d.state,e=i.child):e=oa(e,i,f),e}function R0(e,i,s,l){return ro(),i.flags|=256,Dn(e,i,s,l),i.child}var vf={dehydrated:null,treeContext:null,retryLane:0,hydrationErrors:null};function _f(e){return{baseLanes:e,cachePool:pm()}}function xf(e,i,s){return e=e!==null?e.childLanes&~s:0,i&&(e|=Si),e}function w0(e,i,s){var l=i.pendingProps,f=!1,d=(i.flags&128)!==0,E;if((E=d)||(E=e!==null&&e.memoizedState===null?!1:(_n.current&2)!==0),E&&(f=!0,i.flags&=-129),E=(i.flags&32)!==0,i.flags&=-33,e===null){if(Ue){if(f?wa(i):Ca(),Ue){var w=sn,G;if(G=w){t:{for(G=w,w=ki;G.nodeType!==8;){if(!w){w=null;break t}if(G=Di(G.nextSibling),G===null){w=null;break t}}w=G}w!==null?(i.memoizedState={dehydrated:w,treeContext:cs!==null?{id:ea,overflow:na}:null,retryLane:536870912,hydrationErrors:null},G=ai(18,null,null,0),G.stateNode=w,G.return=i,i.child=G,Xn=i,sn=null,G=!0):G=!1}G||hs(i)}if(w=i.memoizedState,w!==null&&(w=w.dehydrated,w!==null))return nh(w)?i.lanes=32:i.lanes=536870912,null;ra(i)}return w=l.children,l=l.fallback,f?(Ca(),f=i.mode,w=Zl({mode:"hidden",children:w},f),l=ls(l,f,s,null),w.return=i,l.return=i,w.sibling=l,i.child=w,f=i.child,f.memoizedState=_f(s),f.childLanes=xf(e,E,s),i.memoizedState=vf,l):(wa(i),yf(i,w))}if(G=e.memoizedState,G!==null&&(w=G.dehydrated,w!==null)){if(d)i.flags&256?(wa(i),i.flags&=-257,i=Sf(e,i,s)):i.memoizedState!==null?(Ca(),i.child=e.child,i.flags|=128,i=null):(Ca(),f=l.fallback,w=i.mode,l=Zl({mode:"visible",children:l.children},w),f=ls(f,w,s,null),f.flags|=2,l.return=i,f.return=i,l.sibling=f,i.child=l,ir(i,e.child,null,s),l=i.child,l.memoizedState=_f(s),l.childLanes=xf(e,E,s),i.memoizedState=vf,i=f);else if(wa(i),nh(w)){if(E=w.nextSibling&&w.nextSibling.dataset,E)var $=E.dgst;E=$,l=Error(a(419)),l.stack="",l.digest=E,oo({value:l,source:null,stack:null}),i=Sf(e,i,s)}else if(bn||lo(e,i,s,!1),E=(s&e.childLanes)!==0,bn||E){if(E=We,E!==null&&(l=s&-s,l=(l&42)!==0?1:re(l),l=(l&(E.suspendedLanes|s))!==0?0:l,l!==0&&l!==G.retryLane))throw G.retryLane=l,Ws(e,l),ci(E,e,l),x0;w.data==="$?"||Ff(),i=Sf(e,i,s)}else w.data==="$?"?(i.flags|=192,i.child=e.child,i=null):(e=G.treeContext,sn=Di(w.nextSibling),Xn=i,Ue=!0,fs=null,ki=!1,e!==null&&(_i[xi++]=ea,_i[xi++]=na,_i[xi++]=cs,ea=e.id,na=e.overflow,cs=i),i=yf(i,l.children),i.flags|=4096);return i}return f?(Ca(),f=l.fallback,w=i.mode,G=e.child,$=G.sibling,l=ta(G,{mode:"hidden",children:l.children}),l.subtreeFlags=G.subtreeFlags&65011712,$!==null?f=ta($,f):(f=ls(f,w,s,null),f.flags|=2),f.return=i,l.return=i,l.sibling=f,i.child=l,l=f,f=i.child,w=e.child.memoizedState,w===null?w=_f(s):(G=w.cachePool,G!==null?($=vn._currentValue,G=G.parent!==$?{parent:$,pool:$}:G):G=pm(),w={baseLanes:w.baseLanes|s,cachePool:G}),f.memoizedState=w,f.childLanes=xf(e,E,s),i.memoizedState=vf,l):(wa(i),s=e.child,e=s.sibling,s=ta(s,{mode:"visible",children:l.children}),s.return=i,s.sibling=null,e!==null&&(E=i.deletions,E===null?(i.deletions=[e],i.flags|=16):E.push(e)),i.child=s,i.memoizedState=null,s)}function yf(e,i){return i=Zl({mode:"visible",children:i},e.mode),i.return=e,e.child=i}function Zl(e,i){return e=ai(22,e,null,i),e.lanes=0,e.stateNode={_visibility:1,_pendingMarkers:null,_retryCache:null,_transitions:null},e}function Sf(e,i,s){return ir(i,e.child,null,s),e=yf(i,i.pendingProps.children),e.flags|=2,i.memoizedState=null,e}function C0(e,i,s){e.lanes|=i;var l=e.alternate;l!==null&&(l.lanes|=i),Iu(e.return,i,s)}function Mf(e,i,s,l,f){var d=e.memoizedState;d===null?e.memoizedState={isBackwards:i,rendering:null,renderingStartTime:0,last:l,tail:s,tailMode:f}:(d.isBackwards=i,d.rendering=null,d.renderingStartTime=0,d.last=l,d.tail=s,d.tailMode=f)}function D0(e,i,s){var l=i.pendingProps,f=l.revealOrder,d=l.tail;if(Dn(e,i,l.children,s),l=_n.current,(l&2)!==0)l=l&1|2,i.flags|=128;else{if(e!==null&&(e.flags&128)!==0)t:for(e=i.child;e!==null;){if(e.tag===13)e.memoizedState!==null&&C0(e,s,i);else if(e.tag===19)C0(e,s,i);else if(e.child!==null){e.child.return=e,e=e.child;continue}if(e===i)break t;for(;e.sibling===null;){if(e.return===null||e.return===i)break t;e=e.return}e.sibling.return=e.return,e=e.sibling}l&=1}switch(Mt(_n,l),f){case"forwards":for(s=i.child,f=null;s!==null;)e=s.alternate,e!==null&&jl(e)===null&&(f=s),s=s.sibling;s=f,s===null?(f=i.child,i.child=null):(f=s.sibling,s.sibling=null),Mf(i,!1,f,s,d);break;case"backwards":for(s=null,f=i.child,i.child=null;f!==null;){if(e=f.alternate,e!==null&&jl(e)===null){i.child=f;break}e=f.sibling,f.sibling=s,s=f,f=e}Mf(i,!0,s,null,d);break;case"together":Mf(i,!1,null,null,void 0);break;default:i.memoizedState=null}return i.child}function oa(e,i,s){if(e!==null&&(i.dependencies=e.dependencies),Oa|=i.lanes,(s&i.childLanes)===0)if(e!==null){if(lo(e,i,s,!1),(s&i.childLanes)===0)return null}else return null;if(e!==null&&i.child!==e.child)throw Error(a(153));if(i.child!==null){for(e=i.child,s=ta(e,e.pendingProps),i.child=s,s.return=i;e.sibling!==null;)e=e.sibling,s=s.sibling=ta(e,e.pendingProps),s.return=i;s.sibling=null}return i.child}function Ef(e,i){return(e.lanes&i)!==0?!0:(e=e.dependencies,!!(e!==null&&Cl(e)))}function ux(e,i,s){switch(i.tag){case 3:zt(i,i.stateNode.containerInfo),Ea(i,vn,e.memoizedState.cache),ro();break;case 27:case 5:se(i);break;case 4:zt(i,i.stateNode.containerInfo);break;case 10:Ea(i,i.type,i.memoizedProps.value);break;case 13:var l=i.memoizedState;if(l!==null)return l.dehydrated!==null?(wa(i),i.flags|=128,null):(s&i.child.childLanes)!==0?w0(e,i,s):(wa(i),e=oa(e,i,s),e!==null?e.sibling:null);wa(i);break;case 19:var f=(e.flags&128)!==0;if(l=(s&i.childLanes)!==0,l||(lo(e,i,s,!1),l=(s&i.childLanes)!==0),f){if(l)return D0(e,i,s);i.flags|=128}if(f=i.memoizedState,f!==null&&(f.rendering=null,f.tail=null,f.lastEffect=null),Mt(_n,_n.current),l)break;return null;case 22:case 23:return i.lanes=0,E0(e,i,s);case 24:Ea(i,vn,e.memoizedState.cache)}return oa(e,i,s)}function U0(e,i,s){if(e!==null)if(e.memoizedProps!==i.pendingProps)bn=!0;else{if(!Ef(e,s)&&(i.flags&128)===0)return bn=!1,ux(e,i,s);bn=(e.flags&131072)!==0}else bn=!1,Ue&&(i.flags&1048576)!==0&&om(i,wl,i.index);switch(i.lanes=0,i.tag){case 16:t:{e=i.pendingProps;var l=i.elementType,f=l._init;if(l=f(l._payload),i.type=l,typeof l=="function")Uu(l)?(e=vs(l,e),i.tag=1,i=A0(null,i,l,e,s)):(i.tag=0,i=gf(null,i,l,e,s));else{if(l!=null){if(f=l.$$typeof,f===T){i.tag=11,i=y0(null,i,l,e,s);break t}else if(f===I){i.tag=14,i=S0(null,i,l,e,s);break t}}throw i=ft(l)||l,Error(a(306,i,""))}}return i;case 0:return gf(e,i,i.type,i.pendingProps,s);case 1:return l=i.type,f=vs(l,i.pendingProps),A0(e,i,l,f,s);case 3:t:{if(zt(i,i.stateNode.containerInfo),e===null)throw Error(a(387));l=i.pendingProps;var d=i.memoizedState;f=d.element,ju(e,i),go(i,l,null,s);var E=i.memoizedState;if(l=E.cache,Ea(i,vn,l),l!==d.cache&&Fu(i,[vn],s,!0),mo(),l=E.element,d.isDehydrated)if(d={element:l,isDehydrated:!1,cache:E.cache},i.updateQueue.baseState=d,i.memoizedState=d,i.flags&256){i=R0(e,i,l,s);break t}else if(l!==f){f=gi(Error(a(424)),i),oo(f),i=R0(e,i,l,s);break t}else{switch(e=i.stateNode.containerInfo,e.nodeType){case 9:e=e.body;break;default:e=e.nodeName==="HTML"?e.ownerDocument.body:e}for(sn=Di(e.firstChild),Xn=i,Ue=!0,fs=null,ki=!0,s=c0(i,null,l,s),i.child=s;s;)s.flags=s.flags&-3|4096,s=s.sibling}else{if(ro(),l===f){i=oa(e,i,s);break t}Dn(e,i,l,s)}i=i.child}return i;case 26:return Yl(e,i),e===null?(s=Pg(i.type,null,i.pendingProps,null))?i.memoizedState=s:Ue||(s=i.type,e=i.pendingProps,l=cc(mt.current).createElement(s),l[gn]=i,l[nn]=e,Nn(l,s,e),un(l),i.stateNode=l):i.memoizedState=Pg(i.type,e.memoizedProps,i.pendingProps,e.memoizedState),null;case 27:return se(i),e===null&&Ue&&(l=i.stateNode=Ng(i.type,i.pendingProps,mt.current),Xn=i,ki=!0,f=sn,Ia(i.type)?(ih=f,sn=Di(l.firstChild)):sn=f),Dn(e,i,i.pendingProps.children,s),Yl(e,i),e===null&&(i.flags|=4194304),i.child;case 5:return e===null&&Ue&&((f=l=sn)&&(l=Ix(l,i.type,i.pendingProps,ki),l!==null?(i.stateNode=l,Xn=i,sn=Di(l.firstChild),ki=!1,f=!0):f=!1),f||hs(i)),se(i),f=i.type,d=i.pendingProps,E=e!==null?e.memoizedProps:null,l=d.children,$f(f,d)?l=null:E!==null&&$f(f,E)&&(i.flags|=32),i.memoizedState!==null&&(f=Qu(e,i,nx,null,null,s),Io._currentValue=f),Yl(e,i),Dn(e,i,l,s),i.child;case 6:return e===null&&Ue&&((e=s=sn)&&(s=Fx(s,i.pendingProps,ki),s!==null?(i.stateNode=s,Xn=i,sn=null,e=!0):e=!1),e||hs(i)),null;case 13:return w0(e,i,s);case 4:return zt(i,i.stateNode.containerInfo),l=i.pendingProps,e===null?i.child=ir(i,null,l,s):Dn(e,i,l,s),i.child;case 11:return y0(e,i,i.type,i.pendingProps,s);case 7:return Dn(e,i,i.pendingProps,s),i.child;case 8:return Dn(e,i,i.pendingProps.children,s),i.child;case 12:return Dn(e,i,i.pendingProps.children,s),i.child;case 10:return l=i.pendingProps,Ea(i,i.type,l.value),Dn(e,i,l.children,s),i.child;case 9:return f=i.type._context,l=i.pendingProps.children,ps(i),f=zn(f),l=l(f),i.flags|=1,Dn(e,i,l,s),i.child;case 14:return S0(e,i,i.type,i.pendingProps,s);case 15:return M0(e,i,i.type,i.pendingProps,s);case 19:return D0(e,i,s);case 31:return l=i.pendingProps,s=i.mode,l={mode:l.mode,children:l.children},e===null?(s=Zl(l,s),s.ref=i.ref,i.child=s,s.return=i,i=s):(s=ta(e.child,l),s.ref=i.ref,i.child=s,s.return=i,i=s),i;case 22:return E0(e,i,s);case 24:return ps(i),l=zn(vn),e===null?(f=Gu(),f===null&&(f=We,d=Hu(),f.pooledCache=d,d.refCount++,d!==null&&(f.pooledCacheLanes|=s),f=d),i.memoizedState={parent:l,cache:f},Xu(i),Ea(i,vn,f)):((e.lanes&s)!==0&&(ju(e,i),go(i,null,null,s),mo()),f=e.memoizedState,d=i.memoizedState,f.parent!==l?(f={parent:l,cache:l},i.memoizedState=f,i.lanes===0&&(i.memoizedState=i.updateQueue.baseState=f),Ea(i,vn,l)):(l=d.cache,Ea(i,vn,l),l!==f.cache&&Fu(i,[vn],s,!0))),Dn(e,i,i.pendingProps.children,s),i.child;case 29:throw i.pendingProps}throw Error(a(156,i.tag))}function la(e){e.flags|=4}function N0(e,i){if(i.type!=="stylesheet"||(i.state.loading&4)!==0)e.flags&=-16777217;else if(e.flags|=16777216,!Hg(i)){if(i=yi.current,i!==null&&((be&4194048)===be?Gi!==null:(be&62914560)!==be&&(be&536870912)===0||i!==Gi))throw ho=Vu,mm;e.flags|=8192}}function Kl(e,i){i!==null&&(e.flags|=4),e.flags&16384&&(i=e.tag!==22?Rt():536870912,e.lanes|=i,or|=i)}function Eo(e,i){if(!Ue)switch(e.tailMode){case"hidden":i=e.tail;for(var s=null;i!==null;)i.alternate!==null&&(s=i),i=i.sibling;s===null?e.tail=null:s.sibling=null;break;case"collapsed":s=e.tail;for(var l=null;s!==null;)s.alternate!==null&&(l=s),s=s.sibling;l===null?i||e.tail===null?e.tail=null:e.tail.sibling=null:l.sibling=null}}function en(e){var i=e.alternate!==null&&e.alternate.child===e.child,s=0,l=0;if(i)for(var f=e.child;f!==null;)s|=f.lanes|f.childLanes,l|=f.subtreeFlags&65011712,l|=f.flags&65011712,f.return=e,f=f.sibling;else for(f=e.child;f!==null;)s|=f.lanes|f.childLanes,l|=f.subtreeFlags,l|=f.flags,f.return=e,f=f.sibling;return e.subtreeFlags|=l,e.childLanes=s,i}function fx(e,i,s){var l=i.pendingProps;switch(Pu(i),i.tag){case 31:case 16:case 15:case 0:case 11:case 7:case 8:case 12:case 9:case 14:return en(i),null;case 1:return en(i),null;case 3:return s=i.stateNode,l=null,e!==null&&(l=e.memoizedState.cache),i.memoizedState.cache!==l&&(i.flags|=2048),aa(vn),Zt(),s.pendingContext&&(s.context=s.pendingContext,s.pendingContext=null),(e===null||e.child===null)&&(so(i)?la(i):e===null||e.memoizedState.isDehydrated&&(i.flags&256)===0||(i.flags|=1024,um())),en(i),null;case 26:return s=i.memoizedState,e===null?(la(i),s!==null?(en(i),N0(i,s)):(en(i),i.flags&=-16777217)):s?s!==e.memoizedState?(la(i),en(i),N0(i,s)):(en(i),i.flags&=-16777217):(e.memoizedProps!==l&&la(i),en(i),i.flags&=-16777217),null;case 27:Xe(i),s=mt.current;var f=i.type;if(e!==null&&i.stateNode!=null)e.memoizedProps!==l&&la(i);else{if(!l){if(i.stateNode===null)throw Error(a(166));return en(i),null}e=Dt.current,so(i)?lm(i):(e=Ng(f,l,s),i.stateNode=e,la(i))}return en(i),null;case 5:if(Xe(i),s=i.type,e!==null&&i.stateNode!=null)e.memoizedProps!==l&&la(i);else{if(!l){if(i.stateNode===null)throw Error(a(166));return en(i),null}if(e=Dt.current,so(i))lm(i);else{switch(f=cc(mt.current),e){case 1:e=f.createElementNS("http://www.w3.org/2000/svg",s);break;case 2:e=f.createElementNS("http://www.w3.org/1998/Math/MathML",s);break;default:switch(s){case"svg":e=f.createElementNS("http://www.w3.org/2000/svg",s);break;case"math":e=f.createElementNS("http://www.w3.org/1998/Math/MathML",s);break;case"script":e=f.createElement("div"),e.innerHTML="<script><\/script>",e=e.removeChild(e.firstChild);break;case"select":e=typeof l.is=="string"?f.createElement("select",{is:l.is}):f.createElement("select"),l.multiple?e.multiple=!0:l.size&&(e.size=l.size);break;default:e=typeof l.is=="string"?f.createElement(s,{is:l.is}):f.createElement(s)}}e[gn]=i,e[nn]=l;t:for(f=i.child;f!==null;){if(f.tag===5||f.tag===6)e.appendChild(f.stateNode);else if(f.tag!==4&&f.tag!==27&&f.child!==null){f.child.return=f,f=f.child;continue}if(f===i)break t;for(;f.sibling===null;){if(f.return===null||f.return===i)break t;f=f.return}f.sibling.return=f.return,f=f.sibling}i.stateNode=e;t:switch(Nn(e,s,l),s){case"button":case"input":case"select":case"textarea":e=!!l.autoFocus;break t;case"img":e=!0;break t;default:e=!1}e&&la(i)}}return en(i),i.flags&=-16777217,null;case 6:if(e&&i.stateNode!=null)e.memoizedProps!==l&&la(i);else{if(typeof l!="string"&&i.stateNode===null)throw Error(a(166));if(e=mt.current,so(i)){if(e=i.stateNode,s=i.memoizedProps,l=null,f=Xn,f!==null)switch(f.tag){case 27:case 5:l=f.memoizedProps}e[gn]=i,e=!!(e.nodeValue===s||l!==null&&l.suppressHydrationWarning===!0||Tg(e.nodeValue,s)),e||hs(i)}else e=cc(e).createTextNode(l),e[gn]=i,i.stateNode=e}return en(i),null;case 13:if(l=i.memoizedState,e===null||e.memoizedState!==null&&e.memoizedState.dehydrated!==null){if(f=so(i),l!==null&&l.dehydrated!==null){if(e===null){if(!f)throw Error(a(318));if(f=i.memoizedState,f=f!==null?f.dehydrated:null,!f)throw Error(a(317));f[gn]=i}else ro(),(i.flags&128)===0&&(i.memoizedState=null),i.flags|=4;en(i),f=!1}else f=um(),e!==null&&e.memoizedState!==null&&(e.memoizedState.hydrationErrors=f),f=!0;if(!f)return i.flags&256?(ra(i),i):(ra(i),null)}if(ra(i),(i.flags&128)!==0)return i.lanes=s,i;if(s=l!==null,e=e!==null&&e.memoizedState!==null,s){l=i.child,f=null,l.alternate!==null&&l.alternate.memoizedState!==null&&l.alternate.memoizedState.cachePool!==null&&(f=l.alternate.memoizedState.cachePool.pool);var d=null;l.memoizedState!==null&&l.memoizedState.cachePool!==null&&(d=l.memoizedState.cachePool.pool),d!==f&&(l.flags|=2048)}return s!==e&&s&&(i.child.flags|=8192),Kl(i,i.updateQueue),en(i),null;case 4:return Zt(),e===null&&Yf(i.stateNode.containerInfo),en(i),null;case 10:return aa(i.type),en(i),null;case 19:if(yt(_n),f=i.memoizedState,f===null)return en(i),null;if(l=(i.flags&128)!==0,d=f.rendering,d===null)if(l)Eo(f,!1);else{if(rn!==0||e!==null&&(e.flags&128)!==0)for(e=i.child;e!==null;){if(d=jl(e),d!==null){for(i.flags|=128,Eo(f,!1),e=d.updateQueue,i.updateQueue=e,Kl(i,e),i.subtreeFlags=0,e=s,s=i.child;s!==null;)rm(s,e),s=s.sibling;return Mt(_n,_n.current&1|2),i.child}e=e.sibling}f.tail!==null&&Ht()>$l&&(i.flags|=128,l=!0,Eo(f,!1),i.lanes=4194304)}else{if(!l)if(e=jl(d),e!==null){if(i.flags|=128,l=!0,e=e.updateQueue,i.updateQueue=e,Kl(i,e),Eo(f,!0),f.tail===null&&f.tailMode==="hidden"&&!d.alternate&&!Ue)return en(i),null}else 2*Ht()-f.renderingStartTime>$l&&s!==536870912&&(i.flags|=128,l=!0,Eo(f,!1),i.lanes=4194304);f.isBackwards?(d.sibling=i.child,i.child=d):(e=f.last,e!==null?e.sibling=d:i.child=d,f.last=d)}return f.tail!==null?(i=f.tail,f.rendering=i,f.tail=i.sibling,f.renderingStartTime=Ht(),i.sibling=null,e=_n.current,Mt(_n,l?e&1|2:e&1),i):(en(i),null);case 22:case 23:return ra(i),Zu(),l=i.memoizedState!==null,e!==null?e.memoizedState!==null!==l&&(i.flags|=8192):l&&(i.flags|=8192),l?(s&536870912)!==0&&(i.flags&128)===0&&(en(i),i.subtreeFlags&6&&(i.flags|=8192)):en(i),s=i.updateQueue,s!==null&&Kl(i,s.retryQueue),s=null,e!==null&&e.memoizedState!==null&&e.memoizedState.cachePool!==null&&(s=e.memoizedState.cachePool.pool),l=null,i.memoizedState!==null&&i.memoizedState.cachePool!==null&&(l=i.memoizedState.cachePool.pool),l!==s&&(i.flags|=2048),e!==null&&yt(ms),null;case 24:return s=null,e!==null&&(s=e.memoizedState.cache),i.memoizedState.cache!==s&&(i.flags|=2048),aa(vn),en(i),null;case 25:return null;case 30:return null}throw Error(a(156,i.tag))}function hx(e,i){switch(Pu(i),i.tag){case 1:return e=i.flags,e&65536?(i.flags=e&-65537|128,i):null;case 3:return aa(vn),Zt(),e=i.flags,(e&65536)!==0&&(e&128)===0?(i.flags=e&-65537|128,i):null;case 26:case 27:case 5:return Xe(i),null;case 13:if(ra(i),e=i.memoizedState,e!==null&&e.dehydrated!==null){if(i.alternate===null)throw Error(a(340));ro()}return e=i.flags,e&65536?(i.flags=e&-65537|128,i):null;case 19:return yt(_n),null;case 4:return Zt(),null;case 10:return aa(i.type),null;case 22:case 23:return ra(i),Zu(),e!==null&&yt(ms),e=i.flags,e&65536?(i.flags=e&-65537|128,i):null;case 24:return aa(vn),null;case 25:return null;default:return null}}function L0(e,i){switch(Pu(i),i.tag){case 3:aa(vn),Zt();break;case 26:case 27:case 5:Xe(i);break;case 4:Zt();break;case 13:ra(i);break;case 19:yt(_n);break;case 10:aa(i.type);break;case 22:case 23:ra(i),Zu(),e!==null&&yt(ms);break;case 24:aa(vn)}}function bo(e,i){try{var s=i.updateQueue,l=s!==null?s.lastEffect:null;if(l!==null){var f=l.next;s=f;do{if((s.tag&e)===e){l=void 0;var d=s.create,E=s.inst;l=d(),E.destroy=l}s=s.next}while(s!==f)}}catch(w){Ge(i,i.return,w)}}function Da(e,i,s){try{var l=i.updateQueue,f=l!==null?l.lastEffect:null;if(f!==null){var d=f.next;l=d;do{if((l.tag&e)===e){var E=l.inst,w=E.destroy;if(w!==void 0){E.destroy=void 0,f=i;var G=s,$=w;try{$()}catch(pt){Ge(f,G,pt)}}}l=l.next}while(l!==d)}}catch(pt){Ge(i,i.return,pt)}}function O0(e){var i=e.updateQueue;if(i!==null){var s=e.stateNode;try{Sm(i,s)}catch(l){Ge(e,e.return,l)}}}function P0(e,i,s){s.props=vs(e.type,e.memoizedProps),s.state=e.memoizedState;try{s.componentWillUnmount()}catch(l){Ge(e,i,l)}}function To(e,i){try{var s=e.ref;if(s!==null){switch(e.tag){case 26:case 27:case 5:var l=e.stateNode;break;case 30:l=e.stateNode;break;default:l=e.stateNode}typeof s=="function"?e.refCleanup=s(l):s.current=l}}catch(f){Ge(e,i,f)}}function Vi(e,i){var s=e.ref,l=e.refCleanup;if(s!==null)if(typeof l=="function")try{l()}catch(f){Ge(e,i,f)}finally{e.refCleanup=null,e=e.alternate,e!=null&&(e.refCleanup=null)}else if(typeof s=="function")try{s(null)}catch(f){Ge(e,i,f)}else s.current=null}function z0(e){var i=e.type,s=e.memoizedProps,l=e.stateNode;try{t:switch(i){case"button":case"input":case"select":case"textarea":s.autoFocus&&l.focus();break t;case"img":s.src?l.src=s.src:s.srcSet&&(l.srcset=s.srcSet)}}catch(f){Ge(e,e.return,f)}}function bf(e,i,s){try{var l=e.stateNode;Lx(l,e.type,s,i),l[nn]=i}catch(f){Ge(e,e.return,f)}}function B0(e){return e.tag===5||e.tag===3||e.tag===26||e.tag===27&&Ia(e.type)||e.tag===4}function Tf(e){t:for(;;){for(;e.sibling===null;){if(e.return===null||B0(e.return))return null;e=e.return}for(e.sibling.return=e.return,e=e.sibling;e.tag!==5&&e.tag!==6&&e.tag!==18;){if(e.tag===27&&Ia(e.type)||e.flags&2||e.child===null||e.tag===4)continue t;e.child.return=e,e=e.child}if(!(e.flags&2))return e.stateNode}}function Af(e,i,s){var l=e.tag;if(l===5||l===6)e=e.stateNode,i?(s.nodeType===9?s.body:s.nodeName==="HTML"?s.ownerDocument.body:s).insertBefore(e,i):(i=s.nodeType===9?s.body:s.nodeName==="HTML"?s.ownerDocument.body:s,i.appendChild(e),s=s._reactRootContainer,s!=null||i.onclick!==null||(i.onclick=lc));else if(l!==4&&(l===27&&Ia(e.type)&&(s=e.stateNode,i=null),e=e.child,e!==null))for(Af(e,i,s),e=e.sibling;e!==null;)Af(e,i,s),e=e.sibling}function Ql(e,i,s){var l=e.tag;if(l===5||l===6)e=e.stateNode,i?s.insertBefore(e,i):s.appendChild(e);else if(l!==4&&(l===27&&Ia(e.type)&&(s=e.stateNode),e=e.child,e!==null))for(Ql(e,i,s),e=e.sibling;e!==null;)Ql(e,i,s),e=e.sibling}function I0(e){var i=e.stateNode,s=e.memoizedProps;try{for(var l=e.type,f=i.attributes;f.length;)i.removeAttributeNode(f[0]);Nn(i,l,s),i[gn]=e,i[nn]=s}catch(d){Ge(e,e.return,d)}}var ca=!1,cn=!1,Rf=!1,F0=typeof WeakSet=="function"?WeakSet:Set,Tn=null;function dx(e,i){if(e=e.containerInfo,Qf=mc,e=Kp(e),bu(e)){if("selectionStart"in e)var s={start:e.selectionStart,end:e.selectionEnd};else t:{s=(s=e.ownerDocument)&&s.defaultView||window;var l=s.getSelection&&s.getSelection();if(l&&l.rangeCount!==0){s=l.anchorNode;var f=l.anchorOffset,d=l.focusNode;l=l.focusOffset;try{s.nodeType,d.nodeType}catch{s=null;break t}var E=0,w=-1,G=-1,$=0,pt=0,vt=e,at=null;e:for(;;){for(var rt;vt!==s||f!==0&&vt.nodeType!==3||(w=E+f),vt!==d||l!==0&&vt.nodeType!==3||(G=E+l),vt.nodeType===3&&(E+=vt.nodeValue.length),(rt=vt.firstChild)!==null;)at=vt,vt=rt;for(;;){if(vt===e)break e;if(at===s&&++$===f&&(w=E),at===d&&++pt===l&&(G=E),(rt=vt.nextSibling)!==null)break;vt=at,at=vt.parentNode}vt=rt}s=w===-1||G===-1?null:{start:w,end:G}}else s=null}s=s||{start:0,end:0}}else s=null;for(Jf={focusedElem:e,selectionRange:s},mc=!1,Tn=i;Tn!==null;)if(i=Tn,e=i.child,(i.subtreeFlags&1024)!==0&&e!==null)e.return=i,Tn=e;else for(;Tn!==null;){switch(i=Tn,d=i.alternate,e=i.flags,i.tag){case 0:break;case 11:case 15:break;case 1:if((e&1024)!==0&&d!==null){e=void 0,s=i,f=d.memoizedProps,d=d.memoizedState,l=s.stateNode;try{var ae=vs(s.type,f,s.elementType===s.type);e=l.getSnapshotBeforeUpdate(ae,d),l.__reactInternalSnapshotBeforeUpdate=e}catch(ee){Ge(s,s.return,ee)}}break;case 3:if((e&1024)!==0){if(e=i.stateNode.containerInfo,s=e.nodeType,s===9)eh(e);else if(s===1)switch(e.nodeName){case"HEAD":case"HTML":case"BODY":eh(e);break;default:e.textContent=""}}break;case 5:case 26:case 27:case 6:case 4:case 17:break;default:if((e&1024)!==0)throw Error(a(163))}if(e=i.sibling,e!==null){e.return=i.return,Tn=e;break}Tn=i.return}}function H0(e,i,s){var l=s.flags;switch(s.tag){case 0:case 11:case 15:Ua(e,s),l&4&&bo(5,s);break;case 1:if(Ua(e,s),l&4)if(e=s.stateNode,i===null)try{e.componentDidMount()}catch(E){Ge(s,s.return,E)}else{var f=vs(s.type,i.memoizedProps);i=i.memoizedState;try{e.componentDidUpdate(f,i,e.__reactInternalSnapshotBeforeUpdate)}catch(E){Ge(s,s.return,E)}}l&64&&O0(s),l&512&&To(s,s.return);break;case 3:if(Ua(e,s),l&64&&(e=s.updateQueue,e!==null)){if(i=null,s.child!==null)switch(s.child.tag){case 27:case 5:i=s.child.stateNode;break;case 1:i=s.child.stateNode}try{Sm(e,i)}catch(E){Ge(s,s.return,E)}}break;case 27:i===null&&l&4&&I0(s);case 26:case 5:Ua(e,s),i===null&&l&4&&z0(s),l&512&&To(s,s.return);break;case 12:Ua(e,s);break;case 13:Ua(e,s),l&4&&V0(e,s),l&64&&(e=s.memoizedState,e!==null&&(e=e.dehydrated,e!==null&&(s=Mx.bind(null,s),Hx(e,s))));break;case 22:if(l=s.memoizedState!==null||ca,!l){i=i!==null&&i.memoizedState!==null||cn,f=ca;var d=cn;ca=l,(cn=i)&&!d?Na(e,s,(s.subtreeFlags&8772)!==0):Ua(e,s),ca=f,cn=d}break;case 30:break;default:Ua(e,s)}}function k0(e){var i=e.alternate;i!==null&&(e.alternate=null,k0(i)),e.child=null,e.deletions=null,e.sibling=null,e.tag===5&&(i=e.stateNode,i!==null&&Is(i)),e.stateNode=null,e.return=null,e.dependencies=null,e.memoizedProps=null,e.memoizedState=null,e.pendingProps=null,e.stateNode=null,e.updateQueue=null}var Qe=null,Jn=!1;function ua(e,i,s){for(s=s.child;s!==null;)G0(e,i,s),s=s.sibling}function G0(e,i,s){if(xt&&typeof xt.onCommitFiberUnmount=="function")try{xt.onCommitFiberUnmount(dt,s)}catch{}switch(s.tag){case 26:cn||Vi(s,i),ua(e,i,s),s.memoizedState?s.memoizedState.count--:s.stateNode&&(s=s.stateNode,s.parentNode.removeChild(s));break;case 27:cn||Vi(s,i);var l=Qe,f=Jn;Ia(s.type)&&(Qe=s.stateNode,Jn=!1),ua(e,i,s),Oo(s.stateNode),Qe=l,Jn=f;break;case 5:cn||Vi(s,i);case 6:if(l=Qe,f=Jn,Qe=null,ua(e,i,s),Qe=l,Jn=f,Qe!==null)if(Jn)try{(Qe.nodeType===9?Qe.body:Qe.nodeName==="HTML"?Qe.ownerDocument.body:Qe).removeChild(s.stateNode)}catch(d){Ge(s,i,d)}else try{Qe.removeChild(s.stateNode)}catch(d){Ge(s,i,d)}break;case 18:Qe!==null&&(Jn?(e=Qe,Dg(e.nodeType===9?e.body:e.nodeName==="HTML"?e.ownerDocument.body:e,s.stateNode),Go(e)):Dg(Qe,s.stateNode));break;case 4:l=Qe,f=Jn,Qe=s.stateNode.containerInfo,Jn=!0,ua(e,i,s),Qe=l,Jn=f;break;case 0:case 11:case 14:case 15:cn||Da(2,s,i),cn||Da(4,s,i),ua(e,i,s);break;case 1:cn||(Vi(s,i),l=s.stateNode,typeof l.componentWillUnmount=="function"&&P0(s,i,l)),ua(e,i,s);break;case 21:ua(e,i,s);break;case 22:cn=(l=cn)||s.memoizedState!==null,ua(e,i,s),cn=l;break;default:ua(e,i,s)}}function V0(e,i){if(i.memoizedState===null&&(e=i.alternate,e!==null&&(e=e.memoizedState,e!==null&&(e=e.dehydrated,e!==null))))try{Go(e)}catch(s){Ge(i,i.return,s)}}function px(e){switch(e.tag){case 13:case 19:var i=e.stateNode;return i===null&&(i=e.stateNode=new F0),i;case 22:return e=e.stateNode,i=e._retryCache,i===null&&(i=e._retryCache=new F0),i;default:throw Error(a(435,e.tag))}}function wf(e,i){var s=px(e);i.forEach(function(l){var f=Ex.bind(null,e,l);s.has(l)||(s.add(l),l.then(f,f))})}function si(e,i){var s=i.deletions;if(s!==null)for(var l=0;l<s.length;l++){var f=s[l],d=e,E=i,w=E;t:for(;w!==null;){switch(w.tag){case 27:if(Ia(w.type)){Qe=w.stateNode,Jn=!1;break t}break;case 5:Qe=w.stateNode,Jn=!1;break t;case 3:case 4:Qe=w.stateNode.containerInfo,Jn=!0;break t}w=w.return}if(Qe===null)throw Error(a(160));G0(d,E,f),Qe=null,Jn=!1,d=f.alternate,d!==null&&(d.return=null),f.return=null}if(i.subtreeFlags&13878)for(i=i.child;i!==null;)X0(i,e),i=i.sibling}var Ci=null;function X0(e,i){var s=e.alternate,l=e.flags;switch(e.tag){case 0:case 11:case 14:case 15:si(i,e),ri(e),l&4&&(Da(3,e,e.return),bo(3,e),Da(5,e,e.return));break;case 1:si(i,e),ri(e),l&512&&(cn||s===null||Vi(s,s.return)),l&64&&ca&&(e=e.updateQueue,e!==null&&(l=e.callbacks,l!==null&&(s=e.shared.hiddenCallbacks,e.shared.hiddenCallbacks=s===null?l:s.concat(l))));break;case 26:var f=Ci;if(si(i,e),ri(e),l&512&&(cn||s===null||Vi(s,s.return)),l&4){var d=s!==null?s.memoizedState:null;if(l=e.memoizedState,s===null)if(l===null)if(e.stateNode===null){t:{l=e.type,s=e.memoizedProps,f=f.ownerDocument||f;e:switch(l){case"title":d=f.getElementsByTagName("title")[0],(!d||d[Hi]||d[gn]||d.namespaceURI==="http://www.w3.org/2000/svg"||d.hasAttribute("itemprop"))&&(d=f.createElement(l),f.head.insertBefore(d,f.querySelector("head > title"))),Nn(d,l,s),d[gn]=e,un(d),l=d;break t;case"link":var E=Ig("link","href",f).get(l+(s.href||""));if(E){for(var w=0;w<E.length;w++)if(d=E[w],d.getAttribute("href")===(s.href==null||s.href===""?null:s.href)&&d.getAttribute("rel")===(s.rel==null?null:s.rel)&&d.getAttribute("title")===(s.title==null?null:s.title)&&d.getAttribute("crossorigin")===(s.crossOrigin==null?null:s.crossOrigin)){E.splice(w,1);break e}}d=f.createElement(l),Nn(d,l,s),f.head.appendChild(d);break;case"meta":if(E=Ig("meta","content",f).get(l+(s.content||""))){for(w=0;w<E.length;w++)if(d=E[w],d.getAttribute("content")===(s.content==null?null:""+s.content)&&d.getAttribute("name")===(s.name==null?null:s.name)&&d.getAttribute("property")===(s.property==null?null:s.property)&&d.getAttribute("http-equiv")===(s.httpEquiv==null?null:s.httpEquiv)&&d.getAttribute("charset")===(s.charSet==null?null:s.charSet)){E.splice(w,1);break e}}d=f.createElement(l),Nn(d,l,s),f.head.appendChild(d);break;default:throw Error(a(468,l))}d[gn]=e,un(d),l=d}e.stateNode=l}else Fg(f,e.type,e.stateNode);else e.stateNode=Bg(f,l,e.memoizedProps);else d!==l?(d===null?s.stateNode!==null&&(s=s.stateNode,s.parentNode.removeChild(s)):d.count--,l===null?Fg(f,e.type,e.stateNode):Bg(f,l,e.memoizedProps)):l===null&&e.stateNode!==null&&bf(e,e.memoizedProps,s.memoizedProps)}break;case 27:si(i,e),ri(e),l&512&&(cn||s===null||Vi(s,s.return)),s!==null&&l&4&&bf(e,e.memoizedProps,s.memoizedProps);break;case 5:if(si(i,e),ri(e),l&512&&(cn||s===null||Vi(s,s.return)),e.flags&32){f=e.stateNode;try{Zn(f,"")}catch(rt){Ge(e,e.return,rt)}}l&4&&e.stateNode!=null&&(f=e.memoizedProps,bf(e,f,s!==null?s.memoizedProps:f)),l&1024&&(Rf=!0);break;case 6:if(si(i,e),ri(e),l&4){if(e.stateNode===null)throw Error(a(162));l=e.memoizedProps,s=e.stateNode;try{s.nodeValue=l}catch(rt){Ge(e,e.return,rt)}}break;case 3:if(hc=null,f=Ci,Ci=uc(i.containerInfo),si(i,e),Ci=f,ri(e),l&4&&s!==null&&s.memoizedState.isDehydrated)try{Go(i.containerInfo)}catch(rt){Ge(e,e.return,rt)}Rf&&(Rf=!1,j0(e));break;case 4:l=Ci,Ci=uc(e.stateNode.containerInfo),si(i,e),ri(e),Ci=l;break;case 12:si(i,e),ri(e);break;case 13:si(i,e),ri(e),e.child.flags&8192&&e.memoizedState!==null!=(s!==null&&s.memoizedState!==null)&&(Of=Ht()),l&4&&(l=e.updateQueue,l!==null&&(e.updateQueue=null,wf(e,l)));break;case 22:f=e.memoizedState!==null;var G=s!==null&&s.memoizedState!==null,$=ca,pt=cn;if(ca=$||f,cn=pt||G,si(i,e),cn=pt,ca=$,ri(e),l&8192)t:for(i=e.stateNode,i._visibility=f?i._visibility&-2:i._visibility|1,f&&(s===null||G||ca||cn||_s(e)),s=null,i=e;;){if(i.tag===5||i.tag===26){if(s===null){G=s=i;try{if(d=G.stateNode,f)E=d.style,typeof E.setProperty=="function"?E.setProperty("display","none","important"):E.display="none";else{w=G.stateNode;var vt=G.memoizedProps.style,at=vt!=null&&vt.hasOwnProperty("display")?vt.display:null;w.style.display=at==null||typeof at=="boolean"?"":(""+at).trim()}}catch(rt){Ge(G,G.return,rt)}}}else if(i.tag===6){if(s===null){G=i;try{G.stateNode.nodeValue=f?"":G.memoizedProps}catch(rt){Ge(G,G.return,rt)}}}else if((i.tag!==22&&i.tag!==23||i.memoizedState===null||i===e)&&i.child!==null){i.child.return=i,i=i.child;continue}if(i===e)break t;for(;i.sibling===null;){if(i.return===null||i.return===e)break t;s===i&&(s=null),i=i.return}s===i&&(s=null),i.sibling.return=i.return,i=i.sibling}l&4&&(l=e.updateQueue,l!==null&&(s=l.retryQueue,s!==null&&(l.retryQueue=null,wf(e,s))));break;case 19:si(i,e),ri(e),l&4&&(l=e.updateQueue,l!==null&&(e.updateQueue=null,wf(e,l)));break;case 30:break;case 21:break;default:si(i,e),ri(e)}}function ri(e){var i=e.flags;if(i&2){try{for(var s,l=e.return;l!==null;){if(B0(l)){s=l;break}l=l.return}if(s==null)throw Error(a(160));switch(s.tag){case 27:var f=s.stateNode,d=Tf(e);Ql(e,d,f);break;case 5:var E=s.stateNode;s.flags&32&&(Zn(E,""),s.flags&=-33);var w=Tf(e);Ql(e,w,E);break;case 3:case 4:var G=s.stateNode.containerInfo,$=Tf(e);Af(e,$,G);break;default:throw Error(a(161))}}catch(pt){Ge(e,e.return,pt)}e.flags&=-3}i&4096&&(e.flags&=-4097)}function j0(e){if(e.subtreeFlags&1024)for(e=e.child;e!==null;){var i=e;j0(i),i.tag===5&&i.flags&1024&&i.stateNode.reset(),e=e.sibling}}function Ua(e,i){if(i.subtreeFlags&8772)for(i=i.child;i!==null;)H0(e,i.alternate,i),i=i.sibling}function _s(e){for(e=e.child;e!==null;){var i=e;switch(i.tag){case 0:case 11:case 14:case 15:Da(4,i,i.return),_s(i);break;case 1:Vi(i,i.return);var s=i.stateNode;typeof s.componentWillUnmount=="function"&&P0(i,i.return,s),_s(i);break;case 27:Oo(i.stateNode);case 26:case 5:Vi(i,i.return),_s(i);break;case 22:i.memoizedState===null&&_s(i);break;case 30:_s(i);break;default:_s(i)}e=e.sibling}}function Na(e,i,s){for(s=s&&(i.subtreeFlags&8772)!==0,i=i.child;i!==null;){var l=i.alternate,f=e,d=i,E=d.flags;switch(d.tag){case 0:case 11:case 15:Na(f,d,s),bo(4,d);break;case 1:if(Na(f,d,s),l=d,f=l.stateNode,typeof f.componentDidMount=="function")try{f.componentDidMount()}catch($){Ge(l,l.return,$)}if(l=d,f=l.updateQueue,f!==null){var w=l.stateNode;try{var G=f.shared.hiddenCallbacks;if(G!==null)for(f.shared.hiddenCallbacks=null,f=0;f<G.length;f++)ym(G[f],w)}catch($){Ge(l,l.return,$)}}s&&E&64&&O0(d),To(d,d.return);break;case 27:I0(d);case 26:case 5:Na(f,d,s),s&&l===null&&E&4&&z0(d),To(d,d.return);break;case 12:Na(f,d,s);break;case 13:Na(f,d,s),s&&E&4&&V0(f,d);break;case 22:d.memoizedState===null&&Na(f,d,s),To(d,d.return);break;case 30:break;default:Na(f,d,s)}i=i.sibling}}function Cf(e,i){var s=null;e!==null&&e.memoizedState!==null&&e.memoizedState.cachePool!==null&&(s=e.memoizedState.cachePool.pool),e=null,i.memoizedState!==null&&i.memoizedState.cachePool!==null&&(e=i.memoizedState.cachePool.pool),e!==s&&(e!=null&&e.refCount++,s!=null&&co(s))}function Df(e,i){e=null,i.alternate!==null&&(e=i.alternate.memoizedState.cache),i=i.memoizedState.cache,i!==e&&(i.refCount++,e!=null&&co(e))}function Xi(e,i,s,l){if(i.subtreeFlags&10256)for(i=i.child;i!==null;)W0(e,i,s,l),i=i.sibling}function W0(e,i,s,l){var f=i.flags;switch(i.tag){case 0:case 11:case 15:Xi(e,i,s,l),f&2048&&bo(9,i);break;case 1:Xi(e,i,s,l);break;case 3:Xi(e,i,s,l),f&2048&&(e=null,i.alternate!==null&&(e=i.alternate.memoizedState.cache),i=i.memoizedState.cache,i!==e&&(i.refCount++,e!=null&&co(e)));break;case 12:if(f&2048){Xi(e,i,s,l),e=i.stateNode;try{var d=i.memoizedProps,E=d.id,w=d.onPostCommit;typeof w=="function"&&w(E,i.alternate===null?"mount":"update",e.passiveEffectDuration,-0)}catch(G){Ge(i,i.return,G)}}else Xi(e,i,s,l);break;case 13:Xi(e,i,s,l);break;case 23:break;case 22:d=i.stateNode,E=i.alternate,i.memoizedState!==null?d._visibility&2?Xi(e,i,s,l):Ao(e,i):d._visibility&2?Xi(e,i,s,l):(d._visibility|=2,ar(e,i,s,l,(i.subtreeFlags&10256)!==0)),f&2048&&Cf(E,i);break;case 24:Xi(e,i,s,l),f&2048&&Df(i.alternate,i);break;default:Xi(e,i,s,l)}}function ar(e,i,s,l,f){for(f=f&&(i.subtreeFlags&10256)!==0,i=i.child;i!==null;){var d=e,E=i,w=s,G=l,$=E.flags;switch(E.tag){case 0:case 11:case 15:ar(d,E,w,G,f),bo(8,E);break;case 23:break;case 22:var pt=E.stateNode;E.memoizedState!==null?pt._visibility&2?ar(d,E,w,G,f):Ao(d,E):(pt._visibility|=2,ar(d,E,w,G,f)),f&&$&2048&&Cf(E.alternate,E);break;case 24:ar(d,E,w,G,f),f&&$&2048&&Df(E.alternate,E);break;default:ar(d,E,w,G,f)}i=i.sibling}}function Ao(e,i){if(i.subtreeFlags&10256)for(i=i.child;i!==null;){var s=e,l=i,f=l.flags;switch(l.tag){case 22:Ao(s,l),f&2048&&Cf(l.alternate,l);break;case 24:Ao(s,l),f&2048&&Df(l.alternate,l);break;default:Ao(s,l)}i=i.sibling}}var Ro=8192;function sr(e){if(e.subtreeFlags&Ro)for(e=e.child;e!==null;)q0(e),e=e.sibling}function q0(e){switch(e.tag){case 26:sr(e),e.flags&Ro&&e.memoizedState!==null&&$x(Ci,e.memoizedState,e.memoizedProps);break;case 5:sr(e);break;case 3:case 4:var i=Ci;Ci=uc(e.stateNode.containerInfo),sr(e),Ci=i;break;case 22:e.memoizedState===null&&(i=e.alternate,i!==null&&i.memoizedState!==null?(i=Ro,Ro=16777216,sr(e),Ro=i):sr(e));break;default:sr(e)}}function Y0(e){var i=e.alternate;if(i!==null&&(e=i.child,e!==null)){i.child=null;do i=e.sibling,e.sibling=null,e=i;while(e!==null)}}function wo(e){var i=e.deletions;if((e.flags&16)!==0){if(i!==null)for(var s=0;s<i.length;s++){var l=i[s];Tn=l,K0(l,e)}Y0(e)}if(e.subtreeFlags&10256)for(e=e.child;e!==null;)Z0(e),e=e.sibling}function Z0(e){switch(e.tag){case 0:case 11:case 15:wo(e),e.flags&2048&&Da(9,e,e.return);break;case 3:wo(e);break;case 12:wo(e);break;case 22:var i=e.stateNode;e.memoizedState!==null&&i._visibility&2&&(e.return===null||e.return.tag!==13)?(i._visibility&=-3,Jl(e)):wo(e);break;default:wo(e)}}function Jl(e){var i=e.deletions;if((e.flags&16)!==0){if(i!==null)for(var s=0;s<i.length;s++){var l=i[s];Tn=l,K0(l,e)}Y0(e)}for(e=e.child;e!==null;){switch(i=e,i.tag){case 0:case 11:case 15:Da(8,i,i.return),Jl(i);break;case 22:s=i.stateNode,s._visibility&2&&(s._visibility&=-3,Jl(i));break;default:Jl(i)}e=e.sibling}}function K0(e,i){for(;Tn!==null;){var s=Tn;switch(s.tag){case 0:case 11:case 15:Da(8,s,i);break;case 23:case 22:if(s.memoizedState!==null&&s.memoizedState.cachePool!==null){var l=s.memoizedState.cachePool.pool;l!=null&&l.refCount++}break;case 24:co(s.memoizedState.cache)}if(l=s.child,l!==null)l.return=s,Tn=l;else t:for(s=e;Tn!==null;){l=Tn;var f=l.sibling,d=l.return;if(k0(l),l===s){Tn=null;break t}if(f!==null){f.return=d,Tn=f;break t}Tn=d}}}var mx={getCacheForType:function(e){var i=zn(vn),s=i.data.get(e);return s===void 0&&(s=e(),i.data.set(e,s)),s}},gx=typeof WeakMap=="function"?WeakMap:Map,Oe=0,We=null,xe=null,be=0,Pe=0,oi=null,La=!1,rr=!1,Uf=!1,fa=0,rn=0,Oa=0,xs=0,Nf=0,Si=0,or=0,Co=null,$n=null,Lf=!1,Of=0,$l=1/0,tc=null,Pa=null,Un=0,za=null,lr=null,cr=0,Pf=0,zf=null,Q0=null,Do=0,Bf=null;function li(){if((Oe&2)!==0&&be!==0)return be&-be;if(H.T!==null){var e=Ks;return e!==0?e:Xf()}return Re()}function J0(){Si===0&&(Si=(be&536870912)===0||Ue?j():536870912);var e=yi.current;return e!==null&&(e.flags|=32),Si}function ci(e,i,s){(e===We&&(Pe===2||Pe===9)||e.cancelPendingCommit!==null)&&(ur(e,0),Ba(e,be,Si,!1)),It(e,s),((Oe&2)===0||e!==We)&&(e===We&&((Oe&2)===0&&(xs|=s),rn===4&&Ba(e,be,Si,!1)),ji(e))}function $0(e,i,s){if((Oe&6)!==0)throw Error(a(327));var l=!s&&(i&124)===0&&(i&e.expiredLanes)===0||Ut(e,i),f=l?xx(e,i):Hf(e,i,!0),d=l;do{if(f===0){rr&&!l&&Ba(e,i,0,!1);break}else{if(s=e.current.alternate,d&&!vx(s)){f=Hf(e,i,!1),d=!1;continue}if(f===2){if(d=i,e.errorRecoveryDisabledLanes&d)var E=0;else E=e.pendingLanes&-536870913,E=E!==0?E:E&536870912?536870912:0;if(E!==0){i=E;t:{var w=e;f=Co;var G=w.current.memoizedState.isDehydrated;if(G&&(ur(w,E).flags|=256),E=Hf(w,E,!1),E!==2){if(Uf&&!G){w.errorRecoveryDisabledLanes|=d,xs|=d,f=4;break t}d=$n,$n=f,d!==null&&($n===null?$n=d:$n.push.apply($n,d))}f=E}if(d=!1,f!==2)continue}}if(f===1){ur(e,0),Ba(e,i,0,!0);break}t:{switch(l=e,d=f,d){case 0:case 1:throw Error(a(345));case 4:if((i&4194048)!==i)break;case 6:Ba(l,i,Si,!La);break t;case 2:$n=null;break;case 3:case 5:break;default:throw Error(a(329))}if((i&62914560)===i&&(f=Of+300-Ht(),10<f)){if(Ba(l,i,Si,!La),Xt(l,0,!0)!==0)break t;l.timeoutHandle=wg(tg.bind(null,l,s,$n,tc,Lf,i,Si,xs,or,La,d,2,-0,0),f);break t}tg(l,s,$n,tc,Lf,i,Si,xs,or,La,d,0,-0,0)}}break}while(!0);ji(e)}function tg(e,i,s,l,f,d,E,w,G,$,pt,vt,at,rt){if(e.timeoutHandle=-1,vt=i.subtreeFlags,(vt&8192||(vt&16785408)===16785408)&&(Bo={stylesheets:null,count:0,unsuspend:Jx},q0(i),vt=ty(),vt!==null)){e.cancelPendingCommit=vt(og.bind(null,e,i,d,s,l,f,E,w,G,pt,1,at,rt)),Ba(e,d,E,!$);return}og(e,i,d,s,l,f,E,w,G)}function vx(e){for(var i=e;;){var s=i.tag;if((s===0||s===11||s===15)&&i.flags&16384&&(s=i.updateQueue,s!==null&&(s=s.stores,s!==null)))for(var l=0;l<s.length;l++){var f=s[l],d=f.getSnapshot;f=f.value;try{if(!ii(d(),f))return!1}catch{return!1}}if(s=i.child,i.subtreeFlags&16384&&s!==null)s.return=i,i=s;else{if(i===e)break;for(;i.sibling===null;){if(i.return===null||i.return===e)return!0;i=i.return}i.sibling.return=i.return,i=i.sibling}}return!0}function Ba(e,i,s,l){i&=~Nf,i&=~xs,e.suspendedLanes|=i,e.pingedLanes&=~i,l&&(e.warmLanes|=i),l=e.expirationTimes;for(var f=i;0<f;){var d=31-Bt(f),E=1<<d;l[d]=-1,f&=~E}s!==0&&_t(e,s,i)}function ec(){return(Oe&6)===0?(Uo(0),!1):!0}function If(){if(xe!==null){if(Pe===0)var e=xe.return;else e=xe,ia=ds=null,tf(e),nr=null,So=0,e=xe;for(;e!==null;)L0(e.alternate,e),e=e.return;xe=null}}function ur(e,i){var s=e.timeoutHandle;s!==-1&&(e.timeoutHandle=-1,Px(s)),s=e.cancelPendingCommit,s!==null&&(e.cancelPendingCommit=null,s()),If(),We=e,xe=s=ta(e.current,null),be=i,Pe=0,oi=null,La=!1,rr=Ut(e,i),Uf=!1,or=Si=Nf=xs=Oa=rn=0,$n=Co=null,Lf=!1,(i&8)!==0&&(i|=i&32);var l=e.entangledLanes;if(l!==0)for(e=e.entanglements,l&=i;0<l;){var f=31-Bt(l),d=1<<f;i|=e[f],l&=~d}return fa=i,El(),s}function eg(e,i){me=null,H.H=Gl,i===fo||i===Nl?(i=_m(),Pe=3):i===mm?(i=_m(),Pe=4):Pe=i===x0?8:i!==null&&typeof i=="object"&&typeof i.then=="function"?6:1,oi=i,xe===null&&(rn=1,ql(e,gi(i,e.current)))}function ng(){var e=H.H;return H.H=Gl,e===null?Gl:e}function ig(){var e=H.A;return H.A=mx,e}function Ff(){rn=4,La||(be&4194048)!==be&&yi.current!==null||(rr=!0),(Oa&134217727)===0&&(xs&134217727)===0||We===null||Ba(We,be,Si,!1)}function Hf(e,i,s){var l=Oe;Oe|=2;var f=ng(),d=ig();(We!==e||be!==i)&&(tc=null,ur(e,i)),i=!1;var E=rn;t:do try{if(Pe!==0&&xe!==null){var w=xe,G=oi;switch(Pe){case 8:If(),E=6;break t;case 3:case 2:case 9:case 6:yi.current===null&&(i=!0);var $=Pe;if(Pe=0,oi=null,fr(e,w,G,$),s&&rr){E=0;break t}break;default:$=Pe,Pe=0,oi=null,fr(e,w,G,$)}}_x(),E=rn;break}catch(pt){eg(e,pt)}while(!0);return i&&e.shellSuspendCounter++,ia=ds=null,Oe=l,H.H=f,H.A=d,xe===null&&(We=null,be=0,El()),E}function _x(){for(;xe!==null;)ag(xe)}function xx(e,i){var s=Oe;Oe|=2;var l=ng(),f=ig();We!==e||be!==i?(tc=null,$l=Ht()+500,ur(e,i)):rr=Ut(e,i);t:do try{if(Pe!==0&&xe!==null){i=xe;var d=oi;e:switch(Pe){case 1:Pe=0,oi=null,fr(e,i,d,1);break;case 2:case 9:if(gm(d)){Pe=0,oi=null,sg(i);break}i=function(){Pe!==2&&Pe!==9||We!==e||(Pe=7),ji(e)},d.then(i,i);break t;case 3:Pe=7;break t;case 4:Pe=5;break t;case 7:gm(d)?(Pe=0,oi=null,sg(i)):(Pe=0,oi=null,fr(e,i,d,7));break;case 5:var E=null;switch(xe.tag){case 26:E=xe.memoizedState;case 5:case 27:var w=xe;if(!E||Hg(E)){Pe=0,oi=null;var G=w.sibling;if(G!==null)xe=G;else{var $=w.return;$!==null?(xe=$,nc($)):xe=null}break e}}Pe=0,oi=null,fr(e,i,d,5);break;case 6:Pe=0,oi=null,fr(e,i,d,6);break;case 8:If(),rn=6;break t;default:throw Error(a(462))}}yx();break}catch(pt){eg(e,pt)}while(!0);return ia=ds=null,H.H=l,H.A=f,Oe=s,xe!==null?0:(We=null,be=0,El(),rn)}function yx(){for(;xe!==null&&!$t();)ag(xe)}function ag(e){var i=U0(e.alternate,e,fa);e.memoizedProps=e.pendingProps,i===null?nc(e):xe=i}function sg(e){var i=e,s=i.alternate;switch(i.tag){case 15:case 0:i=T0(s,i,i.pendingProps,i.type,void 0,be);break;case 11:i=T0(s,i,i.pendingProps,i.type.render,i.ref,be);break;case 5:tf(i);default:L0(s,i),i=xe=rm(i,fa),i=U0(s,i,fa)}e.memoizedProps=e.pendingProps,i===null?nc(e):xe=i}function fr(e,i,s,l){ia=ds=null,tf(i),nr=null,So=0;var f=i.return;try{if(cx(e,f,i,s,be)){rn=1,ql(e,gi(s,e.current)),xe=null;return}}catch(d){if(f!==null)throw xe=f,d;rn=1,ql(e,gi(s,e.current)),xe=null;return}i.flags&32768?(Ue||l===1?e=!0:rr||(be&536870912)!==0?e=!1:(La=e=!0,(l===2||l===9||l===3||l===6)&&(l=yi.current,l!==null&&l.tag===13&&(l.flags|=16384))),rg(i,e)):nc(i)}function nc(e){var i=e;do{if((i.flags&32768)!==0){rg(i,La);return}e=i.return;var s=fx(i.alternate,i,fa);if(s!==null){xe=s;return}if(i=i.sibling,i!==null){xe=i;return}xe=i=e}while(i!==null);rn===0&&(rn=5)}function rg(e,i){do{var s=hx(e.alternate,e);if(s!==null){s.flags&=32767,xe=s;return}if(s=e.return,s!==null&&(s.flags|=32768,s.subtreeFlags=0,s.deletions=null),!i&&(e=e.sibling,e!==null)){xe=e;return}xe=e=s}while(e!==null);rn=6,xe=null}function og(e,i,s,l,f,d,E,w,G){e.cancelPendingCommit=null;do ic();while(Un!==0);if((Oe&6)!==0)throw Error(a(327));if(i!==null){if(i===e.current)throw Error(a(177));if(d=i.lanes|i.childLanes,d|=Cu,Tt(e,s,d,E,w,G),e===We&&(xe=We=null,be=0),lr=i,za=e,cr=s,Pf=d,zf=f,Q0=l,(i.subtreeFlags&10256)!==0||(i.flags&10256)!==0?(e.callbackNode=null,e.callbackPriority=0,bx($e,function(){return hg(),null})):(e.callbackNode=null,e.callbackPriority=0),l=(i.flags&13878)!==0,(i.subtreeFlags&13878)!==0||l){l=H.T,H.T=null,f=K.p,K.p=2,E=Oe,Oe|=4;try{dx(e,i,s)}finally{Oe=E,K.p=f,H.T=l}}Un=1,lg(),cg(),ug()}}function lg(){if(Un===1){Un=0;var e=za,i=lr,s=(i.flags&13878)!==0;if((i.subtreeFlags&13878)!==0||s){s=H.T,H.T=null;var l=K.p;K.p=2;var f=Oe;Oe|=4;try{X0(i,e);var d=Jf,E=Kp(e.containerInfo),w=d.focusedElem,G=d.selectionRange;if(E!==w&&w&&w.ownerDocument&&Zp(w.ownerDocument.documentElement,w)){if(G!==null&&bu(w)){var $=G.start,pt=G.end;if(pt===void 0&&(pt=$),"selectionStart"in w)w.selectionStart=$,w.selectionEnd=Math.min(pt,w.value.length);else{var vt=w.ownerDocument||document,at=vt&&vt.defaultView||window;if(at.getSelection){var rt=at.getSelection(),ae=w.textContent.length,ee=Math.min(G.start,ae),Fe=G.end===void 0?ee:Math.min(G.end,ae);!rt.extend&&ee>Fe&&(E=Fe,Fe=ee,ee=E);var q=Yp(w,ee),X=Yp(w,Fe);if(q&&X&&(rt.rangeCount!==1||rt.anchorNode!==q.node||rt.anchorOffset!==q.offset||rt.focusNode!==X.node||rt.focusOffset!==X.offset)){var J=vt.createRange();J.setStart(q.node,q.offset),rt.removeAllRanges(),ee>Fe?(rt.addRange(J),rt.extend(X.node,X.offset)):(J.setEnd(X.node,X.offset),rt.addRange(J))}}}}for(vt=[],rt=w;rt=rt.parentNode;)rt.nodeType===1&&vt.push({element:rt,left:rt.scrollLeft,top:rt.scrollTop});for(typeof w.focus=="function"&&w.focus(),w=0;w<vt.length;w++){var gt=vt[w];gt.element.scrollLeft=gt.left,gt.element.scrollTop=gt.top}}mc=!!Qf,Jf=Qf=null}finally{Oe=f,K.p=l,H.T=s}}e.current=i,Un=2}}function cg(){if(Un===2){Un=0;var e=za,i=lr,s=(i.flags&8772)!==0;if((i.subtreeFlags&8772)!==0||s){s=H.T,H.T=null;var l=K.p;K.p=2;var f=Oe;Oe|=4;try{H0(e,i.alternate,i)}finally{Oe=f,K.p=l,H.T=s}}Un=3}}function ug(){if(Un===4||Un===3){Un=0,Ae();var e=za,i=lr,s=cr,l=Q0;(i.subtreeFlags&10256)!==0||(i.flags&10256)!==0?Un=5:(Un=0,lr=za=null,fg(e,e.pendingLanes));var f=e.pendingLanes;if(f===0&&(Pa=null),Le(s),i=i.stateNode,xt&&typeof xt.onCommitFiberRoot=="function")try{xt.onCommitFiberRoot(dt,i,void 0,(i.current.flags&128)===128)}catch{}if(l!==null){i=H.T,f=K.p,K.p=2,H.T=null;try{for(var d=e.onRecoverableError,E=0;E<l.length;E++){var w=l[E];d(w.value,{componentStack:w.stack})}}finally{H.T=i,K.p=f}}(cr&3)!==0&&ic(),ji(e),f=e.pendingLanes,(s&4194090)!==0&&(f&42)!==0?e===Bf?Do++:(Do=0,Bf=e):Do=0,Uo(0)}}function fg(e,i){(e.pooledCacheLanes&=i)===0&&(i=e.pooledCache,i!=null&&(e.pooledCache=null,co(i)))}function ic(e){return lg(),cg(),ug(),hg()}function hg(){if(Un!==5)return!1;var e=za,i=Pf;Pf=0;var s=Le(cr),l=H.T,f=K.p;try{K.p=32>s?32:s,H.T=null,s=zf,zf=null;var d=za,E=cr;if(Un=0,lr=za=null,cr=0,(Oe&6)!==0)throw Error(a(331));var w=Oe;if(Oe|=4,Z0(d.current),W0(d,d.current,E,s),Oe=w,Uo(0,!1),xt&&typeof xt.onPostCommitFiberRoot=="function")try{xt.onPostCommitFiberRoot(dt,d)}catch{}return!0}finally{K.p=f,H.T=l,fg(e,i)}}function dg(e,i,s){i=gi(s,i),i=mf(e.stateNode,i,2),e=Aa(e,i,2),e!==null&&(It(e,2),ji(e))}function Ge(e,i,s){if(e.tag===3)dg(e,e,s);else for(;i!==null;){if(i.tag===3){dg(i,e,s);break}else if(i.tag===1){var l=i.stateNode;if(typeof i.type.getDerivedStateFromError=="function"||typeof l.componentDidCatch=="function"&&(Pa===null||!Pa.has(l))){e=gi(s,e),s=v0(2),l=Aa(i,s,2),l!==null&&(_0(s,l,i,e),It(l,2),ji(l));break}}i=i.return}}function kf(e,i,s){var l=e.pingCache;if(l===null){l=e.pingCache=new gx;var f=new Set;l.set(i,f)}else f=l.get(i),f===void 0&&(f=new Set,l.set(i,f));f.has(s)||(Uf=!0,f.add(s),e=Sx.bind(null,e,i,s),i.then(e,e))}function Sx(e,i,s){var l=e.pingCache;l!==null&&l.delete(i),e.pingedLanes|=e.suspendedLanes&s,e.warmLanes&=~s,We===e&&(be&s)===s&&(rn===4||rn===3&&(be&62914560)===be&&300>Ht()-Of?(Oe&2)===0&&ur(e,0):Nf|=s,or===be&&(or=0)),ji(e)}function pg(e,i){i===0&&(i=Rt()),e=Ws(e,i),e!==null&&(It(e,i),ji(e))}function Mx(e){var i=e.memoizedState,s=0;i!==null&&(s=i.retryLane),pg(e,s)}function Ex(e,i){var s=0;switch(e.tag){case 13:var l=e.stateNode,f=e.memoizedState;f!==null&&(s=f.retryLane);break;case 19:l=e.stateNode;break;case 22:l=e.stateNode._retryCache;break;default:throw Error(a(314))}l!==null&&l.delete(i),pg(e,s)}function bx(e,i){return V(e,i)}var ac=null,hr=null,Gf=!1,sc=!1,Vf=!1,ys=0;function ji(e){e!==hr&&e.next===null&&(hr===null?ac=hr=e:hr=hr.next=e),sc=!0,Gf||(Gf=!0,Ax())}function Uo(e,i){if(!Vf&&sc){Vf=!0;do for(var s=!1,l=ac;l!==null;){if(e!==0){var f=l.pendingLanes;if(f===0)var d=0;else{var E=l.suspendedLanes,w=l.pingedLanes;d=(1<<31-Bt(42|e)+1)-1,d&=f&~(E&~w),d=d&201326741?d&201326741|1:d?d|2:0}d!==0&&(s=!0,_g(l,d))}else d=be,d=Xt(l,l===We?d:0,l.cancelPendingCommit!==null||l.timeoutHandle!==-1),(d&3)===0||Ut(l,d)||(s=!0,_g(l,d));l=l.next}while(s);Vf=!1}}function Tx(){mg()}function mg(){sc=Gf=!1;var e=0;ys!==0&&(Ox()&&(e=ys),ys=0);for(var i=Ht(),s=null,l=ac;l!==null;){var f=l.next,d=gg(l,i);d===0?(l.next=null,s===null?ac=f:s.next=f,f===null&&(hr=s)):(s=l,(e!==0||(d&3)!==0)&&(sc=!0)),l=f}Uo(e)}function gg(e,i){for(var s=e.suspendedLanes,l=e.pingedLanes,f=e.expirationTimes,d=e.pendingLanes&-62914561;0<d;){var E=31-Bt(d),w=1<<E,G=f[E];G===-1?((w&s)===0||(w&l)!==0)&&(f[E]=oe(w,i)):G<=i&&(e.expiredLanes|=w),d&=~w}if(i=We,s=be,s=Xt(e,e===i?s:0,e.cancelPendingCommit!==null||e.timeoutHandle!==-1),l=e.callbackNode,s===0||e===i&&(Pe===2||Pe===9)||e.cancelPendingCommit!==null)return l!==null&&l!==null&&Ne(l),e.callbackNode=null,e.callbackPriority=0;if((s&3)===0||Ut(e,s)){if(i=s&-s,i===e.callbackPriority)return i;switch(l!==null&&Ne(l),Le(s)){case 2:case 8:s=le;break;case 32:s=$e;break;case 268435456:s=z;break;default:s=$e}return l=vg.bind(null,e),s=V(s,l),e.callbackPriority=i,e.callbackNode=s,i}return l!==null&&l!==null&&Ne(l),e.callbackPriority=2,e.callbackNode=null,2}function vg(e,i){if(Un!==0&&Un!==5)return e.callbackNode=null,e.callbackPriority=0,null;var s=e.callbackNode;if(ic()&&e.callbackNode!==s)return null;var l=be;return l=Xt(e,e===We?l:0,e.cancelPendingCommit!==null||e.timeoutHandle!==-1),l===0?null:($0(e,l,i),gg(e,Ht()),e.callbackNode!=null&&e.callbackNode===s?vg.bind(null,e):null)}function _g(e,i){if(ic())return null;$0(e,i,!0)}function Ax(){zx(function(){(Oe&6)!==0?V(kt,Tx):mg()})}function Xf(){return ys===0&&(ys=j()),ys}function xg(e){return e==null||typeof e=="symbol"||typeof e=="boolean"?null:typeof e=="function"?e:gl(""+e)}function yg(e,i){var s=i.ownerDocument.createElement("input");return s.name=i.name,s.value=i.value,e.id&&s.setAttribute("form",e.id),i.parentNode.insertBefore(s,i),e=new FormData(e),s.parentNode.removeChild(s),e}function Rx(e,i,s,l,f){if(i==="submit"&&s&&s.stateNode===f){var d=xg((f[nn]||null).action),E=l.submitter;E&&(i=(i=E[nn]||null)?xg(i.formAction):E.getAttribute("formAction"),i!==null&&(d=i,E=null));var w=new yl("action","action",null,l,f);e.push({event:w,listeners:[{instance:null,listener:function(){if(l.defaultPrevented){if(ys!==0){var G=E?yg(f,E):new FormData(f);uf(s,{pending:!0,data:G,method:f.method,action:d},null,G)}}else typeof d=="function"&&(w.preventDefault(),G=E?yg(f,E):new FormData(f),uf(s,{pending:!0,data:G,method:f.method,action:d},d,G))},currentTarget:f}]})}}for(var jf=0;jf<wu.length;jf++){var Wf=wu[jf],wx=Wf.toLowerCase(),Cx=Wf[0].toUpperCase()+Wf.slice(1);wi(wx,"on"+Cx)}wi($p,"onAnimationEnd"),wi(tm,"onAnimationIteration"),wi(em,"onAnimationStart"),wi("dblclick","onDoubleClick"),wi("focusin","onFocus"),wi("focusout","onBlur"),wi(W1,"onTransitionRun"),wi(q1,"onTransitionStart"),wi(Y1,"onTransitionCancel"),wi(nm,"onTransitionEnd"),W("onMouseEnter",["mouseout","mouseover"]),W("onMouseLeave",["mouseout","mouseover"]),W("onPointerEnter",["pointerout","pointerover"]),W("onPointerLeave",["pointerout","pointerover"]),U("onChange","change click focusin focusout input keydown keyup selectionchange".split(" ")),U("onSelect","focusout contextmenu dragend focusin keydown keyup mousedown mouseup selectionchange".split(" ")),U("onBeforeInput",["compositionend","keypress","textInput","paste"]),U("onCompositionEnd","compositionend focusout keydown keypress keyup mousedown".split(" ")),U("onCompositionStart","compositionstart focusout keydown keypress keyup mousedown".split(" ")),U("onCompositionUpdate","compositionupdate focusout keydown keypress keyup mousedown".split(" "));var No="abort canplay canplaythrough durationchange emptied encrypted ended error loadeddata loadedmetadata loadstart pause play playing progress ratechange resize seeked seeking stalled suspend timeupdate volumechange waiting".split(" "),Dx=new Set("beforetoggle cancel close invalid load scroll scrollend toggle".split(" ").concat(No));function Sg(e,i){i=(i&4)!==0;for(var s=0;s<e.length;s++){var l=e[s],f=l.event;l=l.listeners;t:{var d=void 0;if(i)for(var E=l.length-1;0<=E;E--){var w=l[E],G=w.instance,$=w.currentTarget;if(w=w.listener,G!==d&&f.isPropagationStopped())break t;d=w,f.currentTarget=$;try{d(f)}catch(pt){Wl(pt)}f.currentTarget=null,d=G}else for(E=0;E<l.length;E++){if(w=l[E],G=w.instance,$=w.currentTarget,w=w.listener,G!==d&&f.isPropagationStopped())break t;d=w,f.currentTarget=$;try{d(f)}catch(pt){Wl(pt)}f.currentTarget=null,d=G}}}}function ye(e,i){var s=i[zs];s===void 0&&(s=i[zs]=new Set);var l=e+"__bubble";s.has(l)||(Mg(i,e,2,!1),s.add(l))}function qf(e,i,s){var l=0;i&&(l|=4),Mg(s,e,l,i)}var rc="_reactListening"+Math.random().toString(36).slice(2);function Yf(e){if(!e[rc]){e[rc]=!0,pl.forEach(function(s){s!=="selectionchange"&&(Dx.has(s)||qf(s,!1,e),qf(s,!0,e))});var i=e.nodeType===9?e:e.ownerDocument;i===null||i[rc]||(i[rc]=!0,qf("selectionchange",!1,i))}}function Mg(e,i,s,l){switch(Wg(i)){case 2:var f=iy;break;case 8:f=ay;break;default:f=lh}s=f.bind(null,i,s,e),f=void 0,!mu||i!=="touchstart"&&i!=="touchmove"&&i!=="wheel"||(f=!0),l?f!==void 0?e.addEventListener(i,s,{capture:!0,passive:f}):e.addEventListener(i,s,!0):f!==void 0?e.addEventListener(i,s,{passive:f}):e.addEventListener(i,s,!1)}function Zf(e,i,s,l,f){var d=l;if((i&1)===0&&(i&2)===0&&l!==null)t:for(;;){if(l===null)return;var E=l.tag;if(E===3||E===4){var w=l.stateNode.containerInfo;if(w===f)break;if(E===4)for(E=l.return;E!==null;){var G=E.tag;if((G===3||G===4)&&E.stateNode.containerInfo===f)return;E=E.return}for(;w!==null;){if(E=Ji(w),E===null)return;if(G=E.tag,G===5||G===6||G===26||G===27){l=d=E;continue t}w=w.parentNode}}l=l.return}Cp(function(){var $=d,pt=du(s),vt=[];t:{var at=im.get(e);if(at!==void 0){var rt=yl,ae=e;switch(e){case"keypress":if(_l(s)===0)break t;case"keydown":case"keyup":rt=b1;break;case"focusin":ae="focus",rt=xu;break;case"focusout":ae="blur",rt=xu;break;case"beforeblur":case"afterblur":rt=xu;break;case"click":if(s.button===2)break t;case"auxclick":case"dblclick":case"mousedown":case"mousemove":case"mouseup":case"mouseout":case"mouseover":case"contextmenu":rt=Np;break;case"drag":case"dragend":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"dragstart":case"drop":rt=h1;break;case"touchcancel":case"touchend":case"touchmove":case"touchstart":rt=R1;break;case $p:case tm:case em:rt=m1;break;case nm:rt=C1;break;case"scroll":case"scrollend":rt=u1;break;case"wheel":rt=U1;break;case"copy":case"cut":case"paste":rt=v1;break;case"gotpointercapture":case"lostpointercapture":case"pointercancel":case"pointerdown":case"pointermove":case"pointerout":case"pointerover":case"pointerup":rt=Op;break;case"toggle":case"beforetoggle":rt=L1}var ee=(i&4)!==0,Fe=!ee&&(e==="scroll"||e==="scrollend"),q=ee?at!==null?at+"Capture":null:at;ee=[];for(var X=$,J;X!==null;){var gt=X;if(J=gt.stateNode,gt=gt.tag,gt!==5&&gt!==26&&gt!==27||J===null||q===null||(gt=Kr(X,q),gt!=null&&ee.push(Lo(X,gt,J))),Fe)break;X=X.return}0<ee.length&&(at=new rt(at,ae,null,s,pt),vt.push({event:at,listeners:ee}))}}if((i&7)===0){t:{if(at=e==="mouseover"||e==="pointerover",rt=e==="mouseout"||e==="pointerout",at&&s!==hu&&(ae=s.relatedTarget||s.fromElement)&&(Ji(ae)||ae[Fi]))break t;if((rt||at)&&(at=pt.window===pt?pt:(at=pt.ownerDocument)?at.defaultView||at.parentWindow:window,rt?(ae=s.relatedTarget||s.toElement,rt=$,ae=ae?Ji(ae):null,ae!==null&&(Fe=c(ae),ee=ae.tag,ae!==Fe||ee!==5&&ee!==27&&ee!==6)&&(ae=null)):(rt=null,ae=$),rt!==ae)){if(ee=Np,gt="onMouseLeave",q="onMouseEnter",X="mouse",(e==="pointerout"||e==="pointerover")&&(ee=Op,gt="onPointerLeave",q="onPointerEnter",X="pointer"),Fe=rt==null?at:as(rt),J=ae==null?at:as(ae),at=new ee(gt,X+"leave",rt,s,pt),at.target=Fe,at.relatedTarget=J,gt=null,Ji(pt)===$&&(ee=new ee(q,X+"enter",ae,s,pt),ee.target=J,ee.relatedTarget=Fe,gt=ee),Fe=gt,rt&&ae)e:{for(ee=rt,q=ae,X=0,J=ee;J;J=dr(J))X++;for(J=0,gt=q;gt;gt=dr(gt))J++;for(;0<X-J;)ee=dr(ee),X--;for(;0<J-X;)q=dr(q),J--;for(;X--;){if(ee===q||q!==null&&ee===q.alternate)break e;ee=dr(ee),q=dr(q)}ee=null}else ee=null;rt!==null&&Eg(vt,at,rt,ee,!1),ae!==null&&Fe!==null&&Eg(vt,Fe,ae,ee,!0)}}t:{if(at=$?as($):window,rt=at.nodeName&&at.nodeName.toLowerCase(),rt==="select"||rt==="input"&&at.type==="file")var Gt=Gp;else if(Hp(at))if(Vp)Gt=V1;else{Gt=k1;var ge=H1}else rt=at.nodeName,!rt||rt.toLowerCase()!=="input"||at.type!=="checkbox"&&at.type!=="radio"?$&&fu($.elementType)&&(Gt=Gp):Gt=G1;if(Gt&&(Gt=Gt(e,$))){kp(vt,Gt,s,pt);break t}ge&&ge(e,at,$),e==="focusout"&&$&&at.type==="number"&&$.memoizedProps.value!=null&&Pn(at,"number",at.value)}switch(ge=$?as($):window,e){case"focusin":(Hp(ge)||ge.contentEditable==="true")&&(Vs=ge,Tu=$,ao=null);break;case"focusout":ao=Tu=Vs=null;break;case"mousedown":Au=!0;break;case"contextmenu":case"mouseup":case"dragend":Au=!1,Qp(vt,s,pt);break;case"selectionchange":if(j1)break;case"keydown":case"keyup":Qp(vt,s,pt)}var Kt;if(Su)t:{switch(e){case"compositionstart":var ie="onCompositionStart";break t;case"compositionend":ie="onCompositionEnd";break t;case"compositionupdate":ie="onCompositionUpdate";break t}ie=void 0}else Gs?Ip(e,s)&&(ie="onCompositionEnd"):e==="keydown"&&s.keyCode===229&&(ie="onCompositionStart");ie&&(Pp&&s.locale!=="ko"&&(Gs||ie!=="onCompositionStart"?ie==="onCompositionEnd"&&Gs&&(Kt=Dp()):(Ma=pt,gu="value"in Ma?Ma.value:Ma.textContent,Gs=!0)),ge=oc($,ie),0<ge.length&&(ie=new Lp(ie,e,null,s,pt),vt.push({event:ie,listeners:ge}),Kt?ie.data=Kt:(Kt=Fp(s),Kt!==null&&(ie.data=Kt)))),(Kt=P1?z1(e,s):B1(e,s))&&(ie=oc($,"onBeforeInput"),0<ie.length&&(ge=new Lp("onBeforeInput","beforeinput",null,s,pt),vt.push({event:ge,listeners:ie}),ge.data=Kt)),Rx(vt,e,$,s,pt)}Sg(vt,i)})}function Lo(e,i,s){return{instance:e,listener:i,currentTarget:s}}function oc(e,i){for(var s=i+"Capture",l=[];e!==null;){var f=e,d=f.stateNode;if(f=f.tag,f!==5&&f!==26&&f!==27||d===null||(f=Kr(e,s),f!=null&&l.unshift(Lo(e,f,d)),f=Kr(e,i),f!=null&&l.push(Lo(e,f,d))),e.tag===3)return l;e=e.return}return[]}function dr(e){if(e===null)return null;do e=e.return;while(e&&e.tag!==5&&e.tag!==27);return e||null}function Eg(e,i,s,l,f){for(var d=i._reactName,E=[];s!==null&&s!==l;){var w=s,G=w.alternate,$=w.stateNode;if(w=w.tag,G!==null&&G===l)break;w!==5&&w!==26&&w!==27||$===null||(G=$,f?($=Kr(s,d),$!=null&&E.unshift(Lo(s,$,G))):f||($=Kr(s,d),$!=null&&E.push(Lo(s,$,G)))),s=s.return}E.length!==0&&e.push({event:i,listeners:E})}var Ux=/\r\n?/g,Nx=/\u0000|\uFFFD/g;function bg(e){return(typeof e=="string"?e:""+e).replace(Ux,`
`).replace(Nx,"")}function Tg(e,i){return i=bg(i),bg(e)===i}function lc(){}function Ie(e,i,s,l,f,d){switch(s){case"children":typeof l=="string"?i==="body"||i==="textarea"&&l===""||Zn(e,l):(typeof l=="number"||typeof l=="bigint")&&i!=="body"&&Zn(e,""+l);break;case"className":Ft(e,"class",l);break;case"tabIndex":Ft(e,"tabindex",l);break;case"dir":case"role":case"viewBox":case"width":case"height":Ft(e,s,l);break;case"style":Rp(e,l,d);break;case"data":if(i!=="object"){Ft(e,"data",l);break}case"src":case"href":if(l===""&&(i!=="a"||s!=="href")){e.removeAttribute(s);break}if(l==null||typeof l=="function"||typeof l=="symbol"||typeof l=="boolean"){e.removeAttribute(s);break}l=gl(""+l),e.setAttribute(s,l);break;case"action":case"formAction":if(typeof l=="function"){e.setAttribute(s,"javascript:throw new Error('A React form was unexpectedly submitted. If you called form.submit() manually, consider using form.requestSubmit() instead. If you\\'re trying to use event.stopPropagation() in a submit event handler, consider also calling event.preventDefault().')");break}else typeof d=="function"&&(s==="formAction"?(i!=="input"&&Ie(e,i,"name",f.name,f,null),Ie(e,i,"formEncType",f.formEncType,f,null),Ie(e,i,"formMethod",f.formMethod,f,null),Ie(e,i,"formTarget",f.formTarget,f,null)):(Ie(e,i,"encType",f.encType,f,null),Ie(e,i,"method",f.method,f,null),Ie(e,i,"target",f.target,f,null)));if(l==null||typeof l=="symbol"||typeof l=="boolean"){e.removeAttribute(s);break}l=gl(""+l),e.setAttribute(s,l);break;case"onClick":l!=null&&(e.onclick=lc);break;case"onScroll":l!=null&&ye("scroll",e);break;case"onScrollEnd":l!=null&&ye("scrollend",e);break;case"dangerouslySetInnerHTML":if(l!=null){if(typeof l!="object"||!("__html"in l))throw Error(a(61));if(s=l.__html,s!=null){if(f.children!=null)throw Error(a(60));e.innerHTML=s}}break;case"multiple":e.multiple=l&&typeof l!="function"&&typeof l!="symbol";break;case"muted":e.muted=l&&typeof l!="function"&&typeof l!="symbol";break;case"suppressContentEditableWarning":case"suppressHydrationWarning":case"defaultValue":case"defaultChecked":case"innerHTML":case"ref":break;case"autoFocus":break;case"xlinkHref":if(l==null||typeof l=="function"||typeof l=="boolean"||typeof l=="symbol"){e.removeAttribute("xlink:href");break}s=gl(""+l),e.setAttributeNS("http://www.w3.org/1999/xlink","xlink:href",s);break;case"contentEditable":case"spellCheck":case"draggable":case"value":case"autoReverse":case"externalResourcesRequired":case"focusable":case"preserveAlpha":l!=null&&typeof l!="function"&&typeof l!="symbol"?e.setAttribute(s,""+l):e.removeAttribute(s);break;case"inert":case"allowFullScreen":case"async":case"autoPlay":case"controls":case"default":case"defer":case"disabled":case"disablePictureInPicture":case"disableRemotePlayback":case"formNoValidate":case"hidden":case"loop":case"noModule":case"noValidate":case"open":case"playsInline":case"readOnly":case"required":case"reversed":case"scoped":case"seamless":case"itemScope":l&&typeof l!="function"&&typeof l!="symbol"?e.setAttribute(s,""):e.removeAttribute(s);break;case"capture":case"download":l===!0?e.setAttribute(s,""):l!==!1&&l!=null&&typeof l!="function"&&typeof l!="symbol"?e.setAttribute(s,l):e.removeAttribute(s);break;case"cols":case"rows":case"size":case"span":l!=null&&typeof l!="function"&&typeof l!="symbol"&&!isNaN(l)&&1<=l?e.setAttribute(s,l):e.removeAttribute(s);break;case"rowSpan":case"start":l==null||typeof l=="function"||typeof l=="symbol"||isNaN(l)?e.removeAttribute(s):e.setAttribute(s,l);break;case"popover":ye("beforetoggle",e),ye("toggle",e),Nt(e,"popover",l);break;case"xlinkActuate":Ot(e,"http://www.w3.org/1999/xlink","xlink:actuate",l);break;case"xlinkArcrole":Ot(e,"http://www.w3.org/1999/xlink","xlink:arcrole",l);break;case"xlinkRole":Ot(e,"http://www.w3.org/1999/xlink","xlink:role",l);break;case"xlinkShow":Ot(e,"http://www.w3.org/1999/xlink","xlink:show",l);break;case"xlinkTitle":Ot(e,"http://www.w3.org/1999/xlink","xlink:title",l);break;case"xlinkType":Ot(e,"http://www.w3.org/1999/xlink","xlink:type",l);break;case"xmlBase":Ot(e,"http://www.w3.org/XML/1998/namespace","xml:base",l);break;case"xmlLang":Ot(e,"http://www.w3.org/XML/1998/namespace","xml:lang",l);break;case"xmlSpace":Ot(e,"http://www.w3.org/XML/1998/namespace","xml:space",l);break;case"is":Nt(e,"is",l);break;case"innerText":case"textContent":break;default:(!(2<s.length)||s[0]!=="o"&&s[0]!=="O"||s[1]!=="n"&&s[1]!=="N")&&(s=l1.get(s)||s,Nt(e,s,l))}}function Kf(e,i,s,l,f,d){switch(s){case"style":Rp(e,l,d);break;case"dangerouslySetInnerHTML":if(l!=null){if(typeof l!="object"||!("__html"in l))throw Error(a(61));if(s=l.__html,s!=null){if(f.children!=null)throw Error(a(60));e.innerHTML=s}}break;case"children":typeof l=="string"?Zn(e,l):(typeof l=="number"||typeof l=="bigint")&&Zn(e,""+l);break;case"onScroll":l!=null&&ye("scroll",e);break;case"onScrollEnd":l!=null&&ye("scrollend",e);break;case"onClick":l!=null&&(e.onclick=lc);break;case"suppressContentEditableWarning":case"suppressHydrationWarning":case"innerHTML":case"ref":break;case"innerText":case"textContent":break;default:if(!ml.hasOwnProperty(s))t:{if(s[0]==="o"&&s[1]==="n"&&(f=s.endsWith("Capture"),i=s.slice(2,f?s.length-7:void 0),d=e[nn]||null,d=d!=null?d[s]:null,typeof d=="function"&&e.removeEventListener(i,d,f),typeof l=="function")){typeof d!="function"&&d!==null&&(s in e?e[s]=null:e.hasAttribute(s)&&e.removeAttribute(s)),e.addEventListener(i,l,f);break t}s in e?e[s]=l:l===!0?e.setAttribute(s,""):Nt(e,s,l)}}}function Nn(e,i,s){switch(i){case"div":case"span":case"svg":case"path":case"a":case"g":case"p":case"li":break;case"img":ye("error",e),ye("load",e);var l=!1,f=!1,d;for(d in s)if(s.hasOwnProperty(d)){var E=s[d];if(E!=null)switch(d){case"src":l=!0;break;case"srcSet":f=!0;break;case"children":case"dangerouslySetInnerHTML":throw Error(a(137,i));default:Ie(e,i,d,E,s,null)}}f&&Ie(e,i,"srcSet",s.srcSet,s,null),l&&Ie(e,i,"src",s.src,s,null);return;case"input":ye("invalid",e);var w=d=E=f=null,G=null,$=null;for(l in s)if(s.hasOwnProperty(l)){var pt=s[l];if(pt!=null)switch(l){case"name":f=pt;break;case"type":E=pt;break;case"checked":G=pt;break;case"defaultChecked":$=pt;break;case"value":d=pt;break;case"defaultValue":w=pt;break;case"children":case"dangerouslySetInnerHTML":if(pt!=null)throw Error(a(137,i));break;default:Ie(e,i,l,pt,s,null)}}Vn(e,d,w,G,$,E,f,!1),_e(e);return;case"select":ye("invalid",e),l=E=d=null;for(f in s)if(s.hasOwnProperty(f)&&(w=s[f],w!=null))switch(f){case"value":d=w;break;case"defaultValue":E=w;break;case"multiple":l=w;default:Ie(e,i,f,w,s,null)}i=d,s=E,e.multiple=!!l,i!=null?an(e,!!l,i,!1):s!=null&&an(e,!!l,s,!0);return;case"textarea":ye("invalid",e),d=f=l=null;for(E in s)if(s.hasOwnProperty(E)&&(w=s[E],w!=null))switch(E){case"value":l=w;break;case"defaultValue":f=w;break;case"children":d=w;break;case"dangerouslySetInnerHTML":if(w!=null)throw Error(a(91));break;default:Ie(e,i,E,w,s,null)}Fs(e,l,f,d),_e(e);return;case"option":for(G in s)if(s.hasOwnProperty(G)&&(l=s[G],l!=null))switch(G){case"selected":e.selected=l&&typeof l!="function"&&typeof l!="symbol";break;default:Ie(e,i,G,l,s,null)}return;case"dialog":ye("beforetoggle",e),ye("toggle",e),ye("cancel",e),ye("close",e);break;case"iframe":case"object":ye("load",e);break;case"video":case"audio":for(l=0;l<No.length;l++)ye(No[l],e);break;case"image":ye("error",e),ye("load",e);break;case"details":ye("toggle",e);break;case"embed":case"source":case"link":ye("error",e),ye("load",e);case"area":case"base":case"br":case"col":case"hr":case"keygen":case"meta":case"param":case"track":case"wbr":case"menuitem":for($ in s)if(s.hasOwnProperty($)&&(l=s[$],l!=null))switch($){case"children":case"dangerouslySetInnerHTML":throw Error(a(137,i));default:Ie(e,i,$,l,s,null)}return;default:if(fu(i)){for(pt in s)s.hasOwnProperty(pt)&&(l=s[pt],l!==void 0&&Kf(e,i,pt,l,s,void 0));return}}for(w in s)s.hasOwnProperty(w)&&(l=s[w],l!=null&&Ie(e,i,w,l,s,null))}function Lx(e,i,s,l){switch(i){case"div":case"span":case"svg":case"path":case"a":case"g":case"p":case"li":break;case"input":var f=null,d=null,E=null,w=null,G=null,$=null,pt=null;for(rt in s){var vt=s[rt];if(s.hasOwnProperty(rt)&&vt!=null)switch(rt){case"checked":break;case"value":break;case"defaultValue":G=vt;default:l.hasOwnProperty(rt)||Ie(e,i,rt,null,l,vt)}}for(var at in l){var rt=l[at];if(vt=s[at],l.hasOwnProperty(at)&&(rt!=null||vt!=null))switch(at){case"type":d=rt;break;case"name":f=rt;break;case"checked":$=rt;break;case"defaultChecked":pt=rt;break;case"value":E=rt;break;case"defaultValue":w=rt;break;case"children":case"dangerouslySetInnerHTML":if(rt!=null)throw Error(a(137,i));break;default:rt!==vt&&Ie(e,i,at,rt,l,vt)}}ke(e,E,w,G,$,pt,d,f);return;case"select":rt=E=w=at=null;for(d in s)if(G=s[d],s.hasOwnProperty(d)&&G!=null)switch(d){case"value":break;case"multiple":rt=G;default:l.hasOwnProperty(d)||Ie(e,i,d,null,l,G)}for(f in l)if(d=l[f],G=s[f],l.hasOwnProperty(f)&&(d!=null||G!=null))switch(f){case"value":at=d;break;case"defaultValue":w=d;break;case"multiple":E=d;default:d!==G&&Ie(e,i,f,d,l,G)}i=w,s=E,l=rt,at!=null?an(e,!!s,at,!1):!!l!=!!s&&(i!=null?an(e,!!s,i,!0):an(e,!!s,s?[]:"",!1));return;case"textarea":rt=at=null;for(w in s)if(f=s[w],s.hasOwnProperty(w)&&f!=null&&!l.hasOwnProperty(w))switch(w){case"value":break;case"children":break;default:Ie(e,i,w,null,l,f)}for(E in l)if(f=l[E],d=s[E],l.hasOwnProperty(E)&&(f!=null||d!=null))switch(E){case"value":at=f;break;case"defaultValue":rt=f;break;case"children":break;case"dangerouslySetInnerHTML":if(f!=null)throw Error(a(91));break;default:f!==d&&Ie(e,i,E,f,l,d)}Cn(e,at,rt);return;case"option":for(var ae in s)if(at=s[ae],s.hasOwnProperty(ae)&&at!=null&&!l.hasOwnProperty(ae))switch(ae){case"selected":e.selected=!1;break;default:Ie(e,i,ae,null,l,at)}for(G in l)if(at=l[G],rt=s[G],l.hasOwnProperty(G)&&at!==rt&&(at!=null||rt!=null))switch(G){case"selected":e.selected=at&&typeof at!="function"&&typeof at!="symbol";break;default:Ie(e,i,G,at,l,rt)}return;case"img":case"link":case"area":case"base":case"br":case"col":case"embed":case"hr":case"keygen":case"meta":case"param":case"source":case"track":case"wbr":case"menuitem":for(var ee in s)at=s[ee],s.hasOwnProperty(ee)&&at!=null&&!l.hasOwnProperty(ee)&&Ie(e,i,ee,null,l,at);for($ in l)if(at=l[$],rt=s[$],l.hasOwnProperty($)&&at!==rt&&(at!=null||rt!=null))switch($){case"children":case"dangerouslySetInnerHTML":if(at!=null)throw Error(a(137,i));break;default:Ie(e,i,$,at,l,rt)}return;default:if(fu(i)){for(var Fe in s)at=s[Fe],s.hasOwnProperty(Fe)&&at!==void 0&&!l.hasOwnProperty(Fe)&&Kf(e,i,Fe,void 0,l,at);for(pt in l)at=l[pt],rt=s[pt],!l.hasOwnProperty(pt)||at===rt||at===void 0&&rt===void 0||Kf(e,i,pt,at,l,rt);return}}for(var q in s)at=s[q],s.hasOwnProperty(q)&&at!=null&&!l.hasOwnProperty(q)&&Ie(e,i,q,null,l,at);for(vt in l)at=l[vt],rt=s[vt],!l.hasOwnProperty(vt)||at===rt||at==null&&rt==null||Ie(e,i,vt,at,l,rt)}var Qf=null,Jf=null;function cc(e){return e.nodeType===9?e:e.ownerDocument}function Ag(e){switch(e){case"http://www.w3.org/2000/svg":return 1;case"http://www.w3.org/1998/Math/MathML":return 2;default:return 0}}function Rg(e,i){if(e===0)switch(i){case"svg":return 1;case"math":return 2;default:return 0}return e===1&&i==="foreignObject"?0:e}function $f(e,i){return e==="textarea"||e==="noscript"||typeof i.children=="string"||typeof i.children=="number"||typeof i.children=="bigint"||typeof i.dangerouslySetInnerHTML=="object"&&i.dangerouslySetInnerHTML!==null&&i.dangerouslySetInnerHTML.__html!=null}var th=null;function Ox(){var e=window.event;return e&&e.type==="popstate"?e===th?!1:(th=e,!0):(th=null,!1)}var wg=typeof setTimeout=="function"?setTimeout:void 0,Px=typeof clearTimeout=="function"?clearTimeout:void 0,Cg=typeof Promise=="function"?Promise:void 0,zx=typeof queueMicrotask=="function"?queueMicrotask:typeof Cg<"u"?function(e){return Cg.resolve(null).then(e).catch(Bx)}:wg;function Bx(e){setTimeout(function(){throw e})}function Ia(e){return e==="head"}function Dg(e,i){var s=i,l=0,f=0;do{var d=s.nextSibling;if(e.removeChild(s),d&&d.nodeType===8)if(s=d.data,s==="/$"){if(0<l&&8>l){s=l;var E=e.ownerDocument;if(s&1&&Oo(E.documentElement),s&2&&Oo(E.body),s&4)for(s=E.head,Oo(s),E=s.firstChild;E;){var w=E.nextSibling,G=E.nodeName;E[Hi]||G==="SCRIPT"||G==="STYLE"||G==="LINK"&&E.rel.toLowerCase()==="stylesheet"||s.removeChild(E),E=w}}if(f===0){e.removeChild(d),Go(i);return}f--}else s==="$"||s==="$?"||s==="$!"?f++:l=s.charCodeAt(0)-48;else l=0;s=d}while(s);Go(i)}function eh(e){var i=e.firstChild;for(i&&i.nodeType===10&&(i=i.nextSibling);i;){var s=i;switch(i=i.nextSibling,s.nodeName){case"HTML":case"HEAD":case"BODY":eh(s),Is(s);continue;case"SCRIPT":case"STYLE":continue;case"LINK":if(s.rel.toLowerCase()==="stylesheet")continue}e.removeChild(s)}}function Ix(e,i,s,l){for(;e.nodeType===1;){var f=s;if(e.nodeName.toLowerCase()!==i.toLowerCase()){if(!l&&(e.nodeName!=="INPUT"||e.type!=="hidden"))break}else if(l){if(!e[Hi])switch(i){case"meta":if(!e.hasAttribute("itemprop"))break;return e;case"link":if(d=e.getAttribute("rel"),d==="stylesheet"&&e.hasAttribute("data-precedence"))break;if(d!==f.rel||e.getAttribute("href")!==(f.href==null||f.href===""?null:f.href)||e.getAttribute("crossorigin")!==(f.crossOrigin==null?null:f.crossOrigin)||e.getAttribute("title")!==(f.title==null?null:f.title))break;return e;case"style":if(e.hasAttribute("data-precedence"))break;return e;case"script":if(d=e.getAttribute("src"),(d!==(f.src==null?null:f.src)||e.getAttribute("type")!==(f.type==null?null:f.type)||e.getAttribute("crossorigin")!==(f.crossOrigin==null?null:f.crossOrigin))&&d&&e.hasAttribute("async")&&!e.hasAttribute("itemprop"))break;return e;default:return e}}else if(i==="input"&&e.type==="hidden"){var d=f.name==null?null:""+f.name;if(f.type==="hidden"&&e.getAttribute("name")===d)return e}else return e;if(e=Di(e.nextSibling),e===null)break}return null}function Fx(e,i,s){if(i==="")return null;for(;e.nodeType!==3;)if((e.nodeType!==1||e.nodeName!=="INPUT"||e.type!=="hidden")&&!s||(e=Di(e.nextSibling),e===null))return null;return e}function nh(e){return e.data==="$!"||e.data==="$?"&&e.ownerDocument.readyState==="complete"}function Hx(e,i){var s=e.ownerDocument;if(e.data!=="$?"||s.readyState==="complete")i();else{var l=function(){i(),s.removeEventListener("DOMContentLoaded",l)};s.addEventListener("DOMContentLoaded",l),e._reactRetry=l}}function Di(e){for(;e!=null;e=e.nextSibling){var i=e.nodeType;if(i===1||i===3)break;if(i===8){if(i=e.data,i==="$"||i==="$!"||i==="$?"||i==="F!"||i==="F")break;if(i==="/$")return null}}return e}var ih=null;function Ug(e){e=e.previousSibling;for(var i=0;e;){if(e.nodeType===8){var s=e.data;if(s==="$"||s==="$!"||s==="$?"){if(i===0)return e;i--}else s==="/$"&&i++}e=e.previousSibling}return null}function Ng(e,i,s){switch(i=cc(s),e){case"html":if(e=i.documentElement,!e)throw Error(a(452));return e;case"head":if(e=i.head,!e)throw Error(a(453));return e;case"body":if(e=i.body,!e)throw Error(a(454));return e;default:throw Error(a(451))}}function Oo(e){for(var i=e.attributes;i.length;)e.removeAttributeNode(i[0]);Is(e)}var Mi=new Map,Lg=new Set;function uc(e){return typeof e.getRootNode=="function"?e.getRootNode():e.nodeType===9?e:e.ownerDocument}var ha=K.d;K.d={f:kx,r:Gx,D:Vx,C:Xx,L:jx,m:Wx,X:Yx,S:qx,M:Zx};function kx(){var e=ha.f(),i=ec();return e||i}function Gx(e){var i=ya(e);i!==null&&i.tag===5&&i.type==="form"?$m(i):ha.r(e)}var pr=typeof document>"u"?null:document;function Og(e,i,s){var l=pr;if(l&&typeof i=="string"&&i){var f=En(i);f='link[rel="'+e+'"][href="'+f+'"]',typeof s=="string"&&(f+='[crossorigin="'+s+'"]'),Lg.has(f)||(Lg.add(f),e={rel:e,crossOrigin:s,href:i},l.querySelector(f)===null&&(i=l.createElement("link"),Nn(i,"link",e),un(i),l.head.appendChild(i)))}}function Vx(e){ha.D(e),Og("dns-prefetch",e,null)}function Xx(e,i){ha.C(e,i),Og("preconnect",e,i)}function jx(e,i,s){ha.L(e,i,s);var l=pr;if(l&&e&&i){var f='link[rel="preload"][as="'+En(i)+'"]';i==="image"&&s&&s.imageSrcSet?(f+='[imagesrcset="'+En(s.imageSrcSet)+'"]',typeof s.imageSizes=="string"&&(f+='[imagesizes="'+En(s.imageSizes)+'"]')):f+='[href="'+En(e)+'"]';var d=f;switch(i){case"style":d=mr(e);break;case"script":d=gr(e)}Mi.has(d)||(e=g({rel:"preload",href:i==="image"&&s&&s.imageSrcSet?void 0:e,as:i},s),Mi.set(d,e),l.querySelector(f)!==null||i==="style"&&l.querySelector(Po(d))||i==="script"&&l.querySelector(zo(d))||(i=l.createElement("link"),Nn(i,"link",e),un(i),l.head.appendChild(i)))}}function Wx(e,i){ha.m(e,i);var s=pr;if(s&&e){var l=i&&typeof i.as=="string"?i.as:"script",f='link[rel="modulepreload"][as="'+En(l)+'"][href="'+En(e)+'"]',d=f;switch(l){case"audioworklet":case"paintworklet":case"serviceworker":case"sharedworker":case"worker":case"script":d=gr(e)}if(!Mi.has(d)&&(e=g({rel:"modulepreload",href:e},i),Mi.set(d,e),s.querySelector(f)===null)){switch(l){case"audioworklet":case"paintworklet":case"serviceworker":case"sharedworker":case"worker":case"script":if(s.querySelector(zo(d)))return}l=s.createElement("link"),Nn(l,"link",e),un(l),s.head.appendChild(l)}}}function qx(e,i,s){ha.S(e,i,s);var l=pr;if(l&&e){var f=Sa(l).hoistableStyles,d=mr(e);i=i||"default";var E=f.get(d);if(!E){var w={loading:0,preload:null};if(E=l.querySelector(Po(d)))w.loading=5;else{e=g({rel:"stylesheet",href:e,"data-precedence":i},s),(s=Mi.get(d))&&ah(e,s);var G=E=l.createElement("link");un(G),Nn(G,"link",e),G._p=new Promise(function($,pt){G.onload=$,G.onerror=pt}),G.addEventListener("load",function(){w.loading|=1}),G.addEventListener("error",function(){w.loading|=2}),w.loading|=4,fc(E,i,l)}E={type:"stylesheet",instance:E,count:1,state:w},f.set(d,E)}}}function Yx(e,i){ha.X(e,i);var s=pr;if(s&&e){var l=Sa(s).hoistableScripts,f=gr(e),d=l.get(f);d||(d=s.querySelector(zo(f)),d||(e=g({src:e,async:!0},i),(i=Mi.get(f))&&sh(e,i),d=s.createElement("script"),un(d),Nn(d,"link",e),s.head.appendChild(d)),d={type:"script",instance:d,count:1,state:null},l.set(f,d))}}function Zx(e,i){ha.M(e,i);var s=pr;if(s&&e){var l=Sa(s).hoistableScripts,f=gr(e),d=l.get(f);d||(d=s.querySelector(zo(f)),d||(e=g({src:e,async:!0,type:"module"},i),(i=Mi.get(f))&&sh(e,i),d=s.createElement("script"),un(d),Nn(d,"link",e),s.head.appendChild(d)),d={type:"script",instance:d,count:1,state:null},l.set(f,d))}}function Pg(e,i,s,l){var f=(f=mt.current)?uc(f):null;if(!f)throw Error(a(446));switch(e){case"meta":case"title":return null;case"style":return typeof s.precedence=="string"&&typeof s.href=="string"?(i=mr(s.href),s=Sa(f).hoistableStyles,l=s.get(i),l||(l={type:"style",instance:null,count:0,state:null},s.set(i,l)),l):{type:"void",instance:null,count:0,state:null};case"link":if(s.rel==="stylesheet"&&typeof s.href=="string"&&typeof s.precedence=="string"){e=mr(s.href);var d=Sa(f).hoistableStyles,E=d.get(e);if(E||(f=f.ownerDocument||f,E={type:"stylesheet",instance:null,count:0,state:{loading:0,preload:null}},d.set(e,E),(d=f.querySelector(Po(e)))&&!d._p&&(E.instance=d,E.state.loading=5),Mi.has(e)||(s={rel:"preload",as:"style",href:s.href,crossOrigin:s.crossOrigin,integrity:s.integrity,media:s.media,hrefLang:s.hrefLang,referrerPolicy:s.referrerPolicy},Mi.set(e,s),d||Kx(f,e,s,E.state))),i&&l===null)throw Error(a(528,""));return E}if(i&&l!==null)throw Error(a(529,""));return null;case"script":return i=s.async,s=s.src,typeof s=="string"&&i&&typeof i!="function"&&typeof i!="symbol"?(i=gr(s),s=Sa(f).hoistableScripts,l=s.get(i),l||(l={type:"script",instance:null,count:0,state:null},s.set(i,l)),l):{type:"void",instance:null,count:0,state:null};default:throw Error(a(444,e))}}function mr(e){return'href="'+En(e)+'"'}function Po(e){return'link[rel="stylesheet"]['+e+"]"}function zg(e){return g({},e,{"data-precedence":e.precedence,precedence:null})}function Kx(e,i,s,l){e.querySelector('link[rel="preload"][as="style"]['+i+"]")?l.loading=1:(i=e.createElement("link"),l.preload=i,i.addEventListener("load",function(){return l.loading|=1}),i.addEventListener("error",function(){return l.loading|=2}),Nn(i,"link",s),un(i),e.head.appendChild(i))}function gr(e){return'[src="'+En(e)+'"]'}function zo(e){return"script[async]"+e}function Bg(e,i,s){if(i.count++,i.instance===null)switch(i.type){case"style":var l=e.querySelector('style[data-href~="'+En(s.href)+'"]');if(l)return i.instance=l,un(l),l;var f=g({},s,{"data-href":s.href,"data-precedence":s.precedence,href:null,precedence:null});return l=(e.ownerDocument||e).createElement("style"),un(l),Nn(l,"style",f),fc(l,s.precedence,e),i.instance=l;case"stylesheet":f=mr(s.href);var d=e.querySelector(Po(f));if(d)return i.state.loading|=4,i.instance=d,un(d),d;l=zg(s),(f=Mi.get(f))&&ah(l,f),d=(e.ownerDocument||e).createElement("link"),un(d);var E=d;return E._p=new Promise(function(w,G){E.onload=w,E.onerror=G}),Nn(d,"link",l),i.state.loading|=4,fc(d,s.precedence,e),i.instance=d;case"script":return d=gr(s.src),(f=e.querySelector(zo(d)))?(i.instance=f,un(f),f):(l=s,(f=Mi.get(d))&&(l=g({},s),sh(l,f)),e=e.ownerDocument||e,f=e.createElement("script"),un(f),Nn(f,"link",l),e.head.appendChild(f),i.instance=f);case"void":return null;default:throw Error(a(443,i.type))}else i.type==="stylesheet"&&(i.state.loading&4)===0&&(l=i.instance,i.state.loading|=4,fc(l,s.precedence,e));return i.instance}function fc(e,i,s){for(var l=s.querySelectorAll('link[rel="stylesheet"][data-precedence],style[data-precedence]'),f=l.length?l[l.length-1]:null,d=f,E=0;E<l.length;E++){var w=l[E];if(w.dataset.precedence===i)d=w;else if(d!==f)break}d?d.parentNode.insertBefore(e,d.nextSibling):(i=s.nodeType===9?s.head:s,i.insertBefore(e,i.firstChild))}function ah(e,i){e.crossOrigin==null&&(e.crossOrigin=i.crossOrigin),e.referrerPolicy==null&&(e.referrerPolicy=i.referrerPolicy),e.title==null&&(e.title=i.title)}function sh(e,i){e.crossOrigin==null&&(e.crossOrigin=i.crossOrigin),e.referrerPolicy==null&&(e.referrerPolicy=i.referrerPolicy),e.integrity==null&&(e.integrity=i.integrity)}var hc=null;function Ig(e,i,s){if(hc===null){var l=new Map,f=hc=new Map;f.set(s,l)}else f=hc,l=f.get(s),l||(l=new Map,f.set(s,l));if(l.has(e))return l;for(l.set(e,null),s=s.getElementsByTagName(e),f=0;f<s.length;f++){var d=s[f];if(!(d[Hi]||d[gn]||e==="link"&&d.getAttribute("rel")==="stylesheet")&&d.namespaceURI!=="http://www.w3.org/2000/svg"){var E=d.getAttribute(i)||"";E=e+E;var w=l.get(E);w?w.push(d):l.set(E,[d])}}return l}function Fg(e,i,s){e=e.ownerDocument||e,e.head.insertBefore(s,i==="title"?e.querySelector("head > title"):null)}function Qx(e,i,s){if(s===1||i.itemProp!=null)return!1;switch(e){case"meta":case"title":return!0;case"style":if(typeof i.precedence!="string"||typeof i.href!="string"||i.href==="")break;return!0;case"link":if(typeof i.rel!="string"||typeof i.href!="string"||i.href===""||i.onLoad||i.onError)break;switch(i.rel){case"stylesheet":return e=i.disabled,typeof i.precedence=="string"&&e==null;default:return!0}case"script":if(i.async&&typeof i.async!="function"&&typeof i.async!="symbol"&&!i.onLoad&&!i.onError&&i.src&&typeof i.src=="string")return!0}return!1}function Hg(e){return!(e.type==="stylesheet"&&(e.state.loading&3)===0)}var Bo=null;function Jx(){}function $x(e,i,s){if(Bo===null)throw Error(a(475));var l=Bo;if(i.type==="stylesheet"&&(typeof s.media!="string"||matchMedia(s.media).matches!==!1)&&(i.state.loading&4)===0){if(i.instance===null){var f=mr(s.href),d=e.querySelector(Po(f));if(d){e=d._p,e!==null&&typeof e=="object"&&typeof e.then=="function"&&(l.count++,l=dc.bind(l),e.then(l,l)),i.state.loading|=4,i.instance=d,un(d);return}d=e.ownerDocument||e,s=zg(s),(f=Mi.get(f))&&ah(s,f),d=d.createElement("link"),un(d);var E=d;E._p=new Promise(function(w,G){E.onload=w,E.onerror=G}),Nn(d,"link",s),i.instance=d}l.stylesheets===null&&(l.stylesheets=new Map),l.stylesheets.set(i,e),(e=i.state.preload)&&(i.state.loading&3)===0&&(l.count++,i=dc.bind(l),e.addEventListener("load",i),e.addEventListener("error",i))}}function ty(){if(Bo===null)throw Error(a(475));var e=Bo;return e.stylesheets&&e.count===0&&rh(e,e.stylesheets),0<e.count?function(i){var s=setTimeout(function(){if(e.stylesheets&&rh(e,e.stylesheets),e.unsuspend){var l=e.unsuspend;e.unsuspend=null,l()}},6e4);return e.unsuspend=i,function(){e.unsuspend=null,clearTimeout(s)}}:null}function dc(){if(this.count--,this.count===0){if(this.stylesheets)rh(this,this.stylesheets);else if(this.unsuspend){var e=this.unsuspend;this.unsuspend=null,e()}}}var pc=null;function rh(e,i){e.stylesheets=null,e.unsuspend!==null&&(e.count++,pc=new Map,i.forEach(ey,e),pc=null,dc.call(e))}function ey(e,i){if(!(i.state.loading&4)){var s=pc.get(e);if(s)var l=s.get(null);else{s=new Map,pc.set(e,s);for(var f=e.querySelectorAll("link[data-precedence],style[data-precedence]"),d=0;d<f.length;d++){var E=f[d];(E.nodeName==="LINK"||E.getAttribute("media")!=="not all")&&(s.set(E.dataset.precedence,E),l=E)}l&&s.set(null,l)}f=i.instance,E=f.getAttribute("data-precedence"),d=s.get(E)||l,d===l&&s.set(null,f),s.set(E,f),this.count++,l=dc.bind(this),f.addEventListener("load",l),f.addEventListener("error",l),d?d.parentNode.insertBefore(f,d.nextSibling):(e=e.nodeType===9?e.head:e,e.insertBefore(f,e.firstChild)),i.state.loading|=4}}var Io={$$typeof:D,Provider:null,Consumer:null,_currentValue:Y,_currentValue2:Y,_threadCount:0};function ny(e,i,s,l,f,d,E,w){this.tag=1,this.containerInfo=e,this.pingCache=this.current=this.pendingChildren=null,this.timeoutHandle=-1,this.callbackNode=this.next=this.pendingContext=this.context=this.cancelPendingCommit=null,this.callbackPriority=0,this.expirationTimes=Ct(-1),this.entangledLanes=this.shellSuspendCounter=this.errorRecoveryDisabledLanes=this.expiredLanes=this.warmLanes=this.pingedLanes=this.suspendedLanes=this.pendingLanes=0,this.entanglements=Ct(0),this.hiddenUpdates=Ct(null),this.identifierPrefix=l,this.onUncaughtError=f,this.onCaughtError=d,this.onRecoverableError=E,this.pooledCache=null,this.pooledCacheLanes=0,this.formState=w,this.incompleteTransitions=new Map}function kg(e,i,s,l,f,d,E,w,G,$,pt,vt){return e=new ny(e,i,s,E,w,G,$,vt),i=1,d===!0&&(i|=24),d=ai(3,null,null,i),e.current=d,d.stateNode=e,i=Hu(),i.refCount++,e.pooledCache=i,i.refCount++,d.memoizedState={element:l,isDehydrated:s,cache:i},Xu(d),e}function Gg(e){return e?(e=qs,e):qs}function Vg(e,i,s,l,f,d){f=Gg(f),l.context===null?l.context=f:l.pendingContext=f,l=Ta(i),l.payload={element:s},d=d===void 0?null:d,d!==null&&(l.callback=d),s=Aa(e,l,i),s!==null&&(ci(s,e,i),po(s,e,i))}function Xg(e,i){if(e=e.memoizedState,e!==null&&e.dehydrated!==null){var s=e.retryLane;e.retryLane=s!==0&&s<i?s:i}}function oh(e,i){Xg(e,i),(e=e.alternate)&&Xg(e,i)}function jg(e){if(e.tag===13){var i=Ws(e,67108864);i!==null&&ci(i,e,67108864),oh(e,67108864)}}var mc=!0;function iy(e,i,s,l){var f=H.T;H.T=null;var d=K.p;try{K.p=2,lh(e,i,s,l)}finally{K.p=d,H.T=f}}function ay(e,i,s,l){var f=H.T;H.T=null;var d=K.p;try{K.p=8,lh(e,i,s,l)}finally{K.p=d,H.T=f}}function lh(e,i,s,l){if(mc){var f=ch(l);if(f===null)Zf(e,i,l,gc,s),qg(e,l);else if(ry(f,e,i,s,l))l.stopPropagation();else if(qg(e,l),i&4&&-1<sy.indexOf(e)){for(;f!==null;){var d=ya(f);if(d!==null)switch(d.tag){case 3:if(d=d.stateNode,d.current.memoizedState.isDehydrated){var E=Qt(d.pendingLanes);if(E!==0){var w=d;for(w.pendingLanes|=2,w.entangledLanes|=2;E;){var G=1<<31-Bt(E);w.entanglements[1]|=G,E&=~G}ji(d),(Oe&6)===0&&($l=Ht()+500,Uo(0))}}break;case 13:w=Ws(d,2),w!==null&&ci(w,d,2),ec(),oh(d,2)}if(d=ch(l),d===null&&Zf(e,i,l,gc,s),d===f)break;f=d}f!==null&&l.stopPropagation()}else Zf(e,i,l,null,s)}}function ch(e){return e=du(e),uh(e)}var gc=null;function uh(e){if(gc=null,e=Ji(e),e!==null){var i=c(e);if(i===null)e=null;else{var s=i.tag;if(s===13){if(e=u(i),e!==null)return e;e=null}else if(s===3){if(i.stateNode.current.memoizedState.isDehydrated)return i.tag===3?i.stateNode.containerInfo:null;e=null}else i!==e&&(e=null)}}return gc=e,null}function Wg(e){switch(e){case"beforetoggle":case"cancel":case"click":case"close":case"contextmenu":case"copy":case"cut":case"auxclick":case"dblclick":case"dragend":case"dragstart":case"drop":case"focusin":case"focusout":case"input":case"invalid":case"keydown":case"keypress":case"keyup":case"mousedown":case"mouseup":case"paste":case"pause":case"play":case"pointercancel":case"pointerdown":case"pointerup":case"ratechange":case"reset":case"resize":case"seeked":case"submit":case"toggle":case"touchcancel":case"touchend":case"touchstart":case"volumechange":case"change":case"selectionchange":case"textInput":case"compositionstart":case"compositionend":case"compositionupdate":case"beforeblur":case"afterblur":case"beforeinput":case"blur":case"fullscreenchange":case"focus":case"hashchange":case"popstate":case"select":case"selectstart":return 2;case"drag":case"dragenter":case"dragexit":case"dragleave":case"dragover":case"mousemove":case"mouseout":case"mouseover":case"pointermove":case"pointerout":case"pointerover":case"scroll":case"touchmove":case"wheel":case"mouseenter":case"mouseleave":case"pointerenter":case"pointerleave":return 8;case"message":switch(je()){case kt:return 2;case le:return 8;case $e:case tn:return 32;case z:return 268435456;default:return 32}default:return 32}}var fh=!1,Fa=null,Ha=null,ka=null,Fo=new Map,Ho=new Map,Ga=[],sy="mousedown mouseup touchcancel touchend touchstart auxclick dblclick pointercancel pointerdown pointerup dragend dragstart drop compositionend compositionstart keydown keypress keyup input textInput copy cut paste click change contextmenu reset".split(" ");function qg(e,i){switch(e){case"focusin":case"focusout":Fa=null;break;case"dragenter":case"dragleave":Ha=null;break;case"mouseover":case"mouseout":ka=null;break;case"pointerover":case"pointerout":Fo.delete(i.pointerId);break;case"gotpointercapture":case"lostpointercapture":Ho.delete(i.pointerId)}}function ko(e,i,s,l,f,d){return e===null||e.nativeEvent!==d?(e={blockedOn:i,domEventName:s,eventSystemFlags:l,nativeEvent:d,targetContainers:[f]},i!==null&&(i=ya(i),i!==null&&jg(i)),e):(e.eventSystemFlags|=l,i=e.targetContainers,f!==null&&i.indexOf(f)===-1&&i.push(f),e)}function ry(e,i,s,l,f){switch(i){case"focusin":return Fa=ko(Fa,e,i,s,l,f),!0;case"dragenter":return Ha=ko(Ha,e,i,s,l,f),!0;case"mouseover":return ka=ko(ka,e,i,s,l,f),!0;case"pointerover":var d=f.pointerId;return Fo.set(d,ko(Fo.get(d)||null,e,i,s,l,f)),!0;case"gotpointercapture":return d=f.pointerId,Ho.set(d,ko(Ho.get(d)||null,e,i,s,l,f)),!0}return!1}function Yg(e){var i=Ji(e.target);if(i!==null){var s=c(i);if(s!==null){if(i=s.tag,i===13){if(i=u(s),i!==null){e.blockedOn=i,Ai(e.priority,function(){if(s.tag===13){var l=li();l=re(l);var f=Ws(s,l);f!==null&&ci(f,s,l),oh(s,l)}});return}}else if(i===3&&s.stateNode.current.memoizedState.isDehydrated){e.blockedOn=s.tag===3?s.stateNode.containerInfo:null;return}}}e.blockedOn=null}function vc(e){if(e.blockedOn!==null)return!1;for(var i=e.targetContainers;0<i.length;){var s=ch(e.nativeEvent);if(s===null){s=e.nativeEvent;var l=new s.constructor(s.type,s);hu=l,s.target.dispatchEvent(l),hu=null}else return i=ya(s),i!==null&&jg(i),e.blockedOn=s,!1;i.shift()}return!0}function Zg(e,i,s){vc(e)&&s.delete(i)}function oy(){fh=!1,Fa!==null&&vc(Fa)&&(Fa=null),Ha!==null&&vc(Ha)&&(Ha=null),ka!==null&&vc(ka)&&(ka=null),Fo.forEach(Zg),Ho.forEach(Zg)}function _c(e,i){e.blockedOn===i&&(e.blockedOn=null,fh||(fh=!0,r.unstable_scheduleCallback(r.unstable_NormalPriority,oy)))}var xc=null;function Kg(e){xc!==e&&(xc=e,r.unstable_scheduleCallback(r.unstable_NormalPriority,function(){xc===e&&(xc=null);for(var i=0;i<e.length;i+=3){var s=e[i],l=e[i+1],f=e[i+2];if(typeof l!="function"){if(uh(l||s)===null)continue;break}var d=ya(s);d!==null&&(e.splice(i,3),i-=3,uf(d,{pending:!0,data:f,method:s.method,action:l},l,f))}}))}function Go(e){function i(G){return _c(G,e)}Fa!==null&&_c(Fa,e),Ha!==null&&_c(Ha,e),ka!==null&&_c(ka,e),Fo.forEach(i),Ho.forEach(i);for(var s=0;s<Ga.length;s++){var l=Ga[s];l.blockedOn===e&&(l.blockedOn=null)}for(;0<Ga.length&&(s=Ga[0],s.blockedOn===null);)Yg(s),s.blockedOn===null&&Ga.shift();if(s=(e.ownerDocument||e).$$reactFormReplay,s!=null)for(l=0;l<s.length;l+=3){var f=s[l],d=s[l+1],E=f[nn]||null;if(typeof d=="function")E||Kg(s);else if(E){var w=null;if(d&&d.hasAttribute("formAction")){if(f=d,E=d[nn]||null)w=E.formAction;else if(uh(f)!==null)continue}else w=E.action;typeof w=="function"?s[l+1]=w:(s.splice(l,3),l-=3),Kg(s)}}}function hh(e){this._internalRoot=e}yc.prototype.render=hh.prototype.render=function(e){var i=this._internalRoot;if(i===null)throw Error(a(409));var s=i.current,l=li();Vg(s,l,e,i,null,null)},yc.prototype.unmount=hh.prototype.unmount=function(){var e=this._internalRoot;if(e!==null){this._internalRoot=null;var i=e.containerInfo;Vg(e.current,2,null,e,null,null),ec(),i[Fi]=null}};function yc(e){this._internalRoot=e}yc.prototype.unstable_scheduleHydration=function(e){if(e){var i=Re();e={blockedOn:null,target:e,priority:i};for(var s=0;s<Ga.length&&i!==0&&i<Ga[s].priority;s++);Ga.splice(s,0,e),s===0&&Yg(e)}};var Qg=t.version;if(Qg!=="19.1.1")throw Error(a(527,Qg,"19.1.1"));K.findDOMNode=function(e){var i=e._reactInternals;if(i===void 0)throw typeof e.render=="function"?Error(a(188)):(e=Object.keys(e).join(","),Error(a(268,e)));return e=m(i),e=e!==null?p(e):null,e=e===null?null:e.stateNode,e};var ly={bundleType:0,version:"19.1.1",rendererPackageName:"react-dom",currentDispatcherRef:H,reconcilerVersion:"19.1.1"};if(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__<"u"){var Sc=__REACT_DEVTOOLS_GLOBAL_HOOK__;if(!Sc.isDisabled&&Sc.supportsFiber)try{dt=Sc.inject(ly),xt=Sc}catch{}}return Xo.createRoot=function(e,i){if(!o(e))throw Error(a(299));var s=!1,l="",f=d0,d=p0,E=m0,w=null;return i!=null&&(i.unstable_strictMode===!0&&(s=!0),i.identifierPrefix!==void 0&&(l=i.identifierPrefix),i.onUncaughtError!==void 0&&(f=i.onUncaughtError),i.onCaughtError!==void 0&&(d=i.onCaughtError),i.onRecoverableError!==void 0&&(E=i.onRecoverableError),i.unstable_transitionCallbacks!==void 0&&(w=i.unstable_transitionCallbacks)),i=kg(e,1,!1,null,null,s,l,f,d,E,w,null),e[Fi]=i.current,Yf(e),new hh(i)},Xo.hydrateRoot=function(e,i,s){if(!o(e))throw Error(a(299));var l=!1,f="",d=d0,E=p0,w=m0,G=null,$=null;return s!=null&&(s.unstable_strictMode===!0&&(l=!0),s.identifierPrefix!==void 0&&(f=s.identifierPrefix),s.onUncaughtError!==void 0&&(d=s.onUncaughtError),s.onCaughtError!==void 0&&(E=s.onCaughtError),s.onRecoverableError!==void 0&&(w=s.onRecoverableError),s.unstable_transitionCallbacks!==void 0&&(G=s.unstable_transitionCallbacks),s.formState!==void 0&&($=s.formState)),i=kg(e,1,!0,i,s??null,l,f,d,E,w,G,$),i.context=Gg(null),s=i.current,l=li(),l=re(l),f=Ta(l),f.callback=null,Aa(s,f,l),s=l,i.current.lanes=s,It(i,s),ji(i),e[Fi]=i.current,Yf(e),new yc(i)},Xo.version="19.1.1",Xo}var ov;function _y(){if(ov)return mh.exports;ov=1;function r(){if(!(typeof __REACT_DEVTOOLS_GLOBAL_HOOK__>"u"||typeof __REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE!="function"))try{__REACT_DEVTOOLS_GLOBAL_HOOK__.checkDCE(r)}catch(t){console.error(t)}}return r(),mh.exports=vy(),mh.exports}var xy=_y();/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const yy=r=>r.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase(),Sy=r=>r.replace(/^([A-Z])|[\s-_]+(\w)/g,(t,n,a)=>a?a.toUpperCase():n.toLowerCase()),lv=r=>{const t=Sy(r);return t.charAt(0).toUpperCase()+t.slice(1)},x_=(...r)=>r.filter((t,n,a)=>!!t&&t.trim()!==""&&a.indexOf(t)===n).join(" ").trim(),My=r=>{for(const t in r)if(t.startsWith("aria-")||t==="role"||t==="title")return!0};/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */var Ey={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const by=Ns.forwardRef(({color:r="currentColor",size:t=24,strokeWidth:n=2,absoluteStrokeWidth:a,className:o="",children:c,iconNode:u,...h},m)=>Ns.createElement("svg",{ref:m,...Ey,width:t,height:t,stroke:r,strokeWidth:a?Number(n)*24/Number(t):n,className:x_("lucide",o),...!c&&!My(h)&&{"aria-hidden":"true"},...h},[...u.map(([p,g])=>Ns.createElement(p,g)),...Array.isArray(c)?c:[c]]));/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ee=(r,t)=>{const n=Ns.forwardRef(({className:a,...o},c)=>Ns.createElement(by,{ref:c,iconNode:t,className:x_(`lucide-${yy(lv(r))}`,`lucide-${r}`,a),...o}));return n.displayName=lv(r),n};/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ty=[["path",{d:"M5 12h14",key:"1ays0h"}],["path",{d:"m12 5 7 7-7 7",key:"xquz4c"}]],Ay=Ee("arrow-right",Ty);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ry=[["path",{d:"M12 7v14",key:"1akyts"}],["path",{d:"M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z",key:"ruj8y"}]],wy=Ee("book-open",Ry);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Cy=[["path",{d:"M20 6 9 17l-5-5",key:"1gmf2c"}]],Dy=Ee("check",Cy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Uy=[["path",{d:"m17 11-5-5-5 5",key:"e8nh98"}],["path",{d:"m17 18-5-5-5 5",key:"2avn1x"}]],y_=Ee("chevrons-up",Uy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ny=[["path",{d:"M12 6v6h4",key:"135r8i"}],["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}]],S_=Ee("clock-3",Ny);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Ly=[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["line",{x1:"22",x2:"18",y1:"12",y2:"12",key:"l9bcsi"}],["line",{x1:"6",x2:"2",y1:"12",y2:"12",key:"13hhkx"}],["line",{x1:"12",x2:"12",y1:"6",y2:"2",key:"10w3f3"}],["line",{x1:"12",x2:"12",y1:"22",y2:"18",key:"15g9kq"}]],ip=Ee("crosshair",Ly);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Oy=[["path",{d:"M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0",key:"1nclc0"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]],Py=Ee("eye",Oy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const zy=[["path",{d:"M12 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 12 18z",key:"b19h5q"}],["path",{d:"M2 6a2 2 0 0 1 3.414-1.414l6 6a2 2 0 0 1 0 2.828l-6 6A2 2 0 0 1 2 18z",key:"h7h5ge"}]],By=Ee("fast-forward",zy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Iy=[["path",{d:"M6 22V2.8a.8.8 0 0 1 1.17-.71l11.38 5.69a.8.8 0 0 1 0 1.44L6 15.5",key:"kfjsu0"}]],Fy=Ee("flag-triangle-right",Iy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Hy=[["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}],["path",{d:"M3 7V5a2 2 0 0 1 2-2h2",key:"aa7l1z"}],["path",{d:"M17 3h2a2 2 0 0 1 2 2v2",key:"4qcy5o"}],["path",{d:"M21 17v2a2 2 0 0 1-2 2h-2",key:"6vwrx8"}],["path",{d:"M7 21H5a2 2 0 0 1-2-2v-2",key:"ioqczr"}]],ky=Ee("focus",Hy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Gy=[["path",{d:"M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z",key:"j76jl0"}],["path",{d:"M22 10v6",key:"1lu8f3"}],["path",{d:"M6 12.5V16a6 3 0 0 0 12 0v-3.5",key:"1r8lef"}]],Vy=Ee("graduation-cap",Gy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Xy=[["path",{d:"M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2",key:"1fvzgz"}],["path",{d:"M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2",key:"1kc0my"}],["path",{d:"M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8",key:"10h0bg"}],["path",{d:"M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15",key:"1s1gnw"}]],jy=Ee("hand",Xy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Wy=[["path",{d:"M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5",key:"1p9q5i"}],["path",{d:"M14 6a6 6 0 0 1 6 6v3",key:"1hnv84"}],["path",{d:"M4 15v-3a6 6 0 0 1 6-6",key:"9ciidu"}],["rect",{x:"2",y:"15",width:"20",height:"4",rx:"1",key:"g3x8cw"}]],nd=Ee("hard-hat",Wy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const qy=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}],["path",{d:"M12 7v5l4 2",key:"1fdv2h"}]],Yy=Ee("history",qy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Zy=[["line",{x1:"2",x2:"5",y1:"12",y2:"12",key:"bvdh0s"}],["line",{x1:"19",x2:"22",y1:"12",y2:"12",key:"1tbv5k"}],["line",{x1:"12",x2:"12",y1:"2",y2:"5",key:"11lu5j"}],["line",{x1:"12",x2:"12",y1:"19",y2:"22",key:"x3vr5v"}],["circle",{cx:"12",cy:"12",r:"7",key:"fim9np"}],["circle",{cx:"12",cy:"12",r:"3",key:"1v7zrd"}]],Ky=Ee("locate-fixed",Zy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Qy=[["path",{d:"m8 3 4 8 5-5 5 15H2L8 3z",key:"otkl63"}]],M_=Ee("mountain",Qy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const Jy=[["path",{d:"M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z",key:"edeuup"}]],$y=Ee("mouse-pointer-2",Jy);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const tS=[["path",{d:"M12 2v20",key:"t6zp3m"}],["path",{d:"m15 19-3 3-3-3",key:"11eu04"}],["path",{d:"m19 9 3 3-3 3",key:"1mg7y2"}],["path",{d:"M2 12h20",key:"9i4pu4"}],["path",{d:"m5 9-3 3 3 3",key:"j64kie"}],["path",{d:"m9 5 3-3 3 3",key:"l8vdw6"}]],eS=Ee("move",tS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const nS=[["rect",{x:"14",y:"3",width:"5",height:"18",rx:"1",key:"kaeet6"}],["rect",{x:"5",y:"3",width:"5",height:"18",rx:"1",key:"1wsw3u"}]],iS=Ee("pause",nS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const aS=[["path",{d:"M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z",key:"10ikf1"}]],au=Ee("play",aS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const sS=[["path",{d:"M4.9 16.1C1 12.2 1 5.8 4.9 1.9",key:"s0qx1y"}],["path",{d:"M7.8 4.7a6.14 6.14 0 0 0-.8 7.5",key:"1idnkw"}],["circle",{cx:"12",cy:"9",r:"2",key:"1092wv"}],["path",{d:"M16.2 4.8c2 2 2.26 5.11.8 7.47",key:"ojru2q"}],["path",{d:"M19.1 1.9a9.96 9.96 0 0 1 0 14.1",key:"rhi7fg"}],["path",{d:"M9.5 18h5",key:"mfy3pd"}],["path",{d:"m8 22 4-11 4 11",key:"25yftu"}]],rS=Ee("radio-tower",sS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const oS=[["path",{d:"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8",key:"1357e3"}],["path",{d:"M3 3v5h5",key:"1xhq8a"}]],lS=Ee("rotate-ccw",oS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const cS=[["path",{d:"M3 7V5a2 2 0 0 1 2-2h2",key:"aa7l1z"}],["path",{d:"M17 3h2a2 2 0 0 1 2 2v2",key:"4qcy5o"}],["path",{d:"M21 17v2a2 2 0 0 1-2 2h-2",key:"6vwrx8"}],["path",{d:"M7 21H5a2 2 0 0 1-2-2v-2",key:"ioqczr"}]],uS=Ee("scan",cS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const fS=[["path",{d:"M14 17H5",key:"gfn3mx"}],["path",{d:"M19 7h-9",key:"6i9tg"}],["circle",{cx:"17",cy:"17",r:"3",key:"18b49y"}],["circle",{cx:"7",cy:"7",r:"3",key:"dfmy0x"}]],E_=Ee("settings-2",fS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const hS=[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}],["path",{d:"M12 22V2",key:"zs6s6o"}]],dS=Ee("shield-half",hS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const pS=[["path",{d:"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z",key:"oel41y"}]],b_=Ee("shield",pS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const mS=[["rect",{width:"18",height:"18",x:"3",y:"3",rx:"2",key:"afitv7"}]],gS=Ee("square",mS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const vS=[["path",{d:"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z",key:"r04s7s"}]],_S=Ee("star",vS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const xS=[["polyline",{points:"14.5 17.5 3 6 3 3 6 3 17.5 14.5",key:"1hfsw2"}],["line",{x1:"13",x2:"19",y1:"19",y2:"13",key:"1vrmhu"}],["line",{x1:"16",x2:"20",y1:"16",y2:"20",key:"1bron3"}],["line",{x1:"19",x2:"21",y1:"21",y2:"19",key:"13pww6"}],["polyline",{points:"14.5 6.5 18 3 21 3 21 6 17.5 9.5",key:"hbey2j"}],["line",{x1:"5",x2:"9",y1:"14",y2:"18",key:"1hf58s"}],["line",{x1:"7",x2:"4",y1:"17",y2:"20",key:"pidxm4"}],["line",{x1:"3",x2:"5",y1:"19",y2:"21",key:"1pehsh"}]],yS=Ee("swords",xS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const SS=[["path",{d:"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3",key:"wmoenq"}],["path",{d:"M12 9v4",key:"juzpu7"}],["path",{d:"M12 17h.01",key:"p32p05"}]],MS=Ee("triangle-alert",SS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const ES=[["path",{d:"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2",key:"1yyitq"}],["path",{d:"M16 3.128a4 4 0 0 1 0 7.744",key:"16gr8j"}],["path",{d:"M22 21v-2a4 4 0 0 0-3-3.87",key:"kshegd"}],["circle",{cx:"9",cy:"7",r:"4",key:"nufk8"}]],id=Ee("users",ES);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const bS=[["circle",{cx:"12",cy:"4.5",r:"2.5",key:"r5ysbb"}],["path",{d:"m10.2 6.3-3.9 3.9",key:"1nzqf6"}],["circle",{cx:"4.5",cy:"12",r:"2.5",key:"jydg6v"}],["path",{d:"M7 12h10",key:"b7w52i"}],["circle",{cx:"19.5",cy:"12",r:"2.5",key:"1piiel"}],["path",{d:"m13.8 17.7 3.9-3.9",key:"1wyg1y"}],["circle",{cx:"12",cy:"19.5",r:"2.5",key:"13o1pw"}]],TS=Ee("waypoints",bS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const AS=[["path",{d:"M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.106-3.105c.32-.322.863-.22.983.218a6 6 0 0 1-8.259 7.057l-7.91 7.91a1 1 0 0 1-2.999-3l7.91-7.91a6 6 0 0 1 7.057-8.259c.438.12.54.662.219.984z",key:"1ngwbx"}]],RS=Ee("wrench",AS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const wS=[["path",{d:"M18 6 6 18",key:"1bl5f8"}],["path",{d:"m6 6 12 12",key:"d8bk6v"}]],ad=Ee("x",wS);/**
 * @license lucide-react v0.539.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const CS=[["path",{d:"M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z",key:"1xq2db"}]],DS=Ee("zap",CS),sd=["Helix Directorate","Verdant Chorus"],US=["Easy","Normal","Hard"],T_=[["Core Relay","Grid Pylon","Assembly Bay","Signal Foundry","Sentry Arc","Flux Tap","Fabricator","Kestrel","Bulwark","Arc Lancer","Mender Rig","Mortar Crawler","Aegis Frame"],["Heartgrove","Root Node","Brood Hollow","Memory Bloom","Needle Pod","Flux Tap","Tender","Glimmerwing","Thornling","Sporecaster","Bloom Sage","Rift Stag","Carapace Guard","Crownbeast"]];function Ve(r,t,n,a,o,c,u,h,m=0,p=0,g=1,v=0,_=0,y="",b=""){return{role:r,ore:t,flux:n,seconds:a,hp:o,r:c,speed:u,sight:h,range:m,damage:p,period:g,supply:v,armor:_,skill:y,desc:b}}const cv=[Ve("Headquarters",330,0,26,1850,3.1,0,17,8,12,1,0,3,"","Ore drop-off • Trains workers and scouts • +16 supply"),Ve("Supply",80,0,8,440,1.45,0,12,0,0,1,0,1,"","Extends territory and provides 12 supply"),Ve("Production",135,0,12,820,2.15,0,12,0,0,1,0,2,"","Trains your army • Tech unlocks specialists"),Ve("Technology",140,40,15,670,1.8,0,12,0,0,1,0,1,"","Unlocks specialists and combat upgrades"),Ve("Defense",110,15,10,500,1.4,0,13,10,26,1,0,2,"","Automated point defense"),Ve("Extraction",85,0,8,450,1.4,0,10,0,0,1,0,1,"","Place on a violet vent • +3 flux per second")],su=[[...cv,Ve("Worker",45,0,6,70,.49,3.8,9,1.3,5,1,1,0,"Emergency Weld","Mines ore, builds and repairs • Weld heals a nearby structure"),Ve("Scout",65,0,8,95,.64,7,21,5,7,.8,1,0,"Sensor Spike","Reveal target area for 22s"),Ve("Light",65,0,7,145,.64,3.6,11,6.4,17,.85,2,1,"Brace","+3 range while immobile • +6 vs light"),Ve("Anti-armor",105,25,10,165,.72,3,12,8,32,1.5,3,1,"Overdrive","+19 vs armored • Rapid fire for 6s"),Ve("Support",90,35,11,130,.68,4,12,7,0,1,2,0,"Repair Field","Auto repairs units • Pulse heals nearby allies"),Ve("Siege",150,60,16,210,.88,2.55,14,12,55,2.7,4,2,"Overdrive","Splash • +44 vs structures • Minimum range 3"),Ve("Heavy",205,90,20,475,1,2.4,11,6,37,1.25,5,4,"Barrier","Absorbs 120 damage for 8s")],[...cv,Ve("Worker",45,0,6,65,.47,4,10,1.4,5,1,1,0,"Rootstep","Mines and grows structures • Blink to a friendly root zone"),Ve("Hover scout",55,0,7,75,.57,8,21,0,0,1,1,0,"Far Sight","Crosses cliffs • Reveal target area for 22s"),Ve("Light",40,0,5,108,.53,5.2,10,1.15,14,.6,1,0,"Pounce","Accelerates near wounded prey • Sprint for 6s"),Ve("Skirmisher",85,10,9,115,.61,4.4,12,6.8,16,.9,2,0,"Frenzy","Slowing hit • Rapid fire for 6s"),Ve("Support",90,35,10,115,.65,4.4,12,7,0,1,2,0,"Mend Spores","Auto heals units • Pulse heals nearby allies"),Ve("Siege",145,55,14,170,.84,3.4,14,11,50,2.4,4,1,"Frenzy","Delayed splash • +44 vs structures • Minimum range 3"),Ve("Tank",125,30,12,340,.91,3.1,10,1.6,25,1,3,4,"Curl","Immobile shell absorbs 65% of damage"),Ve("Heavy",210,90,20,500,1.1,3.4,12,2.2,50,1,5,3,"Rebloom","Regenerates allies nearby • Heal pulse")]],A_=[Ve("Prism Ore",0,0,0,1,1.18,0,0),Ve("Flux Vent",0,0,0,1,1.4,0,0),Ve("Watch Pylon",0,0,0,1,1.15,0,19),Ve("Salvage",0,0,0,1,.8,0,0),Ve("Glass Wall",0,0,0,360,1.6,0,0)];function ap(r,t){return r<0?A_[t]:su[r][t]}function Ti(r,t){return r<0?A_[t].role:T_[r][t]}const sp=(r,t)=>t===0?[6,7]:t===2?su[r].slice(8).map((n,a)=>a+8):[],NS=(r,t)=>Ve(r===20?"Weapon tuning":"Armor weave",100+t*50,45+t*25,14+t*4,1,0,0,0);for(const[r,t]of su.entries())if(t.length!==T_[r].length||t.some(n=>n.hp<=0||n.r<=0||n.seconds<=0||n.period<=0))throw Error("Invalid faction data");const pe=128,jt=(r,t)=>({x:r,z:t}),xn=(r,t=1,n=pe-1)=>Math.max(t,Math.min(n,r)),Ze=(r,t)=>Math.hypot(r.x-t.x,r.z-t.z),LS=r=>jt(pe-r.x,pe-r.z),Yn=[jt(23,102),jt(105,26)],rd=[jt(39,74),jt(89,54)],OS=[jt(51,43),jt(77,85)],ru=[];for(const r of[[5,104,3,23],[18,118,16,4],[13,88,11,3],[33,92,5,2.6],[37,116,4,6],[46,97,6,4],[31,63,12,4],[18,72,4,6],[12,42,7,4],[28,20,4,10],[47,27,7,5],[53,59,3,9],[51,81,3,7],[55,111,4,9],[10,10,6,5],[38,44,6,4]])ru.push(r,[128-r[0],128-r[1],r[2],r[3]]);const od=[26,64,102];function ld(r,t){return Math.abs(r-64)<5.2+Math.sin(t*.55)*.8&&od.every(n=>Math.abs(n-t)>5.6)}function R_(r,t,n=0){return ru.some(([a,o,c,u])=>((r-a)/(c+n))**2+((t-o)/(u+n))**2<1)}const jn=r=>Math.floor(r.z)*pe+Math.floor(r.x),ts=new Uint8Array(pe*pe);for(let r=0;r<pe*pe;r++){const t=r%pe+.5,n=Math.floor(r/pe)+.5;ts[r]=+(t<1||t>127||n<1||n>127||ld(t,n)||R_(t,n,.2))}const PS=[1,-1,pe,-pe],zS=[1,-1,pe,-pe,1+pe,1-pe,-1+pe,-1-pe];class BS{cells=ts.slice();flows=new Map;reset(t){this.cells.set(ts),this.flows.clear();for(const n of t)for(let a=Math.floor(n.x-n.r-1);a<=n.x+n.r+1;a++)for(let o=Math.floor(n.z-n.r-1);o<=n.z+n.r+1;o++)Math.hypot(a+.5-n.x,o+.5-n.z)<n.r+.22&&(this.cells[o*pe+a]=1)}step(t,n){const a=jn(n),o=jn(t);let c=this.flows.get(a);if(!c){this.flows.size>=120&&this.flows.clear(),c=new Uint16Array(pe*pe),this.flows.set(a,c);const m=new Int32Array(pe*pe);let p=0,g=1;for(m[0]=a,c[a]=1;p<g;){const v=m[p++],_=c[v];for(const y of PS){const b=v+y;!c[b]&&(!this.cells[b]||this.cells[v]&&_<6&&b>pe&&b<pe*(pe-1)&&b%pe>0&&b%pe<127)&&(c[b]=_+1,m[g++]=b)}}}let u=o,h=c[o]||99999;for(const m of zS){const p=o+m;if(Math.abs(m)===127||Math.abs(m)===129){const v=m>0?pe:-pe;if(this.cells[o+v]||this.cells[p-v])continue}if(this.cells[p]||!c[p])continue;const g=c[p]+.004*Math.hypot(p%pe+.5-n.x,Math.floor(p/pe)+.5-n.z);g<h&&(u=p,h=g)}return u===o?n:jt(u%pe+.5,Math.floor(u/pe)+.5)}}function IS(r){const t=r.teams[1],n=r.entities.filter(T=>T.side===1&&T.hp>0),a=n.find(T=>!T.k);if(!a)return;const o=T=>n.filter(L=>L.k===T),c=T=>o(T).length,u=o(6),h=n.filter(T=>T.k>=8),m=r.entities.filter(T=>!T.side&&r.see(1,T)),p=Wi(a,m,()=>!0,23),g=Wi(a,u,T=>T.orders[0]?.op!=="work"),v=(T,L,F)=>{if(!g||r.check(1,T))return!1;for(let I=0;I<50;I++){const k=jt(L+Math.sin(I*2.4)*I*.24,F+Math.cos(I*2.4)*I*.24);if(!r.site(1,T,k))return r.issue(1,[g.id],"build",k,void 0,T)}return!1},_=(T,L)=>r.issue(1,[T],"train",a,void 0,L),y=r.level===0,b=r.level===2,A=r.tutorial?3:y?9:b?36:23,S=r.tick/20;if(g){const T=n.find(L=>!L.active&&!u.some(F=>F.orders[0]?.target===L.id));T?r.issue(1,[g.id],"work",T,T.id):c(2)?t.cap-t.used<5&&t.cap<130?v(1,105,19):c(5)?c(1)?!c(4)&&S>50?v(4,96,36):S>(y?180:85)&&!c(3)?v(3,101,32):!y&&c(2)<2&&S>120?v(2,96,17):!y&&S>180&&c(0)<2?v(0,rd[1].x,rd[1].z):a.hp<a.d.hp&&r.issue(1,[g.id],"work",a,a.id):v(1,110,20):v(5,96,30):v(2,98,24)}for(const T of o(0))T.active&&!T.queue.length&&u.length<(y?7:b?13:10)+4*(c(0)-1)&&_(T.id,6);const x=o(3)[0];x?.active&&!x.queue.length&&t.ore>300&&S>170&&_(x.id,t.attack<=t.armor?20:21);const M=o(7)[0];if(M&&!r.scouted&&S>55&&!r.tutorial&&(r.scouted=!0,r.phase="Scout",r.issue(1,[M.id],"move",jt(31,103)),r.issue(1,[M.id],"move",Yn[1],void 0,void 0,!0)),S>(y?30:10)&&h.length<A){for(const T of o(2))if(T.active&&!T.queue.length){const L=x?.active?[8,9,8,12,9,11,10,8,9,8,11,T.f?13:12]:[8,8,9],F=L[(t.made+T.id)%L.length];_(T.id,F)||_(T.id,8)}}if(p){r.phase="Defend",r.issue(1,h.map(T=>T.id),"march",p);return}if(r.tutorial)return;if(S>=(y?320:b?125:210)+r.wave*(y?180:b?85:125)&&h.length>=(y?4:7)){r.phase="Assault",r.wave++;const T=[...r.memory[1].values()].find(L=>L.k===0)??Yn[0];r.issue(1,h.map(L=>L.id),"march",T)}else{const T=h.filter(L=>!L.orders.length&&Ze(a,L)<13);T.length&&r.issue(1,T.map(L=>L.id),"march",jt(93,38))}for(const T of h)T.attacking&&T.skill<=r.tick&&T.k!==8&&T.k!==12&&r.issue(1,[T.id],"ability",T)}class uv{constructor(t,n,a,o,c,u){this.id=t,this.side=n,this.f=a,this.k=o,this.x=c,this.z=u,this.d=ap(a,o),this.hp=this.d.hp,this.r=this.d.r,this.old=jt(c,u),this.angle=n===1?-1:2.3}hp;d;r;old;angle=0;lastShot=-100;hit=-100;cool=0;skill=0;buff=0;shield=0;braced=!1;moving=!1;cargo=0;gather=0;built=1;orders=[];queue=[];rally;stock=4200;owner=-1;channel=0;goal;attacking=0;get unit(){return this.k>=6}get title(){return Ti(this.f,this.k)}get hover(){return this.k===7&&this.f===1}get active(){return this.hp>0&&this.built>=1}get range(){return this.d.range+(this.braced&&this.k===8?3:0)}}const fv=()=>({ore:440,flux:20,used:7,cap:16,attack:0,armor:0,earned:0,gas:0,kills:0,lost:0,made:0,expanded:0,army:[],income:[]});function Wi(r,t,n,a=1/0){let o;for(const c of t)if(n(c)){const u=(r.x-c.x)**2+(r.z-c.z)**2;u<a*a&&(a=Math.sqrt(u),o=c)}return o}const Fr=r=>Math.floor(r/1200).toString().padStart(2,"0")+":"+(Math.floor(r/20)%60).toString().padStart(2,"0");class xh{constructor(t=0,n=1,a=!1){this.human=t,this.level=n,this.tutorial=a;for(let o=0;o<2;o++){const c=u=>o?LS(u):u;this.spawn(o,0,Yn[o]);for(let u=0;u<6;u++){const h=this.spawn(-1,0,c(jt(12+Math.abs(u-2.5)*.97,95+u*2.58))),m=this.spawn(o,6,c(jt(18.1+u%2*1.75,97+u*1.55)));m.orders=[{op:"mine",target:h.id,x:h.x,z:h.z}]}this.spawn(o,7,c(jt(28,105))),this.spawn(-1,1,c(jt(32,98)));for(const u of[rd[o],c(jt(14,28))]){for(let h=0;h<5;h++)this.spawn(-1,0,jt(u.x+(o?1:-1)*(7+Math.sin(h*.8)),u.z-5+2.5*h));this.spawn(-1,1,jt(u.x+(o?-6:6),u.z+2))}this.spawn(-1,2,OS[o]),this.spawn(-1,3,c(jt(48,67))),this.spawn(-1,3,c(jt(32,85)));for(let u=0;u<4;u++)this.spawn(-1,4,c(jt(57,22+u*2.7)));for(let u=0;u<3;u++)this.spawn(-1,0,c(jt(55,63+u*2.6))).stock=700}this.refresh(),this.vision(),this.event("Deployment • Glass Ravine")}tick=0;winner=-1;next=1;seq=0;entities=[];ids=new Map;teams=[fv(),fv()];nav=new BS;dirty=!0;fog=[new Uint8Array(pe*pe),new Uint8Array(pe*pe)];memory=[new Map,new Map];spikes=[];shots=[];fx=[];alerts=[];events=[];log=[];flags=new Set;wave=0;scouted=!1;phase="Opening";hashes=[];spawn(t,n,a){const o=new uv(this.next++,t,t<0?-1:t?1-this.human:this.human,n,a.x,a.z);return this.entities.push(o),this.ids.set(o.id,o),o.unit||(this.dirty=!0),o}refresh(){this.dirty&&(this.nav.reset(this.entities.filter(t=>!t.unit&&(t.side>=0||t.k!==1&&t.k!==3))),this.dirty=!1),this.teams.forEach((t,n)=>{t.used=0,t.cap=0;for(const a of this.entities)a.side===n&&(t.used+=a.d.supply,a.active&&(t.cap+=a.k===0?16:a.k===1?12:0))})}see(t,n){return this.fog[t][jn(n)]===2}visible(t){return t.side<=0||this.see(0,t)}vision(){for(let t=0;t<2;t++){const n=this.fog[t];for(let c=0;c<n.length;c++)n[c]===2&&(n[c]=1);const a=(c,u)=>{for(let h=Math.max(0,Math.floor(c.z-u));h<=Math.min(127,c.z+u);h++){const m=Math.sqrt(Math.max(0,u*u-(h+.5-c.z)**2));n.fill(2,h*pe+Math.max(0,Math.floor(c.x-m)),h*pe+Math.min(128,Math.ceil(c.x+m)))}};this.tick>=21600&&this.tick%1800<160&&n.fill(2);for(const c of this.entities)(c.side===t||c.owner===t)&&a(c,c.active?c.d.sight:5);for(const c of this.spikes)c.side===t&&a(c,16);const o=this.memory[t];for(const[c,u]of o)this.see(t,u)&&!this.ids.has(c)&&o.delete(c);for(const c of this.entities)if(c.side===1-t&&!c.unit&&this.see(t,c)){const u=Object.assign(new uv(c.id,c.side,c.f,c.k,c.x,c.z),{hp:c.hp,built:c.built,hit:this.tick});o.set(c.id,u)}}}event(t){this.events.push({t:this.tick,msg:t})}alert(t,n=Yn[0],a=!1){this.alerts.some(o=>o.msg===t&&this.tick-o.t<(a?130:40))||(this.alerts.unshift({x:n.x,z:n.z,msg:t,alarm:a,t:this.tick}),this.alerts.length=Math.min(10,this.alerts.length))}effect(t,n,a,o=1){this.see(0,t)&&this.fx.push({x:t.x,z:t.z,t:this.tick,type:n,f:a,r:o})}cost(t,n){const a=this.teams[t];return n>=20?NS(n,n===20?a.attack:a.armor):ap(t?1-this.human:this.human,n)}check(t,n){const a=this.teams[t],o=this.cost(t,n);return o?n>=20&&((n===20?a.attack:a.armor)>=3||this.entities.some(c=>c.side===t&&c.queue.some(u=>u.k===n)))?"Max level or already queued":n>=10&&n<20&&!this.entities.some(c=>c.side===t&&c.k===3&&c.active)?"Requires "+Ti(t?1-this.human:this.human,3):a.ore<o.ore?"Need "+(o.ore-a.ore)+" more ore":a.flux<o.flux?"Need "+(o.flux-a.flux)+" more flux":"":"Invalid blueprint"}site(t,n,a){const o=this.cost(t,n);if(!o||n<0||n>5)return"Invalid structure";if(n===5&&!Wi(a,this.entities,c=>c.side<0&&c.k===1,.65))return"Place on a violet flux vent";if(n!==0&&n!==5&&!this.entities.some(c=>c.side===t&&c.active&&(c.k===0||c.k===1)&&Ze(a,c)<=16))return"Outside build radius";if(!this.see(t,a))return"Scout this location first";if(this.entities.some(c=>!c.unit&&!(c.side<0&&c.k===1&&n===5)&&Ze(a,c)<o.r+c.r+.6))return"Site occupied";for(let c=-o.r;c<=o.r;c+=.5)for(let u=-o.r;u<=o.r;u+=.5)if(c*c+u*u<=o.r*o.r&&(ts[jn(jt(c+a.x,u+a.z))]||Math.abs(c+a.x-64)<6||c+a.x<1||u+a.z<1||c+a.x>=127||u+a.z>=127))return"Uneven terrain";return""}issue(t,n,a,o=Yn[t],c,u,h=!1){const m={x:xn(o.x),z:xn(o.z),ids:[...n],op:a,target:c,kind:u,append:h,side:t,tick:this.tick,seq:this.seq++};return this.apply(m)}apply(t){const{side:n,op:a,target:o,append:c,kind:u=0}=t;if(this.winner>=0||!Number.isFinite(t.x+t.z)||t.tick!==this.tick||![0,1].includes(n)||t.x<1||t.z<1||t.x>127||t.z>127)return!1;const h=t.ids.map(S=>this.ids.get(S)).filter(S=>!!S&&S.side===n&&S.hp>0),m=S=>(n||this.alert(S),!1),p=()=>(n||(this.log.push(t),this.flags.add(a)),!0);if(a==="resign")return this.winner=1-n,p();if(!h.length)return!1;const g=this.teams[n],v=h[0],_=this.ids.get(o??-1);if(_&&_.side===1-n&&!this.see(n,_))return!1;const y=(S,x=-1)=>{g.ore+=Math.floor(x*S.ore),g.flux+=Math.floor(x*S.flux)};if(a==="train"){if(!v.active||!(sp(v.f,v.k).includes(u)||v.k===3&&(u===20||u===21)))return!1;if(v.queue.length>=6)return m("Queue full");const S=this.check(n,u);if(S)return m(S);const x=this.cost(n,u);return y(x),v.queue.push({k:u,t:0,d:x}),p()}if(a==="cancel")return v.active?v.queue[u]?(y(v.queue.splice(u,1)[0].d,1),p()):!1:(v.hp=0,y(v.d,.75),this.dirty=!0,p());if(a==="build"){const S=Wi(t,h,D=>D.k===6);if(!S)return!1;const x=this.site(n,u,t)||this.check(n,u);if(x)return m(x);const M=this.spawn(n,u,t);return M.built=.01,M.hp=Math.ceil(M.d.hp*.1),y(M.d),c||(S.orders=[]),S.orders.push({x:M.x,z:M.z,op:"work",target:M.id}),p()}if(a==="ability"){let S=!1;for(const x of h)if(!(!x.unit||x.skill>this.tick)){if(x.k===8&&!x.f||x.k===12&&x.f)x.braced=!x.braced,x.skill=this.tick+6;else{if(x.k===7){if(Ze(x,t)>32)return m("Outside sensor range");this.spikes.push({...jt(t.x,t.z),side:n,end:this.tick+440})}if(x.k===6&&x.f){if(!this.entities.some(M=>M.side===n&&M.k<2&&Ze(t,M)<12)||this.nav.cells[jn(t)])return m("Choose open ground near a root");x.x=t.x,x.z=t.z,x.orders=[]}if(x.k===6&&!x.f){const M=Wi(x,this.entities,D=>D.side===n&&!D.unit&&D.hp<D.d.hp,9);if(!M)return m("No damaged building nearby");if(g.flux<5)return m("Requires 5 flux");g.flux-=5,M.hp=Math.min(M.d.hp,M.hp+60)}if(x.k===10||x.k===13)for(const M of this.entities)M.unit&&M.side===n&&Ze(M,x)<8&&(M.hp=Math.min(M.d.hp,M.hp+65));x.k===12&&(x.shield=120),x.buff=this.tick+(x.k===12?160:120),x.skill=this.tick+360}this.effect(x,"pulse",x.f,3),S=!0}return S?p():m("Ability cooling down")}let b=0;const A=Math.ceil(Math.sqrt(h.length));for(const S of h){if(!S.unit){a==="rally"&&[0,2].includes(S.k)&&(S.rally={x:t.x,z:t.z,op:_?.side===-1&&_.k===0?"mine":"march",target:o},b++);continue}if(!(a==="rally"||a==="mine"&&(!_||_.side!==-1||_.k!==0||S.k!==6)||a==="attack"&&(!_||!(_.side===1-n||_.side===-1&&_.k===4)||!S.d.damage)||a==="work"&&(!_||_.side!==n||S.k!==6)||a==="follow"&&(!_||_.side!==n||S===_))){if((!c||a==="stop")&&(S.orders=[]),a!=="stop"){let x=jt(t.x,t.z);if(h.length>1&&["march","move","patrol"].includes(a)){const M=jt(xn(x.x+(b%A-(A-1)/2)*1.65),xn(x.z+(Math.floor(b/A)-(Math.ceil(h.length/A)-1)/2)*1.65));this.nav.cells[jn(M)]||(x=M)}S.orders.push({...x,op:a,target:o,origin:jt(S.x,S.z)})}b++}}return b?p():!1}move(t,n,a){const o=Ze(t,n);if(o<=a)return!0;if(t.braced)return!1;t.goal=n;let c=n;if(!t.hover){const g=Math.ceil(o);for(let v=1;v<g;v++){const _=jt(t.x+(n.x-t.x)*v/o,t.z+(n.z-t.z)*v/o);if(this.nav.cells[jn(_)]&&Ze(_,n)>a-.25){c=this.nav.step(t,n);break}}}const u=Ze(t,c)||1,h=t.d.speed/20*(t.cool>this.tick?.63:1)*(t.k===8&&t.f&&t.buff>this.tick?1.7:1);t.angle=Math.atan2(c.x-t.x,c.z-t.z),t.moving=!0;const m=xn(t.x+(c.x-t.x)/u*Math.min(u,h)),p=xn(t.z+(c.z-t.z)/u*Math.min(u,h));if(t.hover||!this.nav.cells[jn(jt(m,p))]||this.nav.cells[jn(t)])t.x=m,t.z=p;else{if(o<a+1.1)return!0;{const g=this.nav.step(t,n),v=Ze(g,t)||1,_=t.x+(g.x-t.x)*h/v,y=t.z+(g.z-t.z)*h/v;this.nav.cells[jn(jt(_,y))]?this.nav.cells[jn(jt(_,t.z))]?this.nav.cells[jn(jt(t.x,y))]||(t.z=y):t.x=_:(t.x=_,t.z=y)}}return!1}gather(t,n){if(t.cargo){const a=Wi(t,this.entities,o=>o.side===t.side&&!o.k&&o.active);if(a&&this.move(t,a,a.r+t.r+.42)){const o=this.teams[t.side];o.ore+=t.cargo,o.earned+=t.cargo,t.cargo=0,this.effect(t,"credit",t.f),t.side||this.flags.add("delivery")}return}if(!n||n.stock<=0){if(n=Wi(t,this.entities,a=>a.side===-1&&!a.k&&a.stock>0,36),!n){t.orders.shift();return}t.orders[0]={op:"mine",target:n.id,x:n.x,z:n.z}}this.move(t,n,n.r+t.r+.33)?(t.angle=Math.atan2(n.x-t.x,n.z-t.z),++t.gather>=32&&(t.cargo=Math.min(this.tick>=21600?14:12,n.stock),n.stock-=t.cargo,t.gather=0,n.stock||(n.hp=0,t.side||this.alert("Ore seam depleted",n)))):t.gather=0}structure(t){const n=this.teams[t.side];if(t.k===5&&this.tick%20===0){const m=this.tick>=21600&&this.tick%40===0?4:3;n.flux+=m,n.gas+=m}const a=t.queue[0];if(!a)return;if(a.d.supply&&a.d.supply+n.used>n.cap){!t.side&&this.tick%120===0&&this.alert("Supply blocked • Build "+Ti(t.f,1),t);return}if(++a.t<a.d.seconds*20)return;if(t.queue.shift(),a.k>=20){a.k===20?n.attack++:n.armor++,t.side||(this.alert(a.d.role+" complete",t),this.event(a.d.role+" upgraded"));return}const o=t.rally??jt(t.x+4,t.z+(t.side?-6:6));let c=t.x,u=t.z;for(let m=0;m<32;m++){const p=Math.atan2(o.x-t.x,o.z-t.z)+m*.42;if(c=xn(t.x+Math.sin(p)*(t.r+a.d.r+.6)),u=xn(t.z+Math.cos(p)*(t.r+a.d.r+.6)),!this.nav.cells[jn(jt(c,u))])break}const h=this.spawn(t.side,a.k,jt(c,u));n.used+=h.d.supply,n.made++,t.rally?h.orders.push({...t.rally,op:h.k===6?t.rally.op:"march"}):h.k===6&&h.orders.push({...jt(c,u),op:"mine"}),t.side||(this.alert(h.title+" ready",t),a.k>=8&&this.flags.add("troop"))}update(t){if(t.old=jt(t.x,t.z),t.moving=!1,t.goal=void 0,t.attacking=0,!t.active||t.side<0)return;if(t.unit||this.structure(t),t.f&&t.unit&&this.tick%20===0&&this.tick-t.hit>80&&(t.hp=Math.min(t.d.hp,t.hp+2)),t.k===13&&this.tick%20===0)for(const c of this.entities)c.side===t.side&&c.unit&&Ze(c,t)<7&&(c.hp=Math.min(c.d.hp,c.hp+4));const n=t.orders[0],a=n?.target?this.ids.get(n.target):void 0;if(n?.op==="mine"){this.gather(t,a);return}if(n?.op==="work"){if(!a||a.hp<=0||a.active&&a.hp>=a.d.hp){t.orders.shift(),t.orders.length||t.orders.push({...jt(t.x,t.z),op:"mine"});return}this.move(t,a,a.r+t.r+.6)&&(t.angle=Math.atan2(a.x-t.x,a.z-t.z),a.active?a.hp=Math.min(a.d.hp,a.hp+1):(a.built=Math.min(1,a.built+1/(20*a.d.seconds)),a.hp=Math.min(a.d.hp,a.hp+a.d.hp*.9/(20*a.d.seconds)),a.active&&(a.k===0&&(this.teams[t.side].expanded=this.tick),t.side||(this.alert(a.title+" complete",a),this.event(a.title+" operational"),this.flags.add("built"+a.k)))));return}if(t.k===10&&this.tick-t.lastShot>19){const c=Wi(t,this.entities,u=>u.side===t.side&&u!==t&&u.unit&&u.hp<u.d.hp,t.range);c&&(c.hp=Math.min(c.d.hp,c.hp+16),this.effect(c,"pulse",t.f),t.lastShot=this.tick)}let o;if(n?.op==="attack"){if(!a||a.hp<=0){t.orders.shift();return}if(a.side>=0&&!this.see(t.side,a)){t.orders[0]={op:"march",x:n.x,z:n.z};return}o=a}else if(t.d.damage&&n?.op!=="move"&&t.k!==6){let c=1/0;for(const u of this.entities){if(u.side!==1-t.side||u.hp<=0)continue;const h=Ze(t,u)-u.r;if(h>t.range+(n?.op==="march"||n?.op==="patrol"||n?.op==="follow"?4:t.range<3?3:0)||!this.see(t.side,u)||t.k===11&&h<3)continue;const m=h-(u.d.damage?3:0)-(u.hover&&t.k===4?6:0);m<c&&(o=u,c=m)}}if(o){const c=o,u=Ze(t,c)-c.r;if(t.attacking=c.id,t.k===11&&u<3){n?.op==="attack"&&this.move(t,jt(xn(t.x+(t.x-c.x)*4),xn(t.z+(t.z-c.z)*4)),.5);return}if(u<=t.range+.05){if(t.angle=Math.atan2(c.x-t.x,c.z-t.z),this.tick-t.lastShot>=t.d.period*20*(t.buff>this.tick&&[9,11].includes(t.k)?.55:1)){t.lastShot=this.tick;const h=t.k===9&&!t.f&&c.d.armor>=2?19:t.k===8&&!t.f&&c.d.armor<2?6:t.k===11&&!c.unit?44:0;this.shots.push({a:jt(t.x,t.z),b:jt(c.x,c.z),target:c.id,start:this.tick,end:this.tick+(t.k===11?20:Math.max(2,Math.ceil(u*.85))),f:t.f,side:t.side,k:t.k,amount:(t.d.damage+h)*(1+this.teams[t.side].attack*.1)}),this.effect(t,"fire",t.f,t.r)}return}t.unit&&n?.op!=="hold"&&this.move(t,c,t.range+c.r-.1);return}if(n&&n.op!=="hold"){if(n.op==="follow"){a?this.move(t,a,a.r+2):t.orders.shift();return}if(this.move(t,n,.4)||this.nav.cells[jn(n)]&&Ze(t,n)<4)if(n.op==="patrol"&&n.origin){const c=jt(n.x,n.z);n.x=n.origin.x,n.z=n.origin.z,n.origin=c}else t.orders.shift()}}damage(t,n,a){if(t.hp<=0)return;let o=Math.max(1,Math.round(n.amount*a*(t.braced&&t.f?.35:1)*(t.side<0?1:1-.08*this.teams[t.side].armor)-t.d.armor));if(t.shield&&t.buff>this.tick){const c=Math.min(t.shield,o);t.shield-=c,o-=c}t.hp-=o,t.hit=this.tick,n.k===9&&n.f&&(t.cool=this.tick+30),t.side||this.alert(t.unit?"Units under attack":"Base under attack",t,!0),this.effect(t,"impact",n.f,t.r),t.hp<=0&&(this.effect(t,"death",t.f,t.r),t.side>=0&&(this.teams[n.side].kills++,this.teams[t.side].lost++,t.k===0&&t.built===1&&Ze(t,Yn[t.side])<.01&&(this.winner=n.side,this.event(t.title+" destroyed"))))}separate(){const t=new Map;for(const n of this.entities)if(n.unit){const a=Math.floor(n.x/3)+Math.floor(n.z/3)*50;for(const o of[-51,-50,-49,-1,0,1,49,50,51]){const c=t.get(a+o);if(c)for(const u of c){const h=Ze(n,u),m=n.r+u.r+.08;if(h>=m||n.hover!==u.hover)continue;const p=(m-h)*.49/(h||1),g=(h?n.x-u.x:1)*p,v=(n.z-u.z)*p;this.push(n,g,v),this.push(u,-g,-v)}}if(t.has(a)||t.set(a,[]),t.get(a).push(n),!n.hover){for(const o of this.entities)if(!o.unit&&(o.side!==-1||o.k!==1&&o.k!==3)){const c=n.r+o.r+.05;if(Math.abs(n.x-o.x)>c||Math.abs(n.z-o.z)>c)continue;const u=Ze(n,o);u<c&&(n.x=o.x+(u?(n.x-o.x)/u:1)*c,n.z=o.z+(u?(n.z-o.z)/u:0)*c)}}n.x=xn(n.x),n.z=xn(n.z)}}push(t,n,a){(t.hover||!this.nav.cells[jn(jt(t.x+n,t.z+a))])&&(t.x+=n,t.z+=a)}step(){if(!(this.winner>=0)){this.tick++,this.refresh(),this.tick%5===0&&this.vision(),this.tick%[60,36,24][this.level]===0&&IS(this);for(const t of this.entities)this.update(t);this.separate();for(const t of this.shots)if(t.end<=this.tick){const n=this.ids.get(t.target);if(t.k===11){for(const a of this.entities)a.side===1-t.side&&Ze(a,t.b)<2.6+a.r&&this.damage(a,t,a===n?1:.6);this.effect(t.b,"death",t.f,1)}n&&(t.k!==11||n.side<0)&&this.damage(n,t,1)}for(const t of this.entities){if(t.side===-1&&t.k===2){let n=0;for(const a of this.entities)a.unit&&Ze(t,a)<4&&(n|=1<<a.side);if(n===1||n===2){const a=n-1;t.owner===a?t.channel=0:((a&&t.channel>0||!a&&t.channel<0)&&(t.channel=0),t.channel+=a?-1:1,Math.abs(t.channel)>=60&&(t.owner=a,t.channel=0,this.alert(a?"Enemy holds a watch pylon":"Watch pylon secured",t)))}else t.channel=0}if(t.side===-1&&t.k===3){const n=Wi(t,this.entities,a=>a.unit,2);n&&(this.teams[n.side].ore+=90,this.teams[n.side].flux+=35,t.hp=0,n.side||this.alert("Salvaged 90 ore + 35 flux",t))}t.hp<=0&&(this.ids.delete(t.id),t.unit||(this.dirty=!0))}this.entities=this.entities.filter(t=>t.hp>0),this.shots=this.shots.filter(t=>t.end>this.tick),this.spikes=this.spikes.filter(t=>t.end>this.tick),this.fx=this.fx.filter(t=>t.t>this.tick-20),this.tick%100===0&&(this.hashes.push(this.hash()),this.teams.forEach((t,n)=>{t.army.push(this.entities.reduce((a,o)=>a+(o.side===n&&o.k>=8?o.d.ore+o.d.flux:0),0)),t.income.push(t.earned+t.gas)})),this.tick===21600&&this.alert("Surge • Enhanced yields and reveal pulses")}}hash(){let t=123;for(const n of this.entities)for(const a of[n.id,n.k,n.x*100,n.z*100,n.hp,n.queue[0]?.t??0,n.stock])t=Math.imul(t^a,16777619);for(const n of this.teams)t=Math.imul(t^n.ore^n.flux,16777619);return t>>>0}}/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */const rp="179",FS=0,hv=1,HS=2,w_=1,C_=2,_a=3,es=0,ni=1,Oi=2,Ja=0,zr=1,dv=2,pv=3,mv=4,kS=5,ws=100,GS=101,VS=102,XS=103,jS=104,WS=200,qS=201,YS=202,ZS=203,cd=204,ud=205,KS=206,QS=207,JS=208,$S=209,tM=210,eM=211,nM=212,iM=213,aM=214,fd=0,hd=1,dd=2,Hr=3,pd=4,md=5,gd=6,vd=7,op=0,sM=1,rM=2,$a=0,oM=1,lM=2,cM=3,uM=4,fM=5,hM=6,dM=7,D_=300,kr=301,Gr=302,_d=303,xd=304,ou=306,yd=1e3,Ds=1001,Sd=1002,pi=1003,pM=1004,Mc=1005,zi=1006,yh=1007,Us=1008,Ki=1009,U_=1010,N_=1011,el=1012,lp=1013,Ls=1014,Yi=1015,ll=1016,cp=1017,up=1018,nl=1020,L_=35902,O_=1021,P_=1022,Bi=1023,il=1026,al=1027,lu=1028,fp=1029,z_=1030,hp=1031,dp=1033,qc=33776,Yc=33777,Zc=33778,Kc=33779,Md=35840,Ed=35841,bd=35842,Td=35843,Ad=36196,Rd=37492,wd=37496,Cd=37808,Dd=37809,Ud=37810,Nd=37811,Ld=37812,Od=37813,Pd=37814,zd=37815,Bd=37816,Id=37817,Fd=37818,Hd=37819,kd=37820,Gd=37821,Qc=36492,Vd=36494,Xd=36495,B_=36283,jd=36284,Wd=36285,qd=36286,mM=3200,gM=3201,I_=0,vM=1,Qa="",ei="srgb",Vr="srgb-linear",tu="linear",He="srgb",vr=7680,gv=519,_M=512,xM=513,yM=514,F_=515,SM=516,MM=517,EM=518,bM=519,vv=35044,_v="300 es",Zi=2e3,eu=2001;class Wr{addEventListener(t,n){this._listeners===void 0&&(this._listeners={});const a=this._listeners;a[t]===void 0&&(a[t]=[]),a[t].indexOf(n)===-1&&a[t].push(n)}hasEventListener(t,n){const a=this._listeners;return a===void 0?!1:a[t]!==void 0&&a[t].indexOf(n)!==-1}removeEventListener(t,n){const a=this._listeners;if(a===void 0)return;const o=a[t];if(o!==void 0){const c=o.indexOf(n);c!==-1&&o.splice(c,1)}}dispatchEvent(t){const n=this._listeners;if(n===void 0)return;const a=n[t.type];if(a!==void 0){t.target=this;const o=a.slice(0);for(let c=0,u=o.length;c<u;c++)o[c].call(this,t);t.target=null}}}const In=["00","01","02","03","04","05","06","07","08","09","0a","0b","0c","0d","0e","0f","10","11","12","13","14","15","16","17","18","19","1a","1b","1c","1d","1e","1f","20","21","22","23","24","25","26","27","28","29","2a","2b","2c","2d","2e","2f","30","31","32","33","34","35","36","37","38","39","3a","3b","3c","3d","3e","3f","40","41","42","43","44","45","46","47","48","49","4a","4b","4c","4d","4e","4f","50","51","52","53","54","55","56","57","58","59","5a","5b","5c","5d","5e","5f","60","61","62","63","64","65","66","67","68","69","6a","6b","6c","6d","6e","6f","70","71","72","73","74","75","76","77","78","79","7a","7b","7c","7d","7e","7f","80","81","82","83","84","85","86","87","88","89","8a","8b","8c","8d","8e","8f","90","91","92","93","94","95","96","97","98","99","9a","9b","9c","9d","9e","9f","a0","a1","a2","a3","a4","a5","a6","a7","a8","a9","aa","ab","ac","ad","ae","af","b0","b1","b2","b3","b4","b5","b6","b7","b8","b9","ba","bb","bc","bd","be","bf","c0","c1","c2","c3","c4","c5","c6","c7","c8","c9","ca","cb","cc","cd","ce","cf","d0","d1","d2","d3","d4","d5","d6","d7","d8","d9","da","db","dc","dd","de","df","e0","e1","e2","e3","e4","e5","e6","e7","e8","e9","ea","eb","ec","ed","ee","ef","f0","f1","f2","f3","f4","f5","f6","f7","f8","f9","fa","fb","fc","fd","fe","ff"],Sh=Math.PI/180,Yd=180/Math.PI;function cl(){const r=Math.random()*4294967295|0,t=Math.random()*4294967295|0,n=Math.random()*4294967295|0,a=Math.random()*4294967295|0;return(In[r&255]+In[r>>8&255]+In[r>>16&255]+In[r>>24&255]+"-"+In[t&255]+In[t>>8&255]+"-"+In[t>>16&15|64]+In[t>>24&255]+"-"+In[n&63|128]+In[n>>8&255]+"-"+In[n>>16&255]+In[n>>24&255]+In[a&255]+In[a>>8&255]+In[a>>16&255]+In[a>>24&255]).toLowerCase()}function Me(r,t,n){return Math.max(t,Math.min(n,r))}function TM(r,t){return(r%t+t)%t}function Mh(r,t,n){return(1-n)*r+n*t}function jo(r,t){switch(t.constructor){case Float32Array:return r;case Uint32Array:return r/4294967295;case Uint16Array:return r/65535;case Uint8Array:return r/255;case Int32Array:return Math.max(r/2147483647,-1);case Int16Array:return Math.max(r/32767,-1);case Int8Array:return Math.max(r/127,-1);default:throw new Error("Invalid component type.")}}function ti(r,t){switch(t.constructor){case Float32Array:return r;case Uint32Array:return Math.round(r*4294967295);case Uint16Array:return Math.round(r*65535);case Uint8Array:return Math.round(r*255);case Int32Array:return Math.round(r*2147483647);case Int16Array:return Math.round(r*32767);case Int8Array:return Math.round(r*127);default:throw new Error("Invalid component type.")}}class Se{constructor(t=0,n=0){Se.prototype.isVector2=!0,this.x=t,this.y=n}get width(){return this.x}set width(t){this.x=t}get height(){return this.y}set height(t){this.y=t}set(t,n){return this.x=t,this.y=n,this}setScalar(t){return this.x=t,this.y=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setComponent(t,n){switch(t){case 0:this.x=n;break;case 1:this.y=n;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y)}copy(t){return this.x=t.x,this.y=t.y,this}add(t){return this.x+=t.x,this.y+=t.y,this}addScalar(t){return this.x+=t,this.y+=t,this}addVectors(t,n){return this.x=t.x+n.x,this.y=t.y+n.y,this}addScaledVector(t,n){return this.x+=t.x*n,this.y+=t.y*n,this}sub(t){return this.x-=t.x,this.y-=t.y,this}subScalar(t){return this.x-=t,this.y-=t,this}subVectors(t,n){return this.x=t.x-n.x,this.y=t.y-n.y,this}multiply(t){return this.x*=t.x,this.y*=t.y,this}multiplyScalar(t){return this.x*=t,this.y*=t,this}divide(t){return this.x/=t.x,this.y/=t.y,this}divideScalar(t){return this.multiplyScalar(1/t)}applyMatrix3(t){const n=this.x,a=this.y,o=t.elements;return this.x=o[0]*n+o[3]*a+o[6],this.y=o[1]*n+o[4]*a+o[7],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this}clamp(t,n){return this.x=Me(this.x,t.x,n.x),this.y=Me(this.y,t.y,n.y),this}clampScalar(t,n){return this.x=Me(this.x,t,n),this.y=Me(this.y,t,n),this}clampLength(t,n){const a=this.length();return this.divideScalar(a||1).multiplyScalar(Me(a,t,n))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this}negate(){return this.x=-this.x,this.y=-this.y,this}dot(t){return this.x*t.x+this.y*t.y}cross(t){return this.x*t.y-this.y*t.x}lengthSq(){return this.x*this.x+this.y*this.y}length(){return Math.sqrt(this.x*this.x+this.y*this.y)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)}normalize(){return this.divideScalar(this.length()||1)}angle(){return Math.atan2(-this.y,-this.x)+Math.PI}angleTo(t){const n=Math.sqrt(this.lengthSq()*t.lengthSq());if(n===0)return Math.PI/2;const a=this.dot(t)/n;return Math.acos(Me(a,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){const n=this.x-t.x,a=this.y-t.y;return n*n+a*a}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,n){return this.x+=(t.x-this.x)*n,this.y+=(t.y-this.y)*n,this}lerpVectors(t,n,a){return this.x=t.x+(n.x-t.x)*a,this.y=t.y+(n.y-t.y)*a,this}equals(t){return t.x===this.x&&t.y===this.y}fromArray(t,n=0){return this.x=t[n],this.y=t[n+1],this}toArray(t=[],n=0){return t[n]=this.x,t[n+1]=this.y,t}fromBufferAttribute(t,n){return this.x=t.getX(n),this.y=t.getY(n),this}rotateAround(t,n){const a=Math.cos(n),o=Math.sin(n),c=this.x-t.x,u=this.y-t.y;return this.x=c*a-u*o+t.x,this.y=c*o+u*a+t.y,this}random(){return this.x=Math.random(),this.y=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y}}class ul{constructor(t=0,n=0,a=0,o=1){this.isQuaternion=!0,this._x=t,this._y=n,this._z=a,this._w=o}static slerpFlat(t,n,a,o,c,u,h){let m=a[o+0],p=a[o+1],g=a[o+2],v=a[o+3];const _=c[u+0],y=c[u+1],b=c[u+2],A=c[u+3];if(h===0){t[n+0]=m,t[n+1]=p,t[n+2]=g,t[n+3]=v;return}if(h===1){t[n+0]=_,t[n+1]=y,t[n+2]=b,t[n+3]=A;return}if(v!==A||m!==_||p!==y||g!==b){let S=1-h;const x=m*_+p*y+g*b+v*A,M=x>=0?1:-1,D=1-x*x;if(D>Number.EPSILON){const L=Math.sqrt(D),F=Math.atan2(L,x*M);S=Math.sin(S*F)/L,h=Math.sin(h*F)/L}const T=h*M;if(m=m*S+_*T,p=p*S+y*T,g=g*S+b*T,v=v*S+A*T,S===1-h){const L=1/Math.sqrt(m*m+p*p+g*g+v*v);m*=L,p*=L,g*=L,v*=L}}t[n]=m,t[n+1]=p,t[n+2]=g,t[n+3]=v}static multiplyQuaternionsFlat(t,n,a,o,c,u){const h=a[o],m=a[o+1],p=a[o+2],g=a[o+3],v=c[u],_=c[u+1],y=c[u+2],b=c[u+3];return t[n]=h*b+g*v+m*y-p*_,t[n+1]=m*b+g*_+p*v-h*y,t[n+2]=p*b+g*y+h*_-m*v,t[n+3]=g*b-h*v-m*_-p*y,t}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get w(){return this._w}set w(t){this._w=t,this._onChangeCallback()}set(t,n,a,o){return this._x=t,this._y=n,this._z=a,this._w=o,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._w)}copy(t){return this._x=t.x,this._y=t.y,this._z=t.z,this._w=t.w,this._onChangeCallback(),this}setFromEuler(t,n=!0){const a=t._x,o=t._y,c=t._z,u=t._order,h=Math.cos,m=Math.sin,p=h(a/2),g=h(o/2),v=h(c/2),_=m(a/2),y=m(o/2),b=m(c/2);switch(u){case"XYZ":this._x=_*g*v+p*y*b,this._y=p*y*v-_*g*b,this._z=p*g*b+_*y*v,this._w=p*g*v-_*y*b;break;case"YXZ":this._x=_*g*v+p*y*b,this._y=p*y*v-_*g*b,this._z=p*g*b-_*y*v,this._w=p*g*v+_*y*b;break;case"ZXY":this._x=_*g*v-p*y*b,this._y=p*y*v+_*g*b,this._z=p*g*b+_*y*v,this._w=p*g*v-_*y*b;break;case"ZYX":this._x=_*g*v-p*y*b,this._y=p*y*v+_*g*b,this._z=p*g*b-_*y*v,this._w=p*g*v+_*y*b;break;case"YZX":this._x=_*g*v+p*y*b,this._y=p*y*v+_*g*b,this._z=p*g*b-_*y*v,this._w=p*g*v-_*y*b;break;case"XZY":this._x=_*g*v-p*y*b,this._y=p*y*v-_*g*b,this._z=p*g*b+_*y*v,this._w=p*g*v+_*y*b;break;default:console.warn("THREE.Quaternion: .setFromEuler() encountered an unknown order: "+u)}return n===!0&&this._onChangeCallback(),this}setFromAxisAngle(t,n){const a=n/2,o=Math.sin(a);return this._x=t.x*o,this._y=t.y*o,this._z=t.z*o,this._w=Math.cos(a),this._onChangeCallback(),this}setFromRotationMatrix(t){const n=t.elements,a=n[0],o=n[4],c=n[8],u=n[1],h=n[5],m=n[9],p=n[2],g=n[6],v=n[10],_=a+h+v;if(_>0){const y=.5/Math.sqrt(_+1);this._w=.25/y,this._x=(g-m)*y,this._y=(c-p)*y,this._z=(u-o)*y}else if(a>h&&a>v){const y=2*Math.sqrt(1+a-h-v);this._w=(g-m)/y,this._x=.25*y,this._y=(o+u)/y,this._z=(c+p)/y}else if(h>v){const y=2*Math.sqrt(1+h-a-v);this._w=(c-p)/y,this._x=(o+u)/y,this._y=.25*y,this._z=(m+g)/y}else{const y=2*Math.sqrt(1+v-a-h);this._w=(u-o)/y,this._x=(c+p)/y,this._y=(m+g)/y,this._z=.25*y}return this._onChangeCallback(),this}setFromUnitVectors(t,n){let a=t.dot(n)+1;return a<1e-8?(a=0,Math.abs(t.x)>Math.abs(t.z)?(this._x=-t.y,this._y=t.x,this._z=0,this._w=a):(this._x=0,this._y=-t.z,this._z=t.y,this._w=a)):(this._x=t.y*n.z-t.z*n.y,this._y=t.z*n.x-t.x*n.z,this._z=t.x*n.y-t.y*n.x,this._w=a),this.normalize()}angleTo(t){return 2*Math.acos(Math.abs(Me(this.dot(t),-1,1)))}rotateTowards(t,n){const a=this.angleTo(t);if(a===0)return this;const o=Math.min(1,n/a);return this.slerp(t,o),this}identity(){return this.set(0,0,0,1)}invert(){return this.conjugate()}conjugate(){return this._x*=-1,this._y*=-1,this._z*=-1,this._onChangeCallback(),this}dot(t){return this._x*t._x+this._y*t._y+this._z*t._z+this._w*t._w}lengthSq(){return this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w}length(){return Math.sqrt(this._x*this._x+this._y*this._y+this._z*this._z+this._w*this._w)}normalize(){let t=this.length();return t===0?(this._x=0,this._y=0,this._z=0,this._w=1):(t=1/t,this._x=this._x*t,this._y=this._y*t,this._z=this._z*t,this._w=this._w*t),this._onChangeCallback(),this}multiply(t){return this.multiplyQuaternions(this,t)}premultiply(t){return this.multiplyQuaternions(t,this)}multiplyQuaternions(t,n){const a=t._x,o=t._y,c=t._z,u=t._w,h=n._x,m=n._y,p=n._z,g=n._w;return this._x=a*g+u*h+o*p-c*m,this._y=o*g+u*m+c*h-a*p,this._z=c*g+u*p+a*m-o*h,this._w=u*g-a*h-o*m-c*p,this._onChangeCallback(),this}slerp(t,n){if(n===0)return this;if(n===1)return this.copy(t);const a=this._x,o=this._y,c=this._z,u=this._w;let h=u*t._w+a*t._x+o*t._y+c*t._z;if(h<0?(this._w=-t._w,this._x=-t._x,this._y=-t._y,this._z=-t._z,h=-h):this.copy(t),h>=1)return this._w=u,this._x=a,this._y=o,this._z=c,this;const m=1-h*h;if(m<=Number.EPSILON){const y=1-n;return this._w=y*u+n*this._w,this._x=y*a+n*this._x,this._y=y*o+n*this._y,this._z=y*c+n*this._z,this.normalize(),this}const p=Math.sqrt(m),g=Math.atan2(p,h),v=Math.sin((1-n)*g)/p,_=Math.sin(n*g)/p;return this._w=u*v+this._w*_,this._x=a*v+this._x*_,this._y=o*v+this._y*_,this._z=c*v+this._z*_,this._onChangeCallback(),this}slerpQuaternions(t,n,a){return this.copy(t).slerp(n,a)}random(){const t=2*Math.PI*Math.random(),n=2*Math.PI*Math.random(),a=Math.random(),o=Math.sqrt(1-a),c=Math.sqrt(a);return this.set(o*Math.sin(t),o*Math.cos(t),c*Math.sin(n),c*Math.cos(n))}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._w===this._w}fromArray(t,n=0){return this._x=t[n],this._y=t[n+1],this._z=t[n+2],this._w=t[n+3],this._onChangeCallback(),this}toArray(t=[],n=0){return t[n]=this._x,t[n+1]=this._y,t[n+2]=this._z,t[n+3]=this._w,t}fromBufferAttribute(t,n){return this._x=t.getX(n),this._y=t.getY(n),this._z=t.getZ(n),this._w=t.getW(n),this._onChangeCallback(),this}toJSON(){return this.toArray()}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._w}}class tt{constructor(t=0,n=0,a=0){tt.prototype.isVector3=!0,this.x=t,this.y=n,this.z=a}set(t,n,a){return a===void 0&&(a=this.z),this.x=t,this.y=n,this.z=a,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setComponent(t,n){switch(t){case 0:this.x=n;break;case 1:this.y=n;break;case 2:this.z=n;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this}addVectors(t,n){return this.x=t.x+n.x,this.y=t.y+n.y,this.z=t.z+n.z,this}addScaledVector(t,n){return this.x+=t.x*n,this.y+=t.y*n,this.z+=t.z*n,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this}subVectors(t,n){return this.x=t.x-n.x,this.y=t.y-n.y,this.z=t.z-n.z,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this}multiplyVectors(t,n){return this.x=t.x*n.x,this.y=t.y*n.y,this.z=t.z*n.z,this}applyEuler(t){return this.applyQuaternion(xv.setFromEuler(t))}applyAxisAngle(t,n){return this.applyQuaternion(xv.setFromAxisAngle(t,n))}applyMatrix3(t){const n=this.x,a=this.y,o=this.z,c=t.elements;return this.x=c[0]*n+c[3]*a+c[6]*o,this.y=c[1]*n+c[4]*a+c[7]*o,this.z=c[2]*n+c[5]*a+c[8]*o,this}applyNormalMatrix(t){return this.applyMatrix3(t).normalize()}applyMatrix4(t){const n=this.x,a=this.y,o=this.z,c=t.elements,u=1/(c[3]*n+c[7]*a+c[11]*o+c[15]);return this.x=(c[0]*n+c[4]*a+c[8]*o+c[12])*u,this.y=(c[1]*n+c[5]*a+c[9]*o+c[13])*u,this.z=(c[2]*n+c[6]*a+c[10]*o+c[14])*u,this}applyQuaternion(t){const n=this.x,a=this.y,o=this.z,c=t.x,u=t.y,h=t.z,m=t.w,p=2*(u*o-h*a),g=2*(h*n-c*o),v=2*(c*a-u*n);return this.x=n+m*p+u*v-h*g,this.y=a+m*g+h*p-c*v,this.z=o+m*v+c*g-u*p,this}project(t){return this.applyMatrix4(t.matrixWorldInverse).applyMatrix4(t.projectionMatrix)}unproject(t){return this.applyMatrix4(t.projectionMatrixInverse).applyMatrix4(t.matrixWorld)}transformDirection(t){const n=this.x,a=this.y,o=this.z,c=t.elements;return this.x=c[0]*n+c[4]*a+c[8]*o,this.y=c[1]*n+c[5]*a+c[9]*o,this.z=c[2]*n+c[6]*a+c[10]*o,this.normalize()}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this}divideScalar(t){return this.multiplyScalar(1/t)}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this}clamp(t,n){return this.x=Me(this.x,t.x,n.x),this.y=Me(this.y,t.y,n.y),this.z=Me(this.z,t.z,n.z),this}clampScalar(t,n){return this.x=Me(this.x,t,n),this.y=Me(this.y,t,n),this.z=Me(this.z,t,n),this}clampLength(t,n){const a=this.length();return this.divideScalar(a||1).multiplyScalar(Me(a,t,n))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,n){return this.x+=(t.x-this.x)*n,this.y+=(t.y-this.y)*n,this.z+=(t.z-this.z)*n,this}lerpVectors(t,n,a){return this.x=t.x+(n.x-t.x)*a,this.y=t.y+(n.y-t.y)*a,this.z=t.z+(n.z-t.z)*a,this}cross(t){return this.crossVectors(this,t)}crossVectors(t,n){const a=t.x,o=t.y,c=t.z,u=n.x,h=n.y,m=n.z;return this.x=o*m-c*h,this.y=c*u-a*m,this.z=a*h-o*u,this}projectOnVector(t){const n=t.lengthSq();if(n===0)return this.set(0,0,0);const a=t.dot(this)/n;return this.copy(t).multiplyScalar(a)}projectOnPlane(t){return Eh.copy(this).projectOnVector(t),this.sub(Eh)}reflect(t){return this.sub(Eh.copy(t).multiplyScalar(2*this.dot(t)))}angleTo(t){const n=Math.sqrt(this.lengthSq()*t.lengthSq());if(n===0)return Math.PI/2;const a=this.dot(t)/n;return Math.acos(Me(a,-1,1))}distanceTo(t){return Math.sqrt(this.distanceToSquared(t))}distanceToSquared(t){const n=this.x-t.x,a=this.y-t.y,o=this.z-t.z;return n*n+a*a+o*o}manhattanDistanceTo(t){return Math.abs(this.x-t.x)+Math.abs(this.y-t.y)+Math.abs(this.z-t.z)}setFromSpherical(t){return this.setFromSphericalCoords(t.radius,t.phi,t.theta)}setFromSphericalCoords(t,n,a){const o=Math.sin(n)*t;return this.x=o*Math.sin(a),this.y=Math.cos(n)*t,this.z=o*Math.cos(a),this}setFromCylindrical(t){return this.setFromCylindricalCoords(t.radius,t.theta,t.y)}setFromCylindricalCoords(t,n,a){return this.x=t*Math.sin(n),this.y=a,this.z=t*Math.cos(n),this}setFromMatrixPosition(t){const n=t.elements;return this.x=n[12],this.y=n[13],this.z=n[14],this}setFromMatrixScale(t){const n=this.setFromMatrixColumn(t,0).length(),a=this.setFromMatrixColumn(t,1).length(),o=this.setFromMatrixColumn(t,2).length();return this.x=n,this.y=a,this.z=o,this}setFromMatrixColumn(t,n){return this.fromArray(t.elements,n*4)}setFromMatrix3Column(t,n){return this.fromArray(t.elements,n*3)}setFromEuler(t){return this.x=t._x,this.y=t._y,this.z=t._z,this}setFromColor(t){return this.x=t.r,this.y=t.g,this.z=t.b,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z}fromArray(t,n=0){return this.x=t[n],this.y=t[n+1],this.z=t[n+2],this}toArray(t=[],n=0){return t[n]=this.x,t[n+1]=this.y,t[n+2]=this.z,t}fromBufferAttribute(t,n){return this.x=t.getX(n),this.y=t.getY(n),this.z=t.getZ(n),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this}randomDirection(){const t=Math.random()*Math.PI*2,n=Math.random()*2-1,a=Math.sqrt(1-n*n);return this.x=a*Math.cos(t),this.y=n,this.z=a*Math.sin(t),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z}}const Eh=new tt,xv=new ul;class ue{constructor(t,n,a,o,c,u,h,m,p){ue.prototype.isMatrix3=!0,this.elements=[1,0,0,0,1,0,0,0,1],t!==void 0&&this.set(t,n,a,o,c,u,h,m,p)}set(t,n,a,o,c,u,h,m,p){const g=this.elements;return g[0]=t,g[1]=o,g[2]=h,g[3]=n,g[4]=c,g[5]=m,g[6]=a,g[7]=u,g[8]=p,this}identity(){return this.set(1,0,0,0,1,0,0,0,1),this}copy(t){const n=this.elements,a=t.elements;return n[0]=a[0],n[1]=a[1],n[2]=a[2],n[3]=a[3],n[4]=a[4],n[5]=a[5],n[6]=a[6],n[7]=a[7],n[8]=a[8],this}extractBasis(t,n,a){return t.setFromMatrix3Column(this,0),n.setFromMatrix3Column(this,1),a.setFromMatrix3Column(this,2),this}setFromMatrix4(t){const n=t.elements;return this.set(n[0],n[4],n[8],n[1],n[5],n[9],n[2],n[6],n[10]),this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,n){const a=t.elements,o=n.elements,c=this.elements,u=a[0],h=a[3],m=a[6],p=a[1],g=a[4],v=a[7],_=a[2],y=a[5],b=a[8],A=o[0],S=o[3],x=o[6],M=o[1],D=o[4],T=o[7],L=o[2],F=o[5],I=o[8];return c[0]=u*A+h*M+m*L,c[3]=u*S+h*D+m*F,c[6]=u*x+h*T+m*I,c[1]=p*A+g*M+v*L,c[4]=p*S+g*D+v*F,c[7]=p*x+g*T+v*I,c[2]=_*A+y*M+b*L,c[5]=_*S+y*D+b*F,c[8]=_*x+y*T+b*I,this}multiplyScalar(t){const n=this.elements;return n[0]*=t,n[3]*=t,n[6]*=t,n[1]*=t,n[4]*=t,n[7]*=t,n[2]*=t,n[5]*=t,n[8]*=t,this}determinant(){const t=this.elements,n=t[0],a=t[1],o=t[2],c=t[3],u=t[4],h=t[5],m=t[6],p=t[7],g=t[8];return n*u*g-n*h*p-a*c*g+a*h*m+o*c*p-o*u*m}invert(){const t=this.elements,n=t[0],a=t[1],o=t[2],c=t[3],u=t[4],h=t[5],m=t[6],p=t[7],g=t[8],v=g*u-h*p,_=h*m-g*c,y=p*c-u*m,b=n*v+a*_+o*y;if(b===0)return this.set(0,0,0,0,0,0,0,0,0);const A=1/b;return t[0]=v*A,t[1]=(o*p-g*a)*A,t[2]=(h*a-o*u)*A,t[3]=_*A,t[4]=(g*n-o*m)*A,t[5]=(o*c-h*n)*A,t[6]=y*A,t[7]=(a*m-p*n)*A,t[8]=(u*n-a*c)*A,this}transpose(){let t;const n=this.elements;return t=n[1],n[1]=n[3],n[3]=t,t=n[2],n[2]=n[6],n[6]=t,t=n[5],n[5]=n[7],n[7]=t,this}getNormalMatrix(t){return this.setFromMatrix4(t).invert().transpose()}transposeIntoArray(t){const n=this.elements;return t[0]=n[0],t[1]=n[3],t[2]=n[6],t[3]=n[1],t[4]=n[4],t[5]=n[7],t[6]=n[2],t[7]=n[5],t[8]=n[8],this}setUvTransform(t,n,a,o,c,u,h){const m=Math.cos(c),p=Math.sin(c);return this.set(a*m,a*p,-a*(m*u+p*h)+u+t,-o*p,o*m,-o*(-p*u+m*h)+h+n,0,0,1),this}scale(t,n){return this.premultiply(bh.makeScale(t,n)),this}rotate(t){return this.premultiply(bh.makeRotation(-t)),this}translate(t,n){return this.premultiply(bh.makeTranslation(t,n)),this}makeTranslation(t,n){return t.isVector2?this.set(1,0,t.x,0,1,t.y,0,0,1):this.set(1,0,t,0,1,n,0,0,1),this}makeRotation(t){const n=Math.cos(t),a=Math.sin(t);return this.set(n,-a,0,a,n,0,0,0,1),this}makeScale(t,n){return this.set(t,0,0,0,n,0,0,0,1),this}equals(t){const n=this.elements,a=t.elements;for(let o=0;o<9;o++)if(n[o]!==a[o])return!1;return!0}fromArray(t,n=0){for(let a=0;a<9;a++)this.elements[a]=t[a+n];return this}toArray(t=[],n=0){const a=this.elements;return t[n]=a[0],t[n+1]=a[1],t[n+2]=a[2],t[n+3]=a[3],t[n+4]=a[4],t[n+5]=a[5],t[n+6]=a[6],t[n+7]=a[7],t[n+8]=a[8],t}clone(){return new this.constructor().fromArray(this.elements)}}const bh=new ue;function H_(r){for(let t=r.length-1;t>=0;--t)if(r[t]>=65535)return!0;return!1}function nu(r){return document.createElementNS("http://www.w3.org/1999/xhtml",r)}function AM(){const r=nu("canvas");return r.style.display="block",r}const yv={};function Br(r){r in yv||(yv[r]=!0,console.warn(r))}function RM(r,t,n){return new Promise(function(a,o){function c(){switch(r.clientWaitSync(t,r.SYNC_FLUSH_COMMANDS_BIT,0)){case r.WAIT_FAILED:o();break;case r.TIMEOUT_EXPIRED:setTimeout(c,n);break;default:a()}}setTimeout(c,n)})}const Sv=new ue().set(.4123908,.3575843,.1804808,.212639,.7151687,.0721923,.0193308,.1191948,.9505322),Mv=new ue().set(3.2409699,-1.5373832,-.4986108,-.9692436,1.8759675,.0415551,.0556301,-.203977,1.0569715);function wM(){const r={enabled:!0,workingColorSpace:Vr,spaces:{},convert:function(o,c,u){return this.enabled===!1||c===u||!c||!u||(this.spaces[c].transfer===He&&(o.r=xa(o.r),o.g=xa(o.g),o.b=xa(o.b)),this.spaces[c].primaries!==this.spaces[u].primaries&&(o.applyMatrix3(this.spaces[c].toXYZ),o.applyMatrix3(this.spaces[u].fromXYZ)),this.spaces[u].transfer===He&&(o.r=Ir(o.r),o.g=Ir(o.g),o.b=Ir(o.b))),o},workingToColorSpace:function(o,c){return this.convert(o,this.workingColorSpace,c)},colorSpaceToWorking:function(o,c){return this.convert(o,c,this.workingColorSpace)},getPrimaries:function(o){return this.spaces[o].primaries},getTransfer:function(o){return o===Qa?tu:this.spaces[o].transfer},getLuminanceCoefficients:function(o,c=this.workingColorSpace){return o.fromArray(this.spaces[c].luminanceCoefficients)},define:function(o){Object.assign(this.spaces,o)},_getMatrix:function(o,c,u){return o.copy(this.spaces[c].toXYZ).multiply(this.spaces[u].fromXYZ)},_getDrawingBufferColorSpace:function(o){return this.spaces[o].outputColorSpaceConfig.drawingBufferColorSpace},_getUnpackColorSpace:function(o=this.workingColorSpace){return this.spaces[o].workingColorSpaceConfig.unpackColorSpace},fromWorkingColorSpace:function(o,c){return Br("THREE.ColorManagement: .fromWorkingColorSpace() has been renamed to .workingToColorSpace()."),r.workingToColorSpace(o,c)},toWorkingColorSpace:function(o,c){return Br("THREE.ColorManagement: .toWorkingColorSpace() has been renamed to .colorSpaceToWorking()."),r.colorSpaceToWorking(o,c)}},t=[.64,.33,.3,.6,.15,.06],n=[.2126,.7152,.0722],a=[.3127,.329];return r.define({[Vr]:{primaries:t,whitePoint:a,transfer:tu,toXYZ:Sv,fromXYZ:Mv,luminanceCoefficients:n,workingColorSpaceConfig:{unpackColorSpace:ei},outputColorSpaceConfig:{drawingBufferColorSpace:ei}},[ei]:{primaries:t,whitePoint:a,transfer:He,toXYZ:Sv,fromXYZ:Mv,luminanceCoefficients:n,outputColorSpaceConfig:{drawingBufferColorSpace:ei}}}),r}const De=wM();function xa(r){return r<.04045?r*.0773993808:Math.pow(r*.9478672986+.0521327014,2.4)}function Ir(r){return r<.0031308?r*12.92:1.055*Math.pow(r,.41666)-.055}let _r;class CM{static getDataURL(t,n="image/png"){if(/^data:/i.test(t.src)||typeof HTMLCanvasElement>"u")return t.src;let a;if(t instanceof HTMLCanvasElement)a=t;else{_r===void 0&&(_r=nu("canvas")),_r.width=t.width,_r.height=t.height;const o=_r.getContext("2d");t instanceof ImageData?o.putImageData(t,0,0):o.drawImage(t,0,0,t.width,t.height),a=_r}return a.toDataURL(n)}static sRGBToLinear(t){if(typeof HTMLImageElement<"u"&&t instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&t instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&t instanceof ImageBitmap){const n=nu("canvas");n.width=t.width,n.height=t.height;const a=n.getContext("2d");a.drawImage(t,0,0,t.width,t.height);const o=a.getImageData(0,0,t.width,t.height),c=o.data;for(let u=0;u<c.length;u++)c[u]=xa(c[u]/255)*255;return a.putImageData(o,0,0),n}else if(t.data){const n=t.data.slice(0);for(let a=0;a<n.length;a++)n instanceof Uint8Array||n instanceof Uint8ClampedArray?n[a]=Math.floor(xa(n[a]/255)*255):n[a]=xa(n[a]);return{data:n,width:t.width,height:t.height}}else return console.warn("THREE.ImageUtils.sRGBToLinear(): Unsupported image type. No color space conversion applied."),t}}let DM=0;class pp{constructor(t=null){this.isSource=!0,Object.defineProperty(this,"id",{value:DM++}),this.uuid=cl(),this.data=t,this.dataReady=!0,this.version=0}getSize(t){const n=this.data;return n instanceof HTMLVideoElement?t.set(n.videoWidth,n.videoHeight,0):n instanceof VideoFrame?t.set(n.displayHeight,n.displayWidth,0):n!==null?t.set(n.width,n.height,n.depth||0):t.set(0,0,0),t}set needsUpdate(t){t===!0&&this.version++}toJSON(t){const n=t===void 0||typeof t=="string";if(!n&&t.images[this.uuid]!==void 0)return t.images[this.uuid];const a={uuid:this.uuid,url:""},o=this.data;if(o!==null){let c;if(Array.isArray(o)){c=[];for(let u=0,h=o.length;u<h;u++)o[u].isDataTexture?c.push(Th(o[u].image)):c.push(Th(o[u]))}else c=Th(o);a.url=c}return n||(t.images[this.uuid]=a),a}}function Th(r){return typeof HTMLImageElement<"u"&&r instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&r instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&r instanceof ImageBitmap?CM.getDataURL(r):r.data?{data:Array.from(r.data),width:r.width,height:r.height,type:r.data.constructor.name}:(console.warn("THREE.Texture: Unable to serialize Texture."),{})}let UM=0;const Ah=new tt;class Hn extends Wr{constructor(t=Hn.DEFAULT_IMAGE,n=Hn.DEFAULT_MAPPING,a=Ds,o=Ds,c=zi,u=Us,h=Bi,m=Ki,p=Hn.DEFAULT_ANISOTROPY,g=Qa){super(),this.isTexture=!0,Object.defineProperty(this,"id",{value:UM++}),this.uuid=cl(),this.name="",this.source=new pp(t),this.mipmaps=[],this.mapping=n,this.channel=0,this.wrapS=a,this.wrapT=o,this.magFilter=c,this.minFilter=u,this.anisotropy=p,this.format=h,this.internalFormat=null,this.type=m,this.offset=new Se(0,0),this.repeat=new Se(1,1),this.center=new Se(0,0),this.rotation=0,this.matrixAutoUpdate=!0,this.matrix=new ue,this.generateMipmaps=!0,this.premultiplyAlpha=!1,this.flipY=!0,this.unpackAlignment=4,this.colorSpace=g,this.userData={},this.updateRanges=[],this.version=0,this.onUpdate=null,this.renderTarget=null,this.isRenderTargetTexture=!1,this.isArrayTexture=!!(t&&t.depth&&t.depth>1),this.pmremVersion=0}get width(){return this.source.getSize(Ah).x}get height(){return this.source.getSize(Ah).y}get depth(){return this.source.getSize(Ah).z}get image(){return this.source.data}set image(t=null){this.source.data=t}updateMatrix(){this.matrix.setUvTransform(this.offset.x,this.offset.y,this.repeat.x,this.repeat.y,this.rotation,this.center.x,this.center.y)}addUpdateRange(t,n){this.updateRanges.push({start:t,count:n})}clearUpdateRanges(){this.updateRanges.length=0}clone(){return new this.constructor().copy(this)}copy(t){return this.name=t.name,this.source=t.source,this.mipmaps=t.mipmaps.slice(0),this.mapping=t.mapping,this.channel=t.channel,this.wrapS=t.wrapS,this.wrapT=t.wrapT,this.magFilter=t.magFilter,this.minFilter=t.minFilter,this.anisotropy=t.anisotropy,this.format=t.format,this.internalFormat=t.internalFormat,this.type=t.type,this.offset.copy(t.offset),this.repeat.copy(t.repeat),this.center.copy(t.center),this.rotation=t.rotation,this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrix.copy(t.matrix),this.generateMipmaps=t.generateMipmaps,this.premultiplyAlpha=t.premultiplyAlpha,this.flipY=t.flipY,this.unpackAlignment=t.unpackAlignment,this.colorSpace=t.colorSpace,this.renderTarget=t.renderTarget,this.isRenderTargetTexture=t.isRenderTargetTexture,this.isArrayTexture=t.isArrayTexture,this.userData=JSON.parse(JSON.stringify(t.userData)),this.needsUpdate=!0,this}setValues(t){for(const n in t){const a=t[n];if(a===void 0){console.warn(`THREE.Texture.setValues(): parameter '${n}' has value of undefined.`);continue}const o=this[n];if(o===void 0){console.warn(`THREE.Texture.setValues(): property '${n}' does not exist.`);continue}o&&a&&o.isVector2&&a.isVector2||o&&a&&o.isVector3&&a.isVector3||o&&a&&o.isMatrix3&&a.isMatrix3?o.copy(a):this[n]=a}}toJSON(t){const n=t===void 0||typeof t=="string";if(!n&&t.textures[this.uuid]!==void 0)return t.textures[this.uuid];const a={metadata:{version:4.7,type:"Texture",generator:"Texture.toJSON"},uuid:this.uuid,name:this.name,image:this.source.toJSON(t).uuid,mapping:this.mapping,channel:this.channel,repeat:[this.repeat.x,this.repeat.y],offset:[this.offset.x,this.offset.y],center:[this.center.x,this.center.y],rotation:this.rotation,wrap:[this.wrapS,this.wrapT],format:this.format,internalFormat:this.internalFormat,type:this.type,colorSpace:this.colorSpace,minFilter:this.minFilter,magFilter:this.magFilter,anisotropy:this.anisotropy,flipY:this.flipY,generateMipmaps:this.generateMipmaps,premultiplyAlpha:this.premultiplyAlpha,unpackAlignment:this.unpackAlignment};return Object.keys(this.userData).length>0&&(a.userData=this.userData),n||(t.textures[this.uuid]=a),a}dispose(){this.dispatchEvent({type:"dispose"})}transformUv(t){if(this.mapping!==D_)return t;if(t.applyMatrix3(this.matrix),t.x<0||t.x>1)switch(this.wrapS){case yd:t.x=t.x-Math.floor(t.x);break;case Ds:t.x=t.x<0?0:1;break;case Sd:Math.abs(Math.floor(t.x)%2)===1?t.x=Math.ceil(t.x)-t.x:t.x=t.x-Math.floor(t.x);break}if(t.y<0||t.y>1)switch(this.wrapT){case yd:t.y=t.y-Math.floor(t.y);break;case Ds:t.y=t.y<0?0:1;break;case Sd:Math.abs(Math.floor(t.y)%2)===1?t.y=Math.ceil(t.y)-t.y:t.y=t.y-Math.floor(t.y);break}return this.flipY&&(t.y=1-t.y),t}set needsUpdate(t){t===!0&&(this.version++,this.source.needsUpdate=!0)}set needsPMREMUpdate(t){t===!0&&this.pmremVersion++}}Hn.DEFAULT_IMAGE=null;Hn.DEFAULT_MAPPING=D_;Hn.DEFAULT_ANISOTROPY=1;class on{constructor(t=0,n=0,a=0,o=1){on.prototype.isVector4=!0,this.x=t,this.y=n,this.z=a,this.w=o}get width(){return this.z}set width(t){this.z=t}get height(){return this.w}set height(t){this.w=t}set(t,n,a,o){return this.x=t,this.y=n,this.z=a,this.w=o,this}setScalar(t){return this.x=t,this.y=t,this.z=t,this.w=t,this}setX(t){return this.x=t,this}setY(t){return this.y=t,this}setZ(t){return this.z=t,this}setW(t){return this.w=t,this}setComponent(t,n){switch(t){case 0:this.x=n;break;case 1:this.y=n;break;case 2:this.z=n;break;case 3:this.w=n;break;default:throw new Error("index is out of range: "+t)}return this}getComponent(t){switch(t){case 0:return this.x;case 1:return this.y;case 2:return this.z;case 3:return this.w;default:throw new Error("index is out of range: "+t)}}clone(){return new this.constructor(this.x,this.y,this.z,this.w)}copy(t){return this.x=t.x,this.y=t.y,this.z=t.z,this.w=t.w!==void 0?t.w:1,this}add(t){return this.x+=t.x,this.y+=t.y,this.z+=t.z,this.w+=t.w,this}addScalar(t){return this.x+=t,this.y+=t,this.z+=t,this.w+=t,this}addVectors(t,n){return this.x=t.x+n.x,this.y=t.y+n.y,this.z=t.z+n.z,this.w=t.w+n.w,this}addScaledVector(t,n){return this.x+=t.x*n,this.y+=t.y*n,this.z+=t.z*n,this.w+=t.w*n,this}sub(t){return this.x-=t.x,this.y-=t.y,this.z-=t.z,this.w-=t.w,this}subScalar(t){return this.x-=t,this.y-=t,this.z-=t,this.w-=t,this}subVectors(t,n){return this.x=t.x-n.x,this.y=t.y-n.y,this.z=t.z-n.z,this.w=t.w-n.w,this}multiply(t){return this.x*=t.x,this.y*=t.y,this.z*=t.z,this.w*=t.w,this}multiplyScalar(t){return this.x*=t,this.y*=t,this.z*=t,this.w*=t,this}applyMatrix4(t){const n=this.x,a=this.y,o=this.z,c=this.w,u=t.elements;return this.x=u[0]*n+u[4]*a+u[8]*o+u[12]*c,this.y=u[1]*n+u[5]*a+u[9]*o+u[13]*c,this.z=u[2]*n+u[6]*a+u[10]*o+u[14]*c,this.w=u[3]*n+u[7]*a+u[11]*o+u[15]*c,this}divide(t){return this.x/=t.x,this.y/=t.y,this.z/=t.z,this.w/=t.w,this}divideScalar(t){return this.multiplyScalar(1/t)}setAxisAngleFromQuaternion(t){this.w=2*Math.acos(t.w);const n=Math.sqrt(1-t.w*t.w);return n<1e-4?(this.x=1,this.y=0,this.z=0):(this.x=t.x/n,this.y=t.y/n,this.z=t.z/n),this}setAxisAngleFromRotationMatrix(t){let n,a,o,c;const m=t.elements,p=m[0],g=m[4],v=m[8],_=m[1],y=m[5],b=m[9],A=m[2],S=m[6],x=m[10];if(Math.abs(g-_)<.01&&Math.abs(v-A)<.01&&Math.abs(b-S)<.01){if(Math.abs(g+_)<.1&&Math.abs(v+A)<.1&&Math.abs(b+S)<.1&&Math.abs(p+y+x-3)<.1)return this.set(1,0,0,0),this;n=Math.PI;const D=(p+1)/2,T=(y+1)/2,L=(x+1)/2,F=(g+_)/4,I=(v+A)/4,k=(b+S)/4;return D>T&&D>L?D<.01?(a=0,o=.707106781,c=.707106781):(a=Math.sqrt(D),o=F/a,c=I/a):T>L?T<.01?(a=.707106781,o=0,c=.707106781):(o=Math.sqrt(T),a=F/o,c=k/o):L<.01?(a=.707106781,o=.707106781,c=0):(c=Math.sqrt(L),a=I/c,o=k/c),this.set(a,o,c,n),this}let M=Math.sqrt((S-b)*(S-b)+(v-A)*(v-A)+(_-g)*(_-g));return Math.abs(M)<.001&&(M=1),this.x=(S-b)/M,this.y=(v-A)/M,this.z=(_-g)/M,this.w=Math.acos((p+y+x-1)/2),this}setFromMatrixPosition(t){const n=t.elements;return this.x=n[12],this.y=n[13],this.z=n[14],this.w=n[15],this}min(t){return this.x=Math.min(this.x,t.x),this.y=Math.min(this.y,t.y),this.z=Math.min(this.z,t.z),this.w=Math.min(this.w,t.w),this}max(t){return this.x=Math.max(this.x,t.x),this.y=Math.max(this.y,t.y),this.z=Math.max(this.z,t.z),this.w=Math.max(this.w,t.w),this}clamp(t,n){return this.x=Me(this.x,t.x,n.x),this.y=Me(this.y,t.y,n.y),this.z=Me(this.z,t.z,n.z),this.w=Me(this.w,t.w,n.w),this}clampScalar(t,n){return this.x=Me(this.x,t,n),this.y=Me(this.y,t,n),this.z=Me(this.z,t,n),this.w=Me(this.w,t,n),this}clampLength(t,n){const a=this.length();return this.divideScalar(a||1).multiplyScalar(Me(a,t,n))}floor(){return this.x=Math.floor(this.x),this.y=Math.floor(this.y),this.z=Math.floor(this.z),this.w=Math.floor(this.w),this}ceil(){return this.x=Math.ceil(this.x),this.y=Math.ceil(this.y),this.z=Math.ceil(this.z),this.w=Math.ceil(this.w),this}round(){return this.x=Math.round(this.x),this.y=Math.round(this.y),this.z=Math.round(this.z),this.w=Math.round(this.w),this}roundToZero(){return this.x=Math.trunc(this.x),this.y=Math.trunc(this.y),this.z=Math.trunc(this.z),this.w=Math.trunc(this.w),this}negate(){return this.x=-this.x,this.y=-this.y,this.z=-this.z,this.w=-this.w,this}dot(t){return this.x*t.x+this.y*t.y+this.z*t.z+this.w*t.w}lengthSq(){return this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w}length(){return Math.sqrt(this.x*this.x+this.y*this.y+this.z*this.z+this.w*this.w)}manhattanLength(){return Math.abs(this.x)+Math.abs(this.y)+Math.abs(this.z)+Math.abs(this.w)}normalize(){return this.divideScalar(this.length()||1)}setLength(t){return this.normalize().multiplyScalar(t)}lerp(t,n){return this.x+=(t.x-this.x)*n,this.y+=(t.y-this.y)*n,this.z+=(t.z-this.z)*n,this.w+=(t.w-this.w)*n,this}lerpVectors(t,n,a){return this.x=t.x+(n.x-t.x)*a,this.y=t.y+(n.y-t.y)*a,this.z=t.z+(n.z-t.z)*a,this.w=t.w+(n.w-t.w)*a,this}equals(t){return t.x===this.x&&t.y===this.y&&t.z===this.z&&t.w===this.w}fromArray(t,n=0){return this.x=t[n],this.y=t[n+1],this.z=t[n+2],this.w=t[n+3],this}toArray(t=[],n=0){return t[n]=this.x,t[n+1]=this.y,t[n+2]=this.z,t[n+3]=this.w,t}fromBufferAttribute(t,n){return this.x=t.getX(n),this.y=t.getY(n),this.z=t.getZ(n),this.w=t.getW(n),this}random(){return this.x=Math.random(),this.y=Math.random(),this.z=Math.random(),this.w=Math.random(),this}*[Symbol.iterator](){yield this.x,yield this.y,yield this.z,yield this.w}}class NM extends Wr{constructor(t=1,n=1,a={}){super(),a=Object.assign({generateMipmaps:!1,internalFormat:null,minFilter:zi,depthBuffer:!0,stencilBuffer:!1,resolveDepthBuffer:!0,resolveStencilBuffer:!0,depthTexture:null,samples:0,count:1,depth:1,multiview:!1},a),this.isRenderTarget=!0,this.width=t,this.height=n,this.depth=a.depth,this.scissor=new on(0,0,t,n),this.scissorTest=!1,this.viewport=new on(0,0,t,n);const o={width:t,height:n,depth:a.depth},c=new Hn(o);this.textures=[];const u=a.count;for(let h=0;h<u;h++)this.textures[h]=c.clone(),this.textures[h].isRenderTargetTexture=!0,this.textures[h].renderTarget=this;this._setTextureOptions(a),this.depthBuffer=a.depthBuffer,this.stencilBuffer=a.stencilBuffer,this.resolveDepthBuffer=a.resolveDepthBuffer,this.resolveStencilBuffer=a.resolveStencilBuffer,this._depthTexture=null,this.depthTexture=a.depthTexture,this.samples=a.samples,this.multiview=a.multiview}_setTextureOptions(t={}){const n={minFilter:zi,generateMipmaps:!1,flipY:!1,internalFormat:null};t.mapping!==void 0&&(n.mapping=t.mapping),t.wrapS!==void 0&&(n.wrapS=t.wrapS),t.wrapT!==void 0&&(n.wrapT=t.wrapT),t.wrapR!==void 0&&(n.wrapR=t.wrapR),t.magFilter!==void 0&&(n.magFilter=t.magFilter),t.minFilter!==void 0&&(n.minFilter=t.minFilter),t.format!==void 0&&(n.format=t.format),t.type!==void 0&&(n.type=t.type),t.anisotropy!==void 0&&(n.anisotropy=t.anisotropy),t.colorSpace!==void 0&&(n.colorSpace=t.colorSpace),t.flipY!==void 0&&(n.flipY=t.flipY),t.generateMipmaps!==void 0&&(n.generateMipmaps=t.generateMipmaps),t.internalFormat!==void 0&&(n.internalFormat=t.internalFormat);for(let a=0;a<this.textures.length;a++)this.textures[a].setValues(n)}get texture(){return this.textures[0]}set texture(t){this.textures[0]=t}set depthTexture(t){this._depthTexture!==null&&(this._depthTexture.renderTarget=null),t!==null&&(t.renderTarget=this),this._depthTexture=t}get depthTexture(){return this._depthTexture}setSize(t,n,a=1){if(this.width!==t||this.height!==n||this.depth!==a){this.width=t,this.height=n,this.depth=a;for(let o=0,c=this.textures.length;o<c;o++)this.textures[o].image.width=t,this.textures[o].image.height=n,this.textures[o].image.depth=a,this.textures[o].isArrayTexture=this.textures[o].image.depth>1;this.dispose()}this.viewport.set(0,0,t,n),this.scissor.set(0,0,t,n)}clone(){return new this.constructor().copy(this)}copy(t){this.width=t.width,this.height=t.height,this.depth=t.depth,this.scissor.copy(t.scissor),this.scissorTest=t.scissorTest,this.viewport.copy(t.viewport),this.textures.length=0;for(let n=0,a=t.textures.length;n<a;n++){this.textures[n]=t.textures[n].clone(),this.textures[n].isRenderTargetTexture=!0,this.textures[n].renderTarget=this;const o=Object.assign({},t.textures[n].image);this.textures[n].source=new pp(o)}return this.depthBuffer=t.depthBuffer,this.stencilBuffer=t.stencilBuffer,this.resolveDepthBuffer=t.resolveDepthBuffer,this.resolveStencilBuffer=t.resolveStencilBuffer,t.depthTexture!==null&&(this.depthTexture=t.depthTexture.clone()),this.samples=t.samples,this}dispose(){this.dispatchEvent({type:"dispose"})}}class ns extends NM{constructor(t=1,n=1,a={}){super(t,n,a),this.isWebGLRenderTarget=!0}}class k_ extends Hn{constructor(t=null,n=1,a=1,o=1){super(null),this.isDataArrayTexture=!0,this.image={data:t,width:n,height:a,depth:o},this.magFilter=pi,this.minFilter=pi,this.wrapR=Ds,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1,this.layerUpdates=new Set}addLayerUpdate(t){this.layerUpdates.add(t)}clearLayerUpdates(){this.layerUpdates.clear()}}class LM extends Hn{constructor(t=null,n=1,a=1,o=1){super(null),this.isData3DTexture=!0,this.image={data:t,width:n,height:a,depth:o},this.magFilter=pi,this.minFilter=pi,this.wrapR=Ds,this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class Ps{constructor(t=new tt(1/0,1/0,1/0),n=new tt(-1/0,-1/0,-1/0)){this.isBox3=!0,this.min=t,this.max=n}set(t,n){return this.min.copy(t),this.max.copy(n),this}setFromArray(t){this.makeEmpty();for(let n=0,a=t.length;n<a;n+=3)this.expandByPoint(Ui.fromArray(t,n));return this}setFromBufferAttribute(t){this.makeEmpty();for(let n=0,a=t.count;n<a;n++)this.expandByPoint(Ui.fromBufferAttribute(t,n));return this}setFromPoints(t){this.makeEmpty();for(let n=0,a=t.length;n<a;n++)this.expandByPoint(t[n]);return this}setFromCenterAndSize(t,n){const a=Ui.copy(n).multiplyScalar(.5);return this.min.copy(t).sub(a),this.max.copy(t).add(a),this}setFromObject(t,n=!1){return this.makeEmpty(),this.expandByObject(t,n)}clone(){return new this.constructor().copy(this)}copy(t){return this.min.copy(t.min),this.max.copy(t.max),this}makeEmpty(){return this.min.x=this.min.y=this.min.z=1/0,this.max.x=this.max.y=this.max.z=-1/0,this}isEmpty(){return this.max.x<this.min.x||this.max.y<this.min.y||this.max.z<this.min.z}getCenter(t){return this.isEmpty()?t.set(0,0,0):t.addVectors(this.min,this.max).multiplyScalar(.5)}getSize(t){return this.isEmpty()?t.set(0,0,0):t.subVectors(this.max,this.min)}expandByPoint(t){return this.min.min(t),this.max.max(t),this}expandByVector(t){return this.min.sub(t),this.max.add(t),this}expandByScalar(t){return this.min.addScalar(-t),this.max.addScalar(t),this}expandByObject(t,n=!1){t.updateWorldMatrix(!1,!1);const a=t.geometry;if(a!==void 0){const c=a.getAttribute("position");if(n===!0&&c!==void 0&&t.isInstancedMesh!==!0)for(let u=0,h=c.count;u<h;u++)t.isMesh===!0?t.getVertexPosition(u,Ui):Ui.fromBufferAttribute(c,u),Ui.applyMatrix4(t.matrixWorld),this.expandByPoint(Ui);else t.boundingBox!==void 0?(t.boundingBox===null&&t.computeBoundingBox(),Ec.copy(t.boundingBox)):(a.boundingBox===null&&a.computeBoundingBox(),Ec.copy(a.boundingBox)),Ec.applyMatrix4(t.matrixWorld),this.union(Ec)}const o=t.children;for(let c=0,u=o.length;c<u;c++)this.expandByObject(o[c],n);return this}containsPoint(t){return t.x>=this.min.x&&t.x<=this.max.x&&t.y>=this.min.y&&t.y<=this.max.y&&t.z>=this.min.z&&t.z<=this.max.z}containsBox(t){return this.min.x<=t.min.x&&t.max.x<=this.max.x&&this.min.y<=t.min.y&&t.max.y<=this.max.y&&this.min.z<=t.min.z&&t.max.z<=this.max.z}getParameter(t,n){return n.set((t.x-this.min.x)/(this.max.x-this.min.x),(t.y-this.min.y)/(this.max.y-this.min.y),(t.z-this.min.z)/(this.max.z-this.min.z))}intersectsBox(t){return t.max.x>=this.min.x&&t.min.x<=this.max.x&&t.max.y>=this.min.y&&t.min.y<=this.max.y&&t.max.z>=this.min.z&&t.min.z<=this.max.z}intersectsSphere(t){return this.clampPoint(t.center,Ui),Ui.distanceToSquared(t.center)<=t.radius*t.radius}intersectsPlane(t){let n,a;return t.normal.x>0?(n=t.normal.x*this.min.x,a=t.normal.x*this.max.x):(n=t.normal.x*this.max.x,a=t.normal.x*this.min.x),t.normal.y>0?(n+=t.normal.y*this.min.y,a+=t.normal.y*this.max.y):(n+=t.normal.y*this.max.y,a+=t.normal.y*this.min.y),t.normal.z>0?(n+=t.normal.z*this.min.z,a+=t.normal.z*this.max.z):(n+=t.normal.z*this.max.z,a+=t.normal.z*this.min.z),n<=-t.constant&&a>=-t.constant}intersectsTriangle(t){if(this.isEmpty())return!1;this.getCenter(Wo),bc.subVectors(this.max,Wo),xr.subVectors(t.a,Wo),yr.subVectors(t.b,Wo),Sr.subVectors(t.c,Wo),Xa.subVectors(yr,xr),ja.subVectors(Sr,yr),Ss.subVectors(xr,Sr);let n=[0,-Xa.z,Xa.y,0,-ja.z,ja.y,0,-Ss.z,Ss.y,Xa.z,0,-Xa.x,ja.z,0,-ja.x,Ss.z,0,-Ss.x,-Xa.y,Xa.x,0,-ja.y,ja.x,0,-Ss.y,Ss.x,0];return!Rh(n,xr,yr,Sr,bc)||(n=[1,0,0,0,1,0,0,0,1],!Rh(n,xr,yr,Sr,bc))?!1:(Tc.crossVectors(Xa,ja),n=[Tc.x,Tc.y,Tc.z],Rh(n,xr,yr,Sr,bc))}clampPoint(t,n){return n.copy(t).clamp(this.min,this.max)}distanceToPoint(t){return this.clampPoint(t,Ui).distanceTo(t)}getBoundingSphere(t){return this.isEmpty()?t.makeEmpty():(this.getCenter(t.center),t.radius=this.getSize(Ui).length()*.5),t}intersect(t){return this.min.max(t.min),this.max.min(t.max),this.isEmpty()&&this.makeEmpty(),this}union(t){return this.min.min(t.min),this.max.max(t.max),this}applyMatrix4(t){return this.isEmpty()?this:(da[0].set(this.min.x,this.min.y,this.min.z).applyMatrix4(t),da[1].set(this.min.x,this.min.y,this.max.z).applyMatrix4(t),da[2].set(this.min.x,this.max.y,this.min.z).applyMatrix4(t),da[3].set(this.min.x,this.max.y,this.max.z).applyMatrix4(t),da[4].set(this.max.x,this.min.y,this.min.z).applyMatrix4(t),da[5].set(this.max.x,this.min.y,this.max.z).applyMatrix4(t),da[6].set(this.max.x,this.max.y,this.min.z).applyMatrix4(t),da[7].set(this.max.x,this.max.y,this.max.z).applyMatrix4(t),this.setFromPoints(da),this)}translate(t){return this.min.add(t),this.max.add(t),this}equals(t){return t.min.equals(this.min)&&t.max.equals(this.max)}toJSON(){return{min:this.min.toArray(),max:this.max.toArray()}}fromJSON(t){return this.min.fromArray(t.min),this.max.fromArray(t.max),this}}const da=[new tt,new tt,new tt,new tt,new tt,new tt,new tt,new tt],Ui=new tt,Ec=new Ps,xr=new tt,yr=new tt,Sr=new tt,Xa=new tt,ja=new tt,Ss=new tt,Wo=new tt,bc=new tt,Tc=new tt,Ms=new tt;function Rh(r,t,n,a,o){for(let c=0,u=r.length-3;c<=u;c+=3){Ms.fromArray(r,c);const h=o.x*Math.abs(Ms.x)+o.y*Math.abs(Ms.y)+o.z*Math.abs(Ms.z),m=t.dot(Ms),p=n.dot(Ms),g=a.dot(Ms);if(Math.max(-Math.max(m,p,g),Math.min(m,p,g))>h)return!1}return!0}const OM=new Ps,qo=new tt,wh=new tt;class fl{constructor(t=new tt,n=-1){this.isSphere=!0,this.center=t,this.radius=n}set(t,n){return this.center.copy(t),this.radius=n,this}setFromPoints(t,n){const a=this.center;n!==void 0?a.copy(n):OM.setFromPoints(t).getCenter(a);let o=0;for(let c=0,u=t.length;c<u;c++)o=Math.max(o,a.distanceToSquared(t[c]));return this.radius=Math.sqrt(o),this}copy(t){return this.center.copy(t.center),this.radius=t.radius,this}isEmpty(){return this.radius<0}makeEmpty(){return this.center.set(0,0,0),this.radius=-1,this}containsPoint(t){return t.distanceToSquared(this.center)<=this.radius*this.radius}distanceToPoint(t){return t.distanceTo(this.center)-this.radius}intersectsSphere(t){const n=this.radius+t.radius;return t.center.distanceToSquared(this.center)<=n*n}intersectsBox(t){return t.intersectsSphere(this)}intersectsPlane(t){return Math.abs(t.distanceToPoint(this.center))<=this.radius}clampPoint(t,n){const a=this.center.distanceToSquared(t);return n.copy(t),a>this.radius*this.radius&&(n.sub(this.center).normalize(),n.multiplyScalar(this.radius).add(this.center)),n}getBoundingBox(t){return this.isEmpty()?(t.makeEmpty(),t):(t.set(this.center,this.center),t.expandByScalar(this.radius),t)}applyMatrix4(t){return this.center.applyMatrix4(t),this.radius=this.radius*t.getMaxScaleOnAxis(),this}translate(t){return this.center.add(t),this}expandByPoint(t){if(this.isEmpty())return this.center.copy(t),this.radius=0,this;qo.subVectors(t,this.center);const n=qo.lengthSq();if(n>this.radius*this.radius){const a=Math.sqrt(n),o=(a-this.radius)*.5;this.center.addScaledVector(qo,o/a),this.radius+=o}return this}union(t){return t.isEmpty()?this:this.isEmpty()?(this.copy(t),this):(this.center.equals(t.center)===!0?this.radius=Math.max(this.radius,t.radius):(wh.subVectors(t.center,this.center).setLength(t.radius),this.expandByPoint(qo.copy(t.center).add(wh)),this.expandByPoint(qo.copy(t.center).sub(wh))),this)}equals(t){return t.center.equals(this.center)&&t.radius===this.radius}clone(){return new this.constructor().copy(this)}toJSON(){return{radius:this.radius,center:this.center.toArray()}}fromJSON(t){return this.radius=t.radius,this.center.fromArray(t.center),this}}const pa=new tt,Ch=new tt,Ac=new tt,Wa=new tt,Dh=new tt,Rc=new tt,Uh=new tt;class G_{constructor(t=new tt,n=new tt(0,0,-1)){this.origin=t,this.direction=n}set(t,n){return this.origin.copy(t),this.direction.copy(n),this}copy(t){return this.origin.copy(t.origin),this.direction.copy(t.direction),this}at(t,n){return n.copy(this.origin).addScaledVector(this.direction,t)}lookAt(t){return this.direction.copy(t).sub(this.origin).normalize(),this}recast(t){return this.origin.copy(this.at(t,pa)),this}closestPointToPoint(t,n){n.subVectors(t,this.origin);const a=n.dot(this.direction);return a<0?n.copy(this.origin):n.copy(this.origin).addScaledVector(this.direction,a)}distanceToPoint(t){return Math.sqrt(this.distanceSqToPoint(t))}distanceSqToPoint(t){const n=pa.subVectors(t,this.origin).dot(this.direction);return n<0?this.origin.distanceToSquared(t):(pa.copy(this.origin).addScaledVector(this.direction,n),pa.distanceToSquared(t))}distanceSqToSegment(t,n,a,o){Ch.copy(t).add(n).multiplyScalar(.5),Ac.copy(n).sub(t).normalize(),Wa.copy(this.origin).sub(Ch);const c=t.distanceTo(n)*.5,u=-this.direction.dot(Ac),h=Wa.dot(this.direction),m=-Wa.dot(Ac),p=Wa.lengthSq(),g=Math.abs(1-u*u);let v,_,y,b;if(g>0)if(v=u*m-h,_=u*h-m,b=c*g,v>=0)if(_>=-b)if(_<=b){const A=1/g;v*=A,_*=A,y=v*(v+u*_+2*h)+_*(u*v+_+2*m)+p}else _=c,v=Math.max(0,-(u*_+h)),y=-v*v+_*(_+2*m)+p;else _=-c,v=Math.max(0,-(u*_+h)),y=-v*v+_*(_+2*m)+p;else _<=-b?(v=Math.max(0,-(-u*c+h)),_=v>0?-c:Math.min(Math.max(-c,-m),c),y=-v*v+_*(_+2*m)+p):_<=b?(v=0,_=Math.min(Math.max(-c,-m),c),y=_*(_+2*m)+p):(v=Math.max(0,-(u*c+h)),_=v>0?c:Math.min(Math.max(-c,-m),c),y=-v*v+_*(_+2*m)+p);else _=u>0?-c:c,v=Math.max(0,-(u*_+h)),y=-v*v+_*(_+2*m)+p;return a&&a.copy(this.origin).addScaledVector(this.direction,v),o&&o.copy(Ch).addScaledVector(Ac,_),y}intersectSphere(t,n){pa.subVectors(t.center,this.origin);const a=pa.dot(this.direction),o=pa.dot(pa)-a*a,c=t.radius*t.radius;if(o>c)return null;const u=Math.sqrt(c-o),h=a-u,m=a+u;return m<0?null:h<0?this.at(m,n):this.at(h,n)}intersectsSphere(t){return t.radius<0?!1:this.distanceSqToPoint(t.center)<=t.radius*t.radius}distanceToPlane(t){const n=t.normal.dot(this.direction);if(n===0)return t.distanceToPoint(this.origin)===0?0:null;const a=-(this.origin.dot(t.normal)+t.constant)/n;return a>=0?a:null}intersectPlane(t,n){const a=this.distanceToPlane(t);return a===null?null:this.at(a,n)}intersectsPlane(t){const n=t.distanceToPoint(this.origin);return n===0||t.normal.dot(this.direction)*n<0}intersectBox(t,n){let a,o,c,u,h,m;const p=1/this.direction.x,g=1/this.direction.y,v=1/this.direction.z,_=this.origin;return p>=0?(a=(t.min.x-_.x)*p,o=(t.max.x-_.x)*p):(a=(t.max.x-_.x)*p,o=(t.min.x-_.x)*p),g>=0?(c=(t.min.y-_.y)*g,u=(t.max.y-_.y)*g):(c=(t.max.y-_.y)*g,u=(t.min.y-_.y)*g),a>u||c>o||((c>a||isNaN(a))&&(a=c),(u<o||isNaN(o))&&(o=u),v>=0?(h=(t.min.z-_.z)*v,m=(t.max.z-_.z)*v):(h=(t.max.z-_.z)*v,m=(t.min.z-_.z)*v),a>m||h>o)||((h>a||a!==a)&&(a=h),(m<o||o!==o)&&(o=m),o<0)?null:this.at(a>=0?a:o,n)}intersectsBox(t){return this.intersectBox(t,pa)!==null}intersectTriangle(t,n,a,o,c){Dh.subVectors(n,t),Rc.subVectors(a,t),Uh.crossVectors(Dh,Rc);let u=this.direction.dot(Uh),h;if(u>0){if(o)return null;h=1}else if(u<0)h=-1,u=-u;else return null;Wa.subVectors(this.origin,t);const m=h*this.direction.dot(Rc.crossVectors(Wa,Rc));if(m<0)return null;const p=h*this.direction.dot(Dh.cross(Wa));if(p<0||m+p>u)return null;const g=-h*Wa.dot(Uh);return g<0?null:this.at(g/u,c)}applyMatrix4(t){return this.origin.applyMatrix4(t),this.direction.transformDirection(t),this}equals(t){return t.origin.equals(this.origin)&&t.direction.equals(this.direction)}clone(){return new this.constructor().copy(this)}}class qe{constructor(t,n,a,o,c,u,h,m,p,g,v,_,y,b,A,S){qe.prototype.isMatrix4=!0,this.elements=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],t!==void 0&&this.set(t,n,a,o,c,u,h,m,p,g,v,_,y,b,A,S)}set(t,n,a,o,c,u,h,m,p,g,v,_,y,b,A,S){const x=this.elements;return x[0]=t,x[4]=n,x[8]=a,x[12]=o,x[1]=c,x[5]=u,x[9]=h,x[13]=m,x[2]=p,x[6]=g,x[10]=v,x[14]=_,x[3]=y,x[7]=b,x[11]=A,x[15]=S,this}identity(){return this.set(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1),this}clone(){return new qe().fromArray(this.elements)}copy(t){const n=this.elements,a=t.elements;return n[0]=a[0],n[1]=a[1],n[2]=a[2],n[3]=a[3],n[4]=a[4],n[5]=a[5],n[6]=a[6],n[7]=a[7],n[8]=a[8],n[9]=a[9],n[10]=a[10],n[11]=a[11],n[12]=a[12],n[13]=a[13],n[14]=a[14],n[15]=a[15],this}copyPosition(t){const n=this.elements,a=t.elements;return n[12]=a[12],n[13]=a[13],n[14]=a[14],this}setFromMatrix3(t){const n=t.elements;return this.set(n[0],n[3],n[6],0,n[1],n[4],n[7],0,n[2],n[5],n[8],0,0,0,0,1),this}extractBasis(t,n,a){return t.setFromMatrixColumn(this,0),n.setFromMatrixColumn(this,1),a.setFromMatrixColumn(this,2),this}makeBasis(t,n,a){return this.set(t.x,n.x,a.x,0,t.y,n.y,a.y,0,t.z,n.z,a.z,0,0,0,0,1),this}extractRotation(t){const n=this.elements,a=t.elements,o=1/Mr.setFromMatrixColumn(t,0).length(),c=1/Mr.setFromMatrixColumn(t,1).length(),u=1/Mr.setFromMatrixColumn(t,2).length();return n[0]=a[0]*o,n[1]=a[1]*o,n[2]=a[2]*o,n[3]=0,n[4]=a[4]*c,n[5]=a[5]*c,n[6]=a[6]*c,n[7]=0,n[8]=a[8]*u,n[9]=a[9]*u,n[10]=a[10]*u,n[11]=0,n[12]=0,n[13]=0,n[14]=0,n[15]=1,this}makeRotationFromEuler(t){const n=this.elements,a=t.x,o=t.y,c=t.z,u=Math.cos(a),h=Math.sin(a),m=Math.cos(o),p=Math.sin(o),g=Math.cos(c),v=Math.sin(c);if(t.order==="XYZ"){const _=u*g,y=u*v,b=h*g,A=h*v;n[0]=m*g,n[4]=-m*v,n[8]=p,n[1]=y+b*p,n[5]=_-A*p,n[9]=-h*m,n[2]=A-_*p,n[6]=b+y*p,n[10]=u*m}else if(t.order==="YXZ"){const _=m*g,y=m*v,b=p*g,A=p*v;n[0]=_+A*h,n[4]=b*h-y,n[8]=u*p,n[1]=u*v,n[5]=u*g,n[9]=-h,n[2]=y*h-b,n[6]=A+_*h,n[10]=u*m}else if(t.order==="ZXY"){const _=m*g,y=m*v,b=p*g,A=p*v;n[0]=_-A*h,n[4]=-u*v,n[8]=b+y*h,n[1]=y+b*h,n[5]=u*g,n[9]=A-_*h,n[2]=-u*p,n[6]=h,n[10]=u*m}else if(t.order==="ZYX"){const _=u*g,y=u*v,b=h*g,A=h*v;n[0]=m*g,n[4]=b*p-y,n[8]=_*p+A,n[1]=m*v,n[5]=A*p+_,n[9]=y*p-b,n[2]=-p,n[6]=h*m,n[10]=u*m}else if(t.order==="YZX"){const _=u*m,y=u*p,b=h*m,A=h*p;n[0]=m*g,n[4]=A-_*v,n[8]=b*v+y,n[1]=v,n[5]=u*g,n[9]=-h*g,n[2]=-p*g,n[6]=y*v+b,n[10]=_-A*v}else if(t.order==="XZY"){const _=u*m,y=u*p,b=h*m,A=h*p;n[0]=m*g,n[4]=-v,n[8]=p*g,n[1]=_*v+A,n[5]=u*g,n[9]=y*v-b,n[2]=b*v-y,n[6]=h*g,n[10]=A*v+_}return n[3]=0,n[7]=0,n[11]=0,n[12]=0,n[13]=0,n[14]=0,n[15]=1,this}makeRotationFromQuaternion(t){return this.compose(PM,t,zM)}lookAt(t,n,a){const o=this.elements;return ui.subVectors(t,n),ui.lengthSq()===0&&(ui.z=1),ui.normalize(),qa.crossVectors(a,ui),qa.lengthSq()===0&&(Math.abs(a.z)===1?ui.x+=1e-4:ui.z+=1e-4,ui.normalize(),qa.crossVectors(a,ui)),qa.normalize(),wc.crossVectors(ui,qa),o[0]=qa.x,o[4]=wc.x,o[8]=ui.x,o[1]=qa.y,o[5]=wc.y,o[9]=ui.y,o[2]=qa.z,o[6]=wc.z,o[10]=ui.z,this}multiply(t){return this.multiplyMatrices(this,t)}premultiply(t){return this.multiplyMatrices(t,this)}multiplyMatrices(t,n){const a=t.elements,o=n.elements,c=this.elements,u=a[0],h=a[4],m=a[8],p=a[12],g=a[1],v=a[5],_=a[9],y=a[13],b=a[2],A=a[6],S=a[10],x=a[14],M=a[3],D=a[7],T=a[11],L=a[15],F=o[0],I=o[4],k=o[8],C=o[12],N=o[1],B=o[5],et=o[9],ct=o[13],ft=o[2],ht=o[6],H=o[10],K=o[14],Y=o[3],St=o[7],P=o[11],nt=o[15];return c[0]=u*F+h*N+m*ft+p*Y,c[4]=u*I+h*B+m*ht+p*St,c[8]=u*k+h*et+m*H+p*P,c[12]=u*C+h*ct+m*K+p*nt,c[1]=g*F+v*N+_*ft+y*Y,c[5]=g*I+v*B+_*ht+y*St,c[9]=g*k+v*et+_*H+y*P,c[13]=g*C+v*ct+_*K+y*nt,c[2]=b*F+A*N+S*ft+x*Y,c[6]=b*I+A*B+S*ht+x*St,c[10]=b*k+A*et+S*H+x*P,c[14]=b*C+A*ct+S*K+x*nt,c[3]=M*F+D*N+T*ft+L*Y,c[7]=M*I+D*B+T*ht+L*St,c[11]=M*k+D*et+T*H+L*P,c[15]=M*C+D*ct+T*K+L*nt,this}multiplyScalar(t){const n=this.elements;return n[0]*=t,n[4]*=t,n[8]*=t,n[12]*=t,n[1]*=t,n[5]*=t,n[9]*=t,n[13]*=t,n[2]*=t,n[6]*=t,n[10]*=t,n[14]*=t,n[3]*=t,n[7]*=t,n[11]*=t,n[15]*=t,this}determinant(){const t=this.elements,n=t[0],a=t[4],o=t[8],c=t[12],u=t[1],h=t[5],m=t[9],p=t[13],g=t[2],v=t[6],_=t[10],y=t[14],b=t[3],A=t[7],S=t[11],x=t[15];return b*(+c*m*v-o*p*v-c*h*_+a*p*_+o*h*y-a*m*y)+A*(+n*m*y-n*p*_+c*u*_-o*u*y+o*p*g-c*m*g)+S*(+n*p*v-n*h*y-c*u*v+a*u*y+c*h*g-a*p*g)+x*(-o*h*g-n*m*v+n*h*_+o*u*v-a*u*_+a*m*g)}transpose(){const t=this.elements;let n;return n=t[1],t[1]=t[4],t[4]=n,n=t[2],t[2]=t[8],t[8]=n,n=t[6],t[6]=t[9],t[9]=n,n=t[3],t[3]=t[12],t[12]=n,n=t[7],t[7]=t[13],t[13]=n,n=t[11],t[11]=t[14],t[14]=n,this}setPosition(t,n,a){const o=this.elements;return t.isVector3?(o[12]=t.x,o[13]=t.y,o[14]=t.z):(o[12]=t,o[13]=n,o[14]=a),this}invert(){const t=this.elements,n=t[0],a=t[1],o=t[2],c=t[3],u=t[4],h=t[5],m=t[6],p=t[7],g=t[8],v=t[9],_=t[10],y=t[11],b=t[12],A=t[13],S=t[14],x=t[15],M=v*S*p-A*_*p+A*m*y-h*S*y-v*m*x+h*_*x,D=b*_*p-g*S*p-b*m*y+u*S*y+g*m*x-u*_*x,T=g*A*p-b*v*p+b*h*y-u*A*y-g*h*x+u*v*x,L=b*v*m-g*A*m-b*h*_+u*A*_+g*h*S-u*v*S,F=n*M+a*D+o*T+c*L;if(F===0)return this.set(0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0);const I=1/F;return t[0]=M*I,t[1]=(A*_*c-v*S*c-A*o*y+a*S*y+v*o*x-a*_*x)*I,t[2]=(h*S*c-A*m*c+A*o*p-a*S*p-h*o*x+a*m*x)*I,t[3]=(v*m*c-h*_*c-v*o*p+a*_*p+h*o*y-a*m*y)*I,t[4]=D*I,t[5]=(g*S*c-b*_*c+b*o*y-n*S*y-g*o*x+n*_*x)*I,t[6]=(b*m*c-u*S*c-b*o*p+n*S*p+u*o*x-n*m*x)*I,t[7]=(u*_*c-g*m*c+g*o*p-n*_*p-u*o*y+n*m*y)*I,t[8]=T*I,t[9]=(b*v*c-g*A*c-b*a*y+n*A*y+g*a*x-n*v*x)*I,t[10]=(u*A*c-b*h*c+b*a*p-n*A*p-u*a*x+n*h*x)*I,t[11]=(g*h*c-u*v*c-g*a*p+n*v*p+u*a*y-n*h*y)*I,t[12]=L*I,t[13]=(g*A*o-b*v*o+b*a*_-n*A*_-g*a*S+n*v*S)*I,t[14]=(b*h*o-u*A*o-b*a*m+n*A*m+u*a*S-n*h*S)*I,t[15]=(u*v*o-g*h*o+g*a*m-n*v*m-u*a*_+n*h*_)*I,this}scale(t){const n=this.elements,a=t.x,o=t.y,c=t.z;return n[0]*=a,n[4]*=o,n[8]*=c,n[1]*=a,n[5]*=o,n[9]*=c,n[2]*=a,n[6]*=o,n[10]*=c,n[3]*=a,n[7]*=o,n[11]*=c,this}getMaxScaleOnAxis(){const t=this.elements,n=t[0]*t[0]+t[1]*t[1]+t[2]*t[2],a=t[4]*t[4]+t[5]*t[5]+t[6]*t[6],o=t[8]*t[8]+t[9]*t[9]+t[10]*t[10];return Math.sqrt(Math.max(n,a,o))}makeTranslation(t,n,a){return t.isVector3?this.set(1,0,0,t.x,0,1,0,t.y,0,0,1,t.z,0,0,0,1):this.set(1,0,0,t,0,1,0,n,0,0,1,a,0,0,0,1),this}makeRotationX(t){const n=Math.cos(t),a=Math.sin(t);return this.set(1,0,0,0,0,n,-a,0,0,a,n,0,0,0,0,1),this}makeRotationY(t){const n=Math.cos(t),a=Math.sin(t);return this.set(n,0,a,0,0,1,0,0,-a,0,n,0,0,0,0,1),this}makeRotationZ(t){const n=Math.cos(t),a=Math.sin(t);return this.set(n,-a,0,0,a,n,0,0,0,0,1,0,0,0,0,1),this}makeRotationAxis(t,n){const a=Math.cos(n),o=Math.sin(n),c=1-a,u=t.x,h=t.y,m=t.z,p=c*u,g=c*h;return this.set(p*u+a,p*h-o*m,p*m+o*h,0,p*h+o*m,g*h+a,g*m-o*u,0,p*m-o*h,g*m+o*u,c*m*m+a,0,0,0,0,1),this}makeScale(t,n,a){return this.set(t,0,0,0,0,n,0,0,0,0,a,0,0,0,0,1),this}makeShear(t,n,a,o,c,u){return this.set(1,a,c,0,t,1,u,0,n,o,1,0,0,0,0,1),this}compose(t,n,a){const o=this.elements,c=n._x,u=n._y,h=n._z,m=n._w,p=c+c,g=u+u,v=h+h,_=c*p,y=c*g,b=c*v,A=u*g,S=u*v,x=h*v,M=m*p,D=m*g,T=m*v,L=a.x,F=a.y,I=a.z;return o[0]=(1-(A+x))*L,o[1]=(y+T)*L,o[2]=(b-D)*L,o[3]=0,o[4]=(y-T)*F,o[5]=(1-(_+x))*F,o[6]=(S+M)*F,o[7]=0,o[8]=(b+D)*I,o[9]=(S-M)*I,o[10]=(1-(_+A))*I,o[11]=0,o[12]=t.x,o[13]=t.y,o[14]=t.z,o[15]=1,this}decompose(t,n,a){const o=this.elements;let c=Mr.set(o[0],o[1],o[2]).length();const u=Mr.set(o[4],o[5],o[6]).length(),h=Mr.set(o[8],o[9],o[10]).length();this.determinant()<0&&(c=-c),t.x=o[12],t.y=o[13],t.z=o[14],Ni.copy(this);const p=1/c,g=1/u,v=1/h;return Ni.elements[0]*=p,Ni.elements[1]*=p,Ni.elements[2]*=p,Ni.elements[4]*=g,Ni.elements[5]*=g,Ni.elements[6]*=g,Ni.elements[8]*=v,Ni.elements[9]*=v,Ni.elements[10]*=v,n.setFromRotationMatrix(Ni),a.x=c,a.y=u,a.z=h,this}makePerspective(t,n,a,o,c,u,h=Zi,m=!1){const p=this.elements,g=2*c/(n-t),v=2*c/(a-o),_=(n+t)/(n-t),y=(a+o)/(a-o);let b,A;if(m)b=c/(u-c),A=u*c/(u-c);else if(h===Zi)b=-(u+c)/(u-c),A=-2*u*c/(u-c);else if(h===eu)b=-u/(u-c),A=-u*c/(u-c);else throw new Error("THREE.Matrix4.makePerspective(): Invalid coordinate system: "+h);return p[0]=g,p[4]=0,p[8]=_,p[12]=0,p[1]=0,p[5]=v,p[9]=y,p[13]=0,p[2]=0,p[6]=0,p[10]=b,p[14]=A,p[3]=0,p[7]=0,p[11]=-1,p[15]=0,this}makeOrthographic(t,n,a,o,c,u,h=Zi,m=!1){const p=this.elements,g=2/(n-t),v=2/(a-o),_=-(n+t)/(n-t),y=-(a+o)/(a-o);let b,A;if(m)b=1/(u-c),A=u/(u-c);else if(h===Zi)b=-2/(u-c),A=-(u+c)/(u-c);else if(h===eu)b=-1/(u-c),A=-c/(u-c);else throw new Error("THREE.Matrix4.makeOrthographic(): Invalid coordinate system: "+h);return p[0]=g,p[4]=0,p[8]=0,p[12]=_,p[1]=0,p[5]=v,p[9]=0,p[13]=y,p[2]=0,p[6]=0,p[10]=b,p[14]=A,p[3]=0,p[7]=0,p[11]=0,p[15]=1,this}equals(t){const n=this.elements,a=t.elements;for(let o=0;o<16;o++)if(n[o]!==a[o])return!1;return!0}fromArray(t,n=0){for(let a=0;a<16;a++)this.elements[a]=t[a+n];return this}toArray(t=[],n=0){const a=this.elements;return t[n]=a[0],t[n+1]=a[1],t[n+2]=a[2],t[n+3]=a[3],t[n+4]=a[4],t[n+5]=a[5],t[n+6]=a[6],t[n+7]=a[7],t[n+8]=a[8],t[n+9]=a[9],t[n+10]=a[10],t[n+11]=a[11],t[n+12]=a[12],t[n+13]=a[13],t[n+14]=a[14],t[n+15]=a[15],t}}const Mr=new tt,Ni=new qe,PM=new tt(0,0,0),zM=new tt(1,1,1),qa=new tt,wc=new tt,ui=new tt,Ev=new qe,bv=new ul;class Qi{constructor(t=0,n=0,a=0,o=Qi.DEFAULT_ORDER){this.isEuler=!0,this._x=t,this._y=n,this._z=a,this._order=o}get x(){return this._x}set x(t){this._x=t,this._onChangeCallback()}get y(){return this._y}set y(t){this._y=t,this._onChangeCallback()}get z(){return this._z}set z(t){this._z=t,this._onChangeCallback()}get order(){return this._order}set order(t){this._order=t,this._onChangeCallback()}set(t,n,a,o=this._order){return this._x=t,this._y=n,this._z=a,this._order=o,this._onChangeCallback(),this}clone(){return new this.constructor(this._x,this._y,this._z,this._order)}copy(t){return this._x=t._x,this._y=t._y,this._z=t._z,this._order=t._order,this._onChangeCallback(),this}setFromRotationMatrix(t,n=this._order,a=!0){const o=t.elements,c=o[0],u=o[4],h=o[8],m=o[1],p=o[5],g=o[9],v=o[2],_=o[6],y=o[10];switch(n){case"XYZ":this._y=Math.asin(Me(h,-1,1)),Math.abs(h)<.9999999?(this._x=Math.atan2(-g,y),this._z=Math.atan2(-u,c)):(this._x=Math.atan2(_,p),this._z=0);break;case"YXZ":this._x=Math.asin(-Me(g,-1,1)),Math.abs(g)<.9999999?(this._y=Math.atan2(h,y),this._z=Math.atan2(m,p)):(this._y=Math.atan2(-v,c),this._z=0);break;case"ZXY":this._x=Math.asin(Me(_,-1,1)),Math.abs(_)<.9999999?(this._y=Math.atan2(-v,y),this._z=Math.atan2(-u,p)):(this._y=0,this._z=Math.atan2(m,c));break;case"ZYX":this._y=Math.asin(-Me(v,-1,1)),Math.abs(v)<.9999999?(this._x=Math.atan2(_,y),this._z=Math.atan2(m,c)):(this._x=0,this._z=Math.atan2(-u,p));break;case"YZX":this._z=Math.asin(Me(m,-1,1)),Math.abs(m)<.9999999?(this._x=Math.atan2(-g,p),this._y=Math.atan2(-v,c)):(this._x=0,this._y=Math.atan2(h,y));break;case"XZY":this._z=Math.asin(-Me(u,-1,1)),Math.abs(u)<.9999999?(this._x=Math.atan2(_,p),this._y=Math.atan2(h,c)):(this._x=Math.atan2(-g,y),this._y=0);break;default:console.warn("THREE.Euler: .setFromRotationMatrix() encountered an unknown order: "+n)}return this._order=n,a===!0&&this._onChangeCallback(),this}setFromQuaternion(t,n,a){return Ev.makeRotationFromQuaternion(t),this.setFromRotationMatrix(Ev,n,a)}setFromVector3(t,n=this._order){return this.set(t.x,t.y,t.z,n)}reorder(t){return bv.setFromEuler(this),this.setFromQuaternion(bv,t)}equals(t){return t._x===this._x&&t._y===this._y&&t._z===this._z&&t._order===this._order}fromArray(t){return this._x=t[0],this._y=t[1],this._z=t[2],t[3]!==void 0&&(this._order=t[3]),this._onChangeCallback(),this}toArray(t=[],n=0){return t[n]=this._x,t[n+1]=this._y,t[n+2]=this._z,t[n+3]=this._order,t}_onChange(t){return this._onChangeCallback=t,this}_onChangeCallback(){}*[Symbol.iterator](){yield this._x,yield this._y,yield this._z,yield this._order}}Qi.DEFAULT_ORDER="XYZ";class mp{constructor(){this.mask=1}set(t){this.mask=(1<<t|0)>>>0}enable(t){this.mask|=1<<t|0}enableAll(){this.mask=-1}toggle(t){this.mask^=1<<t|0}disable(t){this.mask&=~(1<<t|0)}disableAll(){this.mask=0}test(t){return(this.mask&t.mask)!==0}isEnabled(t){return(this.mask&(1<<t|0))!==0}}let BM=0;const Tv=new tt,Er=new ul,ma=new qe,Cc=new tt,Yo=new tt,IM=new tt,FM=new ul,Av=new tt(1,0,0),Rv=new tt(0,1,0),wv=new tt(0,0,1),Cv={type:"added"},HM={type:"removed"},br={type:"childadded",child:null},Nh={type:"childremoved",child:null};class Ln extends Wr{constructor(){super(),this.isObject3D=!0,Object.defineProperty(this,"id",{value:BM++}),this.uuid=cl(),this.name="",this.type="Object3D",this.parent=null,this.children=[],this.up=Ln.DEFAULT_UP.clone();const t=new tt,n=new Qi,a=new ul,o=new tt(1,1,1);function c(){a.setFromEuler(n,!1)}function u(){n.setFromQuaternion(a,void 0,!1)}n._onChange(c),a._onChange(u),Object.defineProperties(this,{position:{configurable:!0,enumerable:!0,value:t},rotation:{configurable:!0,enumerable:!0,value:n},quaternion:{configurable:!0,enumerable:!0,value:a},scale:{configurable:!0,enumerable:!0,value:o},modelViewMatrix:{value:new qe},normalMatrix:{value:new ue}}),this.matrix=new qe,this.matrixWorld=new qe,this.matrixAutoUpdate=Ln.DEFAULT_MATRIX_AUTO_UPDATE,this.matrixWorldAutoUpdate=Ln.DEFAULT_MATRIX_WORLD_AUTO_UPDATE,this.matrixWorldNeedsUpdate=!1,this.layers=new mp,this.visible=!0,this.castShadow=!1,this.receiveShadow=!1,this.frustumCulled=!0,this.renderOrder=0,this.animations=[],this.customDepthMaterial=void 0,this.customDistanceMaterial=void 0,this.userData={}}onBeforeShadow(){}onAfterShadow(){}onBeforeRender(){}onAfterRender(){}applyMatrix4(t){this.matrixAutoUpdate&&this.updateMatrix(),this.matrix.premultiply(t),this.matrix.decompose(this.position,this.quaternion,this.scale)}applyQuaternion(t){return this.quaternion.premultiply(t),this}setRotationFromAxisAngle(t,n){this.quaternion.setFromAxisAngle(t,n)}setRotationFromEuler(t){this.quaternion.setFromEuler(t,!0)}setRotationFromMatrix(t){this.quaternion.setFromRotationMatrix(t)}setRotationFromQuaternion(t){this.quaternion.copy(t)}rotateOnAxis(t,n){return Er.setFromAxisAngle(t,n),this.quaternion.multiply(Er),this}rotateOnWorldAxis(t,n){return Er.setFromAxisAngle(t,n),this.quaternion.premultiply(Er),this}rotateX(t){return this.rotateOnAxis(Av,t)}rotateY(t){return this.rotateOnAxis(Rv,t)}rotateZ(t){return this.rotateOnAxis(wv,t)}translateOnAxis(t,n){return Tv.copy(t).applyQuaternion(this.quaternion),this.position.add(Tv.multiplyScalar(n)),this}translateX(t){return this.translateOnAxis(Av,t)}translateY(t){return this.translateOnAxis(Rv,t)}translateZ(t){return this.translateOnAxis(wv,t)}localToWorld(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(this.matrixWorld)}worldToLocal(t){return this.updateWorldMatrix(!0,!1),t.applyMatrix4(ma.copy(this.matrixWorld).invert())}lookAt(t,n,a){t.isVector3?Cc.copy(t):Cc.set(t,n,a);const o=this.parent;this.updateWorldMatrix(!0,!1),Yo.setFromMatrixPosition(this.matrixWorld),this.isCamera||this.isLight?ma.lookAt(Yo,Cc,this.up):ma.lookAt(Cc,Yo,this.up),this.quaternion.setFromRotationMatrix(ma),o&&(ma.extractRotation(o.matrixWorld),Er.setFromRotationMatrix(ma),this.quaternion.premultiply(Er.invert()))}add(t){if(arguments.length>1){for(let n=0;n<arguments.length;n++)this.add(arguments[n]);return this}return t===this?(console.error("THREE.Object3D.add: object can't be added as a child of itself.",t),this):(t&&t.isObject3D?(t.removeFromParent(),t.parent=this,this.children.push(t),t.dispatchEvent(Cv),br.child=t,this.dispatchEvent(br),br.child=null):console.error("THREE.Object3D.add: object not an instance of THREE.Object3D.",t),this)}remove(t){if(arguments.length>1){for(let a=0;a<arguments.length;a++)this.remove(arguments[a]);return this}const n=this.children.indexOf(t);return n!==-1&&(t.parent=null,this.children.splice(n,1),t.dispatchEvent(HM),Nh.child=t,this.dispatchEvent(Nh),Nh.child=null),this}removeFromParent(){const t=this.parent;return t!==null&&t.remove(this),this}clear(){return this.remove(...this.children)}attach(t){return this.updateWorldMatrix(!0,!1),ma.copy(this.matrixWorld).invert(),t.parent!==null&&(t.parent.updateWorldMatrix(!0,!1),ma.multiply(t.parent.matrixWorld)),t.applyMatrix4(ma),t.removeFromParent(),t.parent=this,this.children.push(t),t.updateWorldMatrix(!1,!0),t.dispatchEvent(Cv),br.child=t,this.dispatchEvent(br),br.child=null,this}getObjectById(t){return this.getObjectByProperty("id",t)}getObjectByName(t){return this.getObjectByProperty("name",t)}getObjectByProperty(t,n){if(this[t]===n)return this;for(let a=0,o=this.children.length;a<o;a++){const u=this.children[a].getObjectByProperty(t,n);if(u!==void 0)return u}}getObjectsByProperty(t,n,a=[]){this[t]===n&&a.push(this);const o=this.children;for(let c=0,u=o.length;c<u;c++)o[c].getObjectsByProperty(t,n,a);return a}getWorldPosition(t){return this.updateWorldMatrix(!0,!1),t.setFromMatrixPosition(this.matrixWorld)}getWorldQuaternion(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Yo,t,IM),t}getWorldScale(t){return this.updateWorldMatrix(!0,!1),this.matrixWorld.decompose(Yo,FM,t),t}getWorldDirection(t){this.updateWorldMatrix(!0,!1);const n=this.matrixWorld.elements;return t.set(n[8],n[9],n[10]).normalize()}raycast(){}traverse(t){t(this);const n=this.children;for(let a=0,o=n.length;a<o;a++)n[a].traverse(t)}traverseVisible(t){if(this.visible===!1)return;t(this);const n=this.children;for(let a=0,o=n.length;a<o;a++)n[a].traverseVisible(t)}traverseAncestors(t){const n=this.parent;n!==null&&(t(n),n.traverseAncestors(t))}updateMatrix(){this.matrix.compose(this.position,this.quaternion,this.scale),this.matrixWorldNeedsUpdate=!0}updateMatrixWorld(t){this.matrixAutoUpdate&&this.updateMatrix(),(this.matrixWorldNeedsUpdate||t)&&(this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),this.matrixWorldNeedsUpdate=!1,t=!0);const n=this.children;for(let a=0,o=n.length;a<o;a++)n[a].updateMatrixWorld(t)}updateWorldMatrix(t,n){const a=this.parent;if(t===!0&&a!==null&&a.updateWorldMatrix(!0,!1),this.matrixAutoUpdate&&this.updateMatrix(),this.matrixWorldAutoUpdate===!0&&(this.parent===null?this.matrixWorld.copy(this.matrix):this.matrixWorld.multiplyMatrices(this.parent.matrixWorld,this.matrix)),n===!0){const o=this.children;for(let c=0,u=o.length;c<u;c++)o[c].updateWorldMatrix(!1,!0)}}toJSON(t){const n=t===void 0||typeof t=="string",a={};n&&(t={geometries:{},materials:{},textures:{},images:{},shapes:{},skeletons:{},animations:{},nodes:{}},a.metadata={version:4.7,type:"Object",generator:"Object3D.toJSON"});const o={};o.uuid=this.uuid,o.type=this.type,this.name!==""&&(o.name=this.name),this.castShadow===!0&&(o.castShadow=!0),this.receiveShadow===!0&&(o.receiveShadow=!0),this.visible===!1&&(o.visible=!1),this.frustumCulled===!1&&(o.frustumCulled=!1),this.renderOrder!==0&&(o.renderOrder=this.renderOrder),Object.keys(this.userData).length>0&&(o.userData=this.userData),o.layers=this.layers.mask,o.matrix=this.matrix.toArray(),o.up=this.up.toArray(),this.matrixAutoUpdate===!1&&(o.matrixAutoUpdate=!1),this.isInstancedMesh&&(o.type="InstancedMesh",o.count=this.count,o.instanceMatrix=this.instanceMatrix.toJSON(),this.instanceColor!==null&&(o.instanceColor=this.instanceColor.toJSON())),this.isBatchedMesh&&(o.type="BatchedMesh",o.perObjectFrustumCulled=this.perObjectFrustumCulled,o.sortObjects=this.sortObjects,o.drawRanges=this._drawRanges,o.reservedRanges=this._reservedRanges,o.geometryInfo=this._geometryInfo.map(h=>({...h,boundingBox:h.boundingBox?h.boundingBox.toJSON():void 0,boundingSphere:h.boundingSphere?h.boundingSphere.toJSON():void 0})),o.instanceInfo=this._instanceInfo.map(h=>({...h})),o.availableInstanceIds=this._availableInstanceIds.slice(),o.availableGeometryIds=this._availableGeometryIds.slice(),o.nextIndexStart=this._nextIndexStart,o.nextVertexStart=this._nextVertexStart,o.geometryCount=this._geometryCount,o.maxInstanceCount=this._maxInstanceCount,o.maxVertexCount=this._maxVertexCount,o.maxIndexCount=this._maxIndexCount,o.geometryInitialized=this._geometryInitialized,o.matricesTexture=this._matricesTexture.toJSON(t),o.indirectTexture=this._indirectTexture.toJSON(t),this._colorsTexture!==null&&(o.colorsTexture=this._colorsTexture.toJSON(t)),this.boundingSphere!==null&&(o.boundingSphere=this.boundingSphere.toJSON()),this.boundingBox!==null&&(o.boundingBox=this.boundingBox.toJSON()));function c(h,m){return h[m.uuid]===void 0&&(h[m.uuid]=m.toJSON(t)),m.uuid}if(this.isScene)this.background&&(this.background.isColor?o.background=this.background.toJSON():this.background.isTexture&&(o.background=this.background.toJSON(t).uuid)),this.environment&&this.environment.isTexture&&this.environment.isRenderTargetTexture!==!0&&(o.environment=this.environment.toJSON(t).uuid);else if(this.isMesh||this.isLine||this.isPoints){o.geometry=c(t.geometries,this.geometry);const h=this.geometry.parameters;if(h!==void 0&&h.shapes!==void 0){const m=h.shapes;if(Array.isArray(m))for(let p=0,g=m.length;p<g;p++){const v=m[p];c(t.shapes,v)}else c(t.shapes,m)}}if(this.isSkinnedMesh&&(o.bindMode=this.bindMode,o.bindMatrix=this.bindMatrix.toArray(),this.skeleton!==void 0&&(c(t.skeletons,this.skeleton),o.skeleton=this.skeleton.uuid)),this.material!==void 0)if(Array.isArray(this.material)){const h=[];for(let m=0,p=this.material.length;m<p;m++)h.push(c(t.materials,this.material[m]));o.material=h}else o.material=c(t.materials,this.material);if(this.children.length>0){o.children=[];for(let h=0;h<this.children.length;h++)o.children.push(this.children[h].toJSON(t).object)}if(this.animations.length>0){o.animations=[];for(let h=0;h<this.animations.length;h++){const m=this.animations[h];o.animations.push(c(t.animations,m))}}if(n){const h=u(t.geometries),m=u(t.materials),p=u(t.textures),g=u(t.images),v=u(t.shapes),_=u(t.skeletons),y=u(t.animations),b=u(t.nodes);h.length>0&&(a.geometries=h),m.length>0&&(a.materials=m),p.length>0&&(a.textures=p),g.length>0&&(a.images=g),v.length>0&&(a.shapes=v),_.length>0&&(a.skeletons=_),y.length>0&&(a.animations=y),b.length>0&&(a.nodes=b)}return a.object=o,a;function u(h){const m=[];for(const p in h){const g=h[p];delete g.metadata,m.push(g)}return m}}clone(t){return new this.constructor().copy(this,t)}copy(t,n=!0){if(this.name=t.name,this.up.copy(t.up),this.position.copy(t.position),this.rotation.order=t.rotation.order,this.quaternion.copy(t.quaternion),this.scale.copy(t.scale),this.matrix.copy(t.matrix),this.matrixWorld.copy(t.matrixWorld),this.matrixAutoUpdate=t.matrixAutoUpdate,this.matrixWorldAutoUpdate=t.matrixWorldAutoUpdate,this.matrixWorldNeedsUpdate=t.matrixWorldNeedsUpdate,this.layers.mask=t.layers.mask,this.visible=t.visible,this.castShadow=t.castShadow,this.receiveShadow=t.receiveShadow,this.frustumCulled=t.frustumCulled,this.renderOrder=t.renderOrder,this.animations=t.animations.slice(),this.userData=JSON.parse(JSON.stringify(t.userData)),n===!0)for(let a=0;a<t.children.length;a++){const o=t.children[a];this.add(o.clone())}return this}}Ln.DEFAULT_UP=new tt(0,1,0);Ln.DEFAULT_MATRIX_AUTO_UPDATE=!0;Ln.DEFAULT_MATRIX_WORLD_AUTO_UPDATE=!0;const Li=new tt,ga=new tt,Lh=new tt,va=new tt,Tr=new tt,Ar=new tt,Dv=new tt,Oh=new tt,Ph=new tt,zh=new tt,Bh=new on,Ih=new on,Fh=new on;class Pi{constructor(t=new tt,n=new tt,a=new tt){this.a=t,this.b=n,this.c=a}static getNormal(t,n,a,o){o.subVectors(a,n),Li.subVectors(t,n),o.cross(Li);const c=o.lengthSq();return c>0?o.multiplyScalar(1/Math.sqrt(c)):o.set(0,0,0)}static getBarycoord(t,n,a,o,c){Li.subVectors(o,n),ga.subVectors(a,n),Lh.subVectors(t,n);const u=Li.dot(Li),h=Li.dot(ga),m=Li.dot(Lh),p=ga.dot(ga),g=ga.dot(Lh),v=u*p-h*h;if(v===0)return c.set(0,0,0),null;const _=1/v,y=(p*m-h*g)*_,b=(u*g-h*m)*_;return c.set(1-y-b,b,y)}static containsPoint(t,n,a,o){return this.getBarycoord(t,n,a,o,va)===null?!1:va.x>=0&&va.y>=0&&va.x+va.y<=1}static getInterpolation(t,n,a,o,c,u,h,m){return this.getBarycoord(t,n,a,o,va)===null?(m.x=0,m.y=0,"z"in m&&(m.z=0),"w"in m&&(m.w=0),null):(m.setScalar(0),m.addScaledVector(c,va.x),m.addScaledVector(u,va.y),m.addScaledVector(h,va.z),m)}static getInterpolatedAttribute(t,n,a,o,c,u){return Bh.setScalar(0),Ih.setScalar(0),Fh.setScalar(0),Bh.fromBufferAttribute(t,n),Ih.fromBufferAttribute(t,a),Fh.fromBufferAttribute(t,o),u.setScalar(0),u.addScaledVector(Bh,c.x),u.addScaledVector(Ih,c.y),u.addScaledVector(Fh,c.z),u}static isFrontFacing(t,n,a,o){return Li.subVectors(a,n),ga.subVectors(t,n),Li.cross(ga).dot(o)<0}set(t,n,a){return this.a.copy(t),this.b.copy(n),this.c.copy(a),this}setFromPointsAndIndices(t,n,a,o){return this.a.copy(t[n]),this.b.copy(t[a]),this.c.copy(t[o]),this}setFromAttributeAndIndices(t,n,a,o){return this.a.fromBufferAttribute(t,n),this.b.fromBufferAttribute(t,a),this.c.fromBufferAttribute(t,o),this}clone(){return new this.constructor().copy(this)}copy(t){return this.a.copy(t.a),this.b.copy(t.b),this.c.copy(t.c),this}getArea(){return Li.subVectors(this.c,this.b),ga.subVectors(this.a,this.b),Li.cross(ga).length()*.5}getMidpoint(t){return t.addVectors(this.a,this.b).add(this.c).multiplyScalar(1/3)}getNormal(t){return Pi.getNormal(this.a,this.b,this.c,t)}getPlane(t){return t.setFromCoplanarPoints(this.a,this.b,this.c)}getBarycoord(t,n){return Pi.getBarycoord(t,this.a,this.b,this.c,n)}getInterpolation(t,n,a,o,c){return Pi.getInterpolation(t,this.a,this.b,this.c,n,a,o,c)}containsPoint(t){return Pi.containsPoint(t,this.a,this.b,this.c)}isFrontFacing(t){return Pi.isFrontFacing(this.a,this.b,this.c,t)}intersectsBox(t){return t.intersectsTriangle(this)}closestPointToPoint(t,n){const a=this.a,o=this.b,c=this.c;let u,h;Tr.subVectors(o,a),Ar.subVectors(c,a),Oh.subVectors(t,a);const m=Tr.dot(Oh),p=Ar.dot(Oh);if(m<=0&&p<=0)return n.copy(a);Ph.subVectors(t,o);const g=Tr.dot(Ph),v=Ar.dot(Ph);if(g>=0&&v<=g)return n.copy(o);const _=m*v-g*p;if(_<=0&&m>=0&&g<=0)return u=m/(m-g),n.copy(a).addScaledVector(Tr,u);zh.subVectors(t,c);const y=Tr.dot(zh),b=Ar.dot(zh);if(b>=0&&y<=b)return n.copy(c);const A=y*p-m*b;if(A<=0&&p>=0&&b<=0)return h=p/(p-b),n.copy(a).addScaledVector(Ar,h);const S=g*b-y*v;if(S<=0&&v-g>=0&&y-b>=0)return Dv.subVectors(c,o),h=(v-g)/(v-g+(y-b)),n.copy(o).addScaledVector(Dv,h);const x=1/(S+A+_);return u=A*x,h=_*x,n.copy(a).addScaledVector(Tr,u).addScaledVector(Ar,h)}equals(t){return t.a.equals(this.a)&&t.b.equals(this.b)&&t.c.equals(this.c)}}const V_={aliceblue:15792383,antiquewhite:16444375,aqua:65535,aquamarine:8388564,azure:15794175,beige:16119260,bisque:16770244,black:0,blanchedalmond:16772045,blue:255,blueviolet:9055202,brown:10824234,burlywood:14596231,cadetblue:6266528,chartreuse:8388352,chocolate:13789470,coral:16744272,cornflowerblue:6591981,cornsilk:16775388,crimson:14423100,cyan:65535,darkblue:139,darkcyan:35723,darkgoldenrod:12092939,darkgray:11119017,darkgreen:25600,darkgrey:11119017,darkkhaki:12433259,darkmagenta:9109643,darkolivegreen:5597999,darkorange:16747520,darkorchid:10040012,darkred:9109504,darksalmon:15308410,darkseagreen:9419919,darkslateblue:4734347,darkslategray:3100495,darkslategrey:3100495,darkturquoise:52945,darkviolet:9699539,deeppink:16716947,deepskyblue:49151,dimgray:6908265,dimgrey:6908265,dodgerblue:2003199,firebrick:11674146,floralwhite:16775920,forestgreen:2263842,fuchsia:16711935,gainsboro:14474460,ghostwhite:16316671,gold:16766720,goldenrod:14329120,gray:8421504,green:32768,greenyellow:11403055,grey:8421504,honeydew:15794160,hotpink:16738740,indianred:13458524,indigo:4915330,ivory:16777200,khaki:15787660,lavender:15132410,lavenderblush:16773365,lawngreen:8190976,lemonchiffon:16775885,lightblue:11393254,lightcoral:15761536,lightcyan:14745599,lightgoldenrodyellow:16448210,lightgray:13882323,lightgreen:9498256,lightgrey:13882323,lightpink:16758465,lightsalmon:16752762,lightseagreen:2142890,lightskyblue:8900346,lightslategray:7833753,lightslategrey:7833753,lightsteelblue:11584734,lightyellow:16777184,lime:65280,limegreen:3329330,linen:16445670,magenta:16711935,maroon:8388608,mediumaquamarine:6737322,mediumblue:205,mediumorchid:12211667,mediumpurple:9662683,mediumseagreen:3978097,mediumslateblue:8087790,mediumspringgreen:64154,mediumturquoise:4772300,mediumvioletred:13047173,midnightblue:1644912,mintcream:16121850,mistyrose:16770273,moccasin:16770229,navajowhite:16768685,navy:128,oldlace:16643558,olive:8421376,olivedrab:7048739,orange:16753920,orangered:16729344,orchid:14315734,palegoldenrod:15657130,palegreen:10025880,paleturquoise:11529966,palevioletred:14381203,papayawhip:16773077,peachpuff:16767673,peru:13468991,pink:16761035,plum:14524637,powderblue:11591910,purple:8388736,rebeccapurple:6697881,red:16711680,rosybrown:12357519,royalblue:4286945,saddlebrown:9127187,salmon:16416882,sandybrown:16032864,seagreen:3050327,seashell:16774638,sienna:10506797,silver:12632256,skyblue:8900331,slateblue:6970061,slategray:7372944,slategrey:7372944,snow:16775930,springgreen:65407,steelblue:4620980,tan:13808780,teal:32896,thistle:14204888,tomato:16737095,turquoise:4251856,violet:15631086,wheat:16113331,white:16777215,whitesmoke:16119285,yellow:16776960,yellowgreen:10145074},Ya={h:0,s:0,l:0},Dc={h:0,s:0,l:0};function Hh(r,t,n){return n<0&&(n+=1),n>1&&(n-=1),n<1/6?r+(t-r)*6*n:n<1/2?t:n<2/3?r+(t-r)*6*(2/3-n):r}class Te{constructor(t,n,a){return this.isColor=!0,this.r=1,this.g=1,this.b=1,this.set(t,n,a)}set(t,n,a){if(n===void 0&&a===void 0){const o=t;o&&o.isColor?this.copy(o):typeof o=="number"?this.setHex(o):typeof o=="string"&&this.setStyle(o)}else this.setRGB(t,n,a);return this}setScalar(t){return this.r=t,this.g=t,this.b=t,this}setHex(t,n=ei){return t=Math.floor(t),this.r=(t>>16&255)/255,this.g=(t>>8&255)/255,this.b=(t&255)/255,De.colorSpaceToWorking(this,n),this}setRGB(t,n,a,o=De.workingColorSpace){return this.r=t,this.g=n,this.b=a,De.colorSpaceToWorking(this,o),this}setHSL(t,n,a,o=De.workingColorSpace){if(t=TM(t,1),n=Me(n,0,1),a=Me(a,0,1),n===0)this.r=this.g=this.b=a;else{const c=a<=.5?a*(1+n):a+n-a*n,u=2*a-c;this.r=Hh(u,c,t+1/3),this.g=Hh(u,c,t),this.b=Hh(u,c,t-1/3)}return De.colorSpaceToWorking(this,o),this}setStyle(t,n=ei){function a(c){c!==void 0&&parseFloat(c)<1&&console.warn("THREE.Color: Alpha component of "+t+" will be ignored.")}let o;if(o=/^(\w+)\(([^\)]*)\)/.exec(t)){let c;const u=o[1],h=o[2];switch(u){case"rgb":case"rgba":if(c=/^\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(h))return a(c[4]),this.setRGB(Math.min(255,parseInt(c[1],10))/255,Math.min(255,parseInt(c[2],10))/255,Math.min(255,parseInt(c[3],10))/255,n);if(c=/^\s*(\d+)\%\s*,\s*(\d+)\%\s*,\s*(\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(h))return a(c[4]),this.setRGB(Math.min(100,parseInt(c[1],10))/100,Math.min(100,parseInt(c[2],10))/100,Math.min(100,parseInt(c[3],10))/100,n);break;case"hsl":case"hsla":if(c=/^\s*(\d*\.?\d+)\s*,\s*(\d*\.?\d+)\%\s*,\s*(\d*\.?\d+)\%\s*(?:,\s*(\d*\.?\d+)\s*)?$/.exec(h))return a(c[4]),this.setHSL(parseFloat(c[1])/360,parseFloat(c[2])/100,parseFloat(c[3])/100,n);break;default:console.warn("THREE.Color: Unknown color model "+t)}}else if(o=/^\#([A-Fa-f\d]+)$/.exec(t)){const c=o[1],u=c.length;if(u===3)return this.setRGB(parseInt(c.charAt(0),16)/15,parseInt(c.charAt(1),16)/15,parseInt(c.charAt(2),16)/15,n);if(u===6)return this.setHex(parseInt(c,16),n);console.warn("THREE.Color: Invalid hex color "+t)}else if(t&&t.length>0)return this.setColorName(t,n);return this}setColorName(t,n=ei){const a=V_[t.toLowerCase()];return a!==void 0?this.setHex(a,n):console.warn("THREE.Color: Unknown color "+t),this}clone(){return new this.constructor(this.r,this.g,this.b)}copy(t){return this.r=t.r,this.g=t.g,this.b=t.b,this}copySRGBToLinear(t){return this.r=xa(t.r),this.g=xa(t.g),this.b=xa(t.b),this}copyLinearToSRGB(t){return this.r=Ir(t.r),this.g=Ir(t.g),this.b=Ir(t.b),this}convertSRGBToLinear(){return this.copySRGBToLinear(this),this}convertLinearToSRGB(){return this.copyLinearToSRGB(this),this}getHex(t=ei){return De.workingToColorSpace(Fn.copy(this),t),Math.round(Me(Fn.r*255,0,255))*65536+Math.round(Me(Fn.g*255,0,255))*256+Math.round(Me(Fn.b*255,0,255))}getHexString(t=ei){return("000000"+this.getHex(t).toString(16)).slice(-6)}getHSL(t,n=De.workingColorSpace){De.workingToColorSpace(Fn.copy(this),n);const a=Fn.r,o=Fn.g,c=Fn.b,u=Math.max(a,o,c),h=Math.min(a,o,c);let m,p;const g=(h+u)/2;if(h===u)m=0,p=0;else{const v=u-h;switch(p=g<=.5?v/(u+h):v/(2-u-h),u){case a:m=(o-c)/v+(o<c?6:0);break;case o:m=(c-a)/v+2;break;case c:m=(a-o)/v+4;break}m/=6}return t.h=m,t.s=p,t.l=g,t}getRGB(t,n=De.workingColorSpace){return De.workingToColorSpace(Fn.copy(this),n),t.r=Fn.r,t.g=Fn.g,t.b=Fn.b,t}getStyle(t=ei){De.workingToColorSpace(Fn.copy(this),t);const n=Fn.r,a=Fn.g,o=Fn.b;return t!==ei?`color(${t} ${n.toFixed(3)} ${a.toFixed(3)} ${o.toFixed(3)})`:`rgb(${Math.round(n*255)},${Math.round(a*255)},${Math.round(o*255)})`}offsetHSL(t,n,a){return this.getHSL(Ya),this.setHSL(Ya.h+t,Ya.s+n,Ya.l+a)}add(t){return this.r+=t.r,this.g+=t.g,this.b+=t.b,this}addColors(t,n){return this.r=t.r+n.r,this.g=t.g+n.g,this.b=t.b+n.b,this}addScalar(t){return this.r+=t,this.g+=t,this.b+=t,this}sub(t){return this.r=Math.max(0,this.r-t.r),this.g=Math.max(0,this.g-t.g),this.b=Math.max(0,this.b-t.b),this}multiply(t){return this.r*=t.r,this.g*=t.g,this.b*=t.b,this}multiplyScalar(t){return this.r*=t,this.g*=t,this.b*=t,this}lerp(t,n){return this.r+=(t.r-this.r)*n,this.g+=(t.g-this.g)*n,this.b+=(t.b-this.b)*n,this}lerpColors(t,n,a){return this.r=t.r+(n.r-t.r)*a,this.g=t.g+(n.g-t.g)*a,this.b=t.b+(n.b-t.b)*a,this}lerpHSL(t,n){this.getHSL(Ya),t.getHSL(Dc);const a=Mh(Ya.h,Dc.h,n),o=Mh(Ya.s,Dc.s,n),c=Mh(Ya.l,Dc.l,n);return this.setHSL(a,o,c),this}setFromVector3(t){return this.r=t.x,this.g=t.y,this.b=t.z,this}applyMatrix3(t){const n=this.r,a=this.g,o=this.b,c=t.elements;return this.r=c[0]*n+c[3]*a+c[6]*o,this.g=c[1]*n+c[4]*a+c[7]*o,this.b=c[2]*n+c[5]*a+c[8]*o,this}equals(t){return t.r===this.r&&t.g===this.g&&t.b===this.b}fromArray(t,n=0){return this.r=t[n],this.g=t[n+1],this.b=t[n+2],this}toArray(t=[],n=0){return t[n]=this.r,t[n+1]=this.g,t[n+2]=this.b,t}fromBufferAttribute(t,n){return this.r=t.getX(n),this.g=t.getY(n),this.b=t.getZ(n),this}toJSON(){return this.getHex()}*[Symbol.iterator](){yield this.r,yield this.g,yield this.b}}const Fn=new Te;Te.NAMES=V_;let kM=0;class hl extends Wr{constructor(){super(),this.isMaterial=!0,Object.defineProperty(this,"id",{value:kM++}),this.uuid=cl(),this.name="",this.type="Material",this.blending=zr,this.side=es,this.vertexColors=!1,this.opacity=1,this.transparent=!1,this.alphaHash=!1,this.blendSrc=cd,this.blendDst=ud,this.blendEquation=ws,this.blendSrcAlpha=null,this.blendDstAlpha=null,this.blendEquationAlpha=null,this.blendColor=new Te(0,0,0),this.blendAlpha=0,this.depthFunc=Hr,this.depthTest=!0,this.depthWrite=!0,this.stencilWriteMask=255,this.stencilFunc=gv,this.stencilRef=0,this.stencilFuncMask=255,this.stencilFail=vr,this.stencilZFail=vr,this.stencilZPass=vr,this.stencilWrite=!1,this.clippingPlanes=null,this.clipIntersection=!1,this.clipShadows=!1,this.shadowSide=null,this.colorWrite=!0,this.precision=null,this.polygonOffset=!1,this.polygonOffsetFactor=0,this.polygonOffsetUnits=0,this.dithering=!1,this.alphaToCoverage=!1,this.premultipliedAlpha=!1,this.forceSinglePass=!1,this.allowOverride=!0,this.visible=!0,this.toneMapped=!0,this.userData={},this.version=0,this._alphaTest=0}get alphaTest(){return this._alphaTest}set alphaTest(t){this._alphaTest>0!=t>0&&this.version++,this._alphaTest=t}onBeforeRender(){}onBeforeCompile(){}customProgramCacheKey(){return this.onBeforeCompile.toString()}setValues(t){if(t!==void 0)for(const n in t){const a=t[n];if(a===void 0){console.warn(`THREE.Material: parameter '${n}' has value of undefined.`);continue}const o=this[n];if(o===void 0){console.warn(`THREE.Material: '${n}' is not a property of THREE.${this.type}.`);continue}o&&o.isColor?o.set(a):o&&o.isVector3&&a&&a.isVector3?o.copy(a):this[n]=a}}toJSON(t){const n=t===void 0||typeof t=="string";n&&(t={textures:{},images:{}});const a={metadata:{version:4.7,type:"Material",generator:"Material.toJSON"}};a.uuid=this.uuid,a.type=this.type,this.name!==""&&(a.name=this.name),this.color&&this.color.isColor&&(a.color=this.color.getHex()),this.roughness!==void 0&&(a.roughness=this.roughness),this.metalness!==void 0&&(a.metalness=this.metalness),this.sheen!==void 0&&(a.sheen=this.sheen),this.sheenColor&&this.sheenColor.isColor&&(a.sheenColor=this.sheenColor.getHex()),this.sheenRoughness!==void 0&&(a.sheenRoughness=this.sheenRoughness),this.emissive&&this.emissive.isColor&&(a.emissive=this.emissive.getHex()),this.emissiveIntensity!==void 0&&this.emissiveIntensity!==1&&(a.emissiveIntensity=this.emissiveIntensity),this.specular&&this.specular.isColor&&(a.specular=this.specular.getHex()),this.specularIntensity!==void 0&&(a.specularIntensity=this.specularIntensity),this.specularColor&&this.specularColor.isColor&&(a.specularColor=this.specularColor.getHex()),this.shininess!==void 0&&(a.shininess=this.shininess),this.clearcoat!==void 0&&(a.clearcoat=this.clearcoat),this.clearcoatRoughness!==void 0&&(a.clearcoatRoughness=this.clearcoatRoughness),this.clearcoatMap&&this.clearcoatMap.isTexture&&(a.clearcoatMap=this.clearcoatMap.toJSON(t).uuid),this.clearcoatRoughnessMap&&this.clearcoatRoughnessMap.isTexture&&(a.clearcoatRoughnessMap=this.clearcoatRoughnessMap.toJSON(t).uuid),this.clearcoatNormalMap&&this.clearcoatNormalMap.isTexture&&(a.clearcoatNormalMap=this.clearcoatNormalMap.toJSON(t).uuid,a.clearcoatNormalScale=this.clearcoatNormalScale.toArray()),this.dispersion!==void 0&&(a.dispersion=this.dispersion),this.iridescence!==void 0&&(a.iridescence=this.iridescence),this.iridescenceIOR!==void 0&&(a.iridescenceIOR=this.iridescenceIOR),this.iridescenceThicknessRange!==void 0&&(a.iridescenceThicknessRange=this.iridescenceThicknessRange),this.iridescenceMap&&this.iridescenceMap.isTexture&&(a.iridescenceMap=this.iridescenceMap.toJSON(t).uuid),this.iridescenceThicknessMap&&this.iridescenceThicknessMap.isTexture&&(a.iridescenceThicknessMap=this.iridescenceThicknessMap.toJSON(t).uuid),this.anisotropy!==void 0&&(a.anisotropy=this.anisotropy),this.anisotropyRotation!==void 0&&(a.anisotropyRotation=this.anisotropyRotation),this.anisotropyMap&&this.anisotropyMap.isTexture&&(a.anisotropyMap=this.anisotropyMap.toJSON(t).uuid),this.map&&this.map.isTexture&&(a.map=this.map.toJSON(t).uuid),this.matcap&&this.matcap.isTexture&&(a.matcap=this.matcap.toJSON(t).uuid),this.alphaMap&&this.alphaMap.isTexture&&(a.alphaMap=this.alphaMap.toJSON(t).uuid),this.lightMap&&this.lightMap.isTexture&&(a.lightMap=this.lightMap.toJSON(t).uuid,a.lightMapIntensity=this.lightMapIntensity),this.aoMap&&this.aoMap.isTexture&&(a.aoMap=this.aoMap.toJSON(t).uuid,a.aoMapIntensity=this.aoMapIntensity),this.bumpMap&&this.bumpMap.isTexture&&(a.bumpMap=this.bumpMap.toJSON(t).uuid,a.bumpScale=this.bumpScale),this.normalMap&&this.normalMap.isTexture&&(a.normalMap=this.normalMap.toJSON(t).uuid,a.normalMapType=this.normalMapType,a.normalScale=this.normalScale.toArray()),this.displacementMap&&this.displacementMap.isTexture&&(a.displacementMap=this.displacementMap.toJSON(t).uuid,a.displacementScale=this.displacementScale,a.displacementBias=this.displacementBias),this.roughnessMap&&this.roughnessMap.isTexture&&(a.roughnessMap=this.roughnessMap.toJSON(t).uuid),this.metalnessMap&&this.metalnessMap.isTexture&&(a.metalnessMap=this.metalnessMap.toJSON(t).uuid),this.emissiveMap&&this.emissiveMap.isTexture&&(a.emissiveMap=this.emissiveMap.toJSON(t).uuid),this.specularMap&&this.specularMap.isTexture&&(a.specularMap=this.specularMap.toJSON(t).uuid),this.specularIntensityMap&&this.specularIntensityMap.isTexture&&(a.specularIntensityMap=this.specularIntensityMap.toJSON(t).uuid),this.specularColorMap&&this.specularColorMap.isTexture&&(a.specularColorMap=this.specularColorMap.toJSON(t).uuid),this.envMap&&this.envMap.isTexture&&(a.envMap=this.envMap.toJSON(t).uuid,this.combine!==void 0&&(a.combine=this.combine)),this.envMapRotation!==void 0&&(a.envMapRotation=this.envMapRotation.toArray()),this.envMapIntensity!==void 0&&(a.envMapIntensity=this.envMapIntensity),this.reflectivity!==void 0&&(a.reflectivity=this.reflectivity),this.refractionRatio!==void 0&&(a.refractionRatio=this.refractionRatio),this.gradientMap&&this.gradientMap.isTexture&&(a.gradientMap=this.gradientMap.toJSON(t).uuid),this.transmission!==void 0&&(a.transmission=this.transmission),this.transmissionMap&&this.transmissionMap.isTexture&&(a.transmissionMap=this.transmissionMap.toJSON(t).uuid),this.thickness!==void 0&&(a.thickness=this.thickness),this.thicknessMap&&this.thicknessMap.isTexture&&(a.thicknessMap=this.thicknessMap.toJSON(t).uuid),this.attenuationDistance!==void 0&&this.attenuationDistance!==1/0&&(a.attenuationDistance=this.attenuationDistance),this.attenuationColor!==void 0&&(a.attenuationColor=this.attenuationColor.getHex()),this.size!==void 0&&(a.size=this.size),this.shadowSide!==null&&(a.shadowSide=this.shadowSide),this.sizeAttenuation!==void 0&&(a.sizeAttenuation=this.sizeAttenuation),this.blending!==zr&&(a.blending=this.blending),this.side!==es&&(a.side=this.side),this.vertexColors===!0&&(a.vertexColors=!0),this.opacity<1&&(a.opacity=this.opacity),this.transparent===!0&&(a.transparent=!0),this.blendSrc!==cd&&(a.blendSrc=this.blendSrc),this.blendDst!==ud&&(a.blendDst=this.blendDst),this.blendEquation!==ws&&(a.blendEquation=this.blendEquation),this.blendSrcAlpha!==null&&(a.blendSrcAlpha=this.blendSrcAlpha),this.blendDstAlpha!==null&&(a.blendDstAlpha=this.blendDstAlpha),this.blendEquationAlpha!==null&&(a.blendEquationAlpha=this.blendEquationAlpha),this.blendColor&&this.blendColor.isColor&&(a.blendColor=this.blendColor.getHex()),this.blendAlpha!==0&&(a.blendAlpha=this.blendAlpha),this.depthFunc!==Hr&&(a.depthFunc=this.depthFunc),this.depthTest===!1&&(a.depthTest=this.depthTest),this.depthWrite===!1&&(a.depthWrite=this.depthWrite),this.colorWrite===!1&&(a.colorWrite=this.colorWrite),this.stencilWriteMask!==255&&(a.stencilWriteMask=this.stencilWriteMask),this.stencilFunc!==gv&&(a.stencilFunc=this.stencilFunc),this.stencilRef!==0&&(a.stencilRef=this.stencilRef),this.stencilFuncMask!==255&&(a.stencilFuncMask=this.stencilFuncMask),this.stencilFail!==vr&&(a.stencilFail=this.stencilFail),this.stencilZFail!==vr&&(a.stencilZFail=this.stencilZFail),this.stencilZPass!==vr&&(a.stencilZPass=this.stencilZPass),this.stencilWrite===!0&&(a.stencilWrite=this.stencilWrite),this.rotation!==void 0&&this.rotation!==0&&(a.rotation=this.rotation),this.polygonOffset===!0&&(a.polygonOffset=!0),this.polygonOffsetFactor!==0&&(a.polygonOffsetFactor=this.polygonOffsetFactor),this.polygonOffsetUnits!==0&&(a.polygonOffsetUnits=this.polygonOffsetUnits),this.linewidth!==void 0&&this.linewidth!==1&&(a.linewidth=this.linewidth),this.dashSize!==void 0&&(a.dashSize=this.dashSize),this.gapSize!==void 0&&(a.gapSize=this.gapSize),this.scale!==void 0&&(a.scale=this.scale),this.dithering===!0&&(a.dithering=!0),this.alphaTest>0&&(a.alphaTest=this.alphaTest),this.alphaHash===!0&&(a.alphaHash=!0),this.alphaToCoverage===!0&&(a.alphaToCoverage=!0),this.premultipliedAlpha===!0&&(a.premultipliedAlpha=!0),this.forceSinglePass===!0&&(a.forceSinglePass=!0),this.wireframe===!0&&(a.wireframe=!0),this.wireframeLinewidth>1&&(a.wireframeLinewidth=this.wireframeLinewidth),this.wireframeLinecap!=="round"&&(a.wireframeLinecap=this.wireframeLinecap),this.wireframeLinejoin!=="round"&&(a.wireframeLinejoin=this.wireframeLinejoin),this.flatShading===!0&&(a.flatShading=!0),this.visible===!1&&(a.visible=!1),this.toneMapped===!1&&(a.toneMapped=!1),this.fog===!1&&(a.fog=!1),Object.keys(this.userData).length>0&&(a.userData=this.userData);function o(c){const u=[];for(const h in c){const m=c[h];delete m.metadata,u.push(m)}return u}if(n){const c=o(t.textures),u=o(t.images);c.length>0&&(a.textures=c),u.length>0&&(a.images=u)}return a}clone(){return new this.constructor().copy(this)}copy(t){this.name=t.name,this.blending=t.blending,this.side=t.side,this.vertexColors=t.vertexColors,this.opacity=t.opacity,this.transparent=t.transparent,this.blendSrc=t.blendSrc,this.blendDst=t.blendDst,this.blendEquation=t.blendEquation,this.blendSrcAlpha=t.blendSrcAlpha,this.blendDstAlpha=t.blendDstAlpha,this.blendEquationAlpha=t.blendEquationAlpha,this.blendColor.copy(t.blendColor),this.blendAlpha=t.blendAlpha,this.depthFunc=t.depthFunc,this.depthTest=t.depthTest,this.depthWrite=t.depthWrite,this.stencilWriteMask=t.stencilWriteMask,this.stencilFunc=t.stencilFunc,this.stencilRef=t.stencilRef,this.stencilFuncMask=t.stencilFuncMask,this.stencilFail=t.stencilFail,this.stencilZFail=t.stencilZFail,this.stencilZPass=t.stencilZPass,this.stencilWrite=t.stencilWrite;const n=t.clippingPlanes;let a=null;if(n!==null){const o=n.length;a=new Array(o);for(let c=0;c!==o;++c)a[c]=n[c].clone()}return this.clippingPlanes=a,this.clipIntersection=t.clipIntersection,this.clipShadows=t.clipShadows,this.shadowSide=t.shadowSide,this.colorWrite=t.colorWrite,this.precision=t.precision,this.polygonOffset=t.polygonOffset,this.polygonOffsetFactor=t.polygonOffsetFactor,this.polygonOffsetUnits=t.polygonOffsetUnits,this.dithering=t.dithering,this.alphaTest=t.alphaTest,this.alphaHash=t.alphaHash,this.alphaToCoverage=t.alphaToCoverage,this.premultipliedAlpha=t.premultipliedAlpha,this.forceSinglePass=t.forceSinglePass,this.visible=t.visible,this.toneMapped=t.toneMapped,this.userData=JSON.parse(JSON.stringify(t.userData)),this}dispose(){this.dispatchEvent({type:"dispose"})}set needsUpdate(t){t===!0&&this.version++}}class sl extends hl{constructor(t){super(),this.isMeshBasicMaterial=!0,this.type="MeshBasicMaterial",this.color=new Te(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Qi,this.combine=op,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.fog=t.fog,this}}const dn=new tt,Uc=new Se;let GM=0;class mi{constructor(t,n,a=!1){if(Array.isArray(t))throw new TypeError("THREE.BufferAttribute: array should be a Typed Array.");this.isBufferAttribute=!0,Object.defineProperty(this,"id",{value:GM++}),this.name="",this.array=t,this.itemSize=n,this.count=t!==void 0?t.length/n:0,this.normalized=a,this.usage=vv,this.updateRanges=[],this.gpuType=Yi,this.version=0}onUploadCallback(){}set needsUpdate(t){t===!0&&this.version++}setUsage(t){return this.usage=t,this}addUpdateRange(t,n){this.updateRanges.push({start:t,count:n})}clearUpdateRanges(){this.updateRanges.length=0}copy(t){return this.name=t.name,this.array=new t.array.constructor(t.array),this.itemSize=t.itemSize,this.count=t.count,this.normalized=t.normalized,this.usage=t.usage,this.gpuType=t.gpuType,this}copyAt(t,n,a){t*=this.itemSize,a*=n.itemSize;for(let o=0,c=this.itemSize;o<c;o++)this.array[t+o]=n.array[a+o];return this}copyArray(t){return this.array.set(t),this}applyMatrix3(t){if(this.itemSize===2)for(let n=0,a=this.count;n<a;n++)Uc.fromBufferAttribute(this,n),Uc.applyMatrix3(t),this.setXY(n,Uc.x,Uc.y);else if(this.itemSize===3)for(let n=0,a=this.count;n<a;n++)dn.fromBufferAttribute(this,n),dn.applyMatrix3(t),this.setXYZ(n,dn.x,dn.y,dn.z);return this}applyMatrix4(t){for(let n=0,a=this.count;n<a;n++)dn.fromBufferAttribute(this,n),dn.applyMatrix4(t),this.setXYZ(n,dn.x,dn.y,dn.z);return this}applyNormalMatrix(t){for(let n=0,a=this.count;n<a;n++)dn.fromBufferAttribute(this,n),dn.applyNormalMatrix(t),this.setXYZ(n,dn.x,dn.y,dn.z);return this}transformDirection(t){for(let n=0,a=this.count;n<a;n++)dn.fromBufferAttribute(this,n),dn.transformDirection(t),this.setXYZ(n,dn.x,dn.y,dn.z);return this}set(t,n=0){return this.array.set(t,n),this}getComponent(t,n){let a=this.array[t*this.itemSize+n];return this.normalized&&(a=jo(a,this.array)),a}setComponent(t,n,a){return this.normalized&&(a=ti(a,this.array)),this.array[t*this.itemSize+n]=a,this}getX(t){let n=this.array[t*this.itemSize];return this.normalized&&(n=jo(n,this.array)),n}setX(t,n){return this.normalized&&(n=ti(n,this.array)),this.array[t*this.itemSize]=n,this}getY(t){let n=this.array[t*this.itemSize+1];return this.normalized&&(n=jo(n,this.array)),n}setY(t,n){return this.normalized&&(n=ti(n,this.array)),this.array[t*this.itemSize+1]=n,this}getZ(t){let n=this.array[t*this.itemSize+2];return this.normalized&&(n=jo(n,this.array)),n}setZ(t,n){return this.normalized&&(n=ti(n,this.array)),this.array[t*this.itemSize+2]=n,this}getW(t){let n=this.array[t*this.itemSize+3];return this.normalized&&(n=jo(n,this.array)),n}setW(t,n){return this.normalized&&(n=ti(n,this.array)),this.array[t*this.itemSize+3]=n,this}setXY(t,n,a){return t*=this.itemSize,this.normalized&&(n=ti(n,this.array),a=ti(a,this.array)),this.array[t+0]=n,this.array[t+1]=a,this}setXYZ(t,n,a,o){return t*=this.itemSize,this.normalized&&(n=ti(n,this.array),a=ti(a,this.array),o=ti(o,this.array)),this.array[t+0]=n,this.array[t+1]=a,this.array[t+2]=o,this}setXYZW(t,n,a,o,c){return t*=this.itemSize,this.normalized&&(n=ti(n,this.array),a=ti(a,this.array),o=ti(o,this.array),c=ti(c,this.array)),this.array[t+0]=n,this.array[t+1]=a,this.array[t+2]=o,this.array[t+3]=c,this}onUpload(t){return this.onUploadCallback=t,this}clone(){return new this.constructor(this.array,this.itemSize).copy(this)}toJSON(){const t={itemSize:this.itemSize,type:this.array.constructor.name,array:Array.from(this.array),normalized:this.normalized};return this.name!==""&&(t.name=this.name),this.usage!==vv&&(t.usage=this.usage),t}}class X_ extends mi{constructor(t,n,a){super(new Uint16Array(t),n,a)}}class j_ extends mi{constructor(t,n,a){super(new Uint32Array(t),n,a)}}class kn extends mi{constructor(t,n,a){super(new Float32Array(t),n,a)}}let VM=0;const Ei=new qe,kh=new Ln,Rr=new tt,fi=new Ps,Zo=new Ps,Rn=new tt;class Ii extends Wr{constructor(){super(),this.isBufferGeometry=!0,Object.defineProperty(this,"id",{value:VM++}),this.uuid=cl(),this.name="",this.type="BufferGeometry",this.index=null,this.indirect=null,this.attributes={},this.morphAttributes={},this.morphTargetsRelative=!1,this.groups=[],this.boundingBox=null,this.boundingSphere=null,this.drawRange={start:0,count:1/0},this.userData={}}getIndex(){return this.index}setIndex(t){return Array.isArray(t)?this.index=new(H_(t)?j_:X_)(t,1):this.index=t,this}setIndirect(t){return this.indirect=t,this}getIndirect(){return this.indirect}getAttribute(t){return this.attributes[t]}setAttribute(t,n){return this.attributes[t]=n,this}deleteAttribute(t){return delete this.attributes[t],this}hasAttribute(t){return this.attributes[t]!==void 0}addGroup(t,n,a=0){this.groups.push({start:t,count:n,materialIndex:a})}clearGroups(){this.groups=[]}setDrawRange(t,n){this.drawRange.start=t,this.drawRange.count=n}applyMatrix4(t){const n=this.attributes.position;n!==void 0&&(n.applyMatrix4(t),n.needsUpdate=!0);const a=this.attributes.normal;if(a!==void 0){const c=new ue().getNormalMatrix(t);a.applyNormalMatrix(c),a.needsUpdate=!0}const o=this.attributes.tangent;return o!==void 0&&(o.transformDirection(t),o.needsUpdate=!0),this.boundingBox!==null&&this.computeBoundingBox(),this.boundingSphere!==null&&this.computeBoundingSphere(),this}applyQuaternion(t){return Ei.makeRotationFromQuaternion(t),this.applyMatrix4(Ei),this}rotateX(t){return Ei.makeRotationX(t),this.applyMatrix4(Ei),this}rotateY(t){return Ei.makeRotationY(t),this.applyMatrix4(Ei),this}rotateZ(t){return Ei.makeRotationZ(t),this.applyMatrix4(Ei),this}translate(t,n,a){return Ei.makeTranslation(t,n,a),this.applyMatrix4(Ei),this}scale(t,n,a){return Ei.makeScale(t,n,a),this.applyMatrix4(Ei),this}lookAt(t){return kh.lookAt(t),kh.updateMatrix(),this.applyMatrix4(kh.matrix),this}center(){return this.computeBoundingBox(),this.boundingBox.getCenter(Rr).negate(),this.translate(Rr.x,Rr.y,Rr.z),this}setFromPoints(t){const n=this.getAttribute("position");if(n===void 0){const a=[];for(let o=0,c=t.length;o<c;o++){const u=t[o];a.push(u.x,u.y,u.z||0)}this.setAttribute("position",new kn(a,3))}else{const a=Math.min(t.length,n.count);for(let o=0;o<a;o++){const c=t[o];n.setXYZ(o,c.x,c.y,c.z||0)}t.length>n.count&&console.warn("THREE.BufferGeometry: Buffer size too small for points data. Use .dispose() and create a new geometry."),n.needsUpdate=!0}return this}computeBoundingBox(){this.boundingBox===null&&(this.boundingBox=new Ps);const t=this.attributes.position,n=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingBox(): GLBufferAttribute requires a manual bounding box.",this),this.boundingBox.set(new tt(-1/0,-1/0,-1/0),new tt(1/0,1/0,1/0));return}if(t!==void 0){if(this.boundingBox.setFromBufferAttribute(t),n)for(let a=0,o=n.length;a<o;a++){const c=n[a];fi.setFromBufferAttribute(c),this.morphTargetsRelative?(Rn.addVectors(this.boundingBox.min,fi.min),this.boundingBox.expandByPoint(Rn),Rn.addVectors(this.boundingBox.max,fi.max),this.boundingBox.expandByPoint(Rn)):(this.boundingBox.expandByPoint(fi.min),this.boundingBox.expandByPoint(fi.max))}}else this.boundingBox.makeEmpty();(isNaN(this.boundingBox.min.x)||isNaN(this.boundingBox.min.y)||isNaN(this.boundingBox.min.z))&&console.error('THREE.BufferGeometry.computeBoundingBox(): Computed min/max have NaN values. The "position" attribute is likely to have NaN values.',this)}computeBoundingSphere(){this.boundingSphere===null&&(this.boundingSphere=new fl);const t=this.attributes.position,n=this.morphAttributes.position;if(t&&t.isGLBufferAttribute){console.error("THREE.BufferGeometry.computeBoundingSphere(): GLBufferAttribute requires a manual bounding sphere.",this),this.boundingSphere.set(new tt,1/0);return}if(t){const a=this.boundingSphere.center;if(fi.setFromBufferAttribute(t),n)for(let c=0,u=n.length;c<u;c++){const h=n[c];Zo.setFromBufferAttribute(h),this.morphTargetsRelative?(Rn.addVectors(fi.min,Zo.min),fi.expandByPoint(Rn),Rn.addVectors(fi.max,Zo.max),fi.expandByPoint(Rn)):(fi.expandByPoint(Zo.min),fi.expandByPoint(Zo.max))}fi.getCenter(a);let o=0;for(let c=0,u=t.count;c<u;c++)Rn.fromBufferAttribute(t,c),o=Math.max(o,a.distanceToSquared(Rn));if(n)for(let c=0,u=n.length;c<u;c++){const h=n[c],m=this.morphTargetsRelative;for(let p=0,g=h.count;p<g;p++)Rn.fromBufferAttribute(h,p),m&&(Rr.fromBufferAttribute(t,p),Rn.add(Rr)),o=Math.max(o,a.distanceToSquared(Rn))}this.boundingSphere.radius=Math.sqrt(o),isNaN(this.boundingSphere.radius)&&console.error('THREE.BufferGeometry.computeBoundingSphere(): Computed radius is NaN. The "position" attribute is likely to have NaN values.',this)}}computeTangents(){const t=this.index,n=this.attributes;if(t===null||n.position===void 0||n.normal===void 0||n.uv===void 0){console.error("THREE.BufferGeometry: .computeTangents() failed. Missing required attributes (index, position, normal or uv)");return}const a=n.position,o=n.normal,c=n.uv;this.hasAttribute("tangent")===!1&&this.setAttribute("tangent",new mi(new Float32Array(4*a.count),4));const u=this.getAttribute("tangent"),h=[],m=[];for(let k=0;k<a.count;k++)h[k]=new tt,m[k]=new tt;const p=new tt,g=new tt,v=new tt,_=new Se,y=new Se,b=new Se,A=new tt,S=new tt;function x(k,C,N){p.fromBufferAttribute(a,k),g.fromBufferAttribute(a,C),v.fromBufferAttribute(a,N),_.fromBufferAttribute(c,k),y.fromBufferAttribute(c,C),b.fromBufferAttribute(c,N),g.sub(p),v.sub(p),y.sub(_),b.sub(_);const B=1/(y.x*b.y-b.x*y.y);isFinite(B)&&(A.copy(g).multiplyScalar(b.y).addScaledVector(v,-y.y).multiplyScalar(B),S.copy(v).multiplyScalar(y.x).addScaledVector(g,-b.x).multiplyScalar(B),h[k].add(A),h[C].add(A),h[N].add(A),m[k].add(S),m[C].add(S),m[N].add(S))}let M=this.groups;M.length===0&&(M=[{start:0,count:t.count}]);for(let k=0,C=M.length;k<C;++k){const N=M[k],B=N.start,et=N.count;for(let ct=B,ft=B+et;ct<ft;ct+=3)x(t.getX(ct+0),t.getX(ct+1),t.getX(ct+2))}const D=new tt,T=new tt,L=new tt,F=new tt;function I(k){L.fromBufferAttribute(o,k),F.copy(L);const C=h[k];D.copy(C),D.sub(L.multiplyScalar(L.dot(C))).normalize(),T.crossVectors(F,C);const B=T.dot(m[k])<0?-1:1;u.setXYZW(k,D.x,D.y,D.z,B)}for(let k=0,C=M.length;k<C;++k){const N=M[k],B=N.start,et=N.count;for(let ct=B,ft=B+et;ct<ft;ct+=3)I(t.getX(ct+0)),I(t.getX(ct+1)),I(t.getX(ct+2))}}computeVertexNormals(){const t=this.index,n=this.getAttribute("position");if(n!==void 0){let a=this.getAttribute("normal");if(a===void 0)a=new mi(new Float32Array(n.count*3),3),this.setAttribute("normal",a);else for(let _=0,y=a.count;_<y;_++)a.setXYZ(_,0,0,0);const o=new tt,c=new tt,u=new tt,h=new tt,m=new tt,p=new tt,g=new tt,v=new tt;if(t)for(let _=0,y=t.count;_<y;_+=3){const b=t.getX(_+0),A=t.getX(_+1),S=t.getX(_+2);o.fromBufferAttribute(n,b),c.fromBufferAttribute(n,A),u.fromBufferAttribute(n,S),g.subVectors(u,c),v.subVectors(o,c),g.cross(v),h.fromBufferAttribute(a,b),m.fromBufferAttribute(a,A),p.fromBufferAttribute(a,S),h.add(g),m.add(g),p.add(g),a.setXYZ(b,h.x,h.y,h.z),a.setXYZ(A,m.x,m.y,m.z),a.setXYZ(S,p.x,p.y,p.z)}else for(let _=0,y=n.count;_<y;_+=3)o.fromBufferAttribute(n,_+0),c.fromBufferAttribute(n,_+1),u.fromBufferAttribute(n,_+2),g.subVectors(u,c),v.subVectors(o,c),g.cross(v),a.setXYZ(_+0,g.x,g.y,g.z),a.setXYZ(_+1,g.x,g.y,g.z),a.setXYZ(_+2,g.x,g.y,g.z);this.normalizeNormals(),a.needsUpdate=!0}}normalizeNormals(){const t=this.attributes.normal;for(let n=0,a=t.count;n<a;n++)Rn.fromBufferAttribute(t,n),Rn.normalize(),t.setXYZ(n,Rn.x,Rn.y,Rn.z)}toNonIndexed(){function t(h,m){const p=h.array,g=h.itemSize,v=h.normalized,_=new p.constructor(m.length*g);let y=0,b=0;for(let A=0,S=m.length;A<S;A++){h.isInterleavedBufferAttribute?y=m[A]*h.data.stride+h.offset:y=m[A]*g;for(let x=0;x<g;x++)_[b++]=p[y++]}return new mi(_,g,v)}if(this.index===null)return console.warn("THREE.BufferGeometry.toNonIndexed(): BufferGeometry is already non-indexed."),this;const n=new Ii,a=this.index.array,o=this.attributes;for(const h in o){const m=o[h],p=t(m,a);n.setAttribute(h,p)}const c=this.morphAttributes;for(const h in c){const m=[],p=c[h];for(let g=0,v=p.length;g<v;g++){const _=p[g],y=t(_,a);m.push(y)}n.morphAttributes[h]=m}n.morphTargetsRelative=this.morphTargetsRelative;const u=this.groups;for(let h=0,m=u.length;h<m;h++){const p=u[h];n.addGroup(p.start,p.count,p.materialIndex)}return n}toJSON(){const t={metadata:{version:4.7,type:"BufferGeometry",generator:"BufferGeometry.toJSON"}};if(t.uuid=this.uuid,t.type=this.type,this.name!==""&&(t.name=this.name),Object.keys(this.userData).length>0&&(t.userData=this.userData),this.parameters!==void 0){const m=this.parameters;for(const p in m)m[p]!==void 0&&(t[p]=m[p]);return t}t.data={attributes:{}};const n=this.index;n!==null&&(t.data.index={type:n.array.constructor.name,array:Array.prototype.slice.call(n.array)});const a=this.attributes;for(const m in a){const p=a[m];t.data.attributes[m]=p.toJSON(t.data)}const o={};let c=!1;for(const m in this.morphAttributes){const p=this.morphAttributes[m],g=[];for(let v=0,_=p.length;v<_;v++){const y=p[v];g.push(y.toJSON(t.data))}g.length>0&&(o[m]=g,c=!0)}c&&(t.data.morphAttributes=o,t.data.morphTargetsRelative=this.morphTargetsRelative);const u=this.groups;u.length>0&&(t.data.groups=JSON.parse(JSON.stringify(u)));const h=this.boundingSphere;return h!==null&&(t.data.boundingSphere=h.toJSON()),t}clone(){return new this.constructor().copy(this)}copy(t){this.index=null,this.attributes={},this.morphAttributes={},this.groups=[],this.boundingBox=null,this.boundingSphere=null;const n={};this.name=t.name;const a=t.index;a!==null&&this.setIndex(a.clone());const o=t.attributes;for(const p in o){const g=o[p];this.setAttribute(p,g.clone(n))}const c=t.morphAttributes;for(const p in c){const g=[],v=c[p];for(let _=0,y=v.length;_<y;_++)g.push(v[_].clone(n));this.morphAttributes[p]=g}this.morphTargetsRelative=t.morphTargetsRelative;const u=t.groups;for(let p=0,g=u.length;p<g;p++){const v=u[p];this.addGroup(v.start,v.count,v.materialIndex)}const h=t.boundingBox;h!==null&&(this.boundingBox=h.clone());const m=t.boundingSphere;return m!==null&&(this.boundingSphere=m.clone()),this.drawRange.start=t.drawRange.start,this.drawRange.count=t.drawRange.count,this.userData=t.userData,this}dispose(){this.dispatchEvent({type:"dispose"})}}const Uv=new qe,Es=new G_,Nc=new fl,Nv=new tt,Lc=new tt,Oc=new tt,Pc=new tt,Gh=new tt,zc=new tt,Lv=new tt,Bc=new tt;class yn extends Ln{constructor(t=new Ii,n=new sl){super(),this.isMesh=!0,this.type="Mesh",this.geometry=t,this.material=n,this.morphTargetDictionary=void 0,this.morphTargetInfluences=void 0,this.count=1,this.updateMorphTargets()}copy(t,n){return super.copy(t,n),t.morphTargetInfluences!==void 0&&(this.morphTargetInfluences=t.morphTargetInfluences.slice()),t.morphTargetDictionary!==void 0&&(this.morphTargetDictionary=Object.assign({},t.morphTargetDictionary)),this.material=Array.isArray(t.material)?t.material.slice():t.material,this.geometry=t.geometry,this}updateMorphTargets(){const n=this.geometry.morphAttributes,a=Object.keys(n);if(a.length>0){const o=n[a[0]];if(o!==void 0){this.morphTargetInfluences=[],this.morphTargetDictionary={};for(let c=0,u=o.length;c<u;c++){const h=o[c].name||String(c);this.morphTargetInfluences.push(0),this.morphTargetDictionary[h]=c}}}}getVertexPosition(t,n){const a=this.geometry,o=a.attributes.position,c=a.morphAttributes.position,u=a.morphTargetsRelative;n.fromBufferAttribute(o,t);const h=this.morphTargetInfluences;if(c&&h){zc.set(0,0,0);for(let m=0,p=c.length;m<p;m++){const g=h[m],v=c[m];g!==0&&(Gh.fromBufferAttribute(v,t),u?zc.addScaledVector(Gh,g):zc.addScaledVector(Gh.sub(n),g))}n.add(zc)}return n}raycast(t,n){const a=this.geometry,o=this.material,c=this.matrixWorld;o!==void 0&&(a.boundingSphere===null&&a.computeBoundingSphere(),Nc.copy(a.boundingSphere),Nc.applyMatrix4(c),Es.copy(t.ray).recast(t.near),!(Nc.containsPoint(Es.origin)===!1&&(Es.intersectSphere(Nc,Nv)===null||Es.origin.distanceToSquared(Nv)>(t.far-t.near)**2))&&(Uv.copy(c).invert(),Es.copy(t.ray).applyMatrix4(Uv),!(a.boundingBox!==null&&Es.intersectsBox(a.boundingBox)===!1)&&this._computeIntersections(t,n,Es)))}_computeIntersections(t,n,a){let o;const c=this.geometry,u=this.material,h=c.index,m=c.attributes.position,p=c.attributes.uv,g=c.attributes.uv1,v=c.attributes.normal,_=c.groups,y=c.drawRange;if(h!==null)if(Array.isArray(u))for(let b=0,A=_.length;b<A;b++){const S=_[b],x=u[S.materialIndex],M=Math.max(S.start,y.start),D=Math.min(h.count,Math.min(S.start+S.count,y.start+y.count));for(let T=M,L=D;T<L;T+=3){const F=h.getX(T),I=h.getX(T+1),k=h.getX(T+2);o=Ic(this,x,t,a,p,g,v,F,I,k),o&&(o.faceIndex=Math.floor(T/3),o.face.materialIndex=S.materialIndex,n.push(o))}}else{const b=Math.max(0,y.start),A=Math.min(h.count,y.start+y.count);for(let S=b,x=A;S<x;S+=3){const M=h.getX(S),D=h.getX(S+1),T=h.getX(S+2);o=Ic(this,u,t,a,p,g,v,M,D,T),o&&(o.faceIndex=Math.floor(S/3),n.push(o))}}else if(m!==void 0)if(Array.isArray(u))for(let b=0,A=_.length;b<A;b++){const S=_[b],x=u[S.materialIndex],M=Math.max(S.start,y.start),D=Math.min(m.count,Math.min(S.start+S.count,y.start+y.count));for(let T=M,L=D;T<L;T+=3){const F=T,I=T+1,k=T+2;o=Ic(this,x,t,a,p,g,v,F,I,k),o&&(o.faceIndex=Math.floor(T/3),o.face.materialIndex=S.materialIndex,n.push(o))}}else{const b=Math.max(0,y.start),A=Math.min(m.count,y.start+y.count);for(let S=b,x=A;S<x;S+=3){const M=S,D=S+1,T=S+2;o=Ic(this,u,t,a,p,g,v,M,D,T),o&&(o.faceIndex=Math.floor(S/3),n.push(o))}}}}function XM(r,t,n,a,o,c,u,h){let m;if(t.side===ni?m=a.intersectTriangle(u,c,o,!0,h):m=a.intersectTriangle(o,c,u,t.side===es,h),m===null)return null;Bc.copy(h),Bc.applyMatrix4(r.matrixWorld);const p=n.ray.origin.distanceTo(Bc);return p<n.near||p>n.far?null:{distance:p,point:Bc.clone(),object:r}}function Ic(r,t,n,a,o,c,u,h,m,p){r.getVertexPosition(h,Lc),r.getVertexPosition(m,Oc),r.getVertexPosition(p,Pc);const g=XM(r,t,n,a,Lc,Oc,Pc,Lv);if(g){const v=new tt;Pi.getBarycoord(Lv,Lc,Oc,Pc,v),o&&(g.uv=Pi.getInterpolatedAttribute(o,h,m,p,v,new Se)),c&&(g.uv1=Pi.getInterpolatedAttribute(c,h,m,p,v,new Se)),u&&(g.normal=Pi.getInterpolatedAttribute(u,h,m,p,v,new tt),g.normal.dot(a.direction)>0&&g.normal.multiplyScalar(-1));const _={a:h,b:m,c:p,normal:new tt,materialIndex:0};Pi.getNormal(Lc,Oc,Pc,_.normal),g.face=_,g.barycoord=v}return g}class qr extends Ii{constructor(t=1,n=1,a=1,o=1,c=1,u=1){super(),this.type="BoxGeometry",this.parameters={width:t,height:n,depth:a,widthSegments:o,heightSegments:c,depthSegments:u};const h=this;o=Math.floor(o),c=Math.floor(c),u=Math.floor(u);const m=[],p=[],g=[],v=[];let _=0,y=0;b("z","y","x",-1,-1,a,n,t,u,c,0),b("z","y","x",1,-1,a,n,-t,u,c,1),b("x","z","y",1,1,t,a,n,o,u,2),b("x","z","y",1,-1,t,a,-n,o,u,3),b("x","y","z",1,-1,t,n,a,o,c,4),b("x","y","z",-1,-1,t,n,-a,o,c,5),this.setIndex(m),this.setAttribute("position",new kn(p,3)),this.setAttribute("normal",new kn(g,3)),this.setAttribute("uv",new kn(v,2));function b(A,S,x,M,D,T,L,F,I,k,C){const N=T/I,B=L/k,et=T/2,ct=L/2,ft=F/2,ht=I+1,H=k+1;let K=0,Y=0;const St=new tt;for(let P=0;P<H;P++){const nt=P*B-ct;for(let yt=0;yt<ht;yt++){const Mt=yt*N-et;St[A]=Mt*M,St[S]=nt*D,St[x]=ft,p.push(St.x,St.y,St.z),St[A]=0,St[S]=0,St[x]=F>0?1:-1,g.push(St.x,St.y,St.z),v.push(yt/I),v.push(1-P/k),K+=1}}for(let P=0;P<k;P++)for(let nt=0;nt<I;nt++){const yt=_+nt+ht*P,Mt=_+nt+ht*(P+1),Dt=_+(nt+1)+ht*(P+1),st=_+(nt+1)+ht*P;m.push(yt,Mt,st),m.push(Mt,Dt,st),Y+=6}h.addGroup(y,Y,C),y+=Y,_+=K}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new qr(t.width,t.height,t.depth,t.widthSegments,t.heightSegments,t.depthSegments)}}function Xr(r){const t={};for(const n in r){t[n]={};for(const a in r[n]){const o=r[n][a];o&&(o.isColor||o.isMatrix3||o.isMatrix4||o.isVector2||o.isVector3||o.isVector4||o.isTexture||o.isQuaternion)?o.isRenderTargetTexture?(console.warn("UniformsUtils: Textures of render targets cannot be cloned via cloneUniforms() or mergeUniforms()."),t[n][a]=null):t[n][a]=o.clone():Array.isArray(o)?t[n][a]=o.slice():t[n][a]=o}}return t}function Wn(r){const t={};for(let n=0;n<r.length;n++){const a=Xr(r[n]);for(const o in a)t[o]=a[o]}return t}function jM(r){const t=[];for(let n=0;n<r.length;n++)t.push(r[n].clone());return t}function W_(r){const t=r.getRenderTarget();return t===null?r.outputColorSpace:t.isXRRenderTarget===!0?t.texture.colorSpace:De.workingColorSpace}const WM={clone:Xr,merge:Wn};var qM=`void main() {
	gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`,YM=`void main() {
	gl_FragColor = vec4( 1.0, 0.0, 0.0, 1.0 );
}`;class is extends hl{constructor(t){super(),this.isShaderMaterial=!0,this.type="ShaderMaterial",this.defines={},this.uniforms={},this.uniformsGroups=[],this.vertexShader=qM,this.fragmentShader=YM,this.linewidth=1,this.wireframe=!1,this.wireframeLinewidth=1,this.fog=!1,this.lights=!1,this.clipping=!1,this.forceSinglePass=!0,this.extensions={clipCullDistance:!1,multiDraw:!1},this.defaultAttributeValues={color:[1,1,1],uv:[0,0],uv1:[0,0]},this.index0AttributeName=void 0,this.uniformsNeedUpdate=!1,this.glslVersion=null,t!==void 0&&this.setValues(t)}copy(t){return super.copy(t),this.fragmentShader=t.fragmentShader,this.vertexShader=t.vertexShader,this.uniforms=Xr(t.uniforms),this.uniformsGroups=jM(t.uniformsGroups),this.defines=Object.assign({},t.defines),this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.fog=t.fog,this.lights=t.lights,this.clipping=t.clipping,this.extensions=Object.assign({},t.extensions),this.glslVersion=t.glslVersion,this}toJSON(t){const n=super.toJSON(t);n.glslVersion=this.glslVersion,n.uniforms={};for(const o in this.uniforms){const u=this.uniforms[o].value;u&&u.isTexture?n.uniforms[o]={type:"t",value:u.toJSON(t).uuid}:u&&u.isColor?n.uniforms[o]={type:"c",value:u.getHex()}:u&&u.isVector2?n.uniforms[o]={type:"v2",value:u.toArray()}:u&&u.isVector3?n.uniforms[o]={type:"v3",value:u.toArray()}:u&&u.isVector4?n.uniforms[o]={type:"v4",value:u.toArray()}:u&&u.isMatrix3?n.uniforms[o]={type:"m3",value:u.toArray()}:u&&u.isMatrix4?n.uniforms[o]={type:"m4",value:u.toArray()}:n.uniforms[o]={value:u}}Object.keys(this.defines).length>0&&(n.defines=this.defines),n.vertexShader=this.vertexShader,n.fragmentShader=this.fragmentShader,n.lights=this.lights,n.clipping=this.clipping;const a={};for(const o in this.extensions)this.extensions[o]===!0&&(a[o]=!0);return Object.keys(a).length>0&&(n.extensions=a),n}}class q_ extends Ln{constructor(){super(),this.isCamera=!0,this.type="Camera",this.matrixWorldInverse=new qe,this.projectionMatrix=new qe,this.projectionMatrixInverse=new qe,this.coordinateSystem=Zi,this._reversedDepth=!1}get reversedDepth(){return this._reversedDepth}copy(t,n){return super.copy(t,n),this.matrixWorldInverse.copy(t.matrixWorldInverse),this.projectionMatrix.copy(t.projectionMatrix),this.projectionMatrixInverse.copy(t.projectionMatrixInverse),this.coordinateSystem=t.coordinateSystem,this}getWorldDirection(t){return super.getWorldDirection(t).negate()}updateMatrixWorld(t){super.updateMatrixWorld(t),this.matrixWorldInverse.copy(this.matrixWorld).invert()}updateWorldMatrix(t,n){super.updateWorldMatrix(t,n),this.matrixWorldInverse.copy(this.matrixWorld).invert()}clone(){return new this.constructor().copy(this)}}const Za=new tt,Ov=new Se,Pv=new Se;class bi extends q_{constructor(t=50,n=1,a=.1,o=2e3){super(),this.isPerspectiveCamera=!0,this.type="PerspectiveCamera",this.fov=t,this.zoom=1,this.near=a,this.far=o,this.focus=10,this.aspect=n,this.view=null,this.filmGauge=35,this.filmOffset=0,this.updateProjectionMatrix()}copy(t,n){return super.copy(t,n),this.fov=t.fov,this.zoom=t.zoom,this.near=t.near,this.far=t.far,this.focus=t.focus,this.aspect=t.aspect,this.view=t.view===null?null:Object.assign({},t.view),this.filmGauge=t.filmGauge,this.filmOffset=t.filmOffset,this}setFocalLength(t){const n=.5*this.getFilmHeight()/t;this.fov=Yd*2*Math.atan(n),this.updateProjectionMatrix()}getFocalLength(){const t=Math.tan(Sh*.5*this.fov);return .5*this.getFilmHeight()/t}getEffectiveFOV(){return Yd*2*Math.atan(Math.tan(Sh*.5*this.fov)/this.zoom)}getFilmWidth(){return this.filmGauge*Math.min(this.aspect,1)}getFilmHeight(){return this.filmGauge/Math.max(this.aspect,1)}getViewBounds(t,n,a){Za.set(-1,-1,.5).applyMatrix4(this.projectionMatrixInverse),n.set(Za.x,Za.y).multiplyScalar(-t/Za.z),Za.set(1,1,.5).applyMatrix4(this.projectionMatrixInverse),a.set(Za.x,Za.y).multiplyScalar(-t/Za.z)}getViewSize(t,n){return this.getViewBounds(t,Ov,Pv),n.subVectors(Pv,Ov)}setViewOffset(t,n,a,o,c,u){this.aspect=t/n,this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=n,this.view.offsetX=a,this.view.offsetY=o,this.view.width=c,this.view.height=u,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const t=this.near;let n=t*Math.tan(Sh*.5*this.fov)/this.zoom,a=2*n,o=this.aspect*a,c=-.5*o;const u=this.view;if(this.view!==null&&this.view.enabled){const m=u.fullWidth,p=u.fullHeight;c+=u.offsetX*o/m,n-=u.offsetY*a/p,o*=u.width/m,a*=u.height/p}const h=this.filmOffset;h!==0&&(c+=t*h/this.getFilmWidth()),this.projectionMatrix.makePerspective(c,c+o,n,n-a,t,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){const n=super.toJSON(t);return n.object.fov=this.fov,n.object.zoom=this.zoom,n.object.near=this.near,n.object.far=this.far,n.object.focus=this.focus,n.object.aspect=this.aspect,this.view!==null&&(n.object.view=Object.assign({},this.view)),n.object.filmGauge=this.filmGauge,n.object.filmOffset=this.filmOffset,n}}const wr=-90,Cr=1;class ZM extends Ln{constructor(t,n,a){super(),this.type="CubeCamera",this.renderTarget=a,this.coordinateSystem=null,this.activeMipmapLevel=0;const o=new bi(wr,Cr,t,n);o.layers=this.layers,this.add(o);const c=new bi(wr,Cr,t,n);c.layers=this.layers,this.add(c);const u=new bi(wr,Cr,t,n);u.layers=this.layers,this.add(u);const h=new bi(wr,Cr,t,n);h.layers=this.layers,this.add(h);const m=new bi(wr,Cr,t,n);m.layers=this.layers,this.add(m);const p=new bi(wr,Cr,t,n);p.layers=this.layers,this.add(p)}updateCoordinateSystem(){const t=this.coordinateSystem,n=this.children.concat(),[a,o,c,u,h,m]=n;for(const p of n)this.remove(p);if(t===Zi)a.up.set(0,1,0),a.lookAt(1,0,0),o.up.set(0,1,0),o.lookAt(-1,0,0),c.up.set(0,0,-1),c.lookAt(0,1,0),u.up.set(0,0,1),u.lookAt(0,-1,0),h.up.set(0,1,0),h.lookAt(0,0,1),m.up.set(0,1,0),m.lookAt(0,0,-1);else if(t===eu)a.up.set(0,-1,0),a.lookAt(-1,0,0),o.up.set(0,-1,0),o.lookAt(1,0,0),c.up.set(0,0,1),c.lookAt(0,1,0),u.up.set(0,0,-1),u.lookAt(0,-1,0),h.up.set(0,-1,0),h.lookAt(0,0,1),m.up.set(0,-1,0),m.lookAt(0,0,-1);else throw new Error("THREE.CubeCamera.updateCoordinateSystem(): Invalid coordinate system: "+t);for(const p of n)this.add(p),p.updateMatrixWorld()}update(t,n){this.parent===null&&this.updateMatrixWorld();const{renderTarget:a,activeMipmapLevel:o}=this;this.coordinateSystem!==t.coordinateSystem&&(this.coordinateSystem=t.coordinateSystem,this.updateCoordinateSystem());const[c,u,h,m,p,g]=this.children,v=t.getRenderTarget(),_=t.getActiveCubeFace(),y=t.getActiveMipmapLevel(),b=t.xr.enabled;t.xr.enabled=!1;const A=a.texture.generateMipmaps;a.texture.generateMipmaps=!1,t.setRenderTarget(a,0,o),t.render(n,c),t.setRenderTarget(a,1,o),t.render(n,u),t.setRenderTarget(a,2,o),t.render(n,h),t.setRenderTarget(a,3,o),t.render(n,m),t.setRenderTarget(a,4,o),t.render(n,p),a.texture.generateMipmaps=A,t.setRenderTarget(a,5,o),t.render(n,g),t.setRenderTarget(v,_,y),t.xr.enabled=b,a.texture.needsPMREMUpdate=!0}}class Y_ extends Hn{constructor(t=[],n=kr,a,o,c,u,h,m,p,g){super(t,n,a,o,c,u,h,m,p,g),this.isCubeTexture=!0,this.flipY=!1}get images(){return this.image}set images(t){this.image=t}}class KM extends ns{constructor(t=1,n={}){super(t,t,n),this.isWebGLCubeRenderTarget=!0;const a={width:t,height:t,depth:1},o=[a,a,a,a,a,a];this.texture=new Y_(o),this._setTextureOptions(n),this.texture.isRenderTargetTexture=!0}fromEquirectangularTexture(t,n){this.texture.type=n.type,this.texture.colorSpace=n.colorSpace,this.texture.generateMipmaps=n.generateMipmaps,this.texture.minFilter=n.minFilter,this.texture.magFilter=n.magFilter;const a={uniforms:{tEquirect:{value:null}},vertexShader:`

				varying vec3 vWorldDirection;

				vec3 transformDirection( in vec3 dir, in mat4 matrix ) {

					return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );

				}

				void main() {

					vWorldDirection = transformDirection( position, modelMatrix );

					#include <begin_vertex>
					#include <project_vertex>

				}
			`,fragmentShader:`

				uniform sampler2D tEquirect;

				varying vec3 vWorldDirection;

				#include <common>

				void main() {

					vec3 direction = normalize( vWorldDirection );

					vec2 sampleUV = equirectUv( direction );

					gl_FragColor = texture2D( tEquirect, sampleUV );

				}
			`},o=new qr(5,5,5),c=new is({name:"CubemapFromEquirect",uniforms:Xr(a.uniforms),vertexShader:a.vertexShader,fragmentShader:a.fragmentShader,side:ni,blending:Ja});c.uniforms.tEquirect.value=n;const u=new yn(o,c),h=n.minFilter;return n.minFilter===Us&&(n.minFilter=zi),new ZM(1,10,this).update(t,u),n.minFilter=h,u.geometry.dispose(),u.material.dispose(),this}clear(t,n=!0,a=!0,o=!0){const c=t.getRenderTarget();for(let u=0;u<6;u++)t.setRenderTarget(this,u),t.clear(n,a,o);t.setRenderTarget(c)}}class Fc extends Ln{constructor(){super(),this.isGroup=!0,this.type="Group"}}const QM={type:"move"};class Vh{constructor(){this._targetRay=null,this._grip=null,this._hand=null}getHandSpace(){return this._hand===null&&(this._hand=new Fc,this._hand.matrixAutoUpdate=!1,this._hand.visible=!1,this._hand.joints={},this._hand.inputState={pinching:!1}),this._hand}getTargetRaySpace(){return this._targetRay===null&&(this._targetRay=new Fc,this._targetRay.matrixAutoUpdate=!1,this._targetRay.visible=!1,this._targetRay.hasLinearVelocity=!1,this._targetRay.linearVelocity=new tt,this._targetRay.hasAngularVelocity=!1,this._targetRay.angularVelocity=new tt),this._targetRay}getGripSpace(){return this._grip===null&&(this._grip=new Fc,this._grip.matrixAutoUpdate=!1,this._grip.visible=!1,this._grip.hasLinearVelocity=!1,this._grip.linearVelocity=new tt,this._grip.hasAngularVelocity=!1,this._grip.angularVelocity=new tt),this._grip}dispatchEvent(t){return this._targetRay!==null&&this._targetRay.dispatchEvent(t),this._grip!==null&&this._grip.dispatchEvent(t),this._hand!==null&&this._hand.dispatchEvent(t),this}connect(t){if(t&&t.hand){const n=this._hand;if(n)for(const a of t.hand.values())this._getHandJoint(n,a)}return this.dispatchEvent({type:"connected",data:t}),this}disconnect(t){return this.dispatchEvent({type:"disconnected",data:t}),this._targetRay!==null&&(this._targetRay.visible=!1),this._grip!==null&&(this._grip.visible=!1),this._hand!==null&&(this._hand.visible=!1),this}update(t,n,a){let o=null,c=null,u=null;const h=this._targetRay,m=this._grip,p=this._hand;if(t&&n.session.visibilityState!=="visible-blurred"){if(p&&t.hand){u=!0;for(const A of t.hand.values()){const S=n.getJointPose(A,a),x=this._getHandJoint(p,A);S!==null&&(x.matrix.fromArray(S.transform.matrix),x.matrix.decompose(x.position,x.rotation,x.scale),x.matrixWorldNeedsUpdate=!0,x.jointRadius=S.radius),x.visible=S!==null}const g=p.joints["index-finger-tip"],v=p.joints["thumb-tip"],_=g.position.distanceTo(v.position),y=.02,b=.005;p.inputState.pinching&&_>y+b?(p.inputState.pinching=!1,this.dispatchEvent({type:"pinchend",handedness:t.handedness,target:this})):!p.inputState.pinching&&_<=y-b&&(p.inputState.pinching=!0,this.dispatchEvent({type:"pinchstart",handedness:t.handedness,target:this}))}else m!==null&&t.gripSpace&&(c=n.getPose(t.gripSpace,a),c!==null&&(m.matrix.fromArray(c.transform.matrix),m.matrix.decompose(m.position,m.rotation,m.scale),m.matrixWorldNeedsUpdate=!0,c.linearVelocity?(m.hasLinearVelocity=!0,m.linearVelocity.copy(c.linearVelocity)):m.hasLinearVelocity=!1,c.angularVelocity?(m.hasAngularVelocity=!0,m.angularVelocity.copy(c.angularVelocity)):m.hasAngularVelocity=!1));h!==null&&(o=n.getPose(t.targetRaySpace,a),o===null&&c!==null&&(o=c),o!==null&&(h.matrix.fromArray(o.transform.matrix),h.matrix.decompose(h.position,h.rotation,h.scale),h.matrixWorldNeedsUpdate=!0,o.linearVelocity?(h.hasLinearVelocity=!0,h.linearVelocity.copy(o.linearVelocity)):h.hasLinearVelocity=!1,o.angularVelocity?(h.hasAngularVelocity=!0,h.angularVelocity.copy(o.angularVelocity)):h.hasAngularVelocity=!1,this.dispatchEvent(QM)))}return h!==null&&(h.visible=o!==null),m!==null&&(m.visible=c!==null),p!==null&&(p.visible=u!==null),this}_getHandJoint(t,n){if(t.joints[n.jointName]===void 0){const a=new Fc;a.matrixAutoUpdate=!1,a.visible=!1,t.joints[n.jointName]=a,t.add(a)}return t.joints[n.jointName]}}class zv extends Ln{constructor(){super(),this.isScene=!0,this.type="Scene",this.background=null,this.environment=null,this.fog=null,this.backgroundBlurriness=0,this.backgroundIntensity=1,this.backgroundRotation=new Qi,this.environmentIntensity=1,this.environmentRotation=new Qi,this.overrideMaterial=null,typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}copy(t,n){return super.copy(t,n),t.background!==null&&(this.background=t.background.clone()),t.environment!==null&&(this.environment=t.environment.clone()),t.fog!==null&&(this.fog=t.fog.clone()),this.backgroundBlurriness=t.backgroundBlurriness,this.backgroundIntensity=t.backgroundIntensity,this.backgroundRotation.copy(t.backgroundRotation),this.environmentIntensity=t.environmentIntensity,this.environmentRotation.copy(t.environmentRotation),t.overrideMaterial!==null&&(this.overrideMaterial=t.overrideMaterial.clone()),this.matrixAutoUpdate=t.matrixAutoUpdate,this}toJSON(t){const n=super.toJSON(t);return this.fog!==null&&(n.object.fog=this.fog.toJSON()),this.backgroundBlurriness>0&&(n.object.backgroundBlurriness=this.backgroundBlurriness),this.backgroundIntensity!==1&&(n.object.backgroundIntensity=this.backgroundIntensity),n.object.backgroundRotation=this.backgroundRotation.toArray(),this.environmentIntensity!==1&&(n.object.environmentIntensity=this.environmentIntensity),n.object.environmentRotation=this.environmentRotation.toArray(),n}}class Z_ extends Hn{constructor(t=null,n=1,a=1,o,c,u,h,m,p=pi,g=pi,v,_){super(null,u,h,m,p,g,o,c,v,_),this.isDataTexture=!0,this.image={data:t,width:n,height:a},this.generateMipmaps=!1,this.flipY=!1,this.unpackAlignment=1}}class Bv extends mi{constructor(t,n,a,o=1){super(t,n,a),this.isInstancedBufferAttribute=!0,this.meshPerAttribute=o}copy(t){return super.copy(t),this.meshPerAttribute=t.meshPerAttribute,this}toJSON(){const t=super.toJSON();return t.meshPerAttribute=this.meshPerAttribute,t.isInstancedBufferAttribute=!0,t}}const Dr=new qe,Iv=new qe,Hc=[],Fv=new Ps,JM=new qe,Ko=new yn,Qo=new fl;class $M extends yn{constructor(t,n,a){super(t,n),this.isInstancedMesh=!0,this.instanceMatrix=new Bv(new Float32Array(a*16),16),this.instanceColor=null,this.morphTexture=null,this.count=a,this.boundingBox=null,this.boundingSphere=null;for(let o=0;o<a;o++)this.setMatrixAt(o,JM)}computeBoundingBox(){const t=this.geometry,n=this.count;this.boundingBox===null&&(this.boundingBox=new Ps),t.boundingBox===null&&t.computeBoundingBox(),this.boundingBox.makeEmpty();for(let a=0;a<n;a++)this.getMatrixAt(a,Dr),Fv.copy(t.boundingBox).applyMatrix4(Dr),this.boundingBox.union(Fv)}computeBoundingSphere(){const t=this.geometry,n=this.count;this.boundingSphere===null&&(this.boundingSphere=new fl),t.boundingSphere===null&&t.computeBoundingSphere(),this.boundingSphere.makeEmpty();for(let a=0;a<n;a++)this.getMatrixAt(a,Dr),Qo.copy(t.boundingSphere).applyMatrix4(Dr),this.boundingSphere.union(Qo)}copy(t,n){return super.copy(t,n),this.instanceMatrix.copy(t.instanceMatrix),t.morphTexture!==null&&(this.morphTexture=t.morphTexture.clone()),t.instanceColor!==null&&(this.instanceColor=t.instanceColor.clone()),this.count=t.count,t.boundingBox!==null&&(this.boundingBox=t.boundingBox.clone()),t.boundingSphere!==null&&(this.boundingSphere=t.boundingSphere.clone()),this}getColorAt(t,n){n.fromArray(this.instanceColor.array,t*3)}getMatrixAt(t,n){n.fromArray(this.instanceMatrix.array,t*16)}getMorphAt(t,n){const a=n.morphTargetInfluences,o=this.morphTexture.source.data.data,c=a.length+1,u=t*c+1;for(let h=0;h<a.length;h++)a[h]=o[u+h]}raycast(t,n){const a=this.matrixWorld,o=this.count;if(Ko.geometry=this.geometry,Ko.material=this.material,Ko.material!==void 0&&(this.boundingSphere===null&&this.computeBoundingSphere(),Qo.copy(this.boundingSphere),Qo.applyMatrix4(a),t.ray.intersectsSphere(Qo)!==!1))for(let c=0;c<o;c++){this.getMatrixAt(c,Dr),Iv.multiplyMatrices(a,Dr),Ko.matrixWorld=Iv,Ko.raycast(t,Hc);for(let u=0,h=Hc.length;u<h;u++){const m=Hc[u];m.instanceId=c,m.object=this,n.push(m)}Hc.length=0}}setColorAt(t,n){this.instanceColor===null&&(this.instanceColor=new Bv(new Float32Array(this.instanceMatrix.count*3).fill(1),3)),n.toArray(this.instanceColor.array,t*3)}setMatrixAt(t,n){n.toArray(this.instanceMatrix.array,t*16)}setMorphAt(t,n){const a=n.morphTargetInfluences,o=a.length+1;this.morphTexture===null&&(this.morphTexture=new Z_(new Float32Array(o*this.count),o,this.count,lu,Yi));const c=this.morphTexture.source.data.data;let u=0;for(let p=0;p<a.length;p++)u+=a[p];const h=this.geometry.morphTargetsRelative?1:1-u,m=o*t;c[m]=h,c.set(a,m+1)}updateMorphTargets(){}dispose(){this.dispatchEvent({type:"dispose"}),this.morphTexture!==null&&(this.morphTexture.dispose(),this.morphTexture=null)}}const Xh=new tt,tE=new tt,eE=new ue;class Ka{constructor(t=new tt(1,0,0),n=0){this.isPlane=!0,this.normal=t,this.constant=n}set(t,n){return this.normal.copy(t),this.constant=n,this}setComponents(t,n,a,o){return this.normal.set(t,n,a),this.constant=o,this}setFromNormalAndCoplanarPoint(t,n){return this.normal.copy(t),this.constant=-n.dot(this.normal),this}setFromCoplanarPoints(t,n,a){const o=Xh.subVectors(a,n).cross(tE.subVectors(t,n)).normalize();return this.setFromNormalAndCoplanarPoint(o,t),this}copy(t){return this.normal.copy(t.normal),this.constant=t.constant,this}normalize(){const t=1/this.normal.length();return this.normal.multiplyScalar(t),this.constant*=t,this}negate(){return this.constant*=-1,this.normal.negate(),this}distanceToPoint(t){return this.normal.dot(t)+this.constant}distanceToSphere(t){return this.distanceToPoint(t.center)-t.radius}projectPoint(t,n){return n.copy(t).addScaledVector(this.normal,-this.distanceToPoint(t))}intersectLine(t,n){const a=t.delta(Xh),o=this.normal.dot(a);if(o===0)return this.distanceToPoint(t.start)===0?n.copy(t.start):null;const c=-(t.start.dot(this.normal)+this.constant)/o;return c<0||c>1?null:n.copy(t.start).addScaledVector(a,c)}intersectsLine(t){const n=this.distanceToPoint(t.start),a=this.distanceToPoint(t.end);return n<0&&a>0||a<0&&n>0}intersectsBox(t){return t.intersectsPlane(this)}intersectsSphere(t){return t.intersectsPlane(this)}coplanarPoint(t){return t.copy(this.normal).multiplyScalar(-this.constant)}applyMatrix4(t,n){const a=n||eE.getNormalMatrix(t),o=this.coplanarPoint(Xh).applyMatrix4(t),c=this.normal.applyMatrix3(a).normalize();return this.constant=-o.dot(c),this}translate(t){return this.constant-=t.dot(this.normal),this}equals(t){return t.normal.equals(this.normal)&&t.constant===this.constant}clone(){return new this.constructor().copy(this)}}const bs=new fl,nE=new Se(.5,.5),kc=new tt;class gp{constructor(t=new Ka,n=new Ka,a=new Ka,o=new Ka,c=new Ka,u=new Ka){this.planes=[t,n,a,o,c,u]}set(t,n,a,o,c,u){const h=this.planes;return h[0].copy(t),h[1].copy(n),h[2].copy(a),h[3].copy(o),h[4].copy(c),h[5].copy(u),this}copy(t){const n=this.planes;for(let a=0;a<6;a++)n[a].copy(t.planes[a]);return this}setFromProjectionMatrix(t,n=Zi,a=!1){const o=this.planes,c=t.elements,u=c[0],h=c[1],m=c[2],p=c[3],g=c[4],v=c[5],_=c[6],y=c[7],b=c[8],A=c[9],S=c[10],x=c[11],M=c[12],D=c[13],T=c[14],L=c[15];if(o[0].setComponents(p-u,y-g,x-b,L-M).normalize(),o[1].setComponents(p+u,y+g,x+b,L+M).normalize(),o[2].setComponents(p+h,y+v,x+A,L+D).normalize(),o[3].setComponents(p-h,y-v,x-A,L-D).normalize(),a)o[4].setComponents(m,_,S,T).normalize(),o[5].setComponents(p-m,y-_,x-S,L-T).normalize();else if(o[4].setComponents(p-m,y-_,x-S,L-T).normalize(),n===Zi)o[5].setComponents(p+m,y+_,x+S,L+T).normalize();else if(n===eu)o[5].setComponents(m,_,S,T).normalize();else throw new Error("THREE.Frustum.setFromProjectionMatrix(): Invalid coordinate system: "+n);return this}intersectsObject(t){if(t.boundingSphere!==void 0)t.boundingSphere===null&&t.computeBoundingSphere(),bs.copy(t.boundingSphere).applyMatrix4(t.matrixWorld);else{const n=t.geometry;n.boundingSphere===null&&n.computeBoundingSphere(),bs.copy(n.boundingSphere).applyMatrix4(t.matrixWorld)}return this.intersectsSphere(bs)}intersectsSprite(t){bs.center.set(0,0,0);const n=nE.distanceTo(t.center);return bs.radius=.7071067811865476+n,bs.applyMatrix4(t.matrixWorld),this.intersectsSphere(bs)}intersectsSphere(t){const n=this.planes,a=t.center,o=-t.radius;for(let c=0;c<6;c++)if(n[c].distanceToPoint(a)<o)return!1;return!0}intersectsBox(t){const n=this.planes;for(let a=0;a<6;a++){const o=n[a];if(kc.x=o.normal.x>0?t.max.x:t.min.x,kc.y=o.normal.y>0?t.max.y:t.min.y,kc.z=o.normal.z>0?t.max.z:t.min.z,o.distanceToPoint(kc)<0)return!1}return!0}containsPoint(t){const n=this.planes;for(let a=0;a<6;a++)if(n[a].distanceToPoint(t)<0)return!1;return!0}clone(){return new this.constructor().copy(this)}}class K_ extends Hn{constructor(t,n,a,o,c,u,h,m,p){super(t,n,a,o,c,u,h,m,p),this.isCanvasTexture=!0,this.needsUpdate=!0}}class Q_ extends Hn{constructor(t,n,a=Ls,o,c,u,h=pi,m=pi,p,g=il,v=1){if(g!==il&&g!==al)throw new Error("DepthTexture format must be either THREE.DepthFormat or THREE.DepthStencilFormat");const _={width:t,height:n,depth:v};super(_,o,c,u,h,m,g,a,p),this.isDepthTexture=!0,this.flipY=!1,this.generateMipmaps=!1,this.compareFunction=null}copy(t){return super.copy(t),this.source=new pp(Object.assign({},t.image)),this.compareFunction=t.compareFunction,this}toJSON(t){const n=super.toJSON(t);return this.compareFunction!==null&&(n.compareFunction=this.compareFunction),n}}class vp extends Ii{constructor(t=1,n=1,a=1,o=32,c=1,u=!1,h=0,m=Math.PI*2){super(),this.type="CylinderGeometry",this.parameters={radiusTop:t,radiusBottom:n,height:a,radialSegments:o,heightSegments:c,openEnded:u,thetaStart:h,thetaLength:m};const p=this;o=Math.floor(o),c=Math.floor(c);const g=[],v=[],_=[],y=[];let b=0;const A=[],S=a/2;let x=0;M(),u===!1&&(t>0&&D(!0),n>0&&D(!1)),this.setIndex(g),this.setAttribute("position",new kn(v,3)),this.setAttribute("normal",new kn(_,3)),this.setAttribute("uv",new kn(y,2));function M(){const T=new tt,L=new tt;let F=0;const I=(n-t)/a;for(let k=0;k<=c;k++){const C=[],N=k/c,B=N*(n-t)+t;for(let et=0;et<=o;et++){const ct=et/o,ft=ct*m+h,ht=Math.sin(ft),H=Math.cos(ft);L.x=B*ht,L.y=-N*a+S,L.z=B*H,v.push(L.x,L.y,L.z),T.set(ht,I,H).normalize(),_.push(T.x,T.y,T.z),y.push(ct,1-N),C.push(b++)}A.push(C)}for(let k=0;k<o;k++)for(let C=0;C<c;C++){const N=A[C][k],B=A[C+1][k],et=A[C+1][k+1],ct=A[C][k+1];(t>0||C!==0)&&(g.push(N,B,ct),F+=3),(n>0||C!==c-1)&&(g.push(B,et,ct),F+=3)}p.addGroup(x,F,0),x+=F}function D(T){const L=b,F=new Se,I=new tt;let k=0;const C=T===!0?t:n,N=T===!0?1:-1;for(let et=1;et<=o;et++)v.push(0,S*N,0),_.push(0,N,0),y.push(.5,.5),b++;const B=b;for(let et=0;et<=o;et++){const ft=et/o*m+h,ht=Math.cos(ft),H=Math.sin(ft);I.x=C*H,I.y=S*N,I.z=C*ht,v.push(I.x,I.y,I.z),_.push(0,N,0),F.x=ht*.5+.5,F.y=H*.5*N+.5,y.push(F.x,F.y),b++}for(let et=0;et<o;et++){const ct=L+et,ft=B+et;T===!0?g.push(ft,ft+1,ct):g.push(ft+1,ft,ct),k+=3}p.addGroup(x,k,T===!0?1:2),x+=k}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new vp(t.radiusTop,t.radiusBottom,t.height,t.radialSegments,t.heightSegments,t.openEnded,t.thetaStart,t.thetaLength)}}class cu extends Ii{constructor(t=[],n=[],a=1,o=0){super(),this.type="PolyhedronGeometry",this.parameters={vertices:t,indices:n,radius:a,detail:o};const c=[],u=[];h(o),p(a),g(),this.setAttribute("position",new kn(c,3)),this.setAttribute("normal",new kn(c.slice(),3)),this.setAttribute("uv",new kn(u,2)),o===0?this.computeVertexNormals():this.normalizeNormals();function h(M){const D=new tt,T=new tt,L=new tt;for(let F=0;F<n.length;F+=3)y(n[F+0],D),y(n[F+1],T),y(n[F+2],L),m(D,T,L,M)}function m(M,D,T,L){const F=L+1,I=[];for(let k=0;k<=F;k++){I[k]=[];const C=M.clone().lerp(T,k/F),N=D.clone().lerp(T,k/F),B=F-k;for(let et=0;et<=B;et++)et===0&&k===F?I[k][et]=C:I[k][et]=C.clone().lerp(N,et/B)}for(let k=0;k<F;k++)for(let C=0;C<2*(F-k)-1;C++){const N=Math.floor(C/2);C%2===0?(_(I[k][N+1]),_(I[k+1][N]),_(I[k][N])):(_(I[k][N+1]),_(I[k+1][N+1]),_(I[k+1][N]))}}function p(M){const D=new tt;for(let T=0;T<c.length;T+=3)D.x=c[T+0],D.y=c[T+1],D.z=c[T+2],D.normalize().multiplyScalar(M),c[T+0]=D.x,c[T+1]=D.y,c[T+2]=D.z}function g(){const M=new tt;for(let D=0;D<c.length;D+=3){M.x=c[D+0],M.y=c[D+1],M.z=c[D+2];const T=S(M)/2/Math.PI+.5,L=x(M)/Math.PI+.5;u.push(T,1-L)}b(),v()}function v(){for(let M=0;M<u.length;M+=6){const D=u[M+0],T=u[M+2],L=u[M+4],F=Math.max(D,T,L),I=Math.min(D,T,L);F>.9&&I<.1&&(D<.2&&(u[M+0]+=1),T<.2&&(u[M+2]+=1),L<.2&&(u[M+4]+=1))}}function _(M){c.push(M.x,M.y,M.z)}function y(M,D){const T=M*3;D.x=t[T+0],D.y=t[T+1],D.z=t[T+2]}function b(){const M=new tt,D=new tt,T=new tt,L=new tt,F=new Se,I=new Se,k=new Se;for(let C=0,N=0;C<c.length;C+=9,N+=6){M.set(c[C+0],c[C+1],c[C+2]),D.set(c[C+3],c[C+4],c[C+5]),T.set(c[C+6],c[C+7],c[C+8]),F.set(u[N+0],u[N+1]),I.set(u[N+2],u[N+3]),k.set(u[N+4],u[N+5]),L.copy(M).add(D).add(T).divideScalar(3);const B=S(L);A(F,N+0,M,B),A(I,N+2,D,B),A(k,N+4,T,B)}}function A(M,D,T,L){L<0&&M.x===1&&(u[D]=M.x-1),T.x===0&&T.z===0&&(u[D]=L/2/Math.PI+.5)}function S(M){return Math.atan2(M.z,-M.x)}function x(M){return Math.atan2(-M.y,Math.sqrt(M.x*M.x+M.z*M.z))}}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new cu(t.vertices,t.indices,t.radius,t.details)}}class _p extends cu{constructor(t=1,n=0){const a=(1+Math.sqrt(5))/2,o=1/a,c=[-1,-1,-1,-1,-1,1,-1,1,-1,-1,1,1,1,-1,-1,1,-1,1,1,1,-1,1,1,1,0,-o,-a,0,-o,a,0,o,-a,0,o,a,-o,-a,0,-o,a,0,o,-a,0,o,a,0,-a,0,-o,a,0,-o,-a,0,o,a,0,o],u=[3,11,7,3,7,15,3,15,13,7,19,17,7,17,6,7,6,15,17,4,8,17,8,10,17,10,6,8,0,16,8,16,2,8,2,10,0,12,1,0,1,18,0,18,16,6,10,2,6,2,13,6,13,15,2,16,18,2,18,3,2,3,13,18,1,9,18,9,11,18,11,3,4,14,12,4,12,0,4,0,8,11,9,5,11,5,19,11,19,7,19,5,14,19,14,4,19,4,17,1,12,14,1,14,5,1,5,9];super(c,u,t,n),this.type="DodecahedronGeometry",this.parameters={radius:t,detail:n}}static fromJSON(t){return new _p(t.radius,t.detail)}}class xp extends cu{constructor(t=1,n=0){const a=[1,0,0,-1,0,0,0,1,0,0,-1,0,0,0,1,0,0,-1],o=[0,2,4,0,4,3,0,3,5,0,5,2,1,2,5,1,5,3,1,3,4,1,4,2];super(a,o,t,n),this.type="OctahedronGeometry",this.parameters={radius:t,detail:n}}static fromJSON(t){return new xp(t.radius,t.detail)}}class Os extends Ii{constructor(t=1,n=1,a=1,o=1){super(),this.type="PlaneGeometry",this.parameters={width:t,height:n,widthSegments:a,heightSegments:o};const c=t/2,u=n/2,h=Math.floor(a),m=Math.floor(o),p=h+1,g=m+1,v=t/h,_=n/m,y=[],b=[],A=[],S=[];for(let x=0;x<g;x++){const M=x*_-u;for(let D=0;D<p;D++){const T=D*v-c;b.push(T,-M,0),A.push(0,0,1),S.push(D/h),S.push(1-x/m)}}for(let x=0;x<m;x++)for(let M=0;M<h;M++){const D=M+p*x,T=M+p*(x+1),L=M+1+p*(x+1),F=M+1+p*x;y.push(D,T,F),y.push(T,L,F)}this.setIndex(y),this.setAttribute("position",new kn(b,3)),this.setAttribute("normal",new kn(A,3)),this.setAttribute("uv",new kn(S,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new Os(t.width,t.height,t.widthSegments,t.heightSegments)}}class yp extends Ii{constructor(t=1,n=.4,a=12,o=48,c=Math.PI*2){super(),this.type="TorusGeometry",this.parameters={radius:t,tube:n,radialSegments:a,tubularSegments:o,arc:c},a=Math.floor(a),o=Math.floor(o);const u=[],h=[],m=[],p=[],g=new tt,v=new tt,_=new tt;for(let y=0;y<=a;y++)for(let b=0;b<=o;b++){const A=b/o*c,S=y/a*Math.PI*2;v.x=(t+n*Math.cos(S))*Math.cos(A),v.y=(t+n*Math.cos(S))*Math.sin(A),v.z=n*Math.sin(S),h.push(v.x,v.y,v.z),g.x=t*Math.cos(A),g.y=t*Math.sin(A),_.subVectors(v,g).normalize(),m.push(_.x,_.y,_.z),p.push(b/o),p.push(y/a)}for(let y=1;y<=a;y++)for(let b=1;b<=o;b++){const A=(o+1)*y+b-1,S=(o+1)*(y-1)+b-1,x=(o+1)*(y-1)+b,M=(o+1)*y+b;u.push(A,S,M),u.push(S,x,M)}this.setIndex(u),this.setAttribute("position",new kn(h,3)),this.setAttribute("normal",new kn(m,3)),this.setAttribute("uv",new kn(p,2))}copy(t){return super.copy(t),this.parameters=Object.assign({},t.parameters),this}static fromJSON(t){return new yp(t.radius,t.tube,t.radialSegments,t.tubularSegments,t.arc)}}class Sp extends hl{constructor(t){super(),this.isMeshLambertMaterial=!0,this.type="MeshLambertMaterial",this.color=new Te(16777215),this.map=null,this.lightMap=null,this.lightMapIntensity=1,this.aoMap=null,this.aoMapIntensity=1,this.emissive=new Te(0),this.emissiveIntensity=1,this.emissiveMap=null,this.bumpMap=null,this.bumpScale=1,this.normalMap=null,this.normalMapType=I_,this.normalScale=new Se(1,1),this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.specularMap=null,this.alphaMap=null,this.envMap=null,this.envMapRotation=new Qi,this.combine=op,this.reflectivity=1,this.refractionRatio=.98,this.wireframe=!1,this.wireframeLinewidth=1,this.wireframeLinecap="round",this.wireframeLinejoin="round",this.flatShading=!1,this.fog=!0,this.setValues(t)}copy(t){return super.copy(t),this.color.copy(t.color),this.map=t.map,this.lightMap=t.lightMap,this.lightMapIntensity=t.lightMapIntensity,this.aoMap=t.aoMap,this.aoMapIntensity=t.aoMapIntensity,this.emissive.copy(t.emissive),this.emissiveMap=t.emissiveMap,this.emissiveIntensity=t.emissiveIntensity,this.bumpMap=t.bumpMap,this.bumpScale=t.bumpScale,this.normalMap=t.normalMap,this.normalMapType=t.normalMapType,this.normalScale.copy(t.normalScale),this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.specularMap=t.specularMap,this.alphaMap=t.alphaMap,this.envMap=t.envMap,this.envMapRotation.copy(t.envMapRotation),this.combine=t.combine,this.reflectivity=t.reflectivity,this.refractionRatio=t.refractionRatio,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this.wireframeLinecap=t.wireframeLinecap,this.wireframeLinejoin=t.wireframeLinejoin,this.flatShading=t.flatShading,this.fog=t.fog,this}}class iE extends hl{constructor(t){super(),this.isMeshDepthMaterial=!0,this.type="MeshDepthMaterial",this.depthPacking=mM,this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.wireframe=!1,this.wireframeLinewidth=1,this.setValues(t)}copy(t){return super.copy(t),this.depthPacking=t.depthPacking,this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this.wireframe=t.wireframe,this.wireframeLinewidth=t.wireframeLinewidth,this}}class aE extends hl{constructor(t){super(),this.isMeshDistanceMaterial=!0,this.type="MeshDistanceMaterial",this.map=null,this.alphaMap=null,this.displacementMap=null,this.displacementScale=1,this.displacementBias=0,this.setValues(t)}copy(t){return super.copy(t),this.map=t.map,this.alphaMap=t.alphaMap,this.displacementMap=t.displacementMap,this.displacementScale=t.displacementScale,this.displacementBias=t.displacementBias,this}}class J_ extends Ln{constructor(t,n=1){super(),this.isLight=!0,this.type="Light",this.color=new Te(t),this.intensity=n}dispose(){}copy(t,n){return super.copy(t,n),this.color.copy(t.color),this.intensity=t.intensity,this}toJSON(t){const n=super.toJSON(t);return n.object.color=this.color.getHex(),n.object.intensity=this.intensity,this.groundColor!==void 0&&(n.object.groundColor=this.groundColor.getHex()),this.distance!==void 0&&(n.object.distance=this.distance),this.angle!==void 0&&(n.object.angle=this.angle),this.decay!==void 0&&(n.object.decay=this.decay),this.penumbra!==void 0&&(n.object.penumbra=this.penumbra),this.shadow!==void 0&&(n.object.shadow=this.shadow.toJSON()),this.target!==void 0&&(n.object.target=this.target.uuid),n}}class Hv extends J_{constructor(t,n,a){super(t,a),this.isHemisphereLight=!0,this.type="HemisphereLight",this.position.copy(Ln.DEFAULT_UP),this.updateMatrix(),this.groundColor=new Te(n)}copy(t,n){return super.copy(t,n),this.groundColor.copy(t.groundColor),this}}const jh=new qe,kv=new tt,Gv=new tt;class sE{constructor(t){this.camera=t,this.intensity=1,this.bias=0,this.normalBias=0,this.radius=1,this.blurSamples=8,this.mapSize=new Se(512,512),this.mapType=Ki,this.map=null,this.mapPass=null,this.matrix=new qe,this.autoUpdate=!0,this.needsUpdate=!1,this._frustum=new gp,this._frameExtents=new Se(1,1),this._viewportCount=1,this._viewports=[new on(0,0,1,1)]}getViewportCount(){return this._viewportCount}getFrustum(){return this._frustum}updateMatrices(t){const n=this.camera,a=this.matrix;kv.setFromMatrixPosition(t.matrixWorld),n.position.copy(kv),Gv.setFromMatrixPosition(t.target.matrixWorld),n.lookAt(Gv),n.updateMatrixWorld(),jh.multiplyMatrices(n.projectionMatrix,n.matrixWorldInverse),this._frustum.setFromProjectionMatrix(jh,n.coordinateSystem,n.reversedDepth),n.reversedDepth?a.set(.5,0,0,.5,0,.5,0,.5,0,0,1,0,0,0,0,1):a.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1),a.multiply(jh)}getViewport(t){return this._viewports[t]}getFrameExtents(){return this._frameExtents}dispose(){this.map&&this.map.dispose(),this.mapPass&&this.mapPass.dispose()}copy(t){return this.camera=t.camera.clone(),this.intensity=t.intensity,this.bias=t.bias,this.radius=t.radius,this.autoUpdate=t.autoUpdate,this.needsUpdate=t.needsUpdate,this.normalBias=t.normalBias,this.blurSamples=t.blurSamples,this.mapSize.copy(t.mapSize),this}clone(){return new this.constructor().copy(this)}toJSON(){const t={};return this.intensity!==1&&(t.intensity=this.intensity),this.bias!==0&&(t.bias=this.bias),this.normalBias!==0&&(t.normalBias=this.normalBias),this.radius!==1&&(t.radius=this.radius),(this.mapSize.x!==512||this.mapSize.y!==512)&&(t.mapSize=this.mapSize.toArray()),t.camera=this.camera.toJSON(!1).object,delete t.camera.matrix,t}}class Mp extends q_{constructor(t=-1,n=1,a=1,o=-1,c=.1,u=2e3){super(),this.isOrthographicCamera=!0,this.type="OrthographicCamera",this.zoom=1,this.view=null,this.left=t,this.right=n,this.top=a,this.bottom=o,this.near=c,this.far=u,this.updateProjectionMatrix()}copy(t,n){return super.copy(t,n),this.left=t.left,this.right=t.right,this.top=t.top,this.bottom=t.bottom,this.near=t.near,this.far=t.far,this.zoom=t.zoom,this.view=t.view===null?null:Object.assign({},t.view),this}setViewOffset(t,n,a,o,c,u){this.view===null&&(this.view={enabled:!0,fullWidth:1,fullHeight:1,offsetX:0,offsetY:0,width:1,height:1}),this.view.enabled=!0,this.view.fullWidth=t,this.view.fullHeight=n,this.view.offsetX=a,this.view.offsetY=o,this.view.width=c,this.view.height=u,this.updateProjectionMatrix()}clearViewOffset(){this.view!==null&&(this.view.enabled=!1),this.updateProjectionMatrix()}updateProjectionMatrix(){const t=(this.right-this.left)/(2*this.zoom),n=(this.top-this.bottom)/(2*this.zoom),a=(this.right+this.left)/2,o=(this.top+this.bottom)/2;let c=a-t,u=a+t,h=o+n,m=o-n;if(this.view!==null&&this.view.enabled){const p=(this.right-this.left)/this.view.fullWidth/this.zoom,g=(this.top-this.bottom)/this.view.fullHeight/this.zoom;c+=p*this.view.offsetX,u=c+p*this.view.width,h-=g*this.view.offsetY,m=h-g*this.view.height}this.projectionMatrix.makeOrthographic(c,u,h,m,this.near,this.far,this.coordinateSystem,this.reversedDepth),this.projectionMatrixInverse.copy(this.projectionMatrix).invert()}toJSON(t){const n=super.toJSON(t);return n.object.zoom=this.zoom,n.object.left=this.left,n.object.right=this.right,n.object.top=this.top,n.object.bottom=this.bottom,n.object.near=this.near,n.object.far=this.far,this.view!==null&&(n.object.view=Object.assign({},this.view)),n}}class rE extends sE{constructor(){super(new Mp(-5,5,5,-5,.5,500)),this.isDirectionalLightShadow=!0}}class Vv extends J_{constructor(t,n){super(t,n),this.isDirectionalLight=!0,this.type="DirectionalLight",this.position.copy(Ln.DEFAULT_UP),this.updateMatrix(),this.target=new Ln,this.shadow=new rE}dispose(){this.shadow.dispose()}copy(t){return super.copy(t),this.target=t.target.clone(),this.shadow=t.shadow.clone(),this}}class oE extends bi{constructor(t=[]){super(),this.isArrayCamera=!0,this.isMultiViewCamera=!1,this.cameras=t}}const Xv=new qe;class lE{constructor(t,n,a=0,o=1/0){this.ray=new G_(t,n),this.near=a,this.far=o,this.camera=null,this.layers=new mp,this.params={Mesh:{},Line:{threshold:1},LOD:{},Points:{threshold:1},Sprite:{}}}set(t,n){this.ray.set(t,n)}setFromCamera(t,n){n.isPerspectiveCamera?(this.ray.origin.setFromMatrixPosition(n.matrixWorld),this.ray.direction.set(t.x,t.y,.5).unproject(n).sub(this.ray.origin).normalize(),this.camera=n):n.isOrthographicCamera?(this.ray.origin.set(t.x,t.y,(n.near+n.far)/(n.near-n.far)).unproject(n),this.ray.direction.set(0,0,-1).transformDirection(n.matrixWorld),this.camera=n):console.error("THREE.Raycaster: Unsupported camera type: "+n.type)}setFromXRController(t){return Xv.identity().extractRotation(t.matrixWorld),this.ray.origin.setFromMatrixPosition(t.matrixWorld),this.ray.direction.set(0,0,-1).applyMatrix4(Xv),this}intersectObject(t,n=!0,a=[]){return Zd(t,this,a,n),a.sort(jv),a}intersectObjects(t,n=!0,a=[]){for(let o=0,c=t.length;o<c;o++)Zd(t[o],this,a,n);return a.sort(jv),a}}function jv(r,t){return r.distance-t.distance}function Zd(r,t,n,a){let o=!0;if(r.layers.test(t.layers)&&r.raycast(t,n)===!1&&(o=!1),o===!0&&a===!0){const c=r.children;for(let u=0,h=c.length;u<h;u++)Zd(c[u],t,n,!0)}}function Wv(r,t,n,a){const o=cE(a);switch(n){case O_:return r*t;case lu:return r*t/o.components*o.byteLength;case fp:return r*t/o.components*o.byteLength;case z_:return r*t*2/o.components*o.byteLength;case hp:return r*t*2/o.components*o.byteLength;case P_:return r*t*3/o.components*o.byteLength;case Bi:return r*t*4/o.components*o.byteLength;case dp:return r*t*4/o.components*o.byteLength;case qc:case Yc:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*8;case Zc:case Kc:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case Ed:case Td:return Math.max(r,16)*Math.max(t,8)/4;case Md:case bd:return Math.max(r,8)*Math.max(t,8)/2;case Ad:case Rd:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*8;case wd:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case Cd:return Math.floor((r+3)/4)*Math.floor((t+3)/4)*16;case Dd:return Math.floor((r+4)/5)*Math.floor((t+3)/4)*16;case Ud:return Math.floor((r+4)/5)*Math.floor((t+4)/5)*16;case Nd:return Math.floor((r+5)/6)*Math.floor((t+4)/5)*16;case Ld:return Math.floor((r+5)/6)*Math.floor((t+5)/6)*16;case Od:return Math.floor((r+7)/8)*Math.floor((t+4)/5)*16;case Pd:return Math.floor((r+7)/8)*Math.floor((t+5)/6)*16;case zd:return Math.floor((r+7)/8)*Math.floor((t+7)/8)*16;case Bd:return Math.floor((r+9)/10)*Math.floor((t+4)/5)*16;case Id:return Math.floor((r+9)/10)*Math.floor((t+5)/6)*16;case Fd:return Math.floor((r+9)/10)*Math.floor((t+7)/8)*16;case Hd:return Math.floor((r+9)/10)*Math.floor((t+9)/10)*16;case kd:return Math.floor((r+11)/12)*Math.floor((t+9)/10)*16;case Gd:return Math.floor((r+11)/12)*Math.floor((t+11)/12)*16;case Qc:case Vd:case Xd:return Math.ceil(r/4)*Math.ceil(t/4)*16;case B_:case jd:return Math.ceil(r/4)*Math.ceil(t/4)*8;case Wd:case qd:return Math.ceil(r/4)*Math.ceil(t/4)*16}throw new Error(`Unable to determine texture byte length for ${n} format.`)}function cE(r){switch(r){case Ki:case U_:return{byteLength:1,components:1};case el:case N_:case ll:return{byteLength:2,components:1};case cp:case up:return{byteLength:2,components:4};case Ls:case lp:case Yi:return{byteLength:4,components:1};case L_:return{byteLength:4,components:3}}throw new Error(`Unknown texture type ${r}.`)}typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("register",{detail:{revision:rp}}));typeof window<"u"&&(window.__THREE__?console.warn("WARNING: Multiple instances of Three.js being imported."):window.__THREE__=rp);/**
 * @license
 * Copyright 2010-2025 Three.js Authors
 * SPDX-License-Identifier: MIT
 */function $_(){let r=null,t=!1,n=null,a=null;function o(c,u){n(c,u),a=r.requestAnimationFrame(o)}return{start:function(){t!==!0&&n!==null&&(a=r.requestAnimationFrame(o),t=!0)},stop:function(){r.cancelAnimationFrame(a),t=!1},setAnimationLoop:function(c){n=c},setContext:function(c){r=c}}}function uE(r){const t=new WeakMap;function n(h,m){const p=h.array,g=h.usage,v=p.byteLength,_=r.createBuffer();r.bindBuffer(m,_),r.bufferData(m,p,g),h.onUploadCallback();let y;if(p instanceof Float32Array)y=r.FLOAT;else if(typeof Float16Array<"u"&&p instanceof Float16Array)y=r.HALF_FLOAT;else if(p instanceof Uint16Array)h.isFloat16BufferAttribute?y=r.HALF_FLOAT:y=r.UNSIGNED_SHORT;else if(p instanceof Int16Array)y=r.SHORT;else if(p instanceof Uint32Array)y=r.UNSIGNED_INT;else if(p instanceof Int32Array)y=r.INT;else if(p instanceof Int8Array)y=r.BYTE;else if(p instanceof Uint8Array)y=r.UNSIGNED_BYTE;else if(p instanceof Uint8ClampedArray)y=r.UNSIGNED_BYTE;else throw new Error("THREE.WebGLAttributes: Unsupported buffer data format: "+p);return{buffer:_,type:y,bytesPerElement:p.BYTES_PER_ELEMENT,version:h.version,size:v}}function a(h,m,p){const g=m.array,v=m.updateRanges;if(r.bindBuffer(p,h),v.length===0)r.bufferSubData(p,0,g);else{v.sort((y,b)=>y.start-b.start);let _=0;for(let y=1;y<v.length;y++){const b=v[_],A=v[y];A.start<=b.start+b.count+1?b.count=Math.max(b.count,A.start+A.count-b.start):(++_,v[_]=A)}v.length=_+1;for(let y=0,b=v.length;y<b;y++){const A=v[y];r.bufferSubData(p,A.start*g.BYTES_PER_ELEMENT,g,A.start,A.count)}m.clearUpdateRanges()}m.onUploadCallback()}function o(h){return h.isInterleavedBufferAttribute&&(h=h.data),t.get(h)}function c(h){h.isInterleavedBufferAttribute&&(h=h.data);const m=t.get(h);m&&(r.deleteBuffer(m.buffer),t.delete(h))}function u(h,m){if(h.isInterleavedBufferAttribute&&(h=h.data),h.isGLBufferAttribute){const g=t.get(h);(!g||g.version<h.version)&&t.set(h,{buffer:h.buffer,type:h.type,bytesPerElement:h.elementSize,version:h.version});return}const p=t.get(h);if(p===void 0)t.set(h,n(h,m));else if(p.version<h.version){if(p.size!==h.array.byteLength)throw new Error("THREE.WebGLAttributes: The size of the buffer attribute's array buffer does not match the original size. Resizing buffer attributes is not supported.");a(p.buffer,h,m),p.version=h.version}}return{get:o,remove:c,update:u}}var fE=`#ifdef USE_ALPHAHASH
	if ( diffuseColor.a < getAlphaHashThreshold( vPosition ) ) discard;
#endif`,hE=`#ifdef USE_ALPHAHASH
	const float ALPHA_HASH_SCALE = 0.05;
	float hash2D( vec2 value ) {
		return fract( 1.0e4 * sin( 17.0 * value.x + 0.1 * value.y ) * ( 0.1 + abs( sin( 13.0 * value.y + value.x ) ) ) );
	}
	float hash3D( vec3 value ) {
		return hash2D( vec2( hash2D( value.xy ), value.z ) );
	}
	float getAlphaHashThreshold( vec3 position ) {
		float maxDeriv = max(
			length( dFdx( position.xyz ) ),
			length( dFdy( position.xyz ) )
		);
		float pixScale = 1.0 / ( ALPHA_HASH_SCALE * maxDeriv );
		vec2 pixScales = vec2(
			exp2( floor( log2( pixScale ) ) ),
			exp2( ceil( log2( pixScale ) ) )
		);
		vec2 alpha = vec2(
			hash3D( floor( pixScales.x * position.xyz ) ),
			hash3D( floor( pixScales.y * position.xyz ) )
		);
		float lerpFactor = fract( log2( pixScale ) );
		float x = ( 1.0 - lerpFactor ) * alpha.x + lerpFactor * alpha.y;
		float a = min( lerpFactor, 1.0 - lerpFactor );
		vec3 cases = vec3(
			x * x / ( 2.0 * a * ( 1.0 - a ) ),
			( x - 0.5 * a ) / ( 1.0 - a ),
			1.0 - ( ( 1.0 - x ) * ( 1.0 - x ) / ( 2.0 * a * ( 1.0 - a ) ) )
		);
		float threshold = ( x < ( 1.0 - a ) )
			? ( ( x < a ) ? cases.x : cases.y )
			: cases.z;
		return clamp( threshold , 1.0e-6, 1.0 );
	}
#endif`,dE=`#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, vAlphaMapUv ).g;
#endif`,pE=`#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,mE=`#ifdef USE_ALPHATEST
	#ifdef ALPHA_TO_COVERAGE
	diffuseColor.a = smoothstep( alphaTest, alphaTest + fwidth( diffuseColor.a ), diffuseColor.a );
	if ( diffuseColor.a == 0.0 ) discard;
	#else
	if ( diffuseColor.a < alphaTest ) discard;
	#endif
#endif`,gE=`#ifdef USE_ALPHATEST
	uniform float alphaTest;
#endif`,vE=`#ifdef USE_AOMAP
	float ambientOcclusion = ( texture2D( aoMap, vAoMapUv ).r - 1.0 ) * aoMapIntensity + 1.0;
	reflectedLight.indirectDiffuse *= ambientOcclusion;
	#if defined( USE_CLEARCOAT ) 
		clearcoatSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_SHEEN ) 
		sheenSpecularIndirect *= ambientOcclusion;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD )
		float dotNV = saturate( dot( geometryNormal, geometryViewDir ) );
		reflectedLight.indirectSpecular *= computeSpecularOcclusion( dotNV, ambientOcclusion, material.roughness );
	#endif
#endif`,_E=`#ifdef USE_AOMAP
	uniform sampler2D aoMap;
	uniform float aoMapIntensity;
#endif`,xE=`#ifdef USE_BATCHING
	#if ! defined( GL_ANGLE_multi_draw )
	#define gl_DrawID _gl_DrawID
	uniform int _gl_DrawID;
	#endif
	uniform highp sampler2D batchingTexture;
	uniform highp usampler2D batchingIdTexture;
	mat4 getBatchingMatrix( const in float i ) {
		int size = textureSize( batchingTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( batchingTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( batchingTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( batchingTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( batchingTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
	float getIndirectIndex( const in int i ) {
		int size = textureSize( batchingIdTexture, 0 ).x;
		int x = i % size;
		int y = i / size;
		return float( texelFetch( batchingIdTexture, ivec2( x, y ), 0 ).r );
	}
#endif
#ifdef USE_BATCHING_COLOR
	uniform sampler2D batchingColorTexture;
	vec3 getBatchingColor( const in float i ) {
		int size = textureSize( batchingColorTexture, 0 ).x;
		int j = int( i );
		int x = j % size;
		int y = j / size;
		return texelFetch( batchingColorTexture, ivec2( x, y ), 0 ).rgb;
	}
#endif`,yE=`#ifdef USE_BATCHING
	mat4 batchingMatrix = getBatchingMatrix( getIndirectIndex( gl_DrawID ) );
#endif`,SE=`vec3 transformed = vec3( position );
#ifdef USE_ALPHAHASH
	vPosition = vec3( position );
#endif`,ME=`vec3 objectNormal = vec3( normal );
#ifdef USE_TANGENT
	vec3 objectTangent = vec3( tangent.xyz );
#endif`,EE=`float G_BlinnPhong_Implicit( ) {
	return 0.25;
}
float D_BlinnPhong( const in float shininess, const in float dotNH ) {
	return RECIPROCAL_PI * ( shininess * 0.5 + 1.0 ) * pow( dotNH, shininess );
}
vec3 BRDF_BlinnPhong( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in vec3 specularColor, const in float shininess ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( specularColor, 1.0, dotVH );
	float G = G_BlinnPhong_Implicit( );
	float D = D_BlinnPhong( shininess, dotNH );
	return F * ( G * D );
} // validated`,bE=`#ifdef USE_IRIDESCENCE
	const mat3 XYZ_TO_REC709 = mat3(
		 3.2404542, -0.9692660,  0.0556434,
		-1.5371385,  1.8760108, -0.2040259,
		-0.4985314,  0.0415560,  1.0572252
	);
	vec3 Fresnel0ToIor( vec3 fresnel0 ) {
		vec3 sqrtF0 = sqrt( fresnel0 );
		return ( vec3( 1.0 ) + sqrtF0 ) / ( vec3( 1.0 ) - sqrtF0 );
	}
	vec3 IorToFresnel0( vec3 transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - vec3( incidentIor ) ) / ( transmittedIor + vec3( incidentIor ) ) );
	}
	float IorToFresnel0( float transmittedIor, float incidentIor ) {
		return pow2( ( transmittedIor - incidentIor ) / ( transmittedIor + incidentIor ));
	}
	vec3 evalSensitivity( float OPD, vec3 shift ) {
		float phase = 2.0 * PI * OPD * 1.0e-9;
		vec3 val = vec3( 5.4856e-13, 4.4201e-13, 5.2481e-13 );
		vec3 pos = vec3( 1.6810e+06, 1.7953e+06, 2.2084e+06 );
		vec3 var = vec3( 4.3278e+09, 9.3046e+09, 6.6121e+09 );
		vec3 xyz = val * sqrt( 2.0 * PI * var ) * cos( pos * phase + shift ) * exp( - pow2( phase ) * var );
		xyz.x += 9.7470e-14 * sqrt( 2.0 * PI * 4.5282e+09 ) * cos( 2.2399e+06 * phase + shift[ 0 ] ) * exp( - 4.5282e+09 * pow2( phase ) );
		xyz /= 1.0685e-7;
		vec3 rgb = XYZ_TO_REC709 * xyz;
		return rgb;
	}
	vec3 evalIridescence( float outsideIOR, float eta2, float cosTheta1, float thinFilmThickness, vec3 baseF0 ) {
		vec3 I;
		float iridescenceIOR = mix( outsideIOR, eta2, smoothstep( 0.0, 0.03, thinFilmThickness ) );
		float sinTheta2Sq = pow2( outsideIOR / iridescenceIOR ) * ( 1.0 - pow2( cosTheta1 ) );
		float cosTheta2Sq = 1.0 - sinTheta2Sq;
		if ( cosTheta2Sq < 0.0 ) {
			return vec3( 1.0 );
		}
		float cosTheta2 = sqrt( cosTheta2Sq );
		float R0 = IorToFresnel0( iridescenceIOR, outsideIOR );
		float R12 = F_Schlick( R0, 1.0, cosTheta1 );
		float T121 = 1.0 - R12;
		float phi12 = 0.0;
		if ( iridescenceIOR < outsideIOR ) phi12 = PI;
		float phi21 = PI - phi12;
		vec3 baseIOR = Fresnel0ToIor( clamp( baseF0, 0.0, 0.9999 ) );		vec3 R1 = IorToFresnel0( baseIOR, iridescenceIOR );
		vec3 R23 = F_Schlick( R1, 1.0, cosTheta2 );
		vec3 phi23 = vec3( 0.0 );
		if ( baseIOR[ 0 ] < iridescenceIOR ) phi23[ 0 ] = PI;
		if ( baseIOR[ 1 ] < iridescenceIOR ) phi23[ 1 ] = PI;
		if ( baseIOR[ 2 ] < iridescenceIOR ) phi23[ 2 ] = PI;
		float OPD = 2.0 * iridescenceIOR * thinFilmThickness * cosTheta2;
		vec3 phi = vec3( phi21 ) + phi23;
		vec3 R123 = clamp( R12 * R23, 1e-5, 0.9999 );
		vec3 r123 = sqrt( R123 );
		vec3 Rs = pow2( T121 ) * R23 / ( vec3( 1.0 ) - R123 );
		vec3 C0 = R12 + Rs;
		I = C0;
		vec3 Cm = Rs - T121;
		for ( int m = 1; m <= 2; ++ m ) {
			Cm *= r123;
			vec3 Sm = 2.0 * evalSensitivity( float( m ) * OPD, float( m ) * phi );
			I += Cm * Sm;
		}
		return max( I, vec3( 0.0 ) );
	}
#endif`,TE=`#ifdef USE_BUMPMAP
	uniform sampler2D bumpMap;
	uniform float bumpScale;
	vec2 dHdxy_fwd() {
		vec2 dSTdx = dFdx( vBumpMapUv );
		vec2 dSTdy = dFdy( vBumpMapUv );
		float Hll = bumpScale * texture2D( bumpMap, vBumpMapUv ).x;
		float dBx = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdx ).x - Hll;
		float dBy = bumpScale * texture2D( bumpMap, vBumpMapUv + dSTdy ).x - Hll;
		return vec2( dBx, dBy );
	}
	vec3 perturbNormalArb( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
		vec3 vSigmaX = normalize( dFdx( surf_pos.xyz ) );
		vec3 vSigmaY = normalize( dFdy( surf_pos.xyz ) );
		vec3 vN = surf_norm;
		vec3 R1 = cross( vSigmaY, vN );
		vec3 R2 = cross( vN, vSigmaX );
		float fDet = dot( vSigmaX, R1 ) * faceDirection;
		vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
		return normalize( abs( fDet ) * surf_norm - vGrad );
	}
#endif`,AE=`#if NUM_CLIPPING_PLANES > 0
	vec4 plane;
	#ifdef ALPHA_TO_COVERAGE
		float distanceToPlane, distanceGradient;
		float clipOpacity = 1.0;
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
			distanceGradient = fwidth( distanceToPlane ) / 2.0;
			clipOpacity *= smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			if ( clipOpacity == 0.0 ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			float unionClipOpacity = 1.0;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				distanceToPlane = - dot( vClipPosition, plane.xyz ) + plane.w;
				distanceGradient = fwidth( distanceToPlane ) / 2.0;
				unionClipOpacity *= 1.0 - smoothstep( - distanceGradient, distanceGradient, distanceToPlane );
			}
			#pragma unroll_loop_end
			clipOpacity *= 1.0 - unionClipOpacity;
		#endif
		diffuseColor.a *= clipOpacity;
		if ( diffuseColor.a == 0.0 ) discard;
	#else
		#pragma unroll_loop_start
		for ( int i = 0; i < UNION_CLIPPING_PLANES; i ++ ) {
			plane = clippingPlanes[ i ];
			if ( dot( vClipPosition, plane.xyz ) > plane.w ) discard;
		}
		#pragma unroll_loop_end
		#if UNION_CLIPPING_PLANES < NUM_CLIPPING_PLANES
			bool clipped = true;
			#pragma unroll_loop_start
			for ( int i = UNION_CLIPPING_PLANES; i < NUM_CLIPPING_PLANES; i ++ ) {
				plane = clippingPlanes[ i ];
				clipped = ( dot( vClipPosition, plane.xyz ) > plane.w ) && clipped;
			}
			#pragma unroll_loop_end
			if ( clipped ) discard;
		#endif
	#endif
#endif`,RE=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
	uniform vec4 clippingPlanes[ NUM_CLIPPING_PLANES ];
#endif`,wE=`#if NUM_CLIPPING_PLANES > 0
	varying vec3 vClipPosition;
#endif`,CE=`#if NUM_CLIPPING_PLANES > 0
	vClipPosition = - mvPosition.xyz;
#endif`,DE=`#if defined( USE_COLOR_ALPHA )
	diffuseColor *= vColor;
#elif defined( USE_COLOR )
	diffuseColor.rgb *= vColor;
#endif`,UE=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR )
	varying vec3 vColor;
#endif`,NE=`#if defined( USE_COLOR_ALPHA )
	varying vec4 vColor;
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	varying vec3 vColor;
#endif`,LE=`#if defined( USE_COLOR_ALPHA )
	vColor = vec4( 1.0 );
#elif defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR ) || defined( USE_BATCHING_COLOR )
	vColor = vec3( 1.0 );
#endif
#ifdef USE_COLOR
	vColor *= color;
#endif
#ifdef USE_INSTANCING_COLOR
	vColor.xyz *= instanceColor.xyz;
#endif
#ifdef USE_BATCHING_COLOR
	vec3 batchingColor = getBatchingColor( getIndirectIndex( gl_DrawID ) );
	vColor.xyz *= batchingColor.xyz;
#endif`,OE=`#define PI 3.141592653589793
#define PI2 6.283185307179586
#define PI_HALF 1.5707963267948966
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6
#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
#define whiteComplement( a ) ( 1.0 - saturate( a ) )
float pow2( const in float x ) { return x*x; }
vec3 pow2( const in vec3 x ) { return x*x; }
float pow3( const in float x ) { return x*x*x; }
float pow4( const in float x ) { float x2 = x*x; return x2*x2; }
float max3( const in vec3 v ) { return max( max( v.x, v.y ), v.z ); }
float average( const in vec3 v ) { return dot( v, vec3( 0.3333333 ) ); }
highp float rand( const in vec2 uv ) {
	const highp float a = 12.9898, b = 78.233, c = 43758.5453;
	highp float dt = dot( uv.xy, vec2( a,b ) ), sn = mod( dt, PI );
	return fract( sin( sn ) * c );
}
#ifdef HIGH_PRECISION
	float precisionSafeLength( vec3 v ) { return length( v ); }
#else
	float precisionSafeLength( vec3 v ) {
		float maxComponent = max3( abs( v ) );
		return length( v / maxComponent ) * maxComponent;
	}
#endif
struct IncidentLight {
	vec3 color;
	vec3 direction;
	bool visible;
};
struct ReflectedLight {
	vec3 directDiffuse;
	vec3 directSpecular;
	vec3 indirectDiffuse;
	vec3 indirectSpecular;
};
#ifdef USE_ALPHAHASH
	varying vec3 vPosition;
#endif
vec3 transformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( matrix * vec4( dir, 0.0 ) ).xyz );
}
vec3 inverseTransformDirection( in vec3 dir, in mat4 matrix ) {
	return normalize( ( vec4( dir, 0.0 ) * matrix ).xyz );
}
mat3 transposeMat3( const in mat3 m ) {
	mat3 tmp;
	tmp[ 0 ] = vec3( m[ 0 ].x, m[ 1 ].x, m[ 2 ].x );
	tmp[ 1 ] = vec3( m[ 0 ].y, m[ 1 ].y, m[ 2 ].y );
	tmp[ 2 ] = vec3( m[ 0 ].z, m[ 1 ].z, m[ 2 ].z );
	return tmp;
}
bool isPerspectiveMatrix( mat4 m ) {
	return m[ 2 ][ 3 ] == - 1.0;
}
vec2 equirectUv( in vec3 dir ) {
	float u = atan( dir.z, dir.x ) * RECIPROCAL_PI2 + 0.5;
	float v = asin( clamp( dir.y, - 1.0, 1.0 ) ) * RECIPROCAL_PI + 0.5;
	return vec2( u, v );
}
vec3 BRDF_Lambert( const in vec3 diffuseColor ) {
	return RECIPROCAL_PI * diffuseColor;
}
vec3 F_Schlick( const in vec3 f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
}
float F_Schlick( const in float f0, const in float f90, const in float dotVH ) {
	float fresnel = exp2( ( - 5.55473 * dotVH - 6.98316 ) * dotVH );
	return f0 * ( 1.0 - fresnel ) + ( f90 * fresnel );
} // validated`,PE=`#ifdef ENVMAP_TYPE_CUBE_UV
	#define cubeUV_minMipLevel 4.0
	#define cubeUV_minTileSize 16.0
	float getFace( vec3 direction ) {
		vec3 absDirection = abs( direction );
		float face = - 1.0;
		if ( absDirection.x > absDirection.z ) {
			if ( absDirection.x > absDirection.y )
				face = direction.x > 0.0 ? 0.0 : 3.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		} else {
			if ( absDirection.z > absDirection.y )
				face = direction.z > 0.0 ? 2.0 : 5.0;
			else
				face = direction.y > 0.0 ? 1.0 : 4.0;
		}
		return face;
	}
	vec2 getUV( vec3 direction, float face ) {
		vec2 uv;
		if ( face == 0.0 ) {
			uv = vec2( direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 1.0 ) {
			uv = vec2( - direction.x, - direction.z ) / abs( direction.y );
		} else if ( face == 2.0 ) {
			uv = vec2( - direction.x, direction.y ) / abs( direction.z );
		} else if ( face == 3.0 ) {
			uv = vec2( - direction.z, direction.y ) / abs( direction.x );
		} else if ( face == 4.0 ) {
			uv = vec2( - direction.x, direction.z ) / abs( direction.y );
		} else {
			uv = vec2( direction.x, direction.y ) / abs( direction.z );
		}
		return 0.5 * ( uv + 1.0 );
	}
	vec3 bilinearCubeUV( sampler2D envMap, vec3 direction, float mipInt ) {
		float face = getFace( direction );
		float filterInt = max( cubeUV_minMipLevel - mipInt, 0.0 );
		mipInt = max( mipInt, cubeUV_minMipLevel );
		float faceSize = exp2( mipInt );
		highp vec2 uv = getUV( direction, face ) * ( faceSize - 2.0 ) + 1.0;
		if ( face > 2.0 ) {
			uv.y += faceSize;
			face -= 3.0;
		}
		uv.x += face * faceSize;
		uv.x += filterInt * 3.0 * cubeUV_minTileSize;
		uv.y += 4.0 * ( exp2( CUBEUV_MAX_MIP ) - faceSize );
		uv.x *= CUBEUV_TEXEL_WIDTH;
		uv.y *= CUBEUV_TEXEL_HEIGHT;
		#ifdef texture2DGradEXT
			return texture2DGradEXT( envMap, uv, vec2( 0.0 ), vec2( 0.0 ) ).rgb;
		#else
			return texture2D( envMap, uv ).rgb;
		#endif
	}
	#define cubeUV_r0 1.0
	#define cubeUV_m0 - 2.0
	#define cubeUV_r1 0.8
	#define cubeUV_m1 - 1.0
	#define cubeUV_r4 0.4
	#define cubeUV_m4 2.0
	#define cubeUV_r5 0.305
	#define cubeUV_m5 3.0
	#define cubeUV_r6 0.21
	#define cubeUV_m6 4.0
	float roughnessToMip( float roughness ) {
		float mip = 0.0;
		if ( roughness >= cubeUV_r1 ) {
			mip = ( cubeUV_r0 - roughness ) * ( cubeUV_m1 - cubeUV_m0 ) / ( cubeUV_r0 - cubeUV_r1 ) + cubeUV_m0;
		} else if ( roughness >= cubeUV_r4 ) {
			mip = ( cubeUV_r1 - roughness ) * ( cubeUV_m4 - cubeUV_m1 ) / ( cubeUV_r1 - cubeUV_r4 ) + cubeUV_m1;
		} else if ( roughness >= cubeUV_r5 ) {
			mip = ( cubeUV_r4 - roughness ) * ( cubeUV_m5 - cubeUV_m4 ) / ( cubeUV_r4 - cubeUV_r5 ) + cubeUV_m4;
		} else if ( roughness >= cubeUV_r6 ) {
			mip = ( cubeUV_r5 - roughness ) * ( cubeUV_m6 - cubeUV_m5 ) / ( cubeUV_r5 - cubeUV_r6 ) + cubeUV_m5;
		} else {
			mip = - 2.0 * log2( 1.16 * roughness );		}
		return mip;
	}
	vec4 textureCubeUV( sampler2D envMap, vec3 sampleDir, float roughness ) {
		float mip = clamp( roughnessToMip( roughness ), cubeUV_m0, CUBEUV_MAX_MIP );
		float mipF = fract( mip );
		float mipInt = floor( mip );
		vec3 color0 = bilinearCubeUV( envMap, sampleDir, mipInt );
		if ( mipF == 0.0 ) {
			return vec4( color0, 1.0 );
		} else {
			vec3 color1 = bilinearCubeUV( envMap, sampleDir, mipInt + 1.0 );
			return vec4( mix( color0, color1, mipF ), 1.0 );
		}
	}
#endif`,zE=`vec3 transformedNormal = objectNormal;
#ifdef USE_TANGENT
	vec3 transformedTangent = objectTangent;
#endif
#ifdef USE_BATCHING
	mat3 bm = mat3( batchingMatrix );
	transformedNormal /= vec3( dot( bm[ 0 ], bm[ 0 ] ), dot( bm[ 1 ], bm[ 1 ] ), dot( bm[ 2 ], bm[ 2 ] ) );
	transformedNormal = bm * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = bm * transformedTangent;
	#endif
#endif
#ifdef USE_INSTANCING
	mat3 im = mat3( instanceMatrix );
	transformedNormal /= vec3( dot( im[ 0 ], im[ 0 ] ), dot( im[ 1 ], im[ 1 ] ), dot( im[ 2 ], im[ 2 ] ) );
	transformedNormal = im * transformedNormal;
	#ifdef USE_TANGENT
		transformedTangent = im * transformedTangent;
	#endif
#endif
transformedNormal = normalMatrix * transformedNormal;
#ifdef FLIP_SIDED
	transformedNormal = - transformedNormal;
#endif
#ifdef USE_TANGENT
	transformedTangent = ( modelViewMatrix * vec4( transformedTangent, 0.0 ) ).xyz;
	#ifdef FLIP_SIDED
		transformedTangent = - transformedTangent;
	#endif
#endif`,BE=`#ifdef USE_DISPLACEMENTMAP
	uniform sampler2D displacementMap;
	uniform float displacementScale;
	uniform float displacementBias;
#endif`,IE=`#ifdef USE_DISPLACEMENTMAP
	transformed += normalize( objectNormal ) * ( texture2D( displacementMap, vDisplacementMapUv ).x * displacementScale + displacementBias );
#endif`,FE=`#ifdef USE_EMISSIVEMAP
	vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
	#ifdef DECODE_VIDEO_TEXTURE_EMISSIVE
		emissiveColor = sRGBTransferEOTF( emissiveColor );
	#endif
	totalEmissiveRadiance *= emissiveColor.rgb;
#endif`,HE=`#ifdef USE_EMISSIVEMAP
	uniform sampler2D emissiveMap;
#endif`,kE="gl_FragColor = linearToOutputTexel( gl_FragColor );",GE=`vec4 LinearTransferOETF( in vec4 value ) {
	return value;
}
vec4 sRGBTransferEOTF( in vec4 value ) {
	return vec4( mix( pow( value.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), value.rgb * 0.0773993808, vec3( lessThanEqual( value.rgb, vec3( 0.04045 ) ) ) ), value.a );
}
vec4 sRGBTransferOETF( in vec4 value ) {
	return vec4( mix( pow( value.rgb, vec3( 0.41666 ) ) * 1.055 - vec3( 0.055 ), value.rgb * 12.92, vec3( lessThanEqual( value.rgb, vec3( 0.0031308 ) ) ) ), value.a );
}`,VE=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vec3 cameraToFrag;
		if ( isOrthographic ) {
			cameraToFrag = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToFrag = normalize( vWorldPosition - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vec3 reflectVec = reflect( cameraToFrag, worldNormal );
		#else
			vec3 reflectVec = refract( cameraToFrag, worldNormal, refractionRatio );
		#endif
	#else
		vec3 reflectVec = vReflect;
	#endif
	#ifdef ENVMAP_TYPE_CUBE
		vec4 envColor = textureCube( envMap, envMapRotation * vec3( flipEnvMap * reflectVec.x, reflectVec.yz ) );
	#else
		vec4 envColor = vec4( 0.0 );
	#endif
	#ifdef ENVMAP_BLENDING_MULTIPLY
		outgoingLight = mix( outgoingLight, outgoingLight * envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_MIX )
		outgoingLight = mix( outgoingLight, envColor.xyz, specularStrength * reflectivity );
	#elif defined( ENVMAP_BLENDING_ADD )
		outgoingLight += envColor.xyz * specularStrength * reflectivity;
	#endif
#endif`,XE=`#ifdef USE_ENVMAP
	uniform float envMapIntensity;
	uniform float flipEnvMap;
	uniform mat3 envMapRotation;
	#ifdef ENVMAP_TYPE_CUBE
		uniform samplerCube envMap;
	#else
		uniform sampler2D envMap;
	#endif
	
#endif`,jE=`#ifdef USE_ENVMAP
	uniform float reflectivity;
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		varying vec3 vWorldPosition;
		uniform float refractionRatio;
	#else
		varying vec3 vReflect;
	#endif
#endif`,WE=`#ifdef USE_ENVMAP
	#if defined( USE_BUMPMAP ) || defined( USE_NORMALMAP ) || defined( PHONG ) || defined( LAMBERT )
		#define ENV_WORLDPOS
	#endif
	#ifdef ENV_WORLDPOS
		
		varying vec3 vWorldPosition;
	#else
		varying vec3 vReflect;
		uniform float refractionRatio;
	#endif
#endif`,qE=`#ifdef USE_ENVMAP
	#ifdef ENV_WORLDPOS
		vWorldPosition = worldPosition.xyz;
	#else
		vec3 cameraToVertex;
		if ( isOrthographic ) {
			cameraToVertex = normalize( vec3( - viewMatrix[ 0 ][ 2 ], - viewMatrix[ 1 ][ 2 ], - viewMatrix[ 2 ][ 2 ] ) );
		} else {
			cameraToVertex = normalize( worldPosition.xyz - cameraPosition );
		}
		vec3 worldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
		#ifdef ENVMAP_MODE_REFLECTION
			vReflect = reflect( cameraToVertex, worldNormal );
		#else
			vReflect = refract( cameraToVertex, worldNormal, refractionRatio );
		#endif
	#endif
#endif`,YE=`#ifdef USE_FOG
	vFogDepth = - mvPosition.z;
#endif`,ZE=`#ifdef USE_FOG
	varying float vFogDepth;
#endif`,KE=`#ifdef USE_FOG
	#ifdef FOG_EXP2
		float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
	#else
		float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
	#endif
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
#endif`,QE=`#ifdef USE_FOG
	uniform vec3 fogColor;
	varying float vFogDepth;
	#ifdef FOG_EXP2
		uniform float fogDensity;
	#else
		uniform float fogNear;
		uniform float fogFar;
	#endif
#endif`,JE=`#ifdef USE_GRADIENTMAP
	uniform sampler2D gradientMap;
#endif
vec3 getGradientIrradiance( vec3 normal, vec3 lightDirection ) {
	float dotNL = dot( normal, lightDirection );
	vec2 coord = vec2( dotNL * 0.5 + 0.5, 0.0 );
	#ifdef USE_GRADIENTMAP
		return vec3( texture2D( gradientMap, coord ).r );
	#else
		vec2 fw = fwidth( coord ) * 0.5;
		return mix( vec3( 0.7 ), vec3( 1.0 ), smoothstep( 0.7 - fw.x, 0.7 + fw.x, coord.x ) );
	#endif
}`,$E=`#ifdef USE_LIGHTMAP
	uniform sampler2D lightMap;
	uniform float lightMapIntensity;
#endif`,t2=`LambertMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularStrength = specularStrength;`,e2=`varying vec3 vViewPosition;
struct LambertMaterial {
	vec3 diffuseColor;
	float specularStrength;
};
void RE_Direct_Lambert( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Lambert( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Lambert
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Lambert`,n2=`uniform bool receiveShadow;
uniform vec3 ambientLightColor;
#if defined( USE_LIGHT_PROBES )
	uniform vec3 lightProbe[ 9 ];
#endif
vec3 shGetIrradianceAt( in vec3 normal, in vec3 shCoefficients[ 9 ] ) {
	float x = normal.x, y = normal.y, z = normal.z;
	vec3 result = shCoefficients[ 0 ] * 0.886227;
	result += shCoefficients[ 1 ] * 2.0 * 0.511664 * y;
	result += shCoefficients[ 2 ] * 2.0 * 0.511664 * z;
	result += shCoefficients[ 3 ] * 2.0 * 0.511664 * x;
	result += shCoefficients[ 4 ] * 2.0 * 0.429043 * x * y;
	result += shCoefficients[ 5 ] * 2.0 * 0.429043 * y * z;
	result += shCoefficients[ 6 ] * ( 0.743125 * z * z - 0.247708 );
	result += shCoefficients[ 7 ] * 2.0 * 0.429043 * x * z;
	result += shCoefficients[ 8 ] * 0.429043 * ( x * x - y * y );
	return result;
}
vec3 getLightProbeIrradiance( const in vec3 lightProbe[ 9 ], const in vec3 normal ) {
	vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
	vec3 irradiance = shGetIrradianceAt( worldNormal, lightProbe );
	return irradiance;
}
vec3 getAmbientLightIrradiance( const in vec3 ambientLightColor ) {
	vec3 irradiance = ambientLightColor;
	return irradiance;
}
float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
	float distanceFalloff = 1.0 / max( pow( lightDistance, decayExponent ), 0.01 );
	if ( cutoffDistance > 0.0 ) {
		distanceFalloff *= pow2( saturate( 1.0 - pow4( lightDistance / cutoffDistance ) ) );
	}
	return distanceFalloff;
}
float getSpotAttenuation( const in float coneCosine, const in float penumbraCosine, const in float angleCosine ) {
	return smoothstep( coneCosine, penumbraCosine, angleCosine );
}
#if NUM_DIR_LIGHTS > 0
	struct DirectionalLight {
		vec3 direction;
		vec3 color;
	};
	uniform DirectionalLight directionalLights[ NUM_DIR_LIGHTS ];
	void getDirectionalLightInfo( const in DirectionalLight directionalLight, out IncidentLight light ) {
		light.color = directionalLight.color;
		light.direction = directionalLight.direction;
		light.visible = true;
	}
#endif
#if NUM_POINT_LIGHTS > 0
	struct PointLight {
		vec3 position;
		vec3 color;
		float distance;
		float decay;
	};
	uniform PointLight pointLights[ NUM_POINT_LIGHTS ];
	void getPointLightInfo( const in PointLight pointLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = pointLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float lightDistance = length( lVector );
		light.color = pointLight.color;
		light.color *= getDistanceAttenuation( lightDistance, pointLight.distance, pointLight.decay );
		light.visible = ( light.color != vec3( 0.0 ) );
	}
#endif
#if NUM_SPOT_LIGHTS > 0
	struct SpotLight {
		vec3 position;
		vec3 direction;
		vec3 color;
		float distance;
		float decay;
		float coneCos;
		float penumbraCos;
	};
	uniform SpotLight spotLights[ NUM_SPOT_LIGHTS ];
	void getSpotLightInfo( const in SpotLight spotLight, const in vec3 geometryPosition, out IncidentLight light ) {
		vec3 lVector = spotLight.position - geometryPosition;
		light.direction = normalize( lVector );
		float angleCos = dot( light.direction, spotLight.direction );
		float spotAttenuation = getSpotAttenuation( spotLight.coneCos, spotLight.penumbraCos, angleCos );
		if ( spotAttenuation > 0.0 ) {
			float lightDistance = length( lVector );
			light.color = spotLight.color * spotAttenuation;
			light.color *= getDistanceAttenuation( lightDistance, spotLight.distance, spotLight.decay );
			light.visible = ( light.color != vec3( 0.0 ) );
		} else {
			light.color = vec3( 0.0 );
			light.visible = false;
		}
	}
#endif
#if NUM_RECT_AREA_LIGHTS > 0
	struct RectAreaLight {
		vec3 color;
		vec3 position;
		vec3 halfWidth;
		vec3 halfHeight;
	};
	uniform sampler2D ltc_1;	uniform sampler2D ltc_2;
	uniform RectAreaLight rectAreaLights[ NUM_RECT_AREA_LIGHTS ];
#endif
#if NUM_HEMI_LIGHTS > 0
	struct HemisphereLight {
		vec3 direction;
		vec3 skyColor;
		vec3 groundColor;
	};
	uniform HemisphereLight hemisphereLights[ NUM_HEMI_LIGHTS ];
	vec3 getHemisphereLightIrradiance( const in HemisphereLight hemiLight, const in vec3 normal ) {
		float dotNL = dot( normal, hemiLight.direction );
		float hemiDiffuseWeight = 0.5 * dotNL + 0.5;
		vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );
		return irradiance;
	}
#endif`,i2=`#ifdef USE_ENVMAP
	vec3 getIBLIrradiance( const in vec3 normal ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 worldNormal = inverseTransformDirection( normal, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * worldNormal, 1.0 );
			return PI * envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	vec3 getIBLRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness ) {
		#ifdef ENVMAP_TYPE_CUBE_UV
			vec3 reflectVec = reflect( - viewDir, normal );
			reflectVec = normalize( mix( reflectVec, normal, roughness * roughness) );
			reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );
			return envMapColor.rgb * envMapIntensity;
		#else
			return vec3( 0.0 );
		#endif
	}
	#ifdef USE_ANISOTROPY
		vec3 getIBLAnisotropyRadiance( const in vec3 viewDir, const in vec3 normal, const in float roughness, const in vec3 bitangent, const in float anisotropy ) {
			#ifdef ENVMAP_TYPE_CUBE_UV
				vec3 bentNormal = cross( bitangent, viewDir );
				bentNormal = normalize( cross( bentNormal, bitangent ) );
				bentNormal = normalize( mix( bentNormal, normal, pow2( pow2( 1.0 - anisotropy * ( 1.0 - roughness ) ) ) ) );
				return getIBLRadiance( viewDir, bentNormal, roughness );
			#else
				return vec3( 0.0 );
			#endif
		}
	#endif
#endif`,a2=`ToonMaterial material;
material.diffuseColor = diffuseColor.rgb;`,s2=`varying vec3 vViewPosition;
struct ToonMaterial {
	vec3 diffuseColor;
};
void RE_Direct_Toon( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Toon( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in ToonMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_Toon
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Toon`,r2=`BlinnPhongMaterial material;
material.diffuseColor = diffuseColor.rgb;
material.specularColor = specular;
material.specularShininess = shininess;
material.specularStrength = specularStrength;`,o2=`varying vec3 vViewPosition;
struct BlinnPhongMaterial {
	vec3 diffuseColor;
	vec3 specularColor;
	float specularShininess;
	float specularStrength;
};
void RE_Direct_BlinnPhong( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
	reflectedLight.directSpecular += irradiance * BRDF_BlinnPhong( directLight.direction, geometryViewDir, geometryNormal, material.specularColor, material.specularShininess ) * material.specularStrength;
}
void RE_IndirectDiffuse_BlinnPhong( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in BlinnPhongMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
#define RE_Direct				RE_Direct_BlinnPhong
#define RE_IndirectDiffuse		RE_IndirectDiffuse_BlinnPhong`,l2=`PhysicalMaterial material;
material.diffuseColor = diffuseColor.rgb * ( 1.0 - metalnessFactor );
vec3 dxy = max( abs( dFdx( nonPerturbedNormal ) ), abs( dFdy( nonPerturbedNormal ) ) );
float geometryRoughness = max( max( dxy.x, dxy.y ), dxy.z );
material.roughness = max( roughnessFactor, 0.0525 );material.roughness += geometryRoughness;
material.roughness = min( material.roughness, 1.0 );
#ifdef IOR
	material.ior = ior;
	#ifdef USE_SPECULAR
		float specularIntensityFactor = specularIntensity;
		vec3 specularColorFactor = specularColor;
		#ifdef USE_SPECULAR_COLORMAP
			specularColorFactor *= texture2D( specularColorMap, vSpecularColorMapUv ).rgb;
		#endif
		#ifdef USE_SPECULAR_INTENSITYMAP
			specularIntensityFactor *= texture2D( specularIntensityMap, vSpecularIntensityMapUv ).a;
		#endif
		material.specularF90 = mix( specularIntensityFactor, 1.0, metalnessFactor );
	#else
		float specularIntensityFactor = 1.0;
		vec3 specularColorFactor = vec3( 1.0 );
		material.specularF90 = 1.0;
	#endif
	material.specularColor = mix( min( pow2( ( material.ior - 1.0 ) / ( material.ior + 1.0 ) ) * specularColorFactor, vec3( 1.0 ) ) * specularIntensityFactor, diffuseColor.rgb, metalnessFactor );
#else
	material.specularColor = mix( vec3( 0.04 ), diffuseColor.rgb, metalnessFactor );
	material.specularF90 = 1.0;
#endif
#ifdef USE_CLEARCOAT
	material.clearcoat = clearcoat;
	material.clearcoatRoughness = clearcoatRoughness;
	material.clearcoatF0 = vec3( 0.04 );
	material.clearcoatF90 = 1.0;
	#ifdef USE_CLEARCOATMAP
		material.clearcoat *= texture2D( clearcoatMap, vClearcoatMapUv ).x;
	#endif
	#ifdef USE_CLEARCOAT_ROUGHNESSMAP
		material.clearcoatRoughness *= texture2D( clearcoatRoughnessMap, vClearcoatRoughnessMapUv ).y;
	#endif
	material.clearcoat = saturate( material.clearcoat );	material.clearcoatRoughness = max( material.clearcoatRoughness, 0.0525 );
	material.clearcoatRoughness += geometryRoughness;
	material.clearcoatRoughness = min( material.clearcoatRoughness, 1.0 );
#endif
#ifdef USE_DISPERSION
	material.dispersion = dispersion;
#endif
#ifdef USE_IRIDESCENCE
	material.iridescence = iridescence;
	material.iridescenceIOR = iridescenceIOR;
	#ifdef USE_IRIDESCENCEMAP
		material.iridescence *= texture2D( iridescenceMap, vIridescenceMapUv ).r;
	#endif
	#ifdef USE_IRIDESCENCE_THICKNESSMAP
		material.iridescenceThickness = (iridescenceThicknessMaximum - iridescenceThicknessMinimum) * texture2D( iridescenceThicknessMap, vIridescenceThicknessMapUv ).g + iridescenceThicknessMinimum;
	#else
		material.iridescenceThickness = iridescenceThicknessMaximum;
	#endif
#endif
#ifdef USE_SHEEN
	material.sheenColor = sheenColor;
	#ifdef USE_SHEEN_COLORMAP
		material.sheenColor *= texture2D( sheenColorMap, vSheenColorMapUv ).rgb;
	#endif
	material.sheenRoughness = clamp( sheenRoughness, 0.07, 1.0 );
	#ifdef USE_SHEEN_ROUGHNESSMAP
		material.sheenRoughness *= texture2D( sheenRoughnessMap, vSheenRoughnessMapUv ).a;
	#endif
#endif
#ifdef USE_ANISOTROPY
	#ifdef USE_ANISOTROPYMAP
		mat2 anisotropyMat = mat2( anisotropyVector.x, anisotropyVector.y, - anisotropyVector.y, anisotropyVector.x );
		vec3 anisotropyPolar = texture2D( anisotropyMap, vAnisotropyMapUv ).rgb;
		vec2 anisotropyV = anisotropyMat * normalize( 2.0 * anisotropyPolar.rg - vec2( 1.0 ) ) * anisotropyPolar.b;
	#else
		vec2 anisotropyV = anisotropyVector;
	#endif
	material.anisotropy = length( anisotropyV );
	if( material.anisotropy == 0.0 ) {
		anisotropyV = vec2( 1.0, 0.0 );
	} else {
		anisotropyV /= material.anisotropy;
		material.anisotropy = saturate( material.anisotropy );
	}
	material.alphaT = mix( pow2( material.roughness ), 1.0, pow2( material.anisotropy ) );
	material.anisotropyT = tbn[ 0 ] * anisotropyV.x + tbn[ 1 ] * anisotropyV.y;
	material.anisotropyB = tbn[ 1 ] * anisotropyV.x - tbn[ 0 ] * anisotropyV.y;
#endif`,c2=`struct PhysicalMaterial {
	vec3 diffuseColor;
	float roughness;
	vec3 specularColor;
	float specularF90;
	float dispersion;
	#ifdef USE_CLEARCOAT
		float clearcoat;
		float clearcoatRoughness;
		vec3 clearcoatF0;
		float clearcoatF90;
	#endif
	#ifdef USE_IRIDESCENCE
		float iridescence;
		float iridescenceIOR;
		float iridescenceThickness;
		vec3 iridescenceFresnel;
		vec3 iridescenceF0;
	#endif
	#ifdef USE_SHEEN
		vec3 sheenColor;
		float sheenRoughness;
	#endif
	#ifdef IOR
		float ior;
	#endif
	#ifdef USE_TRANSMISSION
		float transmission;
		float transmissionAlpha;
		float thickness;
		float attenuationDistance;
		vec3 attenuationColor;
	#endif
	#ifdef USE_ANISOTROPY
		float anisotropy;
		float alphaT;
		vec3 anisotropyT;
		vec3 anisotropyB;
	#endif
};
vec3 clearcoatSpecularDirect = vec3( 0.0 );
vec3 clearcoatSpecularIndirect = vec3( 0.0 );
vec3 sheenSpecularDirect = vec3( 0.0 );
vec3 sheenSpecularIndirect = vec3(0.0 );
vec3 Schlick_to_F0( const in vec3 f, const in float f90, const in float dotVH ) {
    float x = clamp( 1.0 - dotVH, 0.0, 1.0 );
    float x2 = x * x;
    float x5 = clamp( x * x2 * x2, 0.0, 0.9999 );
    return ( f - vec3( f90 ) * x5 ) / ( 1.0 - x5 );
}
float V_GGX_SmithCorrelated( const in float alpha, const in float dotNL, const in float dotNV ) {
	float a2 = pow2( alpha );
	float gv = dotNL * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNV ) );
	float gl = dotNV * sqrt( a2 + ( 1.0 - a2 ) * pow2( dotNL ) );
	return 0.5 / max( gv + gl, EPSILON );
}
float D_GGX( const in float alpha, const in float dotNH ) {
	float a2 = pow2( alpha );
	float denom = pow2( dotNH ) * ( a2 - 1.0 ) + 1.0;
	return RECIPROCAL_PI * a2 / pow2( denom );
}
#ifdef USE_ANISOTROPY
	float V_GGX_SmithCorrelated_Anisotropic( const in float alphaT, const in float alphaB, const in float dotTV, const in float dotBV, const in float dotTL, const in float dotBL, const in float dotNV, const in float dotNL ) {
		float gv = dotNL * length( vec3( alphaT * dotTV, alphaB * dotBV, dotNV ) );
		float gl = dotNV * length( vec3( alphaT * dotTL, alphaB * dotBL, dotNL ) );
		float v = 0.5 / ( gv + gl );
		return saturate(v);
	}
	float D_GGX_Anisotropic( const in float alphaT, const in float alphaB, const in float dotNH, const in float dotTH, const in float dotBH ) {
		float a2 = alphaT * alphaB;
		highp vec3 v = vec3( alphaB * dotTH, alphaT * dotBH, a2 * dotNH );
		highp float v2 = dot( v, v );
		float w2 = a2 / v2;
		return RECIPROCAL_PI * a2 * pow2 ( w2 );
	}
#endif
#ifdef USE_CLEARCOAT
	vec3 BRDF_GGX_Clearcoat( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material) {
		vec3 f0 = material.clearcoatF0;
		float f90 = material.clearcoatF90;
		float roughness = material.clearcoatRoughness;
		float alpha = pow2( roughness );
		vec3 halfDir = normalize( lightDir + viewDir );
		float dotNL = saturate( dot( normal, lightDir ) );
		float dotNV = saturate( dot( normal, viewDir ) );
		float dotNH = saturate( dot( normal, halfDir ) );
		float dotVH = saturate( dot( viewDir, halfDir ) );
		vec3 F = F_Schlick( f0, f90, dotVH );
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
		return F * ( V * D );
	}
#endif
vec3 BRDF_GGX( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, const in PhysicalMaterial material ) {
	vec3 f0 = material.specularColor;
	float f90 = material.specularF90;
	float roughness = material.roughness;
	float alpha = pow2( roughness );
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float dotVH = saturate( dot( viewDir, halfDir ) );
	vec3 F = F_Schlick( f0, f90, dotVH );
	#ifdef USE_IRIDESCENCE
		F = mix( F, material.iridescenceFresnel, material.iridescence );
	#endif
	#ifdef USE_ANISOTROPY
		float dotTL = dot( material.anisotropyT, lightDir );
		float dotTV = dot( material.anisotropyT, viewDir );
		float dotTH = dot( material.anisotropyT, halfDir );
		float dotBL = dot( material.anisotropyB, lightDir );
		float dotBV = dot( material.anisotropyB, viewDir );
		float dotBH = dot( material.anisotropyB, halfDir );
		float V = V_GGX_SmithCorrelated_Anisotropic( material.alphaT, alpha, dotTV, dotBV, dotTL, dotBL, dotNV, dotNL );
		float D = D_GGX_Anisotropic( material.alphaT, alpha, dotNH, dotTH, dotBH );
	#else
		float V = V_GGX_SmithCorrelated( alpha, dotNL, dotNV );
		float D = D_GGX( alpha, dotNH );
	#endif
	return F * ( V * D );
}
vec2 LTC_Uv( const in vec3 N, const in vec3 V, const in float roughness ) {
	const float LUT_SIZE = 64.0;
	const float LUT_SCALE = ( LUT_SIZE - 1.0 ) / LUT_SIZE;
	const float LUT_BIAS = 0.5 / LUT_SIZE;
	float dotNV = saturate( dot( N, V ) );
	vec2 uv = vec2( roughness, sqrt( 1.0 - dotNV ) );
	uv = uv * LUT_SCALE + LUT_BIAS;
	return uv;
}
float LTC_ClippedSphereFormFactor( const in vec3 f ) {
	float l = length( f );
	return max( ( l * l + f.z ) / ( l + 1.0 ), 0.0 );
}
vec3 LTC_EdgeVectorFormFactor( const in vec3 v1, const in vec3 v2 ) {
	float x = dot( v1, v2 );
	float y = abs( x );
	float a = 0.8543985 + ( 0.4965155 + 0.0145206 * y ) * y;
	float b = 3.4175940 + ( 4.1616724 + y ) * y;
	float v = a / b;
	float theta_sintheta = ( x > 0.0 ) ? v : 0.5 * inversesqrt( max( 1.0 - x * x, 1e-7 ) ) - v;
	return cross( v1, v2 ) * theta_sintheta;
}
vec3 LTC_Evaluate( const in vec3 N, const in vec3 V, const in vec3 P, const in mat3 mInv, const in vec3 rectCoords[ 4 ] ) {
	vec3 v1 = rectCoords[ 1 ] - rectCoords[ 0 ];
	vec3 v2 = rectCoords[ 3 ] - rectCoords[ 0 ];
	vec3 lightNormal = cross( v1, v2 );
	if( dot( lightNormal, P - rectCoords[ 0 ] ) < 0.0 ) return vec3( 0.0 );
	vec3 T1, T2;
	T1 = normalize( V - N * dot( V, N ) );
	T2 = - cross( N, T1 );
	mat3 mat = mInv * transposeMat3( mat3( T1, T2, N ) );
	vec3 coords[ 4 ];
	coords[ 0 ] = mat * ( rectCoords[ 0 ] - P );
	coords[ 1 ] = mat * ( rectCoords[ 1 ] - P );
	coords[ 2 ] = mat * ( rectCoords[ 2 ] - P );
	coords[ 3 ] = mat * ( rectCoords[ 3 ] - P );
	coords[ 0 ] = normalize( coords[ 0 ] );
	coords[ 1 ] = normalize( coords[ 1 ] );
	coords[ 2 ] = normalize( coords[ 2 ] );
	coords[ 3 ] = normalize( coords[ 3 ] );
	vec3 vectorFormFactor = vec3( 0.0 );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 0 ], coords[ 1 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 1 ], coords[ 2 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 2 ], coords[ 3 ] );
	vectorFormFactor += LTC_EdgeVectorFormFactor( coords[ 3 ], coords[ 0 ] );
	float result = LTC_ClippedSphereFormFactor( vectorFormFactor );
	return vec3( result );
}
#if defined( USE_SHEEN )
float D_Charlie( float roughness, float dotNH ) {
	float alpha = pow2( roughness );
	float invAlpha = 1.0 / alpha;
	float cos2h = dotNH * dotNH;
	float sin2h = max( 1.0 - cos2h, 0.0078125 );
	return ( 2.0 + invAlpha ) * pow( sin2h, invAlpha * 0.5 ) / ( 2.0 * PI );
}
float V_Neubelt( float dotNV, float dotNL ) {
	return saturate( 1.0 / ( 4.0 * ( dotNL + dotNV - dotNL * dotNV ) ) );
}
vec3 BRDF_Sheen( const in vec3 lightDir, const in vec3 viewDir, const in vec3 normal, vec3 sheenColor, const in float sheenRoughness ) {
	vec3 halfDir = normalize( lightDir + viewDir );
	float dotNL = saturate( dot( normal, lightDir ) );
	float dotNV = saturate( dot( normal, viewDir ) );
	float dotNH = saturate( dot( normal, halfDir ) );
	float D = D_Charlie( sheenRoughness, dotNH );
	float V = V_Neubelt( dotNV, dotNL );
	return sheenColor * ( D * V );
}
#endif
float IBLSheenBRDF( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	float r2 = roughness * roughness;
	float a = roughness < 0.25 ? -339.2 * r2 + 161.4 * roughness - 25.9 : -8.48 * r2 + 14.3 * roughness - 9.95;
	float b = roughness < 0.25 ? 44.0 * r2 - 23.7 * roughness + 3.26 : 1.97 * r2 - 3.27 * roughness + 0.72;
	float DG = exp( a * dotNV + b ) + ( roughness < 0.25 ? 0.0 : 0.1 * ( roughness - 0.25 ) );
	return saturate( DG * RECIPROCAL_PI );
}
vec2 DFGApprox( const in vec3 normal, const in vec3 viewDir, const in float roughness ) {
	float dotNV = saturate( dot( normal, viewDir ) );
	const vec4 c0 = vec4( - 1, - 0.0275, - 0.572, 0.022 );
	const vec4 c1 = vec4( 1, 0.0425, 1.04, - 0.04 );
	vec4 r = roughness * c0 + c1;
	float a004 = min( r.x * r.x, exp2( - 9.28 * dotNV ) ) * r.x + r.y;
	vec2 fab = vec2( - 1.04, 1.04 ) * a004 + r.zw;
	return fab;
}
vec3 EnvironmentBRDF( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness ) {
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	return specularColor * fab.x + specularF90 * fab.y;
}
#ifdef USE_IRIDESCENCE
void computeMultiscatteringIridescence( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float iridescence, const in vec3 iridescenceF0, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#else
void computeMultiscattering( const in vec3 normal, const in vec3 viewDir, const in vec3 specularColor, const in float specularF90, const in float roughness, inout vec3 singleScatter, inout vec3 multiScatter ) {
#endif
	vec2 fab = DFGApprox( normal, viewDir, roughness );
	#ifdef USE_IRIDESCENCE
		vec3 Fr = mix( specularColor, iridescenceF0, iridescence );
	#else
		vec3 Fr = specularColor;
	#endif
	vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
	float Ess = fab.x + fab.y;
	float Ems = 1.0 - Ess;
	vec3 Favg = Fr + ( 1.0 - Fr ) * 0.047619;	vec3 Fms = FssEss * Favg / ( 1.0 - Ems * Favg );
	singleScatter += FssEss;
	multiScatter += Fms * Ems;
}
#if NUM_RECT_AREA_LIGHTS > 0
	void RE_Direct_RectArea_Physical( const in RectAreaLight rectAreaLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
		vec3 normal = geometryNormal;
		vec3 viewDir = geometryViewDir;
		vec3 position = geometryPosition;
		vec3 lightPos = rectAreaLight.position;
		vec3 halfWidth = rectAreaLight.halfWidth;
		vec3 halfHeight = rectAreaLight.halfHeight;
		vec3 lightColor = rectAreaLight.color;
		float roughness = material.roughness;
		vec3 rectCoords[ 4 ];
		rectCoords[ 0 ] = lightPos + halfWidth - halfHeight;		rectCoords[ 1 ] = lightPos - halfWidth - halfHeight;
		rectCoords[ 2 ] = lightPos - halfWidth + halfHeight;
		rectCoords[ 3 ] = lightPos + halfWidth + halfHeight;
		vec2 uv = LTC_Uv( normal, viewDir, roughness );
		vec4 t1 = texture2D( ltc_1, uv );
		vec4 t2 = texture2D( ltc_2, uv );
		mat3 mInv = mat3(
			vec3( t1.x, 0, t1.y ),
			vec3(    0, 1,    0 ),
			vec3( t1.z, 0, t1.w )
		);
		vec3 fresnel = ( material.specularColor * t2.x + ( vec3( 1.0 ) - material.specularColor ) * t2.y );
		reflectedLight.directSpecular += lightColor * fresnel * LTC_Evaluate( normal, viewDir, position, mInv, rectCoords );
		reflectedLight.directDiffuse += lightColor * material.diffuseColor * LTC_Evaluate( normal, viewDir, position, mat3( 1.0 ), rectCoords );
	}
#endif
void RE_Direct_Physical( const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
	vec3 irradiance = dotNL * directLight.color;
	#ifdef USE_CLEARCOAT
		float dotNLcc = saturate( dot( geometryClearcoatNormal, directLight.direction ) );
		vec3 ccIrradiance = dotNLcc * directLight.color;
		clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat( directLight.direction, geometryViewDir, geometryClearcoatNormal, material );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularDirect += irradiance * BRDF_Sheen( directLight.direction, geometryViewDir, geometryNormal, material.sheenColor, material.sheenRoughness );
	#endif
	reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );
	reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectDiffuse_Physical( const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight ) {
	reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
}
void RE_IndirectSpecular_Physical( const in vec3 radiance, const in vec3 irradiance, const in vec3 clearcoatRadiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight) {
	#ifdef USE_CLEARCOAT
		clearcoatSpecularIndirect += clearcoatRadiance * EnvironmentBRDF( geometryClearcoatNormal, geometryViewDir, material.clearcoatF0, material.clearcoatF90, material.clearcoatRoughness );
	#endif
	#ifdef USE_SHEEN
		sheenSpecularIndirect += irradiance * material.sheenColor * IBLSheenBRDF( geometryNormal, geometryViewDir, material.sheenRoughness );
	#endif
	vec3 singleScattering = vec3( 0.0 );
	vec3 multiScattering = vec3( 0.0 );
	vec3 cosineWeightedIrradiance = irradiance * RECIPROCAL_PI;
	#ifdef USE_IRIDESCENCE
		computeMultiscatteringIridescence( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.iridescence, material.iridescenceFresnel, material.roughness, singleScattering, multiScattering );
	#else
		computeMultiscattering( geometryNormal, geometryViewDir, material.specularColor, material.specularF90, material.roughness, singleScattering, multiScattering );
	#endif
	vec3 totalScattering = singleScattering + multiScattering;
	vec3 diffuse = material.diffuseColor * ( 1.0 - max( max( totalScattering.r, totalScattering.g ), totalScattering.b ) );
	reflectedLight.indirectSpecular += radiance * singleScattering;
	reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;
	reflectedLight.indirectDiffuse += diffuse * cosineWeightedIrradiance;
}
#define RE_Direct				RE_Direct_Physical
#define RE_Direct_RectArea		RE_Direct_RectArea_Physical
#define RE_IndirectDiffuse		RE_IndirectDiffuse_Physical
#define RE_IndirectSpecular		RE_IndirectSpecular_Physical
float computeSpecularOcclusion( const in float dotNV, const in float ambientOcclusion, const in float roughness ) {
	return saturate( pow( dotNV + ambientOcclusion, exp2( - 16.0 * roughness - 1.0 ) ) - 1.0 + ambientOcclusion );
}`,u2=`
vec3 geometryPosition = - vViewPosition;
vec3 geometryNormal = normal;
vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );
vec3 geometryClearcoatNormal = vec3( 0.0 );
#ifdef USE_CLEARCOAT
	geometryClearcoatNormal = clearcoatNormal;
#endif
#ifdef USE_IRIDESCENCE
	float dotNVi = saturate( dot( normal, geometryViewDir ) );
	if ( material.iridescenceThickness == 0.0 ) {
		material.iridescence = 0.0;
	} else {
		material.iridescence = saturate( material.iridescence );
	}
	if ( material.iridescence > 0.0 ) {
		material.iridescenceFresnel = evalIridescence( 1.0, material.iridescenceIOR, dotNVi, material.iridescenceThickness, material.specularColor );
		material.iridescenceF0 = Schlick_to_F0( material.iridescenceFresnel, 1.0, dotNVi );
	}
#endif
IncidentLight directLight;
#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )
	PointLight pointLight;
	#if defined( USE_SHADOWMAP ) && NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
		pointLight = pointLights[ i ];
		getPointLightInfo( pointLight, geometryPosition, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
		pointLightShadow = pointLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getPointShadow( pointShadowMap[ i ], pointLightShadow.shadowMapSize, pointLightShadow.shadowIntensity, pointLightShadow.shadowBias, pointLightShadow.shadowRadius, vPointShadowCoord[ i ], pointLightShadow.shadowCameraNear, pointLightShadow.shadowCameraFar ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )
	SpotLight spotLight;
	vec4 spotColor;
	vec3 spotLightCoord;
	bool inSpotLightMap;
	#if defined( USE_SHADOWMAP ) && NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHTS; i ++ ) {
		spotLight = spotLights[ i ];
		getSpotLightInfo( spotLight, geometryPosition, directLight );
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#define SPOT_LIGHT_MAP_INDEX UNROLLED_LOOP_INDEX
		#elif ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		#define SPOT_LIGHT_MAP_INDEX NUM_SPOT_LIGHT_MAPS
		#else
		#define SPOT_LIGHT_MAP_INDEX ( UNROLLED_LOOP_INDEX - NUM_SPOT_LIGHT_SHADOWS + NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS )
		#endif
		#if ( SPOT_LIGHT_MAP_INDEX < NUM_SPOT_LIGHT_MAPS )
			spotLightCoord = vSpotLightCoord[ i ].xyz / vSpotLightCoord[ i ].w;
			inSpotLightMap = all( lessThan( abs( spotLightCoord * 2. - 1. ), vec3( 1.0 ) ) );
			spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );
			directLight.color = inSpotLightMap ? directLight.color * spotColor.rgb : directLight.color;
		#endif
		#undef SPOT_LIGHT_MAP_INDEX
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
		spotLightShadow = spotLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( spotShadowMap[ i ], spotLightShadow.shadowMapSize, spotLightShadow.shadowIntensity, spotLightShadow.shadowBias, spotLightShadow.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
	DirectionalLight directionalLight;
	#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLightShadow;
	#endif
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
		directionalLight = directionalLights[ i ];
		getDirectionalLightInfo( directionalLight, directLight );
		#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_DIR_LIGHT_SHADOWS )
		directionalLightShadow = directionalLightShadows[ i ];
		directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if ( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )
	RectAreaLight rectAreaLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_RECT_AREA_LIGHTS; i ++ ) {
		rectAreaLight = rectAreaLights[ i ];
		RE_Direct_RectArea( rectAreaLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
	}
	#pragma unroll_loop_end
#endif
#if defined( RE_IndirectDiffuse )
	vec3 iblIrradiance = vec3( 0.0 );
	vec3 irradiance = getAmbientLightIrradiance( ambientLightColor );
	#if defined( USE_LIGHT_PROBES )
		irradiance += getLightProbeIrradiance( lightProbe, geometryNormal );
	#endif
	#if ( NUM_HEMI_LIGHTS > 0 )
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_HEMI_LIGHTS; i ++ ) {
			irradiance += getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );
		}
		#pragma unroll_loop_end
	#endif
#endif
#if defined( RE_IndirectSpecular )
	vec3 radiance = vec3( 0.0 );
	vec3 clearcoatRadiance = vec3( 0.0 );
#endif`,f2=`#if defined( RE_IndirectDiffuse )
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;
		irradiance += lightMapIrradiance;
	#endif
	#if defined( USE_ENVMAP ) && defined( STANDARD ) && defined( ENVMAP_TYPE_CUBE_UV )
		iblIrradiance += getIBLIrradiance( geometryNormal );
	#endif
#endif
#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
	#ifdef USE_ANISOTROPY
		radiance += getIBLAnisotropyRadiance( geometryViewDir, geometryNormal, material.roughness, material.anisotropyB, material.anisotropy );
	#else
		radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );
	#endif
	#ifdef USE_CLEARCOAT
		clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );
	#endif
#endif`,h2=`#if defined( RE_IndirectDiffuse )
	RE_IndirectDiffuse( irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
#if defined( RE_IndirectSpecular )
	RE_IndirectSpecular( radiance, iblIrradiance, clearcoatRadiance, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif`,d2=`#if defined( USE_LOGDEPTHBUF )
	gl_FragDepth = vIsPerspective == 0.0 ? gl_FragCoord.z : log2( vFragDepth ) * logDepthBufFC * 0.5;
#endif`,p2=`#if defined( USE_LOGDEPTHBUF )
	uniform float logDepthBufFC;
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,m2=`#ifdef USE_LOGDEPTHBUF
	varying float vFragDepth;
	varying float vIsPerspective;
#endif`,g2=`#ifdef USE_LOGDEPTHBUF
	vFragDepth = 1.0 + gl_Position.w;
	vIsPerspective = float( isPerspectiveMatrix( projectionMatrix ) );
#endif`,v2=`#ifdef USE_MAP
	vec4 sampledDiffuseColor = texture2D( map, vMapUv );
	#ifdef DECODE_VIDEO_TEXTURE
		sampledDiffuseColor = sRGBTransferEOTF( sampledDiffuseColor );
	#endif
	diffuseColor *= sampledDiffuseColor;
#endif`,_2=`#ifdef USE_MAP
	uniform sampler2D map;
#endif`,x2=`#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
	#if defined( USE_POINTS_UV )
		vec2 uv = vUv;
	#else
		vec2 uv = ( uvTransform * vec3( gl_PointCoord.x, 1.0 - gl_PointCoord.y, 1 ) ).xy;
	#endif
#endif
#ifdef USE_MAP
	diffuseColor *= texture2D( map, uv );
#endif
#ifdef USE_ALPHAMAP
	diffuseColor.a *= texture2D( alphaMap, uv ).g;
#endif`,y2=`#if defined( USE_POINTS_UV )
	varying vec2 vUv;
#else
	#if defined( USE_MAP ) || defined( USE_ALPHAMAP )
		uniform mat3 uvTransform;
	#endif
#endif
#ifdef USE_MAP
	uniform sampler2D map;
#endif
#ifdef USE_ALPHAMAP
	uniform sampler2D alphaMap;
#endif`,S2=`float metalnessFactor = metalness;
#ifdef USE_METALNESSMAP
	vec4 texelMetalness = texture2D( metalnessMap, vMetalnessMapUv );
	metalnessFactor *= texelMetalness.b;
#endif`,M2=`#ifdef USE_METALNESSMAP
	uniform sampler2D metalnessMap;
#endif`,E2=`#ifdef USE_INSTANCING_MORPH
	float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	float morphTargetBaseInfluence = texelFetch( morphTexture, ivec2( 0, gl_InstanceID ), 0 ).r;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		morphTargetInfluences[i] =  texelFetch( morphTexture, ivec2( i + 1, gl_InstanceID ), 0 ).r;
	}
#endif`,b2=`#if defined( USE_MORPHCOLORS )
	vColor *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		#if defined( USE_COLOR_ALPHA )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ) * morphTargetInfluences[ i ];
		#elif defined( USE_COLOR )
			if ( morphTargetInfluences[ i ] != 0.0 ) vColor += getMorph( gl_VertexID, i, 2 ).rgb * morphTargetInfluences[ i ];
		#endif
	}
#endif`,T2=`#ifdef USE_MORPHNORMALS
	objectNormal *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) objectNormal += getMorph( gl_VertexID, i, 1 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,A2=`#ifdef USE_MORPHTARGETS
	#ifndef USE_INSTANCING_MORPH
		uniform float morphTargetBaseInfluence;
		uniform float morphTargetInfluences[ MORPHTARGETS_COUNT ];
	#endif
	uniform sampler2DArray morphTargetsTexture;
	uniform ivec2 morphTargetsTextureSize;
	vec4 getMorph( const in int vertexIndex, const in int morphTargetIndex, const in int offset ) {
		int texelIndex = vertexIndex * MORPHTARGETS_TEXTURE_STRIDE + offset;
		int y = texelIndex / morphTargetsTextureSize.x;
		int x = texelIndex - y * morphTargetsTextureSize.x;
		ivec3 morphUV = ivec3( x, y, morphTargetIndex );
		return texelFetch( morphTargetsTexture, morphUV, 0 );
	}
#endif`,R2=`#ifdef USE_MORPHTARGETS
	transformed *= morphTargetBaseInfluence;
	for ( int i = 0; i < MORPHTARGETS_COUNT; i ++ ) {
		if ( morphTargetInfluences[ i ] != 0.0 ) transformed += getMorph( gl_VertexID, i, 0 ).xyz * morphTargetInfluences[ i ];
	}
#endif`,w2=`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
#ifdef FLAT_SHADED
	vec3 fdx = dFdx( vViewPosition );
	vec3 fdy = dFdy( vViewPosition );
	vec3 normal = normalize( cross( fdx, fdy ) );
#else
	vec3 normal = normalize( vNormal );
	#ifdef DOUBLE_SIDED
		normal *= faceDirection;
	#endif
#endif
#if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY )
	#ifdef USE_TANGENT
		mat3 tbn = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn = getTangentFrame( - vViewPosition, normal,
		#if defined( USE_NORMALMAP )
			vNormalMapUv
		#elif defined( USE_CLEARCOAT_NORMALMAP )
			vClearcoatNormalMapUv
		#else
			vUv
		#endif
		);
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn[0] *= faceDirection;
		tbn[1] *= faceDirection;
	#endif
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	#ifdef USE_TANGENT
		mat3 tbn2 = mat3( normalize( vTangent ), normalize( vBitangent ), normal );
	#else
		mat3 tbn2 = getTangentFrame( - vViewPosition, normal, vClearcoatNormalMapUv );
	#endif
	#if defined( DOUBLE_SIDED ) && ! defined( FLAT_SHADED )
		tbn2[0] *= faceDirection;
		tbn2[1] *= faceDirection;
	#endif
#endif
vec3 nonPerturbedNormal = normal;`,C2=`#ifdef USE_NORMALMAP_OBJECTSPACE
	normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	#ifdef FLIP_SIDED
		normal = - normal;
	#endif
	#ifdef DOUBLE_SIDED
		normal = normal * faceDirection;
	#endif
	normal = normalize( normalMatrix * normal );
#elif defined( USE_NORMALMAP_TANGENTSPACE )
	vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;
	mapN.xy *= normalScale;
	normal = normalize( tbn * mapN );
#elif defined( USE_BUMPMAP )
	normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );
#endif`,D2=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,U2=`#ifndef FLAT_SHADED
	varying vec3 vNormal;
	#ifdef USE_TANGENT
		varying vec3 vTangent;
		varying vec3 vBitangent;
	#endif
#endif`,N2=`#ifndef FLAT_SHADED
	vNormal = normalize( transformedNormal );
	#ifdef USE_TANGENT
		vTangent = normalize( transformedTangent );
		vBitangent = normalize( cross( vNormal, vTangent ) * tangent.w );
	#endif
#endif`,L2=`#ifdef USE_NORMALMAP
	uniform sampler2D normalMap;
	uniform vec2 normalScale;
#endif
#ifdef USE_NORMALMAP_OBJECTSPACE
	uniform mat3 normalMatrix;
#endif
#if ! defined ( USE_TANGENT ) && ( defined ( USE_NORMALMAP_TANGENTSPACE ) || defined ( USE_CLEARCOAT_NORMALMAP ) || defined( USE_ANISOTROPY ) )
	mat3 getTangentFrame( vec3 eye_pos, vec3 surf_norm, vec2 uv ) {
		vec3 q0 = dFdx( eye_pos.xyz );
		vec3 q1 = dFdy( eye_pos.xyz );
		vec2 st0 = dFdx( uv.st );
		vec2 st1 = dFdy( uv.st );
		vec3 N = surf_norm;
		vec3 q1perp = cross( q1, N );
		vec3 q0perp = cross( N, q0 );
		vec3 T = q1perp * st0.x + q0perp * st1.x;
		vec3 B = q1perp * st0.y + q0perp * st1.y;
		float det = max( dot( T, T ), dot( B, B ) );
		float scale = ( det == 0.0 ) ? 0.0 : inversesqrt( det );
		return mat3( T * scale, B * scale, N );
	}
#endif`,O2=`#ifdef USE_CLEARCOAT
	vec3 clearcoatNormal = nonPerturbedNormal;
#endif`,P2=`#ifdef USE_CLEARCOAT_NORMALMAP
	vec3 clearcoatMapN = texture2D( clearcoatNormalMap, vClearcoatNormalMapUv ).xyz * 2.0 - 1.0;
	clearcoatMapN.xy *= clearcoatNormalScale;
	clearcoatNormal = normalize( tbn2 * clearcoatMapN );
#endif`,z2=`#ifdef USE_CLEARCOATMAP
	uniform sampler2D clearcoatMap;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform sampler2D clearcoatNormalMap;
	uniform vec2 clearcoatNormalScale;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform sampler2D clearcoatRoughnessMap;
#endif`,B2=`#ifdef USE_IRIDESCENCEMAP
	uniform sampler2D iridescenceMap;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform sampler2D iridescenceThicknessMap;
#endif`,I2=`#ifdef OPAQUE
diffuseColor.a = 1.0;
#endif
#ifdef USE_TRANSMISSION
diffuseColor.a *= material.transmissionAlpha;
#endif
gl_FragColor = vec4( outgoingLight, diffuseColor.a );`,F2=`vec3 packNormalToRGB( const in vec3 normal ) {
	return normalize( normal ) * 0.5 + 0.5;
}
vec3 unpackRGBToNormal( const in vec3 rgb ) {
	return 2.0 * rgb.xyz - 1.0;
}
const float PackUpscale = 256. / 255.;const float UnpackDownscale = 255. / 256.;const float ShiftRight8 = 1. / 256.;
const float Inv255 = 1. / 255.;
const vec4 PackFactors = vec4( 1.0, 256.0, 256.0 * 256.0, 256.0 * 256.0 * 256.0 );
const vec2 UnpackFactors2 = vec2( UnpackDownscale, 1.0 / PackFactors.g );
const vec3 UnpackFactors3 = vec3( UnpackDownscale / PackFactors.rg, 1.0 / PackFactors.b );
const vec4 UnpackFactors4 = vec4( UnpackDownscale / PackFactors.rgb, 1.0 / PackFactors.a );
vec4 packDepthToRGBA( const in float v ) {
	if( v <= 0.0 )
		return vec4( 0., 0., 0., 0. );
	if( v >= 1.0 )
		return vec4( 1., 1., 1., 1. );
	float vuf;
	float af = modf( v * PackFactors.a, vuf );
	float bf = modf( vuf * ShiftRight8, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec4( vuf * Inv255, gf * PackUpscale, bf * PackUpscale, af );
}
vec3 packDepthToRGB( const in float v ) {
	if( v <= 0.0 )
		return vec3( 0., 0., 0. );
	if( v >= 1.0 )
		return vec3( 1., 1., 1. );
	float vuf;
	float bf = modf( v * PackFactors.b, vuf );
	float gf = modf( vuf * ShiftRight8, vuf );
	return vec3( vuf * Inv255, gf * PackUpscale, bf );
}
vec2 packDepthToRG( const in float v ) {
	if( v <= 0.0 )
		return vec2( 0., 0. );
	if( v >= 1.0 )
		return vec2( 1., 1. );
	float vuf;
	float gf = modf( v * 256., vuf );
	return vec2( vuf * Inv255, gf );
}
float unpackRGBAToDepth( const in vec4 v ) {
	return dot( v, UnpackFactors4 );
}
float unpackRGBToDepth( const in vec3 v ) {
	return dot( v, UnpackFactors3 );
}
float unpackRGToDepth( const in vec2 v ) {
	return v.r * UnpackFactors2.r + v.g * UnpackFactors2.g;
}
vec4 pack2HalfToRGBA( const in vec2 v ) {
	vec4 r = vec4( v.x, fract( v.x * 255.0 ), v.y, fract( v.y * 255.0 ) );
	return vec4( r.x - r.y / 255.0, r.y, r.z - r.w / 255.0, r.w );
}
vec2 unpackRGBATo2Half( const in vec4 v ) {
	return vec2( v.x + ( v.y / 255.0 ), v.z + ( v.w / 255.0 ) );
}
float viewZToOrthographicDepth( const in float viewZ, const in float near, const in float far ) {
	return ( viewZ + near ) / ( near - far );
}
float orthographicDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return depth * ( near - far ) - near;
}
float viewZToPerspectiveDepth( const in float viewZ, const in float near, const in float far ) {
	return ( ( near + viewZ ) * far ) / ( ( far - near ) * viewZ );
}
float perspectiveDepthToViewZ( const in float depth, const in float near, const in float far ) {
	return ( near * far ) / ( ( far - near ) * depth - far );
}`,H2=`#ifdef PREMULTIPLIED_ALPHA
	gl_FragColor.rgb *= gl_FragColor.a;
#endif`,k2=`vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
	mvPosition = batchingMatrix * mvPosition;
#endif
#ifdef USE_INSTANCING
	mvPosition = instanceMatrix * mvPosition;
#endif
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`,G2=`#ifdef DITHERING
	gl_FragColor.rgb = dithering( gl_FragColor.rgb );
#endif`,V2=`#ifdef DITHERING
	vec3 dithering( vec3 color ) {
		float grid_position = rand( gl_FragCoord.xy );
		vec3 dither_shift_RGB = vec3( 0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0 );
		dither_shift_RGB = mix( 2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position );
		return color + dither_shift_RGB;
	}
#endif`,X2=`float roughnessFactor = roughness;
#ifdef USE_ROUGHNESSMAP
	vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
	roughnessFactor *= texelRoughness.g;
#endif`,j2=`#ifdef USE_ROUGHNESSMAP
	uniform sampler2D roughnessMap;
#endif`,W2=`#if NUM_SPOT_LIGHT_COORDS > 0
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#if NUM_SPOT_LIGHT_MAPS > 0
	uniform sampler2D spotLightMap[ NUM_SPOT_LIGHT_MAPS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		uniform sampler2D spotShadowMap[ NUM_SPOT_LIGHT_SHADOWS ];
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform sampler2D pointShadowMap[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
	float texture2DCompare( sampler2D depths, vec2 uv, float compare ) {
		float depth = unpackRGBAToDepth( texture2D( depths, uv ) );
		#ifdef USE_REVERSEDEPTHBUF
			return step( depth, compare );
		#else
			return step( compare, depth );
		#endif
	}
	vec2 texture2DDistribution( sampler2D shadow, vec2 uv ) {
		return unpackRGBATo2Half( texture2D( shadow, uv ) );
	}
	float VSMShadow (sampler2D shadow, vec2 uv, float compare ){
		float occlusion = 1.0;
		vec2 distribution = texture2DDistribution( shadow, uv );
		#ifdef USE_REVERSEDEPTHBUF
			float hard_shadow = step( distribution.x, compare );
		#else
			float hard_shadow = step( compare , distribution.x );
		#endif
		if (hard_shadow != 1.0 ) {
			float distance = compare - distribution.x ;
			float variance = max( 0.00000, distribution.y * distribution.y );
			float softness_probability = variance / (variance + distance * distance );			softness_probability = clamp( ( softness_probability - 0.3 ) / ( 0.95 - 0.3 ), 0.0, 1.0 );			occlusion = clamp( max( hard_shadow, softness_probability ), 0.0, 1.0 );
		}
		return occlusion;
	}
	float getShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		float shadow = 1.0;
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
		bool frustumTest = inFrustum && shadowCoord.z <= 1.0;
		if ( frustumTest ) {
		#if defined( SHADOWMAP_TYPE_PCF )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx0 = - texelSize.x * shadowRadius;
			float dy0 = - texelSize.y * shadowRadius;
			float dx1 = + texelSize.x * shadowRadius;
			float dy1 = + texelSize.y * shadowRadius;
			float dx2 = dx0 / 2.0;
			float dy2 = dy0 / 2.0;
			float dx3 = dx1 / 2.0;
			float dy3 = dy1 / 2.0;
			shadow = (
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy2 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3, dy3 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( 0.0, dy1 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1, dy1 ), shadowCoord.z )
			) * ( 1.0 / 17.0 );
		#elif defined( SHADOWMAP_TYPE_PCF_SOFT )
			vec2 texelSize = vec2( 1.0 ) / shadowMapSize;
			float dx = texelSize.x;
			float dy = texelSize.y;
			vec2 uv = shadowCoord.xy;
			vec2 f = fract( uv * shadowMapSize + 0.5 );
			uv -= f * texelSize;
			shadow = (
				texture2DCompare( shadowMap, uv, shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( dx, 0.0 ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + vec2( 0.0, dy ), shadowCoord.z ) +
				texture2DCompare( shadowMap, uv + texelSize, shadowCoord.z ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, 0.0 ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 0.0 ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( -dx, dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, dy ), shadowCoord.z ),
					 f.x ) +
				mix( texture2DCompare( shadowMap, uv + vec2( 0.0, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( 0.0, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( texture2DCompare( shadowMap, uv + vec2( dx, -dy ), shadowCoord.z ),
					 texture2DCompare( shadowMap, uv + vec2( dx, 2.0 * dy ), shadowCoord.z ),
					 f.y ) +
				mix( mix( texture2DCompare( shadowMap, uv + vec2( -dx, -dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, -dy ), shadowCoord.z ),
						  f.x ),
					 mix( texture2DCompare( shadowMap, uv + vec2( -dx, 2.0 * dy ), shadowCoord.z ),
						  texture2DCompare( shadowMap, uv + vec2( 2.0 * dx, 2.0 * dy ), shadowCoord.z ),
						  f.x ),
					 f.y )
			) * ( 1.0 / 9.0 );
		#elif defined( SHADOWMAP_TYPE_VSM )
			shadow = VSMShadow( shadowMap, shadowCoord.xy, shadowCoord.z );
		#else
			shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );
		#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
	vec2 cubeToUV( vec3 v, float texelSizeY ) {
		vec3 absV = abs( v );
		float scaleToCube = 1.0 / max( absV.x, max( absV.y, absV.z ) );
		absV *= scaleToCube;
		v *= scaleToCube * ( 1.0 - 2.0 * texelSizeY );
		vec2 planar = v.xy;
		float almostATexel = 1.5 * texelSizeY;
		float almostOne = 1.0 - almostATexel;
		if ( absV.z >= almostOne ) {
			if ( v.z > 0.0 )
				planar.x = 4.0 - v.x;
		} else if ( absV.x >= almostOne ) {
			float signX = sign( v.x );
			planar.x = v.z * signX + 2.0 * signX;
		} else if ( absV.y >= almostOne ) {
			float signY = sign( v.y );
			planar.x = v.x + 2.0 * signY + 2.0;
			planar.y = v.z * signY - 2.0;
		}
		return vec2( 0.125, 0.25 ) * planar + vec2( 0.375, 0.75 );
	}
	float getPointShadow( sampler2D shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord, float shadowCameraNear, float shadowCameraFar ) {
		float shadow = 1.0;
		vec3 lightToPosition = shadowCoord.xyz;
		
		float lightToPositionLength = length( lightToPosition );
		if ( lightToPositionLength - shadowCameraFar <= 0.0 && lightToPositionLength - shadowCameraNear >= 0.0 ) {
			float dp = ( lightToPositionLength - shadowCameraNear ) / ( shadowCameraFar - shadowCameraNear );			dp += shadowBias;
			vec3 bd3D = normalize( lightToPosition );
			vec2 texelSize = vec2( 1.0 ) / ( shadowMapSize * vec2( 4.0, 2.0 ) );
			#if defined( SHADOWMAP_TYPE_PCF ) || defined( SHADOWMAP_TYPE_PCF_SOFT ) || defined( SHADOWMAP_TYPE_VSM )
				vec2 offset = vec2( - 1, 1 ) * shadowRadius * texelSize.y;
				shadow = (
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yyx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxy, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.xxx, texelSize.y ), dp ) +
					texture2DCompare( shadowMap, cubeToUV( bd3D + offset.yxx, texelSize.y ), dp )
				) * ( 1.0 / 9.0 );
			#else
				shadow = texture2DCompare( shadowMap, cubeToUV( bd3D, texelSize.y ), dp );
			#endif
		}
		return mix( 1.0, shadow, shadowIntensity );
	}
#endif`,q2=`#if NUM_SPOT_LIGHT_COORDS > 0
	uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
	varying vec4 vSpotLightCoord[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
		uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
		varying vec4 vDirectionalShadowCoord[ NUM_DIR_LIGHT_SHADOWS ];
		struct DirectionalLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform DirectionalLightShadow directionalLightShadows[ NUM_DIR_LIGHT_SHADOWS ];
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
		struct SpotLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
		};
		uniform SpotLightShadow spotLightShadows[ NUM_SPOT_LIGHT_SHADOWS ];
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
		varying vec4 vPointShadowCoord[ NUM_POINT_LIGHT_SHADOWS ];
		struct PointLightShadow {
			float shadowIntensity;
			float shadowBias;
			float shadowNormalBias;
			float shadowRadius;
			vec2 shadowMapSize;
			float shadowCameraNear;
			float shadowCameraFar;
		};
		uniform PointLightShadow pointLightShadows[ NUM_POINT_LIGHT_SHADOWS ];
	#endif
#endif`,Y2=`#if ( defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 ) ) || ( NUM_SPOT_LIGHT_COORDS > 0 )
	vec3 shadowWorldNormal = inverseTransformDirection( transformedNormal, viewMatrix );
	vec4 shadowWorldPosition;
#endif
#if defined( USE_SHADOWMAP )
	#if NUM_DIR_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * directionalLightShadows[ i ].shadowNormalBias, 0 );
			vDirectionalShadowCoord[ i ] = directionalShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
		#pragma unroll_loop_start
		for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
			shadowWorldPosition = worldPosition + vec4( shadowWorldNormal * pointLightShadows[ i ].shadowNormalBias, 0 );
			vPointShadowCoord[ i ] = pointShadowMatrix[ i ] * shadowWorldPosition;
		}
		#pragma unroll_loop_end
	#endif
#endif
#if NUM_SPOT_LIGHT_COORDS > 0
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_COORDS; i ++ ) {
		shadowWorldPosition = worldPosition;
		#if ( defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS )
			shadowWorldPosition.xyz += shadowWorldNormal * spotLightShadows[ i ].shadowNormalBias;
		#endif
		vSpotLightCoord[ i ] = spotLightMatrix[ i ] * shadowWorldPosition;
	}
	#pragma unroll_loop_end
#endif`,Z2=`float getShadowMask() {
	float shadow = 1.0;
	#ifdef USE_SHADOWMAP
	#if NUM_DIR_LIGHT_SHADOWS > 0
	DirectionalLightShadow directionalLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_DIR_LIGHT_SHADOWS; i ++ ) {
		directionalLight = directionalLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( directionalShadowMap[ i ], directionalLight.shadowMapSize, directionalLight.shadowIntensity, directionalLight.shadowBias, directionalLight.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_SPOT_LIGHT_SHADOWS > 0
	SpotLightShadow spotLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_SPOT_LIGHT_SHADOWS; i ++ ) {
		spotLight = spotLightShadows[ i ];
		shadow *= receiveShadow ? getShadow( spotShadowMap[ i ], spotLight.shadowMapSize, spotLight.shadowIntensity, spotLight.shadowBias, spotLight.shadowRadius, vSpotLightCoord[ i ] ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#if NUM_POINT_LIGHT_SHADOWS > 0
	PointLightShadow pointLight;
	#pragma unroll_loop_start
	for ( int i = 0; i < NUM_POINT_LIGHT_SHADOWS; i ++ ) {
		pointLight = pointLightShadows[ i ];
		shadow *= receiveShadow ? getPointShadow( pointShadowMap[ i ], pointLight.shadowMapSize, pointLight.shadowIntensity, pointLight.shadowBias, pointLight.shadowRadius, vPointShadowCoord[ i ], pointLight.shadowCameraNear, pointLight.shadowCameraFar ) : 1.0;
	}
	#pragma unroll_loop_end
	#endif
	#endif
	return shadow;
}`,K2=`#ifdef USE_SKINNING
	mat4 boneMatX = getBoneMatrix( skinIndex.x );
	mat4 boneMatY = getBoneMatrix( skinIndex.y );
	mat4 boneMatZ = getBoneMatrix( skinIndex.z );
	mat4 boneMatW = getBoneMatrix( skinIndex.w );
#endif`,Q2=`#ifdef USE_SKINNING
	uniform mat4 bindMatrix;
	uniform mat4 bindMatrixInverse;
	uniform highp sampler2D boneTexture;
	mat4 getBoneMatrix( const in float i ) {
		int size = textureSize( boneTexture, 0 ).x;
		int j = int( i ) * 4;
		int x = j % size;
		int y = j / size;
		vec4 v1 = texelFetch( boneTexture, ivec2( x, y ), 0 );
		vec4 v2 = texelFetch( boneTexture, ivec2( x + 1, y ), 0 );
		vec4 v3 = texelFetch( boneTexture, ivec2( x + 2, y ), 0 );
		vec4 v4 = texelFetch( boneTexture, ivec2( x + 3, y ), 0 );
		return mat4( v1, v2, v3, v4 );
	}
#endif`,J2=`#ifdef USE_SKINNING
	vec4 skinVertex = bindMatrix * vec4( transformed, 1.0 );
	vec4 skinned = vec4( 0.0 );
	skinned += boneMatX * skinVertex * skinWeight.x;
	skinned += boneMatY * skinVertex * skinWeight.y;
	skinned += boneMatZ * skinVertex * skinWeight.z;
	skinned += boneMatW * skinVertex * skinWeight.w;
	transformed = ( bindMatrixInverse * skinned ).xyz;
#endif`,$2=`#ifdef USE_SKINNING
	mat4 skinMatrix = mat4( 0.0 );
	skinMatrix += skinWeight.x * boneMatX;
	skinMatrix += skinWeight.y * boneMatY;
	skinMatrix += skinWeight.z * boneMatZ;
	skinMatrix += skinWeight.w * boneMatW;
	skinMatrix = bindMatrixInverse * skinMatrix * bindMatrix;
	objectNormal = vec4( skinMatrix * vec4( objectNormal, 0.0 ) ).xyz;
	#ifdef USE_TANGENT
		objectTangent = vec4( skinMatrix * vec4( objectTangent, 0.0 ) ).xyz;
	#endif
#endif`,tb=`float specularStrength;
#ifdef USE_SPECULARMAP
	vec4 texelSpecular = texture2D( specularMap, vSpecularMapUv );
	specularStrength = texelSpecular.r;
#else
	specularStrength = 1.0;
#endif`,eb=`#ifdef USE_SPECULARMAP
	uniform sampler2D specularMap;
#endif`,nb=`#if defined( TONE_MAPPING )
	gl_FragColor.rgb = toneMapping( gl_FragColor.rgb );
#endif`,ib=`#ifndef saturate
#define saturate( a ) clamp( a, 0.0, 1.0 )
#endif
uniform float toneMappingExposure;
vec3 LinearToneMapping( vec3 color ) {
	return saturate( toneMappingExposure * color );
}
vec3 ReinhardToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	return saturate( color / ( vec3( 1.0 ) + color ) );
}
vec3 CineonToneMapping( vec3 color ) {
	color *= toneMappingExposure;
	color = max( vec3( 0.0 ), color - 0.004 );
	return pow( ( color * ( 6.2 * color + 0.5 ) ) / ( color * ( 6.2 * color + 1.7 ) + 0.06 ), vec3( 2.2 ) );
}
vec3 RRTAndODTFit( vec3 v ) {
	vec3 a = v * ( v + 0.0245786 ) - 0.000090537;
	vec3 b = v * ( 0.983729 * v + 0.4329510 ) + 0.238081;
	return a / b;
}
vec3 ACESFilmicToneMapping( vec3 color ) {
	const mat3 ACESInputMat = mat3(
		vec3( 0.59719, 0.07600, 0.02840 ),		vec3( 0.35458, 0.90834, 0.13383 ),
		vec3( 0.04823, 0.01566, 0.83777 )
	);
	const mat3 ACESOutputMat = mat3(
		vec3(  1.60475, -0.10208, -0.00327 ),		vec3( -0.53108,  1.10813, -0.07276 ),
		vec3( -0.07367, -0.00605,  1.07602 )
	);
	color *= toneMappingExposure / 0.6;
	color = ACESInputMat * color;
	color = RRTAndODTFit( color );
	color = ACESOutputMat * color;
	return saturate( color );
}
const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
	vec3( 1.6605, - 0.1246, - 0.0182 ),
	vec3( - 0.5876, 1.1329, - 0.1006 ),
	vec3( - 0.0728, - 0.0083, 1.1187 )
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
	vec3( 0.6274, 0.0691, 0.0164 ),
	vec3( 0.3293, 0.9195, 0.0880 ),
	vec3( 0.0433, 0.0113, 0.8956 )
);
vec3 agxDefaultContrastApprox( vec3 x ) {
	vec3 x2 = x * x;
	vec3 x4 = x2 * x2;
	return + 15.5 * x4 * x2
		- 40.14 * x4 * x
		+ 31.96 * x4
		- 6.868 * x2 * x
		+ 0.4298 * x2
		+ 0.1191 * x
		- 0.00232;
}
vec3 AgXToneMapping( vec3 color ) {
	const mat3 AgXInsetMatrix = mat3(
		vec3( 0.856627153315983, 0.137318972929847, 0.11189821299995 ),
		vec3( 0.0951212405381588, 0.761241990602591, 0.0767994186031903 ),
		vec3( 0.0482516061458583, 0.101439036467562, 0.811302368396859 )
	);
	const mat3 AgXOutsetMatrix = mat3(
		vec3( 1.1271005818144368, - 0.1413297634984383, - 0.14132976349843826 ),
		vec3( - 0.11060664309660323, 1.157823702216272, - 0.11060664309660294 ),
		vec3( - 0.016493938717834573, - 0.016493938717834257, 1.2519364065950405 )
	);
	const float AgxMinEv = - 12.47393;	const float AgxMaxEv = 4.026069;
	color *= toneMappingExposure;
	color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
	color = AgXInsetMatrix * color;
	color = max( color, 1e-10 );	color = log2( color );
	color = ( color - AgxMinEv ) / ( AgxMaxEv - AgxMinEv );
	color = clamp( color, 0.0, 1.0 );
	color = agxDefaultContrastApprox( color );
	color = AgXOutsetMatrix * color;
	color = pow( max( vec3( 0.0 ), color ), vec3( 2.2 ) );
	color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
	color = clamp( color, 0.0, 1.0 );
	return color;
}
vec3 NeutralToneMapping( vec3 color ) {
	const float StartCompression = 0.8 - 0.04;
	const float Desaturation = 0.15;
	color *= toneMappingExposure;
	float x = min( color.r, min( color.g, color.b ) );
	float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
	color -= offset;
	float peak = max( color.r, max( color.g, color.b ) );
	if ( peak < StartCompression ) return color;
	float d = 1. - StartCompression;
	float newPeak = 1. - d * d / ( peak + d - StartCompression );
	color *= newPeak / peak;
	float g = 1. - 1. / ( Desaturation * ( peak - newPeak ) + 1. );
	return mix( color, vec3( newPeak ), g );
}
vec3 CustomToneMapping( vec3 color ) { return color; }`,ab=`#ifdef USE_TRANSMISSION
	material.transmission = transmission;
	material.transmissionAlpha = 1.0;
	material.thickness = thickness;
	material.attenuationDistance = attenuationDistance;
	material.attenuationColor = attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		material.transmission *= texture2D( transmissionMap, vTransmissionMapUv ).r;
	#endif
	#ifdef USE_THICKNESSMAP
		material.thickness *= texture2D( thicknessMap, vThicknessMapUv ).g;
	#endif
	vec3 pos = vWorldPosition;
	vec3 v = normalize( cameraPosition - pos );
	vec3 n = inverseTransformDirection( normal, viewMatrix );
	vec4 transmitted = getIBLVolumeRefraction(
		n, v, material.roughness, material.diffuseColor, material.specularColor, material.specularF90,
		pos, modelMatrix, viewMatrix, projectionMatrix, material.dispersion, material.ior, material.thickness,
		material.attenuationColor, material.attenuationDistance );
	material.transmissionAlpha = mix( material.transmissionAlpha, transmitted.a, material.transmission );
	totalDiffuse = mix( totalDiffuse, transmitted.rgb, material.transmission );
#endif`,sb=`#ifdef USE_TRANSMISSION
	uniform float transmission;
	uniform float thickness;
	uniform float attenuationDistance;
	uniform vec3 attenuationColor;
	#ifdef USE_TRANSMISSIONMAP
		uniform sampler2D transmissionMap;
	#endif
	#ifdef USE_THICKNESSMAP
		uniform sampler2D thicknessMap;
	#endif
	uniform vec2 transmissionSamplerSize;
	uniform sampler2D transmissionSamplerMap;
	uniform mat4 modelMatrix;
	uniform mat4 projectionMatrix;
	varying vec3 vWorldPosition;
	float w0( float a ) {
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - a + 3.0 ) - 3.0 ) + 1.0 );
	}
	float w1( float a ) {
		return ( 1.0 / 6.0 ) * ( a *  a * ( 3.0 * a - 6.0 ) + 4.0 );
	}
	float w2( float a ){
		return ( 1.0 / 6.0 ) * ( a * ( a * ( - 3.0 * a + 3.0 ) + 3.0 ) + 1.0 );
	}
	float w3( float a ) {
		return ( 1.0 / 6.0 ) * ( a * a * a );
	}
	float g0( float a ) {
		return w0( a ) + w1( a );
	}
	float g1( float a ) {
		return w2( a ) + w3( a );
	}
	float h0( float a ) {
		return - 1.0 + w1( a ) / ( w0( a ) + w1( a ) );
	}
	float h1( float a ) {
		return 1.0 + w3( a ) / ( w2( a ) + w3( a ) );
	}
	vec4 bicubic( sampler2D tex, vec2 uv, vec4 texelSize, float lod ) {
		uv = uv * texelSize.zw + 0.5;
		vec2 iuv = floor( uv );
		vec2 fuv = fract( uv );
		float g0x = g0( fuv.x );
		float g1x = g1( fuv.x );
		float h0x = h0( fuv.x );
		float h1x = h1( fuv.x );
		float h0y = h0( fuv.y );
		float h1y = h1( fuv.y );
		vec2 p0 = ( vec2( iuv.x + h0x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p1 = ( vec2( iuv.x + h1x, iuv.y + h0y ) - 0.5 ) * texelSize.xy;
		vec2 p2 = ( vec2( iuv.x + h0x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		vec2 p3 = ( vec2( iuv.x + h1x, iuv.y + h1y ) - 0.5 ) * texelSize.xy;
		return g0( fuv.y ) * ( g0x * textureLod( tex, p0, lod ) + g1x * textureLod( tex, p1, lod ) ) +
			g1( fuv.y ) * ( g0x * textureLod( tex, p2, lod ) + g1x * textureLod( tex, p3, lod ) );
	}
	vec4 textureBicubic( sampler2D sampler, vec2 uv, float lod ) {
		vec2 fLodSize = vec2( textureSize( sampler, int( lod ) ) );
		vec2 cLodSize = vec2( textureSize( sampler, int( lod + 1.0 ) ) );
		vec2 fLodSizeInv = 1.0 / fLodSize;
		vec2 cLodSizeInv = 1.0 / cLodSize;
		vec4 fSample = bicubic( sampler, uv, vec4( fLodSizeInv, fLodSize ), floor( lod ) );
		vec4 cSample = bicubic( sampler, uv, vec4( cLodSizeInv, cLodSize ), ceil( lod ) );
		return mix( fSample, cSample, fract( lod ) );
	}
	vec3 getVolumeTransmissionRay( const in vec3 n, const in vec3 v, const in float thickness, const in float ior, const in mat4 modelMatrix ) {
		vec3 refractionVector = refract( - v, normalize( n ), 1.0 / ior );
		vec3 modelScale;
		modelScale.x = length( vec3( modelMatrix[ 0 ].xyz ) );
		modelScale.y = length( vec3( modelMatrix[ 1 ].xyz ) );
		modelScale.z = length( vec3( modelMatrix[ 2 ].xyz ) );
		return normalize( refractionVector ) * thickness * modelScale;
	}
	float applyIorToRoughness( const in float roughness, const in float ior ) {
		return roughness * clamp( ior * 2.0 - 2.0, 0.0, 1.0 );
	}
	vec4 getTransmissionSample( const in vec2 fragCoord, const in float roughness, const in float ior ) {
		float lod = log2( transmissionSamplerSize.x ) * applyIorToRoughness( roughness, ior );
		return textureBicubic( transmissionSamplerMap, fragCoord.xy, lod );
	}
	vec3 volumeAttenuation( const in float transmissionDistance, const in vec3 attenuationColor, const in float attenuationDistance ) {
		if ( isinf( attenuationDistance ) ) {
			return vec3( 1.0 );
		} else {
			vec3 attenuationCoefficient = -log( attenuationColor ) / attenuationDistance;
			vec3 transmittance = exp( - attenuationCoefficient * transmissionDistance );			return transmittance;
		}
	}
	vec4 getIBLVolumeRefraction( const in vec3 n, const in vec3 v, const in float roughness, const in vec3 diffuseColor,
		const in vec3 specularColor, const in float specularF90, const in vec3 position, const in mat4 modelMatrix,
		const in mat4 viewMatrix, const in mat4 projMatrix, const in float dispersion, const in float ior, const in float thickness,
		const in vec3 attenuationColor, const in float attenuationDistance ) {
		vec4 transmittedLight;
		vec3 transmittance;
		#ifdef USE_DISPERSION
			float halfSpread = ( ior - 1.0 ) * 0.025 * dispersion;
			vec3 iors = vec3( ior - halfSpread, ior, ior + halfSpread );
			for ( int i = 0; i < 3; i ++ ) {
				vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, iors[ i ], modelMatrix );
				vec3 refractedRayExit = position + transmissionRay;
				vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
				vec2 refractionCoords = ndcPos.xy / ndcPos.w;
				refractionCoords += 1.0;
				refractionCoords /= 2.0;
				vec4 transmissionSample = getTransmissionSample( refractionCoords, roughness, iors[ i ] );
				transmittedLight[ i ] = transmissionSample[ i ];
				transmittedLight.a += transmissionSample.a;
				transmittance[ i ] = diffuseColor[ i ] * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance )[ i ];
			}
			transmittedLight.a /= 3.0;
		#else
			vec3 transmissionRay = getVolumeTransmissionRay( n, v, thickness, ior, modelMatrix );
			vec3 refractedRayExit = position + transmissionRay;
			vec4 ndcPos = projMatrix * viewMatrix * vec4( refractedRayExit, 1.0 );
			vec2 refractionCoords = ndcPos.xy / ndcPos.w;
			refractionCoords += 1.0;
			refractionCoords /= 2.0;
			transmittedLight = getTransmissionSample( refractionCoords, roughness, ior );
			transmittance = diffuseColor * volumeAttenuation( length( transmissionRay ), attenuationColor, attenuationDistance );
		#endif
		vec3 attenuatedColor = transmittance * transmittedLight.rgb;
		vec3 F = EnvironmentBRDF( n, v, specularColor, specularF90, roughness );
		float transmittanceFactor = ( transmittance.r + transmittance.g + transmittance.b ) / 3.0;
		return vec4( ( 1.0 - F ) * attenuatedColor, 1.0 - ( 1.0 - transmittedLight.a ) * transmittanceFactor );
	}
#endif`,rb=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_SPECULARMAP
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,ob=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	varying vec2 vUv;
#endif
#ifdef USE_MAP
	uniform mat3 mapTransform;
	varying vec2 vMapUv;
#endif
#ifdef USE_ALPHAMAP
	uniform mat3 alphaMapTransform;
	varying vec2 vAlphaMapUv;
#endif
#ifdef USE_LIGHTMAP
	uniform mat3 lightMapTransform;
	varying vec2 vLightMapUv;
#endif
#ifdef USE_AOMAP
	uniform mat3 aoMapTransform;
	varying vec2 vAoMapUv;
#endif
#ifdef USE_BUMPMAP
	uniform mat3 bumpMapTransform;
	varying vec2 vBumpMapUv;
#endif
#ifdef USE_NORMALMAP
	uniform mat3 normalMapTransform;
	varying vec2 vNormalMapUv;
#endif
#ifdef USE_DISPLACEMENTMAP
	uniform mat3 displacementMapTransform;
	varying vec2 vDisplacementMapUv;
#endif
#ifdef USE_EMISSIVEMAP
	uniform mat3 emissiveMapTransform;
	varying vec2 vEmissiveMapUv;
#endif
#ifdef USE_METALNESSMAP
	uniform mat3 metalnessMapTransform;
	varying vec2 vMetalnessMapUv;
#endif
#ifdef USE_ROUGHNESSMAP
	uniform mat3 roughnessMapTransform;
	varying vec2 vRoughnessMapUv;
#endif
#ifdef USE_ANISOTROPYMAP
	uniform mat3 anisotropyMapTransform;
	varying vec2 vAnisotropyMapUv;
#endif
#ifdef USE_CLEARCOATMAP
	uniform mat3 clearcoatMapTransform;
	varying vec2 vClearcoatMapUv;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	uniform mat3 clearcoatNormalMapTransform;
	varying vec2 vClearcoatNormalMapUv;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	uniform mat3 clearcoatRoughnessMapTransform;
	varying vec2 vClearcoatRoughnessMapUv;
#endif
#ifdef USE_SHEEN_COLORMAP
	uniform mat3 sheenColorMapTransform;
	varying vec2 vSheenColorMapUv;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	uniform mat3 sheenRoughnessMapTransform;
	varying vec2 vSheenRoughnessMapUv;
#endif
#ifdef USE_IRIDESCENCEMAP
	uniform mat3 iridescenceMapTransform;
	varying vec2 vIridescenceMapUv;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	uniform mat3 iridescenceThicknessMapTransform;
	varying vec2 vIridescenceThicknessMapUv;
#endif
#ifdef USE_SPECULARMAP
	uniform mat3 specularMapTransform;
	varying vec2 vSpecularMapUv;
#endif
#ifdef USE_SPECULAR_COLORMAP
	uniform mat3 specularColorMapTransform;
	varying vec2 vSpecularColorMapUv;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	uniform mat3 specularIntensityMapTransform;
	varying vec2 vSpecularIntensityMapUv;
#endif
#ifdef USE_TRANSMISSIONMAP
	uniform mat3 transmissionMapTransform;
	varying vec2 vTransmissionMapUv;
#endif
#ifdef USE_THICKNESSMAP
	uniform mat3 thicknessMapTransform;
	varying vec2 vThicknessMapUv;
#endif`,lb=`#if defined( USE_UV ) || defined( USE_ANISOTROPY )
	vUv = vec3( uv, 1 ).xy;
#endif
#ifdef USE_MAP
	vMapUv = ( mapTransform * vec3( MAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ALPHAMAP
	vAlphaMapUv = ( alphaMapTransform * vec3( ALPHAMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_LIGHTMAP
	vLightMapUv = ( lightMapTransform * vec3( LIGHTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_AOMAP
	vAoMapUv = ( aoMapTransform * vec3( AOMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_BUMPMAP
	vBumpMapUv = ( bumpMapTransform * vec3( BUMPMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_NORMALMAP
	vNormalMapUv = ( normalMapTransform * vec3( NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_DISPLACEMENTMAP
	vDisplacementMapUv = ( displacementMapTransform * vec3( DISPLACEMENTMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_EMISSIVEMAP
	vEmissiveMapUv = ( emissiveMapTransform * vec3( EMISSIVEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_METALNESSMAP
	vMetalnessMapUv = ( metalnessMapTransform * vec3( METALNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ROUGHNESSMAP
	vRoughnessMapUv = ( roughnessMapTransform * vec3( ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_ANISOTROPYMAP
	vAnisotropyMapUv = ( anisotropyMapTransform * vec3( ANISOTROPYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOATMAP
	vClearcoatMapUv = ( clearcoatMapTransform * vec3( CLEARCOATMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_NORMALMAP
	vClearcoatNormalMapUv = ( clearcoatNormalMapTransform * vec3( CLEARCOAT_NORMALMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_CLEARCOAT_ROUGHNESSMAP
	vClearcoatRoughnessMapUv = ( clearcoatRoughnessMapTransform * vec3( CLEARCOAT_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCEMAP
	vIridescenceMapUv = ( iridescenceMapTransform * vec3( IRIDESCENCEMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_IRIDESCENCE_THICKNESSMAP
	vIridescenceThicknessMapUv = ( iridescenceThicknessMapTransform * vec3( IRIDESCENCE_THICKNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_COLORMAP
	vSheenColorMapUv = ( sheenColorMapTransform * vec3( SHEEN_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SHEEN_ROUGHNESSMAP
	vSheenRoughnessMapUv = ( sheenRoughnessMapTransform * vec3( SHEEN_ROUGHNESSMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULARMAP
	vSpecularMapUv = ( specularMapTransform * vec3( SPECULARMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_COLORMAP
	vSpecularColorMapUv = ( specularColorMapTransform * vec3( SPECULAR_COLORMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_SPECULAR_INTENSITYMAP
	vSpecularIntensityMapUv = ( specularIntensityMapTransform * vec3( SPECULAR_INTENSITYMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_TRANSMISSIONMAP
	vTransmissionMapUv = ( transmissionMapTransform * vec3( TRANSMISSIONMAP_UV, 1 ) ).xy;
#endif
#ifdef USE_THICKNESSMAP
	vThicknessMapUv = ( thicknessMapTransform * vec3( THICKNESSMAP_UV, 1 ) ).xy;
#endif`,cb=`#if defined( USE_ENVMAP ) || defined( DISTANCE ) || defined ( USE_SHADOWMAP ) || defined ( USE_TRANSMISSION ) || NUM_SPOT_LIGHT_COORDS > 0
	vec4 worldPosition = vec4( transformed, 1.0 );
	#ifdef USE_BATCHING
		worldPosition = batchingMatrix * worldPosition;
	#endif
	#ifdef USE_INSTANCING
		worldPosition = instanceMatrix * worldPosition;
	#endif
	worldPosition = modelMatrix * worldPosition;
#endif`;const ub=`varying vec2 vUv;
uniform mat3 uvTransform;
void main() {
	vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	gl_Position = vec4( position.xy, 1.0, 1.0 );
}`,fb=`uniform sampler2D t2D;
uniform float backgroundIntensity;
varying vec2 vUv;
void main() {
	vec4 texColor = texture2D( t2D, vUv );
	#ifdef DECODE_VIDEO_TEXTURE
		texColor = vec4( mix( pow( texColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), texColor.rgb * 0.0773993808, vec3( lessThanEqual( texColor.rgb, vec3( 0.04045 ) ) ) ), texColor.w );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,hb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,db=`#ifdef ENVMAP_TYPE_CUBE
	uniform samplerCube envMap;
#elif defined( ENVMAP_TYPE_CUBE_UV )
	uniform sampler2D envMap;
#endif
uniform float flipEnvMap;
uniform float backgroundBlurriness;
uniform float backgroundIntensity;
uniform mat3 backgroundRotation;
varying vec3 vWorldDirection;
#include <cube_uv_reflection_fragment>
void main() {
	#ifdef ENVMAP_TYPE_CUBE
		vec4 texColor = textureCube( envMap, backgroundRotation * vec3( flipEnvMap * vWorldDirection.x, vWorldDirection.yz ) );
	#elif defined( ENVMAP_TYPE_CUBE_UV )
		vec4 texColor = textureCubeUV( envMap, backgroundRotation * vWorldDirection, backgroundBlurriness );
	#else
		vec4 texColor = vec4( 0.0, 0.0, 0.0, 1.0 );
	#endif
	texColor.rgb *= backgroundIntensity;
	gl_FragColor = texColor;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,pb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
	gl_Position.z = gl_Position.w;
}`,mb=`uniform samplerCube tCube;
uniform float tFlip;
uniform float opacity;
varying vec3 vWorldDirection;
void main() {
	vec4 texColor = textureCube( tCube, vec3( tFlip * vWorldDirection.x, vWorldDirection.yz ) );
	gl_FragColor = texColor;
	gl_FragColor.a *= opacity;
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,gb=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
varying vec2 vHighPrecisionZW;
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vHighPrecisionZW = gl_Position.zw;
}`,vb=`#if DEPTH_PACKING == 3200
	uniform float opacity;
#endif
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
varying vec2 vHighPrecisionZW;
void main() {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#if DEPTH_PACKING == 3200
		diffuseColor.a = opacity;
	#endif
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <logdepthbuf_fragment>
	#ifdef USE_REVERSEDEPTHBUF
		float fragCoordZ = vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ];
	#else
		float fragCoordZ = 0.5 * vHighPrecisionZW[ 0 ] / vHighPrecisionZW[ 1 ] + 0.5;
	#endif
	#if DEPTH_PACKING == 3200
		gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );
	#elif DEPTH_PACKING == 3201
		gl_FragColor = packDepthToRGBA( fragCoordZ );
	#elif DEPTH_PACKING == 3202
		gl_FragColor = vec4( packDepthToRGB( fragCoordZ ), 1.0 );
	#elif DEPTH_PACKING == 3203
		gl_FragColor = vec4( packDepthToRG( fragCoordZ ), 0.0, 1.0 );
	#endif
}`,_b=`#define DISTANCE
varying vec3 vWorldPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <skinbase_vertex>
	#include <morphinstance_vertex>
	#ifdef USE_DISPLACEMENTMAP
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <clipping_planes_vertex>
	vWorldPosition = worldPosition.xyz;
}`,xb=`#define DISTANCE
uniform vec3 referencePosition;
uniform float nearDistance;
uniform float farDistance;
varying vec3 vWorldPosition;
#include <common>
#include <packing>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <clipping_planes_pars_fragment>
void main () {
	vec4 diffuseColor = vec4( 1.0 );
	#include <clipping_planes_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	float dist = length( vWorldPosition - referencePosition );
	dist = ( dist - nearDistance ) / ( farDistance - nearDistance );
	dist = saturate( dist );
	gl_FragColor = packDepthToRGBA( dist );
}`,yb=`varying vec3 vWorldDirection;
#include <common>
void main() {
	vWorldDirection = transformDirection( position, modelMatrix );
	#include <begin_vertex>
	#include <project_vertex>
}`,Sb=`uniform sampler2D tEquirect;
varying vec3 vWorldDirection;
#include <common>
void main() {
	vec3 direction = normalize( vWorldDirection );
	vec2 sampleUV = equirectUv( direction );
	gl_FragColor = texture2D( tEquirect, sampleUV );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`,Mb=`uniform float scale;
attribute float lineDistance;
varying float vLineDistance;
#include <common>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	vLineDistance = scale * lineDistance;
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Eb=`uniform vec3 diffuse;
uniform float opacity;
uniform float dashSize;
uniform float totalSize;
varying float vLineDistance;
#include <common>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	if ( mod( vLineDistance, totalSize ) > dashSize ) {
		discard;
	}
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,bb=`#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )
		#include <beginnormal_vertex>
		#include <morphnormal_vertex>
		#include <skinbase_vertex>
		#include <skinnormal_vertex>
		#include <defaultnormal_vertex>
	#endif
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <fog_vertex>
}`,Tb=`uniform vec3 diffuse;
uniform float opacity;
#ifndef FLAT_SHADED
	varying vec3 vNormal;
#endif
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	#ifdef USE_LIGHTMAP
		vec4 lightMapTexel = texture2D( lightMap, vLightMapUv );
		reflectedLight.indirectDiffuse += lightMapTexel.rgb * lightMapIntensity * RECIPROCAL_PI;
	#else
		reflectedLight.indirectDiffuse += vec3( 1.0 );
	#endif
	#include <aomap_fragment>
	reflectedLight.indirectDiffuse *= diffuseColor.rgb;
	vec3 outgoingLight = reflectedLight.indirectDiffuse;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ab=`#define LAMBERT
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Rb=`#define LAMBERT
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_lambert_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_lambert_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,wb=`#define MATCAP
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <color_pars_vertex>
#include <displacementmap_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
	vViewPosition = - mvPosition.xyz;
}`,Cb=`#define MATCAP
uniform vec3 diffuse;
uniform float opacity;
uniform sampler2D matcap;
varying vec3 vViewPosition;
#include <common>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	vec3 viewDir = normalize( vViewPosition );
	vec3 x = normalize( vec3( viewDir.z, 0.0, - viewDir.x ) );
	vec3 y = cross( viewDir, x );
	vec2 uv = vec2( dot( x, normal ), dot( y, normal ) ) * 0.495 + 0.5;
	#ifdef USE_MATCAP
		vec4 matcapColor = texture2D( matcap, uv );
	#else
		vec4 matcapColor = vec4( vec3( mix( 0.2, 0.8, uv.y ) ), 1.0 );
	#endif
	vec3 outgoingLight = diffuseColor.rgb * matcapColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Db=`#define NORMAL
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	vViewPosition = - mvPosition.xyz;
#endif
}`,Ub=`#define NORMAL
uniform float opacity;
#if defined( FLAT_SHADED ) || defined( USE_BUMPMAP ) || defined( USE_NORMALMAP_TANGENTSPACE )
	varying vec3 vViewPosition;
#endif
#include <packing>
#include <uv_pars_fragment>
#include <normal_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( 0.0, 0.0, 0.0, opacity );
	#include <clipping_planes_fragment>
	#include <logdepthbuf_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	gl_FragColor = vec4( packNormalToRGB( normal ), diffuseColor.a );
	#ifdef OPAQUE
		gl_FragColor.a = 1.0;
	#endif
}`,Nb=`#define PHONG
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <envmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <envmap_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Lb=`#define PHONG
uniform vec3 diffuse;
uniform vec3 emissive;
uniform vec3 specular;
uniform float shininess;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_phong_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <specularmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <specularmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_phong_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + reflectedLight.directSpecular + reflectedLight.indirectSpecular + totalEmissiveRadiance;
	#include <envmap_fragment>
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ob=`#define STANDARD
varying vec3 vViewPosition;
#ifdef USE_TRANSMISSION
	varying vec3 vWorldPosition;
#endif
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
#ifdef USE_TRANSMISSION
	vWorldPosition = worldPosition.xyz;
#endif
}`,Pb=`#define STANDARD
#ifdef PHYSICAL
	#define IOR
	#define USE_SPECULAR
#endif
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float roughness;
uniform float metalness;
uniform float opacity;
#ifdef IOR
	uniform float ior;
#endif
#ifdef USE_SPECULAR
	uniform float specularIntensity;
	uniform vec3 specularColor;
	#ifdef USE_SPECULAR_COLORMAP
		uniform sampler2D specularColorMap;
	#endif
	#ifdef USE_SPECULAR_INTENSITYMAP
		uniform sampler2D specularIntensityMap;
	#endif
#endif
#ifdef USE_CLEARCOAT
	uniform float clearcoat;
	uniform float clearcoatRoughness;
#endif
#ifdef USE_DISPERSION
	uniform float dispersion;
#endif
#ifdef USE_IRIDESCENCE
	uniform float iridescence;
	uniform float iridescenceIOR;
	uniform float iridescenceThicknessMinimum;
	uniform float iridescenceThicknessMaximum;
#endif
#ifdef USE_SHEEN
	uniform vec3 sheenColor;
	uniform float sheenRoughness;
	#ifdef USE_SHEEN_COLORMAP
		uniform sampler2D sheenColorMap;
	#endif
	#ifdef USE_SHEEN_ROUGHNESSMAP
		uniform sampler2D sheenRoughnessMap;
	#endif
#endif
#ifdef USE_ANISOTROPY
	uniform vec2 anisotropyVector;
	#ifdef USE_ANISOTROPYMAP
		uniform sampler2D anisotropyMap;
	#endif
#endif
varying vec3 vViewPosition;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <iridescence_fragment>
#include <cube_uv_reflection_fragment>
#include <envmap_common_pars_fragment>
#include <envmap_physical_pars_fragment>
#include <fog_pars_fragment>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_physical_pars_fragment>
#include <transmission_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <clearcoat_pars_fragment>
#include <iridescence_pars_fragment>
#include <roughnessmap_pars_fragment>
#include <metalnessmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <roughnessmap_fragment>
	#include <metalnessmap_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <clearcoat_normal_fragment_begin>
	#include <clearcoat_normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_physical_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
	vec3 totalSpecular = reflectedLight.directSpecular + reflectedLight.indirectSpecular;
	#include <transmission_fragment>
	vec3 outgoingLight = totalDiffuse + totalSpecular + totalEmissiveRadiance;
	#ifdef USE_SHEEN
		float sheenEnergyComp = 1.0 - 0.157 * max3( material.sheenColor );
		outgoingLight = outgoingLight * sheenEnergyComp + sheenSpecularDirect + sheenSpecularIndirect;
	#endif
	#ifdef USE_CLEARCOAT
		float dotNVcc = saturate( dot( geometryClearcoatNormal, geometryViewDir ) );
		vec3 Fcc = F_Schlick( material.clearcoatF0, material.clearcoatF90, dotNVcc );
		outgoingLight = outgoingLight * ( 1.0 - material.clearcoat * Fcc ) + ( clearcoatSpecularDirect + clearcoatSpecularIndirect ) * material.clearcoat;
	#endif
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,zb=`#define TOON
varying vec3 vViewPosition;
#include <common>
#include <batching_pars_vertex>
#include <uv_pars_vertex>
#include <displacementmap_pars_vertex>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <normal_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <normal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <displacementmap_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	vViewPosition = - mvPosition.xyz;
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,Bb=`#define TOON
uniform vec3 diffuse;
uniform vec3 emissive;
uniform float opacity;
#include <common>
#include <packing>
#include <dithering_pars_fragment>
#include <color_pars_fragment>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <aomap_pars_fragment>
#include <lightmap_pars_fragment>
#include <emissivemap_pars_fragment>
#include <gradientmap_pars_fragment>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <normal_pars_fragment>
#include <lights_toon_pars_fragment>
#include <shadowmap_pars_fragment>
#include <bumpmap_pars_fragment>
#include <normalmap_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	ReflectedLight reflectedLight = ReflectedLight( vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ), vec3( 0.0 ) );
	vec3 totalEmissiveRadiance = emissive;
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <color_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	#include <normal_fragment_begin>
	#include <normal_fragment_maps>
	#include <emissivemap_fragment>
	#include <lights_toon_fragment>
	#include <lights_fragment_begin>
	#include <lights_fragment_maps>
	#include <lights_fragment_end>
	#include <aomap_fragment>
	vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
	#include <dithering_fragment>
}`,Ib=`uniform float size;
uniform float scale;
#include <common>
#include <color_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
#ifdef USE_POINTS_UV
	varying vec2 vUv;
	uniform mat3 uvTransform;
#endif
void main() {
	#ifdef USE_POINTS_UV
		vUv = ( uvTransform * vec3( uv, 1 ) ).xy;
	#endif
	#include <color_vertex>
	#include <morphinstance_vertex>
	#include <morphcolor_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <project_vertex>
	gl_PointSize = size;
	#ifdef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) gl_PointSize *= ( scale / - mvPosition.z );
	#endif
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <worldpos_vertex>
	#include <fog_vertex>
}`,Fb=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <color_pars_fragment>
#include <map_particle_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_particle_fragment>
	#include <color_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
	#include <premultiplied_alpha_fragment>
}`,Hb=`#include <common>
#include <batching_pars_vertex>
#include <fog_pars_vertex>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <shadowmap_pars_vertex>
void main() {
	#include <batching_vertex>
	#include <beginnormal_vertex>
	#include <morphinstance_vertex>
	#include <morphnormal_vertex>
	#include <skinbase_vertex>
	#include <skinnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <morphtarget_vertex>
	#include <skinning_vertex>
	#include <project_vertex>
	#include <logdepthbuf_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>
	#include <fog_vertex>
}`,kb=`uniform vec3 color;
uniform float opacity;
#include <common>
#include <packing>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <logdepthbuf_pars_fragment>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
void main() {
	#include <logdepthbuf_fragment>
	gl_FragColor = vec4( color, opacity * ( 1.0 - getShadowMask() ) );
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,Gb=`uniform float rotation;
uniform vec2 center;
#include <common>
#include <uv_pars_vertex>
#include <fog_pars_vertex>
#include <logdepthbuf_pars_vertex>
#include <clipping_planes_pars_vertex>
void main() {
	#include <uv_vertex>
	vec4 mvPosition = modelViewMatrix[ 3 ];
	vec2 scale = vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
	#ifndef USE_SIZEATTENUATION
		bool isPerspective = isPerspectiveMatrix( projectionMatrix );
		if ( isPerspective ) scale *= - mvPosition.z;
	#endif
	vec2 alignedPosition = ( position.xy - ( center - vec2( 0.5 ) ) ) * scale;
	vec2 rotatedPosition;
	rotatedPosition.x = cos( rotation ) * alignedPosition.x - sin( rotation ) * alignedPosition.y;
	rotatedPosition.y = sin( rotation ) * alignedPosition.x + cos( rotation ) * alignedPosition.y;
	mvPosition.xy += rotatedPosition;
	gl_Position = projectionMatrix * mvPosition;
	#include <logdepthbuf_vertex>
	#include <clipping_planes_vertex>
	#include <fog_vertex>
}`,Vb=`uniform vec3 diffuse;
uniform float opacity;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphamap_pars_fragment>
#include <alphatest_pars_fragment>
#include <alphahash_pars_fragment>
#include <fog_pars_fragment>
#include <logdepthbuf_pars_fragment>
#include <clipping_planes_pars_fragment>
void main() {
	vec4 diffuseColor = vec4( diffuse, opacity );
	#include <clipping_planes_fragment>
	vec3 outgoingLight = vec3( 0.0 );
	#include <logdepthbuf_fragment>
	#include <map_fragment>
	#include <alphamap_fragment>
	#include <alphatest_fragment>
	#include <alphahash_fragment>
	outgoingLight = diffuseColor.rgb;
	#include <opaque_fragment>
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
	#include <fog_fragment>
}`,de={alphahash_fragment:fE,alphahash_pars_fragment:hE,alphamap_fragment:dE,alphamap_pars_fragment:pE,alphatest_fragment:mE,alphatest_pars_fragment:gE,aomap_fragment:vE,aomap_pars_fragment:_E,batching_pars_vertex:xE,batching_vertex:yE,begin_vertex:SE,beginnormal_vertex:ME,bsdfs:EE,iridescence_fragment:bE,bumpmap_pars_fragment:TE,clipping_planes_fragment:AE,clipping_planes_pars_fragment:RE,clipping_planes_pars_vertex:wE,clipping_planes_vertex:CE,color_fragment:DE,color_pars_fragment:UE,color_pars_vertex:NE,color_vertex:LE,common:OE,cube_uv_reflection_fragment:PE,defaultnormal_vertex:zE,displacementmap_pars_vertex:BE,displacementmap_vertex:IE,emissivemap_fragment:FE,emissivemap_pars_fragment:HE,colorspace_fragment:kE,colorspace_pars_fragment:GE,envmap_fragment:VE,envmap_common_pars_fragment:XE,envmap_pars_fragment:jE,envmap_pars_vertex:WE,envmap_physical_pars_fragment:i2,envmap_vertex:qE,fog_vertex:YE,fog_pars_vertex:ZE,fog_fragment:KE,fog_pars_fragment:QE,gradientmap_pars_fragment:JE,lightmap_pars_fragment:$E,lights_lambert_fragment:t2,lights_lambert_pars_fragment:e2,lights_pars_begin:n2,lights_toon_fragment:a2,lights_toon_pars_fragment:s2,lights_phong_fragment:r2,lights_phong_pars_fragment:o2,lights_physical_fragment:l2,lights_physical_pars_fragment:c2,lights_fragment_begin:u2,lights_fragment_maps:f2,lights_fragment_end:h2,logdepthbuf_fragment:d2,logdepthbuf_pars_fragment:p2,logdepthbuf_pars_vertex:m2,logdepthbuf_vertex:g2,map_fragment:v2,map_pars_fragment:_2,map_particle_fragment:x2,map_particle_pars_fragment:y2,metalnessmap_fragment:S2,metalnessmap_pars_fragment:M2,morphinstance_vertex:E2,morphcolor_vertex:b2,morphnormal_vertex:T2,morphtarget_pars_vertex:A2,morphtarget_vertex:R2,normal_fragment_begin:w2,normal_fragment_maps:C2,normal_pars_fragment:D2,normal_pars_vertex:U2,normal_vertex:N2,normalmap_pars_fragment:L2,clearcoat_normal_fragment_begin:O2,clearcoat_normal_fragment_maps:P2,clearcoat_pars_fragment:z2,iridescence_pars_fragment:B2,opaque_fragment:I2,packing:F2,premultiplied_alpha_fragment:H2,project_vertex:k2,dithering_fragment:G2,dithering_pars_fragment:V2,roughnessmap_fragment:X2,roughnessmap_pars_fragment:j2,shadowmap_pars_fragment:W2,shadowmap_pars_vertex:q2,shadowmap_vertex:Y2,shadowmask_pars_fragment:Z2,skinbase_vertex:K2,skinning_pars_vertex:Q2,skinning_vertex:J2,skinnormal_vertex:$2,specularmap_fragment:tb,specularmap_pars_fragment:eb,tonemapping_fragment:nb,tonemapping_pars_fragment:ib,transmission_fragment:ab,transmission_pars_fragment:sb,uv_pars_fragment:rb,uv_pars_vertex:ob,uv_vertex:lb,worldpos_vertex:cb,background_vert:ub,background_frag:fb,backgroundCube_vert:hb,backgroundCube_frag:db,cube_vert:pb,cube_frag:mb,depth_vert:gb,depth_frag:vb,distanceRGBA_vert:_b,distanceRGBA_frag:xb,equirect_vert:yb,equirect_frag:Sb,linedashed_vert:Mb,linedashed_frag:Eb,meshbasic_vert:bb,meshbasic_frag:Tb,meshlambert_vert:Ab,meshlambert_frag:Rb,meshmatcap_vert:wb,meshmatcap_frag:Cb,meshnormal_vert:Db,meshnormal_frag:Ub,meshphong_vert:Nb,meshphong_frag:Lb,meshphysical_vert:Ob,meshphysical_frag:Pb,meshtoon_vert:zb,meshtoon_frag:Bb,points_vert:Ib,points_frag:Fb,shadow_vert:Hb,shadow_frag:kb,sprite_vert:Gb,sprite_frag:Vb},Pt={common:{diffuse:{value:new Te(16777215)},opacity:{value:1},map:{value:null},mapTransform:{value:new ue},alphaMap:{value:null},alphaMapTransform:{value:new ue},alphaTest:{value:0}},specularmap:{specularMap:{value:null},specularMapTransform:{value:new ue}},envmap:{envMap:{value:null},envMapRotation:{value:new ue},flipEnvMap:{value:-1},reflectivity:{value:1},ior:{value:1.5},refractionRatio:{value:.98}},aomap:{aoMap:{value:null},aoMapIntensity:{value:1},aoMapTransform:{value:new ue}},lightmap:{lightMap:{value:null},lightMapIntensity:{value:1},lightMapTransform:{value:new ue}},bumpmap:{bumpMap:{value:null},bumpMapTransform:{value:new ue},bumpScale:{value:1}},normalmap:{normalMap:{value:null},normalMapTransform:{value:new ue},normalScale:{value:new Se(1,1)}},displacementmap:{displacementMap:{value:null},displacementMapTransform:{value:new ue},displacementScale:{value:1},displacementBias:{value:0}},emissivemap:{emissiveMap:{value:null},emissiveMapTransform:{value:new ue}},metalnessmap:{metalnessMap:{value:null},metalnessMapTransform:{value:new ue}},roughnessmap:{roughnessMap:{value:null},roughnessMapTransform:{value:new ue}},gradientmap:{gradientMap:{value:null}},fog:{fogDensity:{value:25e-5},fogNear:{value:1},fogFar:{value:2e3},fogColor:{value:new Te(16777215)}},lights:{ambientLightColor:{value:[]},lightProbe:{value:[]},directionalLights:{value:[],properties:{direction:{},color:{}}},directionalLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},directionalShadowMap:{value:[]},directionalShadowMatrix:{value:[]},spotLights:{value:[],properties:{color:{},position:{},direction:{},distance:{},coneCos:{},penumbraCos:{},decay:{}}},spotLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{}}},spotLightMap:{value:[]},spotShadowMap:{value:[]},spotLightMatrix:{value:[]},pointLights:{value:[],properties:{color:{},position:{},decay:{},distance:{}}},pointLightShadows:{value:[],properties:{shadowIntensity:1,shadowBias:{},shadowNormalBias:{},shadowRadius:{},shadowMapSize:{},shadowCameraNear:{},shadowCameraFar:{}}},pointShadowMap:{value:[]},pointShadowMatrix:{value:[]},hemisphereLights:{value:[],properties:{direction:{},skyColor:{},groundColor:{}}},rectAreaLights:{value:[],properties:{color:{},position:{},width:{},height:{}}},ltc_1:{value:null},ltc_2:{value:null}},points:{diffuse:{value:new Te(16777215)},opacity:{value:1},size:{value:1},scale:{value:1},map:{value:null},alphaMap:{value:null},alphaMapTransform:{value:new ue},alphaTest:{value:0},uvTransform:{value:new ue}},sprite:{diffuse:{value:new Te(16777215)},opacity:{value:1},center:{value:new Se(.5,.5)},rotation:{value:0},map:{value:null},mapTransform:{value:new ue},alphaMap:{value:null},alphaMapTransform:{value:new ue},alphaTest:{value:0}}},qi={basic:{uniforms:Wn([Pt.common,Pt.specularmap,Pt.envmap,Pt.aomap,Pt.lightmap,Pt.fog]),vertexShader:de.meshbasic_vert,fragmentShader:de.meshbasic_frag},lambert:{uniforms:Wn([Pt.common,Pt.specularmap,Pt.envmap,Pt.aomap,Pt.lightmap,Pt.emissivemap,Pt.bumpmap,Pt.normalmap,Pt.displacementmap,Pt.fog,Pt.lights,{emissive:{value:new Te(0)}}]),vertexShader:de.meshlambert_vert,fragmentShader:de.meshlambert_frag},phong:{uniforms:Wn([Pt.common,Pt.specularmap,Pt.envmap,Pt.aomap,Pt.lightmap,Pt.emissivemap,Pt.bumpmap,Pt.normalmap,Pt.displacementmap,Pt.fog,Pt.lights,{emissive:{value:new Te(0)},specular:{value:new Te(1118481)},shininess:{value:30}}]),vertexShader:de.meshphong_vert,fragmentShader:de.meshphong_frag},standard:{uniforms:Wn([Pt.common,Pt.envmap,Pt.aomap,Pt.lightmap,Pt.emissivemap,Pt.bumpmap,Pt.normalmap,Pt.displacementmap,Pt.roughnessmap,Pt.metalnessmap,Pt.fog,Pt.lights,{emissive:{value:new Te(0)},roughness:{value:1},metalness:{value:0},envMapIntensity:{value:1}}]),vertexShader:de.meshphysical_vert,fragmentShader:de.meshphysical_frag},toon:{uniforms:Wn([Pt.common,Pt.aomap,Pt.lightmap,Pt.emissivemap,Pt.bumpmap,Pt.normalmap,Pt.displacementmap,Pt.gradientmap,Pt.fog,Pt.lights,{emissive:{value:new Te(0)}}]),vertexShader:de.meshtoon_vert,fragmentShader:de.meshtoon_frag},matcap:{uniforms:Wn([Pt.common,Pt.bumpmap,Pt.normalmap,Pt.displacementmap,Pt.fog,{matcap:{value:null}}]),vertexShader:de.meshmatcap_vert,fragmentShader:de.meshmatcap_frag},points:{uniforms:Wn([Pt.points,Pt.fog]),vertexShader:de.points_vert,fragmentShader:de.points_frag},dashed:{uniforms:Wn([Pt.common,Pt.fog,{scale:{value:1},dashSize:{value:1},totalSize:{value:2}}]),vertexShader:de.linedashed_vert,fragmentShader:de.linedashed_frag},depth:{uniforms:Wn([Pt.common,Pt.displacementmap]),vertexShader:de.depth_vert,fragmentShader:de.depth_frag},normal:{uniforms:Wn([Pt.common,Pt.bumpmap,Pt.normalmap,Pt.displacementmap,{opacity:{value:1}}]),vertexShader:de.meshnormal_vert,fragmentShader:de.meshnormal_frag},sprite:{uniforms:Wn([Pt.sprite,Pt.fog]),vertexShader:de.sprite_vert,fragmentShader:de.sprite_frag},background:{uniforms:{uvTransform:{value:new ue},t2D:{value:null},backgroundIntensity:{value:1}},vertexShader:de.background_vert,fragmentShader:de.background_frag},backgroundCube:{uniforms:{envMap:{value:null},flipEnvMap:{value:-1},backgroundBlurriness:{value:0},backgroundIntensity:{value:1},backgroundRotation:{value:new ue}},vertexShader:de.backgroundCube_vert,fragmentShader:de.backgroundCube_frag},cube:{uniforms:{tCube:{value:null},tFlip:{value:-1},opacity:{value:1}},vertexShader:de.cube_vert,fragmentShader:de.cube_frag},equirect:{uniforms:{tEquirect:{value:null}},vertexShader:de.equirect_vert,fragmentShader:de.equirect_frag},distanceRGBA:{uniforms:Wn([Pt.common,Pt.displacementmap,{referencePosition:{value:new tt},nearDistance:{value:1},farDistance:{value:1e3}}]),vertexShader:de.distanceRGBA_vert,fragmentShader:de.distanceRGBA_frag},shadow:{uniforms:Wn([Pt.lights,Pt.fog,{color:{value:new Te(0)},opacity:{value:1}}]),vertexShader:de.shadow_vert,fragmentShader:de.shadow_frag}};qi.physical={uniforms:Wn([qi.standard.uniforms,{clearcoat:{value:0},clearcoatMap:{value:null},clearcoatMapTransform:{value:new ue},clearcoatNormalMap:{value:null},clearcoatNormalMapTransform:{value:new ue},clearcoatNormalScale:{value:new Se(1,1)},clearcoatRoughness:{value:0},clearcoatRoughnessMap:{value:null},clearcoatRoughnessMapTransform:{value:new ue},dispersion:{value:0},iridescence:{value:0},iridescenceMap:{value:null},iridescenceMapTransform:{value:new ue},iridescenceIOR:{value:1.3},iridescenceThicknessMinimum:{value:100},iridescenceThicknessMaximum:{value:400},iridescenceThicknessMap:{value:null},iridescenceThicknessMapTransform:{value:new ue},sheen:{value:0},sheenColor:{value:new Te(0)},sheenColorMap:{value:null},sheenColorMapTransform:{value:new ue},sheenRoughness:{value:1},sheenRoughnessMap:{value:null},sheenRoughnessMapTransform:{value:new ue},transmission:{value:0},transmissionMap:{value:null},transmissionMapTransform:{value:new ue},transmissionSamplerSize:{value:new Se},transmissionSamplerMap:{value:null},thickness:{value:0},thicknessMap:{value:null},thicknessMapTransform:{value:new ue},attenuationDistance:{value:0},attenuationColor:{value:new Te(0)},specularColor:{value:new Te(1,1,1)},specularColorMap:{value:null},specularColorMapTransform:{value:new ue},specularIntensity:{value:1},specularIntensityMap:{value:null},specularIntensityMapTransform:{value:new ue},anisotropyVector:{value:new Se},anisotropyMap:{value:null},anisotropyMapTransform:{value:new ue}}]),vertexShader:de.meshphysical_vert,fragmentShader:de.meshphysical_frag};const Gc={r:0,b:0,g:0},Ts=new Qi,Xb=new qe;function jb(r,t,n,a,o,c,u){const h=new Te(0);let m=c===!0?0:1,p,g,v=null,_=0,y=null;function b(D){let T=D.isScene===!0?D.background:null;return T&&T.isTexture&&(T=(D.backgroundBlurriness>0?n:t).get(T)),T}function A(D){let T=!1;const L=b(D);L===null?x(h,m):L&&L.isColor&&(x(L,1),T=!0);const F=r.xr.getEnvironmentBlendMode();F==="additive"?a.buffers.color.setClear(0,0,0,1,u):F==="alpha-blend"&&a.buffers.color.setClear(0,0,0,0,u),(r.autoClear||T)&&(a.buffers.depth.setTest(!0),a.buffers.depth.setMask(!0),a.buffers.color.setMask(!0),r.clear(r.autoClearColor,r.autoClearDepth,r.autoClearStencil))}function S(D,T){const L=b(T);L&&(L.isCubeTexture||L.mapping===ou)?(g===void 0&&(g=new yn(new qr(1,1,1),new is({name:"BackgroundCubeMaterial",uniforms:Xr(qi.backgroundCube.uniforms),vertexShader:qi.backgroundCube.vertexShader,fragmentShader:qi.backgroundCube.fragmentShader,side:ni,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),g.geometry.deleteAttribute("normal"),g.geometry.deleteAttribute("uv"),g.onBeforeRender=function(F,I,k){this.matrixWorld.copyPosition(k.matrixWorld)},Object.defineProperty(g.material,"envMap",{get:function(){return this.uniforms.envMap.value}}),o.update(g)),Ts.copy(T.backgroundRotation),Ts.x*=-1,Ts.y*=-1,Ts.z*=-1,L.isCubeTexture&&L.isRenderTargetTexture===!1&&(Ts.y*=-1,Ts.z*=-1),g.material.uniforms.envMap.value=L,g.material.uniforms.flipEnvMap.value=L.isCubeTexture&&L.isRenderTargetTexture===!1?-1:1,g.material.uniforms.backgroundBlurriness.value=T.backgroundBlurriness,g.material.uniforms.backgroundIntensity.value=T.backgroundIntensity,g.material.uniforms.backgroundRotation.value.setFromMatrix4(Xb.makeRotationFromEuler(Ts)),g.material.toneMapped=De.getTransfer(L.colorSpace)!==He,(v!==L||_!==L.version||y!==r.toneMapping)&&(g.material.needsUpdate=!0,v=L,_=L.version,y=r.toneMapping),g.layers.enableAll(),D.unshift(g,g.geometry,g.material,0,0,null)):L&&L.isTexture&&(p===void 0&&(p=new yn(new Os(2,2),new is({name:"BackgroundMaterial",uniforms:Xr(qi.background.uniforms),vertexShader:qi.background.vertexShader,fragmentShader:qi.background.fragmentShader,side:es,depthTest:!1,depthWrite:!1,fog:!1,allowOverride:!1})),p.geometry.deleteAttribute("normal"),Object.defineProperty(p.material,"map",{get:function(){return this.uniforms.t2D.value}}),o.update(p)),p.material.uniforms.t2D.value=L,p.material.uniforms.backgroundIntensity.value=T.backgroundIntensity,p.material.toneMapped=De.getTransfer(L.colorSpace)!==He,L.matrixAutoUpdate===!0&&L.updateMatrix(),p.material.uniforms.uvTransform.value.copy(L.matrix),(v!==L||_!==L.version||y!==r.toneMapping)&&(p.material.needsUpdate=!0,v=L,_=L.version,y=r.toneMapping),p.layers.enableAll(),D.unshift(p,p.geometry,p.material,0,0,null))}function x(D,T){D.getRGB(Gc,W_(r)),a.buffers.color.setClear(Gc.r,Gc.g,Gc.b,T,u)}function M(){g!==void 0&&(g.geometry.dispose(),g.material.dispose(),g=void 0),p!==void 0&&(p.geometry.dispose(),p.material.dispose(),p=void 0)}return{getClearColor:function(){return h},setClearColor:function(D,T=1){h.set(D),m=T,x(h,m)},getClearAlpha:function(){return m},setClearAlpha:function(D){m=D,x(h,m)},render:A,addToRenderList:S,dispose:M}}function Wb(r,t){const n=r.getParameter(r.MAX_VERTEX_ATTRIBS),a={},o=_(null);let c=o,u=!1;function h(N,B,et,ct,ft){let ht=!1;const H=v(ct,et,B);c!==H&&(c=H,p(c.object)),ht=y(N,ct,et,ft),ht&&b(N,ct,et,ft),ft!==null&&t.update(ft,r.ELEMENT_ARRAY_BUFFER),(ht||u)&&(u=!1,T(N,B,et,ct),ft!==null&&r.bindBuffer(r.ELEMENT_ARRAY_BUFFER,t.get(ft).buffer))}function m(){return r.createVertexArray()}function p(N){return r.bindVertexArray(N)}function g(N){return r.deleteVertexArray(N)}function v(N,B,et){const ct=et.wireframe===!0;let ft=a[N.id];ft===void 0&&(ft={},a[N.id]=ft);let ht=ft[B.id];ht===void 0&&(ht={},ft[B.id]=ht);let H=ht[ct];return H===void 0&&(H=_(m()),ht[ct]=H),H}function _(N){const B=[],et=[],ct=[];for(let ft=0;ft<n;ft++)B[ft]=0,et[ft]=0,ct[ft]=0;return{geometry:null,program:null,wireframe:!1,newAttributes:B,enabledAttributes:et,attributeDivisors:ct,object:N,attributes:{},index:null}}function y(N,B,et,ct){const ft=c.attributes,ht=B.attributes;let H=0;const K=et.getAttributes();for(const Y in K)if(K[Y].location>=0){const P=ft[Y];let nt=ht[Y];if(nt===void 0&&(Y==="instanceMatrix"&&N.instanceMatrix&&(nt=N.instanceMatrix),Y==="instanceColor"&&N.instanceColor&&(nt=N.instanceColor)),P===void 0||P.attribute!==nt||nt&&P.data!==nt.data)return!0;H++}return c.attributesNum!==H||c.index!==ct}function b(N,B,et,ct){const ft={},ht=B.attributes;let H=0;const K=et.getAttributes();for(const Y in K)if(K[Y].location>=0){let P=ht[Y];P===void 0&&(Y==="instanceMatrix"&&N.instanceMatrix&&(P=N.instanceMatrix),Y==="instanceColor"&&N.instanceColor&&(P=N.instanceColor));const nt={};nt.attribute=P,P&&P.data&&(nt.data=P.data),ft[Y]=nt,H++}c.attributes=ft,c.attributesNum=H,c.index=ct}function A(){const N=c.newAttributes;for(let B=0,et=N.length;B<et;B++)N[B]=0}function S(N){x(N,0)}function x(N,B){const et=c.newAttributes,ct=c.enabledAttributes,ft=c.attributeDivisors;et[N]=1,ct[N]===0&&(r.enableVertexAttribArray(N),ct[N]=1),ft[N]!==B&&(r.vertexAttribDivisor(N,B),ft[N]=B)}function M(){const N=c.newAttributes,B=c.enabledAttributes;for(let et=0,ct=B.length;et<ct;et++)B[et]!==N[et]&&(r.disableVertexAttribArray(et),B[et]=0)}function D(N,B,et,ct,ft,ht,H){H===!0?r.vertexAttribIPointer(N,B,et,ft,ht):r.vertexAttribPointer(N,B,et,ct,ft,ht)}function T(N,B,et,ct){A();const ft=ct.attributes,ht=et.getAttributes(),H=B.defaultAttributeValues;for(const K in ht){const Y=ht[K];if(Y.location>=0){let St=ft[K];if(St===void 0&&(K==="instanceMatrix"&&N.instanceMatrix&&(St=N.instanceMatrix),K==="instanceColor"&&N.instanceColor&&(St=N.instanceColor)),St!==void 0){const P=St.normalized,nt=St.itemSize,yt=t.get(St);if(yt===void 0)continue;const Mt=yt.buffer,Dt=yt.type,st=yt.bytesPerElement,mt=Dt===r.INT||Dt===r.UNSIGNED_INT||St.gpuType===lp;if(St.isInterleavedBufferAttribute){const Et=St.data,zt=Et.stride,Zt=St.offset;if(Et.isInstancedInterleavedBuffer){for(let se=0;se<Y.locationSize;se++)x(Y.location+se,Et.meshPerAttribute);N.isInstancedMesh!==!0&&ct._maxInstanceCount===void 0&&(ct._maxInstanceCount=Et.meshPerAttribute*Et.count)}else for(let se=0;se<Y.locationSize;se++)S(Y.location+se);r.bindBuffer(r.ARRAY_BUFFER,Mt);for(let se=0;se<Y.locationSize;se++)D(Y.location+se,nt/Y.locationSize,Dt,P,zt*st,(Zt+nt/Y.locationSize*se)*st,mt)}else{if(St.isInstancedBufferAttribute){for(let Et=0;Et<Y.locationSize;Et++)x(Y.location+Et,St.meshPerAttribute);N.isInstancedMesh!==!0&&ct._maxInstanceCount===void 0&&(ct._maxInstanceCount=St.meshPerAttribute*St.count)}else for(let Et=0;Et<Y.locationSize;Et++)S(Y.location+Et);r.bindBuffer(r.ARRAY_BUFFER,Mt);for(let Et=0;Et<Y.locationSize;Et++)D(Y.location+Et,nt/Y.locationSize,Dt,P,nt*st,nt/Y.locationSize*Et*st,mt)}}else if(H!==void 0){const P=H[K];if(P!==void 0)switch(P.length){case 2:r.vertexAttrib2fv(Y.location,P);break;case 3:r.vertexAttrib3fv(Y.location,P);break;case 4:r.vertexAttrib4fv(Y.location,P);break;default:r.vertexAttrib1fv(Y.location,P)}}}}M()}function L(){k();for(const N in a){const B=a[N];for(const et in B){const ct=B[et];for(const ft in ct)g(ct[ft].object),delete ct[ft];delete B[et]}delete a[N]}}function F(N){if(a[N.id]===void 0)return;const B=a[N.id];for(const et in B){const ct=B[et];for(const ft in ct)g(ct[ft].object),delete ct[ft];delete B[et]}delete a[N.id]}function I(N){for(const B in a){const et=a[B];if(et[N.id]===void 0)continue;const ct=et[N.id];for(const ft in ct)g(ct[ft].object),delete ct[ft];delete et[N.id]}}function k(){C(),u=!0,c!==o&&(c=o,p(c.object))}function C(){o.geometry=null,o.program=null,o.wireframe=!1}return{setup:h,reset:k,resetDefaultState:C,dispose:L,releaseStatesOfGeometry:F,releaseStatesOfProgram:I,initAttributes:A,enableAttribute:S,disableUnusedAttributes:M}}function qb(r,t,n){let a;function o(p){a=p}function c(p,g){r.drawArrays(a,p,g),n.update(g,a,1)}function u(p,g,v){v!==0&&(r.drawArraysInstanced(a,p,g,v),n.update(g,a,v))}function h(p,g,v){if(v===0)return;t.get("WEBGL_multi_draw").multiDrawArraysWEBGL(a,p,0,g,0,v);let y=0;for(let b=0;b<v;b++)y+=g[b];n.update(y,a,1)}function m(p,g,v,_){if(v===0)return;const y=t.get("WEBGL_multi_draw");if(y===null)for(let b=0;b<p.length;b++)u(p[b],g[b],_[b]);else{y.multiDrawArraysInstancedWEBGL(a,p,0,g,0,_,0,v);let b=0;for(let A=0;A<v;A++)b+=g[A]*_[A];n.update(b,a,1)}}this.setMode=o,this.render=c,this.renderInstances=u,this.renderMultiDraw=h,this.renderMultiDrawInstances=m}function Yb(r,t,n,a){let o;function c(){if(o!==void 0)return o;if(t.has("EXT_texture_filter_anisotropic")===!0){const I=t.get("EXT_texture_filter_anisotropic");o=r.getParameter(I.MAX_TEXTURE_MAX_ANISOTROPY_EXT)}else o=0;return o}function u(I){return!(I!==Bi&&a.convert(I)!==r.getParameter(r.IMPLEMENTATION_COLOR_READ_FORMAT))}function h(I){const k=I===ll&&(t.has("EXT_color_buffer_half_float")||t.has("EXT_color_buffer_float"));return!(I!==Ki&&a.convert(I)!==r.getParameter(r.IMPLEMENTATION_COLOR_READ_TYPE)&&I!==Yi&&!k)}function m(I){if(I==="highp"){if(r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.HIGH_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.HIGH_FLOAT).precision>0)return"highp";I="mediump"}return I==="mediump"&&r.getShaderPrecisionFormat(r.VERTEX_SHADER,r.MEDIUM_FLOAT).precision>0&&r.getShaderPrecisionFormat(r.FRAGMENT_SHADER,r.MEDIUM_FLOAT).precision>0?"mediump":"lowp"}let p=n.precision!==void 0?n.precision:"highp";const g=m(p);g!==p&&(console.warn("THREE.WebGLRenderer:",p,"not supported, using",g,"instead."),p=g);const v=n.logarithmicDepthBuffer===!0,_=n.reversedDepthBuffer===!0&&t.has("EXT_clip_control"),y=r.getParameter(r.MAX_TEXTURE_IMAGE_UNITS),b=r.getParameter(r.MAX_VERTEX_TEXTURE_IMAGE_UNITS),A=r.getParameter(r.MAX_TEXTURE_SIZE),S=r.getParameter(r.MAX_CUBE_MAP_TEXTURE_SIZE),x=r.getParameter(r.MAX_VERTEX_ATTRIBS),M=r.getParameter(r.MAX_VERTEX_UNIFORM_VECTORS),D=r.getParameter(r.MAX_VARYING_VECTORS),T=r.getParameter(r.MAX_FRAGMENT_UNIFORM_VECTORS),L=b>0,F=r.getParameter(r.MAX_SAMPLES);return{isWebGL2:!0,getMaxAnisotropy:c,getMaxPrecision:m,textureFormatReadable:u,textureTypeReadable:h,precision:p,logarithmicDepthBuffer:v,reversedDepthBuffer:_,maxTextures:y,maxVertexTextures:b,maxTextureSize:A,maxCubemapSize:S,maxAttributes:x,maxVertexUniforms:M,maxVaryings:D,maxFragmentUniforms:T,vertexTextures:L,maxSamples:F}}function Zb(r){const t=this;let n=null,a=0,o=!1,c=!1;const u=new Ka,h=new ue,m={value:null,needsUpdate:!1};this.uniform=m,this.numPlanes=0,this.numIntersection=0,this.init=function(v,_){const y=v.length!==0||_||a!==0||o;return o=_,a=v.length,y},this.beginShadows=function(){c=!0,g(null)},this.endShadows=function(){c=!1},this.setGlobalState=function(v,_){n=g(v,_,0)},this.setState=function(v,_,y){const b=v.clippingPlanes,A=v.clipIntersection,S=v.clipShadows,x=r.get(v);if(!o||b===null||b.length===0||c&&!S)c?g(null):p();else{const M=c?0:a,D=M*4;let T=x.clippingState||null;m.value=T,T=g(b,_,D,y);for(let L=0;L!==D;++L)T[L]=n[L];x.clippingState=T,this.numIntersection=A?this.numPlanes:0,this.numPlanes+=M}};function p(){m.value!==n&&(m.value=n,m.needsUpdate=a>0),t.numPlanes=a,t.numIntersection=0}function g(v,_,y,b){const A=v!==null?v.length:0;let S=null;if(A!==0){if(S=m.value,b!==!0||S===null){const x=y+A*4,M=_.matrixWorldInverse;h.getNormalMatrix(M),(S===null||S.length<x)&&(S=new Float32Array(x));for(let D=0,T=y;D!==A;++D,T+=4)u.copy(v[D]).applyMatrix4(M,h),u.normal.toArray(S,T),S[T+3]=u.constant}m.value=S,m.needsUpdate=!0}return t.numPlanes=A,t.numIntersection=0,S}}function Kb(r){let t=new WeakMap;function n(u,h){return h===_d?u.mapping=kr:h===xd&&(u.mapping=Gr),u}function a(u){if(u&&u.isTexture){const h=u.mapping;if(h===_d||h===xd)if(t.has(u)){const m=t.get(u).texture;return n(m,u.mapping)}else{const m=u.image;if(m&&m.height>0){const p=new KM(m.height);return p.fromEquirectangularTexture(r,u),t.set(u,p),u.addEventListener("dispose",o),n(p.texture,u.mapping)}else return null}}return u}function o(u){const h=u.target;h.removeEventListener("dispose",o);const m=t.get(h);m!==void 0&&(t.delete(h),m.dispose())}function c(){t=new WeakMap}return{get:a,dispose:c}}const Lr=4,qv=[.125,.215,.35,.446,.526,.582],Cs=20,Wh=new Mp,Yv=new Te;let qh=null,Yh=0,Zh=0,Kh=!1;const Rs=(1+Math.sqrt(5))/2,Ur=1/Rs,Zv=[new tt(-Rs,Ur,0),new tt(Rs,Ur,0),new tt(-Ur,0,Rs),new tt(Ur,0,Rs),new tt(0,Rs,-Ur),new tt(0,Rs,Ur),new tt(-1,1,-1),new tt(1,1,-1),new tt(-1,1,1),new tt(1,1,1)],Qb=new tt;class Kv{constructor(t){this._renderer=t,this._pingPongRenderTarget=null,this._lodMax=0,this._cubeSize=0,this._lodPlanes=[],this._sizeLods=[],this._sigmas=[],this._blurMaterial=null,this._cubemapMaterial=null,this._equirectMaterial=null,this._compileMaterial(this._blurMaterial)}fromScene(t,n=0,a=.1,o=100,c={}){const{size:u=256,position:h=Qb}=c;qh=this._renderer.getRenderTarget(),Yh=this._renderer.getActiveCubeFace(),Zh=this._renderer.getActiveMipmapLevel(),Kh=this._renderer.xr.enabled,this._renderer.xr.enabled=!1,this._setSize(u);const m=this._allocateTargets();return m.depthBuffer=!0,this._sceneToCubeUV(t,a,o,m,h),n>0&&this._blur(m,0,0,n),this._applyPMREM(m),this._cleanup(m),m}fromEquirectangular(t,n=null){return this._fromTexture(t,n)}fromCubemap(t,n=null){return this._fromTexture(t,n)}compileCubemapShader(){this._cubemapMaterial===null&&(this._cubemapMaterial=$v(),this._compileMaterial(this._cubemapMaterial))}compileEquirectangularShader(){this._equirectMaterial===null&&(this._equirectMaterial=Jv(),this._compileMaterial(this._equirectMaterial))}dispose(){this._dispose(),this._cubemapMaterial!==null&&this._cubemapMaterial.dispose(),this._equirectMaterial!==null&&this._equirectMaterial.dispose()}_setSize(t){this._lodMax=Math.floor(Math.log2(t)),this._cubeSize=Math.pow(2,this._lodMax)}_dispose(){this._blurMaterial!==null&&this._blurMaterial.dispose(),this._pingPongRenderTarget!==null&&this._pingPongRenderTarget.dispose();for(let t=0;t<this._lodPlanes.length;t++)this._lodPlanes[t].dispose()}_cleanup(t){this._renderer.setRenderTarget(qh,Yh,Zh),this._renderer.xr.enabled=Kh,t.scissorTest=!1,Vc(t,0,0,t.width,t.height)}_fromTexture(t,n){t.mapping===kr||t.mapping===Gr?this._setSize(t.image.length===0?16:t.image[0].width||t.image[0].image.width):this._setSize(t.image.width/4),qh=this._renderer.getRenderTarget(),Yh=this._renderer.getActiveCubeFace(),Zh=this._renderer.getActiveMipmapLevel(),Kh=this._renderer.xr.enabled,this._renderer.xr.enabled=!1;const a=n||this._allocateTargets();return this._textureToCubeUV(t,a),this._applyPMREM(a),this._cleanup(a),a}_allocateTargets(){const t=3*Math.max(this._cubeSize,112),n=4*this._cubeSize,a={magFilter:zi,minFilter:zi,generateMipmaps:!1,type:ll,format:Bi,colorSpace:Vr,depthBuffer:!1},o=Qv(t,n,a);if(this._pingPongRenderTarget===null||this._pingPongRenderTarget.width!==t||this._pingPongRenderTarget.height!==n){this._pingPongRenderTarget!==null&&this._dispose(),this._pingPongRenderTarget=Qv(t,n,a);const{_lodMax:c}=this;({sizeLods:this._sizeLods,lodPlanes:this._lodPlanes,sigmas:this._sigmas}=Jb(c)),this._blurMaterial=$b(c,t,n)}return o}_compileMaterial(t){const n=new yn(this._lodPlanes[0],t);this._renderer.compile(n,Wh)}_sceneToCubeUV(t,n,a,o,c){const m=new bi(90,1,n,a),p=[1,-1,1,1,1,1],g=[1,1,1,-1,-1,-1],v=this._renderer,_=v.autoClear,y=v.toneMapping;v.getClearColor(Yv),v.toneMapping=$a,v.autoClear=!1,v.state.buffers.depth.getReversed()&&(v.setRenderTarget(o),v.clearDepth(),v.setRenderTarget(null));const A=new sl({name:"PMREM.Background",side:ni,depthWrite:!1,depthTest:!1}),S=new yn(new qr,A);let x=!1;const M=t.background;M?M.isColor&&(A.color.copy(M),t.background=null,x=!0):(A.color.copy(Yv),x=!0);for(let D=0;D<6;D++){const T=D%3;T===0?(m.up.set(0,p[D],0),m.position.set(c.x,c.y,c.z),m.lookAt(c.x+g[D],c.y,c.z)):T===1?(m.up.set(0,0,p[D]),m.position.set(c.x,c.y,c.z),m.lookAt(c.x,c.y+g[D],c.z)):(m.up.set(0,p[D],0),m.position.set(c.x,c.y,c.z),m.lookAt(c.x,c.y,c.z+g[D]));const L=this._cubeSize;Vc(o,T*L,D>2?L:0,L,L),v.setRenderTarget(o),x&&v.render(S,m),v.render(t,m)}S.geometry.dispose(),S.material.dispose(),v.toneMapping=y,v.autoClear=_,t.background=M}_textureToCubeUV(t,n){const a=this._renderer,o=t.mapping===kr||t.mapping===Gr;o?(this._cubemapMaterial===null&&(this._cubemapMaterial=$v()),this._cubemapMaterial.uniforms.flipEnvMap.value=t.isRenderTargetTexture===!1?-1:1):this._equirectMaterial===null&&(this._equirectMaterial=Jv());const c=o?this._cubemapMaterial:this._equirectMaterial,u=new yn(this._lodPlanes[0],c),h=c.uniforms;h.envMap.value=t;const m=this._cubeSize;Vc(n,0,0,3*m,2*m),a.setRenderTarget(n),a.render(u,Wh)}_applyPMREM(t){const n=this._renderer,a=n.autoClear;n.autoClear=!1;const o=this._lodPlanes.length;for(let c=1;c<o;c++){const u=Math.sqrt(this._sigmas[c]*this._sigmas[c]-this._sigmas[c-1]*this._sigmas[c-1]),h=Zv[(o-c-1)%Zv.length];this._blur(t,c-1,c,u,h)}n.autoClear=a}_blur(t,n,a,o,c){const u=this._pingPongRenderTarget;this._halfBlur(t,u,n,a,o,"latitudinal",c),this._halfBlur(u,t,a,a,o,"longitudinal",c)}_halfBlur(t,n,a,o,c,u,h){const m=this._renderer,p=this._blurMaterial;u!=="latitudinal"&&u!=="longitudinal"&&console.error("blur direction must be either latitudinal or longitudinal!");const g=3,v=new yn(this._lodPlanes[o],p),_=p.uniforms,y=this._sizeLods[a]-1,b=isFinite(c)?Math.PI/(2*y):2*Math.PI/(2*Cs-1),A=c/b,S=isFinite(c)?1+Math.floor(g*A):Cs;S>Cs&&console.warn(`sigmaRadians, ${c}, is too large and will clip, as it requested ${S} samples when the maximum is set to ${Cs}`);const x=[];let M=0;for(let I=0;I<Cs;++I){const k=I/A,C=Math.exp(-k*k/2);x.push(C),I===0?M+=C:I<S&&(M+=2*C)}for(let I=0;I<x.length;I++)x[I]=x[I]/M;_.envMap.value=t.texture,_.samples.value=S,_.weights.value=x,_.latitudinal.value=u==="latitudinal",h&&(_.poleAxis.value=h);const{_lodMax:D}=this;_.dTheta.value=b,_.mipInt.value=D-a;const T=this._sizeLods[o],L=3*T*(o>D-Lr?o-D+Lr:0),F=4*(this._cubeSize-T);Vc(n,L,F,3*T,2*T),m.setRenderTarget(n),m.render(v,Wh)}}function Jb(r){const t=[],n=[],a=[];let o=r;const c=r-Lr+1+qv.length;for(let u=0;u<c;u++){const h=Math.pow(2,o);n.push(h);let m=1/h;u>r-Lr?m=qv[u-r+Lr-1]:u===0&&(m=0),a.push(m);const p=1/(h-2),g=-p,v=1+p,_=[g,g,v,g,v,v,g,g,v,v,g,v],y=6,b=6,A=3,S=2,x=1,M=new Float32Array(A*b*y),D=new Float32Array(S*b*y),T=new Float32Array(x*b*y);for(let F=0;F<y;F++){const I=F%3*2/3-1,k=F>2?0:-1,C=[I,k,0,I+2/3,k,0,I+2/3,k+1,0,I,k,0,I+2/3,k+1,0,I,k+1,0];M.set(C,A*b*F),D.set(_,S*b*F);const N=[F,F,F,F,F,F];T.set(N,x*b*F)}const L=new Ii;L.setAttribute("position",new mi(M,A)),L.setAttribute("uv",new mi(D,S)),L.setAttribute("faceIndex",new mi(T,x)),t.push(L),o>Lr&&o--}return{lodPlanes:t,sizeLods:n,sigmas:a}}function Qv(r,t,n){const a=new ns(r,t,n);return a.texture.mapping=ou,a.texture.name="PMREM.cubeUv",a.scissorTest=!0,a}function Vc(r,t,n,a,o){r.viewport.set(t,n,a,o),r.scissor.set(t,n,a,o)}function $b(r,t,n){const a=new Float32Array(Cs),o=new tt(0,1,0);return new is({name:"SphericalGaussianBlur",defines:{n:Cs,CUBEUV_TEXEL_WIDTH:1/t,CUBEUV_TEXEL_HEIGHT:1/n,CUBEUV_MAX_MIP:`${r}.0`},uniforms:{envMap:{value:null},samples:{value:1},weights:{value:a},latitudinal:{value:!1},dTheta:{value:0},mipInt:{value:0},poleAxis:{value:o}},vertexShader:Ep(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;
			uniform int samples;
			uniform float weights[ n ];
			uniform bool latitudinal;
			uniform float dTheta;
			uniform float mipInt;
			uniform vec3 poleAxis;

			#define ENVMAP_TYPE_CUBE_UV
			#include <cube_uv_reflection_fragment>

			vec3 getSample( float theta, vec3 axis ) {

				float cosTheta = cos( theta );
				// Rodrigues' axis-angle rotation
				vec3 sampleDirection = vOutputDirection * cosTheta
					+ cross( axis, vOutputDirection ) * sin( theta )
					+ axis * dot( axis, vOutputDirection ) * ( 1.0 - cosTheta );

				return bilinearCubeUV( envMap, sampleDirection, mipInt );

			}

			void main() {

				vec3 axis = latitudinal ? poleAxis : cross( poleAxis, vOutputDirection );

				if ( all( equal( axis, vec3( 0.0 ) ) ) ) {

					axis = vec3( vOutputDirection.z, 0.0, - vOutputDirection.x );

				}

				axis = normalize( axis );

				gl_FragColor = vec4( 0.0, 0.0, 0.0, 1.0 );
				gl_FragColor.rgb += weights[ 0 ] * getSample( 0.0, axis );

				for ( int i = 1; i < n; i++ ) {

					if ( i >= samples ) {

						break;

					}

					float theta = dTheta * float( i );
					gl_FragColor.rgb += weights[ i ] * getSample( -1.0 * theta, axis );
					gl_FragColor.rgb += weights[ i ] * getSample( theta, axis );

				}

			}
		`,blending:Ja,depthTest:!1,depthWrite:!1})}function Jv(){return new is({name:"EquirectangularToCubeUV",uniforms:{envMap:{value:null}},vertexShader:Ep(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			varying vec3 vOutputDirection;

			uniform sampler2D envMap;

			#include <common>

			void main() {

				vec3 outputDirection = normalize( vOutputDirection );
				vec2 uv = equirectUv( outputDirection );

				gl_FragColor = vec4( texture2D ( envMap, uv ).rgb, 1.0 );

			}
		`,blending:Ja,depthTest:!1,depthWrite:!1})}function $v(){return new is({name:"CubemapToCubeUV",uniforms:{envMap:{value:null},flipEnvMap:{value:-1}},vertexShader:Ep(),fragmentShader:`

			precision mediump float;
			precision mediump int;

			uniform float flipEnvMap;

			varying vec3 vOutputDirection;

			uniform samplerCube envMap;

			void main() {

				gl_FragColor = textureCube( envMap, vec3( flipEnvMap * vOutputDirection.x, vOutputDirection.yz ) );

			}
		`,blending:Ja,depthTest:!1,depthWrite:!1})}function Ep(){return`

		precision mediump float;
		precision mediump int;

		attribute float faceIndex;

		varying vec3 vOutputDirection;

		// RH coordinate system; PMREM face-indexing convention
		vec3 getDirection( vec2 uv, float face ) {

			uv = 2.0 * uv - 1.0;

			vec3 direction = vec3( uv, 1.0 );

			if ( face == 0.0 ) {

				direction = direction.zyx; // ( 1, v, u ) pos x

			} else if ( face == 1.0 ) {

				direction = direction.xzy;
				direction.xz *= -1.0; // ( -u, 1, -v ) pos y

			} else if ( face == 2.0 ) {

				direction.x *= -1.0; // ( -u, v, 1 ) pos z

			} else if ( face == 3.0 ) {

				direction = direction.zyx;
				direction.xz *= -1.0; // ( -1, v, -u ) neg x

			} else if ( face == 4.0 ) {

				direction = direction.xzy;
				direction.xy *= -1.0; // ( -u, -1, v ) neg y

			} else if ( face == 5.0 ) {

				direction.z *= -1.0; // ( u, v, -1 ) neg z

			}

			return direction;

		}

		void main() {

			vOutputDirection = getDirection( uv, faceIndex );
			gl_Position = vec4( position, 1.0 );

		}
	`}function tT(r){let t=new WeakMap,n=null;function a(h){if(h&&h.isTexture){const m=h.mapping,p=m===_d||m===xd,g=m===kr||m===Gr;if(p||g){let v=t.get(h);const _=v!==void 0?v.texture.pmremVersion:0;if(h.isRenderTargetTexture&&h.pmremVersion!==_)return n===null&&(n=new Kv(r)),v=p?n.fromEquirectangular(h,v):n.fromCubemap(h,v),v.texture.pmremVersion=h.pmremVersion,t.set(h,v),v.texture;if(v!==void 0)return v.texture;{const y=h.image;return p&&y&&y.height>0||g&&y&&o(y)?(n===null&&(n=new Kv(r)),v=p?n.fromEquirectangular(h):n.fromCubemap(h),v.texture.pmremVersion=h.pmremVersion,t.set(h,v),h.addEventListener("dispose",c),v.texture):null}}}return h}function o(h){let m=0;const p=6;for(let g=0;g<p;g++)h[g]!==void 0&&m++;return m===p}function c(h){const m=h.target;m.removeEventListener("dispose",c);const p=t.get(m);p!==void 0&&(t.delete(m),p.dispose())}function u(){t=new WeakMap,n!==null&&(n.dispose(),n=null)}return{get:a,dispose:u}}function eT(r){const t={};function n(a){if(t[a]!==void 0)return t[a];let o;switch(a){case"WEBGL_depth_texture":o=r.getExtension("WEBGL_depth_texture")||r.getExtension("MOZ_WEBGL_depth_texture")||r.getExtension("WEBKIT_WEBGL_depth_texture");break;case"EXT_texture_filter_anisotropic":o=r.getExtension("EXT_texture_filter_anisotropic")||r.getExtension("MOZ_EXT_texture_filter_anisotropic")||r.getExtension("WEBKIT_EXT_texture_filter_anisotropic");break;case"WEBGL_compressed_texture_s3tc":o=r.getExtension("WEBGL_compressed_texture_s3tc")||r.getExtension("MOZ_WEBGL_compressed_texture_s3tc")||r.getExtension("WEBKIT_WEBGL_compressed_texture_s3tc");break;case"WEBGL_compressed_texture_pvrtc":o=r.getExtension("WEBGL_compressed_texture_pvrtc")||r.getExtension("WEBKIT_WEBGL_compressed_texture_pvrtc");break;default:o=r.getExtension(a)}return t[a]=o,o}return{has:function(a){return n(a)!==null},init:function(){n("EXT_color_buffer_float"),n("WEBGL_clip_cull_distance"),n("OES_texture_float_linear"),n("EXT_color_buffer_half_float"),n("WEBGL_multisampled_render_to_texture"),n("WEBGL_render_shared_exponent")},get:function(a){const o=n(a);return o===null&&Br("THREE.WebGLRenderer: "+a+" extension not supported."),o}}}function nT(r,t,n,a){const o={},c=new WeakMap;function u(v){const _=v.target;_.index!==null&&t.remove(_.index);for(const b in _.attributes)t.remove(_.attributes[b]);_.removeEventListener("dispose",u),delete o[_.id];const y=c.get(_);y&&(t.remove(y),c.delete(_)),a.releaseStatesOfGeometry(_),_.isInstancedBufferGeometry===!0&&delete _._maxInstanceCount,n.memory.geometries--}function h(v,_){return o[_.id]===!0||(_.addEventListener("dispose",u),o[_.id]=!0,n.memory.geometries++),_}function m(v){const _=v.attributes;for(const y in _)t.update(_[y],r.ARRAY_BUFFER)}function p(v){const _=[],y=v.index,b=v.attributes.position;let A=0;if(y!==null){const M=y.array;A=y.version;for(let D=0,T=M.length;D<T;D+=3){const L=M[D+0],F=M[D+1],I=M[D+2];_.push(L,F,F,I,I,L)}}else if(b!==void 0){const M=b.array;A=b.version;for(let D=0,T=M.length/3-1;D<T;D+=3){const L=D+0,F=D+1,I=D+2;_.push(L,F,F,I,I,L)}}else return;const S=new(H_(_)?j_:X_)(_,1);S.version=A;const x=c.get(v);x&&t.remove(x),c.set(v,S)}function g(v){const _=c.get(v);if(_){const y=v.index;y!==null&&_.version<y.version&&p(v)}else p(v);return c.get(v)}return{get:h,update:m,getWireframeAttribute:g}}function iT(r,t,n){let a;function o(_){a=_}let c,u;function h(_){c=_.type,u=_.bytesPerElement}function m(_,y){r.drawElements(a,y,c,_*u),n.update(y,a,1)}function p(_,y,b){b!==0&&(r.drawElementsInstanced(a,y,c,_*u,b),n.update(y,a,b))}function g(_,y,b){if(b===0)return;t.get("WEBGL_multi_draw").multiDrawElementsWEBGL(a,y,0,c,_,0,b);let S=0;for(let x=0;x<b;x++)S+=y[x];n.update(S,a,1)}function v(_,y,b,A){if(b===0)return;const S=t.get("WEBGL_multi_draw");if(S===null)for(let x=0;x<_.length;x++)p(_[x]/u,y[x],A[x]);else{S.multiDrawElementsInstancedWEBGL(a,y,0,c,_,0,A,0,b);let x=0;for(let M=0;M<b;M++)x+=y[M]*A[M];n.update(x,a,1)}}this.setMode=o,this.setIndex=h,this.render=m,this.renderInstances=p,this.renderMultiDraw=g,this.renderMultiDrawInstances=v}function aT(r){const t={geometries:0,textures:0},n={frame:0,calls:0,triangles:0,points:0,lines:0};function a(c,u,h){switch(n.calls++,u){case r.TRIANGLES:n.triangles+=h*(c/3);break;case r.LINES:n.lines+=h*(c/2);break;case r.LINE_STRIP:n.lines+=h*(c-1);break;case r.LINE_LOOP:n.lines+=h*c;break;case r.POINTS:n.points+=h*c;break;default:console.error("THREE.WebGLInfo: Unknown draw mode:",u);break}}function o(){n.calls=0,n.triangles=0,n.points=0,n.lines=0}return{memory:t,render:n,programs:null,autoReset:!0,reset:o,update:a}}function sT(r,t,n){const a=new WeakMap,o=new on;function c(u,h,m){const p=u.morphTargetInfluences,g=h.morphAttributes.position||h.morphAttributes.normal||h.morphAttributes.color,v=g!==void 0?g.length:0;let _=a.get(h);if(_===void 0||_.count!==v){let N=function(){k.dispose(),a.delete(h),h.removeEventListener("dispose",N)};var y=N;_!==void 0&&_.texture.dispose();const b=h.morphAttributes.position!==void 0,A=h.morphAttributes.normal!==void 0,S=h.morphAttributes.color!==void 0,x=h.morphAttributes.position||[],M=h.morphAttributes.normal||[],D=h.morphAttributes.color||[];let T=0;b===!0&&(T=1),A===!0&&(T=2),S===!0&&(T=3);let L=h.attributes.position.count*T,F=1;L>t.maxTextureSize&&(F=Math.ceil(L/t.maxTextureSize),L=t.maxTextureSize);const I=new Float32Array(L*F*4*v),k=new k_(I,L,F,v);k.type=Yi,k.needsUpdate=!0;const C=T*4;for(let B=0;B<v;B++){const et=x[B],ct=M[B],ft=D[B],ht=L*F*4*B;for(let H=0;H<et.count;H++){const K=H*C;b===!0&&(o.fromBufferAttribute(et,H),I[ht+K+0]=o.x,I[ht+K+1]=o.y,I[ht+K+2]=o.z,I[ht+K+3]=0),A===!0&&(o.fromBufferAttribute(ct,H),I[ht+K+4]=o.x,I[ht+K+5]=o.y,I[ht+K+6]=o.z,I[ht+K+7]=0),S===!0&&(o.fromBufferAttribute(ft,H),I[ht+K+8]=o.x,I[ht+K+9]=o.y,I[ht+K+10]=o.z,I[ht+K+11]=ft.itemSize===4?o.w:1)}}_={count:v,texture:k,size:new Se(L,F)},a.set(h,_),h.addEventListener("dispose",N)}if(u.isInstancedMesh===!0&&u.morphTexture!==null)m.getUniforms().setValue(r,"morphTexture",u.morphTexture,n);else{let b=0;for(let S=0;S<p.length;S++)b+=p[S];const A=h.morphTargetsRelative?1:1-b;m.getUniforms().setValue(r,"morphTargetBaseInfluence",A),m.getUniforms().setValue(r,"morphTargetInfluences",p)}m.getUniforms().setValue(r,"morphTargetsTexture",_.texture,n),m.getUniforms().setValue(r,"morphTargetsTextureSize",_.size)}return{update:c}}function rT(r,t,n,a){let o=new WeakMap;function c(m){const p=a.render.frame,g=m.geometry,v=t.get(m,g);if(o.get(v)!==p&&(t.update(v),o.set(v,p)),m.isInstancedMesh&&(m.hasEventListener("dispose",h)===!1&&m.addEventListener("dispose",h),o.get(m)!==p&&(n.update(m.instanceMatrix,r.ARRAY_BUFFER),m.instanceColor!==null&&n.update(m.instanceColor,r.ARRAY_BUFFER),o.set(m,p))),m.isSkinnedMesh){const _=m.skeleton;o.get(_)!==p&&(_.update(),o.set(_,p))}return v}function u(){o=new WeakMap}function h(m){const p=m.target;p.removeEventListener("dispose",h),n.remove(p.instanceMatrix),p.instanceColor!==null&&n.remove(p.instanceColor)}return{update:c,dispose:u}}const t1=new Hn,t_=new Q_(1,1),e1=new k_,n1=new LM,i1=new Y_,e_=[],n_=[],i_=new Float32Array(16),a_=new Float32Array(9),s_=new Float32Array(4);function Yr(r,t,n){const a=r[0];if(a<=0||a>0)return r;const o=t*n;let c=e_[o];if(c===void 0&&(c=new Float32Array(o),e_[o]=c),t!==0){a.toArray(c,0);for(let u=1,h=0;u!==t;++u)h+=n,r[u].toArray(c,h)}return c}function Sn(r,t){if(r.length!==t.length)return!1;for(let n=0,a=r.length;n<a;n++)if(r[n]!==t[n])return!1;return!0}function Mn(r,t){for(let n=0,a=t.length;n<a;n++)r[n]=t[n]}function uu(r,t){let n=n_[t];n===void 0&&(n=new Int32Array(t),n_[t]=n);for(let a=0;a!==t;++a)n[a]=r.allocateTextureUnit();return n}function oT(r,t){const n=this.cache;n[0]!==t&&(r.uniform1f(this.addr,t),n[0]=t)}function lT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(r.uniform2f(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Sn(n,t))return;r.uniform2fv(this.addr,t),Mn(n,t)}}function cT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(r.uniform3f(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else if(t.r!==void 0)(n[0]!==t.r||n[1]!==t.g||n[2]!==t.b)&&(r.uniform3f(this.addr,t.r,t.g,t.b),n[0]=t.r,n[1]=t.g,n[2]=t.b);else{if(Sn(n,t))return;r.uniform3fv(this.addr,t),Mn(n,t)}}function uT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(r.uniform4f(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Sn(n,t))return;r.uniform4fv(this.addr,t),Mn(n,t)}}function fT(r,t){const n=this.cache,a=t.elements;if(a===void 0){if(Sn(n,t))return;r.uniformMatrix2fv(this.addr,!1,t),Mn(n,t)}else{if(Sn(n,a))return;s_.set(a),r.uniformMatrix2fv(this.addr,!1,s_),Mn(n,a)}}function hT(r,t){const n=this.cache,a=t.elements;if(a===void 0){if(Sn(n,t))return;r.uniformMatrix3fv(this.addr,!1,t),Mn(n,t)}else{if(Sn(n,a))return;a_.set(a),r.uniformMatrix3fv(this.addr,!1,a_),Mn(n,a)}}function dT(r,t){const n=this.cache,a=t.elements;if(a===void 0){if(Sn(n,t))return;r.uniformMatrix4fv(this.addr,!1,t),Mn(n,t)}else{if(Sn(n,a))return;i_.set(a),r.uniformMatrix4fv(this.addr,!1,i_),Mn(n,a)}}function pT(r,t){const n=this.cache;n[0]!==t&&(r.uniform1i(this.addr,t),n[0]=t)}function mT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(r.uniform2i(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Sn(n,t))return;r.uniform2iv(this.addr,t),Mn(n,t)}}function gT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(r.uniform3i(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Sn(n,t))return;r.uniform3iv(this.addr,t),Mn(n,t)}}function vT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(r.uniform4i(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Sn(n,t))return;r.uniform4iv(this.addr,t),Mn(n,t)}}function _T(r,t){const n=this.cache;n[0]!==t&&(r.uniform1ui(this.addr,t),n[0]=t)}function xT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y)&&(r.uniform2ui(this.addr,t.x,t.y),n[0]=t.x,n[1]=t.y);else{if(Sn(n,t))return;r.uniform2uiv(this.addr,t),Mn(n,t)}}function yT(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z)&&(r.uniform3ui(this.addr,t.x,t.y,t.z),n[0]=t.x,n[1]=t.y,n[2]=t.z);else{if(Sn(n,t))return;r.uniform3uiv(this.addr,t),Mn(n,t)}}function ST(r,t){const n=this.cache;if(t.x!==void 0)(n[0]!==t.x||n[1]!==t.y||n[2]!==t.z||n[3]!==t.w)&&(r.uniform4ui(this.addr,t.x,t.y,t.z,t.w),n[0]=t.x,n[1]=t.y,n[2]=t.z,n[3]=t.w);else{if(Sn(n,t))return;r.uniform4uiv(this.addr,t),Mn(n,t)}}function MT(r,t,n){const a=this.cache,o=n.allocateTextureUnit();a[0]!==o&&(r.uniform1i(this.addr,o),a[0]=o);let c;this.type===r.SAMPLER_2D_SHADOW?(t_.compareFunction=F_,c=t_):c=t1,n.setTexture2D(t||c,o)}function ET(r,t,n){const a=this.cache,o=n.allocateTextureUnit();a[0]!==o&&(r.uniform1i(this.addr,o),a[0]=o),n.setTexture3D(t||n1,o)}function bT(r,t,n){const a=this.cache,o=n.allocateTextureUnit();a[0]!==o&&(r.uniform1i(this.addr,o),a[0]=o),n.setTextureCube(t||i1,o)}function TT(r,t,n){const a=this.cache,o=n.allocateTextureUnit();a[0]!==o&&(r.uniform1i(this.addr,o),a[0]=o),n.setTexture2DArray(t||e1,o)}function AT(r){switch(r){case 5126:return oT;case 35664:return lT;case 35665:return cT;case 35666:return uT;case 35674:return fT;case 35675:return hT;case 35676:return dT;case 5124:case 35670:return pT;case 35667:case 35671:return mT;case 35668:case 35672:return gT;case 35669:case 35673:return vT;case 5125:return _T;case 36294:return xT;case 36295:return yT;case 36296:return ST;case 35678:case 36198:case 36298:case 36306:case 35682:return MT;case 35679:case 36299:case 36307:return ET;case 35680:case 36300:case 36308:case 36293:return bT;case 36289:case 36303:case 36311:case 36292:return TT}}function RT(r,t){r.uniform1fv(this.addr,t)}function wT(r,t){const n=Yr(t,this.size,2);r.uniform2fv(this.addr,n)}function CT(r,t){const n=Yr(t,this.size,3);r.uniform3fv(this.addr,n)}function DT(r,t){const n=Yr(t,this.size,4);r.uniform4fv(this.addr,n)}function UT(r,t){const n=Yr(t,this.size,4);r.uniformMatrix2fv(this.addr,!1,n)}function NT(r,t){const n=Yr(t,this.size,9);r.uniformMatrix3fv(this.addr,!1,n)}function LT(r,t){const n=Yr(t,this.size,16);r.uniformMatrix4fv(this.addr,!1,n)}function OT(r,t){r.uniform1iv(this.addr,t)}function PT(r,t){r.uniform2iv(this.addr,t)}function zT(r,t){r.uniform3iv(this.addr,t)}function BT(r,t){r.uniform4iv(this.addr,t)}function IT(r,t){r.uniform1uiv(this.addr,t)}function FT(r,t){r.uniform2uiv(this.addr,t)}function HT(r,t){r.uniform3uiv(this.addr,t)}function kT(r,t){r.uniform4uiv(this.addr,t)}function GT(r,t,n){const a=this.cache,o=t.length,c=uu(n,o);Sn(a,c)||(r.uniform1iv(this.addr,c),Mn(a,c));for(let u=0;u!==o;++u)n.setTexture2D(t[u]||t1,c[u])}function VT(r,t,n){const a=this.cache,o=t.length,c=uu(n,o);Sn(a,c)||(r.uniform1iv(this.addr,c),Mn(a,c));for(let u=0;u!==o;++u)n.setTexture3D(t[u]||n1,c[u])}function XT(r,t,n){const a=this.cache,o=t.length,c=uu(n,o);Sn(a,c)||(r.uniform1iv(this.addr,c),Mn(a,c));for(let u=0;u!==o;++u)n.setTextureCube(t[u]||i1,c[u])}function jT(r,t,n){const a=this.cache,o=t.length,c=uu(n,o);Sn(a,c)||(r.uniform1iv(this.addr,c),Mn(a,c));for(let u=0;u!==o;++u)n.setTexture2DArray(t[u]||e1,c[u])}function WT(r){switch(r){case 5126:return RT;case 35664:return wT;case 35665:return CT;case 35666:return DT;case 35674:return UT;case 35675:return NT;case 35676:return LT;case 5124:case 35670:return OT;case 35667:case 35671:return PT;case 35668:case 35672:return zT;case 35669:case 35673:return BT;case 5125:return IT;case 36294:return FT;case 36295:return HT;case 36296:return kT;case 35678:case 36198:case 36298:case 36306:case 35682:return GT;case 35679:case 36299:case 36307:return VT;case 35680:case 36300:case 36308:case 36293:return XT;case 36289:case 36303:case 36311:case 36292:return jT}}class qT{constructor(t,n,a){this.id=t,this.addr=a,this.cache=[],this.type=n.type,this.setValue=AT(n.type)}}class YT{constructor(t,n,a){this.id=t,this.addr=a,this.cache=[],this.type=n.type,this.size=n.size,this.setValue=WT(n.type)}}class ZT{constructor(t){this.id=t,this.seq=[],this.map={}}setValue(t,n,a){const o=this.seq;for(let c=0,u=o.length;c!==u;++c){const h=o[c];h.setValue(t,n[h.id],a)}}}const Qh=/(\w+)(\])?(\[|\.)?/g;function r_(r,t){r.seq.push(t),r.map[t.id]=t}function KT(r,t,n){const a=r.name,o=a.length;for(Qh.lastIndex=0;;){const c=Qh.exec(a),u=Qh.lastIndex;let h=c[1];const m=c[2]==="]",p=c[3];if(m&&(h=h|0),p===void 0||p==="["&&u+2===o){r_(n,p===void 0?new qT(h,r,t):new YT(h,r,t));break}else{let v=n.map[h];v===void 0&&(v=new ZT(h),r_(n,v)),n=v}}}class Jc{constructor(t,n){this.seq=[],this.map={};const a=t.getProgramParameter(n,t.ACTIVE_UNIFORMS);for(let o=0;o<a;++o){const c=t.getActiveUniform(n,o),u=t.getUniformLocation(n,c.name);KT(c,u,this)}}setValue(t,n,a,o){const c=this.map[n];c!==void 0&&c.setValue(t,a,o)}setOptional(t,n,a){const o=n[a];o!==void 0&&this.setValue(t,a,o)}static upload(t,n,a,o){for(let c=0,u=n.length;c!==u;++c){const h=n[c],m=a[h.id];m.needsUpdate!==!1&&h.setValue(t,m.value,o)}}static seqWithValue(t,n){const a=[];for(let o=0,c=t.length;o!==c;++o){const u=t[o];u.id in n&&a.push(u)}return a}}function o_(r,t,n){const a=r.createShader(t);return r.shaderSource(a,n),r.compileShader(a),a}const QT=37297;let JT=0;function $T(r,t){const n=r.split(`
`),a=[],o=Math.max(t-6,0),c=Math.min(t+6,n.length);for(let u=o;u<c;u++){const h=u+1;a.push(`${h===t?">":" "} ${h}: ${n[u]}`)}return a.join(`
`)}const l_=new ue;function tA(r){De._getMatrix(l_,De.workingColorSpace,r);const t=`mat3( ${l_.elements.map(n=>n.toFixed(4))} )`;switch(De.getTransfer(r)){case tu:return[t,"LinearTransferOETF"];case He:return[t,"sRGBTransferOETF"];default:return console.warn("THREE.WebGLProgram: Unsupported color space: ",r),[t,"LinearTransferOETF"]}}function c_(r,t,n){const a=r.getShaderParameter(t,r.COMPILE_STATUS),c=(r.getShaderInfoLog(t)||"").trim();if(a&&c==="")return"";const u=/ERROR: 0:(\d+)/.exec(c);if(u){const h=parseInt(u[1]);return n.toUpperCase()+`

`+c+`

`+$T(r.getShaderSource(t),h)}else return c}function eA(r,t){const n=tA(t);return[`vec4 ${r}( vec4 value ) {`,`	return ${n[1]}( vec4( value.rgb * ${n[0]}, value.a ) );`,"}"].join(`
`)}function nA(r,t){let n;switch(t){case oM:n="Linear";break;case lM:n="Reinhard";break;case cM:n="Cineon";break;case uM:n="ACESFilmic";break;case hM:n="AgX";break;case dM:n="Neutral";break;case fM:n="Custom";break;default:console.warn("THREE.WebGLProgram: Unsupported toneMapping:",t),n="Linear"}return"vec3 "+r+"( vec3 color ) { return "+n+"ToneMapping( color ); }"}const Xc=new tt;function iA(){De.getLuminanceCoefficients(Xc);const r=Xc.x.toFixed(4),t=Xc.y.toFixed(4),n=Xc.z.toFixed(4);return["float luminance( const in vec3 rgb ) {",`	const vec3 weights = vec3( ${r}, ${t}, ${n} );`,"	return dot( weights, rgb );","}"].join(`
`)}function aA(r){return[r.extensionClipCullDistance?"#extension GL_ANGLE_clip_cull_distance : require":"",r.extensionMultiDraw?"#extension GL_ANGLE_multi_draw : require":""].filter(tl).join(`
`)}function sA(r){const t=[];for(const n in r){const a=r[n];a!==!1&&t.push("#define "+n+" "+a)}return t.join(`
`)}function rA(r,t){const n={},a=r.getProgramParameter(t,r.ACTIVE_ATTRIBUTES);for(let o=0;o<a;o++){const c=r.getActiveAttrib(t,o),u=c.name;let h=1;c.type===r.FLOAT_MAT2&&(h=2),c.type===r.FLOAT_MAT3&&(h=3),c.type===r.FLOAT_MAT4&&(h=4),n[u]={type:c.type,location:r.getAttribLocation(t,u),locationSize:h}}return n}function tl(r){return r!==""}function u_(r,t){const n=t.numSpotLightShadows+t.numSpotLightMaps-t.numSpotLightShadowsWithMaps;return r.replace(/NUM_DIR_LIGHTS/g,t.numDirLights).replace(/NUM_SPOT_LIGHTS/g,t.numSpotLights).replace(/NUM_SPOT_LIGHT_MAPS/g,t.numSpotLightMaps).replace(/NUM_SPOT_LIGHT_COORDS/g,n).replace(/NUM_RECT_AREA_LIGHTS/g,t.numRectAreaLights).replace(/NUM_POINT_LIGHTS/g,t.numPointLights).replace(/NUM_HEMI_LIGHTS/g,t.numHemiLights).replace(/NUM_DIR_LIGHT_SHADOWS/g,t.numDirLightShadows).replace(/NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS/g,t.numSpotLightShadowsWithMaps).replace(/NUM_SPOT_LIGHT_SHADOWS/g,t.numSpotLightShadows).replace(/NUM_POINT_LIGHT_SHADOWS/g,t.numPointLightShadows)}function f_(r,t){return r.replace(/NUM_CLIPPING_PLANES/g,t.numClippingPlanes).replace(/UNION_CLIPPING_PLANES/g,t.numClippingPlanes-t.numClipIntersection)}const oA=/^[ \t]*#include +<([\w\d./]+)>/gm;function Kd(r){return r.replace(oA,cA)}const lA=new Map;function cA(r,t){let n=de[t];if(n===void 0){const a=lA.get(t);if(a!==void 0)n=de[a],console.warn('THREE.WebGLRenderer: Shader chunk "%s" has been deprecated. Use "%s" instead.',t,a);else throw new Error("Can not resolve #include <"+t+">")}return Kd(n)}const uA=/#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*i\s*\+\+\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g;function h_(r){return r.replace(uA,fA)}function fA(r,t,n,a){let o="";for(let c=parseInt(t);c<parseInt(n);c++)o+=a.replace(/\[\s*i\s*\]/g,"[ "+c+" ]").replace(/UNROLLED_LOOP_INDEX/g,c);return o}function d_(r){let t=`precision ${r.precision} float;
	precision ${r.precision} int;
	precision ${r.precision} sampler2D;
	precision ${r.precision} samplerCube;
	precision ${r.precision} sampler3D;
	precision ${r.precision} sampler2DArray;
	precision ${r.precision} sampler2DShadow;
	precision ${r.precision} samplerCubeShadow;
	precision ${r.precision} sampler2DArrayShadow;
	precision ${r.precision} isampler2D;
	precision ${r.precision} isampler3D;
	precision ${r.precision} isamplerCube;
	precision ${r.precision} isampler2DArray;
	precision ${r.precision} usampler2D;
	precision ${r.precision} usampler3D;
	precision ${r.precision} usamplerCube;
	precision ${r.precision} usampler2DArray;
	`;return r.precision==="highp"?t+=`
#define HIGH_PRECISION`:r.precision==="mediump"?t+=`
#define MEDIUM_PRECISION`:r.precision==="lowp"&&(t+=`
#define LOW_PRECISION`),t}function hA(r){let t="SHADOWMAP_TYPE_BASIC";return r.shadowMapType===w_?t="SHADOWMAP_TYPE_PCF":r.shadowMapType===C_?t="SHADOWMAP_TYPE_PCF_SOFT":r.shadowMapType===_a&&(t="SHADOWMAP_TYPE_VSM"),t}function dA(r){let t="ENVMAP_TYPE_CUBE";if(r.envMap)switch(r.envMapMode){case kr:case Gr:t="ENVMAP_TYPE_CUBE";break;case ou:t="ENVMAP_TYPE_CUBE_UV";break}return t}function pA(r){let t="ENVMAP_MODE_REFLECTION";if(r.envMap)switch(r.envMapMode){case Gr:t="ENVMAP_MODE_REFRACTION";break}return t}function mA(r){let t="ENVMAP_BLENDING_NONE";if(r.envMap)switch(r.combine){case op:t="ENVMAP_BLENDING_MULTIPLY";break;case sM:t="ENVMAP_BLENDING_MIX";break;case rM:t="ENVMAP_BLENDING_ADD";break}return t}function gA(r){const t=r.envMapCubeUVHeight;if(t===null)return null;const n=Math.log2(t)-2,a=1/t;return{texelWidth:1/(3*Math.max(Math.pow(2,n),112)),texelHeight:a,maxMip:n}}function vA(r,t,n,a){const o=r.getContext(),c=n.defines;let u=n.vertexShader,h=n.fragmentShader;const m=hA(n),p=dA(n),g=pA(n),v=mA(n),_=gA(n),y=aA(n),b=sA(c),A=o.createProgram();let S,x,M=n.glslVersion?"#version "+n.glslVersion+`
`:"";n.isRawShaderMaterial?(S=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,b].filter(tl).join(`
`),S.length>0&&(S+=`
`),x=["#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,b].filter(tl).join(`
`),x.length>0&&(x+=`
`)):(S=[d_(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,b,n.extensionClipCullDistance?"#define USE_CLIP_DISTANCE":"",n.batching?"#define USE_BATCHING":"",n.batchingColor?"#define USE_BATCHING_COLOR":"",n.instancing?"#define USE_INSTANCING":"",n.instancingColor?"#define USE_INSTANCING_COLOR":"",n.instancingMorph?"#define USE_INSTANCING_MORPH":"",n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.map?"#define USE_MAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+g:"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.displacementMap?"#define USE_DISPLACEMENTMAP":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.mapUv?"#define MAP_UV "+n.mapUv:"",n.alphaMapUv?"#define ALPHAMAP_UV "+n.alphaMapUv:"",n.lightMapUv?"#define LIGHTMAP_UV "+n.lightMapUv:"",n.aoMapUv?"#define AOMAP_UV "+n.aoMapUv:"",n.emissiveMapUv?"#define EMISSIVEMAP_UV "+n.emissiveMapUv:"",n.bumpMapUv?"#define BUMPMAP_UV "+n.bumpMapUv:"",n.normalMapUv?"#define NORMALMAP_UV "+n.normalMapUv:"",n.displacementMapUv?"#define DISPLACEMENTMAP_UV "+n.displacementMapUv:"",n.metalnessMapUv?"#define METALNESSMAP_UV "+n.metalnessMapUv:"",n.roughnessMapUv?"#define ROUGHNESSMAP_UV "+n.roughnessMapUv:"",n.anisotropyMapUv?"#define ANISOTROPYMAP_UV "+n.anisotropyMapUv:"",n.clearcoatMapUv?"#define CLEARCOATMAP_UV "+n.clearcoatMapUv:"",n.clearcoatNormalMapUv?"#define CLEARCOAT_NORMALMAP_UV "+n.clearcoatNormalMapUv:"",n.clearcoatRoughnessMapUv?"#define CLEARCOAT_ROUGHNESSMAP_UV "+n.clearcoatRoughnessMapUv:"",n.iridescenceMapUv?"#define IRIDESCENCEMAP_UV "+n.iridescenceMapUv:"",n.iridescenceThicknessMapUv?"#define IRIDESCENCE_THICKNESSMAP_UV "+n.iridescenceThicknessMapUv:"",n.sheenColorMapUv?"#define SHEEN_COLORMAP_UV "+n.sheenColorMapUv:"",n.sheenRoughnessMapUv?"#define SHEEN_ROUGHNESSMAP_UV "+n.sheenRoughnessMapUv:"",n.specularMapUv?"#define SPECULARMAP_UV "+n.specularMapUv:"",n.specularColorMapUv?"#define SPECULAR_COLORMAP_UV "+n.specularColorMapUv:"",n.specularIntensityMapUv?"#define SPECULAR_INTENSITYMAP_UV "+n.specularIntensityMapUv:"",n.transmissionMapUv?"#define TRANSMISSIONMAP_UV "+n.transmissionMapUv:"",n.thicknessMapUv?"#define THICKNESSMAP_UV "+n.thicknessMapUv:"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.flatShading?"#define FLAT_SHADED":"",n.skinning?"#define USE_SKINNING":"",n.morphTargets?"#define USE_MORPHTARGETS":"",n.morphNormals&&n.flatShading===!1?"#define USE_MORPHNORMALS":"",n.morphColors?"#define USE_MORPHCOLORS":"",n.morphTargetsCount>0?"#define MORPHTARGETS_TEXTURE_STRIDE "+n.morphTextureStride:"",n.morphTargetsCount>0?"#define MORPHTARGETS_COUNT "+n.morphTargetsCount:"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+m:"",n.sizeAttenuation?"#define USE_SIZEATTENUATION":"",n.numLightProbes>0?"#define USE_LIGHT_PROBES":"",n.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",n.reversedDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 modelMatrix;","uniform mat4 modelViewMatrix;","uniform mat4 projectionMatrix;","uniform mat4 viewMatrix;","uniform mat3 normalMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;","#ifdef USE_INSTANCING","	attribute mat4 instanceMatrix;","#endif","#ifdef USE_INSTANCING_COLOR","	attribute vec3 instanceColor;","#endif","#ifdef USE_INSTANCING_MORPH","	uniform sampler2D morphTexture;","#endif","attribute vec3 position;","attribute vec3 normal;","attribute vec2 uv;","#ifdef USE_UV1","	attribute vec2 uv1;","#endif","#ifdef USE_UV2","	attribute vec2 uv2;","#endif","#ifdef USE_UV3","	attribute vec2 uv3;","#endif","#ifdef USE_TANGENT","	attribute vec4 tangent;","#endif","#if defined( USE_COLOR_ALPHA )","	attribute vec4 color;","#elif defined( USE_COLOR )","	attribute vec3 color;","#endif","#ifdef USE_SKINNING","	attribute vec4 skinIndex;","	attribute vec4 skinWeight;","#endif",`
`].filter(tl).join(`
`),x=[d_(n),"#define SHADER_TYPE "+n.shaderType,"#define SHADER_NAME "+n.shaderName,b,n.useFog&&n.fog?"#define USE_FOG":"",n.useFog&&n.fogExp2?"#define FOG_EXP2":"",n.alphaToCoverage?"#define ALPHA_TO_COVERAGE":"",n.map?"#define USE_MAP":"",n.matcap?"#define USE_MATCAP":"",n.envMap?"#define USE_ENVMAP":"",n.envMap?"#define "+p:"",n.envMap?"#define "+g:"",n.envMap?"#define "+v:"",_?"#define CUBEUV_TEXEL_WIDTH "+_.texelWidth:"",_?"#define CUBEUV_TEXEL_HEIGHT "+_.texelHeight:"",_?"#define CUBEUV_MAX_MIP "+_.maxMip+".0":"",n.lightMap?"#define USE_LIGHTMAP":"",n.aoMap?"#define USE_AOMAP":"",n.bumpMap?"#define USE_BUMPMAP":"",n.normalMap?"#define USE_NORMALMAP":"",n.normalMapObjectSpace?"#define USE_NORMALMAP_OBJECTSPACE":"",n.normalMapTangentSpace?"#define USE_NORMALMAP_TANGENTSPACE":"",n.emissiveMap?"#define USE_EMISSIVEMAP":"",n.anisotropy?"#define USE_ANISOTROPY":"",n.anisotropyMap?"#define USE_ANISOTROPYMAP":"",n.clearcoat?"#define USE_CLEARCOAT":"",n.clearcoatMap?"#define USE_CLEARCOATMAP":"",n.clearcoatRoughnessMap?"#define USE_CLEARCOAT_ROUGHNESSMAP":"",n.clearcoatNormalMap?"#define USE_CLEARCOAT_NORMALMAP":"",n.dispersion?"#define USE_DISPERSION":"",n.iridescence?"#define USE_IRIDESCENCE":"",n.iridescenceMap?"#define USE_IRIDESCENCEMAP":"",n.iridescenceThicknessMap?"#define USE_IRIDESCENCE_THICKNESSMAP":"",n.specularMap?"#define USE_SPECULARMAP":"",n.specularColorMap?"#define USE_SPECULAR_COLORMAP":"",n.specularIntensityMap?"#define USE_SPECULAR_INTENSITYMAP":"",n.roughnessMap?"#define USE_ROUGHNESSMAP":"",n.metalnessMap?"#define USE_METALNESSMAP":"",n.alphaMap?"#define USE_ALPHAMAP":"",n.alphaTest?"#define USE_ALPHATEST":"",n.alphaHash?"#define USE_ALPHAHASH":"",n.sheen?"#define USE_SHEEN":"",n.sheenColorMap?"#define USE_SHEEN_COLORMAP":"",n.sheenRoughnessMap?"#define USE_SHEEN_ROUGHNESSMAP":"",n.transmission?"#define USE_TRANSMISSION":"",n.transmissionMap?"#define USE_TRANSMISSIONMAP":"",n.thicknessMap?"#define USE_THICKNESSMAP":"",n.vertexTangents&&n.flatShading===!1?"#define USE_TANGENT":"",n.vertexColors||n.instancingColor||n.batchingColor?"#define USE_COLOR":"",n.vertexAlphas?"#define USE_COLOR_ALPHA":"",n.vertexUv1s?"#define USE_UV1":"",n.vertexUv2s?"#define USE_UV2":"",n.vertexUv3s?"#define USE_UV3":"",n.pointsUvs?"#define USE_POINTS_UV":"",n.gradientMap?"#define USE_GRADIENTMAP":"",n.flatShading?"#define FLAT_SHADED":"",n.doubleSided?"#define DOUBLE_SIDED":"",n.flipSided?"#define FLIP_SIDED":"",n.shadowMapEnabled?"#define USE_SHADOWMAP":"",n.shadowMapEnabled?"#define "+m:"",n.premultipliedAlpha?"#define PREMULTIPLIED_ALPHA":"",n.numLightProbes>0?"#define USE_LIGHT_PROBES":"",n.decodeVideoTexture?"#define DECODE_VIDEO_TEXTURE":"",n.decodeVideoTextureEmissive?"#define DECODE_VIDEO_TEXTURE_EMISSIVE":"",n.logarithmicDepthBuffer?"#define USE_LOGDEPTHBUF":"",n.reversedDepthBuffer?"#define USE_REVERSEDEPTHBUF":"","uniform mat4 viewMatrix;","uniform vec3 cameraPosition;","uniform bool isOrthographic;",n.toneMapping!==$a?"#define TONE_MAPPING":"",n.toneMapping!==$a?de.tonemapping_pars_fragment:"",n.toneMapping!==$a?nA("toneMapping",n.toneMapping):"",n.dithering?"#define DITHERING":"",n.opaque?"#define OPAQUE":"",de.colorspace_pars_fragment,eA("linearToOutputTexel",n.outputColorSpace),iA(),n.useDepthPacking?"#define DEPTH_PACKING "+n.depthPacking:"",`
`].filter(tl).join(`
`)),u=Kd(u),u=u_(u,n),u=f_(u,n),h=Kd(h),h=u_(h,n),h=f_(h,n),u=h_(u),h=h_(h),n.isRawShaderMaterial!==!0&&(M=`#version 300 es
`,S=[y,"#define attribute in","#define varying out","#define texture2D texture"].join(`
`)+`
`+S,x=["#define varying in",n.glslVersion===_v?"":"layout(location = 0) out highp vec4 pc_fragColor;",n.glslVersion===_v?"":"#define gl_FragColor pc_fragColor","#define gl_FragDepthEXT gl_FragDepth","#define texture2D texture","#define textureCube texture","#define texture2DProj textureProj","#define texture2DLodEXT textureLod","#define texture2DProjLodEXT textureProjLod","#define textureCubeLodEXT textureLod","#define texture2DGradEXT textureGrad","#define texture2DProjGradEXT textureProjGrad","#define textureCubeGradEXT textureGrad"].join(`
`)+`
`+x);const D=M+S+u,T=M+x+h,L=o_(o,o.VERTEX_SHADER,D),F=o_(o,o.FRAGMENT_SHADER,T);o.attachShader(A,L),o.attachShader(A,F),n.index0AttributeName!==void 0?o.bindAttribLocation(A,0,n.index0AttributeName):n.morphTargets===!0&&o.bindAttribLocation(A,0,"position"),o.linkProgram(A);function I(B){if(r.debug.checkShaderErrors){const et=o.getProgramInfoLog(A)||"",ct=o.getShaderInfoLog(L)||"",ft=o.getShaderInfoLog(F)||"",ht=et.trim(),H=ct.trim(),K=ft.trim();let Y=!0,St=!0;if(o.getProgramParameter(A,o.LINK_STATUS)===!1)if(Y=!1,typeof r.debug.onShaderError=="function")r.debug.onShaderError(o,A,L,F);else{const P=c_(o,L,"vertex"),nt=c_(o,F,"fragment");console.error("THREE.WebGLProgram: Shader Error "+o.getError()+" - VALIDATE_STATUS "+o.getProgramParameter(A,o.VALIDATE_STATUS)+`

Material Name: `+B.name+`
Material Type: `+B.type+`

Program Info Log: `+ht+`
`+P+`
`+nt)}else ht!==""?console.warn("THREE.WebGLProgram: Program Info Log:",ht):(H===""||K==="")&&(St=!1);St&&(B.diagnostics={runnable:Y,programLog:ht,vertexShader:{log:H,prefix:S},fragmentShader:{log:K,prefix:x}})}o.deleteShader(L),o.deleteShader(F),k=new Jc(o,A),C=rA(o,A)}let k;this.getUniforms=function(){return k===void 0&&I(this),k};let C;this.getAttributes=function(){return C===void 0&&I(this),C};let N=n.rendererExtensionParallelShaderCompile===!1;return this.isReady=function(){return N===!1&&(N=o.getProgramParameter(A,QT)),N},this.destroy=function(){a.releaseStatesOfProgram(this),o.deleteProgram(A),this.program=void 0},this.type=n.shaderType,this.name=n.shaderName,this.id=JT++,this.cacheKey=t,this.usedTimes=1,this.program=A,this.vertexShader=L,this.fragmentShader=F,this}let _A=0;class xA{constructor(){this.shaderCache=new Map,this.materialCache=new Map}update(t){const n=t.vertexShader,a=t.fragmentShader,o=this._getShaderStage(n),c=this._getShaderStage(a),u=this._getShaderCacheForMaterial(t);return u.has(o)===!1&&(u.add(o),o.usedTimes++),u.has(c)===!1&&(u.add(c),c.usedTimes++),this}remove(t){const n=this.materialCache.get(t);for(const a of n)a.usedTimes--,a.usedTimes===0&&this.shaderCache.delete(a.code);return this.materialCache.delete(t),this}getVertexShaderID(t){return this._getShaderStage(t.vertexShader).id}getFragmentShaderID(t){return this._getShaderStage(t.fragmentShader).id}dispose(){this.shaderCache.clear(),this.materialCache.clear()}_getShaderCacheForMaterial(t){const n=this.materialCache;let a=n.get(t);return a===void 0&&(a=new Set,n.set(t,a)),a}_getShaderStage(t){const n=this.shaderCache;let a=n.get(t);return a===void 0&&(a=new yA(t),n.set(t,a)),a}}class yA{constructor(t){this.id=_A++,this.code=t,this.usedTimes=0}}function SA(r,t,n,a,o,c,u){const h=new mp,m=new xA,p=new Set,g=[],v=o.logarithmicDepthBuffer,_=o.vertexTextures;let y=o.precision;const b={MeshDepthMaterial:"depth",MeshDistanceMaterial:"distanceRGBA",MeshNormalMaterial:"normal",MeshBasicMaterial:"basic",MeshLambertMaterial:"lambert",MeshPhongMaterial:"phong",MeshToonMaterial:"toon",MeshStandardMaterial:"physical",MeshPhysicalMaterial:"physical",MeshMatcapMaterial:"matcap",LineBasicMaterial:"basic",LineDashedMaterial:"dashed",PointsMaterial:"points",ShadowMaterial:"shadow",SpriteMaterial:"sprite"};function A(C){return p.add(C),C===0?"uv":`uv${C}`}function S(C,N,B,et,ct){const ft=et.fog,ht=ct.geometry,H=C.isMeshStandardMaterial?et.environment:null,K=(C.isMeshStandardMaterial?n:t).get(C.envMap||H),Y=K&&K.mapping===ou?K.image.height:null,St=b[C.type];C.precision!==null&&(y=o.getMaxPrecision(C.precision),y!==C.precision&&console.warn("THREE.WebGLProgram.getParameters:",C.precision,"not supported, using",y,"instead."));const P=ht.morphAttributes.position||ht.morphAttributes.normal||ht.morphAttributes.color,nt=P!==void 0?P.length:0;let yt=0;ht.morphAttributes.position!==void 0&&(yt=1),ht.morphAttributes.normal!==void 0&&(yt=2),ht.morphAttributes.color!==void 0&&(yt=3);let Mt,Dt,st,mt;if(St){const Re=qi[St];Mt=Re.vertexShader,Dt=Re.fragmentShader}else Mt=C.vertexShader,Dt=C.fragmentShader,m.update(C),st=m.getVertexShaderID(C),mt=m.getFragmentShaderID(C);const Et=r.getRenderTarget(),zt=r.state.buffers.depth.getReversed(),Zt=ct.isInstancedMesh===!0,se=ct.isBatchedMesh===!0,Xe=!!C.map,ve=!!C.matcap,V=!!K,Ne=!!C.aoMap,$t=!!C.lightMap,Ae=!!C.bumpMap,Ht=!!C.normalMap,je=!!C.displacementMap,kt=!!C.emissiveMap,le=!!C.metalnessMap,$e=!!C.roughnessMap,tn=C.anisotropy>0,z=C.clearcoat>0,R=C.dispersion>0,it=C.iridescence>0,dt=C.sheen>0,xt=C.transmission>0,ut=tn&&!!C.anisotropyMap,Bt=z&&!!C.clearcoatMap,wt=z&&!!C.clearcoatNormalMap,Wt=z&&!!C.clearcoatRoughnessMap,Yt=it&&!!C.iridescenceMap,bt=it&&!!C.iridescenceThicknessMap,Lt=dt&&!!C.sheenColorMap,Qt=dt&&!!C.sheenRoughnessMap,Xt=!!C.specularMap,Ut=!!C.specularColorMap,oe=!!C.specularIntensityMap,j=xt&&!!C.transmissionMap,Rt=xt&&!!C.thicknessMap,Ct=!!C.gradientMap,It=!!C.alphaMap,Tt=C.alphaTest>0,_t=!!C.alphaHash,Vt=!!C.extensions;let re=$a;C.toneMapped&&(Et===null||Et.isXRRenderTarget===!0)&&(re=r.toneMapping);const Le={shaderID:St,shaderType:C.type,shaderName:C.name,vertexShader:Mt,fragmentShader:Dt,defines:C.defines,customVertexShaderID:st,customFragmentShaderID:mt,isRawShaderMaterial:C.isRawShaderMaterial===!0,glslVersion:C.glslVersion,precision:y,batching:se,batchingColor:se&&ct._colorsTexture!==null,instancing:Zt,instancingColor:Zt&&ct.instanceColor!==null,instancingMorph:Zt&&ct.morphTexture!==null,supportsVertexTextures:_,outputColorSpace:Et===null?r.outputColorSpace:Et.isXRRenderTarget===!0?Et.texture.colorSpace:Vr,alphaToCoverage:!!C.alphaToCoverage,map:Xe,matcap:ve,envMap:V,envMapMode:V&&K.mapping,envMapCubeUVHeight:Y,aoMap:Ne,lightMap:$t,bumpMap:Ae,normalMap:Ht,displacementMap:_&&je,emissiveMap:kt,normalMapObjectSpace:Ht&&C.normalMapType===vM,normalMapTangentSpace:Ht&&C.normalMapType===I_,metalnessMap:le,roughnessMap:$e,anisotropy:tn,anisotropyMap:ut,clearcoat:z,clearcoatMap:Bt,clearcoatNormalMap:wt,clearcoatRoughnessMap:Wt,dispersion:R,iridescence:it,iridescenceMap:Yt,iridescenceThicknessMap:bt,sheen:dt,sheenColorMap:Lt,sheenRoughnessMap:Qt,specularMap:Xt,specularColorMap:Ut,specularIntensityMap:oe,transmission:xt,transmissionMap:j,thicknessMap:Rt,gradientMap:Ct,opaque:C.transparent===!1&&C.blending===zr&&C.alphaToCoverage===!1,alphaMap:It,alphaTest:Tt,alphaHash:_t,combine:C.combine,mapUv:Xe&&A(C.map.channel),aoMapUv:Ne&&A(C.aoMap.channel),lightMapUv:$t&&A(C.lightMap.channel),bumpMapUv:Ae&&A(C.bumpMap.channel),normalMapUv:Ht&&A(C.normalMap.channel),displacementMapUv:je&&A(C.displacementMap.channel),emissiveMapUv:kt&&A(C.emissiveMap.channel),metalnessMapUv:le&&A(C.metalnessMap.channel),roughnessMapUv:$e&&A(C.roughnessMap.channel),anisotropyMapUv:ut&&A(C.anisotropyMap.channel),clearcoatMapUv:Bt&&A(C.clearcoatMap.channel),clearcoatNormalMapUv:wt&&A(C.clearcoatNormalMap.channel),clearcoatRoughnessMapUv:Wt&&A(C.clearcoatRoughnessMap.channel),iridescenceMapUv:Yt&&A(C.iridescenceMap.channel),iridescenceThicknessMapUv:bt&&A(C.iridescenceThicknessMap.channel),sheenColorMapUv:Lt&&A(C.sheenColorMap.channel),sheenRoughnessMapUv:Qt&&A(C.sheenRoughnessMap.channel),specularMapUv:Xt&&A(C.specularMap.channel),specularColorMapUv:Ut&&A(C.specularColorMap.channel),specularIntensityMapUv:oe&&A(C.specularIntensityMap.channel),transmissionMapUv:j&&A(C.transmissionMap.channel),thicknessMapUv:Rt&&A(C.thicknessMap.channel),alphaMapUv:It&&A(C.alphaMap.channel),vertexTangents:!!ht.attributes.tangent&&(Ht||tn),vertexColors:C.vertexColors,vertexAlphas:C.vertexColors===!0&&!!ht.attributes.color&&ht.attributes.color.itemSize===4,pointsUvs:ct.isPoints===!0&&!!ht.attributes.uv&&(Xe||It),fog:!!ft,useFog:C.fog===!0,fogExp2:!!ft&&ft.isFogExp2,flatShading:C.flatShading===!0&&C.wireframe===!1,sizeAttenuation:C.sizeAttenuation===!0,logarithmicDepthBuffer:v,reversedDepthBuffer:zt,skinning:ct.isSkinnedMesh===!0,morphTargets:ht.morphAttributes.position!==void 0,morphNormals:ht.morphAttributes.normal!==void 0,morphColors:ht.morphAttributes.color!==void 0,morphTargetsCount:nt,morphTextureStride:yt,numDirLights:N.directional.length,numPointLights:N.point.length,numSpotLights:N.spot.length,numSpotLightMaps:N.spotLightMap.length,numRectAreaLights:N.rectArea.length,numHemiLights:N.hemi.length,numDirLightShadows:N.directionalShadowMap.length,numPointLightShadows:N.pointShadowMap.length,numSpotLightShadows:N.spotShadowMap.length,numSpotLightShadowsWithMaps:N.numSpotLightShadowsWithMaps,numLightProbes:N.numLightProbes,numClippingPlanes:u.numPlanes,numClipIntersection:u.numIntersection,dithering:C.dithering,shadowMapEnabled:r.shadowMap.enabled&&B.length>0,shadowMapType:r.shadowMap.type,toneMapping:re,decodeVideoTexture:Xe&&C.map.isVideoTexture===!0&&De.getTransfer(C.map.colorSpace)===He,decodeVideoTextureEmissive:kt&&C.emissiveMap.isVideoTexture===!0&&De.getTransfer(C.emissiveMap.colorSpace)===He,premultipliedAlpha:C.premultipliedAlpha,doubleSided:C.side===Oi,flipSided:C.side===ni,useDepthPacking:C.depthPacking>=0,depthPacking:C.depthPacking||0,index0AttributeName:C.index0AttributeName,extensionClipCullDistance:Vt&&C.extensions.clipCullDistance===!0&&a.has("WEBGL_clip_cull_distance"),extensionMultiDraw:(Vt&&C.extensions.multiDraw===!0||se)&&a.has("WEBGL_multi_draw"),rendererExtensionParallelShaderCompile:a.has("KHR_parallel_shader_compile"),customProgramCacheKey:C.customProgramCacheKey()};return Le.vertexUv1s=p.has(1),Le.vertexUv2s=p.has(2),Le.vertexUv3s=p.has(3),p.clear(),Le}function x(C){const N=[];if(C.shaderID?N.push(C.shaderID):(N.push(C.customVertexShaderID),N.push(C.customFragmentShaderID)),C.defines!==void 0)for(const B in C.defines)N.push(B),N.push(C.defines[B]);return C.isRawShaderMaterial===!1&&(M(N,C),D(N,C),N.push(r.outputColorSpace)),N.push(C.customProgramCacheKey),N.join()}function M(C,N){C.push(N.precision),C.push(N.outputColorSpace),C.push(N.envMapMode),C.push(N.envMapCubeUVHeight),C.push(N.mapUv),C.push(N.alphaMapUv),C.push(N.lightMapUv),C.push(N.aoMapUv),C.push(N.bumpMapUv),C.push(N.normalMapUv),C.push(N.displacementMapUv),C.push(N.emissiveMapUv),C.push(N.metalnessMapUv),C.push(N.roughnessMapUv),C.push(N.anisotropyMapUv),C.push(N.clearcoatMapUv),C.push(N.clearcoatNormalMapUv),C.push(N.clearcoatRoughnessMapUv),C.push(N.iridescenceMapUv),C.push(N.iridescenceThicknessMapUv),C.push(N.sheenColorMapUv),C.push(N.sheenRoughnessMapUv),C.push(N.specularMapUv),C.push(N.specularColorMapUv),C.push(N.specularIntensityMapUv),C.push(N.transmissionMapUv),C.push(N.thicknessMapUv),C.push(N.combine),C.push(N.fogExp2),C.push(N.sizeAttenuation),C.push(N.morphTargetsCount),C.push(N.morphAttributeCount),C.push(N.numDirLights),C.push(N.numPointLights),C.push(N.numSpotLights),C.push(N.numSpotLightMaps),C.push(N.numHemiLights),C.push(N.numRectAreaLights),C.push(N.numDirLightShadows),C.push(N.numPointLightShadows),C.push(N.numSpotLightShadows),C.push(N.numSpotLightShadowsWithMaps),C.push(N.numLightProbes),C.push(N.shadowMapType),C.push(N.toneMapping),C.push(N.numClippingPlanes),C.push(N.numClipIntersection),C.push(N.depthPacking)}function D(C,N){h.disableAll(),N.supportsVertexTextures&&h.enable(0),N.instancing&&h.enable(1),N.instancingColor&&h.enable(2),N.instancingMorph&&h.enable(3),N.matcap&&h.enable(4),N.envMap&&h.enable(5),N.normalMapObjectSpace&&h.enable(6),N.normalMapTangentSpace&&h.enable(7),N.clearcoat&&h.enable(8),N.iridescence&&h.enable(9),N.alphaTest&&h.enable(10),N.vertexColors&&h.enable(11),N.vertexAlphas&&h.enable(12),N.vertexUv1s&&h.enable(13),N.vertexUv2s&&h.enable(14),N.vertexUv3s&&h.enable(15),N.vertexTangents&&h.enable(16),N.anisotropy&&h.enable(17),N.alphaHash&&h.enable(18),N.batching&&h.enable(19),N.dispersion&&h.enable(20),N.batchingColor&&h.enable(21),N.gradientMap&&h.enable(22),C.push(h.mask),h.disableAll(),N.fog&&h.enable(0),N.useFog&&h.enable(1),N.flatShading&&h.enable(2),N.logarithmicDepthBuffer&&h.enable(3),N.reversedDepthBuffer&&h.enable(4),N.skinning&&h.enable(5),N.morphTargets&&h.enable(6),N.morphNormals&&h.enable(7),N.morphColors&&h.enable(8),N.premultipliedAlpha&&h.enable(9),N.shadowMapEnabled&&h.enable(10),N.doubleSided&&h.enable(11),N.flipSided&&h.enable(12),N.useDepthPacking&&h.enable(13),N.dithering&&h.enable(14),N.transmission&&h.enable(15),N.sheen&&h.enable(16),N.opaque&&h.enable(17),N.pointsUvs&&h.enable(18),N.decodeVideoTexture&&h.enable(19),N.decodeVideoTextureEmissive&&h.enable(20),N.alphaToCoverage&&h.enable(21),C.push(h.mask)}function T(C){const N=b[C.type];let B;if(N){const et=qi[N];B=WM.clone(et.uniforms)}else B=C.uniforms;return B}function L(C,N){let B;for(let et=0,ct=g.length;et<ct;et++){const ft=g[et];if(ft.cacheKey===N){B=ft,++B.usedTimes;break}}return B===void 0&&(B=new vA(r,N,C,c),g.push(B)),B}function F(C){if(--C.usedTimes===0){const N=g.indexOf(C);g[N]=g[g.length-1],g.pop(),C.destroy()}}function I(C){m.remove(C)}function k(){m.dispose()}return{getParameters:S,getProgramCacheKey:x,getUniforms:T,acquireProgram:L,releaseProgram:F,releaseShaderCache:I,programs:g,dispose:k}}function MA(){let r=new WeakMap;function t(u){return r.has(u)}function n(u){let h=r.get(u);return h===void 0&&(h={},r.set(u,h)),h}function a(u){r.delete(u)}function o(u,h,m){r.get(u)[h]=m}function c(){r=new WeakMap}return{has:t,get:n,remove:a,update:o,dispose:c}}function EA(r,t){return r.groupOrder!==t.groupOrder?r.groupOrder-t.groupOrder:r.renderOrder!==t.renderOrder?r.renderOrder-t.renderOrder:r.material.id!==t.material.id?r.material.id-t.material.id:r.z!==t.z?r.z-t.z:r.id-t.id}function p_(r,t){return r.groupOrder!==t.groupOrder?r.groupOrder-t.groupOrder:r.renderOrder!==t.renderOrder?r.renderOrder-t.renderOrder:r.z!==t.z?t.z-r.z:r.id-t.id}function m_(){const r=[];let t=0;const n=[],a=[],o=[];function c(){t=0,n.length=0,a.length=0,o.length=0}function u(v,_,y,b,A,S){let x=r[t];return x===void 0?(x={id:v.id,object:v,geometry:_,material:y,groupOrder:b,renderOrder:v.renderOrder,z:A,group:S},r[t]=x):(x.id=v.id,x.object=v,x.geometry=_,x.material=y,x.groupOrder=b,x.renderOrder=v.renderOrder,x.z=A,x.group=S),t++,x}function h(v,_,y,b,A,S){const x=u(v,_,y,b,A,S);y.transmission>0?a.push(x):y.transparent===!0?o.push(x):n.push(x)}function m(v,_,y,b,A,S){const x=u(v,_,y,b,A,S);y.transmission>0?a.unshift(x):y.transparent===!0?o.unshift(x):n.unshift(x)}function p(v,_){n.length>1&&n.sort(v||EA),a.length>1&&a.sort(_||p_),o.length>1&&o.sort(_||p_)}function g(){for(let v=t,_=r.length;v<_;v++){const y=r[v];if(y.id===null)break;y.id=null,y.object=null,y.geometry=null,y.material=null,y.group=null}}return{opaque:n,transmissive:a,transparent:o,init:c,push:h,unshift:m,finish:g,sort:p}}function bA(){let r=new WeakMap;function t(a,o){const c=r.get(a);let u;return c===void 0?(u=new m_,r.set(a,[u])):o>=c.length?(u=new m_,c.push(u)):u=c[o],u}function n(){r=new WeakMap}return{get:t,dispose:n}}function TA(){const r={};return{get:function(t){if(r[t.id]!==void 0)return r[t.id];let n;switch(t.type){case"DirectionalLight":n={direction:new tt,color:new Te};break;case"SpotLight":n={position:new tt,direction:new tt,color:new Te,distance:0,coneCos:0,penumbraCos:0,decay:0};break;case"PointLight":n={position:new tt,color:new Te,distance:0,decay:0};break;case"HemisphereLight":n={direction:new tt,skyColor:new Te,groundColor:new Te};break;case"RectAreaLight":n={color:new Te,position:new tt,halfWidth:new tt,halfHeight:new tt};break}return r[t.id]=n,n}}}function AA(){const r={};return{get:function(t){if(r[t.id]!==void 0)return r[t.id];let n;switch(t.type){case"DirectionalLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Se};break;case"SpotLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Se};break;case"PointLight":n={shadowIntensity:1,shadowBias:0,shadowNormalBias:0,shadowRadius:1,shadowMapSize:new Se,shadowCameraNear:1,shadowCameraFar:1e3};break}return r[t.id]=n,n}}}let RA=0;function wA(r,t){return(t.castShadow?2:0)-(r.castShadow?2:0)+(t.map?1:0)-(r.map?1:0)}function CA(r){const t=new TA,n=AA(),a={version:0,hash:{directionalLength:-1,pointLength:-1,spotLength:-1,rectAreaLength:-1,hemiLength:-1,numDirectionalShadows:-1,numPointShadows:-1,numSpotShadows:-1,numSpotMaps:-1,numLightProbes:-1},ambient:[0,0,0],probe:[],directional:[],directionalShadow:[],directionalShadowMap:[],directionalShadowMatrix:[],spot:[],spotLightMap:[],spotShadow:[],spotShadowMap:[],spotLightMatrix:[],rectArea:[],rectAreaLTC1:null,rectAreaLTC2:null,point:[],pointShadow:[],pointShadowMap:[],pointShadowMatrix:[],hemi:[],numSpotLightShadowsWithMaps:0,numLightProbes:0};for(let p=0;p<9;p++)a.probe.push(new tt);const o=new tt,c=new qe,u=new qe;function h(p){let g=0,v=0,_=0;for(let C=0;C<9;C++)a.probe[C].set(0,0,0);let y=0,b=0,A=0,S=0,x=0,M=0,D=0,T=0,L=0,F=0,I=0;p.sort(wA);for(let C=0,N=p.length;C<N;C++){const B=p[C],et=B.color,ct=B.intensity,ft=B.distance,ht=B.shadow&&B.shadow.map?B.shadow.map.texture:null;if(B.isAmbientLight)g+=et.r*ct,v+=et.g*ct,_+=et.b*ct;else if(B.isLightProbe){for(let H=0;H<9;H++)a.probe[H].addScaledVector(B.sh.coefficients[H],ct);I++}else if(B.isDirectionalLight){const H=t.get(B);if(H.color.copy(B.color).multiplyScalar(B.intensity),B.castShadow){const K=B.shadow,Y=n.get(B);Y.shadowIntensity=K.intensity,Y.shadowBias=K.bias,Y.shadowNormalBias=K.normalBias,Y.shadowRadius=K.radius,Y.shadowMapSize=K.mapSize,a.directionalShadow[y]=Y,a.directionalShadowMap[y]=ht,a.directionalShadowMatrix[y]=B.shadow.matrix,M++}a.directional[y]=H,y++}else if(B.isSpotLight){const H=t.get(B);H.position.setFromMatrixPosition(B.matrixWorld),H.color.copy(et).multiplyScalar(ct),H.distance=ft,H.coneCos=Math.cos(B.angle),H.penumbraCos=Math.cos(B.angle*(1-B.penumbra)),H.decay=B.decay,a.spot[A]=H;const K=B.shadow;if(B.map&&(a.spotLightMap[L]=B.map,L++,K.updateMatrices(B),B.castShadow&&F++),a.spotLightMatrix[A]=K.matrix,B.castShadow){const Y=n.get(B);Y.shadowIntensity=K.intensity,Y.shadowBias=K.bias,Y.shadowNormalBias=K.normalBias,Y.shadowRadius=K.radius,Y.shadowMapSize=K.mapSize,a.spotShadow[A]=Y,a.spotShadowMap[A]=ht,T++}A++}else if(B.isRectAreaLight){const H=t.get(B);H.color.copy(et).multiplyScalar(ct),H.halfWidth.set(B.width*.5,0,0),H.halfHeight.set(0,B.height*.5,0),a.rectArea[S]=H,S++}else if(B.isPointLight){const H=t.get(B);if(H.color.copy(B.color).multiplyScalar(B.intensity),H.distance=B.distance,H.decay=B.decay,B.castShadow){const K=B.shadow,Y=n.get(B);Y.shadowIntensity=K.intensity,Y.shadowBias=K.bias,Y.shadowNormalBias=K.normalBias,Y.shadowRadius=K.radius,Y.shadowMapSize=K.mapSize,Y.shadowCameraNear=K.camera.near,Y.shadowCameraFar=K.camera.far,a.pointShadow[b]=Y,a.pointShadowMap[b]=ht,a.pointShadowMatrix[b]=B.shadow.matrix,D++}a.point[b]=H,b++}else if(B.isHemisphereLight){const H=t.get(B);H.skyColor.copy(B.color).multiplyScalar(ct),H.groundColor.copy(B.groundColor).multiplyScalar(ct),a.hemi[x]=H,x++}}S>0&&(r.has("OES_texture_float_linear")===!0?(a.rectAreaLTC1=Pt.LTC_FLOAT_1,a.rectAreaLTC2=Pt.LTC_FLOAT_2):(a.rectAreaLTC1=Pt.LTC_HALF_1,a.rectAreaLTC2=Pt.LTC_HALF_2)),a.ambient[0]=g,a.ambient[1]=v,a.ambient[2]=_;const k=a.hash;(k.directionalLength!==y||k.pointLength!==b||k.spotLength!==A||k.rectAreaLength!==S||k.hemiLength!==x||k.numDirectionalShadows!==M||k.numPointShadows!==D||k.numSpotShadows!==T||k.numSpotMaps!==L||k.numLightProbes!==I)&&(a.directional.length=y,a.spot.length=A,a.rectArea.length=S,a.point.length=b,a.hemi.length=x,a.directionalShadow.length=M,a.directionalShadowMap.length=M,a.pointShadow.length=D,a.pointShadowMap.length=D,a.spotShadow.length=T,a.spotShadowMap.length=T,a.directionalShadowMatrix.length=M,a.pointShadowMatrix.length=D,a.spotLightMatrix.length=T+L-F,a.spotLightMap.length=L,a.numSpotLightShadowsWithMaps=F,a.numLightProbes=I,k.directionalLength=y,k.pointLength=b,k.spotLength=A,k.rectAreaLength=S,k.hemiLength=x,k.numDirectionalShadows=M,k.numPointShadows=D,k.numSpotShadows=T,k.numSpotMaps=L,k.numLightProbes=I,a.version=RA++)}function m(p,g){let v=0,_=0,y=0,b=0,A=0;const S=g.matrixWorldInverse;for(let x=0,M=p.length;x<M;x++){const D=p[x];if(D.isDirectionalLight){const T=a.directional[v];T.direction.setFromMatrixPosition(D.matrixWorld),o.setFromMatrixPosition(D.target.matrixWorld),T.direction.sub(o),T.direction.transformDirection(S),v++}else if(D.isSpotLight){const T=a.spot[y];T.position.setFromMatrixPosition(D.matrixWorld),T.position.applyMatrix4(S),T.direction.setFromMatrixPosition(D.matrixWorld),o.setFromMatrixPosition(D.target.matrixWorld),T.direction.sub(o),T.direction.transformDirection(S),y++}else if(D.isRectAreaLight){const T=a.rectArea[b];T.position.setFromMatrixPosition(D.matrixWorld),T.position.applyMatrix4(S),u.identity(),c.copy(D.matrixWorld),c.premultiply(S),u.extractRotation(c),T.halfWidth.set(D.width*.5,0,0),T.halfHeight.set(0,D.height*.5,0),T.halfWidth.applyMatrix4(u),T.halfHeight.applyMatrix4(u),b++}else if(D.isPointLight){const T=a.point[_];T.position.setFromMatrixPosition(D.matrixWorld),T.position.applyMatrix4(S),_++}else if(D.isHemisphereLight){const T=a.hemi[A];T.direction.setFromMatrixPosition(D.matrixWorld),T.direction.transformDirection(S),A++}}}return{setup:h,setupView:m,state:a}}function g_(r){const t=new CA(r),n=[],a=[];function o(g){p.camera=g,n.length=0,a.length=0}function c(g){n.push(g)}function u(g){a.push(g)}function h(){t.setup(n)}function m(g){t.setupView(n,g)}const p={lightsArray:n,shadowsArray:a,camera:null,lights:t,transmissionRenderTarget:{}};return{init:o,state:p,setupLights:h,setupLightsView:m,pushLight:c,pushShadow:u}}function DA(r){let t=new WeakMap;function n(o,c=0){const u=t.get(o);let h;return u===void 0?(h=new g_(r),t.set(o,[h])):c>=u.length?(h=new g_(r),u.push(h)):h=u[c],h}function a(){t=new WeakMap}return{get:n,dispose:a}}const UA=`void main() {
	gl_Position = vec4( position, 1.0 );
}`,NA=`uniform sampler2D shadow_pass;
uniform vec2 resolution;
uniform float radius;
#include <packing>
void main() {
	const float samples = float( VSM_SAMPLES );
	float mean = 0.0;
	float squared_mean = 0.0;
	float uvStride = samples <= 1.0 ? 0.0 : 2.0 / ( samples - 1.0 );
	float uvStart = samples <= 1.0 ? 0.0 : - 1.0;
	for ( float i = 0.0; i < samples; i ++ ) {
		float uvOffset = uvStart + i * uvStride;
		#ifdef HORIZONTAL_PASS
			vec2 distribution = unpackRGBATo2Half( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( uvOffset, 0.0 ) * radius ) / resolution ) );
			mean += distribution.x;
			squared_mean += distribution.y * distribution.y + distribution.x * distribution.x;
		#else
			float depth = unpackRGBAToDepth( texture2D( shadow_pass, ( gl_FragCoord.xy + vec2( 0.0, uvOffset ) * radius ) / resolution ) );
			mean += depth;
			squared_mean += depth * depth;
		#endif
	}
	mean = mean / samples;
	squared_mean = squared_mean / samples;
	float std_dev = sqrt( squared_mean - mean * mean );
	gl_FragColor = pack2HalfToRGBA( vec2( mean, std_dev ) );
}`;function LA(r,t,n){let a=new gp;const o=new Se,c=new Se,u=new on,h=new iE({depthPacking:gM}),m=new aE,p={},g=n.maxTextureSize,v={[es]:ni,[ni]:es,[Oi]:Oi},_=new is({defines:{VSM_SAMPLES:8},uniforms:{shadow_pass:{value:null},resolution:{value:new Se},radius:{value:4}},vertexShader:UA,fragmentShader:NA}),y=_.clone();y.defines.HORIZONTAL_PASS=1;const b=new Ii;b.setAttribute("position",new mi(new Float32Array([-1,-1,.5,3,-1,.5,-1,3,.5]),3));const A=new yn(b,_),S=this;this.enabled=!1,this.autoUpdate=!0,this.needsUpdate=!1,this.type=w_;let x=this.type;this.render=function(F,I,k){if(S.enabled===!1||S.autoUpdate===!1&&S.needsUpdate===!1||F.length===0)return;const C=r.getRenderTarget(),N=r.getActiveCubeFace(),B=r.getActiveMipmapLevel(),et=r.state;et.setBlending(Ja),et.buffers.depth.getReversed()?et.buffers.color.setClear(0,0,0,0):et.buffers.color.setClear(1,1,1,1),et.buffers.depth.setTest(!0),et.setScissorTest(!1);const ct=x!==_a&&this.type===_a,ft=x===_a&&this.type!==_a;for(let ht=0,H=F.length;ht<H;ht++){const K=F[ht],Y=K.shadow;if(Y===void 0){console.warn("THREE.WebGLShadowMap:",K,"has no shadow.");continue}if(Y.autoUpdate===!1&&Y.needsUpdate===!1)continue;o.copy(Y.mapSize);const St=Y.getFrameExtents();if(o.multiply(St),c.copy(Y.mapSize),(o.x>g||o.y>g)&&(o.x>g&&(c.x=Math.floor(g/St.x),o.x=c.x*St.x,Y.mapSize.x=c.x),o.y>g&&(c.y=Math.floor(g/St.y),o.y=c.y*St.y,Y.mapSize.y=c.y)),Y.map===null||ct===!0||ft===!0){const nt=this.type!==_a?{minFilter:pi,magFilter:pi}:{};Y.map!==null&&Y.map.dispose(),Y.map=new ns(o.x,o.y,nt),Y.map.texture.name=K.name+".shadowMap",Y.camera.updateProjectionMatrix()}r.setRenderTarget(Y.map),r.clear();const P=Y.getViewportCount();for(let nt=0;nt<P;nt++){const yt=Y.getViewport(nt);u.set(c.x*yt.x,c.y*yt.y,c.x*yt.z,c.y*yt.w),et.viewport(u),Y.updateMatrices(K,nt),a=Y.getFrustum(),T(I,k,Y.camera,K,this.type)}Y.isPointLightShadow!==!0&&this.type===_a&&M(Y,k),Y.needsUpdate=!1}x=this.type,S.needsUpdate=!1,r.setRenderTarget(C,N,B)};function M(F,I){const k=t.update(A);_.defines.VSM_SAMPLES!==F.blurSamples&&(_.defines.VSM_SAMPLES=F.blurSamples,y.defines.VSM_SAMPLES=F.blurSamples,_.needsUpdate=!0,y.needsUpdate=!0),F.mapPass===null&&(F.mapPass=new ns(o.x,o.y)),_.uniforms.shadow_pass.value=F.map.texture,_.uniforms.resolution.value=F.mapSize,_.uniforms.radius.value=F.radius,r.setRenderTarget(F.mapPass),r.clear(),r.renderBufferDirect(I,null,k,_,A,null),y.uniforms.shadow_pass.value=F.mapPass.texture,y.uniforms.resolution.value=F.mapSize,y.uniforms.radius.value=F.radius,r.setRenderTarget(F.map),r.clear(),r.renderBufferDirect(I,null,k,y,A,null)}function D(F,I,k,C){let N=null;const B=k.isPointLight===!0?F.customDistanceMaterial:F.customDepthMaterial;if(B!==void 0)N=B;else if(N=k.isPointLight===!0?m:h,r.localClippingEnabled&&I.clipShadows===!0&&Array.isArray(I.clippingPlanes)&&I.clippingPlanes.length!==0||I.displacementMap&&I.displacementScale!==0||I.alphaMap&&I.alphaTest>0||I.map&&I.alphaTest>0||I.alphaToCoverage===!0){const et=N.uuid,ct=I.uuid;let ft=p[et];ft===void 0&&(ft={},p[et]=ft);let ht=ft[ct];ht===void 0&&(ht=N.clone(),ft[ct]=ht,I.addEventListener("dispose",L)),N=ht}if(N.visible=I.visible,N.wireframe=I.wireframe,C===_a?N.side=I.shadowSide!==null?I.shadowSide:I.side:N.side=I.shadowSide!==null?I.shadowSide:v[I.side],N.alphaMap=I.alphaMap,N.alphaTest=I.alphaToCoverage===!0?.5:I.alphaTest,N.map=I.map,N.clipShadows=I.clipShadows,N.clippingPlanes=I.clippingPlanes,N.clipIntersection=I.clipIntersection,N.displacementMap=I.displacementMap,N.displacementScale=I.displacementScale,N.displacementBias=I.displacementBias,N.wireframeLinewidth=I.wireframeLinewidth,N.linewidth=I.linewidth,k.isPointLight===!0&&N.isMeshDistanceMaterial===!0){const et=r.properties.get(N);et.light=k}return N}function T(F,I,k,C,N){if(F.visible===!1)return;if(F.layers.test(I.layers)&&(F.isMesh||F.isLine||F.isPoints)&&(F.castShadow||F.receiveShadow&&N===_a)&&(!F.frustumCulled||a.intersectsObject(F))){F.modelViewMatrix.multiplyMatrices(k.matrixWorldInverse,F.matrixWorld);const ct=t.update(F),ft=F.material;if(Array.isArray(ft)){const ht=ct.groups;for(let H=0,K=ht.length;H<K;H++){const Y=ht[H],St=ft[Y.materialIndex];if(St&&St.visible){const P=D(F,St,C,N);F.onBeforeShadow(r,F,I,k,ct,P,Y),r.renderBufferDirect(k,null,ct,P,F,Y),F.onAfterShadow(r,F,I,k,ct,P,Y)}}}else if(ft.visible){const ht=D(F,ft,C,N);F.onBeforeShadow(r,F,I,k,ct,ht,null),r.renderBufferDirect(k,null,ct,ht,F,null),F.onAfterShadow(r,F,I,k,ct,ht,null)}}const et=F.children;for(let ct=0,ft=et.length;ct<ft;ct++)T(et[ct],I,k,C,N)}function L(F){F.target.removeEventListener("dispose",L);for(const k in p){const C=p[k],N=F.target.uuid;N in C&&(C[N].dispose(),delete C[N])}}}const OA={[fd]:hd,[dd]:gd,[pd]:vd,[Hr]:md,[hd]:fd,[gd]:dd,[vd]:pd,[md]:Hr};function PA(r,t){function n(){let j=!1;const Rt=new on;let Ct=null;const It=new on(0,0,0,0);return{setMask:function(Tt){Ct!==Tt&&!j&&(r.colorMask(Tt,Tt,Tt,Tt),Ct=Tt)},setLocked:function(Tt){j=Tt},setClear:function(Tt,_t,Vt,re,Le){Le===!0&&(Tt*=re,_t*=re,Vt*=re),Rt.set(Tt,_t,Vt,re),It.equals(Rt)===!1&&(r.clearColor(Tt,_t,Vt,re),It.copy(Rt))},reset:function(){j=!1,Ct=null,It.set(-1,0,0,0)}}}function a(){let j=!1,Rt=!1,Ct=null,It=null,Tt=null;return{setReversed:function(_t){if(Rt!==_t){const Vt=t.get("EXT_clip_control");_t?Vt.clipControlEXT(Vt.LOWER_LEFT_EXT,Vt.ZERO_TO_ONE_EXT):Vt.clipControlEXT(Vt.LOWER_LEFT_EXT,Vt.NEGATIVE_ONE_TO_ONE_EXT),Rt=_t;const re=Tt;Tt=null,this.setClear(re)}},getReversed:function(){return Rt},setTest:function(_t){_t?Et(r.DEPTH_TEST):zt(r.DEPTH_TEST)},setMask:function(_t){Ct!==_t&&!j&&(r.depthMask(_t),Ct=_t)},setFunc:function(_t){if(Rt&&(_t=OA[_t]),It!==_t){switch(_t){case fd:r.depthFunc(r.NEVER);break;case hd:r.depthFunc(r.ALWAYS);break;case dd:r.depthFunc(r.LESS);break;case Hr:r.depthFunc(r.LEQUAL);break;case pd:r.depthFunc(r.EQUAL);break;case md:r.depthFunc(r.GEQUAL);break;case gd:r.depthFunc(r.GREATER);break;case vd:r.depthFunc(r.NOTEQUAL);break;default:r.depthFunc(r.LEQUAL)}It=_t}},setLocked:function(_t){j=_t},setClear:function(_t){Tt!==_t&&(Rt&&(_t=1-_t),r.clearDepth(_t),Tt=_t)},reset:function(){j=!1,Ct=null,It=null,Tt=null,Rt=!1}}}function o(){let j=!1,Rt=null,Ct=null,It=null,Tt=null,_t=null,Vt=null,re=null,Le=null;return{setTest:function(Re){j||(Re?Et(r.STENCIL_TEST):zt(r.STENCIL_TEST))},setMask:function(Re){Rt!==Re&&!j&&(r.stencilMask(Re),Rt=Re)},setFunc:function(Re,Ai,mn){(Ct!==Re||It!==Ai||Tt!==mn)&&(r.stencilFunc(Re,Ai,mn),Ct=Re,It=Ai,Tt=mn)},setOp:function(Re,Ai,mn){(_t!==Re||Vt!==Ai||re!==mn)&&(r.stencilOp(Re,Ai,mn),_t=Re,Vt=Ai,re=mn)},setLocked:function(Re){j=Re},setClear:function(Re){Le!==Re&&(r.clearStencil(Re),Le=Re)},reset:function(){j=!1,Rt=null,Ct=null,It=null,Tt=null,_t=null,Vt=null,re=null,Le=null}}}const c=new n,u=new a,h=new o,m=new WeakMap,p=new WeakMap;let g={},v={},_=new WeakMap,y=[],b=null,A=!1,S=null,x=null,M=null,D=null,T=null,L=null,F=null,I=new Te(0,0,0),k=0,C=!1,N=null,B=null,et=null,ct=null,ft=null;const ht=r.getParameter(r.MAX_COMBINED_TEXTURE_IMAGE_UNITS);let H=!1,K=0;const Y=r.getParameter(r.VERSION);Y.indexOf("WebGL")!==-1?(K=parseFloat(/^WebGL (\d)/.exec(Y)[1]),H=K>=1):Y.indexOf("OpenGL ES")!==-1&&(K=parseFloat(/^OpenGL ES (\d)/.exec(Y)[1]),H=K>=2);let St=null,P={};const nt=r.getParameter(r.SCISSOR_BOX),yt=r.getParameter(r.VIEWPORT),Mt=new on().fromArray(nt),Dt=new on().fromArray(yt);function st(j,Rt,Ct,It){const Tt=new Uint8Array(4),_t=r.createTexture();r.bindTexture(j,_t),r.texParameteri(j,r.TEXTURE_MIN_FILTER,r.NEAREST),r.texParameteri(j,r.TEXTURE_MAG_FILTER,r.NEAREST);for(let Vt=0;Vt<Ct;Vt++)j===r.TEXTURE_3D||j===r.TEXTURE_2D_ARRAY?r.texImage3D(Rt,0,r.RGBA,1,1,It,0,r.RGBA,r.UNSIGNED_BYTE,Tt):r.texImage2D(Rt+Vt,0,r.RGBA,1,1,0,r.RGBA,r.UNSIGNED_BYTE,Tt);return _t}const mt={};mt[r.TEXTURE_2D]=st(r.TEXTURE_2D,r.TEXTURE_2D,1),mt[r.TEXTURE_CUBE_MAP]=st(r.TEXTURE_CUBE_MAP,r.TEXTURE_CUBE_MAP_POSITIVE_X,6),mt[r.TEXTURE_2D_ARRAY]=st(r.TEXTURE_2D_ARRAY,r.TEXTURE_2D_ARRAY,1,1),mt[r.TEXTURE_3D]=st(r.TEXTURE_3D,r.TEXTURE_3D,1,1),c.setClear(0,0,0,1),u.setClear(1),h.setClear(0),Et(r.DEPTH_TEST),u.setFunc(Hr),Ae(!1),Ht(hv),Et(r.CULL_FACE),Ne(Ja);function Et(j){g[j]!==!0&&(r.enable(j),g[j]=!0)}function zt(j){g[j]!==!1&&(r.disable(j),g[j]=!1)}function Zt(j,Rt){return v[j]!==Rt?(r.bindFramebuffer(j,Rt),v[j]=Rt,j===r.DRAW_FRAMEBUFFER&&(v[r.FRAMEBUFFER]=Rt),j===r.FRAMEBUFFER&&(v[r.DRAW_FRAMEBUFFER]=Rt),!0):!1}function se(j,Rt){let Ct=y,It=!1;if(j){Ct=_.get(Rt),Ct===void 0&&(Ct=[],_.set(Rt,Ct));const Tt=j.textures;if(Ct.length!==Tt.length||Ct[0]!==r.COLOR_ATTACHMENT0){for(let _t=0,Vt=Tt.length;_t<Vt;_t++)Ct[_t]=r.COLOR_ATTACHMENT0+_t;Ct.length=Tt.length,It=!0}}else Ct[0]!==r.BACK&&(Ct[0]=r.BACK,It=!0);It&&r.drawBuffers(Ct)}function Xe(j){return b!==j?(r.useProgram(j),b=j,!0):!1}const ve={[ws]:r.FUNC_ADD,[GS]:r.FUNC_SUBTRACT,[VS]:r.FUNC_REVERSE_SUBTRACT};ve[XS]=r.MIN,ve[jS]=r.MAX;const V={[WS]:r.ZERO,[qS]:r.ONE,[YS]:r.SRC_COLOR,[cd]:r.SRC_ALPHA,[tM]:r.SRC_ALPHA_SATURATE,[JS]:r.DST_COLOR,[KS]:r.DST_ALPHA,[ZS]:r.ONE_MINUS_SRC_COLOR,[ud]:r.ONE_MINUS_SRC_ALPHA,[$S]:r.ONE_MINUS_DST_COLOR,[QS]:r.ONE_MINUS_DST_ALPHA,[eM]:r.CONSTANT_COLOR,[nM]:r.ONE_MINUS_CONSTANT_COLOR,[iM]:r.CONSTANT_ALPHA,[aM]:r.ONE_MINUS_CONSTANT_ALPHA};function Ne(j,Rt,Ct,It,Tt,_t,Vt,re,Le,Re){if(j===Ja){A===!0&&(zt(r.BLEND),A=!1);return}if(A===!1&&(Et(r.BLEND),A=!0),j!==kS){if(j!==S||Re!==C){if((x!==ws||T!==ws)&&(r.blendEquation(r.FUNC_ADD),x=ws,T=ws),Re)switch(j){case zr:r.blendFuncSeparate(r.ONE,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case dv:r.blendFunc(r.ONE,r.ONE);break;case pv:r.blendFuncSeparate(r.ZERO,r.ONE_MINUS_SRC_COLOR,r.ZERO,r.ONE);break;case mv:r.blendFuncSeparate(r.DST_COLOR,r.ONE_MINUS_SRC_ALPHA,r.ZERO,r.ONE);break;default:console.error("THREE.WebGLState: Invalid blending: ",j);break}else switch(j){case zr:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE_MINUS_SRC_ALPHA,r.ONE,r.ONE_MINUS_SRC_ALPHA);break;case dv:r.blendFuncSeparate(r.SRC_ALPHA,r.ONE,r.ONE,r.ONE);break;case pv:console.error("THREE.WebGLState: SubtractiveBlending requires material.premultipliedAlpha = true");break;case mv:console.error("THREE.WebGLState: MultiplyBlending requires material.premultipliedAlpha = true");break;default:console.error("THREE.WebGLState: Invalid blending: ",j);break}M=null,D=null,L=null,F=null,I.set(0,0,0),k=0,S=j,C=Re}return}Tt=Tt||Rt,_t=_t||Ct,Vt=Vt||It,(Rt!==x||Tt!==T)&&(r.blendEquationSeparate(ve[Rt],ve[Tt]),x=Rt,T=Tt),(Ct!==M||It!==D||_t!==L||Vt!==F)&&(r.blendFuncSeparate(V[Ct],V[It],V[_t],V[Vt]),M=Ct,D=It,L=_t,F=Vt),(re.equals(I)===!1||Le!==k)&&(r.blendColor(re.r,re.g,re.b,Le),I.copy(re),k=Le),S=j,C=!1}function $t(j,Rt){j.side===Oi?zt(r.CULL_FACE):Et(r.CULL_FACE);let Ct=j.side===ni;Rt&&(Ct=!Ct),Ae(Ct),j.blending===zr&&j.transparent===!1?Ne(Ja):Ne(j.blending,j.blendEquation,j.blendSrc,j.blendDst,j.blendEquationAlpha,j.blendSrcAlpha,j.blendDstAlpha,j.blendColor,j.blendAlpha,j.premultipliedAlpha),u.setFunc(j.depthFunc),u.setTest(j.depthTest),u.setMask(j.depthWrite),c.setMask(j.colorWrite);const It=j.stencilWrite;h.setTest(It),It&&(h.setMask(j.stencilWriteMask),h.setFunc(j.stencilFunc,j.stencilRef,j.stencilFuncMask),h.setOp(j.stencilFail,j.stencilZFail,j.stencilZPass)),kt(j.polygonOffset,j.polygonOffsetFactor,j.polygonOffsetUnits),j.alphaToCoverage===!0?Et(r.SAMPLE_ALPHA_TO_COVERAGE):zt(r.SAMPLE_ALPHA_TO_COVERAGE)}function Ae(j){N!==j&&(j?r.frontFace(r.CW):r.frontFace(r.CCW),N=j)}function Ht(j){j!==FS?(Et(r.CULL_FACE),j!==B&&(j===hv?r.cullFace(r.BACK):j===HS?r.cullFace(r.FRONT):r.cullFace(r.FRONT_AND_BACK))):zt(r.CULL_FACE),B=j}function je(j){j!==et&&(H&&r.lineWidth(j),et=j)}function kt(j,Rt,Ct){j?(Et(r.POLYGON_OFFSET_FILL),(ct!==Rt||ft!==Ct)&&(r.polygonOffset(Rt,Ct),ct=Rt,ft=Ct)):zt(r.POLYGON_OFFSET_FILL)}function le(j){j?Et(r.SCISSOR_TEST):zt(r.SCISSOR_TEST)}function $e(j){j===void 0&&(j=r.TEXTURE0+ht-1),St!==j&&(r.activeTexture(j),St=j)}function tn(j,Rt,Ct){Ct===void 0&&(St===null?Ct=r.TEXTURE0+ht-1:Ct=St);let It=P[Ct];It===void 0&&(It={type:void 0,texture:void 0},P[Ct]=It),(It.type!==j||It.texture!==Rt)&&(St!==Ct&&(r.activeTexture(Ct),St=Ct),r.bindTexture(j,Rt||mt[j]),It.type=j,It.texture=Rt)}function z(){const j=P[St];j!==void 0&&j.type!==void 0&&(r.bindTexture(j.type,null),j.type=void 0,j.texture=void 0)}function R(){try{r.compressedTexImage2D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function it(){try{r.compressedTexImage3D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function dt(){try{r.texSubImage2D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function xt(){try{r.texSubImage3D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function ut(){try{r.compressedTexSubImage2D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function Bt(){try{r.compressedTexSubImage3D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function wt(){try{r.texStorage2D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function Wt(){try{r.texStorage3D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function Yt(){try{r.texImage2D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function bt(){try{r.texImage3D(...arguments)}catch(j){console.error("THREE.WebGLState:",j)}}function Lt(j){Mt.equals(j)===!1&&(r.scissor(j.x,j.y,j.z,j.w),Mt.copy(j))}function Qt(j){Dt.equals(j)===!1&&(r.viewport(j.x,j.y,j.z,j.w),Dt.copy(j))}function Xt(j,Rt){let Ct=p.get(Rt);Ct===void 0&&(Ct=new WeakMap,p.set(Rt,Ct));let It=Ct.get(j);It===void 0&&(It=r.getUniformBlockIndex(Rt,j.name),Ct.set(j,It))}function Ut(j,Rt){const It=p.get(Rt).get(j);m.get(Rt)!==It&&(r.uniformBlockBinding(Rt,It,j.__bindingPointIndex),m.set(Rt,It))}function oe(){r.disable(r.BLEND),r.disable(r.CULL_FACE),r.disable(r.DEPTH_TEST),r.disable(r.POLYGON_OFFSET_FILL),r.disable(r.SCISSOR_TEST),r.disable(r.STENCIL_TEST),r.disable(r.SAMPLE_ALPHA_TO_COVERAGE),r.blendEquation(r.FUNC_ADD),r.blendFunc(r.ONE,r.ZERO),r.blendFuncSeparate(r.ONE,r.ZERO,r.ONE,r.ZERO),r.blendColor(0,0,0,0),r.colorMask(!0,!0,!0,!0),r.clearColor(0,0,0,0),r.depthMask(!0),r.depthFunc(r.LESS),u.setReversed(!1),r.clearDepth(1),r.stencilMask(4294967295),r.stencilFunc(r.ALWAYS,0,4294967295),r.stencilOp(r.KEEP,r.KEEP,r.KEEP),r.clearStencil(0),r.cullFace(r.BACK),r.frontFace(r.CCW),r.polygonOffset(0,0),r.activeTexture(r.TEXTURE0),r.bindFramebuffer(r.FRAMEBUFFER,null),r.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),r.bindFramebuffer(r.READ_FRAMEBUFFER,null),r.useProgram(null),r.lineWidth(1),r.scissor(0,0,r.canvas.width,r.canvas.height),r.viewport(0,0,r.canvas.width,r.canvas.height),g={},St=null,P={},v={},_=new WeakMap,y=[],b=null,A=!1,S=null,x=null,M=null,D=null,T=null,L=null,F=null,I=new Te(0,0,0),k=0,C=!1,N=null,B=null,et=null,ct=null,ft=null,Mt.set(0,0,r.canvas.width,r.canvas.height),Dt.set(0,0,r.canvas.width,r.canvas.height),c.reset(),u.reset(),h.reset()}return{buffers:{color:c,depth:u,stencil:h},enable:Et,disable:zt,bindFramebuffer:Zt,drawBuffers:se,useProgram:Xe,setBlending:Ne,setMaterial:$t,setFlipSided:Ae,setCullFace:Ht,setLineWidth:je,setPolygonOffset:kt,setScissorTest:le,activeTexture:$e,bindTexture:tn,unbindTexture:z,compressedTexImage2D:R,compressedTexImage3D:it,texImage2D:Yt,texImage3D:bt,updateUBOMapping:Xt,uniformBlockBinding:Ut,texStorage2D:wt,texStorage3D:Wt,texSubImage2D:dt,texSubImage3D:xt,compressedTexSubImage2D:ut,compressedTexSubImage3D:Bt,scissor:Lt,viewport:Qt,reset:oe}}function zA(r,t,n,a,o,c,u){const h=t.has("WEBGL_multisampled_render_to_texture")?t.get("WEBGL_multisampled_render_to_texture"):null,m=typeof navigator>"u"?!1:/OculusBrowser/g.test(navigator.userAgent),p=new Se,g=new WeakMap;let v;const _=new WeakMap;let y=!1;try{y=typeof OffscreenCanvas<"u"&&new OffscreenCanvas(1,1).getContext("2d")!==null}catch{}function b(z,R){return y?new OffscreenCanvas(z,R):nu("canvas")}function A(z,R,it){let dt=1;const xt=tn(z);if((xt.width>it||xt.height>it)&&(dt=it/Math.max(xt.width,xt.height)),dt<1)if(typeof HTMLImageElement<"u"&&z instanceof HTMLImageElement||typeof HTMLCanvasElement<"u"&&z instanceof HTMLCanvasElement||typeof ImageBitmap<"u"&&z instanceof ImageBitmap||typeof VideoFrame<"u"&&z instanceof VideoFrame){const ut=Math.floor(dt*xt.width),Bt=Math.floor(dt*xt.height);v===void 0&&(v=b(ut,Bt));const wt=R?b(ut,Bt):v;return wt.width=ut,wt.height=Bt,wt.getContext("2d").drawImage(z,0,0,ut,Bt),console.warn("THREE.WebGLRenderer: Texture has been resized from ("+xt.width+"x"+xt.height+") to ("+ut+"x"+Bt+")."),wt}else return"data"in z&&console.warn("THREE.WebGLRenderer: Image in DataTexture is too big ("+xt.width+"x"+xt.height+")."),z;return z}function S(z){return z.generateMipmaps}function x(z){r.generateMipmap(z)}function M(z){return z.isWebGLCubeRenderTarget?r.TEXTURE_CUBE_MAP:z.isWebGL3DRenderTarget?r.TEXTURE_3D:z.isWebGLArrayRenderTarget||z.isCompressedArrayTexture?r.TEXTURE_2D_ARRAY:r.TEXTURE_2D}function D(z,R,it,dt,xt=!1){if(z!==null){if(r[z]!==void 0)return r[z];console.warn("THREE.WebGLRenderer: Attempt to use non-existing WebGL internal format '"+z+"'")}let ut=R;if(R===r.RED&&(it===r.FLOAT&&(ut=r.R32F),it===r.HALF_FLOAT&&(ut=r.R16F),it===r.UNSIGNED_BYTE&&(ut=r.R8)),R===r.RED_INTEGER&&(it===r.UNSIGNED_BYTE&&(ut=r.R8UI),it===r.UNSIGNED_SHORT&&(ut=r.R16UI),it===r.UNSIGNED_INT&&(ut=r.R32UI),it===r.BYTE&&(ut=r.R8I),it===r.SHORT&&(ut=r.R16I),it===r.INT&&(ut=r.R32I)),R===r.RG&&(it===r.FLOAT&&(ut=r.RG32F),it===r.HALF_FLOAT&&(ut=r.RG16F),it===r.UNSIGNED_BYTE&&(ut=r.RG8)),R===r.RG_INTEGER&&(it===r.UNSIGNED_BYTE&&(ut=r.RG8UI),it===r.UNSIGNED_SHORT&&(ut=r.RG16UI),it===r.UNSIGNED_INT&&(ut=r.RG32UI),it===r.BYTE&&(ut=r.RG8I),it===r.SHORT&&(ut=r.RG16I),it===r.INT&&(ut=r.RG32I)),R===r.RGB_INTEGER&&(it===r.UNSIGNED_BYTE&&(ut=r.RGB8UI),it===r.UNSIGNED_SHORT&&(ut=r.RGB16UI),it===r.UNSIGNED_INT&&(ut=r.RGB32UI),it===r.BYTE&&(ut=r.RGB8I),it===r.SHORT&&(ut=r.RGB16I),it===r.INT&&(ut=r.RGB32I)),R===r.RGBA_INTEGER&&(it===r.UNSIGNED_BYTE&&(ut=r.RGBA8UI),it===r.UNSIGNED_SHORT&&(ut=r.RGBA16UI),it===r.UNSIGNED_INT&&(ut=r.RGBA32UI),it===r.BYTE&&(ut=r.RGBA8I),it===r.SHORT&&(ut=r.RGBA16I),it===r.INT&&(ut=r.RGBA32I)),R===r.RGB&&it===r.UNSIGNED_INT_5_9_9_9_REV&&(ut=r.RGB9_E5),R===r.RGBA){const Bt=xt?tu:De.getTransfer(dt);it===r.FLOAT&&(ut=r.RGBA32F),it===r.HALF_FLOAT&&(ut=r.RGBA16F),it===r.UNSIGNED_BYTE&&(ut=Bt===He?r.SRGB8_ALPHA8:r.RGBA8),it===r.UNSIGNED_SHORT_4_4_4_4&&(ut=r.RGBA4),it===r.UNSIGNED_SHORT_5_5_5_1&&(ut=r.RGB5_A1)}return(ut===r.R16F||ut===r.R32F||ut===r.RG16F||ut===r.RG32F||ut===r.RGBA16F||ut===r.RGBA32F)&&t.get("EXT_color_buffer_float"),ut}function T(z,R){let it;return z?R===null||R===Ls||R===nl?it=r.DEPTH24_STENCIL8:R===Yi?it=r.DEPTH32F_STENCIL8:R===el&&(it=r.DEPTH24_STENCIL8,console.warn("DepthTexture: 16 bit depth attachment is not supported with stencil. Using 24-bit attachment.")):R===null||R===Ls||R===nl?it=r.DEPTH_COMPONENT24:R===Yi?it=r.DEPTH_COMPONENT32F:R===el&&(it=r.DEPTH_COMPONENT16),it}function L(z,R){return S(z)===!0||z.isFramebufferTexture&&z.minFilter!==pi&&z.minFilter!==zi?Math.log2(Math.max(R.width,R.height))+1:z.mipmaps!==void 0&&z.mipmaps.length>0?z.mipmaps.length:z.isCompressedTexture&&Array.isArray(z.image)?R.mipmaps.length:1}function F(z){const R=z.target;R.removeEventListener("dispose",F),k(R),R.isVideoTexture&&g.delete(R)}function I(z){const R=z.target;R.removeEventListener("dispose",I),N(R)}function k(z){const R=a.get(z);if(R.__webglInit===void 0)return;const it=z.source,dt=_.get(it);if(dt){const xt=dt[R.__cacheKey];xt.usedTimes--,xt.usedTimes===0&&C(z),Object.keys(dt).length===0&&_.delete(it)}a.remove(z)}function C(z){const R=a.get(z);r.deleteTexture(R.__webglTexture);const it=z.source,dt=_.get(it);delete dt[R.__cacheKey],u.memory.textures--}function N(z){const R=a.get(z);if(z.depthTexture&&(z.depthTexture.dispose(),a.remove(z.depthTexture)),z.isWebGLCubeRenderTarget)for(let dt=0;dt<6;dt++){if(Array.isArray(R.__webglFramebuffer[dt]))for(let xt=0;xt<R.__webglFramebuffer[dt].length;xt++)r.deleteFramebuffer(R.__webglFramebuffer[dt][xt]);else r.deleteFramebuffer(R.__webglFramebuffer[dt]);R.__webglDepthbuffer&&r.deleteRenderbuffer(R.__webglDepthbuffer[dt])}else{if(Array.isArray(R.__webglFramebuffer))for(let dt=0;dt<R.__webglFramebuffer.length;dt++)r.deleteFramebuffer(R.__webglFramebuffer[dt]);else r.deleteFramebuffer(R.__webglFramebuffer);if(R.__webglDepthbuffer&&r.deleteRenderbuffer(R.__webglDepthbuffer),R.__webglMultisampledFramebuffer&&r.deleteFramebuffer(R.__webglMultisampledFramebuffer),R.__webglColorRenderbuffer)for(let dt=0;dt<R.__webglColorRenderbuffer.length;dt++)R.__webglColorRenderbuffer[dt]&&r.deleteRenderbuffer(R.__webglColorRenderbuffer[dt]);R.__webglDepthRenderbuffer&&r.deleteRenderbuffer(R.__webglDepthRenderbuffer)}const it=z.textures;for(let dt=0,xt=it.length;dt<xt;dt++){const ut=a.get(it[dt]);ut.__webglTexture&&(r.deleteTexture(ut.__webglTexture),u.memory.textures--),a.remove(it[dt])}a.remove(z)}let B=0;function et(){B=0}function ct(){const z=B;return z>=o.maxTextures&&console.warn("THREE.WebGLTextures: Trying to use "+z+" texture units while this GPU supports only "+o.maxTextures),B+=1,z}function ft(z){const R=[];return R.push(z.wrapS),R.push(z.wrapT),R.push(z.wrapR||0),R.push(z.magFilter),R.push(z.minFilter),R.push(z.anisotropy),R.push(z.internalFormat),R.push(z.format),R.push(z.type),R.push(z.generateMipmaps),R.push(z.premultiplyAlpha),R.push(z.flipY),R.push(z.unpackAlignment),R.push(z.colorSpace),R.join()}function ht(z,R){const it=a.get(z);if(z.isVideoTexture&&le(z),z.isRenderTargetTexture===!1&&z.isExternalTexture!==!0&&z.version>0&&it.__version!==z.version){const dt=z.image;if(dt===null)console.warn("THREE.WebGLRenderer: Texture marked for update but no image data found.");else if(dt.complete===!1)console.warn("THREE.WebGLRenderer: Texture marked for update but image is incomplete");else{mt(it,z,R);return}}else z.isExternalTexture&&(it.__webglTexture=z.sourceTexture?z.sourceTexture:null);n.bindTexture(r.TEXTURE_2D,it.__webglTexture,r.TEXTURE0+R)}function H(z,R){const it=a.get(z);if(z.isRenderTargetTexture===!1&&z.version>0&&it.__version!==z.version){mt(it,z,R);return}n.bindTexture(r.TEXTURE_2D_ARRAY,it.__webglTexture,r.TEXTURE0+R)}function K(z,R){const it=a.get(z);if(z.isRenderTargetTexture===!1&&z.version>0&&it.__version!==z.version){mt(it,z,R);return}n.bindTexture(r.TEXTURE_3D,it.__webglTexture,r.TEXTURE0+R)}function Y(z,R){const it=a.get(z);if(z.version>0&&it.__version!==z.version){Et(it,z,R);return}n.bindTexture(r.TEXTURE_CUBE_MAP,it.__webglTexture,r.TEXTURE0+R)}const St={[yd]:r.REPEAT,[Ds]:r.CLAMP_TO_EDGE,[Sd]:r.MIRRORED_REPEAT},P={[pi]:r.NEAREST,[pM]:r.NEAREST_MIPMAP_NEAREST,[Mc]:r.NEAREST_MIPMAP_LINEAR,[zi]:r.LINEAR,[yh]:r.LINEAR_MIPMAP_NEAREST,[Us]:r.LINEAR_MIPMAP_LINEAR},nt={[_M]:r.NEVER,[bM]:r.ALWAYS,[xM]:r.LESS,[F_]:r.LEQUAL,[yM]:r.EQUAL,[EM]:r.GEQUAL,[SM]:r.GREATER,[MM]:r.NOTEQUAL};function yt(z,R){if(R.type===Yi&&t.has("OES_texture_float_linear")===!1&&(R.magFilter===zi||R.magFilter===yh||R.magFilter===Mc||R.magFilter===Us||R.minFilter===zi||R.minFilter===yh||R.minFilter===Mc||R.minFilter===Us)&&console.warn("THREE.WebGLRenderer: Unable to use linear filtering with floating point textures. OES_texture_float_linear not supported on this device."),r.texParameteri(z,r.TEXTURE_WRAP_S,St[R.wrapS]),r.texParameteri(z,r.TEXTURE_WRAP_T,St[R.wrapT]),(z===r.TEXTURE_3D||z===r.TEXTURE_2D_ARRAY)&&r.texParameteri(z,r.TEXTURE_WRAP_R,St[R.wrapR]),r.texParameteri(z,r.TEXTURE_MAG_FILTER,P[R.magFilter]),r.texParameteri(z,r.TEXTURE_MIN_FILTER,P[R.minFilter]),R.compareFunction&&(r.texParameteri(z,r.TEXTURE_COMPARE_MODE,r.COMPARE_REF_TO_TEXTURE),r.texParameteri(z,r.TEXTURE_COMPARE_FUNC,nt[R.compareFunction])),t.has("EXT_texture_filter_anisotropic")===!0){if(R.magFilter===pi||R.minFilter!==Mc&&R.minFilter!==Us||R.type===Yi&&t.has("OES_texture_float_linear")===!1)return;if(R.anisotropy>1||a.get(R).__currentAnisotropy){const it=t.get("EXT_texture_filter_anisotropic");r.texParameterf(z,it.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(R.anisotropy,o.getMaxAnisotropy())),a.get(R).__currentAnisotropy=R.anisotropy}}}function Mt(z,R){let it=!1;z.__webglInit===void 0&&(z.__webglInit=!0,R.addEventListener("dispose",F));const dt=R.source;let xt=_.get(dt);xt===void 0&&(xt={},_.set(dt,xt));const ut=ft(R);if(ut!==z.__cacheKey){xt[ut]===void 0&&(xt[ut]={texture:r.createTexture(),usedTimes:0},u.memory.textures++,it=!0),xt[ut].usedTimes++;const Bt=xt[z.__cacheKey];Bt!==void 0&&(xt[z.__cacheKey].usedTimes--,Bt.usedTimes===0&&C(R)),z.__cacheKey=ut,z.__webglTexture=xt[ut].texture}return it}function Dt(z,R,it){return Math.floor(Math.floor(z/it)/R)}function st(z,R,it,dt){const ut=z.updateRanges;if(ut.length===0)n.texSubImage2D(r.TEXTURE_2D,0,0,0,R.width,R.height,it,dt,R.data);else{ut.sort((bt,Lt)=>bt.start-Lt.start);let Bt=0;for(let bt=1;bt<ut.length;bt++){const Lt=ut[Bt],Qt=ut[bt],Xt=Lt.start+Lt.count,Ut=Dt(Qt.start,R.width,4),oe=Dt(Lt.start,R.width,4);Qt.start<=Xt+1&&Ut===oe&&Dt(Qt.start+Qt.count-1,R.width,4)===Ut?Lt.count=Math.max(Lt.count,Qt.start+Qt.count-Lt.start):(++Bt,ut[Bt]=Qt)}ut.length=Bt+1;const wt=r.getParameter(r.UNPACK_ROW_LENGTH),Wt=r.getParameter(r.UNPACK_SKIP_PIXELS),Yt=r.getParameter(r.UNPACK_SKIP_ROWS);r.pixelStorei(r.UNPACK_ROW_LENGTH,R.width);for(let bt=0,Lt=ut.length;bt<Lt;bt++){const Qt=ut[bt],Xt=Math.floor(Qt.start/4),Ut=Math.ceil(Qt.count/4),oe=Xt%R.width,j=Math.floor(Xt/R.width),Rt=Ut,Ct=1;r.pixelStorei(r.UNPACK_SKIP_PIXELS,oe),r.pixelStorei(r.UNPACK_SKIP_ROWS,j),n.texSubImage2D(r.TEXTURE_2D,0,oe,j,Rt,Ct,it,dt,R.data)}z.clearUpdateRanges(),r.pixelStorei(r.UNPACK_ROW_LENGTH,wt),r.pixelStorei(r.UNPACK_SKIP_PIXELS,Wt),r.pixelStorei(r.UNPACK_SKIP_ROWS,Yt)}}function mt(z,R,it){let dt=r.TEXTURE_2D;(R.isDataArrayTexture||R.isCompressedArrayTexture)&&(dt=r.TEXTURE_2D_ARRAY),R.isData3DTexture&&(dt=r.TEXTURE_3D);const xt=Mt(z,R),ut=R.source;n.bindTexture(dt,z.__webglTexture,r.TEXTURE0+it);const Bt=a.get(ut);if(ut.version!==Bt.__version||xt===!0){n.activeTexture(r.TEXTURE0+it);const wt=De.getPrimaries(De.workingColorSpace),Wt=R.colorSpace===Qa?null:De.getPrimaries(R.colorSpace),Yt=R.colorSpace===Qa||wt===Wt?r.NONE:r.BROWSER_DEFAULT_WEBGL;r.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,R.flipY),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,R.premultiplyAlpha),r.pixelStorei(r.UNPACK_ALIGNMENT,R.unpackAlignment),r.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,Yt);let bt=A(R.image,!1,o.maxTextureSize);bt=$e(R,bt);const Lt=c.convert(R.format,R.colorSpace),Qt=c.convert(R.type);let Xt=D(R.internalFormat,Lt,Qt,R.colorSpace,R.isVideoTexture);yt(dt,R);let Ut;const oe=R.mipmaps,j=R.isVideoTexture!==!0,Rt=Bt.__version===void 0||xt===!0,Ct=ut.dataReady,It=L(R,bt);if(R.isDepthTexture)Xt=T(R.format===al,R.type),Rt&&(j?n.texStorage2D(r.TEXTURE_2D,1,Xt,bt.width,bt.height):n.texImage2D(r.TEXTURE_2D,0,Xt,bt.width,bt.height,0,Lt,Qt,null));else if(R.isDataTexture)if(oe.length>0){j&&Rt&&n.texStorage2D(r.TEXTURE_2D,It,Xt,oe[0].width,oe[0].height);for(let Tt=0,_t=oe.length;Tt<_t;Tt++)Ut=oe[Tt],j?Ct&&n.texSubImage2D(r.TEXTURE_2D,Tt,0,0,Ut.width,Ut.height,Lt,Qt,Ut.data):n.texImage2D(r.TEXTURE_2D,Tt,Xt,Ut.width,Ut.height,0,Lt,Qt,Ut.data);R.generateMipmaps=!1}else j?(Rt&&n.texStorage2D(r.TEXTURE_2D,It,Xt,bt.width,bt.height),Ct&&st(R,bt,Lt,Qt)):n.texImage2D(r.TEXTURE_2D,0,Xt,bt.width,bt.height,0,Lt,Qt,bt.data);else if(R.isCompressedTexture)if(R.isCompressedArrayTexture){j&&Rt&&n.texStorage3D(r.TEXTURE_2D_ARRAY,It,Xt,oe[0].width,oe[0].height,bt.depth);for(let Tt=0,_t=oe.length;Tt<_t;Tt++)if(Ut=oe[Tt],R.format!==Bi)if(Lt!==null)if(j){if(Ct)if(R.layerUpdates.size>0){const Vt=Wv(Ut.width,Ut.height,R.format,R.type);for(const re of R.layerUpdates){const Le=Ut.data.subarray(re*Vt/Ut.data.BYTES_PER_ELEMENT,(re+1)*Vt/Ut.data.BYTES_PER_ELEMENT);n.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,Tt,0,0,re,Ut.width,Ut.height,1,Lt,Le)}R.clearLayerUpdates()}else n.compressedTexSubImage3D(r.TEXTURE_2D_ARRAY,Tt,0,0,0,Ut.width,Ut.height,bt.depth,Lt,Ut.data)}else n.compressedTexImage3D(r.TEXTURE_2D_ARRAY,Tt,Xt,Ut.width,Ut.height,bt.depth,0,Ut.data,0,0);else console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()");else j?Ct&&n.texSubImage3D(r.TEXTURE_2D_ARRAY,Tt,0,0,0,Ut.width,Ut.height,bt.depth,Lt,Qt,Ut.data):n.texImage3D(r.TEXTURE_2D_ARRAY,Tt,Xt,Ut.width,Ut.height,bt.depth,0,Lt,Qt,Ut.data)}else{j&&Rt&&n.texStorage2D(r.TEXTURE_2D,It,Xt,oe[0].width,oe[0].height);for(let Tt=0,_t=oe.length;Tt<_t;Tt++)Ut=oe[Tt],R.format!==Bi?Lt!==null?j?Ct&&n.compressedTexSubImage2D(r.TEXTURE_2D,Tt,0,0,Ut.width,Ut.height,Lt,Ut.data):n.compressedTexImage2D(r.TEXTURE_2D,Tt,Xt,Ut.width,Ut.height,0,Ut.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .uploadTexture()"):j?Ct&&n.texSubImage2D(r.TEXTURE_2D,Tt,0,0,Ut.width,Ut.height,Lt,Qt,Ut.data):n.texImage2D(r.TEXTURE_2D,Tt,Xt,Ut.width,Ut.height,0,Lt,Qt,Ut.data)}else if(R.isDataArrayTexture)if(j){if(Rt&&n.texStorage3D(r.TEXTURE_2D_ARRAY,It,Xt,bt.width,bt.height,bt.depth),Ct)if(R.layerUpdates.size>0){const Tt=Wv(bt.width,bt.height,R.format,R.type);for(const _t of R.layerUpdates){const Vt=bt.data.subarray(_t*Tt/bt.data.BYTES_PER_ELEMENT,(_t+1)*Tt/bt.data.BYTES_PER_ELEMENT);n.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,_t,bt.width,bt.height,1,Lt,Qt,Vt)}R.clearLayerUpdates()}else n.texSubImage3D(r.TEXTURE_2D_ARRAY,0,0,0,0,bt.width,bt.height,bt.depth,Lt,Qt,bt.data)}else n.texImage3D(r.TEXTURE_2D_ARRAY,0,Xt,bt.width,bt.height,bt.depth,0,Lt,Qt,bt.data);else if(R.isData3DTexture)j?(Rt&&n.texStorage3D(r.TEXTURE_3D,It,Xt,bt.width,bt.height,bt.depth),Ct&&n.texSubImage3D(r.TEXTURE_3D,0,0,0,0,bt.width,bt.height,bt.depth,Lt,Qt,bt.data)):n.texImage3D(r.TEXTURE_3D,0,Xt,bt.width,bt.height,bt.depth,0,Lt,Qt,bt.data);else if(R.isFramebufferTexture){if(Rt)if(j)n.texStorage2D(r.TEXTURE_2D,It,Xt,bt.width,bt.height);else{let Tt=bt.width,_t=bt.height;for(let Vt=0;Vt<It;Vt++)n.texImage2D(r.TEXTURE_2D,Vt,Xt,Tt,_t,0,Lt,Qt,null),Tt>>=1,_t>>=1}}else if(oe.length>0){if(j&&Rt){const Tt=tn(oe[0]);n.texStorage2D(r.TEXTURE_2D,It,Xt,Tt.width,Tt.height)}for(let Tt=0,_t=oe.length;Tt<_t;Tt++)Ut=oe[Tt],j?Ct&&n.texSubImage2D(r.TEXTURE_2D,Tt,0,0,Lt,Qt,Ut):n.texImage2D(r.TEXTURE_2D,Tt,Xt,Lt,Qt,Ut);R.generateMipmaps=!1}else if(j){if(Rt){const Tt=tn(bt);n.texStorage2D(r.TEXTURE_2D,It,Xt,Tt.width,Tt.height)}Ct&&n.texSubImage2D(r.TEXTURE_2D,0,0,0,Lt,Qt,bt)}else n.texImage2D(r.TEXTURE_2D,0,Xt,Lt,Qt,bt);S(R)&&x(dt),Bt.__version=ut.version,R.onUpdate&&R.onUpdate(R)}z.__version=R.version}function Et(z,R,it){if(R.image.length!==6)return;const dt=Mt(z,R),xt=R.source;n.bindTexture(r.TEXTURE_CUBE_MAP,z.__webglTexture,r.TEXTURE0+it);const ut=a.get(xt);if(xt.version!==ut.__version||dt===!0){n.activeTexture(r.TEXTURE0+it);const Bt=De.getPrimaries(De.workingColorSpace),wt=R.colorSpace===Qa?null:De.getPrimaries(R.colorSpace),Wt=R.colorSpace===Qa||Bt===wt?r.NONE:r.BROWSER_DEFAULT_WEBGL;r.pixelStorei(r.UNPACK_FLIP_Y_WEBGL,R.flipY),r.pixelStorei(r.UNPACK_PREMULTIPLY_ALPHA_WEBGL,R.premultiplyAlpha),r.pixelStorei(r.UNPACK_ALIGNMENT,R.unpackAlignment),r.pixelStorei(r.UNPACK_COLORSPACE_CONVERSION_WEBGL,Wt);const Yt=R.isCompressedTexture||R.image[0].isCompressedTexture,bt=R.image[0]&&R.image[0].isDataTexture,Lt=[];for(let _t=0;_t<6;_t++)!Yt&&!bt?Lt[_t]=A(R.image[_t],!0,o.maxCubemapSize):Lt[_t]=bt?R.image[_t].image:R.image[_t],Lt[_t]=$e(R,Lt[_t]);const Qt=Lt[0],Xt=c.convert(R.format,R.colorSpace),Ut=c.convert(R.type),oe=D(R.internalFormat,Xt,Ut,R.colorSpace),j=R.isVideoTexture!==!0,Rt=ut.__version===void 0||dt===!0,Ct=xt.dataReady;let It=L(R,Qt);yt(r.TEXTURE_CUBE_MAP,R);let Tt;if(Yt){j&&Rt&&n.texStorage2D(r.TEXTURE_CUBE_MAP,It,oe,Qt.width,Qt.height);for(let _t=0;_t<6;_t++){Tt=Lt[_t].mipmaps;for(let Vt=0;Vt<Tt.length;Vt++){const re=Tt[Vt];R.format!==Bi?Xt!==null?j?Ct&&n.compressedTexSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt,0,0,re.width,re.height,Xt,re.data):n.compressedTexImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt,oe,re.width,re.height,0,re.data):console.warn("THREE.WebGLRenderer: Attempt to load unsupported compressed texture format in .setTextureCube()"):j?Ct&&n.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt,0,0,re.width,re.height,Xt,Ut,re.data):n.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt,oe,re.width,re.height,0,Xt,Ut,re.data)}}}else{if(Tt=R.mipmaps,j&&Rt){Tt.length>0&&It++;const _t=tn(Lt[0]);n.texStorage2D(r.TEXTURE_CUBE_MAP,It,oe,_t.width,_t.height)}for(let _t=0;_t<6;_t++)if(bt){j?Ct&&n.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,0,0,0,Lt[_t].width,Lt[_t].height,Xt,Ut,Lt[_t].data):n.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,0,oe,Lt[_t].width,Lt[_t].height,0,Xt,Ut,Lt[_t].data);for(let Vt=0;Vt<Tt.length;Vt++){const Le=Tt[Vt].image[_t].image;j?Ct&&n.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt+1,0,0,Le.width,Le.height,Xt,Ut,Le.data):n.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt+1,oe,Le.width,Le.height,0,Xt,Ut,Le.data)}}else{j?Ct&&n.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,0,0,0,Xt,Ut,Lt[_t]):n.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,0,oe,Xt,Ut,Lt[_t]);for(let Vt=0;Vt<Tt.length;Vt++){const re=Tt[Vt];j?Ct&&n.texSubImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt+1,0,0,Xt,Ut,re.image[_t]):n.texImage2D(r.TEXTURE_CUBE_MAP_POSITIVE_X+_t,Vt+1,oe,Xt,Ut,re.image[_t])}}}S(R)&&x(r.TEXTURE_CUBE_MAP),ut.__version=xt.version,R.onUpdate&&R.onUpdate(R)}z.__version=R.version}function zt(z,R,it,dt,xt,ut){const Bt=c.convert(it.format,it.colorSpace),wt=c.convert(it.type),Wt=D(it.internalFormat,Bt,wt,it.colorSpace),Yt=a.get(R),bt=a.get(it);if(bt.__renderTarget=R,!Yt.__hasExternalTextures){const Lt=Math.max(1,R.width>>ut),Qt=Math.max(1,R.height>>ut);xt===r.TEXTURE_3D||xt===r.TEXTURE_2D_ARRAY?n.texImage3D(xt,ut,Wt,Lt,Qt,R.depth,0,Bt,wt,null):n.texImage2D(xt,ut,Wt,Lt,Qt,0,Bt,wt,null)}n.bindFramebuffer(r.FRAMEBUFFER,z),kt(R)?h.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,dt,xt,bt.__webglTexture,0,je(R)):(xt===r.TEXTURE_2D||xt>=r.TEXTURE_CUBE_MAP_POSITIVE_X&&xt<=r.TEXTURE_CUBE_MAP_NEGATIVE_Z)&&r.framebufferTexture2D(r.FRAMEBUFFER,dt,xt,bt.__webglTexture,ut),n.bindFramebuffer(r.FRAMEBUFFER,null)}function Zt(z,R,it){if(r.bindRenderbuffer(r.RENDERBUFFER,z),R.depthBuffer){const dt=R.depthTexture,xt=dt&&dt.isDepthTexture?dt.type:null,ut=T(R.stencilBuffer,xt),Bt=R.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,wt=je(R);kt(R)?h.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,wt,ut,R.width,R.height):it?r.renderbufferStorageMultisample(r.RENDERBUFFER,wt,ut,R.width,R.height):r.renderbufferStorage(r.RENDERBUFFER,ut,R.width,R.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,Bt,r.RENDERBUFFER,z)}else{const dt=R.textures;for(let xt=0;xt<dt.length;xt++){const ut=dt[xt],Bt=c.convert(ut.format,ut.colorSpace),wt=c.convert(ut.type),Wt=D(ut.internalFormat,Bt,wt,ut.colorSpace),Yt=je(R);it&&kt(R)===!1?r.renderbufferStorageMultisample(r.RENDERBUFFER,Yt,Wt,R.width,R.height):kt(R)?h.renderbufferStorageMultisampleEXT(r.RENDERBUFFER,Yt,Wt,R.width,R.height):r.renderbufferStorage(r.RENDERBUFFER,Wt,R.width,R.height)}}r.bindRenderbuffer(r.RENDERBUFFER,null)}function se(z,R){if(R&&R.isWebGLCubeRenderTarget)throw new Error("Depth Texture with cube render targets is not supported");if(n.bindFramebuffer(r.FRAMEBUFFER,z),!(R.depthTexture&&R.depthTexture.isDepthTexture))throw new Error("renderTarget.depthTexture must be an instance of THREE.DepthTexture");const dt=a.get(R.depthTexture);dt.__renderTarget=R,(!dt.__webglTexture||R.depthTexture.image.width!==R.width||R.depthTexture.image.height!==R.height)&&(R.depthTexture.image.width=R.width,R.depthTexture.image.height=R.height,R.depthTexture.needsUpdate=!0),ht(R.depthTexture,0);const xt=dt.__webglTexture,ut=je(R);if(R.depthTexture.format===il)kt(R)?h.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,r.DEPTH_ATTACHMENT,r.TEXTURE_2D,xt,0,ut):r.framebufferTexture2D(r.FRAMEBUFFER,r.DEPTH_ATTACHMENT,r.TEXTURE_2D,xt,0);else if(R.depthTexture.format===al)kt(R)?h.framebufferTexture2DMultisampleEXT(r.FRAMEBUFFER,r.DEPTH_STENCIL_ATTACHMENT,r.TEXTURE_2D,xt,0,ut):r.framebufferTexture2D(r.FRAMEBUFFER,r.DEPTH_STENCIL_ATTACHMENT,r.TEXTURE_2D,xt,0);else throw new Error("Unknown depthTexture format")}function Xe(z){const R=a.get(z),it=z.isWebGLCubeRenderTarget===!0;if(R.__boundDepthTexture!==z.depthTexture){const dt=z.depthTexture;if(R.__depthDisposeCallback&&R.__depthDisposeCallback(),dt){const xt=()=>{delete R.__boundDepthTexture,delete R.__depthDisposeCallback,dt.removeEventListener("dispose",xt)};dt.addEventListener("dispose",xt),R.__depthDisposeCallback=xt}R.__boundDepthTexture=dt}if(z.depthTexture&&!R.__autoAllocateDepthBuffer){if(it)throw new Error("target.depthTexture not supported in Cube render targets");const dt=z.texture.mipmaps;dt&&dt.length>0?se(R.__webglFramebuffer[0],z):se(R.__webglFramebuffer,z)}else if(it){R.__webglDepthbuffer=[];for(let dt=0;dt<6;dt++)if(n.bindFramebuffer(r.FRAMEBUFFER,R.__webglFramebuffer[dt]),R.__webglDepthbuffer[dt]===void 0)R.__webglDepthbuffer[dt]=r.createRenderbuffer(),Zt(R.__webglDepthbuffer[dt],z,!1);else{const xt=z.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,ut=R.__webglDepthbuffer[dt];r.bindRenderbuffer(r.RENDERBUFFER,ut),r.framebufferRenderbuffer(r.FRAMEBUFFER,xt,r.RENDERBUFFER,ut)}}else{const dt=z.texture.mipmaps;if(dt&&dt.length>0?n.bindFramebuffer(r.FRAMEBUFFER,R.__webglFramebuffer[0]):n.bindFramebuffer(r.FRAMEBUFFER,R.__webglFramebuffer),R.__webglDepthbuffer===void 0)R.__webglDepthbuffer=r.createRenderbuffer(),Zt(R.__webglDepthbuffer,z,!1);else{const xt=z.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,ut=R.__webglDepthbuffer;r.bindRenderbuffer(r.RENDERBUFFER,ut),r.framebufferRenderbuffer(r.FRAMEBUFFER,xt,r.RENDERBUFFER,ut)}}n.bindFramebuffer(r.FRAMEBUFFER,null)}function ve(z,R,it){const dt=a.get(z);R!==void 0&&zt(dt.__webglFramebuffer,z,z.texture,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,0),it!==void 0&&Xe(z)}function V(z){const R=z.texture,it=a.get(z),dt=a.get(R);z.addEventListener("dispose",I);const xt=z.textures,ut=z.isWebGLCubeRenderTarget===!0,Bt=xt.length>1;if(Bt||(dt.__webglTexture===void 0&&(dt.__webglTexture=r.createTexture()),dt.__version=R.version,u.memory.textures++),ut){it.__webglFramebuffer=[];for(let wt=0;wt<6;wt++)if(R.mipmaps&&R.mipmaps.length>0){it.__webglFramebuffer[wt]=[];for(let Wt=0;Wt<R.mipmaps.length;Wt++)it.__webglFramebuffer[wt][Wt]=r.createFramebuffer()}else it.__webglFramebuffer[wt]=r.createFramebuffer()}else{if(R.mipmaps&&R.mipmaps.length>0){it.__webglFramebuffer=[];for(let wt=0;wt<R.mipmaps.length;wt++)it.__webglFramebuffer[wt]=r.createFramebuffer()}else it.__webglFramebuffer=r.createFramebuffer();if(Bt)for(let wt=0,Wt=xt.length;wt<Wt;wt++){const Yt=a.get(xt[wt]);Yt.__webglTexture===void 0&&(Yt.__webglTexture=r.createTexture(),u.memory.textures++)}if(z.samples>0&&kt(z)===!1){it.__webglMultisampledFramebuffer=r.createFramebuffer(),it.__webglColorRenderbuffer=[],n.bindFramebuffer(r.FRAMEBUFFER,it.__webglMultisampledFramebuffer);for(let wt=0;wt<xt.length;wt++){const Wt=xt[wt];it.__webglColorRenderbuffer[wt]=r.createRenderbuffer(),r.bindRenderbuffer(r.RENDERBUFFER,it.__webglColorRenderbuffer[wt]);const Yt=c.convert(Wt.format,Wt.colorSpace),bt=c.convert(Wt.type),Lt=D(Wt.internalFormat,Yt,bt,Wt.colorSpace,z.isXRRenderTarget===!0),Qt=je(z);r.renderbufferStorageMultisample(r.RENDERBUFFER,Qt,Lt,z.width,z.height),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+wt,r.RENDERBUFFER,it.__webglColorRenderbuffer[wt])}r.bindRenderbuffer(r.RENDERBUFFER,null),z.depthBuffer&&(it.__webglDepthRenderbuffer=r.createRenderbuffer(),Zt(it.__webglDepthRenderbuffer,z,!0)),n.bindFramebuffer(r.FRAMEBUFFER,null)}}if(ut){n.bindTexture(r.TEXTURE_CUBE_MAP,dt.__webglTexture),yt(r.TEXTURE_CUBE_MAP,R);for(let wt=0;wt<6;wt++)if(R.mipmaps&&R.mipmaps.length>0)for(let Wt=0;Wt<R.mipmaps.length;Wt++)zt(it.__webglFramebuffer[wt][Wt],z,R,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+wt,Wt);else zt(it.__webglFramebuffer[wt],z,R,r.COLOR_ATTACHMENT0,r.TEXTURE_CUBE_MAP_POSITIVE_X+wt,0);S(R)&&x(r.TEXTURE_CUBE_MAP),n.unbindTexture()}else if(Bt){for(let wt=0,Wt=xt.length;wt<Wt;wt++){const Yt=xt[wt],bt=a.get(Yt);let Lt=r.TEXTURE_2D;(z.isWebGL3DRenderTarget||z.isWebGLArrayRenderTarget)&&(Lt=z.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),n.bindTexture(Lt,bt.__webglTexture),yt(Lt,Yt),zt(it.__webglFramebuffer,z,Yt,r.COLOR_ATTACHMENT0+wt,Lt,0),S(Yt)&&x(Lt)}n.unbindTexture()}else{let wt=r.TEXTURE_2D;if((z.isWebGL3DRenderTarget||z.isWebGLArrayRenderTarget)&&(wt=z.isWebGL3DRenderTarget?r.TEXTURE_3D:r.TEXTURE_2D_ARRAY),n.bindTexture(wt,dt.__webglTexture),yt(wt,R),R.mipmaps&&R.mipmaps.length>0)for(let Wt=0;Wt<R.mipmaps.length;Wt++)zt(it.__webglFramebuffer[Wt],z,R,r.COLOR_ATTACHMENT0,wt,Wt);else zt(it.__webglFramebuffer,z,R,r.COLOR_ATTACHMENT0,wt,0);S(R)&&x(wt),n.unbindTexture()}z.depthBuffer&&Xe(z)}function Ne(z){const R=z.textures;for(let it=0,dt=R.length;it<dt;it++){const xt=R[it];if(S(xt)){const ut=M(z),Bt=a.get(xt).__webglTexture;n.bindTexture(ut,Bt),x(ut),n.unbindTexture()}}}const $t=[],Ae=[];function Ht(z){if(z.samples>0){if(kt(z)===!1){const R=z.textures,it=z.width,dt=z.height;let xt=r.COLOR_BUFFER_BIT;const ut=z.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT,Bt=a.get(z),wt=R.length>1;if(wt)for(let Yt=0;Yt<R.length;Yt++)n.bindFramebuffer(r.FRAMEBUFFER,Bt.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+Yt,r.RENDERBUFFER,null),n.bindFramebuffer(r.FRAMEBUFFER,Bt.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+Yt,r.TEXTURE_2D,null,0);n.bindFramebuffer(r.READ_FRAMEBUFFER,Bt.__webglMultisampledFramebuffer);const Wt=z.texture.mipmaps;Wt&&Wt.length>0?n.bindFramebuffer(r.DRAW_FRAMEBUFFER,Bt.__webglFramebuffer[0]):n.bindFramebuffer(r.DRAW_FRAMEBUFFER,Bt.__webglFramebuffer);for(let Yt=0;Yt<R.length;Yt++){if(z.resolveDepthBuffer&&(z.depthBuffer&&(xt|=r.DEPTH_BUFFER_BIT),z.stencilBuffer&&z.resolveStencilBuffer&&(xt|=r.STENCIL_BUFFER_BIT)),wt){r.framebufferRenderbuffer(r.READ_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.RENDERBUFFER,Bt.__webglColorRenderbuffer[Yt]);const bt=a.get(R[Yt]).__webglTexture;r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0,r.TEXTURE_2D,bt,0)}r.blitFramebuffer(0,0,it,dt,0,0,it,dt,xt,r.NEAREST),m===!0&&($t.length=0,Ae.length=0,$t.push(r.COLOR_ATTACHMENT0+Yt),z.depthBuffer&&z.resolveDepthBuffer===!1&&($t.push(ut),Ae.push(ut),r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,Ae)),r.invalidateFramebuffer(r.READ_FRAMEBUFFER,$t))}if(n.bindFramebuffer(r.READ_FRAMEBUFFER,null),n.bindFramebuffer(r.DRAW_FRAMEBUFFER,null),wt)for(let Yt=0;Yt<R.length;Yt++){n.bindFramebuffer(r.FRAMEBUFFER,Bt.__webglMultisampledFramebuffer),r.framebufferRenderbuffer(r.FRAMEBUFFER,r.COLOR_ATTACHMENT0+Yt,r.RENDERBUFFER,Bt.__webglColorRenderbuffer[Yt]);const bt=a.get(R[Yt]).__webglTexture;n.bindFramebuffer(r.FRAMEBUFFER,Bt.__webglFramebuffer),r.framebufferTexture2D(r.DRAW_FRAMEBUFFER,r.COLOR_ATTACHMENT0+Yt,r.TEXTURE_2D,bt,0)}n.bindFramebuffer(r.DRAW_FRAMEBUFFER,Bt.__webglMultisampledFramebuffer)}else if(z.depthBuffer&&z.resolveDepthBuffer===!1&&m){const R=z.stencilBuffer?r.DEPTH_STENCIL_ATTACHMENT:r.DEPTH_ATTACHMENT;r.invalidateFramebuffer(r.DRAW_FRAMEBUFFER,[R])}}}function je(z){return Math.min(o.maxSamples,z.samples)}function kt(z){const R=a.get(z);return z.samples>0&&t.has("WEBGL_multisampled_render_to_texture")===!0&&R.__useRenderToTexture!==!1}function le(z){const R=u.render.frame;g.get(z)!==R&&(g.set(z,R),z.update())}function $e(z,R){const it=z.colorSpace,dt=z.format,xt=z.type;return z.isCompressedTexture===!0||z.isVideoTexture===!0||it!==Vr&&it!==Qa&&(De.getTransfer(it)===He?(dt!==Bi||xt!==Ki)&&console.warn("THREE.WebGLTextures: sRGB encoded textures have to use RGBAFormat and UnsignedByteType."):console.error("THREE.WebGLTextures: Unsupported texture color space:",it)),R}function tn(z){return typeof HTMLImageElement<"u"&&z instanceof HTMLImageElement?(p.width=z.naturalWidth||z.width,p.height=z.naturalHeight||z.height):typeof VideoFrame<"u"&&z instanceof VideoFrame?(p.width=z.displayWidth,p.height=z.displayHeight):(p.width=z.width,p.height=z.height),p}this.allocateTextureUnit=ct,this.resetTextureUnits=et,this.setTexture2D=ht,this.setTexture2DArray=H,this.setTexture3D=K,this.setTextureCube=Y,this.rebindTextures=ve,this.setupRenderTarget=V,this.updateRenderTargetMipmap=Ne,this.updateMultisampleRenderTarget=Ht,this.setupDepthRenderbuffer=Xe,this.setupFrameBufferTexture=zt,this.useMultisampledRTT=kt}function BA(r,t){function n(a,o=Qa){let c;const u=De.getTransfer(o);if(a===Ki)return r.UNSIGNED_BYTE;if(a===cp)return r.UNSIGNED_SHORT_4_4_4_4;if(a===up)return r.UNSIGNED_SHORT_5_5_5_1;if(a===L_)return r.UNSIGNED_INT_5_9_9_9_REV;if(a===U_)return r.BYTE;if(a===N_)return r.SHORT;if(a===el)return r.UNSIGNED_SHORT;if(a===lp)return r.INT;if(a===Ls)return r.UNSIGNED_INT;if(a===Yi)return r.FLOAT;if(a===ll)return r.HALF_FLOAT;if(a===O_)return r.ALPHA;if(a===P_)return r.RGB;if(a===Bi)return r.RGBA;if(a===il)return r.DEPTH_COMPONENT;if(a===al)return r.DEPTH_STENCIL;if(a===lu)return r.RED;if(a===fp)return r.RED_INTEGER;if(a===z_)return r.RG;if(a===hp)return r.RG_INTEGER;if(a===dp)return r.RGBA_INTEGER;if(a===qc||a===Yc||a===Zc||a===Kc)if(u===He)if(c=t.get("WEBGL_compressed_texture_s3tc_srgb"),c!==null){if(a===qc)return c.COMPRESSED_SRGB_S3TC_DXT1_EXT;if(a===Yc)return c.COMPRESSED_SRGB_ALPHA_S3TC_DXT1_EXT;if(a===Zc)return c.COMPRESSED_SRGB_ALPHA_S3TC_DXT3_EXT;if(a===Kc)return c.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT}else return null;else if(c=t.get("WEBGL_compressed_texture_s3tc"),c!==null){if(a===qc)return c.COMPRESSED_RGB_S3TC_DXT1_EXT;if(a===Yc)return c.COMPRESSED_RGBA_S3TC_DXT1_EXT;if(a===Zc)return c.COMPRESSED_RGBA_S3TC_DXT3_EXT;if(a===Kc)return c.COMPRESSED_RGBA_S3TC_DXT5_EXT}else return null;if(a===Md||a===Ed||a===bd||a===Td)if(c=t.get("WEBGL_compressed_texture_pvrtc"),c!==null){if(a===Md)return c.COMPRESSED_RGB_PVRTC_4BPPV1_IMG;if(a===Ed)return c.COMPRESSED_RGB_PVRTC_2BPPV1_IMG;if(a===bd)return c.COMPRESSED_RGBA_PVRTC_4BPPV1_IMG;if(a===Td)return c.COMPRESSED_RGBA_PVRTC_2BPPV1_IMG}else return null;if(a===Ad||a===Rd||a===wd)if(c=t.get("WEBGL_compressed_texture_etc"),c!==null){if(a===Ad||a===Rd)return u===He?c.COMPRESSED_SRGB8_ETC2:c.COMPRESSED_RGB8_ETC2;if(a===wd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ETC2_EAC:c.COMPRESSED_RGBA8_ETC2_EAC}else return null;if(a===Cd||a===Dd||a===Ud||a===Nd||a===Ld||a===Od||a===Pd||a===zd||a===Bd||a===Id||a===Fd||a===Hd||a===kd||a===Gd)if(c=t.get("WEBGL_compressed_texture_astc"),c!==null){if(a===Cd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_4x4_KHR:c.COMPRESSED_RGBA_ASTC_4x4_KHR;if(a===Dd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_5x4_KHR:c.COMPRESSED_RGBA_ASTC_5x4_KHR;if(a===Ud)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_5x5_KHR:c.COMPRESSED_RGBA_ASTC_5x5_KHR;if(a===Nd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_6x5_KHR:c.COMPRESSED_RGBA_ASTC_6x5_KHR;if(a===Ld)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_6x6_KHR:c.COMPRESSED_RGBA_ASTC_6x6_KHR;if(a===Od)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_8x5_KHR:c.COMPRESSED_RGBA_ASTC_8x5_KHR;if(a===Pd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_8x6_KHR:c.COMPRESSED_RGBA_ASTC_8x6_KHR;if(a===zd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_8x8_KHR:c.COMPRESSED_RGBA_ASTC_8x8_KHR;if(a===Bd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_10x5_KHR:c.COMPRESSED_RGBA_ASTC_10x5_KHR;if(a===Id)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_10x6_KHR:c.COMPRESSED_RGBA_ASTC_10x6_KHR;if(a===Fd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_10x8_KHR:c.COMPRESSED_RGBA_ASTC_10x8_KHR;if(a===Hd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_10x10_KHR:c.COMPRESSED_RGBA_ASTC_10x10_KHR;if(a===kd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_12x10_KHR:c.COMPRESSED_RGBA_ASTC_12x10_KHR;if(a===Gd)return u===He?c.COMPRESSED_SRGB8_ALPHA8_ASTC_12x12_KHR:c.COMPRESSED_RGBA_ASTC_12x12_KHR}else return null;if(a===Qc||a===Vd||a===Xd)if(c=t.get("EXT_texture_compression_bptc"),c!==null){if(a===Qc)return u===He?c.COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT:c.COMPRESSED_RGBA_BPTC_UNORM_EXT;if(a===Vd)return c.COMPRESSED_RGB_BPTC_SIGNED_FLOAT_EXT;if(a===Xd)return c.COMPRESSED_RGB_BPTC_UNSIGNED_FLOAT_EXT}else return null;if(a===B_||a===jd||a===Wd||a===qd)if(c=t.get("EXT_texture_compression_rgtc"),c!==null){if(a===Qc)return c.COMPRESSED_RED_RGTC1_EXT;if(a===jd)return c.COMPRESSED_SIGNED_RED_RGTC1_EXT;if(a===Wd)return c.COMPRESSED_RED_GREEN_RGTC2_EXT;if(a===qd)return c.COMPRESSED_SIGNED_RED_GREEN_RGTC2_EXT}else return null;return a===nl?r.UNSIGNED_INT_24_8:r[a]!==void 0?r[a]:null}return{convert:n}}class a1 extends Hn{constructor(t=null){super(),this.sourceTexture=t,this.isExternalTexture=!0}}const IA=`
void main() {

	gl_Position = vec4( position, 1.0 );

}`,FA=`
uniform sampler2DArray depthColor;
uniform float depthWidth;
uniform float depthHeight;

void main() {

	vec2 coord = vec2( gl_FragCoord.x / depthWidth, gl_FragCoord.y / depthHeight );

	if ( coord.x >= 1.0 ) {

		gl_FragDepth = texture( depthColor, vec3( coord.x - 1.0, coord.y, 1 ) ).r;

	} else {

		gl_FragDepth = texture( depthColor, vec3( coord.x, coord.y, 0 ) ).r;

	}

}`;class HA{constructor(){this.texture=null,this.mesh=null,this.depthNear=0,this.depthFar=0}init(t,n){if(this.texture===null){const a=new a1(t.texture);(t.depthNear!==n.depthNear||t.depthFar!==n.depthFar)&&(this.depthNear=t.depthNear,this.depthFar=t.depthFar),this.texture=a}}getMesh(t){if(this.texture!==null&&this.mesh===null){const n=t.cameras[0].viewport,a=new is({vertexShader:IA,fragmentShader:FA,uniforms:{depthColor:{value:this.texture},depthWidth:{value:n.z},depthHeight:{value:n.w}}});this.mesh=new yn(new Os(20,20),a)}return this.mesh}reset(){this.texture=null,this.mesh=null}getDepthTexture(){return this.texture}}class kA extends Wr{constructor(t,n){super();const a=this;let o=null,c=1,u=null,h="local-floor",m=1,p=null,g=null,v=null,_=null,y=null,b=null;const A=new HA,S={},x=n.getContextAttributes();let M=null,D=null;const T=[],L=[],F=new Se;let I=null;const k=new bi;k.viewport=new on;const C=new bi;C.viewport=new on;const N=[k,C],B=new oE;let et=null,ct=null;this.cameraAutoUpdate=!0,this.enabled=!1,this.isPresenting=!1,this.getController=function(st){let mt=T[st];return mt===void 0&&(mt=new Vh,T[st]=mt),mt.getTargetRaySpace()},this.getControllerGrip=function(st){let mt=T[st];return mt===void 0&&(mt=new Vh,T[st]=mt),mt.getGripSpace()},this.getHand=function(st){let mt=T[st];return mt===void 0&&(mt=new Vh,T[st]=mt),mt.getHandSpace()};function ft(st){const mt=L.indexOf(st.inputSource);if(mt===-1)return;const Et=T[mt];Et!==void 0&&(Et.update(st.inputSource,st.frame,p||u),Et.dispatchEvent({type:st.type,data:st.inputSource}))}function ht(){o.removeEventListener("select",ft),o.removeEventListener("selectstart",ft),o.removeEventListener("selectend",ft),o.removeEventListener("squeeze",ft),o.removeEventListener("squeezestart",ft),o.removeEventListener("squeezeend",ft),o.removeEventListener("end",ht),o.removeEventListener("inputsourceschange",H);for(let st=0;st<T.length;st++){const mt=L[st];mt!==null&&(L[st]=null,T[st].disconnect(mt))}et=null,ct=null,A.reset();for(const st in S)delete S[st];t.setRenderTarget(M),y=null,_=null,v=null,o=null,D=null,Dt.stop(),a.isPresenting=!1,t.setPixelRatio(I),t.setSize(F.width,F.height,!1),a.dispatchEvent({type:"sessionend"})}this.setFramebufferScaleFactor=function(st){c=st,a.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change framebuffer scale while presenting.")},this.setReferenceSpaceType=function(st){h=st,a.isPresenting===!0&&console.warn("THREE.WebXRManager: Cannot change reference space type while presenting.")},this.getReferenceSpace=function(){return p||u},this.setReferenceSpace=function(st){p=st},this.getBaseLayer=function(){return _!==null?_:y},this.getBinding=function(){return v},this.getFrame=function(){return b},this.getSession=function(){return o},this.setSession=async function(st){if(o=st,o!==null){if(M=t.getRenderTarget(),o.addEventListener("select",ft),o.addEventListener("selectstart",ft),o.addEventListener("selectend",ft),o.addEventListener("squeeze",ft),o.addEventListener("squeezestart",ft),o.addEventListener("squeezeend",ft),o.addEventListener("end",ht),o.addEventListener("inputsourceschange",H),x.xrCompatible!==!0&&await n.makeXRCompatible(),I=t.getPixelRatio(),t.getSize(F),typeof XRWebGLBinding<"u"&&(v=new XRWebGLBinding(o,n)),v!==null&&"createProjectionLayer"in XRWebGLBinding.prototype){let Et=null,zt=null,Zt=null;x.depth&&(Zt=x.stencil?n.DEPTH24_STENCIL8:n.DEPTH_COMPONENT24,Et=x.stencil?al:il,zt=x.stencil?nl:Ls);const se={colorFormat:n.RGBA8,depthFormat:Zt,scaleFactor:c};_=v.createProjectionLayer(se),o.updateRenderState({layers:[_]}),t.setPixelRatio(1),t.setSize(_.textureWidth,_.textureHeight,!1),D=new ns(_.textureWidth,_.textureHeight,{format:Bi,type:Ki,depthTexture:new Q_(_.textureWidth,_.textureHeight,zt,void 0,void 0,void 0,void 0,void 0,void 0,Et),stencilBuffer:x.stencil,colorSpace:t.outputColorSpace,samples:x.antialias?4:0,resolveDepthBuffer:_.ignoreDepthValues===!1,resolveStencilBuffer:_.ignoreDepthValues===!1})}else{const Et={antialias:x.antialias,alpha:!0,depth:x.depth,stencil:x.stencil,framebufferScaleFactor:c};y=new XRWebGLLayer(o,n,Et),o.updateRenderState({baseLayer:y}),t.setPixelRatio(1),t.setSize(y.framebufferWidth,y.framebufferHeight,!1),D=new ns(y.framebufferWidth,y.framebufferHeight,{format:Bi,type:Ki,colorSpace:t.outputColorSpace,stencilBuffer:x.stencil,resolveDepthBuffer:y.ignoreDepthValues===!1,resolveStencilBuffer:y.ignoreDepthValues===!1})}D.isXRRenderTarget=!0,this.setFoveation(m),p=null,u=await o.requestReferenceSpace(h),Dt.setContext(o),Dt.start(),a.isPresenting=!0,a.dispatchEvent({type:"sessionstart"})}},this.getEnvironmentBlendMode=function(){if(o!==null)return o.environmentBlendMode},this.getDepthTexture=function(){return A.getDepthTexture()};function H(st){for(let mt=0;mt<st.removed.length;mt++){const Et=st.removed[mt],zt=L.indexOf(Et);zt>=0&&(L[zt]=null,T[zt].disconnect(Et))}for(let mt=0;mt<st.added.length;mt++){const Et=st.added[mt];let zt=L.indexOf(Et);if(zt===-1){for(let se=0;se<T.length;se++)if(se>=L.length){L.push(Et),zt=se;break}else if(L[se]===null){L[se]=Et,zt=se;break}if(zt===-1)break}const Zt=T[zt];Zt&&Zt.connect(Et)}}const K=new tt,Y=new tt;function St(st,mt,Et){K.setFromMatrixPosition(mt.matrixWorld),Y.setFromMatrixPosition(Et.matrixWorld);const zt=K.distanceTo(Y),Zt=mt.projectionMatrix.elements,se=Et.projectionMatrix.elements,Xe=Zt[14]/(Zt[10]-1),ve=Zt[14]/(Zt[10]+1),V=(Zt[9]+1)/Zt[5],Ne=(Zt[9]-1)/Zt[5],$t=(Zt[8]-1)/Zt[0],Ae=(se[8]+1)/se[0],Ht=Xe*$t,je=Xe*Ae,kt=zt/(-$t+Ae),le=kt*-$t;if(mt.matrixWorld.decompose(st.position,st.quaternion,st.scale),st.translateX(le),st.translateZ(kt),st.matrixWorld.compose(st.position,st.quaternion,st.scale),st.matrixWorldInverse.copy(st.matrixWorld).invert(),Zt[10]===-1)st.projectionMatrix.copy(mt.projectionMatrix),st.projectionMatrixInverse.copy(mt.projectionMatrixInverse);else{const $e=Xe+kt,tn=ve+kt,z=Ht-le,R=je+(zt-le),it=V*ve/tn*$e,dt=Ne*ve/tn*$e;st.projectionMatrix.makePerspective(z,R,it,dt,$e,tn),st.projectionMatrixInverse.copy(st.projectionMatrix).invert()}}function P(st,mt){mt===null?st.matrixWorld.copy(st.matrix):st.matrixWorld.multiplyMatrices(mt.matrixWorld,st.matrix),st.matrixWorldInverse.copy(st.matrixWorld).invert()}this.updateCamera=function(st){if(o===null)return;let mt=st.near,Et=st.far;A.texture!==null&&(A.depthNear>0&&(mt=A.depthNear),A.depthFar>0&&(Et=A.depthFar)),B.near=C.near=k.near=mt,B.far=C.far=k.far=Et,(et!==B.near||ct!==B.far)&&(o.updateRenderState({depthNear:B.near,depthFar:B.far}),et=B.near,ct=B.far),B.layers.mask=st.layers.mask|6,k.layers.mask=B.layers.mask&3,C.layers.mask=B.layers.mask&5;const zt=st.parent,Zt=B.cameras;P(B,zt);for(let se=0;se<Zt.length;se++)P(Zt[se],zt);Zt.length===2?St(B,k,C):B.projectionMatrix.copy(k.projectionMatrix),nt(st,B,zt)};function nt(st,mt,Et){Et===null?st.matrix.copy(mt.matrixWorld):(st.matrix.copy(Et.matrixWorld),st.matrix.invert(),st.matrix.multiply(mt.matrixWorld)),st.matrix.decompose(st.position,st.quaternion,st.scale),st.updateMatrixWorld(!0),st.projectionMatrix.copy(mt.projectionMatrix),st.projectionMatrixInverse.copy(mt.projectionMatrixInverse),st.isPerspectiveCamera&&(st.fov=Yd*2*Math.atan(1/st.projectionMatrix.elements[5]),st.zoom=1)}this.getCamera=function(){return B},this.getFoveation=function(){if(!(_===null&&y===null))return m},this.setFoveation=function(st){m=st,_!==null&&(_.fixedFoveation=st),y!==null&&y.fixedFoveation!==void 0&&(y.fixedFoveation=st)},this.hasDepthSensing=function(){return A.texture!==null},this.getDepthSensingMesh=function(){return A.getMesh(B)},this.getCameraTexture=function(st){return S[st]};let yt=null;function Mt(st,mt){if(g=mt.getViewerPose(p||u),b=mt,g!==null){const Et=g.views;y!==null&&(t.setRenderTargetFramebuffer(D,y.framebuffer),t.setRenderTarget(D));let zt=!1;Et.length!==B.cameras.length&&(B.cameras.length=0,zt=!0);for(let ve=0;ve<Et.length;ve++){const V=Et[ve];let Ne=null;if(y!==null)Ne=y.getViewport(V);else{const Ae=v.getViewSubImage(_,V);Ne=Ae.viewport,ve===0&&(t.setRenderTargetTextures(D,Ae.colorTexture,Ae.depthStencilTexture),t.setRenderTarget(D))}let $t=N[ve];$t===void 0&&($t=new bi,$t.layers.enable(ve),$t.viewport=new on,N[ve]=$t),$t.matrix.fromArray(V.transform.matrix),$t.matrix.decompose($t.position,$t.quaternion,$t.scale),$t.projectionMatrix.fromArray(V.projectionMatrix),$t.projectionMatrixInverse.copy($t.projectionMatrix).invert(),$t.viewport.set(Ne.x,Ne.y,Ne.width,Ne.height),ve===0&&(B.matrix.copy($t.matrix),B.matrix.decompose(B.position,B.quaternion,B.scale)),zt===!0&&B.cameras.push($t)}const Zt=o.enabledFeatures;if(Zt&&Zt.includes("depth-sensing")&&o.depthUsage=="gpu-optimized"&&v){const ve=v.getDepthInformation(Et[0]);ve&&ve.isValid&&ve.texture&&A.init(ve,o.renderState)}if(Zt&&Zt.includes("camera-access")&&(t.state.unbindTexture(),v))for(let ve=0;ve<Et.length;ve++){const V=Et[ve].camera;if(V){let Ne=S[V];Ne||(Ne=new a1,S[V]=Ne);const $t=v.getCameraImage(V);Ne.sourceTexture=$t}}}for(let Et=0;Et<T.length;Et++){const zt=L[Et],Zt=T[Et];zt!==null&&Zt!==void 0&&Zt.update(zt,mt,p||u)}yt&&yt(st,mt),mt.detectedPlanes&&a.dispatchEvent({type:"planesdetected",data:mt}),b=null}const Dt=new $_;Dt.setAnimationLoop(Mt),this.setAnimationLoop=function(st){yt=st},this.dispose=function(){}}}const As=new Qi,GA=new qe;function VA(r,t){function n(S,x){S.matrixAutoUpdate===!0&&S.updateMatrix(),x.value.copy(S.matrix)}function a(S,x){x.color.getRGB(S.fogColor.value,W_(r)),x.isFog?(S.fogNear.value=x.near,S.fogFar.value=x.far):x.isFogExp2&&(S.fogDensity.value=x.density)}function o(S,x,M,D,T){x.isMeshBasicMaterial||x.isMeshLambertMaterial?c(S,x):x.isMeshToonMaterial?(c(S,x),v(S,x)):x.isMeshPhongMaterial?(c(S,x),g(S,x)):x.isMeshStandardMaterial?(c(S,x),_(S,x),x.isMeshPhysicalMaterial&&y(S,x,T)):x.isMeshMatcapMaterial?(c(S,x),b(S,x)):x.isMeshDepthMaterial?c(S,x):x.isMeshDistanceMaterial?(c(S,x),A(S,x)):x.isMeshNormalMaterial?c(S,x):x.isLineBasicMaterial?(u(S,x),x.isLineDashedMaterial&&h(S,x)):x.isPointsMaterial?m(S,x,M,D):x.isSpriteMaterial?p(S,x):x.isShadowMaterial?(S.color.value.copy(x.color),S.opacity.value=x.opacity):x.isShaderMaterial&&(x.uniformsNeedUpdate=!1)}function c(S,x){S.opacity.value=x.opacity,x.color&&S.diffuse.value.copy(x.color),x.emissive&&S.emissive.value.copy(x.emissive).multiplyScalar(x.emissiveIntensity),x.map&&(S.map.value=x.map,n(x.map,S.mapTransform)),x.alphaMap&&(S.alphaMap.value=x.alphaMap,n(x.alphaMap,S.alphaMapTransform)),x.bumpMap&&(S.bumpMap.value=x.bumpMap,n(x.bumpMap,S.bumpMapTransform),S.bumpScale.value=x.bumpScale,x.side===ni&&(S.bumpScale.value*=-1)),x.normalMap&&(S.normalMap.value=x.normalMap,n(x.normalMap,S.normalMapTransform),S.normalScale.value.copy(x.normalScale),x.side===ni&&S.normalScale.value.negate()),x.displacementMap&&(S.displacementMap.value=x.displacementMap,n(x.displacementMap,S.displacementMapTransform),S.displacementScale.value=x.displacementScale,S.displacementBias.value=x.displacementBias),x.emissiveMap&&(S.emissiveMap.value=x.emissiveMap,n(x.emissiveMap,S.emissiveMapTransform)),x.specularMap&&(S.specularMap.value=x.specularMap,n(x.specularMap,S.specularMapTransform)),x.alphaTest>0&&(S.alphaTest.value=x.alphaTest);const M=t.get(x),D=M.envMap,T=M.envMapRotation;D&&(S.envMap.value=D,As.copy(T),As.x*=-1,As.y*=-1,As.z*=-1,D.isCubeTexture&&D.isRenderTargetTexture===!1&&(As.y*=-1,As.z*=-1),S.envMapRotation.value.setFromMatrix4(GA.makeRotationFromEuler(As)),S.flipEnvMap.value=D.isCubeTexture&&D.isRenderTargetTexture===!1?-1:1,S.reflectivity.value=x.reflectivity,S.ior.value=x.ior,S.refractionRatio.value=x.refractionRatio),x.lightMap&&(S.lightMap.value=x.lightMap,S.lightMapIntensity.value=x.lightMapIntensity,n(x.lightMap,S.lightMapTransform)),x.aoMap&&(S.aoMap.value=x.aoMap,S.aoMapIntensity.value=x.aoMapIntensity,n(x.aoMap,S.aoMapTransform))}function u(S,x){S.diffuse.value.copy(x.color),S.opacity.value=x.opacity,x.map&&(S.map.value=x.map,n(x.map,S.mapTransform))}function h(S,x){S.dashSize.value=x.dashSize,S.totalSize.value=x.dashSize+x.gapSize,S.scale.value=x.scale}function m(S,x,M,D){S.diffuse.value.copy(x.color),S.opacity.value=x.opacity,S.size.value=x.size*M,S.scale.value=D*.5,x.map&&(S.map.value=x.map,n(x.map,S.uvTransform)),x.alphaMap&&(S.alphaMap.value=x.alphaMap,n(x.alphaMap,S.alphaMapTransform)),x.alphaTest>0&&(S.alphaTest.value=x.alphaTest)}function p(S,x){S.diffuse.value.copy(x.color),S.opacity.value=x.opacity,S.rotation.value=x.rotation,x.map&&(S.map.value=x.map,n(x.map,S.mapTransform)),x.alphaMap&&(S.alphaMap.value=x.alphaMap,n(x.alphaMap,S.alphaMapTransform)),x.alphaTest>0&&(S.alphaTest.value=x.alphaTest)}function g(S,x){S.specular.value.copy(x.specular),S.shininess.value=Math.max(x.shininess,1e-4)}function v(S,x){x.gradientMap&&(S.gradientMap.value=x.gradientMap)}function _(S,x){S.metalness.value=x.metalness,x.metalnessMap&&(S.metalnessMap.value=x.metalnessMap,n(x.metalnessMap,S.metalnessMapTransform)),S.roughness.value=x.roughness,x.roughnessMap&&(S.roughnessMap.value=x.roughnessMap,n(x.roughnessMap,S.roughnessMapTransform)),x.envMap&&(S.envMapIntensity.value=x.envMapIntensity)}function y(S,x,M){S.ior.value=x.ior,x.sheen>0&&(S.sheenColor.value.copy(x.sheenColor).multiplyScalar(x.sheen),S.sheenRoughness.value=x.sheenRoughness,x.sheenColorMap&&(S.sheenColorMap.value=x.sheenColorMap,n(x.sheenColorMap,S.sheenColorMapTransform)),x.sheenRoughnessMap&&(S.sheenRoughnessMap.value=x.sheenRoughnessMap,n(x.sheenRoughnessMap,S.sheenRoughnessMapTransform))),x.clearcoat>0&&(S.clearcoat.value=x.clearcoat,S.clearcoatRoughness.value=x.clearcoatRoughness,x.clearcoatMap&&(S.clearcoatMap.value=x.clearcoatMap,n(x.clearcoatMap,S.clearcoatMapTransform)),x.clearcoatRoughnessMap&&(S.clearcoatRoughnessMap.value=x.clearcoatRoughnessMap,n(x.clearcoatRoughnessMap,S.clearcoatRoughnessMapTransform)),x.clearcoatNormalMap&&(S.clearcoatNormalMap.value=x.clearcoatNormalMap,n(x.clearcoatNormalMap,S.clearcoatNormalMapTransform),S.clearcoatNormalScale.value.copy(x.clearcoatNormalScale),x.side===ni&&S.clearcoatNormalScale.value.negate())),x.dispersion>0&&(S.dispersion.value=x.dispersion),x.iridescence>0&&(S.iridescence.value=x.iridescence,S.iridescenceIOR.value=x.iridescenceIOR,S.iridescenceThicknessMinimum.value=x.iridescenceThicknessRange[0],S.iridescenceThicknessMaximum.value=x.iridescenceThicknessRange[1],x.iridescenceMap&&(S.iridescenceMap.value=x.iridescenceMap,n(x.iridescenceMap,S.iridescenceMapTransform)),x.iridescenceThicknessMap&&(S.iridescenceThicknessMap.value=x.iridescenceThicknessMap,n(x.iridescenceThicknessMap,S.iridescenceThicknessMapTransform))),x.transmission>0&&(S.transmission.value=x.transmission,S.transmissionSamplerMap.value=M.texture,S.transmissionSamplerSize.value.set(M.width,M.height),x.transmissionMap&&(S.transmissionMap.value=x.transmissionMap,n(x.transmissionMap,S.transmissionMapTransform)),S.thickness.value=x.thickness,x.thicknessMap&&(S.thicknessMap.value=x.thicknessMap,n(x.thicknessMap,S.thicknessMapTransform)),S.attenuationDistance.value=x.attenuationDistance,S.attenuationColor.value.copy(x.attenuationColor)),x.anisotropy>0&&(S.anisotropyVector.value.set(x.anisotropy*Math.cos(x.anisotropyRotation),x.anisotropy*Math.sin(x.anisotropyRotation)),x.anisotropyMap&&(S.anisotropyMap.value=x.anisotropyMap,n(x.anisotropyMap,S.anisotropyMapTransform))),S.specularIntensity.value=x.specularIntensity,S.specularColor.value.copy(x.specularColor),x.specularColorMap&&(S.specularColorMap.value=x.specularColorMap,n(x.specularColorMap,S.specularColorMapTransform)),x.specularIntensityMap&&(S.specularIntensityMap.value=x.specularIntensityMap,n(x.specularIntensityMap,S.specularIntensityMapTransform))}function b(S,x){x.matcap&&(S.matcap.value=x.matcap)}function A(S,x){const M=t.get(x).light;S.referencePosition.value.setFromMatrixPosition(M.matrixWorld),S.nearDistance.value=M.shadow.camera.near,S.farDistance.value=M.shadow.camera.far}return{refreshFogUniforms:a,refreshMaterialUniforms:o}}function XA(r,t,n,a){let o={},c={},u=[];const h=r.getParameter(r.MAX_UNIFORM_BUFFER_BINDINGS);function m(M,D){const T=D.program;a.uniformBlockBinding(M,T)}function p(M,D){let T=o[M.id];T===void 0&&(b(M),T=g(M),o[M.id]=T,M.addEventListener("dispose",S));const L=D.program;a.updateUBOMapping(M,L);const F=t.render.frame;c[M.id]!==F&&(_(M),c[M.id]=F)}function g(M){const D=v();M.__bindingPointIndex=D;const T=r.createBuffer(),L=M.__size,F=M.usage;return r.bindBuffer(r.UNIFORM_BUFFER,T),r.bufferData(r.UNIFORM_BUFFER,L,F),r.bindBuffer(r.UNIFORM_BUFFER,null),r.bindBufferBase(r.UNIFORM_BUFFER,D,T),T}function v(){for(let M=0;M<h;M++)if(u.indexOf(M)===-1)return u.push(M),M;return console.error("THREE.WebGLRenderer: Maximum number of simultaneously usable uniforms groups reached."),0}function _(M){const D=o[M.id],T=M.uniforms,L=M.__cache;r.bindBuffer(r.UNIFORM_BUFFER,D);for(let F=0,I=T.length;F<I;F++){const k=Array.isArray(T[F])?T[F]:[T[F]];for(let C=0,N=k.length;C<N;C++){const B=k[C];if(y(B,F,C,L)===!0){const et=B.__offset,ct=Array.isArray(B.value)?B.value:[B.value];let ft=0;for(let ht=0;ht<ct.length;ht++){const H=ct[ht],K=A(H);typeof H=="number"||typeof H=="boolean"?(B.__data[0]=H,r.bufferSubData(r.UNIFORM_BUFFER,et+ft,B.__data)):H.isMatrix3?(B.__data[0]=H.elements[0],B.__data[1]=H.elements[1],B.__data[2]=H.elements[2],B.__data[3]=0,B.__data[4]=H.elements[3],B.__data[5]=H.elements[4],B.__data[6]=H.elements[5],B.__data[7]=0,B.__data[8]=H.elements[6],B.__data[9]=H.elements[7],B.__data[10]=H.elements[8],B.__data[11]=0):(H.toArray(B.__data,ft),ft+=K.storage/Float32Array.BYTES_PER_ELEMENT)}r.bufferSubData(r.UNIFORM_BUFFER,et,B.__data)}}}r.bindBuffer(r.UNIFORM_BUFFER,null)}function y(M,D,T,L){const F=M.value,I=D+"_"+T;if(L[I]===void 0)return typeof F=="number"||typeof F=="boolean"?L[I]=F:L[I]=F.clone(),!0;{const k=L[I];if(typeof F=="number"||typeof F=="boolean"){if(k!==F)return L[I]=F,!0}else if(k.equals(F)===!1)return k.copy(F),!0}return!1}function b(M){const D=M.uniforms;let T=0;const L=16;for(let I=0,k=D.length;I<k;I++){const C=Array.isArray(D[I])?D[I]:[D[I]];for(let N=0,B=C.length;N<B;N++){const et=C[N],ct=Array.isArray(et.value)?et.value:[et.value];for(let ft=0,ht=ct.length;ft<ht;ft++){const H=ct[ft],K=A(H),Y=T%L,St=Y%K.boundary,P=Y+St;T+=St,P!==0&&L-P<K.storage&&(T+=L-P),et.__data=new Float32Array(K.storage/Float32Array.BYTES_PER_ELEMENT),et.__offset=T,T+=K.storage}}}const F=T%L;return F>0&&(T+=L-F),M.__size=T,M.__cache={},this}function A(M){const D={boundary:0,storage:0};return typeof M=="number"||typeof M=="boolean"?(D.boundary=4,D.storage=4):M.isVector2?(D.boundary=8,D.storage=8):M.isVector3||M.isColor?(D.boundary=16,D.storage=12):M.isVector4?(D.boundary=16,D.storage=16):M.isMatrix3?(D.boundary=48,D.storage=48):M.isMatrix4?(D.boundary=64,D.storage=64):M.isTexture?console.warn("THREE.WebGLRenderer: Texture samplers can not be part of an uniforms group."):console.warn("THREE.WebGLRenderer: Unsupported uniform value type.",M),D}function S(M){const D=M.target;D.removeEventListener("dispose",S);const T=u.indexOf(D.__bindingPointIndex);u.splice(T,1),r.deleteBuffer(o[D.id]),delete o[D.id],delete c[D.id]}function x(){for(const M in o)r.deleteBuffer(o[M]);u=[],o={},c={}}return{bind:m,update:p,dispose:x}}class jA{constructor(t={}){const{canvas:n=AM(),context:a=null,depth:o=!0,stencil:c=!1,alpha:u=!1,antialias:h=!1,premultipliedAlpha:m=!0,preserveDrawingBuffer:p=!1,powerPreference:g="default",failIfMajorPerformanceCaveat:v=!1,reversedDepthBuffer:_=!1}=t;this.isWebGLRenderer=!0;let y;if(a!==null){if(typeof WebGLRenderingContext<"u"&&a instanceof WebGLRenderingContext)throw new Error("THREE.WebGLRenderer: WebGL 1 is not supported since r163.");y=a.getContextAttributes().alpha}else y=u;const b=new Uint32Array(4),A=new Int32Array(4);let S=null,x=null;const M=[],D=[];this.domElement=n,this.debug={checkShaderErrors:!0,onShaderError:null},this.autoClear=!0,this.autoClearColor=!0,this.autoClearDepth=!0,this.autoClearStencil=!0,this.sortObjects=!0,this.clippingPlanes=[],this.localClippingEnabled=!1,this.toneMapping=$a,this.toneMappingExposure=1,this.transmissionResolutionScale=1;const T=this;let L=!1;this._outputColorSpace=ei;let F=0,I=0,k=null,C=-1,N=null;const B=new on,et=new on;let ct=null;const ft=new Te(0);let ht=0,H=n.width,K=n.height,Y=1,St=null,P=null;const nt=new on(0,0,H,K),yt=new on(0,0,H,K);let Mt=!1;const Dt=new gp;let st=!1,mt=!1;const Et=new qe,zt=new tt,Zt=new on,se={background:null,fog:null,environment:null,overrideMaterial:null,isScene:!0};let Xe=!1;function ve(){return k===null?Y:1}let V=a;function Ne(U,W){return n.getContext(U,W)}try{const U={alpha:!0,depth:o,stencil:c,antialias:h,premultipliedAlpha:m,preserveDrawingBuffer:p,powerPreference:g,failIfMajorPerformanceCaveat:v};if("setAttribute"in n&&n.setAttribute("data-engine",`three.js r${rp}`),n.addEventListener("webglcontextlost",Ct,!1),n.addEventListener("webglcontextrestored",It,!1),n.addEventListener("webglcontextcreationerror",Tt,!1),V===null){const W="webgl2";if(V=Ne(W,U),V===null)throw Ne(W)?new Error("Error creating WebGL context with your selected attributes."):new Error("Error creating WebGL context.")}}catch(U){throw console.error("THREE.WebGLRenderer: "+U.message),U}let $t,Ae,Ht,je,kt,le,$e,tn,z,R,it,dt,xt,ut,Bt,wt,Wt,Yt,bt,Lt,Qt,Xt,Ut,oe;function j(){$t=new eT(V),$t.init(),Xt=new BA(V,$t),Ae=new Yb(V,$t,t,Xt),Ht=new PA(V,$t),Ae.reversedDepthBuffer&&_&&Ht.buffers.depth.setReversed(!0),je=new aT(V),kt=new MA,le=new zA(V,$t,Ht,kt,Ae,Xt,je),$e=new Kb(T),tn=new tT(T),z=new uE(V),Ut=new Wb(V,z),R=new nT(V,z,je,Ut),it=new rT(V,R,z,je),bt=new sT(V,Ae,le),wt=new Zb(kt),dt=new SA(T,$e,tn,$t,Ae,Ut,wt),xt=new VA(T,kt),ut=new bA,Bt=new DA($t),Yt=new jb(T,$e,tn,Ht,it,y,m),Wt=new LA(T,it,Ae),oe=new XA(V,je,Ae,Ht),Lt=new qb(V,$t,je),Qt=new iT(V,$t,je),je.programs=dt.programs,T.capabilities=Ae,T.extensions=$t,T.properties=kt,T.renderLists=ut,T.shadowMap=Wt,T.state=Ht,T.info=je}j();const Rt=new kA(T,V);this.xr=Rt,this.getContext=function(){return V},this.getContextAttributes=function(){return V.getContextAttributes()},this.forceContextLoss=function(){const U=$t.get("WEBGL_lose_context");U&&U.loseContext()},this.forceContextRestore=function(){const U=$t.get("WEBGL_lose_context");U&&U.restoreContext()},this.getPixelRatio=function(){return Y},this.setPixelRatio=function(U){U!==void 0&&(Y=U,this.setSize(H,K,!1))},this.getSize=function(U){return U.set(H,K)},this.setSize=function(U,W,ot=!0){if(Rt.isPresenting){console.warn("THREE.WebGLRenderer: Can't change size while VR device is presenting.");return}H=U,K=W,n.width=Math.floor(U*Y),n.height=Math.floor(W*Y),ot===!0&&(n.style.width=U+"px",n.style.height=W+"px"),this.setViewport(0,0,U,W)},this.getDrawingBufferSize=function(U){return U.set(H*Y,K*Y).floor()},this.setDrawingBufferSize=function(U,W,ot){H=U,K=W,Y=ot,n.width=Math.floor(U*ot),n.height=Math.floor(W*ot),this.setViewport(0,0,U,W)},this.getCurrentViewport=function(U){return U.copy(B)},this.getViewport=function(U){return U.copy(nt)},this.setViewport=function(U,W,ot,lt){U.isVector4?nt.set(U.x,U.y,U.z,U.w):nt.set(U,W,ot,lt),Ht.viewport(B.copy(nt).multiplyScalar(Y).round())},this.getScissor=function(U){return U.copy(yt)},this.setScissor=function(U,W,ot,lt){U.isVector4?yt.set(U.x,U.y,U.z,U.w):yt.set(U,W,ot,lt),Ht.scissor(et.copy(yt).multiplyScalar(Y).round())},this.getScissorTest=function(){return Mt},this.setScissorTest=function(U){Ht.setScissorTest(Mt=U)},this.setOpaqueSort=function(U){St=U},this.setTransparentSort=function(U){P=U},this.getClearColor=function(U){return U.copy(Yt.getClearColor())},this.setClearColor=function(){Yt.setClearColor(...arguments)},this.getClearAlpha=function(){return Yt.getClearAlpha()},this.setClearAlpha=function(){Yt.setClearAlpha(...arguments)},this.clear=function(U=!0,W=!0,ot=!0){let lt=0;if(U){let Z=!1;if(k!==null){const At=k.texture.format;Z=At===dp||At===hp||At===fp}if(Z){const At=k.texture.type,Nt=At===Ki||At===Ls||At===el||At===nl||At===cp||At===up,Ft=Yt.getClearColor(),Ot=Yt.getClearAlpha(),te=Ft.r,ne=Ft.g,qt=Ft.b;Nt?(b[0]=te,b[1]=ne,b[2]=qt,b[3]=Ot,V.clearBufferuiv(V.COLOR,0,b)):(A[0]=te,A[1]=ne,A[2]=qt,A[3]=Ot,V.clearBufferiv(V.COLOR,0,A))}else lt|=V.COLOR_BUFFER_BIT}W&&(lt|=V.DEPTH_BUFFER_BIT),ot&&(lt|=V.STENCIL_BUFFER_BIT,this.state.buffers.stencil.setMask(4294967295)),V.clear(lt)},this.clearColor=function(){this.clear(!0,!1,!1)},this.clearDepth=function(){this.clear(!1,!0,!1)},this.clearStencil=function(){this.clear(!1,!1,!0)},this.dispose=function(){n.removeEventListener("webglcontextlost",Ct,!1),n.removeEventListener("webglcontextrestored",It,!1),n.removeEventListener("webglcontextcreationerror",Tt,!1),Yt.dispose(),ut.dispose(),Bt.dispose(),kt.dispose(),$e.dispose(),tn.dispose(),it.dispose(),Ut.dispose(),oe.dispose(),dt.dispose(),Rt.dispose(),Rt.removeEventListener("sessionstart",mn),Rt.removeEventListener("sessionend",gn),nn.stop()};function Ct(U){U.preventDefault(),console.log("THREE.WebGLRenderer: Context Lost."),L=!0}function It(){console.log("THREE.WebGLRenderer: Context Restored."),L=!1;const U=je.autoReset,W=Wt.enabled,ot=Wt.autoUpdate,lt=Wt.needsUpdate,Z=Wt.type;j(),je.autoReset=U,Wt.enabled=W,Wt.autoUpdate=ot,Wt.needsUpdate=lt,Wt.type=Z}function Tt(U){console.error("THREE.WebGLRenderer: A WebGL context could not be created. Reason: ",U.statusMessage)}function _t(U){const W=U.target;W.removeEventListener("dispose",_t),Vt(W)}function Vt(U){re(U),kt.remove(U)}function re(U){const W=kt.get(U).programs;W!==void 0&&(W.forEach(function(ot){dt.releaseProgram(ot)}),U.isShaderMaterial&&dt.releaseShaderCache(U))}this.renderBufferDirect=function(U,W,ot,lt,Z,At){W===null&&(W=se);const Nt=Z.isMesh&&Z.matrixWorld.determinant()<0,Ft=ya(U,W,ot,lt,Z);Ht.setMaterial(lt,Nt);let Ot=ot.index,te=1;if(lt.wireframe===!0){if(Ot=R.getWireframeAttribute(ot),Ot===void 0)return;te=2}const ne=ot.drawRange,qt=ot.attributes.position;let fe=ne.start*te,we=(ne.start+ne.count)*te;At!==null&&(fe=Math.max(fe,At.start*te),we=Math.min(we,(At.start+At.count)*te)),Ot!==null?(fe=Math.max(fe,0),we=Math.min(we,Ot.count)):qt!=null&&(fe=Math.max(fe,0),we=Math.min(we,qt.count));const Ke=we-fe;if(Ke<0||Ke===1/0)return;Ut.setup(Z,lt,Ft,ot,Ot);let ze,he=Lt;if(Ot!==null&&(ze=z.get(Ot),he=Qt,he.setIndex(ze)),Z.isMesh)lt.wireframe===!0?(Ht.setLineWidth(lt.wireframeLinewidth*ve()),he.setMode(V.LINES)):he.setMode(V.TRIANGLES);else if(Z.isLine){let Jt=lt.linewidth;Jt===void 0&&(Jt=1),Ht.setLineWidth(Jt*ve()),Z.isLineSegments?he.setMode(V.LINES):Z.isLineLoop?he.setMode(V.LINE_LOOP):he.setMode(V.LINE_STRIP)}else Z.isPoints?he.setMode(V.POINTS):Z.isSprite&&he.setMode(V.TRIANGLES);if(Z.isBatchedMesh)if(Z._multiDrawInstances!==null)Br("THREE.WebGLRenderer: renderMultiDrawInstances has been deprecated and will be removed in r184. Append to renderMultiDraw arguments and use indirection."),he.renderMultiDrawInstances(Z._multiDrawStarts,Z._multiDrawCounts,Z._multiDrawCount,Z._multiDrawInstances);else if($t.get("WEBGL_multi_draw"))he.renderMultiDraw(Z._multiDrawStarts,Z._multiDrawCounts,Z._multiDrawCount);else{const Jt=Z._multiDrawStarts,Ye=Z._multiDrawCounts,_e=Z._multiDrawCount,On=Ot?z.get(Ot).bytesPerElement:1,Ri=kt.get(lt).currentProgram.getUniforms();for(let Gn=0;Gn<_e;Gn++)Ri.setValue(V,"_gl_DrawID",Gn),he.render(Jt[Gn]/On,Ye[Gn])}else if(Z.isInstancedMesh)he.renderInstances(fe,Ke,Z.count);else if(ot.isInstancedBufferGeometry){const Jt=ot._maxInstanceCount!==void 0?ot._maxInstanceCount:1/0,Ye=Math.min(ot.instanceCount,Jt);he.renderInstances(fe,Ke,Ye)}else he.render(fe,Ke)};function Le(U,W,ot){U.transparent===!0&&U.side===Oi&&U.forceSinglePass===!1?(U.side=ni,U.needsUpdate=!0,Hi(U,W,ot),U.side=es,U.needsUpdate=!0,Hi(U,W,ot),U.side=Oi):Hi(U,W,ot)}this.compile=function(U,W,ot=null){ot===null&&(ot=U),x=Bt.get(ot),x.init(W),D.push(x),ot.traverseVisible(function(Z){Z.isLight&&Z.layers.test(W.layers)&&(x.pushLight(Z),Z.castShadow&&x.pushShadow(Z))}),U!==ot&&U.traverseVisible(function(Z){Z.isLight&&Z.layers.test(W.layers)&&(x.pushLight(Z),Z.castShadow&&x.pushShadow(Z))}),x.setupLights();const lt=new Set;return U.traverse(function(Z){if(!(Z.isMesh||Z.isPoints||Z.isLine||Z.isSprite))return;const At=Z.material;if(At)if(Array.isArray(At))for(let Nt=0;Nt<At.length;Nt++){const Ft=At[Nt];Le(Ft,ot,Z),lt.add(Ft)}else Le(At,ot,Z),lt.add(At)}),x=D.pop(),lt},this.compileAsync=function(U,W,ot=null){const lt=this.compile(U,W,ot);return new Promise(Z=>{function At(){if(lt.forEach(function(Nt){kt.get(Nt).currentProgram.isReady()&&lt.delete(Nt)}),lt.size===0){Z(U);return}setTimeout(At,10)}$t.get("KHR_parallel_shader_compile")!==null?At():setTimeout(At,10)})};let Re=null;function Ai(U){Re&&Re(U)}function mn(){nn.stop()}function gn(){nn.start()}const nn=new $_;nn.setAnimationLoop(Ai),typeof self<"u"&&nn.setContext(self),this.setAnimationLoop=function(U){Re=U,Rt.setAnimationLoop(U),U===null?nn.stop():nn.start()},Rt.addEventListener("sessionstart",mn),Rt.addEventListener("sessionend",gn),this.render=function(U,W){if(W!==void 0&&W.isCamera!==!0){console.error("THREE.WebGLRenderer.render: camera is not an instance of THREE.Camera.");return}if(L===!0)return;if(U.matrixWorldAutoUpdate===!0&&U.updateMatrixWorld(),W.parent===null&&W.matrixWorldAutoUpdate===!0&&W.updateMatrixWorld(),Rt.enabled===!0&&Rt.isPresenting===!0&&(Rt.cameraAutoUpdate===!0&&Rt.updateCamera(W),W=Rt.getCamera()),U.isScene===!0&&U.onBeforeRender(T,U,W,k),x=Bt.get(U,D.length),x.init(W),D.push(x),Et.multiplyMatrices(W.projectionMatrix,W.matrixWorldInverse),Dt.setFromProjectionMatrix(Et,Zi,W.reversedDepth),mt=this.localClippingEnabled,st=wt.init(this.clippingPlanes,mt),S=ut.get(U,M.length),S.init(),M.push(S),Rt.enabled===!0&&Rt.isPresenting===!0){const At=T.xr.getDepthSensingMesh();At!==null&&Fi(At,W,-1/0,T.sortObjects)}Fi(U,W,0,T.sortObjects),S.finish(),T.sortObjects===!0&&S.sort(St,P),Xe=Rt.enabled===!1||Rt.isPresenting===!1||Rt.hasDepthSensing()===!1,Xe&&Yt.addToRenderList(S,U),this.info.render.frame++,st===!0&&wt.beginShadows();const ot=x.state.shadowsArray;Wt.render(ot,U,W),st===!0&&wt.endShadows(),this.info.autoReset===!0&&this.info.reset();const lt=S.opaque,Z=S.transmissive;if(x.setupLights(),W.isArrayCamera){const At=W.cameras;if(Z.length>0)for(let Nt=0,Ft=At.length;Nt<Ft;Nt++){const Ot=At[Nt];dl(lt,Z,U,Ot)}Xe&&Yt.render(U);for(let Nt=0,Ft=At.length;Nt<Ft;Nt++){const Ot=At[Nt];zs(S,U,Ot,Ot.viewport)}}else Z.length>0&&dl(lt,Z,U,W),Xe&&Yt.render(U),zs(S,U,W);k!==null&&I===0&&(le.updateMultisampleRenderTarget(k),le.updateRenderTargetMipmap(k)),U.isScene===!0&&U.onAfterRender(T,U,W),Ut.resetDefaultState(),C=-1,N=null,D.pop(),D.length>0?(x=D[D.length-1],st===!0&&wt.setGlobalState(T.clippingPlanes,x.state.camera)):x=null,M.pop(),M.length>0?S=M[M.length-1]:S=null};function Fi(U,W,ot,lt){if(U.visible===!1)return;if(U.layers.test(W.layers)){if(U.isGroup)ot=U.renderOrder;else if(U.isLOD)U.autoUpdate===!0&&U.update(W);else if(U.isLight)x.pushLight(U),U.castShadow&&x.pushShadow(U);else if(U.isSprite){if(!U.frustumCulled||Dt.intersectsSprite(U)){lt&&Zt.setFromMatrixPosition(U.matrixWorld).applyMatrix4(Et);const Nt=it.update(U),Ft=U.material;Ft.visible&&S.push(U,Nt,Ft,ot,Zt.z,null)}}else if((U.isMesh||U.isLine||U.isPoints)&&(!U.frustumCulled||Dt.intersectsObject(U))){const Nt=it.update(U),Ft=U.material;if(lt&&(U.boundingSphere!==void 0?(U.boundingSphere===null&&U.computeBoundingSphere(),Zt.copy(U.boundingSphere.center)):(Nt.boundingSphere===null&&Nt.computeBoundingSphere(),Zt.copy(Nt.boundingSphere.center)),Zt.applyMatrix4(U.matrixWorld).applyMatrix4(Et)),Array.isArray(Ft)){const Ot=Nt.groups;for(let te=0,ne=Ot.length;te<ne;te++){const qt=Ot[te],fe=Ft[qt.materialIndex];fe&&fe.visible&&S.push(U,Nt,fe,ot,Zt.z,qt)}}else Ft.visible&&S.push(U,Nt,Ft,ot,Zt.z,null)}}const At=U.children;for(let Nt=0,Ft=At.length;Nt<Ft;Nt++)Fi(At[Nt],W,ot,lt)}function zs(U,W,ot,lt){const Z=U.opaque,At=U.transmissive,Nt=U.transparent;x.setupLightsView(ot),st===!0&&wt.setGlobalState(T.clippingPlanes,ot),lt&&Ht.viewport(B.copy(lt)),Z.length>0&&Bs(Z,W,ot),At.length>0&&Bs(At,W,ot),Nt.length>0&&Bs(Nt,W,ot),Ht.buffers.depth.setTest(!0),Ht.buffers.depth.setMask(!0),Ht.buffers.color.setMask(!0),Ht.setPolygonOffset(!1)}function dl(U,W,ot,lt){if((ot.isScene===!0?ot.overrideMaterial:null)!==null)return;x.state.transmissionRenderTarget[lt.id]===void 0&&(x.state.transmissionRenderTarget[lt.id]=new ns(1,1,{generateMipmaps:!0,type:$t.has("EXT_color_buffer_half_float")||$t.has("EXT_color_buffer_float")?ll:Ki,minFilter:Us,samples:4,stencilBuffer:c,resolveDepthBuffer:!1,resolveStencilBuffer:!1,colorSpace:De.workingColorSpace}));const At=x.state.transmissionRenderTarget[lt.id],Nt=lt.viewport||B;At.setSize(Nt.z*T.transmissionResolutionScale,Nt.w*T.transmissionResolutionScale);const Ft=T.getRenderTarget(),Ot=T.getActiveCubeFace(),te=T.getActiveMipmapLevel();T.setRenderTarget(At),T.getClearColor(ft),ht=T.getClearAlpha(),ht<1&&T.setClearColor(16777215,.5),T.clear(),Xe&&Yt.render(ot);const ne=T.toneMapping;T.toneMapping=$a;const qt=lt.viewport;if(lt.viewport!==void 0&&(lt.viewport=void 0),x.setupLightsView(lt),st===!0&&wt.setGlobalState(T.clippingPlanes,lt),Bs(U,ot,lt),le.updateMultisampleRenderTarget(At),le.updateRenderTargetMipmap(At),$t.has("WEBGL_multisampled_render_to_texture")===!1){let fe=!1;for(let we=0,Ke=W.length;we<Ke;we++){const ze=W[we],he=ze.object,Jt=ze.geometry,Ye=ze.material,_e=ze.group;if(Ye.side===Oi&&he.layers.test(lt.layers)){const On=Ye.side;Ye.side=ni,Ye.needsUpdate=!0,Zr(he,ot,lt,Jt,Ye,_e),Ye.side=On,Ye.needsUpdate=!0,fe=!0}}fe===!0&&(le.updateMultisampleRenderTarget(At),le.updateRenderTargetMipmap(At))}T.setRenderTarget(Ft,Ot,te),T.setClearColor(ft,ht),qt!==void 0&&(lt.viewport=qt),T.toneMapping=ne}function Bs(U,W,ot){const lt=W.isScene===!0?W.overrideMaterial:null;for(let Z=0,At=U.length;Z<At;Z++){const Nt=U[Z],Ft=Nt.object,Ot=Nt.geometry,te=Nt.group;let ne=Nt.material;ne.allowOverride===!0&&lt!==null&&(ne=lt),Ft.layers.test(ot.layers)&&Zr(Ft,W,ot,Ot,ne,te)}}function Zr(U,W,ot,lt,Z,At){U.onBeforeRender(T,W,ot,lt,Z,At),U.modelViewMatrix.multiplyMatrices(ot.matrixWorldInverse,U.matrixWorld),U.normalMatrix.getNormalMatrix(U.modelViewMatrix),Z.onBeforeRender(T,W,ot,lt,U,At),Z.transparent===!0&&Z.side===Oi&&Z.forceSinglePass===!1?(Z.side=ni,Z.needsUpdate=!0,T.renderBufferDirect(ot,W,lt,Z,U,At),Z.side=es,Z.needsUpdate=!0,T.renderBufferDirect(ot,W,lt,Z,U,At),Z.side=Oi):T.renderBufferDirect(ot,W,lt,Z,U,At),U.onAfterRender(T,W,ot,lt,Z,At)}function Hi(U,W,ot){W.isScene!==!0&&(W=se);const lt=kt.get(U),Z=x.state.lights,At=x.state.shadowsArray,Nt=Z.state.version,Ft=dt.getParameters(U,Z.state,At,W,ot),Ot=dt.getProgramCacheKey(Ft);let te=lt.programs;lt.environment=U.isMeshStandardMaterial?W.environment:null,lt.fog=W.fog,lt.envMap=(U.isMeshStandardMaterial?tn:$e).get(U.envMap||lt.environment),lt.envMapRotation=lt.environment!==null&&U.envMap===null?W.environmentRotation:U.envMapRotation,te===void 0&&(U.addEventListener("dispose",_t),te=new Map,lt.programs=te);let ne=te.get(Ot);if(ne!==void 0){if(lt.currentProgram===ne&&lt.lightsStateVersion===Nt)return Ji(U,Ft),ne}else Ft.uniforms=dt.getUniforms(U),U.onBeforeCompile(Ft,T),ne=dt.acquireProgram(Ft,Ot),te.set(Ot,ne),lt.uniforms=Ft.uniforms;const qt=lt.uniforms;return(!U.isShaderMaterial&&!U.isRawShaderMaterial||U.clipping===!0)&&(qt.clippingPlanes=wt.uniform),Ji(U,Ft),lt.needsLights=Sa(U),lt.lightsStateVersion=Nt,lt.needsLights&&(qt.ambientLightColor.value=Z.state.ambient,qt.lightProbe.value=Z.state.probe,qt.directionalLights.value=Z.state.directional,qt.directionalLightShadows.value=Z.state.directionalShadow,qt.spotLights.value=Z.state.spot,qt.spotLightShadows.value=Z.state.spotShadow,qt.rectAreaLights.value=Z.state.rectArea,qt.ltc_1.value=Z.state.rectAreaLTC1,qt.ltc_2.value=Z.state.rectAreaLTC2,qt.pointLights.value=Z.state.point,qt.pointLightShadows.value=Z.state.pointShadow,qt.hemisphereLights.value=Z.state.hemi,qt.directionalShadowMap.value=Z.state.directionalShadowMap,qt.directionalShadowMatrix.value=Z.state.directionalShadowMatrix,qt.spotShadowMap.value=Z.state.spotShadowMap,qt.spotLightMatrix.value=Z.state.spotLightMatrix,qt.spotLightMap.value=Z.state.spotLightMap,qt.pointShadowMap.value=Z.state.pointShadowMap,qt.pointShadowMatrix.value=Z.state.pointShadowMatrix),lt.currentProgram=ne,lt.uniformsList=null,ne}function Is(U){if(U.uniformsList===null){const W=U.currentProgram.getUniforms();U.uniformsList=Jc.seqWithValue(W.seq,U.uniforms)}return U.uniformsList}function Ji(U,W){const ot=kt.get(U);ot.outputColorSpace=W.outputColorSpace,ot.batching=W.batching,ot.batchingColor=W.batchingColor,ot.instancing=W.instancing,ot.instancingColor=W.instancingColor,ot.instancingMorph=W.instancingMorph,ot.skinning=W.skinning,ot.morphTargets=W.morphTargets,ot.morphNormals=W.morphNormals,ot.morphColors=W.morphColors,ot.morphTargetsCount=W.morphTargetsCount,ot.numClippingPlanes=W.numClippingPlanes,ot.numIntersection=W.numClipIntersection,ot.vertexAlphas=W.vertexAlphas,ot.vertexTangents=W.vertexTangents,ot.toneMapping=W.toneMapping}function ya(U,W,ot,lt,Z){W.isScene!==!0&&(W=se),le.resetTextureUnits();const At=W.fog,Nt=lt.isMeshStandardMaterial?W.environment:null,Ft=k===null?T.outputColorSpace:k.isXRRenderTarget===!0?k.texture.colorSpace:Vr,Ot=(lt.isMeshStandardMaterial?tn:$e).get(lt.envMap||Nt),te=lt.vertexColors===!0&&!!ot.attributes.color&&ot.attributes.color.itemSize===4,ne=!!ot.attributes.tangent&&(!!lt.normalMap||lt.anisotropy>0),qt=!!ot.morphAttributes.position,fe=!!ot.morphAttributes.normal,we=!!ot.morphAttributes.color;let Ke=$a;lt.toneMapped&&(k===null||k.isXRRenderTarget===!0)&&(Ke=T.toneMapping);const ze=ot.morphAttributes.position||ot.morphAttributes.normal||ot.morphAttributes.color,he=ze!==void 0?ze.length:0,Jt=kt.get(lt),Ye=x.state.lights;if(st===!0&&(mt===!0||U!==N)){const an=U===N&&lt.id===C;wt.setState(lt,U,an)}let _e=!1;lt.version===Jt.__version?(Jt.needsLights&&Jt.lightsStateVersion!==Ye.state.version||Jt.outputColorSpace!==Ft||Z.isBatchedMesh&&Jt.batching===!1||!Z.isBatchedMesh&&Jt.batching===!0||Z.isBatchedMesh&&Jt.batchingColor===!0&&Z.colorTexture===null||Z.isBatchedMesh&&Jt.batchingColor===!1&&Z.colorTexture!==null||Z.isInstancedMesh&&Jt.instancing===!1||!Z.isInstancedMesh&&Jt.instancing===!0||Z.isSkinnedMesh&&Jt.skinning===!1||!Z.isSkinnedMesh&&Jt.skinning===!0||Z.isInstancedMesh&&Jt.instancingColor===!0&&Z.instanceColor===null||Z.isInstancedMesh&&Jt.instancingColor===!1&&Z.instanceColor!==null||Z.isInstancedMesh&&Jt.instancingMorph===!0&&Z.morphTexture===null||Z.isInstancedMesh&&Jt.instancingMorph===!1&&Z.morphTexture!==null||Jt.envMap!==Ot||lt.fog===!0&&Jt.fog!==At||Jt.numClippingPlanes!==void 0&&(Jt.numClippingPlanes!==wt.numPlanes||Jt.numIntersection!==wt.numIntersection)||Jt.vertexAlphas!==te||Jt.vertexTangents!==ne||Jt.morphTargets!==qt||Jt.morphNormals!==fe||Jt.morphColors!==we||Jt.toneMapping!==Ke||Jt.morphTargetsCount!==he)&&(_e=!0):(_e=!0,Jt.__version=lt.version);let On=Jt.currentProgram;_e===!0&&(On=Hi(lt,W,Z));let Ri=!1,Gn=!1,En=!1;const ke=On.getUniforms(),Vn=Jt.uniforms;if(Ht.useProgram(On.program)&&(Ri=!0,Gn=!0,En=!0),lt.id!==C&&(C=lt.id,Gn=!0),Ri||N!==U){Ht.buffers.depth.getReversed()&&U.reversedDepth!==!0&&(U._reversedDepth=!0,U.updateProjectionMatrix()),ke.setValue(V,"projectionMatrix",U.projectionMatrix),ke.setValue(V,"viewMatrix",U.matrixWorldInverse);const Cn=ke.map.cameraPosition;Cn!==void 0&&Cn.setValue(V,zt.setFromMatrixPosition(U.matrixWorld)),Ae.logarithmicDepthBuffer&&ke.setValue(V,"logDepthBufFC",2/(Math.log(U.far+1)/Math.LN2)),(lt.isMeshPhongMaterial||lt.isMeshToonMaterial||lt.isMeshLambertMaterial||lt.isMeshBasicMaterial||lt.isMeshStandardMaterial||lt.isShaderMaterial)&&ke.setValue(V,"isOrthographic",U.isOrthographicCamera===!0),N!==U&&(N=U,Gn=!0,En=!0)}if(Z.isSkinnedMesh){ke.setOptional(V,Z,"bindMatrix"),ke.setOptional(V,Z,"bindMatrixInverse");const an=Z.skeleton;an&&(an.boneTexture===null&&an.computeBoneTexture(),ke.setValue(V,"boneTexture",an.boneTexture,le))}Z.isBatchedMesh&&(ke.setOptional(V,Z,"batchingTexture"),ke.setValue(V,"batchingTexture",Z._matricesTexture,le),ke.setOptional(V,Z,"batchingIdTexture"),ke.setValue(V,"batchingIdTexture",Z._indirectTexture,le),ke.setOptional(V,Z,"batchingColorTexture"),Z._colorsTexture!==null&&ke.setValue(V,"batchingColorTexture",Z._colorsTexture,le));const Pn=ot.morphAttributes;if((Pn.position!==void 0||Pn.normal!==void 0||Pn.color!==void 0)&&bt.update(Z,ot,On),(Gn||Jt.receiveShadow!==Z.receiveShadow)&&(Jt.receiveShadow=Z.receiveShadow,ke.setValue(V,"receiveShadow",Z.receiveShadow)),lt.isMeshGouraudMaterial&&lt.envMap!==null&&(Vn.envMap.value=Ot,Vn.flipEnvMap.value=Ot.isCubeTexture&&Ot.isRenderTargetTexture===!1?-1:1),lt.isMeshStandardMaterial&&lt.envMap===null&&W.environment!==null&&(Vn.envMapIntensity.value=W.environmentIntensity),Gn&&(ke.setValue(V,"toneMappingExposure",T.toneMappingExposure),Jt.needsLights&&as(Vn,En),At&&lt.fog===!0&&xt.refreshFogUniforms(Vn,At),xt.refreshMaterialUniforms(Vn,lt,Y,K,x.state.transmissionRenderTarget[U.id]),Jc.upload(V,Is(Jt),Vn,le)),lt.isShaderMaterial&&lt.uniformsNeedUpdate===!0&&(Jc.upload(V,Is(Jt),Vn,le),lt.uniformsNeedUpdate=!1),lt.isSpriteMaterial&&ke.setValue(V,"center",Z.center),ke.setValue(V,"modelViewMatrix",Z.modelViewMatrix),ke.setValue(V,"normalMatrix",Z.normalMatrix),ke.setValue(V,"modelMatrix",Z.matrixWorld),lt.isShaderMaterial||lt.isRawShaderMaterial){const an=lt.uniformsGroups;for(let Cn=0,Fs=an.length;Cn<Fs;Cn++){const Zn=an[Cn];oe.update(Zn,On),oe.bind(Zn,On)}}return On}function as(U,W){U.ambientLightColor.needsUpdate=W,U.lightProbe.needsUpdate=W,U.directionalLights.needsUpdate=W,U.directionalLightShadows.needsUpdate=W,U.pointLights.needsUpdate=W,U.pointLightShadows.needsUpdate=W,U.spotLights.needsUpdate=W,U.spotLightShadows.needsUpdate=W,U.rectAreaLights.needsUpdate=W,U.hemisphereLights.needsUpdate=W}function Sa(U){return U.isMeshLambertMaterial||U.isMeshToonMaterial||U.isMeshPhongMaterial||U.isMeshStandardMaterial||U.isShadowMaterial||U.isShaderMaterial&&U.lights===!0}this.getActiveCubeFace=function(){return F},this.getActiveMipmapLevel=function(){return I},this.getRenderTarget=function(){return k},this.setRenderTargetTextures=function(U,W,ot){const lt=kt.get(U);lt.__autoAllocateDepthBuffer=U.resolveDepthBuffer===!1,lt.__autoAllocateDepthBuffer===!1&&(lt.__useRenderToTexture=!1),kt.get(U.texture).__webglTexture=W,kt.get(U.depthTexture).__webglTexture=lt.__autoAllocateDepthBuffer?void 0:ot,lt.__hasExternalTextures=!0},this.setRenderTargetFramebuffer=function(U,W){const ot=kt.get(U);ot.__webglFramebuffer=W,ot.__useDefaultFramebuffer=W===void 0};const un=V.createFramebuffer();this.setRenderTarget=function(U,W=0,ot=0){k=U,F=W,I=ot;let lt=!0,Z=null,At=!1,Nt=!1;if(U){const Ot=kt.get(U);if(Ot.__useDefaultFramebuffer!==void 0)Ht.bindFramebuffer(V.FRAMEBUFFER,null),lt=!1;else if(Ot.__webglFramebuffer===void 0)le.setupRenderTarget(U);else if(Ot.__hasExternalTextures)le.rebindTextures(U,kt.get(U.texture).__webglTexture,kt.get(U.depthTexture).__webglTexture);else if(U.depthBuffer){const qt=U.depthTexture;if(Ot.__boundDepthTexture!==qt){if(qt!==null&&kt.has(qt)&&(U.width!==qt.image.width||U.height!==qt.image.height))throw new Error("WebGLRenderTarget: Attached DepthTexture is initialized to the incorrect size.");le.setupDepthRenderbuffer(U)}}const te=U.texture;(te.isData3DTexture||te.isDataArrayTexture||te.isCompressedArrayTexture)&&(Nt=!0);const ne=kt.get(U).__webglFramebuffer;U.isWebGLCubeRenderTarget?(Array.isArray(ne[W])?Z=ne[W][ot]:Z=ne[W],At=!0):U.samples>0&&le.useMultisampledRTT(U)===!1?Z=kt.get(U).__webglMultisampledFramebuffer:Array.isArray(ne)?Z=ne[ot]:Z=ne,B.copy(U.viewport),et.copy(U.scissor),ct=U.scissorTest}else B.copy(nt).multiplyScalar(Y).floor(),et.copy(yt).multiplyScalar(Y).floor(),ct=Mt;if(ot!==0&&(Z=un),Ht.bindFramebuffer(V.FRAMEBUFFER,Z)&&lt&&Ht.drawBuffers(U,Z),Ht.viewport(B),Ht.scissor(et),Ht.setScissorTest(ct),At){const Ot=kt.get(U.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_CUBE_MAP_POSITIVE_X+W,Ot.__webglTexture,ot)}else if(Nt){const Ot=W;for(let te=0;te<U.textures.length;te++){const ne=kt.get(U.textures[te]);V.framebufferTextureLayer(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0+te,ne.__webglTexture,ot,Ot)}}else if(U!==null&&ot!==0){const Ot=kt.get(U.texture);V.framebufferTexture2D(V.FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,Ot.__webglTexture,ot)}C=-1},this.readRenderTargetPixels=function(U,W,ot,lt,Z,At,Nt,Ft=0){if(!(U&&U.isWebGLRenderTarget)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");return}let Ot=kt.get(U).__webglFramebuffer;if(U.isWebGLCubeRenderTarget&&Nt!==void 0&&(Ot=Ot[Nt]),Ot){Ht.bindFramebuffer(V.FRAMEBUFFER,Ot);try{const te=U.textures[Ft],ne=te.format,qt=te.type;if(!Ae.textureFormatReadable(ne)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in RGBA or implementation defined format.");return}if(!Ae.textureTypeReadable(qt)){console.error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not in UnsignedByteType or implementation defined type.");return}W>=0&&W<=U.width-lt&&ot>=0&&ot<=U.height-Z&&(U.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+Ft),V.readPixels(W,ot,lt,Z,Xt.convert(ne),Xt.convert(qt),At))}finally{const te=k!==null?kt.get(k).__webglFramebuffer:null;Ht.bindFramebuffer(V.FRAMEBUFFER,te)}}},this.readRenderTargetPixelsAsync=async function(U,W,ot,lt,Z,At,Nt,Ft=0){if(!(U&&U.isWebGLRenderTarget))throw new Error("THREE.WebGLRenderer.readRenderTargetPixels: renderTarget is not THREE.WebGLRenderTarget.");let Ot=kt.get(U).__webglFramebuffer;if(U.isWebGLCubeRenderTarget&&Nt!==void 0&&(Ot=Ot[Nt]),Ot)if(W>=0&&W<=U.width-lt&&ot>=0&&ot<=U.height-Z){Ht.bindFramebuffer(V.FRAMEBUFFER,Ot);const te=U.textures[Ft],ne=te.format,qt=te.type;if(!Ae.textureFormatReadable(ne))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in RGBA or implementation defined format.");if(!Ae.textureTypeReadable(qt))throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: renderTarget is not in UnsignedByteType or implementation defined type.");const fe=V.createBuffer();V.bindBuffer(V.PIXEL_PACK_BUFFER,fe),V.bufferData(V.PIXEL_PACK_BUFFER,At.byteLength,V.STREAM_READ),U.textures.length>1&&V.readBuffer(V.COLOR_ATTACHMENT0+Ft),V.readPixels(W,ot,lt,Z,Xt.convert(ne),Xt.convert(qt),0);const we=k!==null?kt.get(k).__webglFramebuffer:null;Ht.bindFramebuffer(V.FRAMEBUFFER,we);const Ke=V.fenceSync(V.SYNC_GPU_COMMANDS_COMPLETE,0);return V.flush(),await RM(V,Ke,4),V.bindBuffer(V.PIXEL_PACK_BUFFER,fe),V.getBufferSubData(V.PIXEL_PACK_BUFFER,0,At),V.deleteBuffer(fe),V.deleteSync(Ke),At}else throw new Error("THREE.WebGLRenderer.readRenderTargetPixelsAsync: requested read bounds are out of range.")},this.copyFramebufferToTexture=function(U,W=null,ot=0){const lt=Math.pow(2,-ot),Z=Math.floor(U.image.width*lt),At=Math.floor(U.image.height*lt),Nt=W!==null?W.x:0,Ft=W!==null?W.y:0;le.setTexture2D(U,0),V.copyTexSubImage2D(V.TEXTURE_2D,ot,0,0,Nt,Ft,Z,At),Ht.unbindTexture()};const pl=V.createFramebuffer(),ml=V.createFramebuffer();this.copyTextureToTexture=function(U,W,ot=null,lt=null,Z=0,At=null){At===null&&(Z!==0?(Br("WebGLRenderer: copyTextureToTexture function signature has changed to support src and dst mipmap levels."),At=Z,Z=0):At=0);let Nt,Ft,Ot,te,ne,qt,fe,we,Ke;const ze=U.isCompressedTexture?U.mipmaps[At]:U.image;if(ot!==null)Nt=ot.max.x-ot.min.x,Ft=ot.max.y-ot.min.y,Ot=ot.isBox3?ot.max.z-ot.min.z:1,te=ot.min.x,ne=ot.min.y,qt=ot.isBox3?ot.min.z:0;else{const Pn=Math.pow(2,-Z);Nt=Math.floor(ze.width*Pn),Ft=Math.floor(ze.height*Pn),U.isDataArrayTexture?Ot=ze.depth:U.isData3DTexture?Ot=Math.floor(ze.depth*Pn):Ot=1,te=0,ne=0,qt=0}lt!==null?(fe=lt.x,we=lt.y,Ke=lt.z):(fe=0,we=0,Ke=0);const he=Xt.convert(W.format),Jt=Xt.convert(W.type);let Ye;W.isData3DTexture?(le.setTexture3D(W,0),Ye=V.TEXTURE_3D):W.isDataArrayTexture||W.isCompressedArrayTexture?(le.setTexture2DArray(W,0),Ye=V.TEXTURE_2D_ARRAY):(le.setTexture2D(W,0),Ye=V.TEXTURE_2D),V.pixelStorei(V.UNPACK_FLIP_Y_WEBGL,W.flipY),V.pixelStorei(V.UNPACK_PREMULTIPLY_ALPHA_WEBGL,W.premultiplyAlpha),V.pixelStorei(V.UNPACK_ALIGNMENT,W.unpackAlignment);const _e=V.getParameter(V.UNPACK_ROW_LENGTH),On=V.getParameter(V.UNPACK_IMAGE_HEIGHT),Ri=V.getParameter(V.UNPACK_SKIP_PIXELS),Gn=V.getParameter(V.UNPACK_SKIP_ROWS),En=V.getParameter(V.UNPACK_SKIP_IMAGES);V.pixelStorei(V.UNPACK_ROW_LENGTH,ze.width),V.pixelStorei(V.UNPACK_IMAGE_HEIGHT,ze.height),V.pixelStorei(V.UNPACK_SKIP_PIXELS,te),V.pixelStorei(V.UNPACK_SKIP_ROWS,ne),V.pixelStorei(V.UNPACK_SKIP_IMAGES,qt);const ke=U.isDataArrayTexture||U.isData3DTexture,Vn=W.isDataArrayTexture||W.isData3DTexture;if(U.isDepthTexture){const Pn=kt.get(U),an=kt.get(W),Cn=kt.get(Pn.__renderTarget),Fs=kt.get(an.__renderTarget);Ht.bindFramebuffer(V.READ_FRAMEBUFFER,Cn.__webglFramebuffer),Ht.bindFramebuffer(V.DRAW_FRAMEBUFFER,Fs.__webglFramebuffer);for(let Zn=0;Zn<Ot;Zn++)ke&&(V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,kt.get(U).__webglTexture,Z,qt+Zn),V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,kt.get(W).__webglTexture,At,Ke+Zn)),V.blitFramebuffer(te,ne,Nt,Ft,fe,we,Nt,Ft,V.DEPTH_BUFFER_BIT,V.NEAREST);Ht.bindFramebuffer(V.READ_FRAMEBUFFER,null),Ht.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else if(Z!==0||U.isRenderTargetTexture||kt.has(U)){const Pn=kt.get(U),an=kt.get(W);Ht.bindFramebuffer(V.READ_FRAMEBUFFER,pl),Ht.bindFramebuffer(V.DRAW_FRAMEBUFFER,ml);for(let Cn=0;Cn<Ot;Cn++)ke?V.framebufferTextureLayer(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,Pn.__webglTexture,Z,qt+Cn):V.framebufferTexture2D(V.READ_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,Pn.__webglTexture,Z),Vn?V.framebufferTextureLayer(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,an.__webglTexture,At,Ke+Cn):V.framebufferTexture2D(V.DRAW_FRAMEBUFFER,V.COLOR_ATTACHMENT0,V.TEXTURE_2D,an.__webglTexture,At),Z!==0?V.blitFramebuffer(te,ne,Nt,Ft,fe,we,Nt,Ft,V.COLOR_BUFFER_BIT,V.NEAREST):Vn?V.copyTexSubImage3D(Ye,At,fe,we,Ke+Cn,te,ne,Nt,Ft):V.copyTexSubImage2D(Ye,At,fe,we,te,ne,Nt,Ft);Ht.bindFramebuffer(V.READ_FRAMEBUFFER,null),Ht.bindFramebuffer(V.DRAW_FRAMEBUFFER,null)}else Vn?U.isDataTexture||U.isData3DTexture?V.texSubImage3D(Ye,At,fe,we,Ke,Nt,Ft,Ot,he,Jt,ze.data):W.isCompressedArrayTexture?V.compressedTexSubImage3D(Ye,At,fe,we,Ke,Nt,Ft,Ot,he,ze.data):V.texSubImage3D(Ye,At,fe,we,Ke,Nt,Ft,Ot,he,Jt,ze):U.isDataTexture?V.texSubImage2D(V.TEXTURE_2D,At,fe,we,Nt,Ft,he,Jt,ze.data):U.isCompressedTexture?V.compressedTexSubImage2D(V.TEXTURE_2D,At,fe,we,ze.width,ze.height,he,ze.data):V.texSubImage2D(V.TEXTURE_2D,At,fe,we,Nt,Ft,he,Jt,ze);V.pixelStorei(V.UNPACK_ROW_LENGTH,_e),V.pixelStorei(V.UNPACK_IMAGE_HEIGHT,On),V.pixelStorei(V.UNPACK_SKIP_PIXELS,Ri),V.pixelStorei(V.UNPACK_SKIP_ROWS,Gn),V.pixelStorei(V.UNPACK_SKIP_IMAGES,En),At===0&&W.generateMipmaps&&V.generateMipmap(Ye),Ht.unbindTexture()},this.copyTextureToTexture3D=function(U,W,ot=null,lt=null,Z=0){return Br('WebGLRenderer: copyTextureToTexture3D function has been deprecated. Use "copyTextureToTexture" instead.'),this.copyTextureToTexture(U,W,ot,lt,Z)},this.initRenderTarget=function(U){kt.get(U).__webglFramebuffer===void 0&&le.setupRenderTarget(U)},this.initTexture=function(U){U.isCubeTexture?le.setTextureCube(U,0):U.isData3DTexture?le.setTexture3D(U,0):U.isDataArrayTexture||U.isCompressedArrayTexture?le.setTexture2DArray(U,0):le.setTexture2D(U,0),Ht.unbindTexture()},this.resetState=function(){F=0,I=0,k=null,Ht.reset(),Ut.reset()},typeof __THREE_DEVTOOLS__<"u"&&__THREE_DEVTOOLS__.dispatchEvent(new CustomEvent("observe",{detail:this}))}get coordinateSystem(){return Zi}get outputColorSpace(){return this._outputColorSpace}set outputColorSpace(t){this._outputColorSpace=t;const n=this.getContext();n.drawingBufferColorSpace=De._getDrawingBufferColorSpace(t),n.unpackColorSpace=De._getUnpackColorSpace()}}function WA(r,t=!1){const n=r[0].index!==null,a=new Set(Object.keys(r[0].attributes)),o=new Set(Object.keys(r[0].morphAttributes)),c={},u={},h=r[0].morphTargetsRelative,m=new Ii;let p=0;for(let g=0;g<r.length;++g){const v=r[g];let _=0;if(n!==(v.index!==null))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+g+". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them."),null;for(const y in v.attributes){if(!a.has(y))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+g+'. All geometries must have compatible attributes; make sure "'+y+'" attribute exists among all geometries, or in none of them.'),null;c[y]===void 0&&(c[y]=[]),c[y].push(v.attributes[y]),_++}if(_!==a.size)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+g+". Make sure all geometries have the same number of attributes."),null;if(h!==v.morphTargetsRelative)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+g+". .morphTargetsRelative must be consistent throughout all geometries."),null;for(const y in v.morphAttributes){if(!o.has(y))return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+g+".  .morphAttributes must be consistent throughout all geometries."),null;u[y]===void 0&&(u[y]=[]),u[y].push(v.morphAttributes[y])}if(t){let y;if(n)y=v.index.count;else if(v.attributes.position!==void 0)y=v.attributes.position.count;else return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index "+g+". The geometry must have either an index or a position attribute"),null;m.addGroup(p,y,g),p+=y}}if(n){let g=0;const v=[];for(let _=0;_<r.length;++_){const y=r[_].index;for(let b=0;b<y.count;++b)v.push(y.getX(b)+g);g+=r[_].attributes.position.count}m.setIndex(v)}for(const g in c){const v=v_(c[g]);if(!v)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+g+" attribute."),null;m.setAttribute(g,v)}for(const g in u){const v=u[g][0].length;if(v===0)break;m.morphAttributes=m.morphAttributes||{},m.morphAttributes[g]=[];for(let _=0;_<v;++_){const y=[];for(let A=0;A<u[g].length;++A)y.push(u[g][A][_]);const b=v_(y);if(!b)return console.error("THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the "+g+" morphAttribute."),null;m.morphAttributes[g].push(b)}}return m}function v_(r){let t,n,a,o=-1,c=0;for(let p=0;p<r.length;++p){const g=r[p];if(t===void 0&&(t=g.array.constructor),t!==g.array.constructor)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes."),null;if(n===void 0&&(n=g.itemSize),n!==g.itemSize)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes."),null;if(a===void 0&&(a=g.normalized),a!==g.normalized)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes."),null;if(o===-1&&(o=g.gpuType),o!==g.gpuType)return console.error("THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes."),null;c+=g.count*n}const u=new t(c),h=new mi(u,n,a);let m=0;for(let p=0;p<r.length;++p){const g=r[p];if(g.isInterleavedBufferAttribute){const v=m/n;for(let _=0,y=g.count;_<y;_++)for(let b=0;b<n;b++){const A=g.getComponent(_,b);h.setComponent(_+v,b,A)}}else u.set(g.array,m);m+=g.count*n}return o!==void 0&&(h.gpuType=o),h}const pn=13884896,s1=15921118,qn=5399671,di=3029326,Je=1383467,wn=16744732,hi=16757812,jr=3801077,rl=10970623,Or=6497900,Pr=16738754;function bp(r){return()=>((r=Math.imul(1664525,r)+1013904223|0)>>>0)/4294967296}const Qd=new Sp({vertexColors:!0,flatShading:!0,side:Oi}),Jh=new Map,Jo=(r,t)=>{if(!Jh.has(r)){let n=t();n.index&&(n=n.toNonIndexed()),n.deleteAttribute("uv"),Jh.set(r,n)}return Jh.get(r).clone()};class Tp{parts=[];put(t,n,a,o,c,u=0,h=0,m=0,p=1){t.rotateX(h),t.rotateZ(m),t.rotateY(u),t.translate(a,o,c);const g=t.getAttribute("position").count,v=new Te(n).multiplyScalar(p),_=new Float32Array(g*3);for(let y=0;y<g;y++)v.toArray(_,y*3);t.setAttribute("color",new mi(_,3)),this.parts.push(t)}box(t,n,a,o,c,u,h,m=0,p=0,g=0,v=1){this.put(Jo("box",()=>new qr).scale(c,u,h),t,n,a,o,m,p,g,v)}cyl(t,n,a,o,c,u,h=8,m=1,p=0,g=0,v=0,_=1){this.put(Jo(h+":"+m,()=>new vp(m,1,1,h)).scale(c,u,c),t,n,a,o,p,g,v,_)}gem(t,n,a,o,c,u,h,m=0,p=0,g=0,v=1){this.put(Jo("gem",()=>new xp).scale(c,u,h),t,n,a,o,m,p,g,v)}stone(t,n,a,o,c,u,h,m=0,p=0,g=0,v=1){this.put(Jo("rock",()=>new _p).scale(c,u,h),t,n,a,o,m,p,g,v)}ring(t,n,a,o,c,u,h=1){this.put(Jo("ring"+u/c,()=>new yp(1,u/c,5,24)).scale(c,c,c),t,n,a,o,0,Math.PI/2,0,h)}radial(t,n,a=0){for(let o=0;o<t;o++){const c=o*Math.PI*2/t+a;n(c,Math.sin(c),Math.cos(c))}}finish(){const t=WA(this.parts);return this.parts=[],t.computeBoundingSphere(),t}}const $h=new Map;function td(r,t){const n=100*r+t;if(!$h.has(n)){const a=new Tp;r<0?qA(a,t):t===5?YA(a,r):r?QA(a,t):t<6?ZA(a,t):KA(a,t),$h.set(n,a.finish())}return $h.get(n)}function qA(r,t){if(t===0||t===4){const n=bp(45+t);r.stone(3491929,0,.17,0,1.32,.45,1.15);for(let a=0;a<11;a++){const o=a*2.4,c=a?.38+n()*.68:0,u=(a?.5+n()*1.65:2.94)*(t===4?1.45:1),h=.18+u*.104,m=a?.22+n()*.56:.09,p=Math.sin(o),g=Math.cos(o),v=(_,y,b,A,S,x)=>{const M=c+Math.sin(m)*b;r.cyl(_,p*M,Math.cos(m)*b,g*M,A,y,5,S,o,m,0,x)};v(t?7360939:32405,u*.5,u*.25,h,.92,1.05),v(t?11959021:a%2?782566:49102,u*.38,u*.68,h*.92,.86,1.24),v(t?16755951:a%3?7536630:1900543,u*.27,u*.998,h*.8,0,1.55)}}else if(t===1)r.cyl(Je,0,.08,0,1.47,.13,10),r.cyl(Or,0,.15,0,1.15,.12,10),r.ring(rl,0,.24,0,.95,.085,2.4),r.radial(9,(n,a,o)=>{r.stone(5587312,a*1.28,.28,o*1.28,.46,.42,.37,n),r.gem(13924351,a*.74,.42,o*.74,.17,.58,.18,n,.33,0,2)}),r.gem(16762623,0,.46,0,.4,.8,.4,0,0,0,2);else if(t===2)r.cyl(qn,0,.3,0,1.7,.6,6,.75),r.cyl(di,0,1.65,0,.78,2.5,6,.6),r.radial(3,(n,a,o)=>{r.gem(pn,a*.88,2,o*.88,.44,2,.34,n,.17),r.box(hi,a*.58,2,o*.58,.14,2,.14,n,0,0,2)}),r.gem(hi,0,3.75,0,.68,1.2,.68,0,0,0,1.8);else{r.box(hi,0,.48,0,1.4,.9,1.25);for(const n of[-1,1])r.box(Je,.44*n,.5,0,.19,1,1.3);r.box(s1,0,1,0,.4,.06,.85)}}function YA(r,t){r.cyl(Je,0,.35,0,1.45,.7),r.cyl(rl,0,1.4,0,.88,1.8,10,.68,0,0,0,1.8),r.radial(4,(n,a,o)=>{r.box(t?Or:pn,a,1.03,o,.56,1.88,.46,n,-.19),r.box(t?Pr:wn,a*1.25,.83,o*1.25,.3,1.45,.22,n,-.19)}),r.cyl(di,0,2.25,0,1,.32),r.ring(Pr,0,2.45,0,.62,.09,2),r.gem(rl,0,2.75,0,.31,.72,.31,0,0,0,2)}function ZA(r,t){const n=[3.1,1.4,2.15,1.8,1.35][t];if(r.cyl(Je,0,.22,0,n,.44,8,.94,Math.PI/8),r.cyl(qn,0,.52,0,n*.9,.27,8,.93,Math.PI/8),t===0){r.cyl(di,0,1.18,0,2.38,1.3,8,.94,Math.PI/8),r.cyl(wn,0,1.8,0,2.25,.22,8,1,Math.PI/8),r.cyl(pn,0,2.06,0,2.31,.43,8,.86,Math.PI/8),r.cyl(Je,0,2.32,0,1.75,.2,12),r.ring(hi,0,2.45,0,1.38,.066,2),r.cyl(qn,0,2.48,0,1.18,.25,8,.8),r.cyl(wn,0,2.65,0,.96,.19,8),r.cyl(Je,0,2.81,0,.79,.18),r.ring(16764513,0,2.94,0,.64,.09,2.8),r.gem(wn,0,3.98,0,.96,1.39,.96,.22,0,0,1.55),r.gem(16769153,0,4.12,0,.69,1.28,.69,.96,0,0,2.7),r.radial(4,(a,o,c)=>{r.box(Je,o*2.55,.67,c*2.55,1.49,.85,1.8,a),r.box(qn,o*2.98,.98,c*2.98,1.18,.42,.82,a,.22),r.box(pn,o*2.5,1.36,c*2.5,1.58,.79,1.22,a,.15),r.box(wn,o*2.51,1.79,c*2.51,.5,.16,1.25,a,.15),r.box(Je,o*3.16,1.37,c*3.16,1.32,.19,.11,a),r.box(16769169,o*3.24,1.4,c*3.24,.82,.09,.07,a,0,0,3);for(let u=0;u<3;u++)r.box(Je,o*(1.61+u*.13),2.31,c*(1.61+u*.13),.74,.06,.075,a)}),r.radial(4,(a,o,c)=>{r.box(di,o*2.28,1.38,c*2.28,1.15,1.85,1.26,a,-.26),r.box(pn,o*2.47,1.49,c*2.47,1.03,2.22,.85,a,-.26),r.box(wn,o*2.6,1.74,c*2.6,1.08,.44,.95,a,-.26),r.box(qn,o*2.19,2.74,c*2.19,.66,.33,.62,a),r.box(hi,o*2.19,2.96,c*2.19,.48,.13,.46,a,0,0,1.8),r.box(pn,o*1.31,3.1,c*1.31,.48,1.41,.48,a,.17),r.box(wn,o*1.46,3.88,c*1.46,.5,.35,.51,a)},Math.PI/4);for(const a of[-1,1])r.cyl(di,1.54*a,3.61,-1.78,.063,2.2),r.cyl(hi,1.54*a,4.81,-1.78,.085,.19,6,1,0,0,0,2)}else if(t===2){r.box(Je,0,1.12,0,4,1.5,3.7),r.box(qn,0,1.68,-.38,3.94,1.3,2.9);for(const a of[-1,1]){r.box(pn,a*1.52,1.5,.1,1.1,2.1,3.75),r.box(wn,a*1.52,2.59,.6,1.12,.16,1.34),r.box(Je,a*1.52,2.6,-.89,.75,.13,1);for(let o=0;o<4;o++)r.box(qn,a*1.52,2.69,-1.25+o*.24,.76,.06,.1);r.box(hi,a*1.52,1.69,2,.6,.22,.08,0,0,0,2)}r.box(wn,0,2.14,1.5,2,.53,.95),r.box(Je,0,1.1,1.88,1.9,1.6,.12);for(let a=0;a<4;a++)r.box(qn,0,.13+a*.1,2.87-.28*a,1.76,.12,.32);r.box(hi,0,1.75,1.98,1.7,.11,.1,0,0,0,2),r.cyl(pn,0,2.44,-.55,.82,.33,6),r.cyl(Je,0,2.64,-.55,.6,.16,6)}else if(t===4){r.cyl(pn,0,1,0,1.08,1.5,8,.65),r.cyl(wn,0,1.68,0,.92,.24),r.box(di,0,2,0,1.48,.78,1.45),r.box(pn,0,2.5,0,1.6,.38,1.34);for(const a of[-1,1])r.box(qn,.49*a,2,.94,.42,.48,1.95),r.box(Je,.49*a,2,1.88,.53,.55,.47),r.box(hi,.49*a,2,2.13,.29,.32,.05,0,0,0,2)}else r.cyl(di,0,1.47,0,n*.69,2.1,6,.77),r.cyl(t===3?jr:hi,0,2.8,0,.47,1.65,6,.63,0,0,0,2),r.radial(t===3?5:3,(a,o,c)=>{r.box(pn,o*n*.63,1.49,c*n*.63,.69,2.34,.61,a,-.16),r.box(wn,o*n*.54,2.57,c*n*.54,.73,.53,.63,a,-.16),r.box(Je,o*n*.83,.78,c*n*.83,.83,.75,.65,a)}),t===3?(r.ring(pn,0,3,0,1.26,.17),r.ring(jr,0,3.32,0,1.16,.07,1.6)):r.cyl(pn,0,3.65,0,.46,.33,6,.7)}function KA(r,t){const n=t===6?.82:t===7?.93:t===12?1.4:t===11?1.22:1,a=t===8||t===9||t===12,o=t===6||t===11?wn:pn;for(const u of[-1,1])if(a)r.box(Je,.33*u,.45,0,.29,.81,.39,0,-.25),r.box(qn,.36*u,.48,.16,.37,.5,.42,0,.2),r.box(pn,.37*u,.49,.38,.3,.31,.08),r.box(di,.36*u,.14,.03,.46,.24,.72),r.box(wn,.36*u,.21,.34,.43,.14,.17);else{for(const h of[-1,1])r.cyl(Je,.53*u,.32,.49*h,.33,.33,10,1,0,0,1.57),r.cyl(qn,.72*u,.32,.49*h,.19,.08,8,1,0,0,1.57);r.box(o,.54*u,.63,0,.41,.25,1.45),r.box(Je,.54*u,.75,-.24,.29,.06,.37)}const c=a?1.18:.72;r.box(di,0,c-.19,0,1,.58,1.34),r.box(o,0,c+.14,-.09,.95,.39,1.23,0,.06),r.box(Je,0,c+.05,.53,.76,.34,.27,0,.28),r.box(16767616,0,c+.05,.69,.53,.11,.07,0,0,0,2.7),r.box(t===6?pn:wn,-.17,c+.38,-.08,.21,.07,1.1,0,.06);for(let u=0;u<3;u++)r.box(qn,.19,c+.38,-.44+u*.14,.22,.07,.064);if(t===6){for(const u of[-1,1])r.box(di,.42*u,.46,.93,.19,.26,.88),r.box(pn,.43*u,.52,1.32,.26,.33,.19);r.cyl(qn,.36,1.19,-.5,.046,.7),r.gem(hi,.36,1.59,-.5,.11,.13,.11)}else if(t===7)r.box(wn,0,.65,.97,.73,.37,.82,0,.27),r.cyl(di,0,1.27,-.37,.06,.59),r.box(pn,0,1.57,-.37,.65,.17,.25);else if(t===10){for(const u of[-1,1])r.box(jr,0,c+.39,0,u<0?.62:.21,.09,u<0?.21:.72,0,0,0,1.8);r.ring(pn,0,1.47,0,.49,.07)}else if(t===11)r.cyl(di,0,1.46,.25,.35,1.68,8,1,0,.62),r.cyl(wn,0,2.08,.7,.44,.31,8,1,0,.62),r.cyl(Je,0,2.21,.8,.32,.19,8,1,0,.62);else for(const u of[-1,1]){if(r.box(qn,.66*u,c,.32,.4,.5,1.26),r.box(pn,.66*u,c+.29,-.07,.55,.37,.88),r.box(wn,.66*u,c+.48,.06,.55,.09,.24),u===1||t!==9){const h=t===9?2.2:1.18;r.box(Je,.66*u,c,.44+h/2,.25,.25,h),r.box(t===9?jr:hi,.66*u,c,.46+h,.2,.19,.06,0,0,0,2)}t===12&&r.box(wn,.94*u,c,0,.16,.92,1.25)}for(const u of r.parts)u.scale(n,n,n)}function QA(r,t){const n=t>=6,a=n?[.61,.75,.62,.75,.78,.99,1.02,1.2][t-6]:[3.2,1.5,2.2,1.95,1.45][t],o=n?a*.95:a*.56,c=9593023,u=14856959;if(n){for(const h of[-1,1]){for(let m=-1;m<=1;m++)r.gem(Or,h*.75*a,o*.52,m*a*.65,.18*a,o*.83,a*.26,0,.26,h*.5),r.gem(c,h*.55*a,o*.96,m*a*.59,.34*a,o*.44,a*.54,0,-.36,h*.33);(t===7||t===10)&&r.gem(Pr,a*h,o*1.43,0,.92*a,.12*a,.81*a,.35*h,0,h*.39,1.48),(t===8||t>=11)&&r.gem(u,h*a*.55,o*1.6,.72*a,.15*a,o,.18*a,0,.68,h*.44)}r.stone(t===12?4534126:c,0,o,0,a*.71,o*(t>=12?1.11:.65),1.19*a),r.gem(Pr,0,o*1.45,0,a*.32,a*.52,a,0,0,0,1.85),r.gem(u,0,o,.89*a,a*.55,o*.54,.66*a),(t===9||t===11||t===13)&&(r.stone(Or,0,o*1.68,-.57*a,a*.57,o*.76,a*.6),r.stone(rl,0,o*2,-.59*a,a*.45,a*.52,a*.45,0,0,0,2))}else{r.stone(Or,0,o*.42,0,a,o*.84,a),r.radial(9,(m,p,g)=>{r.gem(4204880,p*a*.75,o*.4,g*a*.75,.19*a,o*.46,a*.52,m,.32)}),r.radial(t===2?5:7,(m,p,g)=>{r.stone(Or,p*a*.63,o,g*a*.63,.35*a,o,.32*a,m,-.26),r.gem(c,p*a*.72,o*1.5,g*a*.72,a*.34,o*1.06,a*.31,m,-.23),r.gem(Pr,p*a*.86,o*1.65,g*a*.86,a*.095,o*.72,a*.14,m,-.27,0,1.5),r.gem(u,p*a*.61,o*2.36,g*a*.61,a*.12,o*.5,a*.12,m,-.23)});const h=t===3||t===1||t===4;r.stone(rl,0,o*1.56,0,.55*a,o*1.46,.55*a,0,0,0,1.35),r.gem(Pr,0,o*2.8,0,a*.45,o*(h?2.2:1.35),a*.45,0,0,0,2),(!t||t===3)&&r.ring(u,0,o*2.83,0,a*.56,.085,1.6),t===4&&r.radial(3,(m,p,g)=>r.gem(s1,p*.5,o*3,g*.5,.15,1.85,.15,m,.71)),t===2&&r.stone(Je,0,.65,1.56,.98,.89,.79)}}function JA(){const r=document.createElement("canvas");r.width=r.height=3072;const t=r.getContext("2d"),n=bp(987);t.scale(24,24),t.fillStyle="#646271",t.fillRect(0,0,128,128);function a(u,h,m,p){const g=t.createRadialGradient(u,h,0,u,h,m);g.addColorStop(0,p),g.addColorStop(1,"transparent"),t.fillStyle=g,t.fillRect(u-m,h-m,m*2,m*2)}for(let u=0;u<980;u++)a(n()*128,n()*128,1+n()*9,["#41486350","#aca09b49","#30374f47","#cbada037"][u%4]);for(let u=0;u<8900;u++){const h=n()*128,m=n()*128,p=.07+n()**4*2.5;t.fillStyle=u%2?"#dfcad70b":"#161c3110",t.beginPath();for(let g=0;g<6;g++){const v=g*1.047;t.lineTo(h+Math.sin(v)*p*(.5+n()),m+Math.cos(v)*p*(.6+n()*.45))}t.closePath(),t.fill(),u%6===0&&(t.lineWidth=.025,t.strokeStyle="#27294649",t.stroke())}for(let u=0;u<190;u++){let h=n()*128,m=n()*128;const p=n()*6.28;t.beginPath(),t.moveTo(h,m);for(let g=0;g<13;g++)h+=Math.sin(p)+n()-.5,m+=Math.cos(p)+n()-.5,t.lineTo(h,m);t.lineWidth=.054,t.strokeStyle="#302c4277",t.stroke(),t.translate(0,.06),t.strokeStyle="#dbcace42",t.stroke(),t.translate(0,-.06)}for(const{x:u,z:h}of Yn){a(u,h,12,"#cda77952"),a(u,h,5,"#211b2bde"),t.save(),t.translate(u,h);for(let m=0;m<4;m++){t.rotate(Math.PI/2);for(const p of[-1,1])for(let g=0;g<75;g++)t.fillStyle="rgba(43,37,47,"+n()*.23+")",t.fillRect(p*1.04-.22,4+g*.18,.44,.11);t.strokeStyle="#edc78680",t.lineWidth=.07,t.beginPath(),t.arc(0,0,4.65,.23,1.34),t.stroke();for(let p=0;p<4;p++)t.rotate(.034),t.fillStyle="#ffc354ae",t.fillRect(-.03,4.38,.076,.48);t.rotate(-.136),t.fillStyle="#c9c0b086",t.fillRect(-.48,3.87,.96,.085)}t.restore()}for(const[u,h,m,p]of ru)t.save(),t.translate(u,h),t.scale(m,p),a(0,0,1.8,"#16172bfa"),a(0,0,1.35,"#101327f9"),t.restore();for(let u=0;u<52e3;u++)t.fillStyle=u%3?"#201f3280":"#eee3cb64",t.fillRect(n()*128,n()*128,.032+n()*.079,.045);const o=t.getImageData(0,0,3072,3072);for(let u=0;u<o.data.length;u+=4){const h=(n()-.5)*15;o.data[u]+=h,o.data[u+1]+=h,o.data[u+2]+=h}t.putImageData(o,0,0);const c=new K_(r);return c.colorSpace=ei,c.anisotropy=4,c}function $A(r){const t=bp(27),n=[3421252,5261656,3684169,5657958,4671577,3357007],a=()=>n[Math.floor(t()*n.length)],o=new Os(128,128,128,128);o.rotateX(-Math.PI/2),o.translate(64,0,64);const c=[];for(let _=0;_<128;_++)for(let y=0;y<128;y++){if(ld(y+.5,_+.5))continue;const b=y+_*129;c.push(b,b+129,b+1,b+1,b+129,b+130)}o.setIndex(c);const u=new yn(o,new Sp({map:JA()}));u.receiveShadow=!0,r.add(u);const h=new yn(new Os(600,600),new sl({color:1450295}));h.rotation.x=-Math.PI/2,h.position.set(64,-4,64),r.add(h);const m=new Map;function p(_,y){const b=Math.floor(_/16)+16*Math.floor(y/16);return m.has(b)||m.set(b,new Tp),m.get(b)}function g(_,y,b,A,S){const x=p(_,y);x.stone(a(),_,A*.21,y,b,A*.83,S,t()*.47,t()*.26,t()*.42),t()<.25&&x.stone(8550018,_,A*.79,y,b*.61,A*.18,S*.7,t()*.24,0,.17)}function v(_,y,b){const A=p(_,y);for(let S=0;S<7;S++)A.gem([14054200,16558667,11031094,9652036][S%4],_+(t()-.5)*b,.21*b,y+(t()-.5)*b,.115*b,(.16+t()*.42)*b,.16*b,t()*6,t()*1.2)}for(const[_,y,b,A]of ru){for(let S=0;S<b*A*1.2;S++){const x=t()*6.28,M=Math.sqrt(t()),D=.63+t()*1.24,T=_+Math.sin(x)*b*M,L=y+Math.cos(x)*A*M;g(T,L,D,1.14+t()*2.2+(1-M)*2,D*.86)}for(let S=0;S<(b+A)*6;S++){const x=t()*6.28,M=1+t()*.55,D=.06+t()**3*.65,T=_+Math.sin(x)*(b*M+.6),L=y+Math.cos(x)*(A*M+.6);S%5?g(T,L,D,D*.68,D*.8):v(T,L,.5+t()*.95)}}for(let _=0;_<730;_++){const y=t()*128,b=t()*128;if(R_(y,b)||ld(y,b)||Yn.some(S=>Math.hypot(y-S.x,b-S.z)<6))continue;const A=p(y,b);for(let S=0;S<7;S++){const x=.055+t()**4*.24;A.stone(a(),y+t()*2,x*.21,b+t(),x,x*.69,x*.79,t()*5)}_%6===0&&v(y,b,.6+t()*.76)}for(let _=0;_<128;_++)for(const y of[-1,1]){const b=64+y*(5.5+Math.sin(_*.55)*.8);for(let A=0;A<2;A++)od.some(S=>Math.abs(S-_)<6)||(p(b,_).cyl(a(),b,-2.35,_+A*.5,1.07,5+t(),6,.83,0,0,-y*.13),t()<.4&&p(b,_).gem(2020055,b-y*1.1,-.67,_,.47,1.95,.4,0,0,y*.51,1.32));for(const A of[0,128])g(A,_,1.88,2+t()*3,1.32),g(_,A,1.48,2+t()*3,1.99)}for(const _ of od){const y=p(64,_);y.box(Je,64,-.24,_,14,.6,11.1);for(let b=0;b<14;b++)y.box(b%2?qn:di,57.5+b,.06,_,.96,.09,10.52);for(const b of[-1,1]){y.box(hi,64,.14,_+4.65*b,14,.06,.13);for(let A=0;A<8;A++)y.box(Je,57+A*2,.28,_+5.45*b,1.9,.61,.47),y.box(jr,57+A*2,.6,_+5.45*b,.48,.05,.21,0,0,0,1.85)}}for(const _ of m.values()){const y=new yn(_.finish(),Qd);y.castShadow=y.receiveShadow=!0,r.add(y)}}const jc=["#ffb540","#d18aff","#4af4ea","#ff6175"],Nr=new tt,__=new lE,tR=new Ka(new tt(0,1,0),0);class eR{constructor(t,n){this.overlay=n,this.gl=new jA({canvas:t,antialias:!0,alpha:!0,powerPreference:"high-performance"}),this.ctx=n.getContext("2d"),this.gl.shadowMap.enabled=!0,this.gl.shadowMap.type=C_,this.scene.background=new Te(1054247),this.scene.add(new Hv(14149631,9862052,1.58),this.sun,this.sun.target),this.sun.castShadow=!0,this.sun.shadow.mapSize.set(2048,2048),Object.assign(this.sun.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:150}),this.sun.shadow.camera.updateProjectionMatrix(),this.sun.shadow.normalBias=.038,this.sun.shadow.bias=-22e-5,this.fog.magFilter=this.fog.minFilter=zi,$A(this.scene),this.scene.traverse(h=>{h instanceof yn&&(h.material.onBeforeCompile=m=>{m.uniforms.sight={value:this.fog},m.vertexShader=`varying vec2 coord;
`+m.vertexShader.replace("#include <project_vertex>",`#include <project_vertex>
coord=(modelMatrix*vec4(transformed,1.)).xz/128.;`),m.fragmentShader=`uniform sampler2D sight;varying vec2 coord;
`+m.fragmentShader.replace("#include <opaque_fragment>",`
 float lightness=texture2D(sight,coord).r;
 float edge=smoothstep(0.,.06,min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y)));
 vec3 haze=vec3(.007,.012,.031);
 outgoingLight=mix(haze,outgoingLight,.075+lightness*.925);
 outgoingLight=mix(haze,outgoingLight,edge);
 #include <opaque_fragment>`)})});const a=document.createElement("canvas");a.width=a.height=96;const o=a.getContext("2d"),c=o.createRadialGradient(48,48,1,48,48,48);c.addColorStop(0,"#000010ff"),c.addColorStop(.46,"#030418bd"),c.addColorStop(1,"#06082200"),o.fillStyle=c,o.fillRect(0,0,96,96),this.blob=new sl({map:new K_(a),transparent:!0,depthWrite:!1});const u=new Tp;u.gem(jr,0,0,0,.36,.54,.36,0,0,0,2.2),this.cargo=new $M(u.finish(),Qd,256),this.cargo.frustumCulled=!1,this.scene.add(this.cargo,this.preview),this.resize()}gl;scene=new zv;cam=new bi(44,1,.3,300);sun=new Vv(16770248,2.66);x=24.6;z=103;zoom=25;height=25;w=0;h=0;scale=1;shadows=!0;ctx;fog=new Z_(new Uint8Array(16384),128,128,lu);meshes=new Map;shades=new Map;blob;disc=new Os(1,1);cargo;preview=new yn(void 0,new sl({transparent:!0,opacity:.52}));portraits=new Map;lastFog=-1;clear(){for(const t of this.meshes.values())this.scene.remove(t);for(const t of this.shades.values())this.scene.remove(t);this.meshes.clear(),this.shades.clear(),this.lastFog=-1}resize(){this.w=innerWidth,this.h=innerHeight,this.cam.aspect=this.w/this.h,this.cam.updateProjectionMatrix(),this.gl.setPixelRatio(Math.min(1.5,devicePixelRatio)*this.scale),this.gl.setSize(this.w,this.h,!1);const t=Math.min(2,devicePixelRatio);this.overlay.width=this.w*t,this.overlay.height=this.h*t,this.ctx.setTransform(t,0,0,t,0,0)}portrait(t,n){const a=t*100+n;if(this.portraits.has(a))return this.portraits.get(a);const o=new zv,c=td(t,n),u=c.boundingSphere.center,h=c.boundingSphere.radius,m=new yn(c,new Sp({vertexColors:!0,flatShading:!0,side:Oi}));o.add(m);const p=new Vv(16773851,3);p.position.set(3,7,3),o.add(p,new Hv(13493247,10718123,1.9));const g=new Mp(-h,h,h,-h,.1,100);g.position.set(5,4,7).add(u),g.lookAt(u);const v=new ns(256,256,{samples:4});v.texture.colorSpace=ei,this.gl.setRenderTarget(v),this.gl.render(o,g);const _=new Uint8Array(256*256*4);this.gl.readRenderTargetPixels(v,0,0,256,256,_),this.gl.setRenderTarget(null);const y=document.createElement("canvas");y.width=y.height=256;const b=y.getContext("2d"),A=b.createImageData(256,256);for(let x=0;x<256;x++)A.data.set(_.subarray(x*1024,(x+1)*1024),(255-x)*1024);b.putImageData(A,0,0),v.dispose(),m.material.dispose();const S=y.toDataURL();return this.portraits.set(a,S),S}project(t,n=0){return Nr.set(t.x,n,t.z).project(this.cam),jt((Nr.x+1)*.5*this.w,(1-Nr.y)*.5*this.h)}ground(t,n){return __.setFromCamera(new Se(t/this.w*2-1,1-n/this.h*2),this.cam),__.ray.intersectPlane(tR,Nr),jt(xn(Nr.x),xn(Nr.z))}pick(t,n){let a=1/0,o;for(const c of t.entities)if(t.visible(c)){const u=this.project(c,c.unit?.75:c.r*.6),h=this.project(jt(c.x+c.r,c.z)),m=Ze(u,n)/Math.max(13,Math.abs(h.x-u.x)*1.24);m<1.08&&m<a&&(o=c,a=m)}return o}position(t){this.x=xn(this.x,5,123),this.z=xn(this.z,5,123),this.height+=(this.zoom-this.height)*(1-Math.exp(-t*11)),this.cam.position.set(this.x,this.height,this.z+this.height/Math.tan(55*Math.PI/180)),this.cam.lookAt(this.x,0,this.z),this.cam.updateMatrixWorld(),this.sun.position.set(this.x-28,51,this.z+25),this.sun.target.position.set(this.x,0,this.z)}render(t,n,a,o,c,u,h,m,p=!1){const g=t.tick+n,v=this.ctx;if(this.lastFog!==Math.floor(t.tick/5)){this.lastFog=Math.floor(t.tick/5);const M=this.fog.image.data;for(let D=0;D<M.length;D++)M[D]=t.fog[0][D]===2?255:t.fog[0][D]===1?70:4;this.fog.needsUpdate=!0}v.clearRect(0,0,this.w,this.h),this.sun.castShadow=this.shadows;for(const[M,D]of this.meshes)D.visible=!1,this.shades.get(M).visible=!1,!t.ids.has(M)&&!t.memory[0].has(M)&&(this.scene.remove(D,this.shades.get(M)),this.meshes.delete(M),this.shades.delete(M));const _=[];this.cargo.count=0;for(const M of[...t.entities,...Array.from(t.memory[0].values()).filter(D=>!t.see(0,D))]){if(M.side===1&&!t.see(0,M)&&t.memory[0].get(M.id)!==M||M.side===-1&&M.k===1&&t.entities.some(B=>B.side>=0&&B.k===5&&Ze(B,M)<1&&t.visible(B))||Math.abs(M.x-this.x)>this.height*2||Math.abs(M.z-this.z)>this.height*1.6)continue;let T=this.meshes.get(M.id);if(!T){T=new yn(td(M.f,M.k),Qd),T.castShadow=!0,T.receiveShadow=!0,this.meshes.set(M.id,T);const B=new yn(this.disc,this.blob);B.rotation.x=-Math.PI/2,this.shades.set(M.id,B),this.scene.add(T,B)}T.visible=!0;const L=M.old.x+(M.x-M.old.x)*n,F=M.old.z+(M.z-M.old.z)*n,I=M.hover?.98+Math.sin(a*3)*.12:M.unit&&M.moving?.055*(1+Math.sin(g*.78)):0;T.position.set(L,I,F),T.scale.y=.15+.85*M.built;const k=M.unit?M.angle:M.side<0?M.id*1.87:M.f?.3:M.k===0?-.35:-.17;M.unit?T.rotation.y+=Math.atan2(Math.sin(k-T.rotation.y),Math.cos(k-T.rotation.y))*.38:T.rotation.y=k,T.rotation.x=M.unit&&t.tick-M.lastShot<4?-.12:0,T.rotation.z=M.unit&&M.moving?.05*Math.sin(g*.7):0,M.cargo&&this.cargo.setMatrixAt(this.cargo.count++,new qe().makeTranslation(L,1.38,F));const C=this.shades.get(M.id);C.visible=t.see(0,M),C.scale.setScalar(M.r*3.8),C.position.set(L,.035,F);const N=this.project(M);N.x>-120&&N.x<this.w+120&&N.z>-90&&N.z<this.h+180&&_.push(M)}this.cargo.instanceMatrix.needsUpdate=!0,this.preview.visible=u>=0,u>=0&&(this.preview.geometry=td(t.human,u),this.preview.position.set(h.x,.05,h.z),this.preview.material.color.set(t.site(0,u,h)?"#ff4359":"#73ffbf")),this.gl.render(this.scene,this.cam);const y=(M,D,T,L=1,F=!1,I=!1)=>{v.strokeStyle=T,v.lineWidth=L,F&&v.setLineDash([6,6]),v.beginPath();for(let k=0;k<=64;k++){const C=k*.098175,N=this.project(jt(M.x+Math.sin(C)*D,M.z+Math.cos(C)*D),.09);I&&k>23&&k<=41?v.moveTo(N.x,N.z):v.lineTo(N.x,N.z)}v.stroke(),v.setLineDash([])},b=(M,D,T,L,F,I=2)=>{const k=this.project(M,T),C=this.project(D,L);v.beginPath(),v.moveTo(k.x,k.z),v.lineTo(C.x,C.z),v.strokeStyle=F,v.lineWidth=I,v.stroke()};function A(M,D,T){const L=v.createRadialGradient(M.x,M.z,0,M.x,M.z,D);L.addColorStop(0,T+"cf"),L.addColorStop(.3,T+"6b"),L.addColorStop(1,T+"00"),v.fillStyle=L,v.fillRect(M.x-D,M.z-D,2*D,2*D)}const S=(M,D,T)=>{v.font='bold 12px "IBM Plex Sans"',v.textAlign="center";const L=v.measureText(D).width;v.fillStyle="#07101cdd",v.fillRect(M.x-L/2-7,M.z-14,L+14,21),v.fillStyle=T,v.fillText(D,M.x,M.z)};if(m){for(let M=0;M<ts.length;M++)if(t.nav.cells[M]){const D=this.project(jt(M%128+.5,Math.floor(M/128)+.5));v.fillStyle=ts[M]?"#ff706780":"#5cfaff90",v.fillRect(D.x-4,D.z-4,8,8)}}const x=jc[t.human];u>=0&&(y(h,ap(t.human,u).r+.3,t.site(0,u,h)?"#ff5360":"#50ffbd",2),u===4&&y(h,10,x,1,!0));for(const M of _){const D=o.includes(M.id),T=c===M.id,L=M.f<0?jc[2]:M.side?"#ff657c":x,F=this.meshes.get(M.id),I=jt(F.position.x,F.position.z);if(!t.see(0,M)){M.side===1&&!M.unit&&T&&S(this.project(I,3),"Last seen "+Fr(M.hit),"#aeb4cd");continue}if(u>=0&&!M.side&&M.k<2&&y(I,16,x+"aa",1,!0),v.globalCompositeOperation="lighter",M.f<0&&M.k<2&&A(this.project(I,M.k?.57:1.38),this.h*(M.k?1.74:1.5)/this.height,M.k?"#b345ff":"#00aea5"),M.side>=0&&M.k===0&&A(this.project(M,4),this.h*2.8/this.height,M.f?"#b144ff":"#ff7c0b"),M.k===6&&M.orders.length){const k=t.ids.get(M.orders[0].target);if(k&&(M.gather>0&&!M.cargo||M.orders[0].op==="work"&&!M.moving)&&Ze(I,k)<k.r+1.9){const C=M.gather?"#55fff9":"#ffb22e";b(I,k,.82,1.07,C,1.45),A(this.project(I,.85),10+Math.sin(a*25)*4,C)}}if(g-M.hit<3&&A(this.project(I,.94),28,"#ff6b4c"),v.globalCompositeOperation="source-over",!p){if(D||T||M.braced?y(I,M.r*1.18+.16,D?L:"#ffffffad",D?2:1.3,M.braced,!M.unit):M.side===1&&y(I,M.r+.14,"#ff637b99",1.4),M.side<0&&M.k===2&&(y(I,3.95,M.owner<0?"#f8ebac99":jc[M.owner?1-t.human:t.human],1.5,!0),M.channel&&S(this.project(M,5),"Link "+Math.round(Math.abs(M.channel)/.6)+"%",x)),D&&o.length<=10){let k=I;for(const C of M.rally?[M.rally]:M.orders){if(C.op==="mine"||C.op==="hold")continue;const N=t.ids.get(C.target??-1),B=N&&t.visible(N)?N:C;v.setLineDash([5,6]),b(k,B,.1,.1,C.op==="attack"?"#ff637b":x+"99",1.45),v.setLineDash([]),y(B,.35,x,1.5),k=B}}if(M.side>=0&&(D||T||M.hp<M.d.hp-.1||!M.active||M.queue.length)){const k=this.project(I,(F.geometry.boundingSphere.center.y+F.geometry.boundingSphere.radius*.94)*F.scale.y+F.position.y+.3),C=M.unit?35:Math.round(52+M.r*12),N=Math.round(k.x-C/2),B=Math.round(k.z);v.fillStyle="#08101bf5",v.fillRect(N-2,B-2,C+4,M.active&&!M.queue.length?8:13),v.fillStyle=M.hp/M.d.hp<.3?"#ff6553":M.side?"#ff657b":"#54edbd",v.fillRect(N,B,C*M.hp/M.d.hp,4),v.fillStyle="#071b2688";for(let et=10;et<C;et+=10)v.fillRect(N+et,B,1,4);(!M.active||M.queue.length)&&(v.fillStyle=x,v.fillRect(N,B+6,C*(M.active?M.queue[0].t/(M.queue[0].d.seconds*20):M.built),3))}}}for(const M of t.shots){const D=xn((g-M.start)/(M.end-M.start),0,1),T=jt(M.a.x+(M.b.x-M.a.x)*D,M.a.z+(M.b.z-M.a.z)*D);if(!t.see(0,T))continue;const L=1+(M.k===11?5*Math.sin(D*Math.PI):0),F=M.f?"#e285ff":"#ffb233";v.globalCompositeOperation="lighter",b(jt(T.x-(M.b.x-M.a.x)*.16,T.z-(M.b.z-M.a.z)*.16),T,L,L,F,2.7),A(this.project(T,L),M.k===11?23:12,F),v.globalCompositeOperation="source-over",M.k===11&&y(M.b,2.6,"#ff826998",2,!0)}for(const M of t.fx){const D=(g-M.t)/20;if(v.globalAlpha=xn(1-D,0,1),M.type==="credit"){v.font='bold 12px "IBM Plex Sans"';const T=this.project(M,1.6+D);v.fillStyle="#8cfff1",v.textAlign="center",v.fillText("+12",T.x,T.z)}else if(M.type==="pulse")y(M,M.r*D*2,jc[M.f],2);else if(M.type==="death"){y(M,.3+D*3*M.r,"#ffb269",2),A(this.project(M,.6),M.r*48,"#ff8139");for(let T=0;T<12;T++){const L=this.project(jt(M.x+Math.sin(T*7)*D*M.r*2,M.z+Math.cos(T*7)*D*M.r*2),D*(1-D)*8);v.fillStyle=T%2?"#ffc46a":"#463348",v.fillRect(L.x,L.z,5,5)}}else D<.22&&A(this.project(M,1),20,M.f?"#ff9fff":"#ffa21d");v.globalAlpha=1}}}class nR{ac;volume=.45;music=.22;last=-1;note=0;limit=0;init(){try{this.ac??=new AudioContext,this.ac.resume()}catch{}}tone(t,n,a=.1,o=.13,c="sine",u=0,h=0,m=!1){const p=this.ac;if(!p||!this.volume)return;const g=p.currentTime+u,v=p.createOscillator(),_=p.createGain(),y=p.createStereoPanner();v.type=c,v.frequency.value=t,v.frequency.exponentialRampToValueAtTime(n,g+a),_.gain.value=1e-5,_.gain.linearRampToValueAtTime(o*this.volume*(m?this.music:1),g+Math.min(a*.2,.35)),_.gain.exponentialRampToValueAtTime(1e-5,g+a),y.pan.value=h,v.connect(_).connect(y).connect(p.destination),v.start(g),v.stop(g+a)}ui(t="click"){if(t==="bad")this.tone(190,75,.24,.16,"triangle");else if(t==="end"||t==="win")for(let n=0;n<4;n++)this.tone(210,210*2**((t==="end"?-1:1)*[0,4,7,12][n]/12),1,.23,"triangle",n*.18);else t==="select"?(this.tone(530,870,.08),this.tone(900,1100,.12,.07,"sine",.05)):(this.tone(720,430,.082,.12,"triangle"),this.tone(950,950,.072,.06,"sine",.035))}update(t,n,a){if(!this.ac||t.tick===this.last)return;let o=4;for(const c of t.fx){if(c.t<=this.last||o<=0||Math.hypot(c.x-n,c.z-a)>32)continue;const u=Math.max(-1,Math.min(1,(c.x-n)/24));c.type==="fire"&&(this.tone(c.f?630:240,50,.16,.13,c.f?"sine":"sawtooth",0,u),o--),c.type==="death"&&(this.tone(137,25,.58,.34,"sawtooth",0,u),o--),c.type==="pulse"&&this.tone(470,920,.4,.15,"sine",0,u)}if(t.alerts[0]?.t>this.last&&(t.alerts[0].alarm?(this.tone(550,480,.3,.17),this.tone(550,480,.3,.17,"sine",.29)):this.tone(740,860,.17,.075)),this.ac.currentTime>this.limit){this.limit=this.ac.currentTime+1.5;const c=[110,110,87.31,98,110,130.81,87.31,98][this.note++%8];this.tone(c,c,4,.23,"sine",0,0,!0),this.tone(c*1.5,c*1.5,3,.11,"triangle",.2,.45,!0),this.tone(c*4,c*4,1.3,.12,"sine",.57,-.42,!0),t.shots.length&&this.tone(160,42,.32,.3,"triangle",0,0,!0)}this.last=t.tick}}const ed=()=>({history:[],guide:!1,edge:!1,scale:1,shadows:!0,speed:1,volume:.5,music:.18,keys:{march:"a",stop:"s",hold:"h",patrol:"p",follow:"g",focus:"f",ability:"q",build:"b",rally:"r",army:"x",worker:"i"}});function iR(){try{const r=JSON.parse(localStorage.getItem("shardfront-v1")||"null");if(r&&Array.isArray(r.history)&&r.keys)return(!Number.isFinite(r.scale)||!Number.isFinite(r.speed))&&Object.assign(r,{scale:1,speed:1}),r.replay&&(!Array.isArray(r.replay.log)||!Array.isArray(r.replay.hashes)||!Number.isInteger(r.replay.ticks))&&delete r.replay,{...ed(),...r,keys:{...ed().keys,...r.keys}}}catch{}return ed()}const aR={march:"Attack move",stop:"Stop",hold:"Hold",patrol:"Patrol",follow:"Guard",focus:"Focus",ability:"Ability",build:"Build",rally:"Rally",army:"Army",worker:"Idle worker"},sR=[["select","Select your scout","Click the scout beside your headquarters."],["move","Move your scout","Right-click open ground to move."],["mine","Assign a miner","Select a worker, then right-click a teal ore seam."],["built2","Establish production","Select a worker, choose Build (B), then place your army building."],["built5","Extract flux","Use a worker to place a Flux Tap on the purple vent."],["built1","Expand supply","Place a supply structure near your base."],["troop","Train a fighter","Select your production building and train basic troops."],["group","Create a group","Press X to select your army, then Ctrl + 1."],["ability","Activate a skill","Select a fighter and press Q. Toggle a stationary stance off to move."],["march","Advance","Press X, then A and click a location on the minimap."],["victory","Destroy the enemy HQ","Train reinforcements. Attack the red marker in the northeast."]];class rR{m=new xh(0,0);view;sound=new nR;profile=iR();page="lobby";modal="";level=1;human=0;guide=!1;selection=[];groups=Array.from({length:10},()=>[]);hover=0;mouse=jt(-1,-1);aim=jt(0,0);mode="";build=-1;palette=!1;debug=!1;keys=new Set;listen="";sub=-1;pending=new Map;drag;pan;ping;lastGroup="";lastGroupAt=0;notify=()=>{};last=0;acc=0;lastUI=0;fps=60;speed=1;playing;cursor=0;follow=!0;error="";storageWarning="";constructor(t,n){this.view=new eR(t,n),this.settings(),this.input(t),document.addEventListener("visibilitychange",()=>{document.hidden&&this.page==="match"&&this.pause()}),window.addEventListener("resize",()=>this.view.resize()),this.lobby(0),requestAnimationFrame(this.frame)}settings(){const t=this.profile;this.sound.music=t.music,this.sound.volume=t.volume,this.view.shadows=t.shadows,this.view.scale!==t.scale&&(this.view.scale=t.scale,this.view.resize())}save(){this.settings();try{localStorage.setItem("shardfront-v1",JSON.stringify(this.profile))}catch{this.storageWarning="Storage unavailable • Progress will last this session"}this.notify()}get selected(){return this.selection.map(t=>this.m.ids.get(t)).filter(t=>!!t)}get first(){return this.selected[0]}get tutorial(){return sR.find(([t])=>!this.m.flags.has(t))}get goal(){return"Destroy the enemy "+Ti(1-this.m.human,0)}get army(){return this.m.entities.filter(t=>!t.side&&t.k>=8)}get workers(){return this.m.entities.filter(t=>!t.side&&t.k===6)}lobby(t=this.human){this.human=t,this.m=new xh(t,0,!0),this.view.clear(),this.page="lobby",this.modal="",this.playing=void 0,this.view.x=17.6,this.view.z=102,this.view.zoom=this.view.height=14.5,this.selection=[],this.keys.clear(),this.pending.clear(),this.cancel(),this.notify()}start(t=!1,n){this.sound.init(),this.sound.ui("select"),this.sound.last=-1,this.playing=n,this.follow=!0,this.cursor=0,n&&(this.human=n.human,this.level=n.level,t=n.tutorial),this.m=new xh(this.human,t?0:this.level,t),this.view.clear(),this.page="match",this.guide=t,this.modal="",this.groups=Array.from({length:10},()=>[]),this.view.x=23.5,this.view.z=103.8,this.view.zoom=this.view.height=25,this.acc=0,this.speed=1,this.keys.clear(),this.pending.clear(),this.cancel(),this.selection=[1],this.focusCanvas(),this.notify()}focusCanvas(){this.view.gl.domElement.focus({preventScroll:!0})}pause(){this.modal="",this.listen="",this.cancel(),this.keys.clear(),this.pending.clear(),this.drag=this.pan=void 0,this.page==="pause"?(this.page="match",this.focusCanvas()):this.page==="match"&&(this.page="pause"),this.notify()}finish(){this.page="result",this.modal="";const t=this.m;this.sound.ui(t.winner?"end":"win"),this.playing||(this.profile.replay={human:t.human,level:t.level,tutorial:t.tutorial,ticks:t.tick,winner:t.winner,log:t.log,hashes:t.hashes},this.profile.history.unshift({win:!t.winner,tick:t.tick,f:t.human}),this.profile.history.length=Math.min(this.profile.history.length,16),!t.winner&&t.tutorial&&this.tutorial?.[0]==="victory"&&(this.profile.guide=!0),this.save()),this.notify()}cancel(){this.mode="",this.build=-1,this.palette=!1}go(t){this.view.x=t.x,this.view.z=t.z}select(t,n=!1){this.selection=n?[...new Set([...this.selection,...t])]:t,this.cancel(),this.sub=-1,t.length&&(this.sound.ui("select"),this.selected.some(a=>!a.side&&a.k===7)&&this.m.flags.add("select")),this.notify()}issue(t,n=this.aim,a,o,c=!1,u=this.selection){if(this.playing||this.page!=="match")return;const h=this.m.issue(0,u,t,n,a,o,c);h&&["rally","move","march","attack","mine","work","follow","patrol"].includes(t)&&(this.ping={...jt(n.x,n.z),t:performance.now(),color:t==="attack"||t==="march"?"#ff674f":"#60ffce"}),this.sound.ui(h?"click":"bad"),h&&!c&&this.cancel(),this.notify()}choose(t){const n=this.first;n&&(t==="build"?(this.cancel(),this.palette=!0):t==="ability"&&!(n.k===7||n.f&&n.k===6)?this.issue(t,n,void 0,void 0,!1,this.selected.filter(a=>a.k===n.k).map(a=>a.id)):t==="stop"||t==="hold"?this.issue(t):(this.cancel(),this.mode=t),this.notify())}place(t){const n=this.m.check(0,t);if(n){this.m.alert(n),this.sound.ui("bad");return}this.build=t,this.mode="build",this.notify()}target(t,n,a=!1,o=!1){const c=this.first;if(!c||c.side!==0||this.playing)return;if(this.mode==="build"){this.issue("build",this.aim,void 0,this.build,a);return}let u=this.mode||"move";!this.mode&&!c.unit?u="rally":!o&&(!this.mode||this.mode==="march")&&n&&(n.side===1||n.side<0&&n.k===4?u="attack":n.side<0&&n.k===0&&this.selected.some(h=>h.k===6)?u="mine":!n.side&&!this.selection.includes(n.id)&&!this.mode&&(u=this.selected.some(h=>h.k===6)&&(n.hp<n.d.hp||!n.active)?"work":"follow")),this.issue(u,t,["work","mine","attack","follow","rally"].includes(u)?n?.id:void 0,void 0,a,u==="ability"?this.selected.filter(h=>h.k===c.k).map(h=>h.id):this.selection)}group(t,n=!1,a=!1){const o=Number(t),c=this.groups[o];n||a?(this.groups[o]=[...new Set([...a?c:[],...this.selected.filter(u=>!u.side).map(u=>u.id)])],this.groups[o].length&&(this.m.flags.add("group"),this.m.alert("Group "+o+" assigned"))):c.length&&(this.select(c.filter(u=>this.m.ids.has(u))),t===this.lastGroup&&performance.now()-this.lastGroupAt<420&&this.first&&this.go(this.first),this.lastGroup=t,this.lastGroupAt=performance.now())}onScreen(t){const n=this.view.project(t);return n.x>=0&&n.z>=0&&n.x<innerWidth&&n.z<innerHeight}input(t){t.oncontextmenu=n=>n.preventDefault(),t.onwheel=n=>{this.page==="match"&&(n.preventDefault(),this.view.zoom=xn(this.view.zoom+Math.sign(n.deltaY)*3,20,68))},t.onpointermove=n=>{if(this.mouse=jt(n.clientX,n.clientY),this.pan){const a=this.view.ground(this.pan.x,this.pan.z),o=this.view.ground(n.clientX,n.clientY);this.view.x+=a.x-o.x,this.view.z+=a.z-o.z,this.pan=this.mouse}},t.onpointerdown=n=>{if(this.page==="match"){if(this.focusCanvas(),this.sound.init(),this.mouse=jt(n.clientX,n.clientY),this.updateAim(),t.setPointerCapture(n.pointerId),n.button===1&&(this.pan=this.mouse),n.button===2){if(this.mode||this.palette){this.cancel();return}this.target(this.aim,this.m.ids.get(this.hover),n.shiftKey,n.altKey)}n.button||(this.mode?this.target(this.aim,this.m.ids.get(this.hover),n.shiftKey):this.drag=this.mouse)}},t.onpointerup=n=>{if(n.button===1&&(this.pan=void 0),n.button||!this.drag)return;const a=this.drag,o=jt(n.clientX,n.clientY);if(this.drag=void 0,Ze(a,o)>6){let c=this.m.entities.filter(u=>{if(u.side)return!1;const h=this.view.project(u,.65);return(h.x-a.x)*(h.x-o.x)<=0&&(h.z-a.z)*(h.z-o.z)<=0});c.some(u=>u.unit)&&(c=c.filter(u=>u.unit)),c.sort((u,h)=>h.k-u.k),this.select(c.map(u=>u.id),n.shiftKey)}else{const c=this.view.pick(this.m,o);c?n.ctrlKey?this.same(c,n.shiftKey):n.shiftKey&&this.selection.includes(c.id)?this.select(this.selection.filter(u=>u!==c.id)):this.select([c.id],n.shiftKey&&!c.side):this.select([])}},t.ondblclick=()=>{const n=this.view.pick(this.m,this.mouse);n&&this.same(n,!1)},window.addEventListener("blur",()=>{this.keys.clear(),this.pending.clear(),this.drag=this.pan=void 0}),window.addEventListener("keyup",n=>{const a=n.key.toLowerCase(),o=this.pending.get(a);o&&this.page==="match"&&performance.now()-o.start<200&&this.choose(o.action),this.keys.delete(a),this.pending.delete(a)}),window.addEventListener("keydown",n=>{const a=n.key.toLowerCase();if(this.listen){if(n.preventDefault(),a.length===1&&/[a-z]/.test(a)){const u=this.profile.keys[this.listen],h=Object.keys(this.profile.keys).find(m=>this.profile.keys[m]===a);h&&(this.profile.keys[h]=u),this.profile.keys[this.listen]=a}this.listen="",this.save();return}if(n.key==="Escape"||n.key==="F10"){n.preventDefault(),this.modal?(this.modal="",this.notify()):this.mode||this.palette?this.cancel():this.pause();return}if(this.page!=="match"||n.key==="F11"||n.metaKey||(([" ","tab","home","arrowup","arrowdown","arrowleft","arrowright"].includes(a)||n.ctrlKey&&/^\d$/.test(a))&&n.preventDefault(),n.repeat))return;this.keys.add(a);const o=Object.keys(this.profile.keys).find(u=>this.profile.keys[u]===a),c="zcvnml".indexOf(a);if(!o&&c>=0&&!this.playing&&this.first?.side===0&&this.first.active){const u=this.first;if(this.palette&&u.k===6)this.place([2,1,5,3,4,0][c]);else if(!u.unit){const h=(u.k===3?[20,21]:sp(u.f,u.k))[c];h!==void 0&&this.issue("train",u,void 0,h,!1,[u.id])}return}if(a==="`")this.debug=!this.debug;else if(a==="home")this.go(Yn[0]);else if(a===" ")this.go(this.m.alerts.find(u=>u.alarm)??this.m.alerts[0]??Yn[0]);else if(/^[1-9]$/.test(a))this.group(a,n.ctrlKey,n.shiftKey);else if(a==="tab"&&this.selection.length){const u=[...new Set(this.selected.map(h=>h.k))].sort();this.sub=(this.sub+(n.shiftKey?-1:1)+u.length)%u.length,this.selection.sort((h,m)=>+(this.m.ids.get(m)?.k===u[this.sub])-+(this.m.ids.get(h)?.k===u[this.sub]))}else if(o==="army")this.army.length?this.select(this.army.map(u=>u.id)):this.m.alert("No combat units yet");else if(o==="worker"){const u=this.workers.find(h=>!h.orders.length)??this.workers[0];u&&(this.select([u.id]),this.go(u))}else if(o==="focus"&&this.first)this.go(this.first);else if(o&&this.first&&!this.first.side&&(!["march","stop"].includes(o)||!["a","s"].includes(a)||this.first.unit)){if(this.playing||o==="build"&&this.first.k!==6||!this.first.unit&&o!=="rally"||o==="rally"&&![0,2].includes(this.first.k))return;["a","s","w","d"].includes(a)?this.pending.set(a,{action:o,start:performance.now()}):this.choose(o)}})}same(t,n){this.select(this.m.entities.filter(a=>a.side===t.side&&a.k===t.k&&this.m.visible(a)&&this.onScreen(a)).map(a=>a.id),n)}updateAim(){if(this.aim=this.view.ground(this.mouse.x,this.mouse.z),this.hover=this.view.pick(this.m,this.mouse)?.id??0,this.build===5){const t=Wi(this.aim,this.m.entities,n=>n.side===-1&&n.k===1,3.5);t&&(this.aim=jt(t.x,t.z))}}frame=t=>{const n=Math.min(.22,(t-this.last)/1e3);this.last=t,this.fps=.92*this.fps+.08/(n||.016);const a=this.view,o=this.m,c=this.page==="lobby";if(this.page==="match"||c){for(this.acc+=n*(c?.74:this.speed);this.acc>=.05;){if(this.playing){for(;this.playing.log[this.cursor]?.tick===o.tick;)o.apply(this.playing.log[this.cursor++]);if(o.tick>=this.playing.ticks&&o.winner<0){this.error="Replay stopped at an unmatched tick",this.lobby();break}}if(o.step(),this.acc-=.05,this.playing&&o.tick%100===0&&o.hashes.at(-1)!==this.playing.hashes[o.hashes.length-1]){this.error="Replay mismatch. Returning to lobby",this.lobby();break}if(o.winner>=0&&!c){this.finish();break}}if(c)a.x=17.7+Math.sin(t*14e-5)*.65,a.z=102.6+Math.cos(t*14e-5)*.6;else{this.selection=this.selection.filter(p=>{const g=o.ids.get(p);return g&&o.visible(g)});const u=n*a.height*.86*this.profile.speed*(this.keys.has("shift")?1.6:1),h=(p,g)=>this.keys.has(p)||this.keys.has(g)&&(!this.pending.has(g)||t-this.pending.get(g).start>=200),m=this.profile.edge&&!this.pan;if((h("arrowleft","a")||m&&this.mouse.x>=0&&this.mouse.x<5)&&(a.x-=u),(h("arrowright","d")||m&&this.mouse.x>innerWidth-5)&&(a.x+=u),(h("arrowup","w")||m&&this.mouse.z>=0&&this.mouse.z<5)&&(a.z-=u),(h("arrowdown","s")||m&&this.mouse.z>innerHeight-5)&&(a.z+=u),this.playing&&this.follow){const p=this.army.filter(y=>y.orders[0]?.op==="march"||y.attacking),g=p.sort((y,b)=>Ze(y,Yn[1])-Ze(b,Yn[1]))[0],v=p.length>=3?g:Yn[0],_=1-Math.exp(-n*6);a.x+=(v.x-a.x)*_,a.z+=(v.z+2-a.z)*_}this.sound.update(o,a.x,a.z)}if(a.position(n),this.updateAim(),a.render(o,this.acc/.05,t*.001,this.selection,this.hover,this.build,this.aim,this.debug,c),!c){const u=a.ctx;if(this.drag){const h=this.drag.x,m=this.drag.z;u.fillStyle="#5ffad622",u.strokeStyle="#70ffdf",u.lineWidth=1,u.fillRect(h,m,this.mouse.x-h,this.mouse.z-m),u.strokeRect(h,m,this.mouse.x-h,this.mouse.z-m)}if(this.ping&&t-this.ping.t<600){const h=a.project(this.ping),m=22*(1-(t-this.ping.t)/600);u.beginPath(),u.ellipse(h.x,h.z,m,m*.7,0,0,7),u.strokeStyle=this.ping.color,u.lineWidth=2,u.stroke()}this.minimap(),a.gl.domElement.style.cursor=this.mode?"crosshair":this.hover?"pointer":"default"}}t-this.lastUI>100&&(this.lastUI=t,this.notify()),requestAnimationFrame(this.frame)};minimap(){const t=document.getElementById("map");if(!t)return;const n=t.getContext("2d"),a=this.m;n.setTransform(2,0,0,2,0,0),n.fillStyle="#171f31",n.fillRect(0,0,128,128);const o=n.createImageData(128,128);for(let u=0;u<ts.length;u++){const h=(ts[u]?.35:1)*(a.fog[0][u]===2?1:a.fog[0][u]===1?.65:.48),m=u*4;o.data[m]=104*h,o.data[m+1]=120*h,o.data[m+2]=145*h,o.data[m+3]=255}const c=Jd;c.getContext("2d").putImageData(o,0,0),n.imageSmoothingEnabled=!1,n.drawImage(c,0,0);for(const u of[...a.memory[0].values(),...a.entities]){if(u.side===1&&!a.visible(u)&&!a.memory[0].has(u.id)||u.side<0&&u.k>2)continue;const h=u.side<0?u.k===2?2.4:1.19:u.unit?1.22:2.4;n.fillStyle=u.side===1?"#ff536b":u.side===0?"#ffc458":["#39d9d2","#bc79ff","#fff4b0"][u.k],n.fillRect(u.x-h,u.z-h,h*2,h*2)}for(const[u,h]of Yn.entries())n.strokeStyle=u?"#ff5169":"#fff1a7",n.lineWidth=1.4,n.beginPath(),n.moveTo(h.x,h.z-5),n.lineTo(h.x+5,h.z),n.lineTo(h.x,h.z+5),n.lineTo(h.x-5,h.z),n.closePath(),n.stroke();n.lineWidth=.85,n.strokeStyle="#fff",n.beginPath();for(const[u,h]of[[0,0],[innerWidth,0],[innerWidth,innerHeight],[0,innerHeight]]){const m=this.view.ground(u,h);n.lineTo(m.x,m.z)}n.closePath(),n.stroke();for(const u of a.alerts)u.alarm&&a.tick-u.t<100&&(n.beginPath(),n.arc(u.x,u.z,4+(a.tick-u.t)%28*.35,0,7),n.strokeStyle="#ff5261",n.lineWidth=1.65,n.stroke())}get clock(){return Fr(this.m.tick)}}const Jd=document.createElement("canvas");Jd.width=Jd.height=128;const $d=document.querySelector("#world"),$c=document.querySelector("#boot");function tp(r){$c.textContent=r+"  ";const t=document.createElement("button");t.textContent="Reload",t.onclick=()=>location.reload(),$c.appendChild(t),$c.setAttribute("style","position:fixed;inset:0;background:#121927;display:grid;place-content:center;gap:32px;z-index:2000;font:18px sans-serif")}$d.addEventListener("webglcontextlost",r=>{r.preventDefault(),tp("Graphics context lost. Reload to return to deployment.")});let Q;function ep({f:r=0}){return O.jsx("svg",{viewBox:"0 0 64 64",fill:"currentColor",className:"mark",children:r?O.jsx("path",{d:"M32 2Q46 23 32 45Q18 23 32 2M6 10Q29 24 28 56Q7 45 6 10M58 10Q35 24 36 56Q57 45 58 10M0 35 25 60 9 55ZM64 35 39 60 55 55Z"}):O.jsx("path",{fillRule:"evenodd",d:"M32 1 46 26 32 54 18 26ZM32 16 27 27 32 37 37 27ZM2 13 14 19 29 61 7 35ZM62 13 50 19 35 61 57 35Z"})})}function iu({flux:r=!1}){return O.jsx("svg",{viewBox:"0 0 32 32",className:"gem",children:r?O.jsxs(O.Fragment,{children:[O.jsx("path",{fill:"#ad63ff",d:"M16 1 28 17 24 26 16 31 7 26 4 17Z"}),O.jsx("path",{fill:"#e3bdff",d:"m16 1-4 18-8-2Z"}),O.jsx("path",{fill:"#7138dc",d:"m16 1 12 16-9 3Z"}),O.jsx("path",{fill:"#d090ff",d:"m12 19 7 1-3 11Z"})]}):O.jsxs(O.Fragment,{children:[O.jsx("path",{fill:"#2ddbd2",d:"M2 21 7 8 15 12 21 2 27 6 25 19 31 14 29 23 15 30Z"}),O.jsx("path",{fill:"#89fff5",d:"M7 8 12 19 2 21ZM21 2 17 20 10 23ZM31 14 22 25 25 19Z"}),O.jsx("path",{fill:"#148ca8",d:"M15 30 21 2 27 6ZM2 21 12 19 15 30Z"})]})})}const ol=r=>Q.profile.keys[r]?.toUpperCase();function r1(){return O.jsxs("div",{className:"hints",children:[O.jsxs("div",{children:[O.jsx("b",{children:"Left click / Drag"})," Select / box select"]}),O.jsxs("div",{children:[O.jsx("b",{children:"Right click"})," Move, mine, repair, attack or rally"]}),O.jsxs("div",{children:[O.jsx("b",{children:"Shift"})," Add to selection or queue orders"]}),O.jsxs("div",{children:[O.jsx("b",{children:"Arrows / MMB"})," Pan camera • Wheel to zoom"]}),O.jsxs("div",{children:[O.jsx("b",{children:"Ctrl + 1–9"})," Assign groups • Double tap to jump"]}),O.jsxs("div",{children:[O.jsx("b",{children:"Home / Space"})," Base / latest attack"]}),O.jsxs("div",{children:[O.jsx("b",{children:"Tab / Esc"})," Cycle type / cancel or pause"]}),O.jsxs("div",{children:[O.jsx("b",{children:"Z C V N M L"})," Build or queue by card slot"]})]})}function oR(){const r=Q.human;return O.jsxs("div",{className:"lobby",children:[O.jsxs("div",{className:"left",children:[O.jsxs("div",{className:"brand",children:[O.jsx(ep,{}),O.jsxs("h1",{children:["SHARD",O.jsx("span",{children:"FRONT"})]})]}),O.jsxs("div",{className:"eyebrow",children:[O.jsx("i",{})," SKIRMISH   /   01   VS   01"]}),O.jsx("h3",{children:"Select faction"}),O.jsx("div",{className:"row factions",children:sd.map((t,n)=>O.jsxs("button",{className:(r===n?"selected ":"")+(n?"purple":""),onClick:()=>Q.lobby(n),children:[O.jsx(ep,{f:n}),O.jsxs("div",{children:[O.jsx("strong",{children:t}),O.jsx("small",{children:n?"Mobility & regeneration":"Armor & firepower"})]})]},t))}),O.jsx("h3",{children:"Opponent difficulty"}),O.jsx("div",{className:"row levels",children:US.map((t,n)=>O.jsx("button",{className:Q.level===n?"selected":"",onClick:()=>{Q.level=n,Q.sound.ui(),Q.notify()},children:t},t))}),O.jsx("p",{className:"muted",children:["A slower opening and small attack waves.","Balanced pressure with scouting and expansion.","Early assaults and a fast-growing enemy economy."][Q.level]}),O.jsxs("div",{className:"row launch",children:[O.jsxs("button",{className:"primary",onClick:()=>Q.start(),children:["Start skirmish ",O.jsx(Ay,{})]}),O.jsxs("button",{onClick:()=>Q.start(!0),children:[O.jsx(Vy,{}),"Tutorial ",Q.profile.guide&&O.jsx(Dy,{})]})]}),O.jsx("div",{className:"nav",children:[["Archive",wy],["Settings",E_],["History",Yy],["Credits",_S]].map(([t,n])=>O.jsxs("button",{onClick:()=>{Q.modal=String(t),Q.notify()},children:[O.jsx(n,{}),String(t)]},String(t)))})]}),O.jsxs("div",{className:"mapname",children:[O.jsx(M_,{}),O.jsxs("div",{children:[O.jsx("small",{children:"THEATER   01"}),"Glass Ravine"]})]})]})}function $o({title:r,icon:t,desc:n,hot:a="",def:o,dest:c,active:u=!1,click:h,delay:m}){return O.jsxs("button",{className:"card "+(u?"active":""),"aria-label":r,onClick:h,children:[c!==void 0?O.jsx("img",{src:Q.view.portrait(Q.human,c)}):t&&O.jsx(t,{}),a&&O.jsx("kbd",{children:a}),m&&O.jsx("em",{children:m}),O.jsx("span",{children:r}),O.jsxs("div",{className:"tip",children:[O.jsxs("strong",{children:[r,a?"   ["+a+"]":""]}),o&&O.jsxs("div",{className:"row cost",children:[O.jsx(iu,{}),o.ore,o.flux>0&&O.jsxs(O.Fragment,{children:[O.jsx(iu,{flux:!0}),o.flux]}),o.supply>0&&O.jsxs(O.Fragment,{children:[O.jsx(id,{}),o.supply]}),O.jsx(S_,{}),o.seconds,"s"]}),n||o?.desc,o&&o.hp>1&&O.jsxs("div",{className:"stats",children:[o.hp," HP   ",o.armor," armor  "," ",o.damage>0&&o.damage+" dmg / "+o.period+"s • "+o.range+" range"]})]})]})}const lR={move:"Choose ground. Ignore enemies en route.",march:"Attack enemies along the route or focus a target.",hold:"Stay in position and fire at enemies in reach.",follow:"Follow and guard an ally.",rally:"Set the destination of future units.",patrol:"Sweep between here and the destination.",stop:"Clear all orders.",build:"Open the structure palette."};function cR(){const r=Q.m,t=Q.first;if(!t||t.side||Q.playing)return null;const n=r.teams[0],a=[];function o(u,h,m){a.push(O.jsx($o,{icon:m,title:h,active:Q.mode===u||u==="ability"&&t.braced,hot:ol(u),desc:u==="ability"?t.d.desc:lR[u],delay:u==="ability"&&t.skill>r.tick?Math.ceil((t.skill-r.tick)/20)+"s":"",click:()=>Q.choose(u)},u))}function c(u){const h=r.cost(0,u),m=r.check(0,u),p="zcvnml"[a.length];a.push(O.jsx($o,{hot:Object.values(Q.profile.keys).includes(p)?"":p.toUpperCase(),title:u<20?Ti(Q.human,u):h.role+" "+Math.min(3,(u===20?n.attack:n.armor)+1),def:h,icon:u===20?y_:b_,dest:u<20?u:void 0,desc:[h.desc,m].filter(Boolean).join(" • "),click:()=>u<6?Q.place(u):Q.issue("train",t,void 0,u,!1,[t.id])},u))}return t.active?t.unit?Q.palette&&t.k===6?([2,1,5,3,4,0].forEach(c),a.push(O.jsx($o,{title:"Back",icon:ad,hot:"ESC",click:()=>Q.cancel()},"back"))):(o("move","Move",eS),o("march","Attack move",ip),o("stop","Stop",gS),o("hold","Hold",jy),t.k===6?o("build","Build",RS):o("patrol","Patrol",TS),o("follow","Guard",dS),o("ability",t.braced?"Release":t.d.skill,DS)):(sp(t.f,t.k).forEach(c),(t.k===0||t.k===2)&&o("rally","Set rally",Fy),t.k===3&&(c(20),c(21)),(t.k===1||t.k>=4)&&a.push(O.jsx($o,{title:"Focus",icon:ky,hot:ol("focus"),click:()=>Q.go(t)},"focus"))):a.push(O.jsx($o,{title:"Cancel",desc:"Refund 75% of the construction cost.",icon:ad,click:()=>Q.issue("cancel",t)},"cancel")),O.jsxs("section",{className:"commands panel",children:[O.jsxs("div",{className:"panelTitle",children:[O.jsx("span",{children:Q.palette?"Construction":t.unit?"Orders":t.k===3?"Research":t.k===0||t.k===2?"Production":"Structure"}),O.jsx("i",{}),Q.mode&&O.jsx("button",{onClick:()=>Q.cancel(),children:"Cancel   ESC"})]}),O.jsx("div",{className:"cards "+(a.length<=4?"few":""),children:a})]})}function uR(){const r=Q.first,t=Q.m,n=t.teams[0];if(!r)return O.jsx("div",{className:"empty",children:"Drag to select   •   Right-click to order"});const a=Q.selected.length>1,o=r.queue[0],c=o&&o.d.supply>0&&n.used+o.d.supply>n.cap,u=r.built<1,h=r.orders[0]?.op,m=u?"Constructing":r.braced?"Anchored":r.attacking?"Engaging":h==="mine"?r.cargo?"Returning ore":"Harvesting":h==="work"?"Engineering":h??(r.unit?"Idle":r.k===5?"Extracting +3/s":"Operational");return O.jsxs("section",{className:"panel inspect",children:[O.jsxs("button",{className:"portrait",title:"Focus selection",onClick:()=>Q.go(r),children:[O.jsx("img",{src:Q.view.portrait(r.f,r.k)}),O.jsx(uS,{})]}),O.jsxs("div",{className:"info",children:[O.jsxs("div",{className:"role",children:[a?Q.selection.length+" SELECTED":r.side<0?"MAP OBJECT":r.side?"HOSTILE":r.d.role,O.jsx("i",{}),!r.side&&O.jsx("b",{children:m})]}),O.jsxs("div",{className:"unitname",children:[r.title,a&&O.jsxs("small",{children:[" + ",Q.selection.length-1]})]}),r.side<0?O.jsx("div",{className:"muted",children:[r.stock+" ore remaining","Build a Flux Tap here","Stand nearby for 3s to capture","Collect for 90 ore and 35 flux","Attack to clear the crossing"][r.k]}):O.jsxs(O.Fragment,{children:[O.jsxs("div",{className:"row health",children:[O.jsx("div",{children:O.jsx("i",{style:{width:Math.max(0,r.hp/r.d.hp*100)+"%"}})}),Math.ceil(r.hp)," ",O.jsxs("span",{children:["/ ",r.d.hp]})]}),a?O.jsx("div",{className:"list",children:[...new Set(Q.selected.map(p=>p.k))].map(p=>O.jsxs("button",{title:"Select "+Ti(r.f,p),onClick:()=>Q.select(Q.selected.filter(g=>g.k===p).map(g=>g.id)),children:[O.jsx("img",{src:Q.view.portrait(r.f,p)}),Q.selected.filter(g=>g.k===p).length]},p))}):o?O.jsxs("div",{className:"queue",children:[O.jsx("div",{className:c?"red":"",children:c?"SUPPLY BLOCKED":(o.k>=20?o.d.role:Ti(r.f,o.k))+" • "+Math.ceil(o.d.seconds-o.t/20)+"s"}),r.queue.map((p,g)=>O.jsxs("button",{title:"Cancel and refund",onClick:()=>Q.issue("cancel",r,void 0,g),children:[p.k<20?O.jsx("img",{src:Q.view.portrait(r.f,p.k)}):O.jsx(y_,{}),O.jsx("i",{style:{width:p.t/(p.d.seconds*20)*100+"%"}})]},g))]}):u?O.jsxs("div",{className:"muted",children:["Construction ",Math.floor(r.built*100),"% • Right-click with a worker to resume"]}):O.jsxs(O.Fragment,{children:[O.jsxs("div",{className:"statline",children:[O.jsxs("span",{title:"Base damage",children:[O.jsx(ip,{}),r.d.damage||"–"]}),O.jsxs("span",{title:"Armor",children:[O.jsx(b_,{}),r.d.armor]}),O.jsxs("span",{title:"Sight",children:[O.jsx(Py,{}),r.d.sight]}),r.k===0&&O.jsxs("span",{title:"Nearby workers / recommended",children:[O.jsx(nd,{}),Q.workers.filter(p=>Math.hypot(p.x-r.x,p.z-r.z)<14).length," / 12"]})]}),O.jsx("small",{className:"detail",children:r.d.desc})]})]})]})]})}function fR(){function r(t,n=!1){const a=t.currentTarget,o=a.getBoundingClientRect(),c=jt(128*(t.clientX-o.left)/o.width,128*(t.clientY-o.top)/o.height);if(n&&(a.setPointerCapture(t.pointerId),Q.focusCanvas()),n&&t.button===2){Q.target(c,void 0,t.shiftKey);return}if(n&&Q.mode&&Q.mode!=="build"){Q.target(c,void 0,t.shiftKey);return}t.buttons===1&&!Q.mode&&Q.go(c)}return O.jsxs("section",{className:"mapPanel panel",children:[O.jsxs("div",{className:"panelTitle",children:[O.jsx(M_,{})," Glass Ravine ",O.jsx("i",{}),O.jsx("button",{title:"Center on base (Home)",onClick:()=>Q.go(Yn[0]),children:O.jsx(Ky,{})})]}),O.jsx("canvas",{id:"map",width:"256",height:"256",onContextMenu:t=>t.preventDefault(),onPointerDown:t=>r(t,!0),onPointerMove:t=>r(t)})]})}function hR(){const r=Q.m,t=r.teams[0],n=Q.tutorial;return O.jsxs("div",{className:"hud",children:[O.jsxs("div",{className:"topbar",children:[O.jsx("button",{className:"pause","aria-label":"Pause",onClick:()=>Q.pause(),children:O.jsx(iS,{fill:"currentColor"})}),O.jsxs("div",{className:"word",children:[O.jsx(ep,{f:Q.human}),"SHARD",O.jsx("span",{children:"FRONT"})]}),O.jsxs("div",{className:"objective",children:[O.jsx(ip,{}),Q.goal]}),O.jsxs("div",{className:"resources",children:[O.jsxs("span",{title:"Prism Ore",children:[O.jsx(iu,{}),t.ore]}),O.jsxs("span",{title:"Flux",children:[O.jsx(iu,{flux:!0}),t.flux]}),O.jsxs("span",{title:"Supply",className:t.used>=t.cap?"red":"",children:[O.jsx(id,{}),t.used,O.jsxs("em",{children:["/",t.cap]})]}),O.jsxs("button",{title:"Select worker (I)",onClick:()=>{const a=Q.workers.find(o=>!o.orders.length)??Q.workers[0];a&&Q.select([a.id])},children:[O.jsx(nd,{}),Q.workers.length]}),O.jsxs("span",{className:"clock",children:[O.jsx(S_,{}),Q.clock]}),!Q.playing&&O.jsxs("button",{className:"speed",title:"Game speed",onClick:()=>Q.speed=Q.speed===1?2:Q.speed===2?4:1,children:[Q.speed,"×"]})]})]}),Q.guide&&!Q.playing&&n&&O.jsxs("div",{className:"lesson panel",children:[O.jsx("small",{children:"FIELD TRAINING"}),O.jsx("strong",{children:n[1]}),n[2]]}),Q.playing&&O.jsxs("div",{className:"replaying panel",children:[O.jsx("button",{onClick:()=>Q.follow=!Q.follow,children:Q.follow?"Auto camera":"Free camera"}),O.jsx(au,{})," Replay   ",Q.clock," / ",Fr(Q.playing.ticks)," ",O.jsxs("button",{onClick:()=>Q.speed=Q.speed===1?2:Q.speed===2?4:Q.speed===4?8:Q.speed===8?16:1,children:[Q.speed,"× ",O.jsx(By,{})]})]}),O.jsx("div",{className:"alerts",children:r.alerts.filter(a=>r.tick-a.t<70).slice(0,3).map(a=>O.jsxs("button",{className:a.alarm?"alarm":"",onClick:()=>Q.go(a),children:[a.alarm?O.jsx(MS,{}):O.jsx(rS,{}),a.msg]},a.t+a.msg))}),Q.mode&&O.jsxs("div",{className:"orderMode",children:[O.jsx($y,{}),Q.build>=0?r.site(0,Q.build,Q.aim)||"Place "+Ti(Q.human,Q.build):{march:"Attack move",rally:"Set rally point",follow:"Guard an ally",ability:"Choose skill target",patrol:"Patrol to",move:"Move to"}[Q.mode]||Q.mode," ","  ",O.jsx("kbd",{children:"ESC"})]}),O.jsxs("div",{className:"quick",children:[Q.groups.map((a,o)=>a.some(c=>r.ids.has(c))?O.jsxs("button",{onClick:()=>Q.group(String(o)),children:[O.jsx("kbd",{children:o}),O.jsx(id,{}),a.filter(c=>r.ids.has(c)).length]},o):null),!Q.playing&&Q.workers.length>0&&O.jsxs("button",{title:"Select a worker to build",onClick:()=>{const a=Q.workers.find(o=>!o.orders.length)??Q.workers.find(o=>o.orders[0].op==="mine")??Q.workers[0];Q.select([a.id]),Q.onScreen(a)||Q.go(a)},children:[O.jsx("kbd",{children:ol("worker")}),O.jsx(nd,{}),"Worker"]}),Q.army.length>0&&O.jsxs("button",{onClick:()=>Q.select(Q.army.map(a=>a.id)),children:[O.jsx("kbd",{children:ol("army")}),O.jsx(yS,{}),"Army · ",Q.army.length]})]}),O.jsxs("div",{className:"bottom",children:[O.jsx(fR,{}),O.jsx(uR,{}),O.jsx(cR,{})]}),Q.debug&&O.jsxs("div",{className:"debug",children:["NAV · blocked cells   FOG · P1",O.jsx("br",{}),r.entities.length," entities   ",r.nav.flows.size," flows",O.jsx("br",{}),(1e3/Q.fps).toFixed(1)," ms   ",Q.view.gl.info.render.calls," draws",O.jsx("br",{}),"Tick ",r.tick," · ",r.hash()]})]})}function Wc({title:r,children:t}){return O.jsx("div",{className:"veil",children:O.jsxs("div",{className:"dialog panel",children:[O.jsxs("div",{className:"panelTitle",children:[r,O.jsx("i",{}),O.jsx("button",{"aria-label":"Close",onClick:()=>{Q.modal="",Q.listen="",Q.notify()},children:O.jsx(ad,{})})]}),t]})})}function dR(){const r=Q.profile;return Q.modal==="Settings"?O.jsxs(Wc,{title:"Settings",children:[O.jsxs("div",{className:"preferences",children:[["volume","music","scale","speed"].map((t,n)=>O.jsxs("label",{children:[["Master audio","Music","Render scale","Camera speed"][n],O.jsx("input",{type:"range",min:n<2?0:.5,max:n===3?2:1,step:".05",value:r[t],onChange:a=>{r[t]=+a.target.value,Q.save()}}),Math.round(r[t]*100),"%"]},t)),["shadows","edge"].map(t=>O.jsxs("label",{children:[t==="edge"?"Edge scrolling":"Dynamic shadows",O.jsx("input",{type:"checkbox",checked:r[t],onChange:()=>{r[t]=!r[t],Q.save()}})]},t))]}),O.jsx("h3",{children:"Command keys"}),O.jsx("div",{className:"bind",children:Object.keys(r.keys).map(t=>O.jsxs("button",{onClick:()=>{Q.listen=t,Q.notify()},children:[aR[t],O.jsx("kbd",{children:Q.listen===t?"…":ol(t)})]},t))}),O.jsx(r1,{})]}):Q.modal==="Archive"?O.jsx(Wc,{title:sd[Q.human]+"  /  Tech archive",children:O.jsx("div",{className:"catalog",children:su[Q.human].map((t,n)=>O.jsxs("div",{children:[O.jsx("img",{src:Q.view.portrait(Q.human,n)}),O.jsxs("div",{children:[O.jsx("strong",{children:Ti(Q.human,n)}),O.jsx("div",{children:t.desc}),O.jsxs("small",{children:[n<6?"Worker":n<8?Ti(Q.human,0):Ti(Q.human,2)+(n>=10?" + "+Ti(Q.human,3):"")," ","· ",t.ore," Ore / ",t.flux," Flux · ",t.seconds,"s · ",t.hp," HP"]})]})]},n))})}):Q.modal==="History"?O.jsx(Wc,{title:"Local record",children:r.history.length?O.jsxs(O.Fragment,{children:[O.jsxs("button",{className:"primary",onClick:()=>Q.start(!1,r.replay),children:[O.jsx(au,{})," Replay latest match"]}),r.history.map((t,n)=>O.jsxs("p",{children:[t.win?"Victory":"Defeat","   /   ",sd[t.f],"   ·   ",Fr(t.tick)]},n))]}):"Completed matches will appear here."}):O.jsxs(Wc,{title:"Credits",children:[O.jsx("h2",{children:"SHARDFRONT"}),O.jsx("p",{children:"Game design, code, original procedural models, terrain and synthesized audio by GPT-6.3 Astra for Oneshot Arcade."}),O.jsx("p",{children:"Built with Three.js and React. Icons by Lucide. Barlow Condensed by Jeremy Tribby and IBM Plex Sans by IBM."})]})}function pR(){return O.jsx("div",{className:"veil",children:O.jsxs("div",{className:"dialog panel",children:[O.jsxs("div",{className:"eyebrow",children:["GLASS RAVINE   /   ",Q.clock]}),O.jsx("h2",{children:"Paused"}),O.jsxs("div",{className:"row",children:[O.jsxs("button",{className:"primary",onClick:()=>Q.pause(),children:[O.jsx(au,{})," Resume"]}),O.jsxs("button",{onClick:()=>Q.modal="Settings",children:[O.jsx(E_,{}),"Settings"]}),O.jsx("button",{onClick:()=>{Q.playing?Q.lobby():(Q.m.issue(0,[],"resign"),Q.finish())},children:Q.playing?"Exit replay":"Surrender"})]}),O.jsx(r1,{})]})})}function mR(){const r=Q.m,t=r.teams[0],n=!r.winner;return O.jsx("div",{className:"veil",children:O.jsxs("div",{className:"dialog result panel",children:[O.jsxs("div",{className:"eyebrow",children:["GLASS RAVINE   /   ",Q.clock," ",Q.playing?" • REPLAY":""]}),O.jsx("h2",{children:n?"Victory":"Defeat"}),Q.playing&&O.jsx("p",{children:Q.playing.winner===r.winner&&Q.playing.ticks===r.tick?"Replay verified / "+r.hashes.length+" checkpoints matched":"Replay ended with a different outcome"}),O.jsx("div",{className:"results",children:[t.earned,t.gas,t.made,t.lost,t.kills,t.expanded?Fr(t.expanded):"–"].map((a,o)=>O.jsxs("div",{children:[a,O.jsx("small",{children:["Ore mined","Flux","Trained","Lost","Destroyed","Expansion"][o]})]},o))}),O.jsx("div",{className:"graphs",children:["army","income"].map(a=>{const o=Math.max(1,...r.teams.flatMap(c=>c[a]));return O.jsxs("div",{children:[O.jsxs("small",{children:[a==="army"?"Army value":"Total resources"," · ",O.jsx("b",{children:"You"})," / ",O.jsx("em",{children:"AI"})]}),O.jsx("svg",{viewBox:"0 0 250 58",children:r.teams.map((c,u)=>O.jsx("polyline",{points:c[a].map((h,m)=>m*250/Math.max(1,c[a].length-1)+","+(55-h/o*50)).join(" "),fill:"none",stroke:u?"#fd728a":"#ffbc51",strokeWidth:"2"},u))})]},a)})}),O.jsx("div",{className:"timeline",children:r.events.map((a,o)=>O.jsxs("p",{children:[Fr(a.t),"   ",a.msg]},o))}),Q.guide&&n&&O.jsx("p",{children:Q.tutorial?.[0]==="victory"?"Field training complete":"Victory recorded • Some training actions remain"}),O.jsxs("div",{className:"row",children:[O.jsxs("button",{className:"primary",onClick:()=>Q.start(Q.guide),children:[O.jsx(lS,{}),"Rematch"]}),O.jsxs("button",{onClick:()=>Q.start(!1,Q.profile.replay),children:[O.jsx(au,{}),"Replay"]}),O.jsx("button",{onClick:()=>Q.lobby(),children:"Lobby"})]})]})})}function gR(){const[,r]=Ns.useState(0);return Ns.useEffect(()=>{Q.notify=()=>r(t=>t+1)},[]),O.jsxs("div",{style:{"--accent":Q.human?"#cc95ff":"#ffb441"},onPointerDown:t=>{t.target.closest("button")&&(Q.sound.init(),Q.sound.ui())},onClick:()=>{Q.page==="match"&&Q.focusCanvas(),Q.notify()},children:[Q.page==="lobby"?O.jsx(oR,{}):O.jsx(hR,{}),Q.page==="pause"&&O.jsx(pR,{}),Q.page==="result"&&O.jsx(mR,{}),Q.modal&&O.jsx(dR,{}),(Q.error||Q.storageWarning)&&O.jsx("div",{className:"warning",children:Q.error||Q.storageWarning})]})}try{$d.getContext("webgl2",{antialias:!0,alpha:!0,powerPreference:"high-performance"})?(Q=new rR($d,document.querySelector("#overlay")),xy.createRoot(document.querySelector("#ui")).render(O.jsx(gR,{})),$c.setAttribute("style","display:none")):tp("WebGL 2 unavailable. Enable hardware acceleration, then reload.")}catch(r){console.error(r),tp("Could not start the battlefield. Check WebGL 2 and reload.")}
