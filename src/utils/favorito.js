// Jumbo no permite cargar el carrito con un enlace. Se hace con un favorito que se toca
// estando en su web: lee el pedido de la dirección y lo agrega con la sesión de quien
// compra. La app no ve esa cuenta, y el favorito no paga ni confirma nada.
//
// Va en una sola línea y sin "%", porque el navegador lo guarda como una dirección.
export const FAVORITO_JUMBO = "javascript:" + [
  "(async()=>{",
  "const m=location.hash.match(/pedido=([0-9]+)[/]([a-z0-9-]+)[/]([0-9:,]+)$/);",
  "if(location.host!=='www.jumbo.com.ar'||!m){alert('Primero tocá \"Armar carrito en Jumbo\" en la app de Compras.');return}",
  "try{",
  "const pedir=(ruta,items)=>fetch('/api/checkout/pub/orderForm'+ruta+'?sc='+m[1],items&&{method:'POST',",
  "headers:{'Content-Type':'application/json'},body:JSON.stringify({orderItems:items})})",
  ".then(r=>{if(!r.ok)throw r.status;return r.json()});",
  "const lista=m[3].split(',').map(x=>x.split(':')).map(x=>({id:x[0],quantity:Number(x[1]),seller:m[2]}));",
  "let c=await pedir('');",
  "const ruta='/'+c.orderFormId+'/items';",
  // Lo que ya está queda con la cantidad pedida: tocarlo dos veces no duplica la compra.
  "const previos=c.items.flatMap((x,index)=>{const p=lista.find(l=>l.id===x.id);",
  "return p?[{index,quantity:c.items.findIndex(y=>y.id===x.id)===index?p.quantity:0}]:[]});",
  "const nuevos=lista.filter(l=>!c.items.some(x=>x.id===l.id));",
  "if(previos.length)c=await pedir(ruta+'/update',previos);",
  "if(nuevos.length)c=await pedir(ruta,nuevos);",
  "const listos=lista.filter(l=>c.items.filter(x=>x.id===l.id&&x.availability==='available').reduce((t,x)=>t+x.quantity,0)>=l.quantity).length;",
  // El carrito de Jumbo es un panel, sin dirección propia: se recarga el inicio y se abre a mano.
  "alert((listos===lista.length?'Listo: '+listos+' productos en el carrito.':",
  "'Se cargaron '+listos+' de '+lista.length+' productos. Revisá los que faltan con la lista de la app.')+' Para verlos, tocá el ícono del carrito.');",
  "location.href='/'",
  "}catch(e){alert('Jumbo no respondió. Revisá el carrito y probá de nuevo.')}",
  "})()"
].join("");
