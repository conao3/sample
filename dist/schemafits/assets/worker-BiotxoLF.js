let e;self.onmessage=async({data:{id:t,input:n,url:r}})=>{try{e??=import(
/* @vite-ignore */
r).then(e=>e.default());let i=(await e).ccall(`run`,`string`,[`string`],[n]);self.postMessage({id:t,output:i})}catch{self.postMessage({id:t})}};